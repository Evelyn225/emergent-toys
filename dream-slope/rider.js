// Someone on a snowboard, and the scarf that follows them. Bones over distance-field clothes; the feet stay strapped in, and everything above them is
// worked out from what the board is doing. In its own space the nose points along -z and a regular rider faces +x, left foot first.
import * as THREE from './three.module.min.js';
import { mesh, merge, clamp, smooth, damp, noise, lerp } from './util.js';
import { GRABS } from './tricks.js';
import { solidMaterial, jointDepthMaterial } from './shaders.js';
import { bootParts } from './people.js';
import { grade } from './path.js';
import { lay } from './glide.js';
import { ARMS, armRest } from './coat.js';
import { DUSK, AHEAD, OUTFITS as WARDROBE, Swing, clear, charmParts } from './wardrobe.js';
import { Piece } from './clothes.js';
import { TH, SH, HIP, fold, along, limb } from './legs.js';

const PI = Math.PI, PELVIS = 0, CHEST = 1, HEAD = 2, ARM = 3, HAND = 7, LEG = 9, BOARD = 13, SCARF = 14, KNOTS = 5, LINK = .175, CHARM = 19, TAIL2 = 21; // arms and legs: upper then lower, left (front) then right
const UA = .285, FA = .255, SHOULDER = [-.014, .398, .186], FOOT = [[-.030, .185, -.275, -.26], [-.030, .185, .275, .12]];
export const OUTFITS = {
  ahead: AHEAD, // the same clothes as the classic, dyed
  you: WARDROBE[0], // and everything else you can put on is in wardrobe.js
};
const KINDS = ['boot0', 'boot1', 'boot2', 'boot3', 'boot4', 'boot5', 'boot6', 'boot7', 'top', 'sun', 'line', 'base', 'side', 'cord', 'main', 'two', 'bead0', 'bead1', 'bead2', 'bead3', 'bead4'];
// Wherever a triangle has two materials on it, cut it along the line between them. The colours then meet in an edge, not a smear
function divide(g, kind) {
  const P = [...g.attributes.position.array], N = [...g.attributes.normal.array], C = [...g.attributes.color.array], I = [], at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], made = new Map(), src = g.index.array;
  const add = (p, n, ao, k) => { const l = Math.hypot(...n) || 1; P.push(...p); N.push(n[0] / l, n[1] / l, n[2] / l); C.push(k, ao, 0, 0); return P.length / 3 - 1; }, mid = (v, i, j, u, w) => Array.from({ length: w }, (_, q) => v[i * w + q] + (v[j * w + q] - v[i * w + q]) * u);
  const cross = (i, j) => { if (i > j) { const c = cross(j, i); return [c[1], c[0]]; } const key = i * 4194304 + j; let e = made.get(key); if (!e) { const a = at(i), b = at(j), k = C[i * 4]; let lo = 0, hi = 1; for (let q = 0; q < 6; q++) { const m = (lo + hi) / 2; if (kind(a.map((v, h) => v + (b[h] - v) * m)) === k) lo = m; else hi = m; } const u = clamp((lo + hi) / 2, .02, .98), p = mid(P, i, j, u, 3), n = mid(N, i, j, u, 3), ao = C[i * 4 + 1] + (C[j * 4 + 1] - C[i * 4 + 1]) * u; made.set(key, e = [add(p, n, ao, k), add(p, n, ao, C[j * 4])]); } return e; };
  for (let t = 0; t < src.length; t += 3) { let v = [src[t], src[t + 1], src[t + 2]]; const k = v.map(i => C[i * 4]); if (k[0] === k[1] && k[1] === k[2]) { I.push(...v); continue; }
    if (k[0] !== k[1] && k[1] !== k[2] && k[0] !== k[2]) { const m = [0, 1, 2].map(j => (at(v[0])[j] + at(v[1])[j] + at(v[2])[j]) / 3), nn = [0, 1, 2].map(j => N[v[0] * 3 + j] + N[v[1] * 3 + j] + N[v[2] * 3 + j]); for (let q = 0; q < 3; q++) { const i = v[q], c = add(m, nn, C[i * 4 + 1], k[q]), n = cross(i, v[(q + 1) % 3])[0], l = cross(i, v[(q + 2) % 3])[0]; I.push(i, n, c, i, c, l); } continue; }
    const o = k[1] === k[2] ? 0 : k[0] === k[2] ? 1 : 2; v = [v[o], v[(o + 1) % 3], v[(o + 2) % 3]]; const p = cross(v[0], v[1]), q = cross(v[0], v[2]); I.push(v[0], p[0], q[0], p[1], v[1], v[2], p[1], v[2], q[1]); }
  const out = new THREE.BufferGeometry(); for (const [n, a, w] of [['position', P, 3], ['normal', N, 3], ['color', C, 4]]) out.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), w)); out.setIndex(I); return out;
}
function piece(f, lo, hi, step, weigh) { // surface, then which bones move each point and what it is made of
  const d = p => { let m = 9; for (const e of f(p)) if (e[0] < m) m = e[0]; return m; }, kind = p => { let k = '', m = 9; for (const e of f(p)) if (e[0] < m) { m = e[0]; k = e[1]; } return KINDS.indexOf(k); };
  const g = divide(mesh(d, lo, hi, step, (p, n) => { let o = 0; for (const [h, w] of [[.012, .8], [.030, .7]]) o += Math.max(0, h - d([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h])) / h * w; return [kind(p), clamp(1.06 - o * .55, .42, 1.06), 0, 0]; }, true), kind);
  const P = g.attributes.position, S = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) S.set([...weigh(P.getX(i), P.getY(i), P.getZ(i)), 0], i * 4); g.setAttribute('skin', new THREE.BufferAttribute(S, 4)); return g;
}
function plank() { // the board: dusk along its length, with a sun at the nose, and the same sun big in the middle of the base
  const len = 1.62, at = s => { const z = (.5 - s) * len, e = Math.abs(z) / (len / 2), a = Math.max(0, e - .74) / .26, w = (.127 + .020 * Math.min(1, e / .74) ** 2) * Math.sqrt(Math.max(0, 1 - a ** 2.4)); return [w, .022 + a * a * .105, z]; }, put = (P, N, C, I) => { const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', P, 3], ['normal', N, 3], ['color', C, 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), w)); g.setIndex(I); return g; };
  const top = ([x, , z]) => { const r = Math.hypot(x, z + .56), l = Math.abs(Math.abs(x) - .096); return KINDS.indexOf(r < .078 ? 'sun' : r > .087 && r < .096 || l < .0045 && r > .096 ? 'line' : 'top'); }, base = ([x, , z]) => KINDS.indexOf(Math.hypot(x, z) < .100 ? 'sun' : Math.hypot(x, z) < .112 ? 'line' : 'base'), out = [];
  for (const up of [1, -1]) { const n = up > 0 ? 170 : 80, m = up > 0 ? 34 : 16, P = [], N = [], C = [], I = [], f = up > 0 ? top : base; for (let i = 0; i <= n; i++) { const s = i / n + .45 * Math.sin(i / n * PI * 2) / (PI * -2), [w, y, z] = at(s), a = at(clamp(s + .01)), q = Math.atan2(a[1] - y, Math.max(1e-4, z - a[2])); for (let j = 0; j <= m; j++) { const p = [(j / m * 2 - 1) * w, y + up * .006, z]; P.push(...p); N.push(0, up * Math.cos(q), up * Math.sin(q)); C.push(f(p), 1, 0, 0); } } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; up > 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } out.push(divide(put(P, N, C, I), f)); }
  { const n = 90, P = [], N = [], C = [], I = []; for (const q of [-1, 1]) { const o = P.length / 3; for (let i = 0; i <= n; i++) { const [w, y, z] = at(.5 - .5 * Math.cos(i / n * PI)); for (const u of [1, -1]) { P.push(q * w, y + u * .006, z); N.push(q, 0, 0); C.push(KINDS.indexOf('side'), 1, 0, 0); } } for (let i = 0; i < n; i++) { const a = o + i * 2; q > 0 ? I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } out.push(put(P, N, C, I)); }
  const g = merge(out); g.setAttribute('skin', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4).map((_, i) => i % 4 < 2 ? BOARD : 0), 4)); return g;
}
// an ordinary geometry, all of one kind and moved by one bone
function stuck(g, kind, bone) { const n = g.attributes.position.count, C = new Float32Array(n * 4), S = new Float32Array(n * 4), out = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { C.set([KINDS.indexOf(kind), 1, 0, 0], i * 4); S.set([bone, bone, 0, 0], i * 4); } for (const k of ['position', 'normal']) out.setAttribute(k, g.attributes[k]); out.setAttribute('color', new THREE.BufferAttribute(C, 4)); out.setAttribute('skin', new THREE.BufferAttribute(S, 4)); out.setIndex(g.index ? g.index : [...Array(n).keys()]); return out; }
// what everybody has: boots strapped down, and a board. Clothes (see looks.js and pieces.js) bring the rest themselves
const bare = () => { const B = piece(p => bootParts(p).map((d, i) => [d, 'boot' + i]), [-.17, -.022, -.10], [.20, .29, .10], .0096, () => [BOARD, BOARD, 0]);
  return merge([plank(), ...[0, 1].map(i => { const b = B.clone(); b.rotateY(-FOOT[i][3]); b.translate(FOOT[i][0] + .018, .042, FOOT[i][2]); return b; })]); };
const kept = {}, only = (name, make) => kept[name] ??= make(); // nothing is cut out until somebody puts it on, and then only the once
export const blank = g => only('board', () => g || bare()); // g: one from somewhere else, which saves making it again
const hex = h => new THREE.Color(h).toArray();
// c: an outfit. o: a board of your own (a picture, see wardrobe.js) and a charm
export function riderGeometry(c, { board, charm } = {}) {
  const plain = !board?.draw && !board?.side && !charm?.what; if (plain && c === OUTFITS.you) return kept.you ??= Object.assign(sewn(c), { shared: true }); // two people wear it
  if (c.dye) { const w = riderGeometry(OUTFITS.you), g = new THREE.BufferGeometry(), C = c.dye(w.attributes.color.array.slice()), own = colors(c, only('board', bare)); C.set(own, C.length - own.length); for (const k in w.attributes) g.setAttribute(k, w.attributes[k]); g.setAttribute('color', new THREE.BufferAttribute(C, 4)); g.setIndex(w.index); g.shared = true; return g; }
  return sewn(c, { board, charm });
}
function sewn(c, { board, charm } = {}) {
  let shape = only('board', bare); if (charm?.what) shape = merge([shape, ...c.charms.flatMap((size, i) => charmParts(charm.what, size).map(([g, k]) => stuck(g, typeof k === 'number' ? 'bead' + k : k, CHARM + i)))]);
  const g = new THREE.BufferGeometry(), n = shape.attributes.position.count; for (const k of ['position', 'normal', 'skin']) g.setAttribute(k, shape.attributes[k]); g.setIndex(shape.index); g.setAttribute('color', new THREE.BufferAttribute(colors(c, shape, board, charm), 4));
  const K = shape.attributes.color, P = shape.attributes.position, uv = new Float32Array(n * 2); if (board?.draw) for (let i = 0; i < n; i++) if (['top', 'sun', 'line', 'base'].includes(KINDS[K.getX(i)])) { uv[i * 2] = .5 + P.getX(i) / .31; uv[i * 2 + 1] = clamp(.5 - P.getZ(i) / 1.62, .001, .999); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); // everything else stays at 0, which is not on the picture
  const own = new Piece(); c.sew(own); return merge([own.geometry(), g]);
}
// what is on the board and hangs from you, in the colours of the outfit
function colors(c, shape, board, charm) {
  const K = shape.attributes.color, P = shape.attributes.position, C = new Float32Array(K.count * 4), [b0, b1, b2] = (c.board || DUSK).map(hex), no = [0, 0, 0];
  const T = { side: [board?.side ? hex(board.side) : [.80, .82, .85], .3], cord: [[.9, .88, .92], .8], main: [charm?.main || no, .12], two: [charm?.two || no, .2], ...Object.fromEntries([0, 1, 2, 3, 4].map(i => ['bead' + i, [charm?.beads?.[i] || no, .12]])), ...c.kit };
  for (let i = 0; i < K.count; i++) { const k = KINDS[K.getX(i)], s = K.getY(i); let q, r; if (k === 'top' || k === 'base') { const z = P.getZ(i), u = clamp(.5 + z / 1.5); q = k === 'top' ? b0.map((v, j) => lerp(v, b1[j], smooth(.30, .95, u))) : b1.map((v, j) => lerp(v, b0[j], .35 * smooth(.4, 1, u))); r = .32; } else if (k === 'sun') { q = b2; r = .32; } else if (k === 'line') { q = [.72, .68, .58]; r = .35; } else [q, r] = T[k];
    C.set([q[0] * s, q[1] * s, q[2] * s, r], i * 4); } return C;
}

// ---- the bones. A joint between a and b that keeps both lengths and folds towards `to`
const V = () => new THREE.Vector3(), a = V(), b = V(), d = V(), X = V(), Y = V(), Z = V(), H = V(), k_ = V(), O = new THREE.Matrix4(), TM = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

const INDY = GRABS.indy; // what a hand does when nobody has said which grab
const REST = [];

// A critically damped reach in board space. Integrating the spring exactly keeps
// the wrists on the same path at 30 and 120 Hz, even through a very quick grab.
function reach(h, target, rate, dt) {
  const e = Math.exp(-rate * dt);
  X.subVectors(h.p, target);
  Y.copy(h.v).addScaledVector(X, rate);
  h.p.copy(target).addScaledVector(X, e).addScaledVector(Y, dt * e);
  h.v.addScaledVector(Y, -rate * dt).multiplyScalar(e);
}

// The hips travel first, the shoulders catch up, then the hands. A change of
// edges unloads the knees briefly. Leaving snow straightens the legs before
// drawing the board back in. Rail contact needs balance even with no steering.
function weight(s, o, dt) {
  const flying = o.air && !o.grind, was = s.flight;
  s.flight = flying ? was + dt : 0;
  if (!flying && was > .08) s.impact = clamp(.2 + (o.hit || 0) + was * .22);
  s.impact *= Math.exp(-6 * dt);
  s.land = damp(s.land, s.impact, 28, dt);
  s.load = damp(s.load, flying || o.grind ? 0 : o.load || 0, 12, dt);
  s.rail = damp(s.rail, o.grind ? 1 : 0, 13, dt);
  s.flip = damp(s.flip, flying ? clamp((o.flipRate || 0) / 6.6, -1, 1) : 0, 10, dt);
  s.pop = damp(s.pop, flying ? 1 - smooth(.06, .22, s.flight) : 0, 26, dt);
  s.press = damp(s.press, s.lean * (1 - s.air) * (1 - s.rail), 7, dt);
  s.transfer = clamp((s.lean - s.press) * 1.6, -1, 1) * (1 - s.air) * (1 - s.rail);
}

const strand = () => Array.from({ length: KNOTS + 1 }, (_, i) => ({ p: new THREE.Vector3(-.1 - i * .02, 1.3 - i * LINK, .1), v: V() }));
export class Rider {
  constructor(outfit) {
    this.outfit = outfit; this.swing = [new Swing(.15), new Swing(.15)]; this.material = solidMaterial({ joints: true, keep: true, sheet: true, wear: true }); this.mesh = new THREE.Mesh(riderGeometry(outfit), this.material); this.mesh.frustumCulled = false; this.bones = this.material.uniforms.uB.value;
    this.depth = jointDepthMaterial(this.material.uniforms.uB); this.still(); }
  // standing as you do before you have moved at all
  still() {
    this.t = 0; this.s = { crouch: .3, lean: 0, skid: 0, air: 0, grab: 0, turn: 0, yaw: 1.2, tuck: 0, fast: 0, limp: 0, sat: 0, flight: 0, impact: 0, land: 0, load: 0, rail: 0, flip: 0, pop: 0, press: 0, transfer: 0, stoop: 0 }; this.tail = strand(); this.h = [0, 1].map(i => ({ p: new THREE.Vector3(.12, 1.05, i ? .5 : -.5), v: V() })); this.last = 0; this.tail2 = this.bow = this.square = this.led = undefined; for (const q of this.swing) { q.from.set(1e9, 0, 0); q.v.set(0, 0, 0); }
  }
  // change what you have on. The clothes, the board and the charm, any of which can stay as they are. shape: all of it, if it has been sewn already
  wear({ outfit = this.outfit, board = this.board, charm = this.charm, shape }) { Object.assign(this, { outfit, board, charm }); const was = this.mesh.geometry, g = shape || riderGeometry(outfit, { board, charm }); this.mesh.geometry = g; if (!was.shared && was !== g) was.dispose(); }
  // you, as a few rounded sticks: chest, hood, head, arms, hips and thighs
  body() { const B = this.bones, L = this.sticks ??= [[CHEST, [-.004, .12, -.055], [-.004, .36, -.075], .150], [CHEST, [-.004, .12, .055], [-.004, .36, .075], .150], [CHEST, [-.095, .405, -.050], [-.095, .405, .050], .100], [HEAD, [.0, .16, 0], [.0, .20, 0], .118], ...[0, 1].flatMap(i => { const R = armRest(i).invert(), at = y => new THREE.Vector3(0, y, 0).applyMatrix4(R).toArray(); return [[ARM + i * 2, at(0), at(-UA), .080], [ARM + i * 2 + 1, at(-UA), at(-UA - FA), .070]]; }), [PELVIS, [-.02, -.09, -.06], [-.02, -.09, .06], .125], ...[0, 1].flatMap(i => { const z = HIP[2] * (i ? 1 : -1); return [[LEG + i * 2, [HIP[0], -.06, z], [HIP[0], HIP[1] - TH, z], .100], [LEG + i * 2 + 1, [HIP[0], HIP[1] - TH, z], [HIP[0], HIP[1] - TH - SH, z], .105]]; }), ...(this.outfit.bag ? [[CHEST, ...this.outfit.bag]] : [])].map(([k, p, q, r]) => ({ k, p, q, r, a: V(), b: V(), soft: k === HEAD || k === CHEST && !this.outfit.tail?.low }));
    for (const c of L) { c.a.set(...c.p).applyMatrix4(B[c.k]); c.b.set(...c.q).applyMatrix4(B[c.k]); } return L; }
  // o: crouch, lean (+ is onto the toes), skid (across the hill on the brakes: 1 on the heels, facing down it, -1 on the toes, facing up it), air 0 or 1, grab, turn (how fast it is spinning), way (where it is going, 0 is along the nose), speed, hit, limp (being thrown about in the snow), sat (sitting in it)
  pose(dt, o, again = false) {
    const s = this.s, D = Math.min(dt, .05); this.t += D; s.crouch = damp(s.crouch, o.crouch, 16, D); s.lean = damp(s.lean, o.lean, 12, D); s.skid = damp(s.skid, o.skid || 0, 14, D); s.air = damp(s.air, o.air && !o.grind ? 1 : 0, o.air && !o.grind ? 7 : 14, D); s.grab = damp(s.grab, o.grab || 0, 11, D); s.stoop = damp(s.stoop, o.stoop || 0, 30, D); s.tuck = damp(s.tuck, o.tuck || 0, 7, D); s.fast = damp(s.fast, smooth(12, 40, o.speed || 0) * (o.air ? .35 : 1) * (1 - Math.abs(o.skid || 0)), 4, D); s.turn = damp(s.turn, clamp((o.turn || 0) / 6, -1, 1), 8, D);
    s.limp = damp(s.limp, o.limp || 0, 16, D); s.sat = damp(s.sat, o.sat || 0, 14, D); weight(s, o, D);
    const { land, load, rail, flip, pop, press, transfer } = s;
    // Compact for the middle of a rotation, open up as it slows. The grip
    // animation takes over once the hand starts moving to the board.
    const rotate = Math.min(1, Math.hypot(s.turn, flip)) * s.air * (1 - s.grab);
    // Sink into a loaded edge and extend through the change of edges.
    const edgeLoad = Math.max(0, press * s.lean) * smooth(6, 25, o.speed || 0)
      * (1 - clamp(Math.abs(s.skid))) * (1 - s.air) * (1 - s.rail);
    const bend = .075 * edgeLoad + .29 * land + .16 * rail + .20 * rotate - .31 * pop - .09 * Math.abs(transfer);
    let look = Math.PI / 2 - (o.way || 0); look = Math.atan2(Math.sin(look), Math.cos(look)); s.yaw = damp(s.yaw, clamp(look + s.turn * .5, -1.45, 1.45), 9, D);
    const hold = this.hold || INDY, bow = this.bow = damp(this.bow ?? .22, (hold.hand ? .22 : -.22) + (hold.at[2] - (hold.hand ? .02 : -.02)) * .6, 14, D); /* which end of the board you fold down to */ const square = this.square = damp(this.square ?? 0, hold.square || 0, 14, D), sat = s.grab * clamp(Math.abs(bow) - .3) * Math.sign(bow); const { lean, air, grab, tuck, fast } = s, skid = Math.max(0, s.skid), tip = Math.max(0, -s.skid), T = this.t, busy = clamp((o.speed || 0) / 30), toe = Math.max(0, lean * (1 - tip)) + tip * .9, heel = Math.max(0, -lean) * (1 - tip), cr = clamp(s.crouch * .86 + bend + toe * .20 + heel * .04 + skid * .12 + grab * .5 + .10 + fast * .10 + tuck * .10 + noise(T * 3.1, 2) * .05 * busy + s.limp * (.42 + .30 * noise(T * 5, 6)) + s.sat * .5, 0, 1.12), B = this.bones;
    // hips: back and down over the heels as the knees fold
    // Spinning, you can't keep your eyes on where you are going: your head would have to whip round once a turn, and take your shoulders with it. You look the way you turn, and hold it
    const led = this.led = damp(this.led ?? 0, smooth(.10, .32, Math.abs(s.turn)) * air, 10, D), yaw = lerp(s.yaw, clamp(s.turn * 1.1, -.95, .95), led), side = clamp(Math.sin(yaw) * 4, -1, 1);
    const carve = press * (1 - tip) * (1 - skid), balance = rail * (Math.sin(T * 4.7) * .35 + lean * .65);
    // Settle onto the tail while loading, lead out of the turn on the front foot.
    const shift = side * (.096 * load - .053 * pop + .042 * land - .042 * Math.abs(carve));
    H.set(-.045 - .140 * cr + .058 * carve - .026 * transfer - .044 * balance + toe * .115 - heel * .015 - skid * .02, .955 - .385 * cr - .015 * air + (this.outfit.frame?.tall || 0) * Math.max(0, 1 - cr) * (1 - grab), -.035 + shift - .05 * Math.sin(yaw) - (.045 * fast + .040 * tuck) * side + noise(T * 2.3, 7) * .012 * busy + sat * .55); /* the faster it goes the more you stand on the front foot */ if (s.sat > .001) H.lerp(k_.set(-.46, .30, -.02), s.sat); const turnIn = yaw * .22 - s.turn * .15 - .16 * carve + .08 * transfer;
    Q.setFromEuler(E.set(noise(T * 1.9, 4) * .03 * busy + .14 * shift + .10 * side * load, turnIn, -.10 - .26 * cr + toe * .16 - skid * .10, 'YXZ')); B[PELVIS].compose(H, Q, ONE);
    // chest: folded forward with the knees, but standing back up against the lean, and turned to face where it is going
    a.set(-.004, .150, 0).applyMatrix4(B[PELVIS]); const fwd = .18 + .64 * cr - toe * .46 + heel * .26 + skid * .26 + grab * .30 - air * .06 + .16 * land + .19 * carve - .11 * balance; Q.setFromEuler(E.set(-(.05 * busy + .13 * fast + .16 * tuck) * Math.sin(yaw) + s.turn * .10 + grab * bow + .16 * flip * (1 - grab) + .16 * transfer - .18 * balance, yaw * .46 * (1 - square * grab) - s.turn * .35 + .22 * carve + .18 * transfer - .12 * load * side, -fwd, 'YXZ')); B[CHEST].compose(a, Q, ONE).multiply(TM.makeTranslation(.004, -.150, 0));
    // head: level, eyes on the way ahead
    b.set(.006, .432 - (this.outfit.frame?.neck || 0), 0).applyMatrix4(B[CHEST]); Q.setFromEuler(E.set(lean * .10 + .18 * flip, yaw * .94 + .24 * transfer + .14 * carve, -.10 - .10 * cr - grab * .25 + air * .02 + .22 * carve - .14 * land, 'YXZ')); B[HEAD].compose(b, Q, ONE);
    // under a rail (stoop.js) there is no room to sit up: down on your heels, and back away from where you are going until you are nearly lying on the wind
    const low = s.stoop; if (low > .001) {
      const w = o.way || 0, u = smooth(0, .3, low), k = low; k_.set(Math.cos(w), 0, Math.sin(w)); // over backwards is round this
      H.set(lerp(H.x, -.16, u), lerp(H.y, lerp(.52, .31, k), u), lerp(H.z, -.02, u)); H.x -= Math.sin(w) * .10 * k; H.z += Math.cos(w) * .10 * k;
      const back = (bone, by, turn, fold) => Q.setFromAxisAngle(k_, by).multiply(Q0.setFromEuler(E.set(0, turn, -fold, 'YXZ'))).slerp(Q0.setFromRotationMatrix(B[bone]), 1 - u); // as far as u from how it was
      back(PELVIS, .35 * k, turnIn, .30); B[PELVIS].compose(H, Q, ONE); a.set(-.004, .150, 0).applyMatrix4(B[PELVIS]);
      back(CHEST, .35 + 1.02 * k, yaw * .62, lerp(.60, .06, k)); B[CHEST].compose(a, Q, ONE).multiply(TM.makeTranslation(.004, -.150, 0));
      b.set(.006, .432 - (this.outfit.frame?.neck || 0), 0).applyMatrix4(B[CHEST]); back(HEAD, .30 + 1.05 * k, yaw * .94, .12); B[HEAD].compose(b, Q, ONE);
    }
    // legs: strapped down at one end
    for (const i of [0, 1]) { const f = FOOT[i], sd_ = i ? 1 : -1; a.set(HIP[0], HIP[1], HIP[2] * sd_).applyMatrix4(B[PELVIS]); b.set(f[0], f[1] - .035, f[2]); k_.set(1, .10, sd_ * (.30 + .10 * cr) - .14 * carve + .09 * transfer); fold(b, a, SH, TH, k_, V2); limb(B, i, a, V2, b, k_); }
    // hands: they want to be somewhere, and get there late
    const kick = (lean - this.last) / Math.max(D, .004); this.last = lean;
    for (const i of [0, 1]) { const q = i ? 1 : -1, h = this.h[i], up = H.y, n = noise(T * 1.7 + i * 9, 3) * .035 * (.4 + busy);
      if (i) d.set(.15 + .13 * cr + heel * .10, up + .02 + .08 * cr - toe * .05 - heel * .10, .35 + .04 * cr); else d.set(.21 + .13 * cr + heel * .10, up + .11 + .08 * cr - heel * .14 - toe * .07, -.42 - .05 * cr); d.lerp(i ? k_.set(-.10, up + .20, .30) : k_.set(.30, up + .16, -.34), tuck * (1 - air) * .85); { const low = smooth(.55, .95, Math.abs(lean)) * (1 - air) * (1 - skid) * (1 - tip); if (low > 0 && (lean > 0 ? !i : i)) d.lerp(k_.set(lean > 0 ? .56 : -.34, .34, q * .34), low * .75); } /* the front hand leads, the back one rides low by the hip */ d.y += n; d.z += n * .5;
      // Lead with the inside glove, use the outside arm to counterbalance.
      const outer = Math.max(0, carve * q);
      d.x -= .18 * outer * carve + .12 * transfer;
      d.y += .28 * outer + .15 * transfer * q;
      d.z += q * (.18 * outer + heel * .06);
      d.lerp(k_.set(.31, up + (i ? -.02 : .08), q * (i ? .40 : .46)), skid * .8);
      d.lerp(k_.set(.10, up + (i ? .04 : .12), q * .52), tip * .8);
      d.lerp(k_.set(.04, up + .04, q * .42 + side * .18), load);
      d.lerp(k_.set(i ? .02 : .22, up + (i ? .36 : .27), q * .54), air * .78);
      d.lerp(k_.set(.24 + .13 * q * s.turn, up + .22 + .10 * flip * q, q * .26 - s.turn * .12), rotate);
      d.lerp(k_.set(.11, up + .52, q * .62 - .16 * side), pop * .78);
      d.lerp(k_.set(.15, up + .04, q * .63), land * .86);
      // Along the rail spread across the board. Sliding sideways, spread
      // along its length instead. Keep the two elbows at different heights.
      const slide = Math.abs(Math.sin(o.way || 0));
      d.lerp(k_.set(.04 - q * .38 * (1 - slide), up + .31 + q * (.23 * balance - .09), q * (.44 + slide * .31)), rail);
      if (i === hold.hand) d.lerp(k_.set(...hold.at), grab);
      else {
        const end = Math.abs(hold.at[2]) > .4, behind = hold.at[0] < 0;
        d.lerp(k_.set(behind ? .35 : -.16, up + (end ? .42 : .69), q * (end ? .78 : .54)), grab);
      }
      if (low > .001) d.y = Math.min(d.y, H.y + lerp(.5, .2, low));
      if (s.limp > .001) d.lerp(k_.set(.16 + .30 * noise(T * 3.3 + i * 5, 8), up + .30 + .34 * noise(T * 3.9 + i * 7, 2), q * (.50 + .16 * noise(T * 3.1 + i * 3, 9))), s.limp); // thrown out wherever the turning takes them
      if (s.sat > .001) d.lerp(k_.set(-.50, .10, q * .40), s.sat * .9); // and then behind you, to push yourself up with
      if (o.hit) d.y -= o.hit * .08 * (1 - grab); /* any further and a hand goes into your thigh */
      h.v.x -= clamp(kick, -6, 6) * .9 * D;
      reach(h, d, 14 + 18 * grab + 6 * pop, D);
      const cut = this.outfit.sew; a.set(...(cut ? [ARMS.at[0], ARMS.at[1], ARMS.at[2] * q] : [SHOULDER[0], SHOULDER[1], SHOULDER[2] * q])).applyMatrix4(B[CHEST]); b.copy(h.p); k_.set(-.55, -.62 + air * .35, q * .62); fold(a, b, UA, FA, k_, V2); X2.copy(k_).negate(); along(B[ARM + i * 2], a, V2, X2); along(B[ARM + i * 2 + 1], V2, b, X2, UA); if (cut) for (const k of [0, 1]) B[ARM + i * 2 + k].multiply(REST[i] ??= armRest(i)); // a sewn sleeve is cut in the chest's space
      d.subVectors(b, V2).normalize().multiplyScalar(.1).add(b); d.y -= .018; d.x += .012; X2.set(.35, -1, -.1 * q).multiplyScalar(1); along(B[HAND + i], b, d, X2); }
    B[BOARD].identity();
    // the scarf: the first knot is at the back of the neck, and the wind and its own weight have the rest
    const long = this.outfit.tail, silk = !!long?.cloth, /* knitted, and not the flat strip of whoever rides ahead */ root = B[long && !long.cloth ? HEAD : CHEST], two = long?.two, solid = this.outfit.sew ? this.body() : null; // what hair and charms can't go through
    for (const side of two ? [-1, 1] : [0]) { const N = side > 0 ? this.tail2 ??= strand() : this.tail, K0 = side > 0 ? TAIL2 : SCARF, w = o.way || 0, wind = Math.min(o.speed || 0, 46) * (o.air ? .8 : 1), n = Math.max(1, Math.ceil(D / .012)), h = D / n, flap = long ? .45 : 1; if (long) b.set(long.at[0], long.at[1], long.at[2] * (side || 1)).applyMatrix4(root); else b.set(-.088, .485, .035).applyMatrix4(B[CHEST]); if (two && !silk) H.set(0, 0, 1).transformDirection(B[HEAD]); /* two bunches keep to their own sides of the head, whichever way they are blown */ if (N[0].p.distanceTo(b) > 1) N.forEach((q, i) => { q.p.copy(b); q.p.y -= i * LINK; q.v.set(0, 0, 0); });
      for (let e = 0; e < n; e++) for (let i = 0; i < N.length; i++) { const q = N[i]; if (!i) { q.p.copy(b); continue; } const u = i / KNOTS, t = this.t - D + e * h + side * .3; d.set(-Math.sin(w), long && !silk ? .02 : .10, Math.cos(w)).multiplyScalar(wind * (silk ? 1 : long ? .85 : 1.15)); if (silk) { d.x += Math.sin(t * 6.7 - i * 1.5 + side * 2) * wind * .50 * u; d.y += Math.sin(t * 5.3 - i * 1.7 + side) * wind * .48 * u - 9.8; } /* cloth goes in long slow waves, that grow on the way to the end */ else { d.x += Math.sin(t * 17 - i * 1.25) * wind * .30 * u * flap; d.y += Math.cos(t * 13 - i * 1.05) * wind * .26 * u * flap - 9.8; } q.v.addScaledVector(d, h).multiplyScalar(Math.exp(-3.4 * h)); X.copy(q.p); q.p.addScaledVector(q.v, h); if (low > .001) q.p.y = Math.min(q.p.y, 1.24 - .62 * low); /* nor does the wind blow it up into the rail */ if (long && !silk && i > 1) q.p.lerp(Y.subVectors(N[i - 1].p, N[i - 2].p).add(N[i - 1].p), .05); /* hair has a will of its own: it bends, it doesn't fold */
        if (solid) clear(q.p, solid, (i < 2 ? lerp(.016, .030, grab) : lerp(.054, .078, grab)) + (long?.low ? .030 * grab : 0), i < 2); d.subVectors(q.p, N[i - 1].p); q.p.copy(N[i - 1].p).addScaledVector(d, LINK / (d.length() || 1)); if (h > 0) q.v.subVectors(q.p, X).divideScalar(h).clampLength(0, 14); }
      for (let i = 0; i < KNOTS; i++) { if (!silk) { if (two) X2.subVectors(N[i].p, N[i + 1].p).cross(H); else X2.set(1, 0, 0).applyQuaternion(Q.setFromAxisAngle(ONEY, yaw * .5 + .35 * Math.sin(this.t * 9 - i))); } else X2.set(-.6, 1, 0).applyQuaternion(Q.setFromAxisAngle(X.subVectors(N[i + 1].p, N[i].p).normalize(), .55 * Math.sin(this.t * 2.9 - i * .8 + side * 2) + side * .25)); /* it lies on the wind, and rolls over on it */ along(B[K0 + i], N[i].p, N[i + 1].p, X2, i * LINK); } }
    // and the charms, one on the zip in front and one on the bag, where you can see it from behind
    if (this.charm?.what) for (const [i, q] of this.swing.entries()) { const w = o.way || 0, wind = Math.min(o.speed || 0, 40) * .16; a.set(...(i ? this.outfit.hang || this.outfit.hook || [-.262, .262, .105] : this.outfit.zip || [.196, .302, 0])).applyMatrix4(B[i && this.outfit.hang ? PELVIS : CHEST]); d.set(-Math.sin(w) * wind + clamp(kick, -6, 6) * -1.6 + noise(this.t * 5 + i * 9, 1) * wind * .5, -9.8 * (o.air ? .35 : 1) + noise(this.t * 7 + i * 9, 5) * wind * .7, Math.cos(w) * wind - s.turn * 5 + noise(this.t * 6 + i * 9, 3) * wind * .6); q.step(D, a, d, solid); X2.set(i ? -1 : 1, 0, 0).transformDirection(B[CHEST]); B[CHARM + i].copy(q.pose(a, X2)); }
    // most of this goes on from where it was a moment ago, so one number that isn't one would never leave, and nothing of you would be drawn. Then you start again
    if (!again && !B.every(m => Number.isFinite(m.elements.reduce((n, v) => n + v, 0)))) { this.still(); this.pose(dt, o, true); }
  }
}
const Q0 = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), ONEY = new THREE.Vector3(0, 1, 0), ONEZ = new THREE.Vector3(0, 0, 1), V2 = V(), X2 = V(), EY = new THREE.Euler(0, 0, 0, 'YXZ');

// ---- how the whole of somebody lies on the hill. The hill tilts them the way they are going, and only then is the board turned round on it:
// backwards or side on it still lies flat. Tilt it by its own nose instead and riding backwards stands you up on the tail, twice the slope out
export function stance(out, { dir, tilt, turn = 0, edge = 0 }) { return out.setFromEuler(EY.set(tilt, -dir, 0)).multiply(Q.setFromAxisAngle(ONEY, turn)).multiply(Q.setFromAxisAngle(ONEZ, edge)); }
// the angle to lie at: the snow's, and the higher you are over it (high, 0 to 1) the more the way you are flying
export const lie = (x, t, dir, high = 0, vy = 0, v = 1) => high ? lerp(grade(x, t, dir, 2.5), clamp(Math.atan2(vy, v) * .5, -.4, .16), high) : lay(x, t, dir);
