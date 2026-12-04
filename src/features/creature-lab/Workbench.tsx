import { useFrame, useLoader, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box3, Mesh, MeshBasicMaterial, Object3D, OrthographicCamera, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Lesson, Part } from './lessons';

function preparePart(root: Object3D, spec: Part, ghostMaterial: MeshBasicMaterial) {
  const node = root.getObjectByName(spec.node);
  if (!node?.parent) throw new Error(`Thiếu cụm ${spec.node} trong mô hình`);
  const parent = node.parent;
  const target = node.position.clone();
  const worldTarget = node.getWorldPosition(new Vector3());
  const loose = parent.worldToLocal(worldTarget.clone().add(new Vector3(...spec.offset)));
  const bounds = new Box3().setFromObject(node, true);
  const handleCenter = bounds.getCenter(new Vector3()).add(new Vector3(...spec.offset));
  const handleSize = bounds.getSize(new Vector3()).addScalar(0.13);

  const ghost = node.clone(true);
  ghost.traverse((child) => {
    if (child instanceof Mesh) child.material = ghostMaterial;
    child.raycast = () => {};
  });
  parent.add(ghost);
  ghost.visible = false;
  return { spec, node, parent, target, worldTarget, loose, ghost, handleCenter, handleSize };
}

type PreparedPart = ReturnType<typeof preparePart>;
type Drag = {
  part: PreparedPart;
  plane: Plane;
  offset: Vector3;
  pointerId: number;
};

type Props = {
  url: string;
  lesson: Lesson;
  removed: number;
  fitted: readonly string[];
  onRemove: () => void;
  onDrop: (spec: Part, fits: boolean) => void;
};

export function Workbench({ url, lesson, removed, fitted, onRemove, onDrop }: Props) {
  const { scene } = useLoader(GLTFLoader, url);
  const { camera, gl, invalidate, size } = useThree();
  const model = useMemo(() => {
    const root = scene.clone(true);
    root.updateMatrixWorld(true);
    const material = new MeshBasicMaterial({ color: '#167856', wireframe: true, transparent: true, opacity: 0.35, depthWrite: false, depthTest: false });
    const parts = lesson.parts.map((part) => preparePart(root, part, material));
    return { root, material, parts };
  }, [scene, lesson]);
  useEffect(() => () => model.material.dispose(), [model]);

  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const assembling = removed === lesson.parts.length;
  const destinations = useRef(new Map<PreparedPart, Vector3>());
  useLayoutEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return;
    camera.zoom = Math.min(size.width / lesson.boardWidth, size.height / lesson.boardHeight);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate, lesson, size]);

  useLayoutEffect(() => {
    model.parts.forEach((part, index) => {
      const detached = index < removed && !fitted.includes(part.spec.node);
      if (detached) destinations.current.set(part, part.loose);
      else {
        destinations.current.delete(part);
        part.node.position.copy(part.target);
      }
      part.ghost.visible = dragging === part.spec.node;
    });
    invalidate();
  }, [dragging, fitted, invalidate, model, removed]);

  useFrame((_, delta) => {
    for (const [part, destination] of destinations.current) {
      if (drag.current?.part === part) continue;
      part.node.position.lerp(destination, 1 - Math.exp(-18 * Math.min(delta, 0.1)));
      if (part.node.position.distanceToSquared(destination) < 0.0001) {
        part.node.position.copy(destination);
        destinations.current.delete(part);
      } else invalidate();
    }
  });

  useEffect(() => {
    const canvas = gl.domElement;
    const raycaster = new Raycaster();
    const pointer = new Vector2();
    const intersection = new Vector3();
    function move(event: PointerEvent) {
      const active = drag.current;
      if (!active || active.pointerId !== event.pointerId) return;
      const bounds = canvas.getBoundingClientRect();
      pointer.set(2 * (event.clientX - bounds.left) / bounds.width - 1, 1 - 2 * (event.clientY - bounds.top) / bounds.height);
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(active.plane, intersection)) {
        active.part.node.position.copy(active.part.parent.worldToLocal(intersection.add(active.offset)));
        invalidate();
      }
    }
    function finish(event: PointerEvent) {
      const active = drag.current;
      if (!active || active.pointerId !== event.pointerId) return;
      const dropped = event.type === 'pointerup';
      if (dropped) move(event);
      const { part } = active;
      const distance = part.node.getWorldPosition(intersection).distanceTo(part.worldTarget);
      const fits = dropped && distance <= part.spec.snapRadius;
      drag.current = null;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      setDragging(null);
      part.node.position.copy(fits ? part.target : part.loose);
      if (dropped) onDrop(part.spec, fits);
      invalidate();
    }
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', finish);
    canvas.addEventListener('lostpointercapture', finish);
    return () => {
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', finish);
      canvas.removeEventListener('pointercancel', finish);
      canvas.removeEventListener('lostpointercapture', finish);
      const active = drag.current;
      drag.current = null;
      if (active && canvas.hasPointerCapture(active.pointerId)) canvas.releasePointerCapture(active.pointerId);
    };
  }, [camera, gl, invalidate, onDrop]);

  function start(event: ThreeEvent<PointerEvent>, part: PreparedPart) {
    const { button, isPrimary, pointerId } = event.nativeEvent;
    if (button !== 0 || !isPrimary || drag.current || fitted.includes(part.spec.node)) return;
    event.stopPropagation();
    if (!assembling) {
      if (part === model.parts[removed]) onRemove();
      return;
    }
    const position = part.node.getWorldPosition(new Vector3());
    const plane = new Plane(new Vector3(0, 1, 0), -position.y);
    const grab = event.ray.intersectPlane(plane, new Vector3());
    if (!grab) return;
    gl.domElement.setPointerCapture(pointerId);
    drag.current = { part, plane, pointerId, offset: position.sub(grab) };
    setDragging(part.spec.node);
  }

  function pick(event: ThreeEvent<PointerEvent>) {
    for (let object: Object3D | null = event.object; object; object = object.parent) {
      const part = model.parts.find((item) => item.node === object);
      if (part) { start(event, part); return; }
    }
  }

  return (
    <>
      <primitive object={model.root} onPointerDown={pick} />
      {assembling && model.parts.filter((part) => !fitted.includes(part.spec.node)).map((part) => (
        <mesh key={part.spec.node} position={part.handleCenter} onPointerDown={(event) => start(event, part)}>
          <boxGeometry args={[part.handleSize.x, part.handleSize.y, part.handleSize.z]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      ))}
    </>
  );
}
