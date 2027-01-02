'use strict';
// Dream Slope: the run has to thread the lattice, stay rideable for ever, and be deployed with everything it loads.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'dream-slope');
const load = f => import(pathToFileURL(path.join(DIR, f)).href);

test('the run never goes through a beam', async () => {
  const { height, centre, CELL, BEAM } = await load('path.js');
  for (let t = 0; t < 60000; t += 4) {
    const near = Math.abs(t - Math.round(t / CELL) * CELL); if (near > BEAM / 2 + 25) continue; // only under or over a crossing beam
    const y = height(centre(t), t), up = Math.ceil(y / CELL) * CELL - BEAM / 2 - y;
    assert.ok(up > 42, `at ${t} m the beam overhead is only ${up.toFixed(1)} m up, and the roofs over the run hang about 35 m`);
  }
});

test('the run is always downhill enough to ride, and never too steep', async () => {
  const { height, centre, kicker } = await load('path.js'), snow = t => height(centre(t), t) - kicker(t);
  for (let t = 60; t < 60000; t += 30) { const drop = snow(t) - snow(t + 60); assert.ok(drop > 2 && drop < 32, `${drop.toFixed(1)} m over 60 m at ${t}`); }
});

test('every length of beam has a cheaper version for each step further away', async () => {
  const { segment } = await load('city.js');
  for (const w of [0, 1, 2]) for (const kind of ['h', 'v']) {
    for (const v of [0, 1, 2, 3]) { const n = (kind === 'h' ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4]).map(l => { const g = segment(w, kind, v, l); assert.ok(!g.attributes.position.array.some(Number.isNaN)); return g.index.count; });
    for (let i = 1; i < n.length; i++) assert.ok(n[i] < n[i - 1], `town ${w}${kind}${v}: ${n}`); }
  }
});

// ride for a while with something at the controls, at the rate the page does it
async function ride(seed, seconds, hands) {
  const [{ Ride }, path] = [await load('ride.js'), await load('path.js')]; path.reseed(seed);
  const S = new Ride(96), input = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, seen = { land: [], top: 0, sum: 0, up: 0, n: 0 };
  S.on = (what, o) => { if (what === 'land') seen.land.push(o); else seen[what] = (seen[what] || 0) + 1; };
  for (let i = 0; i < seconds * 90; i++) {
    const held = input.jump; Object.assign(input, { u: 0, d: 0, axis: 0, jump: 0, boost: 0 }, hands?.(S, i / 90, path)); if (held && !input.jump && !S.air) input.pop = 1;
    S.step(1 / 90, input, { auto: !hands }); assert.ok([S.x, S.y, S.t, S.v, S.vy].every(Number.isFinite)); seen.sum += S.v; seen.n++; seen.top = Math.max(seen.top, S.v); if (!S.way && Math.abs(S.x - path.centre(S.t)) < 30) seen.up = Math.max(seen.up, S.y - path.height(S.x, S.t)); /* a slide goes out over the drop, and so can you */
  }
  path.reseed(0); return { S, seen, mean: seen.sum / seen.n };
}
const steer = (S, path, off = 0) => { const far = S.v * .7; return Math.max(-1, Math.min(1, (Math.atan((path.centre(S.t + far) + off - S.x) / far) - S.th) * 4)); }, home = steer;

test('riding keeps its speed, whether you steer or not', async () => {
  const weaving = [];
  for (const seed of [0, 5, 77, 1, 2, 3]) {
    const calm = await ride(seed, 60), free = await ride(seed, 60, () => ({})), weave = await ride(seed, 60, (S, c) => ({ axis: Math.sin(c * 1.6) * .9 }));
    assert.ok(calm.mean > 18 && calm.mean < 28, `on its own ${calm.mean}`); assert.ok(free.mean > 22, `hands off ${free.mean}`); assert.ok(weave.mean > 14, `weaving ${weave.mean}`); weaving.push(weave.mean); // blind, so where it goes and what it hits is luck: one run says little
    assert.ok(!calm.seen.fall && !calm.seen.bump, 'stays on the run by itself');
  }
  const usual = weaving.reduce((a, b) => a + b) / weaving.length; assert.ok(usual > 20, `weaving, on average ${usual}`);
});

test('you can ride anywhere on the mountain and nothing steers you back or resets you', async () => {
  for (const seed of [0, 5, 77]) for (const way of [-1, 1]) {
    let far = 0; const { seen } = await ride(seed, 90, (S, c, path) => { far = Math.max(far, way * (S.x - path.centre(S.t))); return { axis: Math.max(-1, Math.min(1, (way - S.th) * 3)) }; });
    assert.ok(far > 60, `only ${far.toFixed()} m out`); assert.ok(!seen.wake, 'never put back'); assert.ok(!seen.fall || seen.exit >= seen.fall - 1, 'off the side is just the way to the next stretch');
  }
  const { Ride } = await load('ride.js'), { centre, height } = await load('path.js'), idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  for (const side of [-120, -20, 20, 120]) { const S = new Ride(400); S.x = centre(400) + side; S.y = height(S.x, 400); S.th = S.dir = 0; for (let i = 0; i < 90; i++) S.step(1 / 90, { ...idle }); assert.ok(Math.abs(S.th) < .001, 'hands off, it holds its line'); }
});

test('air tricks are pushed, never yanked, even from a key', async () => {
  const { Ride } = await load('ride.js'), { height } = await load('path.js'), idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  for (const [key, what] of [['r', 'spin'], ['u', 'flip']]) for (let hold = .1; hold < 1.6; hold += .1) {
    const S = new Ride(300); let land, was = 0, most = 0; S.on = (k, o) => { if (k === 'land') land = o; }; S.v = 22; S.y = height(S.x, 300); S.vy = 9; S.leave(1);
    for (let t = 0; S.air && t < 4; t += 1 / 90) { const q = S[what]; S.step(1 / 90, { ...idle, [key]: t > .05 && t < hold ? 1 : 0 }); if (!S.air) break; const w = (S[what] - q) * 90; most = Math.max(most, Math.abs(w - was) * 90); was = w; }
    assert.ok(land && !land.bad, `${what} ${hold.toFixed(1)} lands`); assert.ok(most < 170, `${what} ${hold.toFixed(1)}: ${most.toFixed()} rad/s2`);
  }
});

test('every place has its own shape, clear of the run, and they run into each other', async () => {
  const { Lattice } = await load('lattice.js'), { BIOMES, CELL, SLOPE, ZONE, centre, height, zoneOf, placeAt, becoming } = await load('path.js'), { MOODS } = await load('sky.js');
  assert.equal(MOODS.length, BIOMES.length); assert.deepEqual(BIOMES.map((_, i) => zoneOf(i)).sort(), [0, 1, 2, 3, 4, 5]);
  for (let z = 0; z < 7; z++) { assert.equal(placeAt(z * ZONE + 100, 0), zoneOf(z)); assert.equal(placeAt(z * ZONE - 1, .999), zoneOf(z)); assert.ok(z === 0 || becoming(z * ZONE - 500) > .2 && becoming(z * ZONE - 500) < .9); }
  const L = new Lattice(null);
  for (let k = 0; k < 24; k++) { let all = 0; for (let i = -1; i < 2; i++) for (let q = -2; q < 3; q++) {
    const j = Math.floor((72 - SLOPE * (k + .5) * CELL) / CELL) + q, l = L.cell(i, j, k).list; all += l.length; assert.ok(l.length < 1500, `${k}: ${l.length} pieces`);
    for (const b of l) { assert.ok(!b.e.some(Number.isNaN)); const t = k * CELL - b.z, y = j * CELL + b.y - height(centre(t), t), x = Math.abs(i * CELL + b.x - centre(t)); assert.ok(y < 0 || y > 40 + 40 * b.s || x > 20 + 40 * b.s, `${BIOMES[zoneOf(k >> 2)].form} at ${t | 0}: ${x | 0} m across and ${y | 0} m up`); }
  } assert.ok(all > 800, `${k}: only ${all} pieces round the run`); }
});

test('a day goes round without a jump, and the light changes hands in the dark', async () => {
  const { sky, MOODS, DAYLONG } = await load('sky.js'); let was = sky(0), dark = 0, eve = 0, morn = 0; const N = 2400;
  for (let i = 1; i <= N; i++) { const h = i / N * 24, k = sky(h % 24); assert.ok(k.sunny * k.moony === 0, `sun and moon at once at ${h}`); assert.ok(Math.abs(k.day + k.dusk + k.night - 1) < 1e-6); for (const q of ['day', 'dusk', 'night', 'sunny', 'moony']) assert.ok(Math.abs(k[q] - was[q]) < .03, `${q} jumps at ${h}`); if (k.sunny) assert.ok(k.sun.y > .1); if (k.sunny && was.sunny) assert.ok(k.sun.angleTo(was.sun) < .03, `the sun jumps at ${h}`); if (k.night > .02 && was.night > .02) assert.ok(k.moon.angleTo(was.moon) < .04, `the moon jumps at ${h}`); dark += k.night > .5; if (k.dusk > .5 && k.sunny > .05) h > 12 ? eve++ : morn++; assert.ok(Math.abs(k.ember - was.ember) < .03, `redder all at once at ${h}`); was = k; }
  assert.ok(eve / N * DAYLONG > 50, `only ${eve / N * DAYLONG} s of sunset`); assert.ok(morn < eve / 2, 'the evening is the long one');
  assert.ok(dark / N > .33 && dark / N < .5, `${dark / N} of it is night`); assert.ok(sky(9.6).day > .9 && DAYLONG >= 240); for (const m of MOODS) for (const q of ['day', 'dusk', 'night']) assert.equal(m[q].length, 3);
});

test('riding through a door brings you out of another one, still moving', async () => {
  const { Ride } = await load('ride.js'), { height } = await load('path.js'), idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  const go = side => { const S = new Ride(400), o = { kind: 'door', x: S.x + side, t: 412, s: 1.55, ry: 0 }, there = { x: 200, t: 9000 }, seen = []; o.y = height(o.x, o.t); S.th = S.dir = 0; S.v = 20; S.other = () => there; S.on = k => seen.push(k); for (let i = 0; i < 90; i++) S.step(1 / 90, { ...idle }, { hits: [], arches: [o] }); return { S, seen }; };
  const a = go(0); assert.ok(a.seen.includes('door') && a.seen.includes('exit') && a.S.t > 9000 && a.S.v > 12, `${a.seen} ${a.S.t} ${a.S.v}`); const b = go(3); assert.ok(!b.seen.includes('door') && b.S.t < 500, 'past it is just past it');
});

test('a jump along the path comes down near it, and a jump away from it goes where you sent it', async () => {
  const { Ride } = await load('ride.js'), { centre, heading } = await load('path.js'), idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  const go = (t, turn, keep) => { const S = new Ride(t); S.v = 26; S.th = S.dir = heading(t) + turn; S.vy = 9; S.leave(1); if (!keep) S.keep = false; for (let i = 0; i < 400 && S.air; i++) S.step(1 / 90, { ...idle }); return { S, off: Math.abs(S.x - centre(S.t)) }; };
  let on = 0, not = 0; for (let t = 300; t < 2300; t += 100) { on += go(t, 0, true).off / 20; not += go(t, 0, false).off / 20; assert.equal(go(t, .6, true).S.keep, false, 'left alone'); } assert.ok(on < not * .6, `${on.toFixed(1)} m off with it, ${not.toFixed(1)} without`);
});

test('a spin starts when you ask for it, and holding jump gets you down low at once', async () => {
  const { Ride } = await load('ride.js'), idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, S = new Ride(300); S.air = .5; S.y += 20; S.vy = 6;
  for (let i = 0; i < 14; i++) S.step(1 / 90, { ...idle, r: 1 }); assert.ok(S.spinV < -3.5, `${S.spinV} after .15 s`);
  const G = new Ride(300), was = G.crouch; for (let i = 0; i < 9; i++) G.step(1 / 90, { ...idle, jump: 1 }); assert.ok(G.crouch - was > .3, `down ${G.crouch - was} in .1 s`);
});

test('jumps hang, tricks score and fill the boost, and nothing is thrown into orbit', async () => {
  let round = false;
  for (const seed of [0, 5, 77]) {
    const { S, seen } = await ride(seed, 60, (S, c, path) => S.air > .1 ? { axis: S.air < 1.2 && (S.vy > -1 || S.y - path.height(S.x, S.t) > 6) ? 1 : 0, jump: S.air > 1 ? 1 : 0 } : { axis: home(S, path), jump: path.kicker(S.t + .5) > 0 ? 1 : 0 });
    const airs = seen.land.map(o => o.air); assert.ok(airs.filter(a => a > 1.6).length >= 3, `airs ${airs.map(a => a.toFixed(1))}`); round ||= seen.land.some(o => o.half >= 2); assert.ok(S.score > 1500, `score ${S.score}`); assert.ok(seen.up < 45, `${seen.up} m up`);
    assert.ok(seen.land.filter(o => o.bad).length <= 1, 'landings straighten themselves');
  }
  assert.ok(round, 'a full turn, on one of them');
});

test('flips land, and rails can be caught from the air', async () => {
  const flips = await ride(0, 60, (S, c, path) => S.air > .1 ? { u: S.air > .15 && S.air < .9 ? 1 : 0 } : { axis: home(S, path), jump: path.kicker(S.t + .5) > 0 ? 1 : 0 }); assert.ok(flips.seen.land.some(o => o.over >= 1), 'a flip');
  const rails = await ride(0, 90, (S, c, path) => { const r = path.rail(S.t + S.v * 1.6); return { axis: S.air ? 0 : steer(S, path, r ? r.off : 0), jump: !S.air && path.rail(S.t + 14) && !path.rail(S.t + 9) ? 1 : 0 }; }); assert.ok(rails.seen.grind >= 2, `${rails.seen.grind} rails`);
});

test('you land the way you were pointing, and stay that way until you say', async () => {
  const { Ride } = await load('ride.js'), { height } = await load('path.js'), go = (S, n, input = {}, opt = {}) => { for (let i = 0; i < n; i++) S.step(1 / 90, { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0, ...input }, opt); };
  const drop = spin => { const S = new Ride(300); S.v = 20; S.y = height(S.x, S.t) + .02; S.air = 1; S.vy = -7; S.spin = spin; go(S, 2); assert.equal(S.air, 0, 'landed'); return S; };
  let S = drop(Math.PI); go(S, 120); assert.ok(Math.abs(Math.abs(S.spun) - Math.PI) < .02, 'a 180 leaves you riding backwards'); assert.ok(S.v > 10, 'and still going');
  go(S, 60, { d: 1 }); go(S, 60); assert.ok(Math.abs(Math.abs(S.spun) - Math.PI) < .02, 'the brakes alone leave you that way');
  S = drop(2 * Math.PI); go(S, 60); assert.ok(Math.abs(S.spun) < .01, 'a 360 leaves you as you were');
  const straight = drop(0), off = drop(-.7); go(straight, 20); go(off, 20); assert.ok(off.dir > straight.dir + .2, 'landing crooked carries you off that way');
  S = drop(Math.PI); go(S, 60, {}, { auto: true }); assert.ok(Math.abs(S.spun) < .1, 'on its own it always faces the way it is going');
});

test('hold the brakes and steer to turn round: chest first to the left, back first to the right, once a push, and smoothly', async () => {
  const { Ride, BRAKE } = await load('ride.js'), { heading } = await load('path.js'), idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, near = (a, b) => Math.abs(Math.cos(a) - Math.cos(b)) < .01;
  const ride = (back = 0, v = 22) => { const S = new Ride(300); S.v = v; if (back) S.face = S.spun = Math.PI; S.turns = 0; S.on = w => { if (w === 'revert') S.turns++; }; return S; }, board = S => S.spin + S.spun + S.twist;
  const go = (S, secs, input = {}, { mirror = false, fps = 90 } = {}) => { let fast = 0, eyes = 0, was = board(S), body = S.spun; const wrap = a => Math.abs(a - Math.round(a / 2 / Math.PI) * 2 * Math.PI) * fps; for (let i = 0; i < secs * fps; i++) { S.step(1 / fps, { ...idle, ...input }, { mirror }); fast = Math.max(fast, wrap(board(S) - was)); eyes = Math.max(eyes, wrap(S.spun - body)); was = board(S); body = S.spun; } return { fast, eyes }; };
  // straight on the brakes: across the hill on your heels, facing down it, and back the way you came. However long you hold them
  for (const back of [0, 1]) { const S = ride(back); go(S, .5, { d: 1 }); assert.ok(Math.sin(board(S)) > .9, 'facing down the hill'); go(S, 4, { d: 1 }); assert.equal(S.turns, 0); assert.ok(S.v < .1, 'stopped'); go(S, .6); assert.ok(near(board(S), back * Math.PI) && !!S.face === !!back, 'as you were'); }
  // left goes round chest first, right goes round with your back to the hill, from either stance, at any speed, by key, stick or phone
  for (const fps of [40, 90, 144]) for (const back of [0, 1]) for (const [push, chest] of [[{ l: 1 }, 1], [{ r: 1 }, -1], [{ axis: -.45 }, 1], [{ axis: .45 }, -1]]) for (const v of [.3, 9, 22, 40]) {
    const S = ride(back, v), name = `${back ? 'switch ' : ''}${JSON.stringify(push)} at ${v}, ${fps} fps`; const a = go(S, .3, { ...push, d: 1 }, { fps }); assert.equal(S.turns, 0, `${name}: a dab of the brakes in a turn is only that`); assert.ok(Math.sin(board(S)) * chest * (back ? -1 : 1) > .8, `${name}: on the edge that goes that way`);
    const b = go(S, .6, { ...push, d: 1 }, { fps }); assert.equal(S.turns, 1, name); assert.ok(!!S.face !== !!back); const c = go(S, 1.6, {}, { fps }), speed = S.v, off = S.dir - heading(S.t); for (let i = 0; i < 6 && S.air; i++) go(S, .5, {}, { fps }); if (S.score) continue; /* very fast, the ground can drop away */ assert.ok(near(board(S), back ? 0 : Math.PI) && near(S.spun, board(S)), `${name}: all the way round, and you with it`); assert.equal(S.score, 0, 'it is not a trick');
    for (const q of [a, b, c]) assert.ok(q.fast < 11 && q.eyes < 6.5, `${name}: board ${q.fast.toFixed(1)}, you ${q.eyes.toFixed(1)} rad/s`); assert.ok(v < 20 || speed > v * .6 && Math.abs(off) < .9, `${name}: still going, ${speed.toFixed(0)} m/s, ${off.toFixed(2)} off`);
  }
  // one push, one turn: it waits there on the brakes. Let go of the side and push again for another
  { const S = ride(); go(S, 5, { d: 1, l: 1 }); assert.equal(S.turns, 1); assert.ok(S.v < .1, 'it was braking all along'); go(S, .1, { d: 1 }); go(S, 1.2, { d: 1, r: 1 }); assert.equal(S.turns, 2); assert.equal(S.face, 0, 'and back the same way'); }
  // on your heels first and then the other way: through straight, without a snap
  { const S = ride(); go(S, .6, { d: 1 }); const q = go(S, 1.3, { d: 1, r: 1 }); assert.equal(S.turns, 1); assert.ok(q.fast < 10, `${q.fast.toFixed(1)} rad/s`); }
  // either way from wherever the board is, and about as quickly: from the brakes alone, from half way round the other way, and back again from nearly all the way round
  for (const back of [0, 1]) for (const [first, secs] of [[{}, .5], [{ l: 1 }, .3], [{ r: 1 }, .3], [{ l: 1 }, 1], [{ r: 1 }, 1]]) for (const key of ['l', 'r']) { if (first[key]) continue; const S = ride(back), name = `${back ? 'switch, ' : ''}${JSON.stringify(first)} for ${secs} s, then ${key}`; go(S, secs, { d: 1, ...first }); const had = S.turns, from = board(S); let c = 0, went = 0, was = from; for (; c < 1.5 && S.turns === had; c += 1 / 90) { S.step(1 / 90, { ...idle, d: 1, [key]: 1 }); const d = board(S) - was; went += d - Math.round(d / 2 / Math.PI) * 2 * Math.PI; was = board(S); }
    assert.ok(went * (key === 'l' ? 1 : -1) > .2, `${name}: swings that way, ${went.toFixed(2)}`); assert.ok(c < .6, `${name}: round in ${c.toFixed(2)} s`); const q = go(S, 1.6); assert.ok(near(board(S), S.face) && q.fast < 11, name); assert.equal(!!S.face, (back + S.turns) % 2 === 1, name); }
  // already leaning on your toes when you brake: those are what you brake on
  { const S = ride(); go(S, .4, { r: 1 }); go(S, .03, {}); go(S, .4, { d: 1 }); assert.ok(Math.sin(board(S)) < -.9); }
  // through your own eyes left is always round to the left, though riding backwards the line is steered from the other side
  { const S = ride(1); go(S, .8, { d: 1, l: 1 }, { mirror: true }); assert.equal(S.turns, 1); assert.equal(S.face, 0); go(S, 1.2, {}, { mirror: true }); assert.ok(near(board(S), 0)); }
  assert.ok(BRAKE.across < BRAKE.over && BRAKE.over < Math.PI - BRAKE.rest);
});

test('a turn on the brakes never becomes a trick, and what you do next is named for the way you now ride', async () => {
  const { Ride } = await load('ride.js'), { rail } = await load('path.js'), idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  for (const wait of [0, .1, .25, .6]) { const S = new Ride(300); let land = null; S.v = 24; S.on = (w, q) => { if (w === 'land') land ||= q; }; const go = (secs, input) => { for (let i = 0; i < secs * 90; i++) S.step(1 / 90, { ...idle, ...input }); };
    go(.75, { d: 1, l: 1 }); assert.ok(S.face); go(wait, {}); S.step(1 / 90, { ...idle, pop: 1 }); S.y += 2.5; assert.ok(S.air); const face = S.face; for (let i = 0; i < 400 && !land; i++) S.step(1 / 90, idle); // jumping off in the middle of it
    assert.ok(land && !land.bad && !land.half, `after ${wait} s: ${JSON.stringify(land)}`); assert.equal(Math.abs(S.face), Math.abs(face)); assert.ok(!/180|cab/.test(land.words.join(' ')), land.words.join(' ')); }
  { const S = new Ride(300); let land = null; S.v = 24; S.on = (w, q) => { if (w === 'land') land ||= q; }; for (let i = 0; i < 70; i++) S.step(1 / 90, { ...idle, d: 1, l: 1 }); for (let i = 0; i < 60; i++) S.step(1 / 90, idle); S.leave(0); S.y += 1; S.vy = 4; for (let i = 0; i < 400 && !land; i++) S.step(1 / 90, { ...idle, r: Math.abs(S.spin) < 1.6 ? 1 : 0 }); assert.match(land.words.join(' '), /half cab/); assert.equal(land.half, 1); assert.equal(S.face, 0, 'and that brings you back'); }
  // on a rail the brakes don't turn you
  let t = 400; while (!rail(t) || rail(t).tube || rail(t).wide) t += 5; const r = rail(t), { centre, railTop } = await load('path.js'), S = new Ride(r.from + 6); S.x = centre(S.t) + r.off; S.y = railTop(S.t, r); S.v = 20; S.grip(0); for (let i = 0; i < 20 && S.grind; i++) S.step(1 / 90, { ...idle, d: 1, l: i < 5 ? 1 : 0 }); assert.equal(S.face, 0); assert.equal(S.skew, 0);
});

test('running into things: they give way, it costs you speed and never your line', async () => {
  const { Ride, touching } = await load('ride.js'), { height, centre, heading } = await load('path.js');
  const run = (kind, side, s = 1, v = 24) => { const S = new Ride(300), t = 312, x = centre(300) + Math.tan(heading(300)) * 12 + side, o = { kind, x, t, y: height(x, t) - .2, s, ry: 0, rad: 1 }, free = new Ride(300), got = [], I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }; S.v = free.v = v; S.on = w => got.push(w); let bent = 0, slow = 99;
    for (let i = 0; i < 200; i++) { if (!got.length) S.th = S.dir = free.th = free.dir = heading(300); S.step(1 / 90, { ...I }, { hits: [o] }); free.step(1 / 90, { ...I }); assert.ok([S.x, S.t, S.y, S.v].every(Number.isFinite)); if (o.gone || !got.length) bent = Math.max(bent, Math.abs(S.dir - free.dir), Math.abs(S.jolt)); slow = Math.min(slow, S.v); } return { S, o, got, bent, slow }; };
  for (const [kind, most] of [['pine', 13], ['rock', 13], ['gate', 11], ['vending', 16], ['phone', 16], ['lamp', 19], ['neon2', 19], ['who1', 21], ['chair', 23]]) { const r = run(kind, .02); assert.ok(r.o.gone && r.got.filter(w => w === 'smash').length === 1, `${kind}: ${r.got}`); assert.ok(r.bent < .03, `${kind} turned you ${r.bent.toFixed(2)}`); assert.ok(r.slow < most && r.slow > 8, `${kind}: down to ${r.slow.toFixed(1)}`); assert.ok(!r.got.some(w => /free|fall|bump/.test(w))); }
  const clip = run('rock', 1.95, 2), miss = run('pine', 1.2); assert.ok(clip.o.gone && clip.slow > 14, `a corner of it costs less: ${clip.slow}`); assert.deepEqual(miss.got, ['near'], 'past it with a hand to spare, and nothing else happens'); assert.ok(run('pine', .02, 1, 9).slow >= 6, 'and you are never stopped dead');
  for (const side of [-3, -1.5, .02, 1.5, 3]) { const S = new Ride(300), t = 316, x = centre(300) + Math.tan(heading(300)) * 16 + side, o = { kind: 'crag', x, t, y: height(x, t) - .2, s: 1, ry: 0, rad: 1 }, seen = []; S.v = 24; S.on = w => seen.push(w); let slow = 99, deep = 0; for (let i = 0; i < 270; i++) { if (!seen.length) S.th = S.dir = heading(300); S.step(1 / 90, { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, { hits: [o] }); slow = Math.min(slow, S.v); deep = Math.max(deep, touching(o, S.x, S.t, S.y)?.depth || 0); } assert.ok(!o.gone && deep < .02, 'a rock wall stays where it is'); assert.ok(slow > 14, `${side}: it takes you down to ${slow.toFixed(1)}`); assert.ok(S.t > 335 && !seen.some(w => /hop|free|bump|smash/.test(w)), `${side}: round it and on, ${S.t | 0} ${seen}`); }
  assert.ok(touching({ kind: 'crag', x: 0, t: 0, y: 0, s: 1, ry: 0 }, 4.5, 0, 1) && !touching({ kind: 'crag', x: 0, t: 0, y: 0, s: 1, ry: Math.PI / 2 }, 4.5, 0, 1), 'long things are long only one way');
});

test('nothing holds you: through a pocket of rocks, and thrown clear of what cannot break', async () => {
  const { Ride, touching } = await load('ride.js'), { height, centre } = await load('path.js'), still = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  const thing = kind => (x, t) => ({ kind, x, t, y: height(x, t) - .5, s: 2, ry: 0, rad: 1.9 }), x0 = centre(312), ring = kind => [[0, 312], [2.6, 310.6], [-2.6, 310.6], [4.2, 308], [-4.2, 308]].map(([d, t]) => thing(kind)(x0 + d, t));
  for (const kind of ['rock', 'foot']) { const hits = ring(kind), S = new Ride(306), seen = []; S.x = x0; S.y = height(x0, 306); S.on = w => seen.push(w); let stay = 0, most = 0, x = S.x, t = S.t; for (let i = 0; i < 90 * 9; i++) { S.step(1 / 90, { ...still }, { hits }); if (Math.hypot(S.x - x, S.t - t) > 3) { x = S.x; t = S.t; stay = 0; } most = Math.max(most, stay += 1 / 90); }
    assert.ok(most < 1.8 && S.t > 330, `${kind}: held ${most.toFixed(1)} s, now at ${S.t | 0}`); assert.ok(!seen.includes('free'), `${kind}: and no blink, ${seen}`); }
  const B = new Ride(306); B.x = x0; B.y = height(x0, 306); B.on = w => assert.ok(w !== 'free' && w !== 'hop', 'standing on the brakes is not being stuck'); for (let i = 0; i < 90 * 4; i++) B.step(1 / 90, { ...still, d: 1 }, { hits: [] });
});

test('somebody you ride into goes limp and flies: every limb keeps its length, and they come to rest on the snow', async () => {
  globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ width: 1, addColorStop() {} }), set: () => true }) }) };
  const { Doll, weigh, skeleton } = await load('debris.js'), { height, centre } = await load('path.js'), L = [[0, 1], [2, 3], [4, 5], [2, 6], [6, 7], [3, 8], [8, 9], [0, 10], [10, 11], [1, 12], [12, 13]];
  for (let k = 0; k < 5; k++) { const D = new Doll(k), J = skeleton(k), t = 400, x = centre(t); D.fly({ x, t, y: height(x, t), s: 1, ry: 1 }, { x: 0, y: 3, z: -26 }); let up = 0; for (let i = 0; i < 60 * 9; i++) { D.step(1 / 60); up = Math.max(up, D.p[0].y - height(D.p[0].x, -D.p[0].z)); for (const [a, b] of L) assert.ok(Math.abs(D.p[a].distanceTo(D.p[b]) / J[a].distanceTo(J[b]) - 1) < .12, `${k}: ${a}-${b} pulled out of joint`); for (const p of D.p) assert.ok(p.y > height(p.x, -p.z) - .35, `${k}: under the snow`); }
    const p = D.p[0]; assert.ok(up > 1.5 && -p.z > t + 12, `${k}: up ${up.toFixed(1)}, along ${(-p.z - t).toFixed(0)}`); assert.ok(p.y - height(p.x, -p.z) < .7, `${k}: lying down`);
    for (let y = 0; y < 2.8; y += .07) for (let a = -.6; a <= .6; a += .06) for (const z of [-.1, 0, .1, .26]) { const [m, n, w] = weigh(k, J, a, y, z); assert.ok(m >= 0 && m < 11 && n >= 0 && n < 11 && w >= 0 && w <= 1); } }
});

test('streets are solid in every place, a roof bounces you back to the snow, and none stands on the run', async () => {
  const { Ride, inside } = await load('ride.js'), { height, centre, CELL } = await load('path.js'), { Lattice } = await load('lattice.js'), L = new Lattice(null), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  for (let t = 60; t < CELL * 24; t += 24) { const x = centre(t), near = L.around(x, height(x, t), t, 20); for (const d of [-7, 0, 7]) for (const up of [1, 9]) assert.ok(!near.some(b => inside(b, x + d, t, height(x + d, t) + up, .5)), `a street on the run at ${t}`); }
  let walls = 0; for (let n = 0; n < 120; n++) { const S = new Ride(100 + n * 144); let near = [], through = 0, over = 0; S.on = (w, o) => { if (o?.kind === 'house') walls++; if (w === 'fall') over = 1; }; for (let q = 0; q < 90 * 12 && !over; q++) { if (q % 20 === 0) near = L.around(S.x, S.y, S.t); S.step(1 / 90, { ...I, axis: Math.max(-1, Math.min(1, ((n & 1 ? 1.1 : -1.1) - S.th) * 3)) }, { solids: near }); if (!S.dream && near.some(b => inside(b, S.x, S.t, S.y + .9, -2))) through++; } assert.ok(through < 4, `went into a street from ${100 + n * 144}`); }
  for (const kind of ['h', 'v']) { const S = new Ride(400), b = { x: S.x, y: S.y, t: 445, s: .3, kind, e: [.3, 0, 0, 0, 0, .3, 0, 0, 0, 0, .3, 0, 0, 0, 0, 1] }; let through = 0; const before = walls; S.v = 20; S.on = (w, o) => { if (o?.kind === 'house') walls++; }; for (let q = 0; q < 180; q++) { S.step(1 / 90, { ...I }, { solids: [b] }); if (!S.dream && inside(b, S.x, S.t, S.y + .9, -.5)) through++; } assert.ok(walls > before && !through, `${kind}: straight into the side of one, ${walls - before} knocks, ${through} inside`); }
  const S = new Ride(400), seen = [], b = { x: S.x, y: S.y + 30, t: 403, s: .3, kind: 'h', e: [.3, 0, 0, 0, 0, .3, 0, 0, 0, 0, .3, 0, 0, 0, 0, 1] }; S.on = w => seen.push(w); S.y += 50; S.air = .3; S.v = 6; for (let q = 0; q < 200 && !seen.includes('hop'); q++) S.step(1 / 90, { ...I }, { solids: [b] }); assert.ok(!seen.includes('fall') && !seen.includes('free') && seen.includes('hop') && S.vy > -9, `down on to a roof: ${seen}`);
});

test('rails let go: jump off, lean off, and only catch you when you are over them', async () => {
  const { Ride } = await load('ride.js'), { rail, railTop, centre, height } = await load('path.js'); let r, t = 100; while (!(r = rail(t))) t += 5; t = r.from + 15;
  const idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, on = (side = 0) => { const S = new Ride(t); S.x = centre(t) + r.off + side; S.v = 22; S.y = railTop(t, r) + .1; S.air = 1; S.vy = -7; for (let i = 0; i < 3; i++) S.step(1 / 90, { ...idle }); return S; };
  let S = on(); assert.ok(S.grind, 'caught from above'); assert.ok(!on(1.8).grind, 'not from well to the side');
  const tap = { ...idle, pop: 1 }; let best = 0; for (let i = 0; i < 40; i++) { S.step(1 / 90, tap); assert.ok(!S.grind, `caught again after ${i} steps`); best = Math.max(best, S.y - railTop(S.t, r)); } assert.ok(best > .8, `${best.toFixed(2)} m clear of it`);
  S = on(); for (let i = 0; i < 40; i++) S.step(1 / 90, { ...idle, r: 1 }); assert.ok(!S.grind, 'leaning takes you off'); S = on(); for (let i = 0; i < 40; i++) S.step(1 / 90, { ...idle }); assert.ok(S.grind, 'and left alone you stay on');
});

test('whatever you grind holds you: through dips, still holding the way that got you on, steering round a bend with it, or on the brakes. A lean the other way, or a jump, and you are off', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { ways } = await slides(), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }; try { P.reseed(0);
    const rails = [], edges = []; for (let t = 100; t < 30000 && rails.length < 24; t += 5) { const r = P.rail(t); if (r) { rails.push(r); t = r.to + 5; } } for (const kind of ['park', 'mill']) for (const side of [-1, 1]) edges.push([ways.first(kind), side]);
    const onRail = (r, v, assist) => { const S = new Ride(r.from + 12); S.assist = assist; S.x = P.centre(S.t) + r.off; S.v = v; S.y = P.railTop(S.t, r) + .1; S.air = 1; S.vy = (P.railTop(S.t + 1, r) - P.railTop(S.t, r)) * v - 7; S.th = S.dir = P.heading(S.t); for (let i = 0; i < 20 && !S.grind; i++) S.step(1 / 60, { ...I }, {}); return S; };
    const onEdge = (w, side, v, assist, axis) => { const S = new Ride(w.c); S.assist = assist; S.v = v; S.enter(w); S.along = 60; S.across = side; S.perch(side, w.at(60, {}), axis); return S; };
    const bend = S => S.way ? S.way.at(S.along + S.v * .4, {}).a - S.way.at(S.along, {}).a : P.heading(S.t + S.v * .4) - P.heading(S.t);
    for (const v of [16, 26, 44]) for (const assist of [true, false]) { const all = axis => [...rails.map(r => [onRail(r, v, assist), r.to, 'rail']).filter(([S]) => S.grind), ...edges.map(([w, side]) => [onEdge(w, side, v, assist, axis), 0, `${w.kind} edge ${side}`])];
      assert.ok(all(0).length > 24, `${all(0).length} to ride`);
      for (const how of ['nothing', 'left', 'right', 'taps', 'brake']) for (const [S, to, what] of all(how === 'left' ? -1 : how === 'right' ? 1 : 0)) for (let c = 0; c < 8 && (to ? S.t < to - 4 : 1); c += 1 / 60) { S.step(1 / 60, { ...I, d: how === 'brake' ? 1 : 0, axis: how === 'left' ? c < .6 ? -1 : 0 : how === 'right' ? c < .6 ? 1 : 0 : how === 'taps' ? c % .6 < .15 ? c % 1.2 < .6 ? 1 : -1 : 0 : how === 'brake' ? c % 4 < 2 ? 1 : -1 : 0 }, {}); assert.ok(S.grind, `${what}, ${v} m/s, assist ${assist}, ${how}: off it after ${c.toFixed(2)} s`); }
      // round a bend, steering with it for a second at a time
      for (const [S, to, what] of all(0)) { let lean = 0, rest = 0; for (let c = 0; c < 8 && (to ? S.t < to - 4 : 1); c += 1 / 60) { const b = bend(S); if (lean && (Math.abs(b) < .05 || Math.sign(b) !== lean)) { lean = 0; rest = .2; } else if (!lean && (rest -= 1 / 60) <= 0 && Math.abs(b) > .08) lean = Math.sign(b); const inward = S.rim && lean === -S.rim; S.step(1 / 60, { ...I, axis: inward ? 0 : lean }, {}); if (c < 1.5) assert.ok(S.grind, `${what}, ${v} m/s, assist ${assist}: thrown off by steering round a bend after ${c.toFixed(2)} s`); } }
      let straight = 0; for (const go of [-1, 1]) for (const [S, to, what] of all(0)) { for (let i = 0; i < 10; i++) S.step(1 / 60, { ...I }, {}); const dir = d => S.way ? S.way.at(Math.max(0, S.along + d), {}).a : P.heading(S.t + d), f = dir(0); if ([-8, 10, 20, 30, 40, 50, 60].some(d => (d < 0 || d < v * 1.3) && Math.abs(dir(d) - f) > .02)) continue; straight++; let c = 0; for (; c < 2 && S.grind; c += 1 / 60) S.step(1 / 60, { ...I, axis: go }, {}); assert.ok(!S.grind && c > .2 && c < .75, `${what}, ${v} m/s, assist ${assist}: a lean gets you off in ${c.toFixed(2)} s`); } assert.ok(straight > 1, `${straight} of them straight`);
      for (const [S, , what] of all(1)) { S.step(1 / 60, { ...I, axis: 1 }, {}); S.step(1 / 60, { ...I, axis: 1, pop: 1 }, {}); assert.ok(!S.grind, `${what}: a jump is off it, at once`); } }
  } finally { P.reseed(0); }
});

test('the signs on two posts can be ridden under, with a duck, but not through a post', async () => {
  const { Ride, touching } = await load('ride.js'), { centre, height, heading } = await load('path.js'), t = 700, s = 1.25, ry = -heading(t), x = centre(t), y = height(x, t), idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  const post = { kind: 'post', x, y, t, s, ry }, hits = [...[-1, 1].map(q => ({ kind: 'stake', x: x + Math.cos(ry) * s * .8 * q, t: t + Math.sin(ry) * s * .8 * q, y, s, ry, rad: .1 })), { kind: 'plank', x, t, y: y + 1.56 * s, s, ry, rad: 1 }];
  const run = side => { const S = new Ride(t - 14), seen = []; S.on = k => seen.push(k); S.x = x + side; S.dir = S.th = heading(t); S.v = 16; S.y = height(S.x, S.t); let duck = 0; for (let i = 0; i < 130; i++) { S.dir = S.th = heading(t); S.x = x + side + (S.t - t) * Math.tan(heading(t)); S.step(1 / 90, { ...idle }, { hits, arches: [post] }); duck = Math.max(duck, S.duck); } return { seen, duck, score: S.score }; };
  const mid = run(0); assert.ok(mid.seen.includes('under') && !mid.seen.includes('bump'), mid.seen.join()); assert.ok(mid.duck > .8, `ducks ${mid.duck.toFixed(2)}`); assert.ok(Number.isInteger(mid.score) && mid.score > 0);
  assert.ok(hits.slice(0, 2).every(h => touching(h, h.x, h.t, h.y))); assert.ok(touching(hits[2], x, t, y + .9), 'too high and you hit the board'); assert.equal(touching(hits[2], x, t, y), null);
});

test('each seed is its own mountain, and the same one every time', async () => {
  const path = await load('path.js'), look = n => { path.reseed(n); const a = []; for (let t = 100; t < 2000; t += 50) a.push(path.height(path.centre(t) + 30, t).toFixed(3)); path.reseed(0); return a.join(); };
  assert.equal(look(4), look(4)); assert.notEqual(look(4), look(5));
});

test('the fractals fit inside their openings', async () => {
  const { grow, KINDS } = await load('fractals.js');
  assert.ok(KINDS.flat().every(k => k === 'frame' || k === 'ring'), 'houses only, for now');
  for (const kind of ['pyramid', 'minster', 'tree', 'crystal', 'shell', 'menger', 'cross', 'flake']) for (const r of [0, .5, .99]) { const l = grow(kind, r); assert.ok(l.length > 50 && l.length < 1200, `${kind} ${l.length}`); for (const p of l) assert.ok(Math.hypot(p.e[12], p.e[13], p.e[14]) < 330, kind); }
});

test('no street goes through another, the mountain, a hall or the line across the sky, and nearly all of them are still there', async () => {
  const { Lattice } = await load('lattice.js'), P = await load('path.js'), { meet, standing, skyline, onLine, within } = await load('room.js'), { CELL } = P;
  try { for (const seed of [0, 1]) { P.reseed(seed); const L = new Lattice(null), find = (which, k0, k1) => { // every piece, with the part it belongs to
      const all = []; for (let k = k0; k < k1; k++) { const jr = Math.floor((72 - P.SLOPE * (k + .5) * CELL) / CELL); for (let i = -2; i < 2; i++) for (let j = jr - 1; j < jr + 2; j++) { const of = new Map(), plan = L.plan(i, j, k); for (const p of plan.flat) p.list.forEach((b, n) => of.set(b, [p, n])); const spare = { rank: 4 };
        for (const b of which === 'plan' ? plan.flat.flatMap(p => p.list) : L.cell(i, j, k).list) { const [p, n] = of.get(b) || [spare, 9]; all.push({ b, p, n, i, k, x: i * CELL, y: j * CELL, z: -k * CELL }); } } } return all; };
    // the same rules for before and after: the lattice's own corners, rings that touch and springs that wind on are meant to meet, and limbs may at a fork or a trunk
    const meant = (a, b) => { if (a.p === b.p || a.p.rank === b.p.rank && a.p.rank < 3) return true; const [l, o] = a.p.rank === 3 ? [a, b] : [b, a]; if (l.p.rank !== 3) return false; if (o.b.trunk && o.i === l.i && o.k === l.k) return true; return o.p.rank === 3 && (o.p.up === l.p || l.p.up === o.p || o.p.up === l.p.up && o.n < 2 && l.n < 2); };
    const clashes = all => { const grid = new Map(), S = 170, at = q => [q.b.x + q.x, q.b.y + q.y, q.b.z + q.z].map(v => Math.floor(v / S)); all.forEach((q, n) => { q.id = n; const k = at(q).join(); (grid.get(k) || grid.set(k, []).get(k)).push(q); }); let c = 0; for (const q of all) { const [a, b, d] = at(q); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) for (const o of grid.get([a + u, b + v, d + w].join()) || []) if (o.id > q.id && !meant(q, o) && meet(q.b, o.b, o.x - q.x, o.y - q.y, o.z - q.z)) c++; } return c; };
    const was = find('plan', 0, 24), is = find('cell', 0, 24); assert.ok(clashes(was) > 100, 'left alone, they do run into each other'); assert.equal(clashes(is), 0); assert.ok(is.length > was.length * .94, `${is.length} left of ${was.length}`);
    for (const q of is) for (const s of standing(q.k)) assert.ok(!s.box(q.b, q.x, q.y, q.z), `a street in something at ${q.k}`);
    let lines = 0; for (let k = 2; k < 23; k++) { const w = skyline(k); if (!w) continue; lines++; const near = is.filter(q => Math.abs(q.k - k) < 2); for (let u = -1000; u < 1000; u += 10) { const [x, y, t] = onLine(w, u); assert.ok(!near.some(q => within(q.b, x - q.x, y - q.y, -t - q.z, 20)), `a street on the line at ${k}`); } } assert.ok(lines > 4, `${lines} lines`);
    const again = new Lattice(null), key = c => c.list.map(b => b.e.map(v => v.toFixed(2)).join()).join('|'); for (const [i, j, k] of [[1, -3, 11], [0, -1, 5], [-1, -4, 17]]) assert.equal(key(again.cell(i, j, k)), key(L.cell(i, j, k)), 'the same whichever is asked for first'); } } finally { P.reseed(0); }
});

test('nothing on the snow stands in anything else, under a slide or on the railway, and the hill is as full as it was', async () => {
  const P = await load('path.js'), { Terrain } = await load('terrain.js'), { Lattice } = await load('lattice.js'), { STREET, COLUMN, within } = await load('room.js'), THREE = await load('three.module.min.js'), { ways } = await slides(), lattice = new Lattice(new THREE.Material()), fat = { pine: 1.3, rock: .85, crag: 4, lamp: .15, vending: .4, phone: .5, door: .3, who: .3, neon: .1, post: .1 }; assert.ok(STREET && COLUMN);
  const clashes = l => { let n = 0; const q = l.map(o => [o, fat[o.kind.replace(/\d+$/, '')] * o.s]).filter(o => o[1]).sort((a, b) => a[0].t - b[0].t); for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length && q[j][0].t - q[i][0].t < 9; j++) { const [a, r] = q[i], [b, s] = q[j]; if (a.kind === 'crag' && b.kind === 'crag') continue; if (Math.hypot(a.x - b.x, a.t - b.t) < r + s) n++; } return n; };
  try { for (const seed of [0, 1]) { P.reseed(seed); ways.fresh(); const T = Object.assign(Object.create(Terrain.prototype), { lattice }), was = [], is = []; lattice.cache.clear(); lattice.plans.clear(); T.raw = new Map(); for (let k = 2; k < 200; k++) { was.push(...T.stand(k)); is.push(...T.things(k)); }
    assert.ok(clashes(was) > 200, 'left alone, they do'); assert.equal(clashes(is), 0); const count = (l, k) => l.filter(o => o.kind.startsWith(k)).length; assert.ok(count(is, 'pine') > count(was, 'pine') * .94, `${count(is, 'pine')} trees left of ${count(was, 'pine')}`); assert.ok(is.length > was.length * .95, `${is.length} left of ${was.length}`);
    for (const w of ways.near(4800, 5200)) for (const o of is) if (fat[o.kind.replace(/\d+$/, '')] && o.t > w.c && o.t < w.to) for (let i = 0; i < w.P.length; i += 2) { const [x, y, t] = w.P[i]; if (Math.abs(o.t - t) < 5) assert.ok(Math.hypot(o.x - x, o.t - t) > 3 || o.y > y + 4 || o.y + (o.kind === 'pine' ? 8.5 * o.s : 1) < y - 1.5, `a ${o.kind} in a slide at ${o.t | 0}`); }
    for (const o of is) if (o.kind === 'pine') { const k = Math.floor(o.t / P.CELL), j = Math.floor((o.y + 4) / P.CELL); for (const i of [-1, 0, 1]) for (const b of lattice.cell(i, j, k).list) assert.ok(!within(b, o.x - i * P.CELL, o.y + 4 - j * P.CELL, k * P.CELL - o.t), `a tree in a house at ${o.t | 0}`); }
    const fresh = Object.assign(Object.create(Terrain.prototype), { lattice }), see = l => l.map(o => `${o.kind} ${o.x.toFixed(2)} ${o.t.toFixed(2)}`).join(); for (const k of [150, 31, 77]) assert.equal(see(fresh.things(k)), see(T.things(k)), 'the same whichever strip is made first'); } } finally { P.reseed(0); }
});

test('the whale, the elephant, the one who walks and the spider only come where there is room for them', async () => {
  const P = await load('path.js'), { Dream } = await load('dream.js'), { Spider } = await load('spider.js'), { Lattice } = await load('lattice.js'), THREE = await load('three.module.min.js'), D = new Dream(new THREE.Scene(), () => {}, new Lattice(new THREE.Material())); let went = 0, not = 0, over = 0;
  for (let k = 1; k < 16; k++) D.ways.look(k); for (let t = 300; t < 8000; t += 240) for (const k of D.kinds.slice(1)) { const to = D.reach(k, t); assert.ok(to >= t - 10); if (to < t + 450) { not++; continue; } went++; for (let d = 0; d < Math.min(to - t, 780); d += 60) if (k.v) assert.ok(D.free([[P.centre(t + d) + k.side, D.height(k, t + d, d / k.v), t + d, 4]]), 'room all the way'); }
  assert.ok(went > 40 && not > 0, `${went} could come, ${not} waited`); for (let t = 300; t < 8000; t += 400) { const q = Spider.place(t, t => D.free(Spider.room(t))); if (q == null) continue; over++; assert.ok(D.free([[P.centre(q), P.height(P.centre(q), q) + 42, q, 8]])); } assert.ok(over > 10, `${over} places for the spider`);
});

test('everything you can hold is shown off properly', async () => {
  const { ITEMS, FINISHES } = await load('items.js'); assert.ok(ITEMS.length >= 6);
  for (const d of ITEMS) { if (d.names) assert.equal(d.names.length, FINISHES.length); for (const [i, c] of d.clips.entries()) { const at = `${d.name} ${i}`;
    for (const k of ['p', 'r', 'k', 'h', 'th', ...Object.keys(d.rest || {})]) if (c[k]) { for (let j = 1; j < c[k].length; j++) assert.ok(c[k][j][0] > c[k][j - 1][0], `${at} ${k} ${j} goes forwards in time`); if (k !== 'th') assert.ok(c[k].flat(2).every(Number.isFinite), `${at} ${k}`); }
    assert.deepEqual(c.p[0][1], c.p.at(-1)[1], `${at} ends where it began`); assert.equal(c.p.at(-1)[0], c.d); for (const k in d.rest) if (c[k]) assert.equal(c[k][0][1], d.rest[k], `${at} ${k} starts at rest`);
    if (c.air) assert.ok(c.air[1] < c.d && Number.isInteger(c.air[3]), `${at} is caught the right way round`); } }
});

test('the butterfly knife only opens the way a real one can', async () => {
  const { ITEMS } = await load('items.js'), clips = ITEMS.find(d => d.name === 'butterfly knife').clips;
  for (const [i, c] of clips.entries()) for (const k of ['a', 'b']) if (c[k]) { assert.ok(c[k].every(([, v]) => v >= 0 && v <= Math.PI), `${i} ${k}: a handle swings through the other one`); assert.equal(c[k].at(-1)[1], 0, `${i} ends open`); }
  for (const [i, c] of clips.entries()) if (c.b && (!c.air || c.a.length > 4)) assert.equal(c.b.filter(q => q[2] && q[1] > 0).length, c.a.filter(q => q[2] && q[1] > 0).length, `${i}: a handle flicked up and down on its own`);
});

test('twenty cigarettes come out of the pack and twenty go back, and one thrown up falls straight', async () => {
  const pen = new Proxy(function () {}, { get: (_, k) => k === 'measureText' ? () => ({ width: 1 }) : k === Symbol.toPrimitive ? () => 0 : pen, set: () => true, apply: () => pen }), had = global.document; global.document = { createElement: () => ({ getContext: () => pen }) };
  try {
    const { Held, ITEMS } = await load('items.js'), THREE = await load('three.module.min.js'), i = ITEMS.findIndex(d => d.name === 'cigarettes'), where = { x: 0, y: 0, z: 0, wide: 1, zoom: 1, hide: false }, cam = new THREE.Vector3(), v = new THREE.Vector3();
    for (const [k, c] of ITEMS[i].clips.entries()) { const held = new Held(new THREE.Group()); held.take(i); for (let n = 0; n < 40; n++) held.update(1 / 60, where, cam); held.inspect(k); const { sticks, lid } = held.it; assert.equal(sticks.length, 20); let top = 0, was = null, sway = 0, jump = 0;
      for (let n = 0; n < c.d * 60 - 2; n++) { held.update(1 / 60, where, cam); const out = Math.max(...sticks.filter(s => s.m.visible).map(s => s.m.position.y)); top = Math.max(top, out); if (out > .004) assert.ok(lid.rotation.x < -1, `${k} at ${held.t.toFixed(2)}s: through the lid`); const p = v.copy(sticks[0].m.position).clone(); if (was) jump = Math.max(jump, p.distanceTo(was)); was = p; if (c.up && held.t > c.up[0] + .16 && held.t < c.up[1] - .16) { sticks[0].m.getWorldPosition(v); sway = Math.max(sway, Math.abs(v.x + .024)); } }
      assert.ok(top > .02, `${k}: nothing comes out`); assert.ok(sticks.every(s => !s.m.visible || Math.abs(s.m.position.y - sticks[1].m.position.y) < .003), `${k}: all back in`); assert.ok(Math.abs(lid.rotation.x) < .001, `${k}: shut`); assert.ok(jump < .035, `${k}: jumps ${jump}`); assert.ok(sway < .012, `${k}: swings about in the air ${sway}`); }
  } finally { global.document = had; }
});

test('fingers close until they touch and never go through', async () => {
  const { Hand } = await load('hand.js'), hand = new Hand(Array.from({ length: 30 }, () => ({ set() {} })));
  const settle = (hold, touch, tip = [-.03, -.045, -.05]) => { for (let i = 0; i < 90; i++) hand.solve(1 / 60, hold, tip, touch); return hand.chains.slice(0, 4).flatMap(c => [1, 2, 3].map(k => touch(c.p[k]))); };
  for (const [y, z, r] of [[-.030, -.070, .010], [-.036, -.066, .016]]) { const gaps = settle([1, 1, 1, 1], p => Math.hypot(p[1] - y, p[2] - z) - r); assert.ok(gaps.every(g => g > .006), `through it: ${Math.min(...gaps)}`); assert.ok(Math.min(...gaps) < .014, 'touching it'); }
  settle([1, 1, 1, 1], () => 9); const fist = hand.chains[1].p[3][2]; settle([0, 0, 0, 0], () => 9); assert.ok(hand.chains[1].p[3][2] < fist - .05, 'open reaches further than closed');
  const t = [-.02, -.04, -.05]; settle([0, 0, 0, 0], () => 9, t); assert.ok(Math.hypot(...hand.chains[4].p[3].map((v, i) => v - t[i])) < .002, 'the thumb gets where it is going');
});

test('no finger goes through anything in any animation but for a blink in a spin, however fast the screen, and pressing again waits its turn', async () => {
  const pen = new Proxy(function () {}, { get: (_, k) => k === 'measureText' ? () => ({ width: 1 }) : k === Symbol.toPrimitive ? () => 0 : pen, set: () => true, apply: () => pen }), had = global.document; global.document = { createElement: () => ({ getContext: () => pen }) };
  try {
    const { Held, ITEMS } = await load('items.js'), THREE = await load('three.module.min.js'), held = new Held(new THREE.Group()), where = { x: 0, y: 0, z: 0, wide: 1, zoom: 1, hide: false }, cam = new THREE.Vector3(), v = new THREE.Vector3();
    for (const fps of [60, 144, 30]) for (const [i, d] of ITEMS.entries()) for (const [k, c] of d.clips.entries()) {
      held.take(i); held.up = held.out = held.w = 0; for (let n = 0; n < 20; n++) held.update(1 / 60, where, cam); held.inspect(k); let worst = 9, at = 0, own = 9, blink = 0, longest = 0;
      for (let n = 0; n < c.d * fps; n++) { held.update(1 / fps, where, cam); { const [a, b, , , T] = held.hand.chains, on = (p, k, u) => p.p[k].map((q, j) => q + (p.p[k + 1][j] - q) * u); for (const f of [a, b]) for (const k of [1, 2]) for (const m of [1, 2]) for (let u = 0; u <= 1; u += .25) for (let w = 0; w <= 1; w += .25) { const x = on(T, k, u), y = on(f, m, w); own = Math.min(own, Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])); } } let now = 9; for (const h of held.it.hits) for (const f of held.hand.chains) for (let s = 0; s < 3; s++) for (const t of s ? [.25, .5, .75, 1] : [.75, 1]) { v.set(...f.p[s].map((q, j) => q + (f.p[s + 1][j] - q) * t)).applyMatrix4(h.m); const [x, y, z] = [Math.abs(v.x - h.c[0]) - h.h[0], Math.abs(v.y - h.c[1]) - h.h[1], Math.abs(v.z - h.c[2]) - h.h[2]], e = Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(0, Math.max(x, y, z)); now = Math.min(now, e); } if (c.free?.some(([a, b]) => n / fps > a - .06 && n / fps < b + .20)) { blink = now < .0036 ? blink + 1 / fps : 0; longest = Math.max(longest, blink); } else if (now < worst) { worst = now; at = n / fps; } }
      assert.ok(longest < .16, `${d.name} ${k} at ${fps} fps: through a finger for ${longest.toFixed(2)}s on end`);
      assert.ok(worst > (fps === 60 ? .006 : .0036), `${d.name} ${k} at ${fps} fps: ${(worst * 1000).toFixed(1)} mm from a finger's middle at ${at.toFixed(2)}s`); assert.ok(own > .013, `${d.name} ${k} at ${fps} fps: the thumb is ${(own * 1000).toFixed(1)} mm from the middle of another finger`);
    }
    held.take(1); held.inspect(0); for (let n = 0; n < 60; n++) held.update(1 / 60, where, cam); const was = held.clip; held.inspect(2); assert.ok(held.clip === was && held.t > .9, 'the first one goes on'); for (let n = 0; n < was.d * 60; n++) held.update(1 / 60, where, cam); assert.equal(held.clip, ITEMS[1].clips[2]);
  } finally { global.document = had; }
});

test('a rider stays in one piece whatever they do', async () => {
  const { Rider, OUTFITS } = await load('rider.js'), THREE = await load('three.module.min.js'), { HIP } = await load('legs.js'), { armRest } = await load('coat.js'), r = new Rider(OUTFITS.you), rest = [0, 1].map(i => armRest(i).invert()), at = (b, y) => (b > 8 && b < 13 ? new THREE.Vector3(HIP[0], HIP[1] + y, b > 10 ? HIP[2] : -HIP[2]) : b > 2 && b < 7 ? new THREE.Vector3(0, y, 0).applyMatrix4(rest[b > 4 ? 1 : 0]) : new THREE.Vector3(0, y, 0)).applyMatrix4(r.bones[b]), S = r.mesh.geometry.attributes.skin;
  for (let i = 0; i < S.count; i++) assert.ok(S.getX(i) >= 0 && S.getY(i) < 26 && S.getZ(i) >= 0 && S.getZ(i) <= 1);
  const poses = [{ crouch: 0 }, { crouch: 1 }, { crouch: .4, lean: 1 }, { crouch: .4, lean: -1 }, { crouch: .4, skid: 1, way: 1.32 }, { crouch: .4, skid: -1, way: -1.32 }, { crouch: .5, lean: 1, skid: -1, way: 1.82 }, { crouch: 1, air: 1, grab: 1 }, { crouch: .3, air: 1, turn: 9, way: 3 }, { crouch: .9, hit: 1, way: -2 }];
  for (const o of poses) for (let n = 0; n < 90; n++) { r.pose(1 / 60, { lean: 0, speed: 20, ...o }); const name = JSON.stringify(o);
    for (const b of r.bones) assert.ok(b.elements.every(Number.isFinite), name);
    for (const i of [0, 1]) { const upper = at(9 + i * 2, -.435), lower = at(10 + i * 2, -.435), foot = at(10 + i * 2, -.855); assert.ok(upper.distanceTo(lower) < .002, `${name} knee comes apart`); assert.ok(foot.distanceTo(new THREE.Vector3(-.030, .150, i ? .275 : -.275)) < .02, `${name} foot leaves the board`); assert.ok(at(3 + i * 2, -.285).distanceTo(at(4 + i * 2, -.285)) < .002, `${name} elbow`); }
    assert.ok(at(0, 0).y > .42, `${name} sits in the snow`); assert.ok(at(2, .2).y > at(0, 0).y + .25, `${name} head up`); }
});

test('trousers stay out of the board and out of each other, in every pose', async () => {
  const { Rider } = await load('rider.js'), { OUTFITS } = await load('wardrobe.js'), { GRABS } = await load('tricks.js'), THREE = await load('three.module.min.js'), { Piece } = await load('clothes.js'), { HIP, TH, SH } = await load('legs.js');
  for (const on of OUTFITS.filter(o => o.trousers)) { const P = new Piece(); on.trousers(P); const g = P.geometry(), p = g.attributes.position, s = g.attributes.skin, r = new Rider(on), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3(); for (const k in g.attributes) assert.ok(g.attributes[k].array.every(Number.isFinite), k);
  const from = (v, A, B) => { d.subVectors(B, A); const t = Math.min(1, Math.max(0, q.subVectors(v, A).dot(d) / d.dot(d))); return q.copy(A).addScaledVector(d, t).distanceTo(v); };
  for (const o of [{}, { crouch: 1 }, { lean: 1 }, { lean: -1 }, { skid: 1, crouch: .55 }, { tuck: 1, speed: 40 }, { way: Math.PI }, { air: 1, turn: 6 }, ...Object.values(GRABS).map(hold => ({ air: 1, grab: 1, crouch: .8, hold }))]) {
    r.hold = o.hold || null; for (let i = 0; i < 90; i++) r.pose(1 / 60, { crouch: .35, lean: 0, speed: 18, way: 0, ...o }); const name = `${on.name} ${JSON.stringify(o)}`, J = [-1, 1].map((z, i) => [[9, 0], [10, -TH], [10, -TH - SH]].map(([k, y]) => new THREE.Vector3(HIP[0], HIP[1] + y, HIP[2] * z).applyMatrix4(r.bones[k + i * 2])));
    for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); const other = J[a.z > 0 ? 0 : 1], y = a.y; b.copy(a).applyMatrix4(r.bones[s.getY(i)]); a.applyMatrix4(r.bones[s.getX(i)]).lerp(b, s.getZ(i)); if (Math.abs(a.x) < .15) assert.ok(a.y > .018, /* a wide hem may lie on it: it is .022 high */ `${name}: in the board`); if (y < -.3) assert.ok(Math.min(from(a, other[0], other[1]), from(a, other[1], other[2])) > .07, `${name}: in the other leg`); } } }
});

test('looking down you see two legs that reach the board, with the knees out over your toes', async () => {
  const { below, limb, fold, HIP, TH, SH, SIT } = await load('legs.js'), THREE = await load('three.module.min.js'), V = (...q) => new THREE.Vector3(...q), B = Array.from({ length: 14 }, () => new THREE.Matrix4()), LONG = 1.12;
  for (const z of [SIT.eye, SIT.air]) assert.ok(z < -.02 && z > -.49, 'your head is not over your feet');
  for (const [eye, view] of [[[0, 1.30, -.175], [0, 0, -1]], [[0, 1.07, -.17], [0, 0, -1]], [[-.1, 1.18, -.35], [.92, 0, -.4]], [[.01, 1.19, -.38], [-.97, 0, -.2]], [[0, .73, -.25], [0, 0, -1]], [[.15, 1.2, -.38], [.2, 0, -1]]]) {
    const p = below(V(...eye), V(...view)); assert.ok(Math.abs(p.hips.z - eye[2]) < .16, `${eye}: your hips are not under your eyes`); for (const i of [0, 1]) { const hip = V(HIP[0], 0, HIP[2] * (i ? 1 : -1)).add(p.hips), foot = V(-.04, .15, i ? -.02 : -.49), knee = V(); fold(foot, hip, SH * LONG, TH * LONG, p.knees[i], knee); limb(B, i, hip, knee, foot, p.knees[i], HIP[2], LONG);
      assert.ok(V(-.04, .15, i ? -.02 : -.49).distanceTo(foot) < 1e-6 && hip.distanceTo(V(HIP[0], 0, HIP[2] * (i ? 1 : -1)).add(p.hips)) < .06, `${eye}: the leg doesn't reach`); assert.ok(knee.x > foot.x + .08 && knee.y > (view[0] < 0 ? .15 : .25), `${eye}: the knee is not over the toes`);
      assert.ok(V(HIP[0], HIP[1] - TH, HIP[2] * (i ? 1 : -1)).applyMatrix4(B[9 + i * 2]).distanceTo(V(HIP[0], HIP[1] - TH, HIP[2] * (i ? 1 : -1)).applyMatrix4(B[10 + i * 2])) < 1e-6, 'the knee comes apart'); } }
});

test('a rider lies flat to the hill, whichever way round the board is, and leans into a turn', async () => {
  const { stance, lie } = await load('rider.js'), { height, centre, heading, grade } = await load('path.js'), THREE = await load('three.module.min.js'), q = new THREE.Quaternion(), D = Math.PI / 180, at = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(q);
  // on a plain slope: flat, gentle, steep, and uphill. Along the board and across it, both lie in the snow
  for (const down of [0, 8, 14, 35, -12]) for (const dir of [0, .7, -1.2]) for (const turn of [0, .4, 1.32, Math.PI, -Math.PI, Math.PI + .3]) {
    stance(q, { dir, tilt: -down * D, turn }); const snow = v => -Math.tan(down * D) * (Math.sin(dir) * v.x - Math.cos(dir) * v.z), name = `${down} down, going ${dir}, board round ${turn.toFixed(1)}`;
    for (const v of [at(0, 0, -.7), at(0, 0, .7), at(.15, 0, 0)]) assert.ok(Math.abs(v.y - snow(v)) < 1e-9, name); const up = at(0, 1, 0); assert.ok(Math.abs(Math.asin(up.x * Math.sin(dir) - up.z * Math.cos(dir)) - down * D) < 1e-9, `${name}: leaning back`);
  }
  // on the real mountain, straight down it, forwards and backwards: both ends of the board are on the snow
  for (const turn of [0, Math.PI]) { let far = 0, n = 0; for (let t = 200; t < 6000; t += 7) { const x = centre(t), dir = heading(t), y = height(x, t); stance(q, { dir, tilt: lie(x, t, dir), turn }); const ends = [-.7, .7].map(z => at(0, 0, z)); far += Math.abs(ends.reduce((a, v) => a + (y + v.y - height(x + v.x, t - v.z)) * Math.sign(v.z), 0)) / 2; n++; } assert.ok(far / n < .02, `${(far / n * 100).toFixed(1)} cm off the snow`); }
  // steering right tips you to the right, forwards or backwards
  for (const turn of [0, Math.PI]) { stance(q, { dir: 0, tilt: -14 * D, turn, edge: -.4 * Math.cos(turn) }); assert.ok(at(0, 1, 0).x > .3); }
  // high up you lie the way you are flying, and are flat to the snow again by the time you are down
  assert.equal(lie(centre(900), 900, 0), grade(centre(900), 900, 0)); assert.ok(lie(centre(900), 900, 0, 1, 6, 20) > 0); assert.ok(lie(centre(900), 900, 0, 1, -9, 20) < -.15);
});

test('the great mossy building stands clear of the streets, the hill, the water park and the rooms without a roof', async () => {
  const { Crescents, SHAPE, crescent } = await load('crescent.js'), { Park } = await load('park.js'), { Lattice } = await load('lattice.js'), THREE = await load('three.module.min.js'), P = await load('path.js'), M = new THREE.Material(), L = new Lattice(M), park = new Park(new THREE.Group(), L), C = new Crescents(new THREE.Group(), park, M);
  const g = crescent(1); for (const k in g.attributes) assert.ok(g.attributes[k].array.every(Number.isFinite), k);
  try {
    for (const seed of [0, 1, 2, 3]) { P.reseed(seed); L.cache.clear(); park.known.clear(); C.known.clear(); let n = 0;
      for (let k = 1; k < 49; k++) { const o = C.find(k); if (!o) continue; n++; assert.ok(!C.find(k - 1) && !park.find('pool', k) && !P.rooms(k), `${seed} ${k}: not alone`);
        for (const [a, h, d] of SHAPE) { const X = o.x + (a * Math.cos(o.turn) + d * Math.sin(o.turn)) * o.s, T = o.t - (d * Math.cos(o.turn) - a * Math.sin(o.turn)) * o.s; assert.ok(Math.abs(X - P.centre(T)) > 90, `${seed} ${k}: too near the run`); } }
      assert.ok(n > 0 && n < 14, `${seed}: ${n} of them`); }
    P.reseed(0); L.cache.clear(); park.known.clear(); C.known.clear(); const first = C.first(), off = { x: 0, y: 0, z: 0 }; for (let n = 0; n < 200; n++) C.update({ t: first.t - 500 }, off); assert.equal(C.meshes.filter(m => m.visible).length, 1); C.update({ t: first.t + 9000 }, off); assert.equal(C.meshes[first.k & 1].visible && Math.abs(C.meshes[first.k & 1].instanceMatrix.array[14] + first.t) < 1, false);
  } finally { P.reseed(0); }
});
test('the windmill: whole, its cogs mesh, it stands clear with the sky behind it, and turns up now and then', async () => {
  const { Mills, SHAPE, PARTS, build, WHEEL } = await load('mill.js'), { Park } = await load('park.js'), { Crescents } = await load('crescent.js'), { Lattice } = await load('lattice.js'), THREE = await load('three.module.min.js'), P = await load('path.js'), M = new THREE.Material();
  const g = build(); let n = 0; for (const k of ['body', 'trim', 'water', 'drops']) { for (const a in g[k].attributes) assert.ok(g[k].attributes[a].array.every(Number.isFinite), `${k} ${a}`); n += g[k].index.count / 3; }
  for (const k in PARTS) { const q = PARTS[k](), c = g.turns.filter(t => t.kind === k).length; assert.ok(c, k); for (const a in q.attributes) assert.ok(q.attributes[a].array.every(Number.isFinite), `${k} ${a}`); n += c * q.index.count / 3; } assert.ok(n > 1e5 && n < 2.8e5, `${n | 0} triangles`);
  // each cog's teeth go into the gaps of the one before, now and later
  const cogs = g.turns.filter(t => /^gear/.test(t.kind)).map(t => ({ n: +t.kind.slice(4), x: t.m.elements[12], y: t.m.elements[13], f: t.phase, w: t.speed })); assert.equal(cogs[0].w, g.turns.find(t => t.kind === 'wheel').speed); assert.deepEqual([cogs[0].x, cogs[0].y], WHEEL.at.slice(0, 2));
  for (let i = 1; i < cogs.length; i++) for (const s of [0, 3.7, 41]) { const a = cogs[i - 1], b = cogs[i], d = Math.atan2(b.y - a.y, b.x - a.x), u = (d - a.f - a.w * s) * a.n / (2 * Math.PI), v = (d + Math.PI - b.f - b.w * s) * b.n / (2 * Math.PI), e = ((u + v) % 1 + 1) % 1; assert.ok(Math.abs(e - .5) < .02, `cog ${i} after ${s} s: ${e.toFixed(2)}`); assert.ok(Math.abs(Math.hypot(b.x - a.x, b.y - a.y) - (a.n + b.n) * .275) < 1e-6); }
  const L = new Lattice(M), park = new Park(new THREE.Group(), L), C = new Crescents(new THREE.Group(), park, M), W = new Mills(new THREE.Group(), park, C, M), counts = [];
  for (const seed of [0, 1, 2, 3]) { P.reseed(seed); L.cache.clear(); for (const o of [park, C, W]) o.known.clear(); let n = 0;
    for (let k = 1; k < 49; k++) { const o = W.find(k); if (!o) continue; n++; assert.ok(!P.rooms(k) && !park.find('pool', k) && !C.find(k), `${seed} ${k}: not alone`); const c = Math.cos(o.turn), s = Math.sin(o.turn);
      for (const [a, h, d, r] of SHAPE) { const X = o.x + (a * c + d * s) * o.s, T = o.t - (d * c - a * s) * o.s, Y = o.y + h * o.s; assert.ok(Y - r * o.s > P.height(X, T), `${seed} ${k}: in the hill`); assert.ok(Math.abs(X - P.centre(T)) > 45 || Y - r * o.s > P.base(T) + 30, `${seed} ${k}: on the run`); } } counts.push(n); } assert.ok(counts.every(n => n >= 3 && n <= 16), counts.join());
  P.reseed(0); L.cache.clear(); W.known.clear(); const o = W.first(), off = { x: 0, y: 0, z: 0 }; W.update(1 / 60, { x: 0, y: 0, t: o.t - 200, th: 0 }, off); assert.ok(W.box.visible); const e = W.body.instanceMatrix.array; assert.deepEqual([e[12], e[13], e[14]].map(Math.round), [o.x, o.y, -o.t].map(Math.round)); for (const k in W.sets) assert.ok(W.sets[k].instanceMatrix.array.every(Number.isFinite), k); W.update(1 / 60, { x: 0, y: 0, t: o.t + 30000, th: 0 }, off); assert.ok(!W.box.visible || W.near === 0);
});

test('the water park and its stray slides hang clear of the streets and the hill, and turn up now and then', async () => {
  const { Park, SHAPE } = await load('park.js'), { Lattice } = await load('lattice.js'), THREE = await load('three.module.min.js'), P = await load('path.js'), L = new Lattice(new THREE.Material()), park = new Park(new THREE.Group(), L);
  for (const g of [...park.parks, ...park.coils]) for (const o of g.children) { const a = o.geometry.attributes; for (const k in a) assert.ok(a[k].array.every(Number.isFinite), k); }
  try {
    for (const seed of [0, 1, 2, 3]) { P.reseed(seed); L.cache.clear(); park.known.clear(); let pools = 0, coils = 0;
      for (let k = 1; k < 49; k++) { const o = park.find('pool', k), c = park.find('coil', k);
        if (o) { pools++; assert.ok(!park.find('pool', k - 1), 'never two in a row'); for (const [x, y, z, r] of SHAPE) { const X = o.x + x, T = o.t - z, d = Math.abs(X - P.centre(T)); assert.ok(d > 100, `${seed} ${k}: ${d | 0} m from the run`); assert.ok(o.y + y - r > P.height(X, T), `${seed} ${k}: in the hill`); } const n = P.nave(o.t); assert.ok(!n || n.alley || o.t < n.from - 300 || o.t > n.to + 300, 'not over the cathedral'); }
        if (c) { coils++; assert.ok(Math.abs(c.x - P.centre(c.t)) > 190, 'well to one side'); assert.ok(L.cell(c.x / P.CELL, Math.round(c.y / P.CELL), k).list.some(b => b.kind === 'v' && Math.abs(b.x) < 1 && Math.abs(b.z) < 1), 'round a column that is there'); } }
      assert.ok(pools >= 3 && pools <= 12, `${pools} pools in 35 km`); assert.ok(coils >= 3, `${coils} slides on their own`); }
    P.reseed(0); L.cache.clear(); park.known.clear(); const first = park.first(), off = { x: 0, y: 0, z: 0 }; for (let n = 0; n < 40; n++) park.update(1 / 60, { t: first.t - 500 }, off); assert.equal(park.parks.filter(g => g.visible).length, 1); const g = park.parks.find(g => g.visible); assert.deepEqual(g.position.toArray(), [first.x, first.y, -first.t]);
  } finally { P.reseed(0); }
});

// the park, the mossy building, the mill and the slides that join them to the hill, with nothing drawn
let made; const slides = async () => { made ??= (async () => { const { Ways } = await load('ways.js'), { Park } = await load('park.js'), { Crescents } = await load('crescent.js'), { Mills } = await load('mill.js'), { Lattice } = await load('lattice.js'), THREE = await load('three.module.min.js'), M = new THREE.Material(), G = () => new THREE.Group(), park = new Park(G(), new Lattice(M)), mills = new Mills(G(), park, new Crescents(G(), park, M), M); return { park, mills, ways: new Ways(park, mills), THREE }; })(); const all = await made; (await load('path.js')).lead((k, t) => all.ways.ramp(k, t), t => all.ways.near(t, 60)); return all; }; // the mountain asks these ones, whoever made theirs last

test('a ramp puts you on top of the slide over the path, fast or slow, and underneath it is solid', async () => {
  const P = await load('path.js'), { Ride, inside } = await load('ride.js'), { Terrain } = await load('terrain.js'), { Lattice } = await load('lattice.js'), THREE = await load('three.module.min.js'), L = new Lattice(new THREE.Material()), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }; await slides();
  try {
    for (const seed of [0, 1, 2]) { P.reseed(seed); L.cache.clear(); const all = []; for (let t = 0; t < 30000; t += 20) { const f = P.flume(t); if (f && all.at(-1)?.k !== f.k) all.push(f); } assert.ok(all.length >= 3 && all.length < 25, `${all.length} in 30 km`);
      for (const f of all) for (let t = f.from; t < f.to; t += 6) { const y = P.railTop(t, f), x = P.centre(t); assert.ok(y - 2 * P.PIPE - P.height(x, t) > 2.4, 'room to ride underneath'); for (const b of L.around(x, y, t)) assert.ok(!inside(b, x, t, y + 1, 1), 'not through a street'); }
      for (const f of all.slice(0, 4)) for (const o of [-1, 0, 1, 2, 3, 4].flatMap(k => Terrain.prototype.things.call({}, Math.floor(f.from / 48) + k))) if (/^(gate|torii)/.test(o.kind)) assert.ok(o.t < f.from - 20 || o.t > f.to + 5, `a ${o.kind} in the way`);
      for (const f of all.slice(0, 5)) for (const v of [12, 22, 34, 46]) for (const jump of [0, 1]) { const S = new Ride(f.from - 45), lip = f.from - P.GAP; S.v = v; S.vy = (P.height(S.x, S.t + 1) - P.height(S.x, S.t - 1)) / 2 * v; let on = 0, popped = 0;
        for (let i = 0; i < 1800 && S.t < f.to + 40; i++) { const q = { ...I, axis: S.air || S.grind ? 0 : Math.max(-1, Math.min(1, (Math.atan((P.centre(S.t + 15) - S.x) / 15) - S.th) * 3)), jump: jump && S.t > lip - 18 && S.t < lip - 1.5 ? 1 : 0 }; if (jump && !popped && S.t >= lip - 1.5) popped = q.pop = 1; S.step(1 / 120, q, { clock: i / 120 }); if (S.grind || S.way) on++; } /* a big jump at full speed clears the pipe and comes down in the open part */ assert.ok(on > 100, `seed ${seed}, ${f.from}: ${v} m/s${jump ? ', jumping' : ''}, on it for ${on} steps`); }
      { const f = all[0], S = new Ride(f.from + 40), low = () => P.railTop(S.t, f) - 2 * P.PIPE; S.v = 20; S.safe = 0; S.vy = 9; S.y += .1; S.air = .01; for (let i = 0; i < 150; i++) { S.step(1 / 120, { ...I }); assert.ok(!S.grind && S.y + 1.4 < low(), 'your head stays out of it'); } } }
  } finally { P.reseed(0); }
});

test('every slide comes from a water park or a windmill, goes back through it with you, clear of everything, and lets you off on the run', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { CUP, STEP, EDGE } = await load('ways.js'), { ways, park, mills } = await slides(), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, seen = { park: 0, mill: 0 };
  const points = { park: park.parks[0].children[0].geometry, mill: mills.body.geometry, trim: mills.trim.geometry }; for (const k in points) points[k] = points[k].attributes.position;
  try {
    for (const seed of [0, 1, 2]) { P.reseed(seed); for (let k = 1; k < 32; k++) { const w = ways.look(k); if (!w) continue; seen[w.kind]++;
      for (let s = 20; s < w.len - 60; s += 4) { const q = w.at(s); assert.ok(q.y > P.height(q.x, q.t) + 1.2, `${seed} ${k}: ${s} m along it is in the snow`); assert.ok(Math.abs(q.k) < 1 / 15 && Math.abs(q.g) < 1.15, 'no corners'); }
      if (seen[w.kind] < 3) { const o = w.kind === 'park' ? park.find('pool', k) : mills.find(k), m = o.s || 1, C = Math.cos(o.turn || 0), S = Math.sin(o.turn || 0), grid = new Map(), key = (x, y, z) => `${Math.floor(x / 6)},${Math.floor(y / 6)},${Math.floor(z / 6)}`; w.P.forEach(([x, y, t], i) => { const a = (x - o.x) / m, b = (y - o.y) / m, c = (o.t - t) / m, q = [a * C - c * S, b, a * S + c * C]; if (Math.hypot(...q) < 330) for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let e = -1; e < 2; e++) { const n = key(q[0] + u * 6, q[1] + v * 6, q[2] + e * 6); grid.set(n, (grid.get(n) || []).concat(i)); } });
        for (const g of w.kind === 'park' ? ['park'] : ['mill', 'trim']) for (let i = 0; i < points[g].count; i++) { const x = points[g].getX(i), y = points[g].getY(i), z = points[g].getZ(i), l = grid.get(key(x, y, z)); if (!l) continue; const X = o.x + (x * C + z * S) * m, Y = o.y + y * m, t = o.t - (z * C - x * S) * m; for (const j of l) { const q = w.P[j], a = w.A[j], dx = X - q[0], dt = t - q[2], up = Y - q[1]; assert.ok(!(Math.abs(dx * Math.sin(a) + dt * Math.cos(a)) < STEP / 2 && Math.abs(dx * Math.cos(a) - dt * Math.sin(a)) < 2.3 && up > .4 && up < 2.6), `${w.kind} ${seed} ${k}: something ${up.toFixed(1)} m up in the way, ${j * STEP} m along`); } } }
      if (seen[w.kind] < 5) for (const how of ['still', 'weave', 'jump']) { const S = new Ride(w.c - 90), did = new Set(); S.v = 24; S.on = e => did.add(e); let T = 0, px = S.x, py = S.y, pt = S.t; for (; T < 90 && S.t < w.to + 90; T += 1 / 60) { const q = { ...I }; if (S.way) { if (how === 'weave') q.axis = Math.sin(T * 1.7); if (how === 'jump' && Math.floor(T * 60) % 100 === 0) q.pop = 1; } else if (!S.air && !S.grind) q.axis = Math.max(-1, Math.min(1, (Math.atan((P.centre(S.t + 20) - S.x) / 20) - S.th) * 3)); S.step(1 / 60, q, {}); assert.ok(Math.hypot(S.x - px, S.y - py, S.t - pt) < S.v / 60 * 1.7 + .35, `${how}: thrown ${Math.hypot(S.x - px, S.y - py, S.t - pt).toFixed(2)} m at ${S.t | 0}`); px = S.x; py = S.y; pt = S.t; if (S.way) assert.ok(Math.abs(S.across) <= (how === 'weave' ? EDGE + .021 : .681) && S.over > -.02); }
        assert.ok(did.has('chute') && did.has('out') && !did.has('fall') && !did.has('exit'), `${seed} ${k} ${how}: ${[...did]}`); assert.ok(Math.abs(S.x - P.centre(S.t)) < 9 && !S.way, 'back on the run'); } } }
    assert.ok(seen.park > 5 && seen.mill > 3, JSON.stringify(seen)); assert.ok(CUP > 2);
  } finally { P.reseed(0); }
});

test('the doors beside the run are kilometres apart', async () => {
  const P = await load('path.js'), { Terrain } = await load('terrain.js'), T = Object.create(Terrain.prototype); let n = 0, km = 0;
  try { for (const seed of [0, 1, 2]) { P.reseed(seed); for (let k = 2; k < 1000; k++) { km += .048; n += T.things(k).filter(o => o.kind === 'door' && Math.abs(o.x - P.centre(o.t)) < 15).length; } } } finally { P.reseed(0); }
  assert.ok(km / n > 3.5 && km / n < 8, `one every ${(km / n).toFixed(1)} km`);
});
test('a door lets you out beside the path, looking down it, with nothing in the way and something to see coming up', async () => {
  const P = await load('path.js'), { chooseDoor, outOf } = await load('doors.js'), { Terrain } = await load('terrain.js'), { Ride } = await load('ride.js'), { ways } = await slides(), T = Object.create(Terrain.prototype), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }; let x = 7; const rnd = () => (x = x * 16807 % 2147483647) / 2147483647, last = {};
  try { for (const seed of [0, 1, 2]) { P.reseed(seed); for (let i = 0; i < 14; i++) { const t = 700 + i * 2100, sights = []; for (let k = Math.floor(t / 720) + 4; k < t / 720 + 20; k++) { const w = ways.look(k); if (w) sights.push(['slide', w.c, 120]); } for (let n = 1; n < 20; n++) { const q = P.nave(n * P.ZONE); if (q && q.from > t + 1500) sights.push(['cathedral', q.from, 230]); }
      const o = chooseDoor(t, sights, (a, b) => T.between(a, b), last, rnd); assert.ok(o, 'there is always one'); assert.ok(Math.abs(o.t - t) > 400 && Math.abs(o.x - P.centre(o.t)) < 4 && !P.indoors(o.t), 'beside the path'); if (sights.length) assert.notEqual(o.to, 'path', 'worth arriving at');
      const S = new Ride(t); S.v = 30; S.door = o; S.other = () => o; S.exit(); assert.equal(S.dir, outOf(o)); const hits = T.between(o.t - 10, o.t + 120).filter(q => q.rad), did = []; S.on = e => did.push(e); let far = 0; for (let f = 0; f < 110; f++) { S.step(1 / 60, { ...I }, { hits }); far = Math.max(far, Math.abs(S.x - P.centre(S.t))); } assert.ok(!did.some(e => /smash|bump|scrape|hop|fall/.test(e)), `${seed} ${o.t | 0}: ${did}`); assert.ok(far < 11, `${far.toFixed(0)} m off the path with nobody steering`); } } } finally { P.reseed(0); }
});

test('a cliff can be ridden up a little and always ridden away from: it never carries you up it, or holds you there', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'); let n = 0, high = 0, still = 0; try { for (const seed of [0, 1, 2, 3]) { P.reseed(seed); for (let t = 300; t < 9000; t += 90) for (const sg of [-1, 1]) { if (P.cliff(t, sg).tall < 6) continue; for (const a of [18, 24, 30, 36]) for (const face of [.3, 1.3]) {
    const S = new Ride(t), y0 = P.height(P.centre(t) + sg * a, t) - P.base(t); S.x = P.centre(t) + sg * a; S.y = P.height(S.x, t); S.v = 12; S.th = S.dir = sg * face; let home = null, up = 0, held = 0; for (let f = 0; f < 420; f++) { const into = f < 150, x = S.x, u = S.t; S.step(1 / 60, { l: +((sg > 0) !== into), r: +((sg > 0) === into), u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, {}); if (!into && home === null && Math.sign(Math.sin(S.dir)) === -sg) home = (f - 150) / 60; up = Math.max(up, S.y - P.base(S.t) - y0); if (Math.hypot(S.x - x, S.t - u) < .03) held++; }
    n++; assert.ok(home !== null && home < 3, `seed ${seed}, ${t} m, ${a} m out: could not turn round`); if (up > 20) high++; if (held > 72) still++; } } } } finally { P.reseed(0); } assert.ok(n > 600, `${n} tries`); assert.ok(high < n * .06, `${high} of ${n} went more than 20 m up`); assert.ok(still < n * .01, `${still} of ${n} stood still`);
});

test('signs and lampposts go over wherever you hit them, at any speed', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { Terrain } = await load('terrain.js'), T = Object.create(Terrain.prototype), n = { neon: 0, lamp: 0 };
  for (let k = 5; k < 200; k++) for (const o of Terrain.prototype.stand.call(T, k)) { const kind = o.kind.replace(/\d$/, ''); if (!(kind in n) || n[kind] > 30) continue; n[kind]++;
    for (const v of [8, 20, 34, 50]) for (const off of kind === 'neon' ? [-.8, -.5, 0, .5, .8] : [-.35, 0, .35]) { const a = P.heading(o.t), S = new Ride(o.t); let hit = 0; o.gone = false; S.t = o.t + Math.sin(o.ry) * off * o.s - 8 * Math.cos(a); S.x = o.x + Math.cos(o.ry) * off * o.s - 8 * Math.sin(a); S.y = P.height(S.x, S.t); S.vy = (P.height(S.x + Math.sin(a), S.t + Math.cos(a)) - S.y) * v; S.on = e => { hit += e === 'smash'; };
      for (let i = 0; i < 90 && S.t < o.t + 3; i++) { S.v = hit ? S.v : v; if (!hit) S.dir = S.th = a; S.step(1 / 60, { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, { hits: [o] }); } assert.equal(hit, 1, `${o.kind} at ${v} m/s, ${off} m off the middle`); } }
  assert.ok(n.neon > 10 && n.lamp > 10, JSON.stringify(n));
});

test('the mountain with houses in it stays far away, clear of the run, and turns up now and then', async () => {
  const P = await load('path.js'), { Peak, build } = await load('peak.js'), g = build(); assert.ok(g.homes > 400, `${g.homes} homes`); for (const k of ['rock', 'town', 'trim']) for (const a of Object.values(g[k].attributes)) assert.ok(a.array.every(Number.isFinite), k); g.rock.computeBoundingBox(); const wide = Math.max(...[g.rock.boundingBox.min, g.rock.boundingBox.max].flatMap(v => [Math.abs(v.x), Math.abs(v.z)]));
  try { for (const seed of [0, 1, 2, 3]) { P.reseed(seed); let n = 0; const p = Object.create(Peak.prototype); for (let i = 0; i < 12; i++) { const o = p.find(i); if (!o) continue; n++; assert.ok(Math.abs(o.x - P.centre(o.t)) - wide > 180, 'far from the run'); } assert.ok(n > 2 && n < 11, `${n} in 35 km`); } } finally { P.reseed(0); }
});

// enough of a web audio context to see what is joined to what
function plugs() {
  const made = [], param = v => ({ value: v, setTargetAtTime(q) { this.value = q; }, setValueAtTime(q) { this.value = q; }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
  const node = kind => () => { const n = { kind, to: new Set(), connect(o) { if (o.to) { n.to.add(o); return o; } }, disconnect() { n.to.clear(); }, start() {}, stop() {} }; for (const p of ['gain', 'frequency', 'Q', 'pan', 'detune', 'playbackRate', 'threshold', 'knee', 'ratio', 'attack', 'release']) n[p] = param(1); made.push(n); return n; };
  const ac = { currentTime: 1, sampleRate: 800, state: 'running', destination: { to: new Set(), kind: 'ears' }, resume() {}, suspend() {}, createBuffer(c, n) { const d = Array.from({ length: c }, () => new Float32Array(n)); return { getChannelData: i => d[i] }; } };
  for (const [k, of] of [['Gain', 'gain'], ['BiquadFilter', 'filter'], ['BufferSource', 'source'], ['Oscillator', 'source'], ['StereoPanner', 'pan'], ['Convolver', 'echo'], ['DynamicsCompressor', 'squeeze'], ['WaveShaper', 'drive']]) ac['create' + k] = node(of);
  return { ac, made };
}

test('every sound in it answers to one volume slider, the right one, echoes and all', async t => {
  globalThis.window = {}; globalThis.document = { hidden: false, hasFocus: () => true }; t.after(() => { delete globalThis.window; delete globalThis.document; });
  const { Sound } = await load('audio.js'), { ac, made } = plugs(), s = new Sound(), of = new Map(); s.level('effects', .5); s.start(ac); for (const k in s.knobs) for (const g of s.knobs[k]) { of.set(g, k); assert.equal(g.gain.value, k === 'effects' ? .5 : 1, 'a level set before there was any sound'); }
  const routes = (n, by = []) => { if (of.has(n)) by = [...by, of.get(n)]; return n === ac.destination ? [by] : [...n.to].flatMap(q => routes(q, by)); };
  const heard = (what, want, go) => { const from = made.length; go(); let n = 0; for (const q of made.slice(from)) if (q.kind === 'source') for (const r of routes(q)) { n++; assert.deepEqual(r, [want], `${what} went through ${r.join(' and ') || 'neither'}`); } assert.ok(n, `${what} made no sound`); };
  { const n = { effects: 0, music: 0 }; for (const q of made) if (q.kind === 'source') for (const r of routes(q)) { assert.equal(r.length, 1); n[r[0]]++; } assert.ok(n.effects > 8, JSON.stringify(n)); assert.equal(n.music, 0, 'the only music is the songs'); }
  for (const [what, ...a] of [['note', 2], ['trick', 3, 2, .1], ['sour'], ['arrive'], ['toot'], ['ding', 1, 0], ['whistle', 1], ['shift', true], ['smash', 'pine', 1], ['smash', 'rock', 1], ['smash', 'neon', 1], ['smash', 'who', 1], ['thump', 1], ['land', 9, true], ['stomp', 1], ['pop', 1], ['swish'], ['clank'], ['tap', 1], ...['clack', 'spin', 'ring', 'slosh', 'pop', 'shine', 'glug', 'moo', 'flap', 'rustle', 'tick', 'tap', 'strike', 'fwip', 'fan', 'whoosh', 'shake'].map(k => ['touch', k])]) heard(a.length ? `${what} ${a[0]}` : what, 'effects', () => s[what](...a));
  // riding, stopping and muting all leave the sliders where they were put
  s.level('music', .25); s.level('effects', .64); s.tick({ speed: 30, lean: .4, air: 1, zone: 2, boost: 1 }); s.rest(true); s.mute(true); s.mute(false); s.rest(false); clearTimeout(s.sleep); for (const [g, k] of of) assert.equal(g.gain.value, k === 'music' ? .25 : .64);
  { // the songs are on the music slider, and only on that
    for (const k of ['press', 'lift', 'notch', 'stop']) heard(`its ${k}`, 'effects', () => s.touch(k));
    ac.createMediaElementSource = el => { const n = ac.createGain(); n.el = el; return n; }; ac.createAnalyser = () => Object.assign(ac.createGain(), { frequencyBinCount: 8, getByteFrequencyData() {} }); s.plug({}); const song = made.find(n => n.el); assert.ok(song); assert.deepEqual(routes(song), [['music']], 'one way out, by the music slider');
    // stopped, the song goes on, quieter and muffled, and opens up again after. Looking at something else, it waits
    const naps = [], full = s.loud.gain.value, open = s.door.frequency.value; s.nap = q => naps.push(q); s.rest(true); assert.ok(s.loud.gain.value > 0 && s.loud.gain.value < full && s.door.frequency.value < 1000 && !naps.includes(true)); s.mute(true); s.mute(false); assert.ok(s.loud.gain.value < full, 'still quieter after a mute');
    document.hasFocus = () => false; s.rest(true); assert.equal(s.loud.gain.value, 0); await new Promise(q => setTimeout(q, 520)); assert.equal(naps.at(-1), true, 'it waits while you are away'); document.hasFocus = () => true; s.rest(true); assert.ok(s.loud.gain.value > 0 && naps.at(-1) === false, 'and is there again when you look'); s.rest(false); assert.equal(s.loud.gain.value, full); assert.equal(s.door.frequency.value, open); }
});

test('the volume sliders are in the pause menu, with the effects a little down to begin with', () => {
  const page = fs.readFileSync(path.join(ROOT, 'dream-slope.html'), 'utf8'), at = id => +page.match(new RegExp(`<input id="${id}" type="range" min="0" max="100"[^>]* value="(\\d+)"`))[1];
  assert.equal(at('music'), 100); assert.ok(at('effects') >= 70 && at('effects') < 95, `effects start at ${at('effects')}`);
});

// something that plays, for the player: it says what it was given and what it was told
const player = () => { const on = {}, el = { paused: true, ended: false, currentTime: 0, duration: NaN, given: [], plays: 0, addEventListener(k, f) { (on[k] ||= []).push(f); }, say(k) { for (const f of on[k] || []) f(); }, play() { el.plays++; el.paused = false; el.say('play'); return Promise.resolve(); }, pause() { if (el.paused) return; el.paused = true; el.say('pause'); }, end() { el.paused = true; el.ended = true; el.say('pause'); el.say('ended'); el.ended = false; }, set src(u) { el.given.push(u); el.paused = true; el.currentTime = 0; } }; return el; };
const pocket = (kept = {}) => ({ kept, getItem: k => kept[k] ?? null, setItem(k, v) { kept[k] = v; } });

test('every song on the player is there, and no bigger than it need be', async () => {
  const { SONGS, ARTIST } = await load('songs.js'), files = fs.readdirSync(path.join(DIR, 'music')).filter(f => f.endsWith('.mp3')).sort(); assert.equal(SONGS.length, 19); assert.equal(new Set(SONGS.map(s => s.name)).size, 19);
  assert.deepEqual(SONGS.map(s => s.file.replace('music/', '')), files, 'one file each and none left over'); for (const s of SONGS) { const n = fs.statSync(path.join(DIR, s.file)).size / s.len; assert.ok(n > 12000 && n < 24000, `${s.name}: ${n | 0} bytes a second`); }
  const page = fs.readFileSync(path.join(ROOT, 'dream-slope.html'), 'utf8'); assert.ok(page.includes(`Music by ${ARTIST}`), 'whose music it is, in the pause menu'); assert.ok(!page.includes('.mp3'), 'the page fetches none of it by itself');
});

test('the player plays one song at a time, asks for none before it is on, and follows on by itself', async () => {
  const { Tape, SONGS } = await load('songs.js'), el = player(), shop = pocket(), t = new Tape(el, { store: shop, base: 'http://x/dream-slope/songs.js' }); t.next(); t.next(); t.back(); assert.deepEqual([t.i, el.given.length, el.plays, t.on], [1, 0, 0, false], 'looking through them costs nothing');
  t.toggle(); assert.deepEqual(el.given, ['http://x/dream-slope/music/02.mp3']); assert.ok(t.on); t.toggle(); assert.ok(!t.on && el.paused); t.toggle(); assert.equal(el.given.length, 1, 'it goes on from where it was');
  for (let i = 2; i < SONGS.length + 3; i++) { el.end(); assert.equal(t.i, i % SONGS.length); assert.ok(t.on && !el.paused); } t.play(5); el.currentTime = 9; t.back(); assert.deepEqual([t.i, el.currentTime], [5, 0], 'back is first the start of this one'); t.back(); assert.equal(t.i, 4);
  assert.equal(new Tape(player(), { store: shop }).i, 4, 'it remembers the last one'); assert.equal(new Tape(player(), { store: pocket({ 'dream-slope-player': '{"i":99,"shuffle":"' }) }).i, 0, 'and gets over nonsense'); assert.equal(new Tape(player(), { store: null }).i, 0);
  { const kept = pocket(), seen = new Set(); let last; for (let i = 0; i < 120; i++) { const q = new Tape(player(), { store: kept }); q.surprise(); assert.notEqual(q.i, last, 'never the same one twice running'); last = q.i; seen.add(last); } assert.ok(seen.size > 15, `${seen.size} different songs to start on`); }
  { const e = player(), q = new Tape(e, { store: pocket() }), play = e.play; e.play = () => Promise.reject(Object.assign(new Error(), { name: 'NotAllowedError' })); q.play(); await new Promise(r => setTimeout(r)); assert.ok(q.waiting && !q.on, 'held back by the browser, it waits for a key'); e.play = play; q.play(); assert.ok(q.on && !q.waiting); }
  t.nap(true); assert.ok(el.paused && t.on, 'out of sight it waits'); t.nap(false); assert.ok(!el.paused); const at = t.i; el.say('error'); assert.ok(t.on && t.i === at + 1 && !el.paused, 'one that will not load is passed over'); t.back(); t.back(); el.say('error'); assert.ok(t.on); for (let i = 0; i < SONGS.length && t.on; i++) el.say('error'); assert.ok(t.lost && !t.on, 'and if none will, it is quiet and says so'); t.toggle(); assert.ok(t.on && !t.lost, 'and you can try again');
});

test('shuffled, every song comes round once before any comes round again', async () => {
  const { Tape, SONGS } = await load('songs.js'), shop = pocket(); let x = 3; const t = new Tape(player(), { store: shop, rnd: () => (x = x * 16807 % 2147483647) / 2147483647 }); t.play(7); t.mix(); assert.equal(t.i, 7, 'it leaves the one that is on alone'); let last;
  for (let round = 0; round < 3; round++) { const seen = [t.i]; assert.notEqual(t.i, last); for (let i = 1; i < SONGS.length; i++) { t.next(); seen.push(t.i); } assert.equal(new Set(seen).size, SONGS.length); assert.notDeepEqual(seen, [...seen].sort((a, b) => a - b)); last = t.i; t.next(); } const at = t.i; t.next(); t.back(); assert.equal(t.i, at, 'back goes back the way it came'); assert.ok(new Tape(player(), { store: shop }).shuffle, 'and it stays shuffled');
});

test('the hand holds the player in one steady grip, going through none of it, and the thumb gets to the buttons', async () => {
  const { Hand } = await load('hand.js'), { CONTROLS, HOLD } = await load('player.js'), a = HOLD.turn, at = HOLD.at, X = [-Math.sin(a), 0, Math.cos(a)], Y = [-Math.cos(a), 0, -Math.sin(a)], hand = new Hand(Array.from({ length: 30 }, () => ({ set() {} })));
  const inside = q => { const u = q[0] - at[0], v = q[2] - at[2]; return [u * X[0] + v * X[2], u * Y[0] + v * Y[2], at[1] - q[1]]; }, gap = q => { const l = inside(q).map((v, i) => Math.abs(v) - [.040, .051, .0089][i]); return Math.hypot(...l.map(v => Math.max(v, 0))) + Math.min(0, Math.max(...l)); }; let still;
  const go = p => { const to = [at[0] + X[0] * p[0] + Y[0] * p[1], at[1] - p[2], at[2] + X[2] * p[0] + Y[2] * p[1]]; for (let i = 0; i < 40; i++) { hand.solve(1 / 60, HOLD.grip, to, gap); for (const f of hand.chains) for (const j of [1, 2, 3]) if (f !== hand.chains[4] || j > 1) assert.ok(gap(f.p[j]) > .003, 'a finger is in it'); } return inside(hand.chains[4].p[3]); };
  for (const [k, c] of Object.entries(CONTROLS)) { if (!c.t) continue; go(HOLD.rest); const fingers = hand.chains.slice(0, 4).map(f => f.p[3]); still ||= fingers; fingers.forEach((q, i) => assert.ok(Math.hypot(...q.map((v, j) => v - still[i][j])) < .002, `${k}: the grip moved`)); const q = go([c.x + c.t[0], c.y + c.t[1], .0201 + c.up - c.go]), far = Math.hypot(q[0] - c.x, q[1] - c.y); assert.ok(far < c.w, `${k}: the thumb is ${(far * 1000).toFixed(0)} mm off`); assert.ok(q[2] - .0201 - c.up < .004, `${k}: it stays ${(q[2] * 1000).toFixed(0)} mm up`); }
});

test('the player leaves the riding controls alone', () => {
  const src = fs.readFileSync(path.join(DIR, 'player.js'), 'utf8'), keys = src.match(/const KEYS = (\{[^}]+\})/)[1], pad = src.match(/const B = (\{[^}]+\})/)[1]; for (const k of ['Space', 'Shift', 'KeyW', 'KeyA', 'KeyS', 'KeyD']) assert.ok(!keys.includes(k), k); for (const b of [0, 1, 6, 7]) assert.ok(!new RegExp(`[{ ]${b}:`).test(pad), `pad button ${b}`); assert.ok(keys.includes('Enter'));
  const page = fs.readFileSync(path.join(ROOT, 'dream-slope.html'), 'utf8'), first = page.slice(page.indexOf('id="keys"'), page.indexOf('id="skip"')); assert.ok(first.includes('<kbd>T</kbd> music player') && first.includes('<kbd>D-pad ↑</kbd> music player'), 'how to take it out is with the controls at the start');
});

test('the d-pad is the music player\'s, in or out of the hand, and never steers', async () => {
  const { Deck } = await load('player.js'), log = [], tape = { i: 3, next() { this.i++; log.push('next'); }, back() { this.i--; log.push('back'); } };
  const d = Object.assign(Object.create(Deck.prototype), { open: false, list: 0, live: () => true, join() {}, take() { this.open = true; log.push('out'); }, toggle() { this.open = !this.open; log.push('view'); }, roll: n => log.push(`roll ${n}`), down: k => log.push(k), up() {}, settle: () => log.push('pick') }); Object.defineProperty(d, 'tape', { value: tape });
  let at = 1000; const press = i => { const on = Array(17).fill(false); on[i] = true; d.pad(on, at += 500); assert.ok(!on[i], `${i} got through to the ride`); d.pad(Array(17).fill(false), at += 50); return log.splice(0).join(); };
  assert.equal(press(15), 'next'); assert.equal(press(14), 'back'); assert.ok(!d.open, 'skipping leaves it in your pocket'); assert.equal(press(12), 'out'); assert.equal(press(13), 'roll 1'); assert.equal(press(12), 'roll -1'); assert.equal(press(15), 'next'); assert.equal(press(2), 'play'); d.list = 1; assert.equal(press(2), 'pick'); assert.equal(press(4), 'mix'); assert.equal(press(8), 'view');
  for (const i of [0, 1, 6, 7, 3]) { const on = Array(17).fill(false); on[i] = true; d.open = true; d.pad(on, at += 500); assert.ok(on[i], `${i} is for riding`); d.pad(Array(17).fill(false), at += 50); } assert.ok(!/HOLD\[|now\[1[2-5]\]/.test(fs.readFileSync(path.join(DIR, 'main.js'), 'utf8').split('deck.pad(now)')[1]), 'nothing after the player reads it');
});

test('one notch of any wheel is one song, and a trackpad has to travel for it', async () => {
  const { Wheel } = await load('player.js'), go = l => { const w = new Wheel(); return l.reduce((n, [t, y, o]) => n + w.turn({ timeStamp: t, deltaY: y, ...o }), 0); };
  for (const [what, l] of [['one step of 100', [[0, 100]]], ['one big step', [[0, 480]]], ['split in four', [[0, 60], [6, 60], [12, 60], [18, 60]]], ['three lines', [[0, 3, { deltaMode: 1 }]]], ['a small one that says it is a notch', [[0, 4, { wheelDeltaY: -120 }]]]]) assert.equal(go(l), 1, what);
  assert.equal(go([0, 100, 200, 300, 400].map(t => [t, 120])), 5); assert.equal(go([[0, 100], [200, -100], [400, -100]]), -1); assert.equal(go([[0, 10], [16, 12], [32, 9]]), 0, 'a brush of the trackpad'); const swipe = go(Array.from({ length: 40 }, (_, i) => [i * 16, 9])); assert.ok(swipe >= 3 && swipe <= 5, `${swipe} for a swipe`);
});

test('its files are deployed', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  assert.ok(vercel.builds.some(b => b.src === 'dream-slope/**'));
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.js'))) for (const [, dep] of fs.readFileSync(path.join(DIR, f), 'utf8').matchAll(/from\s*["']\.\/([\w.-]+)["']/g)) assert.ok(fs.existsSync(path.join(DIR, dep)), `${f} imports ${dep}`);
  const page = fs.readFileSync(path.join(ROOT, 'dream-slope.html'), 'utf8');
  for (const [, u] of page.matchAll(/(?:href|src)="(dream-slope\/[^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, u)), u);
});

test('through your own eyes it glides: bumps, take offs and landings never jolt, and you stay on your feet', async () => {
  const { Ride } = await load('ride.js'), { Glide } = await load('glide.js'), { centre } = await load('path.js'), S = new Ride(400), G = new Glide(), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, ys = [], yaws = []; let landed = 0;
  for (let f = 0; f < 2700; f++) {
    const T = f / 60, ph = T % 3, was = S.air; I.axis = Math.max(-1, Math.min(1, (Math.atan((centre(S.t + 18) - S.x) / 18) - S.th) * 3)); I.jump = +(ph > 2.3 && ph < 2.8); if (ph >= 2.8 && ph < 2.8 + 1 / 60) I.pop = 1;
    S.step(1 / 120, I, { clock: T }); S.step(1 / 120, I, { clock: T }); if (was && !S.air) landed++; G.update(1 / 60, S, { pitch: 0, yaw: S.dir, lean: S.lean * .3, tall: 1.44 - S.crouch * .4, side: 0, fov: 0 });
    ys.push(G.y + G.tall.x); yaws.push(G.yaw.x); const high = G.y + G.tall.x - S.y; assert.ok(high > .45 && high < 1.95, `eyes ${high.toFixed(2)} m above the board`);
  }
  const push = v => v.slice(2).map((y, i) => Math.abs(y - 2 * v[i + 1] + v[i]) * 3600).sort((a, b) => a - b), at = (v, q) => v[v.length * q | 0], up = push(ys), round = push(yaws);
  assert.ok(landed > 8, `${landed} landings`); assert.ok(at(up, .5) < 12 && at(up, .95) < 60 && at(up, .995) < 260, `pushed ${[.5, .95, .995].map(q => at(up, q).toFixed(0))} m/s2`); assert.ok(at(round, .95) < 6, `turned ${at(round, .95)}`);
});

test('an uneven clock is evened out without falling behind', async () => {
  const { Beat } = await load('glide.js'), b = new Beat(); let real = 0, told = 0, odd = 0, last = 0;
  for (let i = 0; i < 2000; i++) { const raw = (i % 301 === 300 ? 2 : 1) / 60 + (i % 2 ? .0015 : -.0015); real += raw; const d = b.next(raw); told += d; if (i > 60 && i % 301 < 299 && i % 301 > 1) odd = Math.max(odd, Math.abs(d - last)); last = d; }
  assert.ok(Math.abs(real - told) < .05, `${(real - told).toFixed(3)} s adrift`); assert.ok(odd < .0012, `${(odd * 1000).toFixed(2)} ms from one frame to the next`);
});

test('powder is deep beside the run: you sink when slow, float when fast, and it is soft to land in', async () => {
  const { Ride } = await load('ride.js'), { powder, centre } = await load('path.js'), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }; let most = 0;
  for (let t = 200; t < 6000; t += 9) { assert.equal(powder(centre(t), t), 0); most = Math.max(most, powder(centre(t) + 14, t)); } assert.ok(most > .35 && most < .5);
  const go = (side, v, sec) => { const S = new Ride(900); S.x += side; S.v = v; let sum = 0, n = 0; for (let f = 0; f < sec * 60; f++) { I.axis = Math.max(-1, Math.min(1, (Math.atan((centre(S.t + 20) + side - S.x) / 20) - S.th) * 3)); S.step(1 / 60, I, { clock: f / 60 }); if (f > 20) { sum += S.sink; n++; } } return [sum / n, S.v]; };
  const [slow] = go(14, 4, .9), [fast, v] = go(14, 28, 4), [groomed] = go(0, 28, 4); assert.ok(slow > fast * 1.4, `${slow} slow, ${fast} fast`); assert.ok(fast > groomed * 3); assert.ok(v > 20, 'and it still flows');
});

test('fingers move like fingers: none snaps in a knife trick, and each folds as one', async () => {
  const pen = new Proxy(function () {}, { get: (_, k) => k === 'measureText' ? () => ({ width: 1 }) : k === Symbol.toPrimitive ? () => 0 : pen, set: () => true, apply: () => pen }), had = global.document; global.document = { createElement: () => ({ getContext: () => pen }) };
  try {
    const { Held, ITEMS } = await load('items.js'), THREE = await load('three.module.min.js'), held = new Held(new THREE.Group()), where = { x: 0, y: 0, z: 0, wide: 1, zoom: 1, hide: false }, cam = new THREE.Vector3(), i = ITEMS.findIndex(d => d.name === 'butterfly knife');
    for (const [k, c] of ITEMS[i].clips.entries()) { held.take(i); held.up = held.out = held.w = 0; for (let n = 0; n < 30; n++) held.update(1 / 60, where, cam); held.inspect(k); let last, top = 0, at = 0;
      for (let n = 1; n < c.d * 60; n++) { held.update(1 / 60, where, cam); const tips = held.hand.chains.map(h => [...h.p[3]]); if (last) tips.forEach((p, f) => { const v = Math.hypot(...p.map((x, j) => x - last[f][j])) * 60; if (v > top) { top = v; at = n / 60; } }); last = tips; for (const b of held.hand.b) assert.ok(b[0] > -.45 && b[0] < 1.5 && b[1] > -.02 && b[1] < 1.9 && b[2] < 1.3, `clip ${k}: a joint bent past where it goes: ${b}`); }
      assert.ok(top < 2.2, `clip ${k}: a fingertip does ${top.toFixed(1)} m/s at ${at.toFixed(2)}s`);
      if (c.roll) { const s = c.roll.s, v = s.slice(1).map((q, n) => Math.abs(q[1] - s[n][1]) / (q[0] - s[n][0])); assert.ok(Math.max(...v) < 6, `clip ${k}: ${Math.max(...v).toFixed(1)} turns a second`); }
    }
  } finally { global.document = had; }
});

test('somebody comes to meet you, touching them changes everything for a while, and it all goes back', async () => {
  const { Dream } = await load('dream.js'), { U } = await load('shaders.js'), THREE = await load('three.module.min.js'), { centre, height } = await load('path.js'), said = [], D = new Dream(new THREE.Scene(), w => w === 'stomp' || said.push(w)), off = new THREE.Vector3(); /* the spider's footsteps have nothing to do with it */
  const S = { t: 500, x: centre(500), y: height(centre(500), 500), v: 20, dream: 0 }, go = (sec, v, to) => { for (let i = 0; i < sec * 30; i++) { S.t += v / 30; S.x = to ? to() : centre(S.t); S.y = height(S.x, S.t); D.update(1 / 30, S, off, true); } };
  go(20, 20); assert.ok(D.big, 'something enormous goes by'); assert.equal(D.see, null); go(16, 1); assert.ok(D.see, 'they come'); assert.equal(U.uWarp.value.w, 0);
  for (let i = 0; i < 600 && !D.wave; i++) go(1 / 30, 12, () => D.see ? D.see.x : centre(S.t)); assert.deepEqual(said, ['met', 'shift'], 'you ran into them'); go(6, 20); assert.ok(U.uWarp.value.w > 3000 && U.uBack.value.w < 0 && D.k > .9, 'everything is papered'); assert.equal(D.touch(0, 0, 0), false, 'one at a time');
  go(32, 20); assert.equal(D.wave, null); assert.equal(U.uWarp.value.w, 0); assert.equal(D.k, 0); assert.equal(said.at(-1), 'back');
  D.see = null; D.next = 0; D.update(1 / 30, S, off, false); assert.equal(D.see, null, 'not while nobody is riding'); go(.1, 20); assert.ok(D.see); for (let i = 0; i < 600 && D.see; i++) go(1 / 30, 24, () => D.see.x + 4); assert.equal(D.see, null, 'you can go round'); assert.equal(D.wave, null);
});

test('the dream papers the sky and nothing else', async () => {
  const m = await load('shaders.js'); for (const s of [m.cityMaterial(), m.terrainMaterial(), m.terrainMaterial(true), m.solidMaterial({ rock: true }), m.solidMaterial({ crag: true })]) assert.equal(s.fragmentShader.match(/print_\(/g).length, 1, 'there, but never used');
  assert.match(fs.readFileSync(path.join(DIR, 'sky.js'), 'utf8'), /uWarp\.w > 0\.[\s\S]*print_\(/);
});

test('a thumb bends only where and as far as a thumb does', async () => {
  const { THUMB, pose, aim } = await load('hand.js'), DEG = 180 / Math.PI, sub = (a, b) => a.map((v, i) => v - b[i]), bend = (a, b) => Math.acos(Math.min(1, a.reduce((s, v, i) => s + v * b[i], 0) / Math.hypot(...a) / Math.hypot(...b))) * DEG;
  const check = (p, why) => { const s = [0, 1, 2].map(i => sub(p[i + 1], p[i])), out = Math.atan2(-s[0][0], -s[0][2]) * DEG; assert.ok(out > -8 && out < 64, `${why}: it stands ${out.toFixed(0)} degrees out`); assert.ok(bend(s[0], s[1]) < 41 && bend(s[1], s[2]) < 36, `${why}: folded too far`); };
  for (const tip of [[.1, .1, .1], [-.1, .05, .1], [0, 0, 0], [-.026, -.009, .030], [0, -.2, .1], [.05, .02, -.2]]) check(pose(aim(tip)).p, `asked for ${tip}`); assert.ok(THUMB.every(([a, b]) => b - a < 1.3));
  const pen = new Proxy(function () {}, { get: (_, k) => k === 'measureText' ? () => ({ width: 1 }) : k === Symbol.toPrimitive ? () => 0 : pen, set: () => true, apply: () => pen }), had = global.document; global.document = { createElement: () => ({ getContext: () => pen }) };
  try {
    const { Held, ITEMS } = await load('items.js'), THREE = await load('three.module.min.js'), held = new Held(new THREE.Group()), where = { x: 0, y: 0, z: 0, wide: 1, zoom: 1, hide: false }, cam = new THREE.Vector3();
    for (const [i, d] of ITEMS.entries()) for (const [k, c] of d.clips.entries()) { held.take(i); held.inspect(k); let last; for (let n = 0; n < c.d * 60; n++) { held.update(1 / 60, where, cam); const p = held.hand.chains[4].p, u = sub(p[1], p[0]); check(p, `${d.name} ${k} at ${(n / 60).toFixed(2)}s`); if (last && n > 30) assert.ok(bend(last, u) < 24, `${d.name} ${k} at ${(n / 60).toFixed(2)}s: it jumps ${bend(last, u).toFixed(0)} degrees in a frame`); last = u; } }
  } finally { global.document = had; }
});

test('a crash stops you without throwing your head round, whichever way you were riding', async () => {
  const { Ride } = await load('ride.js'), { Glide } = await load('glide.js'), { height, centre, heading } = await load('path.js'), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  for (const [kind, side, back] of [['pine', .02, 0], ['pine', .2, 0], ['rock', .6, 0], ['rock', .6, 1], ['crag', 1.5, 0]]) {
    const S = new Ride(300), G = new Glide(), t = 312, x = centre(300) + Math.tan(heading(300)) * 12 + side, o = { kind, x, t, y: height(x, t) - .2, s: 1, ry: 0, rad: 1 }, seen = []; let hit = 0; S.v = 24; if (back) S.face = S.spun = Math.PI; S.on = w => { if (w === (kind === 'crag' ? 'scrape' : 'smash')) hit++; };
    for (let f = 0; f < 240; f++) { if (!hit) S.th = S.dir = heading(300); for (let q = 0; q < 2; q++) S.step(1 / 120, I, { hits: [o] }); G.update(1 / 60, S, { pitch: 0, yaw: S.dir + (S.th - S.dir) * .6 - S.jolt, lean: 0, tall: 1.44, side: 0, fov: 0 }); seen.push(G.yaw.x - S.spun); }
    const fast = Math.max(...seen.slice(1).map((v, i) => Math.abs(v - seen[i]) * 60)); assert.ok(hit, kind); assert.ok(fast < 1.6, `${kind} ${side}: ${fast.toFixed(1)} rad/s`); assert.ok(S.t > 335 && S.v > 15, `${kind} ${side}: and on you go`);
  }
});

test('tipping the phone to the right steers right, however it is held', async () => {
  const { lean, steer } = await load('tilt.js');
  for (const beta of [0, 30, 60, 85]) { assert.ok(Math.abs(lean(beta, 0)) < .01, 'level is straight on'); assert.ok(lean(beta, 20) > 1 && lean(beta, -20) < -1, `upright, ${beta} degrees back`); }
  assert.ok(lean(20, -40, 90) > 10 && lean(-20, -40, 90) < -10 && Math.abs(lean(0, -40, 90)) < .01, 'on its left side'); assert.ok(lean(-20, 40, 270) > 10 && lean(20, 40, 270) < -10, 'on its right side'); assert.ok(lean(-20, 40, -90) > 10, 'as older iPhones say it');
  assert.equal(steer(2), 0); assert.equal(steer(40), 1); assert.equal(steer(-40), -1); assert.ok(steer(8) > .05 && steer(8) < .3, 'fine near the middle');
});

test('the halls stand well off the slope with nothing solid about them, and small rocks never stop you', async () => {
  globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ width: 1, addColorStop() {} }), set: () => true }) }) };
  const { Terrain } = await load('terrain.js'), { centre } = await load('path.js'), seen = {};
  for (let k = 0; k < 1500; k++) for (const o of Terrain.prototype.things.call({}, k)) {
    if (o.kind === 'rock' && o.s <= 1.3) assert.equal(o.rad, 0, 'a small rock you can hit');
    if (!o.far) { assert.ok(!/^(cog\d)?(library|store|room)$/.test(o.kind)); continue; } seen[o.kind] = 1 + (seen[o.kind] || 0); assert.equal(o.rad, 0);
    const off = Math.abs(o.x - centre(o.t)); assert.ok(off > 85, `${o.kind} only ${off.toFixed(0)} m from the run at ${o.t.toFixed(0)}`); }
  for (const k of ['library', 'store', 'room']) { assert.ok(seen[k] > 3, `${k}: ${seen[k]}`); assert.equal(seen['cog0' + k], seen[k]); assert.equal(seen['cog1' + k], 2 * seen[k]); }
});

test('a hall is grown out of smaller ones, whole, and no bigger than it has to be', async () => {
  const { grown, cog, HALL, TURN } = await load('halls.js');
  for (const k of ['library', 'store', 'room']) for (const g of [grown(k), cog(k, 0), cog(k, 1)]) {
    const { position: p, normal: n, color: c } = g.attributes; assert.equal(p.count, n.count); assert.equal(p.count, c.count); for (const a of [p, n, c]) assert.ok(a.array.every(Number.isFinite)); let top = 0; for (const i of g.index.array) if (i > top) top = i; assert.ok(top < p.count);
    let odd = 0; const I = g.index.array, P = p.array, N = n.array; for (let q = 0; q < I.length; q += 3) { const [a, b, d] = [I[q] * 3, I[q + 1] * 3, I[q + 2] * 3], u = [0, 1, 2].map(i => P[b + i] - P[a + i]), v = [0, 1, 2].map(i => P[d + i] - P[a + i]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (m[0] * N[a] + m[1] * N[a + 1] + m[2] * N[a + 2] < -1e-3 * Math.hypot(...m) * 127) odd++; } assert.equal(odd, 0, `${k}: ${odd} faces inside out`); }
  const v = grown('store').attributes.position.count; assert.ok(v > 120000 && v < 300000, `${v}`);
  const [big, ...small] = HALL.cogs; for (const [x, y, , s] of small) { const gap = Math.hypot(x - big[0], y - big[1]) - 35 - 11 * s; assert.ok(gap > -1 && gap < 5, `the teeth are ${gap.toFixed(1)} apart`); } assert.ok(Math.abs(TURN[0] * 64 + TURN[1] * 20) < .01, 'they turn against each other at the pace their teeth allow');
});

test('things dissolve in and out: the near and the far version share out every pixel between them', async () => {
  const { BAYER, cityMaterial, terrainMaterial } = await load('shaders.js');
  // the same sum the shader does, in whole numbers: 64 thresholds, each used once
  const at = (X, Y) => { const x = X ^ Y, y = Y; return (x & 1) << 5 | (y & 1) << 4 | (x & 2) << 2 | (y & 2) << 1 | (x & 4) >> 1 | (y & 4) >> 2; }, all = new Set(); for (let i = 0; i < 64; i++) all.add(at(i & 7, i >> 3)); assert.equal(all.size, 64);
  assert.match(BAYER, /\(x & 1\) << 5 \| \(y & 1\) << 4 \| \(x & 2\) << 2 \| \(y & 2\) << 1 \| \(x & 4\) >> 1 \| \(y & 4\) >> 2/);
  for (const m of [cityMaterial(false, true), terrainMaterial()]) assert.match(m.fragmentShader, /float q = bayer\(gl_FragCoord\.xy\); if \(q < \w+\.x \|\| q >= \w+\.y\) discard;/); assert.equal(cityMaterial().defines.FADE, undefined);
});

test('a train goes over now and then, high above the roofs, and a rainbow comes and goes by day', async () => {
  const { Dream } = await load('dream.js'), { U } = await load('shaders.js'), THREE = await load('three.module.min.js'), { centre, height, CELL } = await load('path.js'), said = [], D = new Dream(new THREE.Scene(), (w, p) => said.push([w, p])), T = D.train, off = new THREE.Vector3();
  const S = { t: 500, x: centre(500), y: height(centre(500), 500), v: 20, dream: 0 }, go = (sec, v, each) => { for (let i = 0; i < sec * 15; i++) { S.t += v / 15; S.x = centre(S.t); S.y = height(S.x, S.t); D.see = null; D.next = 99; D.update(1 / 15, S, off, true); each?.(); } }, night = U.uNight.value; U.uNight.value = 0;
  try {
    let trains = 0, over = 1e9, was = null, bows = 0, lit = 0, most = 0, met = 0, last = 0; go(1800, 22, () => {
      if (T.now && T.now !== was) { trains++; const mid = T.now.T / CELL % 1; assert.ok(Math.abs(mid - .5) < 1e-6, 'between the beams'); assert.ok(T.now.T - S.t > 1300, 'it is never put down in front of you'); } was = T.now;
      if (T.now) over = Math.min(over, T.at(0)[1] - height(centre(T.now.T), T.now.T)); if (T.now && T.now.go > 0) met = Math.max(met, T.now.go);
      const w = U.uBow.value.w; assert.ok(Math.abs(w - last) < .05, 'it fades'); if (w > 0 && !last) bows++; if (w > 0) lit++; most = Math.max(most, w); last = w; for (const o of [T.line, T.engine, T.coaches, T.last, T.steam]) if (o.visible && S.t % 7 < 1.5) assert.ok(!o.instanceMatrix.array.some(Number.isNaN)); });
    assert.ok(trains >= 5 && trains <= 11, `${trains} trains in half an hour`); assert.ok(over > 250, `${over | 0} m up`); assert.ok(met > 2 * 1170, 'it gets all the way across'); assert.equal(said.filter(s => s[0] === 'train').length, trains - (T.now && T.now.go === null ? 1 : 0));
    assert.ok(bows >= 3 && bows <= 8 && most > .99, `${bows} rainbows`); assert.ok(lit / 15 / 1800 < .25, 'and mostly there is none'); assert.ok(Math.abs(Math.hypot(...U.uBow.value.toArray().slice(0, 3)) - 1) < 1e-6);
    D.bow = 0; U.uBow.value.w = 0; U.uNight.value = 1; D.nextBow = 0; go(20, 22); assert.equal(U.uBow.value.w, 0, 'not at night'); S.t += 40000; go(.2, 20); assert.equal(T.now, null, 'and it is let go if you are suddenly somewhere else');
  } finally { U.uNight.value = night; U.uBow.value.w = 0; }
});

test('no shader squares something that may be negative with pow, which is undefined on a real card', () => {
  for (const f of ['shaders.js', 'sky.js', 'post.js', 'snow.js', 'textures.js']) { const s = fs.readFileSync(path.join(DIR, f), 'utf8'); assert.doesNotMatch(s, /[^.\w]pow\(\([^()]* - [^()]*\)[^(),]*, (?:vec3\()?2\./, f); }
});

test('every few minutes the run goes through a cathedral: level, clear, and out over a jump into the next place', async () => {
  const P = await load('path.js'), { Terrain } = await load('terrain.js');
  try {
    for (const s of [0, 1, 2, 9]) { P.reseed(s); const at = []; for (let n = 1; n < 40; n++) { const q = P.nave(n * P.ZONE); if (q && !q.alley) at.push(q.n); assert.equal(P.nave(n * P.ZONE + 100), q); } assert.ok(at[0] <= 2); for (let i = 1; i < at.length; i++) assert.ok([2, 3].includes(at[i] - at[i - 1]), 'rare, but not too rare'); }
    P.reseed(0); const n = P.nave(P.ZONE); assert.equal(n.to - n.from, P.LONG); assert.ok(P.kicker(n.to - .5) > 2.5, 'a jump at the end'); assert.equal(P.kicker(n.from - 2), 0, 'and none in the doorway');
    for (let t = n.from; t < n.to - 22; t += 3) for (const d of [-8, -5, 0, 5, 8]) assert.ok(Math.abs(P.height(P.centre(t) + d, t) - P.base(t)) < .95, `level at ${t | 0}, ${d}`);
    for (let t = n.from - 70; t < n.to + 60; t += .5) assert.ok(Math.abs(P.base(t + .5) - P.base(t)) < .45, 'no step in the ground');
    const things = Terrain.prototype.things; for (let k = Math.floor((n.from - 40) / 48); k <= Math.ceil(n.to / 48); k++) for (const o of things.call({}, k)) if (o.t > n.from - 20 && o.t < n.to + 10 && o.kind !== 'rail') assert.ok(Math.abs(o.x - P.centre(o.t)) > 27, `a ${o.kind} in the aisle`);
  } finally { P.reseed(0); }
});

test('you slide along its walls, however you ride at them, and never go through or get stuck', async () => {
  const { Ride } = await load('ride.js'), { nave, centre, height, base, heading, ZONE } = await load('path.js'), n = nave(ZONE), none = () => ({ l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, pitch: 0, boost: 0 });
  for (const [name, start, drive] of [['leaning on the left', 0, i => { i.l = 1; }], ['leaning on the right', 0, i => { i.r = 1; }], ['weaving', 0, (i, c) => { i.axis = Math.sin(c * 1.7); }], ['jumping all the way', 0, (i, c) => { i.jump = c % 1 < .6 ? 1 : 0; if (c % 1 >= .6 && c % 1 < .612) i.pop = 1; i.axis = Math.sin(c); i.boost = 1; }], ['coming in wide', 13, () => {}], ['coming in wide on the other side', -12, () => {}]]) {
    const S = new Ride(n.from - 40); S.x += start; S.y = height(S.x, S.t); S.white = 0; S.v = 24; const said = []; S.on = w => said.push(w); let c = 0, slow = 0, wide = 0; for (; S.t < n.to + 5 && c < 70; c += 1 / 90) { const i = none(); if (S.t > n.from + 4) drive(i, c); const was = S.t; S.step(1 / 90, i, { clock: c }); assert.ok(Number.isFinite(S.x + S.y + S.v)); if (S.t > n.from + 1 && S.t < n.to) { wide = Math.max(wide, Math.abs(S.x - centre(S.t))); assert.ok(S.y - base(S.t) < 16, `${name}: under the vault`); if (S.t - was < .02) slow += 1 / 90; } }
    assert.ok(S.t >= n.to + 5, `${name}: out the other end, not ${S.t - n.from | 0} m in`); assert.ok(wide < 8.17, `${name}: ${wide}`); assert.ok(slow < 1.5, `${name}: hung up for ${slow} s`); assert.ok(c < 60, `${name}: ${c} s`); assert.ok(!said.includes('fall') && !said.includes('free'), `${name}: ${said}`);
  }
  // hands off, at speed, over the jump
  const S = new Ride(n.to - 90); S.white = 0; S.v = 30; let air = 0; for (let c = 0; c < 8; c += 1 / 90) { S.step(1 / 90, none(), { clock: c }); air = Math.max(air, S.air); } assert.ok(air > 1.3, `${air} s in the air`);
  // round the outside: the wall is there from that side too
  const O = new Ride(n.from + 60); O.x = centre(O.t) + 40; O.y = height(O.x, O.t); O.white = 0; O.v = 15; O.th = O.dir = heading(O.t) - .8; for (let c = 0; c < 4; c += 1 / 90) { O.step(1 / 90, none(), { clock: c }); if (O.t < n.to) assert.ok(O.x - centre(O.t) > 22, 'not in through the side'); }
});

test('the cathedral is made of sound geometry, and no more of it than it needs', async () => {
  const { bay, shell, front, figure } = await load('nave.js'), people = [0, 1, 2, 3].map(i => [.036, .066, .13].map(s => figure(i, s))), ok = (g, most, name) => {
    const p = g.attributes.position, tris = g.index.count / 3; assert.ok(tris > 500 && tris < most, `${name}: ${tris}`);
    for (const k in g.attributes) assert.ok(g.attributes[k].array.every(Number.isFinite), `${name}: ${k}`); assert.ok(g.index.array.every(i => i < p.count), name);
  };
  for (let k = 0; k < 6; k++) [140e3, 50e3, 9e3].forEach((most, l) => ok(bay(k, l, people), most, `bay ${k}, ${l}`));
  [12e3, 2e3].forEach((most, l) => ok(shell(l), most, `shell ${l}`)); [300e3, 120e3].forEach((most, l) => ok(front(l, people), most, `front ${l}`));
  // nothing of the bays stands where you ride
  for (let k = 0; k < 6; k++) { const p = bay(k, 0, people).attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > .5 && p.getY(i) < 6) assert.ok(Math.abs(p.getX(i)) > 8.17, `bay ${k}: something at ${p.getX(i)}, ${p.getY(i)}`); }
});

test('somebody new has one plain thing, and finds the rest, each of them once', async () => {
  const { ITEMS, FINISHES, starter, nextFind } = await load('items.js'), rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  const first = new Set(); for (let i = 0; i < 200; i++) { const f = starter(rnd()); assert.deepEqual(f.filter(l => l.length), [[0]]); first.add(f.findIndex(l => l.length)); } assert.equal(first.size, ITEMS.length, 'any of them'); assert.equal(starter(1).filter(l => l.length).length, 1);
  const f = starter(0); let n = 0, all = 0, got; while ((got = nextFind(f, rnd()))) { const [i, q] = got; assert.ok(!f[i].includes(q)); assert.ok(q === 0 || f[i].length, 'no finish for a thing you haven\'t got'); f[i].push(q); n++; if (!all && f.every(l => l.length)) all = n; }
  assert.equal(n, ITEMS.length * FINISHES.length - 1); assert.ok(all < 24, `all seven after ${all}`);
});

test('the spider walks: its feet stay where they are put, off the run, and it goes over you and away', async () => {
  const { Spider, HIPS, femur, shank, trunk, lantern, lamp } = await load('spider.js'), THREE = await load('three.module.min.js'), { centre, height, base, nave, CELL } = await load('path.js');
  for (const [g, most] of [[femur(), 9e3], [shank(), 10e3], [trunk(), 7e4], [lantern(), 8e4], [lamp(), 4e3]]) { assert.ok(g.index.count / 3 < most); for (const k in g.attributes) assert.ok(g.attributes[k].array.every(Number.isFinite), k); }
  for (let t = 0; t < 30000; t += 97) { const q = Spider.place(t); if (q == null) continue; assert.ok(q >= t + 470 && q % CELL > 170 && q % CELL < 545); const n = nave(q); assert.ok(!n || q < n.from - 320 || q > n.to + 190, 'not on a cathedral'); }
  const off = { x: 0, y: 0, z: 0 }; for (const [side, v, fps] of [[1, 22, 60], [-1, 34, 60], [1, 14, 30]]) {
    let steps = 0, seen = 0, short = 0; const s = new Spider(new THREE.Group(), k => { if (k === 'stomp') steps++; }), S = { x: 0, y: 0, t: 400 }; s.start(Spider.place(400), side); let over = 1e9, was = null, pos = null;
    for (let i = 0; i < 90 * fps && s.now; i++) {
      S.t += v / fps; S.x = centre(S.t); S.y = height(S.x, S.t); s.update(1 / fps, S, off); if (!s.now) break; const at = s.feet.map(f => f.p.clone()), P = s.pos.clone();
      if (was) s.feet.forEach((f, k) => { const d = at[k].distanceTo(was[k].p); if (f.u < 0 && was[k].u < 0) assert.ok(d < 1e-9, 'a foot that is down slid'); else assert.ok(d < 110 / fps, `a foot jumped ${d}`); s.feet.forEach((f, k) => assert.ok(s.knees[k].distanceTo(was[k].knee) < 230 / fps, `knee ${k} snapped`)); }); if (pos) assert.ok(P.distanceTo(pos) < 40 / fps, `the body jumped ${P.distanceTo(pos)}`);
      for (const [k, f] of s.feet.entries()) { if (f.u < 0) assert.ok(Math.abs(f.p.x - centre(-f.p.z)) > 13.9, 'a foot on the run'); assert.ok(Number.isFinite(f.at.x + f.at.y + f.at.z + s.knees[k].y)); if (Math.abs(s.x) < 50) assert.ok(s.knees[k].y > Math.min(f.at.y, f.hip.y), `knee ${k} the wrong way`); }
      if (s.t - S.t < 200 && s.t - S.t > -60) for (const f of s.feet) { seen++; if (f.at.distanceTo(f.p) > 1.5) short++; }
      assert.ok(s.feet.filter(f => f.u < 0).length >= 4, 'at least four of them down'); if (Math.abs(s.t - S.t) < 12) over = Math.min(over, Math.abs(s.x)); if (Math.abs(s.x) < 40) assert.ok(s.pos.y - base(s.t) > 22, `room underneath: ${s.pos.y - base(s.t)}`);
      was = s.feet.map((f, k) => ({ p: f.p.clone(), u: f.u, knee: s.knees[k].clone() })); pos = P;
    }
    assert.ok(!s.now, 'it goes'); assert.ok(short / seen < .02, `legs that don't reach their feet, ${short} of ${seen}`); assert.ok(steps > 30, `${steps} steps`); assert.ok(over < 45, `it was ${over} m to the side`); assert.equal(HIPS.length, 8);
  }
});

test('PS1 Light is fixed at every detail level, with no menu or shortcut override', async () => {
  const { Post } = await load('post.js');
  assert.equal(Post.prototype.cells(540), 1.75);
  assert.equal(Post.prototype.cells(1080), 3);
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'dream-slope.html'), 'utf8'), /id="look"|<kbd>L<\/kbd>/);
  assert.doesNotMatch(fs.readFileSync(path.join(DIR, 'main.js'), 'utf8'), /KeyL|dream-slope-look|post\.look|Q\.get\('look'\)/);
});

test('what is in focus: your hand while you fidget, and never at the cost of seeing where you are going', async () => {
  const { focus } = await load('post.js'), at = (F, z) => F.r * (z > F.b ? 1 - F.b / z : z < F.a ? -Math.min(F.a / z - 1, 1) * F.near : 0); // the biggest disc is a part of the height of the picture
  { assert.equal(focus({ fidget: 1, on: false }).r, 0, 'off is off'); for (const chase of [false, true]) for (const ground of [0, 1]) { let was = null; for (let i = 0; i <= 100; i++) { const F = focus({ fidget: i / 100, ground, chase }); for (const k of ['r', 'a', 'b', 'near']) assert.ok(Number.isFinite(F[k]) && F[k] >= 0); assert.ok(F.a < F.b && F.r <= .0042, 'subtle'); if (was) for (const z of [3, 20, 80, 1e4]) assert.ok(Math.abs(at(F, z) - at(was, z)) < .0016, 'it eases'); was = F; } } }
  assert.equal(focus({}).r, 0, 'nothing is blurred until you look down'); const down = focus({ fidget: 1, ground: 1 }), up = focus({ fidget: 1, ground: 0 }); assert.ok(up.r < .0025 && down.r < .0017, 'only a little'); assert.equal(at(up, 25), 0); assert.equal(at(down, 70), 0, 'the next few seconds of snow stay sharp'); assert.ok(at(down, 140) * 1080 < 1, 'and what is past it can still be made out'); assert.ok(at(up, 300) > at(down, 300) * 1.5, 'more of it in the air');
});

test('beside the run there are things to ride: flagged, clear, and off the cliffs', async () => {
  const P = await load('path.js'), { Terrain } = await load('terrain.js'), T = Object.create(Terrain.prototype); try {
    for (const seed of [0, 1, 2]) { P.reseed(seed); const kinds = {}; let n = 0; for (let t = 400; t < 12000; t += P.BESIDE) { const e = P.extra(t); if (!e) continue; n++; kinds[e.kind] = 1; assert.ok(!P.indoors(e.t) && Math.abs(e.off) > 9 && Math.abs(e.off) < 14); if (e.kind === 'kick') assert.ok(P.height(P.centre(e.t) + e.off, e.t - .1) - P.height(P.centre(e.t) + e.off, e.t + 2) > 1.2, 'a lip to leave from');
        for (const o of T.between(e.t - 26, e.t + 30)) if (o.rad && P.lane(o.x, o.t) > .5) assert.fail(`${seed} ${e.t | 0}: a ${o.kind} in the way`); }
      assert.ok(n > 25, `only ${n}`); assert.equal(Object.keys(kinds).length, 4); } } finally { P.reseed(0); }
});
test('the right stick gives a glance: nothing for a wobble, a little for a little, never right round', async () => {
  const { glance } = await load('glide.js'), a = v => Math.abs(glance(v, 0).x); assert.equal(a(.18), 0); assert.ok(a(.5) < .25 && a(.5) > .05, `${a(.5)}`); assert.ok(a(1) > .9 && a(1) < 1.05); assert.ok(Math.abs(glance(0, 1).y) < .35); assert.ok(glance(0, 0, true).x > 3);
});
test('jump assist can be turned off, and then a jump goes where it was pointed', async () => {
  const { Ride } = await load('ride.js'), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, fly = on => { const S = new Ride(400); S.assist = on; S.v = 24; S.dir = S.th = S.th + .25; S.leave(8); const was = S.dir; for (let i = 0; i < 20; i++) S.step(1 / 60, { ...I }, { hits: [] }); return Math.abs(S.dir - was); };
  assert.ok(fly(true) > .02, 'on'); assert.ok(fly(false) < 1e-6, 'off');
});
test('no roof comes up through the floor of a cathedral', async () => {
  const P = await load('path.js'), { Lattice } = await load('lattice.js'), THREE = await load('three.module.min.js'), L = new Lattice(new THREE.Material()), C = P.CELL; try {
    for (const seed of [0, 2, 4, 5]) { P.reseed(seed); L.cache.clear(); for (let n = 1; n < 9; n++) { const q = P.nave(n * P.ZONE); if (!q || q.n !== n) continue; const t = n * P.ZONE, X = Math.floor(P.centre(t) / C), Y = Math.floor(P.base(t) / C);
      for (const j of [Y - 1, Y, Y + 1]) for (const i of [X - 1, X, X + 1]) for (const b of L.cell(i, j, n * 4).list) { const at = n * P.ZONE - b.z, up = b.y + j * C - P.base(at); if (b.s === 1 && Math.abs(b.x + i * C - P.centre(at)) < 60 && at < q.to + 20 && Math.abs(up) < 100) assert.ok(up <= -87, `${seed} ${n}: ${up.toFixed(0)}`); } } } } finally { P.reseed(0); }
});

test('you can get off a slide: lean off the pipe, or jump or steer over the side of the chute, and it lets you go', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { ways } = await slides(), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }; try {
    P.reseed(0); let w; for (let k = 1; k < 40 && !w; k++) w = ways.look(k); for (const assist of [true, false]) for (const how of ['pipe', 'jump', 'lip', 'air']) { const S = new Ride(w.c - 90), did = []; S.assist = assist; S.v = 24; S.on = e => did.push(e); let at = 0, T = 0, off = 0; for (; T < 40 && !did.includes('fall'); T += 1 / 60) { const q = { ...I };
        if (S.grind && how === 'pipe') { q.axis = 1; at ||= T; } else if (S.way) { at ||= T; if (T - at > 2) { q.axis = how === 'air' && !S.air ? 0 : 1; if (how === 'jump' && !off || how === 'air' && !S.air) q.pop = off = 1; } } else if (!S.air && !S.grind && !at) q.axis = Math.max(-1, Math.min(1, (Math.atan((P.centre(S.t + 20) - S.x) / 20) - S.th) * 3));
        const px = S.x, py = S.y, pt = S.t; S.step(1 / 60, q, {}); if (!S.dream) assert.ok(Math.hypot(S.x - px, S.y - py, S.t - pt) < S.v / 60 * 1.7 + .5, `${how}: thrown`); if (how === 'pipe' && at && T - at > 2) break; if (how !== 'pipe' && did.includes('over')) break; }
      assert.ok(did.includes('grind'), 'got on'); if (how === 'pipe') assert.ok(!S.grind && !S.way, `${assist} still on the pipe`); else assert.ok(did.includes('over') && !S.way, `${assist} ${how}: ${did}`); }
  } finally { P.reseed(0); }
});

test('you can go round the outside of the cathedral or the alley, on either side, without being pushed in or stuck', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { Terrain } = await load('terrain.js'), { Lattice } = await load('lattice.js'), THREE = await load('three.module.min.js'), T = Object.create(Terrain.prototype), L = new Lattice(new THREE.Material()), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }; let seen = 0;
  try { for (const seed of [0, 2]) for (const k of [1, 2, 4]) { P.reseed(seed); L.cache.clear(); const n = P.nave(k * P.ZONE); if (!n || n.n !== k) continue; seen++; const hits = T.between(n.from - 120, n.to + 40).filter(o => o.rad);
    for (const [start, want] of [[0, 40], [0, -40], [12, 45], [-12, -45], [30, 40], [-30, -40]]) { const S = new Ride(n.from - (start ? 70 : 110)), did = []; S.x += start; S.y = P.height(S.x, S.t); S.v = 24; S.on = e => did.push(e); let c = 0, f = 0, slow = 0, near = []; for (; S.t < n.to + 5 && c < 60; c += 1 / 60) { if (f++ % 6 === 0) near = L.around(S.x, S.y, S.t); const was = S.t; S.step(1 / 60, { ...I, axis: Math.max(-1, Math.min(1, (Math.atan((P.centre(S.t + 24) + want - S.x) / 24) - S.th) * 3)) }, { hits: hits.filter(o => Math.abs(o.t - S.t) < 12), solids: near, clock: c }); if (S.t - was < .04) slow += 1 / 60; if (S.t > n.from + 2 && S.t < n.to) assert.ok(Math.abs(S.x - P.centre(S.t)) > 13, `${seed} ${k} ${start} ${want}: ended up inside`); }
      assert.ok(c < 45 && slow < 1.2, `${seed} ${k} ${want}: ${c.toFixed(0)} s, stuck for ${slow.toFixed(1)}`); assert.ok(!did.includes('fall') && !did.includes('free'), `${did}`); } } assert.ok(seen > 2); } finally { P.reseed(0); }
});
test('the alley: turns up, is sound and stays off the run, and its jumps put you on its ducts', async () => {
  const A = await load('alley.js'), P = await load('path.js'), { Ride } = await load('ride.js'), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  for (let k = 0; k < A.KINDS; k++) [26e3, 17e3, 5e3].forEach((most, l) => { const g = A.bay(k, l), p = g.attributes.position; assert.ok(g.index.count / 3 < most, `${k} ${l}: ${g.index.count / 3}`); for (const a in g.attributes) assert.ok(g.attributes[a].array.every(Number.isFinite), a); for (let i = 0; i < p.count; i++) { const x = Math.abs(p.getX(i)), y = p.getY(i); if (y > .6 && y < 2.4) assert.ok(x > 8.17, `${k}: ${x} ${y}`); if (y > 2 && y < 10.2 && x < 5) assert.fail(`${k}: something in the way at ${p.getX(i)}, ${y}`); } });
  for (const l of [0, 1]) { const g = A.front(l), p = g.attributes.position, k = g.attributes.kind; for (const i of g.index.array) if (k.getX(i) === 13) assert.ok(p.getY(i) > 20, 'no back wall across the shops inside'); }
  for (const g of [A.front(0), A.front(1), A.gate(), A.duct(true), A.duct(false)]) for (const a in g.attributes) assert.ok(g.attributes[a].array.every(Number.isFinite), a);
  try { for (const seed of [0, 1, 2, 5]) { P.reseed(seed); let n; for (let k = 1; k < 3 && !n; k++) { const q = P.nave(k * P.ZONE); if (q?.alley) n = q; } assert.ok(n, 'one early on'); assert.ok(P.kicker(n.to - .5) > 2.5, 'a jump at the end');
    for (const v of [18, 26, 36]) for (const [i, j] of [[0, 0], [2, 1]]) { const S = new Ride(n.from + P.JUMPS[j] - 64), did = []; S.v = v; S.on = e => did.push(e); let on = 0; for (let T = 0; T < 7 && S.t < n.from + P.DUCTS[i].to + 10; T += 1 / 60) { S.step(1 / 60, { ...I, axis: Math.max(-1, Math.min(1, (Math.atan((P.centre(S.t + 14) - S.x) / 14) - S.th) * 3)) }, {}); if (S.grind) on++; } assert.ok(on > 20, `${seed}: at ${v} m/s missed duct ${i}: ${did}`); } } } finally { P.reseed(0); }
});
test('the little train: comes down beside the run clear of everything, and you can ride up on to it and along it', async () => {
  const P = await load('path.js'), { Ride, inside } = await load('ride.js'), { Tramway, CARS, LONG_, HALF, top } = await load('tramway.js'), M = { ...await load('metro.js'), track: (await load('coaches.js')).track }, { Terrain } = await load('terrain.js'), { Lattice } = await load('lattice.js'), THREE = await load('three.module.min.js'), T = Object.create(Terrain.prototype), L = new Lattice(new THREE.Material()), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  for (const g of [M.coach(0), M.coach(1), M.flat(), M.ramp(), M.front(), M.track(), M.coach(0, false), M.flat(0, false), M.ramp(0, false), M.front(0, false)]) for (const a in g.attributes) assert.ok(g.attributes[a].array.every(Number.isFinite), a);
  const roof = (g, z) => { const p = g.attributes.position; let y = -9; for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i) - z) < .4 && Math.abs(p.getX(i)) < 1.05) y = Math.max(y, p.getY(i)); return y; }, first = k => CARS.find(c => c.kind === k); for (const [k, g] of [['coach', M.coach()], ['flat', M.flat()], ['ramp', M.ramp()], ['front', M.front()], ['coach', M.coach(1, false)], ['flat', M.flat(0, false)], ['ramp', M.ramp(0, false)], ['front', M.front(0, false)]]) for (const u of [3, 6, 9, 10.5]) { const c = first(k), z = (c.b - c.a) / 2 - u; assert.ok(Math.abs(roof(g, z) - top(c.a + u)) < .28, `${k} at ${u}: drawn ${roof(g, z).toFixed(2)}, ridden ${top(c.a + u).toFixed(2)}`); }
  try { for (const seed of [0, 1, 2]) { P.reseed(seed); L.cache.clear(); let lines = 0; for (let k = 0; k < 24; k++) { const n = P.tram(k * P.ZONE + P.CELL + 600); if (!n) continue; lines++; const W = new Tramway(); W.line = W.lay(n); assert.ok(!P.indoors(n.from) && !P.indoors(n.to));
      for (let t = n.from + 30; t < n.to - 30; t += 6) { const q = W.at(t); assert.ok(q.y > P.height(q.x, t) + .1, `${seed} ${k} ${t}: under the snow`); if (t > n.near && t < n.far) assert.ok(Math.abs(q.g) < .55 && q.y < P.height(q.x, t) + 2.2, `${seed} ${k} ${t - n.from | 0}: ${q.g}, ${q.y - P.height(q.x, t)}`); for (const b of L.around(q.x, q.y + 2, t)) assert.ok(!inside(b, q.x, t, q.y + 2.5, 1.5), `${seed} ${k} ${t - n.from | 0}: through a street`); }
      for (const o of T.between(n.near, n.far)) if (o.rad && !o.far) assert.ok(Math.abs(P.centre(o.t) - P.TRAM - o.x) > HALF + .2, `a ${o.kind} on the line`);
      if (lines < 4) for (const v of [15, 26, 38]) for (const assist of [true, false]) { const S = new Ride(n.up - 100), did = new Set(); S.assist = assist; S.v = v; S.tram = W; W.line = null; W.done = 0; S.on = e => did.add(e); let on = 0, far = 0; for (let c = 0; c < 80 && S.t < n.down + 60; c += 1 / 60) { const to = W.line && S.t > n.near - 60 && S.t < n.far - 150 ? W.at(S.t + 16).x : P.centre(S.t + 16), s = S.rode && !S.roof ? 0 : Math.max(-1, Math.min(1, (Math.atan((to - S.x) / 16) - S.th) * 3)); W.update(1 / 60, S); S.step(1 / 60, { ...I, axis: S.roof && assist ? 0 : s }, { clock: c }); assert.ok(Number.isFinite(S.x + S.y + S.v)); if (S.roof) { on += 1 / 60; far = Math.max(far, S.roof.u); } }
        assert.ok(on > (assist ? 8 : 2.5), `${seed} ${k}, ${v} m/s, assist ${assist}: on it ${on.toFixed(1)} s, as far as ${far | 0} of ${LONG_ | 0}`); assert.ok(!S.roof && !did.has('fall'), 'and off again'); } }
    assert.ok(lines >= 2, `${lines} in 69 km`); } } finally { P.reseed(0); }
});
test('a jump off the roof of the train takes you off it, and so does the end of the line, in the dark, once', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { Tramway } = await load('tramway.js'), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  try { P.reseed(0); let n; for (let k = 0; !n; k++) n = P.tram(k * P.ZONE + P.CELL + 600);
    for (const u of [20, 34, 60, 80]) for (const end of [false, true]) { const W = new Tramway(), t = end ? n.to + P.FORK - 30 : n.near + 260, S = new Ride(t); W.line = W.lay(n); W.tail = t - u; W.v = 23; const q = W.at(t); let off = 0, ended = 0, high = 0; S.on = e => { if (e === 'alight') ended++; }; Object.assign(S, { x: q.x, y: q.y + 4.4, v: 23, th: q.a, dir: q.a, vy: q.g * 23, air: .4, tram: W, under: end ? n : null }); for (let i = 0; i < 120 && !S.roof; i++) { W.update(1 / 60, S); S.step(1 / 60, { ...I }); }
      assert.ok(S.roof || ended, `${u}: on it`); if (!end) { S.step(1 / 60, { ...I, pop: 1 }); for (let i = 0; i < 12; i++) { W.update(1 / 60, S); S.step(1 / 60, { ...I }); if (!S.roof) off++; high = Math.max(high, S.y - W.find(S).q.y); } assert.ok(off === 12 && high > 1.2, `${u}: ${off} of 12 steps in the air, ${high.toFixed(1)} m up`); } else { for (let i = 0; i < 200; i++) { W.update(1 / 60, S); S.step(1 / 60, { ...I }); } assert.ok(ended === 1, `${u}: put off ${ended} times`); assert.ok(!S.roof && S.under && Math.abs(P.centre(S.t) - P.aside(n, S.t) - S.x) < P.WIDE, `${u}: and still in the part of it that is for you`); } }
  } finally { P.reseed(0); }
});
test('what you can land on holds you, however fast you come down on it and however seldom it is looked at', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { Tramway, HALF, LONG_, CARS, top } = await load('tramway.js'), { CUP } = await load('ways.js'), { ways } = await slides(), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  // let go over the middle of something, and it has to be what stops you. how: anything that was still going on from the last thing you did
  const drop = (what, at, on, below, ways_ = [[0], [.6], [-.6]]) => { for (const fps of [120, 60, 20]) for (const vy of [0, -8, -20, -45]) for (const h of [.5, 4]) for (const v of [12, 30, 48]) for (const [off] of ways_) for (const how of [{}, { loose: 1.4, safe: .6, beside: 1.1 }]) {
    const c = at(off, v), S = new Ride(c.t); Object.assign(S, { x: c.x, y: c.y + h, t: c.t, v, th: c.a, dir: c.a, vy: vy + c.g * v, air: .4, tram: c.W || null }, how); let ok = false; for (let i = 0; i < fps * 3 && !ok && S.air; i++) { c.W?.update(1 / fps, S); S.step(1 / fps, { ...I }); ok = !!on(S); assert.ok(ok || !below(S, c), `${what}: through it at ${vy} m/s down, ${v} along, ${fps} a second${how.loose ? ', having just let go of something' : ''}`); } } };
  try { P.reseed(0); let n; for (let k = 0; !n; k++) n = P.tram(k * P.ZONE + P.CELL + 600);
    for (const c of CARS.filter(c => c.kind !== 'ramp')) drop(`the roof of the train (${c.kind})`, off => { const W = new Tramway(), t = n.near + 260, u = c.a + (c.b - c.a) * .4; W.line = W.lay(n); W.tail = t - u; W.tail += t - W.place(u); W.v = 23; const q = W.at(t); return { W, t, x: q.x + off, y: q.y + top(u), a: q.a, g: q.g }; }, S => S.roof, (S, c) => { const { u, l, q } = c.W.find(S); return Math.abs(l) < HALF - .2 && u > 13 && u < LONG_ - .3 && S.y < q.y + Math.min(...[-.8, 0, .8].map(d => top(u + d))) - .3; });
    const w = ways.first('park'), f = P.flume(w.from + 20), bar = (r, t) => off => ({ t, x: P.centre(t) + r.off + off * .8, y: P.railTop(t, r), a: P.heading(t), g: P.railTop(t + 1, r) - P.railTop(t, r) }), under = r => S => S.t < r.to && Math.abs(S.x - P.centre(S.t) - r.off) < .5 && S.y < P.railTop(S.t, r) - .6; drop('the slide over the path', bar(f, w.from + 16), S => S.grind || S.way, under(f), [[0], [.5]]);
    let a; for (let t = 300; !((a = P.nave(t))?.alley); t += 300); const d = P.rail(a.from + 100); drop('a duct', bar(d, a.from + 84), S => S.grind, under(d), [[0]]); let r; for (let t = 300; !((r = P.rail(t)) && !r.tube && !r.wide && !r.box); t += 5); drop('a rail', bar(r, r.from + 4), S => S.grind, under(r), [[0]]);
    for (const kind of ['park', 'mill']) { const w = ways.first(kind); for (const s of [70, 150]) drop(`the ${kind} slide, out over the drop`, off => { const q = w.at(s, {}); return { t: q.t - Math.sin(q.a) * off * 3, x: q.x + Math.cos(q.a) * off * 3, y: q.y + CUP - Math.sqrt(CUP * CUP - off * off * 9), a: q.a, g: q.g }; }, S => S.way === w, (S, c) => { let y = 1e9, m = 2.3; for (let e = s - 4; e < s + 170 && e < w.len - 12; e += 2) { const q = w.at(e, {}), d = Math.hypot(q.x - S.x, q.t - S.t); if (d < m) { m = d; y = q.y; } } if (y === 1e9) c.out = true; /* off the side of it is another matter */ return !c.out && S.y < y - 1; }); } } finally { P.reseed(0); }
});
test('nothing the game keeps on the rider hides one of the things a rider can do', async () => {
  const { Ride } = await load('ride.js'), fs = require('node:fs'), dir = require('node:path').join(__dirname, '..', 'dream-slope'), does = Object.getOwnPropertyNames(Ride.prototype).filter(k => k !== 'constructor'); assert.ok(does.length > 20);
  const kept = new RegExp(`\\bS\\.(${does.join('|')}) *(?:[-+*/]|\\|\\||\\?\\?)?=(?![=>])`); for (const f of fs.readdirSync(dir)) if (f.endsWith('.js') && !f.startsWith('three')) { const m = kept.exec(fs.readFileSync(`${dir}/${f}`, 'utf8')); assert.ok(!m, `${f}: ${m?.[0]}`); }
});
test('the train is not something you can come up through, or be lifted on to by the end of a coach', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { Tramway, HALF, CARS, top } = await load('tramway.js'), { rng } = await load('util.js'), r = rng(8), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }; let on = 0;
  try { for (let k = 0; k < 260; k++) { P.reseed(k % 3); let n; for (let z = k % 5; !n; z++) n = P.tram(z * P.ZONE + P.CELL + 600); const W = new Tramway(), S = new Ride(n.near + r() * 300), beside = r() < .6, u0 = r.range(20, 115); W.line = W.lay(n); S.tram = W; S.assist = r() < .5; S.v = r.range(15, 35); W.v = S.v; W.tail = S.t - u0; { const q = W.at(S.t), l = beside ? (r() < .5 ? -1 : 1) * r.range(1.8, 3.5) : r.range(-1.1, 1.1); S.x = q.x + l * Math.cos(q.a); S.y = beside ? P.height(S.x, S.t) : q.y + top(W.find(S).u) + .3; if (!beside) { S.air = .01; S.vy = q.g * S.v; } }
    const go = { ...I }; let next = 0; for (let c = 0; c < 9 && S.t < n.far; c += 1 / 60) { if (c > next) { next = c + r.range(.1, .8); go.axis = r() < .3 ? 0 : beside && r() < .5 ? -Math.sign(W.find(S).l) : r.range(-1, 1); go.d = r() < .15 ? 1 : 0; if (!go.jump && r() < .6) go.jump = 1; else { if (go.jump) go.pop = 1; go.jump = 0; } } W.update(1 / 60, S); const was = S.y - W.at(S.t).y, up = S.roof; S.step(1 / 60, go, { clock: c }); if (S.dream) break; const { u, l, q } = W.find(S), y = S.y - q.y; if (u < 13 || u > CARS.at(-1).b - .5) continue;
      if (S.roof) { on++; if (!up) assert.ok(y - was < .75, `${k}: lifted ${(y - was).toFixed(2)} m on to it`); else assert.ok(y - was < 1, `${k}: lifted ${(y - was).toFixed(2)} m along it`); } else assert.ok(Math.abs(l) > HALF - .1 || y > Math.min(...[-1, 0, 1].map(d => top(u + d, l))) - .3, `${k}: inside it, ${y.toFixed(2)} m up at ${u.toFixed(1)}`); } }
    assert.ok(on > 2000, `${on} steps on the roof`); } finally { P.reseed(0); }
});
test('the roof of the train holds you with nobody at the controls too', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { Tramway, CARS, top } = await load('tramway.js'), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  try { P.reseed(0); let n; for (let k = 0; !n; k++) n = P.tram(k * P.ZONE + P.CELL + 600); for (const auto of [false, true]) for (const c of CARS.filter(c => c.kind === 'coach')) { const W = new Tramway(), S = new Ride(0); W.line = W.lay(n); W.tail = n.near + 40; W.v = 23; const t = W.place(c.a + 4), q = W.at(t); Object.assign(S, { tram: W, t, x: q.x, y: q.y + top(c.a + 4) + 1.5, v: 23, vy: q.g * 23 - 9, air: .5, dir: q.a, th: q.a }); for (let i = 0; i < 40 && !S.roof; i++) { W.update(1 / 60, S); S.step(1 / 60, { ...I }, { clock: 0, auto }); } assert.ok(S.roof, `${auto ? 'nobody' : 'somebody'} at the controls, the coach at ${c.a}`); } } finally { P.reseed(0); }
});
test('the train you see is where the train you ride is, and its coaches meet, round every bend', async () => {
  const P = await load('path.js'), { CARS, LONG_, top } = await load('tramway.js'), { Tram } = await load('tram.js'), THREE = await load('three.module.min.js'), tram = new Tram(new THREE.Group(), () => {}), W = tram.way, off = { x: 0, y: 0, z: 0 }, m = new THREE.Matrix4(), v = new THREE.Vector3(), C = tram.cars; let lines = 0;
  try { for (const seed of [0, 1, 2, 3]) { P.reseed(seed); for (let k = 0; k < 24; k++) { const n = P.tram(k * P.ZONE + P.CELL + 600); if (!n) continue; lines++; W.line = W.lay(n); W.v = 23; for (let tail = n.near; tail + LONG_ < n.far; tail += 37) { W.tail = tail; const S = { t: tail, x: P.centre(tail), y: P.height(P.centre(tail), tail) }; tram.update(0, S, off, new THREE.Vector3(S.x, S.y, -S.t)); let turn = 0; const ends = [], at = { coach: 0, other: 0, flat: 0, ramp: 0, front: 0 };
      for (const c of CARS) { const o = c.kind === 'coach' ? turn++ % 2 ? 'other' : 'coach' : c.kind; C[o].getMatrixAt(at[o]++, m); m.elements[3] = m.elements[7] = 0; for (const e of [1, -1]) { v.set(0, 0, e * (c.b - c.a) / 2).applyMatrix4(m); const f = W.find({ t: -v.z, x: v.x, y: v.y }); assert.ok(Math.abs(f.u - (e > 0 ? c.a : c.b)) < .3 && Math.abs(f.l) < .3 && Math.abs(v.y - f.q.y) < .3, `seed ${seed}, ${k}: the end of the ${c.kind} at ${c.a} is drawn ${f.u.toFixed(1)} along, ${f.l.toFixed(1)} across and ${(v.y - f.q.y).toFixed(1)} up`); ends.push(v.clone()); } }
      for (let i = 1; i + 1 < ends.length; i += 2) assert.ok(ends[i].distanceTo(ends[i + 1]) < 1.15, `a gap of ${ends[i].distanceTo(ends[i + 1]).toFixed(1)} m`); } } }
    assert.ok(lines > 8 && top(20) > 2); } finally { P.reseed(0); }
});
test('nobody ever sees the train begin or end: it comes out of one tunnel and goes into another', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { Tramway, CARS, LONG_, HALF } = await load('tramway.js'), { Terrain } = await load('terrain.js'), { Lattice } = await load('lattice.js'), { inside } = await load('ride.js'), THREE = await load('three.module.min.js'), T = Object.create(Terrain.prototype), L = new Lattice(new THREE.Material()), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  const hidden = (W, l) => { for (const c of CARS) for (const u of [c.a, (c.a + c.b) / 2, c.b]) { const t = W.place(u, l), e = Math.max(l.from - t, t - l.to); if (e > P.HOOD) continue; assert.ok(P.fork(e) > P.WIDE * 2, `${c.kind} is ${e.toFixed(1)} m in, where you can see it`); const q = W.at(t, {}, l); for (const x of [-HALF - .2, 0, HALF + .2]) assert.ok(P.height(q.x + x, t) > q.y + 4.8, `${c.kind} sticks out of the hill, ${e.toFixed(0)} m in`); } };
  try { for (const seed of [0, 1, 2]) { P.reseed(seed); L.cache.clear(); let lines = 0; for (let k = 0; k < 24; k++) { const n = P.tram(k * P.ZONE + P.CELL + 600); if (!n) continue; const l = new Tramway().lay(n); lines++;
      for (const [p, way] of [[n.from, -1], [n.to, 1]]) { assert.equal(T.between(p - 1, p + 1).filter(o => /^portal/.test(o.kind)).length, 1, 'a mouth to it'); for (let e = 7; e < P.HOOD + 2; e += 3) { const t = p + way * e, q = new Tramway().at(t, {}, l); assert.ok(P.height(q.x, t) > q.y + P.vault(0) + .5, `seed ${seed}, ${k}: ${e} m in there is only ${(P.height(q.x, t) - q.y).toFixed(1)} m over the rails`); for (const b of L.around(q.x, q.y + 4, t)) assert.ok(!inside(b, q.x, t, q.y + 6, 5), 'through a street'); } }
      if (lines < 3) for (const v of [0, 14, 30, 48]) for (const from of [-360, 60]) { const W = new Tramway(), S = new Ride(n.from + from); S.v = v; S.tram = W; let seen = 0, had = null, out = 0; for (let c = 0; c < 240 && !(seen && !W.line); c += 1 / 30) { const was = W.tail; W.update(1 / 30, S); if (W.line && !had) { seen++; hidden(W, W.line); } if (!W.line && had && S.t < had.to + 850) { W.tail = was + .3; hidden(W, had); } had = W.line; if (W.line && W.tail > W.line.from && W.tail + LONG_ < W.line.to) out++; S.t += (v || (from < 0 && !seen ? 14 : 0)) / 30; S.x = P.centre(S.t); S.y = P.height(S.x, S.t); } assert.equal(seen, 1, `seed ${seed}, ${v} m/s from ${from}: it came ${seen} times`); assert.ok(!W.line, 'and it went'); assert.ok(out > 60, 'and in between it was there'); } }
    assert.ok(lines > 2); } } finally { P.reseed(0); }
});
test('both of the railway tunnels can be ridden through: in at one end, out at the other, never into a wall or the roof, with the train in there or not', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { Tramway, LONG_ } = await load('tramway.js'), { Terrain } = await load('terrain.js'), { Lattice } = await load('lattice.js'), { inside, touching } = await load('ride.js'), THREE = await load('three.module.min.js'), T = Object.create(Terrain.prototype), L = new Lattice(new THREE.Material()), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }; let lines = 0, runs = 0, missed = 0;
  try { for (const seed of [0, 1, 2]) { P.reseed(seed); L.cache.clear(); for (let k = 0; k < 24; k++) { const n = P.tram(k * P.ZONE + P.CELL + 600); if (!n || k > 12) continue; lines++;
    for (const [a, b] of [[n.up, n.from], [n.to, n.down]]) { const way = t => P.centre(t) - (t > a && t < b ? P.aside(n, t) : P.trail(t) || P.aside(n, t)), over = o => P.vault(Math.min(Math.abs(o), P.WIDE));
      for (let t = a + 7; t < b - 7; t += 5) { const x = way(t), y = P.hill(x, t); for (const l of [-4, 0, 4]) { assert.ok(Math.abs(P.hill(x + l, t) - y) < .05, 'a level floor'); assert.ok(P.height(x + l, t) > y + over(l) + 1, `${seed} ${k}: the hill comes in through the roof, ${t - a | 0} m in`); } for (const q of L.around(x, y + 6, t)) assert.ok(!inside(q, x, t, y + 6, 5), 'through a street'); }
      for (const o of T.between(a - 40, b + 40)) if (o.rad && !o.far) for (const l of [-2, 0, 2]) assert.ok(!touching(o, way(o.t) + l, o.t, P.hill(way(o.t), o.t)), `a ${o.kind} in the way, ${o.t - a | 0} m in`);
      for (const v of [10, 22, 40]) for (const wild of [false, true]) for (const train of [false, true]) { runs++; const S = new Ride(a - 110), W = new Tramway(); S.x = way(S.t); S.y = P.height(S.x, S.t); S.v = v; S.th = S.dir = Math.atan(way(S.t + 1) - way(S.t)); if (train) { S.tram = W; W.line = W.lay(n); W.v = v; W.tail = a === n.to ? S.t - 30 : n.from - 190; if (a !== n.to) W.tail = W.place(-LONG_); }
        let c = 0, ax = 0, next = 0, press = 0, within = 0; for (; S.t < b + 20 && c < 60; c += 1 / 60) { if (wild && c > next) { next = c + .4; ax = Math.sin(runs * 7 + c * 13) > 0 ? 1 : -1; press = Math.sin(runs * 3 + c * 29) > .2 ? 1 : 0; } const aim = Math.max(-1, Math.min(1, (Math.atan((way(S.t + 14) - S.x) / 14) - S.th) * 3)); if (train) W.update(1 / 60, S); S.step(1 / 60, { ...I, axis: wild && S.t > a ? ax : aim, jump: press, pop: wild && !press && S.load > .2 ? 1 : 0 }, { clock: c }); assert.ok(!S.dream, 'lost');
          if (S.t <= a + 1 || S.t >= b - 1) continue; if (!S.under) { missed++; break; } within++; const y = P.hill(way(S.t), S.t), l = way(S.t) - S.x, apart = P.siding(n, S.t) - P.aside(n, S.t); assert.ok(S.y > y - .3 && S.y < y + P.vault(0) - 1.6, `${S.y - y} m over the floor`); assert.ok(Math.abs(l) < P.WIDE || l > 0 && apart > 0 && apart < 6 && l < P.WIDE + 3.2, `${l.toFixed(1)} m to the left of the middle, ${S.t - a | 0} m in`); }
        assert.ok(!within || c < 60, `stuck ${S.t - a | 0} m in`); } } } }
    assert.ok(lines > 5 && missed < runs * .02, `${missed} of ${runs} missed the way in`); } finally { P.reseed(0); }
});
test('you can stay on the roof of the train all the way through the tunnel, and jump on it in there', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { Tramway, ROOF } = await load('tramway.js'), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  assert.ok(P.vault(0) - ROOF > 7, `${(P.vault(0) - ROOF).toFixed(1)} m over the roof of it`); assert.ok(P.vault(1.4) - ROOF - 1.7 > 4.4, 'a whole jump, wherever on the roof you make it');
  try { for (const seed of [0, 1, 2]) { P.reseed(seed); for (let k = 0; k < 12; k++) { const n = P.tram(k * P.ZONE + P.CELL + 600); if (!n) continue; for (const jumps of [false, true]) { const W = new Tramway(); W.line = W.lay(n); W.tail = n.far - 40; W.v = 23; const t = W.place(30), q = W.at(t), S = new Ride(t); Object.assign(S, { x: q.x, y: q.y + ROOF + .3, v: 23, th: q.a, dir: q.a, vy: q.g * 23, air: .1, tram: W }); let on = 0, back = 0, out = 0, high = 0; S.on = (e, o) => { if (e === 'roof' && S.under) back++; if (e === 'tunnel' && !o) out++; };
      for (let c = 0; S.t < n.down + 20 && c < 60; c += 1 / 60) { W.update(1 / 60, S); const go = jumps && S.t > n.to + 6 && S.t < n.to + 90 && S.roof && Math.floor(c * 60) % 50 === 0; if (go) S.load = 1; S.step(1 / 60, { ...I, d: S.roof?.u > 70 ? 1 : 0, pop: go ? 1 : 0 }, { clock: c }); assert.ok(!S.dream); if (S.under && S.roof) on += 1 / 60; if (S.under) high = Math.max(high, S.y - P.hill(S.x, S.t)); }
      assert.ok(out === 1 && S.t > n.down, 'and out of the other end'); if (jumps) assert.ok(back > 0 && high > 6, `${seed} ${k}: up to ${high.toFixed(1)} m and back on it ${back} times`); else assert.ok(on > 4, `${seed} ${k}: on it for ${on.toFixed(1)} s in there`); } } } } finally { P.reseed(0); }
});
test('there is a floor all the way through both tunnels, right across, where the way of the train leaves yours too', async () => {
  const P = await load('path.js'), { Tramway, SET } = await load('tramway.js'), { Tunnels } = await load('tunnel.js'), { U } = await load('shaders.js'), THREE = await load('three.module.min.js'), T = new Tunnels(new THREE.Group()), W = new Tramway(), off = { x: 0, y: 0, z: 0 }, m = new THREE.Matrix4(); let ends = 0;
  try { for (let seed = 0; seed < 12; seed++) { P.reseed(seed); for (let k = 0; k < 24; k++) { const n = P.tram(k * P.ZONE + P.CELL + 600); if (!n) continue; const l = W.lay(n); for (const low of [0, 1]) { ends++; const a = low ? n.to : n.up;
    for (const at of [20, 120, 220]) { const t = a + at; T.update({ t, x: P.centre(t), y: P.base(t), under: n }, off, 2); const got = [new Set(), new Set()]; for (let i = 0; i < T.bays.count; i++) { T.bays.getMatrixAt(i, m); got[m.elements[11]].add(Math.round(U.uBore.value.x - m.elements[14])); } for (let e = 0; e < P.BORE; e += 8) { assert.ok(got[0].has(e), `seed ${seed}, ${k}: no floor ${e} m in, seen from ${at} m in`); const deep = low ? e : P.BORE - e - 8; if (deep > P.FORK + 2) assert.ok(got[1].has(e), `nor on the way of the train, ${deep} m from its mouth`); } }
    for (let e = P.FORK; e < P.BORE; e += 2) { const t = low ? n.to + e : n.from - e, x = P.centre(t) - P.aside(n, t), apart = P.siding(n, t) - P.aside(n, t); if (apart < P.WIDE * 2 + .3) assert.ok(Math.abs(W.at(t, {}, l).y - SET - P.hill(x, t)) < .12, `seed ${seed}, ${k}: a step of ${(W.at(t, {}, l).y - SET - P.hill(x, t)).toFixed(2)} m between the floors, ${e} m in`); for (const d of [-4.3, 4.3]) assert.ok(Math.abs(P.hill(x + d, t) - P.hill(x, t)) < .05, 'and you stand on it'); } } } }
    assert.ok(ends > 40); } finally { P.reseed(0); }
});
test('the camera behind you stays in there with you, in a tunnel, a cathedral, an alley or a street, wherever you look, and never jumps', async () => {
  const P = await load('path.js'), { passage, keep } = await load('follow.js'), { Ride } = await load('ride.js'), { Tramway, ROOF } = await load('tramway.js'), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, kinds = {};
  try { for (const seed of [0, 1, 2]) { P.reseed(seed); const spots = []; for (let k = 0; k < 14; k++) { const n = P.tram(k * P.ZONE + P.CELL + 600), c = P.nave(k * P.ZONE), y = P.yarn(k * P.ZONE + 2100); if (n) spots.push(['tunnel', n.up, n.from, n], ['tunnel', n.to, n.down, n], ['roof', n.to, n.down, n]); if (c) spots.push([c.alley ? 'alley' : 'nave', c.from, c.to]); if (y) spots.push(['street', y.from, y.to]); }
    for (const [kind, a, b, n] of spots) for (const look of [0, 1.5, -1.5, 3, 'round']) { const way = t => P.centre(t) - (n ? t > a && t < b ? P.aside(n, t) : P.trail(t) || P.aside(n, t) : 0), S = new Ride(a - 40); S.x = way(S.t); S.y = P.height(S.x, S.t); S.v = 24; S.th = S.dir = Math.atan(way(S.t + 1) - way(S.t));
      if (kind === 'roof') { const W = new Tramway(); W.line = W.lay(n); W.tail = n.far - 40; W.v = 23; const t = W.place(30), q = W.at(t); Object.assign(S, { t, x: q.x, y: q.y + ROOF + .3, v: 23, th: q.a, dir: q.a, vy: q.g * 23, air: .1, tram: W }); }
      let p = null, was = null, wasP = 0, in_ = 0, yaw = S.dir, high = S.y; const at = {}; for (let c = 0; S.t < b + 60 && c < 60; c += 1 / 60) { S.tram?.update(1 / 60, S); const lean = Math.sin(c * 2.3) * 1.2, aim = kind === 'roof' ? 0 : Math.max(-1, Math.min(1, (Math.atan((way(S.t + 14) - S.x + lean * 2) / 14) - S.th) * 3)); const jump = c % 1.4 < .5; S.step(1 / 60, { ...I, axis: aim, d: S.roof?.u > 70 ? 1 : 0, jump: jump ? 1 : 0, pop: !jump && S.load > .2 ? 1 : 0 }, { clock: c }); if (S.dream) break;
        yaw += (S.dir - yaw) * (1 - Math.exp(-4.5 / 60)); high = Math.max(S.y - 3, Math.min(S.y + 3, high + (S.y - high) * (1 - Math.exp(-(S.air ? 7 : 12) / 60)))); const round = yaw + (look === 'round' ? c * 1.6 : look), back = 3.9 + S.v * .035, X = S.x - Math.sin(round) * back, T = S.t - Math.cos(round) * back; p = passage(S, p); keep(p, X, T, Math.max(high + 2.6, P.base(T) - 60), at); assert.ok([at.x, at.y].every(Number.isFinite));
        if (T > a && T < b && S.t < b + 6 && (!n || S.under || S.t > b)) { in_++; const l = Math.abs(at.x - way(T)), f = P.hill(at.x, T); assert.ok(l < (n ? P.WIDE - .55 : kind === 'street' ? P.FRONT - 1 : P.WALL - .6), `${seed} ${kind}, looking ${look}: ${l.toFixed(1)} m from the middle, ${T - a | 0} m in`); assert.ok(at.y > f + .5, 'over the floor'); if (n) assert.ok(at.y < f + P.vault(l) - .5, `${kind}: in the roof, ${(at.y - f).toFixed(1)} m up, ${T - a | 0} m in`); }
        const q = [at.x - S.x, at.y - S.y, T - S.t]; if (was && Math.abs(S.y - wasP) < 1) assert.ok(Math.hypot(...q.map((v, i) => v - was[i])) < .95, `${seed} ${kind}, looking ${look}: ${q.map((v, i) => (v - was[i]).toFixed(2))} the camera jumps ${Math.hypot(...q.map((v, i) => v - was[i])).toFixed(2)} m, ${S.t - a | 0} m in of ${b - a | 0}`); was = q; wasP = S.y; }
      if (in_ > 60) kinds[kind] = (kinds[kind] || 0) + 1; } }
    for (const k of ['tunnel', 'roof', 'nave', 'alley', 'street']) assert.ok(kinds[k] > 4, `${k}: ${kinds[k]}`); } finally { P.reseed(0); }
});
test('the camera behind you comes in closer when a rock, a house, the hill or the train is in the way, smoothly, and takes no notice of posts', async () => {
  const P = await load('path.js'), { passage, behind, solids, clear } = await load('follow.js'), { Ride, touching, inside } = await load('ride.js'), { Terrain } = await load('terrain.js'), { Lattice } = await load('lattice.js'), { Tramway } = await load('tramway.js'), THREE = await load('three.module.min.js'), T = Object.create(Terrain.prototype), L = new Lattice(new THREE.Material()), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, met = { crag: 0, house: 0, train: 0 }; let frames = 0, spent = 0;
  try { for (const seed of [1, 5]) { P.reseed(seed); L.cache.clear(); const spots = []; for (let i = 0; i < 26; i++) spots.push([600 + i * 731, (i % 2 ? -1 : 1) * (7 + i * 13 % 34), null]); for (let k = 0; k < 14; k++) { const n = P.tram(k * P.ZONE + P.CELL + 600); if (n) spots.push([n.near + 120, 0, n]); }
    for (let t = 3000, n = 0; t < 60000 && n < 5; t += 60) for (const d of [-36, 36]) { const x = P.centre(t) + d, y = P.height(x, t); if (L.around(x, y, t).some(b => inside(b, x, t + 14, P.height(x, t + 14) + 2, 5)) && !L.around(x, y, t).some(b => inside(b, x, t, y + 1, 1))) { spots.push([t, d, null]); n++; t += 800; break; } }
    for (const [t0, side, n] of spots) for (const look of [0, 1.3, -1.3, 'round']) { const S = new Ride(t0), W = new Tramway(); S.white = 0; S.x += side; S.y = P.height(S.x, S.t); S.v = 20; S.th = S.dir = P.heading(t0); if (n) { W.line = W.lay(n); W.v = 20; W.tail = t0 - 60; S.x = W.at(t0).x + 2.2; S.y = P.height(S.x, t0); S.tram = W; } const things = T.between(t0 - 20, t0 + 130); let p = null, yaw = S.dir, was = null, y0 = S.y, high = S.y, stuck = 0; const o = {};
      for (let c = 0; c < 4; c += 1 / 60) { if (n) W.update(1 / 60, S); const near = L.around(S.x, S.y, S.t); S.step(1 / 60, { ...I, axis: Math.sin(c * 2 + t0) * .6 }, { clock: c, hits: things, solids: near }); if (S.dream || S.white > .5 && c > .1) break; yaw += (S.dir - yaw) * (1 - Math.exp(-4.5 / 60)); high += (S.y - high) * .15; const round = yaw + (look === 'round' ? c * 1.6 : look), back = 4.6, X = S.x - Math.sin(round) * back, B = S.t - Math.cos(round) * back, world = { near, hits: things, tram: W }; p = passage(S, p); const t = performance.now(); behind(S, p, X, B, high + 2.6, world, o, 1 / 60); spent += performance.now() - t; frames++;
        assert.ok([o.x, o.y, o.t].every(Number.isFinite)); let in_ = 0; const l = solids(S, p, world); if (clear(S, l, X, B, high + 2.6, .28) < 1) for (const h of things) if (/^crag/.test(h.kind) && Math.hypot(h.x - S.x, h.t - S.t) < 8) { met.crag++; break; }
        for (const b of near) if (!inside(b, S.x, S.t, S.y + 1.5, .6)) if (inside(b, o.x, o.t, o.y, 0)) in_ = 1; if (near.some(b => inside(b, X, B, high + 2.6, 0))) met.house++; assert.ok(o.y > (p && o.t > p.from && o.t < p.to ? p.floor(o.x, o.t) : P.height(o.x, o.t)) + .15, `${seed}: ${(o.y - P.height(o.x, o.t)).toFixed(2)} m over the snow at ${S.t | 0}`);
        if (n) { const at = W.at(o.t), u = W.along(o.t) - W.along(W.tail), a = Math.abs((o.x - at.x) * Math.cos(at.a)); if (Math.abs((X - W.at(B).x)) < 1.4) met.train++; if (u > 1 && u < 118 && a < 1.3 && o.y < at.y + 2.6) in_ = 1; } stuck = in_ ? stuck + 1 : 0; assert.ok(stuck < 5, `${seed}: inside ${n ? 'the train' : 'a house'} for ${stuck} frames at ${S.t | 0}`);
        const q = [o.x - S.x, o.y - S.y, o.t - S.t]; if (was && c > .2 && Math.abs(S.y - y0) < .5) { const d = Math.hypot(...q.map((v, i) => v - was[i])); assert.ok(d < 1.6, `${seed}: it jumps ${d.toFixed(2)} m at ${S.t | 0}, ${side}, looking ${look}`); } was = q; y0 = S.y; } } }
    const S = new Ride(400), post = { kind: 'lamp', x: S.x - Math.sin(S.dir) * 2, t: S.t - Math.cos(S.dir) * 2, y: S.y, s: 1 }, o = {}; behind(S, null, S.x - Math.sin(S.dir) * 4.6, S.t - Math.cos(S.dir) * 4.6, S.y + 2.6, { hits: [post] }, o, 1 / 60); assert.ok(Math.hypot(o.x - S.x, o.t - S.t) > 4.5, 'a post in the way changes nothing');
    assert.ok(met.crag > 40 && met.house > 5 && met.train > 40, JSON.stringify(met)); assert.ok(spent / frames < 1, `${(spent / frames).toFixed(2)} ms a frame`); } finally { P.reseed(0); }
});
test('the camera behind you follows you up a ramp and over it, and never turns to look straight down', async () => {
  const P = await load('path.js'), { behind } = await load('follow.js'), { Ride } = await load('ride.js'), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, rode = { jump: 0, beside: 0, rail: 0 };
  try { for (const seed of [0, 11, 42]) { P.reseed(seed); const spots = []; for (let t = 300, last = {}; t < 6000; t += 2) { const e = P.extra(t), r = P.rail(t); if (P.kicker(t) > .5 && t - (last.jump || 0) > 60) spots.push(['jump', last.jump = t, 0]); if (e && Math.abs(t - e.t) < 2 && last.beside !== e) { last.beside = e; spots.push(['beside', t - 14, e.off]); } if (r && !r.tube && t - (last.rail || 0) > 90) spots.push(['rail', last.rail = t, r.off]); }
    for (const [kind, t0, off] of spots) for (const v of [7, 16, 28]) for (const how of ['ride', 'jump', 'across', 'backwards']) { const S = new Ride(t0 - 26), o = {}; S.white = 0; S.x = P.centre(S.t) + off; S.y = P.height(S.x, S.t); S.v = v; S.th = S.dir = P.heading(S.t); if (how === 'backwards') S.face = S.spun = Math.PI; let yaw = S.dir, high = S.y, tall = 0;
      for (let i = 0; i < 200; i++) { S.step(1 / 60, { ...I, jump: +(how === 'jump' && i % 50 < 20), pop: +(how === 'jump' && i % 50 === 20), axis: how === 'across' ? Math.sin(i / 18) * .7 : 0 }, { clock: i / 60 }); if (S.dream || S.white > .3 || S.way) break; yaw += (S.dir - yaw) * (1 - Math.exp(-4.5 / 60)); high += (S.y - high) * (1 - Math.exp(-(S.air ? 7 : 12) / 60)); const back = 3.9 + S.v * .035, was = o.over || 0;
        behind(S, null, S.x - Math.sin(yaw) * back, S.t - Math.cos(yaw) * back, high + 3.6, {}, o, 1 / 60); const on = `${seed}, ${kind} at ${S.t.toFixed(0)}, ${how}, ${v} m/s`; tall = Math.max(tall, P.built(S.x, S.t));
        assert.ok(o.over < .1 && Math.abs(o.over - was) < .02, `${on}: it looks down, ${o.over.toFixed(2)}`); assert.ok(o.reach.x > .4, `${on}: it comes in to ${o.reach.x.toFixed(2)}`); assert.ok(o.y > P.height(o.x, o.t) + .25, `${on}: it is in the snow`); }
      if (tall > .5 || kind === 'rail') rode[kind]++; } }
    for (const k in rode) assert.ok(rode[k] > 60, `${k}: ${rode[k]}`);
  } finally { P.reseed(0); }
});
test('a wall with another across from it lets you slide: you are not sent over to the other one and back', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, got = {};
  try { for (const seed of [0, 1, 2]) { P.reseed(seed); const spots = [], has = k => spots.filter(s => s[0] === k).length; for (let k = 0; k < 24; k++) { const n = P.tram(k * P.ZONE + P.CELL + 600), c = P.nave(k * P.ZONE), y = P.yarn(k * P.ZONE + 2100), by = t => P.centre(t) - P.aside(n, t); if (n && has('tunnel') < 4) spots.push(['tunnel', n.up + 50, n.from - 60, by, n], ['tunnel', n.to + 50, n.down - 20, by, n]); if (c && has(c.alley ? 'alley' : 'nave') < 2) spots.push([c.alley ? 'alley' : 'nave', c.from + 50, c.to - 10, P.centre]); if (y && has('street') < 2) spots.push(['street', y.from + 45, y.to - 10, P.centre]); }
    for (const [kind, a, b, mid, n] of spots) for (const deg of [5, 10, 20, 40, 80]) for (const v of [12, 22, 34]) for (const side of [-1, 1]) for (const assist of [true, false]) for (const away of [0, .35]) { const S = new Ride(a), r = got[kind] ||= { runs: 0, back: 0 }; r.runs++; S.assist = assist; S.x = mid(a); S.v = v; if (n) P.below(S.under = n); S.y = P.ground(S.x, a); S.th = S.dir = Math.atan((mid(a + 1) - mid(a - 1)) / 2) + side * deg * Math.PI / 180;
      const strike = S.strike; let last = 0, when = 0, first = -1, c = 0, before = 0, after = 0, hit = 0, gone = 0, from = 0, hand = 0; S.strike = function (nx, nt, ...z) { const k = -(Math.sin(this.dir) * nx + Math.cos(this.dir) * nt), v0 = this.v; strike.call(this, nx, nt, ...z); if (Math.abs(nx) < .3) return; const s = -Math.sign(nx); if (last && s !== last && c - when < 1.5) r.back++; if (first < 0) { first = c; hand = -Math.sign(nx); before = v0; after = this.v; hit = k; from = hand * (this.x - mid(this.t)); } last = s; when = c; };
      for (; S.t < Math.min(b, a + 110) && c < 15; c += 1 / 60) { S.step(1 / 60, { ...I, axis: first >= 0 && c - first < away ? -hand : 0 }, { clock: c }); if (S.air) gone = 1; if (away && v > 20 && first >= 0 && !gone && c - first > .6) { r.steered = (r.steered || 0) + 1; gone = 1; const l = hand * (S.x - mid(S.t)); assert.ok(l < from - .5, `${kind}: you can steer off it at once, not ${(from - l).toFixed(2)} m in that time`); } } assert.ok(S.t >= Math.min(b, a + 110), `${kind}: stuck`);
      if (first >= 0) { if (hit < .35) assert.ok(after > before * .94, `${kind}: a graze costs ${(100 - after / before * 100).toFixed(0)}%`); if (hit > .8 && before > 18) assert.ok(after < before * .78, `${kind}: straight into it costs only ${(100 - after / before * 100).toFixed(0)}%`); } P.below(null); } }
    for (const k of ['tunnel', 'nave', 'alley', 'street']) assert.ok(got[k].runs > 200 && got[k].steered > 0 && got[k].back < got[k].runs * .05, `${k}: ${got[k].back} times over to the other side in ${got[k].runs} runs`); } finally { P.below(null); P.reseed(0); }
});
test('the way over to a tunnel is marked: a board, posts and arrows, none of them in the way, and what it is built of is sound', async () => {
  const P = await load('path.js'), { signs, bay, fan, Tunnels } = await load('tunnel.js'), { windows, Haze } = await load('haze.js'), C = await load('coaches.js'), { U } = await load('shaders.js'), THREE = await load('three.module.min.js');
  for (const g of [bay(), fan(), C.portal(false), C.portal(true), C.depths(), C.lamps2(), C.post_(), C.board(), C.arrow()]) { for (const a in g.attributes) assert.ok(g.attributes[a].array.every(Number.isFinite), a); assert.ok(Math.max(...g.index.array) < g.attributes.position.count); }
  for (const bar of [false, true]) { const p = C.portal(bar).attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > .05 && p.getY(i) < (bar ? 5 : P.SPRING)) assert.ok(Math.abs(p.getX(i)) > P.WIDE - .15, `something in the way in, ${p.getX(i)} across and ${p.getY(i)} up`); }
  try { const T = new Tunnels(new THREE.Group()), off = { x: 0, y: 0, z: 0 }; for (const seed of [0, 1, 2]) { P.reseed(seed); for (let k = 0; k < 12; k++) { const n = P.tram(k * P.ZONE + P.CELL + 600); if (!n) continue; const l = signs(n); assert.deepEqual(l, signs(n)); for (const kind of ['board', 'post', 'arrow']) assert.ok(l.some(o => o[0] === kind && o[2] < n.up) && l.some(o => o[0] === kind && o[2] > n.near && o[2] < n.to), kind);
    for (const [kind, x, t] of l) { if (kind === 'arrow') continue; assert.ok(Math.abs(x - P.centre(t)) > P.halfWidth(t) + 1, 'not on the run'); if (kind === 'post') assert.ok(Math.abs(P.centre(t) - P.trail(t) - x) > 3.5, 'not on the way over'); }
    for (let t = n.up - 300; t < n.down + 200; t += 40) for (const night of [0, 1]) { U.uNight.value = night; T.update({ t, x: P.centre(t), y: P.base(t), under: null }, off, 3); for (const o of T.all) assert.ok(o.count <= o.instanceMatrix.count); if (T.group.visible) assert.equal(T.dark.count, U.uBore.value.z ? 2 : 4, 'only the ones you are too far off to see into are shut'); assert.equal(U.uBore.value.z, t > n.up - 190 && t <= n.from + 190 || t > n.to - 190 && t < n.down + 190 ? 1 : 0, `${t - n.up}`); } assert.ok(T.data.every(Number.isFinite)); } }
    for (const o of windows({ n: 3 })) if (o) assert.ok(o.at > o.i * 8 + 1.9 && o.at < o.i * 8 + 6.1); } finally { U.uNight.value = 0; P.reseed(0); }
});
// the first few places where the train goes across, on a few mountains
const crossings = async (seeds, most = 99) => { const P = await load('path.js'), l = []; for (const seed of seeds) { P.reseed(seed); for (let k = 0; k < 24 && l.length < most; k++) { const c = P.crossing(k * P.ZONE + P.OVER); if (c) l.push({ seed, c }); } } P.reseed(0); return l; };
const over = async ({ seed, c }, from, v, hands, o = {}) => { // ride at one, with something at the controls
  const P = await load('path.js'), { Ride } = await load('ride.js'), { Crossing } = await load('crossing.js'); P.reseed(seed); const S = new Ride(c.t - from), seen = {}, G = new Crossing(e => { seen[e] = (seen[e] || 0) + 1; }), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }; S.gate = G; S.v = v; S.on = e => { seen[e] = (seen[e] || 0) + 1; }; let was = 0, clock = 0;
  for (; clock < (o.sec || 40) && S.t < c.t + (o.to || 40); clock += 1 / 90) { const input = { ...I, axis: Math.max(-1, Math.min(1, (Math.atan((P.centre(S.t + S.v * .7 + 2) + (o.off || 0) - S.x) / (S.v * .7 + 2)) - S.th) * 4)), ...hands?.(S, clock, G) }; if (was && !input.jump) input.pop = 1; was = input.jump; G.update(1 / 90, S); S.step(1 / 90, input, { clock, arches: G.arches, auto: o.auto }); if (o.hold) S.v = v; o.look?.(S, G, clock); }
  P.reseed(0); return { S, G, seen, clock }; };
test('now and then the little train goes across in front of you: level, clear of everything, out of the hill and into it again', async () => {
  const P = await load('path.js'), { inside } = await load('ride.js'), { Terrain } = await load('terrain.js'), { Lattice } = await load('lattice.js'), { AHEAD, ARM } = await load('crossing.js'), B = await load('barrier.js'), { ways } = await slides(), THREE = await load('three.module.min.js'), lattice = new Lattice(new THREE.Material());
  for (const g of [B.mast(), B.arm(), B.lit(), B.deck()]) for (const a in g.attributes) assert.ok(g.attributes[a].array.every(Number.isFinite), a);
  const all = await crossings([1, 2, 3, 4, 5, 6]); let km = 0; for (let k = 1; k < 24; k++) km += P.ZONE / 1000; assert.ok(all.length > 6 && all.length < 6 * km / 6, `${all.length} in ${(6 * km).toFixed()} km`);
  try { for (const { seed, c } of all) { P.reseed(seed); ways.fresh(); lattice.fresh(); const x0 = P.centre(c.t), y = P.base(c.t), name = `${seed} at ${c.t}`, T = Object.assign(Object.create(Terrain.prototype), { lattice }); for (let k = -2; k < 2; k++) ways.find(Math.floor(c.t / P.CELL) + k);
    assert.ok(P.tram(c.t + 600), `${name}: it is the train that runs beside you further on`); for (let q = -20; q < 20; q += 2) assert.ok(P.base(c.t + q) > P.base(c.t + q + 2) - .02, `${name}: never uphill`);
    for (let x = -P.MOUTH; x <= P.MOUTH; x += 2) for (const d of [-1.4, 0, 1.4]) assert.ok(Math.abs(P.height(x0 + x, c.t + d) - y) < .12, `${name}: level, ${x} across`); for (let e = 4; e < 20; e += 2) for (const s of [-1, 1]) for (const d of [-1.5, 1.5]) assert.ok(P.height(x0 + s * (P.MOUTH + e), c.t + d) > y + 4.6, `${name}: covered, ${e} m in`);
    for (let x = -62; x <= 62; x += 4) for (const h of [1, 4.5]) for (const b of lattice.around(x0 + x, y + h, c.t)) assert.ok(!inside(b, x0 + x, c.t, y + h, 1.8), `${name}: through a street`); assert.ok(!P.flume(c.t) && !P.kicker(c.t - AHEAD) && !P.rail(c.t), name);
    for (const w of ways.near(c.t, 900)) for (const l of [w.P, w.feed]) for (const [x, h, t] of l) assert.ok(Math.abs(t - c.t) > 5 || Math.abs(x - x0) > P.MOUTH + 20 || h > y + 8, `${name}: a slide in the way`);
    const things = T.between(c.t - 30, c.t + 20); assert.equal(things.filter(o => o.kind === 'portal0' && o.t === c.t).length, 2); for (const o of things) if (!o.far && !/^portal/.test(o.kind)) { const r = { pine: 1.3, crag: 4, gate: 7, torii: 4 }[o.kind.replace(/\d+$/, '')] * o.s || .5; assert.ok(Math.abs(o.t - c.t) > 1.8 + r || Math.abs(o.x - x0) > P.MOUTH + 14, `${name}: a ${o.kind} on the line`); for (const s of [-1, 1]) assert.ok(Math.hypot(o.x - P.centre(c.t - AHEAD) - s * (ARM + .35), o.t - c.t + AHEAD) > r + .3, `${name}: a ${o.kind} in a post`); } }
  } finally { P.reseed(0); }
});
test('you duck under the bar, and the train is just behind you, at any speed', async () => {
  const { AHEAD } = await load('crossing.js'), { Rider, OUTFITS } = await load('rider.js'), { BAR } = await load('crossing.js'), THREE = await load('three.module.min.js');
  let flew = 0; for (const at of await crossings([1, 2, 3], 4)) for (const v of [9, 16, 27, 38, 49]) for (const off of [-4, 0, 4]) { let you = 0, it = 0, duck = 0, low = 9; const { seen } = await over(at, 190, v, null, { hold: true, off, to: 90, look: (S, G, clock) => { if (!you && S.t > at.c.t) you = clock; if (!it && G.blocked) it = clock; if (S.t > at.c.t - AHEAD - .5 && S.t < at.c.t - AHEAD + .5) { duck = Math.max(duck, S.duck); low = Math.min(low, G.down); } } }), name = `${at.seed} at ${at.c.t}, ${v} m/s, ${off} across`;
    if (v > 40 && off && !seen.under && !seen.clip && !seen.bump && !seen.hop && seen.leave) { flew++; continue; } // nearly as fast as it goes, a bump before it can carry you right over the bar
    assert.ok(seen.under === 1 && !seen.clip && !seen.bump && !seen.hop, `${name}: ${JSON.stringify(seen)}`); assert.ok(duck > .85 && low > .97, `${name}: ducks ${duck.toFixed(2)}, the bar ${low.toFixed(2)} down`); assert.ok(it - you > .4 && it - you < 1.2, `${name}: the train ${(it - you).toFixed(2)} s after you`); assert.ok(seen.ding > 5 && seen.tram === 1, name); }
  assert.ok(flew < 8, `${flew} of them over it`);
  // the top of your head, when you duck, is under it
  const r = new Rider(OUTFITS.you), g = r.mesh.geometry.attributes, a = new THREE.Vector3(), b = new THREE.Vector3(); for (let n = 0; n < 90; n++) r.pose(1 / 60, { crouch: .97, lean: 0, speed: 25 }); let top = 0; for (let i = 0; i < g.position.count; i++) { if (g.skin.getX(i) > 13) continue; a.fromBufferAttribute(g.position, i); b.copy(a).applyMatrix4(r.bones[g.skin.getX(i)]).lerp(a.applyMatrix4(r.bones[g.skin.getY(i)]), g.skin.getZ(i)); top = Math.max(top, b.y); } assert.ok(top < BAR - .11, `your head is ${top.toFixed(2)} m up`);
});
test('jump the bar, go round it, clip it or stop for the train: nothing at the crossing holds you, and it never runs you down', async () => {
  const all = await crossings([1, 2, 3, 4], 6), { AHEAD, ARM } = await load('crossing.js'), { rng } = await load('util.js');
  const high = await over(all[0], 60, 26, (S, c) => ({ jump: S.t > all[0].c.t - 34 && S.t < all[0].c.t - 17 ? 1 : 0 })); assert.ok(!high.seen.under && !high.seen.clip && high.S.t > all[0].c.t + 39, JSON.stringify(high.seen)); // over it
  const round = await over(all[0], 120, 22, null, { off: ARM + 3 }); assert.ok(!round.seen.under && !round.seen.bump && !round.seen.scrape && round.S.v > 12, JSON.stringify(round.seen));
  { let at = 0; const { seen, S } = await over(all[0], 130, 26, (S, c, G) => { if (!at && S.t > all[0].c.t - AHEAD - 1.2) { at = 1; S.y += .8; S.air = .2; S.vy = 0; } return {}; }); assert.ok(seen.clip === 1 && !seen.under && S.v > 14, `clipped: ${JSON.stringify(seen)}, ${S.v.toFixed()} m/s`); }
  // stopped short of it, the train goes by and the bar goes up; stopped on the line, it waits for you
  for (const [short, through] of [[14, true], [0, false]]) for (const at of all.slice(0, 3)) { let gone = 0, hit = 0; const { S, seen } = await over(at, 120, 16, (S, c) => ({ d: S.t > at.c.t - short - 3 && c < 30 ? 1 : 0 }), { sec: 60, look: (S, G) => { if (G.blocked) gone = 1; if (G.blocked && Math.abs(S.t - at.c.t) < 1.5 && !S.air) hit++; } }); assert.ok(S.t > at.c.t + 39, `${short}: got away`); assert.ok(!seen.bump && !seen.hop && hit < 40, `${at.seed}, ${short}: ${JSON.stringify(seen)}, ${hit}`); if (through) assert.ok(gone, 'it went first'); }
  // and with anything at all at the controls, you are never there for long
  const r = rng(12); let through = 0; for (let i = 0; i < 90; i++) { const at = all[i % all.length], go = { axis: 0, d: 0, jump: 0 }; let next = 0, near = 0, most = 0; const { S, seen } = await over(at, 110, r.range(8, 45), (S, c) => { if (c > next) { next = c + r.range(.1, .8); const by = S.t > at.c.t - 40; go.axis = r() < .5 ? r.range(-.7, .7) : null; go.d = by && c < 14 && r() < .4 ? 1 : 0; go.jump = r() < .35 ? 1 : 0; } S.boost = 1; const g = { ...go, boost: r() < .1 ? 1 : 0 }; if (go.axis === null) delete g.axis; return g; }, { sec: 45, look: (S, G) => { assert.ok([S.x, S.y, S.t, S.v].every(Number.isFinite)); if (Math.abs(S.t - at.c.t) < 3 && G.blocked) near += 1 / 90; else near = 0; most = Math.max(most, near); } }); if (S.t > at.c.t + 39 || seen.fall || seen.exit) through++; assert.ok(most < 7, `${i}: against the train for ${most.toFixed(1)} s`); } assert.equal(through, 90);
  const calm = await over(all[0], 150, 20, () => ({ axis: 0 }), { auto: true }); assert.ok(calm.S.t > all[0].c.t + 39 && !calm.seen.bump, 'by itself');
});
test('the way through the windmill is a mill race: level lengths, and at the end of each a drop that throws you', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { LEVEL, FALL } = await load('ways.js'), { ways } = await slides(), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  try { P.reseed(0); const w = ways.first('mill'), e = w.steps; assert.ok(e.n > 6); assert.equal(w.drops(0, w.len), e.n); const a = w.at(e.from + LEVEL - .01).y, b = w.at(e.from + LEVEL + .01).y; assert.ok(Math.abs(a - b - FALL) < .05, `${a - b}`); assert.ok(Math.abs(w.at(e.from - .01).y - w.at(e.from + .01).y) < .05 && Math.abs(w.at(e.to + .01).y - w.at(e.to + 1).y) < 1);
    assert.equal(ways.first('park').drops(0, 500), 0); const S = new Ride(w.c), did = []; S.on = e => did.push(e); S.v = 22; S.enter(w); S.over = 0; S.air = 0; let up = 0, high = 0, n = 0; while (S.way && n++ < 9000) { S.step(1 / 90, { ...I }, {}); if (S.air && S.way) { up++; high = Math.max(high, S.over); } } const l = did.filter(q => q === 'ledge').length; assert.equal(l, e.n); assert.ok(up / n > .005 && up / n < .06, `in the air ${(up / n * 100) | 0}% of the way`); assert.equal(did.filter(q => q === 'leave').length, 2, 'only the first of them throws you, a little; you ride down the rest. And off the end'); assert.ok(high < 2.4, `${high} m`); assert.ok(did.includes('out') && !did.includes('fall')); } finally { P.reseed(0); }
});
test('the fairground: stands clear, and its switchback takes you over the hills, the first with a little lift and the rest without, through the middle of it and back to the run', async () => {
  const P = await load('path.js'), F = await load('fair.js'), { Ride } = await load('ride.js'), { Ways } = await load('ways.js'), { park, mills } = await slides(), T = await load('three.module.min.js'), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  for (const k of ['ground', 'wheel', 'cabin', 'merry', 'chairs', 'pony', 'fall_']) { const g = F[k](); for (const a in g.attributes) assert.ok(g.attributes[a].array.every(Number.isFinite), `${k} ${a}`); }
  const fairs = new F.Fairs(new T.Group(), park, mills), ways = new Ways(park, mills, fairs), g = F.ground().attributes.position; let rides = 0;
  try {
    for (const seed of [0, 1, 2]) { P.reseed(seed); let n = 0; for (let k = 1; k < 32; k++) { const o = fairs.find(k), w = ways.look(k); if (o) { n++; assert.ok(o.x - P.centre(o.t) > 150 && !park.find('pool', k) && !mills.find(k)); } if (w?.kind !== 'fair') continue; rides++; assert.ok(o); const c = Math.cos(o.turn), q = Math.sin(o.turn), line = []; for (let a = 0; a < w.len; a += 1.5) { const p = w.at(a), dx = (p.x - o.x) / o.s, dz = (o.t - p.t) / o.s; if (Math.hypot(dx, dz) < 70) line.push([dx * c - dz * q, (p.y - o.y) / o.s, dx * q + dz * c]); }
        assert.ok(line.some(p => Math.hypot(p[0], p[2]) < 5), 'through the middle'); for (const p of line) for (let i = 0; i < g.count; i++) { const h = g.getY(i) - p[1]; if (h > -.8 && h < 2.6) assert.ok(Math.hypot(g.getX(i) - p[0], g.getZ(i) - p[2]) > 2.4, `seed ${seed}, ${k}: something in the way at ${p.map(v => v.toFixed(1))}`); }
        for (const v of [16, 30]) { const S = new Ride(w.c), did = new Set(); S.on = e => did.add(e); S.v = v; S.enter(w); S.over = 0; S.air = 0; let up = 0, m = 0, high = 0; while (S.way && m++ < 9000) { S.step(1 / 90, { ...I }, {}); if (S.air && S.way) { up++; high = Math.max(high, S.over); } } assert.ok(did.has('out') && !did.has('fall')); assert.ok(up / m > .01 && up / m < .08 && high > .2 && high < 2.4, `${up / m} of it in the air, ${high} m`); } }
      assert.ok(n > 0 && n < 12, `seed ${seed}: ${n} fairs`); }
    assert.ok(rides > 3);
  } finally { P.reseed(0); }
});
test('the street with a roof of yarn: turns up, hangs clear of the run, keeps you in, and gives when you jump into it', async () => {
  const P = await load('path.js'), Y = await load('yarn.js'), { Ride } = await load('ride.js'), { ways } = await slides(), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  for (let k = 0; k < Y.KINDS; k++) for (const lod of [0, 1]) { for (const g of [Y.street(k, lod), Y.tangle(k, lod)]) for (const a in g.attributes) assert.ok(g.attributes[a].array.every(Number.isFinite), `${k} ${lod} ${a}`); const p = Y.tangle(k, lod).attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 6.5) assert.ok(p.getY(i) > 4.8, `yarn at ${p.getY(i)}`); const h = Y.street(k, lod).attributes.position; for (let i = 0; i < h.count; i++) if (h.getY(i) < 5) assert.ok(Math.abs(h.getX(i)) > P.FRONT - 1.6, `a house ${h.getX(i)} m from the middle`); }
  let streets = 0; try {
    for (const seed of [0, 1, 2]) { P.reseed(seed); let n = 0; for (let z = 0; z < 3 * P.YARN_PERIOD; z++) { const y = P.yarn(z * P.ZONE + 2100); if (!y) continue; n++; streets++;
        for (let t = y.from - 5; t < y.to + 5; t += 4) { assert.ok(!P.nave(t) || t < P.nave(t).from); assert.ok(!P.flume(t) && !P.extra(t)?.off || Math.abs(P.extra(t).t - t) > 20); for (const x of [-17, -9, 0, 9, 17]) assert.ok(Math.abs(P.height(P.centre(t) + x, t) - P.base(t)) < 3.2, `seed ${seed}, ${t | 0}, ${x}: ${P.height(P.centre(t) + x, t) - P.base(t)}`); }
        for (const w of [0, 1, 2, 3, 4].map(k => ways.look(z * 4 + k)).filter(Boolean)) for (const [x, , t] of w.P) assert.ok(!P.yarn(t) || Math.abs(x - P.centre(t)) > 24, 'a slide through the street');
        for (const how of ['along', 'into', 'jump', 'round']) { const S = new Ride(y.from - (how === 'round' ? 30 : 60)); let high = 0, hits = 0, wide = 0, T = 0; S.v = 24; S.on = e => { if (e === 'wall' || e === 'fall') hits++; }; if (how === 'round') { S.x += 26; S.y = P.height(S.x, S.t); } const side = how === 'round' ? 26 : 0;
          for (; S.t < y.to + 5 && T < 9000; T++) { const aim = P.centre(S.t + 15) + side - S.x, axis = how === 'into' && S.t > y.from + 30 && S.t < y.from + 90 ? 1 : Math.max(-1, Math.min(1, (Math.atan(aim / 15) - S.th) * 3)); S.step(1 / 120, { ...I, axis: S.air ? 0 : axis, jump: how === 'jump' && T % 240 > 140 && T % 240 < 200 ? 1 : 0, pop: how === 'jump' && T % 240 === 200 ? 1 : 0 }, {}); if (P.yarn(S.t, -3)) { const d = Math.abs(S.x - P.centre(S.t)); if (how !== 'round') wide = Math.max(wide, d); else assert.ok(d > P.BACK, `inside a house: ${d}`); high = Math.max(high, S.y - P.base(S.t)); } }
          assert.ok(S.t >= y.to, `seed ${seed}, ${how}: stuck at ${S.t - y.from | 0}`); if (how === 'along') assert.equal(hits, 0); assert.ok(wide < P.FRONT + .3, `${how}: ${wide} m out`); assert.ok(high < 9.5, `${how}: ${high} m up`); } }
      assert.equal(n, 3, `seed ${seed}`); }
    assert.equal(streets, 9);
  } finally { P.reseed(0); }
});
test('both edges of a slide can be ground: on by a jump or from the air, along the lip as it is drawn, off by a jump, a lean or the end of it', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { CUP, RIM, EDGE, Ways, rimAt } = await load('ways.js'), { park, mills } = await slides(), { Fairs } = await load('fair.js'), THREE = await load('three.module.min.js'), ways = new Ways(park, mills, new Fairs(new THREE.Group(), park, mills)), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  const run = (w, v, side, fps, assist, then) => { const S = new Ride(w.c), did = []; S.assist = assist; S.on = e => did.push(e); S.v = v; S.enter(w); S.over = S.air = 0; let on = 0, c = 0, popped = 0, held = 0; // jump with a direction held for a moment, and from then on whatever then says
    for (; S.way && c < 60; c += 1 / fps) { const q = { ...I }; if (!on) { if (!popped && c > .6 && !S.air) { q.pop = popped = 1; q.axis = side; } else if (popped && !S.air) popped = 0; else if (popped && S.air < .3) q.axis = side; } else if (then(S, q, c - on) === false) break; S.step(1 / fps, q, {}); if (S.rim) { on ||= c; assert.equal(S.rim, side); assert.ok(S.grind && !S.air && !S.tube);
      held += 1 / fps; if (held > .35) { const p = w.at(S.along, {}); assert.ok(Math.abs(Math.hypot(S.x - p.x, S.t - p.t) - RIM) < .03 && Math.abs(S.y - p.y - rimAt(p) - S.drop) < .03, `off the lip: ${Math.hypot(S.x - p.x, S.t - p.t).toFixed(2)} out, ${(S.y - p.y - rimAt(p)).toFixed(2)} up`); } } else held = 0; } return { S, did, on, c }; };
  try { P.reseed(0); assert.ok(Math.abs(CUP * (1 - Math.cos(EDGE)) - rimAt({ g: 0 })) < .02, 'the lip is just where the slide would go on to');
    for (const kind of ['park', 'mill', 'fair']) { const w = ways.first(kind); for (const side of [-1, 1]) for (const v of [14, 26, 44]) for (const fps of [30, 120]) {
      const all = run(w, v, side, fps, true, () => {}), at = `${kind} ${side} ${v} ${fps}`; assert.ok(all.on, `${at}: got on`); assert.ok(all.did.at(-1) === 'out' && !all.did.includes('over') && all.did.filter(e => e === 'land').length <= 2, `${at}: and left alone you stay on, over drops and hills, to the end of it: ${all.did.slice(-6)}`); assert.ok(!all.S.rim && !all.S.grind, 'and then you are off it');
      for (const assist of [true, false]) { const back = run(w, v, side, fps, assist, (S, q, c) => { q.pop = c > .4 && c < .4 + 1 / fps ? 1 : 0; return c < 4.2; }); if (assist) assert.ok(back.on && back.did.filter(e => e === 'grind').length >= 2 && back.S.way, `${at}: a jump comes back down on it: ${back.did}`);
        const in_ = run(w, v, side, fps, assist, (S, q) => { q.axis = -side; return !!S.rim || S.air > 0 && S.across * side > .3; }); if (kind === 'park' && in_.on) assert.ok(Math.cos(in_.S.spin + in_.S.spun) > .9, `${at} ${assist}: and none of that turns you round`); if (in_.on) assert.ok(in_.S.way === w && !in_.S.rim && !in_.did.includes('over') && in_.S.across * side < .7, `${at} ${assist}: leaning in drops you into the slide: ${in_.did}`);
        const out = run(w, v, side, fps, assist, (S, q) => { q.axis = side; }), hop = run(w, v, side, fps, assist, (S, q) => { q.axis = side; q.pop = S.rim ? 1 : 0; }); for (const o of [out, hop]) if (o.on) assert.ok(o.did.at(-1) === 'over' && !o.S.way && !o.S.grind, `${at} ${assist}: leaning or jumping out is over the side: ${o.did}`); } }
      // out of the sky on to it, however fast
      for (const side of [-1, 1]) for (const fps of [20, 60, 120]) for (const vy of [-3, -14, -40]) { const S = new Ride(w.c), q = w.at(72, {}), did = []; S.on = e => did.push(e); Object.assign(S, { x: q.x + Math.cos(q.a) * RIM * side, t: q.t - Math.sin(q.a) * RIM * side, v: 12, th: q.a, dir: q.a, y: q.y + rimAt(q) + .6, vy: vy + q.g * 12, air: .5 }); for (let i = 0; i < fps && S.air; i++) S.step(1 / fps, { ...I }); assert.ok(S.rim === side && S.way === w, `${kind} ${side}: from above, ${vy} m/s down at ${fps} a second: ${did}`); } }
  } finally { P.reseed(0); }
});
test('riding a slide without jumping, the edges leave you alone until you lean on one, and staying on one is not worth more and more', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { ways } = await slides(), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  try { P.reseed(0); for (const kind of ['park', 'mill']) { const w = ways.first(kind); for (const v of [16, 30, 46]) for (const f of [0, .6, 1.2, 2.2, 3.4]) { const S = new Ride(w.c); let on = 0; S.v = v; S.enter(w); for (let c = 0; S.way && c < 60; c += 1 / 60) { S.step(1 / 60, { ...I, axis: Math.sin(c * f * 2) * .85, boost: v > 40 ? 1 : 0 }, {}); on += S.rim ? 1 : 0; } if (f === 0 || f > 3) assert.equal(on, 0, `${kind}, ${v} m/s, weaving ${f}`); else assert.ok(S.t > w.to - 5, 'and if you do catch one, leaning back takes you off it again'); } }
    const w = ways.first('park'), S = new Ride(w.c); S.v = 20; S.enter(w); S.over = S.air = 0; let up = 0; for (let c = 0; S.way && c < 6 && !up; c += 1 / 60) { S.step(1 / 60, { ...I, axis: c > 1 && !S.air ? 1 : 0 }, {}); if (S.rim) up = c; } assert.equal(S.rim, 1, 'held hard against it you go up on to it'); assert.ok(up > 1.6, `${up}`); const had = S.pending; for (let c = 0; c < 20; c += 1 / 60) S.step(1 / 60, { ...I }, {}); assert.ok(S.rim && S.pending - had > 1500 && S.pending - had < 4000, `${S.pending - had | 0} for 20 s`);
    const { Ways } = await load('ways.js'), { park, mills } = await slides(), { Fairs } = await load('fair.js'), THREE = await load('three.module.min.js'), all = new Ways(park, mills, new Fairs(new THREE.Group(), park, mills));
    for (const kind of ['park', 'mill', 'fair']) for (const side of [-1, 1]) for (const v of [16, 26, 36]) { const w = all.first(kind), S = new Ride(w.c), did = []; let on = 0; S.on = e => did.push(e); S.v = v; S.enter(w); S.over = S.air = 0; for (let c = 0; c < 9 && S.way; c += 1 / 60) { S.step(1 / 60, { ...I, axis: c > .8 ? side : 0 }, {}); on += S.rim ? 1 : 0; } assert.ok(on > 4 && !S.way && did.at(-1) === 'over', `${kind} ${side} ${v}: never let go, you go up on the edge first and over the side from there: ${on}, ${did}`); }
    { const w = all.first('fair'); for (const side of [-1, 1]) { const S = new Ride(w.c); let t = -1, on = 0; S.v = 34; S.enter(w); S.over = S.air = 0; for (let c = 0; c < 5 && S.way; c += 1 / 60) { const q = { ...I }; if (t < 0 && S.tossed) { t = c; q.pop = 1; } if (t >= 0 && c - t < .15) q.axis = side; S.step(1 / 60, q, {}); on += S.rim ? 1 : 0; } assert.ok(t >= 0 && on, 'a jump just after a hill threw you still counts'); } }
  } finally { P.reseed(0); }
});
test('an edge catches you however you go for it: any key, thumb or stick, held or tapped, with a jump or without. And steering away gets you off', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { Ways } = await load('ways.js'), { park, mills } = await slides(), { Fairs } = await load('fair.js'), THREE = await load('three.module.min.js'), { rng } = await load('util.js'), ways = new Ways(park, mills, new Fairs(new THREE.Group(), park, mills)), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, r = rng(7);
  const hands = { keys: [1, 1, 0], thumb: [.55, 1, .12], stick: [.6, 1, .06] }, goes = { lean: {}, 'lean and hold on': { hold: 1 }, 'steer, then jump': { jump: .35 }, 'jump, then steer': { jump: -.12 }, 'jump and hold on': { jump: 0, hold: 1 }, 'tap both': { jump: -.05, tap: .18 } };
  try { P.reseed(0); for (const kind of ['park', 'mill', 'fair']) { const w = ways.first(kind); for (const assist of [true, false]) for (const hand in hands) for (const go in goes) { const [a, b, slow] = hands[hand], g = goes[go]; let got = 0, over = 0; const n = 12;
      for (let i = 0; i < n; i++) { const S = new Ride(w.c), side = i % 2 ? 1 : -1, t0 = r.range(.8, 6), amt = r.range(a, b), react = r.range(.22, .45), press = r.range(.06, .3), at = t0 + (g.jump ?? 0); let seen = 0, best = 0, axis = 0, popped = 0; S.assist = assist; S.v = r.range(16, 40); S.enter(w); S.over = S.air = 0; S.on = e => { if (e === 'over') over++; };
        for (let c = 0; c < t0 + 4.5 && S.way; c += 1 / 60) { const q = { ...I }, want = c < t0 || g.tap && c > t0 + g.tap || seen && !g.hold && c > seen + react ? 0 : side * amt; q.axis = axis = slow ? axis + (want - axis) * (1 - Math.exp(-1 / 60 / slow)) : want; if (g.jump !== undefined && !popped) { if (c >= at + press) popped = q.pop = 1; else if (c >= at) q.jump = 1; } S.step(1 / 60, q, {}); if (S.rim === side) { seen ||= c; best += 1 / 60; } } if (best > .7) got++; }
      assert.ok(got >= n * (g.tap ? .5 : .9), `${kind}, assist ${assist}, ${hand}, ${go}: ${got} of ${n}`); if (!g.hold) assert.equal(over, 0, `${kind}, assist ${assist}, ${hand}, ${go}: never over the side by mistake`); }
    // off it: let go and press that way again, or jump and then steer. Unless the slide is bending that way too: then it takes a good while, or a jump
    for (const jump of [false, true]) for (const side of [-1, 1]) { const S = new Ride(w.c); let on = 0, off = 0, bent = false; S.v = 26; S.enter(w); S.over = S.air = 0; for (let c = 0; c < 9 && S.way; c += 1 / 60) { const q = { ...I }; if (S.rim) bent ||= (w.at(S.along + 13, {}).a - w.at(S.along - 4, {}).a) * side > .05; if (!on) q.axis = c > .8 ? side : 0; else if (c > on + .5) { if (jump && !off) q.pop = 1; off ||= c; q.axis = !jump || c > off + .15 ? side : 0; } S.step(1 / 60, q, {}); if (S.rim) on ||= c; if (off && !S.way) off = c - off; } assert.ok(on && !S.way && off < (bent && !jump ? 5.2 : .7), `${kind} ${side}: off it in ${off.toFixed(2)} s`); } }
  } finally { P.reseed(0); }
});
test('the help on to a slide is gentle: no yank down on to it, no throwing you out of it, and a landing in it doesn\'t turn your head', async () => {
  const P = await load('path.js'), { Ride, GRAVITY } = await load('ride.js'), { Ways } = await load('ways.js'), { park, mills } = await slides(), ways = new Ways(park, mills), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  try { for (const seed of [0, 1]) { P.reseed(seed); const all = []; for (let k = 1; k < 30 && all.length < 4; k++) { const w = ways.look(k); if (w) all.push(w); }
    for (const w of all) for (const off of [0, 2.5]) for (const v of [14, 24, 34, 46]) for (const jump of [0, 1]) { const S = new Ride(w.c - 60); let got = 0, popped = 0; S.x += off; S.v = v; S.y = P.height(S.x, S.t); S.vy = (P.height(S.x, S.t + 1) - P.height(S.x, S.t - 1)) / 2 * v; S.on = e => { if (e === 'grind' || e === 'chute') got = 1; };
      for (let i = 0; i < 900 && !got && S.t < w.until + 20; i++) { const q = { ...I, axis: S.air ? 0 : Math.max(-1, Math.min(1, (Math.atan((P.centre(S.t + 15) + off - S.x) / 15) - S.th) * 3)), jump: jump && S.t > w.c - 18 && S.t < w.c - 1.5 ? 1 : 0 }; if (jump && !popped && S.t >= w.c - 1.5) popped = q.pop = 1; const flew = S.air, vy = S.vy, dir = S.dir; S.step(1 / 60, q, {}); if (flew && S.air && !S.way && !got) { assert.ok((vy - S.vy) * 60 < GRAVITY * 2, `${seed} ${w.c} ${v}: pulled down at ${((vy - S.vy) * 60 / GRAVITY).toFixed(1)} g`); assert.ok(Math.abs(S.dir - dir) * 60 < .7, `turned at ${(Math.abs(S.dir - dir) * 60).toFixed(2)} a second`); } } assert.ok(got, `${seed} ${w.c}, ${off} m off, ${v} m/s${jump ? ', jumping' : ''}: on to it`); }
    const w = all[0]; for (const late of [40, 58, 68]) { const S = new Ride(w.from + 10), f = P.flume(w.from + 20); let done = 0; S.y = P.railTop(S.t, f) + .1; S.air = .5; S.vy = -3; S.v = 26; const did = []; S.on = e => did.push(e); for (let i = 0; i < 400; i++) { const q = { ...I }; if (S.grind && !done && S.t > w.from + late) done = q.pop = 1; S.step(1 / 60, q, {}); } assert.ok(done && S.way === w && !did.includes('fall') && !did.includes('over'), `${seed}: jumping ${late} m along the pipe you go on into the slide: ${did}`); }
    for (const hold of [.2, .5]) { const S = new Ride(w.c), did = []; S.on = e => did.push(e); S.v = 26; S.enter(w); S.over = S.air = 0; let at = -1; for (let c = 0; c < 6; c += 1 / 60) { const q = { ...I }; if (at < 0 && c > .8 && !S.air) { at = c; q.pop = 1; } if (at >= 0 && S.air && c - at < hold) q.axis = 1; const yaw = S.yaw, was = S.air, spun = Math.cos(S.spin + S.spun); S.step(1 / 60, q, {}); if (was && !S.air) { assert.equal(S.yaw, yaw, 'your head stays where it was'); assert.ok(Math.abs(Math.cos(S.spin + S.spun) - spun) < .2, 'and so does the board'); } } assert.ok(S.way === w && !did.includes('over'), `turning in the air for ${hold} s: ${did}`); } }
  } finally { P.reseed(0); }
});
test('hold away from a slide in the air and you leave it, smoothly and from the start: it never keeps you close and then lets go all at once', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { Ways, along } = await load('ways.js'), { park, mills } = await slides(), ways = new Ways(park, mills), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
  try { P.reseed(0); for (const kind of ['park', 'mill']) { const w = ways.first(kind), f = P.flume(w.from + 20), off = S => S.t < w.until ? S.x - P.centre(S.t) : along(w.P, S.x, S.t)?.l; // how far to the side of the middle of it
      for (const from of ['pipe', 'open']) for (const side of [-1, 1]) for (const v of [18, 28, 40]) for (const fps of [60, 120]) { const S = new Ride(from === 'pipe' ? w.from + 6 : w.c), did = [], at = `${kind} ${from} ${side} ${v} ${fps}`; S.on = e => did.push(e); if (from === 'pipe') { S.y = P.railTop(S.t, f) + .1; S.air = .4; S.vy = (P.railTop(S.t + 1, f) - P.railTop(S.t, f)) * v - 2; } else { S.enter(w); S.over = S.air = 0; } S.v = v;
        let t = -1, was = null, speed = null, most = 0, l0 = 0, late = 0; for (let c = 0; c < 8; c += 1 / fps) { const q = { ...I }; if (t < 0 && !S.air && (from === 'pipe' ? S.grind > .1 : S.along > 30)) { q.pop = 1; S.load = .6; t = c; l0 = off(S); } if (t >= 0 && c - t > .05) q.axis = side; S.step(1 / fps, q, {}); if (t < 0 || c - t < .06) continue; const l = off(S); if (l === undefined || Math.abs(l) > 6 || !S.air || c - t > 1.6 || S.t < w.until && S.y < P.railTop(S.t, f)) { late = c - t; break; } // down beside the pipe, it is in your way like anything else
          if (was !== null) { const now = (l - was) * fps; if (speed !== null) { most = Math.max(most, Math.abs(now - speed)); } speed = now; } was = l; }
        assert.ok(t >= 0, `${at}: jumped`); assert.ok(most < 1.6 * Math.max(1, v / 28) * (60 / fps + .4), `${at}: ${most.toFixed(1)} m/s sideways all at once: ${did}`); assert.ok((was - l0) * side > .6 || (was * side) > 1.5 || from === 'pipe' && (was - l0) * side > -.6, `${at}: still held, ${l0.toFixed(1)} to ${was.toFixed(1)} m in ${late.toFixed(1)} s: ${did}`); } }
    // on your way up on to one, steering off to the side takes you as far as it does without the help, and no further
    for (const kind of ['park', 'mill']) { const w = ways.first(kind); for (const side of [-1, 1]) for (const v of [24, 32, 40]) { const [on, off_] = [true, false].map(assist => { const S = new Ride(w.c - 60); let t = -1; S.assist = assist; S.v = v; S.y = P.height(S.x, S.t); S.vy = (P.height(S.x, S.t + 1) - P.height(S.x, S.t - 1)) / 2 * v; for (let i = 0; i < 600 && (t < 0 || i - t < 90); i++) { const q = { ...I, axis: t >= 0 ? side : Math.max(-1, Math.min(1, (Math.atan((P.centre(S.t + 15) - S.x) / 15) - S.th) * 3)), jump: S.t > w.c - 18 && S.t < w.c - 1.5 ? 1 : 0 }; if (t < 0 && S.t >= w.c - 1.5) { q.pop = 1; t = i; } S.step(1 / 60, q, {}); } return (S.x - P.centre(S.t)) * side; });
      assert.ok(on > 3 && on < off_ + .6 && on > off_ - 3, `${kind} ${side} ${v}: ${on.toFixed(1)} m out after 1.5 s with it, ${off_.toFixed(1)} without`); } }
  } finally { P.reseed(0); }
});

test('stadium lights are rare, stand clear of everything beside the run, stop you like a post would, and come on after dark', async () => {
  const P = await load('path.js'), { floods, Floods, mast, lenses, TALL } = await load('flood.js'), { Terrain } = await load('terrain.js'), { Lattice } = await load('lattice.js'), { within } = await load('room.js'), { Ride } = await load('ride.js'), { Spider } = await load('spider.js'), THREE = await load('three.module.min.js'), { ways } = await slides(), lattice = new Lattice(new THREE.Material()), fat = { pine: 1.3, crag: 4, rock: .85, twig: 0 }, all = [];
  try { for (const seed of [0, 2, 3]) { P.reseed(seed); ways.fresh(); lattice.cache.clear(); lattice.plans.clear(); const make = () => Object.assign(Object.create(Terrain.prototype), { lattice, raw: new Map() }), T = make(); let here = 0; for (let q = 0; q < 24; q++) ways.look(q);
    for (let k = 3; k < 340; k++) { if (!floods(k).length) continue; for (const o of T.things(k)) { if (o.kind !== 'flood') continue; here++; all.push(o); const at = `${seed} at ${o.t | 0}`, c = P.centre(o.t); assert.ok(Math.abs(o.x - c) > P.halfWidth(o.t) + 4, `${at}: on the run`); assert.ok(Math.cos(o.ry) * (c - o.x) > 0, `${at}: looks at the run`);
      for (const [y, r, out] of [[4, .6, 0], [10, .5, 0], [TALL, 2.4, 1.2]]) { const x = o.x + Math.cos(o.ry) * out, t = o.t + Math.sin(o.ry) * out, i0 = Math.floor(x / P.CELL + .5), j0 = Math.floor((o.y + y) / P.CELL + .5), k0 = Math.floor(t / P.CELL + .5); for (const i of [i0 - 1, i0, i0 + 1]) for (const j of [j0 - 1, j0, j0 + 1]) for (const n of [k0 - 1, k0, k0 + 1]) for (const b of lattice.cell(i, j, n).list) assert.ok(!within(b, x - i * P.CELL, o.y + y - j * P.CELL, n * P.CELL - t, r), `${at}: in a street`);
        for (const w of ways.near(o.t, 1500)) for (const p of w.P) assert.ok(Math.hypot(p[0] - x, p[1] - o.y - y, p[2] - t) > r + 1.6, `${at}: in a slide`); }
      for (const q of [k - 1, k, k + 1]) for (const h of T.things(q)) { const w = fat[h.kind.replace(/\d+$/, '')] ?? .6; if (h.kind !== 'flood' && w) assert.ok(Math.hypot(h.x - o.x, h.t - o.t) > w * h.s + .7, `${at}: in a ${h.kind}`); } } }
    const kinds = l => l.map(o => `${o.kind} ${o.x.toFixed(2)} ${o.t.toFixed(2)}`).join(); for (const k of [22, 23, 24]) assert.equal(kinds(make().things(k)), kinds(T.things(k)), 'the same every time'); assert.ok(here < 24, `${here} in 16 km`); }
    assert.ok(all.length > 8, `${all.length} of them`); P.reseed(3); const o = floods(13).concat(floods(14))[0]; assert.ok(o); for (let t = 100; t < 6000; t += 180) { const q = Spider.place(t); if (q != null) for (let k = Math.floor(q / 48) - 1; k < q / 48 + 1; k++) for (const o of floods(k)) assert.ok(Math.abs(o.t - q) >= 34, 'not under the spider'); }
    const S = new Ride(o.t - 24), did = [], at = { ...o, y: P.height(o.x, o.t), s: 1 }; S.v = 20; S.x = o.x; S.y = P.height(S.x, S.t); S.th = S.dir = S.yaw = 0; S.on = e => did.push(e); let through = 0; for (let i = 0; i < 180; i++) { S.dir = S.th = Math.atan2(o.x - S.x, o.t - S.t); if (S.t > o.t - .3) { through = Math.abs(S.x - o.x) < .4; break; } S.step(1 / 60, { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, { hits: [at] }); } assert.ok(!through, `you can't ride through one: ${did}`);
    for (const o of all) { assert.equal(Floods.lit(o, 0), 0, 'off by day'); assert.ok(Floods.lit(o, .6) === 1, 'on at night'); } for (const g of [mast(), lenses()]) { for (const k of ['position', 'normal', 'color']) assert.ok(g.attributes[k].array.every(Number.isFinite), k); assert.ok(g.index.count > 300); }
  } finally { P.reseed(0); }
});

test('chair lifts go by a long way off, over the snow and clear of everything, and the chairs never stop or jump', async () => {
  const P = await load('path.js'), { Lines, Lifts, rope, seat, along, shaft, head, chair, guest, house, wheel, AWAY, HALF } = await load('lift.js'), { Dream } = await load('dream.js'), { Terrain } = await load('terrain.js'), { Lattice } = await load('lattice.js'), { within, skyline, onLine, standing } = await load('room.js'), THREE = await load('three.module.min.js'), lattice = new Lattice(new THREE.Material()); let n = 0, zones = 0;
  try { for (const seed of [0, 2, 5]) { P.reseed(seed); lattice.cache.clear(); lattice.plans.clear(); const world = () => { const D = new Dream(new THREE.Scene(), () => {}, lattice), T = Object.assign(Object.create(Terrain.prototype), { lattice, raw: new Map() }); return { D, T, L: new Lines(D, k => T.things(k)) }; }, { D, T, L } = world();
    for (let z = 0; z < 4; z++) { zones++; const o = L.find(z); if (!o) continue; n++; const at = `${seed}, ${z}`, pts = [], no = (c, m) => { if (c) assert.fail(`${at}: ${m}`); }; for (let u = 0; u <= o.long; u += 7) { const p = rope(o, u); assert.ok(Math.abs(p.x - P.centre(p.t)) >= AWAY, `${at}: near the run`); for (const s of [-1, 1]) { assert.ok(p.y - 5 > P.height(p.x + s * HALF, p.t) + 4, `${at}: in the snow`); pts.push([p.x + s * HALF, p.y - 2.2, p.t, 2.2]); } }
      for (const m of o.masts) for (let y = m.y; y > m.foot + 1; y -= 4) pts.push([m.x, y, m.t, 1]); for (const m of o.masts) assert.ok(Math.abs(m.foot - P.height(m.x, m.t)) < .01, 'stands on the snow');
      for (const [x, y, t, r] of pts) { const i0 = Math.floor(x / P.CELL + .5), j0 = Math.floor(y / P.CELL + .5), k0 = Math.floor(t / P.CELL + .5); for (const i of [i0 - 1, i0]) for (const j of [j0 - 1, j0]) for (const k of [k0 - 1, k0, k0 + 1]) for (const b of lattice.cell(i, j, k).list) no(within(b, x - i * P.CELL, y - j * P.CELL, k * P.CELL - t, r), 'in a street');
        for (const k of [k0 - 1, k0]) { for (const s of standing(k)) no(s.ball(x, y, t, r), 'in a hall'); const w = skyline(k); if (w) { const [, Y, Z] = onLine(w, x - w.x); no(Math.hypot(Y - y, Z - t) < 14, 'in the way of the sky train'); } } }
      for (const w of D.ways.near((o.t0 + o.t1) / 2, 2000)) for (const p of w.P) for (const [x, y, t, r] of pts) no((p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - t) ** 2 < (r + 2.5) ** 2, 'in a slide');
      for (let k = Math.floor(o.t0 / 48); k <= o.t1 / 48; k++) for (const h of T.things(k)) { const kind = h.kind.replace(/\d+$/, ''), w = { pine: 1.6, crag: 4, rock: 1, twig: 0 }[kind] ?? 1, tall = { pine: 8.5, crag: 15, rock: 1.2 }[kind] ?? 5; if (w) for (const [x, y, t, r] of pts) no(Math.hypot(h.x - x, h.t - t) < r * .6 + w * h.s * .8 && y - r < h.y + tall * h.s, `in a ${kind}`); }
      const all = seat(o, 0, 0).of; assert.ok(all > 60 && all <= 120, `${all} chairs`); for (const i of [0, 17]) { let was = null, half = 0; for (let c = 0; c < 520; c += .1) { const q = seat(o, i, c); if (was) { const d = Math.hypot(q.x - was[0], q.y - was[1], q.t - was[2]); no(d < .1 || d > .5, 'a chair stopped or jumped'); } was = [q.x, q.y, q.t]; if (q.t > o.t1) half = 1; } assert.ok(half, 'round the far wheel'); }
      if (n < 2) { const again = world().L.find(z); assert.deepEqual([again.x0, again.t0, again.y0, again.masts.map(m => m.t)], [o.x0, o.t0, o.y0, o.masts.map(m => m.t)], 'the same every time'); } } }
    assert.ok(n > 3 && n < zones * .8, `${n} in ${zones}`); for (const g of [shaft(), head(), chair([1, 0, 0]), guest(), house(), wheel()]) { assert.ok(g.index.count >= 60); for (const k of ['position', 'normal', 'color']) assert.ok(g.attributes[k].array.every(Number.isFinite), k); } assert.ok(shaft().attributes.normal.array.every((v, i) => i % 3 !== 1 || Math.abs(v) < 1e-6), 'pulled out long, a mast still has straight sides');
    P.reseed(0); const D = new Dream(new THREE.Scene(), () => {}, lattice), T = Object.assign(Object.create(Terrain.prototype), { lattice, raw: new Map() }), F = new Lifts(new THREE.Scene(), D, k => T.things(k)), o = F.lines.first(); D.lifts = F.lines; F.update(1 / 60, { t: o.t0 }, { x: 0, y: 0, z: 0 }); assert.ok(F.group.visible && F.shafts.count === o.masts.length && F.houses.count === 2); assert.equal(F.chairs.reduce((a, c) => a + c.count, 0), seat(o, 0, 0).of, 'a place for every chair'); const p = along(o, 300); assert.ok(!D.free([[p.x, p.y, p.t, 6]]), 'and nothing big comes through it');
  } finally { P.reseed(0); }
});

test('beams of light come down in every place, each with its own picture, but never under a roof or into a tunnel, and there are fewer of them when detail is low', async () => {
  const P = await load('path.js'), { beam, STYLE, Beams, gobos } = await load('beams.js'), { U } = await load('shaders.js'), THREE = await load('three.module.min.js'); assert.equal(STYLE.length, 6);
  try { for (const seed of [0, 3, 8]) { P.reseed(seed); let near = 0, all = 0; for (let z = 0; z < 12; z++) { const s = STYLE[P.zoneOf(z)], l = []; for (let n = 0; n * s.gap < P.ZONE; n++) { const o = beam(P.zoneOf(z), z, n); if (!o) continue; l.push(o); all++; assert.deepEqual(beam(P.zoneOf(z), z, n), o, 'the same every time');
      assert.ok(o.r >= s.r[0] && o.r <= s.r[1] && Math.abs(o.x - P.centre(o.t)) <= s.out); if (Math.abs(o.x - P.centre(o.t)) < o.r) near++; const w = P.nave(o.t), y = P.yarn(o.t), r = P.tram(o.t); assert.ok(!(w && o.t > w.from && o.t < w.to), 'not in the cathedral'); assert.ok(!(y && o.t > y.from && o.t < y.to), 'not in the street'); if (r && o.t > r.from && o.t < r.to) assert.ok(Math.abs(o.x - P.centre(o.t) + P.aside(r, o.t)) >= o.r + 9, 'not into the tunnel'); }
      assert.ok(l.length > 0 && l.length < P.ZONE / s.gap * .75, `${l.length} in place ${z}`); } assert.ok(all > 130 && all < 360, `beam count ${all}`); assert.ok(near > all * .15, `you ride through ${near} of ${all}`); }
    for (const _ of gobos()); const T = U.uGobo.value.image; assert.deepEqual([T.width, T.height, T.depth], [256, 256, 6]); for (let l = 0; l < 6; l++) { const at = T.data.subarray(l * 262144, (l + 1) * 262144); let lo = 255, hi = 0; for (let i = 1; i < at.length; i += 4) { lo = Math.min(lo, at[i]); hi = Math.max(hi, at[i]); } assert.ok(hi - lo > 60, `picture ${l} is only ${lo} to ${hi}`); }
    P.reseed(2); const B = new Beams(new THREE.Scene()), S = { t: 1000 }, off = { x: 0, y: 0, z: 0 }, lit = () => U.uRayP.value.filter(p => p.w > 0).length, n = [0, 1, 2, 3].map(level => { B.update(S, off, 3, 0, level); return [B.mesh.count, lit()]; }); assert.ok(n[0][0] > 0 && n[0][0] < n[1][0] && n[1][0] < n[2][0], n.join()); assert.ok(n[0][1] <= 3 && n[2][1] <= 6);
    for (let t = 60; t < 9000; t += 90) { B.update({ t }, off, t, 0, 3); assert.ok(B.mesh.count <= B.mesh.instanceMatrix.count); assert.ok(B.mesh.instanceMatrix.array.every(Number.isFinite)); const k = U.uRayK.value.x; assert.ok(k > .4 && k <= 1); const d = U.uRayD.value; assert.ok(Math.abs(d.length() - 1) < 1e-6 && d.y > .7, 'from overhead'); }
    const half = P.ZONE * .82; let at = half; for (let t = P.ZONE * .64; t < P.ZONE; t += 1) if (Math.abs(P.becoming(t) - .5) < Math.abs(P.becoming(at) - .5)) at = t; B.update({ t: at }, off, 0, 0, 2); assert.ok(U.uRayK.value.x > .98, 'gone at the border, where one kind turns into the next'); B.update(S, off, 0, 1, 2); assert.ok(!B.mesh.visible && !lit(), 'none while you are inside'); B.warm(true); assert.ok(B.mesh.visible && B.mesh.count === 1);
  } finally { P.reseed(0); }
});

test('built a piece at a time while the page loads, everything is there that is there built in one go', async () => {
  const { Dream } = await load('dream.js'), { Terrain } = await load('terrain.js'), { Lattice } = await load('lattice.js'), THREE = await load('three.module.min.js'), lattice = new Lattice(new THREE.Material()), doc = globalThis.document;
  const count = o => { let n = 0; o.traverse(() => n++); return n; }, both = make => [false, true].map(later => { const scene = new THREE.Scene(), [o, bits] = make(scene, later); let n = 0; if (later) for (const _ of bits) n++; return { o, n, all: count(scene), keys: Object.keys(o).sort().join() }; });
  const [a, b] = both((s, later) => { const o = new Dream(s, () => {}, lattice, later); return [o, later && o.make(s, lattice)]; }); assert.equal(b.all, a.all); assert.equal(b.keys, a.keys); assert.ok(b.n > 8, `${b.n} rests on the way`);
  const ctx = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 10 }) : () => ctx, set: () => true }); globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  try { const [c, d] = both((s, later) => { const o = new Terrain(s, later); return [o, later && o.make_()]; }); assert.equal(d.all, c.all); assert.equal(d.keys, c.keys); assert.ok(d.n > 8, `${d.n} rests on the way`); } finally { globalThis.document = doc; }
});

test('the bar waits for every shader, and says how many are done', async () => {
  const { Ready } = await load('ready.js'); let asked = 0; const programs = [3, 9, 6].map(n => ({ isReady: () => asked > n * 3 })), said = [];
  const r = new Ready({ info: { programs: programs.map(p => ({ isReady: () => { asked++; return p.isReady(); } })) } }); await r.shaders(p => said.push(p));
  assert.equal(said.at(-1), 1); assert.ok(said.length > 1); said.reduce((a, b) => (assert.ok(b > a), b));
});
