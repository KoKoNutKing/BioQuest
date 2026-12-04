const runtimeUrl = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
const modelRoot = 'https://tfhub.dev/tensorflow/tfjs-model/deeplab/ade20k/1/quantized/1/1/';

type Tensor = { shape: number[]; data(): Promise<ArrayLike<number>>; dispose(): void };
type Graph = { execute(input: Tensor): Tensor | Tensor[]; dispose(): void };
type TensorFlow = {
  ready(): Promise<void>;
  getBackend(): string;
  browser: { fromPixels(canvas: HTMLCanvasElement): Tensor };
  expandDims(input: Tensor, axis: number): Tensor;
  tidy<T>(run: () => T): T;
  loadGraphModel(url: string, options: { weightUrlConverter(path: string): Promise<string> }): Promise<Graph>;
};

function runtime(): TensorFlow | undefined {
  return (window as Window & { tf?: TensorFlow }).tf;
}

let runtimeRequest: Promise<void> | undefined;

function loadRuntime() {
  if (runtime()) return Promise.resolve();
  runtimeRequest ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = runtimeUrl;
    const end = () => window.clearTimeout(timeout);
    const timeout = window.setTimeout(() => {
      script.remove();
      reject(new Error('Hết thời gian tải TensorFlow.js'));
    }, 15000);
    script.onload = () => { end(); resolve(); };
    script.onerror = () => { end(); script.remove(); reject(new Error('Không tải được TensorFlow.js')); };
    document.head.append(script);
  }).catch((error: unknown) => {
    runtimeRequest = undefined;
    throw error;
  });
  return runtimeRequest;
}

export type Segmenter = {
  backend: string;
  segment(image: ImageBitmap | ImageData | VideoFrame | HTMLImageElement, width: number, height: number): Promise<{
    mask: ArrayLike<number>; width: number; height: number; durationMs: number;
  }>;
  dispose(): void;
};

export async function loadSegmenter(modelSide = 513): Promise<Segmenter> {
  await loadRuntime();
  const tf = runtime();
  if (!tf) throw new Error('TensorFlow.js chưa khởi tạo');
  await tf.ready();
  const model = await tf.loadGraphModel(`${modelRoot}model.json?tfjs-format=file`, {
    weightUrlConverter: async (path) => `${modelRoot}${path}?tfjs-format=file`,
  });
  const resized = document.createElement('canvas');
  const original = document.createElement('canvas');
  const dest = resized.getContext('2d', { willReadFrequently: true });
  const source = original.getContext('2d');
  if (!dest || !source) {
    model.dispose();
    throw new Error('Không tạo được bộ đệm ảnh');
  }
  return {
    backend: tf.getBackend(),
    async segment(image, width, height) {
      const started = performance.now();
      const scale = modelSide / Math.max(width, height);
      const targetWidth = Math.max(1, Math.round(width * scale));
      const targetHeight = Math.max(1, Math.round(height * scale));
      resized.width = targetWidth;
      resized.height = targetHeight;
      if (image instanceof ImageData) {
        original.width = width;
        original.height = height;
        source.putImageData(image, 0, 0);
        dest.drawImage(original, 0, 0, targetWidth, targetHeight);
      } else {
        dest.drawImage(image, 0, 0, targetWidth, targetHeight);
      }
      const result = tf.tidy(() => model.execute(tf.expandDims(tf.browser.fromPixels(resized), 0)));
      const output = Array.isArray(result) ? result[0] : result;
      try {
        const mask = await output.data();
        const outputShape = output.shape.filter((dimension) => dimension !== 1);
        if (outputShape.length !== 2 || mask.length !== outputShape[0] * outputShape[1]) {
          throw new Error('Kích thước mặt nạ DeepLab ngoài dự kiến');
        }
        return { mask, width: outputShape[1], height: outputShape[0], durationMs: performance.now() - started };
      } finally {
        if (Array.isArray(result)) result.forEach((tensor) => tensor.dispose());
        else result.dispose();
      }
    },
    dispose: () => model.dispose(),
  };
}
