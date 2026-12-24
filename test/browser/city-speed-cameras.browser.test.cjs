'use strict';
// Speed cameras (city/speed-cameras.js, speed-camera-ui.js; DRIVING_PLAN.md tier 5) in the built city: placed on
// named streets round town, spread out; driven through too fast in a car of your own, it flashes and posts a fine;
// the post drawn at the kerb; the fine kept in the save.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('speed cameras: on named streets, spread out; driven through flat out it flashes and posts the fine, kept in the save', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 700 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; tod = 13; money = 1000;
      const cams = speedCams();
      const placed = cams.map(c => ({ street: streetName(c.x, c.y), water: isWater(c.x, c.y), wall: map[idx(Math.floor(c.post[0]), Math.floor(c.post[1]))] > 0, post: Math.hypot(rel(c.post[0] - c.x), rel(c.post[1] - c.y)) }));
      let closest = Infinity;
      for (const p of cams) for (const q of cams) if (p !== q) closest = Math.min(closest, Math.abs(p.bx - q.bx) + Math.abs(p.by - q.by));
      // a home to post to
      owned.homes.length = 0; owned.homes.push({ cell: 1, kind: 'home' });
      // up to it from 4 units back, flat out, in the lane
      const c = cams.find(c => carBodyClear(c.x - c.ax * 4 + c.ay * 0.4, c.y - c.ay * 4 - c.ax * 0.4, c.ax, c.ay));
      cars.length = 0;
      const car = spawnOwnedCar('car_sports', c.x - c.ax * 4 + c.ay * 0.4, c.y - c.ay * 4 - c.ax * 0.4, c.ax, c.ay, true);
      me = car; car.player = true; mode = 'drive'; px = car.x; py = car.y; a = Math.atan2(c.ay, c.ax); car.travelA = a; car.v = 3;
      for (const k in K) K[k] = 0; K.KeyW = 1;
      const dt = 1 / 30; let flashed = null;
      for (let k = 0; k < 90 && !flashed; k++) { T += dt; drive(dt); px = car.x; py = car.y; flashed = stepSpeedCams(); }
      K.KeyW = 0;
      render(0); drawSpeedCamFlash(); // (the frame it fires: the lens lit, the flash over it)
      const lit = !!camFlash && camFlash.cam === c;
      saveGame();
      const saved = JSON.parse(localStorage.getItem('ascii-city-save')).speedCams;
      loadSpeedCams(null); loadGame();
      return { n: cams.length, placed, closest, flashed, owed: camFines.owed.map(f => f.amt), saved, money, lit };
    });
    assert.ok(r.n >= 12, `${r.n} cameras`);
    for (const p of r.placed) { assert.ok(p.street, 'on a named street'); assert.equal(p.water, false); assert.equal(p.wall, false, 'out in the street, not inside a building'); assert.ok(Math.abs(p.post - 0.75) < 0.01, 'the post at the kerb'); }
    assert.ok(r.closest >= 3, 'spread out');
    assert.ok(r.flashed && r.flashed.why === 'posted' && r.flashed.kmh > 60, JSON.stringify(r.flashed));
    assert.ok(r.lit);
    assert.deepEqual(r.owed, [r.flashed.amt], 'the fine in the post, back from the save');
    assert.deepEqual(r.saved.owed.map(f => f.amt), [r.flashed.amt]);
    assert.equal(r.money, 1000, 'not paid till you are home');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
