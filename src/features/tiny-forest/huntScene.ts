import { ConeGeometry, DodecahedronGeometry, Group, InstancedMesh, Mesh, MeshStandardMaterial, Texture, type Object3D } from 'three';
import type { CreatureId } from '../../content/world';
import { updateButterflyFlight } from './butterflyFlight';
import { type Cluster, type createHunt, type Find } from './forestHunt';
import { addForestFlowers, addForestGround } from './forestGround';
import { addLeaves, butterflyWings, loadCreature } from './prototype/scene';

const modelWidths = new Map<CreatureId, number>([
  ['ladybug', 0.24], ['butterfly', 0.33], ['snail', 0.30], ['grasshopper', 0.33], ['dragonfly', 0.42],
]);

function addHabitat(group: Group, species: CreatureId, index: number) {
  if (species === 'ladybug') return addLeaves(group);
  if (species === 'butterfly') return addForestFlowers(group, [0xdd85ba, 0xffe38a, 0xb194ea][index % 3]);
  if (species === 'snail') {
    const rock = new Mesh(new DodecahedronGeometry(0.10), new MeshStandardMaterial({ color: 0x908378 }));
    rock.scale.set(1, 0.53, 0.8);
    group.add(rock);
    return;
  }
  const tall = species === 'dragonfly';
  const blades = new ConeGeometry(0.027, tall ? 0.48 : 0.24, 5);
  const green = new MeshStandardMaterial({ color: tall ? 0x628e35 : 0x789844 });
  for (let i = -2; i <= 2; i++) {
    const blade = new Mesh(blades, green);
    blade.position.set(i * 0.046, (tall ? 0.24 : 0.12) - Math.abs(i) * 0.018, -0.08);
    blade.rotation.z = -i * 0.17;
    group.add(blade);
  }
  if (tall) {
    const twig = new Mesh(new ConeGeometry(0.021, 0.48, 5), new MeshStandardMaterial({ color: 0x856044 }));
    twig.position.set(0, 0.22, 0.08);
    group.add(twig);
  }
}

function animateFind(creature: Group, find: Find) {
  switch (find.species) {
    case 'ladybug':
      creature.position.set((find.offset - 0.09) * 0.25, 0.056, 0);
      creature.rotation.y = find.offset * 13;
      return;
    case 'butterfly': {
      const flap = butterflyWings(creature.children[0].children[0]);
      return (seconds: number) => flap(updateButterflyFlight(creature, seconds + find.offset * 2.1));
    }
    case 'snail':
      return (seconds: number) => {
        const orbit = seconds * 0.22 + find.offset * 30;
        creature.position.set(Math.sin(orbit) * 0.17, 0.008, Math.cos(orbit) * 0.17);
        creature.rotation.y = orbit + Math.PI / 2;
      };
    case 'grasshopper':
      return (seconds: number) => {
        const cycle = (seconds + find.offset * 16) % 6;
        const returning = cycle >= 3;
        const hop = Math.min(1, (cycle % 3) / 0.58);
        creature.position.set((returning ? 1 : -1) * (0.17 - hop * 0.34), 0.012 + Math.sin(hop * Math.PI) * 0.19, 0.05);
        creature.rotation.y = returning ? -Math.PI / 2 : Math.PI / 2;
      };
    case 'dragonfly': {
      const wings = creature.getObjectByName('wings');
      return (seconds: number) => {
        const cycle = (seconds + find.offset * 18) % 8;
        const flight = Math.min(1, cycle / 4.8);
        const orbit = flight * 2 * Math.PI;
        const lift = Math.sin(Math.PI * flight);
        creature.position.set(Math.sin(orbit) * 0.26, 0.46 + 0.2 * lift, 0.08 + (1 - Math.cos(orbit)) * 0.16);
        creature.rotation.y = Math.PI / 2 - orbit;
        if (wings) wings.rotation.x = Math.sin(seconds * 45) * Math.min(1, lift * 6) * 0.19;
      };
    }
  }
}

export function createHuntScene(layout: ReturnType<typeof createHunt>, opened: ReadonlySet<number>) {
  const root = new Group();
  const targets = new Map<Object3D, Find>();
  const templates = new Map<CreatureId, Group>();
  const openGround = addForestGround(root, layout.seed);
  const animate: ((seconds: number) => void)[] = [];
  const regions = new Set<number>();

  function addCluster(cluster: Cluster, index: number) {
    const group = new Group();
    group.position.set(cluster.x, 0, cluster.z);
    group.rotation.y = cluster.angle;
    addHabitat(group, cluster.finds[0].species, index);
    root.add(group);
    for (const find of cluster.finds) {
      const creature = templates.get(find.species)!.clone();
      const move = animateFind(creature, find);
      if (move) animate.push(move);
      group.add(creature);
      targets.set(creature, find);
    }
  }

  function openSector(sector: number) {
    if (regions.has(sector)) return;
    regions.add(sector);
    openGround(sector);
    layout.sectors[sector].clusters.forEach(addCluster);
  }

  const loads = Array.from(modelWidths, ([id, width]) => {
    const template = new Group();
    templates.set(id, template);
    return loadCreature(id, width, template);
  });
  const ready = Promise.allSettled(loads).then((results) => {
    if (results.some(({ status }) => status === 'rejected')) throw new Error('Tiny Forest models');
    layout.clusters.forEach(addCluster);
    opened.forEach(openSector);
  });

  function update(seconds: number) {
    for (const move of animate) move(seconds);
  }

  function dispose() {
    void ready.catch(() => undefined).then(() => {
      const resources = new Set<{ dispose(): void }>();
      for (const source of [root, ...templates.values()]) source.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        if (object instanceof InstancedMesh) resources.add(object);
        resources.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          resources.add(material);
          for (const value of Object.values(material)) if (value instanceof Texture) resources.add(value);
        }
      });
      for (const resource of resources) resource.dispose();
    });
  }

  return { root, ready, update, targets, openSector, dispose };
}
