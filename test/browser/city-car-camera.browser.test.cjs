'use strict';
// The camera at the wheel (car-camera.js, DRIVING_PLAN.md #11) through the real drive loop and renderCameraView: V
// going round behind / driver's seat / bumper, the bumper cam low at the front with no bonnet, the view wider at
// speed and put back after each frame, a crash shaking the picture.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('camera: V round the three views, the bumper cam, wider with speed, a crash doesn\'t shake it', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1170, height: 800 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; mode = 'drive'; pitch = 0; third = true; bumper = false;
      wet = rain = snow = snowCover = 0; haze.length = 0; settings.calmFx = false;
      const keys = h => { for (const k of Object.keys(K)) K[k] = false; Object.assign(K, h); };
      const seen = [], render0 = render; // (what each frame is drawn with)
      render = (...x) => { if (x[1]) return render0(...x); const f = { fov: FOV, x: px, y: py, a, pitch, eye: null, chase: chaseOn, bumper: bumperOn }; seen.push(f); render0(...x); f.eye = eye; }; // (the frame itself, not the mirror's pass inside it: car-mirror.js)
      const frame = () => { seen.length = 0; renderCameraView(1 / 30); return seen.at(-1); };
      const tick = (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { T += dt; drive(dt); renderCameraView(dt); } };
      const probe = { kind: 'car', type: 'sports', v: 1 };
      let road = null;
      for (let y = 0; y < N && !road; y += 0.29) for (let x = 0; x < N; x += 0.31) {
        if (ROAD[idx(Math.floor(x), Math.floor(y))] !== 2 || isWater(x, y)) continue;
        if ([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].every(u => ROAD[idx(Math.floor(x + u), Math.floor(y))] >= 2 && carSpotClear(probe, x + u, y, 1, 0, 1))) { road = [x, y]; break; }
      }
      const put = (type, v = 0) => { cars.length = 0; me = addCar({ kind: 'car', type, x: road[0], y: road[1], hx: 1, hy: 0, player: true, v, travelA: 0, body: RED }); a = 0; px = me.x; py = me.y; camYaw = 0; carCam.shake = carCam.fov = 0; };
      const out = { road: !!road, base: FOV };
      put('car');
      const view = () => { const f = frame(), top = (rows - DASH_ROWS) * cols + (cols >> 1); return { ...f, bonnet: BG[top] >> 4 === RED, fwd: (f.x - me.x) * Math.cos(a) + (f.y - me.y) * Math.sin(a) }; };
      paused = false; // (the keys are ignored paused; nothing runs between here and pausing again)
      out.views = [view()];
      for (let k = 0; k < 3; k++) { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyV' })); out.views.push(view()); }
      paused = true;
      out.after = { x: px, y: py, a, pitch, fov: FOV };
      // flat out in the sports car, from behind: the view widens
      third = true; put('sports', 3.5); keys({ KeyW: true }); tick(45); keys({});
      out.fast = { fov: frame().fov, v: me.v };
      // into a parked car at 60 km/h: the picture stays still
      put('car', 1.7); addCar({ kind: 'car', type: 'van', x: road[0] + 1.2, y: road[1], hx: 1, hy: 0, v: 0, travelA: 0, body: BLUE, parked: true });
      const pitches = [];
      for (let i = 0; i < 30; i++) { T += 1 / 30; drive(1 / 30); seen.length = 0; renderCameraView(1 / 30); pitches.push(seen.at(-1).pitch); }
      out.crash = { pitches, peak: Math.max(...pitches.map(Math.abs)), after: pitch };
      render = render0;
      return out;
    });
    assert.ok(r.road, 'a straight to drive on');
    const [chase, cabin, bump, again] = r.views;
    assert.ok(chase.chase && !chase.bumper && chase.fwd < -0.5, `behind the car: ${JSON.stringify(chase)}`);
    assert.ok(!cabin.chase && !cabin.bumper && cabin.bonnet && Math.abs(cabin.fwd) < 1e-6, `the driver's seat, the bonnet in front: ${JSON.stringify(cabin)}`);
    assert.ok(bump.bumper && !bump.bonnet && bump.fwd > 0.1 && bump.eye < cabin.eye - 0.03, `on the bumper, low, no bonnet: ${JSON.stringify(bump)}`);
    assert.ok(again.chase, 'and round again');
    assert.equal(r.after.fov, r.base, 'the FOV put back after the frame');
    assert.equal(r.after.pitch, 0, 'the pitch put back');
    assert.ok(r.fast.fov > r.base + 8 * Math.PI / 180, `flat out, wider: ${r.fast.fov} vs ${r.base} at ${r.fast.v}`);
    assert.equal(r.crash.peak, 0, 'a crash doesn\'t shake it');
    assert.equal(r.crash.after, 0, 'pitch back after');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

// the chase cam pulls in past a lamp post or a tree trunk behind the car (car-camera.js chasePostBack), quickly, and
// eases back out once it's clear; one off to the side leaves it be
test('camera: the chase cam pulls in past a lamp post behind the car and eases back out', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 900, height: 600 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; mode = 'drive'; third = true; bumper = false; look = 0;
      const probe = { kind: 'car', type: 'car', v: 1 };
      let road = null;
      for (let y = 0; y < N && !road; y += 0.29) for (let x = 0; x < N; x += 0.31) {
        if (ROAD[idx(Math.floor(x), Math.floor(y))] !== 2 || isWater(x, y)) continue;
        if ([0, 1, 2, 3, 4, 5, 6].every(u => ROAD[idx(Math.floor(x + u), Math.floor(y))] >= 2 && carSpotClear(probe, x + u, y, 1, 0, 1))) { road = [x, y]; break; }
      }
      // facing -x, so the clear road is behind it
      me = addCar({ kind: 'car', type: 'car', x: road[0] + 1.5, y: road[1], hx: -1, hy: 0, player: true, v: 0, travelA: Math.PI, body: RED });
      px = me.x; py = me.y; a = Math.PI; camYaw = Math.PI; Object.assign(carCam, { lag: 0, swing: 0, pin: 0 });
      // (no lamps, lights, trees or pillars of its own nearby: only the ones put down here)
      const b = bi(Math.floor(me.x / 8), Math.floor(me.y / 8)), keep = [lampsB, lightsB, treesB, elPillarsB].map(B => B.map(l => l.slice()));
      for (const B of [lampsB, lightsB, treesB, elPillarsB]) for (const l of B) l.length = 0;
      const back = (n = 1) => { let c; for (let i = 0; i < n; i++) c = chaseCam(1 / 30); return Math.hypot(c[0] - me.x, c[1] - me.y); };
      const out = { clear: back(30), reach: 1.1 + carCam.lag };
      const lamp = { x: me.x + 0.6, y: me.y + 0.01, ax: 0, ay: 1 };
      lampsB[b].push(lamp);
      out.first = back(1); out.settled = back(15);
      lampsB[b].length = 0;
      out.leaving = back(3); out.out = back(90);
      treesB[b].push({ x: me.x + 0.6, y: me.y + 0.2, kind: 'oak', s: 1 }); out.beside = back(10); treesB[b].length = 0;
      treesB[b].push({ x: me.x + 0.6, y: me.y, kind: 'oak', s: 1 }); out.tree = back(15); treesB[b].length = 0;
      [lampsB, lightsB, treesB, elPillarsB].forEach((B, k) => B.forEach((l, i) => l.push(...keep[k][i])));
      return out;
    });
    const lampAt = 0.6 - 0.028;
    assert.ok(Math.abs(r.clear - r.reach) < 0.045, `clear: all the way back (${r.clear} of ${r.reach})`);
    assert.ok(r.first < lampAt - 0.01, `never inside or touching the post, even the first frame: ${r.first}`);
    assert.ok(Math.abs(r.settled - (lampAt - 0.07)) < 0.02, `settles a little short of it: ${r.settled}`);
    assert.ok(r.leaving > r.settled && r.leaving < r.reach - 0.2, `eases back out, not a snap: ${r.leaving}`);
    assert.ok(Math.abs(r.out - r.clear) < 0.005, `all the way out again: ${r.out} (${r.clear})`);
    assert.ok(Math.abs(r.beside - r.clear) < 0.005, `one off to the side leaves it be: ${r.beside}`);
    assert.ok(r.tree < 0.6 - 0.025, `a tree trunk too: ${r.tree}`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
