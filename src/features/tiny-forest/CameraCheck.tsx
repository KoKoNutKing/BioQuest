import { useCallback, useEffect, useRef, useState } from 'react';
import { sceneUrl, tinyForestArScene } from './arLinks';
import './tiny-forest-ar.css';

export default function CameraCheck() {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const attempt = useRef(0);
  const [status, setStatus] = useState<'idle' | 'starting' | 'playing' | 'stopped' | 'error'>('idle');
  const active = status === 'starting' || status === 'playing';

  const release = useCallback(() => {
    attempt.current += 1;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);
  const stop = useCallback(() => {
    release();
    setStatus('stopped');
  }, [release]);

  useEffect(() => {
    const onVisibility = () => { if (document.hidden && stream.current) stop(); };
    window.addEventListener('pagehide', release);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', release);
      document.removeEventListener('visibilitychange', onVisibility);
      release();
    };
  }, [release, stop]);

  async function start() {
    const request = ++attempt.current;
    setStatus('starting');
    try {
      const source = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      if (request !== attempt.current || !video.current || document.hidden) {
        source.getTracks().forEach((track) => track.stop());
        if (request === attempt.current) setStatus('stopped');
        return;
      }
      stream.current = source;
      source.getVideoTracks()[0]?.addEventListener('ended', stop, { once: true });
      video.current.srcObject = source;
      await video.current.play();
      if (request === attempt.current) setStatus('playing');
    } catch {
      if (request !== attempt.current) return;
      release();
      setStatus('error');
    }
  }

  return (
    <section aria-labelledby="camera-check-title">
      <h1 id="camera-check-title">Kiểm tra camera Safari</h1>
      <p>Trang này chỉ mở camera sau. Di chuyển iPhone nhẹ và thử bấm Dừng camera sau vài giây.</p>
      <button className="back-button" type="button" onClick={active ? stop : start}>
        {active ? 'Dừng camera' : 'Bật camera'}
      </button>
      <p role="status">{{
        idle: 'Camera chưa mở.',
        starting: 'Đang mở camera…',
        playing: 'Camera đang chạy.',
        stopped: 'Đã dừng camera.',
        error: 'Chưa mở được camera. Kiểm tra quyền truy cập trong Safari.',
      }[status]}</p>
      <video className="tiny-forest-ar-view tiny-forest-camera-check" ref={video} autoPlay muted playsInline hidden={!active} />
      <a className="back-button tiny-forest-ar-fallback" href={sceneUrl(tinyForestArScene).href}>Mở bản thử AR</a>
    </section>
  );
}
