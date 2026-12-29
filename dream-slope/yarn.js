// A narrow street of crooked old houses with the run going down the middle of it, and over it, for a roof, more yarn than anybody
// could use: flung from one side to the other, sagging, looped back, knotted and left to hang, till there is hardly any sky
import * as THREE from './three.module.min.js';
import { Builder, merge, paint, rng, smooth } from './util.js';
import { base, centre, yarn, YARN, ZONE, FRONT, BACK } from './path.js';
import { house, DISTRICTS } from './city.js';
import { L } from './textures.js';
import { solidMaterial, cityMaterial, U } from './shaders.js';

export const LEN = 16, KINDS = 4, LOWEST = 5.2; // metres in each piece, how many different ones, and how far down any of it hangs over the run
const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const WOOL = [[.88, .10, .16], [.96, .42, .06], [.98, .76, .10], [.16, .62, .30], [.05, .52, .66], [.16, .24, .74], [.52, .16, .62], [.96, .34, .56], [.94, .90, .80], [.40, .80, .74]];
const LAMPS = [[1, .72, .34], [1, .42, .52], [.42, 1, .74]];

// both sides of 16 m of it. z runs back up the hill
export function street(kind, lod) {
  const b = new Builder(), r = rng(700 + kind * 53), deep = BACK - FRONT;
  for (const s of [-1, 1]) { b.push(new THREE.Matrix4().makeRotationY(-s * Math.PI / 2).setPosition(s * FRONT, -.6, -LEN / 2)); let x = -LEN / 2, i = 0; // x along the street, z out of the front of the house
    while (x < LEN / 2 - .1) { let w = r.range(4.2, 7.4); if (LEN / 2 - x - w < 4) w = LEN / 2 - x; if (w > 8.4) w /= 2; const h = r.range(10.5, 17.5), T = DISTRICTS[0][[1, 1, 0, 3][(kind + i) % 4]], back = r.range(0, .5); b.box(x, x + w, -9, .1, -deep, -back, L.masonry, [.62, .58, .54], { faces: 'lrkf' }); house(b, 5000 + kind * 97 + i * 13 + (s > 0 ? 41 : 0), T, 0, x + .06, x + w - .06, -deep, -back, h, lod); x += w; i++; } b.pop(); }
  // and none of it upright: they lean over the street as if to see who is coming
  const g = b.geometry(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = Math.max(0, y) / 16, s = Math.sign(x); p.setX(i, x - s * (1.5 * u * u + .35 * Math.sin(z / LEN * TAU + kind + s) * u)); } p.needsUpdate = true; g.computeBoundingSphere(); return g;
}

function thread(l, pts, r, col, sides, glow = .85) { // a tube through these points
  const n = pts.length, P = [], N = [], I = [], C = []; let X = V(), was = null; for (let i = 0; i < n; i++) { const T = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); X = was ? was.addScaledVector(T, -was.dot(T)).normalize() : V(T.z, .3, -T.x).cross(T).normalize(); if (!(X.lengthSq() > .1)) X = V(0, 0, 1); was = X.clone(); const Y = V().crossVectors(T, X), k = .86 + .28 * (i % 2); for (let j = 0; j < sides; j++) { const a = j / sides * TAU, d = X.clone().multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a)); P.push(pts[i].x + d.x * r, pts[i].y + d.y * r, pts[i].z + d.z * r); N.push(d.x, d.y, d.z); C.push(col[0] * k, col[1] * k, col[2] * k, glow); if (i < n - 1) { const e = i * sides + j, f = i * sides + (j + 1) % sides; I.push(e, f, e + sides, f, f + sides, e + sides); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); l.push(g);
}
// the same length of the roof
export function tangle(kind, lod) {
  const l = [], r = rng(9100 + kind * 71), thin = lod ? .10 : .055, sides = lod ? 3 : 4, W = FRONT + .7, low = (x, y) => Math.max(y, Math.abs(x) < 7 ? LOWEST : 3.2);
  const each = (n, f) => { for (let i = 0; i < n; i++) { const q = rng(kind * 1009 + n * 37 + i); if (!lod || q() < .62) f(q, i); } };
  each(96, q => { // right across, wall to wall, some a long way up or down the street from where they started
    const a = V(-W, q.range(8.2, 13.8), -q() * LEN), b = V(W, q.range(8.2, 13.8), a.z + (q() - .5) * 26), sag = q.range(.3, 3.4) * (q() < .25 ? 1.6 : 1), n = lod ? 9 : 20, f = q.range(1, 3), m = q() < .3 ? .22 : .06, h = q() * 9, pts = []; for (let i = 0; i <= n; i++) { const u = i / n, x = a.x + (b.x - a.x) * u; pts.push(V(x, low(x, a.y + (b.y - a.y) * u - sag * 4 * u * (1 - u) + m * Math.sin(u * 9 * f + h)), a.z + (b.z - a.z) * u + m * 3 * Math.sin(u * 7 * f + h * 2))); } thread(l, pts, thin * q.range(.7, 1.5), q.pick(WOOL), sides); });
  each(26, q => { // what came out of a can: it goes everywhere on its way over
    const n = Math.round((lod ? 40 : 120) * q.range(.6, 1)), y0 = q.range(7.6, 11.5), z0 = -q() * LEN, dz = (q() - .5) * 18, A = q.range(.3, 1.1), w = [q.range(9, 22), q.range(13, 31), q.range(3, 7)], h = q() * 9, x0 = -W * q.range(.3, 1), x1 = W * q.range(.3, 1), pts = []; for (let i = 0; i <= n; i++) { const u = i / n, x = x0 + (x1 - x0) * u + A * Math.sin(u * w[1] + h); pts.push(V(x, low(x, y0 + .8 * Math.sin(u * w[2] + h) + A * .8 * Math.cos(u * w[0]) - 1.4 * 4 * u * (1 - u) * .5), z0 + dz * u + A * 1.4 * Math.sin(u * w[0] + h * 3))); } thread(l, pts, thin * 1.35, q.pick(WOOL), sides, .95); });
  each(30, q => { // ends left to hang, with a curl in them. Nearer the walls they come right down
    const wall = q() < .6, x = wall ? (q() < .5 ? -1 : 1) * q.range(7.4, FRONT - .4) : q.range(-7, 7), z = -q() * LEN, y0 = q.range(8, 11), y1 = low(x, wall ? q.range(3.2, 7) : q.range(5.2, 7.4)), n = lod ? 7 : 26, R = q.range(.05, .3), w = q.range(3, 11), pts = []; for (let i = 0; i <= n; i++) { const u = i / n, k = R * u; pts.push(V(x + Math.cos(u * w * 3) * k, y0 + (y1 - y0) * u, z + Math.sin(u * w * 3) * k)); } thread(l, pts, thin, q.pick(WOOL), sides); });
  each(9, (q, i) => { // knots and balls of it, caught up there
    const x = q.range(-7.5, 7.5), y = q.range(7.8, 10.6), z = -q() * LEN, R = q.range(.35, 1.05), c = WOOL[(i + kind * 3) % WOOL.length]; l.push(paint(new THREE.IcosahedronGeometry(R * .93, lod ? 1 : 2), c.map(v => v * .6), .9, new THREE.Matrix4().setPosition(x, y, z))); if (!lod) for (let j = 0; j < 7; j++) { const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(q() * 6, q() * 6, q() * 6)), pts = []; for (let k = 0; k <= 22; k++) { const a = k / 22 * TAU; pts.push(V(Math.cos(a) * R, Math.sin(a) * R, (j % 3 - 1) * R * .22).applyMatrix4(e).add(V(x, y, z))); } thread(l, pts, .06, c, 4); } });
  each(3, q => { // somebody still does their washing here
    const z = -q() * LEN, y = q.range(7.6, 9), at = u => V(-W + 2 * W * u, y - 1.3 * 4 * u * (1 - u), z + (q.z ??= q.range(-4, 4)) * u); thread(l, Array.from({ length: 15 }, (_, i) => at(i / 14)), .035, [.9, .88, .8], sides); for (let i = 1; i < 9; i++) { const p = at(i / 9 + q.range(-.02, .02)), w = q.range(.35, .7), h = Math.min(q.range(.6, 1.3), p.y - LOWEST), g = new THREE.PlaneGeometry(w * 2, h, 8, 5), P = g.attributes.position, sort = q.int(0, 3); if (h < .3) continue; for (let j = 0; j < P.count; j++) { const u = P.getX(j) / w, v = .5 - P.getY(j) / h; /* a shirt, trousers, a towel or a sock */ P.setX(j, w * (sort === 0 ? (v > .42 ? Math.max(-.55, Math.min(.55, u)) : u) : sort === 1 ? (v > .35 ? Math.sign(u || 1) * (.16 + .42 * Math.abs(u)) : u * .58) : sort === 2 ? u * .8 : u * .26 + (v > .7 ? .22 : 0))); if (sort === 0 && Math.abs(u) > .56 && v < .5) P.setY(j, P.getY(j) - (Math.abs(u) - .5) * h * .55); } for (let j = 0; j < P.count; j++) P.setZ(j, .14 * Math.sin(P.getX(j) * 6 + i) * (.5 - P.getY(j) / h)); g.computeVertexNormals(); g.deleteAttribute('uv'); l.push(paint(g, WOOL[q.int(0, 9)].map(v => .25 + v * .6), .95, new THREE.Matrix4().setPosition(p.x, p.y - h / 2, p.z))); } });
  each(14, (q, i) => { const x = q.range(-8, 8), y = q.range(6.8, 9.4); l.push(paint(new THREE.IcosahedronGeometry(.14, lod ? 0 : 1), LAMPS[i % 3], 3.6, new THREE.Matrix4().setPosition(x, y, -q() * LEN))); }); // and a few lamps lost in it
  for (const g of l) for (const n in g.attributes) if (!['position', 'normal', 'color'].includes(n)) g.deleteAttribute(n); return merge(l);
}

const NEAR = 62;
export class Yarn {
  constructor(scene) {
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); const city = cityMaterial(false, true), wool = solidMaterial({ double: true, cap: .12 }), inst = (g, m) => { const o = new THREE.InstancedMesh(g, m, 12); o.frustumCulled = false; o.count = 0; this.group.add(o); return o; }; wool.uniforms.uClear = { value: 0 };
    this.make = function* () { this.houses = []; this.wool = []; for (let k = 0; k < KINDS; k++) { this.houses.push([0, 1].map(l => inst(street(k, l ? 2 : 0), city))); yield; this.wool.push([0, 1].map(l => inst(tangle(k, l), wool))); yield; } this.all = [...this.houses.flat(), ...this.wool.flat()]; }.bind(this); this.m = new THREE.Matrix4();
  }
  async build(wait) { for (const _ of this.make()) await wait(); }
  update(S, off, eye) {
    const n = yarn((Math.floor((S.t - 2560) / ZONE) + 1) * ZONE + 2100); /* the next, or the one you are just out of */ this.now = n; this.group.visible = !!n && n.from - S.t < 1300; if (!this.group.visible) return; for (const m of this.all) m.count = 0; const T = U.uTime.value, et = -eye.z - off.z, e = this.m.elements;
    for (let i = 0; i < YARN / LEN; i++) { const a = n.from + i * LEN, b = a + LEN, x = centre(a), y = base(a), k = (i * 3 + n.n + (i >> 2)) % KINDS, d = Math.abs(a + LEN / 2 - et), mix = 1 - smooth(NEAR - 8, NEAR + 8, d), put = (m, lo, hi, lift, sway) => { e[0] = 1; e[1] = e[2] = 0; e[3] = lo; e[4] = sway; e[5] = 1 + lift; e[6] = 0; e[7] = hi; e[8] = -(centre(b) - x) / LEN; e[9] = -(base(b) - y) / LEN; e[10] = 1; e[11] = i; e[12] = x - off.x - 11 * sway; e[13] = y - off.y - 11 * lift; e[14] = -a - off.z; e[15] = 1; m.setMatrixAt(m.count++, this.m); };
      const lift = .035 * Math.sin(T * .9 + i * 1.7) + .02 * Math.sin(T * 2.1 + i), sway = .02 * Math.sin(T * .7 + i * 1.1); // it breathes
      if (mix > 0) put(this.houses[k][0], 0, mix >= 1 ? 1.01 : mix, 0, 0); if (mix < 1) put(this.houses[k][1], mix, 1.01, 0, 0); if (d < NEAR + 14) put(this.wool[k][0], 0, NEAR, lift, sway); if (d > NEAR * .8 - 14) put(this.wool[k][1], NEAR, 1480, lift, sway); }
    for (const m of this.all) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
  warm(on) { this.group.visible = on; for (const m of this.all) { m.count = on ? 1 : 0; m.visible = on; if (on) { m.instanceMatrix.array[3] = 0; m.instanceMatrix.array[7] = 1e5; } } }
}
