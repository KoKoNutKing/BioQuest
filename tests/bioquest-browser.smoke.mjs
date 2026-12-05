import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const base = process.env.BIOQUEST_TEST_URL ?? 'http://127.0.0.1:4175/';
const packagePath = process.env.BIOQUEST_PLAYWRIGHT;
const evidenceDirectory = process.env.BIOQUEST_LAB_EVIDENCE;
const { chromium } = await import(packagePath ? pathToFileURL(packagePath).href : 'playwright');
const sdkUrl = 'https://cdn.jsdelivr.net/npm/@onirix/ar-engine-sdk@1.11.1/+esm';
let browser;

before(async () => {
  browser = await chromium.launch({ channel: process.env.BIOQUEST_CHROMIUM_CHANNEL, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
});
after(async () => { await browser?.close(); });

const mockSdk = `
export default class Engine {
  static TrackingMode = { Surface: 0 };
  static Events = { OnFrame: 0, OnPose: 1, OnResize: 2, OnHitTestResult: 3 };
  init() {
    if (new URLSearchParams(location.search).has('denyCamera')) {
      throw new DOMException('Mock camera denied', 'NotAllowedError');
    }
    const canvas = document.createElement('canvas');
    const video = document.createElement('video');
    const stream = canvas.captureStream();
    video.srcObject = stream;
    document.body.append(video, canvas);
    this.uiManager = { getVideoElement: () => video, renderCanvas: canvas };
    return new Promise(resolve => {
      window.bioquestCameraProbe = { stream, releaseInit: () => resolve(canvas) };
    });
  }
  stop() {}
  destroy() {}
}
`;

async function expedition(page, query) {
  await page.route(sdkUrl, (route) => route.fulfill({
    contentType: 'text/javascript',
    headers: { 'access-control-allow-origin': '*' },
    body: mockSdk,
  }));
  await page.goto(new URL(query, base).href, { waitUntil: 'commit', timeout: 30000 });
  await page.getByRole('button', { name: 'Mở camera', exact: true }).click();
}

test('camera denial returns to Tiny Forest 3D through the world map', async () => {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  try {
    await expedition(page, '?scene=tiny-forest-ar&denyCamera=1');
    await page.getByText(/chưa cấp quyền camera/).waitFor();
    await page.getByRole('button', { name: 'Về bản đồ khám phá', exact: true }).click();
    await page.getByRole('button', { name: /Tiny Forest/ }).click();
    await page.getByRole('heading', { name: 'Tiny Forest', exact: true }).waitFor();
    await page.getByRole('button', { name: /Vào bài bọ rùa/i }).waitFor();
  } finally {
    await page.close();
  }
});

test('leaving active AR during camera startup releases the stream without saving the unfinished round', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(10000);
  try {
    await expedition(page, '?scene=tiny-forest-ar');
    await page.waitForFunction(() => window.bioquestCameraProbe?.stream.active);
    await page.getByRole('button', { name: 'Về bản đồ khám phá', exact: true }).tap({ timeout: 3000 });
    await page.getByRole('heading', { name: 'Bản đồ khám phá', exact: true }).waitFor();
    await page.evaluate(() => window.bioquestCameraProbe.releaseInit());
    await page.waitForFunction(() => window.bioquestCameraProbe.stream.getTracks()
      .every((track) => track.readyState === 'ended'));
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), []);
  } finally {
    await page.close();
  }
});

async function projectedParts(page, id, canvas) {
  return page.evaluate(async ({ id, bounds }) => {
    const { Box3, OrthographicCamera, Vector3 } = await import('/node_modules/three/build/three.module.js');
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
    const { lessons } = await import('/src/features/creature-lab/lessons.ts');
    const lesson = lessons[id];
    // Vite exposes the model URL through the app's own configuration.
    const world = await fetch('/src/content/world.json').then(response => response.json());
    const { scene } = await new GLTFLoader().loadAsync('/' + world.creatures[id].modelPath);
    scene.updateMatrixWorld(true);
    const { x, y, width, height } = bounds;
    const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 1000);
    camera.position.set(0, 8, 3.5);
    camera.zoom = Math.min(width / lesson.boardWidth, height / lesson.boardHeight);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    function project(point) {
      point.project(camera);
      return { x: x + (point.x + 1) * width / 2, y: y + (1 - point.y) * height / 2 };
    }
    return lesson.parts.map(({ node, offset }) => {
      const part = scene.getObjectByName(node);
      const center = new Box3().setFromObject(part, true).getCenter(new Vector3());
      return { at: project(center.clone().add(new Vector3(...offset))), target: project(center) };
    });
  }, { id, bounds: await canvas.boundingBox() });
}

async function drag(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
}

for (const [id, name, area] of [
  ['ladybug', 'Bọ rùa', 'Tiny Forest'],
  ['butterfly', 'Bướm', 'Tiny Forest'],
  ['crab', 'Cua', 'Blue Ocean'],
]) {
  test(`Creature Lab: ${id} loads, rejects wrong placement, fits three parts and replays`, async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    page.setDefaultTimeout(10000);
    try {
      await page.goto(base, { waitUntil: 'commit', timeout: 30000 });
      await page.getByRole('button', { name: new RegExp('^' + area) }).click();
      await page.getByRole('button', { name: id === 'crab' ? /^Cua/i : new RegExp('Vào bài ' + name, 'i') }).click();
      await page.getByRole('heading', { name, exact: true }).waitFor();
      await page.getByText('Mô hình đã lắp hoàn chỉnh.').waitFor();
      const canvas = page.locator('.lab-viewer canvas');
      await canvas.scrollIntoViewIfNeeded();
      const bounds = await canvas.boundingBox();
      const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
      const initial = await canvas.screenshot(evidenceDirectory ? { path: join(evidenceDirectory, id + '-assembled.png') } : {});
      await drag(page, center, { x: center.x + 80, y: center.y + 32 });
      const rotated = await canvas.screenshot();
      assert.notDeepEqual(rotated, initial, 'dragging should rotate the model');
      await page.mouse.move(center.x, center.y);
      await page.mouse.wheel(0, -280);
      assert.notDeepEqual(await canvas.screenshot(), rotated, 'wheel should zoom the model');
      await page.getByRole('button', { name: 'Bắt đầu tháo' }).click();
      for (let index = 0; index < 3; index++) {
        if (index > 0) await page.getByText(new RegExp('Đã tháo ' + index + '/3')).waitFor();
        await page.getByRole('button', { name: /^Tháo / }).click();
      }
      await page.getByText('Đã lắp 0/3 cụm.').waitFor();
      await canvas.scrollIntoViewIfNeeded();
      const parts = await projectedParts(page, id, canvas);
      if (evidenceDirectory) await canvas.screenshot({ path: join(evidenceDirectory, id + '-detached.png') });
      const first = parts[0];
      const labBounds = await canvas.boundingBox();
      const wrong = id === 'butterfly' ? parts[1].target : { x: labBounds.x + 10, y: labBounds.y + 10 };
      await drag(page, first.at, wrong);
      await page.getByText(/Đã lắp 0\/3 cụm\..*chưa khớp/).waitFor({ timeout: 5000 });
      for (const [index, part] of parts.entries()) {
        await drag(page, part.at, part.target);
        await page.getByText(new RegExp('Đã lắp ' + (index + 1) + '/3')).waitFor({ timeout: 5000 });
      }
      if (evidenceDirectory) await canvas.screenshot({ path: join(evidenceDirectory, id + '-complete.png') });
      await page.getByRole('button', { name: 'Chơi lại' }).click();
      await page.getByText('Mô hình đã lắp hoàn chỉnh.').waitFor();
      await page.getByRole('button', { name: /Về bản đồ/ }).click();
      await page.getByRole('heading', { name: area, exact: true }).waitFor();
    } finally {
      await page.close();
    }
  });
}
