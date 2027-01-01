'use strict';
// Dream Slope: coming down badly, with help and without, and getting up again.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const DIR = path.join(__dirname, '..', 'dream-slope'), load = f => import(require('node:url').pathToFileURL(path.join(DIR, f)).href);
const idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, pitch: 0, boost: 0 }, PI = Math.PI, near = (a, q) => a - Math.round(a / q) * q;

// off a jump, doing one thing for so long, and then nothing until you are down
async function fly(keys, secs, { landing = false, up = 9, high = 6, face = 0, v = 22, then } = {}) {
  const { Ride } = await load('ride.js'), S = new Ride(300), did = []; S.landing = landing; S.assist = false; S.v = v; if (face) S.face = S.spun = PI; S.on = (k, o) => did.push([k, o]); S.leave(0); S.y += high; S.vy = up;
  for (let i = 0; i < 900 && S.air; i++) { const a = S.air, was = { spin: S.spin, flip: S.flip }; S.was = was; S.step(1 / 90, { ...idle, ...(a > .05 && a < .05 + secs ? keys : null) }); then?.(S); }
  assert.ok(!S.air, 'down'); return { S, did, wiped: did.some(([k]) => k === 'wipe'), land: did.find(([k]) => k === 'land')?.[1] };
}

test('with help, a spin finishes at whichever way round is nearer, forwards or switch, and you stay that way', async () => {
  for (const key of ['l', 'r']) for (const face of [0, 1]) for (let secs = .1; secs < 1.9; secs += .05) {
    let let_go = null; const { S, land, wiped } = await fly({ [key]: 1 }, secs, { landing: true, face, high: 9, then: S => { if (S.air > .05 + secs + .12 && let_go === null) let_go = S.spin; } });
    const all = let_go, halves = Math.round(all / PI), at = `${key} ${face} ${secs.toFixed(2)} s, ${(all * 180 / PI).toFixed(0)} degrees`; if (Math.abs(near(all, PI)) > 1.5) continue; // as good as half way: either will do
    assert.ok(!wiped && !land.bad, at); assert.equal(Math.abs(near(S.face, 2 * PI)) > 1, !!face !== !!(halves % 2), `${at}: facing`); assert.equal(land.half, Math.abs(halves), `${at}: counted`);
    const was = S.face; for (let i = 0; i < 360; i++) S.step(1 / 90, { ...idle }); if (!S.air) assert.equal(S.face, was, `${at}: and stays so`);
  }
});

test('either side of half way, the spin goes the shorter way', async () => {
  const { Ride } = await load('ride.js');
  for (const way of [-1, 1]) for (const turns of [0, 1, 2, 3]) for (const [deg, more] of [[60, 0], [80, 0], [100, 1], [120, 1]]) { const S = new Ride(300), from = way * (turns * PI + deg * PI / 180); S.landing = true; S.v = 20; S.leave(0); S.y += 1.5; S.vy = 0; S.spin = from; let most = 0;
    for (let i = 0; i < 300 && S.air; i++) { S.step(1 / 90, { ...idle }); if (S.air) { most = Math.max(most, Math.abs(S.spin - from)); S.last = S.spin; } }
    assert.ok(Math.abs(S.last - way * (turns + more) * PI) < .2, `${way * (turns * 180 + deg)} ends at ${(S.last * 180 / PI).toFixed(0)}`); assert.ok(most < 1.5, 'and never the long way round'); }
});

test('without help you come down as you are: a flip or a big spin left unfinished is a wipeout, and a finished one is not', async () => {
  for (const k of ['u', 'd']) { for (const secs of [.45, .6]) assert.ok((await fly({ [k]: 1 }, secs)).wiped, `half a flip, ${k} ${secs}`); const good = await fly({ [k]: 1 }, .97); assert.ok(!good.wiped && good.land.over === 1, `a whole one, ${k}`); }
  for (const k of ['l', 'r']) { assert.ok((await fly({ [k]: 1 }, .98)).wiped, `270, ${k}`); for (const [secs, half] of [[.63, 1], [1.27, 2]]) { const good = await fly({ [k]: 1 }, secs); assert.ok(!good.wiped && good.land.half === half, `${half * 180}, ${k}`); } }
  for (const k of ['l', 'r', 'u', 'd']) for (let s = .1; s < 2; s += .1) assert.ok(!(await fly({ [k]: 1 }, s, { landing: true })).wiped, `never with help: ${k} ${s}`);
});

test('a plain jump is never a wipeout, nor is a bit of steering in the air, a touch of a flip, or something you ran into', async () => {
  const { Ride } = await load('ride.js');
  for (const k of ['l', 'r']) for (let s = 0; s < .6; s += .05) for (const face of [0, 1]) for (const [up, high] of [[2, .5], [5, 1], [9, 6]]) assert.ok(!(await fly({ [k]: 1 }, s, { up, high, face })).wiped, `${k} ${s} ${up}`);
  for (const k of ['u', 'd']) for (let s = 0; s < .14; s += .02) assert.ok(!(await fly({ [k]: 1 }, s)).wiped, `${k} ${s}`);
  for (const how of ['strike', 'hop', 'meet']) { let done = 0; const { wiped } = await fly({ d: 1 }, .5, { then: S => { if (S.air > .6 && !done) { done = 1; if (how === 'strike') S.strike(-1, 0, .1); else if (how === 'hop') S.hop(6); else S.meet({ kind: 'pine', x: S.x, t: S.t }, { nx: 0, nt: -1, depth: .1 }); if (how === 'strike') S.excused = 1; } } }); assert.ok(!wiped, how); }
});

test('a wipeout costs the trick and the chain, is over in a second and a half, and leaves you riding forwards', async () => {
  const { Ride } = await load('ride.js'), { base } = await load('path.js');
  for (const v of [9, 16, 26, 42]) for (const [flip, spin, rate] of [[PI, 0, 0], [1.3, 0, 6], [-1.3, 0, -6], [-2.5, 0, 0], [0, 4.7, 0], [0, -4.7, 0], [2, 8, -6]]) for (const fps of [30, 60, 144]) {
    const S = new Ride(300), did = []; S.landing = false; S.on = k => did.push(k); Object.assign(S, { v, flip, spin, flipV: rate, combo: 3, pending: 900, score: 500, air: 1 }); S.land(S.y, 0, false); const at = `${v} ${flip} ${spin} ${fps}`;
    assert.ok(S.spill && did[0] === 'wipe' && !did.includes('land'), at); assert.equal(S.combo + S.pending, 0); assert.equal(S.score, 500); let c = 0, low = 99, jump = S.spill.angle, far = 0;
    while (S.spill) { const was = S.spill; S.step(1 / fps, { ...idle, l: 1, jump: 1, u: 1, pop: 1 }); c += 1 / fps; low = Math.min(low, S.v); far = Math.max(far, Math.abs(was.angle - jump)); jump = was.angle; for (const k of ['limp', 'sat', 'down']) assert.ok(was[k] >= 0 && was[k] <= 1, `${at} ${k}`); if (!S.spill) { assert.ok(Math.abs(near(was.angle, 2 * PI)) < 1e-6, `${at}: the right way up`); assert.ok(was.down < .05 && was.sat < .05 && was.limp < .01, `${at}: and up`); } assert.ok(c < 2); }
    assert.ok(c > 1 && c < 1.65, `${at}: ${c.toFixed(2)} s`); assert.ok(low >= 5.5 && low > v * .3, `${at}: slowest ${low.toFixed(1)}`); assert.ok(far * fps < 16, `${at}: ${(far * fps).toFixed(0)} rad/s`); assert.equal(S.face, 0); assert.ok(Math.abs(near(S.spun - S.lag, 2 * PI)) < .15, `${at}: ${S.spun}`); assert.ok(S.y > base(S.t) - 5);
    let back = 0; while (S.v < Math.min(v * .8, 20) && back < 5) { S.step(1 / fps, { ...idle }); back += 1 / fps; } assert.ok(back < 3, `${at}: ${back.toFixed(1)} s to get going again`);
  }
});

test('nothing you press in the middle of it is saved up for later', async () => {
  const { Ride } = await load('ride.js'), S = new Ride(300), did = []; S.landing = false; S.flip = PI; S.air = 1; S.land(S.y, 0, false); const I = { ...idle }; for (let i = 0; i < 60; i++) { I.pop = 1; S.step(1 / 90, I); } while (S.spill) S.step(1 / 90, I); S.on = k => did.push(k); for (let i = 0; i < 30; i++) S.step(1 / 90, I); assert.ok(!did.includes('leave') || S.air < .4); assert.equal(S.flip, 0);
});

test('on your back on to a rail throws you off it, and sliding along it sideways is as good as ever', async () => {
  const { Ride } = await load('ride.js'), P = await load('path.js'); let tried = 0; P.reseed(0);
  for (let t = 200; t < 30000; t += 40) { const r = P.rail(t); if (!r || t < r.from + 3 || t > r.to - 15 || r.way) continue; for (const [flip, spin, bad] of [[2.5, 0, 1], [0, PI / 2, 0], [0, PI, 0], [.5, 0, 0]]) { const S = new Ride(t), did = []; S.landing = false; S.on = k => did.push(k); S.x = P.centre(t) + r.off; S.y = P.railTop(t, r) + .1; S.v = 18; S.air = 1; S.vy = (P.railTop(t + 1, r) - P.railTop(t, r)) * 18 - 4; S.flip = flip; S.spin = spin; S.step(1 / 90, { ...idle });
      for (let i = 0; i < 3 && !did.length; i++) S.step(1 / 90, { ...idle }); const at = `${t} ${r.tube ? 'pipe' : r.wide ? 'duct' : 'bar'} ${flip} ${spin}: ${did}`; tried++; assert.equal(did.includes('wipe'), !!bad, at); assert.equal(!!S.grind, !bad || !!(r.tube || r.wide), at); for (let i = 0; i < 400; i++) S.step(1 / 90, { ...idle }); assert.ok(!S.spill && Number.isFinite(S.x + S.y + S.v), at); } }
  assert.ok(tried > 20, `${tried}`);
});

test('a wipeout in a slide, on the lip of one or on the train carries you along, and you get up in one piece', async () => {
  const { Ride } = await load('ride.js'), P = await load('path.js'), { Tramway } = await load('tramway.js'), { Ways } = await load('ways.js'), { Park } = await load('park.js'), { Crescents } = await load('crescent.js'), { Mills } = await load('mill.js'), { Lattice } = await load('lattice.js'), THREE = await load('three.module.min.js'); P.reseed(0);
  const M = new THREE.Material(), G = () => new THREE.Group(), park = new Park(G(), new Lattice(M)), ways = new Ways(park, new Mills(G(), park, new Crescents(G(), park, M), M)); P.lead((k, t) => ways.ramp(k, t), t => ways.near(t, 60));
  const fine = (S, at) => assert.ok([S.x, S.y, S.t, S.v, S.vy, S.th, S.spun].every(Number.isFinite), at);
  for (const kind of ['park', 'mill']) { const w = ways.first(kind); for (const how of ['cup', 'lip', 'again']) for (const v of [16, 34]) for (const flip of [2, -2.8]) { const S = new Ride(w.c), did = [], at = `${kind} ${how} ${v} ${flip}`; S.landing = S.assist = false; S.on = k => did.push(k); S.v = v; S.enter(w); S.along = 60; S.over = .05; S.vy = -2; S.air = .5; S.flip = flip; S.armed = 1;
      if (how === 'lip') { S.across = .8; S.perch(1, w.at(60, {})); assert.ok(!S.rim && !S.grind, `${at}: not up on it`); } for (let i = 0; i < 20 && !S.spill; i++) S.step(1 / 60, { ...idle }); assert.ok(S.spill && did.filter(k => k === 'wipe').length === 1 && S.way, at);
      let c = 0; while (S.spill) { S.step(1 / 60, { ...idle, l: +(how === 'again'), pop: 1 }); c += 1 / 60; fine(S, at); } assert.ok(c < 1.7, at); for (let i = 0; i < 900; i++) { S.step(1 / 60, { ...idle }); fine(S, at); } assert.ok(!did.includes('fall'), at); assert.equal(did.filter(k => k === 'wipe').length, 1, at); } }
  let n; for (let t = 100; !n; t += 100) n = P.tram(t); const W = new Tramway(), t = n.near + 260, S = new Ride(t); W.line = W.lay(n); W.tail = t - 34; W.v = 23; const q = W.at(t), did = []; S.on = k => did.push(k); S.landing = false; Object.assign(S, { x: q.x, y: q.y + 4.4, v: 23, th: q.a, dir: q.a, vy: q.g * 23, air: .4, tram: W, flip: 2.5 });
  for (let i = 0; i < 400; i++) { W.update(1 / 60, S); S.step(1 / 60, { ...idle }); fine(S, 'train'); if (did.includes('wipe') && !S.spill) break; } assert.ok(did.includes('roof') && did.includes('wipe') && !S.spill && S.roof, `on the train, and still on it: ${did}`);
});

test('both kinds of help are off until you ask for them, and what you chose is kept', () => {
  const main = fs.readFileSync(path.join(DIR, 'main.js'), 'utf8'), page = fs.readFileSync(path.join(DIR, '..', 'dream-slope.html'), 'utf8');
  for (const [id, key, name] of [['assist', 'HELP', 'Ride assist'], ['landing', 'LAND', 'Landing assist']]) { assert.match(main, new RegExp(`localStorage\\.getItem\\(${key}\\) === '1'`)); assert.match(main, new RegExp(`localStorage\\.setItem\\(${key}, S\\.${id} \\? '1' : '0'\\)`)); assert.match(page, new RegExp(`id="${id}"[^>]*><span>${name}</span><output>off</output>`)); }
});
