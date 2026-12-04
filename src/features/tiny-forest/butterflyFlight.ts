import { MathUtils, type Object3D } from 'three';

// Animate relative to the floor anchor. The figure eight gives the butterfly a turn in each direction.
export function updateButterflyFlight(butterfly: Object3D, seconds: number) {
  const pace = 1.35 + 0.12 * Math.cos(0.78 * seconds);
  const lap = 1.35 * seconds + (0.12 / 0.78) * Math.sin(0.78 * seconds);
  const x = 0.22 * Math.sin(lap);
  const y = 0.31 + 0.04 * Math.sin(lap + 0.5) + 0.012 * Math.sin(2 * lap - 0.3);
  const z = 0.13 * Math.sin(2 * lap);
  butterfly.position.set(x, y, z);

  const dx = 0.22 * Math.cos(lap);
  const dy = 0.04 * Math.cos(lap + 0.5) + 0.024 * Math.cos(2 * lap - 0.3);
  const dz = 0.26 * Math.cos(2 * lap);
  const heading = Math.atan2(dx, dz);
  const pitch = -0.72 * Math.atan2(dy, Math.hypot(dx, dz));
  const turnRate = pace * (-dz * x + 4 * dx * z) / (dx * dx + dz * dz);
  const bank = -0.46 * Math.tanh(0.36 * turnRate);
  butterfly.rotation.set(pitch, heading, bank, 'YXZ');

  // Alternate bursts of flapping with short glides while keeping the wing phase continuous.
  const strength = 0.12 + 0.88 * MathUtils.smoothstep(Math.cos(2.5 * seconds), -0.65, 0.30);
  return 0.10 + 0.48 * strength * Math.sin(22 * seconds + 0.45 * Math.sin(2.5 * seconds));
}
