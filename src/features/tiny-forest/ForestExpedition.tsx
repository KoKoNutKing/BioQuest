import { useEffect, useMemo, useRef, useState } from 'react';
import type { Area, Creature, CreatureId } from '../../content/world';
import { pickCreatureFact, type CreatureFact } from '../../content/creatureFacts';
import { isSavedDiscovery, recordForestFind, saveDiscovery } from './forestDiscoveries';
import { createHunt, forestSectorCount } from './forestHunt';
import { loadOnirix, OnirixSurface, type SurfaceError, type SurfacePhase } from './onirixSurface';
import './forest-expedition.css';

const configuredToken = import.meta.env.VITE_BIOQUEST_ONIRIX_TOKEN?.trim() ?? '';
const seedSetting = import.meta.env.VITE_BIOQUEST_FOREST_TEST_SEED?.trim();
const testSeed = seedSetting && /^\d{1,10}$/.test(seedSetting) ? Number(seedSetting) >>> 0 : undefined;
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const hints: Record<SurfacePhase, string> = {
  opening: 'Đang mở camera sau và tải sinh vật…',
  motion: 'Chọn Okay! trong hộp thoại Onirix, rồi cho phép Safari truy cập chuyển động.',
  scanning: 'Hướng dấu ngắm xuống mặt đất gần chân. Lia nhẹ trên nền có chi tiết.',
  acquiring: 'Đã tìm thấy nền. Giữ máy ổn định để khu rừng xuất hiện.',
  tracking: 'Đi chậm về phía rìa cỏ, hướng máy xuống nền trước mặt. Đến gần sinh vật và giữ nó trong khung hình.',
  recovering: 'Tạm mất dấu. Hướng máy về vùng vừa quét để tìm lại khu rừng.',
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
const factDisplayMs = 6000;

export default function ForestExpedition({ area, onBack, onSelect }: Props) {
  const [sdk, setSdk] = useState<Awaited<ReturnType<typeof loadOnirix>>>();
  const [sdkLoading, setSdkLoading] = useState(Boolean(configuredToken));
  const [phase, setPhase] = useState<SurfacePhase>();
  const [problem, setProblem] = useState('');
  const [closing, setClosing] = useState(false);
  const [finds, setFinds] = useState<Discovery[]>([]);
  const [metrics, setMetrics] = useState<Metrics[]>([]);
  const [storageIssue, setStorageIssue] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [needsFloorView, setNeedsFloorView] = useState(false);
  const [slowScan, setSlowScan] = useState(false);
  const [announcements, setAnnouncements] = useState<CreatureId[]>([]);
  const [finished, setFinished] = useState(false);
  const [latestRegion, setLatestRegion] = useState<number>();
  const [seed, setSeed] = useState(() => testSeed ?? randomSeed());
  const layout = useMemo(() => createHunt(seed), [seed]);
  const active = useRef<OnirixSurface>(null);
  const discoveries = useRef(new Set<CreatureId>());
  const opened = useRef(new Set<number>());
  const mounted = useRef(false);
  const debug = import.meta.env.DEV || new URLSearchParams(window.location.search).get('dev') === '1';
  const announcement = area.creatures.find(({ id }) => id === announcements[0]);
  const announcedFact = finds.find(({ species }) => species === announcements[0])?.fact;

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
    const timeout = window.setTimeout(() => setAnnouncements((items) => items.slice(1)), factDisplayMs);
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
    setNeedsFloorView(false);
    setSlowScan(false);
    setAnnouncements([]);
    setProblem(message);
    if (!session) return;
    const sample = session.metrics();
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
    if (!configuredToken) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setProblem('Mở trang qua HTTPS được iPhone tin cậy để dùng camera.');
      return;
    }
    if (!sdk) {
      prepareSdk();
      return;
    }
    const session = OnirixSurface.open(sdk, configuredToken, layout, discoveries.current, opened.current, {
      phase: setPhase,
      encounter: discover,
      regionOpened: setLatestRegion,
      floorView: setNeedsFloorView,
      error: (reason) => stop(errors[reason], reason),
    });
    if (!session) {
      setProblem('Phiên camera trước đang đóng. Chờ một chút rồi mở lại.');
      return;
    }
    active.current = session;
    setPhase('opening');
  }

  function discover(species: CreatureId) {
    if (!recordForestFind(discoveries.current, species)) return;
    const fact = pickCreatureFact(species);
    setFinds((previous) => [...previous, { species, fact }]);
    setAnnouncements((previous) => [...previous, species]);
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
    setLatestRegion(undefined);
    setMetrics([]);
    setStorageIssue(false);
    setAnnouncements([]);
    setProblem('');
  }

  const returnButton = <button type="button" className="back-button" onClick={() => { stop(); onBack(); }}>Về bản đồ khám phá</button>;

  if (phase) return (
    <section className="forest-camera" aria-label="Tiny Forest AR">
      {phase === 'scanning' && <span className="forest-reticle" aria-hidden="true" />}
      <div className="forest-camera-top">
        <h1>Tiny Forest AR</h1>
        <p>{phase === 'scanning' && slowScan
          ? 'Chưa chốt được nền. Thử hướng vào đường ron hoặc vùng có họa tiết, rồi giữ dấu ngắm ở đó một lát.'
          : phase === 'tracking' && needsFloorView
            ? 'Hướng camera về phần nền phẳng ngay trước mặt. Nếu đã qua rìa, quay lại phần cỏ đã mở.'
            : hints[phase]}</p>
        {(phase === 'tracking' || phase === 'recovering') && <p role="status" className="forest-progress">
          {finds.length}/{area.creatures.length} loài · {opened.current.size}/{forestSectorCount} vùng mở
          {latestRegion !== undefined && ` · Vùng mới nhất: ${layout.sectors[latestRegion].name}`}
        </p>}
      </div>
      {announcement && (
        <div className="forest-achievement" role="status">
          <strong>Đã khám phá {announcement.name.toLowerCase()}!</strong>
          <span>{announcedFact?.text ?? announcement.discovery}</span>
          {announcedFact && <small>{announcedFact.source.name}</small>}
        </div>
      )}
      <div className="forest-camera-controls">
        {returnButton}
        {phase === 'tracking' && showHint && <p className="forest-hint">Tìm bọ rùa trên lá, bướm gần hoa, ốc sên cạnh đá, châu chấu trong bụi cỏ và chuồn chuồn trên cành cao.</p>}
        {phase === 'tracking' && <button className="back-button" aria-expanded={showHint} onClick={() => setShowHint(!showHint)}>Gợi ý</button>}
        {phase === 'recovering' && <button className="back-button" onClick={() => stop(
          'Quét lại để tiếp tục. Vị trí sinh vật có thể đổi, các khám phá trong lượt vẫn được giữ.', 'Quét lại sau khi mất tracking',
        )}>Quét lại</button>}
        <button className="back-button" onClick={finish}>Kết thúc lượt dạo</button>
      </div>
    </section>
  );

  return (
    <section className="forest-expedition" aria-labelledby="expedition-title">
      {returnButton}
      <h1 id="expedition-title">{finished ? 'Kết quả lượt dạo' : 'Tiny Forest AR'}</h1>
      {finished ? <p role="status">Đã gặp {finds.length}/{area.creatures.length} loài và mở {opened.current.size}/{forestSectorCount} vùng.</p> : (
        <>
          <p>Quét một khoảng nền phẳng, thoáng và có họa tiết. Tìm sinh vật đầu tiên ở điểm quét, rồi đi ra các rìa cỏ để mở đường tới bãi đá, bãi cỏ cao và lối ven ao.</p>
          {!configuredToken && <p role="status">Bản thử chưa cấu hình token Onirix Engine SDK trên máy phục vụ.</p>}
          <button type="button" className="action-button" onClick={open} disabled={!configuredToken || closing || sdkLoading}>
            {closing ? 'Đang đóng camera…' : sdkLoading ? 'Đang tải Onirix…' : sdk || !configuredToken ? 'Mở camera' : 'Tải lại Onirix'}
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
                : `Mở camera → hiện sinh vật ${sample.firstVisibleMs} ms · quét → hiện ${sample.scanMs} ms`}
              {' · '}mất tracking {sample.trackingLosses} · mất pose {sample.poseGaps} · pose trở lại {sample.poseResumptions}
              {' · '}nhảy pose bị chặn {sample.poseJumps}
              {' · '}mẫu mặt đất {sample.floorHits} · {sample.floorLocked ? 'đã chốt nền' : 'chưa chốt nền'}
              {' · '}đã mở {sample.openedSectors}/{forestSectorCount} vùng thêm · nền danh nghĩa {sample.openedArea.toFixed(2)} đơn vị tracker²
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
