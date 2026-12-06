import { Euler, MathUtils, Matrix4 } from 'three';

type DeviceAngles = Pick<DeviceOrientationEvent, 'alpha' | 'beta' | 'gamma'>;
const deviceToCamera = new Matrix4().makeRotationX(-Math.PI / 2);

export function readDevicePose({ alpha, beta, gamma }: DeviceAngles, screenAngle: number, target: Matrix4) {
  if (alpha === null || beta === null || gamma === null || ![alpha, beta, gamma, screenAngle].every(Number.isFinite)) return false;
  const radians = MathUtils.degToRad;
  target.makeRotationFromEuler(new Euler(radians(beta), radians(alpha), -radians(gamma), 'YXZ'))
    .multiply(deviceToCamera);
  if (screenAngle !== 0) target.multiply(new Matrix4().makeRotationZ(-radians(screenAngle)));
  return true;
}

export function readZeroDegreePose(angles: DeviceAngles, screenAngle: number, target: Matrix4) {
  // Onirix 1.11.1 skips samples with zero degrees on any axis.
  return (angles.alpha === 0 || angles.beta === 0 || angles.gamma === 0) && readDevicePose(angles, screenAngle, target);
}
