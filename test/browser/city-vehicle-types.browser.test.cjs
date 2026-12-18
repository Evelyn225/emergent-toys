'use strict';
// The kinds of car on the road drive differently when you're at the wheel (main.js drive, VEHICLE_STATS in
// traffic.js), and a police car wears a push bar on its nose.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const VEHICLE_TOPS = { sports: 2.8, van: 1.9 }; // (VEHICLE_STATS: as fast as each goes)
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => browser?.close());
async function withPage(run) {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    await run(page);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

test('a hatchback, a saloon, a van and a sports car pull away, top out and turn differently', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const [roadX, roadY] = citySourcePoint(41, 73);
    paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; mode = 'drive';
    for (let y = roadY - 6; y < roadY + 6; y++) for (let x = roadX - 6; x < roadX + 40; x++) map[idx(x, y)] = 0;
    lampsB.forEach(b => b.length = 0); solidsB.forEach(b => b.length = 0);
    wet = rain = snowCover = snow = 0;
    const run = type => {
      for (const key of Object.keys(K)) K[key] = false;
      cars.length = 0; me = addCar({ kind: 'car', type, body: RED, x: roadX, y: roadY, hx: 1, hy: 0, player: true, v: 0, travelA: 0 });
      px = me.x; py = me.y; a = camYaw = look = pitch = 0;
      K.KeyW = true; for (let k = 0; k < 20; k++) drive(.05); const pull = me.v; // (a second from standing)
      for (let k = 0; k < 200; k++) drive(.05); const top = me.v; // (as fast as it goes)
      me.x = roadX; me.y = roadY; me.v = 0.5; a = me.travelA = 0; K.KeyW = false; K.KeyD = true;
      for (let k = 0; k < 6; k++) drive(.05); const turn = a; // (a slow turn: the wheel, not the grip)
      return { type, pull, top, turn };
    };
    return ['hatch', 'car', 'van', 'sports'].map(run);
  });
  const by = Object.fromEntries(r.map(v => [v.type, v]));
  assert.ok(by.sports.pull > by.hatch.pull && by.hatch.pull > by.car.pull && by.car.pull > by.van.pull, JSON.stringify(r));
  assert.ok(by.sports.top > by.car.top && by.car.top > by.hatch.top && by.hatch.top > by.van.top, JSON.stringify(r));
  assert.ok(Math.abs(by.sports.top - VEHICLE_TOPS.sports) < 1e-6 && Math.abs(by.van.top - VEHICLE_TOPS.van) < 1e-6, JSON.stringify(r));
  assert.ok(by.hatch.turn > by.car.turn && by.car.turn > by.van.turn, JSON.stringify(r));
}));

test('a police car has a push bar out in front of its grille; an ordinary car does not', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const boxes = (m) => {
      const seen = [], draw = vehicleDrawBox;
      vehicleDrawBox = (b, shade, ray) => { seen.push(b); };
      try { drawVehicleBody(m, 0.6, 0, -1, 0); } finally { vehicleDrawBox = draw; }
      const [hl] = vehicleDims(m); // (heading -x: in front is x < 0.6 - hl)
      return { low: seen.filter(b => b.x < 0.6 - hl && b.z1 < 0.08).length }; // (low boxes out past the bumper)
    };
    return { police: boxes({ id: 1, kind: 'police', body: BLUE, patrol: true, v: 0 }), car: boxes({ id: 2, kind: 'car', type: 'car', body: BLUE, v: 0 }) };
  });
  assert.ok(r.police.low >= 4, JSON.stringify(r));
  assert.equal(r.car.low, 0, JSON.stringify(r));
}));
