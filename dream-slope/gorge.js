// What there is in the gorge, and what shows you the way in. Where it goes and what shape it is are in byways.js; the rock along its walls is the
// hill's own (terrain.js). A way in under a bridge of rock, more bridges overhead with ice hanging off them, frozen falls down the
// walls, ice that grew in the dark and gives some of the light back, a long bar of it to slide along, and a curtain of it to ride out through
import * as THREE from './three.module.min.js';
import { merge, paint, rng, noise, smooth, clamp, hash2 } from './util.js';
import { height, hill, centre, railTop, seed } from './path.js';
import { gorgeAt, byway, wayX, wayTurn, within, slab, foot, GATE, ICE, BRIDGES, FALLS, MOUTH } from './byways.js';
import { U, solidMaterial } from './shaders.js';
import { post_, arrow, beam } from './coaches.js';
import { box } from './train.js';
import { Glow, ROUND, LOW } from './haze.js';

const PI = Math.PI, M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
const DEEP = [.10, .40, .52], PALE = [.74, .90, .95], TINT = [[.34, .86, 1], [1, .46, .74], [.66, .52, 1]];
const mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const made = (P, C, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals(); return g; };
const facets = g => { const o = g.toNonIndexed(); o.computeVertexNormals(); o.setIndex([...Array(o.attributes.position.count).keys()]); return o; };

// A frozen fall, 10 m wide and 20 tall, its foot at 0 and facing +z: columns of ice that ran together, thick where it was running and ragged at the top
export function fall(n) {
  const r = rng(n * 71 + 5), W = 10, H = 20, nx = 44, ny = 30, P = [], C = [], I = [], solid = [], cols = Array.from({ length: 15 }, (_, i) => ({ x: (i + .5) / 15 * W - W / 2 + r.range(-.3, .3), w: r.range(.42, .95), out: r.range(.1, 1), from: r.range(.55, 1.04), to: r() < .3 ? r.range(.05, .28) : -1 }));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, x = (u - .5) * W, y = v * H, edge = smooth(0, .16, u) * smooth(1, .84, u); let z = -1.2, near = 0;
    for (const c of cols) { const long = smooth(c.from + .03, c.from - .09, v) * smooth(c.to - .04, c.to + .10, v), w = c.w * (.72 + .5 * (1 - v) + .16 * noise(y * .55 + c.x * 7, n)) * long, d = Math.abs(x - c.x - .18 * noise(y * .3, c.x)) / Math.max(.02, w); if (d < 1) { const q = Math.sqrt(1 - d * d), e = c.out * 1.1 + w * q * 1.15; if (e > z) { z = e; near = q; } } }
    const pool = Math.exp(-y / 1.7); z += pool * (1.9 + .7 * noise(x * .9, n + 3)) * edge; z -= (1 - edge) * 1.6; z += .10 * noise(x * 3.1, y * 1.7 + n);
    P.push(x, y - .6, z); solid.push(near > 0 || pool > .12); const k = clamp(.18 + near * .55 + pool * .5 + .2 * noise(x * 1.3, y * .4 + n * 9)); C.push(...mixc(DEEP, PALE, k), .10 + .25 * pool); if (i < nx && j < ny) { I.push(j * (nx + 1) + i); } }
  const T = []; for (const o of I) if ([o, o + 1, o + nx + 1, o + nx + 2].filter(q => solid[q]).length > 1) T.push(o, o + 1, o + nx + 2, o, o + nx + 2, o + nx + 1);
  return made(P, C, T);
}
// what hangs under something: 12 m of icicles along x, their roots at 0
export function fringe(n) { const r = rng(n * 37 + 9), l = []; for (let i = 0; i < 30; i++) { const h = .7 + 4.2 * r() ** 2.4, w = .10 + h * .055, g = new THREE.ConeGeometry(w, h, 6, 3, true); g.rotateX(PI); const p = g.attributes.position; for (let q = 0; q < p.count; q++) { const y = p.getY(q), k = 1 + .22 * Math.sin(y * 5 + i); p.setX(q, p.getX(q) * k); p.setZ(q, p.getZ(q) * k); } g.computeVertexNormals(); g.translate(r.range(-6, 6), -h / 2 + .25, r.range(-1.3, 1.3)); l.push(paint(g, mixc(DEEP, PALE, r.range(.35, .95)), .1)); } return merge(l); }
// a bridge of rock from one wall to the other, 2 wide across x and 1 m through for every m it is stretched: its underside an arch, its top a path nobody uses
export function bridge(n) {
  const nx = 34, ring = 12, P = [], C = [], I = []; for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, a = Math.abs(u), top = 1.6 + 1.1 * noise(u * 3 + n * 5, n) + 1.2 * a * a , low = -2.1 - 1.3 * noise(u * 4.1, n * 3 + 1) - 10 * a ** 5 - 2.4 * a * a, wide = 2.5 + 1.0 * noise(u * 2.3, n + 20) + 2.6 * a ** 3;
    for (let j = 0; j < ring; j++) { const q = j / ring * PI * 2, c = Math.cos(q), s = Math.sin(q), sq = 1 / Math.max(Math.abs(c), Math.abs(s)) ** .72, rough = 1 + .22 * noise(u * 13 + n, j * 1.7) + .12 * noise(u * 29, j * 3.1 + n), y = s > 0 ? s * sq * top : -s * sq * low; P.push(u * 30 + .8 * noise(j * 2.1, u * 9), (s > 0 ? y : y * rough), c * sq * wide * rough); const o = clamp(.86 + .14 * s - (s < -.2 ? .22 : 0), .4, 1); C.push(o * .96, o, o, .95); if (i < nx) { const e = i * ring + j, f = i * ring + (j + 1) % ring; I.push(e, f, e + ring, f, f + ring, e + ring); } } }
  return facets(made(P, C, I));
}
// the way in: an arch that stands on its own two feet, 13 m high inside and 17 wide, its feet at 0
export function gate() {
  const nx = 40, ring = 11, P = [], C = [], I = []; for (let i = 0; i <= nx; i++) { const a = -.22 + i / nx * (PI + .44), c = Math.cos(a), s = Math.sin(a), x = c * 11.6 + .6 * noise(i * .31, 4), y = (s < 0 ? s * 14 : s ** .82 * 14.2) + .5 * noise(i * .27, 8), fat = 2.0 + 1.5 * (1 - Math.max(0, s)) ** 1.4 + .55 * noise(i * .45, 2);
    for (let j = 0; j < ring; j++) { const q = j / ring * PI * 2, u = Math.cos(q), v = Math.sin(q), k = fat / Math.max(Math.abs(u), Math.abs(v)) ** .55 * (1 + .20 * noise(i * .8, j * 1.9) + .12 * noise(i * 1.9, j * 3.3)); P.push(x + c * u * k, y + s * u * k * .9, v * k * 1.05); const o = clamp(.84 + .16 * u * s, .5, 1); C.push(o * .96, o, o, .95); if (i < nx) { const e = i * ring + j, f = i * ring + (j + 1) % ring; I.push(e, f, e + ring, f, f + ring, e + ring); } } }
  return facets(made(P, C, I));
}
// ice that grew: a handful of six-sided spikes leaning out from one root, up to 3 m tall, lit from inside
export function spikes(n) { const r = rng(n * 53 + 11), l = []; for (let i = 0; i < 9; i++) { const h = i ? r.range(.7, 2.2) : 3, w = .16 + h * .10, a = r() * 6.28, lean = i ? r.range(.2, .85) : .08, m = M4(Math.cos(a) * .35 * (i > 0), 0, Math.sin(a) * .35 * (i > 0)).multiply(M4(0, 0, 0, 0, -a, 0)).multiply(M4(0, 0, 0, 0, 0, -lean)); for (const [g, y] of [[new THREE.CylinderGeometry(w, w * .82, h * .78, 6, 1, true), h * .39 - .2], [new THREE.ConeGeometry(w, h * .26, 6, 1, true), h * .91 - .2]]) { const f = facets(g.translate(0, y, 0).applyMatrix4(m)), p = f.attributes.position, c = []; f.deleteAttribute('uv'); for (let q = 0; q < p.count; q++) { const k = clamp(p.getY(q) / 2.6); c.push(...mixc(TINT[n % 3], [1, 1, 1], .08 + .42 * k), 1.18 + .55 * k); } f.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); l.push(f); } } return merge(l); }
// 4 m of the bar of ice, z along it, its top at 0: round on top, flared at the foot, with a seam of light in it
export function bar() { const P = [], C = [], I = [], R = [[-.95, -1.5], [-.52, -.85], [-.33, -.30], [-.27, -.09], [-.15, 0], [.15, 0], [.27, -.09], [.33, -.30], [.52, -.85], [.95, -1.5]], n = 5; for (let i = 0; i <= n; i++) for (const [j, [x, y]] of R.entries()) { const e = y < -.2 ? .10 * noise(j * 3, i * 2.2 % (n * 2.2)) : 0; P.push(x + e, y, 2.02 - i / n * 4.04); const top = y > -.15; C.push(...(top ? [.92, .99, 1] : mixc(PALE, DEEP, -y / 1.5)), top ? 1.5 : .12); if (i < n && j < R.length - 1) { const o = i * R.length + j; I.push(o, o + 1, o + R.length + 1, o, o + R.length + 1, o + R.length); } } const g = made(P, C, I); return g; }
// a string of lamps to hang across the way in, 20 m from end to end and 2.6 down in the middle
export function lamps() { const l = [], at = i => { const u = i / 18 * 2 - 1; return [u * 10, -2.6 * (1 - u * u), 0]; }, cord = [.05, .05, .06]; for (let i = 0; i <= 18; i++) { const p = at(i); if (i < 18) beam(l, p, at(i + 1), .05, .05, cord); const g = new THREE.SphereGeometry(.26, 10, 8); g.translate(p[0], p[1] - .32, 0); l.push(paint(g, [[1, .74, .34], [.40, .90, 1], [1, .50, .74]][i % 3], 3.4)); } return merge(l); }
// the board at the turning: two walls of rock with the way between them, and an arrow. way: 1 if it is off to the right
export function sign(way) {
  const l = [], W = [.94, .95, .92], tri = (a, b, c, col, k, z) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, z, ...b, z, ...c, z], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2]); l.push(paint(g, col, k)); };
  for (const s of [-1, 1]) l.push(box(.16, 5.2, .16, s * 1.9, 1.6, -.06, [.34, .20, .11], .8)); l.push(box(5.0, 2.5, .10, 0, 3.55, 0, W, 1.25), box(4.8, 2.3, .03, 0, 3.55, .05, [.03, .13, .30], 1.1), box(5.6, .14, .5, 0, 4.95, 0, [.72, .11, .07], .5));
  const o = -way * 1.1; tri([o - 1.15, 2.6], [o - .28, 2.6], [o - 1.15, 4.5], W, 1.7, .08); tri([o + .28, 2.6], [o + 1.15, 2.6], [o + 1.15, 4.3], W, 1.7, .08); tri([o - .22, 2.6], [o + .22, 2.6], [o + .04, 3.9], TINT[0], 2.6, .085);
  const x = way * 1.15; l.push(box(1.35, .30, .03, x - way * .25, 3.55, .075, [1, .74, .30], 2.4)); for (const s of [-1, 1]) { const g = paint(new THREE.BoxGeometry(1.05, .30, .03), [1, .74, .30], 2.4); g.applyMatrix4(M4(x + way * .36, 3.55 + s * .30, .078, 0, 0, -way * s * .82)); l.push(g); } return merge(l);
}

// where it all stands, the same every time: [which, x, y, t, turn, stretched across, up, through]
export function dressed(g) {
  const l = [], at = q => g.from + q, face = (q, s) => -wayTurn(at(q)) - s * PI / 2, h = (i, j) => hash2(g.n * 97 + i + seed * 101, 700 + j), floor = q => hill(wayX(at(q)), at(q));
  const wall = (q, s, far = 0) => { const t = at(q), turn = wayTurn(t), u = s * (foot(t, s) + far); return [wayX(t) + u * Math.cos(turn), t - u * Math.sin(turn)]; };
  // over the way in: you go under it with the run still beside you
  { const t = at(GATE), x = wayX(t); l.push(['gate', x, floor(GATE), t, -wayTurn(t), 1, 1, 1.15]); for (const s of [-1, 1]) for (const e of [-6, 0, 6]) l.push(['spikes' + (s > 0 ? 0 : 1), x + s * (10.5 + Math.abs(e) * .1), height(x + s * 10.5, t + e) - .1, t + e, h(e + 9, s), .55 + .3 * h(e + 9, 3 + s), .6 + .3 * h(e + 9, 5 + s), .6]); l.push(['fringe0', x, floor(GATE) + 12.1, t, -wayTurn(t), .62, .5, 1], ['lamps', x, floor(GATE) + 9.4, t - 3.9, -wayTurn(t), .96, 1, 1]); }
  for (const [i, q] of BRIDGES.entries()) { const t = at(q), y = floor(q) + 21 + 4 * h(i, 1); l.push(['bridge' + i % 2, wayX(t), y, t, -wayTurn(t) + (h(i, 2) - .5) * .5, 1, 1.5, 1.5 + .7 * h(i, 3)]); for (const s of [-1, 0, 1]) l.push(['fringe' + (i + s + 2) % 2, wayX(t) + s * 11.5, y - 3.9 - 1.0 * Math.abs(s), t + (h(i, 4 + s) - .5) * 3, -wayTurn(t), 1, 1 + .8 * h(i, 7 + s), 1]); }
  // one great fall down the outer wall, and smaller ones wherever water found a way
  const put = (q, s, sx, sy, n) => { const [x, t] = wall(q, s, .9); l.push(['fall' + n % 3, x, height(wayX(t) + s * 17.6, t) - .4, t, face(q, s), sx, sy, 1.15]); };
  for (let q = FALLS[0], i = 0; q <= FALLS[1]; q += 8.6, i++) put(q, g.sg, 1, 1.12 + .16 * h(i, 20), i + (h(i, 21) * 3 | 0));
  for (let i = 0; i < 14; i++) { const q = 190 + i * 46 + 24 * h(i, 22), s = h(i, 23) < .5 ? -1 : 1; if (s === g.sg && q > FALLS[0] - 14 && q < FALLS[1] + 14 || q > MOUTH - 20 || byway(at(q)).open < .8) continue; put(q, s, .6 + .5 * h(i, 24), .7 + .4 * h(i, 25), i); }
  // in the dark between the bridges
  for (let i = 0; i < 52; i++) { const q = 180 + i * 11.4 + 6 * h(i, 30), s = i % 2 ? 1 : -1, t = at(q), u = s * (15.2 + 2.6 * h(i, 31)), x = wayX(t) + u, k = .45 + .75 * h(i, 32) ** 2; if (h(i, 33) < .28 || byway(t).open < .7) continue; l.push(['spikes' + [0, 0, 2, 1][Math.floor(h(Math.floor(i / 6), 34) * 4)], x, height(x, t) - .12, t, h(i, 35) * 6.28, k, k, k]); }
  // and out through the last of it: a curtain with a gap in the middle
  { const t = at(MOUTH), y = floor(MOUTH); l.push(['bridge1', wayX(t), y + 17, t, -wayTurn(t), .92, 1, 1.5]); for (const s of [-1, 1]) for (const [i, u] of [11.2, 18.5].entries()) { const x = wayX(t) + s * u; l.push(['fall' + (i + (s > 0 ? 1 : 0)) % 3, x, Math.min(height(x, t), y + 5) - .6, t + .5 * i, -wayTurn(t), .84, .86, 1.3]); } l.push(['fringe1', wayX(t), y + 13.9, t, -wayTurn(t), 1.05, 1.1, 1.4]); }
  for (let t = at(ICE.from) + 2; t < at(ICE.to); t += 4) { const r = slab(t); l.push(['bar', centre(t) + r.off, railTop(t, r), t, -wayTurn(t), 1, 1, 1, Math.atan((railTop(t + 1, r) - railTop(t - 1, r)) / 2)]); }
  // posts up both sides of the way over to it, dye on the snow, and the board before you get there
  for (let q = 44; q <= 190; q += 16) for (const s of [-1, 1]) { const t = at(q), x = wayX(t) + s * (q > 150 ? 7.6 : 6.4); if (Math.abs(x - centre(t)) > 7.4) l.push(['post', x, height(x, t) - .1, t, s > 0 ? PI : 0, 1, 1, 1]); }
  for (const q of [34, 52, 70, 88, 106, 124]) { const t = at(q), x = wayX(t); l.push(['arrow', x, height(x, t) + .2, t, -wayTurn(t), 1, 1, 1, Math.atan((height(wayX(t + 1.5), t + 1.5) - height(wayX(t - 1.5), t - 1.5)) / 3)]); }
  { const t = at(-26), x = centre(t) + g.sg * 9.4; l.push([g.sg > 0 ? 'signR' : 'signL', x, height(x, t) - .2, t, -g.sg * .2, 1, 1, 1]); } return l;
}
// where light comes down into it, for beams.js: [x, t, how big]
export function shafts(g) { const l = []; for (const [i, q] of [60, 150, 205, 278, 372, 420, 486, 540, 600, 636, 735, 812].entries()) { const t = g.from + q, h = j => hash2(g.n * 31 + i + seed * 101, 760 + j); l.push({ t, x: wayX(t) + (h(0) - .5) * 15, y: 0, r: 4.5 + 5 * h(1), spin: h(2) * 6.28, k: .80 + .3 * h(3), own: 1, n: g.n * 100 + i + 7 }); } for (const o of l) o.y = height(o.x, o.t); return l; }

const SEE = { gate: 1200, bridge0: 1200, lamps: 900, bridge1: 1200, fall0: 620, fall1: 620, fall2: 620, fringe0: 420, fringe1: 420, spikes0: 330, spikes1: 330, spikes2: 330, bar: 420, post: 690, arrow: 420, signL: 900, signR: 900 };
export class Gorge {
  constructor(scene) {
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.m = new THREE.Matrix4(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.now = null; this.list = []; this.shafts = [];
    const solid = solidMaterial({ cap: .9 }), ice = solidMaterial({ cap: .45 }), stone = solidMaterial({ out: true, cap: 1, crag: true }), inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; };
    this.sets = { gate: inst(gate(), stone, 1), bridge0: inst(bridge(1), stone, 4), bridge1: inst(bridge(2), stone, 4), fringe0: inst(fringe(1), ice, 12), fringe1: inst(fringe(2), ice, 12), bar: inst(bar(), ice, 16), lamps: inst(lamps(), solid, 2), post: inst(post_(), solid, 24), arrow: inst(arrow(), ice, 8), signL: inst(sign(-1), solid, 1), signR: inst(sign(1), solid, 1) };
    for (const i of [0, 1, 2]) { this.sets['fall' + i] = inst(fall(i + 1), ice, 14); this.sets['spikes' + i] = inst(spikes(i), ice, 60); } this.glow = new Glow(this.group, 110);
  }
  update(S, off, level = 2) {
    const g = gorgeAt(S.t, 60) || gorgeAt(S.t + 1000) || gorgeAt(S.t + 500); this.group.visible = !!g; if (!g) { this.now = null; this.shafts.length = 0; return; }
    const key = `${seed} ${g.n}`; if (this.key !== key) { this.key = key; this.list = dressed(g); this.shafts = shafts(g); } this.now = g;
    const night = U.uNight.value; for (const k in this.sets) this.sets[k].count = 0; this.glow.mesh.count = 0;
    const r = byway(S.t), by = r && r.g === g && r.q > 190 && r.q < 690 && !within(S.x, S.t); // on the run, with the rock between you and all of it but the tops of the bridges
    for (const [k, x, y, t, turn, a, b, c, tip = 0] of this.list) {
      if (by && !k.startsWith('bridge') && t < g.from + MOUTH - 10) continue;
      const far = SEE[k], d = t - S.t; if (d < -70 || d > far) continue; const o = this.sets[k]; if (o.count >= o.instanceMatrix.count) continue; const X = x - off.x, Y = y - off.y, Z = -t - off.z;
      this.m.compose(this.p.set(X, Y, Z), this.q.setFromEuler(this.e.set(tip, turn, 0, 'YXZ')), this.s.set(a, b, c)); this.m.elements[3] = 0; this.m.elements[7] = far; o.setMatrixAt(o.count++, this.m);
      if (d > 300) continue; if (k === 'post') { if (night > .02) this.glow.add(ROUND, X + Math.cos(turn) * .42, Y + 1.98, Z, 2.3, 2.1, 260, [1, .56, .22], .34 * night); }
      else if (k.startsWith('spikes')) { const q = TINT[+k[6]]; this.glow.add(ROUND, X, Y + 1.1 * b, Z, 3.4 * b + 1, 3.0 * b + 1, 240, q, (.07 + .30 * night) * (level ? 1 : .8)); }
      else if (k.startsWith('fall') && level) this.glow.add(LOW, X + Math.sin(turn) * 4, Y + 1.6, Z + Math.cos(turn) * 4, 8 * a, 2.4, 300, [.62, .88, 1], .07 + .10 * night);
      else if (k === 'lamps') for (let i = -4; i <= 4; i++) this.glow.add(ROUND, X + i * 2.3 * Math.cos(turn), Y - 2.9 + 2.6 * (i / 4) ** 2 * .9, Z - i * 2.3 * Math.sin(turn), 2.2, 2.0, 300, [[1, .74, .34], [.40, .90, 1], [1, .50, .74]][(i + 9) % 3], .10 + .24 * night);
      else if (k.startsWith('sign') && night > .02) this.glow.add(ROUND, X, Y + 3.6, Z, 5.5, 4.2, 260, [.5, .8, 1], .22 * night);
    }
    for (const k in this.sets) { const o = this.sets[k]; o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; } this.glow.done();
  }
  shade(on) { if (on) { this.was = this.glow.mesh.visible; this.glow.mesh.visible = false; } else this.glow.mesh.visible = this.was; } // light in the air has no shadow
  warm(on) { this.group.visible = on; for (const o of [...Object.values(this.sets), this.glow.mesh]) { o.count = on ? 1 : 0; o.visible = on; } }
}
