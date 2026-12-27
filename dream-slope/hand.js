// One hand that belongs to nobody: a glove with fifteen joints. The fingers close until they touch what they hold
// and get out of the way of anything that swings past; the thumb reaches for exact points.
// A right hand's own space: fingers along -z, palm down (-y), thumb on -x.
import * as THREE from './three.module.min.js';
import { sd, mesh, clamp, smooth, damp } from './util.js';
import { solidMaterial } from './shaders.js';

const PI = Math.PI, ROOT = [[-.0335, .001, -.046], [-.0113, .003, -.052], [.0110, .001, -.049], [.0315, -.003, -.040]], LEN = [.97, 1.07, 1, .80], SEG = [.043, .028, .023], SPLAY = [-.10, -.02, .06, .17], R0 = .0112, R1 = .0084; // first finger to little finger
const TB = [-.026, -.009, .030], TL = [.046, .036, .027];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], along = (a, d, l) => [a[0] + d[0] * l, a[1] + d[1] * l, a[2] + d[2] * l], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

// a chain is { p: four joints, n: the axis it bends about }
export function finger(i, splay, bends) { const p = [ROOT[i]], c = Math.cos(splay), s = Math.sin(splay); let a = 0; for (let k = 0; k < 3; k++) { a += bends[k]; p.push(along(p[k], [s * Math.cos(a), -Math.sin(a), -c * Math.cos(a)], SEG[k] * LEN[i])); } return { p, n: [c, 0, s] }; }
export function thumb(tip) { // bend evenly until it is the right length, then point it
  let d = sub(tip, TB), l = Math.hypot(...d); const u = unit(d), at = f => [TL[0] + TL[1] * Math.cos(f) + TL[2] * Math.cos(2 * f), TL[1] * Math.sin(f) + TL[2] * Math.sin(2 * f)]; l = clamp(l, .050, .1085); let a = .03, b = 1.5; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (Math.hypot(...at(m)) > l) a = m; else b = m; }
  const [x, y] = at(a), g = Math.atan2(y, x), out = [-.80, -.35, .45], pole = unit(along(out, u, -dot(out, u))), p = [TB]; for (let k = 0; k < 3; k++) { const f = g - a * k; p.push(along(p[k], along([0, 0, 0].map((_, j) => u[j] * Math.cos(f)), pole, Math.sin(f)), TL[k])); } return { p, n: unit(cross(pole, u)) };
}
const REST = [...[0, 1, 2, 3].map(i => finger(i, SPLAY[i] * 1.25, [.10, .10, .08])), thumb([-.092, -.030, -.040])];
const radius = (c, k) => (R0 + (R1 - R0) * k / 3) * (c === 4 ? 1.16 : c === 3 ? .90 : 1);
function near(ch, p) { let best = 9, s = 0, o = 0; for (let k = 0; k < 3; k++) { const a = ch.p[k], d = sub(ch.p[k + 1], a), l = Math.hypot(...d), t = dot(sub(p, a), d) / (l * l), q = clamp(t), e = Math.hypot(...sub(p, along(a, d, q))); if (e < best) { best = e; s = o + (k ? q : Math.min(t, 1)) * l; } o += l; } return [best, s]; }

// Shapes of the palm: a flat block of a hand, thick at the heel and under the thumb, with four knuckles standing out of the back
function palmOf(p) {
  const x = p[0], y = p[1], z = p[2], ax = Math.abs(x);
  let h = sd.box([x * (1 + .9 * clamp(z)) , y + .0035 * (x / .03) ** 2, z], [-.001, -.0005, .006], [.0365 - .0080 * smooth(.0, .05, z), .0138 - .0012 * smooth(.0, -.045, z), .050], .0128);
  h = sd.mix(h, sd.cap([x * .74, y, z], [0, 0, .030], [0, 0, .100], .0185, .0190), .016);
  for (const [i, [rx, ry, rz]] of ROOT.entries()) { h = sd.mix(h, sd.cap(p, [rx, ry - .001, rz + .004], [rx * .62, .001, .026], .0122, .0110), .008); h = sd.mix(h, sd.ell(p, [rx, ry + .0062, rz + .0050], [.0076, .0066, .0098]), .006); if (i < 3) { const n = ROOT[i + 1], m = [(rx + n[0]) / 2, (ry + n[1]) / 2 + .010, (rz + n[2]) / 2 + .002]; h = Math.max(h, -sd.cap(p, m, [m[0], m[1] + .004, m[2] + .016], .0030, .0008)); } }
  h = sd.mix(h, sd.ell(p, [-.0225, -.0125, .008], [.0165, .0140, .031]), .010); h = sd.mix(h, sd.ell(p, [.0215, -.0100, .014], [.0140, .0115, .033]), .010); // the balls of the thumb and of the little finger
  return sd.mix(h, sd.cap(p, [-.026, -.0095, -.036], [.024, -.0110, -.034], .0072, .0066), .009); // and the pad behind the fingers
}
function build(c) {
  // a finger: wide at the root, waisted between its joints, a flat pad under each length of it
  const chain = (p, j) => { let d = sd.cap(p, REST[j].p[0], REST[j].p[3], .024); if (d > .012) return d; d = 9; for (let k = 0; k < 3; k++) { const a = REST[j].p[k], b = REST[j].p[k + 1], r0 = radius(j, k), r1 = radius(j, k + 1), v = sub(b, a), l = Math.hypot(...v), t = dot(sub(p, a), v) / (l * l), q = clamp(t), waist = .0009 * Math.sin(q * PI) * (k === 2 ? -.4 : 1); let s = sd.cap(p, a, b, r0, r1) + waist; const mid = along(a, v, k === 2 ? .62 : .52), low = cross(unit(sub(a, b)), REST[j].n).map(v => j === 4 ? v : -v); s = sd.mix(s, sd.ell(p, along(mid, low, -r1 * .42), [r1 * .86, r1 * .74, l * .46]), .004); if (k < 2) s = sd.mix(s, sd.cap(p, along(along(b, low, r1 * .30), REST[j].n, -.0028), along(along(b, low, r1 * .30), REST[j].n, .0028), r1 * .80), .004); d = k ? sd.mix(d, s, .0035) : s; } return d; };
  const turn = p => Math.atan2(p[1], p[0] * .76), knit = p => { const a = turn(p), over = Math.max(0, p[2] - .083), rib = .0019 * Math.sqrt(Math.abs(Math.cos(a * 12))) * smooth(.0232, .012, over); return (over ? sd.ell([p[0] * .76, p[1], p[2]], [0, 0, .083], [.0257, .0257, .0230]) : sd.cap([p[0] * .76, p[1], p[2]], [0, 0, .062], [0, 0, .104], .0240, .0272)) - rib; }; // nobody is in it, so it is gathered shut at the end
  const cuff = p => Math.max(knit(p), .0670 - p[2]) - .0008, strap = p => Math.max(Math.abs(sd.cap([p[0] * .76, p[1], p[2]], [0, 0, .030], [0, 0, .100], .0186, .0216) - .0026) - .0019, Math.abs(p[2] - .0555) - .0066) - .0006, tab = p => Math.max(Math.abs(sd.cap([p[0] * .76, p[1], p[2]], [0, 0, .030], [0, 0, .100], .0186, .0216) - .0052) - .0015, Math.abs(p[2] - .0555) - .0056, -.0040 - p[1], p[0] - .010 - 9 * (p[1] < 0)) - .0006;
  const cloth = p => { const h = palmOf(p); let f = 9; for (let j = 0; j < 4; j++) f = Math.min(f, chain(p, j)); const pull = smooth(.030, .046, p[2]) * smooth(.066, .058, p[2]); return Math.max(Math.min(sd.mix(h, f, .006), sd.mix(h, chain(p, 4), .012)), p[2] - .088) - .0007 * Math.sin(p[2] * 620 + Math.sin(p[0] * 90) * 1.5) * pull; };
  const list = [cloth, cuff, strap, tab], all = p => Math.min(cloth(p), cuff(p), p[2] > .044 && p[2] < .068 ? Math.min(strap(p), tab(p)) : 9), col = [c.glove, c.cuff, c.strap, c.tab], what = p => { let k = 0, e = 9; list.forEach((f, i) => { const d = f(p); if (d < e) { e = d; k = i; } }); return k; };
  const g = mesh(all, [-.118, -.052, -.172], [.066, .036, .110], .0024, (p, n) => { let o = 0; for (const [h, w] of [[.003, .8], [.008, .6]]) o += Math.max(0, h - all([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h])) / h * w; const v = clamp(1.04 - o * .55, .4, 1), k = what(p), q = col[k]; return [q[0] * v, q[1] * v, q[2] * v, k ? .97 : .90]; }, true);
  // each point follows two bones; bone 0 is the palm, then three to a finger. sewn: how far round to the back it is, which length of
  // the finger it is on (a whole number at each joint), how far from the tip, and whether it is part of the glove itself: what the seams go by
  const P = g.attributes.position, S = new Float32Array(P.count * 4), W = new Float32Array(P.count * 4);
  for (let i = 0; i < P.count; i++) { const p = [P.getX(i), P.getY(i), P.getZ(i)]; let b = 0, e = 9, s = 0; for (let j = 0; j < 5; j++) { const [d, q] = near(REST[j], p); if (d - radius(j, 1) < e) { e = d - radius(j, 1); b = j; s = q; } }
    const T = b === 4, l = T ? TL : SEG.map(v => v * LEN[b]), J = [T ? .008 : .001, l[0], l[0] + l[1]], w = [T ? .024 : .011, .0095, .0085]; let k = s > (J[1] + J[2]) / 2 ? 2 : s > (J[0] + J[1]) / 2 ? 1 : 0; const inside = k ? 1 : smooth(.030, .006, e), t = smooth(J[k] - w[k], J[k] + w[k], s) * inside; S.set([k ? b * 3 + k : 0, b * 3 + k + 1, t, s > J[0] + w[0] * .5 ? b : -1], i * 4);
    const seg = s > l[0] + l[1] ? 2 : s > l[0] ? 1 : 0, a = REST[b].p[seg], up = cross(unit(sub(a, REST[b].p[seg + 1])), REST[b].n), o = dot(sub(p, a), up) * (T ? -1 : 1), f = smooth(-.004, .016, s) * inside, u = seg ? seg + (s - (seg > 1 ? l[0] + l[1] : l[0])) / l[seg] : s / l[0]; W.set([(p[1] + .0015) * (1 - f) + o * f, f > .01 ? u : 0, l[0] + l[1] + l[2] - s, what(p) ? 0 : 1], i * 4); }
  g.setAttribute('skin', new THREE.BufferAttribute(S, 4)); g.setAttribute('sewn', new THREE.BufferAttribute(W, 4)); return g;
}

const frame = (m, a, b, n) => { const z = unit(sub(a, b)), x = n, y = cross(z, x); return m.set(x[0], y[0], z[0], a[0], x[1], y[1], z[1], a[1], x[2], y[2], z[2], a[2], 0, 0, 0, 1); };
const BACK = REST.flatMap(c => [0, 1, 2].map(k => frame(new THREE.Matrix4(), c.p[k], c.p[k + 1], c.n).invert())), M = new THREE.Matrix4(), V = new THREE.Vector3();
// how much air there is between two bones' flesh, a to b and c to d
const apart = (a, b, c, d) => { const u = sub(b, a), v = sub(d, c), w = sub(a, c), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), q = A * C - B * B; let s = q > 1e-12 ? clamp((B * E - C * D) / q) : 0; const t = clamp((B * s + E) / C); s = clamp((B * t - D) / A); return Math.hypot(...sub(along(a, u, s), along(c, v, t))); };
const WAYS = [[0, -1, 0], [-.7, -.7, 0], [0, -.7, .7], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -.7, -.7]];
export class Hand {
  constructor(caps) { // caps: [vec4 xyz + radius] x 32, shared with whatever is held, so fingers darken what they are near
    this.mat = solidMaterial({ hands: true, joints: true, caps }); this.bones = this.mat.uniforms.uB.value; this.caps = caps; this.node = new THREE.Mesh(build({ glove: [.150, .098, .205], cuff: [.40, .345, .27], strap: [.040, .036, .050], tab: [.060, .052, .074] }), this.mat); this.node.frustumCulled = false; this.b = [0, 1, 2, 3].map(() => [.2, .3, .2]); this.tip = null; this.chains = REST;
  }
  // hold: how far each finger wants to close, 0 to 1. touch(p): distance to what is held, in the hand's space
  solve(dt, hold, tip, touch, splay = 1, lock = null) { // lock: exact bends for the first finger, when something is worn on it
    const free = (ch, from, i) => { for (let k = from; k < 3; k++) { const r = radius(i, k + 1) * (i === 4 ? .90 : .97), a = ch.p[k], b = ch.p[k + 1]; for (const t of k ? [.5, 1] : [.62, 1]) if (touch([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]) < r) return false; } return true; };
    this.chains = [0, 1, 2, 3].map(i => { if (!i && lock) { this.b[0] = [...lock]; return finger(0, SPLAY[0] * splay, lock); } const s = SPLAY[i] * splay, h = hold[i], want = [.06 + 1.36 * h, .16 + 1.55 * h, .10 + .95 * h], low = [-.42, .02, .02], got = [low[0], Math.min(want[1], .10), Math.min(want[2], .08)];
      for (let j = 0; j < 3; j++) { const try_ = v => { got[j] = v; return free(finger(i, s, got), j, i); }, n = j ? 9 : 14; let a = low[j]; for (let q = 1; q <= n; q++) { const v = low[j] + (want[j] - low[j]) * q / n; if (try_(v)) a = v; else { let b = v; for (let e = 0; e < 4; e++) { const m = (a + b) / 2; if (try_(m)) a = m; else b = m; } break; } } got[j] = a; }
      const b = this.b[i]; for (let j = 0; j < 3; j++) b[j] = damp(b[j], got[j], got[j] < b[j] ? 55 : 26 - i * 2, dt); for (let q = 0; !this.soft && q < 5 && !free(finger(i, s, b), 0, i); q++) for (let j = 0; j < 3; j++) b[j] += (got[j] - b[j]) * (q === 4 ? 1 : .3); return finger(i, s, b); }); // easing may lag, but never into something, except for the moment after a spin lands (soft), when a jump shows and a touch doesn't
    this.tip = this.tip ? this.tip.map((v, j) => damp(v, tip[j], 40, dt)) : [...tip]; const t = [...this.tip]; let th = thumb(t); for (let q = 0; q < 8 && !free(th, 0, 4); q++) { t[1] -= .0022; t[0] -= .0008; th = thumb(t); }
    const own = c => { let e = 9; for (let i = 0; i < 2; i++) for (let k = 1; k < 3; k++) for (let m = 1; m < 3; m++) e = Math.min(e, apart(c.p[m], c.p[m + 1], this.chains[i].p[k], this.chains[i].p[k + 1]) - (radius(4, m + .5) + radius(i, k + .5)) * .84); return e; }; // nor may it go through the other fingers: it finds the shortest way off them
    for (let q = 0, e = own(th); q < 14 && e < 0; q++) { let best = null; for (const d of WAYS) { const u = along(t, d, .0022), c = thumb(u), f = own(c); if (f > e && free(c, 0, 4)) { e = f; best = [u, c]; } } if (!best) break; [t[0], t[1], t[2]] = best[0]; th = best[1]; } this.shy = (this.shy || [0, 0, 0]).map((v, j) => { const w = t[j] - this.tip[j]; return Math.abs(w) > Math.abs(v) ? w : damp(v, w, 14, dt); }); this.chains.push(thumb(this.tip.map((v, j) => v + this.shy[j])));
    for (const [c, ch] of this.chains.entries()) for (let k = 0; k < 3; k++) this.bones[c * 3 + k + 1].multiplyMatrices(frame(M, ch.p[k], ch.p[k + 1], ch.n), BACK[c * 3 + k]);
  }
  // where the fingers are now, in the world
  place(cam) { const w = this.node.matrixWorld; for (const [c, ch] of this.chains.entries()) for (let k = 0; k < 3; k++) for (const e of [0, 1]) { V.set(...ch.p[k + e]).applyMatrix4(w).sub(cam); this.caps[(c * 3 + k) * 2 + e].set(V.x, V.y, V.z, radius(c, k + e)); } }
}
