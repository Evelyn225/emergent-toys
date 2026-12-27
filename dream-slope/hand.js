// One hand that belongs to nobody: a glove with fifteen joints. The fingers close until they touch what they hold
// and get out of the way of anything that swings past; the thumb reaches for exact points.
// A right hand's own space: fingers along -z, palm down (-y), thumb on -x.
import * as THREE from './three.module.min.js';
import { sd, mesh, clamp, smooth, damp } from './util.js';
import { solidMaterial } from './shaders.js';

const ROOT = [[-.0335, .001, -.046], [-.0113, .003, -.052], [.0110, .001, -.049], [.0315, -.003, -.040]], LEN = [.97, 1.07, 1, .80], SEG = [.043, .028, .023], SPLAY = [-.10, -.02, .06, .17], R0 = .0112, R1 = .0088; // first finger to little finger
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

function build(c) {
  const palm = p => {
    let h = sd.mix(sd.cap(p, [0, 0, .010], [0, 0, .080], .0235, .0225) , sd.cap([p[0] * .62, p[1], p[2]], [0, -.001, -.010], [0, 0, .085], .0165, .0175), .012);
    for (const [x, y, z] of ROOT) h = sd.mix(h, sd.cap(p, [x, y - .001, z + .004], [x * .55, 0, .040], .0130, .0150), .010);
    h = sd.mix(h, sd.ell(p, [-.022, -.0125, .012], [.0165, .0135, .032]), .010); return sd.mix(h, sd.ell(p, [.022, -.0110, .012], [.0145, .0120, .034]), .010);
  };
  const chain = (p, j) => { let d = 9; for (let k = 0; k < 3; k++) { const s = sd.cap(p, REST[j].p[k], REST[j].p[k + 1], radius(j, k), radius(j, k + 1)); d = k ? sd.mix(d, s, .003) : s; } return d; };
  const cuff = p => Math.max(sd.cap([p[0] * .76, p[1], p[2]], [0, 0, .066], [0, 0, .100], .0272, .0296) + .0009 * Math.cos(p[2] * 900), Math.abs(p[2] - .080) - .012);
  const cloth = p => { const h = palm(p); let f = 9; for (let j = 0; j < 4; j++) f = Math.min(f, chain(p, j)); return Math.max(Math.min(sd.mix(h, f, .007), sd.mix(h, chain(p, 4), .013)), p[2] - .088) - .0005 * Math.sin(p[2] * 190 + Math.sin(p[0] * 90) * 1.5) * smooth(.030, .050, p[2]); }, all = p => Math.min(cloth(p), cuff(p));
  const g = mesh(all, [-.118, -.052, -.172], [.066, .034, .100], .0026, (p, n) => { let o = 0; for (const [h, w] of [[.003, .8], [.008, .6]]) o += Math.max(0, h - all([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h])) / h * w; const v = clamp(1.04 - o * .5, .45, 1), q = p[2] > .0905 ? [.012, .012, .016] : cuff(p) < cloth(p) ? c.cuff : c.glove; return [q[0] * v, q[1] * v, q[2] * v, .97]; });
  // each point follows two bones; bone 0 is the palm, then three to a finger
  const P = g.attributes.position, S = new Float32Array(P.count * 4);
  for (let i = 0; i < P.count; i++) { const p = [P.getX(i), P.getY(i), P.getZ(i)]; let b = 0, e = 9, s = 0; for (let j = 0; j < 5; j++) { const [d, q] = near(REST[j], p); if (d - radius(j, 1) < e) { e = d - radius(j, 1); b = j; s = q; } }
    const T = b === 4, l = T ? TL : SEG.map(v => v * LEN[b]), J = [T ? .008 : .001, l[0], l[0] + l[1]], w = [T ? .024 : .011, .0095, .0085]; let k = s > (J[1] + J[2]) / 2 ? 2 : s > (J[0] + J[1]) / 2 ? 1 : 0; const inside = k ? 1 : smooth(.030, .006, e), t = smooth(J[k] - w[k], J[k] + w[k], s) * inside; S.set([k ? b * 3 + k : 0, b * 3 + k + 1, t, s > J[0] + w[0] * .5 ? b : -1], i * 4); }
  g.setAttribute('skin', new THREE.BufferAttribute(S, 4)); return g;
}

const frame = (m, a, b, n) => { const z = unit(sub(a, b)), x = n, y = cross(z, x); return m.set(x[0], y[0], z[0], a[0], x[1], y[1], z[1], a[1], x[2], y[2], z[2], a[2], 0, 0, 0, 1); };
const BACK = REST.flatMap(c => [0, 1, 2].map(k => frame(new THREE.Matrix4(), c.p[k], c.p[k + 1], c.n).invert())), M = new THREE.Matrix4(), V = new THREE.Vector3();
export class Hand {
  constructor(caps) { // caps: [vec4 xyz + radius] x 32, shared with whatever is held, so fingers darken what they are near
    this.mat = solidMaterial({ hands: true, joints: true, caps }); this.bones = this.mat.uniforms.uB.value; this.caps = caps; this.node = new THREE.Mesh(build({ glove: [.135, .090, .195], cuff: [.62, .54, .42] }), this.mat); this.node.frustumCulled = false; this.b = [0, 1, 2, 3].map(() => [.2, .3, .2]); this.tip = null; this.chains = REST;
  }
  // hold: how far each finger wants to close, 0 to 1. touch(p): distance to what is held, in the hand's space
  solve(dt, hold, tip, touch, splay = 1, lock = null) { // lock: exact bends for the first finger, when something is worn on it
    const free = (ch, from, i) => { for (let k = from; k < 3; k++) { const r = radius(i, k + 1) * (i === 4 ? .90 : .97), a = ch.p[k], b = ch.p[k + 1]; for (const t of k ? [.5, 1] : [.62, 1]) if (touch([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]) < r) return false; } return true; };
    this.chains = [0, 1, 2, 3].map(i => { if (!i && lock) { this.b[0] = [...lock]; return finger(0, SPLAY[0] * splay, lock); } const s = SPLAY[i] * splay, h = hold[i], want = [.06 + 1.36 * h, .16 + 1.55 * h, .10 + .95 * h], low = [-.42, .02, .02], got = [low[0], Math.min(want[1], .10), Math.min(want[2], .08)];
      for (let j = 0; j < 3; j++) { const try_ = v => { got[j] = v; return free(finger(i, s, got), j, i); }, n = j ? 9 : 14; let a = low[j]; for (let q = 1; q <= n; q++) { const v = low[j] + (want[j] - low[j]) * q / n; if (try_(v)) a = v; else { let b = v; for (let e = 0; e < 4; e++) { const m = (a + b) / 2; if (try_(m)) a = m; else b = m; } break; } } got[j] = a; }
      const b = this.b[i]; for (let j = 0; j < 3; j++) b[j] = damp(b[j], got[j], got[j] < b[j] ? 55 : 26 - i * 2, dt); for (let q = 0; q < 5 && !free(finger(i, s, b), 0, i); q++) for (let j = 0; j < 3; j++) b[j] += (got[j] - b[j]) * (q === 4 ? 1 : .3); return finger(i, s, b); }); // easing may lag, but never into something
    this.tip = this.tip ? this.tip.map((v, j) => damp(v, tip[j], 40, dt)) : [...tip]; const t = [...this.tip]; let th = thumb(t); for (let q = 0; q < 8 && !free(th, 0, 4); q++) { t[1] -= .0022; t[0] -= .0008; th = thumb(t); } this.shy = (this.shy || [0, 0, 0]).map((v, j) => { const w = t[j] - this.tip[j]; return Math.abs(w) > Math.abs(v) ? w : damp(v, w, 14, dt); }); this.chains.push(thumb(this.tip.map((v, j) => v + this.shy[j])));
    for (const [c, ch] of this.chains.entries()) for (let k = 0; k < 3; k++) this.bones[c * 3 + k + 1].multiplyMatrices(frame(M, ch.p[k], ch.p[k + 1], ch.n), BACK[c * 3 + k]);
  }
  // where the fingers are now, in the world
  place(cam) { const w = this.node.matrixWorld; for (const [c, ch] of this.chains.entries()) for (let k = 0; k < 3; k++) for (const e of [0, 1]) { V.set(...ch.p[k + e]).applyMatrix4(w).sub(cam); this.caps[(c * 3 + k) * 2 + e].set(V.x, V.y, V.z, radius(c, k + e)); } }
}
