'use strict';
// The lift as a machine (city/lift.js): it comes when it's called, goes where it's sent, and never moves with its doors open.
const test = require('node:test'), assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const { ev } = loadCity();
const run = (setup, secs, held = false) => JSON.parse(ev(`JSON.stringify((() => { ${setup}
  const seen = []; let openMoving = false, t = 0;
  for (; t < ${secs}; t += 1 / 30) { const p = c.pos, w = liftStep(c, 1 / 30, ${held}); if (w) seen.push([w, +t.toFixed(2)]); if (c.pos !== p && c.open > 0) openMoving = true; }
  return { c, seen, openMoving }; })())`));

test('floors are 3.3m, the ground is L and the roof R', () => {
  assert.equal(ev('liftFloors(1.4)'), 4); assert.equal(ev('liftFloors(13)'), 39); assert.equal(ev('liftFloors(0.3)'), 2);
  assert.deepEqual(JSON.parse(ev('JSON.stringify([0,1,3,4].map(k=>liftLabel(k,4)))')), ['L', '2', '4', 'R']);
});
test('called from the top of the tallest building it still comes within a few seconds, and opens', () => {
  const r = run('const c = liftNew(39, 39); liftSend(c, 0, true);', 5.2);
  assert.deepEqual(r.seen.map(s => s[0]), ['leave', 'arrive', 'open']); assert.equal(r.c.pos, 0); assert.equal(r.c.open, 1); assert.equal(r.openMoving, false);
});
test('a ride shuts the doors, goes, and opens them; longer for more floors, up to the limit', () => {
  const r = run('const c = liftNew(4, 0); c.open = 1; c.st = "open"; liftSend(c, 4);', 6, true);
  assert.deepEqual(r.seen.map(s => s[0]), ['leave', 'arrive', 'open']); assert.equal(r.c.pos, 4); assert.equal(r.openMoving, false);
  assert.equal(ev('liftRide(4)'), 3.5); assert.ok(ev('liftRide(12)') > ev('liftRide(4)')); assert.equal(ev('liftRide(39)'), 9);
});
test('the doors shut on their own, wait for somebody in the doorway, and open again for them', () => {
  assert.equal(run('const c = liftNew(4, 0); liftSend(c, 0);', 9).c.st, 'idle');
  assert.equal(run('const c = liftNew(4, 0); liftSend(c, 0);', 20, true).c.st, 'open');
  assert.equal(run('const c = liftNew(4, 0); c.open = 0.5; c.st = "closing";', 2, true).c.st, 'open');
});
test('it takes no orders on the way', () => {
  assert.equal(ev('(() => { const c = liftNew(9, 0); liftSend(c, 9); liftStep(c, .1); liftStep(c, .1); return c.st + liftSend(c, 3) + c.dest; })()'), 'movingfalse9');
});
test('looking in through the doors meets the back, a side, the floor or the ceiling, whichever is nearest', () => {
  const look = (...a) => JSON.parse(ev(`JSON.stringify(liftLook(${a.join(',')}, 1, 2, 2.5))`));
  assert.equal(look(0, 1.5, 0, 0).face, 'back'); assert.equal(look(0, 1.5, 0, 0).t, 2);
  assert.equal(look(0.5, 1.5, 1, 0).face, 'right'); assert.equal(look(0.5, 1.5, 1, 0).t, 0.5); assert.equal(look(-0.5, 1.5, -1, 0).face, 'left');
  assert.equal(look(0, 0.5, 0, -1).face, 'floor'); assert.equal(look(0, 2, 0, 1).face, 'ceil');
});
