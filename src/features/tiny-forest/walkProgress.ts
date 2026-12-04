import { Matrix4, Vector3 } from 'three';

// Tracker units. Calibrate the thresholds on the demo device after the anchor trial.
const milestones = [0.35, 0.75] as const;
const sampleIntervalMs = 80;
const holdMs = 320;

export const walkMilestoneCount = milestones.length;

export class WalkProgress {
  private readonly transform = new Matrix4();
  private readonly position = new Vector3();
  private origin: Vector3 | undefined;
  private lastPosition: Vector3 | undefined;
  private nextSampleAt = 0;
  private crossedAt: number | undefined;
  private recovering = false;

  pause() {
    this.recovering = true;
    this.crossedAt = undefined;
  }

  sample(pose: ArrayLike<number>, now: number, completed: number): number {
    const next = milestones[completed];
    if (next === undefined || now < this.nextSampleAt) return completed;
    if (this.origin && now > this.nextSampleAt + sampleIntervalMs * 2) this.pause();
    this.nextSampleAt = now + sampleIntervalMs;

    // Invert the anchor-to-camera pose to measure movement on the anchored floor plane.
    this.transform.fromArray(pose);
    if (pose[15] !== 1 || Math.abs(this.transform.determinant()) < 1e-6) {
      this.pause();
      return completed;
    }
    this.position.setFromMatrixPosition(this.transform.invert());
    if (!this.position.toArray().every(Number.isFinite)) {
      this.pause();
      return completed;
    }
    this.origin ??= this.position.clone();
    if (this.recovering && this.lastPosition) this.origin.add(this.position.clone().sub(this.lastPosition));
    this.recovering = false;
    this.lastPosition ??= new Vector3();
    this.lastPosition.copy(this.position);
    const distance = Math.hypot(this.position.x - this.origin.x, this.position.z - this.origin.z);
    if (distance < next) {
      this.crossedAt = undefined;
      return completed;
    }
    this.crossedAt ??= now;
    if (now - this.crossedAt < holdMs) return completed;

    this.crossedAt = undefined;
    return completed + 1;
  }
}
