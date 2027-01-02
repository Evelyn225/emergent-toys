// Paradise Plaza, as you come to it: which part of it is there, what you have ridden through, and where the pieces went. What it is made of is in
// plaza-parts.js and plaza-things.js, and the light in it in plaza-light.js
import * as THREE from './three.module.min.js';
import { smooth } from './util.js';
import { centre, height, plazaAt, plazaFloor, MALL_X, PLAZA, SLOPE } from './path.js';
import { U } from './shaders.js';
import { Glow, ROUND } from './haze.js';
import { BAY, BAYS, OPEN, SIGNS, DECKS, deckY, floorAt, roofAt, WAYS, EAVES, outAt, PINK, AQUA, PEACH } from './plaza-plan.js';
import { bake, volume, mallMaterial, shaftMaterial } from './plaza-light.js';
import { bay, hull } from './plaza-parts.js';

const FAR = 890, AHEAD = 22, CLOSE = 6, BACK = 3; // metres: how far off it is got ready. Bays: how far ahead the building can be seen, and what is in it, and how many are kept behind you
const OUTSIDE = [[0, 36, 223, 20, 7, PINK, .30], [-15.5, 53, 247, 7, 6, PEACH, .18], [WAYS.roof.x(-58), 7, -58.5, 6, 3, PINK, .26], [WAYS.bridge.x(220), 6.6, 219.5, 6, 3, AQUA, .24], [-27.3, 10.6, 173, 4, 9, AQUA, .16], [-27.3, 10.6, 213.6, 4, 9, PINK, .16], [-27.8, 27, 257.6, 5, 16, PINK, .18], [-27.8, 15.5, 355, 5, 10, AQUA, .16], [-30, 9.4, 284, 5, 3, AQUA, .16], [-28.6, 5.4, 140, 3, 3, AQUA, .14]]; // and what glows out of doors
const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
const ROWS = 8 / 3, SHEETS = 20; // one sheet of light to a row of panes, and how many rows of them

// Whatever has come off something and is on its way to somewhere else, or has got there. All of it is one mesh. Each piece keeps the corners it was built with
const MANY = 46000, INDEX = 90000, ATTRS_ = [['position', 3], ['normal', 4], ['mall', 3], ['color', 4], ['info', 2], ['tex', 4]];
export class Wreck {
  // lamp: what is thrown about in here was lit by lamps that were worked out beforehand (Kit.shone), and keeps that
  constructor(material, lamp = false) { const ATTRS = this.attrs = lamp ? [...ATTRS_, ['lamp', 3]] : ATTRS_;
    const g = this.g = new THREE.BufferGeometry(), make = { position: Float32Array, normal: Int8Array, mall: Float32Array, color: Uint8Array, info: Float32Array, tex: Float32Array, lamp: Uint8Array };
    for (const [n, k] of ATTRS) { const a = new THREE.BufferAttribute(new make[n](MANY * k), k, n === 'normal' || n === 'color' || n === 'lamp'); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); } g.setIndex(new THREE.BufferAttribute(new Uint32Array(INDEX), 1).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.visible = false; this.lots = []; this.v = this.i = 0; this.q = new THREE.Quaternion(); this.e = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
  }
  clear() { this.lots.length = 0; this.v = this.i = 0; this.g.index.array.fill(0); this.g.index.needsUpdate = true; this.g.setDrawRange(0, 0); this.mesh.visible = false; }
  // room for that many more: round and round the same mesh, and the oldest lot of pieces goes to make way
  room(v, i) {
    if (this.v + v > MANY || this.i + i > INDEX) { this.v = this.i = 0; } const v0 = this.v, i0 = this.i, X = this.g.index;
    this.lots = this.lots.filter(l => { if (l.v0 >= v0 + v || l.v1 <= v0) if (l.i0 >= i0 + i || l.i1 <= i0) return true; X.array.fill(0, l.i0, l.i1); X.addUpdateRange(l.i0, l.i1 - l.i0); X.needsUpdate = true; return false; });
    this.v += v; this.i += i; return [v0, i0];
  }
  // from: the mesh it was part of. bits: which corners and triangles are each piece. kick: what to do to a piece, given where the middle of it is
  take(from, bits, kick) { const ATTRS = this.attrs;
    let nv = 0, ni = 0; for (const [a, b, c, d] of bits) { nv += b - a; ni += d - c; } if (!nv || nv > MANY) return; const [v0, i0] = this.room(nv, ni), lot = { v0, v1: v0 + nv, i0, i1: i0 + ni, list: [] }, A = this.g.attributes, X = this.g.index, src = from.index; let v = v0, i = i0;
    for (const [a, b, c, d] of bits) {
      const n = b - a, P = from.attributes.position.array, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let j = a * 3; j < b * 3; j++) { const q = j % 3; if (P[j] < lo[q]) lo[q] = P[j]; if (P[j] > hi[q]) hi[q] = P[j]; }
      const p = lo.map((l, q) => (l + hi[q]) / 2), half = lo.map((l, q) => Math.max(.012, (hi[q] - l) / 2)), at = new Float32Array(n * 3), turn = new Float32Array(n * 3), N = from.attributes.normal.array; for (let j = 0; j < n; j++) for (let q = 0; q < 3; q++) { at[j * 3 + q] = P[(a + j) * 3 + q] - p[q]; turn[j * 3 + q] = N[(a + j) * 4 + q]; }
      for (const [name, k] of ATTRS) if (k) A[name].array.set(from.attributes[name].array.subarray(a * k, b * k), v * k); for (let j = c; j < d; j++) X.array[i++] = src.array[j] - a + v;
      const o = { v, n, p, at, turn, half, thin: half.indexOf(Math.min(...half)), r: Math.hypot(...half), u: [0, 0, 0], w: [0, 0, 0], q: new THREE.Quaternion(), wait: 0, age: 0, rest: 0 }; kick(o); lot.list.push(o); v += n;
    }
    this.lots.push(lot); for (const [name, k] of ATTRS) { A[name].addUpdateRange(v0 * k, nv * k); A[name].needsUpdate = true; } X.addUpdateRange(i0, ni); X.needsUpdate = true; this.end = Math.max(...this.lots.map(l => l.i1)); this.g.setDrawRange(0, this.end); this.mesh.visible = true;
  }
  // under: the height of whatever is under a place, by the mesh's own numbers. walls: how far across it can go there
  // you: where you are and which way you are going, for what is in front of you to get out of the way of
  update(dt, under, walls, you) {
    const P = this.g.attributes.position, N = this.g.attributes.normal, Q = this.q, e = this.e; dt = Math.min(dt, .05); let moved = false;
    for (const l of this.lots) for (const o of l.list) {
      if (you && o.age >= 0) { const { p, half } = o, x = p[0] - you.x, z = p[2] - you.z, near = Math.hypot(x, z), R = o.r + 1; if (near < R && Math.abs(p[1] - you.y - .8) < o.r + .8) { const m = rows(o.q), ex = k => Math.abs(m[k][0]) * half[0] + Math.abs(m[k][1]) * half[1] + Math.abs(m[k][2]) * half[2]; if (Math.abs(x) < ex(0) + .45 && Math.abs(z) < ex(2) + .6 && Math.abs(p[1] - you.y - .8) < ex(1) + .8) {
        const on = x * you.ux + z * you.uz, across = x * -you.uz + z * you.ux, sg = Math.sign(across) || 1, v = you.v * rnd(.9, 1.25) + 1; if (on > -.3 && o.u[0] * you.ux + o.u[2] * you.uz < you.v * .9) { o.u[0] = you.ux * v - you.uz * sg * rnd(1, 4); o.u[2] = you.uz * v + you.ux * sg * rnd(1, 4); o.u[1] = Math.max(o.u[1], rnd(.5, 3) - .25 * v); for (let k = 0; k < 3; k++) o.w[k] += rnd(-4, 4); o.wait = o.rest = 0; } } } }
      if (o.rest > .5) continue; if (o.wait > 0) { o.wait -= dt; continue; } o.age += dt; const { p, u, w, half } = o; u[1] -= 9.8 * dt; const air = Math.exp(-(.18 + .10 / (.1 + o.r)) * dt); u[0] *= air; u[2] *= air; if (u[1] < -3) u[1] *= Math.exp(-.06 / (.08 + half[o.thin] * 4) * dt); for (let k = 0; k < 3; k++) p[k] += u[k] * dt;
      const spin = Math.hypot(...w); if (spin > .01) { Q.setFromAxisAngle(e.set(w[0] / spin, w[1] / spin, w[2] / spin), spin * dt); o.q.premultiply(Q).normalize(); }
      const m = rows(o.q), deep = Math.abs(m[1][0]) * half[0] + Math.abs(m[1][1]) * half[1] + Math.abs(m[1][2]) * half[2], g = under(p[0], p[1], p[2]), low = g + deep * .96; walls(o);
      if (p[1] < low) { p[1] = low; const hit = -u[1]; if (hit > 1.1) { u[1] = hit * (o.r > .5 ? .18 : .30); for (let k = 0; k < 3; k++) w[k] = w[k] * .55 + rnd(-1, 1) * Math.min(4, hit * .5); } else u[1] = 0; const f = Math.exp(-(o.r > .8 ? 2.4 : 3.2) * dt); u[0] *= f; u[2] *= f;
        e.set(m[0][o.thin], m[1][o.thin], m[2][o.thin]); const way = Math.sign(e.y) || 1; e.multiplyScalar(way); if (half[o.thin] < .6 * o.r && hit < 2.5) { Q.setFromUnitVectors(e, FLOOR); ID.identity().slerp(Q, 1 - Math.exp(-7 * dt)); o.q.premultiply(ID).normalize(); } /* flat things come to lie flat */ const d = Math.exp(-5 * dt); for (let k = 0; k < 3; k++) w[k] *= d; o.rest = Math.hypot(u[0], u[2]) < .25 && hit < .6 && Math.hypot(...w) < .4 ? o.rest + dt : 0; if (o.age > 9) o.rest = 1; }
      const { at, turn, v, n } = o, A = P.array, B = N.array, [a, b, c] = rows(o.q); for (let j = 0, k = 0; j < n; j++, k += 3) { const x = at[k], y = at[k + 1], z = at[k + 2], i = (v + j) * 3, h = (v + j) * 4, s = turn[k], t = turn[k + 1], r = turn[k + 2]; A[i] = p[0] + a[0] * x + a[1] * y + a[2] * z; A[i + 1] = p[1] + b[0] * x + b[1] * y + b[2] * z; A[i + 2] = p[2] + c[0] * x + c[1] * y + c[2] * z; B[h] = a[0] * s + a[1] * t + a[2] * r; B[h + 1] = b[0] * s + b[1] * t + b[2] * r; B[h + 2] = c[0] * s + c[1] * t + c[2] * r; }
      P.addUpdateRange(v * 3, n * 3); N.addUpdateRange(v * 4, n * 4); moved = true;
    }
    if (moved) { join(P); join(N); P.needsUpdate = N.needsUpdate = true; }
  }
}
const FLOOR = new THREE.Vector3(0, 1, .25).normalize(), ID = new THREE.Quaternion(), M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
const rows = ({ x, y, z, w }) => { const a = M[0], b = M[1], c = M[2]; a[0] = 1 - 2 * (y * y + z * z); a[1] = 2 * (x * y - z * w); a[2] = 2 * (x * z + y * w); b[0] = 2 * (x * y + z * w); b[1] = 1 - 2 * (x * x + z * z); b[2] = 2 * (y * z - x * w); c[0] = 2 * (x * z - y * w); c[1] = 2 * (y * z + x * w); c[2] = 1 - 2 * (x * x + y * y); return M; };
const join = a => { const l = a.updateRanges.sort((p, q) => p.start - q.start), o = []; for (const r of l) { const e = o[o.length - 1]; if (e && r.start <= e.start + e.count + 900) e.count = Math.max(e.count, r.start + r.count - e.start); else o.push({ start: r.start, count: r.count }); } a.clearUpdateRanges(); for (const r of o) a.addUpdateRange(r.start, r.count); }; // a few long stretches go over quicker than hundreds of short ones

// what hitting a thing does to each piece of it. P: where you were. ux, uz: which way you were going, v: how fast
export const fling = (P, ux, uz, v, big, side) => p => {
  const dx = p.p[0] - P.x, dy = p.p[1] - P.y, dz = p.p[2] - P.z, d = Math.hypot(dx, dy * .7, dz), k = Math.exp(-d / (1.6 + v * .05)), heavy = 1 / (1 + p.r * .8), go = (.25 + .85 * Math.random()) * v * k * heavy * big, out = (1.2 + .10 * v) * k, across = dx * -uz + dz * ux, a = (Math.abs(across) < .25 ? side * rnd(.2, 1) : Math.sign(across)) * out * rnd(.3, 1.4);
  p.u[0] = ux * go - uz * a + rnd(-1, 1) * k; p.u[1] = (1 + .16 * v) * k * heavy * rnd(.2, 1.25) + (-SLOPE * go); p.u[2] = uz * go + ux * a + rnd(-1, 1) * k; const s = (2 + 9 * k) * heavy; p.w[0] = rnd(-s, s); p.w[1] = rnd(-s, s); p.w[2] = rnd(-s, s); p.wait = Math.max(0, d - 1) * rnd(.02, .07); };

export class Plaza {
  constructor(scene, solid) {
    this.group = new THREE.Group(); scene.add(this.group); this.solid = solid; this.bays = new Map(); this.hits = []; this.inside = 0; this.gone = new Set(); this.making = null; this.from = null;
    this.material = mallMaterial(); this.wreck = new Wreck(this.material);
    const sheet = new THREE.PlaneGeometry(2, 1, 8, 6).translate(0, .5, 0); this.rays = new THREE.InstancedMesh(sheet, shaftMaterial(), SHEETS); this.rays.frustumCulled = false; this.rays.count = 0; this.rays.visible = false; this.rays.renderOrder = 2.5;
    this.glow = new Glow(this.group, 40); this.group.add(this.wreck.mesh, this.rays); this.group.visible = false; this.m = new THREE.Matrix4();
  }
  // what has to be known to the graphics card before you get here
  get shaders() { return [this.material, this.rays.material]; }
  drop(i, all) { const b = this.bays.get(i); if (!b) return; for (const k of all ? ['shell', 'detail', 'roof', 'out'] : ['detail']) { const m = b[k]; if (!m) continue; this.group.remove(m); m.geometry.dispose(); b[k] = null; } if (all) { this.solid.shapes.delete(b.hull); b.hull.dispose(); this.bays.delete(i); } b.things = []; }
  clear() { const own = new Set([...this.bays.values()].map(b => b.shell)); this.solid.all = this.solid.all.filter(o => !own.has(o.mesh)); for (const i of [...this.bays.keys()]) this.drop(i, true); this.wreck.clear(); this.gone.clear(); this.hits = []; this.making = null; this.from = null; }
  add(i, parts, shape) {
    const mesh = g => { const m = new THREE.Mesh(g, this.material); g.computeBoundingSphere(); this.group.add(m); return m; }, b = { ...parts, hull: shape, shell: mesh(parts.shell), detail: mesh(parts.detail), roof: parts.roof && mesh(parts.roof), out: parts.out && mesh(parts.out) }; b.shell.userData.plaza = true; if (b.roof) b.roof.renderOrder = 1; this.solid.add(b.shell, { as: shape }); this.bays.set(i, b);
    const all = parts.things.map((o, k) => this.place(o, `${i} ${k}`, b)); b.things = all.filter(o => !o.pane); b.panes = all.filter(o => o.pane); return b;
  }
  // one of the things in there, as the board will meet it (ride.js)
  place(o, key, b) {
    const t = this.from + o.q, d = (centre(t + 1) - centre(t - 1)) / 2, c = Math.cos(o.ry), n = Math.sin(o.ry), [hx, hz, r, h] = o.shape, long = hx >= hz ? [c, n] : [-n, c], X = long[0] + d * long[1], T = long[1]; // the bend of the run leans long things over with it
    const ry = hx >= hz ? Math.atan2(T, X) : Math.atan2(-X, T), wall = Math.abs(o.x) > 19.7 && o.y < 1 && /window|shutter|boards|doors/.test(o.type) ? .55 : 0; /* the shop fronts give when you lean on them */
    const it = { kind: 'mall', type: o.type, x: centre(t) + MALL_X + o.x, t, y: plazaFloor(t) + o.y, ry, s: 1, shape: [hx * o.s + (hx < hz ? wall : 0), hz * o.s + (hx >= hz ? wall : 0), r * o.s, h * o.s], gives: o.gives, light: !o.heavy, sound: o.sound, water: o.water, key, bay: b, bits: o.bits, mesh: o.mesh, pane: o.pane, out: Math.abs(o.x) > 22.5 || o.y > 19, mx: o.x, my: o.y, mq: o.q, gone: false }; if (this.gone.has(key)) { it.gone = true; this.take(it); } return it;
  }
  take(o) { const X = o.bay[o.mesh]?.geometry.index; if (!X || !o.bits.length) return; const a = o.bits[0][2], b = o.bits[o.bits.length - 1][3]; X.array.fill(0, a, b); X.addUpdateRange(a, b - a); X.needsUpdate = true; } // out of the mesh it was in
  // Ridden into. The nearer a piece is to where you hit it, the harder it goes, and away from you; the rest of it comes down after
  smash(o, S, v, { near = true } = {}) {
    if (!o.bay[o.mesh] || !o.bits.length) return; const P = new THREE.Vector3(S.x - centre(this.from) - MALL_X, S.y + .8 - plazaFloor(this.from), -(S.t - this.from)), ux = Math.sin(S.dir), uz = -Math.cos(S.dir), big = (o.light ? 1 : .7) * (S.grind ? .35 : 1) /* what you grind past stays behind */, side = Math.sign((o.mx - (S.x - centre(S.t) - MALL_X)) || 1);
    const go = fling(P, ux, uz, v, big, side); this.wreck.take(o.bay[o.mesh].geometry, o.bits, p => { p.out = o.out && !o.pane; go(p); });
    this.take(o); o.gone = true; this.gone.add(o.key);
    if (near) for (const q of this.hits) if (!q.gone && Math.abs(q.t - o.t) < 3 && Math.hypot(q.x - S.x, q.t - S.t - 1) < (q.light ? 1.9 : 0) && Math.abs(q.y - o.y) < 1 && q.type !== 'rail') this.smash(q, S, v * .6, { near: false }); // and whatever stood right behind it
  }
  update(S, off, dt = 1 / 60) {
    const p = plazaAt(S.t, FAR), X = S.x - centre(S.t) - MALL_X, Y = S.y - plazaFloor(S.t), lid = p ? roofAt(Math.max(0, Math.min(767, p.q))) : null; if (this.from !== null && this.from !== p?.from) this.clear(); this.group.visible = !!p;
    this.inside = p ? smooth(0, 22, Math.min(p.q, 690 - p.q)) * (lid ? 1 - smooth(lid.side - 1, lid.side + .8, Y) : 1 - smooth(44, 50, Y)) * (1 - smooth(20, 25, Math.abs(X))) : 0; this.sealed = false; if (!p) { U.uMallAt.value.w = 0; return; }
    const from = this.from = p.from, now = p.q > -260 && p.q < PLAZA; this.group.position.set(centre(from) + MALL_X - off.x, plazaFloor(from) - off.y, -from - off.z);
    // the light in there, a bit at a time. It is the same for every one of these, so it only has to be worked out once
    if (!U.uMall.value) { this.baking ||= bake(); const end = performance.now() + (now ? 1e9 : 2); let r; while (!(r = this.baking.next()).done) if (performance.now() > end) break; if (r.done) { U.uMall.value = volume(r.value); this.baking = null; } }
    U.uMallAt.value.set(-from - off.z, plazaFloor(from) - off.y, 290 + MALL_X - off.x, U.uMall.value ? 1 : 0); U.uFeet.value = Y; U.uMallP.value.set((from * .0045 + 1) % TAU, (from * .0127 + .4) % TAU, (from * .031) % TAU);
    // the parts of it: what is right in front of you has to be there, and the rest is done in spare moments
    const here = Math.floor(p.q / BAY); for (const i of this.bays.keys()) if (i < here - BACK) this.drop(i);
    for (const end = performance.now() + 2.5; ;) { let i = Math.max(0, here - 2); while (i < BAYS && this.bays.has(i)) i++; if (i >= Math.min(BAYS, Math.max(1, here + AHEAD))) break; const late = i <= here + 2 && now; if (this.making?.i !== i) this.making = { i, go: bay(from, i) }; let r; do r = this.making.go.next(); while (!r.done && (late || performance.now() < end)); if (!r.done) break; this.add(i, r.value, hull(from, i)); this.making = null; if (!late && performance.now() > end) break; }
    this.sealed = this.inside > .5 && p.q > 16 && p.q < 655 && Math.abs(X) < 21 && Y < 14; const in_ = this.inside > 0 || Y > 5 && Math.abs(X) < 46; /* or you are up on it. Riding by, you can't see what is in there */
    this.hits = []; for (const [i, b] of this.bays) { b.shell.visible = i >= here - 4 && (i === 0 || i <= here + AHEAD); if (b.roof) b.roof.visible = b.shell.visible; if (b.detail) b.detail.visible = b.shell.visible && (i === 0 || i <= here + CLOSE) && (in_ || i >= 20 || i < 5 && p.q < 24); if (b.out) b.out.visible = b.shell.visible && !this.sealed && (i === 0 || i <= here + CLOSE + 1); if (Math.abs(i - here) < 2) for (const o of b.things) if (!o.gone && Math.abs(o.t - S.t) < 12) this.hits.push(o); if (Y > 17 && p.q < EAVES + 4 && Math.abs(i - here) < 2) for (const o of b.panes) if (!o.gone && Math.abs(o.t - S.t) < 4 && Math.abs(o.x - S.x) < 5) this.hits.push(o); }
    const c0 = centre(from); if (this.wreck.lots.length) this.wreck.update(dt, (x, y, z) => { const q = -z, t = from + q, mx = x - (centre(t) - c0), fy = y + SLOPE * q, up = Math.abs(mx) > 21.9 || fy > 19.6 ? outAt(mx, q, fy + .6) : null; if (up !== null) return up - SLOPE * q + .02; return q > 0 && q < PLAZA && Math.abs(mx) < 22 ? floorAt(mx, q, fy + .5) - SLOPE * q + .02 : height(x + c0 + MALL_X, t) - plazaFloor(from); },
      o => { if (o.out) return; const q = -o.p[2], side = centre(from + q) - c0, mx = o.p[0] - side; if (q > 0 && q < 730 && Math.abs(mx) > 20.9) { o.p[0] = side + Math.sign(mx) * 20.9; o.u[0] *= -.3; } }, S.dream ? null : { x: S.x - c0 - MALL_X, y: S.y - plazaFloor(from), z: -(S.t - from), ux: Math.sin(S.dir), uz: -Math.cos(S.dir), v: S.v });
    this.beams(p.q, S); this.signs(p.q, S);
  }
  beams(q, S) { const n = this.rays; n.count = 0; if (q > -90 && q < 448 && U.uMall.value) for (let i = Math.max(0, Math.floor((q - 14) / ROWS)); i < 448 / ROWS && n.count < SHEETS; i++) { const Q = (i + .5) * ROWS, r = roofAt(Q), e = this.m.elements, t = this.from + Q; e.fill(0); e[0] = 1; e[4] = r.side + 3 ; e[5] = Q; e[10] = 1; e[12] = centre(t) - centre(this.from); e[13] = r.side + 3 - SLOPE * Q; e[14] = -Q; e[15] = 1; n.setMatrixAt(n.count++, this.m); } n.visible = n.count > 0; if (n.count) n.instanceMatrix.needsUpdate = true; }
  signs(q, S) { const g = this.glow, c0 = centre(this.from), k = .55 + .45 * U.uNight.value; g.mesh.count = 0; const add = (x, y, z, w, h, far, c, v) => g.add(ROUND, x + centre(this.from + z) - c0, y - SLOPE * z, -z + .6, w, h, far, c, v * k);
    for (const s of SIGNS) if (s.q > q - 4 && s.q < q + 260) add(s.x, s.y, s.q, s.text.length * s.size * .52, s.size * 2.1, 320, s.c, .30); if (q < 20) { add(0, 21, -2, 9, 8, 420, PINK, .25); for (const a of [-1, 1]) add(a * 22, 2.4, -14, 11, 3, 300, AQUA, .16); } for (const [x, y, z, w, h, c, v] of [[0, 24, 336, 12, 12, PINK, .30], [8, 2.4, 336, 7, 3.5, AQUA, .35], [10.2, 5, 272, 8, 4.5, PEACH, .30], [0, 14.5, 48, 5, 4, PINK, .25], [0, 14.5, 112, 5, 4, PINK, .25], [0, 15.5, 176, 5, 4, PINK, .25]]) if (z > q - 4 && z < q + 190) add(x, y, z, w, h, 200, c, v);
    if (!this.sealed) for (const [x, y, z, w, h, c, v] of OUTSIDE) if (z > q - 2 && z < q + 420) add(x, y, z, w, h, 480, c, v);
    for (const d of DECKS) if (d.ramp) for (let z = d.q0 + 4; z < d.q1; z += 16) if (z > q - 4 && z < q + 90) for (const x of [d.x0, d.x1]) add(x, deckY(d, z) + .3, z, 3.2, 2.2, 110, d.c ? AQUA : PINK, .13); g.done(); }
  // from in there you only see out at the two ends: the part of the view that they take up, or null for none of it, so that the towns behind the walls needn't be drawn
  outside(vp, off) {
    const v = this.v4 ??= new THREE.Vector4(), f = this.from; let a = 2, b = 2, c = -2, d = -2; for (const [q, w, h] of [[0, 15.5, 10], [OPEN, 21.6, 18.8]]) { const t = f + q; let x0 = 9, y0 = 9, x1 = -9, y1 = -9, back = 0; for (const x of [-w, w]) for (const y of [-3, h]) { v.set(centre(t) + MALL_X + x - off.x, plazaFloor(t) + y - off.y, -t - off.z, 1).applyMatrix4(vp); if (v.w < .5) { back++; continue; } x0 = Math.min(x0, v.x / v.w); x1 = Math.max(x1, v.x / v.w); y0 = Math.min(y0, v.y / v.w); y1 = Math.max(y1, v.y / v.w); } if (back === 4) continue; if (back) return vp; if (x0 > 1 || x1 < -1 || y0 > 1 || y1 < -1) continue; a = Math.min(a, x0); b = Math.min(b, y0); c = Math.max(c, x1); d = Math.max(d, y1); }
    if (c < a) return null; a = Math.max(a, -1); b = Math.max(b, -1); c = Math.min(c, 1); d = Math.min(d, 1); return (this.crop ??= new THREE.Matrix4()).set(2 / (c - a), 0, 0, -(c + a) / (c - a), 0, 2 / (d - b), 0, -(d + b) / (d - b), 0, 0, 1, 0, 0, 0, 0, 1).multiply(vp);
  }
  // what throws no shadow, and is only in the way while shadows are drawn
  shade(on) { this.rays.visible = !on && this.rays.count > 0; this.glow.mesh.visible = !on && this.glow.mesh.count > 0; for (const b of this.bays.values()) if (b.roof) { if (on) { b.was = b.roof.visible; b.roof.visible = false; } else b.roof.visible = b.was; } }
}
