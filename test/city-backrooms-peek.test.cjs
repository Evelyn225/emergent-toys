'use strict';
// The one looking at pkYou in the backrooms (city/backrooms-peek.js): where it can be, and when it isn't there any more.
const test = require('node:test'), assert = require('node:assert/strict'), { loadCity } = require('./helpers/load-city.cjs');
const { ev } = loadCity();
const j = s => JSON.parse(ev(`JSON.stringify(${s})`));
ev(`var pkG = Array.from({ length: 30 }, (_, y) => Array.from({ length: 30 }, (_, x) => x === 0 || y === 0 || x === 29 || y === 29 || x % 6 === 0 && y % 6 < 2 && x > 6 ? '#' : '.').join(''));
  var pkStand = (x, y) => [-0.27, 0.27].every(u => [-0.27, 0.27].every(v => !peekWall(pkG, x + u, y + v)));
  var pkRnd = (seed => () => (seed = seed * 16807 % 2147483647) / 2147483647)(7), pkYou = { x: 3.5, y: 9.5 }, pkLook = true;
  var pkW = () => ({ grid: pkG, you: pkYou, heading: 0, stand: pkStand, onScreen: () => pkLook });
  var pkP, pkBegin = () => { pkYou = { x: 3.5, y: 9.5 }; pkLook = true; pkP = peekNew(pkRnd); pkP.wait = 0; for (let k = 0; k < 500 && !pkP.at; k++) peekStep(pkP, 0.03, pkW(), pkRnd); return !!pkP.at; };
  var pkRun = (s, each) => { const out = []; for (let t = 0; t < s; t += 0.03) { each && each(); const e = peekStep(pkP, 0.03, pkW(), pkRnd); if (e) out.push(e); } return out; };`);

test('a clear line, and a wall in the way', () => {
  assert.deepEqual(j(`[peekClear(pkG, 3.5, 9.5, 20.5, 9.5), peekClear(pkG, 3.5, 6.5, 20.5, 6.5), peekClear(pkG, 3.5, 9.5, 3.5, 9.5), peekClear(pkG, 20.5, 9.5, 3.5, 9.5), peekClear(pkG, 3.5, 9.5, 40, 9.5)]`), [true, false, true, true, false]);
});
test('it always starts completely out of sight, far off, and only its head and near side come out', () => {
  const r = j(`(() => { const bad = []; let far = 99; for (let n = 0; n < 60; n++) { if (!pkBegin()) { bad.push('nowhere'); continue; } const f = pkP.at, d = Math.hypot(f.x - pkYou.x, f.y - pkYou.y); far = Math.min(far, d);
    if (!peekHidden(peekShows(pkG, pkYou, f.x, f.y, f.side))) bad.push('in the open'); pkRun(5); const s = pkP.at && peekShows(pkG, pkYou, pkP.at.x, pkP.at.y, pkP.at.side); if (!s || s.head < 1 || !s.any || s.tail) bad.push(s); } return { bad, far }; })()`);
  assert.deepEqual(r.bad, []); assert.ok(r.far >= 11.9, String(r.far));
});
test('it stays while pkYou look at it, and is gone the moment pkYou look away; it does not come straight back', () => {
  assert.deepEqual(j(`(pkBegin(), pkRun(4))`), ['seen']); assert.deepEqual(j(`[pkRun(30), !!pkP.at]`), [[], true], 'however long');
  assert.deepEqual(j(`(pkLook = false, [pkRun(0.06), !!pkP.at])`), [[], true], 'not for a flicker'); assert.deepEqual(j(`[pkRun(0.12), pkP.at, pkP.wait >= PEEK.again[0] - 1]`), [['gone'], null, true]);
  assert.deepEqual(j(`(pkLook = true, [pkRun(20), pkP.at])`), [[], null]);
});
test('never looked at, it gives up quietly and tries again soon', () => {
  assert.deepEqual(j(`(pkBegin(), pkLook = false, [pkRun(20).length, pkP.at, pkP.wait < PEEK.soon[1], pkP.seen])`), [0, null, true, 0]);
});
test('it keeps to its edge as you move about, and goes back in if you come close', () => {
  const r = j(`(() => { const out = { tail: 0, moved: 0, kept: 0, gone: 0, near: 99, popped: 0 }; for (let n = 0; n < 30; n++) { if (!pkBegin()) continue; pkRun(4); if (!pkP.at) continue;
    pkRun(3, () => { pkYou.y += 0.012; out.moved++; if (pkP.at && peekShows(pkG, pkYou, pkP.at.x, pkP.at.y, pkP.at.side).tail) out.tail++; }); if (pkP.at) out.kept++; else continue;
    let last = null; for (let k = 0; k < 900 && pkP.at; k++) { const f = pkP.at, X = f.x - pkYou.x, Y = f.y - pkYou.y, d = Math.hypot(X, Y); last = peekShows(pkG, pkYou, f.x, f.y, f.side); out.near = Math.min(out.near, d); const nx = pkYou.x + X / d * 0.07, ny = pkYou.y + Y / d * 0.07; if (pkStand(nx, ny)) pkYou = { x: nx, y: ny }; else { out.kept--; break; } if (peekStep(pkP, 0.03, pkW(), pkRnd) === 'gone' && last.head === 1 && !pkP.dark && last.any) out.popped++; }
    if (!pkP.at) out.gone++; } return out; })()`);
  assert.ok(r.kept > 5 && r.gone === r.kept, JSON.stringify(r)); assert.ok(r.near > 3, JSON.stringify(r)); assert.equal(r.popped, 0, 'never vanishes while its face is in view'); assert.ok(r.tail < r.moved * .05, JSON.stringify(r));
});
test('the next one is nearer, but never near', () => {
  assert.deepEqual(j(`[0, 1, 2, 9].map(seen => peekNear({ seen }))`), [12, 10, 8, 8]);
});
test('cornered, it does not vanish in front of you: the lights go first', () => {
  assert.deepEqual(j(`(() => { pkBegin(); pkRun(4); pkP.at.going = true; const w = { ...pkW(), stand: () => false }, out = []; for (let k = 0; k < 60; k++) { const e = peekStep(pkP, 0.03, w, pkRnd); if (e) out.push(e); } return [out, pkP.at, pkP.dark]; })()`), [['dark', 'gone'], null, 0]);
});
