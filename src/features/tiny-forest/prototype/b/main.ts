import { DirectionalLight, HemisphereLight, Matrix4, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { readRigidPose } from '../../floorTracking';
import { createTrialScene } from '../scene';
import { SurfaceTrial, type Point } from './surface-trial';

const sdkSource = 'https://cdn.jsdelivr.net/npm/@onirix/ar-engine-sdk@1.11.1/+esm';
const form = document.querySelector<HTMLFormElement>('#start-form')!;
const token = document.querySelector<HTMLInputElement>('#token')!;
const tokenLabel = document.querySelector<HTMLLabelElement>('label[for="token"]')!;
const launch = document.querySelector<HTMLButtonElement>('#launch')!;
const preview = document.querySelector<HTMLButtonElement>('#preview')!;
const stop = document.querySelector<HTMLButtonElement>('#stop')!;
const mark = document.querySelector<HTMLButtonElement>('#mark')!;
const jump = document.querySelector<HTMLButtonElement>('#jump')!;
const exportButton = document.querySelector<HTMLButtonElement>('#export')!;
const pick = document.querySelector<HTMLButtonElement>('#pick')!;
const status = document.querySelector<HTMLElement>('#status')!;
const metrics = document.querySelector<HTMLOutputElement>('#metrics')!;
const reticle = document.querySelector<HTMLElement>('#reticle')!;

interface OnirixEngine {
  init(config: { mode: string; disableWebXR: boolean; disableWorldTracking: boolean }): Promise<HTMLCanvasElement>;
  getCameraParameters(): { fov: number; aspect: number };
  subscribe(event: string, listener: (payload: unknown) => void): void;
  start(): void | Promise<void>;
  stop(): void | Promise<void>;
  destroy(): void | Promise<void>;
}

interface OnirixSDK {
  new (projectToken: string): OnirixEngine;
  TrackingMode: { Surface: string };
  Events: Record<'OnFrame' | 'OnPose' | 'OnResize' | 'OnHitTestResult', string>;
}

type Mode = 'onirix-slam' | 'desktop-scripted';
const message = (value: string) => { status.textContent = value; };
let Constructor: OnirixSDK | undefined;
let active: Trial | undefined;
let lastReport: object | undefined;
let loading = false;

class Trial {
  readonly scene = new Scene();
  readonly experience = createTrialScene();
  readonly surface = new SurfaceTrial();
  readonly camera = new PerspectiveCamera(52, 1, 0.05, 30);
  readonly startedAt = performance.now();
  readonly sampling = new Matrix4();
  readonly projectedBug = new Vector3();
  readonly timings: number[] = [];
  readonly offsets: { atMs: number; x: number; y: number; returnShiftPx: number }[] = [];
  readonly jumps: number[] = [];
  engine: OnirixEngine | undefined;
  renderer: WebGLRenderer | undefined;
  firstVisibleAt: number | undefined;
  firstFrameAt: number | undefined;
  previousFrameAt: number | undefined;
  lastMetricsAt = 0;
  frameCount = 0;
  badPoses = 0;
  cancelled = false;
  ready = false;
  animation = 0;
  watchdog = 0;

  constructor(readonly mode: Mode) {
    this.scene.add(this.experience.root, new HemisphereLight('#fff1cb', '#597a42', 2));
    const sun = new DirectionalLight('#ffffff', 2);
    sun.position.set(-2, 4, 3);
    this.scene.add(sun);
    this.experience.root.visible = false;
  }

  setupRenderer(canvas: HTMLCanvasElement) {
    const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false });
    renderer.setClearColor('#000000', 0);
    renderer.setPixelRatio(1);
    this.renderer = renderer;
  }

  projectBug() {
    const canvas = this.renderer?.domElement;
    if (!canvas || !this.experience.root.visible) return;
    const cameraPoint = this.experience.ladybug.getWorldPosition(this.projectedBug);
    cameraPoint.applyMatrix4(this.camera.matrixWorldInverse);
    if (cameraPoint.z >= -this.camera.near) return;
    cameraPoint.applyMatrix4(this.camera.projectionMatrix);
    if (Math.max(Math.abs(cameraPoint.x), Math.abs(cameraPoint.y), Math.abs(cameraPoint.z)) > 1) return;
    const rect = canvas.getBoundingClientRect();
    return {
      x: rect.left + rect.width * (cameraPoint.x + 1) / 2,
      y: rect.top + rect.height * (1 - cameraPoint.y) / 2,
    };
  }

  async loadModels() {
    await this.experience.ready;
    this.ready = true;
  }

  async runSDK(SDK: OnirixSDK, projectToken: string) {
    const engine = new SDK(projectToken);
    this.engine = engine;
    const canvas = await engine.init({
      mode: SDK.TrackingMode.Surface, disableWebXR: true, disableWorldTracking: false,
    });
    if (this.cancelled) return;
    this.setupRenderer(canvas);
    this.camera.matrixAutoUpdate = false;
    const resize = () => {
      const params = engine.getCameraParameters();
      this.camera.fov = params.fov;
      this.camera.aspect = params.aspect;
      this.camera.updateProjectionMatrix();
      this.renderer?.setSize(canvas.width, canvas.height, false);
    };
    resize();
    engine.subscribe(SDK.Events.OnResize, resize);
    engine.subscribe(SDK.Events.OnPose, (raw) => {
      if (this.cancelled) return;
      if (!(Array.isArray(raw) || ArrayBuffer.isView(raw)) ||
        !readRigidPose(raw as ArrayLike<number>, this.sampling)) {
        this.badPoses += 1;
        return;
      }
      // The vendor's Three.js surface sample assigns this pose to camera.matrix.
      this.camera.matrix.copy(this.sampling);
      this.camera.matrixWorldNeedsUpdate = true;
      this.surface.pose(performance.now());
    });
    engine.subscribe(SDK.Events.OnHitTestResult, (hit) => {
      if (this.cancelled || !this.ready || this.surface.anchor) return;
      const position = (hit as { position?: Point } | undefined)?.position;
      const fixed = this.surface.hit(position, performance.now());
      if (!fixed) return;
      this.experience.root.position.set(fixed.x, fixed.y, fixed.z);
      reticle.hidden = true;
      message('Đã chọn một điểm. Giữ nguyên vị trí neo trong lượt này.');
      try {
        void Promise.resolve(engine.start()).catch(() => fail('Onirix không bắt đầu được world tracking.'));
      } catch {
        fail('Onirix không bắt đầu được world tracking.');
      }
    });
    engine.subscribe(SDK.Events.OnFrame, () => this.render(performance.now()));
    this.watchdog = window.setInterval(() => {
      if (!this.experience.root.visible || this.surface.visible(performance.now())) return;
      this.experience.root.visible = false;
      this.renderer?.clear();
      message('Pose đã ngừng cập nhật. Hướng máy về vùng vừa quét.');
      this.showMetrics(performance.now());
    }, 100);
    await this.loadModels();
    if (this.cancelled) return;
    reticle.hidden = false;
    message('Hướng camera xuống bề mặt có họa tiết và quét nhẹ. Cảnh tự xuất hiện khi điểm ngắm ổn định.');
  }

  async runPreview() {
    const canvas = document.createElement('canvas');
    canvas.className = 'preview';
    document.body.prepend(canvas);
    this.setupRenderer(canvas);
    this.experience.root.position.set(0, 0, 0);
    await this.loadModels();
    if (this.cancelled) return;
    const simulationStart = performance.now();
    const animate = (now: number) => {
      if (this.cancelled) return;
      const t = (now - simulationStart) / 1000;
      const phase = Math.floor(t / 4) % 5;
      const amount = Math.sin(Math.PI * (t % 4) / 4);
      const width = window.innerWidth;
      const height = window.innerHeight;
      if (canvas.width !== width || canvas.height !== height) {
        this.renderer?.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
      }
      this.surface.hit({ x: 0, y: 0, z: 0 }, now);
      this.camera.position.set(phase === 1 ? amount : 0, 0.9, phase === 2 ? 1.3 - 0.5 * amount : 1.3);
      this.camera.lookAt(this.camera.position.x, 0.12, 0);
      if (phase === 0) this.camera.rotateY(Math.PI / 2 * amount);
      if (phase === 3) this.camera.rotateX(1.1 * amount);
      if (!(phase === 4 && amount > 0.4)) this.surface.pose(now);
      const steps = ['Lia 90° rồi quay lại', 'Ngang 1 m rồi quay lại', 'Tiến gần rồi lùi', 'Ra ngoài khung rồi quay lại', 'Ngắt rồi khôi phục pose'];
      message(`Mô phỏng pose · ${steps[phase]}`);
      this.render(now);
      this.animation = requestAnimationFrame(animate);
    };
    this.animation = requestAnimationFrame(animate);
  }

  render(now: number) {
    if (this.cancelled || !this.renderer) return;
    this.firstFrameAt ??= now;
    if (this.previousFrameAt !== undefined && this.timings.length < 18_000) {
      this.timings.push(now - this.previousFrameAt);
    }
    this.previousFrameAt = now;
    this.frameCount += 1;
    const wasVisible = this.experience.root.visible;
    this.experience.root.visible = this.ready && this.surface.visible(now);
    this.experience.update(this.firstVisibleAt === undefined ? 0 : (now - this.firstVisibleAt) / 1000);
    this.renderer.render(this.scene, this.camera);
    if (this.firstVisibleAt === undefined && this.projectBug()) this.firstVisibleAt = now;
    if (this.mode === 'onirix-slam' && this.experience.root.visible && !wasVisible) {
      message(this.surface.poseResumptions
        ? 'Pose đã trở lại. Hãy chấm mốc để kiểm tra vị trí.'
        : 'Đã hiện cảnh. Chấm một mốc thực trước và sau mỗi động tác.');
    } else if (this.mode === 'onirix-slam' && wasVisible && !this.experience.root.visible) {
      message('Pose đã ngừng cập nhật. Hướng máy về vùng vừa quét.');
    }
    if (now - this.lastMetricsAt >= 500) this.showMetrics(now);
  }

  showMetrics(now: number) {
    this.lastMetricsAt = now;
    metrics.hidden = false;
    const cameraDelay = this.firstVisibleAt === undefined || this.firstFrameAt === undefined
      ? '—' : Math.round(this.firstVisibleAt - this.firstFrameAt);
    const elapsed = this.previousFrameAt === undefined || this.firstFrameAt === undefined
      ? 0 : this.previousFrameAt - this.firstFrameAt;
    const fps = elapsed > 0 ? ((this.frameCount - 1) * 1000 / elapsed).toFixed(1) : '—';
    const shift = this.offsets.at(-1)?.returnShiftPx.toFixed(1) ?? '—';
    metrics.textContent = `Khung đầu → sinh vật ${cameraDelay} ms · ${fps} FPS callback · ${this.surface.poseGaps} đợt ngừng pose · ${this.surface.poseResumptions} đợt pose trở lại · ${this.jumps.length} lần báo nhảy · lệch ${shift} px`;
  }

  report() {
    const intervals = [...this.timings].sort((a, b) => a - b);
    const p95 = intervals[Math.max(0, Math.ceil(intervals.length * 0.95) - 1)];
    const elapsed = this.firstFrameAt === undefined || this.previousFrameAt === undefined
      ? 0 : this.previousFrameAt - this.firstFrameAt;
    return {
      mode: this.mode,
      userAgent: navigator.userAgent,
      cameraFirstCallbackFromTapMs: this.firstFrameAt === undefined ? null : this.firstFrameAt - this.startedAt,
      firstVisibleFromTapMs: this.firstVisibleAt === undefined ? null : this.firstVisibleAt - this.startedAt,
      firstVisibleFromFirstCallbackMs: this.firstVisibleAt === undefined || this.firstFrameAt === undefined
        ? null : this.firstVisibleAt - this.firstFrameAt,
      frames: this.frameCount,
      meanCallbackFps: elapsed > 0 ? (this.frameCount - 1) * 1000 / elapsed : null,
      p95CallbackIntervalMs: p95 ?? null,
      appPoseGaps: this.surface.poseGaps,
      appPoseResumptions: this.surface.poseResumptions,
      rejectedPoseMessages: this.badPoses,
      markedJumpMs: this.jumps,
      referenceOffsets: this.offsets,
      viewportCssPixels: { width: window.innerWidth, height: window.innerHeight },
    };
  }

  async dispose() {
    this.cancelled = true;
    clearInterval(this.watchdog);
    cancelAnimationFrame(this.animation);
    this.renderer?.dispose();
    if (this.mode === 'desktop-scripted') this.renderer?.domElement.remove();
    try {
      await this.engine?.stop();
    } finally {
      await this.engine?.destroy();
    }
  }
}

function run(mode: Mode) {
  const trial = new Trial(mode);
  lastReport = undefined;
  active = trial;
  stop.hidden = false;
  exportButton.hidden = false;
  preview.hidden = true;
  form.hidden = true;
  mark.hidden = mode !== 'onirix-slam';
  jump.hidden = mode !== 'onirix-slam';
  return trial;
}

async function finish(detail: string) {
  const trial = active;
  if (!trial) return;
  active = undefined;
  lastReport = trial.report();
  reticle.hidden = pick.hidden = mark.hidden = jump.hidden = stop.hidden = true;
  message(detail);
  try {
    await trial.dispose();
  } catch {
    message(`${detail} Nếu camera còn hoạt động, hãy tải lại trang.`);
  } finally {
    form.hidden = preview.hidden = false;
  }
}

function fail(detail: string) {
  if (active) void finish(detail);
  else message(detail);
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (active || loading) return;
  if (!Constructor) {
    loading = launch.disabled = preview.disabled = true;
    message('Đang tải Onirix Engine cho lượt thử.');
    try {
      const { default: SDK } = await import(/* @vite-ignore */ sdkSource) as { default: OnirixSDK };
      Constructor = SDK;
      tokenLabel.hidden = token.hidden = token.disabled = false;
      token.required = true;
      launch.textContent = 'Mở camera sau';
      message('SDK đã sẵn sàng. Nhập token và nhấn Mở camera sau để cấp quyền camera và chuyển động.');
    } catch {
      message('Chưa tải được Onirix Engine từ CDN. Kiểm tra kết nối rồi thử lại.');
    } finally {
      loading = launch.disabled = preview.disabled = false;
    }
    return;
  }
  if (location.protocol !== 'https:' || !navigator.mediaDevices?.getUserMedia) {
    message('Mở bản thử qua HTTPS có chứng chỉ được thiết bị tin cậy để dùng camera.');
    return;
  }
  const projectToken = token.value.trim();
  if (!projectToken) return;
  token.value = '';
  const trial = run('onirix-slam');
  message('Đang mở camera sau và cảm biến chuyển động.');
  try {
    await trial.runSDK(Constructor, projectToken);
  } catch (error) {
    if (active !== trial) return;
    const name = error instanceof Error ? error.name : (error as { name?: string } | null)?.name;
    const explanation = {
      CAMERA_ERROR: 'Onirix chưa mở được camera sau. Kiểm tra quyền camera trong Safari.',
      SENSORS_ERROR: 'Onirix cần quyền truy cập cảm biến chuyển động.',
      LICENSE_ERROR: 'Onirix chưa chấp nhận token dự án hoặc tên miền của lượt thử.',
    }[name ?? ''];
    fail(explanation ?? 'Chưa khởi chạy được Onirix hoặc mô hình 3D trên thiết bị này.');
  }
});

preview.addEventListener('click', () => {
  if (active || loading) return;
  message('Đang tải mô hình cho cảnh mô phỏng.');
  const trial = run('desktop-scripted');
  void trial.runPreview().catch(() => {
    if (active === trial) fail('Chưa mở được mô phỏng WebGL hoặc tài sản 3D.');
  });
});
stop.addEventListener('click', () => void finish('Đã dừng lượt. Có thể tải số đo JSON.'));
window.addEventListener('pagehide', () => { void finish('Đã dừng lượt khi rời trang.'); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && active?.mode === 'onirix-slam') void finish('Trang chuyển nền nên lượt đo đã dừng.');
});
mark.addEventListener('click', () => {
  if (!active?.projectBug()) {
    message('Cần thấy bọ rùa trong khung trước khi chọn mốc.');
    return;
  }
  pick.hidden = false;
  message('Chạm vào cùng một chi tiết thật gần bọ rùa trong mỗi lần đo.');
});
pick.addEventListener('pointerdown', (event) => {
  pick.hidden = true;
  const point = active?.projectBug();
  if (!active || !point) {
    message('Không thấy bọ rùa, hãy về vị trí quan sát rồi chấm lại.');
    return;
  }
  const x = point.x - event.clientX;
  const y = point.y - event.clientY;
  const initial = active.offsets[0] ?? { x, y };
  active.offsets.push({
    x, y, atMs: performance.now() - active.startedAt, returnShiftPx: Math.hypot(x - initial.x, y - initial.y),
  });
  message(`Đã lưu mốc thứ ${active.offsets.length}. Chấm lại từ góc và khoảng cách ban đầu.`);
  active.showMetrics(performance.now());
});
jump.addEventListener('click', () => {
  if (!active) return;
  active.jumps.push(performance.now() - active.startedAt);
  active.showMetrics(performance.now());
});
exportButton.addEventListener('click', () => {
  const report = active?.report() ?? lastReport;
  if (!report) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'bioquest-b-metrics.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
});

if (new URLSearchParams(location.search).has('preview')) preview.click();
