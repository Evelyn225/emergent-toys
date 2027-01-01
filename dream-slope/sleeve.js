// The end of your own sleeve, behind the glove you see through your own eyes. It hangs from the wrist: down -y to the elbow, and x is the side that faces up
import * as THREE from './three.module.min.js';
import { Piece, V, lerp, smooth, noise, TAU, PI } from './clothes.js';
import { CUFFS } from './coat.js';
import { along } from './legs.js';

const LONG = .50, L = .54, one = () => [0, 0, 0];
const ring = (P, y, r, thick, tint, o = {}) => P.tube({ path: t => V(Math.cos(t * TAU) * r, y, Math.sin(t * TAU) * r), r: () => thick, m: 8, n: 30, up: V(0, 1, .01), on: 'plain', rough: .9, tint, bone: one, ...o });
export function sleeve(o) {
  const P = new Piece(), sewn = !!o.sew;
  // the same picture the sleeve has on the rider, from the cuff up. Where it is padded, the padding sits between the same lines of stitching
  const fat = k => { let i = 0; while (i < CUFFS.length - 2 && k > CUFFS[i + 1]) i++; const t = (k - CUFFS[i]) / (CUFFS[i + 1] - CUFFS[i]); return t <= 0 || t >= 1 ? 0 : Math.sin(t * PI) ** .55; };
  P.loft({ on: sewn ? 'arm' : 'sleeve', n: 64, m: 48, rough: o.shine ?? .9, tint: sewn ? [1, 1, 1] : o.coat, bone: one, part: [0, 1, 1, 1 - LONG / L], at: (t, a) => {
    const q = (a + .5) * TAU, y = -t * LONG, k = L + y, c = Math.cos(q), d = Math.sin(q), n = noise(c * 1.4 + 3, d * 1.4 + k * 9), f = 1 - Math.abs(Math.sin(y * 46 + d * 1.1 + n * 2));
    const r = lerp(.049, .073, smooth(0, .8, t)) + (sewn ? (o.full ?? 1) * fat(k) * .0095 * (.8 + .4 * n) : .004 * n) - .006 * f * f * smooth(.02, .09, t) * (.4 + .6 * smooth(.5, -1, c)); return V(c * r, y, d * r); } });
  const trim = o.cuff;
  if (trim?.fur) { const c = trim.fur, q = { path: t => V(Math.cos(t * TAU) * .046, -.002, Math.sin(t * TAU) * .046), m: 9, n: 34, on: 'plain', bone: one, up: V(0, 1, .01) }; P.tube({ ...q, r: () => .013, rough: .95, tint: c.map(v => v * .72) }); P.fur('tube', { ...q, r: () => .013, size: [TAU * .013, TAU * .046], tint: c }, .017); }
  else { const c = trim?.band || o.strap; for (const y of [-.004, -.014, -.024]) ring(P, y, .046, .0072, c); }
  return P.geometry();
}
const AIM = new THREE.Vector3(.40, -.70, .59), from = V(), to = V(), back = V(), up = V();
// where it goes: from the wrist, mostly to where your elbow is and partly the way the hand points
export function hang(m, { position: p, quaternion: q }) {
  back.set(0, 0, 1).applyQuaternion(q); from.copy(back).multiplyScalar(.086).add(p); to.copy(AIM).multiplyScalar(1.1).add(back).normalize().multiplyScalar(.3).add(from); return along(m, from, to, up.set(-.25, .9, .35));
}
