import {
  DirectionalLight, Euler, HemisphereLight, Matrix4, Object3D, PerspectiveCamera,
  Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { type createHunt, forestHuntConfig, forestSector } from './forestHunt';
import { createHuntScene } from './huntScene';
import type { ForestTrackingMode, SurfaceCallbacks, SurfaceError } from './onirixSurface';
import { readDevicePose } from './panoramaOrientation';

type MotionPermission = { requestPermission?: () => Promise<string> };

function requestMotion(api: MotionPermission | undefined) {
  return api?.requestPermission?.().catch(() => 'denied');
}

export class BrowserForestSurface {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(66, 1, 0.03, 28);
  private readonly canvas = document.createElement('canvas');
  private readonly video = document.createElement('video');
  private readonly experience: ReturnType<typeof createHuntScene>;
  private readonly listeners = new AbortController();
  private readonly devicePose = new Matrix4();
  private readonly deviceAngles = new Euler(0, 0, 0, 'YXZ');
  private readonly look = new Vector3();
  private readonly ray = new Raycaster();
  private readonly pointer = new Vector2();
  private readonly projected = new Vector3();
  private readonly startAt = performance.now();
  private renderer?: WebGLRenderer;
  private stream?: MediaStream;
  private timer?: number;
  private frame?: number;
  private initialYaw?: number;
  private yaw = 0;
  private pitch = -0.34;
  private dragYaw = 0;
  private dragPitch = 0;
  private gesture?: { id: number; x: number; y: number; dx: number; dy: number; moved: boolean };
  private selected?: Object3D;
  private lastStep = -Infinity;
  private spaceForStep = true;
  private tracking = false;

  constructor(layout: ReturnType<typeof createHunt>, private readonly opened: Set<number>,
    private readonly mode: ForestTrackingMode, private readonly callbacks: SurfaceCallbacks) {
    const walk = mode === 'walk';
    const direction = new DirectionalLight(0xfff0cb, 2);
    direction.position.set(-3, 6, 2);
    this.scene.add(direction, new HemisphereLight(0xffffff, 0x53623a, 2));
    this.camera.position.set(0, walk ? 0.78 : 0.56, walk ? 0.95 : 0);
    this.lookAtForest();
    this.experience = createHuntScene(layout, walk ? opened : new Set());
    void this.experience.ready.catch(() => undefined);
    this.scene.add(this.experience.root);
    this.experience.root.visible = false;
    void this.start();
  }

  private async start() {
    const { signal } = this.listeners;
    this.timer = window.setTimeout(() => this.fail('startup'), 20_000);
    try {
      // Safari needs these requests in the same user gesture that opens the session.
      void requestMotion(window.DeviceOrientationEvent as MotionPermission | undefined);
      if (this.mode === 'walk') void requestMotion(window.DeviceMotionEvent as MotionPermission | undefined);
      window.addEventListener('deviceorientation', this.orient, { signal });
      if (this.mode === 'walk') window.addEventListener('devicemotion', this.motion, { signal });
      window.addEventListener('pagehide', this.interrupt, { signal });
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.interrupt(); }, { signal });

      const camera = navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      const stream = await camera;
      if (signal.aborted) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.stream = stream;
      for (const track of stream.getVideoTracks()) track.addEventListener('ended', this.interrupt, { signal });
      Object.assign(this.video, { className: 'forest-browser-feed', muted: true, playsInline: true, autoplay: true, srcObject: stream });
      this.canvas.className = 'forest-browser-canvas forest-camera-render';
      this.canvas.addEventListener('webglcontextlost', this.interrupt, { signal });
      this.canvas.addEventListener('pointerdown', this.pointerDown, { signal });
      this.canvas.addEventListener('pointermove', this.pointerMove, { signal });
      this.canvas.addEventListener('pointerup', this.pointerUp, { signal });
      this.canvas.addEventListener('pointercancel', () => { this.gesture = undefined; }, { signal });
      document.body.append(this.video, this.canvas);
      await this.video.play();
      if (signal.aborted) return;
      this.renderer = new WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
      this.renderer.setClearColor(0, 0);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      await this.experience.ready;
      if (signal.aborted) return;
      clearTimeout(this.timer);
      this.experience.root.visible = true;
      this.tracking = true;
      this.callbacks.phase('tracking');
      this.frame = requestAnimationFrame(this.render);
    } catch (error) {
      const name = error instanceof Error ? error.name : '';
      this.fail(name === 'NotAllowedError' || name === 'NotFoundError' ? 'permission' : 'unavailable');
    }
  }

  private orient = (event: DeviceOrientationEvent) => {
    const angle = window.screen.orientation?.angle ?? Number(window.orientation ?? 0);
    if (!readDevicePose(event, angle, this.devicePose)) return;
    this.deviceAngles.setFromRotationMatrix(this.devicePose, 'YXZ');
    const { x, y } = this.deviceAngles;
    if (this.initialYaw === undefined && Math.abs(x) > 1.35) return;
    this.initialYaw ??= y;
    this.yaw = y - this.initialYaw;
    this.pitch = x;
    this.lookAtForest();
  };

  private lookAtForest() {
    this.camera.rotation.set(
      Math.max(-1.5, Math.min(1.5, this.pitch + this.dragPitch)),
      this.yaw + this.dragYaw,
      0,
      'YXZ',
    );
  }

  private motion = ({ acceleration }: DeviceMotionEvent) => {
    if (!this.tracking || !acceleration || ![acceleration.x, acceleration.y, acceleration.z].every(Number.isFinite)) return;
    const magnitude = Math.hypot(acceleration.x ?? 0, acceleration.y ?? 0, acceleration.z ?? 0);
    if (magnitude < 1.1) this.spaceForStep = true;
    if (!this.spaceForStep || magnitude < 2.3) return;
    this.spaceForStep = false;
    const now = performance.now();
    if (now - this.lastStep < 370) return;
    this.lastStep = now;
    this.advance();
  };

  advance() {
    if (!this.tracking || this.mode !== 'walk') return;
    const position = this.camera.position;
    const heading = this.camera.rotation.y;
    this.look.set(position.x - Math.sin(heading) * 0.55, 0, position.z - Math.cos(heading) * 0.55);
    const limit = forestHuntConfig.maxFloorRadius - 0.35;
    if (this.look.length() > limit) this.look.setLength(limit);
    position.x = this.look.x;
    position.z = this.look.z;
    if (this.look.length() < forestHuntConfig.floorRadius - 0.25) return;
    const sector = forestSector(position);
    if (this.opened.has(sector)) return;
    this.opened.add(sector);
    this.experience.openSector(sector);
    this.callbacks.regionOpened(sector);
  }

  private render = (now: number) => {
    if (!this.renderer || this.listeners.signal.aborted) return;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (width && height) {
      const ratio = this.renderer.getPixelRatio();
      if (this.canvas.width !== Math.floor(width * ratio) || this.canvas.height !== Math.floor(height * ratio)) {
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
      }
      this.experience.update((now - this.startAt) / 1000);
      this.renderer.render(this.scene, this.camera);
      if (this.selected) {
        const point = this.screenPoint(this.selected, this.canvas.getBoundingClientRect());
        if (point) this.callbacks.inspectPosition(point);
        else this.inspect(undefined);
      }
    }
    this.frame = requestAnimationFrame(this.render);
  };

  private screenPoint(creature: Object3D, bounds: DOMRect) {
    const point = creature.getWorldPosition(this.projected);
    point.y += 0.06;
    point.project(this.camera);
    if (Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) > 1) return;
    return { x: bounds.left + (point.x + 1) * bounds.width / 2, y: bounds.top + (1 - point.y) * bounds.height / 2 };
  }

  private pointerDown = ({ isPrimary, button, pointerId, clientX, clientY }: PointerEvent) => {
    if (!this.tracking || !isPrimary || button !== 0) return;
    this.gesture = { id: pointerId, x: clientX, y: clientY, dx: this.dragYaw, dy: this.dragPitch, moved: false };
    this.canvas.setPointerCapture(pointerId);
  };

  private pointerMove = ({ pointerId, clientX, clientY }: PointerEvent) => {
    const gesture = this.gesture;
    if (!gesture || gesture.id !== pointerId) return;
    const dx = clientX - gesture.x;
    const dy = clientY - gesture.y;
    gesture.moved ||= Math.hypot(dx, dy) > 10;
    if (gesture.moved) {
      this.dragYaw = gesture.dx + dx * 0.006;
      this.dragPitch = gesture.dy + dy * 0.006;
      this.lookAtForest();
    }
  };

  private pointerUp = (event: PointerEvent) => {
    this.pointerMove(event);
    const gesture = this.gesture;
    if (!gesture || gesture.id !== event.pointerId) return;
    this.gesture = undefined;
    if (gesture.moved) return;
    const bounds = this.canvas.getBoundingClientRect();
    const { clientX, clientY } = event;
    this.pointer.set((clientX - bounds.left) / bounds.width * 2 - 1, 1 - (clientY - bounds.top) / bounds.height * 2);
    this.ray.setFromCamera(this.pointer, this.camera);
    const targets = this.experience.targets;
    const hit = this.ray.intersectObjects([...targets.keys()], true)[0];
    let creature: Object3D | undefined = hit?.object;
    while (creature && !targets.has(creature)) creature = creature.parent ?? undefined;
    if (!creature) {
      let nearest = 24;
      for (const target of targets.keys()) {
        const point = this.screenPoint(target, bounds);
        if (!point) continue;
        const distance = Math.hypot(point.x - clientX, point.y - clientY);
        if (distance >= nearest) continue;
        nearest = distance;
        creature = target;
      }
    }
    this.inspect(creature === this.selected ? undefined : creature);
  };

  private inspect(creature: Object3D | undefined) {
    const point = creature && this.screenPoint(creature, this.canvas.getBoundingClientRect());
    this.selected = point ? creature : undefined;
    if (point) this.callbacks.inspectPosition(point);
    this.callbacks.inspect(this.selected && this.experience.targets.get(this.selected)?.species);
  }

  private interrupt = () => this.fail('interrupted');

  private fail(reason: SurfaceError) {
    if (!this.listeners.signal.aborted) this.callbacks.error(reason);
  }

  close() {
    this.listeners.abort();
    clearTimeout(this.timer);
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
    this.stream?.getTracks().forEach((track) => track.stop());
    this.video.pause();
    this.video.srcObject = null;
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.video.remove();
    this.canvas.remove();
    this.experience.dispose();
    return Promise.resolve(true);
  }
}
