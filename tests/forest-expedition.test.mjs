import assert from 'node:assert/strict';
import test from 'node:test';
import { isSavedDiscovery, recordForestFind, saveDiscovery } from '../src/features/tiny-forest/forestDiscoveries.ts';
import { createHunt, forestHuntConfig, ForestEncounter, ForestPose } from '../src/features/tiny-forest/forestHunt.ts';
import { SurfaceTrial } from '../src/features/tiny-forest/prototype/b/surface-trial.ts';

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
  assert.equal(layout.clusters.length, 6);
  assert.equal(layout.total, 6);
  const finds = layout.clusters.flatMap(({ finds }) => finds);
  assert.equal(new Set(finds.map(({ id }) => id)).size, 6);
  assert.equal(finds.filter(({ species }) => species === 'ladybug').length, 3);
  assert.equal(finds.filter(({ species }) => species === 'butterfly').length, 3);
  for (const [index, cluster] of layout.clusters.entries()) {
    assert.equal(cluster.finds.length, 1);
    assert.ok(Math.hypot(cluster.x, cluster.z) <= forestHuntConfig.radius);
    for (const other of layout.clusters.slice(index + 1)) {
      assert.ok(Math.hypot(cluster.x - other.x, cluster.z - other.z) > 0.6);
    }
  }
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
