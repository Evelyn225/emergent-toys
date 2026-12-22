'use strict';
// The tyres (city/vehicle-physics.js, DRIVING_PLAN.md #6): heat, wear, punctures from a gunshot or a spike strip, and
// what a flat does to the car.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const json = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

// a car driven for secs on the tyre model from speed v; ctl(t) -> { f, s, hand }; tyres: c.tyres to start with
const setup = ev => ev(`settings.driveAssist = 1; // (tuned with the aids on: the old default)
var tyreRun = (v, ctl, secs, tyres, type = 'car') => {
  T = 100; const c = { kind: 'car', type, v, travelA: 0, yawV: 0, tyres }, H = vehicleStats(c);
  let a = 0;
  for (let t = 0; t < secs - 1e-9; t += .05) { T += .05; const k = { f: 0, s: 0, hand: false, ...ctl(t) }; a = vehicleStep(c, a, { ...k, top: 2, H, brake: H.brake, accel: H.accel, traction: 1 }, .05); }
  return { a, v: c.v, tyres: c.tyres, susp: c.susp };
}`);
const flatAt = i => `{ heat: [.35, .35, .35, .35], wear: [0, 0, 0, 0], flat: [0, 1, 2, 3].map(k => k === ${i} ? 1 : 0), leak: [0, 0, 0, 0] }`;

test('a flat pulls the car toward it, drags it back and drops its corner; a whole set leaves it alone', () => {
  const { ev } = loadCity(); setup(ev);
  const whole = json(ev, 'tyreRun(2, () => ({ f: .5 }), 3)');
  assert.ok(Math.abs(whole.a) < 1e-6, `straight: ${whole.a}`);
  assert.ok(whole.tyres.flat.every(f => f === 0) && whole.tyres.heat.every(h => Math.abs(h - .35) < 1e-6), JSON.stringify(whole.tyres));
  const fr = json(ev, `tyreRun(2, () => ({ f: .5 }), 3, ${flatAt(1)})`), fl = json(ev, `tyreRun(2, () => ({ f: .5 }), 3, ${flatAt(0)})`), rr = json(ev, `tyreRun(2, () => ({ f: .5 }), 3, ${flatAt(3)})`);
  assert.ok(fr.a > 0.15, `the front + flat pulls it to the + side: ${fr.a}`);
  assert.ok(Math.abs(fl.a + fr.a) < 1e-6, 'and the other way for the other side');
  assert.ok(rr.a > 0 && rr.a < fr.a * 0.6, `a back one pulls less: ${rr.a} vs ${fr.a}`);
  // coasting from 72 km/h, a flat brings it down faster
  const coast = json(ev, 'tyreRun(2, () => ({}), 3).v'), coastFlat = json(ev, `tyreRun(2, () => ({}), 3, ${flatAt(1)}).v`);
  assert.ok(coastFlat < coast - 0.5, `the rim drags: ${coastFlat} vs ${coast}`);
  // standing on it: that corner's down (the body rolls and pitches toward it)
  const still = json(ev, `tyreRun(0, () => ({}), 1.5, ${flatAt(1)}).susp`), level = json(ev, 'tyreRun(0, () => ({}), 1.5).susp');
  assert.ok(Math.abs(still.r - level.r) > 0.005 && Math.abs(still.p - level.p) > 0.003, `tilted toward the flat: ${JSON.stringify([still, level])}`);
});

test('sliding heats the tyres and wears them, cooked ones grip less, and they cool off', () => {
  const { ev } = loadCity(); setup(ev);
  const cruise = json(ev, 'tyreRun(2, () => ({ f: .3 }), 10).tyres');
  assert.ok(cruise.heat.every(h => h < 0.4) && cruise.wear.every(w => w < 0.001), `just driving: ${JSON.stringify(cruise)}`);
  // drifting round in circles: a flick of the handbrake, then full lock and foot down for 12 s (the aids hold the slide)
  const slid = json(ev, "tyreRun(2, t => ({ f: 1, s: 1, hand: t < .5 }), 12, undefined, 'sports').tyres");
  assert.ok(Math.max(slid.heat[2], slid.heat[3]) > 1, `the back ones cooked: ${JSON.stringify(slid)}`);
  assert.ok(slid.wear[2] > 20 * cruise.wear[2] + 0.005, `and worn: ${JSON.stringify(slid.wear)}`);
  ev(`var cooked = { tyres: ${JSON.stringify(slid)} }`);
  const grip = json(ev, 'tyreEffect(cooked)');
  assert.ok(grip[1] < 0.97 && grip[1] >= ev('TYRE.hot') * (1 - ev('TYRE.worn')), `less grip from the back: ${grip}`);
  ev('cooked.v = 1; cooked.travelA = 0; cooked.kind = "car"; cooked.type = "car"; for (let k = 0; k < 600; k++) tyreStep(cooked, 0, 0, 1, .1)');
  assert.ok(json(ev, 'cooked.tyres.heat').every(h => h < 0.5), 'a minute of driving gently and they\'re back');
});

test('shot low on a wheel, that tyre goes down; higher up, or the middle of the door, it doesn\'t', () => {
  const { ev } = loadCity();
  ev('var c = { kind: "car", type: "car", x: 20, y: 20, hx: 1, hy: 0 }; var [hl, hw] = carFootprint(c); WOUND_EVENTS.length = 0');
  assert.equal(ev('tyreShot(c, hl * .62, -hw, .1)'), false, 'the wing above it');
  assert.equal(ev('tyreShot(c, 0, -hw, .03)'), false, 'the sill');
  assert.equal(ev('tyreShot(c, -hl * .62, hw, .03)'), true, 'the back + tyre');
  assert.deepEqual(json(ev, 'c.tyres.leak'), [0, 0, 0, ev('TYRE.shot')]);
  assert.deepEqual(json(ev, 'WOUND_EVENTS.map(e => [e.what, tyreIndex(e.u > 0, e.v)])'), [['tyre', 3]]);
  for (let k = 0; k < 6; k++) ev('tyreLeaks(c, .1)');
  assert.equal(ev('c.tyres.flat[3]'), 1, 'flat in half a second');
  assert.equal(ev('laneTyreCap(c)'), 0.4, 'a lane car on it limps');
  assert.equal(ev('tyreShot(c, -hl * .62, hw, .03)'), false, 'already gone');
  ev('repairCar(c)'); assert.equal(ev('c.tyres'), null, 'new tyres at the respray');
});

test('spike strips: a car driven over one has its tyres punctured; one going past it doesn\'t; saved and loaded', () => {
  const { ev } = loadCity();
  const run = y => json(ev, `(() => {
    cars.length = 0; SPIKES.length = 0; T = 50;
    SPIKES.push({ x: 30, y: 30, ax: 0, ay: 1, half: SPIKE_HALF });
    const c = addCar({ x: 29, y: ${y}, hx: 1, hy: 0, kind: 'car', type: 'car', body: RED }); c.parked = false; c.v = 2; c.travelA = 0; c.player = true;
    for (let k = 0; k < 40; k++) { c.x += c.v / 60; stepSpikes(1 / 60); }
    return c.tyres ? c.tyres.leak : null;
  })()`);
  assert.deepEqual(run(30), [1, 1, 1, 1].map(() => ev('TYRE.spikes')), 'straight over the middle: all four');
  const edge = run(30 + 0.3);
  assert.ok(edge && edge.filter(l => l > 0).length === 2, `over its end: one side's pair: ${JSON.stringify(edge)}`);
  assert.equal(run(31), null, 'past it: nothing');
  const saved = json(ev, 'savedTyres({ heat: [1, 1, 1, 1], wear: [.5, 0, 0, 0], flat: [0, .2, 0, 0], leak: [0, .5, 0, 0] })');
  assert.deepEqual(saved, { wear: [.5, 0, 0, 0], flat: [0, 1, 0, 0] }, 'a leaking one is saved flat');
  assert.deepEqual(json(ev, `loadTyres(${JSON.stringify(saved)})`), { heat: [.35, .35, .35, .35], wear: [.5, 0, 0, 0], flat: [0, 1, 0, 0], leak: [0, ev('TYRE.shot'), 0, 0] });
  assert.deepEqual(json(ev, 'loadTyres({ wear: "x", flat: [9, -1] })').flat, [1, 0, 0, 0], 'a bad save is clamped');
});
