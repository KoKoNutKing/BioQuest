import { useEffect, useRef, useState } from 'react';
import { toDataURL } from 'qrcode';
import { tinyForestLinks } from './arLinks';
import './ar-map-entry.css';

export default function ArMapEntry({ shareOnly = false }: { shareOnly?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [qr, setQr] = useState('');
  const [qrFailed, setQrFailed] = useState(false);
  const links = tinyForestLinks(window.location.href, import.meta.env.BASE_URL,
    import.meta.env.VITE_TINY_FOREST_AR_URL, import.meta.env.VITE_TINY_FOREST_LAN_URL);
  const shareHref = links.qr?.href;

  useEffect(() => {
    if (shareOnly || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const modal = dialog.current;
    if (modal && !modal.open) modal.showModal();
    return () => modal?.close();
  }, [shareOnly]);

  useEffect(() => {
    if (!shareHref) return;
    let active = true;
    toDataURL(shareHref, { width: 256, margin: 4, errorCorrectionLevel: 'M' }).then(
      (data) => { if (active) setQr(data); },
      () => { if (active) setQrFailed(true); },
    );
    return () => { active = false; };
  }, [shareHref]);

  return (
    <div className="forest-ar-entry">
      <button ref={opener} type="button" className="back-button" onClick={() => dialog.current?.showModal()}>
        QR mở AR trên iPhone
      </button>
      {!shareOnly && <a className="back-button forest-ar-direct" href={links.open.href}>Mở Tiny Forest AR</a>}
      <dialog ref={dialog} className="forest-ar-dialog" aria-labelledby="forest-ar-dialog-title"
        onClose={() => { if (!dialog.current?.open) opener.current?.focus(); }}>
        <h2 id="forest-ar-dialog-title">Khám phá Tiny Forest trên iPhone</h2>
        {shareHref && <p>Quét bằng Camera trên iPhone, chạm liên kết rồi chọn <strong>Mở camera</strong> trong BioQuest.</p>}
        {qr && <img src={qr} width="256" height="256" alt="Mã QR mở Tiny Forest AR" />}
        {shareHref && !qr && <p role="status">{qrFailed ? 'Chưa tạo được mã QR. Bạn có thể mở liên kết bên dưới.' : 'Đang tạo mã QR…'}</p>}
        {shareHref && <p><a href={shareHref}>Mở liên kết Tiny Forest AR</a></p>}
        {!shareHref && <p>Mở bản đồ bằng địa chỉ HTTPS của máy chủ để lấy mã QR.</p>}
        <form method="dialog">
          <button type="submit" className="back-button">{shareOnly ? 'Đóng mã QR' : 'Tiếp tục xem bản đồ 3D'}</button>
        </form>
      </dialog>
    </div>
  );
}
