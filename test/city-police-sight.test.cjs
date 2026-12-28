'use strict';
// ASCII City: wanted, and police who can see you taking a moment to be sure it's you; and the arrows for who's looking
// (city/police-sight.js), run headless in a vm.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');

// wanted, on a street corner with nobody about, and officers (dx, dy) from you who stand where they're put
function street(at, more = '') {
  const { ev } = loadCity();
  ev(`mode = 'walk'; px = 41; py = 73; people.length = cars.length = footCops.length = 0; callUnits = () => {}; chaseStep = () => {};
    Object.assign(wanted, { stars: 1, onScene: true, lastX: px, lastY: py, searchX: px, searchY: py });
    var put = (dx, dy) => { const c = { x: worldCoord(px + dx), y: worldCoord(py + dy), chase: true, ph: 0 }; footCops.push(c); return c; };
    var step = (secs, dt = .05) => { for (let t = 0; t < secs - 1e-9; t += dt) { T += dt; stepCrime(dt); } };
    var wall = up => { for (let y = 66; y < 80; y++) map[idx(42, y)] = up ? 3 : 0; };
    for (const [x, y] of ${JSON.stringify(at)}) put(x, y); ${more}`);
  return s => JSON.parse(ev(`JSON.stringify((() => { ${s} })())`));
}
const until = `const until = () => { let t = 0; while (!wanted.seen && t < 9) { step(.05); t += .05; } return t; };`;

test('how long they take to be sure of you goes by how far off they are: well under a second up close, over two far down the street', () => {
  const t = [.5, 3, 6, 12.5].map(d => street([[d, 0]])(`${until} return until();`));
  for (let k = 1; k < t.length; k++) assert.ok(t[k] > t[k - 1] + .2, `further, longer: ${t}`);
  assert.ok(t[0] < .5 && t[1] > .5 && t[1] < 1.1 && t[3] > 2 && t[3] < 2.7, `${t}`);
});

test('out of sight before they are sure, and nobody has you; back soon after, and it takes less', () => {
  const r = street([[8, 0]])(`${until} const first = until(); forgetYou(); wanted.seen = false; const o = { first };
    step(first * .6); o.mid = [wanted.seen, footCops[0].spot]; wall(true); step(1); o.hid = [wanted.seen, footCops[0].spot]; wall(false); o.again = until(); wall(true); step(6); o.gone = footCops[0].spot; return o;`);
  assert.equal(r.mid[0], false); assert.ok(r.mid[1] > .4 && r.mid[1] < .8, JSON.stringify(r));
  assert.equal(r.hid[0], false); assert.ok(r.hid[1] < r.mid[1] && r.hid[1] > 0);
  assert.ok(r.again < r.first, JSON.stringify(r)); assert.equal(r.gone, 0, 'and in the end they forget');
});

test('the clock on losing them waits while one is making up his mind, and he does not shoot or shout till he has', () => {
  const r = street([[9, 0]])(`wanted.hideT = 3; wanted.fired = true; wanted.killed = true; wanted.stars = 4; step(1); copsShoot(.05);
    const o = { hide: wanted.hideT, eyed: wanted.eyed, aim: !!footCops[0].fireT }; step(2); footCops[0].x = px + 2; copsShoot(.05); return { ...o, seen: wanted.seen, then: wanted.hideT, aims: !!footCops[0].fireT };`);
  assert.deepEqual(r, { hide: 3, eyed: true, aim: false, seen: true, then: 0, aims: true });
});

test('done in front of one, he has you there and then', () => {
  const r = street([[10, 0]])(`clearWanted(); const by = crime('hit'); step(.05); return [by, wanted.seen, footCops[0].spot];`);
  assert.deepEqual(r, ['cop', true, 1]);
});

test('a patrol car that happens by looks too, and comes after you once it is sure; one at a roadblock has nobody in it', () => {
  const r = street([], `for (const [x, more] of [[4, {}], [-4, { roadblock: true }]]) cars.push({ id: 900 + x, x: px + x, y: py, ex: px + x, ey: py, hx: 1, hy: 0, v: 0, kind: 'police', patrol: true, ...more });`)(`step(.3);
    const early = [wanted.seen, !!cars[0].pursuit]; step(1.2); return { early, late: [wanted.seen, !!cars[0].pursuit], block: [cars[1].spot || 0, !!cars[1].pursuit] };`);
  assert.deepEqual(r, { early: [false, false], late: [true, true], block: [0, false] });
});

test('firecrackers: they look the other way, for longer than it took them the first time', () => {
  const r = street([[3, 0]])(`${until} const first = until(); inv.length = 0; inv.push({ id: 'firecrackers', uses: 3 }); held = 0; useHeld({}); const seen = wanted.seen, spot = footCops[0].spot; return { first, seen, spot, again: until() };`);
  assert.equal(r.seen, false); assert.ok(r.spot < 0 && r.again > r.first * 1.5, JSON.stringify(r));
});

test('the arrows: one for each of the police, pointing at them; one between a few standing together', () => {
  const show = `return sightArrows.map(s => ({ an: s.an, n: s.who.size, spot: s.spot })).sort((p, q) => p.an - q.an);`;
  const two = street([[4, 0], [0, 4]])(`step(.3); ${show}`);
  assert.deepEqual(two.map(s => s.n), [1, 1]); assert.ok(Math.abs(two[0].an) < .01 && Math.abs(two[1].an - Math.PI / 2) < .01, JSON.stringify(two));
  const bunch = street([[4, 0], [4.3, .7], [3.8, -.6], [-4, 0]])(`step(.3); ${show}`);
  assert.deepEqual(bunch.map(s => s.n).sort(), [1, 3], JSON.stringify(bunch));
  const sides = street([[.5, 0], [-.5, 0]])(`step(.3); ${show}`);
  assert.equal(sides.length, 2, 'near each other, but either side of you');
  const line = street([[3, 0], [9, .3]])(`step(.3); ${show}`);
  assert.equal(line.length, 1, 'one behind the other: they would be on top of each other');
});

test('an arrow is as full as the surest of them is, and there is none for police who cannot see you or when nobody is after you', () => {
  const r = street([[4, 0], [4.8, .4]])(`${until} step(.4); const fill = sightArrows[0].spot, most = Math.max(...footCops.map(c => c.spot)); until(); step(.05); const red = [sightArrows.length, sightArrows[0].spot, sightArrows[0].hitT > 0];
    wall(true); step(.6); const hid = sightArrows.length; wall(false); step(.2); const back = sightArrows.length; clearWanted(); step(.05); return { fill, most, red, hid, back, over: sightArrows.length };`);
  assert.ok(r.fill > .2 && r.fill < 1 && r.fill === r.most, JSON.stringify(r));
  assert.deepEqual([r.red, r.hid, r.back, r.over], [[1, 1, true], 0, 1, 0]);
});

test('two walking up to each other and apart: the arrows join once and part once, and none of them jumps', () => {
  const r = street([[5, 0], [5, 3]], 'for (let y = 70; y < 80; y++) for (let x = 40; x < 50; x++) map[idx(x, y)] = 0;')(`let n = [], jump = 0, was = new Map(); step(.5);
    for (let k = 0; k < 400; k++) { footCops[1].y = py + 1.35 + Math.cos(k / 400 * Math.PI * 2) * 1.35 + Math.sin(k * 1.7) * .1; step(.05); if (n.at(-1) !== sightArrows.length) n.push(sightArrows.length);
      for (const s of sightArrows) { if (was.has(s)) jump = Math.max(jump, angleOff(s.an, was.get(s))); was.set(s, s.an); } } return { n, jump };`);
  assert.deepEqual(r.n, [2, 1, 2]); assert.ok(r.jump < .2, `${r.jump}`);
});
