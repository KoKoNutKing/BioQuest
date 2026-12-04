import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { floorOffsetInWorld, poseInWorld } from './poseMath.ts';

const startPlane = new Matrix4().makeRotationY(0.28).setPosition(1.2, 0, -1);
const offset = new Vector3(0.25, 0, -0.15);
const initialCamera = new Matrix4().makeRotationY(0.25).setPosition(0.7, -1.4, 1.3);
const continuedCamera = new Matrix4().makeRotationY(-1.32).setPosition(1.7, -1.4, 0.25);
const origin = (matrix) => new Vector3().setFromMatrixPosition(matrix);

test('a planted pose starts at the same location and orientation for world or parent', () => {
  const inCamera = initialCamera.clone().multiply(startPlane);
  const worldPose = floorOffsetInWorld(initialCamera, inCamera, offset);
  const parentPose = startPlane.clone().multiply(new Matrix4().makeTranslation(offset.x, 0, offset.z));
  assert.ok(worldPose.elements.every((value, i) => Math.abs(value - parentPose.elements[i]) < 1e-9));
});

test('moving the camera sideways and turning changes projection without moving the planted world pose', () => {
  const objectInCamera1 = initialCamera.clone().multiply(startPlane);
  const objectInCamera2 = continuedCamera.clone().multiply(startPlane);
  assert.ok(origin(objectInCamera1).distanceTo(origin(objectInCamera2)) > 1);
  const reproduced = poseInWorld(continuedCamera, objectInCamera2);
  assert.ok(origin(reproduced).distanceTo(origin(startPlane)) < 1e-9);
});

test('a simulated plane refinement moves the parent-bound pose 14 cm and leaves the fixed comparison unchanged', () => {
  const refinedPlane = startPlane.clone();
  const refinedOrigin = origin(refinedPlane).add(new Vector3(0.14, 0, 0));
  refinedPlane.setPosition(refinedOrigin);
  const fixedPose = floorOffsetInWorld(initialCamera, initialCamera.clone().multiply(startPlane), offset);
  const fixedAtLaterFrame = poseInWorld(continuedCamera, continuedCamera.clone().multiply(fixedPose));
  const poseWithRefinement = floorOffsetInWorld(continuedCamera, continuedCamera.clone().multiply(refinedPlane), offset);
  assert.ok(Math.abs(origin(poseWithRefinement).distanceTo(origin(fixedPose)) - 0.14) < 1e-9);
  assert.ok(origin(fixedAtLaterFrame).distanceTo(origin(fixedPose)) < 1e-9);
});
