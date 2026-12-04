import { loadSegmenter, type Segmenter } from './deeplab';
import { placementDecision, summarizeHabitat } from './habitat';

const sampleIntervalMs = 1000;

export function createEnvironmentTrial() {
  const started = performance.now();
  let segmenter: Segmenter | undefined;
  let closed = false;
  let busy = false;
  let failure: string | undefined;
  let loadedMs: number | undefined;
  let nextSample = 0;
  let firstCandidate: number | undefined;
  let lastNumber = -1;
  let consecutive = 0;
  let decision: ReturnType<typeof placementDecision> | undefined;
  let latest: ReturnType<typeof summarizeHabitat> & { frame: number; captureAt: number } | undefined;
  const durations: number[] = [];
  const observations = { habitat: 0, uncertain: 0 };

  void loadSegmenter().then((loaded) => {
    if (closed) loaded.dispose();
    else {
      segmenter = loaded;
      loadedMs = Math.round(performance.now() - started);
    }
  }).catch((error: unknown) => { failure = String(error); });

  return {
    observe({ image, width, height, number, now }: {
      image: ImageBitmap | ImageData | VideoFrame; width: number; height: number; number: number; now: number;
    }) {
      if (!segmenter || busy || closed || failure || width <= 0 || height <= 0 || now < nextSample || number === lastNumber) return;
      busy = true;
      nextSample = now + sampleIntervalMs;
      lastNumber = number;
      const active = segmenter;
      // Copy the SDK frame synchronously during segment(). Only the output readback is awaited.
      void active.segment(image, width, height).then((result) => {
        if (closed) return;
        const summary = summarizeHabitat(result.mask, result.width, result.height);
        if (summary.habitat === 'plant-near-ground') {
          consecutive = latest && now - latest.captureAt <= 3000 ? consecutive + 1 : 1;
          observations.habitat += 1;
        } else {
          consecutive = 0;
          observations.uncertain += 1;
        }
        latest = { ...summary, frame: number, captureAt: now };
        durations.push(result.durationMs);
      }).catch((error: unknown) => { failure = String(error); }).finally(() => {
        busy = false;
        if (closed) active.dispose();
      });
    },
    choose(_candidate: unknown, now: number): 'place' | 'wait' {
      firstCandidate ??= now;
      decision = placementDecision({ firstCandidate, reportAt: latest?.captureAt ?? -Infinity, consecutive, now, failed: !!failure });
      return decision === 'wait' ? 'wait' : 'place';
    },
    details() {
      const sorted = [...durations].sort((a, b) => a - b);
      const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1];
      return {
        model: 'DeepLab v3 MobileNetV2 ADE20K (1 byte)',
        backend: segmenter?.backend,
        modelLoadMs: loadedMs,
        inferenceCount: durations.length,
        inferenceFirstMs: durations.length ? Math.round(durations[0]) : undefined,
        inferenceP95Ms: p95 === undefined ? undefined : Math.round(p95),
        observations,
        latest,
        decision,
        failure,
      };
    },
    dispose() {
      closed = true;
      if (!busy) segmenter?.dispose();
    },
  };
}
