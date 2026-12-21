'use strict';
// The view tilting with what you're in (view-roll.js): from the driving seat with the body's roll on its springs, and
// flying with the aircraft's bank. Each column of the drawn scene slides by its distance from the middle (the left
// side down and the right up, rolling right); the chase cam in a car and calm effects keep it level.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('view roll: the driving seat leans with the body, the plane with its bank, the chase cam stays level', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; tod = 13; weather = 'clear'; wet = 0; fogAmt = 0; clearWanted();
      const d = doors[5], l = laneNear(d.x, d.y), c = spawnOwnedCar('car_sedan', l.x, l.y, l.hx, l.hy, true);
      me = c; c.player = true; mode = 'drive'; chaseOn = false; px = c.x; py = c.y; a = Math.atan2(c.hy, c.hx); pitch = 0;
      const lean = r => { c.susp = { h: 0, hv: 0, p: 0, pv: 0, r, rv: 0, zh: 0, t: T }; };
      const col = x => { const o = []; for (let y = 0; y < rows; y++) o.push(BG[y * cols + x] + CH[y * cols + x]); return o; };
      lean(0); render(0); const flat = [col(0), col(cols - 1)], level = viewRoll();
      lean(0.035); render(0); const roll = viewRoll(), kL = viewRollShift(0, roll), kR = viewRollShift(cols - 1, roll), tilted = [col(0), col(cols - 1)];
      // the left column is the flat one moved down kL rows, the right one moved up; compared over the top half (the dash is below)
      let leftOk = 0, rightOk = 0, n = 0;
      for (let y = Math.max(kL, -kR) + 1; y < rows >> 1; y++, n++) { if (tilted[0][y] === flat[0][y - kL]) leftOk++; if (tilted[1][y] === flat[1][y - kR]) rightOk++; }
      chaseOn = true; const chase = viewRoll(); chaseOn = false;
      settings.calmFx = true; const calm = viewRoll(); settings.calmFx = false;
      // flying, banked right
      c.player = false; me = null; mode = 'walk';
      enterAircraft(aircraft.find(o => o.type === 'jet')); pilot.roll = 0.5;
      const air = viewRoll();
      return { level, roll, kL, kR, leftOk, rightOk, n, chase, calm, air };
    });
    assert.equal(r.level, 0);
    assert.ok(Math.abs(r.roll - 0.035 * 1.5) < 1e-9, `the body's roll, a little more: ${r.roll}`);
    assert.ok(r.kL >= 1 && r.kR <= -1, `left side down, right side up: ${r.kL} ${r.kR}`);
    assert.ok(r.leftOk / r.n > 0.95 && r.rightOk / r.n > 0.95, `the columns slid, not redrawn: ${JSON.stringify(r)}`);
    assert.equal(r.chase, 0, 'the chase cam stays level');
    assert.equal(r.calm, 0, 'calm effects: no roll');
    assert.ok(Math.abs(r.air - 0.2) < 1e-9, `the plane's bank, 40%: ${r.air}`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
