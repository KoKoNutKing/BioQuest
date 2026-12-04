import { loadSegmenter } from './deeplab';
import { habitatOverlay, summarizeHabitat } from './habitat';

const input = document.querySelector<HTMLInputElement>('#photo')!;
const display = document.querySelector<HTMLCanvasElement>('#result')!;
const details = document.querySelector<HTMLPreElement>('#details')!;
let loading: ReturnType<typeof loadSegmenter> | undefined;
const modelSide = new URLSearchParams(location.search).get('size') === '513' ? 513 : 193;

input.addEventListener('change', async () => {
  const file = input.files?.[0];
  if (!file) return;
  input.disabled = true;
  display.hidden = true;
  details.textContent = 'Đang tải mô hình hoặc phân tích ảnh…';
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    const started = performance.now();
    const [segmenter] = await Promise.all([loading ??= loadSegmenter(modelSide), image.decode()]);
    const loadAndDecodeMs = Math.round(performance.now() - started);
    const { mask, width, height, durationMs } = await segmenter.segment(image, image.naturalWidth, image.naturalHeight);
    const overlay = document.createElement('canvas');
    overlay.width = width;
    overlay.height = height;
    overlay.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(habitatOverlay(mask)), width, height), 0, 0);
    const scale = Math.min(1, 640 / Math.max(image.naturalWidth, image.naturalHeight));
    display.width = Math.round(image.naturalWidth * scale);
    display.height = Math.round(image.naturalHeight * scale);
    const context = display.getContext('2d')!;
    context.drawImage(image, 0, 0, display.width, display.height);
    context.imageSmoothingEnabled = false;
    context.drawImage(overlay, 0, 0, display.width, display.height);
    display.hidden = false;
    const classCounts = new Map<number, number>();
    for (let i = 0; i < mask.length; i += 1) classCounts.set(mask[i], (classCounts.get(mask[i]) ?? 0) + 1);
    details.textContent = JSON.stringify({ backend: segmenter.backend, loadAndDecodeMs, inferenceMs: Math.round(durationMs),
      mask: [width, height], topClasses: [...classCounts].sort((a, b) => b[1] - a[1]).slice(0, 6),
      ...summarizeHabitat(mask, width, height) }, null, 2);
  } catch (error) {
    loading = undefined;
    details.textContent = String(error);
  } finally {
    input.disabled = false;
    input.value = '';
    URL.revokeObjectURL(url);
  }
});
