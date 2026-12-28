// What happens to things when you ride into them. Trees, lamps and signs go end over end, stone comes apart into boulders that roll
// on down the hill, and people go limp and fly. Nothing here pushes back on you: that is ride.js. Places are x, y and z = -t.
import * as THREE from './three.module.min.js';
import { height } from './path.js';
import { clamp, damp, merge, paint, smooth } from './util.js';
import { solidMaterial, jointDepthMaterial } from './shaders.js';

const G = 9.8, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + (b - a) * Math.random(), UP = V3(0, 1, 0), LASTS = 9;
// how long a thing is, and how fat at the foot and at the top, when it is lying down
const ROD = { pine: [8.4, .5, .35], lamp: [4.8, .08, .1], vending: [1.8, .40, .40], phone: [2.3, .5, .5], chair: [.9, .22, .1], torii: [6, .3, .3], neon: [4.4, .1, .1], post: [2.1, .06, .15] };

// ---- somebody's joints, where they are when they stand: hips, shoulders, neck, crown, then each arm and each leg. x < 0 first
export function skeleton(kind) {
  if (kind === 4) return [[-.13, .67, 0], [.13, .67, 0], [-.24, 1.36, 0], [.24, 1.36, 0], [0, 1.46, 0], [0, 1.72, 0], [-.27, 1.1, 0], [-.27, .85, 0], [.27, 1.1, 0], [.27, .85, 0], [-.13, .36, 0], [-.13, .05, .02], [.13, .36, 0], [.13, .05, .02]].map(p => V3(...p)); // the carton of milk
  const down = kind === 2 ? [[.245, 1.09, -.02], [.09, 1.055, .165]] : [[.235, 1.085, -.015], [.232, .845, .050]], up = kind === 1 || kind === 3 ? [[.235, 1.12, .035], [.165, 1.235, .245]] : down, m = p => [-p[0], p[1], p[2]];
  return [[-.09, .93, 0], [.09, .93, 0], [-.18, 1.35, 0], [.18, 1.35, 0], [0, 1.44, 0], [0, 1.72, 0], m(down[0]), m(down[1]), ...up, [-.08, .47, .012], [-.075, .06, .01], [.08, .47, .012], [.075, .06, .01]].map(p => V3(...p));
}
const STICKS = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2], [4, 2], [4, 3], [4, 0], [4, 1], [5, 4], [2, 6], [6, 7], [3, 8], [8, 9], [0, 10], [10, 11], [1, 12], [12, 13]], // these keep their length
  APART = [[5, 2, .92], [5, 3, .92], [0, 11, .5], [1, 13, .5], [2, 7, .45], [3, 9, .45], [10, 12, .7], [11, 13, .7], [0, 7, .4], [1, 9, .4]]; // and these never come nearer than this much of it
// each bone runs from a joint to a joint, and turns with the bone before it: hips, chest, head, upper and lower arms, thighs and shins
const BONES = [[-1, 0, 0], [0, 2, 2], [1, 4, 5], [1, 2, 6], [3, 6, 7], [1, 3, 8], [5, 8, 9], [0, 0, 10], [7, 10, 11], [0, 1, 12], [9, 12, 13]];
const seg = (p, a, b) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, u = ((p[0] - a.x) * x + (p[1] - a.y) * y + (p[2] - a.z) * z) / (x * x + y * y + z * z), c = clamp(u); return [Math.hypot(p[0] - a.x - x * c, p[1] - a.y - y * c, p[2] - a.z - z * c), u * Math.hypot(x, y, z)]; };
export function weigh(kind, J, x, y, z) { // which two bones a point goes with, and how much of the second
  const s = x < 0 ? 0 : 1, ax = Math.abs(x); if (kind === 4) return y > .60 ? [0, 0, 0] : y > .42 ? [0, 7 + s * 2, smooth(.60, .50, y)] : [7 + s * 2, 8 + s * 2, smooth(.42, .30, y)];
  if ((kind === 1 && (y > 1.80 || x > .1 && z > .215 && y > 1.02) || kind === 3 && (y > 2.2 || x > .1 && z > .225 && y > 1.2 && y < 1.36 || Math.abs(z - .268) < .012 && x > .14 && y > 1.2)) || kind === 0 && x > .215 && y < .84 && y > .4) return [6, 6, 0]; // what they are holding
  if (y > 1.40 && ax < .3) return [1, 2, smooth(1.40, 1.50, y)];
  const e = J[s ? 8 : 6], h = J[s ? 9 : 7], S = J[s ? 3 : 2], [d1, u1] = seg([x, y, z], S, e), [d2] = seg([x, y, z], e, h), arm = Math.min(d1, d2) - .07, body = Math.hypot(x, z * 1.3) - .172; if (arm < body && y > .72) { const past = u1 - S.distanceTo(e); return u1 < .12 ? [1, 3 + s * 2, smooth(-.02, .12, u1)] : [3 + s * 2, 4 + s * 2, smooth(-.05, .05, past)]; }
  if (y > .96) return [0, 1, smooth(1.02, 1.22, y)]; const skirt = Math.hypot(ax - .08, z) > .085, w = smooth(.96, .74, y) * (skirt ? .85 * smooth(0, .07, ax) : 1); return y > .56 || skirt ? [0, 7 + s * 2, w] : [7 + s * 2, 8 + s * 2, smooth(.54, .40, y)];
}
const H = (x, z) => height(x, -z);
export class Doll {
  constructor(kind, geometry) {
    const rest = this.rest = skeleton(kind); this.kind = kind; this.p = rest.map(() => V3()); this.q = rest.map(() => V3()); this.len = STICKS.map(([a, b]) => rest[a].distanceTo(rest[b])); this.gap = APART.map(([a, b, k]) => rest[a].distanceTo(rest[b]) * k); this.age = 99; this.s = 1; this.turn = BONES.map(() => new THREE.Quaternion());
    this.dirs = BONES.map(([, a, b]) => a === b ? null : rest[b].clone().sub(rest[a]).normalize()); if (!geometry) return;
    const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) g.setAttribute(k, geometry.attributes[k]); g.setIndex(geometry.index); const P = g.attributes.position, W = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) W.set(weigh(kind, rest, P.getX(i), P.getY(i), P.getZ(i)), i * 4); g.setAttribute('skin', new THREE.BufferAttribute(W, 4));
    this.material = solidMaterial({ joints: true, keep: true }); this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.visible = false; this.bones = this.material.uniforms.uB.value; this.depth = jointDepthMaterial(this.material.uniforms.uB);
  }
  // v: how fast they are sent, x and z along the ground and y up. low: how much of it catches the legs first
  fly(o, v, side = 1) {
    this.age = 0; this.s = o.s; this.still = 0; const c = Math.cos(o.ry), n = Math.sin(o.ry), z0 = -o.t, tilt = rnd(-1, 1); this.rest.forEach((r, i) => { const x = r.x * o.s, y = r.y * o.s, z = r.z * o.s; this.p[i].set(o.x + x * c + z * n, o.y + y + .05, z0 - x * n + z * c); const k = 1.22 - .42 * r.y / 1.4, w = r.x * tilt * 3; // the feet go first and the head comes after
      this.q[i].copy(this.p[i]).sub(V3(v.x * k + rnd(-.8, .8) + side * r.y * .6, v.y * (.75 + .3 * k) + w + rnd(-.6, .6), v.z * k + rnd(-.8, .8)).multiplyScalar(1 / 120)); });
  }
  step(dt) {
    this.age += dt; this.acc = Math.min(.05, (this.acc || 0) + dt); const h = 1 / 120, a = this.p[0], hx = H(a.x, a.z), gx = (H(a.x + .8, a.z) - H(a.x - .8, a.z)) / 1.6, gz = (H(a.x, a.z + .8) - H(a.x, a.z - .8)) / 1.6, nl = Math.hypot(gx, 1, gz), ax = a.x, az = a.z, s = this.s;
    while (this.acc >= h) { this.acc -= h;
      for (let i = 0; i < 14; i++) { const p = this.p[i], q = this.q[i], x = p.x, y = p.y, z = p.z, f = .9992; p.x += (x - q.x) * f; p.y += (y - q.y) * f - G * h * h; p.z += (z - q.z) * f; q.set(x, y, z); }
      for (let n = 0; n < 5; n++) {
        STICKS.forEach(([a, b], k) => this.pull(a, b, this.len[k] * s, 1)); APART.forEach(([a, b], k) => { if (this.p[a].distanceTo(this.p[b]) < this.gap[k] * s) this.pull(a, b, this.gap[k] * s, .5); });
        for (let i = 0; i < 14; i++) { const p = this.p[i], r = (i === 5 ? .10 : i < 5 ? .13 : .06) * s, d = (p.y - (hx + (p.x - ax) * gx + (p.z - az) * gz)) / nl - r; if (d < 0) { const q = this.q[i]; p.x += gx / nl * d; p.y -= d / nl; p.z += gz / nl * d; const vx = p.x - q.x, vy = p.y - q.y, vz = p.z - q.z, vn = (-gx * vx + vy - gz * vz) / nl, fr = .06; q.x += (vx + gx / nl * vn) * fr; q.y += (vy - vn / nl) * fr; q.z += (vz + gz / nl * vn) * fr; } } // snow is slippery: they slide a good way
      } }
  }
  pull(a, b, l, k) { const p = this.p[a], q = this.p[b], x = q.x - p.x, y = q.y - p.y, z = q.z - p.z, d = Math.sqrt(x * x + y * y + z * z) || 1e-6, f = (d - l) / d * .5 * k; p.x += x * f; p.y += y * f; p.z += z * f; q.x -= x * f; q.y -= y * f; q.z -= z * f; }
  pose(off) { // the bones, from the joints
    const p = this.p, R = this.rest, s = this.s, at = p[0], X = V3().subVectors(p[1], p[0]).add(p[3]).sub(p[2]).normalize(), Y = V3().addVectors(p[2], p[3]).sub(p[0]).sub(p[1]), Z = V3(), d = V3(), m = new THREE.Matrix4(), iq = new THREE.Quaternion(); Y.addScaledVector(X, -Y.dot(X)).normalize(); Z.crossVectors(X, Y); this.turn[0].setFromRotationMatrix(m.makeBasis(X, Y, Z)); this.turn[1].copy(this.turn[0]);
    BONES.forEach(([up, a, b], i) => { if (i > 1) { iq.copy(this.turn[up]).invert(); d.subVectors(p[b], p[a]).normalize().applyQuaternion(iq); this.turn[i].copy(this.turn[up]).multiply(iq.setFromUnitVectors(this.dirs[i], d)); } const o = i < 2 ? V3().addVectors(p[i * 2], p[i * 2 + 1]).multiplyScalar(.5) : p[a].clone(), r = i < 2 ? V3().addVectors(R[i * 2], R[i * 2 + 1]).multiplyScalar(.5) : R[a].clone(); this.bones[i].compose(o.sub(at).sub(r.multiplyScalar(s).applyQuaternion(this.turn[i])), this.turn[i], V3(s, s, s)); });
    for (let i = 11; i < 16; i++) this.bones[i].copy(this.bones[0]); this.mesh.position.set(at.x - off.x, at.y - off.y, at.z - off.z);
  }
}

export class Debris {
  constructor(terrain) {
    const T = terrain, box = (w, h, d, c, a = .8) => paint(new THREE.BoxGeometry(w, h, d), c, a), solid = solidMaterial({ cap: .9 }), bare = T.sets.chair.material; this.group = T.group; this.kinds = {}; this.all = []; this.list = []; this.dolls = [];
    const add = (name, g, m, n) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.count = 0; q.visible = false; q.near = 1; this.group.add(q); this.all.push(q); (this.kinds[name] ??= []).push(q); };
    for (const k of ['pine0', 'pine1', 'lamp', 'vending', 'phone', 'chair', 'torii', 'post', 'neon0', 'neon1', 'neon2', 'neon3']) add(k, T.sets[k].geometry, T.sets[k].material, k.startsWith('pine') ? 12 : 8); for (let i = 0; i < 4; i++) add('neon' + i, T.sets['tube' + i].geometry, T.sets['tube' + i].material, 8); T.boards.forEach((b, i) => add('board' + i, b.geometry, b.material, 4));
    for (const k of ['rock0', 'rock1']) add(k, T.sets[k].geometry, T.sets[k].material, 60); const W = [.34, .22, .14], can = c => merge([paint(new THREE.CylinderGeometry(.035, .035, .13, 10), c, .25), paint(new THREE.CylinderGeometry(.031, .031, .138, 10), [.8, .8, .82], .2)]);
    add('wood', merge([box(.62, .05, .10, W), box(.40, .045, .06, [.42, .28, .18]).applyMatrix4(new THREE.Matrix4().makeRotationY(.35).setPosition(.05, .04, .03))]), bare, 60); add('tile', box(.34, .035, .26, [.48, .17, .11]), bare, 40); add('slate', box(.34, .035, .26, [.20, .26, .32]), bare, 40); add('pane', box(.30, .40, .03, [1, .72, .36], 2.2), bare, 20); add('can', can([.85, .10, .08]), bare, 24); add('tin', can([.12, .42, .75]), bare, 24); add('block', box(.9, .6, .7, [.60, .55, .47], .9), solid, 60);
    for (let k = 0; k < 5; k++) for (let n = 0; n < 2; n++) { const d = new Doll(k, T.sets['who' + k].geometry); this.dolls.push(d); this.group.add(d.mesh); } this.puff = () => {}; this.off = V3();
  }
  warm(on) { for (const d of this.dolls) { if (on) { for (const b of d.bones) b.identity(); } d.mesh.visible = on; } for (const q of this.all) { q.count = on ? 1 : 0; q.visible = on; } }
  bit(kind, x, y, z, v, r, s = 1) { if (this.list.length > 190) this.list.shift(); this.list.push({ kind, p: V3(x, y, z), v, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6))), w: V3(rnd(-7, 7), rnd(-5, 5), rnd(-7, 7)).multiplyScalar(1 / Math.max(.5, r * 1.6)), r, s, age: rnd(0, 1.5) }); }
  // v: how fast you were going; dir: which way. Things leave ahead of you, up, and to whichever side they were already on
  smash(o, S, v) {
    const ux = Math.sin(S.dir), uz = -Math.cos(S.dir), kind = o.kind.replace(/\d+$/, ''), sd = (o.x - S.x) * -uz + (S.t - o.t) * ux, side = Math.abs(sd) > .05 ? Math.sign(sd) : Math.random() < .5 ? -1 : 1, z = -o.t, s = o.s, sx = -uz * side, sz = ux * side, down = clamp((H(o.x + ux * 14, z + uz * 14) - H(o.x, z)) / 14, -.6, .2) * v * .62; // thrown along the hill, not off into the sky
    if (kind === 'who') { const k = +o.kind[3], d = this.dolls.filter(d => d.kind === k).sort((a, b) => b.age - a.age)[0]; d.fly(o, V3(ux * (v * 1.12 + 4) + sx * 2, 2.2 + v * .10 + down, uz * (v * 1.12 + 4) + sz * 2), side); d.mesh.visible = true; this.dust(o.x, o.y + .3, z, 14, 3, .5); return; }
    if (kind === 'rock' || kind === 'crag' || kind === 'gate') {
      const big = kind === 'rock' ? 0 : 1, n = big ? 24 : Math.round(clamp(5 + s * 3, 6, 14)), R = kind === 'crag' ? 3.6 * s : kind === 'gate' ? 1.4 * s : .8 * s, tall = kind === 'crag' ? 13 * s : kind === 'gate' ? 11 * s : .7 * s;
      for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), q = Math.sqrt(Math.random()) * R, u = (i + Math.random()) / n, pier = i & 1, w = rnd(-1, 1), X = pier ? (w < 0 ? -6.4 : 6.4) : w * 6, x = kind === 'gate' ? Math.cos(o.ry) * X * s / 1.5 : Math.cos(a) * q, y = kind === 'gate' ? -Math.sin(o.ry) * X * s / 1.5 : Math.sin(a) * q, across = x * -uz + y * ux, away = (Math.abs(across) < 1.2 ? side * 5 : Math.sign(across) * 2.5) * (big ? 1.2 : .7), g = kind === 'gate' ? rnd(.8, 1.7) : big ? rnd(.55, 1.5) * s ** .5 * (i % 5 ? 1 : 1.5) : s * rnd(.22, .5), k = rnd(.45, 1.0) * (1 - .5 * u);
        this.bit(kind === 'gate' ? 'block' : i & 1 ? 'rock0' : 'rock1', o.x + x, o.y + (kind === 'gate' && !pier ? 9 + 5 * (1 - Math.abs(w)) : tall * u) + g * .4, z + y, V3(ux * v * k - uz * away + rnd(-1, 1), rnd(1, 5) * (1 - .6 * u) + (big ? 0 : 1.5) + down, uz * v * k + ux * away + rnd(-1, 1)), g * (kind === 'gate' ? .4 : .72), g); }
      this.dust(o.x, o.y + .5, z, big ? 70 : 22, big ? 7 : 4, big ? 2.6 : .8, tall * .7, R); return;
    }
    const post = kind === 'post' || kind === 'stake' || kind === 'plank', [L, a, b] = ROD[kind] || ROD.lamp, up = rnd(1.6, 2.8) + v * (kind === 'pine' ? .10 : .07), go = v * 1.05 + 4, dir = V3(0, 1, 0), whole = kind === 'pine' ? (o.ry > 3 ? 'pine0' : 'pine1') : o.kind; if (this.list.length > 190) this.list.shift();
    const top = V3(ux * go * .72 + sx * 3, up * .9 + down, uz * go * .72 + sz * 3), foot = V3(ux * go * 1.18 + sx * 2, up * 1.35 + down, uz * go * 1.18 + sz * 2); // the foot of it is what you hit
    this.list.push({ kind: whole, line: post ? o.line : -1, rod: L * s, ra: a * s, rb: b * s, p: V3(o.x, o.y, z), e: V3(o.x, o.y + L * s, z), v: foot, u: top, ry: o.ry, roll: 0, spin: rnd(-3, 3), s, sy: o.sy ?? s, dir, age: 0 });
    if (kind === 'pine') { this.dust(o.x, o.y + 3 * s, z, 46, 3.5, 1.4, 5 * s, 1.6 * s); for (let i = 0; i < 6; i++) this.bit('wood', o.x + rnd(-.5, .5), o.y + rnd(.3, 2), z + rnd(-.5, .5), V3(ux * v * rnd(.5, 1.1) + rnd(-3, 3), rnd(2, 6) + down, uz * v * rnd(.5, 1.1) + rnd(-3, 3)), .08, rnd(.6, 1.3)); }
    else { this.dust(o.x, o.y + .4, z, 16, 3, .6); if (kind === 'vending') for (let i = 0; i < 18; i++) this.bit(i % 3 ? 'can' : 'tin', o.x + rnd(-.3, .3), o.y + rnd(.4, 1.6), z + rnd(-.3, .3), V3(ux * v * rnd(.4, 1.1) + rnd(-3.5, 3.5), rnd(2, 7) + down, uz * v * rnd(.4, 1.1) + rnd(-3.5, 3.5)), .05, 1.1); if (kind === 'phone' || kind === 'lamp') for (let i = 0; i < 5; i++) this.bit('pane', o.x + rnd(-.3, .3), o.y + rnd(.6, 2), z + rnd(-.3, .3), V3(ux * v * rnd(.4, 1) + rnd(-3, 3), rnd(2, 6) + down, uz * v * rnd(.4, 1) + rnd(-3, 3)), .06, rnd(.4, .8)); }
  }
  // the edge of a street: tiles, boards and the odd window come off it. nx, nz point out of the wall
  chips(x, y, z, nx, nz, S, n) { const ux = Math.sin(S.dir), uz = -Math.cos(S.dir); for (let i = 0; i < n; i++) { const c = Math.random(), k = c < .36 ? 'wood' : c < .62 ? 'tile' : c < .88 ? 'slate' : 'pane'; this.bit(k, x - nx * .4 + ux * rnd(0, 1.6), y + rnd(.1, 1.9), z - nz * .4 + uz * rnd(0, 1.6), V3(nx * rnd(1, 5) + ux * S.v * rnd(.4, 1), rnd(1.5, 6), nz * rnd(1, 5) + uz * S.v * rnd(.4, 1)), .07, rnd(.7, 1.5)); } this.dust(x, y + .8, z, 8, 2.5, .5); }
  dust(x, y, z, n, q, size, tall = .6, wide = .4) { for (let i = 0; i < n; i++) this.puff(x + rnd(-wide, wide) - this.off.x, y + rnd(0, tall) - this.off.y, z + rnd(-wide, wide) - this.off.z, rnd(-q, q), rnd(.4, q * .7), rnd(-q, q), size * rnd(.35, 1), rnd(.5, 1.5), .75, i % 3 === 0 ? 2 : 0); }
  update(dt, off, eye) {
    this.off.copy(off); const M = this.M ??= new THREE.Matrix4(), Q = this.Q ??= new THREE.Quaternion(), D = V3(), A = V3(), one = V3(); for (const d of this.dolls) if (d.mesh.visible) { d.step(dt); if (d.age > LASTS * 1.6 || d.p[0].z > eye.z + 60 || d.p[0].distanceTo(eye) > 500) d.mesh.visible = false; else d.pose(off); }
    if (!this.list.length && !this.busy) return; this.busy = this.list.length; for (const q of this.all) q.count = 0; const N = Math.max(1, Math.ceil(dt / (1 / 70))), h = dt / N;
    this.list = this.list.filter(o => o.age < LASTS && o.p.z < eye.z + 40 && o.p.y > eye.y - 400);
    for (const o of this.list) {
      o.age += dt; const x = o.p.x, z = o.p.z, y0 = H(x, z), gx = (H(x + .7, z) - H(x - .7, z)) / 1.4, gz = (H(x, z + .7) - H(x, z - .7)) / 1.4, nl = Math.hypot(gx, 1, gz), land = (p, v, r, hop, rub) => { const d = (p.y - y0 - (p.x - x) * gx - (p.z - z) * gz) / nl - r; if (d >= 0) return false; p.x += gx / nl * d; p.y -= d / nl; p.z += gz / nl * d; const vn = (-gx * v.x + v.y - gz * v.z) / nl; if (vn < 0) { const j = -vn * (1 + (vn < -1.5 ? hop : 0)); v.x -= gx / nl * j; v.y += j / nl; v.z -= gz / nl * j; } const f = Math.exp(-rub * h); v.multiplyScalar(f); return true; };
      for (let n = 0; n < N; n++) {
        if (o.rod) { for (const [p, v] of [[o.p, o.v], [o.e, o.u]]) { v.y -= G * h; v.multiplyScalar(1 - .08 * h); p.addScaledVector(v, h); } D.subVectors(o.e, o.p); const l = D.length() || 1; D.divideScalar(l); const c = (l - o.rod) / 2, rv = A.subVectors(o.u, o.v).dot(D) / 2; o.p.addScaledVector(D, c); o.e.addScaledVector(D, -c); o.v.addScaledVector(D, rv); o.u.addScaledVector(D, -rv); const flat = .25 + .75 * Math.sqrt(1 - D.y * D.y); const on = land(o.p, o.v, o.ra * flat, .30, 1.5) | land(o.e, o.u, o.rb * flat, .30, 1.5); if (on) o.spin *= Math.exp(-3 * h); o.roll += o.spin * h; }
        else { o.v.y -= G * h; o.p.addScaledVector(o.v, h); if (land(o.p, o.v, o.r, .38, o.r > .3 ? .35 : 1.6)) { A.set(o.v.z, 0, -o.v.x).divideScalar(Math.max(.08, o.r)); o.w.lerp(A, 1 - Math.exp(-14 * h)); } const w = o.w.length(); if (w > 1e-3) o.q.premultiply(Q.setFromAxisAngle(A.copy(o.w).divideScalar(w), w * h)); }
      }
      const far = A.copy(o.p).distanceTo(eye), hi = o.age > LASTS - 1.4 ? far / (.86 + .14 * clamp((LASTS - o.age) / 1.4)) : 1500; // it goes a few grains at a time, like everything else here
      if (o.rod) { D.subVectors(o.e, o.p).normalize(); Q.setFromUnitVectors(UP, D).multiply(this.Y ??= new THREE.Quaternion()); Q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, o.ry + o.roll)); M.compose(D.set(o.p.x - off.x, o.p.y - off.y, o.p.z - off.z), Q, one.set(o.s, o.sy, o.s)); } else M.compose(D.set(o.p.x - off.x, o.p.y - off.y, o.p.z - off.z), o.q, one.set(o.s, o.s, o.s));
      M.elements[3] = 0; M.elements[7] = hi; const put = l => { for (const q of l || []) if (q.count < q.instanceMatrix.count) q.setMatrixAt(q.count++, M); }; put(this.kinds[o.kind]); if (o.line >= 0) put(this.kinds['board' + o.line]);
    }
    for (const q of this.all) { q.visible = q.count > 0; if (q.count) { q.instanceMatrix.clearUpdateRanges(); q.instanceMatrix.addUpdateRange(0, q.count * 16); q.instanceMatrix.needsUpdate = true; } }
  }
}
