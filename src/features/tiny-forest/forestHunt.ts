import type { CreatureId } from '../../content/world';

// All distances are in tracker units. Calibrate them together on the review iPhone.
export const forestHuntConfig = {
  sitesPerSpecies: 3,
  radius: 1.35,
  floorRadius: 1.82,
  maxFloorRadius: 4.55,
  approachDistance: 1.3,
  encounterMs: 1000,
};

export type Find = { id: string; species: CreatureId; offset: number };
export type Cluster = { x: number; z: number; angle: number; finds: Find[] };
export type ForestRegion = { name: string; clusters: Cluster[] };
export type Position = { x: number; y: number; z: number };
export type Horizontal = Pick<Position, 'x' | 'z'>;
export type ForestDirection = 'left' | 'right' | 'back';
export const forestSectorCount = 6;
export const forestSectorAngle = 2 * Math.PI / forestSectorCount;

function forestBearing({ x, z }: Horizontal) {
  return (Math.atan2(z, x) + 2 * Math.PI) % (2 * Math.PI);
}

export function forestSector(point: Horizontal) {
  return Math.floor(forestBearing(point) / forestSectorAngle);
}

export function forestDirection(anchor: Horizontal, point: Horizontal, forward: Horizontal): ForestDirection | undefined {
  const x = anchor.x - point.x;
  const z = anchor.z - point.z;
  const distance = Math.hypot(x, z);
  const horizontal = Math.hypot(forward.x, forward.z);
  if (distance < 0.45 || horizontal < 0.12) return;
  const scale = distance * horizontal;
  const ahead = forward.x * x + forward.z * z;
  // Give the player a broad forward sector so the hint does not fight normal exploration.
  if (ahead >= 0.5 * scale) return;
  const side = forward.x * z - forward.z * x;
  if (ahead < 0 && Math.abs(side) < 0.25 * scale) return 'back';
  return side < 0 ? 'left' : 'right';
}

export function openedForestArea(sectors: number) {
  const { floorRadius, maxFloorRadius } = forestHuntConfig;
  return Math.PI * (floorRadius ** 2 + sectors / forestSectorCount * (maxFloorRadius ** 2 - floorRadius ** 2));
}

export function createForestRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

export function createHunt(seed: number) {
  const random = createForestRandom(seed);
  const config = forestHuntConfig;
  const ringCount = config.sitesPerSpecies * 2;
  const first = random() < 0.5 ? 'ladybug' : 'butterfly';
  const phase = (random() - 0.5) * 1.1;
  const clusters = Array.from({ length: ringCount }, (_, index): Cluster => {
    const distance = config.radius * (0.86 + random() * 0.14);
    const angle = phase + index * 2 * Math.PI / ringCount + (random() - 0.5) * 0.16;
    const species = index % 2 === 0 ? first : first === 'ladybug' ? 'butterfly' : 'ladybug';
    return {
      x: Math.sin(angle) * distance, z: -Math.cos(angle) * distance, angle: random() * 2 * Math.PI,
      finds: [{ id: `${species}-${index}`, species, offset: random() * 0.18 }],
    };
  });
  clusters.unshift({
    x: 0, z: 0, angle: 0,
    finds: [{ id: 'ladybug-trailhead', species: 'ladybug', offset: 0.09 }],
  });
  const habitats = [
    { name: 'Bãi đá rêu', species: 'snail', companion: 'butterfly' },
    { name: 'Bãi cỏ cao', species: 'grasshopper', companion: 'ladybug' },
    { name: 'Lối ven ao', species: 'dragonfly', companion: 'snail' },
  ] as const;
  const rotation = Math.floor(random() * forestSectorCount);
  const sectors = Array.from({ length: forestSectorCount }, (_, sector): ForestRegion => {
    const habitat = habitats[(sector + rotation) % habitats.length];
    const sites = [habitat.species, habitat.companion].map((species, index): Cluster => {
      // One animal near the opening and another deeper along the same trail.
      const angle = (sector + 0.36 + index * 0.29 + random() * 0.10) * forestSectorAngle;
      const distance = (index === 0 ? 2.28 : 3.65) + random() * 0.23;
      return {
        x: Math.cos(angle) * distance, z: Math.sin(angle) * distance, angle: random() * 2 * Math.PI,
        finds: [{ id: `${species}-outer-${sector}-${index}`, species, offset: random() * 0.18 }],
      };
    });
    return { name: habitat.name, clusters: sites };
  });
  return { seed, clusters, sectors, total: clusters.length + sectors.reduce((count, region) => count + region.clusters.length, 0) };
}

export function createPanorama(seed: number): ReturnType<typeof createHunt> {
  const random = createForestRandom(seed);
  const species = ['ladybug', 'butterfly', 'snail', 'grasshopper', 'dragonfly'] as const;
  const count = 16;
  const phase = random() * Math.PI * 2;
  const clusters = Array.from({ length: count }, (_, index): Cluster => {
    const angle = phase + index * Math.PI * 2 / count;
    const radius = 1.15 + 0.2 * random();
    return {
      x: Math.sin(angle) * radius,
      z: -Math.cos(angle) * radius,
      angle: -angle,
      finds: [{ id: `panorama-${index}`, species: species[index % species.length], offset: random() * 0.18 }],
    };
  });
  return { seed, clusters, sectors: [], total: clusters.length };
}

type WalkSample = { point: Position; forward: Horizontal; now: number };
const walkWindowMs = 1700;
const minWalkDistance = 0.30;
const edgeDistance = 0.6;
const floorHeightTolerance = 0.4;

export class ForestExpansion {
  private readonly walk: WalkSample[] = [];
  private initialHeight?: number;
  needsFloorView = false;
  readonly opened: Set<number>;

  constructor(opened: Set<number>) {
    this.opened = opened;
  }

  pause() {
    this.walk.length = 0;
    this.needsFloorView = false;
  }

  // groundView is a ray intersection with the original assumed horizontal plane.
  sample(point: Position, forward: Horizontal, groundView: Horizontal | undefined, now: number) {
    this.initialHeight ??= point.y;
    const radius = Math.hypot(point.x, point.z);
    const sector = forestSector(point);
    const { floorRadius, maxFloorRadius } = forestHuntConfig;
    const bearing = forestBearing(point) - sector * forestSectorAngle;
    const borderingPrevious = this.opened.has((sector + forestSectorCount - 1) % forestSectorCount) &&
      radius * Math.sin(bearing) <= edgeDistance;
    const borderingNext = this.opened.has((sector + 1) % forestSectorCount) &&
      radius * Math.sin(forestSectorAngle - bearing) <= edgeDistance;
    const unopenedAhead = radius >= floorRadius - edgeDistance && radius <= maxFloorRadius && !this.opened.has(sector);
    const nearUnopenedEdge = unopenedAhead && (radius <= floorRadius + edgeDistance || borderingPrevious || borderingNext);
    const viewRadius = groundView ? Math.hypot(groundView.x, groundView.z) : 0;
    const hasFloorView = groundView &&
      viewRadius >= floorRadius && viewRadius <= maxFloorRadius &&
      Math.hypot(groundView.x - point.x, groundView.z - point.z) <= 2.1;
    if (Math.abs(point.y - this.initialHeight) > floorHeightTolerance || (unopenedAhead && (!nearUnopenedEdge || !hasFloorView))) {
      this.pause();
      this.needsFloorView = unopenedAhead;
      return;
    }
    this.needsFloorView = false;
    while (this.walk.length && now - this.walk[0].now > walkWindowMs) this.walk.shift();
    const start = this.walk[0];
    // Turning in place can move the phone on an arc. Start a fresh walk after a turn.
    if (start && start.forward.x * forward.x + start.forward.z * forward.z < 0.95) this.pause();
    this.walk.push({ point: { ...point }, forward: { ...forward }, now });
    const first = this.walk[0];
    if (!nearUnopenedEdge || now - first.now < 280) return;
    const dx = point.x - first.point.x;
    const dz = point.z - first.point.z;
    const distance = Math.hypot(dx, dz);
    if (distance < minWalkDistance || !groundView) return;
    const lookX = groundView.x - point.x;
    const lookZ = groundView.z - point.z;
    if (dx * lookX + dz * lookZ < distance * Math.hypot(lookX, lookZ) * 0.55) return;
    this.opened.add(sector);
    this.pause();
    return sector;
  }
}

export const maxPoseGapMs = 400;
export const maxEncounterPoseAgeMs = 220;
const settleMs = 300;
const relocalizationLimit = 0.32;
const maxVisibilityFlickerMs = 180;

export class ForestPose {
  private previous?: Position;
  private lastAt = 0;
  private interrupted = false;
  private readyAt?: number;
  private recoveryPoint?: Position;
  jumps = 0;

  pause() {
    this.interrupted = true;
    this.readyAt = undefined;
  }

  sample(point: Position, now: number) {
    const previous = this.previous;
    const elapsed = now - this.lastAt;
    if (previous && elapsed > maxPoseGapMs) this.pause();
    const jump = previous && Math.hypot(point.x - previous.x, point.y - previous.y, point.z - previous.z);
    if (this.recoveryPoint) {
      const fixed = this.recoveryPoint;
      if (Math.hypot(point.x - fixed.x, point.y - fixed.y, point.z - fixed.z) > relocalizationLimit) return false;
      this.recoveryPoint = undefined;
    } else if (previous && jump !== undefined && jump > (this.interrupted ? relocalizationLimit : 0.09 + elapsed * 0.0015)) {
      this.jumps += 1;
      this.pause();
      this.recoveryPoint = previous;
      return false;
    }

    this.previous = { ...point };
    this.lastAt = now;
    this.interrupted = false;
    this.readyAt ??= now + settleMs;
    return now >= this.readyAt;
  }
}

export class ForestEncounter {
  private target?: Find;
  private observedMs = 0;
  private lastSeen?: number;
  private continuouslyVisible = false;

  reset() {
    this.target = undefined;
    this.observedMs = 0;
    this.lastSeen = undefined;
    this.continuouslyVisible = false;
  }

  sample(target: Find | undefined, now: number) {
    if (!target) {
      this.continuouslyVisible = false;
      return;
    }
    const elapsed = this.lastSeen === undefined ? Infinity : now - this.lastSeen;
    const allowedGap = this.continuouslyVisible ? maxEncounterPoseAgeMs : maxVisibilityFlickerMs;
    if (target.id !== this.target?.id || elapsed > allowedGap) {
      this.target = target;
      this.observedMs = 0;
    } else if (this.continuouslyVisible) {
      this.observedMs += elapsed;
    }
    this.lastSeen = now;
    this.continuouslyVisible = true;
    if (this.observedMs >= forestHuntConfig.encounterMs) {
      this.reset();
      return target.species;
    }
  }
}
