// A long way off, now and then: a mountain people have been living in for a very long time. Houses stand on every ledge of it and are
// let into the rock where there was no ledge, with stairs and lamps between, up to a shrine near the top. It is only ever seen from far away.
import * as THREE from './three.module.min.js';
import { Builder, rng, clamp, smooth, hash2, noise, fbm } from './util.js';
import { L } from './textures.js';
import { house, DISTRICTS } from './city.js';
import { spire } from './gothic.js';
import { Kit } from './halls.js';
import { base, side, nave, CELL, ZONE, seed } from './path.js';
import { solidMaterial } from './shaders.js';

const TAU = 6.28318, HIGH = 560, FOOT = -420, WIDE = 330, SEE = 2100;
const LAMP = [1, .68, .30], STONE = [.62, .59, .54], WALL = [.80, .77, .70];
// how far out the rock is, all the way round and all the way up. Ribs run down it, it steps back in ledges, and it leans a little
const lift = a => 1.7 * noise(Math.cos(a) * 1.3 + 4, Math.sin(a) * 1.3) + .5 * noise(Math.cos(a) * 4, Math.sin(a) * 4 + 7); // no ledge goes all the way round at one height
const ledge = (a, y) => { const p = (y - FOOT) / 46 + lift(a), i = Math.floor(p), f = p - i; return (f - smooth(.74, 1, f)) * (15 + 13 * noise(Math.cos(a) * 2.2 + i * 3.1, Math.sin(a) * 2.2)); };
// shoulders that stand out from it: which way, how far, how wide, and how high they go. There is a village on top of each
const SPURS = [[.9, 120, .34, 150], [2.5, 95, .26, 285], [3.9, 135, .38, 60], [5.3, 90, .28, 230]];
const lean = y => [60 * smooth(0, HIGH, y) * Math.sin(y / 210), 46 * smooth(0, HIGH, y) * Math.cos(y / 170)];
export const rock = (a, y) => {
  const u = clamp((y - FOOT) / (HIGH - FOOT)), c = Math.cos(a), s = Math.sin(a), n1 = 1 - Math.abs(noise(c * 1.9 + 9, s * 1.9 + y / 900)) * 2, n2 = 1 - Math.abs(noise(c * 4.6 - 3, s * 4.6 + y / 420)) * 2; let R = WIDE * Math.pow(1 - u, 1.12) * (.66 + .36 * n1 * smooth(1.05, .5, u) + .16 * n2) + 10 * (1 - u);
  for (const [q, far, w, top] of SPURS) { const d = Math.atan2(Math.sin(a - q), Math.cos(a - q)) / w; R += far * Math.exp(-d * d) * smooth(top + 10, top - 14, y + 26 * d * d) * (1 - .25 * smooth(top - 300, top, y)); }
  return Math.max(2, R + ledge(a, y) * smooth(1, .9, u) + (9 * noise(a * 11, y / 23) + 5 * noise(a * 31, y / 9)) * smooth(1, .8, u));
};
const on = (a, y, more = 0) => { const R = rock(a, y) + more, [x, z] = lean(y); return [x + Math.cos(a) * R, y, z + Math.sin(a) * R]; };

function stone() { // the mountain itself: snow lies where it is flat enough
  const g = new THREE.BufferGeometry(), N = 300, M = 210, P = [], C = [], I = []; for (let j = 0; j <= M; j++) { const y = FOOT + (HIGH - FOOT) * j / M; for (let i = 0; i <= N; i++) P.push(...on(i / N * TAU, y)); }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const o = j * (N + 1) + i; I.push(o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j <= M; j++) { const a = j * (N + 1), b = a + N; n.setXYZ(b, n.getX(a), n.getY(a), n.getZ(a)); }
  for (let i = 0; i < n.count; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], k = smooth(.30, .52, n.getY(i) + .10 * noise(x / 13, z / 13 + y / 9) + .10 * smooth(150, 500, y)), band = .5 + .5 * Math.sin(y / 5.5 + 3 * noise(x / 60, z / 60)), d = .74 + .30 * noise(x / 21 + y / 30, z / 21) - .22 * smooth(.35, .7, Math.abs(noise((x + z) / 9, y / 16))), r = [.34, .31, .315].map((v, q) => (v + band * [.09, .07, .05][q]) * d), s = [.86, .90, .97]; C.push(...r.map((v, q) => v + (s[q] - v) * k), .9); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return g;
}
export function build() {
  const b = new Builder(), k = new Kit(), r = rng(515), row = new THREE.Matrix4(), T = [DISTRICTS[0][0], DISTRICTS[0][1] || DISTRICTS[0][0], DISTRICTS[0][3] || DISTRICTS[0][0]]; let homes = 0;
  const at = (a, y, more) => row.clone().makeRotationY(Math.PI / 2 - a).setPosition(...on(a, y, more)); // x along the ledge, z out over the drop
  for (let j = 0; j < 17; j++) { // ledge by ledge, streets of them, thinning out towards the ends of each street and the top
    const Y0 = FOOT + 46 * (j + 1) + 1, step = 15 / Math.max(40, WIDE * .8 * (1 - (Y0 - FOOT) / (HIGH - FOOT)) + 40);
    for (let a = j * .37; a < j * .37 + TAU; a += step * r.range(.86, 1.25)) { const y = Y0 - 46 * lift(a); if (y < -230 || y > HIGH - 60) continue; const town = fbm(Math.cos(a) * 1.7 + 31, Math.sin(a) * 1.7 + y / 260, 2) + .26 - .25 * smooth(300, 520, y), here = rock(a, y); if (town < r() * .25 || here < 26) continue;
      const w = 15 * r.range(.36, .52), h = r.range(8, 19) * (r() < .12 ? 1.9 : 1), deep = r.range(8, 12); b.push(at(a, y - 1, -1.5)); b.ao = (x, Y) => .58 + .42 * clamp(Y / 7); b.town = j; house(b, 4000 + j * 191 + Math.round(a * 60), T[(j + Math.floor(a * 1.3)) % 3], 0, -w, w, 0, deep, h, 2); b.box(-w - 1, w + 1, -16, 0, -4, deep + 2.2, L.masonry, STONE, { faces: 'lrft', topSnow: .8 }); b.ao = null; b.pop(); homes++;
      if (homes % 2) { const p = on(a, y, deep + 2); k.box(p[0], p[1] + 2.4, p[2], .9, 1.1, .9, LAMP, 3.6); } }
    // and between the ledges, fronts let straight into the cliff: a frame, a door, a balcony and whatever light there is inside
    for (let a = .2 * j; a < .2 * j + TAU; a += step * r.range(1.0, 1.9)) { const y = Y0 - 46 * lift(a), Y = y + r.range(9, 27), here = rock(a, Y); if (Y < -230 || Y > HIGH - 80 || here < 24 || fbm(Math.cos(a) * 2.1 - 12, Math.sin(a) * 2.1 + y / 210, 2) < r.range(-.12, .2)) continue; const w = r.range(3, 6.4), h = r.range(6, 15); b.push(at(a, Y, -3.2)); b.seed = r.int(0, 255); b.box(-w, w, 0, h, -5, 5.2, r.pick([L.arcade, L.lancet, L.shutters, L.timber, L.whiteArch]), r.pick([WALL, [.95, .86, .72], [.80, .62, .52], [.74, .78, .76]]), { faces: 'lrft', topSnow: 1 }); b.box(-w - .8, w + .8, -1, 0, -4, 7.0, L.planks, [.6, .45, .32], { faces: 'lrftb', raw: 1, topSnow: .5 }); b.box(-w - .6, w + .6, h, h + .7, -4, 6.2, L.concrete, STONE, { faces: 'lrftb', raw: 1, topSnow: 1 }); b.pop(); homes++; }
  }
  for (const [q, far, w, top] of SPURS) for (let i = 0; i < 46; i++) { const a = q + r.range(-.75, .75) * w, y = top - 14 - 26 * ((a - q) / w) ** 2, R0 = rock(a, top + 30), R1 = rock(a, y - 12); if (R1 - R0 < 24) continue; const p = r.range(.12, .97), more = R0 + (R1 - R0) * p - rock(a, y - 6), h = r.range(9, 20) * (r() < .16 ? 1.9 : 1), W = r.range(4.5, 7.5); b.push(at(a, y - 6, more - 6)); b.town = i % 7; house(b, 9000 + i * 37 + Math.round(q * 1000), T[i % 3], 0, -W, W, 0, r.range(8, 13), h + 6, 2); b.pop(); homes++; }
  // stairs that go round it from the bottom to the top, one way and then the other, with a lamp at every turn
  for (const [a0, turns, y0, y1] of [[2.2, .9, -190, 430], [4.1, -.8, -190, 400], [.4, 1.2, -120, 330]]) { let was = null; const n = 420; for (let i = 0; i <= n; i++) { const u = i / n, zig = Math.abs((u * 11) % 2 - 1), a = a0 + turns * u * 2 + (zig - .5) * .42, y = y0 + (y1 - y0) * u, p = on(a, y, 1.5); k.box(p[0], p[1], p[2], 3.4, .9, 3.4, STONE, .8, 0, -a); if (was) k.bar([was[0], was[1] + 3, was[2]], [p[0], p[1] + 3, p[2]], .16, [.3, .28, .26]); if (i % 10 === 0) k.box(p[0], p[1] + 3.6, p[2], .8, .9, .8, LAMP, 3.6); was = p; } }
  // wires with washing and lanterns on them, from one spur to the next
  for (let i = 0; i < 34; i++) { const y = r.range(-150, 360), a = r() * TAU, e = a + r.range(.25, .6), p = on(a, y, 5), q = on(e, y + r.range(-14, 14), 5); let was = p; for (let j = 1; j <= 14; j++) { const u = j / 14, c = [0, 1, 2].map(d => p[d] + (q[d] - p[d]) * u); c[1] -= Math.sin(u * Math.PI) * 6; k.bar(was, c, .10, [.2, .2, .22]); if (j < 14) j & 1 ? k.box(c[0], c[1] - .7, c[2], .9, 1.1, .9, LAMP, 3.2) : k.box(c[0], c[1] - 1, c[2], 1.5, 1.7, .2, r.pick([[.8, .26, .2], [.9, .88, .8], [.24, .45, .52], [.88, .68, .26]]), .8); was = c; } }
  // the shrine: spires standing on the last ledges, and a lamp that is always lit
  for (const [a, y, h, R] of [[1.1, 400, 46, 9], [2.9, 372, 34, 7], [4.6, 386, 40, 8], [5.6, 340, 30, 6]]) { const [x, , z] = on(a, y, -6); b.seed = 9; b.lathe(x, z, [[R * 1.15, y - 30], [R, y], [R, y + h]], 12, L.lancet, [.95, .92, .84], { snow: 0 }); spire(b, x, z, R, y + h, y + h * 2.1, 0, 1); }
  { const [x, z] = lean(HIGH); b.lathe(x, z, [[13, HIGH - 70], [10, HIGH - 24], [9, HIGH]], 14, L.arcade, [.98, .95, .88], { snow: 0 }); spire(b, x, z, 9.4, HIGH, HIGH + 62, 0, 1); k.box(x, HIGH - 4, z, 12, 5, 12, LAMP, 3.4); }
  return { rock: stone(), town: b.geometry(), trim: k.geometry(), homes };
}

export class Peak {
  constructor(group, material) { const g = build(), solid = solidMaterial(), inst = (geo, m) => { const q = new THREE.InstancedMesh(geo, m, 1); q.frustumCulled = false; q.visible = false; group.add(q); return q; }; this.homes = g.homes; this.parts = [inst(g.rock, solid), inst(g.town, material), inst(g.trim, solid)]; this.M = new THREE.Matrix4(); }
  // about one stretch in two has one: in the second opening out to one side, the nearest it can be and still be far away, and only
  // where the ridge doesn't stand between you and it for most of the way there
  find(n) { if (this.was !== seed) { this.was = seed; this.known = new Map(); } if (!this.known.has(n)) this.known.set(n, this.look(n)); return this.known.get(n); }
  look(n) {
    if (n < 0 || hash2(n * 13 + seed * 17, 303) > .6) return null; const first = Math.floor(3 * hash2(n + seed * 17, 304));
    for (let i = 0; i < 4; i++) for (const s of hash2(n + seed * 17, 305) < .6 ? [1, -1] : [-1, 1]) { const t = (Math.floor(n * ZONE / CELL) + (first + i) % 4 + .5) * CELL; let hid = 0; for (let u = 200; u <= 1000; u += 40) if (side(t - u) * s > .15) hid++; const q = nave(t - 500); if (hid > 5 || t < 1100 || q && t - 900 < q.to && t - 150 > q.from) continue; return { t, x: 360 + s * CELL * 1.02, y: base(t) - 60 + 90 * hash2(n + seed * 17, 306), turn: hash2(n + seed * 17, 307) * TAU }; } return null;
  }
  first(from = 0) { for (let n = from; n < from + 40; n++) { const o = this.find(n); if (o) return o; } return null; }
  warm(on) { for (const m of this.parts) { m.visible = on; m.instanceMatrix.array[7] = m === this.parts[1] ? 1 : 1e5; } }
  update(S, off) {
    let o = null; const a = Math.floor(S.t / ZONE); for (let n = a - 1; n <= a + 1; n++) { const q = this.find(n); if (q && q.t > S.t - 1700 && q.t < S.t + SEE && (!o || Math.abs(q.t - S.t - 700) < Math.abs(o.t - S.t - 700))) o = q; }
    this.at = o; const d = o ? Math.hypot(o.x - S.x, o.y - S.y, o.t - S.t) : 1e9, far = o && o.t < S.t ? 1500 : SEE, show = 1 - smooth(far * .86, far, d); for (const m of this.parts) m.visible = show > 0; if (show <= 0) return;
    this.M.makeRotationY(o.turn).setPosition(o.x - off.x, o.y - off.y, -o.t - off.z); for (const m of this.parts) { m.instanceMatrix.array.set(this.M.elements); m.instanceMatrix.array[3] = 0; m.instanceMatrix.array[7] = m === this.parts[1] ? show >= 1 ? 1.01 : show : far; m.instanceMatrix.needsUpdate = true; }
  }
}
