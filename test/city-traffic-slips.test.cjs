'use strict';
// The traffic losing it on black ice and oil (city/traffic-slips.js): a lane car on a slick patch above 29 km/h,
// turning or braking, may come off its lane and slide on the tyre model; straight on and steady it mostly holds it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');

// a lane car at (100, 100) heading east at v near you, on ice if `ice`
function scene(v, ice = true) {
  const { ev } = loadCity();
  ev(`cars.length = 0; px = 100; py = 102; snowCover = ${ice ? 1 : 0}; me = null; mode = 'walk';
    var c = addCar({ type: 'car', x: 100, y: 100, hx: 1, hy: 0, body: BLUE }); c.v = ${v}; c.ex = c.x; c.ey = c.y;
    blackIceAt = () => ${ice};
    // a look now, then 0.3 s on: turning at w rad/s, slowing at b units/s^2
    var slipLookAt = (w, b, r) => { stepTrafficSlips(0.02, () => r); T += 0.3; const a = w * 0.3; c.hx = Math.cos(a); c.hy = Math.sin(a); c.v -= b * 0.3; return stepTrafficSlips(0.02, () => r); }`);
  return ev;
}

test('straight on at a steady speed: it mostly holds it', () => {
  const ev = scene(1.2);
  assert.equal(ev('slipLookAt(0, 0, 0.2)'), 0);
  assert.equal(ev('!!c.loose'), false);
  const ev2 = scene(1.2);
  assert.equal(ev2('slipLookAt(0, 0, 0.01)'), 1, 'now and then');
});

test('turning or braking on it: it loses the back end, twitching the way it was turning, and slides', () => {
  let ev = scene(1.2);
  assert.equal(ev('slipLookAt(0.9, 0, 0.3)'), 1);
  assert.equal(ev('c.loose'), true);
  assert.ok(ev('c.yawV') > 0.5, `the way it was turning: ${ev('c.yawV')}`);
  ev = scene(1.2);
  assert.equal(ev('slipLookAt(0, 1.2, 0.3)'), 1, 'braking');
});

test('slow, off the ice, or far from you: nothing', () => {
  assert.equal(scene(0.6)('slipLookAt(0.9, 0, 0)'), 0, 'too slow to lose it');
  assert.equal(scene(1.2, false)('slipLookAt(0.9, 0, 0)'), 0, 'no ice');
  const ev = scene(1.2);
  ev('px = 160');
  assert.equal(ev('slipLookAt(0.9, 0, 0)'), 0, 'too far off to matter');
});

test('in the wet: a hard stop or a corner at speed now and then, more on a soaked or snowy road; steady, never', () => {
  const wetScene = (v, w = 1) => { const ev = scene(v, false); ev(`wet = ${w}; rain = ${w}; blackIceAt = () => false`); return ev; };
  assert.equal(wetScene(1)('trafficWetSlip(100, 100).toFixed(2)'), '0.34');
  assert.equal(wetScene(1, 0)('trafficWetSlip(100, 100)'), 0, 'dry');
  assert.equal(wetScene(1)('slipLookAt(0, 0, 0)'), 0, 'steady in the rain: holds it');
  assert.equal(wetScene(1)('slipLookAt(0, 3.3, 0.05)'), 1, 'a hard stop');
  assert.equal(wetScene(1)('slipLookAt(0, 3.3, 0.3)'), 0, 'mostly holds it even so');
  assert.equal(wetScene(1)('slipLookAt(0, 1.5, 0)'), 0, 'ordinary braking: fine');
  assert.equal(wetScene(1)('slipLookAt(5, 0, 0.05)'), 1, 'round a corner');
  assert.equal(wetScene(1)('slipLookAt(5, 0, 0.1)'), 0);
  assert.equal(wetScene(0.7)('slipLookAt(5, 0, 0)'), 0, 'too slow');
  const stop = wetScene(1); stop('slipLookAt(0, 3.3, 0.05)');
  assert.ok(stop('c.v') > 0.8, `locked up, not stopped: still sliding on at ${stop('c.v')}`);
});
