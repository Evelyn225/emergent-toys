'use strict';
// Dream Slope's cliffs: each one kind of rock from end to end, never the kind before it, and only ever a matter of looks.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const load = f => import(pathToFileURL(path.join(__dirname, '..', 'dream-slope', f)).href);

test('there are many kinds of cliff, each made of sound triangles, cheap far off, and none of them out over the run', async () => {
  const { KINDS, SHAPES, piece } = await load('cliffs.js'); assert.ok(KINDS.length >= 10);
  for (const [i, kind] of KINDS.entries()) for (let v = 0; i && v < SHAPES[i]; v++) {
    const near = piece(kind, v), far = piece(kind, v, true);
    for (const [g, most] of [[near, 5200], [far, 900]]) { const p = g.attributes.position, n = g.attributes.normal; assert.ok(p.count % 3 === 0 && p.count / 3 > 100 && p.count / 3 < most, `${kind}${v}: ${p.count / 3} triangles`); assert.ok(!p.array.some(Number.isNaN)); for (let q = 0; q < n.count; q++) assert.ok(Math.abs(Math.hypot(n.getX(q), n.getY(q), n.getZ(q)) - 1) < .03, `${kind}${v}: a corner with no side to it`); g.computeBoundingBox(); }
    const a = near.boundingBox, b = far.boundingBox; assert.ok(a.min.y < -2.5 && a.max.y > 14 && a.max.y < 34 && a.min.x < -5.5 && a.max.x > 5.5 && a.max.z < 7, kind); assert.ok(Math.abs(a.max.y - b.max.y) < 4.5, `${kind}${v} changes height as you come up to it`);
    for (let q = 0, p = near.attributes.position; q < p.count; q++) assert.ok(p.getY(q) > 5 || p.getY(q) < 0 || p.getZ(q) < 4.2, `${kind}${v} sticks out where you ride`);
  }
});

test('every cliff is one kind from end to end and not the kind before it, each place has its own, and a seed always gives the same', async () => {
  const P = await load('path.js'), { cliffs, cliffAt } = await load('cliffs.js'), seen = new Map();
  try { for (const seed of [0, 1, 5]) { P.reseed(seed); const was = JSON.stringify([1, 2, 3].map(cliffs)); let miss = 0, on = 0;
    for (let n = 0; n < 24; n++) { const l = cliffs(n); l.forEach((c, i) => { assert.ok(c.to - c.from <= 306, `${c.to - c.from} m of the same`); if (i) assert.notEqual(c.kind, l[i - 1].kind); (seen.get(c.place) || seen.set(c.place, new Set()).get(c.place)).add(c.kind); }); }
    for (let t = 300; t < 60000; t += 7) for (const sg of [-1, 1]) if (P.cliff(t, sg).tall > 5) { on++; if (!cliffAt(t, sg)) miss++; } assert.ok(on > 1000); assert.equal(miss, 0);
    P.reseed(99); cliffs(1); P.reseed(seed); assert.equal(JSON.stringify([1, 2, 3].map(cliffs)), was); } } finally { P.reseed(0); }
  assert.equal(seen.size, 6); assert.equal(new Set([...seen.values()].flatMap(s => [...s])).size, 10); for (const s of seen.values()) assert.ok(s.size >= 3);
});

test('what a cliff looks like stands where you run into it', async () => {
  const P = await load('path.js'), { Terrain } = await load('terrain.js'), T = Object.create(Terrain.prototype); let n = 0;
  try { for (const seed of [0, 1]) { P.reseed(seed); for (let k = 4; k < 160; k++) { const l = T.things(k).filter(o => o.kind === 'crag'); for (const o of l) { const q = o.look; if (!q) continue; n++; assert.ok([q.x, q.y, q.t, q.s, q.sy, q.ry, q.tint].every(Number.isFinite)); assert.ok(q.tint >= 0 && q.tint < 1); assert.ok(Math.hypot(q.x - o.x, q.t - o.t) < 11, `${q.kind} ${Math.hypot(q.x - o.x, q.t - o.t).toFixed(1)} m from what it is`); } } } } finally { P.reseed(0); }
  assert.ok(n > 400);
});

test('the first kind of crag is rock, and not one of the things in the cliffs that glow at night', async () => {
  const { crag } = await load('terrain.js'), { piece } = await load('cliffs.js'), what = g => { const c = g.attributes.color, s = new Set(); for (let i = 0; i < c.count; i++) s.add(Math.floor(c.getW(i) * 17 + .5)); return s; }; // the sum in the shader
  for (const v of [1, 2, 3]) for (const far of [false, true]) assert.deepEqual([...what(crag(v, far))], [17]);
  assert.ok(what(piece('carved', 0)).has(16) && !what(piece('carved', 0)).has(17), 'the windows are the ones that do');
  assert.match(require('node:fs').readFileSync(path.join(__dirname, '..', 'dream-slope', 'shaders.js'), 'utf8'), /if \(kind > 16\) kind = 1;/);
});
