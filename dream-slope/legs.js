// Legs, for the rider you see from behind and for the ones you see when you look down: one pair of trousers, cut in two halves the way
// trousers are, each half a sleeve that opens out into its side of the hips, with a seam up the middle. It all hangs in the hips' own space, legs
// straight down, and the bones in it are the rider's: 0 the hips, 9 and 10 the left thigh and shin, 11 and 12 the right.
import * as THREE from './three.module.min.js';
import { Cloth, V, noise, lerp, smooth, clamp, TAU, PI, through, SEW } from './clothes.js';
import { paintRider } from './apparel.js';

export const TH = .435, SH = .420, HIP = [.004, -.030, .080], LEG = 9;
const gauss = (x, w) => Math.exp(-(x * x) / (w * w)), ridge = v => 1.1 - Math.sqrt(Math.sin(v) ** 2 + .035), fold_ = v => 1.09 - Math.sqrt(Math.sin(v) ** 2 + .20), soft = v => .5 + .5 * Math.sin(v);
const pw = (v, p) => Math.sign(v) * Math.abs(v) ** p, FORK = -.170;

// how far down the leg a height is on the sheet, and back
export const CUT = { rise: -.050, foot: -TH - SH - .018 }, tall = (o = CUT) => o.foot + HIP[1] - o.rise;
// one half. a: 0 the front seam, .25 the outside of the leg, .5 the back seam, .75 the inside. t: 0 the waist, 1 the hem
export function half(o = {}) {
  const { rise = CUT.rise, crotch: CROTCH = FORK, foot = CUT.foot, waist = [.100, .112, .140], seat = [.112, .140, .168], thigh = .100, knee = .080, calf = .088, hem = .106, hz = HIP[2], side = 1, slouch = 1, drape = 1, over = .10, stack = .080, pinch = .17 } = o;
  const F = foot + HIP[1], K = -TH + HIP[1], H = through([[rise, ...waist], [rise - .030, lerp(waist[0], seat[0], .55), lerp(waist[1], seat[1], .55), lerp(waist[2], seat[2], .60)], [-.135, ...seat], [-.190, seat[0] * .97, seat[1] * .94, seat[2]], [-.30, thigh, thigh, hz + thigh]]), R = through([[.02, thigh * 1.02], [-.16, thigh * 1.03], [-.30, thigh * .97], [K + .05, knee * 1.05], [K - .03, knee], [K - .15, calf], [F + .10, lerp(calf, hem, .7)], [F, hem]]), k3 = side * 7 + 2;
  const at = (t, a) => { a -= Math.floor(a);
    const y = lerp(rise, F, t), q = a * TAU, c = Math.cos(q), d = Math.sin(q), k = smooth(-.080, -.235, y), n = noise(c * 1.1 + k3, y * 6 + d), n2 = noise(d * 1.3 + 5, y * 11 + c + k3), low = smooth(K, F, y);
    // what the cloth does. It is pushed together behind the knee and in front of the hip, hangs in long folds between, and has nowhere to go at the boot
    let f = ridge((y - K) * 36 + c * 1.2 + n * 2.2) * .019 * gauss(y - K + .005, .070) * (.10 + .90 * Math.max(0, -c)) * slouch;
    f += fold_((y + .19) * 30 + d * 2.0 + n * 1.8) * .020 * gauss(y + .170, .065) * Math.max(0, c) * slouch;
    f += (ridge(y * 26 - q * .5 + n * 2.4) * .021 + soft(y * 58 + q * 1.5 + n2 * 2) * .005) * gauss(y - F - stack, .070) * slouch;
    f += (fold_(q * 1.5 + y * 9.5 + n * 1.5 + k3) * .0230 * smooth(-.18, -.30, y) * (1 - .55 * gauss(y - K, .09)) + fold_(q * 1.5 - y * 8 + n * 1.8 + 1) * .0150 * low + n * .004 + n2 * .002) * drape;
    f *= 1 - .7 * smooth(F + .16, F + .05, y) * Math.max(0, -c); f += .014 * gauss(y - K - .012, .075) * Math.max(0, c) ** 1.5; // the kneecap keeps it full in front when the leg bends
    const [hf, hb, hs] = H(y), [r0] = R(y), r = r0 * (1 - pinch * smooth(F + .20, F + .06, y) * Math.max(0, -c) ** .8) /* flat against the back of the binding */, inner = a > .5, g = f * smooth(rise - .01, rise - .07, y);
    const x0 = (.004 + .010 * low) * k, lx = x0 + c * (r + f), lz = hz + d * (r + f) * .98; let hx, hz_;
    if (inner) { hx = lerp(-hb, hf, (a - .5) * 2); hz_ = 0; } else { hx = pw(c, .94) * ((c > 0 ? hf : hb) + g); hz_ = pw(Math.max(0, d), .90) * (hs + g); }
    let z = lerp(hz_, lz, k); { const rise_ = smooth(CROTCH - .045, CROTCH + .015, y), m = Math.min(a, Math.abs(a - .5)); if (!inner && rise_ > 0) z *= lerp(1, Math.sin(smooth(0, .13, m) * PI / 2), rise_); } /* down to the crotch the halves meet at the seam */ if (inner || z < .03) z = Math.max(z, .006 * smooth(CROTCH, CROTCH - .06, y)); if (inner && y > CROTCH) z = 0; else if (inner) z *= smooth(CROTCH, CROTCH - .05, y);
    return V(lerp(hx, lx, k), y + (t > .955 ? over * Math.max(0, c * r) * (t - .955) / .045 : 0), z);
  };
  const L = LEG + (side > 0 ? 2 : 0), own = p => { const z = Math.abs(p.z), u = p.y - HIP[1] - .34 * p.x; return smooth(.045, -.135, u) * (o.hold ? smooth(rise - .025, rise - .085, p.y) : 1) * Math.max(smooth(0, .070, z), smooth(CROTCH + .005, CROTCH - .085, p.y), 0) * (o.hold ? 1 - smooth(.088, .004, z) * smooth(CROTCH - .042, CROTCH + .020, p.y) : 1); }, w = .080;
  const bone = p => p.y > K + .16 ? [0, L, own(p)] : [L, L + 1, smooth(K + w, K - w, p.y + .10 * (p.x) * gauss(p.y - K, .08))];
  return { at, bone, side, K, F, rise };
}
const ROWS = (h, n) => { const w = y => 1 + 1.3 * gauss(y - h.K, .10) + 1.2 * gauss(y - FORK, .06) + 1.1 * gauss(y - h.F - .06, .08), T = [0]; const N = 400; let s = 0; for (let i = 0; i < N; i++) { s += w(lerp(h.rise, h.F, (i + .5) / N)); T.push(s); } const out = []; let j = 0; for (let i = 0; i <= n; i++) { const g = i / n * s; while (j < N && T[j + 1] < g) j++; out.push(clamp((j + (g - T[j]) / Math.max(1e-6, T[j + 1] - T[j])) / N)); } return out; };
export function pants(P, o = {}) {
  const both = []; for (const s of [-1, 1]) { const h = half({ ...o, side: s }), { rough = .90, n = 74, m = 40, tint } = o; both.push(h);
    P.loft({ on: 'leg', mirror: s, ts: ROWS(h, n), m, rough, bone: h.bone, at: h.at, tint, shade: (t, a, p) => p.y < h.F + .012 ? .86 : 1 });
    P.loft({ on: 'plain', mirror: s, n: 5, m: 28, flip: true, rough: .95, tint: o.lining || [.05, .045, .05], bone: h.bone, at: (t, a) => { const p = h.at(1 - t * .13, a), z = HIP[2]; p.x *= .95; p.z = z + (p.z - z) * .95; return p; } }); // up inside
    if (o.gaiter) P.loft({ on: 'plain', mirror: s, n: 4, m: 24, rough: .95, tint: o.gaiter, bone: h.bone, at: (t, a) => { const q = a * TAU, y = h.F + .045 - t * .075, r = .066 + .003 * soft(y * 260); return V(.006 + Math.cos(q) * r * 1.06, y, HIP[2] + Math.sin(q) * r); } }); }
  P.loft({ on: 'plain', n: 1, m: 36, flip: true, rough: .95, tint: o.lining || [.05, .045, .05], bone: () => [0, 0, 0], at: (t, a) => { const w = o.waist || [.100, .112, .140], q = (a - .25) * TAU, c = Math.cos(q); return V(pw(c, .94) * ((c > 0 ? w[0] : w[1]) - .006), (o.rise ?? CUT.rise) - t * .05, pw(Math.sin(q), .9) * (w[2] - .006)); } });
  return both;
}
// something sewn on: a piece laid over the cloth, standing off it. [a0, a1, t0, t1] is where; skew lets the bottom lean
export function patch(P, h, [a0, a1, t0, t1], { up = .010, on = 'plain', part, tint, rough = .9, n = 14, m = 14, round = .10, puff = .3, skew = 0 } = {}) {
  const D = V(), E = V(), N = V(), e = 2e-3, edge = u => Math.min(1, Math.min(u, 1 - u) / round), rim = u => Math.sqrt(1 - (1 - edge(u)) ** 2), rows = q => [0, .012, .03, .06, ...Array.from({ length: q - 3 }, (_, i) => lerp(.06, .94, (i + 1) / (q - 2))), .94, .97, .988, 1];
  const at = (v, u) => { const t = lerp(t0, t1, v), a = lerp(a0, a1, u) + skew * (v - .5), p = h.at(t, a); D.subVectors(h.at(Math.min(1, t + e), a), h.at(t - e, a)); E.subVectors(h.at(t, a + e), h.at(t, a - e)); N.crossVectors(E, D).normalize(); return p.addScaledVector(N, -.002 + up * rim(u) * rim(v) * (1 + puff * Math.sin(u * PI) * Math.sin(v * PI))); };
  const us = rows(m); return P.loft({ on, part, tint, rough, mirror: h.side, ts: rows(n), m, bone: h.bone, at: (v, a) => { const i = a * m, j = clamp(Math.floor(i), 0, m - 1), all = us; /* closer together at the edges */ const w = a <= 0 ? 0 : a >= 1 ? 1 : .5 - .5 * Math.cos(a * PI); return at(v, w); } });
}

// ---- the bones
const d = V(), X = V(), Y = V(), Z = V(), TM = new THREE.Matrix4();
// a joint between from and to that keeps both lengths and folds towards the pole
export function fold(from, to, la, lb, pole, out) { d.subVectors(to, from); let l = d.length() || 1e-6; d.divideScalar(l); l = clamp(l, Math.abs(la - lb) + .01, (la + lb) * .9985); const c = (la * la - lb * lb + l * l) / (2 * l), h = Math.sqrt(Math.max(0, la * la - c * c)); X.copy(pole).addScaledVector(d, -pole.dot(d)); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); out.copy(from).addScaledVector(d, c).addScaledVector(X, h); return to.copy(from).addScaledVector(d, l); }
export const along = (m, from, to, front, drop) => { Y.subVectors(from, to).normalize(); X.copy(front).addScaledVector(Y, -front.dot(Y)); if (X.lengthSq() < 1e-6) X.set(Y.y, -Y.x, 0); X.normalize(); Z.crossVectors(X, Y); m.makeBasis(X, Y, Z).setPosition(from); if (drop) m.multiply(TM.makeTranslation(0, drop, 0)); return m; };
// a leg's two bones, made to move what hangs in the hips' space
export function limb(B, i, hip, knee, foot, pole, hz = HIP[2], long = 1) { const s = i ? 1 : -1; for (const [m, a, b, drop] of [[B[LEG + i * 2], hip, knee, 0], [B[LEG + i * 2 + 1], knee, foot, TH]]) along(m, a, b, pole).multiply(TM.makeScale(1, long, 1)).multiply(TM.makeTranslation(-HIP[0], drop - HIP[1], -hz * s)); }

// ---- snow trousers, in no colour of their own: the picture is grey, and whoever has them on brings the colour
const Yp = (y, H, o = CUT) => (o.rise - y) / tallOf(o) * H, tallOf = o => o.rise - (o.foot + HIP[1]), wrap = (c, W, f) => { for (const x of [0, W]) { c.save(); c.translate(x, 0); f(); c.restore(); } };
export function shell(cl, { stitch = 'rgba(255,255,255,.34)' } = {}) { return cl.on('leg', (c, h, W, H) => {
  const y = v => Yp(v, H), K = -TH + HIP[1], F = CUT.foot + HIP[1], both = (pts, o) => wrap(c, W, () => { h.save(); h.setTransform(c.getTransform()); SEW.seam(c, h, pts, o); h.restore(); });
  SEW.fill(c, '#e2e2e2', 0, 0, W, H); for (let i = 0; i < 260; i++) { const X = (i * 137.5) % W, Y = (i * 89.3) % H, r = 26 + (i * 13) % 50, n = noise(i * 1.3, 4), g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, n > 0 ? `rgba(255,255,255,${n * .16})` : `rgba(0,0,0,${-n * .13})`); g.addColorStop(1, 'rgba(128,128,128,0)'); c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2); } // washed and sat on
  const knee = [[-.19 * W, y(K + .085)], [0, y(K + .135), .19 * W, y(K + .085)], [.175 * W, y(K - .02), .20 * W, y(K - .125)], [0, y(K - .165), -.20 * W, y(K - .125)], [-.175 * W, y(K - .02), -.19 * W, y(K + .085)]];
  for (const q of [c, h]) for (const x of [0, W]) { q.save(); q.translate(x, 0); SEW.path(q, knee, true); q.fillStyle = q === c ? 'rgba(0,0,0,.20)' : SEW.gray(.14); q.fill(); q.restore(); } both(knee, { w: 4, stitch, both: false }); // a second layer over the knee, cut to bend
  for (const s of [-1, 1]) both([[s * .175 * W, y(K)], [s * .09 * W, y(K + .008)]], { w: 3.5, dark: .3 });
  for (const x of [.25, .75]) SEW.seam(c, h, [[x * W, 0], [x * W, H]], { w: 4.5, stitch, dark: .34 }); // outside and in
  SEW.seam(c, h, [[0, y(-.115)], [.25 * W, y(-.10)]], { w: 3.5, stitch, both: false }); SEW.seam(c, h, [[.25 * W, y(-.10)], [.5 * W, y(-.135)]], { w: 3.5, stitch, both: false });
  SEW.fill(c, 'rgba(0,0,0,.30)', .60 * W, y(F + .15), .30 * W, H); SEW.fill(h, SEW.gray(.12), .60 * W, y(F + .15), .30 * W, H); SEW.seam(c, h, [[.60 * W, H], [.60 * W, y(F + .15)], [.90 * W, y(F + .15)], [.90 * W, H]], { w: 3.5, stitch, both: false }); // where the edges of the board would cut them
  SEW.seam(c, h, [[0, y(F + .030)], [W, y(F + .030)]], { w: 4, stitch }); SEW.fill(c, 'rgba(0,0,0,.12)', 0, y(F + .030), W, H);
  const cr = []; for (let i = 0; i < 40; i++) { const a = noise(i * 2.1, 1), b = noise(i * 3.7, 2), X = W * (.5 + a * .42); cr.push([X, y(K + b * .13), X + W * (.14 + .08 * a), y(K + b * .13 - .012 + .04 * a), 9 * b, 7 + 5 * Math.abs(a)]); } for (let i = 0; i < 34; i++) { const a = noise(i * 1.9, 7), X = (i * 97) % W; cr.push([X, y(F + .05 + .09 * Math.abs(a) * 2), X + 60 + 40 * a, y(F + .05 + .09 * Math.abs(a) * 2 + .012 * a), 14 * a, 7]); } for (let i = 0; i < 16; i++) { const a = noise(i * 2.9, 11), X = W * ((i / 16 + .85) % 1); cr.push([X, y(-.13 + a * .07), X + 40 + 60 * a, y(-.18 + a * .05), 16 * a, 9]); } SEW.creases(h, cr, .60);
}); }
// what goes on them: a pocket on the thigh with a flap over it
export function snowpants(P, o = {}) {
  const both = pants(P, { gaiter: [.05, .05, .06], ...o }), T = h => v => (h.rise - v) / (h.rise - h.F); for (const h of both) { const t = T(h), part = [.04, .36, .24, .50];
    patch(P, h, [.135, .335, t(-.250), t(-.400)], { up: .015, on: 'leg', part, tint: o.tint, rough: o.rough, puff: .55, round: .07 }); patch(P, h, [.125, .345, t(-.236), t(-.290)], { up: .024, on: 'leg', part: [.62, .84, .88, .97], tint: o.tint, rough: o.rough, puff: .1, round: .10, n: 8 }); patch(P, h, [.222, .252, t(-.280), t(-.302)], { up: .031, tint: o.tab || [.05, .05, .055], rough: .6, n: 6, m: 6, round: .2 }); }
  return both;
}
// the front of your jacket, for when you look down it. Nobody else ever sees this one, so it has everything the coat behind you has, but closer: the dark yoke
// with its piping, a flap over the zip, pockets, folds where it gives at the waist and a hem drawn in on a cord
const css = c => '#' + new THREE.Color(...c).getHexString();
const TOP = .190; // there is nothing of you above this, seen from inside: that is where your own head is
export function lap(P, { coat, strap, trim }) {
  const R = through([[TOP, .010, .010, .010], [TOP - .012, .060, .064, .080], [TOP - .055, .110, .124, .142], [.05, .120, .134, .152], [-.03, .126, .142, .162], [-.105, .146, .164, .188], [-.135, .138, .156, .180], [-.150, .127, .146, .168], [-.185, .131, .150, .172]]), bone = p => { const u = smooth(.0, -.13, p.y) * smooth(-.03, .09, p.x) * smooth(.0, .07, Math.abs(p.z)) * .85; return u > 0 ? [0, p.z > 0 ? LEG + 2 : LEG, u] : [0, 1, smooth(-.02, .24, p.y)]; };
  const at = (t, a) => { const y = Math.min(TOP, lerp(.33, -.185, t)), q = (a - .25) * TAU, c = Math.cos(q), d = Math.sin(q), [f, b, z] = R(y), n = noise(c * 1.6 + 4, y * 8 + d * 1.3), n2 = noise(d * 3 + 7, y * 17 + c), up = smooth(-.140, -.105, y); let o = (fold_(y * 25 + d * 2.2 + n * 2.6) * .020 * gauss(y - .005, .085) + fold_(q * 2 + y * 9 + n * 2.4) * .010 + fold_(y * 33 - d * 3.1 + n2 * 2) * .008 * gauss(y - .16, .07)) * smooth(TOP, TOP - .07, y); return V(c * ((c > 0 ? f : b) + o * up + n2 * .002 + ridge(q * 13 + n * 2) * .007 * gauss(y + .125, .020)), y, d * (z + o * up + n * .004)); };
  const shade = (t, a) => { const y = lerp(.33, -.185, t); return .80 + .20 * smooth(0, .010, Math.hypot(y + .150, 0)) - .10 * gauss(y - .02, .03); };
  P.loft({ on: 'torso', n: 90, m: 96, rough: .88, bone, at, shade }); P.loft({ on: 'plain', n: 4, m: 40, flip: true, rough: .95, tint: strap, bone, at: (t, a) => { const p = at(1 - t * .2, a); p.x *= .965; p.z *= .965; return p; } });
  const h = { at, bone: p => bone(p), side: 1 }, T = v => (.33 - v) / .515; for (const s of [-1, 1]) { const a = .25 + s * .115; patch(P, h, [a - .062, a + .062, T(.045), T(-.095)], { up: .012, on: 'torso', part: [.02, .42, .14, .10], tint: [1, 1, 1], rough: .88, puff: .5, round: .08, n: 16, m: 16 }); patch(P, h, [a - .068, a + .068, T(.058), T(.012)], { up: .021, on: 'torso', part: [.02, .42, .14, .10], tint: [.94, .94, .94], rough: .88, puff: .15, round: .10, n: 10, m: 16 }); patch(P, h, [a - .012, a + .012, T(.030), T(.016)], { up: .030, tint: strap, rough: .5, n: 6, m: 6, round: .3 }); }
  P.loft({ on: 'strap', n: 90, m: 6, rough: .6, tint: trim, bone, at: (t, a) => { const p = at(t, .25 + (a - .5) * .016); p.x += .0050 * Math.sin(a * PI) + .0006; return p; } });
  for (const s of [-1, 1]) patch(P, h, [.25 + s * .012 - (s > 0 ? 0 : .016), .25 + s * .012 + (s > 0 ? .016 : 0), T(TOP - .02), T(-.150)], { up: .006, on: 'torso', part: [.02, .40, .05, .14], rough: .88, n: 60, m: 6, round: .3, puff: 0 }); // storm flap either side of the zip
}
const front = (cl, { coat, yoke, trim, strap }) => { cl.on('torso', (c, h, W, H) => { const y = v => (.33 - v) / .515 * H, F = W * .25, st = 'rgba(255,255,255,.28)', edge = Array.from({ length: 65 }, (_, i) => { const a = i / 64, z = Math.abs(Math.sin((a - .25) * TAU)) * .15; return [a * W, y(.205 + .07 * smooth(0, .15, z))]; }); SEW.fill(c, css(coat), 0, 0, W, H);
  for (let i = 0; i < 200; i++) { const X = (i * 137.5) % W, Y = (i * 89.3) % H, r = 20 + (i * 13) % 46, n = noise(i * 1.3, 4), g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, n > 0 ? `rgba(255,255,255,${n * .18})` : `rgba(60,20,0,${-n * .22})`); g.addColorStop(1, 'rgba(128,90,40,0)'); c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2); }
  SEW.path(c, [[0, 0], ...edge, [W, 0]], true); c.fillStyle = css(yoke); c.fill(); SEW.path(c, edge); c.strokeStyle = css(trim); c.lineWidth = 9; c.stroke(); SEW.path(h, edge); h.strokeStyle = SEW.gray(.8); h.lineWidth = 8; h.stroke(); SEW.seam(c, h, edge.map(([X, Y]) => [X, Y + 13]), { w: 3, stitch: st, both: false });
  for (const v of [-.103, -.150]) SEW.seam(c, h, [[0, y(v)], [W, y(v)]], { w: 4, stitch: st, both: false }); SEW.fill(c, css(strap), 0, y(-.162), W, H); SEW.rib(c, h, 0, y(-.162), W, H, 11, .4);
  for (const s of [-1, 1]) SEW.seam(c, h, [[F + s * W * .20, y(.20)], [F + s * W * .19, y(.05), F + s * W * .215, y(-.103)]], { w: 4, stitch: st });
  const cr = []; for (let i = 0; i < 70; i++) { const a = noise(i * 2.3, 5), b = noise(i * 1.7, 9), X = (i * 61) % W, Y = y(.03 + b * .19); cr.push([X, Y, X + 90 + 70 * a, Y + 34 * b, 18 * a, 6 + 5 * Math.abs(b)]); } for (let i = 0; i < 90; i++) { const a = noise(i * 1.9, 3), X = i / 90 * W; cr.push([X, y(-.108), X + 10 * a, y(-.130 - .012 * Math.abs(a)), 3 * a, 4]); } SEW.creases(h, cr, .55); }).on('strap', (c, h, W, H) => { SEW.fill(c, '#3a3a3c', 0, 0, W, H); for (let i = 0; i < H; i += 4) { SEW.fill(c, '#ffffff', W * .30 + (i / 4 & 1) * W * .12, i, W * .28, 2.4); SEW.fill(h, SEW.gray(.9), W * .30 + (i / 4 & 1) * W * .12, i, W * .28, 2.4); } }); return cl; };
// everybody in the same kind of trousers has the same picture
let sheet; export const cloth = o => sheet ??= paintRider(front(shell(new Cloth()), o)).texture();

// ---- how you stand, seen from inside. Everything is in the board's own space: e is your eye, v which way you look. Your hips stay just behind
// what you can see and your knees go out over your toes, so looking down you see both legs all the way to the board
export const SIT = { eye: -.22, air: -.32 }; // how far along the board your head is, riding and stretched out in the air: over your feet, which are at -.49 and -.02
export const POSE = { hips: V(), neck: V(), knees: [V(), V()], open: 0, bow: .25 };
export function below(e, v) {
  const l = Math.hypot(v.x, v.z) || 1, x = v.x / l, z = v.z / l, side = Math.abs(x), back = .08 + .15 * side, p = POSE; let a = Math.atan2(-z, x); if (a < -PI / 2) a += TAU;
  p.hips.set(Math.min(.70 * Math.max(0, -x), e.x - .06 * (1 - side) - x * back), clamp(e.y - .56, .36, .92), e.z - z * back - .10 * side); p.neck.set(e.x - .05 - x * .16, e.y - .20, e.z - z * .20); p.knees[0].set(1, .35, -.12); p.knees[1].set(1, .35, .22); p.open = .29 * a; return p;
}
