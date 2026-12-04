import type { Vector3 } from 'three';

type Checkpoint = {
  step: string;
  atMs: number;
  cameraFrame: number;
  sdkQuality: string;
  tracking: string;
  anchorId?: string;
  anchorStatus?: string;
  markerCssPx: [number, number];
  bugCssPx?: [number, number];
  bugMinusMarkerCssPx?: [number, number];
  visible: boolean;
};

type Sample = Omit<Checkpoint, 'step' | 'markerCssPx' | 'bugMinusMarkerCssPx'>;

export class Measurement {
  initialCameraMs?: number;
  firstCreatureMs?: number;
  firstSeenAt?: number;
  trackingLosses = 0;
  rescanRequests = 0;
  anchorWrites = 0;
  cameraGaps = 0;
  frameMismatches = 0;
  missingRgbSamples = 0;
  cameraFrames = 0;
  largestAnchorStepM = 0;
  anchorStepsOver10cm = 0;
  largestParentStepM = 0;
  largestAnchorLocalStepM = 0;
  placement?: string;
  sample?: Sample;
  readonly checkpoints: Checkpoint[] = [];
  readonly events: { atMs: number; value: string }[] = [];
  private frameTimes: number[] = [];
  private rendered = 0;
  private attemptedAt?: number;
  private previousDraw?: number;
  private lastAnchor?: Vector3;
  private lastParent?: Vector3;
  private lastAnchorLocal?: Vector3;

  constructor(readonly start: number, readonly mode: string, readonly ai: boolean) {}

  event(now: number, value: string) {
    this.events.push({ atMs: Math.round(now - this.start), value });
  }

  draw(now: number, poseFrame: number, cameraFrame: number, bugInView: boolean) {
    this.rendered++;
    if (this.previousDraw !== undefined && this.frameTimes.length < 7200) {
      this.frameTimes.push(now - this.previousDraw);
    }
    this.previousDraw = now;
    if (poseFrame > 0 && poseFrame !== cameraFrame) this.frameMismatches++;
    if (bugInView && this.firstCreatureMs === undefined) {
      this.firstSeenAt = now;
      this.firstCreatureMs = Math.round(now - this.start);
      this.event(now, 'Sinh vật xuất hiện trong khung');
    }
  }

  camera(now: number) {
    if (this.initialCameraMs === undefined) this.initialCameraMs = Math.round(now - this.start);
    if (this.attemptedAt !== undefined && now - this.attemptedAt >= 450) this.cameraGaps++;
    this.attemptedAt = now;
    this.cameraFrames++;
  }

  compareMap(anchor?: Vector3, parent?: Vector3, local?: Vector3) {
    if (anchor && this.lastAnchor) {
      const distance = this.lastAnchor.distanceTo(anchor);
      this.largestAnchorStepM = Math.max(this.largestAnchorStepM, distance);
      if (distance > 0.10) this.anchorStepsOver10cm++;
    }
    if (parent && this.lastParent) this.largestParentStepM = Math.max(this.largestParentStepM, parent.distanceTo(this.lastParent));
    if (local && this.lastAnchorLocal) this.largestAnchorLocalStepM = Math.max(this.largestAnchorLocalStepM, local.distanceTo(this.lastAnchorLocal));
    this.lastAnchor = anchor;
    this.lastParent = parent;
    this.lastAnchorLocal = local;
  }

  checkpoint(step: string, markerCssPx: [number, number]) {
    if (!this.sample) return;
    const bug = this.sample.bugCssPx;
    this.checkpoints.push({
      ...this.sample, step, markerCssPx,
      bugMinusMarkerCssPx: bug ? [bug[0] - markerCssPx[0], bug[1] - markerCssPx[1]] : undefined,
    });
  }

  report(aiDetails: unknown) {
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    const runMs = this.previousDraw === undefined ? undefined : Math.round(this.previousDraw - this.start);
    const median = sorted[Math.floor(sorted.length * 0.5)];
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    const baseline = this.checkpoints.find((checkpoint) => checkpoint.step === 'Chốt ban đầu')?.bugMinusMarkerCssPx;
    const checkpoints = this.checkpoints.map((checkpoint) => {
      const relative = checkpoint.bugMinusMarkerCssPx;
      return { ...checkpoint, deltaFromFirstCssPx: baseline && relative
        ? Math.round(Math.hypot(relative[0] - baseline[0], relative[1] - baseline[1])) : undefined };
    });
    return {
      userAgent: navigator.userAgent,
      viewportCssPx: [window.innerWidth, window.innerHeight],
      mode: this.mode, ai: this.ai, aiDetails, runMs,
      initialCameraMs: this.initialCameraMs, firstCreatureMs: this.firstCreatureMs,
      cameraToCreatureMs: this.initialCameraMs !== undefined && this.firstCreatureMs !== undefined
        ? this.firstCreatureMs - this.initialCameraMs : undefined,
      placement: this.placement, renderedFrames: this.rendered, cameraFrames: this.cameraFrames,
      medianRenderFps: median ? Math.round(1000 / median) : undefined,
      p95RenderIntervalMs: p95 ? Math.round(p95) : undefined,
      cameraGapsOver450ms: this.cameraGaps, frameMismatches: this.frameMismatches,
      trackingLosses: this.trackingLosses, rescanRequests: this.rescanRequests, anchorWrites: this.anchorWrites,
      missingRgbSamples: this.missingRgbSamples,
      maximumAnchorWorldStepM: this.mode === 'instant' ? undefined : this.largestAnchorStepM,
      anchorWorldStepsOver10cm: this.mode === 'instant' ? undefined : this.anchorStepsOver10cm,
      maximumParentWorldStepM: this.mode === 'instant' ? undefined : this.largestParentStepM,
      maximumAnchorParentLocalStepM: this.mode === 'instant' ? undefined : this.largestAnchorLocalStepM,
      checkpoints, events: this.events,
    };
  }
}
