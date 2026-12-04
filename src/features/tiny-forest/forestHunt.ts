import type { CreatureId } from '../../content/world';

// All distances are in tracker units. Calibrate them together on the review iPhone.
export const forestHuntConfig = {
  sitesPerSpecies: 3,
  radius: 1.35,
  floorRadius: 1.82,
  approachDistance: 1,
  encounterMs: 1000,
};

export type Find = { id: string; species: CreatureId; offset: number };
export type Cluster = { x: number; z: number; angle: number; finds: Find[] };
export type Position = { x: number; y: number; z: number };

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
  const total = config.sitesPerSpecies * 2;
  const first = random() < 0.5 ? 'ladybug' : 'butterfly';
  const phase = (random() - 0.5) * 1.1;
  const clusters = Array.from({ length: total }, (_, index): Cluster => {
    const distance = config.radius * (0.86 + random() * 0.14);
    const angle = phase + index * 2 * Math.PI / total + (random() - 0.5) * 0.16;
    const species = index % 2 === 0 ? first : first === 'ladybug' ? 'butterfly' : 'ladybug';
    return {
      x: Math.sin(angle) * distance, z: -Math.cos(angle) * distance, angle: random() * 2 * Math.PI,
      finds: [{ id: `${species}-${index}`, species, offset: random() * 0.18 }],
    };
  });
  return { seed, clusters, total };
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
