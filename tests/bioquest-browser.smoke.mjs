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
  callbacks = new Map();
  subscribe(event, callback) { this.callbacks.set(event, callback); }
  getCameraParameters() { return { fov: 52, aspect: this.rotationOnly ? 0.5 : 1 }; }
  start() { this.started = true; }
  init({ disableWorldTracking }) {
    if (new URLSearchParams(location.search).has('denyCamera')) {
      throw new DOMException('Mock camera denied', 'NotAllowedError');
    }
    const canvas = document.createElement('canvas');
    const params = new URLSearchParams(location.search);
    if (params.has('trackForest')) {
      this.rotationOnly = disableWorldTracking;
      canvas.width = 360;
      canvas.height = disableWorldTracking ? 720 : 360;
      Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%' });
      document.body.append(canvas);
      let video = null;
      if (params.has('coverGeometry')) {
        video = document.createElement('video');
        Object.defineProperty(video, 'currentTime', { get: () => performance.now() / 1000 });
        document.body.prepend(video);
        const aspect = innerWidth < innerHeight ? 3 / 4 : 4 / 3;
        const width = Math.max(innerWidth, Math.floor(innerHeight * aspect));
        const height = Math.max(innerHeight, Math.floor(innerWidth / aspect));
        const frame = { position: 'fixed', inset: 'auto', width: width + 'px', height: height + 'px',
          left: (innerWidth - width) / 2 + 'px', top: (innerHeight - height) / 2 + 'px' };
        for (const layer of [video, canvas]) Object.assign(layer.style, frame);
        canvas.width = width;
        canvas.height = height;
        document.body.style.overflow = 'hidden';
      }
      this.uiManager = { getVideoElement: () => video, renderCanvas: canvas };
      const session = (window.bioquestTrackingProbe?.session ?? 0) + 1;
      const probe = window.bioquestTrackingProbe = { session, yaw: 0, sendPose: !params.has('zeroOrientation'), z: 1.15, walkTo: 1.15,
        rotationOnly: disableWorldTracking };
      const anchorX = (session - 1) * 5;
      this.timer = setInterval(() => {
        if (!this.started && !disableWorldTracking) this.callbacks.get(3)?.({ position: { x: anchorX, y: 0, z: 0 } });
        if (this.started && probe.sendPose) {
          const c = Math.cos(probe.yaw), s = Math.sin(probe.yaw);
          const pitch = disableWorldTracking ? -0.4 : -0.7;
          const cp = Math.cos(pitch), sp = Math.sin(pitch);
          probe.z = Math.min(probe.z + 0.035, probe.walkTo);
          this.callbacks.get(1)?.([c, 0, -s, 0, s * sp, cp, c * sp, 0,
            s * cp, -sp, c * cp, 0, anchorX, disableWorldTracking ? 0 : 1.2, disableWorldTracking ? 0 : probe.z, 1]);
        }
        this.callbacks.get(0)?.();
        if (probe.capture || probe.captureLadybug) {
          const gl = canvas.getContext('webgl2');
          const pixels = new Uint8Array(canvas.width * canvas.height * 4);
          gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          if (probe.capture) {
            let visible = 0;
            for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 16) visible++;
            probe.capture(visible);
            probe.capture = undefined;
          }
          if (probe.captureLadybug) {
            const bounds = canvas.getBoundingClientRect();
            let target;
            let nearest = Infinity;
            for (let i = 0; i < pixels.length; i += 4) {
              const red = pixels[i];
              if (pixels[i + 3] < 128 || red < 90 || red < pixels[i + 1] * 3 || red < pixels[i + 2] * 3) continue;
              const offset = i / 4;
              const x = bounds.left + ((offset % canvas.width) + 0.5) / canvas.width * bounds.width;
              const y = bounds.bottom - (Math.floor(offset / canvas.width) + 0.5) / canvas.height * bounds.height;
              if (x < 44 || x > innerWidth - 44 || y < 60 || y > innerHeight - 76) continue;
              const distance = Math.hypot(x - innerWidth / 2, y - innerHeight / 2);
              if (distance < nearest) { nearest = distance; target = { x, y }; }
            }
            probe.captureLadybug(target);
            probe.captureLadybug = undefined;
          }
        }
      }, 50);
      return Promise.resolve(canvas);
    }
    const video = document.createElement('video');
    const stream = canvas.captureStream();
    video.srcObject = stream;
    document.body.append(video, canvas);
    this.uiManager = { getVideoElement: () => video, renderCanvas: canvas };
    return new Promise(resolve => {
      window.bioquestCameraProbe = { stream, releaseInit: () => resolve(canvas) };
    });
  }
  stop() { clearInterval(this.timer); }
  destroy() {}
}
`;

async function expedition(page, query, panorama = false) {
  await page.route(sdkUrl, (route) => route.fulfill({
    contentType: 'text/javascript',
    headers: { 'access-control-allow-origin': '*' },
    body: mockSdk,
  }));
  await page.goto(new URL(query, base).href, { waitUntil: 'commit', timeout: 30000 });
  if (panorama) await page.getByRole('radio', { name: 'Rừng 360°' }).check();
  await page.getByRole('button', { name: 'Mở camera', exact: true }).click({ timeout: 30000 });
}

async function assertCameraHudClearsCenter(page) {
  const hud = await page.locator('.forest-camera').evaluate((camera, viewport) => {
    const top = camera.querySelector('.forest-camera-top').getBoundingClientRect();
    const bottom = camera.querySelector('.forest-camera-bottom').getBoundingClientRect();
    const buttons = [...camera.querySelectorAll('button')].map((button) => button.getBoundingClientRect());
    return {
      clearCenter: top.bottom < viewport.height * 0.3 && bottom.top > viewport.height * 0.7,
      fits: buttons.every(({ left, right, bottom, width, height }) =>
        left >= 0 && right <= viewport.width && bottom <= viewport.height && width >= 44 && height >= 44),
      oneRow: buttons.every(({ top }) => top === buttons[0].top),
    };
  }, page.viewportSize());
  assert.deepEqual(hud, { clearCenter: true, fits: true, oneRow: true });
}

test('public browser camera runs both forest modes with no Onirix requests', {
  skip: process.env.BIOQUEST_TEST_BROWSER_CAMERA !== '1',
}, async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(15000);
  try {
    const onirixRequests = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.origin !== new URL(base).origin && url.href.includes('onirix')) onirixRequests.push(url.href);
    });
    await page.addInitScript(() => {
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: async (constraints) => {
          if (constraints.audio !== false || constraints.video.facingMode.ideal !== 'environment') {
            throw new Error('Expected rear camera without audio');
          }
          const reel = document.createElement('canvas');
          reel.width = 480;
          reel.height = 640;
          const context = reel.getContext('2d');
          context.fillStyle = '#355b68';
          context.fillRect(0, 0, 480, 640);
          const stream = reel.captureStream();
          window.testForestCamera = stream;
          const timer = setInterval(() => {
            if (!stream.active) return clearInterval(timer);
            context.fillRect(0, 0, 480, 640);
          }, 32);
          return stream;
        },
      });
    });
    await page.goto(new URL('?scene=tiny-forest-ar', base).href);
    await page.getByRole('button', { name: 'Mở camera', exact: true }).click();
    await page.getByRole('heading', { name: 'Đi bộ AR' }).waitFor();
    const canvas = page.locator('.forest-browser-canvas');
    const advance = page.getByRole('button', { name: 'Tiến', exact: true });
    await advance.waitFor();
    await assertCameraHudClearsCenter(page);
    // The trailhead ladybug is centered on the initial heading.
    await page.touchscreen.tap(195, 628);
    await page.locator('.forest-creature-card').getByText('Bọ rùa', { exact: true }).waitFor();
    await page.evaluate(() => {
      for (const alpha of [0, 180]) {
        dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha, beta: 70, gamma: 0 }));
      }
    });
    await page.locator('.forest-creature-card').waitFor({ state: 'hidden' });
    await page.evaluate(() => {
      dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 70, gamma: 0 }));
      dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: 0, y: 3, z: 0 } }));
    });
    for (let step = 0; step < 5; step++) await advance.click();
    await page.getByText(/1\/6 vùng mở/).waitFor();
    await page.getByRole('button', { name: 'Kết thúc lượt dạo', exact: true }).click();
    await page.getByText(/Đã gặp 1\/5 loài/).waitFor();
    await page.waitForFunction(() => !window.testForestCamera.active);
    assert.equal(await canvas.count(), 0);
    await page.getByRole('button', { name: 'Chơi lại' }).click();
    await page.getByRole('radio', { name: 'Rừng 360°' }).check();
    await page.getByRole('button', { name: 'Mở camera', exact: true }).click();
    await page.getByRole('heading', { name: 'Rừng 360°' }).waitFor();
    await page.getByRole('button', { name: 'Gợi ý', exact: true }).waitFor();
    assert.equal(await advance.count(), 0);
    await assertCameraHudClearsCenter(page);
    await page.evaluate(() => {
      for (const alpha of [0, 90, 180, 270, 359, 0]) {
        dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha, beta: 65, gamma: 0 }));
      }
    });
    assert.equal(await canvas.isVisible(), true);
    await page.getByRole('button', { name: 'Về bản đồ khám phá' }).click();
    await page.waitForFunction(() => !window.testForestCamera.active);
    assert.deepEqual(onirixRequests, []);
  } finally {
    await page.close();
  }
});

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

test('AR render and camera layers share the SDK crop in portrait and landscape', async () => {
  for (const viewport of [{ width: 390, height: 700 }, { width: 780, height: 360 }]) {
    const page = await browser.newPage({ viewport, isMobile: true, hasTouch: true });
    try {
      await expedition(page, '?scene=tiny-forest-ar&trackForest=1&coverGeometry=1', viewport.width > viewport.height);
      await page.locator('.forest-progress').waitFor();
      const { feed, render } = await page.evaluate(() => {
        const bounds = (selector) => {
          const { left, top, right, bottom } = document.querySelector(selector).getBoundingClientRect();
          return { left, top, right, bottom };
        };
        return { feed: bounds('.forest-camera-feed'), render: bounds('.forest-camera-render') };
      });
      assert.ok(feed.left < 0 || feed.top < 0, 'fixture must simulate a cropped SDK camera feed');
      assert.deepEqual(render, feed, 'the render layer must keep the same crop as camera video');
      assert.ok(render.left <= 0 && render.top <= 0 && render.right >= viewport.width && render.bottom >= viewport.height);
      await assertCameraHudClearsCenter(page);
    } finally {
      await page.close();
    }
  }
});

test('tapping a rendered animal opens a fact card that follows it in both AR modes', async () => {
  for (const panorama of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
    try {
      await expedition(page, '?scene=tiny-forest-ar&trackForest=1&coverGeometry=1', panorama);
      await page.locator('.forest-progress').waitFor();
      const point = await page.evaluate(async (panorama) => {
        const probe = window.bioquestTrackingProbe;
        for (let index = 0; index < (panorama ? 16 : 1); index++) {
          probe.yaw = index * Math.PI / 8;
          const visible = await new Promise((resolve) => { probe.captureLadybug = resolve; });
          if (visible) return visible;
        }
      }, panorama);
      assert.ok(point, 'fixture must locate visible ladybug pixels');
      const hitLayer = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.className, point);
      assert.equal(hitLayer, 'forest-camera-render');
      await page.touchscreen.tap(point.x, point.y);
      const card = page.locator('.forest-creature-card');
      await card.waitFor({ timeout: 6000 });
      assert.equal(await card.locator('strong').textContent(), 'Bọ rùa', panorama ? 'Rừng 360°' : 'Đi bộ');
      const fact = await card.locator('p').textContent();
      assert.ok(fact.length > 10);
      const overlay = page.locator('.forest-creature-overlay');
      const xBefore = await overlay.evaluate((element) => element.style.getPropertyValue('--creature-x'));
      await page.evaluate(() => { window.bioquestTrackingProbe.yaw += 0.14; });
      await page.waitForFunction((x) => {
        const visible = document.querySelector('.forest-creature-overlay:not([hidden])');
        return visible && visible.style.getPropertyValue('--creature-x') !== x;
      }, xBefore);
      const cardBounds = await card.boundingBox();
      assert.ok(cardBounds.x >= 0 && cardBounds.x + cardBounds.width <= 390);
      await page.touchscreen.tap(370, 48);
      await card.waitFor({ state: 'hidden' });
      const nextPoint = await page.evaluate(() => new Promise((resolve) => { window.bioquestTrackingProbe.captureLadybug = resolve; }));
      assert.ok(nextPoint);
      await page.touchscreen.tap(nextPoint.x, nextPoint.y);
      await card.getByText(fact, { exact: true }).waitFor();
      await page.evaluate(() => { window.bioquestTrackingProbe.sendPose = false; });
      await card.waitFor({ state: 'hidden' });
      await page.getByRole('button', { name: 'Kết thúc lượt dạo' }).tap();
      await page.locator('.forest-discovery-fact').filter({ hasText: fact }).waitFor();
    } finally {
      await page.close();
    }
  }
});

test('AR guides the player back, recovers the original anchor, and preserves discoveries when re-anchoring', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(15000);
  try {
    await expedition(page, '?scene=tiny-forest-ar&trackForest=1');
    const progress = page.locator('.forest-progress');
    await progress.filter({ hasText: /1\/5 loài/ }).waitFor();
    const toast = page.locator('.forest-achievement');
    await toast.waitFor();
    assert.match(await toast.textContent(), /^Đã gặp [^\n]{1,25}$/);
    await assertCameraHudClearsCenter(page);
    if (evidenceDirectory) await page.screenshot({ path: join(evidenceDirectory, 'forest-ar-hud.png') });
    await page.evaluate(() => { window.bioquestTrackingProbe.yaw = Math.PI; });
    await page.getByText(/Quay máy chậm về phía sau/).waitFor();
    await page.evaluate(() => { window.bioquestTrackingProbe.sendPose = false; });
    const reposition = page.getByRole('button', { name: 'Đặt lại vị trí rừng' });
    await reposition.waitFor();
    assert.equal(await page.getByText(/Quay máy chậm về phía sau/).count(), 0);
    await assertCameraHudClearsCenter(page);
    await page.evaluate(() => { window.bioquestTrackingProbe.yaw = 0; window.bioquestTrackingProbe.sendPose = true; });
    await reposition.waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => window.bioquestTrackingProbe.session), 1);
    await progress.filter({ hasText: /1\/5 loài/ }).waitFor();

    await page.evaluate(() => {
      window.bioquestTrackingProbe.yaw = Math.PI;
      window.bioquestTrackingProbe.walkTo = 1.82;
    });
    await progress.filter({ hasText: /1\/6 vùng mở/ }).waitFor();
    await page.evaluate(() => { window.bioquestTrackingProbe.sendPose = false; });
    await reposition.tap();
    await page.getByText('Đã gặp trong lượt này', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Quét nền ở vị trí mới' }).tap();
    await page.waitForFunction(() => window.bioquestTrackingProbe.session === 2);
    await progress.filter({ hasText: /1\/5 loài · 1\/6 vùng mở/ }).waitFor();
  } finally {
    await page.close();
  }
});

test('360° AR renders the forest in four directions without floor placement or walking', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(25000);
  try {
    await expedition(page, '?scene=tiny-forest-ar&trackForest=1', true);
    await page.getByRole('heading', { name: 'Rừng 360°' }).waitFor();
    const progress = page.locator('.forest-progress');
    await progress.waitFor();
    assert.equal(await page.locator('.forest-camera-message').count(), 0);
    const help = page.getByRole('button', { name: 'Gợi ý' });
    await help.tap();
    await page.getByText('Xoay tại chỗ. Chạm sinh vật để tìm hiểu.').waitFor();
    await assertCameraHudClearsCenter(page);
    if (evidenceDirectory) await page.screenshot({ path: join(evidenceDirectory, 'forest-360-hud.png') });
    await help.tap();
    assert.equal(await page.locator('#forest-camera-help').count(), 0);
    assert.equal(await page.evaluate(() => window.bioquestTrackingProbe.rotationOnly), true);
    for (const yaw of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2, 2 * Math.PI]) {
      const visiblePixels = await page.evaluate((yaw) => new Promise((resolve) => {
        const probe = window.bioquestTrackingProbe;
        probe.yaw = yaw;
        probe.capture = resolve;
      }), yaw);
      assert.ok(visiblePixels > 1000, `forest should be rendered at yaw ${yaw}`);
    }
    assert.doesNotMatch(await progress.textContent(), /vùng mở/);
    await progress.filter({ hasText: /[1-5]\/5 loài/ }).waitFor();
    await page.evaluate(() => { window.bioquestTrackingProbe.sendPose = false; });
    const recovery = page.getByText(/Mất tín hiệu xoay/);
    await recovery.waitFor();
    await page.evaluate(() => { window.bioquestTrackingProbe.sendPose = true; });
    await recovery.waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => window.bioquestTrackingProbe.session), 1);
    await page.getByRole('button', { name: 'Kết thúc lượt dạo' }).tap();
    await page.getByRole('heading', { name: 'Kết quả lượt dạo' }).waitFor();
    await page.getByRole('button', { name: /trong Creature Lab/ }).first().waitFor();
    await page.locator('.forest-discovery-fact a').first().waitFor();
  } finally {
    await page.close();
  }
});

test('360° AR handles valid zero-degree sensor readings that Onirix drops', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(25000);
  try {
    await expedition(page, '?scene=tiny-forest-ar&trackForest=1&zeroOrientation=1', true);
    await page.waitForFunction(() => window.bioquestTrackingProbe?.rotationOnly);
    const progress = page.locator('.forest-progress');
    await page.getByText(/Đang mở camera/).waitFor();
    await page.evaluate(async () => {
      const send = (gamma) => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 30, beta: 68, gamma }));
      for (let i = 0; i < 10; i++) {
        send(null);
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      window.bioquestSendZeroOrientation = () => setInterval(() => send(0), 50);
    });
    assert.equal(await progress.count(), 0);
    await page.evaluate(() => window.bioquestSendZeroOrientation());
    await progress.waitFor({ timeout: 3500 });
    assert.equal(await page.getByRole('button', { name: 'Mở lại camera' }).count(), 0);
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
