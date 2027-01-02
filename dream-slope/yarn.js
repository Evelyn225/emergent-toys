// A narrow street of crooked old houses with the run going down the middle of it, and over it, for a roof, more yarn than anybody
// could use: flung from one side to the other, sagging, looped back and left to hang, till there is hardly any sky
import * as THREE from './three.module.min.js';
import { Builder, merge, paint, rng, smooth } from './util.js';
import { base, centre, height, seed, streetAt, YARN, ZONE, FRONT, BACK } from './path.js';
import { concourses } from './concourse.js';
import { house, DISTRICTS } from './city.js';
import { L } from './textures.js';
import { solidMaterial, cityMaterial, U } from './shaders.js';
import { LEN, plan, leaning, dressing, gateway, threads, runners, lanterns, wares, WOOL as GOODS } from './woolwork.js';
import { Glow, ROUND } from './haze.js';
import { Loose } from './loose.js';

export { LEN };
export const KINDS = 4, LOWEST = 5.2; // how many different pieces there are, each LEN metres of it, and how far down any of it hangs over the run
const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const WOOL = [[.88, .10, .16], [.96, .42, .06], [.98, .76, .10], [.16, .62, .30], [.05, .52, .66], [.16, .24, .74], [.52, .16, .62], [.96, .34, .56], [.94, .90, .80], [.40, .80, .74]];
const LAMPS = [[1, .72, .34], [1, .42, .52], [.42, 1, .74]];

// Both distances share the shop silhouette, painted fascia and window light.
// The small joinery and spools disappear together at the street's LOD transition.
function shop(b, x, w, z, wool, lod) {
  const edge = [.19,.15,.22], cream = [.99,.85,.59];
  const paint = wool ? [.12,.68,.64] : [.72,.21,.16];
  const half = w * .45;
  const slab = (l, r, low, high, front, colour, back = .02, layer = L.concrete) =>
    b.box(x+l, x+r, low, high, z+back, z+front, layer, colour, { raw: 1, faces: 'lrftb', topSnow: .45 });
  slab(-half, half, -.6, 3.96, .26, edge);
  slab(-half+.12, half-.12, 1.22, 3.18, .31, cream, .26, wool ? L.shops : L.corrugated);
  slab(-half, half, .15, 1.19, .36, paint, .25, L.planks);
  slab(-half-.06, half+.06, 1.12, 1.27, .51, cream, .23);
  slab(-half, half, 3.24, 3.84, .39, paint);
  const reach = wool ? 1.43 : 1.16;
  // A cool soffit over the window, with a darker strip where it meets the wall.
  slab(-half, half, 2.98, 3.12, reach, [.53,.62,.69], .30);
  slab(-half+.12, half-.12, 2.77, 2.98, .34, [.36,.38,.40], .31);
  for (const side of [-half, half-.22]) slab(side, side+.22, .05, 3.05, .72, cream, .27);
  slab(-half, half, 3.12, 3.32, reach, paint, .29);
  slab(-half, half, 2.95, 3.13, reach+.03, paint, reach-.09);
  if (lod) return;
  for (let j = 1; j < 10; j += 2) {
    const a = half * (j / 5 - 1);
    slab(a, a+half*.19, 2.94, 3.14, reach+.05, cream, reach);
  }
  for (const a of [-half+.08, 0, half-.08]) slab(a-.065, a+.065, 1.25, 3.14, .43, edge, .3);
  if (!wool) {
    for (let j = 0; j < 6; j++) slab(-half+.15, half-.15, 1.4+j*.28, 1.45+j*.28, .37, [.32,.45,.61], .31);
    return;
  }
  for (const [a, h, tint] of [[-.68, .61, WOOL[0]], [-.36, .43, WOOL[2]], [.51, .72, WOOL[4]]]) {
    const u = a * half;
    slab(u-.16, u+.16, 1.27, 1.27+h, .53, tint, .33);
    for (const y of [1.27, 1.27+h]) slab(u-.21, u+.21, y, y+.055, .56, cream, .31);
  }
}

// both sides of 16 m of it. z runs back up the hill
export function street(kind, lod) {
  const b = new Builder(), deep = BACK - FRONT;
  for (const { s, i, x, w, h, back, shop: open, wool } of plan(kind)) { // x along the street, z out of the front of the house
    b.push(new THREE.Matrix4().makeRotationY(-s * Math.PI / 2).setPosition(s * FRONT, -.6, -LEN / 2)); const T = DISTRICTS[0][[1, 1, 0, 3][(kind + i) % 4]];
    b.box(x, x + w, -9, .1, -deep, -back, L.masonry, [.62, .58, .54], { faces: 'lrkf' }); house(b, 5000 + kind * 97 + i * 13 + (s > 0 ? 41 : 0), T, 0, x + .06, x + w - .06, -deep, -back, h, lod);
    if (open) shop(b, x + w / 2, w, -back, wool, lod); b.pop(); // there is always a quiet frontage between two of them
  }
  const g = b.geometry(), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, leaning(kind, p.getX(i), p.getY(i), p.getZ(i))); p.needsUpdate = true; g.computeBoundingSphere(); return g;
}

function thread(l, pts, r, col, sides, glow = .85) { // a tube through these points
  const n = pts.length, P = [], N = [], I = [], C = []; let X = V(), was = null; for (let i = 0; i < n; i++) { const T = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); X = was ? was.addScaledVector(T, -was.dot(T)).normalize() : V(T.z, .3, -T.x).cross(T).normalize(); if (!(X.lengthSq() > .1)) X = V(0, 0, 1); was = X.clone(); const Y = V().crossVectors(T, X), k = .86 + .28 * (i % 2); for (let j = 0; j < sides; j++) { const a = j / sides * TAU, d = X.clone().multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a)); P.push(pts[i].x + d.x * r, pts[i].y + d.y * r, pts[i].z + d.z * r); N.push(d.x, d.y, d.z); C.push(col[0] * k, col[1] * k, col[2] * k, glow); if (i < n - 1) { const e = i * sides + j, f = i * sides + (j + 1) % sides; I.push(e, f, e + sides, f, f + sides, e + sides); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); l.push(g);
}
// the same length of the roof
export function tangle(kind, lod) {
  const l = [], r = rng(9100 + kind * 71), thin = lod ? .10 : .055, sides = lod ? 3 : 4, W = FRONT + .7, low = (x, y) => Math.max(y, Math.abs(x) < 7 ? LOWEST : 3.2);
  const each = (n, f) => { for (let i = 0; i < n; i++) { const q = rng(kind * 1009 + n * 37 + i); if (!lod || q() < .62) f(q, i); } };
  // Fold long throws back into this block, including the first and last block of the street.
  // Bury both ends below the shortest eaves, leaving the loops in the middle loose.
  const knots = [], fold = z => -.4 - Math.abs((Math.abs(z) + LEN - .8) % (2 * (LEN - .8)) - (LEN - .8));
  const tie = pts => {
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], u = i / (pts.length - 1), k = smooth(0, .23, Math.min(u, 1 - u));
      p.x = (1 - k) * (2 * u - 1) * W + k * p.x;
      p.y = (1 - k) * Math.min(9.1, p.y) + k * p.y;
      p.z = fold(p.z);
      knots.push(p);
    }
    return pts;
  };
  const nearest = p => knots.reduce((a, b) => p.distanceToSquared(a) < p.distanceToSquared(b) ? a : b);
  each(96, q => { // right across, wall to wall, some a long way up or down the street from where they started
    const a = V(-W, q.range(8.2, 13.8), -q() * LEN), b = V(W, q.range(8.2, 13.8), a.z + (q() - .5) * 26), sag = q.range(.3, 3.4) * (q() < .25 ? 1.6 : 1), n = lod ? 9 : 20, f = q.range(1, 3), m = q() < .3 ? .22 : .06, h = q() * 9, pts = []; for (let i = 0; i <= n; i++) { const u = i / n, x = a.x + (b.x - a.x) * u; pts.push(V(x, low(x, a.y + (b.y - a.y) * u - sag * 4 * u * (1 - u) + m * Math.sin(u * 9 * f + h)), a.z + (b.z - a.z) * u + m * 3 * Math.sin(u * 7 * f + h * 2))); } thread(l, tie(pts), thin * q.range(.7, 1.5), q.pick(WOOL), sides); });
  each(26, q => { // what came out of a can: it goes everywhere on its way over
    const n = Math.round((lod ? 40 : 120) * q.range(.6, 1)), y0 = q.range(7.6, 11.5), z0 = -q() * LEN, dz = (q() - .5) * 18, A = q.range(.3, 1.1), w = [q.range(9, 22), q.range(13, 31), q.range(3, 7)], h = q() * 9, x0 = -W * q.range(.3, 1), x1 = W * q.range(.3, 1), pts = []; for (let i = 0; i <= n; i++) { const u = i / n, x = x0 + (x1 - x0) * u + A * Math.sin(u * w[1] + h); pts.push(V(x, low(x, y0 + .8 * Math.sin(u * w[2] + h) + A * .8 * Math.cos(u * w[0]) - 1.4 * 4 * u * (1 - u) * .5), z0 + dz * u + A * 1.4 * Math.sin(u * w[0] + h * 3))); } thread(l, tie(pts), thin * 1.35, q.pick(WOOL), sides, .95); });
  each(30, q => { // ends left to hang, with a curl in them. Nearer the walls they come right down
    const wall = q() < .6, x = wall ? (q() < .5 ? -1 : 1) * q.range(7.4, FRONT - .4) : q.range(-7, 7), z = -q() * LEN, y0 = q.range(8, 11), y1 = low(x, wall ? q.range(3.2, 7) : q.range(5.2, 7.4)), n = lod ? 7 : 26, R = q.range(.05, .3), w = q.range(3, 11), pts = []; for (let i = 0; i <= n; i++) { const u = i / n, k = R * u; pts.push(V(x + Math.cos(u * w * 3) * k, y0 + (y1 - y0) * u, z + Math.sin(u * w * 3) * k)); } const start = nearest(V(x, y0, fold(z)));
    for (const p of pts) p.z = fold(p.z);
    pts[0] = start;
    thread(l, pts, thin, q.pick(WOOL), sides); });
  // A few as thick as your arm, two strands twisted, for the rest to be thin beside
  each(3, (q, i) => { const a = V(-W, q.range(8.4, 9), -2.5 - i * 5.2), b = V(W, q.range(8.4, 9), a.z + q.range(-3, 3)), sag = q.range(.9, 1.7), col = q.int(0, 9), n = lod ? 16 : 54; for (const s of [0, 1]) { const pts = []; for (let j = 0; j <= n; j++) { const u = j / n, w = u * 46 + s * Math.PI, x = a.x + (b.x - a.x) * u; pts.push(V(x, low(x, a.y + (b.y - a.y) * u - sag * 4 * u * (1 - u)) + .11 * Math.sin(w), a.z + (b.z - a.z) * u + .11 * Math.cos(w))); } thread(l, tie(pts), .125, WOOL[(col + s * 4) % 10], lod ? 3 : 6); } });
  // A three-strand plait pulled down into scallops. Its pom-poms mark the
  // low points. Use the same anchors for both distances so it never jumps.
  const braid = (u, phase) => {
    const a = TAU * 6 * u + phase;
    return V((2*u-1)*W, 8.4 - 2.15*Math.sin(2*Math.PI*u)**2 + .15*Math.sin(a),
      -4 - kind*2 + .16*Math.sin(2*a));
  };
  for (let j=0; j<3; j++) {
    const steps = lod ? 32 : 96;
    thread(l, Array.from({length: steps+1}, (_,i) => braid(i/steps, TAU*j/3)),
      .116, WOOL[(kind*2+j*3)%WOOL.length], sides);
  }
  for (const u of [.25,.75]) {
    const p = braid(u,0);
    thread(l,[p,p.clone().add(V(0,-.47,0))],.044,WOOL[8],sides);
    for (let j=0;j<6;j++) {
      const a = TAU*j/6;
      const q = p.clone().add(V(.26*Math.cos(a),-.48+.26*Math.sin(a),0));
      l.push(paint(new THREE.IcosahedronGeometry(.19,lod ? 0 : 1),WOOL[(kind+7)%10],.86,new THREE.Matrix4().setPosition(q)));
    }
    l.push(paint(new THREE.IcosahedronGeometry(.215,1),LAMPS[kind%3],2.2,
      new THREE.Matrix4().setPosition(p.clone().add(V(0,-.48,.07)))));
  }
  each(14, (q, i) => { const x = q.range(-8, 8), y = q.range(6.8, 9.4); l.push(paint(new THREE.IcosahedronGeometry(.14, lod ? 0 : 1), LAMPS[i % 3], 3.6, new THREE.Matrix4().setPosition(nearest(V(x, y, -q() * LEN))))); }); // and a few lamps lost in it
  for (const g of l) for (const n in g.attributes) if (!['position', 'normal', 'color'].includes(n)) g.deleteAttribute(n); return merge(l);
}

function* lay(n) { const l = []; for (const f of [threads, runners]) l.push(yield* f(n, seed, centre, base, height)); return l; }
const NEAR = 62, CLOSE = 36; // how far off the houses and the roof are drawn in full, and what has been put up on them
export class Yarn {
  constructor(scene) {
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); const city = cityMaterial(false, true), wool = solidMaterial({ out: true, double: true, cap: .12 }), inst = (g, m) => { const o = new THREE.InstancedMesh(g, m, YARN / LEN); o.frustumCulled = false; o.count = 0; this.group.add(o); return o; }; wool.uniforms.uClear = { value: 0 }; const worn = solidMaterial({ out: true, double: true, cap: .47 }); worn.uniforms.uClear = { value: 0 };
    this.loose = new Loose(scene, solidMaterial({ out: true, double: true, cap: .30 }), GOODS); this.glow = new Glow(this.group, 70); this.lamps = Array.from({ length: KINDS }, (_, k) => lanterns(k));
    this.make = function* () { this.houses = []; this.wool = []; this.dress = []; for (let k = 0; k < KINDS; k++) { this.houses.push([0, 1].map(l => inst(street(k, l ? 2 : 0), city))); yield; this.wool.push([0, 1].map(l => inst(tangle(k, l), wool))); yield; this.dress.push([0, 1].map(l => inst(dressing(k, l), wool))); yield; } this.gate = [0, 1].map(l => inst(gateway(l), wool)); this.laid = inst(GOODS.ball0.thread(), wool); this.long = inst(GOODS.ball0.thread(), worn); yield; this.all = [...this.houses.flat(), ...this.wool.flat(), ...this.dress.flat(), ...this.gate, this.laid, this.long];
      this.routes = {};
      for (const [kind, batches] of Object.entries(concourses)) {
        const material = solidMaterial({ out: true, double: true, concourse: kind });
        this.routes[kind] = [];
        for (const [make, at] of batches) {
          const mesh = inst(make(), material);
          this.routes[kind].push({ mesh, at });
          this.all.push(mesh);
          yield;
        }
      }
     }.bind(this); this.m = new THREE.Matrix4();
  }
  async build(wait) { for (const _ of this.make()) await wait(); }
  update(S, off, eye) {
    const n = streetAt((Math.floor((S.t - 2560) / ZONE) + 1) * ZONE + 2100); /* the next, or the one you are just out of */ this.now = n; this.group.visible = !!n && n.from - S.t < 1300 && (n.kind === 'yarn' || !!this.routes[n.kind]); /* the others are in annex.js */ if (!this.group.visible) return; for (const m of this.all) m.count = 0; this.glow.mesh.count = 0; const T = U.uTime.value, et = -eye.z - off.z, e = this.m.elements;
    for (let i = 0; i < YARN / LEN; i++) { const a = n.from + i * LEN, b = a + LEN, x = centre(a), y = base(a), k = (i * 3 + n.n + (i >> 2)) % KINDS, d = Math.abs(a + LEN / 2 - et), mix = 1 - smooth(NEAR - 8, NEAR + 8, d), put = (m, lo, hi, lift, sway) => { e[0] = 1; e[1] = e[2] = 0; e[3] = lo; e[4] = sway; e[5] = 1 + lift; e[6] = 0; e[7] = hi; e[8] = -(centre(b) - x) / LEN; e[9] = -(base(b) - y) / LEN; e[10] = 1; e[11] = i; e[12] = x - off.x - 11 * sway; e[13] = y - off.y - 11 * lift; e[14] = -a - off.z; e[15] = 1; m.setMatrixAt(m.count++, this.m); };
      if (this.routes[n.kind]) {
        for (const batch of this.routes[n.kind]) if (batch.at(i)) put(batch.mesh, 0, 1480, 0, 0);
        continue;
      }
      const lift = .035 * Math.sin(T * .9 + i * 1.7) + .02 * Math.sin(T * 2.1 + i), sway = .02 * Math.sin(T * .7 + i * 1.1); // it breathes
      if (mix > 0) put(this.houses[k][0], 0, mix >= 1 ? 1.01 : mix, 0, 0); if (mix < 1) put(this.houses[k][1], mix, 1.01, 0, 0); if (d < NEAR + 14) put(this.wool[k][0], 0, NEAR, lift, sway); if (d > NEAR * .8 - 14) put(this.wool[k][1], NEAR, 1480, lift, sway);
      const past = b < et - 12; /* behind you */ if (d < CLOSE + 14 && !past) put(this.dress[k][0], 0, CLOSE, 0, 0); if (d > CLOSE * .8 - 14 || past) put(this.dress[k][1], past ? 0 : CLOSE, 520, 0, 0); if (!i || i === YARN / LEN - 1) { const at = i ? LEN - 1.2 : .6, m = this.gate; for (const q of [0, 1]) { put(m[q], q ? 110 : 0, q ? 1480 : 110, 0, 0); this.m.elements[12] -= (centre(b) - x) / LEN * -at; this.m.elements[13] += (base(b) - y) / LEN * at; this.m.elements[14] -= at; m[q].setMatrixAt(m[q].count - 1, this.m); } }
      if (d < 120) for (const [X, Y, Z, q] of this.lamps[k]) { const u = -Z / LEN; this.glow.add(ROUND, x + (centre(b) - x) * u + X - off.x, y + (base(b) - y) * u + Y - off.y, -a + Z - off.z, 1.5, 1.4, 120, q % 3 === 2 ? [1, .42, .50] : [1, .62, .28], .30 + .25 * U.uNight.value); } }
    if (n.kind === 'yarn' && this.lain === `${seed} ${n.n}`) { const e = this.m.identity().elements; e[3] = 0; e[7] = 300; e[12] = centre(n.from) - off.x; e[13] = base(n.from) - off.y; e[14] = -n.from - off.z; for (const o of [this.laid, this.long]) o.setMatrixAt(o.count++, this.m); } this.glow.done();
    for (const m of this.all) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
  // what is loose in the street, and the threads on the snow there, which are laid while you are still a long way off
  // What hangs on the houses, and what lies flat, has next to no shadow of its own under that roof, and would be drawn up to three times more
  shade(on) { if (!this.dress) return; for (const o of [...this.dress.flat(), this.laid, this.long]) o.visible = !on; }
  move(dt, S, off) {
    const n = this.now?.kind === 'yarn' && this.now, key = n && `${seed} ${n.n}`; if (n && n.from - S.t < 1300 && this.lain !== key) { if (this.laying !== key) { this.laying = key; this.go = lay(n); } const end = performance.now() + (n.from - S.t < 200 ? 6 : .8); let r; while (!(r = this.go.next()).done && performance.now() < end); if (r.done) { [this.laid, this.long].forEach((o, i) => { o.geometry.dispose(); o.geometry = r.value[i]; }); this.lain = key; } }
    const here = n && S.t > n.from - 320 && S.t < n.to + 90; this.loose.set(here ? this.site?.key === key ? this.site : this.site = { key, list: wares(n, seed, centre, height), floor: height, walls: (c, v, r) => { if (c[2] < n.from || c[2] > n.to) return; const d = c[0] - centre(c[2]), lim = FRONT - r; if (Math.abs(d) > lim) { c[0] -= d - Math.sign(d) * lim; if (v[0] * d > 0) v[0] *= -.5; } } } : null); this.loose.update(dt, S, off);
  }
  warm(on) { this.loose.warm(on); this.group.visible = on; for (const m of this.all) { m.count = on ? 1 : 0; m.visible = on; if (on) { m.instanceMatrix.array[3] = 0; m.instanceMatrix.array[7] = 1e5; } } }
}
