// A padded jacket, in one piece: body, shoulders and sleeves run into one another the way cloth does, and hang from the shoulders down over the hips.
// It is cut with the arms held out from the body a little (ARMS), so neither hanging them nor lifting them creases it badly. Everything here is in the chest's space.
import { Piece, AT, SHEET, V, noise, lerp, smooth, clamp, TAU, PI, through } from './clothes.js';
import { sd, mesh } from './util.js';
import * as THREE from './three.module.min.js';

const PELVIS = 0, CHEST = 1, ARM = 3, LEG = 9, UA = .285, FA = .255, gauss = (x, w) => Math.exp(-(x * x) / (w * w));
export const ARMS = { at: [-.012, .366, .142], out: .84 }; // where a sleeve hangs from, and how far out it is held when it is cut
const D = [0, -Math.cos(ARMS.out), Math.sin(ARMS.out)], U = [0, Math.sin(ARMS.out), Math.cos(ARMS.out)]; // down the sleeve, and out of the top of it
// from the chest's space into an arm's own, so the same points can go by either
export const armRest = i => { const s = i ? 1 : -1, Y = V(0, -D[1], -D[2] * s), X = V(1, 0, 0), Z = V().crossVectors(X, Y); return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(ARMS.at[0], ARMS.at[1], ARMS.at[2] * s).invert(); };

const LID = .170; // seen from inside there is nothing above this: that is where your own head is
export const HEM = -.098, NECK = .440, WIDE = .44; // how much of the front, or the back, its picture covers
const G = through([[.450, .062, .078, .074], [.415, .082, .100, .108], [.380, .104, .118, .142], [.320, .126, .132, .160], [.220, .134, .136, .160], [.110, .132, .136, .158], [.010, .138, .144, .165], [-.040, .154, .150, .175], [-.066, .150, .142, .169], [-.110, .158, .148, .176]]);
// it is cut shorter in front than behind, so there is room to sit down in it. low(y, x): the height this bit would be at if it weren't
export const LIFT = .066, front = x => smooth(-.02, .10, x), low = (y, x) => y - LIFT * front(x) * smooth(.12, -.01, y), high = (L, x) => { let y = L; for (let i = 0; i < 12; i++) y = L + LIFT * front(x) * smooth(.12, -.01, y); return y; };
const down = p => (p[0] - ARMS.at[0]) * D[0] + (p[1] - ARMS.at[1]) * D[1] + (Math.abs(p[2]) - ARMS.at[2]) * D[2]; // how far down the sleeve
const parts = (p, arms) => { const [x, y, z] = p, az = Math.abs(z), [f, b, s] = G(Math.min(.450, Math.max(-.11, low(y, x)))), q = ((Math.abs(x) / (x > 0 ? f : b)) ** 2.3 + (az / s) ** 2.3) ** (1 / 2.3), T = (q - 1) * Math.min(f, b, s) * .94; if (!arms) return [T - .013 * smooth(.27, .02, y), 9]; // seen from above it has to widen on the way down, or the top roll hides the rest
 
  const at = k => [ARMS.at[0], ARMS.at[1] + D[1] * k, ARMS.at[2] + D[2] * k], r = [x, y, az]; return [T, sd.mix(sd.mix(sd.cap(r, [-.012, .372, .070], at(0), .062, .066), sd.cap(r, at(0), at(UA), .068, .064), .02), Math.max(sd.cap(r, at(UA), at(UA + FA), .064, .057), down(r) - (UA + FA - .030)), .03)]; };
// the padding: soft rolls between lines of stitching, no two filled quite the same, and the big slack folds that come from wearing it
export const sag = (z, x) => .012 * Math.cos(z * 9) * (x > 0 ? 1 : .4), ROLLS = [.408, .322, .240, .160, .080, .008, -.058], CUFFS = [.040, .122, .204, .286, .368, .450, .528];
const roll = (v, L) => { let i = 0; const dn = L[0] > L[1]; while (i < L.length - 2 && (dn ? v < L[i + 1] : v > L[i + 1])) i++; const t = (v - L[i]) / (L[i + 1] - L[i]); return [i, t]; }, puff = t => t <= 0 || t >= 1 ? 0 : Math.sin(t * PI) ** .55;
function cloth_(p, T, S, o) {
  const [x, y, z] = p, az = Math.abs(z), h = clamp(.5 + .5 * (T - S) / .05), side = z > 0 ? 7 : 0, a = Math.atan2(z, x); let t = 0, s = 0;
  if (h < 1) { const [i, u] = roll(low(y, x) - sag(z, x), ROLLS), n = noise(Math.cos(a) * 1.6 + i * 3.1, Math.sin(a) * 1.6 + i * 1.7); t = puff(u) * .0125 * (.75 + .55 * n) + noise(Math.cos(a) * 2.6 + 4, Math.sin(a) * 2.6 + y * 9) * .0060; const w = Math.abs(Math.sin((y - .10) * 15 + a * 1.4 + noise(a * .7, y * 4) * 2)); t -= .0060 * (1 - w) ** 2 * smooth(.02, .12, Math.abs(z)) * gauss(y - .10, .16); }
  if (h > 0) { const k = down(p), q = Math.atan2(x - ARMS.at[0], (y - ARMS.at[1]) * U[1] + (az - ARMS.at[2]) * U[2]), [i, u] = roll(k, CUFFS), n = noise(Math.cos(q) * 1.5 + i * 2.3 + side, Math.sin(q) * 1.5 + i * 1.3); s = puff(u) * .0100 * (.75 + .6 * n) + noise(Math.cos(q) * 2 + side, Math.sin(q) * 2 + k * 11) * .0050; const under = Math.max(0, Math.cos(q - 2.2)), w = Math.abs(Math.sin(k * 34 + q * .8 + noise(q, k * 5 + side) * 2)); s -= .0085 * (1 - w) ** 1.6 * (gauss(k - UA, .075) * (.35 + under) + .5 * gauss(k - UA - FA + .05, .05) + .4 * gauss(k - .02, .05) * under); }
  return lerp(t, s, h);
}
export function coat(P, { arms = true, step = .0098, tint = [1, 1, 1], rough = .90 } = {}) {
  const f = p => { const [T, S] = parts(p, arms), d = arms ? sd.mix(T, S, .055) : -sd.mix(-T, LID - p[1], .10); const hem = HEM - low(p[1], p[0]); if (d > .03 || d < -.045) return Math.max(d, hem, p[1] - (arms ? NECK : LID)); let o = cloth_(p, T, S); const x = p[0]; if (x > 0) o += .0035 * smooth(.020, .014, Math.abs(p[2])) * smooth(.40, .38, p[1]) - .0030 * gauss(Math.abs(p[2]) - .022, .005); return Math.max(d - o * (arms ? .95 : 1.45), hem, p[1] - NECK); };
  const reach = arms ? .62 : .24, g = mesh(f, [-.19, HEM - .012, -reach], [.19, .50, reach], step, () => [0, 0, 0, 0], true), p = g.attributes.position, n = g.attributes.normal, I = g.index.array, seen = new Map(), a = V(), b = V();
  const [cx, cy, cw, ch] = AT.coat, [sx, sy, sw, sh] = AT.arm, info = []; for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)], [T, S] = parts(q, arms), h = clamp(.5 + .5 * (T - S) / .07), k = down(q), az = Math.abs(q[2]); const [f, b, s] = G(Math.min(.450, Math.max(-.11, low(q[1], q[0])))), r = ((Math.abs(q[0]) / (q[0] > 0 ? f : b)) ** 2.3 + (az / s) ** 2.3) ** (1 / 2.3); info.push({ q, h, k, az, flat: q[2] / lerp(clamp(r, .86, 1.14), 1, smooth(.0, .4, h)), fore: q[0] + n.getX(i) * .004 }); } // flat: where it was before the padding pushed it out
  const bone = ({ q: [x, y, z], h, k, az }) => { const s = z > 0 ? 1 : 0, w = smooth(.15, .85, h) * smooth(-.045, .075, k); if (k > .10 && h > .5) return [ARM + s * 2, ARM + s * 2 + 1, smooth(UA - .075, UA + .075, k)]; if (w > .001) return [CHEST, ARM + s * 2, w]; const lap = smooth(.050, -.050, y) * smooth(-.04, .06, x) * smooth(.0, .060, az) * .22; return lap > 0 ? [PELVIS, LEG + s * 2, lap] : [PELVIS, CHEST, smooth(-.04, .22, y)]; };
  const put = (i, c, ref) => { const { q: [x, y, z], k, flat } = info[i]; let u, v; if (c < 2) { u = c ? .75 - flat / WIDE * .5 : .25 + flat / WIDE * .5; v = (NECK - y) / (NECK - HEM); u = c ? clamp(u, .503, .998) : clamp(u, .002, .497); } else { u = .5 + Math.atan2(x - ARMS.at[0], (y - ARMS.at[1]) * U[1] + (Math.abs(z) - ARMS.at[2]) * U[2]) / TAU; if (u - ref > .5) u -= 1; if (ref - u > .5) u += 1; v = clamp(k / (UA + FA)); }
    const key = i * 4 + c + (u < 0 || u > 1 ? .5 : 0); let at = seen.get(key); if (at !== undefined) return at; at = P.n; seen.set(key, at); const [X, Y, W, H] = c < 2 ? [cx, cy, cw, ch] : [sx, sy, sw, sh]; a.set(x, y, z); b.set(n.getX(i), n.getY(i), n.getZ(i)); P.point(a, b, [...tint, rough], [2 + (X + 1 + clamp(u) * (W - 2)) / SHEET[0], 1 - (Y + 1 + clamp(v) * (H - 2)) / SHEET[1]], bone(info[i])); return at; };
  for (let t = 0; t < I.length; t += 3) { const [i, j, l] = [I[t], I[t + 1], I[t + 2]], A = info[i], B = info[j], C = info[l], c = Math.min(A.k, B.k, C.k) > .035 && A.h + B.h + C.h > 1.8 ? 2 : (A.h + B.h + C.h > 1 ? n.getX(i) + n.getX(j) + n.getX(l) : A.fore + B.fore + C.fore) > 0 ? 0 : 1, ref = c === 2 ? .5 + Math.atan2(A.q[0] - ARMS.at[0], (A.q[1] - ARMS.at[1]) * U[1] + (A.az - ARMS.at[2]) * U[2]) / TAU : 0; P.I.push(put(i, c, ref), put(j, c, ref), put(l, c, ref)); }
}
