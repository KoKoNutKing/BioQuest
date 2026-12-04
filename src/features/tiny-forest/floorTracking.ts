import { Matrix4, Mesh, Quaternion, ShapeUtils, Vector2, Vector3, type Intersection, type Raycaster } from 'three';

export const crawlRadius = 0.11;
const edgeClearance = 0.16;
const floorUp = new Vector3(0, 1, 0);
const centerRay = new Vector3(0, 0, -1);
const screenSamples = [-0.65, -0.45, -0.25, 0, 0.25, 0.45, 0.65].flatMap((x) =>
  [-0.5, -0.25, 0, 0.25, 0.5].map((y) => new Vector3(x, y, 0)));

// Reject non-rigid input before inversion or projection. Recompose to remove small numerical errors.
export function readRigidPose(raw: ArrayLike<number>, target: Matrix4): boolean {
  if (raw.length !== 16 || Array.from(raw).some((value) => !Number.isFinite(value))) return false;
  if (Math.max(Math.abs(raw[3]), Math.abs(raw[7]), Math.abs(raw[11]), Math.abs(raw[15] - 1)) > 0.001) return false;
  const x = new Vector3(raw[0], raw[1], raw[2]);
  const y = new Vector3(raw[4], raw[5], raw[6]);
  const z = new Vector3(raw[8], raw[9], raw[10]);
  if (Math.max(Math.abs(x.lengthSq() - 1), Math.abs(y.lengthSq() - 1), Math.abs(z.lengthSq() - 1),
    Math.abs(x.dot(y)), Math.abs(x.dot(z)), Math.abs(y.dot(z))) > 0.025 || x.cross(y).dot(z) < 0.95) return false;
  target.fromArray(raw);
  const orientation = new Quaternion().setFromRotationMatrix(target).normalize();
  target.makeRotationFromQuaternion(orientation).setPosition(raw[12], raw[13], raw[14]);
  return true;
}

type Surface = { id: string; horizontal: boolean; polygon: ArrayLike<number>; pose: Matrix4 };
export type FloorCandidate = { id: string; point: Vector3; area: number; below: number; worldPoint: Vector3; compared: boolean };

export function floorIntersection(pose: Matrix4, up: Vector3) {
  const normal = floorUp.clone().transformDirection(pose);
  const origin = new Vector3().setFromMatrixPosition(pose);
  const below = -origin.dot(up);
  const angle = normal.dot(centerRay);
  if (normal.dot(up) < 0.95 || below < 0.35 || angle > -0.24) return;
  const depth = normal.dot(origin) / angle;
  if (depth < 0.35 || depth > 4) return;
  const focus = centerRay.clone().multiplyScalar(depth).applyMatrix4(pose.clone().invert());
  return { below, focus };
}

function containsWithClearance(point: Vector2, polygon: Vector2[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j];
    const b = polygon[i];
    const edge = b.clone().sub(a);
    const length = edge.lengthSq();
    if (length > 0) {
      const along = Math.min(1, Math.max(0, point.clone().sub(a).dot(edge) / length));
      if (point.distanceToSquared(edge.multiplyScalar(along).add(a)) < edgeClearance ** 2) return false;
    }
    if ((a.y > point.y) !== (b.y > point.y) && point.x < a.x + (b.x - a.x) * (point.y - a.y) / (b.y - a.y)) {
      inside = !inside;
    }
  }
  return inside;
}

export function selectFloor(surfaces: Surface[], world: Matrix4, projection: Matrix4) {
  const up = floorUp.clone().transformDirection(world);
  const toWorld = world.clone().invert();
  const inverseProjection = projection.clone().invert();
  const rays = screenSamples.map((point) => point.clone().applyMatrix4(inverseProjection).normalize());
  const candidates: FloorCandidate[] = [];
  for (const surface of surfaces) {
    if (!surface.horizontal || surface.polygon.length < 6 || surface.polygon.length % 2) continue;
    const intersection = floorIntersection(surface.pose, up);
    if (!intersection) continue;
    const polygon: Vector2[] = [];
    for (let i = 0; i < surface.polygon.length; i += 2) {
      polygon.push(new Vector2(surface.polygon[i], surface.polygon[i + 1]));
    }
    if (polygon.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))) continue;
    const area = Math.abs(ShapeUtils.area(polygon));
    if (area < 0.12) continue;

    const focus = new Vector2(intersection.focus.x, intersection.focus.z);
    const inversePose = surface.pose.clone().invert();
    const eye = new Vector3().setFromMatrixPosition(inversePose);
    const visibleGrid = rays.flatMap((ray) => {
      const direction = ray.clone().transformDirection(inversePose);
      if (direction.y >= -0.05) return [];
      const point = direction.multiplyScalar(-eye.y / direction.y).add(eye);
      return [new Vector2(point.x, point.z)];
    });
    const interior = [focus, ...visibleGrid, ...ShapeUtils.triangulateShape(polygon, []).map(([a, b, c]) =>
      polygon[a].clone().add(polygon[b]).add(polygon[c]).divideScalar(3))];
    const visible = interior
      .filter((point) => containsWithClearance(point, polygon))
      .map((point) => new Vector3(point.x, 0, point.y))
      .map((point) => ({ point, camera: point.clone().applyMatrix4(surface.pose) }))
      .filter(({ camera }) => camera.z < -0.35 && camera.z > -4)
      .map(({ point, camera }) => ({ point, screen: camera.applyMatrix4(projection) }))
      .filter(({ screen }) => Math.abs(screen.x) < 0.7 && Math.abs(screen.y) < 0.65 && Math.abs(screen.z) < 1)
      .sort((a, b) => Math.hypot(a.screen.x, a.screen.y) - Math.hypot(b.screen.x, b.screen.y))[0];
    if (visible) candidates.push({
      id: surface.id, point: visible.point, area, below: intersection.below, compared: false,
      worldPoint: visible.point.clone().applyMatrix4(surface.pose).applyMatrix4(toWorld),
    });
  }
  const winner = candidates.sort((a, b) => b.area - a.area || b.below - a.below || a.id.localeCompare(b.id))[0];
  if (winner) return { ...winner, compared: candidates.length > 1 };
}

export class FloorLock {
  private pending?: { id: string; at: number; point: Vector3; frames: number };
  chosen?: FloorCandidate;

  observe(candidate: FloorCandidate | undefined, now: number) {
    if (this.chosen) return;
    if (!candidate) {
      this.pending = undefined;
      return;
    }
    const pending = this.pending;
    if (!pending || pending.id !== candidate.id || pending.point.distanceTo(candidate.worldPoint) > 0.20) {
      this.pending = { id: candidate.id, at: now, point: candidate.worldPoint.clone(), frames: 1 };
      return;
    }
    pending.frames++;
    if (pending.frames >= 6 && now - pending.at >= 650) {
      this.chosen = candidate;
      return this.chosen;
    }
  }
}

export class EstimatedFloor {
  private heldSince?: number;
  private heldPitch = 0;
  private depth?: number;

  observe(cameraToWorld: Matrix4 | undefined, now: number) {
    if (this.depth !== undefined) return;
    // The rear camera looks along local -Z. This is the downward component of that ray.
    const pitch = cameraToWorld?.elements[9] ?? 0;
    if (pitch < 0.42) {
      this.heldSince = undefined;
      return;
    }
    if (this.heldSince === undefined || Math.abs(pitch - this.heldPitch) > 0.10) {
      this.heldSince = now;
      this.heldPitch = pitch;
      return;
    }
    if (now - this.heldSince >= 700) {
      const estimatedCameraHeight = 1.35;
      this.depth = estimatedCameraHeight / pitch;
      return this.depth;
    }
  }
}

export type TrackingState = 'acquiring' | 'tracking' | 'recovering' | 'rescan';

export class AnchorTracking {
  state: TrackingState = 'acquiring';
  private lostAt?: number;
  private goodSince?: number;

  update(reliable: boolean, stopped: boolean, now: number) {
    if (this.state === 'rescan') return this.state;
    if (stopped) return this.state = 'rescan';
    if (!reliable) {
      this.goodSince = undefined;
      this.lostAt ??= now;
      if (now - this.lostAt >= 8000) return this.state = 'rescan';
      if (this.state !== 'acquiring') this.state = 'recovering';
      return this.state;
    }
    this.goodSince ??= now;
    if (this.state !== 'tracking' && now - this.goodSince >= 240) {
      this.state = 'tracking';
      this.lostAt = undefined;
    }
    return this.state;
  }

  get canInteract() { return this.state === 'tracking'; }
}

export function raycastLadybug(mesh: Mesh, ray: Raycaster, hits: Intersection[], tracking: boolean) {
  if (tracking) Mesh.prototype.raycast.call(mesh, ray, hits);
}
