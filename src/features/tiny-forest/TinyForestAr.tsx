import { Component, Suspense, useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode, type RefObject } from 'react';
import { useFrame, useLoader, useThree, type CanvasProps } from '@react-three/fiber';
import { ZapparCamera, ZapparCanvas as SdkCanvas } from '@zappar/zappar-react-three-fiber';
import { browserIncompatible, ImageAnchorGroup, ImageTracker, InstantWorldTracker, loadedPromise, Pipeline, type Camera } from '@zappar/zappar-threejs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Matrix4, Vector3, type Group } from 'three';
import { AnchorStatus, CustomAnchor, PlaneOrientation, TransformOrientation, WorldScaleMode, WorldTracker, WorldTrackerQuality } from '@zappar/zappar';
import { ArCreatures } from './ArCreatures';
import { AnchorTracking, EstimatedFloor, FloorLock, floorIntersection, readRigidPose, selectFloor } from './floorTracking';
import { areas } from '../../content/world';
import { sceneUrl, tinyForestScene } from './arLinks';
import { Leaf } from './ForestScenery';
import { WalkProgress, walkMilestoneCount } from './walkProgress';
import './tiny-forest-ar.css';

const ladybug = areas.find(({ id }) => id === tinyForestScene)?.creatures.find(({ id }) => id === 'ladybug');
// The SDK declaration imports an R3F 8 internal type. Its implementation forwards the Canvas props.
const ZapparCanvas = SdkCanvas as ComponentType<CanvasProps>;
const staleFrameMs = 450;
const scanStallMs = 2500;
const anchoredStallMs = 8500;
const renderIntervalMs = 1000 / 30;
const planeSampleIntervalMs = 100;
const cameraWarmupMs = 500;
const cameraRestartMs = 650;
const initialScanMs = 1400;
const groundFallbackMs = 8500;
const startupTimeoutMs = 12000;
const markerUrl = import.meta.env.BASE_URL + 'ar/tiny-forest-marker';

type Stage = 'intro' | 'permission' | 'restarting' | 'starting' | 'searching' | 'paused' | 'error';
type CameraSource = { rearCamera?: string };
type Interruption = 'camera' | 'background' | 'webgl' | 'manual';

async function requestCamera(stillActive: () => boolean, needsMotion: boolean) {
  const orientation = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<PermissionState>;
  };
  // Safari requires this call to originate in the button event.
  if (needsMotion && orientation?.requestPermission && await orientation.requestPermission() !== 'granted') return null;
  if (!stillActive()) return null;

  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false,
  });
  // Zappar opens and manages its own rear-camera source for tracking.
  const rearCamera = stream.getVideoTracks()[0]?.getSettings().deviceId;
  stream.getTracks().forEach((track) => track.stop());
  return { rearCamera };
}

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function MarkerLadybug({ onDiscover }: { onDiscover: () => void }) {
  if (!ladybug) throw new Error('Thiếu mô hình bọ rùa của Tiny Forest.');
  const { scene } = useLoader(GLTFLoader, import.meta.env.BASE_URL + ladybug.modelPath);
  return (
    <group position={[0, 0.125, 0]} scale={0.23} onClick={(event) => {
      event.stopPropagation();
      onDiscover();
    }}>
      <primitive object={scene} />
    </group>
  );
}

type Placement = 'planes' | 'plane' | 'ground' | 'instant';
type FloorStatus = 'scanning' | 'acquiring' | 'tracking' | 'recovering' | 'rescan';
const tracked = AnchorStatus.ANCHOR_STATUS_TRACKING;

function TrackingScene({ source, onFrame, onInterrupted, onTrackingError, onDiscover, readTracking, walking, onWalk,
  imageMode, instantMode, onMarkerVisible, onMarkerError, onFloorStatus, onInitialSample }: {
  source: CameraSource;
  onFrame: () => void;
  onInterrupted: (reason: Interruption) => void;
  onTrackingError: () => void;
  onDiscover: () => void;
  readTracking: RefObject<(() => string) | null>;
  walking: number;
  onWalk: (count: number) => void;
  imageMode: boolean;
  instantMode: boolean;
  onMarkerVisible: (visible: boolean) => void;
  onMarkerError: () => void;
  onFloorStatus: (status: FloorStatus, placement?: Placement) => void;
  onInitialSample: (sample: string) => void;
}) {
  const [pipeline] = useState(() => new Pipeline());
  const [progress] = useState(() => new WalkProgress());
  const [lock] = useState(() => new FloorLock());
  const [estimatedFloor] = useState(() => new EstimatedFloor());
  const [tracking] = useState(() => new AnchorTracking());
  const [matrices] = useState(() => ({ world: new Matrix4(), pose: new Matrix4(), camera: new Matrix4() }));
  const camera = useRef<Camera>(null);
  const floor = useRef<Group>(null);
  const worldTracker = useRef<WorldTracker | null>(null);
  const instantTracker = useRef<InstantWorldTracker | null>(null);
  const anchor = useRef<CustomAnchor | null>(null);
  const placement = useRef<Placement | undefined>(undefined);
  const scanStartedAt = useRef<number | undefined>(undefined);
  const nextPlaneSampleAt = useRef(0);
  const sawBoundary = useRef(false);
  const savedInitialSample = useRef(false);
  const shownStatus = useRef<FloorStatus>('scanning');
  const sample = useRef('Đang chờ camera.');
  const [imageAnchor, setImageAnchor] = useState<ImageAnchorGroup | null>(null);
  const lastFrame = useRef({ number: 0, at: 0 });
  const canvas = useThree(({ gl }) => gl.domElement);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const connectedCamera = camera.current;
    if (!connectedCamera || document.hidden) return;
    const abort = new AbortController();
    const imageTracker = imageMode ? new ImageTracker(undefined, pipeline) : null;
    if (imageTracker) {
      const marker = new ImageAnchorGroup(connectedCamera, imageTracker);
      marker.visible = false;
      const setVisible = () => {
        marker.visible = imageTracker.visible.size > 0;
        onMarkerVisible(marker.visible);
      };
      imageTracker.onVisible.bind(setVisible);
      imageTracker.onNotVisible.bind(setVisible);
      setImageAnchor(marker);
      fetch(`${markerUrl}.zpt`, { signal: abort.signal }).then((response) => {
        if (!response.ok) throw new Error(`ZPT HTTP ${response.status}`);
        return response.arrayBuffer();
      }).then((data) => {
        if (!abort.signal.aborted) return imageTracker.loadTarget(data);
      }).catch(() => {
        if (!abort.signal.aborted) onMarkerError();
      });
    }

    lastFrame.current = { number: pipeline.frameNumber(), at: performance.now() };
    readTracking.current = () => sample.current;
    connectedCamera.start(false);
    // Zappar updates CV and the camera texture in its render callback.
    const renderTimer = imageMode ? undefined : window.setInterval(() => {
      if (!document.hidden) invalidate();
    }, renderIntervalMs);
    const pause = (reason: Interruption) => {
      if (floor.current) floor.current.visible = false;
      progress.pause();
      connectedCamera.stop();
      onInterrupted(reason);
    };
    const onVisibility = () => { if (document.hidden) pause('background'); };
    const onPageHide = () => pause('background');
    const onContextLost = () => pause('webgl');
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    canvas.addEventListener('webglcontextlost', onContextLost);
    return () => {
      abort.abort();
      window.clearInterval(renderTimer);
      readTracking.current = null;
      connectedCamera.stop();
      anchor.current?.destroy();
      instantTracker.current?.destroy();
      worldTracker.current?.destroy();
      imageTracker?.destroy();
      connectedCamera.dispose();
      pipeline.destroy();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      canvas.removeEventListener('webglcontextlost', onContextLost);
    };
  }, [canvas, imageMode, invalidate, onInterrupted, onMarkerError, onMarkerVisible, pipeline, progress, readTracking]);

  useFrame(() => {
    const connectedCamera = camera.current;
    if (!connectedCamera || document.hidden) return;
    const now = performance.now();
    const frame = pipeline.frameNumber();
    const fresh = frame > 0 && frame !== lastFrame.current.number;
    if (fresh) {
      lastFrame.current = { number: frame, at: now };
      if (scanStartedAt.current === undefined) {
        scanStartedAt.current = now;
        onFrame();
      }
    }
    const frameAge = now - lastFrame.current.at;
    const stale = frameAge >= staleFrameMs;
    if (!fresh && !stale) return;
    const started = scanStartedAt.current;
    if (started !== undefined && frameAge >= (placement.current ? anchoredStallMs : scanStallMs)) {
      connectedCamera.stop();
      if (floor.current) floor.current.visible = false;
      progress.pause();
      onInterrupted('camera');
      return;
    }
    // Wait until camera capture is running before starting environment tracking.
    if (!imageMode && !worldTracker.current && !instantTracker.current
        && fresh && started !== undefined && now - started >= cameraWarmupMs) {
      try {
        if (instantMode) {
          instantTracker.current = new InstantWorldTracker(pipeline);
        } else {
          const world = new WorldTracker(pipeline);
          worldTracker.current = world;
          world.resetIfLimitedForMS = 0;
          world.horizontalPlaneDetectionEnabled = true;
          world.scaleMode = WorldScaleMode.ABSOLUTE;
        }
      } catch {
        onTrackingError();
        return;
      }
    }

    const world = worldTracker.current;
    const instant = instantTracker.current;
    const group = floor.current;
    if (!group || !(world || instant)) return;
    const good = fresh && (instantMode || world?.quality === WorldTrackerQuality.WORLD_TRACKER_QUALITY_GOOD);
    const scanAge = now - (scanStartedAt.current ?? now);
    if (instant && !placement.current) {
      const attitude = fresh && readRigidPose(pipeline.cameraPoseWithAttitude(false), matrices.camera)
        ? matrices.camera : undefined;
      const distance = estimatedFloor.observe(attitude, now);
      if (distance === undefined) return;
      instant.setAnchorPoseFromCameraOffset(0, 0, -distance);
      placement.current = 'instant';
      onFloorStatus('acquiring', placement.current);
      return;
    }
    if (world && !anchor.current) {
      if (!good || world.worldAnchor.status !== tracked || !readRigidPose(world.worldAnchor.poseCameraRelative(false), matrices.world)) {
        lock.observe(undefined, now);
        return;
      }
      if (scanAge < initialScanMs || now < nextPlaneSampleAt.current) return;
      nextPlaneSampleAt.current = now + planeSampleIntervalMs;
      const surfaces = [...world.planes.values()].flatMap((plane) => {
        if (plane.status !== tracked || plane.orientation !== PlaneOrientation.PLANE_ORIENTATION_HORIZONTAL) return [];
        if (plane.polygon.length >= 6) sawBoundary.current = true;
        const pose = new Matrix4();
        return readRigidPose(plane.poseCameraRelative(false), pose)
          ? [{ id: plane.id, horizontal: true, polygon: plane.polygon, pose }] : [];
      });
      const best = selectFloor(surfaces, matrices.world, connectedCamera.projectionMatrix);
      const ground = world.groundAnchor;
      const fallbackPose = new Matrix4();
      const estimated = !sawBoundary.current && scanAge >= groundFallbackMs && ground.status === tracked
        && readRigidPose(ground.poseCameraRelative(false), fallbackPose)
        ? floorIntersection(fallbackPose, new Vector3(0, 1, 0).transformDirection(matrices.world)) : undefined;
      const fallback = estimated && {
        id: ground.id, area: 0, below: estimated.below, point: estimated.focus.setY(0), compared: false,
        worldPoint: estimated.focus.clone().applyMatrix4(fallbackPose).applyMatrix4(matrices.world.clone().invert()),
      };
      const chosen = lock.observe(best ?? fallback, now);
      if (!chosen) return;
      const origin = chosen.area > 0 ? world.planes.get(chosen.id) : ground;
      if (!origin) return;
      const fixed = new CustomAnchor(world);
      fixed.setPoseFromAnchorOffset(origin, chosen.point.x, 0, chosen.point.z, TransformOrientation.PARENT);
      anchor.current = fixed;
      placement.current = chosen.area === 0 ? 'ground' : chosen.compared ? 'planes' : 'plane';
      onFloorStatus('acquiring', placement.current);
    }

    const fixed = anchor.current ?? instant?.anchor;
    if (!fixed) return;
    const anchorStatus = anchor.current?.status;
    const reliable = good && (instantMode || anchorStatus === tracked)
      && readRigidPose(fixed.poseCameraRelative(false), matrices.pose)
      && readRigidPose(connectedCamera.rawPose, matrices.camera);
    // Instant tracking has no relocalization status. A dropped pose cannot verify the previous location.
    const lostInstantPose = instantMode && !reliable && tracking.canInteract;
    const status = tracking.update(reliable, lostInstantPose || anchorStatus === AnchorStatus.ANCHOR_STATUS_STOPPED, now);
    group.visible = tracking.canInteract;
    let view = 'chưa xác định';
    if (group.visible && reliable) {
      group.matrix.multiplyMatrices(matrices.camera, matrices.pose);
      group.matrixWorldNeedsUpdate = true;
      const center = new Vector3().setFromMatrixPosition(matrices.pose);
      const inFront = center.z < 0;
      center.applyMatrix4(connectedCamera.projectionMatrix);
      view = inFront && Math.max(Math.abs(center.x), Math.abs(center.y), Math.abs(center.z)) <= 1 ? 'trong khung' : 'ngoài khung';
      if (world) {
        const next = progress.sample(matrices.pose.elements, now, walking);
        if (next > walking) onWalk(next);
      }
    } else {
      progress.pause();
    }
    sample.current = [
      `Khung ${frame}${stale ? ' (camera ngừng cập nhật)' : ''}`,
      `tracking ${stale ? 'mất khung' : world ? WorldTrackerQuality[world.quality].replace('WORLD_TRACKER_QUALITY_', '') : 'không có tín hiệu chất lượng'}`,
      anchor.current && anchorStatus !== undefined
        ? `neo ${anchor.current.id} · ${AnchorStatus[anchorStatus].replace('ANCHOR_STATUS_', '')}`
        : 'neo ước lượng',
      `pose ${reliable ? 'hợp lệ' : 'đang bỏ qua'}`,
      `tâm neo ${view}`,
      'độ lệch sàn đo bằng đường ron',
    ].join(' · ');
    if (shownStatus.current !== status) {
      shownStatus.current = status;
      onFloorStatus(status, placement.current);
    }
    if (group.visible && !savedInitialSample.current) {
      savedInitialSample.current = true;
      onInitialSample(sample.current);
    }
  });

  return (
    <>
      <ZapparCamera ref={camera} pipeline={pipeline} sources={source} start={false} permissionRequest={false} />
      <hemisphereLight args={['#fff1cb', '#597a42', 2]} />
      <directionalLight position={[-2, 4, 3]} intensity={2} />
      {!imageMode && (
        <group ref={floor} matrixAutoUpdate={false} visible={false}>
          <Suspense fallback={null}>
            <ArCreatures canInteract={() => tracking.canInteract && !!floor.current?.visible && !document.hidden}
              onDiscover={onDiscover} />
          </Suspense>
        </group>
      )}
      {imageAnchor && (
        <primitive object={imageAnchor}>
          <group rotation={[Math.PI / 2, 0, 0]}>
            <group position={[0, 0.087, 0]} scale={[0.47, 0.09, 0.47]}><Leaf /></group>
            <Suspense fallback={null}>
              <MarkerLadybug onDiscover={() => { if (imageAnchor.visible) onDiscover(); }} />
            </Suspense>
          </group>
        </primitive>
      )}
    </>
  );
}

export default function TinyForestAr() {
  const [stage, setStage] = useState<Stage>('intro');
  const [libraryReady, setLibraryReady] = useState(false);
  const [source, setSource] = useState<CameraSource | null>(null);
  const [discovered, setDiscovered] = useState(false);
  const [walking, setWalking] = useState(0);
  const [error, setError] = useState('');
  const [interruption, setInterruption] = useState<Interruption>('manual');
  const readTracking = useRef<(() => string) | null>(null);
  const [samples, setSamples] = useState<string[]>([]);
  const [floorStatus, setFloorStatus] = useState<FloorStatus>('scanning');
  const [placement, setPlacement] = useState<Placement>();
  const [copied, setCopied] = useState(false);
  const sampleLabels = ['Sau khi chốt nền', 'Khi quay đi', 'Sau khi quay lại'];
  const params = new URLSearchParams(window.location.search);
  const imageMode = params.get('mode') === 'image';
  const instantMode = !imageMode && params.get('tracking') !== 'world';
  const [markerVisible, setMarkerVisible] = useState(false);
  const [markerSeen, setMarkerSeen] = useState(false);
  const attempt = useRef(0);
  const active = stage === 'starting' || stage === 'searching';
  const build = import.meta.env.VITE_BIOQUEST_AR_BUILD;
  const placementText = placement === 'planes' ? 'Đã chốt mặt ngang hợp lệ lớn nhất quan sát được lúc quét.'
    : placement === 'plane' ? 'Đã chốt nền từ một mặt ngang có đường bao hợp lệ.'
      : placement === 'ground' ? 'Đã chốt theo neo nền SDK. Vị trí sàn là ước lượng và chưa có đường bao để so sánh diện tích.'
        : placement === 'instant' ? 'Đã đặt ở vị trí sàn ước lượng theo góc camera.' : '';
  const summary = [
    build ? `Bản thử ${build}` : 'BioQuest WebAR',
    placementText,
    ...samples.map((sample, index) => `${sampleLabels[index]} · ${sample}`),
    `Chạm bọ rùa · ${discovered ? 'đã phát hiện' : 'chưa ghi nhận'}`,
    instantMode ? 'Chế độ nhẹ · chưa xác nhận giữ neo và mốc di chuyển'
      : `Mốc di chuyển · ${walking}/${walkMilestoneCount}`,
  ].filter(Boolean).join('\n');

  const fail = useCallback((message: string) => {
    setError(message);
    setStage('error');
  }, []);
  const interrupted = useCallback((reason: Interruption) => {
    attempt.current += 1;
    setInterruption(reason);
    setStage('paused');
  }, []);

  useEffect(() => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      fail('Hãy mở trang HTTPS trong Safari để dùng camera.');
      return;
    }
    let current = true;
    const timeout = window.setTimeout(() => {
      if (current) fail('Tiny Forest AR tải quá lâu. Hãy thử lại.');
    }, startupTimeoutMs);
    loadedPromise().then(() => {
      if (!current) return;
      window.clearTimeout(timeout);
      if (browserIncompatible()) fail('Trình duyệt này chưa hỗ trợ Tiny Forest AR.');
      else setLibraryReady(true);
    }).catch(() => {
      if (current) fail('Chưa tải được Tiny Forest AR.');
    });
    return () => {
      current = false;
      attempt.current += 1;
      window.clearTimeout(timeout);
    };
  }, [fail]);

  useEffect(() => {
    if (stage !== 'starting') return;
    const timeout = window.setTimeout(() => interrupted('camera'), startupTimeoutMs);
    return () => window.clearTimeout(timeout);
  }, [stage, interrupted]);

  useEffect(() => {
    if (stage !== 'restarting') return;
    const timeout = window.setTimeout(() => {
      if (document.hidden) interrupted('background');
      else setStage('starting');
    }, cameraRestartMs);
    return () => window.clearTimeout(timeout);
  }, [stage, interrupted]);

  useEffect(() => {
    if (stage !== 'permission' && stage !== 'starting') return;
    const pause = () => {
      if (!document.hidden) return;
      interrupted('background');
    };
    document.addEventListener('visibilitychange', pause);
    return () => document.removeEventListener('visibilitychange', pause);
  }, [stage, interrupted]);

  async function start() {
    if (!libraryReady) {
      window.location.reload();
      return;
    }
    const request = ++attempt.current;
    setSamples([]);
    setDiscovered(false);
    setWalking(0);
    setCopied(false);
    setFloorStatus('scanning');
    setPlacement(undefined);
    setMarkerVisible(false);
    setMarkerSeen(false);
    if (active && source) {
      // Unmount the old pipeline before opening the same camera for a fresh scan.
      setStage('restarting');
      return;
    }
    setStage('permission');
    try {
      const cameraSource = await requestCamera(() => request === attempt.current && !document.hidden, !imageMode);
      if (request !== attempt.current) return;
      if (!cameraSource) {
        fail('Safari cần quyền camera và chuyển động. Hãy kiểm tra quyền của trang rồi thử lại.');
        return;
      }
      if (document.hidden) {
        interrupted('background');
        return;
      }
      setSource(cameraSource);
      setStage('starting');
    } catch (error) {
      if (request !== attempt.current) return;
      const denied = error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'SecurityError');
      fail(denied ? (imageMode ? 'Safari cần quyền camera. Hãy kiểm tra quyền của trang rồi thử lại.'
        : 'Safari cần quyền camera và chuyển động. Hãy kiểm tra quyền của trang rồi thử lại.')
        : 'Chưa mở được camera. Hãy thử lại.');
    }
  }

  const frameReady = useCallback(() => setStage((value) => value === 'starting' ? 'searching' : value), []);
  const sceneFailed = useCallback(() => fail('Chưa dựng được cảnh AR. Hãy thử lại.'), [fail]);
  const markerFailed = useCallback(() => fail('Chưa tải được tệp nhận diện hình mốc. Hãy thử lại.'), [fail]);
  const updateMarker = useCallback((visible: boolean) => {
    setMarkerVisible(visible);
    if (visible) setMarkerSeen(true);
  }, []);
  const updateFloor = useCallback((status: FloorStatus, mode?: Placement) => {
    setFloorStatus(status);
    setPlacement(mode);
  }, []);
  const recordInitial = useCallback((sample: string) => setSamples([sample]), []);
  const discover = useCallback(() => { if (!document.hidden) setDiscovered(true); }, []);

  return (
    <section className="tiny-forest-ar" aria-labelledby="tiny-forest-ar-title">
      <h1 id="tiny-forest-ar-title">Tiny Forest AR</h1>
      {!imageMode && build && <small>Bản thử {build}</small>}
      {stage === 'intro' && (imageMode ? (
        <p>Đặt hình mốc in nằm phẳng trên sàn, rồi đưa toàn bộ hình vào camera. <a href={`${markerUrl}.png`}>Tải hình mốc để in</a>.</p>
      ) : <p>{instantMode
        ? 'Giữ iPhone ngang ngực, hướng camera xuống sàn và giữ yên khoảng một giây. Bọ rùa và bướm sẽ tự xuất hiện.'
        : 'Hướng camera xuống sàn rồi dịch nhẹ iPhone sang bên. Bọ rùa và bướm sẽ tự xuất hiện khi chốt được nền.'}</p>)}
      {!imageMode && stage === 'intro' && <p>{instantMode
        ? 'Chế độ nhẹ ước lượng vị trí sàn theo góc máy. Thử camera và thao tác chạm ở chế độ này.'
        : 'Safari dùng dữ liệu nền Zappar cung cấp. Khi SDK chỉ có neo nền, bản thử sẽ ghi rõ vị trí ước lượng.'}</p>}
      {stage === 'error' && <p role="alert">{error}</p>}
      {stage === 'paused' && <p role="status">{{
        camera: 'Camera ngừng cập nhật. Bấm để mở camera và quét lại.',
        background: 'Camera đã tạm dừng khi rời trang.',
        webgl: 'Safari đã ngắt phần hiển thị AR. Bấm để mở lại camera.',
        manual: 'Đã dừng camera.',
      }[interruption]}{placement && ' Quét lại tính là trượt nếu đang thử giữ neo.'}</p>}
      {stage === 'intro' && <button className="back-button" type="button" onClick={start} disabled={!libraryReady}>Bắt đầu AR</button>}
      {stage === 'error' && <button className="back-button" type="button" onClick={start}>Thử lại</button>}
      {stage === 'paused' && <button className="back-button" type="button" onClick={start}>{imageMode ? 'Mở lại camera' : 'Quét lại'}</button>}
      {stage === 'permission' && <p role="status">{imageMode ? 'Đang chờ quyền camera…' : 'Đang chờ quyền camera và chuyển động…'}</p>}
      {stage === 'restarting' && <p role="status">Đang mở camera cho lượt mới…</p>}
      {(active || stage === 'permission' || stage === 'restarting') && (
        <button className="back-button" type="button" onClick={() => interrupted('manual')}>Dừng AR</button>
      )}
      {active && source && (
        <div className="tiny-forest-ar-view">
          <SceneBoundary onError={sceneFailed}>
            <ZapparCanvas dpr={imageMode ? [1, 1.5] : 1} frameloop={imageMode ? 'always' : 'demand'}
              fallback={<p>Thiết bị chưa hỗ trợ cảnh AR.</p>}>
              <TrackingScene source={source} onFrame={frameReady} onInterrupted={interrupted}
                onTrackingError={sceneFailed}
                imageMode={imageMode} instantMode={instantMode} onMarkerVisible={updateMarker} onMarkerError={markerFailed}
                walking={walking} onWalk={setWalking}
                readTracking={readTracking} onFloorStatus={updateFloor}
                onInitialSample={recordInitial} onDiscover={discover} />
            </ZapparCanvas>
          </SceneBoundary>
        </div>
      )}
      {stage === 'starting' && <p role="status">Đang mở camera…</p>}
      {stage === 'searching' && imageMode && <p role="status">{markerVisible ? 'Đã nhận hình mốc. Chạm vào bọ rùa trên lá.'
        : markerSeen ? 'Đưa hình mốc trở lại khung để hiện lá.' : 'Hướng camera để thấy toàn bộ hình mốc.'}</p>}
      {stage === 'searching' && !imageMode && (
        <>
          <p role="status">{{
            scanning: instantMode ? 'Hướng camera xuống sàn và giữ máy yên khoảng một giây.'
              : 'Tiếp tục hướng camera xuống sàn và dịch nhẹ sang bên để thấy đường ron hoặc vùng có họa tiết.',
            acquiring: instantMode ? 'Đang ổn định vị trí ước lượng.' : 'Đang xác nhận vị trí vừa chốt. Giữ camera hướng về vùng sàn.',
            tracking: instantMode ? 'Chạm trực tiếp vào bọ rùa.' : 'Bước ngang một bước rồi chạm trực tiếp vào bọ rùa.',
            recovering: 'Hướng camera về vùng sàn vừa quét.',
            rescan: 'Không xác nhận được vị trí cũ. Quét lại tính là trượt.',
          }[floorStatus]}</p>
          {placement && <p>{placementText}{!instantMode && ` Đã đi qua ${walking}/${walkMilestoneCount} mốc di chuyển.`}</p>}
          {samples.length > 0 && samples.length < sampleLabels.length && (
            <button className="back-button" type="button" onClick={() => {
              const current = readTracking.current?.();
              if (current) setSamples((previous) => previous.length < 3 ? [...previous, current] : previous);
            }}>Ghi mẫu {samples.length + 1} · {sampleLabels[samples.length]}</button>
          )}
          <button className="back-button" type="button" onClick={start}>{floorStatus === 'rescan' ? 'Quét lại' : 'Bắt đầu lượt mới'}</button>
        </>
      )}
      {discovered && <p role="status">Đã phát hiện bọ rùa!</p>}
      <a className="back-button tiny-forest-ar-fallback" href={sceneUrl(tinyForestScene).href}>Khám phá bản 3D</a>
      {!imageMode && samples.length > 0 && (
        <details className="tiny-forest-ar-report">
          <summary>Tóm tắt lượt thử ({samples.length}/3 mẫu)</summary>
          <label htmlFor="ar-trial-summary">Kết quả theo dõi và chạm</label>
          <textarea id="ar-trial-summary" readOnly value={summary} rows={7} />
          <button className="back-button" type="button" onClick={async () => {
            try {
              await navigator.clipboard.writeText(summary);
              setCopied(true);
            } catch {
              const field = document.getElementById('ar-trial-summary') as HTMLTextAreaElement | null;
              field?.focus();
              field?.select();
            }
          }}>{copied ? 'Đã sao chép' : 'Sao chép tóm tắt'}</button>
        </details>
      )}
    </section>
  );
}
