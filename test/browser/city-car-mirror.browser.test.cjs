'use strict';
// The rear-view mirror (car-mirror.js, DRIVING_PLAN.md #12): a strip across the top in the driver's seat and on the
// bumper cam, not behind the car or with it off; what's behind you on your left is on its left; drawn afresh every
// other frame; the picture's own buffers put back.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('rear-view mirror: shows what is behind, the right way round, only from inside the car', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1170, height: 800 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; mode = 'drive'; pitch = 0;
      wet = rain = snow = snowCover = 0; settings.mirror = true; settings.calmFx = true;
      const probe = { kind: 'car', type: 'van', v: 1 };
      let road = null;
      for (let y = 0; y < N && !road; y += 0.29) for (let x = 0; x < N; x += 0.31) {
        if (ROAD[idx(Math.floor(x), Math.floor(y))] !== 2 || isWater(x, y)) continue;
        if ([-4, -3, -2, -1, 0, 1, 2].every(u => ROAD[idx(Math.floor(x + u), Math.floor(y))] >= 2 && carSpotClear(probe, x + u, y, 1, 0, 1))) { road = [x, y]; break; }
      }
      me = addCar({ kind: 'car', type: 'car', x: road[0], y: road[1], hx: 1, hy: 0, player: true, v: 0, travelA: 0, body: RED }); a = 0; px = me.x; py = me.y;
      // a blue van close behind, off to your left (facing east, your left is north: -y)
      const van = addCar({ kind: 'car', type: 'van', x: road[0] - 0.9, y: road[1] - 0.12, hx: 1, hy: 0, v: 0, travelA: 0, body: BLUE, parked: true });
      const look = () => {
        renderCameraView(1 / 30); const rect = MIRROR_VIEW.rect;
        if (!rect) return null;
        const [x0, y0, w, h] = rect, blue = [];
        for (let r = y0; r < y0 + h; r++) for (let x = x0; x < x0 + w; x++) if (BG[r * cols + x] >> 4 === BLUE || COL[r * cols + x] >> 4 === BLUE) blue.push(x - x0);
        return { rect, blue: blue.length, side: blue.length ? blue.reduce((s, x) => s + x, 0) / blue.length / w : null };
      };
      const out = {};
      third = false; bumper = false; out.cabin = look();
      van.y = road[1] + 0.12; van.ey = van.y; out.right = look(); // (now off to your right)
      third = false; bumper = true; out.bumper = look();
      third = true; out.chase = look();
      third = false; bumper = false; settings.mirror = false; out.off = look(); settings.mirror = true;
      // drawn afresh every other frame
      const p0 = MIRROR_VIEW.passes; for (let k = 0; k < 6; k++) renderCameraView(1 / 30); out.passes = MIRROR_VIEW.passes - p0;
      out.buffersBack = CH.length === cols * rows && MIRROR_VIEW.buf.CH !== CH && MIRROR_VIEW.buf.BG !== BG;
      out.restored = { px: px === me.x, a, FOV: FOV === settings.fov * Math.PI / 180, chaseOn, bumperOn };
      return out;
    });
    assert.ok(r.cabin && r.cabin.blue > 4, `the van behind, in the mirror: ${JSON.stringify(r.cabin)}`);
    assert.ok(r.cabin.side < 0.5, `behind on your left: on the mirror's left: ${r.cabin.side}`);
    assert.ok(r.right.side > 0.5, `behind on your right: on its right: ${r.right.side}`);
    assert.ok(r.bumper && r.bumper.blue > 4, 'on the bumper cam too');
    assert.equal(r.chase, null, 'not from behind the car');
    assert.equal(r.off, null, 'not with it off');
    assert.equal(r.passes, 3, 'drawn every other frame');
    assert.ok(r.buffersBack, 'the screen\'s own buffers back');
    assert.deepEqual(r.restored, { px: true, a: 0, FOV: true, chaseOn: false, bumperOn: false });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
