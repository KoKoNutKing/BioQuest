import { useEffect, useRef, useState } from 'react';
import { toDataURL } from 'qrcode';
import { tinyForestArUrl } from './arLinks';
import './ar-map-entry.css';

export default function ArMapEntry({ shareOnly = false }: { shareOnly?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [qr, setQr] = useState('');
  const [qrFailed, setQrFailed] = useState(false);
  const url = tinyForestArUrl();
  const href = url.href;
  const canShare = url.protocol === 'https:' && !/^(localhost|.*\.localhost|127\..*|\[::1\])$/i.test(url.hostname);

  useEffect(() => {
    if (shareOnly || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const modal = dialog.current;
    if (modal && !modal.open) modal.showModal();
    return () => modal?.close();
  }, [shareOnly]);

  useEffect(() => {
    if (!canShare) return;
    let active = true;
    toDataURL(href, { width: 256, margin: 4, errorCorrectionLevel: 'M' }).then(
      (data) => { if (active) setQr(data); },
      () => { if (active) setQrFailed(true); },
    );
    return () => { active = false; };
  }, [href, canShare]);

  return (
    <div className="forest-ar-entry">
      <button ref={opener} type="button" className="back-button" onClick={() => dialog.current?.showModal()}>
        Mở QR Tiny Forest
      </button>
      {!shareOnly && <a className="back-button forest-ar-direct" href={href}>Mở Tiny Forest AR</a>}
      <dialog ref={dialog} className="forest-ar-dialog" aria-labelledby="forest-ar-dialog-title"
        onClose={() => { if (!dialog.current?.open) opener.current?.focus(); }}>
        <h2 id="forest-ar-dialog-title">Khám phá Tiny Forest trên iPhone</h2>
        {canShare && <p>Mở Camera trên iPhone và quét mã để vào Tiny Forest AR trong Safari.</p>}
        {qr && <img src={qr} width="256" height="256" alt="Mã QR mở Tiny Forest AR" />}
        {canShare && !qr && <p role="status">{qrFailed ? 'Chưa tạo được mã QR.' : 'Đang tạo mã QR…'}</p>}
        {!canShare && <p>Mã QR cần URL HTTPS mà iPhone có thể truy cập.</p>}
        <form method="dialog">
          <button type="submit" className="back-button">{shareOnly ? 'Đóng mã QR' : 'Tiếp tục xem bản đồ 3D'}</button>
        </form>
      </dialog>
    </div>
  );
}
