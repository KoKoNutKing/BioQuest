// Class IDs from the TensorFlow.js DeepLab ADE20K label table (index 0 = background).
const plants = new Set([5, 10, 18, 67, 73]);
const ground = new Set([4, 12, 14, 30, 47, 52, 92, 95]);
const bins = 6;

export function summarizeHabitat(mask: ArrayLike<number>, width: number, height: number) {
  const tiles = Array.from({ length: bins * bins }, () => ({ plant: 0, ground: 0, total: 0 }));
  let plantPixels = 0;
  let groundPixels = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const tile = tiles[Math.floor(y * bins / height) * bins + Math.floor(x * bins / width)];
      const label = mask[y * width + x];
      tile.total += 1;
      if (plants.has(label)) {
        tile.plant += 1;
        plantPixels += 1;
      } else if (ground.has(label)) {
        tile.ground += 1;
        groundPixels += 1;
      }
    }
  }
  const plantCoverage = plantPixels / (width * height);
  const groundCoverage = groundPixels / (width * height);
  const nearby = tiles.some((tile, i) => {
    if (tile.ground / tile.total < 0.25) return false;
    const x = i % bins;
    const y = Math.floor(i / bins);
    return [[x, y], [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([nx, ny]) => {
      if (nx < 0 || nx >= bins || ny < 0 || ny >= bins) return false;
      const neighbor = tiles[ny * bins + nx];
      return neighbor.plant / neighbor.total >= 0.25;
    });
  });
  const habitat = plantCoverage >= 0.08 && groundCoverage >= 0.12 && nearby ? 'plant-near-ground' : 'uncertain';
  return { plantCoverage, groundCoverage, nearby, habitat };
}

export function habitatOverlay(mask: ArrayLike<number>) {
  const colors = new Uint8ClampedArray(mask.length * 4);
  for (let i = 0; i < mask.length; i += 1) {
    if (plants.has(mask[i])) colors.set([47, 210, 113, 145], i * 4);
    else if (ground.has(mask[i])) colors.set([236, 147, 56, 145], i * 4);
  }
  return colors;
}

export function placementDecision({ firstCandidate, reportAt, consecutive, now, failed }: {
  firstCandidate: number;
  reportAt: number;
  consecutive: number;
  now: number;
  failed: boolean;
}) {
  if (now - reportAt <= 1800 && consecutive >= 2) return 'habitat';
  if (failed || now - firstCandidate >= 2400) return 'tracker-fallback';
  return 'wait';
}
