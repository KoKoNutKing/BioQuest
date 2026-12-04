import { useFrame, useThree, type CanvasProps } from '@react-three/fiber';
import { ZapparCamera, ZapparCanvas as SdkCanvas } from '@zappar/zappar-react-three-fiber';
import { browserIncompatible, InstantWorldTracker, loadedPromise, Pipeline, type Camera } from '@zappar/zappar-threejs';
import { AnchorStatus, CustomAnchor, PlaneOrientation, TransformOrientation, WorldScaleMode, WorldTracker, WorldTrackerQuality, type WorldAnchor } from '@zappar/zappar';
import { Component, useCallback, useEffect, useRef, useState, type ComponentType, type MouseEvent, type ReactNode } from 'react';
import { Matrix4, Vector3, type Group } from 'three';
import { AnchorTracking, EstimatedFloor, FloorLock, floorIntersection, readRigidPose, selectFloor, type FloorCandidate } from '../../floorTracking';
import { createTrialScene } from '../scene';
import { floorOffsetInWorld, poseInWorld } from './poseMath';
import { Measurement } from './measurement';
import './trial.css';

const ZapparCanvas = SdkCanvas as ComponentType<CanvasProps>;
const tracked = AnchorStatus.ANCHOR_STATUS_TRACKING;
type Mode = 'instant' | 'world-parent' | 'world-fixed';
type Sources = { rearCamera?: string };
type Stage = 'loading' | 'ready' | 'permission' | 'running' | 'stopped' | 'error';
type Frame = { image: ImageBitmap | ImageData | VideoFrame; width: number; height: number; number: number; now: number };
export type EnvironmentTrial = {
  observe(frame: Frame): void;
  choose(candidate: FloorCandidate, now: number): 'place' | 'wait';
  details(): unknown;
  dispose(): void;
};

async function cameraPermission(isCurrent: () => boolean): Promise<Sources> {
  const orientation = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<PermissionState>;
  };
  if (orientation?.requestPermission && await orientation.requestPermission() !== 'granted') {
    throw new Error('Safari chưa cấp quyền chuyển động.');
  }
  if (!isCurrent()) throw new Error('Lượt thử đã dừng.');
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false,
  });
  const rearCamera = stream.getVideoTracks()[0]?.getSettings().deviceId;
  stream.getTracks().forEach((track) => track.stop());
  return { rearCamera };
}

class SceneBoundary extends Component<{ onFailure(message: string): void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { this.props.onFailure(error.message); }
  render() { return this.state.failed ? null : this.props.children; }
}

function TrackingScene({ source, mode, measurement, environment, stop, status }: {
  source: Sources;
  mode: Mode;
  measurement: Measurement;
  environment?: EnvironmentTrial;
  stop: (message: string) => void;
  status: (text: string) => void;
}) {
  const [pipeline] = useState(() => new Pipeline());
  const [scene] = useState(createTrialScene);
  const [tracker] = useState(() => ({
    lock: new FloorLock(), estimated: new EstimatedFloor(), tracking: new AnchorTracking(),
    worldPose: new Matrix4(), cameraPose: new Matrix4(), renderPose: new Matrix4(),
    world: undefined as WorldTracker | undefined,
    instant: undefined as InstantWorldTracker | undefined,
    anchor: undefined as CustomAnchor | undefined,
    parent: undefined as WorldAnchor | undefined,
    frame: 0, lastAt: 0, cameraFrame: 0, poseFrame: 0, nextPlane: 0, nextRgb: 0, nextStatus: 0,
    firstCameraAt: undefined as number | undefined,
    candidateAt: undefined as number | undefined,
    sawBoundary: false, modelsReady: false, inView: false,
  }));
  const cameraRef = useRef<Camera>(null);
  const groupRef = useRef<Group>(null);
  const canvas = useThree(({ gl }) => gl.domElement);
  const invalidate = useThree((state) => state.invalidate);
  const renderScene = useThree((state) => state.scene);

  useEffect(() => {
    const camera = cameraRef.current;
    if (!camera) return;
    let mounted = true;
    const observeCameraFrame = () => { tracker.cameraFrame = pipeline.frameNumber(); };
    camera.onCameraPoseUpdate.bind(observeCameraFrame);
    const oldAfterRender = renderScene.onAfterRender;
    renderScene.onAfterRender = () => {
      const now = performance.now();
      measurement.draw(now, tracker.poseFrame, tracker.cameraFrame, tracker.inView);
    };
    tracker.lastAt = performance.now();
    const initialTimeout = window.setTimeout(() => {
      if (tracker.firstCameraAt === undefined) stop('12 giây chưa có hình từ camera Zappar.');
    }, 12_000);
    const interval = window.setInterval(() => { if (!document.hidden) invalidate(); }, 1000 / 30);
    if (environment) pipeline.cameraFrameDataRGBEnabled = true;
    camera.start(false);
    scene.ready.then(() => {
      if (mounted) tracker.modelsReady = true;
    }).catch(() => {
      if (mounted) stop('Chưa tải được mô hình bọ rùa hoặc bướm.');
    });
    const hide = () => { if (document.hidden) stop('Trang đã ra nền.'); };
    const leave = () => stop('Đã rời trang.');
    const contextLost = () => stop('Mất ngữ cảnh WebGL.');
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    canvas.addEventListener('webglcontextlost', contextLost);
    return () => {
      mounted = false;
      renderScene.onAfterRender = oldAfterRender;
      window.clearTimeout(initialTimeout);
      window.clearInterval(interval);
      camera.onCameraPoseUpdate.unbind(observeCameraFrame);
      camera.stop();
      tracker.anchor?.destroy();
      tracker.instant?.destroy();
      tracker.world?.destroy();
      camera.dispose();
      pipeline.destroy();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', leave);
      canvas.removeEventListener('webglcontextlost', contextLost);
    };
  }, [cameraRef, canvas, environment, invalidate, measurement, pipeline, renderScene, scene, stop, tracker]);

  function placeWorld(world: WorldTracker, camera: Camera, now: number, scanAge: number) {
    if (scanAge < 1400 || now < tracker.nextPlane) return;
    tracker.nextPlane = now + 100;
    const surfaces = [...world.planes.values()].flatMap((plane) => {
      if (plane.status !== tracked || plane.orientation !== PlaneOrientation.PLANE_ORIENTATION_HORIZONTAL) return [];
      if (plane.polygon.length >= 6) tracker.sawBoundary = true;
      const pose = new Matrix4();
      return readRigidPose(plane.poseCameraRelative(false), pose)
        ? [{ id: plane.id, horizontal: true, polygon: plane.polygon, pose }] : [];
    });
    const best = selectFloor(surfaces, tracker.worldPose, camera.projectionMatrix);
    const ground = world.groundAnchor;
    const fallbackPose = new Matrix4();
    const estimate = !tracker.sawBoundary && scanAge >= 8500 && ground.status === tracked
      && readRigidPose(ground.poseCameraRelative(false), fallbackPose)
      ? floorIntersection(fallbackPose, new Vector3(0, 1, 0).transformDirection(tracker.worldPose)) : undefined;
    const fallback = estimate && {
      id: ground.id, area: 0, below: estimate.below, point: estimate.focus.setY(0), compared: false,
      worldPoint: estimate.focus.clone().applyMatrix4(fallbackPose).applyMatrix4(tracker.worldPose.clone().invert()),
    };
    const candidate = best ?? fallback;
    if (candidate && environment) {
      tracker.candidateAt ??= now;
      const decision = environment.choose(candidate, now);
      if (decision === 'wait' && now - tracker.candidateAt < 5000) {
        tracker.lock.observe(undefined, now);
        return;
      }
    }
    const parent = candidate && (candidate.area > 0 ? world.planes.get(candidate.id) : ground);
    const parentPose = new Matrix4();
    if (!parent || (mode === 'world-fixed' && !readRigidPose(parent.poseCameraRelative(false), parentPose))) {
      tracker.lock.observe(undefined, now);
      return;
    }
    const chosen = tracker.lock.observe(candidate, now);
    if (!chosen) return;
    const anchor = new CustomAnchor(world);
    if (mode === 'world-fixed') {
      const pose = floorOffsetInWorld(tracker.worldPose, parentPose, chosen.point);
      anchor.setPose(new Float32Array(pose.elements));
    } else {
      anchor.setPoseFromAnchorOffset(parent, chosen.point.x, 0, chosen.point.z, TransformOrientation.PARENT);
    }
    tracker.anchor = anchor;
    tracker.parent = parent;
    measurement.anchorWrites++;
    measurement.placement = chosen.area === 0 ? 'ground' : chosen.compared ? 'planes' : 'plane';
    measurement.event(now, `Chốt ${measurement.placement} · ${anchor.id} · mặt ${parent.id}`);
  }

  useFrame(() => {
    const camera = cameraRef.current;
    const group = groupRef.current;
    if (!camera || !group || document.hidden) return;
    const now = performance.now();
    const frame = pipeline.frameNumber();
    const fresh = frame > 0 && frame !== tracker.frame;
    if (fresh) {
      tracker.frame = frame;
      tracker.lastAt = now;
      tracker.firstCameraAt ??= now;
      measurement.camera(now);
      if (environment && now >= tracker.nextRgb) {
        tracker.nextRgb = now + 400;
        try {
          const rgb = pipeline.cameraFrameDataRGB();
          const image: unknown = rgb?.frame;
          if (rgb && ((typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) || image instanceof ImageData
              || (typeof VideoFrame !== 'undefined' && image instanceof VideoFrame))) {
            environment.observe({ image, width: rgb.width, height: rgb.height, number: frame, now });
          } else measurement.missingRgbSamples++;
        } catch {
          measurement.missingRgbSamples++;
        }
      }
    }
    const frameAge = now - tracker.lastAt;
    if (!fresh && frameAge < 450) return;
    const age = now - (tracker.firstCameraAt ?? now);
    if (tracker.firstCameraAt !== undefined && frameAge >= (measurement.placement ? 8500 : 2500)) {
      if (measurement.placement) measurement.rescanRequests++;
      stop('Camera ngừng cập nhật. Kết thúc lượt đo và quét lại.');
      return;
    }
    if (!tracker.world && !tracker.instant && fresh && age >= 500) {
      try {
        if (mode === 'instant') tracker.instant = new InstantWorldTracker(pipeline);
        else {
          tracker.world = new WorldTracker(pipeline);
          tracker.world.resetIfLimitedForMS = 0;
          tracker.world.horizontalPlaneDetectionEnabled = true;
          tracker.world.scaleMode = WorldScaleMode.ABSOLUTE;
        }
      } catch (error) {
        stop(error instanceof Error ? error.message : 'Không khởi tạo được tracker.');
        return;
      }
    }
    const { world, instant } = tracker;
    const good = fresh && (mode === 'instant' || world?.quality === WorldTrackerQuality.WORLD_TRACKER_QUALITY_GOOD);
    const hasWorld = !!world && world.worldAnchor.status === tracked
      && readRigidPose(world.worldAnchor.poseCameraRelative(false), tracker.worldPose);
    if (world && !tracker.anchor) {
      if (good && hasWorld) placeWorld(world, camera, now, age);
      else tracker.lock.observe(undefined, now);
    }
    if (instant && !measurement.placement) {
      const attitude = fresh && readRigidPose(pipeline.cameraPoseWithAttitude(false), tracker.cameraPose)
        ? tracker.cameraPose : undefined;
      const depth = tracker.estimated.observe(attitude, now);
      if (depth !== undefined) {
        instant.setAnchorPoseFromCameraOffset(0, 0, -depth);
        measurement.placement = 'instant';
        measurement.anchorWrites++;
        measurement.event(now, 'Chốt vị trí ước lượng bằng góc máy');
      }
      if (now < tracker.nextStatus) return;
    }

    const anchor = tracker.anchor ?? (measurement.placement ? instant?.anchor : undefined);
    const anchorStatus = tracker.anchor?.status;
    const reliable = !!anchor && good && (mode === 'instant' || anchorStatus === tracked)
      && readRigidPose(anchor.poseCameraRelative(false), tracker.renderPose)
      && readRigidPose(camera.rawPose, tracker.cameraPose);
    const previous = tracker.tracking.state;
    const phase = anchor ? tracker.tracking.update(reliable,
      (mode === 'instant' && !reliable && tracker.tracking.canInteract)
      || anchorStatus === AnchorStatus.ANCHOR_STATUS_STOPPED, now) : 'scanning';
    const quality = fresh ? world ? WorldTrackerQuality[world.quality].replace('WORLD_TRACKER_QUALITY_', '') : 'Instant'
      : 'khung cũ';
    if (anchor && phase !== previous) {
      if (previous === 'tracking' && phase !== 'tracking') measurement.trackingLosses++;
      if (phase === 'rescan') measurement.rescanRequests++;
      measurement.event(now, `${phase} · ${quality}`);
    }
    group.visible = reliable && tracker.tracking.canInteract && tracker.modelsReady;
    tracker.inView = false;
    let bugCssPx: [number, number] | undefined;
    if (reliable && hasWorld) {
      const local = new Vector3().setFromMatrixPosition(poseInWorld(tracker.worldPose, tracker.renderPose));
      const parentPose = new Matrix4();
      if (tracker.parent?.status === tracked && readRigidPose(tracker.parent.poseCameraRelative(false), parentPose)) {
        measurement.compareMap(local,
          new Vector3().setFromMatrixPosition(poseInWorld(tracker.worldPose, parentPose)),
          new Vector3().setFromMatrixPosition(poseInWorld(parentPose, tracker.renderPose)));
      } else measurement.compareMap(local);
    } else {
      measurement.compareMap();
    }
    if (group.visible) {
      group.matrix.multiplyMatrices(tracker.cameraPose, tracker.renderPose);
      group.matrixWorldNeedsUpdate = true;
      tracker.poseFrame = frame;
      scene.update((now - (measurement.firstSeenAt ?? now)) / 1000);
      const bugInCamera = scene.ladybug.position.clone().applyMatrix4(tracker.renderPose);
      const inFront = bugInCamera.z < 0;
      bugInCamera.applyMatrix4(camera.projectionMatrix);
      tracker.inView = inFront && Math.max(Math.abs(bugInCamera.x), Math.abs(bugInCamera.y), Math.abs(bugInCamera.z)) <= 1;
      if (tracker.inView) {
        bugCssPx = [(bugInCamera.x * 0.5 + 0.5) * canvas.clientWidth, (0.5 - bugInCamera.y * 0.5) * canvas.clientHeight];
      }
    } else {
      tracker.poseFrame = 0;
    }
    const namedAnchorStatus = anchorStatus === undefined ? undefined : AnchorStatus[anchorStatus].replace('ANCHOR_STATUS_', '');
    measurement.sample = {
      atMs: Math.round(now - measurement.start), cameraFrame: frame, sdkQuality: quality,
      anchorId: tracker.anchor?.id ?? (measurement.placement === 'instant' ? 'instant' : undefined),
      anchorStatus: namedAnchorStatus, tracking: phase, bugCssPx, visible: tracker.inView,
    };
    if (now >= tracker.nextStatus) {
      tracker.nextStatus = now + 400;
      status(`${phase} · khung ${frame} · ${quality}${namedAnchorStatus ? ' · ' + namedAnchorStatus : ''}`);
    }
  }, 0);

  return <>
    <ZapparCamera ref={cameraRef} pipeline={pipeline} sources={source} start={false} permissionRequest={false} />
    <hemisphereLight args={['#fff1cb', '#597a42', 2]} />
    <directionalLight position={[-2, 4, 3]} intensity={2} />
    <group ref={groupRef} matrixAutoUpdate={false} visible={false}><primitive object={scene.root} /></group>
  </>;
}

const checkpointSteps = ['Chốt ban đầu', 'Về sau lia 90°', 'Bước ngang khoảng 1 m', 'Tiến gần rồi lùi', 'Khuất vài giây rồi quay lại'];

export function Trial({ createEnvironment }: { createEnvironment?: () => EnvironmentTrial }) {
  const query = new URLSearchParams(location.search);
  const mode = useRef<Mode>(createEnvironment || query.get('track') === 'world-parent' ? 'world-parent'
    : query.get('track') === 'world-fixed' ? 'world-fixed' : 'instant').current;
  const [stage, setStage] = useState<Stage>('loading');
  const [status, setStatus] = useState('Đang tải Zappar.');
  const [source, setSource] = useState<Sources>();
  const [record, setRecord] = useState<Measurement>();
  const [output, setOutput] = useState('');
  const [ai, setAi] = useState(query.get('ai') !== 'off' && !!createEnvironment);
  const [step, setStep] = useState(checkpointSteps[0]);
  const [picked, setPicked] = useState('');
  const environment = useRef<EnvironmentTrial | undefined>(undefined);
  const active = useRef<Measurement | undefined>(undefined);
  const generation = useRef(0);

  useEffect(() => {
    let mounted = true;
    const fail = (message: string) => {
      if (mounted) {
        setStatus(message);
        setStage('error');
      }
    };
    const timeout = window.setTimeout(() => fail('Tải Zappar quá 12 giây.'), 12_000);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      window.clearTimeout(timeout);
      fail('Mở trang qua HTTPS hoặc localhost và cấp quyền camera.');
    } else {
      loadedPromise().then(() => {
        window.clearTimeout(timeout);
        if (!mounted) return;
        if (browserIncompatible()) fail('Trình duyệt này chưa hỗ trợ Zappar.');
        else {
          setStatus('Hướng camera xuống một vùng nền có chi tiết. Quét nhẹ và giữ iPhone yên một lát.');
          setStage('ready');
        }
      }).catch(() => {
        window.clearTimeout(timeout);
        fail('Chưa tải được Zappar.');
      });
    }
    return () => { mounted = false; window.clearTimeout(timeout); ++generation.current; environment.current?.dispose(); };
  }, []);

  const stop = useCallback((message: string) => {
    const measurement = active.current;
    if (!measurement) return;
    ++generation.current;
    measurement.event(performance.now(), message);
    setOutput(JSON.stringify(measurement.report(environment.current?.details()), null, 2));
    environment.current?.dispose();
    environment.current = undefined;
    active.current = undefined;
    setStatus(message);
    setSource(undefined);
    setStage('stopped');
  }, []);

  async function start() {
    const attempt = ++generation.current;
    const measurement = new Measurement(performance.now(), mode, ai);
    active.current = measurement;
    setRecord(measurement);
    setOutput('');
    setPicked('');
    setStep(checkpointSteps[0]);
    setStatus('Đang xin quyền camera và chuyển động.');
    setStage('permission');
    try {
      const sources = await cameraPermission(() => attempt === generation.current);
      if (attempt !== generation.current) return;
      if (ai && createEnvironment) environment.current = createEnvironment();
      setStatus('Đang mở luồng camera Zappar.');
      setSource(sources);
      setStage('running');
    } catch (error) {
      if (attempt !== generation.current) return;
      stop(error instanceof Error ? error.message : 'Chưa mở được camera.');
    }
  }

  function recordCheckpoint(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof HTMLCanvasElement) || !record?.sample) return;
    const rect = event.target.getBoundingClientRect();
    record.checkpoint(step, [Math.round(event.clientX - rect.left), Math.round(event.clientY - rect.top)]);
    setPicked(step);
  }

  return <article className="zappar-trial">
    <h1>{createEnvironment ? 'BioQuest C · Nhận diện môi trường' : 'BioQuest A · Đo tracking Zappar'}</h1>
    {!createEnvironment && <nav aria-label="Biến thể tracker">
      <a href="?track=instant" aria-current={mode === 'instant' ? 'page' : undefined}>Instant hiện tại</a>{' · '}
      <a href="?track=world-parent" aria-current={mode === 'world-parent' ? 'page' : undefined}>World hiện tại</a>{' · '}
      <a href="?track=world-fixed" aria-current={mode === 'world-fixed' ? 'page' : undefined}>World giữ pose theo bản đồ</a>
    </nav>}
    <p role="status">{status}</p>
    {createEnvironment && <label>
      <input type="checkbox" checked={ai} onChange={(event) => setAi(event.target.checked)}
        disabled={stage === 'permission' || stage === 'running'} /> Bật nhận diện môi trường
    </label>}
    {(stage === 'ready' || stage === 'stopped') && <button type="button" onClick={start}>Mở camera</button>}
    {(stage === 'running' || stage === 'permission') && <button type="button" onClick={() => stop('Đã dừng lượt đo.')}>Dừng và xem số đo</button>}
    {stage === 'running' && source && record && <>
      <div className="zappar-trial-view" onClick={recordCheckpoint}>
        <SceneBoundary onFailure={stop}>
          <ZapparCanvas dpr={1} frameloop="demand" fallback={<p>WebGL chưa sẵn sàng.</p>}>
            <TrackingScene source={source} mode={mode} measurement={record} environment={environment.current}
              stop={stop} status={setStatus} />
          </ZapparCanvas>
        </SceneBoundary>
      </div>
      <label>Bước đo <select value={step} onChange={(event) => setStep(event.target.value)}>
        {checkpointSteps.map((label) => <option key={label}>{label}</option>)}
      </select></label>
      <p>Chạm cùng một chi tiết tự nhiên trong hình camera ở mỗi bước. {picked && `Đã ghi “${picked}”.`}</p>
    </>}
    {output && <details open><summary>Số đo và điểm đối chiếu</summary>
      <textarea aria-label="JSON số đo" rows={15} readOnly value={output} />
      <a download="bioquest-zappar-trial.json" href={`data:application/json;charset=utf-8,${encodeURIComponent(output)}`}>Lưu JSON</a>
    </details>}
  </article>;
}
