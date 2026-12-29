// Now and then a line crosses the sky, very high up, and an old steam train goes along it. Nobody knows where it stops.
import * as THREE from './three.module.min.js';
import { merge, paint, clamp, smooth, rng } from './util.js';
import { base, centre, CELL } from './path.js';
import { solidMaterial } from './shaders.js';

const BIG = 5, SPAN = 26 * BIG, REACH = 1170, SEE = 1560, CARS = 8, PITCH = 21.5 * BIG, SPEED = 88; // metres
const at = (x, y, z, rx = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z);
export const box = (w, h, d, x, y, z, c, a = .7, rz = 0) => paint(new THREE.BoxGeometry(w, h, d), c, a, at(x, y, z, 0, rz)), pipe = (r0, r1, l, x, y, z, c, a = .5, n = 14, rx = 0, rz = 0) => paint(new THREE.CylinderGeometry(r0, r1, l, n), c, a, at(x, y, z, rx, rz));
const IRON = [.20, .21, .24], RUST = [.34, .21, .16], BLACK = [.045, .048, .055], BRASS = [.80, .58, .22], RED = [.48, .06, .06], GREEN = [.07, .17, .14], CREAM = [.82, .74, .56], LIT = [1, .74, .38], Q = Math.PI / 2;

// 26 m of line: rails on sleepers on a deep iron truss. x along it, 0 where the wheels touch
function span() {
  const l = [], r = rng(5); for (const s of [-1, 1]) { l.push(box(26.2, .22, .14, 0, -.11, s * .75, [.55, .56, .60], .3), box(26.2, 1.0, .34, 0, -1.0, s * 1.9, IRON), box(26.2, .34, .5, 0, -5.4, s * 1.7, IRON), box(26.2, .08, .08, 0, 1.0, s * 2.7, IRON), box(26.2, .08, .08, 0, .45, s * 2.7, IRON));
    for (let i = 0; i < 6; i++) { const x = -10.83 + i * 4.333; l.push(box(.22, 4.6, .24, x - 2.17, -3.2, s * 1.8, IRON), box(.18, 6.1, .16, x, -3.2, s * 1.8, i % 2 ? RUST : IRON, .8, .77), box(.18, 6.1, .16, x, -3.2, s * 1.82, IRON, .8, -.77), box(.09, 1.7, .09, x, .3, s * 2.7, IRON)); }
    l.push(box(.14, 4.4, .14, -13 + 6.5, 2.0, s * 2.75, IRON), box(.5, .55, .5, -6.5, 4.3, s * 2.75, LIT, 3)); }
  for (let i = 0; i < 26; i++) l.push(box(.34, .2, 3.5 + r.range(-.12, .3), -12.5 + i, -.32, 0, [.25, .18, .13].map(v => v * r.range(.7, 1.2)), .9)); for (let i = 0; i < 4; i++) l.push(box(.3, .3, 3.6, -9.75 + i * 6.5, -5.4, 0, IRON)); return merge(l);
}
const wheels = (l, x, r, y = r) => { for (const s of [-1, 1]) { l.push(pipe(r, r, .16, x, y, s * .78, RED, .6, 18, Q), pipe(r * 1.04, r * 1.04, .06, x, y, s * .70, [.5, .5, .54], .3, 18, Q), pipe(r * .28, r * .28, .24, x, y, s * .80, BRASS, .3, 8, Q)); for (let i = 0; i < 3; i++) l.push(paint(new THREE.BoxGeometry(r * 1.8, .07, .05), BLACK, .6, new THREE.Matrix4().makeRotationZ(i * 1.047).setPosition(x, y, s * .88))); } };
export function engine() { // facing +x, about 19 m with its tender
  const l = []; for (const x of [-1.6, .5, 2.6]) wheels(l, x, .92); for (const x of [5.2, 6.6]) wheels(l, x, .5); wheels(l, -3.6, .55); for (const x of [-7.2, -9.2, -11.2]) wheels(l, x, .55);
  for (const s of [-1, 1]) l.push(box(5.2, .14, .10, .5, .72, s * .98, [.6, .6, .64], .3), box(2.6, .10, .10, 4.1, .92, s * 1.0, [.6, .6, .64], .3), pipe(.42, .42, 1.7, 5.9, .98, s * 1.08, BLACK, .4, 14, 0, Q), box(11.6, .10, .55, 1.7, 1.72, s * 1.15, BLACK), box(11.6, .05, .06, 1.7, 1.79, s * 1.42, BRASS, .3), box(.10, 1.3, .10, 7.4, 1.4, s * 1.1, BLACK), pipe(.05, .05, 8.6, 2.6, 2.95, s * .98, BRASS, .3, 6, 0, Q));
  l.push(pipe(.86, .86, 8.4, 2.3, 2.62, 0, BLACK, .35, 22, 0, Q), pipe(.95, .95, 1.6, 6.7, 2.62, 0, BLACK, .4, 22, 0, Q), pipe(.80, .80, .16, 7.56, 2.62, 0, [.10, .10, .11], .5, 20, 0, Q), pipe(.12, .12, .2, 7.7, 2.62, 0, BRASS, .3, 8, 0, Q)); for (const x of [-1.4, .4, 2.2, 4, 5.8]) l.push(pipe(.89, .89, .10, x, 2.62, 0, BRASS, .3, 22, 0, Q));
  l.push(pipe(.36, .26, 1.0, 6.7, 3.95, 0, BLACK, .5, 14), pipe(.46, .40, .22, 6.7, 4.5, 0, BRASS, .3, 14), pipe(.34, .42, .7, 3.6, 3.65, 0, BRASS, .28, 14), paint(new THREE.SphereGeometry(.34, 12, 8), BRASS, .28, at(3.6, 4.0, 0)), pipe(.32, .40, .55, 1.0, 3.6, 0, BLACK, .5, 14), pipe(.06, .06, .5, -.6, 3.75, 0, BRASS, .3, 6));
  l.push(box(2.9, 2.3, 2.7, -3.3, 2.75, 0, BLACK, .5), box(3.5, .14, 3.1, -3.3, 4.02, 0, [.12, .12, .13]), box(3.5, .3, 2.3, -3.3, 4.15, 0, [.12, .12, .13])); for (const s of [-1, 1]) for (const x of [-3.9, -2.7]) l.push(box(.8, .8, .06, x, 3.15, s * 1.36, LIT, 2.6));
  l.push(box(.4, .5, 2.9, 8.0, 1.25, 0, RED), pipe(.17, .17, .5, 8.35, 1.3, .85, BLACK, .4, 8, 0, Q), pipe(.17, .17, .5, 8.35, 1.3, -.85, BLACK, .4, 8, 0, Q), pipe(.30, .30, .4, 7.75, 3.72, 0, BRASS, .3, 14, 0, Q), pipe(.27, .27, .08, 7.98, 3.72, 0, [1, .95, .82], 9, 14, 0, Q)); for (const s of [-1, 1]) l.push(pipe(.15, .15, .1, 8.25, 1.85, s * 1.1, [1, .9, .7], 6, 10, 0, Q));
  l.push(box(6.6, 1.9, 2.7, -9, 2.15, 0, BLACK, .5), box(6.7, .07, 2.8, -9, 2.7, 0, BRASS, .3), box(5.4, .5, 2.2, -9.2, 3.2, 0, [.03, .03, .035], .95)); return merge(l);
}
function coach(last) { // 20 m: a long lit room with a raised roof
  const l = [box(20, 1.25, 2.9, 0, 1.75, 0, GREEN, .45), box(20, .1, 2.96, 0, 2.38, 0, BRASS, .3), box(20, .1, 2.96, 0, 1.2, 0, BRASS, .3), box(20, .42, 2.9, 0, 3.72, 0, GREEN, .45), box(20.4, .22, 3.1, 0, 4.0, 0, [.16, .15, .15]), box(18.6, .55, 1.5, 0, 4.3, 0, CREAM, .6), box(19, .12, 1.8, 0, 4.62, 0, [.16, .15, .15]), box(19.4, .3, 2.0, 0, .95, 0, BLACK), box(20, 1.2, 2.5, 0, 2.95, 0, [.95, .62, .30], 1.35)];
  for (const s of [-1, 1]) { for (let i = 0; i <= 12; i++) l.push(box(i % 6 ? .2 : 1.2, 1.2, .12, -9.6 + i * 1.6, 2.95, s * 1.41, GREEN, .45)); for (let i = 0; i < 12; i++) { l.push(box(1.36, .1, .06, -8.8 + i * 1.6, 3.2, s * 1.42, GREEN, .45)); if (i % 2) l.push(box(.9, .28, .05, -8.8 + i * 1.6, 4.3, s * .77, LIT, 2.4)); if ((i * 5 + (s > 0 ? 2 : 0)) % 7 === 1) l.push(box(.34, .42, .05, -8.9 + i * 1.6, 2.62, s * 1.30, BLACK), paint(new THREE.SphereGeometry(.15, 8, 6), BLACK, .9, at(-8.9 + i * 1.6, 2.95, s * 1.30))); } }
  for (const x of [-7.6, -5.8, 5.8, 7.6]) wheels(l, x, .48); for (const s of [-1, 1]) l.push(box(3.4, .45, .12, -6.7, .62, s * .95, BLACK), box(3.4, .45, .12, 6.7, .62, s * .95, BLACK)); l.push(box(1.7, 2.3, 1.6, 10.7, 2.4, 0, [.07, .07, .07], .95)); if (last) for (const s of [-1, 1]) l.push(pipe(.16, .16, .14, -10.1, 1.9, s * 1.0, [1, .08, .05], 7, 10, 0, Q)); return merge(l);
}

export class Train {
  constructor(group, on = () => {}) {
    this.on = on; this.group = new THREE.Group(); group.add(this.group); this.group.visible = false; const mat = solidMaterial({ cap: .8 }), bare = solidMaterial({ cap: .3 }), N = Math.ceil(2 * REACH / SPAN), inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; };
    this.line = inst(span(), mat, N); this.engine = inst(engine(), bare, 1); this.coaches = inst(coach(), bare, CARS - 1); this.last = inst(coach(true), bare, 1); this.steam = inst(paint(new THREE.IcosahedronGeometry(1, 2), [.93, .94, .97], .95), solidMaterial({}), 46);
    this.now = null; this.next = 75 + Math.random() * 45; this.puffs = Array.from({ length: 46 }, () => ({ age: 9 })); this.n = 0; this.m = new THREE.Matrix4(); this.e = new THREE.Euler(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
  }
  // across the middle of an opening, where no beam runs, higher than the roofs that hang over the run. It bends a little, and dips
  place(t) { const T = (Math.ceil((t + SEE - 160) / CELL - .5) + .5) * CELL; this.now = { T, y: base(T) + 300, x: centre(T), way: Math.random() < .5 ? 1 : -1, go: null, bend: 60 + Math.random() * 90, ph: Math.random() * 6 }; }
  at(u, w = this.now) { return [w.x + u, w.y + 9 * Math.sin(u / 310 + w.ph), w.T + w.bend * Math.sin(u / 520 + w.ph)]; } // x, y, t
  // each length comes apart towards the ends of the line, so that it never just stops
  put(o, i, u, off, turn, S = this.S) { const a = this.at(u - 4), b = this.at(u + 4), c = this.at(u); this.e.set(0, Math.atan2(b[2] - a[2], b[0] - a[0]) + (turn < 0 ? Math.PI : 0), Math.atan2(b[1] - a[1], 8) * (turn < 0 ? -1 : 1), 'YXZ'); this.m.compose(this.p.set(c[0] - off.x, c[1] - off.y, -c[2] - off.z), this.q.setFromEuler(this.e), this.s.setScalar(BIG)); this.m.elements[7] = Math.min(SEE, Math.hypot(c[0] - S.x, c[1] - S.y, c[2] - S.t) / (.86 + .14 * smooth(REACH - 330, REACH - 30, Math.abs(u)))); o.setMatrixAt(i, this.m); o.instanceMatrix.needsUpdate = true; }
  update(dt, S, off, playing) {
    this.S = S;
    if (!this.now) { if (playing && (this.next -= dt) < 0) this.place(S.t); if (!this.now) return; }
    const w = this.now, near = w.T - S.t; if (near < -260 || near > SEE + CELL + 200) { this.now = null; this.group.visible = false; this.next = 170 + Math.random() * 150; for (const p of this.puffs) p.age = 9; return; }
    this.group.visible = true; const N = this.line.count; for (let i = 0; i < N; i++) this.put(this.line, i, (i + .5 - N / 2) * SPAN, off, 1);
    if (w.go === null && near < 1150) { w.go = 0; this.on('train', w.way); } const run = w.go !== null; if (run) w.go += dt * SPEED; const head = -REACH + (w.go || 0), on = run && head < REACH + CARS * PITCH + 400; for (const o of [this.engine, this.coaches, this.last]) o.visible = on;
    if (on) { const show = u => clamp(u, -REACH, REACH) * w.way, edge = (o, i, u) => { this.put(o, i, show(u), off, w.way); if (Math.abs(u) > REACH) { o.instanceMatrix.array.fill(0, i * 16, i * 16 + 15); } }; edge(this.engine, 0, head); for (let i = 0; i < CARS - 1; i++) edge(this.coaches, i, head - (i + 1) * PITCH); edge(this.last, 0, head - CARS * PITCH); }
    // steam: a beat to each turn of the wheels, swelling as it is left behind, then coming apart
    if (on && head < REACH && (w.beat = (w.beat || 0) - dt) < 0) { w.beat = .17; const [x, y, t] = this.at((head + 6.7 * BIG) * w.way), p = this.puffs[this.n++ % 46]; Object.assign(p, { x, y: y + 4.8 * BIG, t, age: 0, r: .8 + Math.random() * .5, k: Math.random() * 6 }); }
    this.puffs.forEach((p, i) => { p.age += dt; if (p.age > 7) { this.m.makeScale(0, 0, 0); } else { const s = (2 + 9 * (1 - Math.exp(-p.age * .55))) * p.r; this.m.compose(this.p.set(p.x - off.x + p.age * 1.5 * Math.sin(p.k), p.y - off.y + 4 + 20 * (1 - Math.exp(-p.age * .4)), -p.t - off.z + p.age * 2), this.q.setFromEuler(this.e.set(p.k, p.k * 2, 0)), this.s.set(s * 1.2, s * .85, s)); const d = Math.hypot(p.x - S.x, p.t - S.t, p.y - S.y); this.m.elements[7] = d / (.86 + .14 * smooth(1.5, 7, p.age)); } this.steam.setMatrixAt(i, this.m); }); this.steam.instanceMatrix.needsUpdate = true;
  }
}
