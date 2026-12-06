import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { isSavedDiscovery, recordForestFind, saveDiscovery } from '../src/features/tiny-forest/forestDiscoveries.ts';
import { createHunt, createPanorama, forestDirection, forestHuntConfig, ForestEncounter, ForestExpansion, ForestPose,
  forestSector, forestSectorAngle, forestSectorCount, openedForestArea } from '../src/features/tiny-forest/forestHunt.ts';
import { lessons } from '../src/features/creature-lab/lessons.ts';
import { readFileSync } from 'node:fs';
import { SurfaceTrial } from '../src/features/tiny-forest/prototype/b/surface-trial.ts';
import { pickCreatureFact } from '../src/content/creatureFacts.ts';
import { readZeroDegreePose } from '../src/features/tiny-forest/panoramaOrientation.ts';

test('forest guidance distinguishes turning away from unreliable or already visible views', () => {
  const anchor = { x: 0, z: 0 };
  const point = { x: 0, z: 1 };
  assert.equal(forestDirection(anchor, point, { x: 0, z: -1 }), undefined);
  assert.equal(forestDirection(anchor, point, { x: 1, z: 0 }), 'left');
  assert.equal(forestDirection(anchor, point, { x: -1, z: 0 }), 'right');
  assert.equal(forestDirection(anchor, point, { x: 0, z: 1 }), 'back');
  assert.equal(forestDirection(anchor, point, { x: 0.01, z: 0.01 }), undefined);
  assert.equal(forestDirection(anchor, { x: 0, z: 0.1 }, { x: 0, z: 1 }), undefined);
});

test('the panorama distributes all forest species in a complete, repeatable 360° ring', () => {
  const layout = createPanorama(42);
  assert.deepEqual(createPanorama(42), layout);
  assert.equal(layout.clusters.length, 16);
  assert.deepEqual(new Set(layout.clusters.map(({ finds }) => finds[0].species)),
    new Set(['ladybug', 'butterfly', 'snail', 'grasshopper', 'dragonfly']));
  const angles = layout.clusters.map(({ x, z }) => Math.atan2(x, -z)).sort((a, b) => a - b);
  for (const [index, angle] of angles.entries()) {
    const next = angles[index + 1] ?? angles[0] + 2 * Math.PI;
    assert.ok(Math.abs(next - angle - Math.PI / 8) < 1e-9);
  }
});

test('zero-degree sensor fallback uses camera axes and leaves other samples to Onirix', () => {
  const pose = new Matrix4();
  const samples = [
    { alpha: 0, beta: 65, gamma: 10 },
    { alpha: 45, beta: 0, gamma: -10 },
    { alpha: 45, beta: 65, gamma: 0 },
    { alpha: 0, beta: 0, gamma: 0 },
  ];
  for (const sample of samples) {
    assert.equal(readZeroDegreePose(sample, 0, pose), true);
    assert.ok(Math.abs(pose.determinant() - 1) < 1e-12);
  }
  const upright = { alpha: 90, beta: 90, gamma: 0 };
  assert.equal(readZeroDegreePose(upright, 0, pose), true);
  assert.ok(new Vector3(1, 0, 0).transformDirection(pose).distanceTo(new Vector3(0, 0, -1)) < 1e-12);
  assert.equal(readZeroDegreePose(upright, 90, pose), true);
  assert.ok(new Vector3(1, 0, 0).transformDirection(pose).distanceTo(new Vector3(0, -1, 0)) < 1e-12);
  const oneDegree = Math.PI / 180;
  assert.equal(readZeroDegreePose(upright, 1, pose), true);
  assert.ok(new Vector3(1, 0, 0).transformDirection(pose)
    .distanceTo(new Vector3(0, -Math.sin(oneDegree), -Math.cos(oneDegree))) < 1e-12);
  assert.equal(readZeroDegreePose({ alpha: 0, beta: 90, gamma: 30 }, 0, pose), true);
  assert.ok(new Vector3(1, 0, 0).transformDirection(pose)
    .distanceTo(new Vector3(Math.sqrt(3) / 2, 0, -0.5)) < 1e-12);
  assert.equal(readZeroDegreePose({ alpha: 90, beta: 0, gamma: 0 }, 0, pose), true);
  assert.ok(new Vector3(0, 0, -1).transformDirection(pose).distanceTo(new Vector3(0, -1, 0)) < 1e-12);
  const lastPose = pose.clone();
  for (const sample of [
    { alpha: null, beta: 65, gamma: 0 },
    { alpha: 0, beta: null, gamma: 10 },
    { alpha: 45, beta: 65, gamma: null },
    { alpha: NaN, beta: 65, gamma: 0 },
    { alpha: 0, beta: Infinity, gamma: -10 },
    { alpha: 45, beta: 0, gamma: NaN },
    { alpha: 45, beta: 65, gamma: -10 },
  ]) assert.equal(readZeroDegreePose(sample, 0, pose), false);
  assert.equal(readZeroDegreePose(upright, Infinity, pose), false);
  assert.deepEqual(pose.elements, lastPose.elements);
});

test('each forest species draws from three distinct facts with readable HTTPS sources', () => {
  for (const species of ['ladybug', 'butterfly', 'snail', 'grasshopper', 'dragonfly']) {
    const facts = [0, 0.5, 0.99].map((sample) => pickCreatureFact(species, () => sample));
    assert.equal(new Set(facts.map(({ text }) => text)).size, 3);
    assert.ok(facts.every(({ text, source }) => text && source.name && new URL(source.url).protocol === 'https:'));
  }
});

test('a surface stays fixed after missing pose and can be placed afresh in another camera session', () => {
  const surface = new SurfaceTrial();
  const point = { x: 0, y: 0, z: -1 };
  surface.hit(point, 0);
  surface.hit(point, 130);
  assert.equal(surface.anchor, undefined);
  const fixed = surface.hit(point, 260);
  assert.deepEqual(fixed, point);

  surface.pose(270);
  assert.equal(surface.visible(719), true);
  assert.equal(surface.visible(720), false);
  assert.equal(surface.visible(790), false);
  surface.hit({ ...point, z: -3 }, 800);
  surface.pose(810);
  assert.equal(surface.anchor, fixed);
  assert.equal(surface.visible(810), true);
  assert.equal(surface.poseGaps, 1);
  assert.equal(surface.poseResumptions, 1);
  assert.equal(new SurfaceTrial().anchor, undefined);
});

test('device discoveries are idempotent across repeated plays and report storage failure', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  const entries = new Map();
  let writes = 0;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => entries.get(key),
      setItem: (key, value) => { entries.set(key, value); writes += 1; },
    },
  });

  assert.equal(isSavedDiscovery('ladybug'), false);
  assert.equal(saveDiscovery('ladybug'), true);
  assert.equal(isSavedDiscovery('ladybug'), true);
  assert.equal(isSavedDiscovery('butterfly'), false);
  assert.equal(saveDiscovery('ladybug'), true);
  assert.equal(saveDiscovery('butterfly'), true);
  assert.equal(writes, 2);

  const species = new Set();
  assert.equal(recordForestFind(species, 'ladybug'), true);
  assert.equal(recordForestFind(species, 'ladybug'), false);
  assert.equal(recordForestFind(species, 'butterfly'), true);
  assert.equal(species.size, 2);
  assert.equal(recordForestFind(new Set(), 'ladybug'), true);
  assert.equal(writes, 2);

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('Storage blocked'); },
  });
  assert.equal(isSavedDiscovery('ladybug'), false);
  assert.equal(saveDiscovery('ladybug'), false);
});

test('seed reproduces fixed, separated clusters with unique individual IDs', () => {
  const layout = createHunt(42);
  assert.deepEqual(layout, createHunt(42));
  assert.notDeepEqual(layout, createHunt(43));
  assert.equal(layout.clusters.length, 7);
  assert.equal(layout.total, 19);
  const finds = layout.clusters.flatMap(({ finds }) => finds);
  assert.equal(new Set(finds.map(({ id }) => id)).size, 7);
  assert.equal(finds.filter(({ species }) => species === 'ladybug').length, 4);
  assert.equal(finds.filter(({ species }) => species === 'butterfly').length, 3);
  assert.ok(layout.clusters.some(({ x, z }) => x === 0 && z === 0));
  for (const [index, cluster] of layout.clusters.entries()) {
    assert.equal(cluster.finds.length, 1);
    assert.ok(Math.hypot(cluster.x, cluster.z) <= forestHuntConfig.radius);
    for (const other of layout.clusters.slice(index + 1)) {
      assert.ok(Math.hypot(cluster.x - other.x, cluster.z - other.z) > 0.6);
    }
  }
});

test('six sectors reach 6.25 times the starting area and each opens two distinct encounters along its trail', () => {
  const layout = createHunt(42);
  assert.equal(openedForestArea(0), Math.PI * 1.82 ** 2);
  assert.ok(Math.abs(openedForestArea(forestSectorCount) / openedForestArea(0) - 6.25) < 1e-10);
  assert.deepEqual(layout.sectors, createHunt(42).sectors);
  assert.notDeepEqual(layout.sectors, createHunt(43).sectors);
  const sites = [...layout.clusters, ...layout.sectors.flatMap(({ clusters }) => clusters)];
  assert.equal(new Set(sites.map(({ finds }) => finds[0].id)).size, sites.length);
  assert.equal(new Set(sites.map(({ finds }) => finds[0].species)).size, 5);
  for (const [index, { name, clusters }] of layout.sectors.entries()) {
    assert.ok(name);
    assert.equal(clusters.length, 2);
    const [first, second] = clusters;
    assert.notEqual(first.finds[0].species, second.finds[0].species);
    assert.ok(Math.hypot(second.x - first.x, second.z - first.z) > 1);
    for (const site of clusters) {
      assert.equal(forestSector(site), index);
      assert.ok(Math.hypot(site.x, site.z) > forestHuntConfig.floorRadius);
      assert.ok(Math.hypot(site.x, site.z) < forestHuntConfig.maxFloorRadius);
    }
  }
});

function walkSample(expansion, sector, distance, now, options = {}) {
  const angle = (sector + 0.5) * forestSectorAngle;
  const forward = { x: Math.cos(angle), z: Math.sin(angle) };
  const point = { x: distance * forward.x, z: distance * forward.z, y: options.height ?? 1.3 };
  const ahead = distance + 0.9;
  return expansion.sample(point, options.forward ?? forward,
    options.noFloor ? undefined : { x: ahead * forward.x, z: ahead * forward.z }, now);
}

test('walking opens each adjacent wedge once, turning, pose noise and unsupported floor views do not', () => {
  const opened = new Set();
  const expansion = new ForestExpansion(opened);
  for (let i = 0; i <= 20; i++) {
    const forward = { x: Math.cos(i * 0.1), z: Math.sin(i * 0.1) };
    assert.equal(walkSample(expansion, 0, 1.4 + (i % 2) * 0.035, i * 50, { forward }), undefined);
  }
  for (let i = 0; i <= 10; i++) walkSample(expansion, 0, 0.95 + i * 0.06, 1100 + i * 50, { noFloor: true });
  assert.equal(expansion.needsFloorView, true);
  assert.equal(opened.size, 0);
  for (let i = 0; i <= 10; i++) walkSample(expansion, 0, 0.95 + i * 0.06, 1700 + i * 50, { height: 1.8 });
  assert.equal(opened.size, 0);
  for (let i = 0; i <= 8; i++) walkSample(expansion, 0, 2.6 + i * 0.015, 2300 + i * 40);
  assert.equal(opened.size, 0);
  assert.equal(expansion.needsFloorView, true);
  for (let sector = 0; sector < forestSectorCount; sector++) {
    const before = opened.size;
    for (let i = 0; i <= 10; i++) walkSample(expansion, sector, 0.92 + i * 0.06, 2700 + sector * 1800 + i * 50);
    assert.equal(opened.size, before + 1);
    for (let i = 0; i <= 10; i++) walkSample(expansion, sector, 1.7 - i * 0.06, 3500 + sector * 1800 + i * 50);
    assert.equal(opened.size, before + 1);
  }
  const rescanned = new ForestExpansion(opened);
  assert.equal(walkSample(rescanned, 0, 1.4, 0), undefined);
  assert.equal(rescanned.opened.size, 6);
});

test('loss and recovery clear accumulated walking, even when relocalization accepts a small shift', () => {
  const expansion = new ForestExpansion(new Set());
  for (let i = 0; i <= 5; i++) walkSample(expansion, 1, 0.88 + i * 0.05, i * 50);
  expansion.pause();
  for (let i = 0; i <= 10; i++) walkSample(expansion, 1, 1.4, 500 + i * 50);
  assert.equal(expansion.opened.size, 0);
  for (let i = 0; i <= 10; i++) walkSample(expansion, 1, 1.4 + i * 0.05, 1100 + i * 50);
  assert.deepEqual([...expansion.opened], [1]);
});

test('walking slowly while looking across a neighboring sector opens the route ahead', () => {
  const expansion = new ForestExpansion(new Set());
  const angle = forestSectorAngle - 0.05;
  const direction = { x: Math.cos(angle + 0.13), z: Math.sin(angle + 0.13) };
  for (let frame = 0; frame <= 40; frame++) {
    const distance = 0.9 + frame * 0.018;
    const point = { x: distance * Math.cos(angle), y: 1.35, z: distance * Math.sin(angle) };
    expansion.sample(point, direction,
      { x: point.x + direction.x * 1.45, z: point.z + direction.z * 1.45 }, frame * 80);
  }
  assert.deepEqual([...expansion.opened], [0]);
});

test('every new species has a shared GLB with all of its detachable lesson nodes and a one-time discovery', () => {
  const world = JSON.parse(readFileSync(new URL('../src/content/world.json', import.meta.url), 'utf8'));
  const found = new Set();
  for (const id of ['snail', 'grasshopper', 'dragonfly', 'crab']) {
    const creature = world.creatures[id];
    assert.ok(world.areas.find(({ id: areaId }) => areaId === (id === 'crab' ? 'blue-ocean' : 'tiny-forest')).creatures.includes(id));
    assert.ok(creature.discovery);
    const glb = readFileSync(new URL(`../public/${creature.modelPath}`, import.meta.url));
    assert.equal(glb.toString('ascii', 0, 4), 'glTF');
    const model = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
    assert.equal(lessons[id].parts.length, 3);
    for (const { node, observation } of lessons[id].parts) {
      assert.ok(observation);
      assert.ok(model.nodes.find(({ name, children }) => name === node && children?.length), node);
    }
    const encounter = new ForestEncounter();
    const find = { id: `${id}-test`, species: id, offset: 0 };
    for (let now = 0; now < 1000; now += 100) assert.equal(encounter.sample(find, now), undefined);
    assert.equal(recordForestFind(found, encounter.sample(find, 1000)), true);
    assert.equal(recordForestFind(found, id), false);
  }
  assert.equal(found.size, 4);
});

test('an encounter needs a continuous second on the same visible nearby creature', () => {
  const encounter = new ForestEncounter();
  const bug = { id: 'ladybug-1', species: 'ladybug', offset: 0 };
  const second = { ...bug, id: 'ladybug-2' };
  for (let now = 0; now <= 800; now += 100) assert.equal(encounter.sample(bug, now), undefined);
  assert.equal(encounter.sample(undefined, 900), undefined);
  for (let now = 1000; now <= 1800; now += 100) assert.equal(encounter.sample(bug, now), undefined);
  for (let now = 1900; now < 2900; now += 100) assert.equal(encounter.sample(second, now), undefined);
  assert.equal(encounter.sample(second, 2900), 'ladybug');
  assert.equal(encounter.sample(second, 3900), undefined);
});

test('a short visibility flicker pauses encounter time without losing the otherwise steady view', () => {
  const encounter = new ForestEncounter();
  const fly = { id: 'butterfly-1', species: 'butterfly', offset: 0 };
  for (let now = 0; now <= 700; now += 100) assert.equal(encounter.sample(fly, now), undefined);
  assert.equal(encounter.sample(undefined, 760), undefined);
  for (let now = 830; now < 1130; now += 100) assert.equal(encounter.sample(fly, now), undefined);
  assert.equal(encounter.sample(fly, 1130), 'butterfly');
});

test('a 300 ms pause with the camera in the same place does not require relocalization', () => {
  const pose = new ForestPose();
  const stationary = { x: 0.1, y: 1.4, z: -0.3 };
  for (let now = 0; now <= 400; now += 50) pose.sample(stationary, now);
  assert.equal(pose.sample(stationary, 700), true);
  assert.equal(pose.sample({ ...stationary, x: 1.5 }, 740), false);
});

test('pose gaps omit unobserved displacement and jumps block interaction until stable recovery', () => {
  const motion = new ForestPose();
  const point = (x) => ({ x, y: 1.4, z: 0 });
  for (let now = 0; now <= 500; now += 50) motion.sample(point(0.1), now);
  assert.equal(motion.sample(point(0.38), 1000), false);
  for (let now = 1050; now <= 1500; now += 50) motion.sample(point(0.38), now);

  assert.equal(motion.sample(point(1.25), 1550), false);
  assert.equal(motion.sample(point(1.25), 2000), false);
  assert.equal(motion.sample(point(0.37), 2050), false);
  for (let now = 2100; now < 2350; now += 50) assert.equal(motion.sample(point(0.37), now), false);
  assert.equal(motion.sample(point(0.37), 2350), true);
  assert.equal(motion.jumps, 1);
});
