'use strict';
// The controller rumbling at the wheel (city/car-rumble.js, DRIVING_PLAN.md #13), against a pretend gamepad that
// records each effect: the small motor for sliding, burnouts, rough ground and the limiter; the big one for kerbs and
// crashes; renewed without a gap; quiet driving straight; off with vibration off, paused or out of the car.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const json = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

const setup = ev => ev(`var played = [];
  CONTROLLER.active = true; CONTROLLER.pad = { vibrationActuator: { playEffect: (kind, o) => { played.push([o.weakMagnitude, o.strongMagnitude, o.duration]); return Promise.resolve(); }, reset: () => { played.push('stop'); return Promise.resolve(); } } };
  paused = false; settings.controllerVibration = true;
  wheelSurface = () => ['road', 1, 0]; // (tarmac under every wheel: the node city has no streets laid out)
  var rumbleRun = (type, v, ctl, secs) => {
    T = 100; mode = 'drive'; freecam = null; played.length = 0;
    me = Object.assign({}, { kind: 'car', type, v, travelA: 0, yawV: 0, x: 0, y: 0 });
    const H = vehicleStats(me); let a = 0;
    for (let t = 0; t < secs - 1e-9; t += 1 / 60) { T += 1 / 60; a = vehicleStep(me, a, { f: 0, s: 0, hand: false, ...ctl(t), top: H.boost, H, brake: H.brake, accel: H.accel, traction: 1 }, 1 / 60); stepCarRumble(1 / 60); }
    return played.slice();
  }`);

test('straight and steady it keeps still; a slide buzzes the small motor, harder in a burnout', () => {
  const { ev } = loadCity(); setup(ev);
  assert.deepEqual(json(ev, "rumbleRun('car', 1.5, () => ({ f: 0.3 }), 1)").filter(p => p !== 'stop'), [], 'cruising: nothing');
  const slide = json(ev, "rumbleRun('car', 3, t => ({ f: 1, s: 1, hand: t < 0.6 }), 1.2)").filter(p => p !== 'stop');
  assert.ok(Math.max(...slide.map(p => p[0])) > 0.3, `a handbrake slide buzzes it: ${Math.max(...slide.map(p => p[0]))}`);
  const burn = json(ev, "rumbleRun('sports', 0, () => ({ f: 1, brake: 1, burn: true }), 1.5)").filter(p => p !== 'stop');
  assert.ok(burn.length && Math.max(...burn.map(p => p[0])) >= 0.55, `a burnout: ${JSON.stringify(burn.slice(-2))}`);
  // rough ground at speed; the limiter
  assert.ok(json(ev, "carRumbleTarget({ v: 2.5, surf: ['gravel', 'gravel', 'gravel', 'gravel'] })[0]") > 0.2, 'gravel');
  assert.equal(json(ev, "carRumbleTarget({ v: 2.5, surf: ['road', 'road', 'road', 'road'] })[0]"), 0, 'tarmac');
  assert.equal(json(ev, "carRumbleTarget({ v: 2.5, cutT: T + 0.05 })[0]"), 0.25, 'the rev limiter');
});

test('kerbs and crashes thump the big motor, by how hard; it dies away', () => {
  const { ev } = loadCity(); setup(ev);
  ev("rumbleRun('car', 1, () => ({}), 0.2)");
  ev("me.susp = { h: 0, hv: 0, p: 0, pv: 0, r: 0, rv: 0, zh: 0, t: T }; stepCarRumble(1 / 60); me.susp.hv = 0.25; me.susp.t = T; carRumble.t = 0; stepCarRumble(1 / 60)");
  const kerb = json(ev, 'carRumble.at[1]');
  assert.ok(kerb > 0.5, `a kerb: ${kerb}`);
  ev('me.susp = null; for (let k = 0; k < 30; k++) { T += 1 / 60; stepCarRumble(1 / 60); }');
  assert.ok(json(ev, 'carRumble.at[1]') < 0.05, 'half a second later, gone');
  const crash = v => json(ev, `(carRumble.thump = 0, Object.assign(me, { x: 0, y: 0, v: ${v}, travelA: 0, yawV: 0 }),
    carImpulse(me, { kind: 'car', type: 'car', x: 0.5, y: 0, ex: 0.5, ey: 0, hx: 1, hy: 0, v: 0, travelA: 0, yawV: 0 }, 0, 0, 1, 0, 1, 0), carRumble.thump)`);
  const soft = crash(0.6), hard = crash(2.5);
  assert.ok(soft > 0.1 && hard > soft && hard <= 1, `crashes: ${soft}, ${hard}`);
});

test('renewed every 60 ms, each 120 ms long, so it never gaps; off with vibration off, paused, or out of the car', () => {
  const { ev } = loadCity(); setup(ev);
  const run = () => json(ev, "rumbleRun('sports', 0, () => ({ f: 1, brake: 1, burn: true }), 1)").filter(p => p !== 'stop');
  const on = run();
  assert.ok(on.length >= 13 && on.length <= 18, `about 16 a second: ${on.length}`);
  assert.ok(on.every(p => p[2] === 120));
  ev('settings.controllerVibration = false'); assert.equal(run().length, 0, 'vibration off');
  ev('settings.controllerVibration = true; paused = true'); assert.equal(run().length, 0, 'paused');
  ev('paused = false'); run();
  ev("played.length = 0; mode = 'walk'; stepCarRumble(1 / 60)");
  assert.deepEqual(json(ev, 'played'), ['stop'], 'out of the car: stopped');
  ev('CONTROLLER.active = false; played.length = 0');
  assert.equal(run().length, 0, 'no controller in use');
});
