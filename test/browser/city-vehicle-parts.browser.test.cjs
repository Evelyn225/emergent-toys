'use strict';
// Vehicle parts (vehicle-parts.js): wheels that sit on the road and roll with the car, wing mirrors, number plates,
// and the fire engine's own body.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, firefox } = require('playwright');

const PAGE = pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href;
let browser;
test.before(async () => { browser = await (process.env.CITY_TEST_BROWSER === 'firefox' ? firefox : chromium).launch(); });
test.after(async () => { await browser?.close(); });

async function withPage(fn) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(PAGE);
    await page.evaluate(() => {
      paused = true; tod = 13; env(0); cars.length = 0; people.length = 0;
      let bx = 0, by = 0; for (let j = 1; j < NB; j++) for (let i = 1; i < NB; i++) if (hseg(i, j) && !bx) { bx = i; by = j; }
      window.SPOT = [bx * 8 + 4.5, by * 8 + 0.8]; // (a straight bit of road, east-west)
      // a car (or anything) parked on it, side on to the eye from `dist` off; what each part drawn was
      window.scene = (props, dist = 0.5, yaw = 0) => {
        cars.length = 0; const [x, y] = SPOT;
        const c = addCar({ x, y, hx: Math.cos(yaw), hy: Math.sin(yaw), ...props }); c.parked = true; c.v = 0;
        mode = 'walk'; room = me = freecam = null; px = x; py = y + dist; a = -Math.PI / 2; pitch = -0.1;
        return c;
      };
      // every box a vehicle draws this frame, and with what (the wheels' own intersector, or a plain box)
      window.boxesOf = c => {
        const got = [], keep = vehicleDrawBox;
        vehicleDrawBox = (b, shade, isect) => {
          const rec = { ...b, wheel: isect === rayWheel, drew: 0, skipped: 0 }; got.push(rec);
          return keep(b, (...a) => { const d = shade(...a); if (d) rec.drew++; else rec.skipped++; return d; }, isect);
        };
        try { render(0); } finally { vehicleDrawBox = keep; }
        return got;
      };
    });
    await fn(page);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

test('wheels are round, sit on the road, and stay inside the body: four on a car, six on the fire engine', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const out = {};
    for (const [name, props] of [['car', { kind: 'car', type: 'car', body: BLUE }], ['suv', { kind: 'car', type: 'suv', body: GREEN }], ['van', { kind: 'car', type: 'van', body: WHITE }],
      ['police', { kind: 'police', body: BLUE, patrol: true }], ['amb', { kind: 'amb', body: WHITE, ev: true }], ['fire', { kind: 'fire', body: RED, ev: true }]]) {
      const c = scene(props, name === 'fire' ? 1 : 0.6), hw = vehicleDims(c)[1], wheels = boxesOf(c).filter(b => b.wheel);
      out[name] = wheels.map(b => ({ z0: b.z0, z1: b.z1, R: b.R, zc: b.zc, off: Math.hypot(b.x - c.x, b.y - c.y), hw, tyre: b.hw }));
    }
    // a ray along the ground just above it meets the wheel; one just under it misses
    const b = { x: 0, y: 0, c: 1, s: 0, hl: .03, hw: .012, z0: 0, z1: .06, R: .03, zc: .03 };
    const hitLow = rayWheel(0, -1, .001, 0, 1, 0, b), missUnder = rayWheel(0, -1, -.001, 0, 1, 0, b), face = (rayWheel(0, -1, .03, 0, 1, 0, b), HIT.face);
    const tread = (rayWheel(-1, 0, .03, 1, 0, 0, b), HIT.face), top = rayWheel(0, 0, 1, 0, 0, -1, b);
    return { out, hitLow, missUnder, face, tread, top };
  });
  for (const [name, wheels] of Object.entries(r.out)) {
    assert.equal(wheels.length, name === 'fire' ? 6 : 4, name);
    for (const w of wheels) {
      assert.equal(w.z0, 0, `${name}: on the road`); assert.ok(Math.abs(w.zc - w.R) < 1e-9 && Math.abs(w.z1 - 2 * w.R) < 1e-9, `${name}: its centre a radius up`);
    }
  }
  assert.ok(r.hitLow > 0 && r.missUnder < 0, 'the tyre reaches the ground and no further');
  assert.equal(r.face, 4, 'side on: the disc'); assert.equal(r.tread, 7, 'end on: the tread');
  assert.ok(Math.abs(r.top - (1 - .06)) < 1e-9, 'from above: the top of the tread');
}));

test('wheels roll with the car: forward, backward, not at all when parked or burnt out, and the spokes move on screen', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const c = scene({ kind: 'car', type: 'car', body: BLUE }, 0.34); px = c.x + vehicleDims(c)[0] * .62; pitch = -0.05;
    const R = WHEEL_R; render(0);
    const grab = () => { render(0); const box = []; for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) box.push(BG[r * cols + k]); return box.join(','); };
    const r0 = c.roll; T += 0.1; render(0); const parked = c.roll - r0;
    const still = [grab(), (T += 1 / 30, grab())];
    c.v = 0.4; T += 0.1; const before = c.roll; render(0); const fwd = c.roll - before;
    const moving = [grab(), (T += 1 / 30, grab())];
    c.v = -0.4; T += 0.1; const b2 = c.roll; render(0); const back = c.roll - b2;
    c.v = 1; c.wrecked = true; T += 0.1; const b3 = c.roll; render(0); const wreck = c.roll - b3;
    return { parked, fwd, back, wreck, expect: 0.4 * 0.1 / R, stillSame: still[0] === still[1], movingSame: moving[0] === moving[1] };
  });
  assert.equal(r.parked, 0);
  assert.ok(Math.abs(r.fwd - r.expect) < 1e-6, `rolls its own circumference per distance: ${r.fwd} vs ${r.expect}`);
  assert.ok(Math.abs(r.back + r.expect) < 1e-6, 'backwards in reverse');
  assert.equal(r.wreck, 0, 'a burnt-out wreck does not roll');
  assert.ok(r.stillSame, 'parked: the frame does not change');
  assert.ok(!r.movingSame, 'moving: the spokes have turned between frames');
}));

test('cars have wing mirrors close up (none far off), plates front and back, and the wheel arches are open', () => withPage(async page => {
  const r = await page.evaluate(() => {
    let plates = 0; const keep = plateShade;
    plateShade = (...a) => { const on = keep(...a); if (on) plates++; return on; };
    const count = (props, dist, yaw) => { const c = scene(props, dist, yaw); plates = 0; const boxes = boxesOf(c); return { boxes: boxes.length, mirrors: boxes.filter(b => b.hl === .006 && b.z0 > .07).length, plates }; };
    try {
      const car = { kind: 'car', type: 'car', body: RED };
      return { near: count(car, 0.6, 0), far: count(car, 6, 0), front: count(car, 0.6, Math.PI / 2), back: count(car, 0.6, -Math.PI / 2),
        arch: wheelArch(0.21 * 0.62, WHEEL_R, [0.21 * 0.62], WHEEL_R), well: wheelArch(0.21 * 0.62, WHEEL_R * 2.1, [0.21 * 0.62], WHEEL_R), body: wheelArch(0, 0.05, [0.13], WHEEL_R) };
    } finally { plateShade = keep; }
  });
  assert.equal(r.near.mirrors, 2, JSON.stringify(r.near)); assert.equal(r.far.mirrors, 0, 'too small to see from 60 m');
  assert.ok(r.front.plates > 0, 'a plate on the front'); assert.ok(r.back.plates > 0, 'and on the back');
  assert.equal(r.near.plates, 0, 'side on: neither plate shows');
  assert.equal(r.arch, 'hole'); assert.equal(r.well, 'well'); assert.equal(r.body, null);
}));

test('the fire engine is its own: a cab, a locker body, a ladder you can see through, a light bar and big mirrors', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const c = scene({ kind: 'fire', body: RED, ev: true }, 0.6); freecam = { x: px, y: py, yaw: a, pitch: -0.4, z: 0.32 }; // (from above: down onto the ladder)
    const boxes = boxesOf(c), ladder = boxes.find(b => b.hl > .3 && b.z0 > .17); freecam = null;
    const through = ladder ? ladder.skipped : 0, on = ladder ? ladder.drew : 0;
    return { n: boxes.length, wheels: boxes.filter(b => b.wheel).length, ladder: !!ladder, through, on, tall: Math.max(...boxes.map(b => b.z1)) };
  });
  assert.equal(r.wheels, 6, 'three axles');
  assert.ok(r.ladder, 'the ladder along the top');
  assert.ok(r.through > 50 && r.on > 50, `rails and rungs drawn, the gaps between them left open: ${r.on} on, ${r.through} through`);
  assert.equal(r.n, 2 + 6 + 3 + 1 + 2 + 2, `cab and body, six wheels, the ladder with its turntable and rest, the light bar, two corner lamps, two mirrors`);
  assert.ok(r.tall > .18 && r.tall < .22, r.tall);
}));
