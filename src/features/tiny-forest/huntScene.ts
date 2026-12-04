import { Group, Mesh, Texture, type Object3D } from 'three';
import { updateButterflyFlight } from './butterflyFlight';
import { type createHunt, type Find } from './forestHunt';
import { addForestFlowers, addForestGround } from './forestGround';
import { addLeaves, butterflyWings, loadCreature } from './prototype/scene';

export function createHuntScene(layout: ReturnType<typeof createHunt>) {
  const root = new Group();
  const targets = new Map<Object3D, Find>();
  const templates = { ladybug: new Group(), butterfly: new Group() };
  addForestGround(root, layout.seed);
  const clusters = layout.clusters.map((cluster, index) => {
    const group = new Group();
    group.position.set(cluster.x, 0, cluster.z);
    group.rotation.y = cluster.angle;
    if (cluster.finds[0].species === 'ladybug') addLeaves(group);
    else addForestFlowers(group, [0xdd85ba, 0xffe38a, 0xb194ea][index % 3]);
    root.add(group);
    return { group, finds: cluster.finds, animate: [] as ((seconds: number) => void)[] };
  });

  const ready = Promise.allSettled([
    loadCreature('ladybug', 0.17, templates.ladybug),
    loadCreature('butterfly', 0.25, templates.butterfly),
  ]).then(([ladybug, butterfly]) => {
    if (ladybug.status === 'rejected' || butterfly.status === 'rejected') throw new Error('Tiny Forest models');
    for (const { group, finds, animate } of clusters) {
      for (const find of finds) {
        const creature = templates[find.species].clone();
        const model = creature.children[0].children[0];
        const slot = Math.floor(find.offset);
        if (find.species === 'ladybug') {
          const leaf = [[0, 0.056, 0], [-0.18, 0.036, 0.07], [0.16, 0.036, -0.13]][slot % 3];
          creature.position.set(leaf[0] + (find.offset % 1 - 0.09) * 0.25, leaf[1], leaf[2]);
          creature.rotation.y = find.offset * 13;
        } else {
          const flap = butterflyWings(model);
          animate.push((seconds) => {
            flap(updateButterflyFlight(creature, seconds + find.offset * 2.1));
            creature.position.y += slot * 0.08;
          });
        }
        group.add(creature);
        targets.set(creature, find);
      }
    }
  });

  function update(seconds: number) {
    for (const { animate } of clusters) for (const fly of animate) fly(seconds);
  }

  function dispose() {
    void ready.catch(() => undefined).then(() => {
      const resources = new Set<{ dispose(): void }>();
      for (const source of [root, ...Object.values(templates)]) source.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        resources.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          resources.add(material);
          for (const value of Object.values(material)) if (value instanceof Texture) resources.add(value);
        }
      });
      for (const resource of resources) resource.dispose();
    });
  }

  return { root, ready, update, targets, dispose };
}
