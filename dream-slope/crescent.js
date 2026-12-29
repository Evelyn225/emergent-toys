// Out past the edge of the hill, now and then: one enormous building bent round on itself, terrace over terrace, sweeping up
// from a low end to a high one. It has pale ribs, and moss has been at it for longer than anyone has.
import * as THREE from './three.module.min.js';
import { Builder, rng, clamp, smooth, hash2 } from './util.js';
import { L } from './textures.js';
import { base, side, height, CELL, nave, rooms, seed } from './path.js';
import { shrub, hang, house, DISTRICTS } from './city.js';
import { pinnacle, spire } from './gothic.js';

const FLOOR = 9, BAYS = 46, FROM = -.62, SWEEP = 4.36, HIGH = 176, DEEP = 74, INNER = 40, PALE = [[.96, .93, .84], [.90, .86, .76], [.98, .96, .90], [.84, .82, .74]], RIB = [.97, .95, .88];
const ang = u => FROM + SWEEP * u, crown = u => 34 + (HIGH - 34) * smooth(.02, .86, u) + 7 * Math.sin(u * 19); // how high it has got by here
const out = y => y >= 0 ? 60 + 46 * Math.pow(1 - clamp(y / HIGH), 2.3) : 60 + 46 * Math.pow(clamp(1 + y / DEEP), .62) - 26 * clamp(-y / DEEP); // the sweep of the outside: wide at the foot, drawn in to nothing underneath
// what of it might touch something: [x, y, z, how much round it], from the middle
export const SHAPE = (() => { const o = []; for (let i = 0; i <= 14; i++) { const a = ang(i / 14), c = crown(i / 14); for (let y = -DEEP; y < c + 24; y += 24) { const R = out(Math.min(y, HIGH)) - 8; o.push([Math.cos(a) * R, y, Math.sin(a) * R, 14]); } } return o; })();

export function crescent(lod = 0) {
  const b = new Builder(), r = rng(404), p = (u, R, y) => [Math.cos(ang(u)) * R, y, Math.sin(ang(u)) * R], T = DISTRICTS[0][3];
  // a wall between two bays, from one height to another, leaning if the radii differ. way: which side it is seen from
  const wall = (u0, u1, R0, R1, y0, y1, layer, tint, o = {}, way = 1) => way > 0 ? b.quad(p(u1, R0, y0), p(u0, R0, y0), p(u0, R1, y1), p(u1, R1, y1), layer, tint, o) : b.quad(p(u0, R0, y0), p(u1, R0, y0), p(u1, R1, y1), p(u0, R1, y1), layer, tint, o);
  const flat = (u0, u1, Ra, Rb, y, layer, tint, snow) => b.quad(p(u1, Rb, y), p(u0, Rb, y), p(u0, Ra, y), p(u1, Ra, y), layer, tint, { snow });
  const frame = (u, R, y) => { const a = ang(u); return new THREE.Matrix4().makeRotationY(Math.PI / 2 - a).setPosition(Math.cos(a) * R, y, Math.sin(a) * R); }; // x along the wall, z out of it
  const KINDS_ = [L.arcade, L.whiteArch, L.arcade, L.lancet, L.grand, L.arcade, L.whiteArch, L.shutters], du = 1 / BAYS;
  for (let i = 0; i < BAYS; i++) {
    const u0 = i * du, u1 = u0 + du, um = u0 + du / 2, top = crown(um), n = Math.round(top / FLOOR), W = R => R * SWEEP * du;
    for (let j = 0; j < n; j++) { // the storeys, each set back from the one under it
      const y0 = j * FLOOR, y1 = y0 + FLOOR, R = out(y1), R0 = out(y0), k = rng(j * 77 + (i / 3 | 0) * 13 + 5), layer = KINDS_[(j * 3 + (k() < .3 ? 1 : 0)) % 8], tint = k.pick(PALE); b.seed = (j * 31 + (i / 3 | 0) * 7) % 256;
      b.ao = (x, y) => .5 + .5 * clamp((y - y0) / 5); wall(u0, u1, R, R - .5, y0, y1 - .7, layer, tint, { u: Math.max(1, Math.round(W(R) / 3)) / 4, v: .75, snow: 0 }); b.ao = null;
      const e = Math.max(R0, R + 1.6); wall(u0, u1, e + .5, e + .5, y0 - .9, y0 + .25, L.concrete, RIB, { snow: .1 }); flat(u0, u1, R - .5, e + .5, y0 + .25, L.masonry, [.62, .62, .52], .75); flat(u1, u0, R - .5, e + .5, y0 - .9, L.masonry, [.4, .4, .36], 0); // its ledge
      if (lod) continue; b.push(frame(um, 0, y0)); const w = W(e) / 2, q = rng(i * 91 + j * 7); if (q() < .55) hang(b, q, -w, w, .3, e + .62, 1.7, 0); if (e - R > 1.4 && q() < .62) shrub(b, q.range(-w, w) * .8, .2, (e + R) / 2, Math.min(2.1, (e - R) * q.range(.35, .7)), q, q() < .6 ? 1 : 0);
      b.pop();
    }
    // the inside, sheer, and the roof between, stepping up with the rest
    const Y = n * FLOOR, R = out(Y), inn = Math.min(INNER, R - 12); for (let j = 0; j < n; j++) { b.seed = (j * 17 + (i >> 2)) % 256; wall(u0, u1, inn, inn, j * FLOOR, (j + 1) * FLOOR, j % 3 ? L.arcade : L.lancet, PALE[j % 4], { u: Math.round(W(inn) / 3) / 4, v: .75, snow: 0 }, -1); }
    flat(u0, u1, inn, R + 1, Y, L.masonry, [.6, .6, .5], .8); wall(u0, u1, R + 1, R + 1, Y - 1, Y + 1.6, L.concrete, RIB, { snow: .2 }); wall(u0, u1, R + .4, R + .4, Y, Y + 1.6, L.concrete, RIB, { snow: 0 }, -1);
    const step = (a, c, s) => { const lo = Math.min(a, c), hi = Math.max(a, c), u = s ? u1 : u0; if (hi > lo + 1) b.quad(p(u, inn, lo), p(u, R, lo), p(u, out(hi), hi), p(u, inn, hi), L.stone, PALE[1], { snow: 0 }); };
    if (i === 0) step(0, Y, 0); step(Y, i < BAYS - 1 ? Math.round(crown(um + du) / FLOOR) * FLOOR : 0, 1);
    { b.push(frame(um, 0, Y)); const w = W(R) / 2, q = rng(i * 53 + 3); if (i % 2 === 0 && R - inn > 13) house(b, 1000 + i * 17, T, 0, -w * .95, w * .95, inn + 2, inn + 11, q.range(7, 15), lod ? 2 : 1); if (!lod) { shrub(b, q.range(-w, w) * .7, 0, R - 2, q.range(1.4, 2.6), q, 0); hang(b, q, -w, w, 1.6, R + 1.1, 1.8, 0); } b.pop(); }
    // underneath it draws in, course by course, like the hull of a boat
    for (let j = 0; j < 7; j++) { const y1 = -DEEP * j / 7, y0 = -DEEP * (j + 1) / 7, A = out(y0), B = out(y1), a = inn + 14 * (j + 1) / 7, c = inn + 14 * j / 7; b.seed = j * 9; wall(u0, u1, Math.max(A, a), B, y0, y1, j % 2 ? L.stone : L.masonry, [.74, .72, .62], { snow: 0 }); wall(u0, u1, Math.min(a, Math.max(A, a)), c, y0, y1, L.masonry, [.6, .58, .5], { snow: 0 }, -1);
      if (!lod && j < 5) { b.push(frame(um, 0, y1)); const q = rng(i * 7 + j * 301); if (q() < .5) hang(b, q, -W(B) / 2, W(B) / 2, .2, B + .3, 2.6, 0); b.pop(); } }
    // a rib up every other bay, thin and proud, and past the top of the wall
    if (i % 2 === 0) { const N = lod ? 10 : 26, lo = -DEEP, hi = Y + 7, a = ang(u0), c = Math.cos(a), s = Math.sin(a), w = .85, at = (R, y, q) => [c * R - s * q, y, s * R + c * q], fin = y => out(Math.min(y, HIGH)) + (y > Y ? 2.8 - (y - Y) * .5 : 3.2 + 1.6 * clamp(1 - y / 60) * clamp(1 + y / 40)); b.seed = 3;
      for (let j = 0; j < N; j++) { const y0 = lo + (hi - lo) * j / N, y1 = lo + (hi - lo) * (j + 1) / N, A = fin(y0), B = fin(y1), a0 = out(Math.min(y0, Y)) - 6, a1 = out(Math.min(y1, Y)) - 6, o = { snow: 0 }; b.quad(at(A, y0, w), at(A, y0, -w), at(B, y1, -w), at(B, y1, w), L.concrete, RIB, o); b.quad(at(a0, y0, w), at(A, y0, w), at(B, y1, w), at(a1, y1, w), L.concrete, RIB, o); b.quad(at(A, y0, -w), at(a0, y0, -w), at(a1, y1, -w), at(B, y1, -w), L.concrete, RIB, o); }
      pinnacle(b, c * (fin(hi) - 1.4), s * (fin(hi) - 1.4), 1.1, hi - 3, hi + 13, 0, lod ? 2 : 1); }
  }
  // at the high end, a round tower that goes all the way down
  { const [x, , z] = p(1, 58, 0), n = lod ? 10 : 20, R = 13, c = PALE[2]; b.seed = 77; b.lathe(x, z, [[2, -DEEP - 26], [8, -DEEP], [R, -DEEP * .5], [R, 0]], n, L.masonry, [.74, .72, .62], { snow: 0 }); b.lathe(x, z, [[R, 0], [R * .94, HIGH + 12]], n, L.arcade, c, { snow: 0 }); for (let y = 0; y <= HIGH + 12; y += 19.2) b.lathe(x, z, [[R * .98, y - .7], [R * 1.1, y], [R * 1.1, y + .8], [R * .97, y + 1.3]], n, L.concrete, RIB);
    const Y = HIGH + 12; b.lathe(x, z, [[R * 1.12, Y], [R * 1.12, Y + 1.4], [R * .8, Y + 1.5], [R * .78, Y + 11]], n, L.lancet, c); b.lathe(x, z, [[R * .92, Y + 11], [R * .98, Y + 16], [R * .72, Y + 23], [R * .3, Y + 28], [R * .14, Y + 34], [0, Y + 50]], n, L.slate, [.27, .52, .42]); for (let i = 0; i < 8; i++) { const a = i * .7854; pinnacle(b, x + Math.cos(a) * R * 1.02, z + Math.sin(a) * R * 1.02, .8, Y, Y + 12, 0, 1); } }
  { const [x, , z] = p(0, 62, 0); b.seed = 12; b.lathe(x, z, [[1.5, -40], [6, -20], [9, 0], [8.6, 50]], lod ? 8 : 14, L.arcade, PALE[0], { snow: 0 }); spire(b, x, z, 8.6, 50, 84, 0, lod ? 2 : 1); }
  return b.geometry();
}

const flip = h => hash2(h * 11 + seed * 37, 211);
export class Crescents {
  constructor(group, park, material) { // it wants the same sort of room as the water park, so it asks the park for that, and never stands where there is one
    this.park = park; const g = crescent(); g.computeBoundingSphere(); this.known = new Map(); this.meshes = [0, 1].map(() => { const m = new THREE.InstancedMesh(g, material, 1); m.visible = false; m.frustumCulled = false; group.add(m); return m; }); this.M = new THREE.Matrix4(); this.S = new THREE.Vector3();
  }
  *tries(k) { // one place at a time, so that looking for one never holds up a frame
    if (k < 1 || rooms(k) || flip(k) > .92 || (yield* this.ask(k - 1)) || (yield* this.park.ask(k))) return null; const T = (k + .5) * CELL, n = nave(T); if (n && T > n.from - (n.alley ? 60 : 420) && T < n.to + (n.alley ? 150 : 330)) return null; /* you can see over an alley, but not over a cathedral */ let hid = 0; for (let t = T - 560; t < T - 100; t += 40) if (side(t) > .22) hid++; if (hid > 4) return null;
    for (const s_ of [1, .8]) for (const [x, y] of [[576, 24], [580, 60], [572, -8], [562, -40]]) for (const turn of [-.75, -1.15, -.35]) { const c = Math.cos(turn), s = Math.sin(turn), o = { k, x, y: base(T) + y, t: T, turn, s: s_ }, P = SHAPE.map(([a, h, d, r]) => [x + (a * c + d * s) * s_, o.y + h * s_, T - (d * c - a * s) * s_, r * s_]); if (P.every(([X, Y, t, r]) => Y - r > height(X, t) + 1 || Y < base(t) - 60 && Math.abs(X - 290) > 170) && this.park.clear(P, k)) return o; yield; } return null;
  }
  *ask(k) { if (!this.known.has(k)) this.known.set(k, yield* this.tries(k)); return this.known.get(k); }
  find(k) { if (!this.known.has(k)) { const g = this.tries(k); let r; while (!(r = g.next()).done); this.known.set(k, r.value); } return this.known.get(k); }
  near(t) { for (const o of this.known.values()) if (o && Math.abs(o.t - t) < 520) return true; return false; }
  first(from = 1) { for (let k = from; k < from + 90; k++) { const o = this.find(k); if (o) return o; } return null; }
  warm(on) { for (const m of this.meshes) { m.visible = on; m.instanceMatrix.array[3] = 0; m.instanceMatrix.array[7] = 1; } }
  update(S, off) {
    if (this.was !== seed) { this.was = seed; this.known.clear(); this.at = null; } const a = Math.floor(S.t / CELL); for (let k = a - 1; k <= a + 2; k++) if (!this.known.has(k)) { if (this.at !== k) { this.at = k; this.go = this.tries(k); } const r = this.go.next(); if (r.done) { this.known.set(k, r.value); this.at = null; } break; } if (this.known.size > 60) for (const k of this.known.keys()) if (k < a - 3) this.known.delete(k);
    for (const m of this.meshes) m.visible = false; for (let k = a - 1; k <= a + 2; k++) { const o = this.known.get(k); if (!o) continue; const show = 1 - smooth(1250, 1500, Math.abs(o.t - S.t)), m = this.meshes[k & 1]; if (show <= 0) continue; const e = this.M.makeRotationY(o.turn).scale(this.S.setScalar(o.s)).setPosition(o.x - off.x, o.y - off.y, -o.t - off.z).elements; m.instanceMatrix.array.set(e); m.instanceMatrix.array[3] = 0; m.instanceMatrix.array[7] = show >= 1 ? 1.01 : show; m.instanceMatrix.needsUpdate = true; m.visible = true; }
  }
}
