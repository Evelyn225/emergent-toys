// The outfits. Each is one look: a few colours, the same accents again and again, and one piece that everything else is there for.
import { Piece, Cloth, SEW, AT, V, through, section, noise, lerp, smooth, clamp, TAU, PI } from './clothes.js';
import { clipParts } from './wardrobe.js';
import { pants, patch, HIP, TH, SH } from './legs.js';

export const PELVIS = 0, CHEST = 1, HEAD = 2, ARM = 3, HAND = 7, LEG = 9, BOARD = 13, SCARF = 14, UA = .285, FA = .255;
const gauss = (x, w) => Math.exp(-(x * x) / (w * w)), ridge = v => 1 - Math.abs(Math.sin(v)) ** .7;
const waist = p => [PELVIS, CHEST, smooth(-.03, .17, p.y)], bent = (up, at, w) => p => [up, up + 1, smooth(at + w, at - w, p.y)], on = b => () => [b, b, 0], angle = a => (a - .25) * TAU; const round_ = (q, k, v, o = 3) => noise(Math.cos(q) * k + o, v + Math.sin(q) * k); // noise that meets itself on the other side

// ---- pieces more than one outfit is cut from
// the top under the jacket: close to the body, and in at the waist
export function top(P, o = {}) { const R = through([[.34, .11, .11, .150], [.24, .105, .10, .140], [.14, .094, .090, .122], [.06, .085, .084, .112], [-.01, .088, .092, .118], [-.060, .084, .094, .118]]); P.loft({ on: 'under', n: 16, m: 32, rough: .93, bone: waist, at: (t, a) => { const y = lerp(.30, -.060, t); return section(y, R(y), a, .94, ridge(y * 40 + round_(a * TAU, 1.4, y * 9) * 1.4) * .003 * gauss(y + .02, .07)); }, ...o }); }
// a short jacket. hem: how high it ends. Sewn across in a few places, and gathered into a band at the bottom
export function jacket(P, { hem = .115, seams = 4, puff = .011, rough = .42 } = {}) {
  const R = through([[.468, .074, .080, .084], [.448, .080, .088, .096], [.425, .092, .104, .122], [.395, .108, .120, .152], [.350, .125, .134, .172], [.270, .140, .142, .182], [.190, .142, .142, .180], [hem + .035, .136, .136, .170], [hem + .012, .122, .122, .152], [hem - .020, .119, .119, .147]]);
  const fold = (y, a) => { const q = angle(a), f = Math.abs(Math.sin(q)); return ridge((y - .3) * 21 + f * 3.4 + round_(q, 1.3, y * 7) * 1.8) * .0075 * gauss(y - .245, .085) * smooth(.45, .95, f) + round_(q, 1.7, y * 11, 4) * .0032 + ridge(q * 9 + round_(q, 3, 2) * 2) * .0038 * gauss(y - hem - .030, .022); };
  const roll = y => { const u = (y - hem - .012) / (.40 - hem - .012) * seams; return y < hem + .014 || y > .40 ? 0 : (Math.abs(Math.sin(u * PI)) ** .62 - .6) * puff; };
  P.loft({ on: 'torso', n: 44, m: 56, rough, bone: waist, at: (t, a) => { const y = lerp(.468, hem - .020, t); return section(y, R(y), a, .84, roll(y) + fold(y, a)); }, shade: (t, a, p) => 1 - .25 * gauss(p.y - hem - .008, .012) });
  P.loft({ on: 'plain', n: 3, m: 40, flip: true, rough: .9, tint: [.45, .30, .38], bone: waist, at: (t, a) => { const y = lerp(hem - .020, hem + .10, t); return section(y, R(Math.max(y, hem - .02)), a, .84, -.004 - .012 * t); } }); // the inside of it
}
export function sleeve(P, s, { rough = .42, seams = 5, puff = .009, r = [.080, .074, .064], cuff = .050 } = {}) {
  const L = UA + FA, R = through([[.066, .012], [.058, .040], [.036, .066], [.0, r[0]], [-.12, r[0] * .97], [-UA, r[1]], [-UA - .12, r[2] * 1.02], [-L + .052, r[2]], [-L + .030, cuff + .003], [-L - .004, cuff]]);
  P.loft({ on: 'sleeve', mirror: s, n: 44, m: 28, rough, bone: bent(ARM + (s > 0 ? 2 : 0), -UA, .070), at: (t, a) => { const y = lerp(.066, -L - .004, t), q = angle(a), [k] = R(y), u = (y + L - .034) / (L + .02) * seams, inside = Math.max(0, Math.cos(q)); let o = y > -L + .036 && y < .02 ? (Math.abs(Math.sin(u * PI)) ** .62 - .6) * puff : 0;
    o -= ridge(y * 44 + Math.cos(q) * .8 + round_(q, 1.1, y * 5) * 2.2) * .011 * gauss(y + UA, .070) * inside; o += ridge(y * 50 + round_(q, 1, y * 9) * 2.6) * .006 * gauss(y + L - .070, .040) + round_(q, 1.5, y * 9, 9) * .0035; return V(Math.cos(q) * (k + o), y, Math.sin(q) * (k + o)); }, shade: (t, a, p) => 1 - .22 * gauss(p.y + L - .034, .012) });
}
export function belt(P, { y = -.056, w = .032, on: piece = 'strap', rough = .35, out = .012 } = {}) { const H = [.100, .108, .138]; P.loft({ on: piece, part: [0, 0, 1, 1], n: 4, m: 48, rough, bone: on(PELVIS), at: (t, a) => { const q = angle(a), u = t * 2 - 1; return section(y + .010 * Math.cos(q) - u * w / 2, H, a, .92, out - .005 * u * u); } }); }
// fur round a line: a soft body, and the layers of hair on it
export function trim(P, path, r, bone, tint, { m = 12, n = 28, long = .022, up } = {}) { const o = { path, r: typeof r === 'function' ? r : () => r, m, n, on: 'plain', bone, tint, up }; P.tube({ ...o, rough: .95, tint: tint.map(v => v * .72) }); let far = 0, was = path(0); for (let i = 1; i <= 24; i++) { const q = path(i / 24); far += q.distanceTo(was); was = q; } P.fur('tube', { ...o, size: [TAU * o.r(.5), far] }, long); }
// one lock of hair, flat like a ribbon that has been curled: from a point, through others
export function lock(P, pts, w, bone, tint, { n = 9, m = 6, flat = .42, up, u = 0, taper = .9, root = .08 } = {}) { const Q = pts.map(p => V(...p)), path = t => { const k = t * (Q.length - 1), i = Math.min(Q.length - 2, Math.floor(k)), f = k - i, a = Q[Math.max(0, i - 1)], b = Q[i], c = Q[i + 1], d = Q[Math.min(Q.length - 1, i + 2)], f2 = f * f, f3 = f2 * f; return V().addScaledVector(a, -.5 * f + f2 - .5 * f3).addScaledVector(b, 1 - 2.5 * f2 + 1.5 * f3).addScaledVector(c, .5 * f + 2 * f2 - 1.5 * f3).addScaledVector(d, -.5 * f2 + .5 * f3); };
  P.tube({ path, r: t => w * (root + (1 - root) * smooth(0, .25, t)) * (1 - taper * smooth(.45, 1, t) ** 1.3), flat, m, n, up: up ? V(...up) : V(1, 0, .2), on: 'hair', part: [u, 0, u + .25, 1], rough: .52, tint, bone }); }

// ---- the head, a little bigger than life: a face, hair drawn off it to either side of a parting, and goggles
import { sd, mesh } from './util.js';
export const BIG = 1.10; const big = p => p.sub(V(0, .05, 0)).multiplyScalar(BIG).add(V(0, .05, 0)), hd = on(HEAD);
const lin = h => { const v = parseInt(h.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255].map(q => { q /= 255; return q <= .04045 ? q / 12.92 : ((q + .055) / 1.055) ** 2.4; }); };
const near = (f, p, k = .012) => { let o = 0; for (const h of [k, k * 2.5]) o += Math.max(0, h - f(p, h)) / h; return clamp(1.05 - o * .4, .45, 1); };
const skull = ([x, y, z]) => { const az = Math.abs(z), p = [x, y, z]; let d = sd.mix(sd.ell(p, [.004, .200, 0], [.094, .106, .082]), sd.ell(p, [.036, .128, 0], [.062, .062, .056]), .035); d = sd.mix(d, sd.ell(p, [.074, .088, 0], [.024, .022, .024]), .022); d = sd.mix(d, sd.ell([x, y, az], [.066, .142, .034], [.030, .024, .024]), .02); /* cheeks */ d = sd.mix(d, sd.cap(p, [.098, .166, 0], [.110, .146, 0], .007, .0105), .010); return sd.mix(d, sd.cap(p, [-.018, -.05, 0], [-.002, .10, 0], .046, .043), .022); };
const lipsAt = ([x, y, z]) => sd.ell([x, y, z], [.094, .1165, 0], [.012, .0085, .0185]);
const face_ = p => sd.mix(skull(p), lipsAt(p), .004);
const capAt = ([x, y, z]) => { const az = Math.abs(z), p = [x, y, z]; const h = sd.mix(sd.ell(p, [-.008, .208, 0], [.112, .114, .100]), sd.ell(p, [-.034, .142, 0], [.082, .088, .086]), .04), brow = .252 + .28 * az - .020 * smooth(.03, 0, az); return Math.max(h + .005 * gauss(z, .006) * smooth(.22, .27, y), -Math.max(sd.ell(p, [.150, .120, 0], [.130, .150, .098]), y - brow)); };
export function headOf(P, { skin = '#f5c5b3', hair, streak, frame = '#ffffff', lens = '#ff6fb0', glare = '#ffd9a0', band = '#ff8cc0' }) {
  const S = lin(skin), H = lin(hair), F = lin(frame), L = lin(lens), G = lin(glare), B = lin(band), scaled = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = big(V().fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); } return g; };
  P.shape(scaled(mesh(face_, [-.08, -.06, -.10], [.13, .32, .10], .0070, () => [0, 0, 0, 0], true)), HEAD, v => { const p = [v.x / BIG, (v.y - .05) / BIG + .05, v.z / BIG], ao = p[1] < .07 ? lerp(.55, 1, smooth(-.02, .07, p[1])) : 1; return [[ao, ao, ao, .56], 'face', .5 + p[2] / .24, (.30 - p[1]) / .34]; });
  P.shape(scaled(mesh(capAt, [-.14, .03, -.12], [.13, .34, .12], .0078, () => [0, 0, 0, 0], true)), HEAD, v => { const p = [v.x / BIG, (v.y - .05) / BIG + .05, v.z / BIG], k = near(capAt, p); return [[H[0] * k, H[1] * k, H[2] * k, .52], 'hair', (p[0] + .15) / .30 * .95, .1 + Math.abs(p[2]) / .11 * .6]; });
  // goggles: the lens, a soft frame round it, and a strap over the hair
  const lensAt = ([x, y, z]) => { const az = Math.abs(z), l = sd.ell([x, y, z], [.036, .196, 0], [.104, .076, .100]); return Math.max(l, Math.abs(y - .197) - .040 + az * az * 1.2 - .010 * smooth(.030, 0, az) * (y < .19 ? -1 : 0), .050 - x); }, rimAt = ([x, y, z]) => { const az = Math.abs(z), l = sd.ell([x, y, z], [.036, .196, 0], [.104, .076, .100]), e = Math.max(Math.abs(y - .197) - .040 + az * az * 1.2 - .010 * smooth(.030, 0, az) * (y < .19 ? -1 : 0), .050 - x); return Math.hypot(Math.max(Math.abs(l + .006) - .008, 0), Math.max(Math.abs(e) - .003, 0)) - .0042; };
  P.shape(scaled(mesh(lensAt, [.03, .14, -.11], [.15, .25, .11], .0048, () => [0, 0, 0, 0], true)), HEAD, v => { const k = clamp((v.y - .165) / .09); return [[...L.map((c, i) => lerp(c, G[i], k * .65)), .05]]; });
  P.shape(scaled(mesh(rimAt, [.02, .13, -.125], [.16, .265, .125], .0038, () => [0, 0, 0, 0], true)), HEAD, v => [[...F.map(c => c * .92), .30]]);
  // the strap lies on the hair, all the way round the back
  const out = (y, q) => { let r = .15; for (let i = 0; i < 24; i++) r -= capAt([Math.cos(q) * r, y, Math.sin(q) * r]) * .8; return r; }, strap = (lo, hi, up, tint, rough) => P.loft({ on: 'plain', n: 7, m: 72, rough, tint, bone: hd, at: (t, a) => { const q = a * TAU, y = .198 - Math.cos(q) * .006 + lerp(hi, lo, t), k = Math.sin(t * PI), r = out(y, q) + up * Math.sqrt(k) - .002; return big(V(Math.cos(q) * (Math.cos(q) > .55 ? r * .90 : r), y, Math.sin(q) * r)); } }); strap(-.0145, .0145, .0062, B, .85); strap(-.0045, .0045, .0076, F, .8);
}
const curl = (P, pts, w, tint, o) => lock(P, pts.map(p => big(V(...p)).toArray()), w, hd, tint, o);
// the front of it: a parting, long bits by the ears, and what won't stay back
export function fringe(P, hair, streak) {
  const H = lin(hair), T = lin(streak); for (const s of [-1, 1]) {
    curl(P, [[.078, .306, .004 * s], [.098, .284, .030 * s], [.094, .246, .066 * s], [.066, .215, .094 * s]], .017, H, { u: .1 }); curl(P, [[.066, .312, .004 * s], [.080, .296, .040 * s], [.066, .262, .078 * s], [.030, .235, .100 * s]], .020, H, { u: .5 });
    curl(P, [[.070, .262, .070 * s], [.078, .214, .090 * s], [.070, .150, .092 * s], [.062, .090, .080 * s], [.070, .036, .078 * s], [.084, .006, .086 * s]], .0135, H, { n: 14, u: .25 }); curl(P, [[.056, .258, .080 * s], [.060, .200, .098 * s], [.052, .140, .098 * s], [.048, .085, .088 * s], [.052, .045, .090 * s]], .0125, T, { n: 13, u: .7 });
  }
  curl(P, [[.082, .304, .006], [.112, .278, .016], [.122, .246, .030], [.118, .222, .046]], .010, H, { u: .4 });
}
// a bunch of hair, on the scarf's bones: many locks, tied at the top, full in the middle, each ending where it likes
export function bunch(P, hair, streak, { long = .62, wide = .050, two = true, count = 16 } = {}) {
  const H = lin(hair), T = lin(streak), LINK = .175; for (const s of two ? [-1, 1] : [0]) { const base = s > 0 ? 21 : SCARF, bone = p => { const q = clamp(-p.y / LINK, 0, 4.999), b = Math.floor(q); return [base + b, base + Math.min(4, b + 1), smooth(.45, 1, q - b)]; };
    for (let i = 0; i < count; i++) { const a = i * 2.39996, r = Math.sqrt((i + .5) / count), h = noise(i * 3.7, s * 5 + 9), l = long * (1 - .30 * r * r + .10 * h), W = wide * r, C = Math.cos(a), D = Math.sin(a), p = (u, k, flick = 0) => [C * W * k + flick * C * .03, -l * u, D * W * k + s * .020 * Math.sin(u * 2.6) + flick * (D * .025 + s * .018)];
      lock(P, [[C * .010, .006, D * .010 - s * .02], p(.10, .75), p(.30, 1.12), p(.55, 1), p(.80, .66, .1), p(.96, .16, .9 + h)], .0155 + .006 * (1 - r), bone, i % 4 === 1 ? T : H, { n: 15, m: 6, flat: .5, u: (i % 4) * .25, up: [C, 0, D + .01], taper: .80, root: .62 }); } }
}
// a face, and the way light runs along hair. Both go on the sheet
const makeup = (cl, o) => cl.on('face', (c, h, W, H) => { SEW.fill(c, o.skin || '#f5c5b3', 0, 0, W, H); const X = z => (.5 + z / .24) * W, Y = y => (.30 - y) / .34 * H, soft = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  for (const s of [-1, 1]) soft(X(s * .044), Y(.142), 26, 'rgba(255,105,130,.55)'); soft(X(0), Y(.150), 13, 'rgba(255,120,130,.30)'); soft(X(0), Y(.103), 16, 'rgba(170,80,80,.28)');
  const lip = (y, k) => { c.beginPath(); c.moveTo(X(-.0195), Y(.117)); c.quadraticCurveTo(X(-.010), Y(y), X(-.004), Y(y + k * .0006)); c.quadraticCurveTo(X(0), Y(y - k * .0022), X(.004), Y(y + k * .0006)); c.quadraticCurveTo(X(.010), Y(y), X(.0195), Y(.117)); c.closePath(); }; c.fillStyle = o.lips || '#e2507e'; lip(.1262, 1); c.fill(); lip(.1062, 0); c.fill(); c.strokeStyle = 'rgba(110,20,50,.75)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(X(-.019), Y(.1172)); c.quadraticCurveTo(X(0), Y(.1150), X(.019), Y(.1172)); c.stroke(); soft(X(.004), Y(.1105), 5, 'rgba(255,240,245,.85)'); });
const strands = cl => cl.on('hair', (c, h, W, H) => { SEW.fill(c, '#e9e9e9', 0, 0, W, H); for (let i = 0; i < 260; i++) { const x = (i * 97.3) % W, w = 2 + (i * 7 % 5) * 1.6, d = noise(i * 1.7, 3); c.strokeStyle = d > 0 ? `rgba(255,255,255,${.10 + d * .30})` : `rgba(90,40,50,${.05 - d * .20})`; c.lineWidth = w; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + d * 9, H * .3, x - d * 9, H * .7, x + d * 5, H); c.stroke(); h.strokeStyle = SEW.gray(d * .22); h.lineWidth = w * 1.5; h.beginPath(); h.moveTo(x, 0); h.bezierCurveTo(x + d * 9, H * .3, x - d * 9, H * .7, x + d * 5, H); h.stroke(); }
  for (const [y, k, a] of [[.22, .10, .55], [.62, .08, .35]]) { const g = c.createLinearGradient(0, (y - k) * H, 0, (y + k) * H); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, (y - k) * H, W, 2 * k * H); } });
const basics = (cl, o) => { makeup(cl, o); strands(cl); cl.on('knit', (c, h, W, H) => SEW.knit(c, h, 0, 0, W, H, 14)); return cl; };

// ---- Bubblegum. Baby pink, chocolate and white, and it is all there for the jacket: short, soft, fur at the neck, and a heart across the back
const PINK = '#f59cc2', HOT = '#ee4f94', CREAM = '#fff3f4', BROWN = '#5a3a37', SILVER = '#d5d9e6';
const FLARE = { foot: -TH - SH - .030, thigh: .094, knee: .074, calf: .096, hem: .142, stack: .055, crotch: -.148, slouch: .8, over: .36, pinch: .44, waist: [.100, .112, .140] };
export const bubblegum = {
  frame: { shoulder: .152 }, tail: { at: [-.040, .305, .118], two: true }, zip: [.146, .318, 0], hang: [-.112, -.075, -.092], goes: { board: 'sweetheart', charm: 'heart' },
  mitt: { glove: lin('#f48fba'), cuff: lin('#fbeef0'), strap: lin(HOT), tab: lin(BROWN), palm: lin('#e272a4') },
  charms: [.85, 1.0], kit: { glove: [lin('#f48fba'), .95], glove2: [lin('#ea78ab'), .95], boot0: [lin(CREAM), .62], boot1: [lin('#e9a9c6'), .7], boot2: [lin(PINK), .9], boot3: [lin(HOT), .5], boot4: [lin(HOT), .5], boot5: [[.82, .84, .9], -.15], boot6: [lin('#f3dfe4'), .5], boot7: [lin('#f7b9d3'), .5], strap: [lin(BROWN), .7] },
  sew(P) {
    const white = lin('#fbeef0'), pink = lin(PINK), hot = lin(HOT);
    top(P); jacket(P); for (const s of [-1, 1]) sleeve(P, s); this.trousers(P); belt(P);
    P.put(buckle(), [.80, .82, .88, -.14], [PELVIS, PELVIS, 0]);
    // the hood, lying down the back, and the fur on it that goes round the neck
    P.loft({ on: 'collar', n: 14, m: 28, rough: .42, bone: on(CHEST), at: (t, a) => { const q = angle(a), k = Math.sin(t * PI), y = Math.cos(t * PI), sag = round_(q, 1.5, t * 5) * .006; return V(-.098 + Math.cos(q) * k * (.058 + sag) - .016 * (1 - y) * .5, .402 + y * .074 - .010 * gauss(Math.sin(q) * k, .4) * (1 - y), Math.sin(q) * k * (.128 + sag)); } });
    const round = t => { const q = t * TAU, c = Math.cos(q), d = Math.sin(q); return V(-.022 + (c > 0 ? .104 : .132) * c, .452 + .030 * -c + .010 * Math.cos(q * 2), .122 * d); }; trim(P, round, t => .026 + .007 * -Math.cos(t * TAU), on(CHEST), white, { n: 44, m: 12, long: .026 });
    for (const s of [-1, 1]) { const b = HAND - 3 + (s > 0 ? 2 : 0), y = -UA - FA + .004, c = t => { const q = t * TAU; return V(Math.cos(q) * .046, y, Math.sin(q) * .046); }; trim(P, c, .014, on(b), white, { n: 20, m: 8, long: .018, up: V(0, 1, .01) }); }
    headOf(P, { hair: '#f3c795', streak: '#f79cc6', lens: '#ff5fa6', band: HOT }); fringe(P, '#f3c795', '#f58cbb'); bunch(P, '#f0c28e', '#f58cbb');
    for (const [x, y, z, a, r, c] of [[.052, .286, .066, .7, .030, '#7fd4ff'], [.030, .296, -.070, -.9, .026, '#c9a2ff'], [-.092, .286, .030, 2.7, .030, '#ff7ab8'], [-.118, .236, -.036, 3.5, .034, '#7fd4ff'], [-.030, .300, -.048, -1.4, .024, '#ffe38a']]) for (const g of clipParts(r)) { g.rotateZ(.35).rotateY(-a).translate(...big(V(x, y, z)).toArray()); P.put(g, [...lin(c), .16], [HEAD, HEAD, 0]); }
    for (const s of [-1, 1]) trim(P, t => big(V(-.036 + Math.cos(t * TAU) * .021, .278 + Math.sin(t * TAU) * .021, s * .101)), .009, hd, hot, { n: 16, m: 7, long: .014, up: V(0, 0, 1) });
  },
  // what you see of it when you look down yourself
  lower(P) {
    this.trousers(P, { n: 140, m: 84 }); belt(P); P.put(buckle(), [.80, .82, .88, -.14], [PELVIS, PELVIS, 0]); top(P); jacket(P);
    P.loft({ on: 'plain', n: 5, m: 28, rough: .95, tint: lin(HOT), bone: on(CHEST), at: (t, a) => { const q = angle(a), k = 1 - t; return V(-.010 + Math.cos(q) * .092 * k, .418 + .010 * t, Math.sin(q) * .100 * k); } }); // nobody looks down the neck of it
    trim(P, t => { const q = t * TAU, c = Math.cos(q), d = Math.sin(q); return V(-.012 + .100 * c, .428, .112 * d); }, .020, on(CHEST), lin('#fbeef0'), { n: 40, m: 10, long: .022 });
  },
  trousers(P, o) { return pants(P, { ...FLARE, n: 90, m: 56, rough: .95, lining: lin('#2a1512'), ...o }); },
  paint() {
    const cl = basics(new Cloth(), {}); const Y = (y, a = .468, b = .095, H = 416) => (a - y) / (a - b) * H;
    cl.on('torso', (c, h, W, H) => {
      SEW.fill(c, PINK, 0, 0, W, H); const ys = [.40, .332, .263, .195, .129].map(y => Y(y)); SEW.quilt(c, h, ys, W, .42, x => 5 * Math.sin(x / W * TAU * 2 + .6));
      const F = W * .25, K = W * .75, yoke = x => { const d = Math.min(Math.abs(x - F), Math.abs(x - K)) / (W * .25); return Y(.345) + 30 * (1 - d) ** 2 - 8; }, line = Array.from({ length: 65 }, (_, i) => [i / 64 * W, yoke(i / 64 * W)]); // the yoke dips to a point, front and back
      for (const q of [c, h]) { SEW.path(q, [[0, -5], ...line, [W, -5]], true); q.fillStyle = q === c ? CREAM : SEW.gray(.1); q.fill(); } SEW.seam(c, h, line, { stitch: HOT }); c.strokeStyle = HOT; c.lineWidth = 7; SEW.path(c, line); c.stroke(); h.strokeStyle = SEW.gray(.9); h.lineWidth = 6; SEW.path(h, line); h.stroke(); // piping
      for (const x of [W * .5, 0, W]) { SEW.path(c, [[x - 34, yoke(x)], [x - 22, Y(.22), x - 40, Y(.129)], [x + 40, Y(.129)], [x + 22, Y(.22), x + 34, yoke(x)]], true); c.fillStyle = 'rgba(238,79,148,.55)'; c.fill(); for (const q of [-1, 1]) SEW.seam(c, h, [[x + q * 34, yoke(x)], [x + q * 22, Y(.22), x + q * 40, Y(.129)]], { w: 4, stitch: CREAM }); } // panels down the sides
      SEW.fill(c, CREAM, 0, Y(.129), W, H); SEW.fill(h, SEW.gray(0), 0, Y(.129), W, H); SEW.rib(c, h, 0, Y(.127), W, H, 9, .8); SEW.fill(c, HOT, 0, Y(.116), W, 7); SEW.seam(c, h, [[0, Y(.129)], [W, Y(.129)]], { w: 5 });
      const Z = Math.ceil(Y(.415) / 6) * 6; SEW.fill(c, BROWN, F - 11, Z, 22, H); SEW.fill(h, SEW.gray(-.2), F - 13, Z, 26, H); for (let y = Z; y < H; y += 6) { SEW.fill(c, SILVER, F - 5 + (y / 6 & 1) * 3, y, 7, 3.4); SEW.fill(h, SEW.gray(.9), F - 5 + (y / 6 & 1) * 3, y, 7, 3.4); } for (const s of [-1, 1]) SEW.seam(c, h, [[F + s * 17, 0], [F + s * 17, Y(.129)]], { w: 3.5, stitch: HOT, both: false }); // the zip
      for (const s of [-1, 1]) { const a = [F + s * 62, Y(.232)], b = [F + s * 96, Y(.150)], w = 9; SEW.path(c, [[a[0] - w, a[1]], [a[0] + w, a[1]], [b[0] + w, b[1]], [b[0] - w, b[1]]], true); c.fillStyle = CREAM; c.fill(); SEW.path(h, [[a[0] - w, a[1]], [a[0] + w, a[1]], [b[0] + w, b[1]], [b[0] - w, b[1]]], true); h.fillStyle = SEW.gray(.75); h.fill(); SEW.seam(c, h, [a, b], { w: 3, stitch: HOT, dark: .5 }); } // pockets
      SEW.star(c, F + 74, Y(.366), 17, .5, .2); c.fillStyle = HOT; c.fill(); SEW.star(h, F + 74, Y(.366), 17, .5, .2); h.fillStyle = SEW.gray(.7); h.fill();
      // the heart: sewn on, white round pink, and a word across it
      const hy = Y(.243), r = 92; for (const [k, a, b] of [[1.13, CREAM, .5], [1, HOT, .85], [.80, '#ff86b8', .8]]) { SEW.heart(c, K, hy, r * k); c.fillStyle = a; c.fill(); SEW.heart(h, K, hy, r * k); h.fillStyle = SEW.gray(b); h.fill(); } SEW.heart(c, K, hy, r * .9); c.setLineDash([7, 5]); c.lineWidth = 2.4; c.strokeStyle = CREAM; c.stroke(); c.setLineDash([]); SEW.heart(h, K, hy, r * 1.16); h.strokeStyle = SEW.gray(-.8); h.lineWidth = 4; h.stroke();
      for (const q of [c, h]) { q.font = '400 44px DreamSign, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; q.save(); q.translate(K, hy - 4); q.rotate(.10); q.scale(-1, 1); if (q === c) { q.strokeStyle = BROWN; q.lineWidth = 13; q.strokeText('DREAM', 0, 0); q.fillStyle = CREAM; q.fillText('DREAM', 0, 0); } else { q.fillStyle = SEW.gray(1); q.fillText('DREAM', 0, 0); } q.restore(); }
    });
    cl.on('sleeve', (c, h, W, H) => { const S = y => (.066 - y) / .610 * H; SEW.fill(c, PINK, 0, 0, W, H); SEW.quilt(c, h, [0, 1, 2, 3, 4, 5].map(i => S(-.544 + .034 + i * .112 + .002)).reverse(), W, .40, x => 4 * Math.sin(x / W * TAU + 1)); SEW.fill(c, CREAM, 0, 0, W, S(-.035)); SEW.fill(h, SEW.gray(.1), 0, 0, W, S(-.035)); SEW.seam(c, h, [[0, S(-.035)], [W, S(-.035)]], { stitch: HOT }); SEW.fill(c, HOT, 0, S(-.035) - 3, W, 7); // a cream shoulder
      SEW.fill(c, CREAM, W * .5 - 30, S(-.035), 60, H); SEW.fill(c, HOT, W * .5 - 19, S(-.035), 38, H); SEW.fill(c, CREAM, W * .5 - 5, S(-.035), 10, H); for (const s of [-1, 1]) SEW.seam(c, h, [[W * .5 + s * 31, S(-.035)], [W * .5 + s * 31, H]], { w: 3 }); SEW.fill(c, CREAM, 0, S(-.508), W, H); SEW.fill(h, SEW.gray(0), 0, S(-.508), W, H); SEW.rib(c, h, 0, S(-.508), W, H, 14, .8); SEW.seam(c, h, [[0, S(-.508)], [W, S(-.508)]], { w: 5 }); });
    cl.on('under', (c, h, W, H) => { SEW.fill(c, CREAM, 0, 0, W, H); SEW.rib(c, h, 0, 0, W, H, 8, .7); for (let y = 6; y < H - 14; y += 24) SEW.fill(c, 'rgba(238,79,148,.75)', 0, y, W, 5); SEW.fill(c, HOT, 0, H - 9, W, 9); });
    const den = (c, h, W, H) => { SEW.fill(c, BROWN, 0, 0, W, H); for (let i = 0; i < 900; i++) { const x = (i * 131.7) % W, y = (i * 77.1) % H; c.fillStyle = i & 1 ? 'rgba(255,205,190,.012)' : 'rgba(0,0,0,.020)'; c.beginPath(); c.arc(x, y, 7 + i % 9, 0, 7); c.fill(); } };
    cl.on('leg', (c, h, W, H) => { den(c, h, W, H); const F = FLARE.foot + HIP[1], L = y => (-.050 - y) / (-.050 - F) * H, K = -TH + HIP[1], O = W * .25, wrap = f => { for (const x of [0, W]) { c.save(); h.save(); c.translate(x, 0); h.translate(x, 0); f(); c.restore(); h.restore(); } }, st = { w: 3.5, stitch: PINK, both: false };
      const cr = []; for (let i = 0; i < 60; i++) { const a = noise(i * 2.1, 1), b = noise(i * 3.7, 2), q = i % 3, y = q ? q === 1 ? K + b * .12 : F + .04 + .10 * Math.abs(b) * 2 : -.15 + b * .07, x = W * (q === 1 ? .5 + a * .44 : (i * .137) % 1); cr.push([x, L(y), x + W * (.20 + .12 * a), L(y + .035 * a - .01), 18 * b, 20 + 12 * Math.abs(a)]); } SEW.creases(h, cr, .30);
      SEW.path(c, [[O - 9, L(K - .02)], [O + 9, L(K - .02)], [O + 74, H], [O - 74, H]], true); c.fillStyle = PINK; c.fill(); SEW.path(h, [[O - 9, L(K - .02)], [O + 9, L(K - .02)], [O + 74, H], [O - 74, H]], true); h.fillStyle = SEW.gray(.10); h.globalAlpha = .5; h.fill(); h.globalAlpha = 1; for (const s of [-1, 1]) SEW.seam(c, h, [[O + s * 9, L(K - .02)], [O + s * 74, H]], { w: 4, stitch: CREAM }); // a gore let into the flare
      SEW.fill(c, HOT, O - 15, 0, 30, L(K - .02)); SEW.fill(c, CREAM, O - 15, 0, 5, L(K - .02)); SEW.fill(c, CREAM, O + 10, 0, 5, L(K - .02)); for (const s of [-1, 1]) SEW.seam(c, h, [[O + s * 17, 0], [O + s * 17, L(K - .02)]], st); for (let i = 0; i < 3; i++) { const y = L(K - .13 - i * .095), r = 12 + i * 5; SEW.star(c, O, y, r, .5, i * .3); c.fillStyle = CREAM; c.fill(); SEW.star(h, O, y, r, .5, i * .3); h.fillStyle = SEW.gray(.6); h.fill(); }
      SEW.seam(c, h, [[W * .75, 0], [W * .75, H]], { w: 4 }); wrap(() => { SEW.seam(c, h, [[0, 0], [0, L(-.17)]], { ...st, both: true }); }); SEW.seam(c, h, [[W * .5, 0], [W * .5, L(-.18)]], { ...st, both: true }); SEW.seam(c, h, [[0, H - 18], [W, H - 18]], { w: 4, stitch: PINK });
      SEW.fill(h, SEW.gray(.3), 0, 0, W, L(-.076)); SEW.seam(c, h, [[0, L(-.078)], [W, L(-.078)]], st); SEW.seam(c, h, [[W * .06, L(-.078)], [W * .10, L(-.115), W * .22, L(-.125)]], st);
      const x = W * .395, P5 = [[x - 40, L(-.100)], [x + 40, L(-.100)], [x + 37, L(-.165)], [x, L(-.182)], [x - 37, L(-.165)]]; for (const q of [c, h]) { SEW.path(q, P5, true); q.fillStyle = q === c ? '#6a4642' : SEW.gray(.35); q.fill(); } SEW.seam(c, h, [...P5, P5[0]], st); SEW.heart(c, x, L(-.138), 19); c.strokeStyle = PINK; c.lineWidth = 3.5; c.stroke(); });
    cl.on('strap', (c, h, W, H) => { SEW.fill(c, HOT, 0, 0, W, H); }); cl.on('strap', (c, h, W, H) => { const [, , w] = AT.strap; for (let i = 0; i < 16; i++) { const x = (i + .5) * w / 16; c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x, H / 2, 2.6, H * .22, 0, 0, 7); c.fill(); h.fillStyle = SEW.gray(1); h.beginPath(); h.ellipse(x, H / 2, 2.6, H * .22, 0, 0, 7); h.fill(); } });
    cl.on('collar', (c, h, W, H) => { SEW.fill(c, PINK, 0, 0, W, H); SEW.quilt(c, h, [0, H * .33, H * .66, H], W, .4, undefined, .45); });
    return cl.texture();
  },
};
import * as THREE from './three.module.min.js';
function buckle() { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, l = i & 1 ? .017 : .033; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * l, Math.sin(a) * l); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: true, bevelThickness: .004, bevelSize: .003, bevelSegments: 2 }); g.rotateY(PI / 2); g.rotateZ(-.12); g.translate(.112, -.055, 0); return g; }
