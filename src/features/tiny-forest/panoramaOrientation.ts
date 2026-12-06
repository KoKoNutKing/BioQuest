import { Euler, MathUtils, Matrix4 } from 'three';

type DeviceAngles = Pick<DeviceOrientationEvent, 'alpha' | 'beta' | 'gamma'>;
const deviceToCamera = new Matrix4().makeRotationX(-Math.PI / 2);

export function readZeroDegreePose({ alpha, beta, gamma }: DeviceAngles, screenAngle: number, target: Matrix4) {
  if (alpha === null || beta === null || gamma === null || ![alpha, beta, gamma, screenAngle].every(Number.isFinite)) return false;
  if (alpha !== 0 && beta !== 0 && gamma !== 0) return false;

  // Use the same camera axes as Onirix 1.11.1 for samples it skips when a component is zero.
  const radians = MathUtils.degToRad;
  target.makeRotationFromEuler(new Euler(radians(beta), radians(alpha), -radians(gamma), 'YXZ'))
    .multiply(deviceToCamera);
  if (screenAngle !== 0) target.multiply(new Matrix4().makeRotationZ(-radians(screenAngle)));
  return true;
}
