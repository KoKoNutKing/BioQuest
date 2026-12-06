import {
  DirectionalLight, HemisphereLight, Matrix4, type Object3D, PerspectiveCamera, Raycaster,
  Scene, Vector2, Vector3, WebGLRenderer,
} from 'three';
import type { CreatureId } from '../../content/world';
import { readRigidPose } from './floorTracking';
import { type createHunt, type Find, type ForestDirection, forestDirection, forestHuntConfig, ForestEncounter, ForestExpansion, ForestPose,
  maxEncounterPoseAgeMs, maxPoseGapMs, openedForestArea } from './forestHunt';
import { createHuntScene } from './huntScene';
import { readZeroDegreePose } from './panoramaOrientation';
import { SurfaceTrial, type Point } from './prototype/b/surface-trial';

const sdkSource = 'https://cdn.jsdelivr.net/npm/@onirix/ar-engine-sdk@1.11.1/+esm';
const startupTimeoutMs = 20_000;
const frameTimeoutMs = 4_000;
const motionDialogId = 'ox-permissions-dialog';
const up = new Vector3(0, 1, 0);
const panoramaCameraHeight = 0.62;
const tapSlop = 12;
const creatureTapRadius = 18;

type EngineEvent = string | number;

interface Engine {
  init(config: { mode: string | number; disableWebXR: boolean; disableWorldTracking: boolean }): Promise<HTMLCanvasElement>;
  getCameraParameters(): { fov: number; aspect: number };
  subscribe(event: EngineEvent, listener: (payload: unknown) => void): void;
  start(): void | Promise<void>;
  stop(): void | Promise<void>;
  destroy(): void | Promise<void>;
  // The pinned SDK leaves its resize and IMU listeners behind in destroy().
  onResize?: () => void;
  imuManager?: { destroy: () => void };
  cameraManager?: { stopCamera: () => void };
  uiManager?: { getVideoElement: () => HTMLVideoElement | null; renderCanvas?: HTMLCanvasElement };
}

interface SDK {
  new (token: string): Engine;
  TrackingMode: { Surface: string | number };
  Events: Record<'OnFrame' | 'OnPose' | 'OnResize' | 'OnHitTestResult', EngineEvent>;
}

let sdk: Promise<SDK> | undefined;
let owner: OnirixSurface | undefined;

export function loadOnirix() {
  sdk ??= (import(/* @vite-ignore */ sdkSource) as Promise<{ default: SDK }>).then(
    ({ default: constructor }) => constructor,
    (error: unknown) => { sdk = undefined; throw error; },
  );
  return sdk;
}

export type SurfacePhase = 'opening' | 'motion' | 'scanning' | 'acquiring' | 'tracking' | 'recovering';
export type ForestTrackingMode = 'walk' | 'panorama';
export type CreatureScreenPoint = { x: number; y: number };
export type SurfaceError = 'permission' | 'sensors' | 'license' | 'domain' | 'interrupted' | 'startup' | 'unavailable';
export type SurfaceCallbacks = {
  phase: (phase: SurfacePhase) => void;
  encounter: (species: CreatureId) => void;
  regionOpened: (sector: number) => void;
  floorView: (needed: boolean) => void;
  direction: (direction: ForestDirection | undefined) => void;
  inspect: (species: CreatureId | undefined) => void;
  inspectPosition: (point: CreatureScreenPoint) => void;
  error: (error: SurfaceError) => void;
};

function reportError(error: unknown): SurfaceError {
  const details = error as { name?: string; oxError?: unknown } | null;
  switch (details?.name) {
    case 'LICENSE_ERROR':
      return typeof details.oxError === 'string' && /domain|origin|hostname/i.test(details.oxError) ? 'domain' : 'license';
    case 'SENSORS_ERROR': return 'sensors';
    case 'NotAllowedError':
    case 'CAMERA_ERROR': return 'permission';
    case 'NotReadableError':
    case 'AbortError': return 'interrupted';
    default: return 'unavailable';
  }
}

export class OnirixSurface {
  static open(constructor: SDK, token: string, layout: ReturnType<typeof createHunt>, found: ReadonlySet<CreatureId>,
    opened: Set<number>, mode: ForestTrackingMode, callbacks: SurfaceCallbacks) {
    if (owner) return undefined;
    const session = new OnirixSurface(layout, found, opened, mode === 'panorama', callbacks);
    owner = session;
    session.initializing = session.initialize(constructor, token).catch((error: unknown) => {
      session.fail(reportError(error));
    });
    return session;
  }

  private readonly surface = new SurfaceTrial();
  private readonly camera = new PerspectiveCamera(52, 1, 0.05, 30);
  private readonly scene = new Scene();
  private readonly pose = new Matrix4();
  private readonly position = new Vector3();
  private readonly projected = new Vector3();
  private readonly tapRay = new Raycaster();
  private readonly tapNdc = new Vector2();
  private readonly localPosition = new Vector3();
  private readonly localForward = new Vector3();
  private readonly openedAt = performance.now();
  private readonly trackingPose = new ForestPose();
  private readonly encounter = new ForestEncounter();
  private readonly experience: ReturnType<typeof createHuntScene>;
  private readonly expansion: ForestExpansion;
  private renderer?: WebGLRenderer;
  private engine?: Engine;
  private initializing?: Promise<void>;
  private closing?: Promise<boolean>;
  private watchdog = 0;
  private phase: SurfacePhase = 'opening';
  private closed = false;
  private modelsReady = false;
  private lastFrame?: number;
  private firstVisible?: number;
  private flightSeconds = 0;
  private lastTrackedFrame?: number;
  private scanStarted?: number;
  private anchorAt?: number;
  private lastPoseAt?: number;
  private lastWalkAt?: number;
  private needsFloorView = false;
  private returnDirection?: ForestDirection;
  private tapStart?: { id: number; x: number; y: number };
  private inspected?: Object3D;
  private floorHits = 0;
  private maxObservedPoseGap = 0;
  private eligibleEncounterFrames = 0;
  private poseReady = false;
  private oriented = false;
  private started = false;
  private trackingLosses = 0;
  private readonly renderIntervals = new Uint32Array(251);
  private video?: HTMLVideoElement;
  private videoTime = 0;
  private videoChangedAt = 0;
  private openingSince = this.openedAt;
  private readonly overflow = document.body.style.getPropertyValue('overflow');
  private readonly overflowPriority = document.body.style.getPropertyPriority('overflow');
  private readonly dialogObserver = new MutationObserver(() => this.checkMotionDialog());
  private cancelMotion?: () => void;

  private constructor(layout: ReturnType<typeof createHunt>, private readonly found: ReadonlySet<CreatureId>,
    opened: Set<number>, private readonly panorama: boolean, private readonly callbacks: SurfaceCallbacks) {
    this.expansion = new ForestExpansion(opened);
    this.experience = createHuntScene(layout, panorama ? new Set<number>() : opened);
    this.experience.root.visible = false;
    this.scene.add(this.experience.root);
    this.camera.matrixAutoUpdate = false;
    const sun = new DirectionalLight('#fff', 2);
    sun.position.set(-2, 4, 3);
    this.scene.add(sun, new HemisphereLight('#fff1cb', '#597a42', 2));
  }

  private async initialize(constructor: SDK, token: string) {
    this.watchdog = window.setInterval(() => this.checkFrame(), 100);
    window.addEventListener('pagehide', this.interrupt);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.dialogObserver.observe(document.body, { childList: true });

    const experience = this.experience;
    void experience.ready.then(() => { this.modelsReady = true; }, () => this.fail('unavailable'));

    const engine = this.engine = new constructor(token);
    const canvas = await engine.init({
      mode: constructor.TrackingMode.Surface, disableWebXR: true, disableWorldTracking: this.panorama,
    });
    this.dialogObserver.disconnect();
    if (this.closed) return;
    this.video = engine.uiManager?.getVideoElement() ?? undefined;
    if (this.video) {
      this.video.classList.add('forest-camera-feed');
      this.videoTime = this.video.currentTime;
      this.videoChangedAt = performance.now();
    }
    canvas.classList.add('forest-camera-render');
    const renderer = this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false });
    renderer.setClearColor(0x000000, 0);
    canvas.addEventListener('webglcontextlost', this.interrupt);
    canvas.addEventListener('pointerdown', this.beginTap);
    canvas.addEventListener('pointermove', this.checkTap);
    canvas.addEventListener('pointerup', this.endTap);
    canvas.addEventListener('pointercancel', this.cancelTap);

    const resize = () => {
      if (this.closed) return;
      const { fov, aspect } = engine.getCameraParameters();
      this.camera.fov = fov;
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
      renderer.setSize(canvas.width, canvas.height, false);
    };
    resize();
    const events = constructor.Events;
    engine.subscribe(events.OnResize, resize);
    engine.subscribe(events.OnPose, (value) => {
      if (this.closed || !this.started) return;
      if (!(Array.isArray(value) || ArrayBuffer.isView(value)) ||
        !readRigidPose(value as ArrayLike<number>, this.pose)) {
        this.pauseTracking();
        return;
      }
      this.acceptPose();
    });
    engine.subscribe(events.OnHitTestResult, (hit) => {
      if (this.closed || this.phase !== 'scanning') return;
      const point = (hit as { position?: Point } | null)?.position;
      if (point && [point.x, point.y, point.z].every(Number.isFinite)) this.floorHits += 1;
      const fixed = this.surface.hit(point, performance.now());
      if (!fixed) return;
      experience.root.position.set(fixed.x, fixed.y, fixed.z);
      this.anchorAt = performance.now();
      this.setPhase('acquiring');
      void this.startTracking(engine);
    });
    engine.subscribe(events.OnFrame, () => this.render());
    if (this.panorama) {
      window.addEventListener('deviceorientation', this.onZeroDegreeOrientation);
      await this.startTracking(engine);
    }
  }

  private onZeroDegreeOrientation = (event: DeviceOrientationEvent) => {
    if (!this.closed && this.started && readZeroDegreePose(event, window.orientation || 0, this.pose)) this.acceptPose();
  };

  private acceptPose() {
    const now = performance.now();
    // Raw rotation samples have no translation. The native SLAM adapter provides camera-to-tracker coordinates.
    if (this.panorama) this.pose.setPosition(0, panoramaCameraHeight, 0);
    const point = this.position.setFromMatrixPosition(this.pose);
    if (this.lastPoseAt !== undefined) {
      const gap = now - this.lastPoseAt;
      this.maxObservedPoseGap = Math.max(this.maxObservedPoseGap, gap);
      if (gap > maxPoseGapMs) this.pauseTracking();
    }
    this.lastPoseAt = now;
    this.surface.pose(now);
    this.poseReady = this.trackingPose.sample(point, now);
    if (!this.poseReady && this.phase === 'tracking') this.hideTracking();
  }

  private async startTracking(engine: Engine) {
    if (this.closed) return;
    this.started = true;
    try { await engine.start(); } catch (error) {
      const reason = reportError(error);
      this.fail(reason === 'unavailable' ? 'interrupted' : reason);
    }
  }

  private checkMotionDialog() {
    const dialog = document.getElementById(motionDialogId);
    if (dialog && this.closed) {
      // The SDK is waiting on its button. Removing it prevents init from opening a camera later.
      dialog.remove();
      this.cancelMotion?.();
    } else if (dialog) {
      this.setPhase('motion');
    } else if (!this.closed && this.phase === 'motion') {
      this.openingSince = performance.now();
      this.setPhase('opening');
    }
  }

  private setPhase(phase: SurfacePhase) {
    if (this.phase === phase) return;
    this.phase = phase;
    this.callbacks.phase(phase);
  }

  private render() {
    if (this.closed || !this.renderer) return;
    const now = performance.now();
    this.lastFrame = now;
    if (!this.panorama && this.modelsReady && this.phase === 'opening') {
      this.scanStarted = now;
      this.setPhase('scanning');
    }
    this.surface.visible(now);
    if (this.lastPoseAt !== undefined && now - this.lastPoseAt > maxPoseGapMs) this.pauseTracking();
    const visible = this.modelsReady && this.poseReady;
    this.experience.root.visible = visible;
    if (visible) {
      const point = this.position;
      if (!this.panorama && !this.oriented) {
        this.oriented = true;
        const anchor = this.experience.root.position;
        this.experience.root.rotation.y = Math.atan2(point.x - anchor.x, point.z - anchor.z);
      }
      this.camera.matrix.copy(this.pose);
      this.camera.matrixWorldNeedsUpdate = true;
      if (!this.panorama) this.expandFromPose(now);
      if (this.lastTrackedFrame !== undefined) {
        const interval = now - this.lastTrackedFrame;
        this.flightSeconds += Math.min(50, interval) / 1000;
        this.renderIntervals[Math.min(250, Math.round(interval))] += 1;
      }
      this.lastTrackedFrame = now;
      this.experience.update(this.flightSeconds);
      this.setPhase('tracking');
    }
    this.renderer.render(this.scene, this.camera);
    if (this.inspected) {
      const point = this.creatureScreenPoint(this.inspected, this.renderer.domElement.getBoundingClientRect());
      if (point) this.callbacks.inspectPosition(point);
      else this.inspect(undefined);
    }
    const target = visible && !document.hidden ? this.visibleEncounter(now) : undefined;
    if (target) this.eligibleEncounterFrames += 1;
    const species = this.encounter.sample(target, now);
    if (species) this.callbacks.encounter(species);
  }

  private expandFromPose(now: number) {
    const sampledAt = this.lastPoseAt;
    if (sampledAt === undefined || sampledAt === this.lastWalkAt || now - sampledAt > maxEncounterPoseAgeMs) return;
    if (this.lastWalkAt !== undefined && sampledAt - this.lastWalkAt > maxEncounterPoseAgeMs) this.expansion.pause();
    this.lastWalkAt = sampledAt;
    const root = this.experience.root;
    const point = root.worldToLocal(this.localPosition.copy(this.position));
    const ray = this.localForward.set(0, 0, -1).transformDirection(this.pose);
    const vertical = ray.y;
    ray.applyAxisAngle(up, -root.rotation.y);
    const distance = vertical < -0.12 && point.y > 0 ? -point.y / vertical : 0;
    const hit = distance ? { x: point.x + ray.x * distance, z: point.z + ray.z * distance } : undefined;
    const horizontal = Math.hypot(ray.x, ray.z);
    const direction = horizontal > 0.12 ? { x: ray.x / horizontal, z: ray.z / horizontal } : { x: 0, z: 0 };
    const sector = this.expansion.sample(point, direction, hit, sampledAt);
    if (sector !== undefined) {
      this.experience.openSector(sector);
      this.callbacks.regionOpened(sector);
    }
    if (this.needsFloorView !== this.expansion.needsFloorView) {
      this.needsFloorView = this.expansion.needsFloorView;
      this.callbacks.floorView(this.needsFloorView);
    }
  }

  private visibleEncounter(now: number) {
    const camera = this.position;
    const fresh = this.lastPoseAt !== undefined && now - this.lastPoseAt <= maxEncounterPoseAgeMs;
    let target: Find | undefined;
    let inFrame = false;
    let closestToCenter = Infinity;
    for (const [creature, find] of this.experience.targets) {
      const point = creature.getWorldPosition(this.projected);
      const distance = Math.hypot(point.x - camera.x, point.z - camera.z);
      point.applyMatrix4(this.camera.matrixWorldInverse);
      if (point.z >= -this.camera.near) continue;
      point.applyMatrix4(this.camera.projectionMatrix);
      const edge = Math.max(Math.abs(point.x), Math.abs(point.y));
      if (edge > 1 || Math.abs(point.z) > 1) continue;
      inFrame = true;
      this.firstVisible ??= now;
      const eligible = this.panorama ? edge <= 0.5 : distance <= forestHuntConfig.approachDistance;
      if (!fresh || this.found.has(find.species) || !eligible) continue;
      if (edge < closestToCenter) {
        closestToCenter = edge;
        target = find;
      }
    }
    const direction = !this.panorama && fresh && !inFrame ? forestDirection(this.experience.root.position, camera,
      this.localForward.set(0, 0, -1).transformDirection(this.pose)) : undefined;
    this.updateDirection(direction);
    return target;
  }

  private updateDirection(direction: ForestDirection | undefined) {
    if (direction === this.returnDirection) return;
    this.returnDirection = direction;
    this.callbacks.direction(direction);
  }

  private beginTap = (event: PointerEvent) => {
    if (event.isPrimary && event.button === 0) this.tapStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };

  private cancelTap = (event: PointerEvent) => {
    if (this.tapStart?.id === event.pointerId) this.tapStart = undefined;
  };

  private checkTap = (event: PointerEvent) => {
    const start = this.tapStart;
    if (start?.id === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) > tapSlop) this.cancelTap(event);
  };

  private endTap = (event: PointerEvent) => {
    this.checkTap(event);
    if (this.tapStart?.id !== event.pointerId) return;
    this.cancelTap(event);
    const canvas = this.renderer?.domElement;
    if (!canvas || this.closed || this.phase !== 'tracking' || !this.poseReady || document.hidden ||
      this.lastPoseAt === undefined || performance.now() - this.lastPoseAt > maxEncounterPoseAgeMs) return;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    this.tapNdc.set((event.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (event.clientY - bounds.top) / bounds.height * 2);
    if (Math.abs(this.tapNdc.x) > 1 || Math.abs(this.tapNdc.y) > 1) return;
    this.tapRay.setFromCamera(this.tapNdc, this.camera);
    const targets = this.experience.targets;
    const hits = this.tapRay.intersectObjects([...targets.keys()], true);
    let creature: Object3D | undefined;
    for (let node: Object3D | null = hits[0]?.object ?? null; node; node = node.parent) {
      if (targets.has(node)) { creature = node; break; }
    }
    if (!creature) {
      let nearest = creatureTapRadius;
      for (const target of targets.keys()) {
        const point = this.creatureScreenPoint(target, bounds);
        if (!point) continue;
        const distance = Math.hypot(point.x - event.clientX, point.y - event.clientY);
        if (distance < nearest) { nearest = distance; creature = target; }
      }
    }
    this.inspect(creature === this.inspected ? undefined : creature, bounds);
  };

  private creatureScreenPoint(creature: Object3D, bounds: DOMRect): CreatureScreenPoint | undefined {
    const point = creature.getWorldPosition(this.projected);
    point.y += 0.06;
    point.applyMatrix4(this.camera.matrixWorldInverse);
    if (point.z >= -this.camera.near) return;
    point.applyMatrix4(this.camera.projectionMatrix);
    const x = bounds.left + (point.x + 1) * bounds.width / 2;
    const y = bounds.top + (1 - point.y) * bounds.height / 2;
    if (Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) > 1 ||
      x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return;
    return { x, y };
  }

  private inspect(creature: Object3D | undefined, bounds?: DOMRect) {
    const point = creature && bounds ? this.creatureScreenPoint(creature, bounds) : undefined;
    const selected = point ? creature : undefined;
    if (selected === this.inspected) return;
    this.inspected = selected;
    if (point) this.callbacks.inspectPosition(point);
    this.callbacks.inspect(selected ? this.experience.targets.get(selected)?.species : undefined);
  }

  private hideTracking() {
    this.tapStart = undefined;
    this.inspect(undefined);
    this.updateDirection(undefined);
    this.encounter.reset();
    this.expansion.pause();
    this.experience.root.visible = false;
    this.lastTrackedFrame = undefined;
    this.renderer?.clear();
    if (this.phase === 'tracking') {
      this.trackingLosses += 1;
      this.setPhase('recovering');
    }
  }

  private pauseTracking() {
    this.trackingPose.pause();
    this.poseReady = false;
    if (this.phase === 'tracking') this.hideTracking();
  }

  private checkFrame() {
    const now = performance.now();
    const video = this.video;
    if (video && this.videoTime !== video.currentTime) {
      this.videoTime = video.currentTime;
      this.videoChangedAt = now;
    }
    // OnFrame is tied to RAF in this SDK and can continue while camera input is frozen.
    if (video && now - this.videoChangedAt >= frameTimeoutMs) this.interrupt();
    else if (this.phase === 'opening' && now - this.openingSince >= startupTimeoutMs) this.fail('startup');
    else if (this.phase === 'acquiring' && this.anchorAt !== undefined &&
      now - this.anchorAt >= startupTimeoutMs) this.fail('startup');
    else if (this.lastFrame !== undefined && now - this.lastFrame >= frameTimeoutMs) this.interrupt();
    else if (this.lastPoseAt !== undefined && now - this.lastPoseAt > maxPoseGapMs) this.pauseTracking();
  }

  metrics() {
    const frameCount = this.renderIntervals.reduce((sum, count) => sum + count, 0);
    let remaining = Math.ceil(frameCount * 0.95);
    const p95 = this.renderIntervals.findIndex((count) => (remaining -= count) <= 0);
    return {
      panorama: this.panorama,
      firstVisibleMs: this.firstVisible === undefined ? undefined : Math.round(this.firstVisible - this.openedAt),
      scanMs: this.firstVisible === undefined || this.scanStarted === undefined ? undefined : Math.round(this.firstVisible - this.scanStarted),
      phase: this.phase,
      floorHits: this.floorHits,
      floorLocked: this.anchorAt !== undefined,
      eligibleEncounterFrames: this.eligibleEncounterFrames,
      maxPoseGapMs: Math.round(this.maxObservedPoseGap),
      poseGaps: this.surface.poseGaps,
      poseResumptions: this.surface.poseResumptions,
      trackingLosses: this.trackingLosses,
      poseJumps: this.trackingPose.jumps,
      openedSectors: this.expansion.opened.size,
      openedArea: openedForestArea(this.expansion.opened.size),
      frameP95Ms: frameCount > 0 ? p95 : undefined,
    };
  }

  private interrupt = () => this.fail('interrupted');
  private onVisibility = () => { if (document.hidden) this.interrupt(); };

  private fail(reason: SurfaceError) {
    if (this.closed) return;
    void this.close();
    this.callbacks.error(reason);
  }

  close() {
    if (this.closing) return this.closing;
    this.closed = true;
    clearInterval(this.watchdog);
    window.removeEventListener('pagehide', this.interrupt);
    window.removeEventListener('deviceorientation', this.onZeroDegreeOrientation);
    document.removeEventListener('visibilitychange', this.onVisibility);
    const renderer = this.renderer;
    if (renderer) {
      renderer.domElement.removeEventListener('webglcontextlost', this.interrupt);
      renderer.domElement.removeEventListener('pointerdown', this.beginTap);
      renderer.domElement.removeEventListener('pointermove', this.checkTap);
      renderer.domElement.removeEventListener('pointerup', this.endTap);
      renderer.domElement.removeEventListener('pointercancel', this.cancelTap);
      renderer.domElement.hidden = true;
      renderer.dispose();
      renderer.forceContextLoss();
    }
    this.experience.dispose();
    this.closing = this.release();
    return this.closing;
  }

  private async release() {
    // init can open the camera after the player leaves. Retain ownership until its cleanup finishes.
    if (this.engine && !this.renderer) {
      const cancelled = new Promise<void>((resolve) => { this.cancelMotion = resolve; });
      this.checkMotionDialog();
      await Promise.race([this.initializing, cancelled]);
    }
    this.dialogObserver.disconnect();
    this.cancelMotion = undefined;
    const engine = this.engine;
    // Stop the stream even if an incomplete native init makes stop() or destroy() throw.
    const video = engine?.uiManager?.getVideoElement();
    const stream = video?.srcObject;
    const canvas = engine?.uiManager?.renderCanvas ?? this.renderer?.domElement;
    if (engine) {
      engine.onResize = () => {};
      try { engine.imuManager?.destroy(); } catch { /* public destroy still runs */ }
      try { engine.cameraManager?.stopCamera(); } catch { /* stop the captured tracks below */ }
    }
    if (stream instanceof MediaStream) stream.getTracks().forEach((track) => track.stop());
    video?.remove();
    try { await engine?.stop(); } catch { /* destroy can still release the engine */ }
    try {
      await engine?.destroy();
      return true;
    } catch {
      return !video || (stream instanceof MediaStream && stream.getTracks().every((track) => track.readyState === 'ended'));
    } finally {
      canvas?.remove();
      if (this.overflow) document.body.style.setProperty('overflow', this.overflow, this.overflowPriority);
      else document.body.style.removeProperty('overflow');
      if (owner === this) owner = undefined;
    }
  }
}
