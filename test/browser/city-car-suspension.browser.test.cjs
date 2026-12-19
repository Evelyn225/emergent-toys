'use strict';
// The suspension (city/vehicle-physics.js suspensionStep, DRIVING_PLAN.md #7) where you see it: the body you're
// looking at (vehicleLean) and the view from the driving seat (carRide in render.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('on its springs: the view dips when you brake from the driving seat, not from behind, and the body leans with the physics', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1170, height: 800 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      const [rx, ry] = citySourcePoint(41, 73);
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; mode = 'drive'; pitch = 0;
      for (let y = ry - 8; y < ry + 8; y++) for (let x = rx - 2; x < rx + 30; x++) map[idx(x, y)] = 0;
      lampsB.forEach(b => b.length = 0); solidsB.forEach(b => b.length = 0);
      const keys = h => { for (const k of Object.keys(K)) K[k] = false; Object.assign(K, h); };
      const view = chase => {
        chaseOn = chase; cars.length = 0;
        me = addCar({ kind: 'car', type: 'car', x: rx, y: ry, hx: 1, hy: 0, player: true, v: 2, travelA: 0 }); a = 0; px = me.x; py = me.y;
        keys({}); for (let i = 0; i < 20; i++) { T += 1 / 60; drive(1 / 60); } render(0); const level = hor;
        keys({ KeyS: true }); let most = 0; for (let i = 0; i < 30; i++) { T += 1 / 60; drive(1 / 60); if (i % 3 === 2) { render(0); most = Math.min(most, hor - level); } }
        return most;
      };
      const first = view(false), behind = view(true);
      // turning: what's drawn is the physics' lean
      keys({ KeyW: true, KeyD: true }); for (let i = 0; i < 40; i++) { T += 1 / 60; drive(1 / 60); }
      const drawn = vehicleLean(me, me.hx, me.hy), sprung = carSprung(me);
      // a lane car (not on the tyre model) still gets the estimate
      const lane = addCar({ kind: 'car', type: 'car', x: rx + 5, y: ry + 3, hx: 1, hy: 0, v: 1 });
      vehicleLean(lane, 1, 0); T += .1; lane.v = 0.3; const est = vehicleLean(lane, 1, 0);
      keys({}); chaseOn = false;
      return { first, behind, drawn, sprung, est, laneSprung: carSprung(lane) };
    });
    assert.ok(r.first <= -1, `braking, the horizon rises as the nose dips (${r.first} rows)`);
    assert.equal(r.behind, 0, 'the chase camera behind the car isn\'t pitched by it');
    assert.ok(r.drawn && Math.abs(r.drawn[1]) > .01 && r.drawn[0] === r.sprung[0] && r.drawn[1] === r.sprung[1], `the body drawn leans as the springs do: ${JSON.stringify(r)}`);
    assert.ok(r.laneSprung === null && r.est && r.est[0] > 0, `a lane car's lean is still estimated: ${JSON.stringify(r)}`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
