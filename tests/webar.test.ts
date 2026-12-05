import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Mesh, MeshBasicMaterial, Object3D, PerspectiveCamera, Quaternion, Raycaster, SphereGeometry, Vector3 } from 'three';
import { updateButterflyFlight } from '../src/features/tiny-forest/butterflyFlight.ts';
import { AnchorTracking, EstimatedFloor, FloorLock, raycastLadybug, readRigidPose, selectFloor } from '../src/features/tiny-forest/floorTracking.ts';
import { WalkProgress } from '../src/features/tiny-forest/walkProgress.ts';
import { tinyForestLinks } from '../src/features/tiny-forest/arLinks.ts';

test('the AR QR follows the hosted HTTPS base path and uses the LAN address from localhost', () => {
  const lan = 'https://192.168.1.20:8443/expedition/';
  const hosted = tinyForestLinks('https://bioquest.example/game/?scene=blue-ocean', '/game/', undefined, lan);
  assert.equal(hosted.qr?.href, 'https://bioquest.example/game/?scene=tiny-forest-ar');
  const local = tinyForestLinks('http://localhost:5173/', '/', undefined, lan);
  assert.equal(local.qr?.href, lan + '?scene=tiny-forest-ar');
  assert.equal(local.open.href, 'http://localhost:5173/?scene=tiny-forest-ar');
  assert.equal(tinyForestLinks('http://192.168.1.20:5173/', '/', undefined, lan).qr, undefined);
  assert.equal(tinyForestLinks('http://localhost:5173/', '/', 'https://[::1]:5173/').qr, undefined);
  assert.equal(tinyForestLinks(lan, '/expedition/', 'https://other.example/ar/?mode=camera#test').qr?.href,
    'https://other.example/ar/?scene=tiny-forest-ar');
});

const camera = new PerspectiveCamera(60, 0.8, 0.01, 100);
camera.position.set(0, 1.5, 0);
camera.rotation.x = -Math.PI / 3;
camera.updateProjectionMatrix();
camera.updateMatrixWorld();
const world = camera.matrixWorldInverse;
const projection = camera.projectionMatrix;
const square = (radius: number) => [-radius, -radius, radius, -radius, radius, radius, -radius, radius];
const surface = (id: string, radius: number, height = 0, tilt = 0, horizontal = true) => ({
  id, horizontal, polygon: square(radius),
  pose: world.clone().multiply(new Matrix4().makeRotationX(tilt).setPosition(0, height, -0.8)),
});

test('largest eligible upward plane wins regardless of enumeration order', () => {
  const planes = [
    surface('table', 0.8, 0.9),
    surface('floor', 1.5),
    surface('high', 4, 1.4),
    surface('wall', 4, 0, Math.PI / 2, false),
    surface('upside-down', 4, 0, Math.PI),
  ];
  for (const order of [planes, [...planes].reverse()]) {
    const chosen = selectFloor(order, world, projection);
    assert.equal(chosen?.id, 'floor');
    assert.equal(chosen?.area, 9);
    assert.equal(chosen?.compared, true);
    assert(chosen && Math.abs(chosen.point.x) < 1.34 && Math.abs(chosen.point.z) < 1.34);
  }
  assert.equal(selectFloor(planes.slice(1), world, projection)?.compared, false);
  assert.equal(selectFloor(planes.slice(2), world, projection), undefined);
});

test('concave outline avoids placing scenery inside the missing portion', () => {
  const plane = { ...surface('concave', 1), polygon: [-2, -2, 2, -2, 2, 2, 0.4, 2, 0.4, -0.8, -0.4, -0.8, -0.4, 2, -2, 2] };
  const chosen = selectFloor([plane], world, projection);
  assert(chosen);
  assert(Math.abs(chosen.point.x) > 0.4 || chosen.point.z < -0.8);
});

test('waits for consecutive stable observations and locks the floor once', () => {
  const lock = new FloorLock();
  const first = selectFloor([surface('floor', 1.5)], world, projection);
  const later = selectFloor([surface('larger', 2)], world, projection);
  assert(first && later);
  lock.observe(first, 0);
  lock.observe(undefined, 650);
  for (let time = 700; time < 1400; time += 100) assert.equal(lock.observe(first, time), undefined);
  assert.equal(lock.observe(first, 1400), first);
  assert.equal(lock.observe(later, 2300), undefined);
  assert.equal(lock.chosen, first);
});

test('estimated placement waits for a sustained downward angle and seeds a single offset', () => {
  const estimate = new EstimatedFloor();
  const level = new Matrix4();
  const down = new Matrix4().makeRotationX(-Math.PI / 4);
  const steep = new Matrix4().makeRotationX(-Math.PI / 2);
  assert.equal(estimate.observe(level, 0), undefined);
  assert.equal(estimate.observe(down, 150), undefined);
  assert.equal(estimate.observe(steep, 650), undefined);
  assert.equal(estimate.observe(undefined, 1350), undefined);
  assert.equal(estimate.observe(down, 1450), undefined);
  assert.equal(estimate.observe(down, 2050), undefined);
  const depth = estimate.observe(down, 2200);
  assert(depth && Math.abs(depth * Math.SQRT1_2 - 1.35) < 1e-10);
  assert.equal(estimate.observe(steep, 4000), undefined);
});

test('rejects sheared, non-finite, scaled, reflected and non-affine poses before changing the model matrix', () => {
  const output = new Matrix4().makeTranslation(1, 2, 3);
  const previous = output.clone();
  const invalid = [
    new Matrix4().makeShear(0.3, 0, 0, 0, 0, 0),
    new Matrix4().makeScale(1, 1.4, 1),
    new Matrix4().makeScale(-1, 1, 1),
    new Matrix4().makeTranslation(NaN, 0, 0),
    new Matrix4().makePerspective(-1, 1, 1, -1, 0.01, 10),
  ];
  for (const pose of invalid) {
    assert.equal(readRigidPose(pose.elements, output), false);
    assert(output.equals(previous));
  }
  const pose = new Matrix4().makeRotationY(Math.PI / 2).setPosition(0.2, -1, -1.5);
  pose.elements[0] += 0.001;
  assert.equal(readRigidPose(pose.elements, output), true);
  const scale = new Vector3().setFromMatrixScale(output);
  assert(scale.distanceTo(new Vector3(1, 1, 1)) < 1e-10);
  assert(Math.abs(output.determinant() - 1) < 1e-10);
});

test('interrupted or stopped tracking gates rendering and requires stable recovery or a new scan', () => {
  const tracker = new AnchorTracking();
  assert.equal(tracker.update(true, false, 0), 'acquiring');
  assert.equal(tracker.update(true, false, 250), 'tracking');
  assert.equal(tracker.update(false, false, 300), 'recovering');
  assert.equal(tracker.canInteract, false);
  assert.equal(tracker.update(true, false, 550), 'recovering');
  assert.equal(tracker.update(true, false, 800), 'tracking');
  assert.equal(tracker.update(false, true, 900), 'rescan');
  assert.equal(tracker.update(true, false, 950), 'rescan');
  const lost = new AnchorTracking();
  lost.update(false, false, 1);
  assert.equal(lost.update(false, false, 8001), 'rescan');
});

test('ladybug hit area accepts direct taps and rejects blank space and lost tracking', () => {
  const mesh = new Mesh(new SphereGeometry(0.103), new MeshBasicMaterial({ visible: false }));
  const anchor = new Matrix4().makeTranslation(0, 0, -1.5);
  mesh.matrixWorld.copy(anchor);
  const hit = new Raycaster(new Vector3(), new Vector3(0, 0, -1));
  const miss = new Raycaster(new Vector3(), new Vector3(0.3, 0, -1).normalize());
  const intersections = [];
  raycastLadybug(mesh, miss, intersections, true);
  raycastLadybug(mesh, hit, intersections, false);
  assert.equal(intersections.length, 0);
  raycastLadybug(mesh, hit, intersections, true);
  assert(intersections.length > 0);
  assert(mesh.matrixWorld.equals(anchor));
});

test('butterfly stays above its shared floor, follows the turn and banks smoothly in both directions', () => {
  const butterfly = new Object3D();
  const next = new Object3D();
  const previous = new Quaternion();
  let left = false;
  let right = false;
  for (let frame = 0; frame < 360; frame++) {
    const time = frame / 30;
    const flap = updateButterflyFlight(butterfly, time);
    updateButterflyFlight(next, time + 0.001);
    const { x, y, z } = butterfly.position;
    assert(Math.abs(x) <= 0.22 && Math.abs(z) <= 0.13 && y >= 0.25 && y <= 0.37);
    assert(Number.isFinite(flap) && Math.abs(flap) <= 0.58);
    const heading = new Vector3(0, 0, 1).applyQuaternion(butterfly.quaternion).setY(0).normalize();
    const motion = next.position.clone().sub(butterfly.position).setY(0).normalize();
    assert(heading.dot(motion) > 0.999);
    if (frame) assert(butterfly.quaternion.angleTo(previous) < 0.25);
    previous.copy(butterfly.quaternion);
    left ||= butterfly.rotation.z < -0.25;
    right ||= butterfly.rotation.z > 0.25;
  }
  assert(left && right);
});

test('rotation and relocalization jumps do not count, then a sustained lateral step counts', () => {
  const progress = new WalkProgress();
  const relativePose = (x: number, angle: number) => new Matrix4().makeRotationY(angle).setPosition(x, 1.4, 2).invert().elements;
  for (let i = 0; i < 12; i++) assert.equal(progress.sample(relativePose(0, i * 0.14), i * 100, 0), 0);
  progress.pause();
  for (let time = 1600; time <= 2200; time += 100) assert.equal(progress.sample(relativePose(1, 0), time, 0), 0);
  for (let time = 2300; time < 2700; time += 100) assert.equal(progress.sample(relativePose(1.45, 0), time, 0), 0);
  assert.equal(progress.sample(relativePose(1.45, 0), 2700, 0), 1);
});
