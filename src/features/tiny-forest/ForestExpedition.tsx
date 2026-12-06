import { useEffect, useMemo, useRef, useState } from 'react';
import type { Area, Creature, CreatureId } from '../../content/world';
import { pickCreatureFact, type CreatureFact } from '../../content/creatureFacts';
import { isSavedDiscovery, recordForestFind, saveDiscovery } from './forestDiscoveries';
import { createHunt, createPanorama, type ForestDirection, forestSectorCount } from './forestHunt';
import { BrowserForestSurface } from './browserForestSurface';
import { type CreatureScreenPoint, type ForestTrackingMode, loadOnirix, OnirixSurface, type SurfaceCallbacks, type SurfaceError, type SurfacePhase } from './onirixSurface';
import './forest-expedition.css';

const configuredToken = import.meta.env.VITE_BIOQUEST_ONIRIX_TOKEN?.trim() ?? '';
const browserCamera = !configuredToken;
const seedSetting = import.meta.env.VITE_BIOQUEST_FOREST_TEST_SEED?.trim();
const testSeed = seedSetting && /^\d{1,10}$/.test(seedSetting) ? Number(seedSetting) >>> 0 : undefined;
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const hints: Record<Exclude<SurfacePhase, 'tracking'>, string> = {
  opening: 'Đang mở camera…',
  motion: 'Chọn Okay! rồi cho phép chuyển động.',
  scanning: 'Hướng máy xuống nền gần chân.',
  acquiring: 'Đã thấy nền. Giữ máy yên.',
  recovering: 'Mất dấu. Quay về mốc nền cũ.',
};
const returnHints: Record<ForestDirection, string> = {
  left: '← Quay trái để tìm rừng.',
  right: 'Quay phải để tìm rừng. →',
  back: 'Quay máy chậm về phía sau.',
};
const errors: Record<SurfaceError, string> = {
  permission: 'Safari chưa cấp quyền camera hoặc thiết bị thiếu camera sau. Kiểm tra quyền Camera rồi thử lại.',
  sensors: 'Cần quyền chuyển động. Cho phép Safari truy cập cảm biến rồi mở lại camera.',
  license: 'Onirix từ chối giấy phép. Kiểm tra token Engine SDK, tên miền và hạn mức của dự án thử.',
  domain: 'Onirix từ chối tên miền hoặc địa chỉ HTTPS này. Kiểm tra quyền của host trong dự án Onirix thử.',
  interrupted: 'Camera bị gián đoạn. Quét lại để tiếp tục. Vị trí sinh vật có thể đổi, các khám phá trong lượt vẫn được giữ.',
  startup: 'Camera hoặc mô hình tải quá lâu. Kiểm tra kết nối rồi thử lại.',
  unavailable: 'Chưa mở được Onirix hoặc mô hình 3D. Kiểm tra kết nối và thử lại trong Safari.',
};

type Props = { area: Area; onBack: () => void; onSelect: (creature: Creature) => void };
type Metrics = NonNullable<ReturnType<OnirixSurface['metrics']>> & { reason: string };
type Discovery = { species: CreatureId; fact?: CreatureFact };
const achievementDisplayMs = 2500;

export default function ForestExpedition({ area, onBack, onSelect }: Props) {
  const [sdk, setSdk] = useState<Awaited<ReturnType<typeof loadOnirix>>>();
  const [sdkLoading, setSdkLoading] = useState(Boolean(configuredToken));
  const [phase, setPhase] = useState<SurfacePhase>();
  const [problem, setProblem] = useState('');
  const [closing, setClosing] = useState(false);
  const [finds, setFinds] = useState<Discovery[]>([]);
  const [inspectedSpecies, setInspectedSpecies] = useState<CreatureId>();
  const [metrics, setMetrics] = useState<Metrics[]>([]);
  const [storageIssue, setStorageIssue] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [returnDirection, setReturnDirection] = useState<ForestDirection>();
  const [repositioning, setRepositioning] = useState(false);
  const [needsFloorView, setNeedsFloorView] = useState(false);
  const [slowScan, setSlowScan] = useState(false);
  const [announcements, setAnnouncements] = useState<CreatureId[]>([]);
  const [finished, setFinished] = useState(false);
  const [openedCount, setOpenedCount] = useState(0);
  const [mode, setMode] = useState<ForestTrackingMode>('walk');
  const [seed, setSeed] = useState(() => testSeed ?? randomSeed());
  const panorama = mode === 'panorama';
  const layout = useMemo(() => panorama ? createPanorama(seed) : createHunt(seed), [panorama, seed]);
  const active = useRef<OnirixSurface | BrowserForestSurface>(null);
  const discoveries = useRef(new Set<CreatureId>());
  const opened = useRef(new Set<number>());
  const mounted = useRef(false);
  const creatureOverlay = useRef<HTMLDivElement>(null);
  const debug = import.meta.env.DEV || new URLSearchParams(window.location.search).get('dev') === '1';
  const announcement = area.creatures.find(({ id }) => id === announcements[0]);
  const inspectedCreature = area.creatures.find(({ id }) => id === inspectedSpecies);
  const inspectedFact = finds.find(({ species }) => species === inspectedSpecies)?.fact;

  useEffect(() => {
    mounted.current = true;
    if (configuredToken) prepareSdk();
    return () => {
      mounted.current = false;
      void active.current?.close();
      active.current = null;
    };
  }, []);

  useEffect(() => {
    if (!announcement) return;
    const timeout = window.setTimeout(() => setAnnouncements((items) => items.slice(1)), achievementDisplayMs);
    return () => window.clearTimeout(timeout);
  }, [announcement]);

  useEffect(() => {
    if (phase !== 'scanning') return;
    const timeout = window.setTimeout(() => setSlowScan(true), 6000);
    return () => window.clearTimeout(timeout);
  }, [phase]);

  function stop(message = '', reason = 'Người chơi kết thúc') {
    const session = active.current;
    active.current = null;
    setPhase(undefined);
    setShowHint(false);
    setReturnDirection(undefined);
    setNeedsFloorView(false);
    setSlowScan(false);
    setAnnouncements([]);
    setInspectedSpecies(undefined);
    setProblem(message);
    if (!session) return;
    const sample = session instanceof OnirixSurface ? session.metrics() : undefined;
    if (sample && debug) setMetrics((previous) => [...previous, { ...sample, reason }]);
    setClosing(true);
    void session.close().then((released) => {
      if (!mounted.current) return;
      setClosing(false);
      if (!released) setProblem('Safari chưa xác nhận đóng camera. Tải lại trang nếu camera vẫn đang bật.');
    });
  }

  function prepareSdk() {
    setSdkLoading(true);
    setProblem('');
    void loadOnirix().then(
      (constructor) => { if (mounted.current) setSdk(() => constructor); },
      () => { if (mounted.current) setProblem('Chưa tải được Onirix Engine. Kiểm tra kết nối và thử lại.'); },
    ).finally(() => { if (mounted.current) setSdkLoading(false); });
  }

  function open() {
    if (active.current || closing || sdkLoading) return;
    setProblem('');
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setProblem('Mở trang qua HTTPS được iPhone tin cậy để dùng camera.');
      return;
    }
    if (!browserCamera && !sdk) {
      prepareSdk();
      return;
    }
    const callbacks: SurfaceCallbacks = {
      phase: (next) => {
        setPhase(next);
        if (next === 'tracking') setRepositioning(false);
      },
      encounter: discover,
      regionOpened: () => setOpenedCount(opened.current.size),
      floorView: setNeedsFloorView,
      direction: setReturnDirection,
      inspect: (species) => {
        setInspectedSpecies(species);
        if (species) discover(species, false);
      },
      inspectPosition: positionCreatureCard,
      error: (reason) => stop(reason === 'interrupted' && (panorama || browserCamera)
        ? 'Camera bị gián đoạn. Mở lại để tiếp tục.'
        : browserCamera && reason === 'unavailable'
          ? 'Chưa mở được camera hoặc mô hình 3D. Thử lại trong Safari.'
          : errors[reason], reason),
    };
    const session = sdk
      ? OnirixSurface.open(sdk, configuredToken, layout, discoveries.current, opened.current, mode, callbacks)
      : new BrowserForestSurface(layout, opened.current, mode, callbacks);
    if (!session) {
      setProblem('Phiên camera trước đang đóng. Chờ một chút rồi mở lại.');
      return;
    }
    active.current = session;
    setPhase('opening');
  }

  function positionCreatureCard({ x, y }: CreatureScreenPoint) {
    const overlay = creatureOverlay.current;
    if (!overlay) return;
    overlay.style.setProperty('--creature-x', `${Math.round(x)}px`);
    overlay.style.setProperty('--creature-y', `${Math.round(y)}px`);
    overlay.classList.toggle('forest-creature-overlay-below', y < 144);
  }

  function discover(species: CreatureId, announce = true) {
    if (!recordForestFind(discoveries.current, species)) return;
    const fact = pickCreatureFact(species);
    setFinds((previous) => [...previous, { species, fact }]);
    if (announce) setAnnouncements((previous) => [...previous, species]);
  }

  function finish() {
    const saved = [...discoveries.current].map(saveDiscovery);
    if (saved.includes(false)) setStorageIssue(true);
    setFinished(true);
    stop();
  }

  function replay() {
    if (closing) return;
    discoveries.current.clear();
    opened.current.clear();
    const next = randomSeed();
    const newSeed = testSeed ?? (next === seed ? (seed + 1) >>> 0 : next);
    setSeed(newSeed);
    setFinished(false);
    setFinds([]);
    setOpenedCount(0);
    setRepositioning(false);
    setMetrics([]);
    setStorageIssue(false);
    setAnnouncements([]);
    setProblem('');
  }

  function leave() {
    stop();
    onBack();
  }

  function cameraHint(current: SurfacePhase) {
    if (current === 'recovering' && panorama) return 'Mất tín hiệu xoay. Giữ máy yên.';
    if (current === 'scanning' && slowScan) return 'Thử lia máy qua nền có họa tiết.';
    if (current !== 'tracking') return hints[current];
    if (returnDirection) return returnHints[returnDirection];
    if (needsFloorView) return 'Hướng máy xuống nền trước mặt.';
  }

  const help = browserCamera
    ? (panorama ? 'Xoay máy hoặc kéo màn hình. Chạm sinh vật để xem.' : 'Đi chậm hoặc bấm Tiến. Chạm sinh vật để xem.')
    : (panorama ? 'Xoay tại chỗ. Chạm sinh vật để tìm hiểu.' : 'Đến gần rồi chạm sinh vật để tìm hiểu.');
  const message = phase && cameraHint(phase);

  if (phase) return (
    <section className="forest-camera" aria-label="Tiny Forest AR">
      {phase === 'scanning' && <span className="forest-reticle" aria-hidden="true" />}
      <div ref={creatureOverlay} className="forest-creature-overlay" hidden={!inspectedCreature}>
        {inspectedCreature && <>
          <span className="forest-creature-marker" aria-hidden="true" />
          <div className="forest-creature-card" role="status">
            <strong>{inspectedCreature.name}</strong>
            <p>{inspectedFact?.text ?? inspectedCreature.discovery}</p>
          </div>
        </>}
      </div>
      <div className="forest-camera-top">
        <div className="forest-camera-summary">
          <h1>{panorama ? 'Rừng 360°' : 'Đi bộ AR'}</h1>
          {(phase === 'tracking' || phase === 'recovering') && <p role="status" className="forest-progress">
            {finds.length}/{area.creatures.length} loài
            {!panorama && ` · ${openedCount}/${forestSectorCount} vùng mở`}
          </p>}
        </div>
        {message && <p className="forest-camera-message" role="status">{message}</p>}
      </div>
      <div className="forest-camera-bottom">
        {phase === 'tracking' && showHint ? <p id="forest-camera-help" className="forest-hint">{help}</p>
          : phase === 'tracking' && announcement && !inspectedCreature && <p className="forest-achievement" role="status">Đã gặp {announcement.name.toLowerCase()}</p>}
        <div className="forest-camera-controls" role="group" aria-label="Điều khiển AR">
          <button type="button" aria-label="Về bản đồ khám phá" onClick={leave}>Bản đồ</button>
          {browserCamera && !panorama && phase === 'tracking' && <button type="button" onClick={() => {
            if (active.current instanceof BrowserForestSurface) active.current.advance();
          }}>Tiến</button>}
          {phase === 'tracking' && <button type="button" aria-expanded={showHint}
            aria-controls={showHint ? 'forest-camera-help' : undefined} onClick={() => setShowHint(!showHint)}>Gợi ý</button>}
          {phase === 'recovering' && panorama && <button type="button" aria-label="Mở lại camera"
            onClick={() => stop('', 'Mở lại camera 360°')}>Mở lại</button>}
          {phase === 'recovering' && !panorama && <button type="button" aria-label="Đặt lại vị trí rừng" onClick={() => {
            setRepositioning(true);
            stop('', 'Đặt lại vị trí sau khi mất dấu');
          }}>Đặt lại</button>}
          <button type="button" className="forest-camera-done" aria-label="Kết thúc lượt dạo" onClick={finish}>Xong</button>
        </div>
      </div>
    </section>
  );

  return (
    <section className="forest-expedition" aria-labelledby="expedition-title">
      <button type="button" className="back-button" aria-label="Về bản đồ khám phá" onClick={leave}>← Bản đồ</button>
      <h1 id="expedition-title">{finished ? 'Kết quả lượt dạo' : 'Tiny Forest AR'}</h1>
      {finished ? <p role="status">Đã gặp {finds.length}/{area.creatures.length} loài
        {!panorama && ` và mở ${openedCount}/${forestSectorCount} vùng`}.</p> : (
        <>
          <fieldset className="forest-mode" disabled={closing || repositioning}>
            <legend>Chế độ khám phá</legend>
            <label><input type="radio" name="forest-mode" checked={!panorama} onChange={() => setMode('walk')} /> Đi bộ AR</label>
            <label><input type="radio" name="forest-mode" checked={panorama} onChange={() => setMode('panorama')} /> Rừng 360°</label>
          </fieldset>
          <p>{browserCamera
            ? (panorama ? 'Xoay máy hoặc kéo màn hình để tìm sinh vật.'
              : 'Đi chậm hoặc bấm Tiến để khám phá. Vị trí trong rừng được ước lượng.')
            : panorama ? 'Đứng tại chỗ, xoay máy để tìm sinh vật.'
            : repositioning
            ? 'Quét nền mới. Tiến độ được giữ.'
            : 'Quét nền phẳng, rồi đi chậm để khám phá.'}</p>
          <button type="button" className="action-button" onClick={open} disabled={closing || sdkLoading}>
            {closing ? 'Đang đóng camera…' : sdkLoading ? 'Đang tải Onirix…'
              : sdk || !configuredToken ? (repositioning ? 'Quét nền ở vị trí mới' : 'Mở camera') : 'Tải lại Onirix'}
          </button>
          {finds.length > 0 && <button className="back-button" onClick={finish}>Kết thúc lượt dạo</button>}
        </>
      )}
      {problem && <p role="status">{problem}</p>}
      <ul className="forest-discoveries">
        {area.creatures.map((creature) => {
          const discovery = finds.find(({ species }) => species === creature.id);
          return (
            <li key={creature.id}>
              <strong>{creature.name}</strong>
              <span>{discovery ? 'Đã gặp trong lượt này' : 'Chưa gặp trong lượt này'}</span>
              <span>{isSavedDiscovery(creature.id) ? 'Đã lưu trên thiết bị' : 'Chưa lưu trên thiết bị'}</span>
              {discovery?.fact && (
                <p className="forest-discovery-fact">{discovery.fact.text}{' '}
                  <a href={discovery.fact.source.url} target="_blank" rel="noreferrer">{discovery.fact.source.name}</a>
                </p>
              )}
              {discovery && !discovery.fact && <p className="forest-discovery-fact">{creature.discovery}</p>}
              {finished && discovery &&
                <button className="back-button" onClick={() => onSelect(creature)}>Xem {creature.name.toLowerCase()} trong Creature Lab</button>}
            </li>
          );
        })}
      </ul>
      {storageIssue && <p role="status">Safari chưa lưu được một hoặc nhiều khám phá trên thiết bị.</p>}
      {finished && <button className="action-button" disabled={closing} onClick={replay}>Chơi lại</button>}
      {metrics.length > 0 && (
        <details className="forest-measurements">
          <summary>Số đo phiên camera</summary>
          <ol>{metrics.map((sample, index) => (
            <li key={index}>
              {sample.firstVisibleMs === undefined
                ? 'Sinh vật chưa xuất hiện'
                : `Mở camera → hiện sinh vật ${sample.firstVisibleMs} ms`}
              {sample.scanMs !== undefined && ` · quét → hiện ${sample.scanMs} ms`}
              {' · '}{sample.panorama ? 'mất tín hiệu xoay' : 'mất tracking'} {sample.trackingLosses}
              {!sample.panorama && <>
                {' · '}mất pose {sample.poseGaps} · pose trở lại {sample.poseResumptions} · nhảy pose bị chặn {sample.poseJumps}
                {' · '}mẫu mặt đất {sample.floorHits} · {sample.floorLocked ? 'đã chốt nền' : 'chưa chốt nền'}
                {' · '}đã mở {sample.openedSectors}/{forestSectorCount} vùng thêm · nền danh nghĩa {sample.openedArea.toFixed(2)} đơn vị tracker²
              </>}
              {' · '}khung đủ điều kiện gặp {sample.eligibleEncounterFrames}
              {' · '}khoảng ngắt pose dài nhất {sample.maxPoseGapMs} ms · dừng ở {sample.phase}
              {' · '}{sample.reason}
              {sample.frameP95Ms !== undefined && ` · khoảng cách khung hình P95 ${sample.frameP95Ms} ms`}
            </li>
          ))}</ol>
        </details>
      )}
    </section>
  );
}
