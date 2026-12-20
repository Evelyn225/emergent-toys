'use strict';
// Airtime (city/vehicle-physics.js carVertical, DRIVING_PLAN.md #8): off a crest at speed, a drop, and what the car
// can do in the air (nothing).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const json = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

// a car rolling east at v over ground shaped ground(x) (roadGroundHeight swapped for it), stepped through
// carVertical; returns its flights and how it came down
const setup = ev => ev(`var airRun = (v, groundSrc, secs = 3, x0 = 2) => {
  const ground = eval(groundSrc); roadGroundHeight = (x, y) => ground(x);
  T = 100; const c = { kind: 'car', type: 'car', x: x0, y: 20, hx: 1, hy: 0, v, travelA: 0, yawV: 0, dmg: 0 };
  const flights = []; let cur = null, top = 0;
  for (let t = 0; t < secs; t += 1 / 60) {
    T += 1 / 60; c.x += c.v / 60; carVertical(c, 1 / 60);
    top = Math.max(top, c.z - carGroundZ(c));
    if (c.flying && !cur) cur = { t: T, x: c.x };
    if (!c.air && cur) { flights.push({ dur: T - cur.t, far: c.x - cur.x, hit: c.landHit }); cur = null; }
  }
  return { flights, top, dmg: c.dmg, susp: !!c.susp };
}`);
// up an 8 degree ramp to a flat deck at x = 10 (a road bridge's)
const RAMP = '(x => Math.min(10, Math.max(0, x)) * 0.1375)';

test('off a crest at 83 km/h it flies about 11 m and comes down soft; at a crawl it stays on the road', () => {
  const { ev } = loadCity(); setup(ev);
  const fast = json(ev, `airRun(2.3, ${JSON.stringify(RAMP)}, 3, 6)`);
  assert.equal(fast.flights.length, 1, JSON.stringify(fast));
  const [f] = fast.flights;
  assert.ok(f.dur > 0.5 && f.dur < 0.75 && f.far > 1.1 && f.far < 1.7, `airborne: ${JSON.stringify(f)}`);
  assert.ok(fast.top > 0.02 && fast.top < 0.05, `a few tens of centimetres up: ${fast.top}`);
  assert.ok(f.hit > 0.2 && f.hit < ev('AIR.hard') && fast.dmg === 0, `down on the deck as it went up: ${JSON.stringify(fast)}`);
  const slow = json(ev, `airRun(0.5, ${JSON.stringify(RAMP)}, 25)`);
  assert.deepEqual([slow.flights.length, slow.top < 0.001], [0, true], JSON.stringify(slow));
});

test('off a drop: a short one is a thump, a big one dents it; the far side of a dip only presses the springs', () => {
  const { ev } = loadCity(); setup(ev);
  const small = json(ev, "airRun(1.5, '(x => x < 4 ? 0.02 : 0)')"), big = json(ev, "airRun(1.5, '(x => x < 4 ? 0.12 : 0)')");
  assert.equal(big.flights.length, 1, JSON.stringify(big));
  assert.ok(small.flights.length >= 1 && small.dmg === 0 && small.flights.every(f => f.hit < ev('AIR.hard')), `20 cm: the front wheels drop, then the back: ${JSON.stringify(small)}`);
  const fall = Math.sqrt(2 * 0.98 * 0.12);
  assert.ok(Math.abs(big.flights[0].hit - fall) < 0.05, `falls 1.2 m: lands at ${big.flights[0].hit} (free fall ${fall})`);
  assert.ok(Math.abs(big.dmg - (fall - ev('AIR.hard')) * ev('AIR.dmg')) < 2.5, `and dented for it: ${big.dmg}`);
  // a V: down at 8 degrees, then up: never off the ground, never dented
  const dip = json(ev, "airRun(2.3, '(x => Math.abs(x - 5) * 0.1375)')");
  assert.deepEqual([dip.flights.length, dip.dmg], [0, 0], JSON.stringify(dip));
});

test('in the air the tyres do nothing: no steering, throttle or brakes, still spinning as it was; drawn at its height', () => {
  const { ev } = loadCity();
  ev(`var flyer = { kind: 'car', type: 'car', x: 5, y: 5, hx: 1, hy: 0, v: 2, travelA: 0, yawV: 0.8, flying: true, air: true, z: 0.3, vz: 0.2, zT: 100 }; T = 100;
    var H = vehicleStats(flyer), a0 = 0, a1 = a0;
    for (let k = 0; k < 20; k++) { T += 0.01; a1 = vehicleStep(flyer, a1, { f: -1, s: 1, hand: true, top: 2, H, brake: H.brake, accel: H.accel, traction: 1 }, 0.01); }`);
  const r = json(ev, '({ v: flyer.v, travelA: flyer.travelA, a: a1, yawV: flyer.yawV })');
  assert.ok(Math.abs(r.v - 2) < 0.04, `no brakes in the air, only the air's drag: ${r.v}`);
  assert.equal(r.travelA, 0, 'still going the way it was');
  assert.ok(Math.abs(r.a - 0.16) < 1e-9 && r.yawV === 0.8, `turning as it was, no more: ${JSON.stringify(r)}`);
  const frame = json(ev, 'carAirFrame(flyer, { z: 0, hx: 1, hy: 0, f: [1, 0, 0], side: [0, 1, 0], up: [0, 0, 1], tilted: false })');
  assert.ok(frame.z === 0.3 && frame.f[2] > 0.03 && frame.tilted, `drawn at its height, nose up as it climbs: ${JSON.stringify(frame)}`);
  ev('flyer.flying = false');
  assert.equal(json(ev, 'carAirFrame(flyer, { z: 0, hx: 1, hy: 0 })').z, 0, 'on the ground: the ground\'s frame');
});
