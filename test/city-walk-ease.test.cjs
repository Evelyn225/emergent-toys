'use strict';
// Walking gets up to speed and stops over a tenth of a second (movement.js walkEase), not between two frames.
const test = require('node:test'), assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const { ev } = loadCity();
const run = (wx, wy, secs, fps = 60) => JSON.parse(ev(`(() => { const o = []; for (let k = 0; k < Math.round(${secs} * ${fps}); k++) { T += 1 / ${fps}; walkEase(${wx}, ${wy}, 1 / ${fps}); body.walkT = T; body.walkMode = mode; o.push([body.mx, body.my]); } return JSON.stringify(o); })()`));
const reset = () => ev("mode = 'walk'; T = 100; body.mx = body.my = 0; body.walkT = -9; body.walkTop = 0");

test('up to speed in a tenth of a second, and stopped dead in another, at any frame rate', () => {
  for (const fps of [30, 60, 144]) {
    reset();
    const go = run(0.5, 0, 0.2, fps), halfway = go[Math.round(0.05 * fps) - 1][0];
    assert.ok(go[0][0] > 0 && go[0][0] < 0.5, `${fps}: moving on the first frame, not at full speed`);
    assert.ok(halfway > 0.15 && halfway < 0.4, `${fps}: ${halfway}`);
    assert.equal(go.at(-1)[0], 0.5);
    const stop = run(0, 0, 0.2, fps);
    assert.ok(stop[0][0] > 0); assert.deepEqual(stop.at(-1), [0, 0]);
    assert.deepEqual(stop[Math.ceil(0.1 * fps)], [0, 0], `${fps}: no sliding on`);
  }
});
test('velocity left over from before you were on your feet, or from indoors, is dropped', () => {
  reset(); run(0.5, 0, 0.2);
  ev('T += 5'); assert.deepEqual(run(0, 0, 1 / 60)[0], [0, 0], 'five seconds in a car, say');
  run(0.5, 0, 0.2); ev("mode = 'room'"); assert.deepEqual(run(0, 0, 1 / 60)[0], [0, 0], 'through a door');
  ev("mode = 'walk'");
});
