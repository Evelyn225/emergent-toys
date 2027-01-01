// A long way off, now and then: a mountain people have been living in for a very long time. It is hundreds of split pillars
// standing together. Houses crowd the flat tops and hang off the sides, with stairs and bridges between, up to a shrine at the top. It is only ever seen from far away.
import * as THREE from './three.module.min.js';
import { Builder, rng, clamp, smooth, hash2, noise, fbm } from './util.js';
import { L } from './textures.js';
import { house, DISTRICTS } from './city.js';
import { spire } from './gothic.js';
import { Kit } from './halls.js';
import { base, side, nave, CELL, ZONE, seed } from './path.js';
import { solidMaterial } from './shaders.js';

const TAU = 6.28318, HIGH = 540, FOOT = -430, WIDE = 330, SEE = 2100, BIG = 5; // BIG: its beds and joints are this many times the size of those in the cliffs by the run
const LAMP = [1, .68, .30], STONE = [.62, .59, .54], WALL = [.80, .77, .70], WOOD = [.40, .28, .19], DARK = [.24, .20, .18];
// how far out it reaches, all the way round and all the way up: ribs, gullies, and shoulders that stand out from it
const SPURS = [[.9, 105, .34, 150], [2.5, 85, .26, 285], [3.9, 115, .38, 60], [5.3, 80, .28, 230]];
export const rock = (a, y) => {
  const u = clamp((y - FOOT) / (HIGH - FOOT)), c = Math.cos(a), s = Math.sin(a), n1 = 1 - Math.abs(noise(c * 1.9 + 9, s * 1.9 + y / 900)) * 2, n2 = 1 - Math.abs(noise(c * 4.6 - 3, s * 4.6 + y / 420)) * 2; let R = WIDE * Math.pow(1 - u, 1.12) * (.62 + .34 * n1 * smooth(1.05, .5, u) + .18 * n2) + 10 * (1 - u);
  for (const [q, far, w, top] of SPURS) { const d = Math.atan2(Math.sin(a - q), Math.cos(a - q)) / w; R += far * Math.exp(-d * d) * smooth(top + 10, top - 14, y + 26 * d * d) * (1 - .25 * smooth(top - 300, top, y)); }
  return Math.max(2, R);
};
const crest = (x, z) => { const a = Math.atan2(z, x), R = Math.hypot(x, z); let lo = FOOT, hi = HIGH; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; rock(a, m) > R ? lo = m : hi = m; } return lo; };

// It is not one rock but some hundreds of them: split pillars standing packed together, each a pile of beds, every one with its own
// flat top, so there is always another ledge, another corner and another gap to look into
export function pillars() {
  const r = rng(515), l = []; const add = (x, z, w, top, sides) => l.push({ x, z, w, top, sides, turn: r() * TAU, key: r() * 90, shade: r.range(.80, 1.10), lx: r.range(-.02, .02), lz: r.range(-.02, .02), near: [] });
  const gap = 37; for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) { const x = (i + (j & 1) * .5 + r.range(-.26, .26)) * gap, z = (j * .87 + r.range(-.24, .24)) * gap, y = crest(x, z); if (y < FOOT + 45) continue; add(x, z, gap * (r() < .16 ? r.range(1.0, 1.3) : r.range(.52, .80)), y + r.range(-26, 22) + (r() < .13 ? r.range(18, 52) : 0), 13); }
  for (let n = l.length, i = 0; i < n; i++) { const p = l[i], out = Math.atan2(p.z, p.x); for (let k = 0, m = r.int(0, 2); k < m; k++) { const a = out + r.range(-1.5, 1.5), d = p.w * r.range(.80, 1.12), w = p.w * r.range(.24, .46); add(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, w, p.top - r.range(6, 95) + (r() < .12 ? 40 : 0), 8); } } // slivers come away from the big ones, needles stand beside them
  l.push({ x: 0, z: 0, w: 21, top: HIGH, sides: 14, turn: .3, key: 4, shade: 1, lx: 0, lz: 0, near: [] });
  for (const p of l) { p.foot = p.top - (p.sides > 8 ? 250 : 190); p.near = l.filter(q => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < p.w + q.w + 16); const n = Math.max(5, Math.round((p.top - p.foot) / (p.sides > 8 ? 13 : 15))); let k = 1; p.beds = []; for (let i = 0; i < n; i++) { const f = i / n, g = (i + 1) / n, end = i === n - 1; p.beds.push([p.foot + (p.top - p.foot) * f + (i ? r.range(-2, 2) : 0), k, k *= r.range(.965, 1.0)]); if (!end) k *= r() < .42 ? r.range(.80, .92) : r.range(.985, 1.03); } p.k = Math.min(1, .72 + r() * .2); const f = p.k / k; for (const b of p.beds) { const t = clamp((b[0] - p.foot) / (p.top - p.foot)); for (const i of [1, 2]) b[i] = Math.min(b[i] * f, 1.75 - .6 * t); } }
  return l;
}
// how far out the side of one is, that way and that high
const reach = (p, a, y) => { let b = p.beds[0]; for (const q of p.beds) if (q[0] <= y) b = q; return p.w * b[1] * (.90 + .13 * noise(Math.floor(((a - p.turn) / TAU % 1 + 1) % 1 * p.sides / 2) * 1.7 + p.key, 3)); };
const inside = (p, x, y, z, k = .84) => y < p.top - 1 && y > p.foot && (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z) < p.w * p.w * k * k;
const shut = (p, x, y, z, k) => p.near.some(q => inside(q, x, y, z, k));

function stone(all) {
  const P = [], N = [], C = [];
  const tri = (a, b, c, me) => {
    const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3, mz = (a[2] + b[2] + c[2]) / 3; if (me.near.some(q => inside(q, mx, my + 5, mz, .74) && inside(q, mx, my - 5, mz, .74))) return; // buried in the one next to it
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]) || 1;
    for (const p of [a, b, c]) { let o = 1; for (const q of me.near) if (p[1] < q.top) { const X = p[0] + m[0] / l * 2 - q.x, Z = p[2] + m[2] / l * 2 - q.z, d = Math.sqrt(X * X + Z * Z) - q.w; if (d < 15) o -= .34 * (1 - Math.max(d, 0) / 15) * clamp((q.top - p[1]) / 14); } o = clamp(o, .26, 1); P.push(p[0], p[1], p[2]); N.push(m[0] / l, m[1] / l, m[2] / l); C.push(o * me.shade, o, o, .95); }
  };
  for (const p of all) {
    const S = p.sides, ring = (y, k) => Array.from({ length: S }, (_, i) => { const a = (i + .22 * noise(i * 3.1 + p.key, 2)) / S * TAU + p.turn, g = p.w * k * (.90 + .13 * noise(Math.floor(i / 2) * 1.7 + p.key, 3) + .13 * noise(i * .7 + p.key, y * .043) - .20 * Math.max(0, noise(i * .9 + 9, y * .11 + p.key))), Y = y - p.top; return [p.x + Math.cos(a) * g + p.lx * Y, y + 2.2 * noise(i * .4 + p.key, y * .05), p.z + Math.sin(a) * g + p.lz * Y]; });
    let last = null; p.beds.forEach(([y, k0, k1], j) => { const top = p.beds[j + 1]?.[0] ?? p.top, was = j ? p.beds[j - 1][2] : k0, foot = ring(y + Math.min(7, Math.max(0, was - k0) * p.w * .95), k0), head = ring(top, k1), band = (A, B) => { for (let i = 0; i < S; i++) { const q = (i + 1) % S; if ((i + j) & 1) { tri(A[q], A[i], B[i], p); tri(A[q], B[i], B[q], p); } else { tri(A[q], A[i], B[q], p); tri(A[i], B[i], B[q], p); } } }; if (last) band(last, foot); band(foot, head); last = head; });
    const m = [0, 1, 2].map(q => last.reduce((s, v) => s + v[q], 0) / S); m[1] += p.w * .16; for (let i = 0; i < S; i++) tri(last[(i + 1) % S], last[i], m, p);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Int8BufferAttribute(N.map(v => Math.round(v * 127)), 3, true)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return g;
}

export function build() {
  const b = new Builder(), k = new Kit(), r = rng(516), row = new THREE.Matrix4(), T = DISTRICTS[0], all = pillars(); let homes = 0, bridges = 0, flights = 0;
  const at = (x, y, z, a) => row.clone().makeRotationY(Math.PI / 2 - a).setPosition(x, y, z); // x along the ledge, z out over the drop
  const COLOUR = [WALL, [.95, .86, .72], [.80, .62, .52], [.74, .78, .76], [.86, .74, .58]], lamp = (x, y, z, s = .9) => k.box(x, y, z, s, s * 1.2, s, LAMP, 3.6);
  const pine = (x, y, z, h) => { for (const [f, w] of [[.12, .30], [.38, .23], [.64, .15]]) k.cone(x, y + h * f, z, h * w, .02 * h, h * .40, [.07, .13, .10], .95, 5); };
  for (const p of all) {
    const out = Math.atan2(p.z, p.x), high = p.top, R = p.w * p.k, town = fbm(p.x / 150 + 31, p.z / 150 + high / 260, 2) + .34; if (high < -250) continue;
    const X = (a, d) => p.x + Math.cos(a) * d, Z = (a, d) => p.z + Math.sin(a) * d;
    // on top: a ring of houses looking out over the edge, the taller ones behind, on a wall that levels the rock
    if (p.sides > 8 && p.w < 40 && high < HIGH - 5) {
      if (town > r() * .3) {
        const n = Math.max(3, Math.round(R * TAU / 15)), a0 = r() * TAU; b.push(at(p.x, high - 3, p.z, out)); b.lathe(0, 0, [[R * .86, -9], [R * .84, 3.6], [R * .3, 5]], 11, L.masonry, STONE, {}); b.pop();
        for (let i = 0; i < n; i++) { const a = a0 + (i + r.range(-.12, .12)) / n * TAU, d = R * .60; if (shut(p, X(a, R), high + 6, Z(a, R), .9) || r() < .10) continue; const w = Math.min(7.4, R * .60 / n * TAU * .56) * r.range(.84, 1.1), h = r.range(8, 17) * (r() < .16 ? 1.7 : 1), deep = r.range(7.5, 11); b.push(at(X(a, d - deep * .30), high - 1, Z(a, d - deep * .30), a)); b.ao = (x, Y) => .55 + .45 * clamp(Y / 7); b.town = i; house(b, 4000 + homes * 31, T[homes % T.length], 0, -w, w, 0, deep, h, 1); b.ao = null; b.pop(); homes++;
          if (r() < .55) lamp(X(a, R * .60 + deep * .8), high + 3, Z(a, R * .60 + deep * .8)); }
        if (R > 13) { const h = r.range(20, 38), w = r.range(4, 6.5); b.push(at(p.x, high - 1, p.z, out)); b.town = homes % 7; if (r() < .30) { b.seed = homes & 255; b.lathe(0, 0, [[w * 1.15, 0], [w, 5], [w * .94, h]], 10, L.lancet, [.95, .92, .84], { snow: 0 }); spire(b, 0, 0, w, h, h * r.range(1.6, 2.1), 0, 1); } else house(b, 7000 + homes * 13, T[(homes + 1) % T.length], 0, -w, w, -w, w, h, 1); b.pop(); homes++; }
      } else for (let i = 0; i < 9; i++) { const a = r() * TAU, d = R * r.range(.1, .8); pine(X(a, d), high - .5, Z(a, d), r.range(7, 15)); }
    } else if (p.w > 7 && high < HIGH - 5) { if (town > .28 && r() < .55) { const w = Math.min(6.5, R * .62), h = r.range(9, 20); b.push(at(p.x, high - 1.5, p.z, out)); b.town = homes % 7; house(b, 9000 + homes * 17, T[homes % T.length], 0, -w, w, -w, w, h, 1); b.pop(); homes++; } else for (let i = 0; i < 4; i++) { const a = r() * TAU, d = R * r.range(0, .7); pine(X(a, d), high - .5, Z(a, d), r.range(6, 12)); } }
    // down its side: fronts let into the rock, rooms out on struts over the drop, balconies, doors, ladders and lamps
    if (p.sides > 8) for (let y = high - 14; y > Math.max(-240, high - 175); y -= r.range(11, 19)) for (let e = -2; e <= 2; e++) {
      const a = out + e * .52 + r.range(-.2, .2), d = reach(p, a, y + 4), x = X(a, d), z = Z(a, d); if (r() > .30 + town * .55 || shut(p, X(a, d + 7), y + 4, Z(a, d + 7), 1.0)) continue; const w = r.range(2.8, 5.4), h = r.range(5.5, 12), kind = r();
      b.push(at(x, y, z, a)); b.seed = r.int(0, 255); b.town = homes % 7; b.ao = (q, Y, u) => .62 + .38 * clamp(u / 4);
      if (kind < .30) { house(b, 12000 + homes * 7, T[homes % T.length], 0, -w - 1, w + 1, -5, r.range(5, 8), h + 3, 1); b.box(-w - 1.6, w + 1.6, -1, 0, -5, 8.6, L.planks, [.6, .45, .32], { faces: 'lrftb', raw: 1, topSnow: .5 }); const m = at(x, y, z, a); k.in(m, () => { for (const s of [-1, 0, 1]) { k.bar([s * w, -.8, 7.6], [s * w, -10, -1.5], .7, WOOD); k.bar([s * w, -.8, 3.6], [s * w, -6, -1.5], .5, WOOD); } k.box(0, 2.6, 8.8, w * 2 + 3, .25, .25, WOOD); for (let i = 0; i <= 3; i++) k.box((i / 1.5 - 1) * (w + 1.4), 1.3, 8.8, .3, 2.6, .3, WOOD); }); }
      else { b.box(-w, w, 0, h, -5, 1.2, r.pick([L.arcade, L.lancet, L.shutters, L.timber, L.whiteArch]), r.pick(COLOUR), { faces: 'lrft', topSnow: 1 }); b.box(-w - .7, w + .7, h, h + .8, -4, 2.0, L.concrete, STONE, { faces: 'lrftb', raw: 1, topSnow: 1 }); for (const s of [-1, 1]) b.box(s * w - .5, s * w + .5, 0, h, -3, 1.9, L.concrete, STONE, { faces: 'lrf', raw: 1 }); if (kind < .75) { b.box(-w - .8, w + .8, -.9, 0, -4, 4.2, L.planks, [.6, .45, .32], { faces: 'lrftb', raw: 1, topSnow: .5 }); k.in(at(x, y, z, a), () => { k.box(0, 2.1, 4, w * 2 + 1.4, .22, .22, DARK); for (let i = 0; i <= 2; i++) k.box((i - 1) * (w + .6), 1, 4, .25, 2.1, .25, DARK); for (const s of [-1, 1]) k.bar([s * w, -.6, 3.6], [s * w, -5, -1], .45, WOOD); }); } }
      b.ao = null; b.pop(); homes++; if (r() < .6) lamp(X(a, d + 3) - Math.sin(a) * (w + 1.2), y + 4, Z(a, d + 3) + Math.cos(a) * (w + 1.2));
      if (r() < .22) k.in(at(x, y, z, a), () => { const g = w + 2.4; for (const s of [-.7, .7]) k.box(g + s, -5, 1.6, .22, 13, .22, WOOD); for (let i = 0; i < 6; i++) k.box(g, -11 + i * 2.1, 1.6, 1.4, .3, .2, WOOD); });
      if (r() < .16) k.in(at(x, y, z, a), () => k.box(-w - 2, h - 5, 2.4, 1.8, 8, .15, r.pick([[.62, .14, .11], [.86, .82, .72], [.16, .32, .42], [.80, .56, .18]]), .85)); }
    // the corners where one stands against another fill up with scrub
    for (let i = 0; i < 3; i++) if (r() < .5) { const a = out + r.range(-1.6, 1.6), y = p.beds[r.int(Math.max(1, p.beds.length - 9), p.beds.length - 1)][0], d = reach(p, a, y + 3) + .5; if (!shut(p, X(a, d), y + 3, Z(a, d), .9)) pine(X(a, d), y, Z(a, d), r.range(5, 9)); }
  }
  const big = all.filter(p => p.sides > 8 && p.top > -240 && p.w < 40), open = (x, y, z) => !all.some(q => inside(q, x, y, z, .95));
  for (const p of big) for (const q of big) { if (p.top < q.top || p === q) continue; const dx = q.x - p.x, dz = q.z - p.z, D = Math.hypot(dx, dz), a = Math.atan2(dz, dx), dy = p.top - q.top, s = p.w * p.k * .8, e = D - q.w * q.k * .8, u = d => [p.x + Math.cos(a) * d, p.z + Math.sin(a) * d];
    // bridges, humped, wherever two tops of a height have a drop between them
    if (dy < 26 && e - s > 14 && e - s < 78 && bridges < 46 && [.3, .5, .7].every(f => { const [x, z] = u(s + (e - s) * f), Y = p.top - dy * f; return open(x, Y + 7, z) && open(x, Y - 12, z); })) {
      bridges++; const n = Math.ceil((e - s) / 5), wide = r() < .5 ? 4.6 : 3, old = wide > 4, hump = (e - s) * (old ? .09 : -.07), pt = i => { const f = i / n, [x, z] = u(s + (e - s) * f); return [x, p.top - dy * f + 1 + Math.sin(f * Math.PI) * hump, z]; };
      for (let i = 0; i < n; i++) { const A = pt(i), B = pt(i + 1), m = A.map((v, j) => (v + B[j]) / 2), L0 = Math.hypot(...A.map((v, j) => B[j] - v)), tilt = Math.asin((B[1] - A[1]) / L0); k.box(m[0], m[1], m[2], wide, old ? 1.6 : .5, L0 + .3, old ? STONE : WOOD, .85, -tilt, Math.PI / 2 - a); for (const c of [-1, 1]) { const ox = -Math.sin(a) * wide * .5 * c, oz = Math.cos(a) * wide * .5 * c; k.bar([A[0] + ox, A[1] + 2.6, A[2] + oz], [B[0] + ox, B[1] + 2.6, B[2] + oz], old ? .6 : .2, old ? STONE : DARK); k.box(A[0] + ox, A[1] + 1.4, A[2] + oz, .35, 2.6, .35, old ? STONE : DARK); if (old) { const f = (i + .5) / n, t = Math.pow(Math.abs(f * 2 - 1), 2) * (e - s) * .30 + 1.6; k.box(m[0] + ox * .8, m[1] - t / 2, m[2] + oz * .8, .8, t, L0 + .2, STONE, .85, 0, Math.PI / 2 - a); } if (i % 3 === 1 && c > 0) lamp(A[0] + ox, A[1] + 3.6, A[2] + oz); } } }
    // stairs, back and forth down the face of the higher one to the top of the lower
    else if (dy > 18 && dy < 125 && D < p.w + q.w + 8 && flights < 210 && r() < .34) {
      const n = Math.ceil(dy / 9), c = [Math.cos(a), Math.sin(a)], g = [-c[1], c[0]]; for (let i = 0; i < n; i++) { const y0 = p.top - dy * i / n, y1 = p.top - dy * (i + 1) / n, d = Math.max(reach(p, a, y0 - 3), reach(p, a, y1)) + 1.6, w = i & 1 ? 1 : -1, A = [p.x + c[0] * d - g[0] * w * 7, y0, p.z + c[1] * d - g[1] * w * 7], B = [p.x + c[0] * d + g[0] * w * 7, y1, p.z + c[1] * d + g[1] * w * 7]; flights++;
        for (let j = 0; j < 5; j++) { const f = (j + .5) / 5; k.box(A[0] + (B[0] - A[0]) * f, y0 + (y1 - y0) * f, A[2] + (B[2] - A[2]) * f, 2.4, 1.9, 3.8, STONE, .85, 0, -a); } k.bar([A[0] + c[0] * 1.6, y0 + 3, A[2] + c[1] * 1.6], [B[0] + c[0] * 1.6, y1 + 3, B[2] + c[1] * 1.6], .24, DARK); k.box(B[0], y1 - .4, B[2], 5, 1.2, 4.4, STONE, .85, 0, -a); if (i & 1) lamp(B[0] + c[0] * 1.6, y1 + 3.6, B[2] + c[1] * 1.6); } } }
  // wires with washing and lanterns on them, across the gaps
  for (let i = 0, n = 0; i < 700 && n < 60; i++) { const p = r.pick(big), q = r.pick(big), D = Math.hypot(p.x - q.x, p.z - q.z); if (p === q || D > 120 || D < 40 || Math.abs(p.top - q.top) > 34) continue; n++; const A = [p.x, p.top + 13, p.z], B = [q.x, q.top + 13, q.z]; let was = A; for (let j = 1; j <= 14; j++) { const u = j / 14, c = [0, 1, 2].map(d => A[d] + (B[d] - A[d]) * u); c[1] -= Math.sin(u * Math.PI) * 6; k.bar(was, c, .14, [.2, .2, .22]); if (j < 14) j & 1 ? lamp(c[0], c[1] - .7, c[2]) : k.box(c[0], c[1] - 1, c[2], 1.6, 1.8, .2, r.pick([[.8, .26, .2], [.9, .88, .8], [.24, .45, .52], [.88, .68, .26]]), .8); was = c; } }
  // the shrine at the very top, and a lamp that is always lit
  b.lathe(0, 0, [[15, HIGH - 3], [14, HIGH + 7], [10, HIGH + 8], [9.4, HIGH + 34]], 14, L.arcade, [.98, .95, .88], { snow: 0 }); spire(b, 0, 0, 9.8, HIGH + 34, HIGH + 92, 0, 1); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.cos(a) * 15, z = Math.sin(a) * 15; b.lathe(x, z, [[2.8, HIGH - 6], [2.4, HIGH + 15]], 8, L.lancet, [.95, .92, .84], { snow: 0 }); spire(b, x, z, 2.6, HIGH + 15, HIGH + 34, 0, 1); lamp(x * 1.25, HIGH + 9, z * 1.25, 1.4); }
  return { rock: stone(all), town: b.geometry(), trim: k.geometry(), homes, bridges, flights };
}

// is anything within r of it, x across, y up and z out from its middle? The pillars stand a little out from the rock they are set in, and go on down below its foot
export const nearRock = (x, y, z, r) => y > -665 - r && y < HIGH + r && x * x + z * z < 460 ** 2 && Math.hypot(x, z) < rock(Math.atan2(z, x), Math.max(FOOT, y)) + 42 + r;
// about one stretch in two has one: in the second opening out to one side, the nearest it can be and still be far away, and only
// where the ridge doesn't stand between you and it for most of the way there
export function peakAt(n) {
  if (n < 0 || hash2(n * 13 + seed * 17, 303) > .6) return null; const first = Math.floor(3 * hash2(n + seed * 17, 304));
  for (let i = 0; i < 4; i++) for (const s of hash2(n + seed * 17, 305) < .6 ? [1, -1] : [-1, 1]) { const t = (Math.floor(n * ZONE / CELL) + (first + i) % 4 + .5) * CELL; let hid = 0; for (let u = 200; u <= 1000; u += 40) if (side(t - u) * s > .15) hid++; const q = nave(t - 500); if (hid > 5 || t < 1100 || q && t - 900 < q.to && t - 150 > q.from) continue; return { t, x: 360 + s * CELL * 1.02, y: base(t) - 60 + 90 * hash2(n + seed * 17, 306), turn: hash2(n + seed * 17, 307) * TAU }; } return null;
}
export class Peak {
  constructor(group, material) { const g = build(), solid = solidMaterial(), cliff = solidMaterial({ out: true, cap: 1, crag: BIG }), inst = (geo, m) => { const q = new THREE.InstancedMesh(geo, m, 1); q.frustumCulled = false; q.visible = false; group.add(q); return q; }; this.homes = g.homes; this.parts = [inst(g.rock, cliff), inst(g.town, material), inst(g.trim, solid)]; this.M = new THREE.Matrix4(); }
  find(n) { if (this.was !== seed) { this.was = seed; this.known = new Map(); } if (!this.known.has(n)) this.known.set(n, peakAt(n)); return this.known.get(n); }
  first(from = 0) { for (let n = from; n < from + 40; n++) { const o = this.find(n); if (o) return o; } return null; }
  warm(on) { for (const m of this.parts) { m.visible = on; m.instanceMatrix.array[7] = m === this.parts[1] ? 1 : 1e5; } }
  update(S, off) {
    let o = null; const a = Math.floor(S.t / ZONE); for (let n = a - 1; n <= a + 1; n++) { const q = this.find(n); if (q && q.t > S.t - 1700 && q.t < S.t + SEE && (!o || Math.abs(q.t - S.t - 700) < Math.abs(o.t - S.t - 700))) o = q; }
    this.at = o; const d = o ? Math.hypot(o.x - S.x, o.y - S.y, o.t - S.t) : 1e9, far = o && o.t < S.t ? 1500 : SEE, show = 1 - smooth(far * .86, far, d); for (const m of this.parts) m.visible = show > 0; if (show <= 0) return;
    this.M.makeRotationY(o.turn).setPosition(o.x - off.x, o.y - off.y, -o.t - off.z); for (const m of this.parts) { m.instanceMatrix.array.set(this.M.elements); m.instanceMatrix.array[3] = 0; m.instanceMatrix.array[7] = m === this.parts[1] ? show >= 1 ? 1.01 : show : far; m.instanceMatrix.needsUpdate = true; }
  }
}
