// Someone on a snowboard, and the scarf that follows them. Bones over distance-field clothes; the feet stay strapped in, and everything above them is
// worked out from what the board is doing. In its own space the nose points along -z and a regular rider faces +x, left foot first.
import * as THREE from './three.module.min.js';
import { sd, mesh, merge, clamp, smooth, damp, noise, lerp } from './util.js';
import { styleRider } from './apparel.js';
import { GRABS } from './tricks.js';
import { solidMaterial, jointDepthMaterial } from './shaders.js';
import { bootParts } from './people.js';
import { grade } from './path.js';
import { ARMS, armRest } from './coat.js';
import { CLASSIC, Swing, clear, charmParts } from './wardrobe.js';
import { Piece } from './clothes.js';
import { TH, SH, HIP, fold, along, limb, snowpants } from './legs.js';

const PI = Math.PI, PELVIS = 0, CHEST = 1, HEAD = 2, ARM = 3, HAND = 7, LEG = 9, BOARD = 13, SCARF = 14, KNOTS = 5, LINK = .175, CHARM = 19, TAIL2 = 21; // arms and legs: upper then lower, left (front) then right
const UA = .285, FA = .255, SHOULDER = [-.014, .398, .186], FOOT = [[-.030, .185, -.275, -.26], [-.030, .185, .275, .12]];
export const OUTFITS = {
  ahead: { coat: [.66, .055, .045], yoke: [.40, .03, .035], legs: [.66, .59, .46], pack: [.045, .065, .12], strap: [.03, .035, .05], glove: [.035, .035, .042], helmet: [.03, .36, .42], buff: [.62, .54, .40], lens: [.95, .42, .06], frame: [.80, .80, .78], boot: [.16, .15, .15], trim: [.90, .72, .30], board: ['#1aa0c8', '#0d3f6e', '#f2c14e'], scarf: [.78, .55, .16] },
  you: CLASSIC, // and everything else you can put on is in wardrobe.js
};
const gauss = (x, w) => Math.exp(-(x * x) / (w * w)), ridge = v => 1 - Math.abs(Math.sin(v)) ** .7; // ridge: a sharp crest between soft hollows, the way a shell folds
// cloth pushed together at y = at. It bunches on the inside of the bend, which is towards the angle `inside`
const bunch = (a, y, at, w, inside, k) => ridge(y * 46 + Math.cos(a - inside) * .8 + noise(a * 1.1 + k, y * 5 + k) * 2.4) * gauss(y - at, w) * (.35 + .65 * Math.max(0, Math.cos(a - inside)));

// ---- each piece in the space of the bone it hangs from. Every one returns a list of [distance, what it is made of]
function torso(p) { // 0 is the middle of the hips
  const [x, y, z] = p, az = Math.abs(z), q = [x * 1.30, y, z], back = smooth(.08, -.10, x), low = -.150 - .040 * back + .006 * Math.cos(z * 14);
  const n = noise(z * 6 + x * 3, y * 7 + 3), pull = ridge((y - .30) * 26 + (az - .10) * 34 + n * 1.6) * .0075 * gauss(y - .19, .12) * smooth(.05, .15, az) + ridge(y * 30 + n * 2.4 + z * 5) * .0070 * gauss(y - .02, .085) + n * .004;
  let c = sd.mix(sd.cap(q, [-.010, -.14, 0], [-.004, .10, 0], .200, .182), sd.cap(q, [-.004, .10, 0], [.008, .315, 0], .182, .184), .06);
  const sh = sd.cap([x * 1.08, y, az], [-.010, .400, 0], [-.014, .392, .150], .092, .080); c = Math.max(sd.mix(c, sh, .07), low - y) - pull;
  const hem = Math.max(Math.abs(c + .004) - .011, Math.abs(y - low - .016) - .014) - .003, collar = Math.max(Math.abs(sd.cap([x - .014 - (y - .5) * .16, y, z * .95], [0, .41, 0], [0, .55, 0], .096, .088)) - .012, Math.abs(y - .470) - .050 - .010 * back) - .007;
  const hood = Math.max(sd.mix(sd.ell(p, [-.108, .420, 0], [.066, .078, .128]), sd.cap([x, y, az], [-.085, .462, .02], [.012, .452, .096], .036, .022), .035) - ridge(z * 15 + y * 9 + n) * .005, -sd.ell(p, [-.052, .512, 0], [.062, .064, .082]));
  const zip = Math.max(Math.abs(c) - .006, Math.abs(z) - .0095, -x, y - .43) - .0015, pocket = Math.max(Math.abs(c) - .0085, Math.abs(y - .035 + (az - .1) * .55) - .011, Math.abs(az - .100) - .044, -x) - .003;
  const strap = Math.max(Math.abs(Math.min(c, sh) - .002) - .009, Math.abs(az - .108 + (y - .3) * .05) - .019, .12 - y, -.03 - x) - .003, sternum = Math.max(Math.abs(c - .001) - .008, Math.abs(y - .300) - .010, az - .11, -x) - .002;
  const cut = y - (.262 + .070 * smooth(0, .20, az) - .030 * back); // the yoke dips to the middle, front and back
  return [[c, cut > 0 ? 'yoke' : Math.abs(cut + .009) < .008 ? 'trim' : 'coat'], [hem, 'coat2'], [collar, 'yoke'], [hood, 'yoke'], [zip, 'trim'], [pocket, 'yoke'], [Math.min(strap, sternum), 'strap']];
}
function pack(p) { // small, flat against the back, and stiff
  const [x, y, z] = p, az = Math.abs(z), pk = [x + .186 + (y - .2) * .05 - z * z * 1.6, y - .175, z], n = noise(z * 9, y * 12 + 5) * .003, wide = 1 + .10 * smooth(.02, .16, pk[1]);
  const bag = sd.box([pk[0], pk[1], z * wide], [0, 0, 0], [.036, .150, .100], .034) - n, pocket = sd.box([pk[0], pk[1], z * wide], [-.036, -.050, 0], [.018, .070, .076], .017) - n, zip = Math.max(Math.abs(bag) - .003, Math.abs(pk[1] - .070 + az * az * 3) - .0065, pk[0] + .01) - .001, web = Math.max(Math.abs(Math.min(bag, pocket)) - .0045, Math.abs(az - .066) - .0095, pk[0] + .008) - .001, loop = Math.max(Math.hypot(pk[0] + .004, Math.hypot(pk[1] - .150, z) - .026) - .006, .146 - pk[1]);
  return [[bag, 'pack'], [pocket, 'pack2'], [Math.min(web, loop), 'strap'], [zip, 'trim']];
}
function arm(p) { // hangs down -y from the shoulder; the elbow points along -x
  const [x, y, z] = p, a = Math.atan2(z, x), n = noise(a * 1.2 + 11, y * 8), w = bunch(a, y, -UA, .085, 0, 3) * .014 + ridge(y * 60 + n * 3) * .008 * gauss(y + UA + FA - .055, .045) + bunch(a, y, -.05, .07, PI, 8) * .006 + n * .004;
  let s = sd.mix(sd.cap(p, [0, .004, 0], [0, -UA, 0], .086, .069), sd.cap(p, [0, -UA, 0], [0, -UA - FA + .030, 0], .069, .062), .035); s = Math.max(s, -UA - FA + .012 - y) - w;
  const cuff = Math.max(sd.cap(p, [0, -UA, 0], [0, -UA - FA, 0], .062, .055), Math.abs(y + UA + FA - .022) - .017) - .004, tab = sd.box([x, y, z], [.004, -UA - FA + .024, .058], [.024, .011, .010], .005), band = y + .155 + x * .25;
  return [[s, Math.abs(band) < .017 ? 'yoke' : 'coat'], [cuff, 'yoke'], [tab, 'strap']];
}
function hand(p) { // from the wrist, down -y; palm towards +x, thumb towards -z on the front hand. Half closed, as a hand is when nobody is thinking about it
  const [x, y, z] = p, g = Math.max(sd.cap(p, [0, .045, 0], [0, -.015, 0], .056, .044), y - .040), palm = sd.ell(p, [.002, -.052, 0], [.029, .054, .048]); let f = 9;
  for (let i = 0; i < 4; i++) { const fz = -.034 + i * .0225, l = [.94, 1, .96, .84][i], A = [.004, -.080, fz], B = [.018, -.080 - .036 * l, fz * 1.04], C = [.044, -.080 - .054 * l, fz], D = [.066, -.080 - .050 * l, fz * .96]; f = Math.min(f, sd.mix(sd.mix(sd.cap(p, A, B, .0150, .0145), sd.cap(p, B, C, .0145, .0136), .005), sd.cap(p, C, D, .0136, .0120), .005)); }
  const t = sd.mix(sd.cap(p, [.008, -.030, -.030], [.028, -.062, -.056], .0175, .0160), sd.cap(p, [.028, -.062, -.056], [.050, -.088, -.046], .0160, .0130), .008);
  return [[sd.mix(sd.mix(g, palm, .02), sd.mix(f, t, .006), .010), x > .014 && y < -.02 ? 'glove2' : 'glove'], [Math.max(Math.abs(g - .001) - .005, Math.abs(y - .004) - .010), 'strap']];
}
function head(p) { // from the bottom of the neck; the face looks along +x
  const [x, y, z] = p, az = Math.abs(z);
  const skull = sd.mix(sd.ell(p, [.012, .190, 0], [.096, .108, .080]), sd.ell(p, [.040, .125, 0], [.066, .060, .056]), .03), nose = sd.mix(sd.cap(p, [.108, .172, 0], [.120, .150, 0], .009, .014), sd.ell(p, [.09, .16, 0], [.02, .03, .03]), .01);
  const n = noise(z * 9 + x * 4, y * 14), buff = Math.max(sd.mix(sd.mix(sd.cap(p, [-.004, -.03, 0], [.008, .09, 0], .078, .070), sd.ell(p, [.040, .118, 0], [.080, .060, .072]), .03), nose - .007, .014), y - .156 + (x - .06) * .10) - ridge(y * 44 + n * 2 + z * 4) * .005 * smooth(.13, .06, y);
  // one smooth shell down to the ears with a bound edge. The air slots are only ever dark shapes on it: cut out this small they came out chewed
  const h0 = sd.mix(sd.ell(p, [.000, .206, 0], [.130, .122, .108]), sd.ell(p, [-.030, .180, 0], [.104, .092, .098]), .04), face = Math.max(sd.ell(p, [.150, .140, 0], [.118, .118, .110]), y - .250), rim = Math.max(-face, .122 - y + (x > 0 ? x * .35 : -x * .02)), shell = Math.max(h0, rim);
  const slot = y > .24 ? Math.min(sd.cap([x, 0, az], [-.070, 0, .026], [.020, 0, .026], .0080), sd.cap([x, 0, az], [-.050, 0, .058], [.004, 0, .058], .0065)) : 1, ear = sd.box([x, y, az], [-.012, .118, .083], [.040, .046, .015], .014);
  const band = Math.max(Math.abs(shell - .001) - .0055, Math.abs(y - .196 + x * .04) - .0165, x - .070) - .001, clip = sd.box([x, y, az], [-.106, .200, 0], [.012, .022, .020], .005);
  const lens0 = sd.ell(p, [.050, .192, 0], [.092, .066, .094]), cut = Math.max(Math.abs(y - .194) - .039 + az * az * 1.1 - .010 * smooth(.030, .0, az) * (y < .19 ? -1 : 0), .044 - x, az - .088), lens = Math.max(lens0, cut) - .002, frame = Math.max(Math.abs(lens0 + .002) - .004, Math.abs(cut) - .0045) - .0032;
  return [[skull, 'skin'], [nose, 'skin'], [buff, 'buff'], [shell, slot < 0 ? 'strap' : rim > -.011 ? 'helmet2' : 'helmet'], [ear, 'strap'], [Math.min(band, clip), 'strap'], [frame, 'frame'], [lens, 'lens']];
}

const KINDS = ['yoke', 'coat', 'coat2', 'trim', 'pack', 'pack2', 'strap', 'glove', 'glove2', 'skin', 'buff', 'helmet', 'helmet2', 'frame', 'lens', 'boot0', 'boot1', 'boot2', 'boot3', 'boot4', 'boot5', 'boot6', 'boot7', 'scarf', 'scarf2', 'top', 'sun', 'line', 'base', 'side', 'cord', 'main', 'two', 'bead0', 'bead1', 'bead2', 'bead3', 'bead4'];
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
const flipZ = g => { const c = g.clone(), P = c.attributes.position, N = c.attributes.normal, I = c.index.array; for (let i = 0; i < P.count; i++) { P.setZ(i, -P.getZ(i)); N.setZ(i, -N.getZ(i)); } for (let i = 0; i < I.length; i += 3) { const a = I[i]; I[i] = I[i + 1]; I[i + 1] = a; } return c; };
const move = (g, by) => { const S = g.attributes.skin; for (let i = 0; i < S.count; i++) { S.setX(i, S.getX(i) + by); S.setY(i, S.getY(i) + by); } return g; };
function plank() { // the board: dusk along its length, with a sun at the nose, and the same sun big in the middle of the base
  const len = 1.62, at = s => { const z = (.5 - s) * len, e = Math.abs(z) / (len / 2), a = Math.max(0, e - .74) / .26, w = (.127 + .020 * Math.min(1, e / .74) ** 2) * Math.sqrt(Math.max(0, 1 - a ** 2.4)); return [w, .022 + a * a * .105, z]; }, put = (P, N, C, I) => { const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', P, 3], ['normal', N, 3], ['color', C, 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), w)); g.setIndex(I); return g; };
  const top = ([x, , z]) => { const r = Math.hypot(x, z + .56), l = Math.abs(Math.abs(x) - .096); return KINDS.indexOf(r < .078 ? 'sun' : r > .087 && r < .096 || l < .0045 && r > .096 ? 'line' : 'top'); }, base = ([x, , z]) => KINDS.indexOf(Math.hypot(x, z) < .100 ? 'sun' : Math.hypot(x, z) < .112 ? 'line' : 'base'), out = [];
  for (const up of [1, -1]) { const n = up > 0 ? 170 : 80, m = up > 0 ? 34 : 16, P = [], N = [], C = [], I = [], f = up > 0 ? top : base; for (let i = 0; i <= n; i++) { const s = i / n + .45 * Math.sin(i / n * PI * 2) / (PI * -2), [w, y, z] = at(s), a = at(clamp(s + .01)), q = Math.atan2(a[1] - y, Math.max(1e-4, z - a[2])); for (let j = 0; j <= m; j++) { const p = [(j / m * 2 - 1) * w, y + up * .006, z]; P.push(...p); N.push(0, up * Math.cos(q), up * Math.sin(q)); C.push(f(p), 1, 0, 0); } } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; up > 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } out.push(divide(put(P, N, C, I), f)); }
  { const n = 90, P = [], N = [], C = [], I = []; for (const q of [-1, 1]) { const o = P.length / 3; for (let i = 0; i <= n; i++) { const [w, y, z] = at(.5 - .5 * Math.cos(i / n * PI)); for (const u of [1, -1]) { P.push(q * w, y + u * .006, z); N.push(q, 0, 0); C.push(KINDS.indexOf('side'), 1, 0, 0); } } for (let i = 0; i < n; i++) { const a = o + i * 2; q > 0 ? I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } out.push(put(P, N, C, I)); }
  const g = merge(out); g.setAttribute('skin', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4).map((_, i) => i % 4 < 2 ? BOARD : 0), 4)); return g;
}
// the loose end of the scarf: a strip of knitting with a fringe, hung along its own few bones
function scarf() {
  const P = [], N = [], C = [], S = [], I = [], n = 30, L = KNOTS * LINK, W = u => .050 + .022 * smooth(0, .3, u);
  for (const f of [1, -1]) { const o = P.length / 3; for (let i = 0; i <= n; i++) { const u = i / n, b = Math.min(KNOTS - 1, Math.floor(u * KNOTS)), q = u * KNOTS - b, k = KINDS.indexOf(u > .80 && u < .85 || u > .90 && u < .95 ? 'scarf2' : 'scarf'); for (const x of [-1, -.33, .33, 1]) { P.push(f * (.010 + .003 * Math.sin(x * 9)), -u * L, x * W(u)); N.push(f, 0, x * .25); C.push(k, .82 + .18 * (Math.abs(x) < .5), 0, 0); S.push(SCARF + b, SCARF + Math.min(KNOTS - 1, b + 1), smooth(.45, 1, q), 0); } if (i < n) for (let j = 0; j < 3; j++) { const a = o + i * 4 + j; f > 0 ? I.push(a, a + 4, a + 1, a + 1, a + 4, a + 5) : I.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); } } }
  for (let j = 0; j < 8; j++) { const z = (j / 7 * 2 - 1) * W(1) * .92, o = P.length / 3; for (const f of [1, -1]) for (const [d, y] of [[-.006, 0], [.006, 0], [0, -.075]]) { P.push(f * .004, -L + y, z + d); N.push(f, 0, 0); C.push(KINDS.indexOf('scarf'), .85, 0, 0); S.push(SCARF + KNOTS - 1, SCARF + KNOTS - 1, 0, 0); } I.push(o, o + 2, o + 1, o + 3, o + 4, o + 5); }
  const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', P, 3], ['normal', N, 3], ['color', C, 4], ['skin', S, 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), w)); g.setIndex(I); return g;
}
// an ordinary geometry, all of one kind and moved by one bone
function stuck(g, kind, bone) { const n = g.attributes.position.count, C = new Float32Array(n * 4), S = new Float32Array(n * 4), out = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { C.set([KINDS.indexOf(kind), 1, 0, 0], i * 4); S.set([bone, bone, 0, 0], i * 4); } for (const k of ['position', 'normal']) out.setAttribute(k, g.attributes[k]); out.setAttribute('color', new THREE.BufferAttribute(C, 4)); out.setAttribute('skin', new THREE.BufferAttribute(S, 4)); out.setIndex(g.index ? g.index : [...Array(n).keys()]); return out; }
const bend = (up, at, w) => (x, y) => [up, up + 1, smooth(at + w, at - w, y)];
// what everybody has: gloves, boots strapped down, and a board. Clothes that are sewn (see looks.js) bring the rest themselves, gloves too
const bare = (hands = true) => { const G = hands && piece(hand, [-.075, -.165, -.09], [.095, .06, .080], .0070, () => [HAND, HAND, 0]), B = piece(p => bootParts(p).map((d, i) => [d, 'boot' + i]), [-.17, -.022, -.10], [.20, .29, .10], .0096, () => [BOARD, BOARD, 0]);
  return merge([...(hands ? [G, move(flipZ(G), 1)] : []), plank(), ...[0, 1].map(i => { const b = B.clone(); b.rotateY(-FOOT[i][3]); b.translate(FOOT[i][0] + .018, .042, FOOT[i][2]); return b; })]); };
const dressed = () => { const A = piece(arm, [-.13, -UA - FA - .02, -.13], [.13, .12, .13], .0115, bend(ARM, -UA, .060)); return merge([piece(torso, [-.34, -.25, -.29], [.25, .60, .29], .0136, (x, y, z) => { const lap = smooth(.0, -.13, y) * smooth(-.03, .09, x) * smooth(.0, .07, Math.abs(z)) * .85; return lap > 0 ? [PELVIS, z > 0 ? LEG + 2 : LEG, lap] : [PELVIS, CHEST, smooth(-.02, .24, y)]; } /* the hem lies over your thighs when you sit down into it */),
  piece(pack, [-.33, -.01, -.15], [-.08, .37, .15], .0105, () => [CHEST, CHEST, 0]), piece(head, [-.16, -.07, -.14], [.18, .35, .14], .0082, () => [HEAD, HEAD, 0]), A, move(flipZ(A), 2), scarf(), bare()]); };
const kept = {}, only = (name, make) => kept[name] ??= make(); // nothing is cut out until somebody puts it on, and then only the once
const hex = h => new THREE.Color(h).toArray();
// c: an outfit. o: a board of your own (a picture, see wardrobe.js) and a charm
export function riderGeometry(c, { board, charm } = {}) {
  if (c.sew) c = { ...CLASSIC, ...c }; let shape = c.sew ? only('board', () => bare(false)) : only('dressed', dressed); if (charm?.what) shape = merge([shape, ...(c.charms || [1.25, 1.69]).flatMap((size, i) => charmParts(charm.what, size).map(([g, k]) => stuck(g, typeof k === 'number' ? 'bead' + k : k, CHARM + i)))]);
  const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'skin']) g.setAttribute(k, shape.attributes[k]); g.setIndex(shape.index);
  const K = shape.attributes.color, P = shape.attributes.position, C = new Float32Array(K.count * 4), dim = (a, k) => a.map(v => v * k), [b0, b1, b2] = (c.board || CLASSIC.board).map(hex), no = [0, 0, 0];
  const T = { yoke: [c.yoke, .82], coat: [c.coat, .80], coat2: [dim(c.coat, .62), .85], trim: [c.trim, .6], pack: [c.pack, .78], pack2: [dim(c.pack, 1.5), .78], strap: [c.strap, .7], glove: [c.glove, .80], glove2: [dim(c.glove, .55), .62], skin: [[.70, .44, .33], .7], buff: [c.buff, .95], helmet: [c.helmet, .62], helmet2: [dim(c.helmet, .38), .6], frame: [c.frame, .5], lens: [c.lens, .05], boot0: [c.boot, .75], boot1: [[.05, .05, .055], .8], boot2: [dim(c.boot, .5), .9], boot3: [[.05, .05, .055], .55], boot4: [[.05, .05, .055], .55], boot5: [[.86, .56, .10], .5], boot6: [[.07, .07, .08], .5], boot7: [dim(c.strap, 1.4), .5], side: [board?.side ? hex(board.side) : [.80, .82, .85], .3], scarf: [c.scarf, .95], scarf2: [[.86, .82, .70], .95],
    cord: [[.9, .88, .92], .8], main: [charm?.main || no, .12], two: [charm?.two || no, .2], ...Object.fromEntries([0, 1, 2, 3, 4].map(i => ['bead' + i, [charm?.beads?.[i] || no, .12]])) };
  Object.assign(T, c.kit);
  for (let i = 0; i < K.count; i++) { const k = KINDS[K.getX(i)], s = K.getY(i); let q, r; if (k === 'top' || k === 'base') { const z = P.getZ(i), u = clamp(.5 + z / 1.5); q = k === 'top' ? b0.map((v, j) => lerp(v, b1[j], smooth(.30, .95, u))) : b1.map((v, j) => lerp(v, b0[j], .35 * smooth(.4, 1, u))); r = .32; } else if (k === 'sun') { q = b2; r = .32; } else if (k === 'line') { q = [.72, .68, .58]; r = .35; } else [q, r] = T[k];
    if (k === 'lens') { const y = clamp((P.getY(i) - .155) / .080); q = q.map((v, j) => lerp(v, [.9, .25, .35][j], y * .5)); } C.set([q[0] * s, q[1] * s, q[2] * s, r], i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 4));
  const uv = new Float32Array(K.count * 2); if (board?.draw) for (let i = 0; i < K.count; i++) if (['top', 'sun', 'line', 'base'].includes(KINDS[K.getX(i)])) { uv[i * 2] = .5 + P.getX(i) / .31; uv[i * 2 + 1] = clamp(.5 - P.getZ(i) / 1.62, .001, .999); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); // everything else stays at 0, which is not on the picture
  const own = new Piece(); if (c.sew) c.sew(own); else snowpants(own, { tint: c.legs.map(v => v * 1.30), tab: c.strap }); if (!c.sew) styleRider(own, c, g, K, KINDS); return merge([own.geometry(), g]);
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
    this.depth = jointDepthMaterial(this.material.uniforms.uB); this.t = 0; this.s = { crouch: .3, lean: 0, skid: 0, air: 0, grab: 0, turn: 0, yaw: 1.2, tuck: 0, fast: 0, flight: 0, impact: 0, land: 0, load: 0, rail: 0, flip: 0, pop: 0, press: 0, transfer: 0 }; this.tail = strand(); this.h = [0, 1].map(i => ({ p: new THREE.Vector3(.12, 1.05, i ? .5 : -.5), v: V() })); this.last = 0;
  }
  // change what you have on. The clothes, the board and the charm, any of which can stay as they are
  wear({ outfit = this.outfit, board = this.board, charm = this.charm }) { Object.assign(this, { outfit, board, charm }); const was = this.mesh.geometry; this.mesh.geometry = riderGeometry(outfit, { board, charm }); was.dispose(); }
  // you, as a few rounded sticks: chest, hood, head, arms, hips and thighs
  body() { const B = this.bones, L = this.sticks ??= [[CHEST, [-.004, .12, -.055], [-.004, .36, -.075], .150], [CHEST, [-.004, .12, .055], [-.004, .36, .075], .150], [CHEST, [-.095, .405, -.050], [-.095, .405, .050], .100], [HEAD, [.0, .16, 0], [.0, .20, 0], .118], ...[0, 1].flatMap(i => { const R = armRest(i).invert(), at = y => new THREE.Vector3(0, y, 0).applyMatrix4(R).toArray(); return [[ARM + i * 2, at(0), at(-UA), .080], [ARM + i * 2 + 1, at(-UA), at(-UA - FA), .070]]; }), [PELVIS, [-.02, -.09, -.06], [-.02, -.09, .06], .125], ...[0, 1].flatMap(i => { const z = HIP[2] * (i ? 1 : -1); return [[LEG + i * 2, [HIP[0], -.06, z], [HIP[0], HIP[1] - TH, z], .100], [LEG + i * 2 + 1, [HIP[0], HIP[1] - TH, z], [HIP[0], HIP[1] - TH - SH, z], .105]]; }), ...(this.outfit.bag ? [[CHEST, ...this.outfit.bag]] : [])].map(([k, p, q, r]) => ({ k, p, q, r, a: V(), b: V(), soft: k === HEAD || k === CHEST && !this.outfit.tail?.low }));
    for (const c of L) { c.a.set(...c.p).applyMatrix4(B[c.k]); c.b.set(...c.q).applyMatrix4(B[c.k]); } return L; }
  // o: crouch, lean (+ is onto the toes), skid (across the hill on the brakes: 1 on the heels, facing down it, -1 on the toes, facing up it), air 0 or 1, grab, turn (how fast it is spinning), way (where it is going, 0 is along the nose), speed, hit
  pose(dt, o) {
    const s = this.s, D = Math.min(dt, .05); this.t += D; s.crouch = damp(s.crouch, o.crouch, 16, D); s.lean = damp(s.lean, o.lean, 12, D); s.skid = damp(s.skid, o.skid || 0, 14, D); s.air = damp(s.air, o.air && !o.grind ? 1 : 0, o.air && !o.grind ? 7 : 14, D); s.grab = damp(s.grab, o.grab || 0, 11, D); s.tuck = damp(s.tuck, o.tuck || 0, 7, D); s.fast = damp(s.fast, smooth(12, 40, o.speed || 0) * (o.air ? .35 : 1) * (1 - Math.abs(o.skid || 0)), 4, D); s.turn = damp(s.turn, clamp((o.turn || 0) / 6, -1, 1), 8, D);
    weight(s, o, D);
    const { land, load, rail, flip, pop, press, transfer } = s;
    // Compact for the middle of a rotation, open up as it slows. The grip
    // animation takes over once the hand starts moving to the board.
    const rotate = Math.min(1, Math.hypot(s.turn, flip)) * s.air * (1 - s.grab);
    // Sink into a loaded edge and extend through the change of edges.
    const edgeLoad = Math.max(0, press * s.lean) * smooth(6, 25, o.speed || 0)
      * (1 - clamp(Math.abs(s.skid))) * (1 - s.air) * (1 - s.rail);
    const bend = .075 * edgeLoad + .29 * land + .16 * rail + .20 * rotate - .31 * pop - .09 * Math.abs(transfer);
    let look = Math.PI / 2 - (o.way || 0); look = Math.atan2(Math.sin(look), Math.cos(look)); s.yaw = damp(s.yaw, clamp(look + s.turn * .5, -1.45, 1.45), 9, D);
    const hold = this.hold || INDY, bow = this.bow = damp(this.bow ?? .22, (hold.hand ? .22 : -.22) + (hold.at[2] - (hold.hand ? .02 : -.02)) * .6, 14, D); /* which end of the board you fold down to */ const square = this.square = damp(this.square ?? 0, hold.square || 0, 14, D), sat = s.grab * clamp(Math.abs(bow) - .3) * Math.sign(bow); const { lean, air, grab, tuck, fast } = s, skid = Math.max(0, s.skid), tip = Math.max(0, -s.skid), T = this.t, busy = clamp((o.speed || 0) / 30), toe = Math.max(0, lean * (1 - tip)) + tip * .9, heel = Math.max(0, -lean) * (1 - tip), cr = clamp(s.crouch * .86 + bend + toe * .20 + heel * .04 + skid * .12 + grab * .5 + .10 + fast * .10 + tuck * .10 + noise(T * 3.1, 2) * .05 * busy, 0, 1.12), B = this.bones;
    // hips: back and down over the heels as the knees fold
    // Spinning, you can't keep your eyes on where you are going: your head would have to whip round once a turn, and take your shoulders with it. You look the way you turn, and hold it
    const led = this.led = damp(this.led ?? 0, smooth(.10, .32, Math.abs(s.turn)) * air, 10, D), yaw = lerp(s.yaw, clamp(s.turn * 1.1, -.95, .95), led), side = clamp(Math.sin(yaw) * 4, -1, 1);
    const carve = press * (1 - tip) * (1 - skid), balance = rail * (Math.sin(T * 4.7) * .35 + lean * .65);
    // Settle onto the tail while loading, lead out of the turn on the front foot.
    const shift = side * (.096 * load - .053 * pop + .042 * land - .042 * Math.abs(carve));
    H.set(-.045 - .140 * cr + .058 * carve - .026 * transfer - .044 * balance + toe * .115 - heel * .015 - skid * .02, .955 - .385 * cr - .015 * air + (this.outfit.frame?.tall || 0) * Math.max(0, 1 - cr) * (1 - grab), -.035 + shift - .05 * Math.sin(yaw) - (.045 * fast + .040 * tuck) * side + noise(T * 2.3, 7) * .012 * busy + sat * .55); /* the faster it goes the more you stand on the front foot */ const turnIn = yaw * .22 - s.turn * .15 - .16 * carve + .08 * transfer;
    Q.setFromEuler(E.set(noise(T * 1.9, 4) * .03 * busy + .14 * shift + .10 * side * load, turnIn, -.10 - .26 * cr + toe * .16 - skid * .10, 'YXZ')); B[PELVIS].compose(H, Q, ONE);
    // chest: folded forward with the knees, but standing back up against the lean, and turned to face where it is going
    a.set(-.004, .150, 0).applyMatrix4(B[PELVIS]); const fwd = .18 + .64 * cr - toe * .46 + heel * .26 + skid * .26 + grab * .30 - air * .06 + .16 * land + .19 * carve - .11 * balance; Q.setFromEuler(E.set(-(.05 * busy + .13 * fast + .16 * tuck) * Math.sin(yaw) + s.turn * .10 + grab * bow + .16 * flip * (1 - grab) + .16 * transfer - .18 * balance, yaw * .46 * (1 - square * grab) - s.turn * .35 + .22 * carve + .18 * transfer - .12 * load * side, -fwd, 'YXZ')); B[CHEST].compose(a, Q, ONE).multiply(TM.makeTranslation(.004, -.150, 0));
    // head: level, eyes on the way ahead
    b.set(.006, .432 - (this.outfit.frame?.neck || 0), 0).applyMatrix4(B[CHEST]); Q.setFromEuler(E.set(lean * .10 + .18 * flip, yaw * .94 + .24 * transfer + .14 * carve, -.10 - .10 * cr - grab * .25 + air * .02 + .22 * carve - .14 * land, 'YXZ')); B[HEAD].compose(b, Q, ONE);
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
      if (o.hit) d.y -= o.hit * .08 * (1 - grab); /* any further and a hand goes into your thigh */
      h.v.x -= clamp(kick, -6, 6) * .9 * D;
      reach(h, d, 14 + 18 * grab + 6 * pop, D);
      const cut = this.outfit.sew; a.set(...(cut ? [ARMS.at[0], ARMS.at[1], ARMS.at[2] * q] : [SHOULDER[0], SHOULDER[1], SHOULDER[2] * q])).applyMatrix4(B[CHEST]); b.copy(h.p); k_.set(-.55, -.62 + air * .35, q * .62); fold(a, b, UA, FA, k_, V2); X2.copy(k_).negate(); along(B[ARM + i * 2], a, V2, X2); along(B[ARM + i * 2 + 1], V2, b, X2, UA); if (cut) for (const k of [0, 1]) B[ARM + i * 2 + k].multiply(REST[i] ??= armRest(i)); // a sewn sleeve is cut in the chest's space
      d.subVectors(b, V2).normalize().multiplyScalar(.1).add(b); d.y -= .018; d.x += .012; X2.set(.35, -1, -.1 * q).multiplyScalar(1); along(B[HAND + i], b, d, X2); }
    B[BOARD].identity();
    // the scarf: the first knot is at the back of the neck, and the wind and its own weight have the rest
    const long = this.outfit.tail, silk = !!long?.cloth, /* knitted, and not the flat strip of whoever rides ahead */ root = B[long && !long.cloth ? HEAD : CHEST], two = long?.two, solid = this.outfit.sew ? this.body() : null; // what hair and charms can't go through
    for (const side of two ? [-1, 1] : [0]) { const N = side > 0 ? this.tail2 ??= strand() : this.tail, K0 = side > 0 ? TAIL2 : SCARF, w = o.way || 0, wind = Math.min(o.speed || 0, 46) * (o.air ? .8 : 1), n = Math.max(1, Math.ceil(D / .012)), h = D / n, flap = long ? .45 : 1; if (long) b.set(long.at[0], long.at[1], long.at[2] * (side || 1)).applyMatrix4(root); else b.set(-.088, .485, .035).applyMatrix4(B[CHEST]); if (two && !silk) H.set(0, 0, 1).transformDirection(B[HEAD]); /* two bunches keep to their own sides of the head, whichever way they are blown */ if (N[0].p.distanceTo(b) > 1) N.forEach((q, i) => { q.p.copy(b); q.p.y -= i * LINK; q.v.set(0, 0, 0); });
      for (let e = 0; e < n; e++) for (let i = 0; i < N.length; i++) { const q = N[i]; if (!i) { q.p.copy(b); continue; } const u = i / KNOTS, t = this.t - D + e * h + side * .3; d.set(-Math.sin(w), long && !silk ? .02 : .10, Math.cos(w)).multiplyScalar(wind * (silk ? 1 : long ? .85 : 1.15)); if (silk) { d.x += Math.sin(t * 6.7 - i * 1.5 + side * 2) * wind * .50 * u; d.y += Math.sin(t * 5.3 - i * 1.7 + side) * wind * .48 * u - 9.8; } /* cloth goes in long slow waves, that grow on the way to the end */ else { d.x += Math.sin(t * 17 - i * 1.25) * wind * .30 * u * flap; d.y += Math.cos(t * 13 - i * 1.05) * wind * .26 * u * flap - 9.8; } q.v.addScaledVector(d, h).multiplyScalar(Math.exp(-3.4 * h)); X.copy(q.p); q.p.addScaledVector(q.v, h); if (long && !silk && i > 1) q.p.lerp(Y.subVectors(N[i - 1].p, N[i - 2].p).add(N[i - 1].p), .05); /* hair has a will of its own: it bends, it doesn't fold */
        if (solid) clear(q.p, solid, (i < 2 ? lerp(.016, .030, grab) : lerp(.054, .078, grab)) + (long?.low ? .030 * grab : 0), i < 2); d.subVectors(q.p, N[i - 1].p); q.p.copy(N[i - 1].p).addScaledVector(d, LINK / (d.length() || 1)); if (h > 0) q.v.subVectors(q.p, X).divideScalar(h).clampLength(0, 14); }
      for (let i = 0; i < KNOTS; i++) { if (!silk) { if (two) X2.subVectors(N[i].p, N[i + 1].p).cross(H); else X2.set(1, 0, 0).applyQuaternion(Q.setFromAxisAngle(ONEY, yaw * .5 + .35 * Math.sin(this.t * 9 - i))); } else X2.set(-.6, 1, 0).applyQuaternion(Q.setFromAxisAngle(X.subVectors(N[i + 1].p, N[i].p).normalize(), .55 * Math.sin(this.t * 2.9 - i * .8 + side * 2) + side * .25)); /* it lies on the wind, and rolls over on it */ along(B[K0 + i], N[i].p, N[i + 1].p, X2, i * LINK); } }
    // and the charms, one on the zip in front and one on the bag, where you can see it from behind
    if (this.charm?.what) for (const [i, q] of this.swing.entries()) { const w = o.way || 0, wind = Math.min(o.speed || 0, 40) * .16; a.set(...(i ? this.outfit.hang || this.outfit.hook || [-.262, .262, .105] : this.outfit.zip || [.196, .302, 0])).applyMatrix4(B[i && this.outfit.hang ? PELVIS : CHEST]); d.set(-Math.sin(w) * wind + clamp(kick, -6, 6) * -1.6 + noise(this.t * 5 + i * 9, 1) * wind * .5, -9.8 * (o.air ? .35 : 1) + noise(this.t * 7 + i * 9, 5) * wind * .7, Math.cos(w) * wind - s.turn * 5 + noise(this.t * 6 + i * 9, 3) * wind * .6); q.step(D, a, d, solid); X2.set(i ? -1 : 1, 0, 0).transformDirection(B[CHEST]); B[CHARM + i].copy(q.pose(a, X2)); }
  }
}
const ONE = new THREE.Vector3(1, 1, 1), ONEY = new THREE.Vector3(0, 1, 0), ONEZ = new THREE.Vector3(0, 0, 1), V2 = V(), X2 = V(), EY = new THREE.Euler(0, 0, 0, 'YXZ');

// ---- how the whole of somebody lies on the hill. The hill tilts them the way they are going, and only then is the board turned round on it:
// backwards or side on it still lies flat. Tilt it by its own nose instead and riding backwards stands you up on the tail, twice the slope out
export function stance(out, { dir, tilt, turn = 0, edge = 0 }) { return out.setFromEuler(EY.set(tilt, -dir, 0)).multiply(Q.setFromAxisAngle(ONEY, turn)).multiply(Q.setFromAxisAngle(ONEZ, edge)); }
// the angle to lie at: the snow's, and the higher you are over it (high, 0 to 1) the more the way you are flying
export const lie = (x, t, dir, high = 0, vy = 0, v = 1) => high ? lerp(grade(x, t, dir, 2.5), clamp(Math.atan2(vy, v) * .5, -.4, .16), high) : grade(x, t, dir);
