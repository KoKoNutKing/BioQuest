import { Matrix4, Vector3 } from 'three';

// The world and the surface poses are both relative to the same camera frame.
export function poseInWorld(worldInCamera: Matrix4, objectInCamera: Matrix4) {
  return worldInCamera.clone().invert().multiply(objectInCamera);
}

export function floorOffsetInWorld(worldInCamera: Matrix4, surfaceInCamera: Matrix4, point: Vector3) {
  return poseInWorld(worldInCamera, surfaceInCamera)
    .multiply(new Matrix4().makeTranslation(point.x, 0, point.z));
}
