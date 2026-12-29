// One hand that belongs to nobody: a glove with fifteen joints. The fingers close until they touch what they hold
// and get out of the way of anything that swings past; the thumb reaches for exact points.
// A right hand's own space: fingers along -z, palm down (-y), thumb on -x.
import * as THREE from './three.module.min.js';
import { sd, mesh, clamp, smooth, damp } from './util.js';
import { solidMaterial } from './shaders.js';

const PI = Math.PI, ROOT = [[-.0335, .001, -.046], [-.0113, .003, -.052], [.0110, .001, -.049], [.0315, -.003, -.040]], LEN = [.93, 1.03, .97, .77], SEG = [.044, .028, .022], SPLAY = [-.10, -.02, .06, .17], R0 = .0110, R1 = .0086; // first finger to little finger
const TB = [-.026, -.009, .030], TL = [.044, .032, .024];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], along = (a, d, l) => [a[0] + d[0] * l, a[1] + d[1] * l, a[2] + d[2] * l], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

// a chain is { p: four joints, n: the axis it bends about }
export function finger(i, splay, bends) { const p = [ROOT[i]], c = Math.cos(splay), s = Math.sin(splay); let a = 0; for (let k = 0; k < 3; k++) { a += bends[k]; p.push(along(p[k], [s * Math.cos(a), -Math.sin(a), -c * Math.cos(a)], SEG[k] * LEN[i])); } return { p, n: [c, 0, s] }; }
// A thumb has three angles and they are all it has: how far out it stands from the hand, how far it hangs below the palm, and how
// much it folds (the end joint goes along with the knuckle). Each stays where a real one can go and no quicker than one goes
export const THUMB = [[-.10, 1.08], [-1.08, -.16], [.08, .70]], QUICK = [11, 11, 12], HURRY = 20, TIP = .85;
export function pose(q) {
  const c = Math.cos(q[1]), u = [-Math.sin(q[0]) * c, Math.sin(q[1]), -Math.cos(q[0]) * c], out = [-.80, -.35, .45], pole = unit(along(out, u, -dot(out, u))), p = [TB];
  for (const [k, f] of [0, q[2], q[2] * (1 + TIP)].entries()) p.push(along(p[k], along(u.map(v => v * Math.cos(f)), pole, -Math.sin(f)), TL[k])); return { p, n: unit(cross(pole, u)) };
}
const within = q => q.map((v, i) => clamp(v, ...THUMB[i]));
// the angles that put its tip there, or as near as it goes. It would sooner be open than curled up
export function aim(tip, q = [.7, -.4, .3]) {
  const cost = q => { const e = sub(pose(q).p[3], tip); return dot(e, e) + 2e-6 * q[2] * q[2]; }; let e = cost(q), step = .24; for (let n = 0; n < 60 && step > .0012; n++) { let best = null; for (let i = 0; i < 3; i++) for (const s of [step, -step]) { const r = [...q]; r[i] = clamp(r[i] + s, ...THUMB[i]); const f = cost(r); if (f < e) { e = f; best = r; } } if (best) q = best; else step *= .5; } return q;
}
export const thumb = tip => pose(aim(tip));
const REST = [...[0, 1, 2, 3].map(i => finger(i, SPLAY[i] * 1.25, [.10, .10, .08])), thumb([-.092, -.030, -.040])];
const radius = (c, k) => (R0 + (R1 - R0) * k / 3) * (c === 4 ? 1.12 : c === 3 ? .90 : 1);
function near(ch, p) { let best = 9, s = 0, o = 0; for (let k = 0; k < 3; k++) { const a = ch.p[k], d = sub(ch.p[k + 1], a), l = Math.hypot(...d), t = dot(sub(p, a), d) / (l * l), q = clamp(t), e = Math.hypot(...sub(p, along(a, d, q))); if (e < best) { best = e; s = o + (k ? q : Math.min(t, 1)) * l; } o += l; } return [best, s]; }

// Shapes of the palm: a flat block of a hand, thick at the heel and under the thumb, with four knuckles standing out of the back
function palmOf(p) {
  const x = p[0], y = p[1], z = p[2], ax = Math.abs(x);
  let h = sd.box([x * (1 + .9 * clamp(z)) , y + .0035 * (x / .03) ** 2, z], [-.001, -.0005, .006], [.0365 - .0080 * smooth(.0, .05, z), .0138 - .0012 * smooth(.0, -.045, z), .050], .0128);
  h = sd.mix(h, sd.cap([x * .74, y, z], [0, 0, .030], [0, 0, .100], .0185, .0190), .016);
  for (const [rx, ry, rz] of ROOT) { h = sd.mix(h, sd.cap(p, [rx, ry - .001, rz + .004], [rx * .62, .001, .026], .0122, .0110), .008); h = sd.mix(h, sd.ell(p, [rx, ry + .0040, rz + .0060], [.0095, .0074, .0130]), .012); }
  h = sd.mix(h, sd.ell(p, [-.0225, -.0125, .008], [.0165, .0140, .031]), .016); h = sd.mix(h, sd.ell(p, [.0215, -.0100, .014], [.0140, .0115, .033]), .016); // the balls of the thumb and of the little finger
  return sd.mix(h, sd.cap(p, [-.026, -.0095, -.036], [.024, -.0110, -.034], .0072, .0066), .009); // and the pad behind the fingers
}
function build(c) {
  // a finger: one tapering tube, a shade fuller under the tip. Lumps at the joints look like age, not like a glove
  const chain = (p, j) => { let d = sd.cap(p, REST[j].p[0], REST[j].p[3], .024); if (d > .012) return d; d = 9; for (let k = 0; k < 3; k++) { const s = sd.cap(p, REST[j].p[k], REST[j].p[k + 1], radius(j, k), radius(j, k + 1)); d = Math.min(d, s); /* (rounding these together would swell every joint) */ } const a = REST[j].p[2], b = REST[j].p[3], low = cross(unit(sub(a, b)), REST[j].n).map(v => j === 4 ? v : -v), r1 = radius(j, 3); return sd.mix(d, sd.ell(p, along(along(a, sub(b, a), .72), low, r1 * .22), [r1 * .92, r1 * .86, TL[2] * .50]), .006); };
  const turn = p => Math.atan2(p[1], p[0] * .76), knit = p => { const a = turn(p), over = Math.max(0, p[2] - .083), rib = .0019 * Math.sqrt(Math.abs(Math.cos(a * 12))) * smooth(.0232, .012, over); return (over ? sd.ell([p[0] * .76, p[1], p[2]], [0, 0, .083], [.0257, .0257, .0230]) : sd.cap([p[0] * .76, p[1], p[2]], [0, 0, .062], [0, 0, .104], .0240, .0272)) - rib; }; // nobody is in it, so it is gathered shut at the end
  const cuff = p => Math.max(knit(p), .0670 - p[2]) - .0008, strap = p => Math.max(Math.abs(sd.cap([p[0] * .76, p[1], p[2]], [0, 0, .030], [0, 0, .100], .0186, .0216) - .0026) - .0019, Math.abs(p[2] - .0555) - .0066) - .0006, tab = p => Math.max(Math.abs(sd.cap([p[0] * .76, p[1], p[2]], [0, 0, .030], [0, 0, .100], .0186, .0216) - .0052) - .0015, Math.abs(p[2] - .0555) - .0056, -.0040 - p[1], p[0] - .010 - 9 * (p[1] < 0)) - .0006;
  const cloth = p => { const h = palmOf(p); let f = 9; for (let j = 0; j < 4; j++) f = Math.min(f, chain(p, j)); const pull = smooth(.030, .046, p[2]) * smooth(.066, .058, p[2]); return Math.max(Math.min(sd.mix(h, f, .009), sd.mix(h, chain(p, 4), .018)), p[2] - .088) - .0007 * Math.sin(p[2] * 620 + Math.sin(p[0] * 90) * 1.5) * pull; };
  const list = [cloth, cuff, strap, tab], all = p => Math.min(cloth(p), cuff(p), p[2] > .044 && p[2] < .068 ? Math.min(strap(p), tab(p)) : 9), col = [c.glove, c.cuff, c.strap, c.tab], what = p => { let k = 0, e = 9; list.forEach((f, i) => { const d = f(p); if (d < e) { e = d; k = i; } }); return k; };
  const g = mesh(all, [-.118, -.052, -.172], [.066, .036, .110], .0024, (p, n) => { let o = 0; for (const [h, w] of [[.003, .8], [.008, .6]]) o += Math.max(0, h - all([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h])) / h * w; const v = clamp(1.04 - o * .55, .4, 1), k = what(p), q = col[k]; return [q[0] * v, q[1] * v, q[2] * v, k ? .97 : .90]; }, true);
  // each point follows two bones; bone 0 is the palm, then three to a finger. sewn: how far round to the back it is, which length of
  // the finger it is on (a whole number at each joint), how far from the tip, and whether it is part of the glove itself: what the seams go by
  const P = g.attributes.position, S = new Float32Array(P.count * 4), W = new Float32Array(P.count * 4);
  for (let i = 0; i < P.count; i++) { const p = [P.getX(i), P.getY(i), P.getZ(i)]; let b = 0, e = 9, e2 = 9, s = 0; for (let j = 0; j < 5; j++) { const [d, q] = near(REST[j], p), o = d - radius(j, 1); if (o < e) { e2 = e; e = o; b = j; s = q; } else e2 = Math.min(e2, o); }
    const T = b === 4, l = T ? TL : SEG.map(v => v * LEN[b]), J = [T ? .008 : .001, l[0], l[0] + l[1]], w = [T ? .024 : .011, .0095, .0085]; const near_ = smooth(.022, .005, e), k = near_ < 1 ? 0 : s > J[2] - w[2] ? 2 : s > J[1] - w[1] ? 1 : 0, inside = k ? 1 : near_ * (s > J[1] - w[1] ? 1 : smooth(0, .007, e2 - e)) /* where two of them meet the skin stays with the palm, or it tears */, t = smooth(J[k] - w[k], J[k] + w[k], s) * inside; S.set([k ? b * 3 + k : 0, b * 3 + k + 1, t, s > J[0] + w[0] * .5 ? b : -1], i * 4);
    const seg = s > l[0] + l[1] ? 2 : s > l[0] ? 1 : 0, a = REST[b].p[seg], up = cross(unit(sub(a, REST[b].p[seg + 1])), REST[b].n), o = dot(sub(p, a), up) * (T ? -1 : 1), f = smooth(-.004, .016, s) * inside, u = seg ? seg + (s - (seg > 1 ? l[0] + l[1] : l[0])) / l[seg] : s / l[0]; W.set([(p[1] + .0015) * (1 - f) + o * f, f > .01 ? u : 0, l[0] + l[1] + l[2] - s, what(p) ? 0 : 1], i * 4); }
  g.setAttribute('skin', new THREE.BufferAttribute(S, 4)); g.setAttribute('sewn', new THREE.BufferAttribute(W, 4)); return g;
}

const frame = (m, a, b, n) => { const z = unit(sub(a, b)), x = n, y = cross(z, x); return m.set(x[0], y[0], z[0], a[0], x[1], y[1], z[1], a[1], x[2], y[2], z[2], a[2], 0, 0, 0, 1); };
const BACK = REST.flatMap(c => [0, 1, 2].map(k => frame(new THREE.Matrix4(), c.p[k], c.p[k + 1], c.n).invert())), M = new THREE.Matrix4(), V = new THREE.Vector3();
// how much air there is between two bones' flesh, a to b and c to d
const apart = (a, b, c, d) => { const u = sub(b, a), v = sub(d, c), w = sub(a, c), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), q = A * C - B * B; let s = q > 1e-12 ? clamp((B * E - C * D) / q) : 0; const t = clamp((B * s + E) / C); s = clamp((B * t - D) / A); return Math.hypot(...sub(along(a, u, s), along(c, v, t))); };
const TENDON = .66;
const GLOVE = [[.150, .098, .205], [.40, .345, .27], [.040, .036, .050], [.060, .052, .074]]; export const MITT = { glove: GLOVE[0], cuff: GLOVE[1], strap: GLOVE[2], tab: GLOVE[3], palm: [.128, .086, .138] };
export class Hand {
  constructor(caps) { // caps: [vec4 xyz + radius] x 32, shared with whatever is held, so fingers darken what they are near
    this.mat = solidMaterial({ hands: true, joints: true, caps }); this.bones = this.mat.uniforms.uB.value; this.caps = caps; this.node = new THREE.Mesh(build(MITT), this.mat); this.node.frustumCulled = false; this.b = [0, 1, 2, 3].map(() => [.2, .3, .2]); this.th = null; this.chains = REST;
  }
  // another pair: glove, cuff, strap, tab, and the leather of the palm. What each point is made of can be told from the colour it was given
  wear(c) { const C = this.node.geometry.attributes.color, was = this.was ??= C.array.slice(), to = [c.glove, c.cuff, c.strap, c.tab], unit_ = q => { const l = Math.hypot(...q); return q.map(v => v / l); }, from = GLOVE.map(unit_); this.mat.uniforms.uLea.value.set(...c.palm);
    this.kind ??= Uint8Array.from({ length: C.count }, (_, i) => { const q = unit_([was[i * 4], was[i * 4 + 1], was[i * 4 + 2]]); let k = 0, e = -1; from.forEach((f, j) => { const d = dot(f, q); if (d > e && (was[i * 4 + 3] < .95) === !j) { e = d; k = j; } }); return k; }); for (let i = 0; i < C.count; i++) { const k = this.kind[i], v = was[i * 4] / GLOVE[k][0]; for (let j = 0; j < 3; j++) C.array[i * 4 + j] = to[k][j] * v; } C.needsUpdate = true; }
  // hold: how far each finger wants to close, 0 to 1. touch(p): distance to what is held, in the hand's space
  solve(dt, hold, tip, touch, splay = 1, lock = null) { // lock: exact bends for the first finger, when something is worn on it
    const free = (ch, from, i, pad = 1) => { for (let k = from; k < 3; k++) { const r = radius(i, k + 1) * (i === 4 ? .90 : .97) * pad, a = ch.p[k], b = ch.p[k + 1]; for (const t of k ? [.25, .5, .75, 1] : [.62, .8, 1]) if (touch([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]) < r) return false; } return true; };
    this.chains = [0, 1, 2, 3].map(i => { if (!i && lock) { this.b[0] = [...lock]; return finger(0, SPLAY[0] * splay, lock); } const s = SPLAY[i] * splay, h = hold[i], want = [.04 + 1.36 * h, .12 + 1.62 * h], low = [-.30, .03], got = [low[0], .08, .08 * TENDON];
      for (let j = 0; j < 2; j++) { const try_ = v => { got[j] = v; if (j) got[2] = v * TENDON; return free(finger(i, s, got), j, i); }, n = j ? 11 : 14; let a = low[j]; for (let q = 1; q <= n; q++) { const v = low[j] + (want[j] - low[j]) * q / n; if (try_(v)) a = v; else { let b = v; for (let e = 0; e < 4; e++) { const m = (a + b) / 2; if (try_(m)) a = m; else b = m; } break; } } try_(a); }
      const b = this.b[i]; for (let j = 0; j < 3; j++) b[j] += clamp(damp(b[j], got[j], got[j] < b[j] && !this.soft ? 60 : 26 - i * 2, dt) - b[j], (this.soft ? -17 : -45) * dt, 17 * dt); for (let q = 1; !this.soft && q < 6 && !free(finger(i, s, b), 0, i, .87); q++) for (let j = 0; j < 3; j++) b[j] += (got[j] - b[j]) * (q === 5 ? 1 : .25); return finger(i, s, b); }); // a finger only goes so fast: brushing something for a frame doesn't show, a jump does. But it is never deep in anything, except for the moment after a spin lands (soft)
    const room = c => { let e = 9; for (let k = 0; k < 3; k++) for (const u of k ? [.25, .5, .75, 1] : [.75, 1]) e = Math.min(e, touch(c.p[k].map((v, j) => v + (c.p[k + 1][j] - v) * u)) - radius(4, k + 1) * .90); return e; };
    const own = c => { let e = 9; for (let i = 0; i < 2; i++) for (let k = 1; k < 3; k++) for (let m = 1; m < 3; m++) e = Math.min(e, apart(c.p[m], c.p[m + 1], this.chains[i].p[k], this.chains[i].p[k + 1]) - (radius(4, m + .5) + radius(i, k + .5)) * .84); return e; }; // it may not go through the thing, nor through the other fingers: it finds the shortest way off them
    const clear = q => { const c = pose(q), a = room(c); return a < -.02 ? a : Math.min(a, own(c)); };
    let q = this.want = aim(tip, this.want?.map((v, i) => clamp(v, THUMB[i][0] + .05, THUMB[i][1] - .05))); for (let n = 0, e = clear(q); n < 22 && e < 0; n++) { let best = null; for (const l of [.03, .12]) { if (best) break; for (let i = 0; i < 3; i++) for (const s of [l, -l]) { const r = [...q]; r[i] += s; const w = within(r), f = clear(w); if (f > e + 1e-5) { e = f; best = w; } } } if (!best) break; q = best; }
    const was = this.th || q; if (clear(q) < Math.min(-.0004, clear(was))) q = was; /* no way out from there: stay put */ let now = was.map((v, i) => v + clamp(damp(v, q[i], 30, dt) - v, -QUICK[i] * dt, QUICK[i] * dt)); for (let n = 1, e = clear(now), go = now; !this.soft && n < 6 && e < -.0018; n++) { go = go.map((v, i) => was[i] + clamp(v + (q[i] - v) * (n === 5 ? 1 : .3) - was[i], -HURRY * dt, HURRY * dt)); const f = clear(go); if (f > e) { e = f; now = go; } } this.th = now; this.chains.push(pose(now));
    for (const [c, ch] of this.chains.entries()) for (let k = 0; k < 3; k++) this.bones[c * 3 + k + 1].multiplyMatrices(frame(M, ch.p[k], ch.p[k + 1], ch.n), BACK[c * 3 + k]);
  }
  // where the fingers are now, in the world
  place(cam) { const w = this.node.matrixWorld; for (const [c, ch] of this.chains.entries()) for (let k = 0; k < 3; k++) for (const e of [0, 1]) { V.set(...ch.p[k + e]).applyMatrix4(w).sub(cam); this.caps[(c * 3 + k) * 2 + e].set(V.x, V.y, V.z, radius(c, k + e)); } }
}
