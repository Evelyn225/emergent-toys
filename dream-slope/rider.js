// Someone on a snowboard. Fifteen bones over distance-field clothes; the feet stay strapped in, and everything above them is
// worked out from what the board is doing. In its own space the nose points along -z and a regular rider faces +x, left foot first.
import * as THREE from './three.module.min.js';
import { sd, mesh, merge, clamp, smooth, damp, noise, lerp } from './util.js';
import { solidMaterial, jointDepthMaterial } from './shaders.js';
import { bootParts } from './people.js';

const PELVIS = 0, CHEST = 1, HEAD = 2, ARM = 3, HAND = 7, LEG = 9, BOARD = 13; // arms and legs: upper then lower, left (front) then right
const TH = .435, SH = .420, UA = .285, FA = .255, SHOULDER = [-.015, .425, .172], HIP = [.004, -.030, .080], FOOT = [[-.030, .185, -.275, -.26], [-.030, .185, .275, .12]];
export const OUTFITS = {
  ahead: { coat: [.66, .055, .045], yoke: [.40, .03, .035], legs: [.66, .59, .46], pack: [.045, .065, .12], strap: [.03, .035, .05], glove: [.035, .035, .042], helmet: [.03, .36, .42], buff: [.62, .54, .40], lens: [.95, .42, .06], frame: [.80, .80, .78], boot: [.16, .15, .15], trim: [.90, .72, .30], board: ['#1aa0c8', '#0d3f6e', '#f2c14e'] },
  you: { coat: [.72, .46, .07], yoke: [.055, .085, .13], legs: [.185, .162, .128], pack: [.36, .09, .06], strap: [.05, .05, .055], glove: [.150, .095, .22], helmet: [.80, .78, .72], buff: [.10, .24, .27], lens: [.25, .12, .60], frame: [.05, .05, .06], boot: [.56, .50, .40], trim: [.85, .84, .78], board: ['#10182b', '#d8745a', '#d8372f'] },
};
const tri = x => Math.abs(((x % 1) + 1) % 1 - .5) * 2, wrinkle = (a, b, k) => noise(a * 9 + k, b * 17) * .6 + noise(a * 21 - k, b * 34 + a * 9) * .3;
const gauss = (x, w) => Math.exp(-(x * x) / (w * w));

// ---- each piece in the space of the bone it hangs from. Every one returns a list of [distance, what it is made of]
function torso(p) { // 0 is the middle of the hips
  const [x, y, z] = p, az = Math.abs(z), q = [x * 1.34, y, z];
  const puff = .006 * Math.sqrt(1 - tri(y * 8.2 + .2) ** 2 * .98), fold = wrinkle(z + x, y, 3) * (.007 + .010 * gauss(y - .06, .09));
  let c = sd.mix(sd.cap(q, [-.012, -.12, 0], [0, .10, 0], .198, .162), sd.cap(q, [0, .10, 0], [.012, .335, 0], .160, .178), .06);
  c = sd.mix(c, sd.cap([x * 1.12, y, az], [-.010, .405, 0], [-.014, .408, .135], .088, .074), .07); c = Math.max(c, -.128 - y + .010 * Math.cos(z * 14) - .045 * smooth(.08, -.10, x)) - puff * smooth(-.16, -.05, y) - fold;
  const hem = Math.max(Math.abs(c + .004) - .010, Math.abs(y + .112 + .045 * smooth(.08, -.10, x)) - .013) - .002, collar = Math.max(Math.abs(sd.cap([x - .012 - (y - .5) * .14, y, z * .96], [0, .43, 0], [0, .55, 0], .088, .082)) - .011, Math.abs(y - .487) - .052 + (x > 0 ? 0 : -.004)) - .006;
  const hood = Math.max(sd.mix(sd.ell(p, [-.105, .445, 0], [.062, .070, .115]), sd.cap([x, y, az], [-.085, .475, .02], [.01, .468, .088], .034, .022), .03) - wrinkle(z, y * 2, 8) * .010, -sd.ell(p, [-.055, .520, 0], [.060, .060, .075]));
  const pants = sd.ell([x, y, z], [0, -.110, 0], [.108, .125, .160]);
  const zip = Math.max(Math.abs(c) - .005, Math.abs(z) - .008, -x, y - .43) - .001, flap = Math.max(Math.abs(c) - .009, Math.abs(y - .02 + (az - .1) * .25) - .012, Math.abs(az - .092) - .042, -x) - .002;
  const sx = sd.cap([x * 1.12, y, az], [-.010, .405, 0], [-.014, .408, .135], .088, .074), body = Math.min(c, sx), strap = Math.max(Math.abs(body - .002) - .010, Math.abs(az - .100 + (y - .3) * .06) - .021, .10 - y, x < -.10 ? .02 : -1) - .002, belt = Math.max(Math.abs(c - .001) - .008, Math.abs(y - .305) - .009, az - .10, -x) - .001;
  return [[c, y > .285 + .035 * smooth(.02, .16, az) - (x < 0 ? .02 : 0) ? 'yoke' : 'coat'], [hem, 'coat2'], [collar, 'yoke'], [hood, 'yoke'], [pants, 'legs'], [zip, 'trim'], [flap, 'yoke'], [Math.min(strap, belt), 'strap']];
}
function pack(p) { // on the back, and stiff
  const [x, y, z] = p;
  const pk = [x + .192 + (y - .2) * .06, y - .195, z], bag = sd.box(pk, [0, 0, 0], [.050, .172, .112], .042) - wrinkle(z, y, 5) * .005, pocket = sd.box(pk, [-.050, -.062, 0], [.026, .070, .082], .022), lid = sd.box(pk, [-.006, .160, 0], [.060, .024, .117], .021), mat = sd.cap(pk, [-.022, -.198, -.130], [-.022, -.198, .130], .040, .040) + .003 * Math.sin(Math.hypot(pk[0] + .022, pk[1] + .198) * 520);
  return [[Math.min(bag, lid), 'pack'], [pocket, 'pack2'], [mat, 'trim']];
}
function arm(p) { // hangs down -y from the shoulder
  const [x, y, z] = p, el = gauss(y + UA, .085), w = wrinkle(Math.atan2(z, x) * .16, y, 11) * (.006 + .012 * el + .008 * gauss(y + UA + FA - .05, .06)) + .0045 * Math.sqrt(1 - tri(y * 9) ** 2 * .98) * (1 - el);
  let s = sd.mix(sd.cap(p, [0, .005, 0], [0, -UA, 0], .079, .061), sd.cap(p, [0, -UA, 0], [0, -UA - FA + .025, 0], .061, .052), .03); s = Math.max(s, -UA - FA + .010 - y) - w;
  const cuff = Math.max(sd.cap(p, [0, -UA, 0], [0, -UA - FA, 0], .058, .050), Math.abs(y + UA + FA - .020) - .016) - .003;
  return [[s, y > -.060 + x * .3 ? 'yoke' : 'coat'], [cuff, 'yoke']];
}
function hand(p) { // from the wrist, down -y; palm towards +x, thumb towards -z on the front hand
  const [x, y, z] = p, c = .028 * smooth(-.07, -.17, y); const g = Math.max(sd.cap(p, [0, .045, 0], [0, -.015, 0], .056, .043), y - .040), palm = sd.ell(p, [.002, -.052, 0], [.027, .052, .046]); let f = 9;
  for (let i = 0; i < 4; i++) { const fz = -.034 + i * .0225, l = [.150, .162, .154, .134][i]; f = Math.min(f, sd.mix(sd.cap(p, [.002, -.080, fz], [.010, -.115, fz * 1.05], .0142, .0136), sd.cap(p, [.010, -.115, fz * 1.05], [.034, -l, fz], .0136, .0118), .006)); } void c;
  const t = sd.mix(sd.cap(p, [.008, -.030, -.030], [.022, -.066, -.060], .0165, .0150), sd.cap(p, [.022, -.066, -.060], [.036, -.098, -.056], .0150, .0125), .008);
  return [[sd.mix(sd.mix(g, palm, .02), sd.mix(f, t, .008), .012), 'glove'], [Math.max(Math.abs(g - .001) - .004, Math.abs(y - .006) - .009), 'strap']];
}
function leg(p, side) { // hangs down -y from the hip, knee forward (+x)
  const [x, y, z] = p, k = gauss(y + TH, .10), low = gauss(y + TH + SH - .05, .10), a = Math.atan2(z, x), w = wrinkle(a * .15, y, side * 7) * (.007 + .013 * k + .013 * low) + .004 * Math.sin(y * 95 + Math.sin(a * 2 + side) * 1.6) * low;
  let s = sd.mix(sd.cap(p, [0, -.01, 0], [.004, -TH, 0], .096, .080), sd.cap(p, [.004, -TH, 0], [-.010, -TH - SH + .06, 0], .080, .086), .05); s = Math.max(s, -TH - SH - .015 - y + .004 * Math.sin(a * 5)) - w;
  const o = z * side, cargo = sd.box([x, y, o], [.004, -.285, .098], [.062, .070, .014], .012) - w * .5, flap = sd.box([x, y, o], [.004, -.226, .106], [.066, .018, .012], .008), knee = Math.max(Math.abs(s - .001) - .003, sd.ell(p, [.09, -TH, 0], [.05, .085, .060]));
  return [[s, Math.abs(o - .006) < .005 && x < .02 ? 'legs2' : 'legs'], [cargo, 'legs'], [flap, 'legs2'], [knee, 'legs2']];
}
function head(p) { // from the bottom of the neck; the face looks along +x
  const [x, y, z] = p, az = Math.abs(z), C = [.018, .185, 0];
  const skull = sd.mix(sd.ell(p, [.012, .190, 0], [.096, .108, .080]), sd.ell(p, [.040, .125, 0], [.066, .060, .056]), .03), nose = sd.mix(sd.cap(p, [.108, .180, 0], [.124, .148, 0], .009, .014), sd.ell(p, [.09, .16, 0], [.02, .03, .03]), .01);
  const buff = Math.max(sd.mix(sd.mix(sd.cap(p, [-.004, -.02, 0], [.008, .09, 0], .070, .066), sd.ell(p, [.040, .118, 0], [.078, .058, .070]), .03), nose - .006, .014), y - .150 + (x - .06) * .15) - wrinkle(z + x, y * 1.6, 2) * .007;
  const h0 = sd.ell(p, [.004, .206, 0], [.127, .124, .106]), ear = sd.box([x, y, az], [-.004, .142, .090], [.046, .050, .014], .013), brim = Math.max(sd.ell(p, [.030, .222, 0], [.128, .100, .108]), Math.abs(y - .247 + x * .12) - .006, -x + .05) - .002;
  const face = Math.max(sd.ell(p, [.14, .150, 0], [.110, .098, .098]), y - .243), shell = Math.max(Math.min(sd.mix(h0, ear, .02)), -face, .098 - y + (x > 0 ? x * .5 : -x * .10)), groove = .0045 * smooth(.35, .0, tri(az * 21 + .5)) * smooth(.24, .27, y) * smooth(.11, .05, Math.abs(x + .01));
  const band = Math.max(Math.abs(shell - .001) - .0055, Math.abs(y - .196 + x * .04) - .015, x - .075) - .001;
  const lens0 = sd.ell(p, [.052, .190, 0], [.088, .062, .090]), cut = Math.max(Math.abs(y - .192) - .034 + az * az * 1.2 - .008 * smooth(.028, .0, az) * (y < .19 ? -1 : 0), .052 - x, az - .083), lens = Math.max(lens0, cut) - .002, frame = Math.max(lens0 + .004, cut - .008) - .004;
  return [[skull, 'skin'], [nose, 'skin'], [buff, 'buff'], [shell + groove, y > .285 && az < .020 ? 'helmet2' : 'helmet'], [brim, 'helmet2'], [band, 'strap'], [frame, 'frame'], [lens, 'lens']];
}

const KINDS = ['yoke', 'coat', 'coat2', 'legs', 'legs2', 'trim', 'pack', 'pack2', 'strap', 'glove', 'skin', 'buff', 'helmet', 'helmet2', 'frame', 'lens', 'boot0', 'boot1', 'boot2', 'boot3', 'boot4', 'boot5', 'boot6', 'boot7', 'top', 'side'];
function piece(f, lo, hi, step, weigh) { // surface, then which bones move each point and what it is made of
  const d = p => { let m = 9; for (const e of f(p)) if (e[0] < m) m = e[0]; return m; }, g = mesh(d, lo, hi, step, (p, n) => { let k = '', m = 9; for (const e of f(p)) if (e[0] < m) { m = e[0]; k = e[1]; }
    let o = 0; for (const [h, w] of [[.012, .8], [.030, .7]]) o += Math.max(0, h - d([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h])) / h * w; return [KINDS.indexOf(k), clamp(1.06 - o * .55, .42, 1.06), 0, 0]; }, true);
  const P = g.attributes.position, S = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) S.set([...weigh(P.getX(i), P.getY(i), P.getZ(i)), 0], i * 4); g.setAttribute('skin', new THREE.BufferAttribute(S, 4)); return g;
}
const flipZ = g => { const c = g.clone(), P = c.attributes.position, N = c.attributes.normal, I = c.index.array; for (let i = 0; i < P.count; i++) { P.setZ(i, -P.getZ(i)); N.setZ(i, -N.getZ(i)); } for (let i = 0; i < I.length; i += 3) { const a = I[i]; I[i] = I[i + 1]; I[i + 1] = a; } return c; };
const move = (g, by) => { const S = g.attributes.skin; for (let i = 0; i < S.count; i++) { S.setX(i, S.getX(i) + by); S.setY(i, S.getY(i) + by); } return g; };
function plank() { // the board, with its picture worked out again when it is coloured
  const n = 150, m = 30, len = 1.62, P = [], N = [], C = [], I = [], at = s => { const z = (.5 - s) * len, e = Math.abs(z) / (len / 2), a = Math.max(0, e - .74) / .26, w = (.127 + .020 * Math.min(1, e / .74) ** 2) * Math.sqrt(Math.max(0, 1 - a ** 2.4)); return [w, .022 + a * a * .105, z]; };
  for (const up of [1, -1]) { const o = P.length / 3; for (let i = 0; i <= n; i++) { const [w, y, z] = at(.5 - .5 * Math.cos(i / n * Math.PI)), a = at(clamp(.5 - .5 * Math.cos(i / n * Math.PI) + .01)), q = Math.atan2(a[1] - y, Math.max(1e-4, z - a[2])); for (let j = 0; j <= m; j++) { P.push((j / m * 2 - 1) * w, y + (up > 0 ? .006 : -.006), z); N.push(0, up * Math.cos(q), up * Math.sin(q)); C.push(KINDS.indexOf('top'), 1, 0, 0); } } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, b = a + m + 1; up > 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } }
  for (const q of [-1, 1]) { const o = P.length / 3; for (let i = 0; i <= n; i++) { const [w, y, z] = at(.5 - .5 * Math.cos(i / n * Math.PI)); for (const u of [1, -1]) { P.push(q * w, y + u * .006, z); N.push(q, 0, 0); C.push(KINDS.indexOf('side'), 1, 0, 0); } } for (let i = 0; i < n; i++) { const a = o + i * 2; q > 0 ? I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 4], ['skin', Array.from({ length: P.length / 3 }, () => [BOARD, BOARD, 0, 0]).flat(), 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), s)); g.setIndex(I); return g;
}
let shape = null;
function build() {
  const bend = (up, at, w) => (x, y) => [up, up + 1, smooth(at + w, at - w, y)];
  const T = piece(torso, [-.33, -.27, -.27], [.23, .60, .27], .0135, (x, y) => [PELVIS, CHEST, smooth(-.02, .24, y)]), K = piece(pack, [-.33, -.07, -.18], [-.09, .42, .18], .0135, () => [CHEST, CHEST, 0]), H = piece(head, [-.15, -.06, -.13], [.17, .35, .13], .0082, () => [HEAD, HEAD, 0]);
  const A = piece(arm, [-.12, -UA - FA - .02, -.12], [.12, .11, .12], .0115, bend(ARM, -UA, .060)), G = piece(hand, [-.075, -.185, -.09], [.075, .06, .075], .0068, () => [HAND, HAND, 0]);
  const B = piece(p => bootParts(p).map((d, i) => [d, 'boot' + i]), [-.17, -.022, -.10], [.20, .29, .10], .0088, () => [BOARD, BOARD, 0]), out = [T, K, H, A, move(flipZ(A), 2), G, move(flipZ(G), 1), plank()];
  for (const [i, s] of [[0, -1], [1, 1]]) { out.push(piece(p => leg(p, s), [-.15, -TH - SH - .03, -.15], [.15, .14, .15], .0125, bend(LEG + i * 2, -TH, .075))); const b = B.clone(); b.rotateY(-FOOT[i][3]); b.translate(FOOT[i][0] + .018, .042, FOOT[i][2]); out.push(b); }
  return merge(out);
}
const hex = h => new THREE.Color(h).toArray();
export function riderGeometry(c) {
  shape ??= build(); const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'skin']) g.setAttribute(k, shape.attributes[k]); g.setIndex(shape.index);
  const K = shape.attributes.color, P = shape.attributes.position, C = new Float32Array(K.count * 4), dim = (a, k) => a.map(v => v * k), [b0, b1, b2] = c.board.map(hex);
  const T = { yoke: [c.yoke, .82], coat: [c.coat, .80], coat2: [dim(c.coat, .62), .85], legs: [c.legs, .92], legs2: [dim(c.legs, .66), .92], trim: [c.trim, .6], pack: [c.pack, .78], pack2: [dim(c.pack, 1.5), .78], strap: [c.strap, .7], glove: [c.glove, .75], skin: [[.70, .44, .33], .7], buff: [c.buff, .95], helmet: [c.helmet, .42], helmet2: [dim(c.helmet, .5), .5], frame: [c.frame, .5], lens: [c.lens, .05], boot0: [c.boot, .75], boot1: [[.05, .05, .055], .8], boot2: [dim(c.boot, .5), .9], boot3: [[.05, .05, .055], .55], boot4: [[.05, .05, .055], .55], boot5: [[.86, .56, .10], .5], boot6: [[.07, .07, .08], .5], boot7: [dim(c.strap, 1.4), .5], side: [[.80, .82, .85], .3] };
  for (let i = 0; i < K.count; i++) { const k = KINDS[K.getX(i)], s = K.getY(i); let q, r; if (k === 'top') { const x = P.getX(i), z = P.getZ(i), u = clamp(.5 + z / 1.5); q = b0.map((v, j) => lerp(v, b1[j], smooth(.30, .95, u))); if (Math.hypot(x, z + .56) < .092) q = b2; else if (Math.abs(Math.abs(x) - .092) < .008) q = q.map(v => v * .5 + .4); r = .3; } else [q, r] = T[k];
    if (k === 'lens') { const y = clamp((P.getY(i) - .155) / .075); q = q.map((v, j) => lerp(v, [.9, .25, .35][j], y * .5)); } C.set([q[0] * s, q[1] * s, q[2] * s, r], i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 4)); return g;
}

// ---- the bones. A joint between a and b that keeps both lengths and folds towards `to`
const V = () => new THREE.Vector3(), a = V(), b = V(), d = V(), X = V(), Y = V(), Z = V(), H = V(), k_ = V(), O = new THREE.Matrix4(), TM = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
export function fold(from, to, la, lb, pole, out) { d.subVectors(to, from); let l = d.length() || 1e-6; d.divideScalar(l); l = clamp(l, Math.abs(la - lb) + .01, (la + lb) * .9985); const c = (la * la - lb * lb + l * l) / (2 * l), h = Math.sqrt(Math.max(0, la * la - c * c)); X.copy(pole).addScaledVector(d, -pole.dot(d)); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); out.copy(from).addScaledVector(d, c).addScaledVector(X, h); return to.copy(from).addScaledVector(d, l); }
const along = (m, from, to, front, drop) => { Y.subVectors(from, to).normalize(); X.copy(front).addScaledVector(Y, -front.dot(Y)); if (X.lengthSq() < 1e-6) X.set(Y.y, -Y.x, 0); X.normalize(); Z.crossVectors(X, Y); m.makeBasis(X, Y, Z).setPosition(from); if (drop) m.multiply(TM.makeTranslation(0, drop, 0)); return m; };

export class Rider {
  constructor(outfit) {
    this.material = solidMaterial({ joints: true, keep: true }); this.mesh = new THREE.Mesh(riderGeometry(outfit), this.material); this.mesh.frustumCulled = false; this.bones = this.material.uniforms.uB.value;
    this.depth = jointDepthMaterial(this.material.uniforms.uB); this.t = 0; this.s = { crouch: .3, lean: 0, skid: 0, air: 0, grab: 0, turn: 0, yaw: 1.2, drop: 0 }; this.h = [0, 1].map(i => ({ p: new THREE.Vector3(.12, 1.05, i ? .5 : -.5), v: V() })); this.last = 0;
  }
  // o: crouch, lean (+ is onto the toes), skid, air 0 or 1, grab, turn (how fast it is spinning), way (where it is going, 0 is along the nose), speed, hit
  pose(dt, o) {
    const s = this.s, D = Math.min(dt, .05); this.t += D; s.crouch = damp(s.crouch, o.crouch, 16, D); s.lean = damp(s.lean, o.lean, 12, D); s.skid = damp(s.skid, o.skid || 0, 14, D); s.air = damp(s.air, o.air ? 1 : 0, o.air ? 7 : 14, D); s.grab = damp(s.grab, o.grab || 0, 11, D); s.turn = damp(s.turn, clamp((o.turn || 0) / 6, -1, 1), 8, D);
    let look = Math.PI / 2 - (o.way || 0); look = Math.atan2(Math.sin(look), Math.cos(look)); s.yaw = damp(s.yaw, clamp(look + s.turn * .5, -1.45, 1.45), 9, D);
    const { lean, skid, air, grab } = s, T = this.t, busy = clamp((o.speed || 0) / 30), cr = clamp(s.crouch * .86 + Math.abs(lean) * .22 + skid * .12 + grab * .5 + .10 + noise(T * 3.1, 2) * .05 * busy, 0, 1.12), B = this.bones;
    // hips: back and down over the heels as the knees fold
    H.set(-.050 - .150 * cr + lean * .05 - skid * .03, .955 - .385 * cr - .015 * air, -.035 + .05 * Math.sin(s.yaw) * -1 + noise(T * 2.3, 7) * .012 * busy); const turnIn = s.yaw * .22 - s.turn * .15;
    Q.setFromEuler(E.set(noise(T * 1.9, 4) * .03 * busy, turnIn, -.10 - .28 * cr - skid * .10, 'YXZ')); B[PELVIS].compose(H, Q, ONE);
    // chest: folded forward with the knees, but standing back up against the lean, and turned to face where it is going
    a.set(-.004, .150, 0).applyMatrix4(B[PELVIS]); const fwd = .16 + .66 * cr - lean * .30 + skid * .26 + grab * .30 - air * .06; Q.setFromEuler(E.set(-.06 * busy + s.turn * .10 + grab * .22, s.yaw * .46 - s.turn * .35, -fwd, 'YXZ')); B[CHEST].compose(a, Q, ONE).multiply(TM.makeTranslation(.004, -.150, 0));
    // head: level, eyes on the way ahead
    b.set(.004, .455, 0).applyMatrix4(B[CHEST]); Q.setFromEuler(E.set(lean * .10, s.yaw * .94, -.10 - .10 * cr - grab * .25 + air * .02, 'YXZ')); B[HEAD].compose(b, Q, ONE);
    // legs: strapped down at one end
    for (const i of [0, 1]) { const f = FOOT[i], sd_ = i ? 1 : -1; a.set(HIP[0], HIP[1], HIP[2] * sd_).applyMatrix4(B[PELVIS]); b.set(f[0], f[1] - .035, f[2]); k_.set(1, .10, sd_ * (.30 + .10 * cr)); const kn = this.k = fold(b, a, SH, TH, k_, V2) && V2; along(B[LEG + i * 2], a, kn, k_); along(B[LEG + i * 2 + 1], kn, b, k_, TH); }
    // hands: they want to be somewhere, and get there late
    const kick = (lean - this.last) / Math.max(D, .004); this.last = lean;
    for (const i of [0, 1]) { const q = i ? 1 : -1, h = this.h[i], up = H.y, n = noise(T * 1.7 + i * 9, 3) * .035 * (.4 + busy);
      d.set(.15 + .14 * cr, up + .185 + .05 * cr, q * (.42 + .05 * cr)); if (!i) { d.x += .02 * s.yaw; d.y += .05; d.z -= .05; } else d.y += .03; d.y += n + lean * q * .05; d.z += n * .5; d.x += lean * -.10;
      d.lerp(k_.set(.18, up + (i ? .50 : .42), q * .60), air * .72 * (1 - grab)); d.lerp(k_.set(.30, up + (i ? .16 : .22), q * .50), skid * .8); if (Math.abs(s.turn) > .05) d.lerp(k_.set(.26, up + .24, q * .30 - s.turn * .12), Math.min(.8, Math.abs(s.turn)) * (1 - grab) * air);
      d.lerp(i ? k_.set(.150, .085, .02) : k_.set(-.10, up + .72, -.50), grab); if (o.hit) d.y -= o.hit * .16;
      h.v.addScaledVector(k_.subVectors(d, h.p), (grab > .3 ? 420 : 170) * D).multiplyScalar(Math.exp(-(grab > .3 ? 34 : 17) * D)); h.v.x -= clamp(kick, -6, 6) * .10 * D * 9; h.p.addScaledVector(h.v, D); if (h.p.distanceToSquared(d) > .5) h.p.copy(d);
      a.set(SHOULDER[0], SHOULDER[1], SHOULDER[2] * q).applyMatrix4(B[CHEST]); b.copy(h.p); k_.set(-.55, -.62 + air * .35, q * .62); fold(a, b, UA, FA, k_, V2); X2.copy(k_).negate(); along(B[ARM + i * 2], a, V2, X2); along(B[ARM + i * 2 + 1], V2, b, X2, UA);
      d.subVectors(b, V2).normalize().multiplyScalar(.1).add(b); d.y -= .018; d.x += .012; X2.set(.35, -1, -.1 * q).multiplyScalar(1); along(B[HAND + i], b, d, X2); }
    B[BOARD].identity();
  }
}
const ONE = new THREE.Vector3(1, 1, 1), V2 = V(), X2 = V();
