import { Color, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { createTrialScene } from './scene';

const host = document.querySelector<HTMLDivElement>('#preview')!;
const status = document.querySelector<HTMLParagraphElement>('#preview-status')!;
const record = document.querySelector<HTMLButtonElement>('#record-preview')!;
const clip = document.querySelector<HTMLParagraphElement>('#preview-clip')!;

function enableRecording(canvas: HTMLCanvasElement) {
  const mimeType = 'video/webm;codecs=vp8';
  if (!canvas.captureStream || !window.MediaRecorder?.isTypeSupported(mimeType)) return;
  record.hidden = false;
  let previousUrl: string | undefined;
  record.onclick = () => {
    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks: Blob[] = [];
    record.disabled = true;
    clip.textContent = 'Đang ghi cảnh xem trước…';
    recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      previousUrl = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
      const download = document.createElement('a');
      download.href = previousUrl;
      download.download = 'bioquest-canh-chung-desktop.webm';
      download.textContent = 'Tải video xem trước desktop';
      clip.replaceChildren(download);
      record.disabled = false;
    };
    recorder.start();
    window.setTimeout(() => recorder.stop(), 6000);
  };
}

async function preview() {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setSize(640, 380, false);
  host.append(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(0xe9f0e1);
  const key = new DirectionalLight(0xffffff, 2);
  key.position.set(-2, 4, 3);
  scene.add(key, new HemisphereLight(0xfff1cb, 0x597a42, 2));
  const camera = new PerspectiveCamera(43, 640 / 380, 0.05, 20);
  const trial = createTrialScene();
  scene.add(trial.root);
  await trial.ready;
  status.textContent = 'Hai mô hình đã tải.';
  enableRecording(renderer.domElement);
  const started = performance.now();
  renderer.setAnimationLoop(() => {
    const seconds = (performance.now() - started) / 1000;
    trial.update(seconds);
    camera.position.set(Math.sin(seconds * 0.6) * 0.48, 0.63, 0.9);
    camera.lookAt(0, 0.13, 0);
    renderer.render(scene, camera);
  });
}

void preview().catch((error: unknown) => {
  status.textContent = `Không thể xem cảnh: ${String(error)}`;
});
