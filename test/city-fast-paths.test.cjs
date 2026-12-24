'use strict';
// The quick versions of code that runs for nearly every cell drawn give what the plain ones they stand in for do.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const { loadCity } = require('./helpers/load-city.cjs');
const { ev } = loadCity();
const file = n => fs.readFileSync(path.join(__dirname, '../city', n), 'utf8');

test('mod and rel: always in range, and exactly the remainder', () => {
  const r = JSON.parse(ev(`(() => {
    let out = 0, off = 0, seed = 5; const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
    const slow = (v, m) => ((v % m) + m) % m, near = (p, q) => p === q;
    const vals = [0, -0, 8, -8, 7.999999999999999, -1e-18, 1e-18, -1e-9, 256, -256, 16384, 2 * Math.PI, -2 * Math.PI]; for (let k = 0; k < 20000; k++) vals.push((rnd() - .5) * 10 ** (rnd() * 6));
    for (const v of vals) for (const m of [8, 24, 256, 16384, 2 * Math.PI]) { const q = mod(v, m); if (!(q >= 0 && q < m)) out++; if (!near(q, slow(v, m), m)) off++; }
    let far = 0; const was = worldReady; for (const ready of [false, true]) { worldReady = ready; const size = ready ? OCEAN_SIZE : N;
      for (const v of vals) { const q = rel(v), old = ready && Math.abs(v) < size / 2 ? v : slow(v + size / 2, size) - size / 2; if (!(q >= -size / 2 && q < size / 2) || !near(q, old, size)) far++; } } worldReady = was;
    return JSON.stringify({ out, off, far, nan: [mod(NaN, 8), mod(Infinity, 8)].every(Number.isNaN) });
  })()`));
  assert.deepEqual(r, { out: 0, off: 0, far: 0, nan: true });
});

test('a plain box drawn a column at a time matches casting a ray at every cell: depth, face, place on it and which way it looks', () => {
  const ctx = vm.createContext({});
  vm.runInContext(file('core.js'), ctx);
  const src = file('render.js'), box = src.slice(src.indexOf('const FAR = '), src.indexOf('// a box at world position (x, y)')); // (with the map of what's hidden, which it asks)
  vm.runInContext(`let mode='walk',room=null,cols=64,rows=48,dx=1,dy=0,tf=.7,projX=cols/2/tf,projY=26,hor=24,eye=.5,vis=40,amb=1,lodDither=false,drawNoGlow=0,CLIP0=0,CLIP1=Infinity,drawnThrough=false;
    const ZB=new Float64Array(cols*rows),ZBG=new Float64Array(cols*rows),BG=new Uint8Array(cols*rows),FL=new Uint8Array(cols*rows),NOGLOW=new Uint8Array(cols*rows);\n${box}`, ctx);
  const r = JSON.parse(vm.runInContext(`(() => {
    let seed = 17, bad = 0, painted = 0; const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
    for (let n = 0; n < 500; n++) {
      const yaw = n % 5 ? rnd() * 7 : [0, Math.PI / 2, Math.PI, 0][n % 4], ang = n % 3 ? rnd() * 7 : 0; dx = Math.cos(yaw); dy = Math.sin(yaw); eye = rnd() * 3;
      const z0 = rnd() * 2 - 1, b = { x: rnd() * 12 - 6, y: rnd() * 12 - 6, c: Math.cos(ang), s: Math.sin(ang), hl: .05 + rnd() * 2, hw: .05 + rnd() * 2, z0, z1: z0 + rnd() * 3 };
      const run = by => { const hits = new Map(); ZB.fill(30); drawBox(b, (i, t) => { hits.set(i, [t, HIT.face, HIT.u, HIT.v, HIT.w, HIT.nx, HIT.ny, HIT.nz].join()); return true; }, by); return hits; };
      const fast = run(rayBox), slow = run((...q) => rayBox(...q)); painted += slow.size;
      if (fast.size !== slow.size) bad++; else for (const [i, h] of slow) if (fast.get(i) !== h) { bad++; break; }
    }
    return JSON.stringify({ bad, painted });
  })()`, ctx));
  assert.equal(r.bad, 0); assert.ok(r.painted > 20000, `${r.painted} cells drawn`);
});
