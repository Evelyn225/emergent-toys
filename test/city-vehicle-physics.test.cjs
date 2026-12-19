'use strict';
// The player's car on the tyre model (city/vehicle-physics.js, DRIVING_PLAN.md tier 1).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const { ev } = loadCity();

// run(type, speed, controls(t) -> {f, s, hand}, seconds, dt, assist): the car's heading, speed and state at the end
ev(`var physRun = (type, v, ctl, secs, dt = .05, assist = 1) => {
  settings.driveAssist = assist; T = 100;
  const c = { kind: type === 'police' ? 'police' : 'car', type, v, travelA: 0, yawV: 0 }, H = vehicleStats(c);
  let a = 0, peakLat = 0, peakYaw = 0;
  for (let t = 0; t < secs - 1e-9; t += dt) {
    T += dt; const k = { f: 0, s: 0, hand: false, ...ctl(t) };
    a = vehicleStep(c, a, { ...k, top: k.top ?? H.top, H, brake: H.brake, accel: H.accel, traction: 1 }, dt);
    peakLat = Math.max(peakLat, Math.abs(c.latA)); peakYaw = Math.max(peakYaw, Math.abs(c.yawV));
  }
  settings.driveAssist = 1;
  return { a, v: c.v, travelA: c.travelA, yawV: c.yawV, slide: c.slide, steerA: c.steerA, peakLat, peakYaw };
};`);
const run = (...args) => JSON.parse(ev(`JSON.stringify(physRun(${args.map(x => typeof x === 'function' ? x.toString() : JSON.stringify(x)).join(',')}))`));

test('full lock turns hard at a crawl and gently at speed, and the grip caps the cornering', () => {
  const slow = run('car', .5, () => ({ s: 1 }), .5), fast = run('car', 2, t => ({ s: 1, f: .5, top: 2 }), 2);
  assert.ok(slow.v / Math.abs(slow.yawV) < .7, `tight at a crawl: ${JSON.stringify(slow)}`);
  assert.ok(fast.v / Math.abs(fast.yawV) > 1.5, `wide at 72 km/h: ${JSON.stringify(fast)}`);
  assert.ok(fast.peakLat < 2.2, `no more than the tyres can give: ${fast.peakLat}`);
});

test('a tap of the steering at top speed settles back to straight', () => {
  const r = run('car', 2.3, t => ({ f: 1, s: t < .15 ? 1 : 0 }), 3);
  assert.ok(Math.abs(r.yawV) < 1e-3 && Math.abs(r.a - r.travelA) < 1e-3 && r.a > 0 && r.a < .3, JSON.stringify(r));
});

test('a flick of the handbrake swings the car round further than steering alone', () => {
  const ctl = hand => `t => ({ s: t < .55 ? 1 : 0, hand: ${hand} && t < .3, f: t > .3 ? 1 : 0 })`;
  const plain = JSON.parse(ev(`JSON.stringify(physRun('car', 1.6, ${ctl(false)}, 2))`));
  const flick = JSON.parse(ev(`JSON.stringify(physRun('car', 1.6, ${ctl(true)}, 2))`));
  assert.ok(flick.a > plain.a + .1, `handbrake ${flick.a} vs ${plain.a}`);
  assert.ok(flick.v > 1, 'and drives away out of it');
});

test('the sports car slides where the van barely moves its tail', () => {
  const flick = type => run(type, 1.6, t => ({ s: t < .55 ? 1 : 0, hand: t < .3, f: t > .3 ? 1 : 0 }), 2);
  const sports = flick('sports'), van = flick('van');
  assert.ok(sports.a > van.a * 2, `sports ${sports.a}, van ${van.a}`);
});

test('the driving aids catch a slide that spins the car without them', () => {
  const ctl = t => ({ s: t < .7 ? 1 : 0, hand: t < .45, f: t > .45 ? 1 : 0 });
  const aided = run('car', 1.6, ctl, 2, .05, 1), raw = run('car', 1.6, ctl, 2, .05, 0);
  assert.ok(aided.a < Math.PI / 2 && aided.v > 1, `aided: ${JSON.stringify(aided)}`);
  assert.ok(raw.a > aided.a + .5, `no aids: ${JSON.stringify(raw)}`);
});

test('braking stops the car dead, and only then does holding it reverse', () => {
  assert.equal(run('car', .05, () => ({ f: -1 }), .05).v, 0, 'the frame it stops in leaves it at rest, not rolling back');
  const held = run('car', 2, () => ({ f: -1 }), 3);
  assert.ok(held.v < 0 && held.v >= -.5, `then backs up, no faster than 18 km/h: ${held.v}`);
});

test('the same inputs give much the same drive at 20, 60 and 144 frames a second', () => {
  const ctl = t => ({ s: t < .55 ? 1 : 0, hand: t > .1 && t < .35, f: t > .35 ? 1 : 0 });
  const at = dt => run('car', 1.6, ctl, 2, dt);
  const r20 = at(1 / 20), r60 = at(1 / 60), r144 = at(1 / 144);
  for (const r of [r20, r144]) {
    assert.ok(Math.abs(r.a - r60.a) < .2 && Math.abs(r.v - r60.v) < .15, JSON.stringify({ r, r60 }));
  }
});

test('the front wheels turn less the faster the car goes, and come back to centre', () => {
  const slow = run('car', .3, () => ({ s: 1 }), .5), fast = run('car', 2.2, () => ({ s: 1, f: 1 }), .3);
  assert.ok(slow.steerA > fast.steerA * 2, `${slow.steerA} vs ${fast.steerA}`);
  const back = run('car', 1.5, t => ({ s: t < .3 ? 1 : 0, f: 1 }), 1);
  assert.ok(Math.abs(back.steerA) < .02, JSON.stringify(back));
});
