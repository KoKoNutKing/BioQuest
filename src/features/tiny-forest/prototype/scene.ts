import { Box3, CircleGeometry, Group, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { creatureById, type CreatureId } from '../../../content/world';
import { updateButterflyFlight } from '../butterflyFlight';

const loader = new GLTFLoader();

export function loadCreature(name: CreatureId, width: number, target: Group) {
  return loader.loadAsync(import.meta.env.BASE_URL + creatureById(name).modelPath).then(({ scene }) => {
    const bounds = new Box3().setFromObject(scene, true);
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());
    const model = new Group();
    model.scale.setScalar(width / Math.max(size.x, size.z));
    scene.position.sub(center.setY(bounds.min.y));
    model.add(scene);
    target.add(model);
    return scene;
  });
}

export function addLeaves(root: Group) {
  const leafGeometry = new CircleGeometry(1, 20).rotateX(-Math.PI / 2);
  const leaves = [
    { x: 0, y: 0.055, z: 0, width: 0.22, length: 0.145, angle: 0.55, color: 0x82ad39 },
    { x: -0.18, y: 0.035, z: 0.07, width: 0.16, length: 0.087, angle: -0.3, color: 0x547e28 },
    { x: 0.16, y: 0.035, z: -0.13, width: 0.15, length: 0.078, angle: -0.8, color: 0x759733 },
  ];
  for (const leaf of leaves) {
    const mesh = new Mesh(leafGeometry, new MeshStandardMaterial({ color: leaf.color, roughness: 0.9 }));
    mesh.position.set(leaf.x, leaf.y, leaf.z);
    mesh.scale.set(leaf.width, 1, leaf.length);
    mesh.rotation.y = leaf.angle;
    root.add(mesh);
  }
}

export function butterflyWings(model: Object3D) {
  const wings: { hinge: Object3D; direction: number }[] = [];
  for (const [name, direction] of [['wing_left', -1], ['wing_right', 1]] as const) {
    const wing = model.getObjectByName(name);
    if (!wing?.parent) continue;
    const hinge = new Group();
    hinge.position.set(direction * 0.14, 0.2, 0);
    wing.parent.add(hinge);
    wing.position.sub(hinge.position);
    hinge.add(wing);
    wings.push({ hinge, direction });
  }
  return (flap: number) => {
    for (const { hinge, direction } of wings) hinge.rotation.z = direction * flap;
  };
}

// This scene uses the current GLBs and never changes the tracker origin.
export function createTrialScene() {
  const root = new Group();
  const ladybug = new Group();
  const butterfly = new Group();
  let flapWings: ((flap: number) => void) | undefined;
  ladybug.position.set(0, 0.056, 0);
  ladybug.name = 'stationary-ladybug';
  addLeaves(root);
  root.add(ladybug, butterfly);

  function update(seconds: number) {
    const flap = updateButterflyFlight(butterfly, seconds);
    flapWings?.(flap);
  }

  const ready = Promise.allSettled([
    loadCreature('ladybug', 0.17, ladybug),
    loadCreature('butterfly', 0.25, butterfly).then((model) => {
      flapWings = butterflyWings(model);
    }),
  ]).then((results) => {
    if (results.some((result) => result.status === 'rejected')) throw new Error('Không tải được mô hình Tiny Forest.');
  });
  update(0);
  return { root, ready, update, ladybug, butterfly };
}
