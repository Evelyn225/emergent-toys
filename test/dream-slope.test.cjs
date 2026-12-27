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
    for (const v of [0, 1, 2, 3]) { const n = [0, 1, 2, 3, 4].map(l => { const g = segment(w, kind, v, l); assert.ok(!g.attributes.position.array.some(Number.isNaN)); return g.index.count; });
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
    S.step(1 / 90, input, { auto: !hands }); assert.ok([S.x, S.y, S.t, S.v, S.vy].every(Number.isFinite)); seen.sum += S.v; seen.n++; seen.top = Math.max(seen.top, S.v); seen.up = Math.max(seen.up, S.y - path.height(S.x, S.t));
  }
  path.reseed(0); return { S, seen, mean: seen.sum / seen.n };
}
const steer = (S, path, off = 0) => { const far = S.v * .7; return Math.max(-1, Math.min(1, (Math.atan((path.centre(S.t + far) + off - S.x) / far) - S.th) * 4)); }, home = steer;

test('riding keeps its speed, whether you steer or not', async () => {
  for (const seed of [0, 5, 77]) {
    const calm = await ride(seed, 60), free = await ride(seed, 60, () => ({})), weave = await ride(seed, 60, (S, c) => ({ axis: Math.sin(c * 1.6) * .9 }));
    assert.ok(calm.mean > 18 && calm.mean < 28, `on its own ${calm.mean}`); assert.ok(free.mean > 27, `hands off ${free.mean}`); assert.ok(weave.mean > 17, `weaving ${weave.mean}`);
    for (const r of [calm, free]) assert.ok(!r.seen.fall && !r.seen.bump, 'stays on the run by itself');
  }
});

test('jumps hang, tricks score and fill the boost, and nothing is thrown into orbit', async () => {
  for (const seed of [0, 5, 77]) {
    const { S, seen } = await ride(seed, 60, (S, c, path) => S.air > .1 ? { axis: S.air < 1 ? 1 : 0, jump: S.air > 1 ? 1 : 0 } : { axis: home(S, path), jump: path.kicker(S.t + .5) > 0 ? 1 : 0 });
    const airs = seen.land.map(o => o.air); assert.ok(airs.filter(a => a > 1.6).length >= 3, `airs ${airs.map(a => a.toFixed(1))}`); assert.ok(seen.land.some(o => o.half >= 2), 'a full turn'); assert.ok(S.score > 1500, `score ${S.score}`); assert.ok(seen.up < 45, `${seen.up} m up`);
    assert.ok(seen.land.filter(o => o.bad).length <= 1, 'landings straighten themselves');
  }
});

test('flips land, and rails can be caught from the air', async () => {
  const flips = await ride(0, 60, (S, c, path) => S.air > .1 ? { u: S.air > .15 && S.air < .9 ? 1 : 0 } : { axis: home(S, path), jump: path.kicker(S.t + .5) > 0 ? 1 : 0 }); assert.ok(flips.seen.land.some(o => o.over >= 1), 'a flip');
  const rails = await ride(0, 90, (S, c, path) => { const r = path.rail(S.t + S.v * 1.6); return { axis: S.air ? 0 : steer(S, path, r ? r.off : 0), jump: !S.air && path.rail(S.t + 14) && !path.rail(S.t + 9) ? 1 : 0 }; }); assert.ok(rails.seen.grind >= 2, `${rails.seen.grind} rails`);
});

test('each seed is its own mountain, and the same one every time', async () => {
  const path = await load('path.js'), look = n => { path.reseed(n); const a = []; for (let t = 100; t < 2000; t += 50) a.push(path.height(path.centre(t) + 30, t).toFixed(3)); path.reseed(0); return a.join(); };
  assert.equal(look(4), look(4)); assert.notEqual(look(4), look(5));
});

test('the fractals fit inside their openings', async () => {
  const { grow, KINDS } = await load('fractals.js');
  for (const kind of new Set(KINDS.flat())) if (kind !== 'frame') for (const r of [0, .5, .99]) { const l = grow(kind, r); assert.ok(l.length > 50 && l.length < 1200, `${kind} ${l.length}`); for (const p of l) assert.ok(Math.hypot(p.e[12], p.e[13], p.e[14]) < 330, kind); }
});

test('everything you can hold is shown off properly', async () => {
  const { ITEMS, FINISHES } = await load('items.js'); assert.ok(ITEMS.length >= 5);
  for (const d of ITEMS) { if (d.names) assert.equal(d.names.length, FINISHES.length); for (const [i, c] of d.clips.entries()) { const at = `${d.name} ${i}`;
    for (const k of ['p', 'r', 'h', 'th', 'a', 'b', 'c', 'w', 'f']) if (c[k]) { for (let j = 1; j < c[k].length; j++) assert.ok(c[k][j][0] > c[k][j - 1][0], `${at} ${k} ${j} goes forwards in time`); if (k !== 'th') assert.ok(c[k].flat(2).every(Number.isFinite), `${at} ${k}`); }
    assert.deepEqual(c.p[0][1], c.p.at(-1)[1], `${at} ends where it began`); assert.equal(c.p.at(-1)[0], c.d); for (const k in d.rest) if (c[k]) assert.equal(c[k][0][1], d.rest[k], `${at} ${k} starts at rest`);
    if (c.air) assert.ok(c.air[1] < c.d && Number.isInteger(c.air[3]), `${at} is caught the right way round`); } }
});

test('fingers close until they touch and never go through', async () => {
  const { Hand } = await load('hand.js'), hand = new Hand(Array.from({ length: 30 }, () => ({ set() {} })));
  const settle = (hold, touch, tip = [-.03, -.045, -.05]) => { for (let i = 0; i < 90; i++) hand.solve(1 / 60, hold, tip, touch); return hand.chains.slice(0, 4).flatMap(c => [1, 2, 3].map(k => touch(c.p[k]))); };
  for (const [y, z, r] of [[-.030, -.070, .010], [-.036, -.066, .016]]) { const gaps = settle([1, 1, 1, 1], p => Math.hypot(p[1] - y, p[2] - z) - r); assert.ok(gaps.every(g => g > .006), `through it: ${Math.min(...gaps)}`); assert.ok(Math.min(...gaps) < .014, 'touching it'); }
  settle([1, 1, 1, 1], () => 9); const fist = hand.chains[1].p[3][2]; settle([0, 0, 0, 0], () => 9); assert.ok(hand.chains[1].p[3][2] < fist - .05, 'open reaches further than closed');
  const t = [-.02, -.04, -.05]; settle([1, 1, 1, 1], () => 9, t); assert.ok(Math.hypot(...hand.chains[4].p[3].map((v, i) => v - t[i])) < .002, 'the thumb gets where it is going');
});

test('no finger goes through anything in any animation', async () => {
  const pen = new Proxy(function () {}, { get: (_, k) => k === 'measureText' ? () => ({ width: 1 }) : k === Symbol.toPrimitive ? () => 0 : pen, set: () => true, apply: () => pen }), had = global.document; global.document = { createElement: () => ({ getContext: () => pen }) };
  try {
    const { Held, ITEMS } = await load('items.js'), THREE = await load('three.module.min.js'), held = new Held(new THREE.Group()), where = { x: 0, y: 0, z: 0, wide: 1, zoom: 1, hide: false }, cam = new THREE.Vector3(), v = new THREE.Vector3();
    for (const [i, d] of ITEMS.entries()) for (const [k, c] of d.clips.entries()) {
      held.take(i); held.up = held.out = held.w = 0; for (let n = 0; n < 20; n++) held.update(1 / 60, where, cam); held.inspect(k); let worst = 9, at = 0;
      for (let n = 0; n < c.d * 60; n++) { held.update(1 / 60, where, cam); for (const h of held.it.hits) for (const f of held.hand.chains) for (let s = 0; s < 3; s++) for (const t of s ? [.25, .5, .75, 1] : [.75, 1]) { v.set(...f.p[s].map((q, j) => q + (f.p[s + 1][j] - q) * t)).applyMatrix4(h.m); const [x, y, z] = [Math.abs(v.x - h.c[0]) - h.h[0], Math.abs(v.y - h.c[1]) - h.h[1], Math.abs(v.z - h.c[2]) - h.h[2]], e = Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(0, Math.max(x, y, z)); if (e < worst) { worst = e; at = n / 60; } } }
      assert.ok(worst > .006, `${d.name} ${k}: ${(worst * 1000).toFixed(1)} mm from a finger's middle at ${at.toFixed(2)}s`);
    }
  } finally { global.document = had; }
});

test('its files are deployed', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  assert.ok(vercel.builds.some(b => b.src === 'dream-slope/**'));
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.js'))) for (const [, dep] of fs.readFileSync(path.join(DIR, f), 'utf8').matchAll(/from\s*["']\.\/([\w.-]+)["']/g)) assert.ok(fs.existsSync(path.join(DIR, dep)), `${f} imports ${dep}`);
  const page = fs.readFileSync(path.join(ROOT, 'dream-slope.html'), 'utf8');
  for (const [, u] of page.matchAll(/(?:href|src)="(dream-slope\/[^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, u)), u);
});
