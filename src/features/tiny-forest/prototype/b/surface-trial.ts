export type Point = { x: number; y: number; z: number };

const surfaceRadius = 0.10;
const surfaceDurationMs = 250;
const hitGapMs = 300;
export const poseTimeoutMs = 450;

export class SurfaceTrial {
  private candidate: { point: Point; firstAt: number; lastAt: number; samples: number } | undefined;
  private fixed: Point | undefined;
  private lastPoseAt: number | undefined;
  private stale = false;
  poseGaps = 0;
  poseResumptions = 0;

  get anchor() {
    return this.fixed;
  }

  hit(point: Point | undefined, now: number) {
    if (this.fixed) return;
    if (!point || ![point.x, point.y, point.z].every(Number.isFinite)) {
      this.candidate = undefined;
      return;
    }
    const candidate = this.candidate;
    if (!candidate || now - candidate.lastAt > hitGapMs || Math.hypot(
      point.x - candidate.point.x, point.y - candidate.point.y, point.z - candidate.point.z,
    ) > surfaceRadius) {
      this.candidate = { point: { ...point }, firstAt: now, lastAt: now, samples: 1 };
      return;
    }
    candidate.lastAt = now;
    candidate.samples += 1;
    if (candidate.samples < 3 || now - candidate.firstAt < surfaceDurationMs) return;
    this.fixed = Object.freeze({ ...point });
    return this.fixed;
  }

  pose(now: number) {
    if (!this.fixed) return;
    this.visible(now);
    this.lastPoseAt = now;
    if (this.stale) {
      this.poseResumptions += 1;
      this.stale = false;
    }
  }

  visible(now: number) {
    if (this.lastPoseAt === undefined) return false;
    if (now - this.lastPoseAt < poseTimeoutMs) return true;
    if (!this.stale) {
      this.stale = true;
      this.poseGaps += 1;
    }
    return false;
  }
}
