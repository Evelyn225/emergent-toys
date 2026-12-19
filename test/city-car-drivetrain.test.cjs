'use strict';
// The drivetrain (city/vehicle-physics.js stepDrivetrain, DRIVING_PLAN.md #10): gears and revs, the automatic, the
// manual's limiter and torque, the burnout, free revs in the air.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const json = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

// a car of this type driven for secs from v; ctl(t) -> { f, s, hand, burn }; log(c) each step, collected
const setup = ev => ev(`var gearRun = (type, v, ctl, secs, log = () => null, c0 = {}) => {
  T = 100; const c = me && c0 === me ? Object.assign(me, { kind: 'car', type, v, travelA: 0, yawV: 0 }) : Object.assign({ kind: 'car', type, v, travelA: 0, yawV: 0 }, c0), H = vehicleStats(c), out = []; // (me: the manual's car)
  let a = 0;
  for (let t = 0; t < secs - 1e-9; t += 1 / 60) { T += 1 / 60; a = vehicleStep(c, a, { f: 0, s: 0, hand: false, ...ctl(t, c), top: H.boost, H, brake: H.brake, accel: H.accel, traction: 1 }, 1 / 60); const l = log(c, t); if (l != null) out.push(l); }
  return { c: { v: c.v, gear: c.gear, rpm: c.rpm, burn: c.burn, heat: c.tyres?.heat, yaw: a }, out };
}`);

test('the automatic changes up through its gears pulling away, later the harder you press, and down as you slow', () => {
  const { ev } = loadCity(); setup(ev);
  const shifts = f => json(ev, `gearRun('car', 0, () => ({ f: ${f} }), 8, c => c.shiftAt === T ? [c.gear, c.v] : null).out`);
  const hard = shifts(1), soft = shifts(0.4);
  assert.deepEqual(hard.map(s => s[0]), [2, 3, 4, 5], `up through all five: ${JSON.stringify(hard)}`);
  assert.ok(soft[0][1] < hard[0][1] - 0.15, `a light foot changes up sooner: ${soft[0][1]} vs ${hard[0][1]}`);
  const rpms = json(ev, "gearRun('car', 0, () => ({ f: 1 }), 8, c => c.rpm).out");
  const E = json(ev, 'ENGINES.four');
  assert.ok(Math.min(...rpms) >= E.idle * 0.9 && Math.max(...rpms) <= E.red, 'between idle and the redline');
  // braking from 100 km/h it comes back down; backing up it's in reverse
  const down = json(ev, "gearRun('car', 2.8, () => ({ f: -1 }), 3, c => c.gear).out");
  assert.ok(down[0] >= 4 && down.at(-1) <= 2, `down the box: ${down[0]} to ${down.at(-1)}`);
  assert.equal(json(ev, "gearRun('car', 0, () => ({ f: -1 }), 2).c.gear"), -1);
  // each engine is geared so it really reaches top gear flat out
  for (const type of ['car', 'sports', 'van', 'police']) {
    const g = json(ev, `gearRun('${type}', 0, () => ({ f: 1 }), 25).c.gear`), n = json(ev, `carEngine({ kind: 'car', type: '${type}' }).gears`);
    assert.equal(g, n, `${type} in top`);
  }
});

test('manual: a low gear holds the car at its redline (the limiter bounces it), the right gear pulls hardest', () => {
  const { ev } = loadCity(); setup(ev);
  ev("settings.manualGears = true; me = { kind: 'car', type: 'car', gear: 1 }");
  const held = json(ev, "gearRun('car', 0, () => ({ f: 1 }), 6, c => c.cutT > T ? 1 : 0, me)");
  const cap = json(ev, `ENGINES.four.red / gearRatio({ kind: 'car', type: 'car' }, 1)`);
  assert.equal(held.c.gear, 1, 'it stays in first');
  assert.ok(Math.abs(held.c.v - cap) < 0.08, `held at first's top: ${held.c.v} vs ${cap}`);
  assert.ok(held.out.filter(x => x).length > 10, 'the limiter cutting in and out');
  // from 40 km/h: third pulls harder than fifth (lugging, low in its range)
  const from = gear => json(ev, `(() => { Object.assign(me, { v: 1.1, gear: ${gear}, rpm: 0, cutT: 0, shiftT: 0 }); return gearRun('car', 1.1, () => ({ f: 1 }), 1, () => null, me).c.v; })()`);
  assert.ok(from(3) > from(5) + 0.05, `third ${from(3)}, fifth ${from(5)}`);
  // and the change itself
  ev('Object.assign(me, { gear: 2, shiftT: 0 })');
  assert.equal(json(ev, 'shiftGear(me, 1)'), true); assert.equal(json(ev, 'me.gear'), 3);
  assert.equal(json(ev, '(me.gear = 5, shiftGear(me, 1))'), false, 'nothing above top');
  ev('settings.manualGears = false; me = null');
});

test('a burnout: a rear-drive car held on the front brakes spins its back wheels, cooks them, swings its tail; a front-drive one can\'t', () => {
  const { ev } = loadCity(); setup(ev);
  const burn = json(ev, "gearRun('sports', 0, t => ({ burn: true, s: t > 2 ? 1 : 0 }), 4, (c, t) => t < 2 ? c.v : null)");
  assert.ok(burn.out.every(v => Math.abs(v) < 0.01), 'it stays put while straight');
  assert.equal(burn.c.burn, true);
  assert.ok(burn.c.rpm > json(ev, 'ENGINES.sport.red') * 0.9, `on the limiter: ${burn.c.rpm}`);
  assert.ok(Math.min(burn.c.heat[2], burn.c.heat[3]) > 0.6 && burn.c.heat[0] < 0.4, `the backs hot, the fronts not: ${burn.c.heat}`);
  assert.ok(burn.c.yaw > 1.5, `steering swings it round: ${burn.c.yaw}`);
  const fwd = json(ev, "gearRun('hatch', 0, () => ({ burn: true }), 2)");
  assert.equal(fwd.c.burn, false);
  assert.ok(fwd.c.heat.every(h => h < 0.4));
});

test('in the air the revs go free with the throttle, up to the limiter', () => {
  const { ev } = loadCity(); setup(ev);
  const air = json(ev, "gearRun('car', 2, () => ({ f: 1 }), 1.5, () => null, { flying: true })");
  assert.ok(air.c.rpm > json(ev, 'ENGINES.four.red') * 0.9, `flared: ${air.c.rpm}`);
  const lifted = json(ev, "gearRun('car', 2, () => ({ f: 0 }), 1.5, () => null, { flying: true, rpm: 6000 })");
  assert.ok(lifted.c.rpm < 3000, `off the throttle they die back: ${lifted.c.rpm}`);
});
