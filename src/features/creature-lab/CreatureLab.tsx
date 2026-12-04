import { Component, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Canvas, useLoader, useThree } from '@react-three/fiber';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Area, Creature } from '../../content/world';
import { CameraControls } from '../creature-viewer/CameraControls';
import { lessons, type Lesson, type Part } from './lessons';
import { Workbench } from './Workbench';
import './lab.css';

type Props = { area: Area; creature: Creature; onBack: () => void };

class ModelBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <p className="notice" role="alert">Không thể hiển thị mô hình. Hãy về bản đồ và mở lại bài.</p>
      : this.props.children;
  }
}

function Observation({ url, distance, onReady }: { url: string; distance: number; onReady: () => void }) {
  const { scene } = useLoader(GLTFLoader, url);
  const model = useMemo(() => scene.clone(true), [scene]);
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    camera.position.set(0.48, 0.94, -0.95).normalize().multiplyScalar(distance * Math.max(1, size.height / size.width));
    camera.lookAt(0, 0, 0);
    invalidate();
  }, [camera, distance, invalidate, size.height, size.width]);
  useEffect(onReady, [onReady]);
  return (
    <>
      <primitive object={model} />
      <CameraControls minDistance={distance * 0.45} maxDistance={distance * 2.5} />
    </>
  );
}

function Round({ creature, lesson, restart }: { creature: Creature; lesson: Lesson; restart: () => void }) {
  const [ready, setReady] = useState(false);
  const markReady = useCallback(() => setReady(true), []);
  const [observing, setObserving] = useState(true);
  const [removed, setRemoved] = useState(0);
  const [fitted, setFitted] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const next = lesson.parts[removed];
  const complete = fitted.length === lesson.parts.length;
  const url = import.meta.env.BASE_URL + creature.modelPath;
  function detach() {
    setRemoved((count) => Math.min(count + 1, lesson.parts.length));
  }
  const drop = useCallback((spec: Part, fits: boolean) => {
    if (fits) setFitted((current) => current.includes(spec.node) ? current : [...current, spec.node]);
    setMessage(fits ? `${spec.name} đã khớp.` : `${spec.name} chưa khớp. Thử kéo cụm về hình dây màu xanh trên thân.`);
  }, []);

  return (
    <section aria-labelledby="creature-lab-title">
      <p className="lab-stage">{observing ? 'Quan sát' : next ? 'Tháo từng cụm' : complete ? 'Hoàn thành' : 'Lắp lại mô hình'}</p>
      <h1 id="creature-lab-title">{creature.name}</h1>
      <div className="viewer-toolbar">
        <p className="instructions">
          {observing ? `${lesson.prompt} Kéo để xoay, cuộn chuột hoặc chụm hai ngón để thu phóng.`
            : next ? `${next.observation} Chạm vào ${next.name.toLowerCase()} trên mô hình hoặc nhấn nút tháo.`
            : complete ? `Bạn đã lắp xong ${creature.name.toLowerCase()}!`
            : 'Chọn một cụm đang rời, giữ và kéo đến hình dây màu xanh rồi thả tay để lắp.'}
        </p>
        {observing && <button type="button" className="action-button" disabled={!ready} onClick={() => setObserving(false)}>Bắt đầu tháo</button>}
        {!observing && next && <button type="button" className="action-button" onClick={detach}>Tháo {next.name.toLowerCase()}</button>}
        {complete && <button type="button" className="action-button" onClick={restart}>Chơi lại</button>}
      </div>
      <div className="viewer assembly-viewer lab-viewer" role="group" aria-label={`Mô hình 3D ${creature.name.toLowerCase()}`}>
        <ModelBoundary>
          <Canvas key={observing ? 'observe' : 'workbench'} orthographic={!observing}
            camera={observing ? { position: [2, 3, -3], fov: 39 } : { position: [0, 8, 3.5] }}
            dpr={[1, 1.5]} frameloop="demand"
            fallback={<p className="notice">Thiết bị này cần hỗ trợ WebGL để hiển thị mô hình.</p>}>
            <ambientLight intensity={1.65} />
            <directionalLight position={[-3, 5, -3]} intensity={2.1} />
            <directionalLight position={[3, 2, 2]} intensity={0.7} />
            <Suspense fallback={null}>
              {observing
                ? <Observation url={url} distance={lesson.observationDistance} onReady={markReady} />
                : <Workbench url={url} lesson={lesson} removed={removed} fitted={fitted} onRemove={detach} onDrop={drop} />}
            </Suspense>
          </Canvas>
        </ModelBoundary>
      </div>
      <p className="assembly-status" role="status">
        {observing ? ready ? 'Mô hình đã lắp hoàn chỉnh.' : 'Đang tải mô hình…'
          : next ? `Đã tháo ${removed}/${lesson.parts.length} cụm · Tiếp theo: ${next.name}`
          : `Đã lắp ${fitted.length}/${lesson.parts.length} cụm. ${message}`}
      </p>
    </section>
  );
}

export default function CreatureLab({ area, creature, onBack }: Props) {
  const [round, setRound] = useState(0);
  const lesson = lessons[creature.id];
  return (
    <>
      <button type="button" className="back-button" onClick={onBack}>← Về bản đồ</button>
      <p className="location">{area.name} / Creature Lab</p>
      {lesson ? <Round key={`${creature.id}-${round}`} creature={creature} lesson={lesson} restart={() => setRound((value) => value + 1)} />
        : <p>Bài học đang được chuẩn bị.</p>}
    </>
  );
}
