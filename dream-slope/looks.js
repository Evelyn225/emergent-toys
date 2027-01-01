// The outfits. Each is one look: a few colours, the same accents again and again, and one piece that everything else is there for.
import { Piece, Cloth, SEW, AT, V, through, section, noise, lerp, smooth, clamp, TAU, PI } from './clothes.js';
import { coat, high, ARMS, ROLLS, CUFFS, sag, HEM, NECK, WIDE } from './coat.js';
import { clipParts } from './wardrobe.js';
import { pants, patch, HIP, TH, SH } from './legs.js';

export const PELVIS = 0, CHEST = 1, HEAD = 2, ARM = 3, HAND = 7, LEG = 9, BOARD = 13, SCARF = 14, UA = .285, FA = .255;
const gauss = (x, w) => Math.exp(-(x * x) / (w * w)), ridge = v => 1 - Math.abs(Math.sin(v)) ** .7, fold_ = v => 1.09 - Math.sqrt(Math.sin(v) ** 2 + .20);
const waist = p => [PELVIS, CHEST, smooth(-.03, .17, p.y)], bent = (up, at, w) => p => [up, up + 1, smooth(at + w, at - w, p.y)], on = b => () => [b, b, 0], angle = a => (a - .25) * TAU; const round_ = (q, k, v, o = 3) => noise(Math.cos(q) * k + o, v + Math.sin(q) * k); // noise that meets itself on the other side

// ---- pieces more than one outfit is cut from
// the top under the jacket: close to the body, and in at the waist
export function top(P, o = {}) { const R = through([[.34, .11, .11, .150], [.24, .105, .10, .140], [.14, .094, .090, .122], [.06, .085, .084, .112], [-.01, .090, .098, .131], [-.060, .088, .098, .130]]); P.loft({ on: 'under', n: 16, m: 32, rough: .93, bone: waist, at: (t, a) => { const y = lerp(.30, -.060, t); return section(y, R(y), a, .94, ridge(y * 40 + round_(a * TAU, 1.4, y * 9) * 1.4) * .003 * gauss(y + .02, .07)); }, ...o }); }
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
export function belt(P, { y = -.028, w = .034, on: piece = 'strap', rough = .35, out = .012 } = {}) { const H = [.100, .108, .138]; P.loft({ on: piece, part: [0, 0, 1, 1], n: 4, m: 48, rough, bone: on(PELVIS), at: (t, a) => { const q = angle(a), u = t * 2 - 1; return section(y + .004 * Math.cos(q) - u * w / 2, H, a, .92, out - .005 * u * u); } }); }
// fur round a line: a soft body, and the layers of hair on it
export function trim(P, path, r, bone, tint, { m = 12, n = 28, long = .022, up } = {}) { const o = { path, r: typeof r === 'function' ? r : () => r, m, n, on: 'plain', bone, tint, up }; P.tube({ ...o, rough: .95, tint: tint.map(v => v * .72) }); let far = 0, was = path(0); for (let i = 1; i <= 24; i++) { const q = path(i / 24); far += q.distanceTo(was); was = q; } P.fur('tube', { ...o, size: [TAU * o.r(.5), far] }, long); }
// one lock of hair, flat like a ribbon that has been curled: from a point, through others
export function lock(P, pts, w, bone, tint, { n = 9, m = 6, flat = .42, up, u = 0, taper = .9, root = .08 } = {}) { const Q = pts.map(p => V(...p)), path = t => { const k = t * (Q.length - 1), i = Math.min(Q.length - 2, Math.floor(k)), f = k - i, a = Q[Math.max(0, i - 1)], b = Q[i], c = Q[i + 1], d = Q[Math.min(Q.length - 1, i + 2)], f2 = f * f, f3 = f2 * f; return V().addScaledVector(a, -.5 * f + f2 - .5 * f3).addScaledVector(b, 1 - 2.5 * f2 + 1.5 * f3).addScaledVector(c, .5 * f + 2 * f2 - 1.5 * f3).addScaledVector(d, -.5 * f2 + .5 * f3); };
  P.tube({ path, r: t => w * (root + (1 - root) * smooth(0, .25, t)) * (1 - taper * smooth(.45, 1, t) ** 1.3), flat, m, n, up: up ? V(...up) : V(1, 0, .2), on: 'hair', part: [u, 0, u + .25, 1], rough: .52, tint, bone }); }

// a snow glove: thick fingers, a padded back sewn across, a knitted cuff and a strap to do it up. Half closed, as a hand is when nobody is thinking about it
const mitt_ = p => { const palm = sd.mix(sd.ell(p, [.002, -.050, 0], [.034, .056, .052]), Math.max(sd.cap(p, [0, .040, 0], [0, -.020, 0], .050, .046), p[1] - .040), .02); let f = 9;
  for (let i = 0; i < 4; i++) { const z = -.0375 + i * .0250, l = [.92, 1, .95, .80][i], A = [.002, -.078, z * .95], B = [.016, -.080 - .034 * l, z], C = [.042, -.080 - .050 * l, z * .98], D = [.062, -.080 - .044 * l, z * .94]; f = sd.mix(f, Math.min(sd.mix(sd.cap(p, A, B, .0185, .0180), sd.cap(p, B, C, .0180, .0170), .008), sd.cap(p, C, D, .0170, .0160)), .0035); }
  const pad = p[0] < .02 && p[1] < .004 && p[1] > -.100 ? .0095 * smooth(.046, .036, Math.abs(p[2])) * smooth(.004, -.006, p[1]) * smooth(-.100, -.090, p[1]) * smooth(.02, 0, p[0]) * (.30 + .70 * Math.abs(Math.sin((p[1] - .004) / .104 * 3 * PI)) ** .6) : 0;
  return -pad + sd.mix(palm, sd.mix(f, sd.mix(sd.cap(p, [.006, -.026, -.032], [.028, -.060, -.062], .0210, .0195), sd.cap(p, [.028, -.060, -.062], [.050, -.086, -.054], .0195, .0170), .010), .005), .014); };
let cut; export function glove(P, s, { fingers, back, cuff, strap }) {
  const b = on(HAND + (s > 0 ? 1 : 0)), g = (cut ??= mesh(mitt_, [-.06, -.165, -.095], [.092, .05, .085], .0056, () => [0, 0, 0, 0], true)).clone(); { const p = g.attributes.position, was = P.n, idx = P.I.length; P.shape(g, HAND + (s > 0 ? 1 : 0), (v, q) => { const k = near(mitt_, [v.x, v.y, v.z], .007), out = q.x < .25 && v.x < .022; return [[k, k, k, .95], 'face', out ? .5 + v.z / .13 : v.z > 0 ? 1 : 0, out ? (.05 - v.y) / .215 : .99]; }); if (s > 0) { for (let i = was; i < P.n; i++) { P.P[i * 3 + 2] *= -1; P.N[i * 3 + 2] *= -1; } for (let i = idx; i < P.I.length; i += 3) [P.I[i], P.I[i + 1]] = [P.I[i + 1], P.I[i]]; } }
  P.loft({ on: 'plain', n: 18, m: 72, rough: .94, tint: cuff, bone: b, at: (t, a) => { const q = a * TAU, y = lerp(.040, -.020, t), r = lerp(.049, .0545, smooth(0, .6, t)) + .0014 * Math.sin(q * 22) - .003 * smooth(.90, 1, t); return V(Math.cos(q) * r * .94, y, Math.sin(q) * r); } });
  P.loft({ on: 'plain', n: 6, m: 36, rough: .6, tint: strap, bone: b, at: (t, a) => { const q = a * TAU, y = lerp(.000, -.016, t), r = .0575 + .0025 * Math.sin(t * PI); return V(Math.cos(q) * r * .94, y, Math.sin(q) * r); } });
}

// ---- the head, a little bigger than life: a face, hair drawn off it to either side of a parting, and goggles
import { sd, mesh } from './util.js';
export const BIG = 1.10; export const big = p => p.sub(V(0, .05, 0)).multiplyScalar(BIG).add(V(0, .05, 0)), hd = on(HEAD);
export const lin = h => { const v = parseInt(h.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255].map(q => { q /= 255; return q <= .04045 ? q / 12.92 : ((q + .055) / 1.055) ** 2.4; }); };
const near = (f, p, k = .012) => { let o = 0; for (const h of [k, k * 2.5]) o += Math.max(0, h - f(p, h)) / h; return clamp(1.05 - o * .4, .45, 1); };
const skull = ([x, y, z]) => { const az = Math.abs(z), p = [x, y, z]; let d = sd.mix(sd.ell(p, [.004, .200, 0], [.094, .106, .082]), sd.ell(p, [.036, .128, 0], [.062, .062, .056]), .035); d = sd.mix(d, sd.ell(p, [.074, .088, 0], [.024, .022, .024]), .022); d = sd.mix(d, sd.ell([x, y, az], [.066, .142, .034], [.030, .024, .024]), .02); /* cheeks */ d = sd.mix(d, sd.cap(p, [.098, .166, 0], [.110, .146, 0], .007, .0105), .010); return sd.mix(d, sd.cap(p, [-.018, -.05, 0], [-.002, .10, 0], .046, .043), .022); };
const capAt = ([x, y, z]) => { const az = Math.abs(z), p = [x, y, z]; const h = sd.mix(sd.ell(p, [-.008, .208, 0], [.112, .114, .100]), sd.ell(p, [-.034, .142, 0], [.082, .088, .086]), .04), brow = .222 + .10 * az; return Math.max(h + .005 * gauss(z, .006) * smooth(.22, .27, y), -Math.max(sd.ell(p, [.150, .120, 0], [.130, .150, .098]), y - brow)); };
export function headOf(P, { hair, streak, frame = '#ffffff', lens = '#ff6fb0', glare = '#ffd9a0', band = '#ff8cc0' }) {
  const H = lin(hair || '#000000').map(v => v * .62), F = lin(frame), L = lin(lens), G = lin(glare), B = lin(band), scaled = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = big(V().fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); } return g; };
  // nobody's face shows: a warmer pulled up over the nose, under the goggles, bunched where it goes into the collar
  // cloth pulled tight over a nose, cheeks and a chin, and slack below it
  const under = p => { const [x, y, z] = p, az = Math.abs(z); let d = sd.mix(sd.ell(p, [.002, .200, 0], [.102, .106, .088]), sd.ell(p, [.026, .124, 0], [.080, .062, .064]), .04); d = sd.mix(d, sd.ell(p, [.082, .084, 0], [.028, .024, .030]), .030); d = sd.mix(d, sd.ell([x, y, az], [.066, .140, .036], [.032, .026, .026]), .025); d = sd.mix(d, sd.cap(p, [.100, .178, 0], [.120, .150, 0], .010, .0145), .026); return sd.mix(d, sd.cap(p, [-.012, -.05, 0], [.004, .09, 0], .066, .058), .040); };
  const warm = p => { const [x, y, z] = p, q = Math.atan2(z, x), low = smooth(.075, .030, y), n = noise(Math.cos(q) * 1.3 + 3, y * 8 + Math.sin(q) * 1.3); return under(p) - .0045 - low * (.004 + .0085 * fold_(y * 62 + Math.cos(q) * 1.5 + n * 2.2)) - (1 - low) * .0032 * fold_(y * 30 - Math.abs(q) * 3.2 + n * 2) * smooth(.3, .9, Math.abs(q)); };
  P.shape(scaled(mesh(p => Math.max(warm(p), p[1] - .205), [-.10, -.055, -.11], [.145, .215, .11], .0062, () => [0, 0, 0, 0], true)), HEAD, v => { const y = (v.y - .05) / BIG + .05, k = .82 + .18 * smooth(-.03, .05, y); return [[k, k, k, .95], 'warm', .5 + Math.atan2(v.z, v.x) / TAU, (.205 - y) / .265]; });
  if (hair) P.shape(scaled(mesh(capAt, [-.14, .03, -.12], [.13, .34, .12], .0078, () => [0, 0, 0, 0], true)), HEAD, v => { const p = [v.x / BIG, (v.y - .05) / BIG + .05, v.z / BIG], k = near(capAt, p); return [[H[0] * k, H[1] * k, H[2] * k, .52], 'hair', (p[0] + .15) / .30 * .95, .1 + Math.abs(p[2]) / .11 * .6]; });
  // goggles: the lens, a soft frame round it, and a strap over the hair
  const lensAt = ([x, y, z]) => { const az = Math.abs(z), l = sd.ell([x, y, z], [.036, .196, 0], [.104, .076, .100]); return Math.max(l, Math.abs(y - .197) - .040 + az * az * 1.2 - .010 * smooth(.030, 0, az) * (y < .19 ? -1 : 0), .050 - x); }, rimAt = ([x, y, z]) => { const az = Math.abs(z), l = sd.ell([x, y, z], [.036, .196, 0], [.104, .076, .100]), e = Math.max(Math.abs(y - .197) - .040 + az * az * 1.2 - .010 * smooth(.030, 0, az) * (y < .19 ? -1 : 0), .050 - x); return Math.hypot(Math.max(Math.abs(l + .006) - .008, 0), Math.max(Math.abs(e) - .003, 0)) - .0042; };
  P.shape(scaled(mesh(lensAt, [.03, .14, -.11], [.15, .25, .11], .0048, () => [0, 0, 0, 0], true)), HEAD, v => { // A band of reflected peaks under a pink sky. Keep the glint on the curved visor.
    const ridge = .208 + .009 * Math.sin(66 * v.z) + .006 * Math.sin(147 * v.z + 1);
    const sky = smooth(ridge - .003, ridge + .003, v.y);
    const flash = smooth(.011, .002, Math.abs(v.z + .052 - (v.y - .21) * .56));
    const k = .14 + .64 * sky + .18 * smooth(.22, .25, v.y);
    return [[...L.map((c, i) => lerp(lerp(c, G[i], k) * (.54 + .46 * sky), 1, flash * .72)), .05]]; });
  P.shape(scaled(mesh(rimAt, [.02, .13, -.125], [.16, .265, .125], .0038, () => [0, 0, 0, 0], true)), HEAD, v => [[...(v.x < .074 ? B : F.map(c => c * .92)), .45]]);
  // the strap lies on the hair, all the way round the back
  const out = (y, q) => { let r = .15; for (let i = 0; i < 24; i++) r -= capAt([Math.cos(q) * r, y, Math.sin(q) * r]) * .8; return r; }, strap = (lo, hi, up, tint, rough) => P.loft({ on: 'plain', n: 7, m: 72, rough, tint, bone: hd, at: (t, a) => { const q = a * TAU, y = .198 - Math.cos(q) * .006 + lerp(hi, lo, t), k = Math.sin(t * PI), r = out(y, q) + up * Math.sqrt(k) - .002; return big(V(Math.cos(q) * (Math.cos(q) > .55 ? r * .90 : r), y, Math.sin(q) * r)); } }); strap(-.0145, .0145, .0125, B, .85); strap(-.0045, .0045, .0138, F, .8);
}
// Hair is combed: broad flat locks lying over one another, each following its own line. c(t): the middle of it, n(t): which way is out, w and h: how wide and how thick.
// Its light is mostly the light on the whole head of hair, not on every lock by itself
export function comb(P, { c, n, w, h, bone, tint, u = 0, seg = 12, m = 8, soft = .66, shade = () => 1 }) {
  const e = 4e-3, T = V(), S = V(), O = V(), from = P.n, fr = new Map(), frame = t => { let f = fr.get(t); if (!f) { O.copy(n(t)).normalize(); T.subVectors(c(Math.min(1, t + e)), c(Math.max(0, t - e))).normalize(); S.crossVectors(T, O).normalize(); O.crossVectors(S, T); fr.set(t, f = [c(t), S.clone(), O.clone()]); } return f; }, out = [];
  P.loft({ on: 'hair', n: seg, m, rough: .74, tint, bone, part: [u, 0, u + .22, 1], shade: (t, a) => { const q = Math.sin(a * TAU); return shade(t) * (.90 + .14 * smooth(-.4, .8, q)) * (1 - .12 * Math.abs(Math.cos(a * TAU)) ** 4); }, at: (t, a) => { const [p, s, o] = frame(t), q = a * TAU, x = Math.cos(q), y = Math.sin(q), rib = y > 0 ? .16 * Math.sin(x * 7 + u * 40) : 0; return p.clone().addScaledVector(s, x * w(t)).addScaledVector(o, (Math.abs(y) ** .8 * Math.sign(y) + rib) * h(t)); } });
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= m; j++) { const k = (from + i * (m + 1) + j) * 3, o = frame(i / seg)[2]; if (Math.sin(j / m * TAU) < -.1 && i < seg - 1) continue; S.set(P.N[k], P.N[k + 1], P.N[k + 2]).lerp(o, i < seg - 1 ? soft : 1).normalize(); P.N[k] = S.x; P.N[k + 1] = S.y; P.N[k + 2] = S.z; }
}
export const line = pts => { const Q = pts.map(p => V(...p)); return t => { const k = clamp(t) * (Q.length - 1), i = Math.min(Q.length - 2, Math.floor(k)), f = k - i, a = Q[Math.max(0, i - 1)], b = Q[i], c = Q[i + 1], d = Q[Math.min(Q.length - 1, i + 2)], f2 = f * f, f3 = f2 * f; return V().addScaledVector(a, -.5 * f + f2 - .5 * f3).addScaledVector(b, 1 - 2.5 * f2 + 1.5 * f3).addScaledVector(c, .5 * f + 2 * f2 - 1.5 * f3).addScaledVector(d, -.5 * f2 + .5 * f3); }; };
const MID = V(-.010, .190, 0), TIE = [-.034, .276, .098];
// p moved out from the middle of the head until it lies on the hair, up off it
const onto = (p, up) => { const d = p.clone().sub(MID).normalize(); let r = .16; for (let i = 0; i < 22; i++) r -= capAt([MID.x + d.x * r, MID.y + d.y * r, d.z * r]) * .8; return d.multiplyScalar(r + up).add(MID); };
// everything behind the fringe: parted down the middle from the forehead to the nape, and drawn from the parting and the hairline to where it is tied
export function combed(P, hair, streak, { tie = TIE, count = 19 } = {}) {
  const H = lin(hair), T = lin(streak), edge = line([[.060, .118, .086], [.082, .190, .080], [.098, .250, .056], [.092, .292, .026], [.062, .318, .002], [.0, .324, .001], [-.068, .300, .001], [-.112, .240, .001], [-.118, .170, .001], [-.100, .122, .004], [-.070, .112, .036], [-.032, .116, .068], [.004, .126, .082]]);
  for (const s of [-1, 1]) for (let i = 0; i < count; i++) { const f = (i + .5) / count, a = edge(f), b = V(...tie), j = noise(i * 2.7, s * 4 + 6), far = a.distanceTo(b), up = .0022 + (i % 3) * .0016, squash = p => 1 - .80 * gauss(p.y - .198, .020) * smooth(.06, .02, p.x);
    const mid = t => { const p = a.clone().lerp(b, t); p.y += .020 * j * Math.sin(t * PI); p.x += .010 * j * Math.sin(t * PI); return p; }, c = t => { const p = mid(t), q = onto(p, 0), lift = up + .0065 * Math.sin(Math.min(1, t * 1.15) * PI) * (.6 + .4 * (i % 2)) - .004 * smooth(.10, 0, t); q.addScaledVector(q.clone().sub(MID).normalize(), lift * squash(q)); q.z = Math.max(q.z, .0008); q.z *= s; return big(q); };
    const wide = clamp(far * .19, .0175, .031); comb(P, { c, n: t => c(t).sub(big(MID.clone())), w: t => wide * (1.12 - .62 * smooth(.25, 1, t)) * (.30 + .70 * smooth(0, .22, t)), h: t => .0088 * (.12 + .88 * Math.sin(Math.min(1, t * 1.1) * PI) ** .7) + .0012, bone: hd, tint: i === 7 ? T : H.map(v => v * (1 + .10 * j)), u: (i * .137) % .78, seg: 14, m: 8, shade: t => lerp(.84, 1.03, smooth(0, .30, t)) * lerp(1, .84, smooth(.80, 1, t)) }); }
}
// the front of it: from the parting out over the goggles to either side, and long bits in front of the ears
export function fringe(P, hair, streak, { long = true } = {}) {
  const H = lin(hair), T = lin(streak), one = (pts, wide, tint, u, thick = .0052, seg = 14) => { const l = line(pts), c = t => big(l(t)); comb(P, { c, n: t => { const p = l(t); return V(p.x + .02, (p.y - .17) * .55, p.z * 1.1); }, w: t => wide * 1.18 * (.40 + .60 * smooth(0, .30, t)) * Math.max(.03, 1 - smooth(.42, 1, t) ** 1.35), h: t => thick * 1.6 * (.5 + .5 * smooth(0, .3, t)) * Math.max(.10, 1 - smooth(.5, 1, t) ** 1.3), bone: hd, tint, u, seg, m: 8, shade: t => lerp(.74, 1.05, smooth(0, .35, t)) }); };
  for (const s of [-1, 1]) {
    one([[.058, .318, .004 * s], [.092, .304, .026 * s], [.108, .272, .058 * s], [.092, .238, .088 * s], [.074, .214, .104 * s]], .021, H, .05); one([[.066, .314, .003 * s], [.104, .294, .016 * s], [.124, .262, .040 * s], [.120, .236, .064 * s], [.108, .222, .080 * s]], .019, H.map(v => v * 1.05), .30);
    one([[.070, .313, .001 * s], [.112, .290, .006 * s], [.133, .260, .018 * s], [.136, .236, .034 * s], [.131, .222, .048 * s]], .015, H, .52); one([[.050, .320, .006 * s], [.076, .310, .040 * s], [.084, .276, .076 * s], [.062, .240, .100 * s], [.044, .218, .110 * s]], .021, H.map(v => v * .95), .70);
    if (long) { one([[.074, .270, .078 * s], [.086, .226, .100 * s], [.078, .168, .106 * s], [.074, .110, .096 * s], [.086, .062, .094 * s], [.104, .034, .106 * s]], .0165, H, .15, .0056, 18); one([[.056, .262, .088 * s], [.062, .206, .108 * s], [.054, .148, .108 * s], [.050, .096, .098 * s], [.058, .058, .102 * s]], .0150, T, .62, .0052, 16); }
  }
  one([[.070, .312, .004], [.116, .288, .016], [.136, .262, .026], [.140, .244, .028], [.141, .230, .024]], .010, T, .40, .0040);
}
// a bunch of hair, on the scarf's bones: tied tight, full below the tie, and turned out at the ends
export function bunch(P, hair, streak, { long = .56, wide = .058, two = true } = {}) {
  const H = lin(hair), T = lin(streak), LINK = .175, full = through([[0, .020], [-.06, .55], [-.20, .98], [-.42, 1.0], [-.70, .80], [-1, .50]].map(([y, r]) => [y, r])); for (const s of two ? [-1, 1] : [0]) { const base = s > 0 ? 21 : SCARF, bone = p => { const q = clamp(-p.y / LINK, 0, 4.999), b = Math.floor(q); return [base + b, base + Math.min(4, b + 1), smooth(.35, 1, q - b)]; };
    // [how many, how far out, how wide, how thick, how long, how dark]: a full middle, big locks lying round it that each come to a point, and a few that got away
    let k = 0; for (const [N, out, w0, h0, l0, dark] of [[4, .34, .040, .030, .94, .96], [6, .80, .037, .021, 1, 1], [4, 1.02, .017, .011, .90, 1.05]]) for (let i = 0; i < N; i++, k++) { const h = noise(k * 3.7, s * 5 + 9), A = i / N * TAU + out * 2 + h * .4, l = long * l0 * (1 + .14 * h), turn = (.35 + .4 * h) * (k & 1 ? 1 : -.5), dir = u => { const q = A + turn * u; return V(Math.cos(q), 0, Math.sin(q)); };
      const c = u => { const [r] = full(-u), d = dir(u), e = smooth(.62, 1, u) ** 1.5; return V(0, -l * u, s * .012 * Math.sin(u * 4.4)).addScaledVector(d, wide * out * r * (1 - .35 * e) + .008 * Math.sin(u * 6 + k) * u + e * .018 * (i & 1)); };
      comb(P, { c, n: u => dir(u), w: u => w0 * (.32 + .68 * smooth(0, .24, u)) * Math.max(.03, 1 - smooth(.42, 1, u) ** 1.25), h: u => h0 * (.5 + .5 * smooth(0, .25, u)) * Math.max(.06, 1 - smooth(.50, 1, u) ** 1.3), bone, tint: (out > .6 && k % 5 === 0) ? T : H.map(v => v * dark), u: (k * .173) % .78, seg: 22, m: 12, soft: .42, shade: u => lerp(.84, 1.06, smooth(.05, .5, u)) }); } }
}
// the warmer: soft knit with little hearts all over, and the way light runs along hair. Both go on the sheet
export const warmer = (cl, o) => cl.on('warm', (c, h, W, H) => { SEW.fill(c, o.warm || '#ee4f94', 0, 0, W, H); for (let x = 0; x < W; x += 4) { h.fillStyle = SEW.gray(x & 4 ? .10 : -.14); h.fillRect(x, 0, 4, H); } for (let j = 0; j < 5; j++) for (let i = -1; i < 10; i++) { const x = (i + (j & 1) * .5 + .25) * W / 10, y = (j + .55) * H / 5; c.save(); c.translate(x, y); c.scale(2.0, 1); (o.icon || SEW.heart)(c, 0, 0, 10.5); c.restore(); c.fillStyle = o.print || '#fff3f4'; c.fill(); } SEW.fill(c, 'rgba(90,10,50,.22)', 0, 0, W, 3); SEW.seam(c, h, [[0, 8], [W, 8]], { w: 3, stitch: o.print || '#fff3f4', both: false }); });
// the back of a glove: a padded piece sewn on in three rolls, and a dart up to each finger
export const gloves = (cl, o) => cl.on('face', (c, h, W, H) => { const X = z => (.5 + z / .13) * W, Y = y => (.05 - y) / .215 * H, box = (z, a, b, r) => [[X(-z), Y(a) + r], [X(-z) + r, Y(a), X(z) - r, Y(a)], [X(z), Y(a) + r], [X(z), Y(b) - r], [X(z) - r, Y(b), X(-z) + r, Y(b)], [X(-z), Y(b) - r], [X(-z), Y(a) + r]]; SEW.fill(c, o.fingers, 0, 0, W, H);
  const p = box(.040, -.001, -.096, 9); SEW.path(c, p, true); c.fillStyle = o.back; c.fill(); SEW.seam(c, h, p, { w: 3.5, stitch: o.stitch, both: false }); for (const k of [1, 2]) { const y = .004 - k * .104 / 3, L = [[X(-.040), Y(y)], [X(.040), Y(y)]]; for (const [w, a] of [[12, .07], [6, .12], [2, .32]]) { SEW.path(c, L); c.strokeStyle = `rgba(110,15,70,${a})`; c.lineWidth = w; c.stroke(); } } (o.icon || SEW.heart)(c, X(0), Y(-.048), 12); c.fillStyle = o.stitch; c.fill(); });
const strands = cl => cl.on('hair', (c, h, W, H) => { SEW.fill(c, '#e6e6e6', 0, 0, W, H); for (let i = 0; i < 620; i++) { const x = (i * 97.31) % W, w = .8 + (i * 7 % 5) * .55, d = noise(i * 1.7, 3), e = 5 * noise(i * .9, 8), run = q => { q.beginPath(); q.moveTo(x, -2); q.bezierCurveTo(x + e, H * .3, x - e, H * .7, x + e * .6, H + 2); q.stroke(); }; c.strokeStyle = d > 0 ? `rgba(255,255,255,${(.10 + d * .30).toFixed(3)})` : `rgba(120,60,50,${(.03 - d * .17).toFixed(3)})`; c.lineWidth = w; run(c); h.strokeStyle = SEW.gray(d * .30); h.lineWidth = w * 1.2; run(h); }
  for (const [y, k, a] of [[.34, .16, .30]]) { const g = c.createLinearGradient(0, (y - k) * H, 0, (y + k) * H); g.addColorStop(0, 'rgba(255,250,235,0)'); g.addColorStop(.5, `rgba(255,250,235,${a})`); g.addColorStop(1, 'rgba(255,250,235,0)'); c.fillStyle = g; c.fillRect(0, (y - k) * H, W, 2 * k * H); } });
export const basics = (cl, o) => { warmer(cl, o); strands(cl); cl.on('knit', (c, h, W, H) => SEW.knit(c, h, 0, 0, W, H, 14)); return cl; };

// cloth that isn't new: a little uneven all over, and darker down in the seams
export const aged = o => (c, W, H, n = 90) => { for (let i = 0; i < n; i++) { const x = (i * 137.5) % W, y = (i * 91.7) % H, r = 26 + (i * 17) % 60, v = noise(i * 1.3, 4), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, v > 0 ? `rgba(255,255,255,${(v * .16).toFixed(3)})` : `rgba(${o.worn},${(-v * .16).toFixed(3)})`); g.addColorStop(1, `rgba(${o.fade},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } };
// a line of stitching the padding is held down by: the cloth goes in, and puckers away from it to both sides
export const tucked = o => (c, h, pts, seed = 1) => { let r = seed * 7919 % 2147483647; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; for (let i = 1; i < pts.length; i++) for (let n = 0; n < 2; n++) { const t = rnd(), x = lerp(pts[i - 1][0], pts[i][0], t), y = lerp(pts[i - 1][1], pts[i][1], t), s = rnd() < .5 ? -1 : 1, l = 10 + rnd() * 24, w = 2 + rnd() * 3, tip = x + (rnd() - .5) * 16; for (const [q, col] of [[h, SEW.gray(-.16)], [c, `rgba(${o.dark},.09)`]]) { q.fillStyle = col; q.beginPath(); q.moveTo(x - w, y); q.quadraticCurveTo(x - w * .2, y + s * l * .4, tip, y + s * l); q.quadraticCurveTo(x + w * .4, y + s * l * .4, x + w, y); q.fill(); } }
  for (const [w, a] of [[22, .05], [12, .07], [5, .12], [2, .30]]) { SEW.path(c, pts); c.strokeStyle = `rgba(${o.deep},${a})`; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); } for (const [w, a] of [[9, .20], [3, .7]]) { SEW.path(h, pts); h.globalAlpha = a; h.strokeStyle = SEW.gray(-.6); h.lineWidth = w; h.stroke(); h.globalAlpha = 1; } };
// a padded jacket's picture: cloth, the lines of stitching that hold the padding down, a yoke, a zip, pockets, a knitted hem, and the sleeves. o: its colours, and what is on the back
export function puffer(cl, o) {
  const worn = aged(o);
  const tuck = tucked(o);
  cl.on('coat', (c, h, W, H) => {
    const Y = y => (NECK - y) / (NECK - HEM) * H, M = W / 2 / WIDE, F = W * .25, K = W * .75, half = W / 2; o.cloth ? o.cloth(c, h, W, H) : SEW.fill(c, o.main, 0, 0, W, H); worn(c, W, H);
    for (const [C, dir, front] of [[F, 1, 1], [K, -1, -1]]) { const X = z => C + dir * z * M, zs = Array.from({ length: 45 }, (_, i) => (i / 44 - .5) * WIDE), at = (L, z) => Y(front > 0 ? high(L, .150 * Math.sqrt(Math.max(0, 1 - (z / .172) ** 2))) : L), clip = q => { q.save(); q.beginPath(); q.rect(C - half / 2, 0, half, H); q.clip(); }; clip(c); clip(h);
      for (const s of [-1, 1]) { const L = [[X(s * .235), Y(.262)], [X(s * .150), Y(.225), X(s * .138), Y(.12)], [X(s * .150), Y(-.06)]]; SEW.path(c, [...L, [X(s * .235), Y(-.06)]], true); c.fillStyle = o.side; c.fill(); SEW.seam(c, h, L, { w: 3.5, stitch: o.light, both: false }); } // darker down the sides
      if (o.quilt !== false) ROLLS.slice(1, -1).forEach((L, i) => tuck(c, h, zs.map(z => [X(z), at(L + sag(z, front), z)]), i * 3 + front + 5));
      const yoke = zs.map(z => [X(z), Y(.322 - .040 * Math.exp(-((z / .055) ** 2)) + .010 * Math.min(1, Math.abs(z) / .2))]); for (const q of [c, h]) { SEW.path(q, [[X(-.23), -9], ...yoke, [X(.23), -9]], true); q.fillStyle = q === c ? o.light : SEW.gray(.04); q.fill(); } SEW.path(c, yoke); c.strokeStyle = o.line; c.lineWidth = 8; c.stroke(); SEW.path(h, yoke); h.strokeStyle = SEW.gray(.9); h.lineWidth = 6; h.stroke(); SEW.seam(c, h, yoke.map(([x, y]) => [x, y + 9]), { w: 3, stitch: o.line, both: false });
{ const band = zs.map(z => [X(z), at(-.058, z)]), tape = zs.map(z => [X(z), at(-.077, z)]); for (const q of [c, h]) { q.save(); SEW.path(q, [...band, [X(.23), H + 9], [X(-.23), H + 9]], true); q.clip(); } SEW.fill(c, o.light, C - half / 2, 0, half, H); SEW.fill(h, SEW.gray(0), C - half / 2, 0, half, H); SEW.rib(c, h, C - half / 2, 0, half, H, 8, .55); SEW.path(c, tape); c.strokeStyle = o.line; c.lineWidth = 7; c.stroke(); c.restore(); h.restore(); SEW.seam(c, h, band, { w: 4 }); } // knitted hem
      c.restore(); h.restore(); }
    const Z = 0; SEW.fill(c, o.zip, F - 9, Z, 18, H); SEW.fill(h, SEW.gray(-.3), F - 11, Z, 22, H); for (let y = Z; y < H; y += 6) { SEW.fill(c, o.teeth, F - 4.5 + (y / 6 & 1) * 3, y, 6, 3.2); SEW.fill(h, SEW.gray(.8), F - 4.5 + (y / 6 & 1) * 3, y, 6, 3.2); } for (const s of [-1, 1]) SEW.seam(c, h, [[F + s * 19, 0], [F + s * 19, H]], { w: 3, stitch: o.line, both: false });
    for (const s of [-1, 1]) { const a = [F + s * .062 * M, Y(.108)], b = [F + s * .100 * M, Y(.030)], w = 8, B = [[a[0] - w, a[1]], [a[0] + w, a[1]], [b[0] + w, b[1]], [b[0] - w, b[1]]]; SEW.path(c, B, true); c.fillStyle = o.light; c.fill(); SEW.path(h, B, true); h.fillStyle = SEW.gray(.6); h.fill(); SEW.seam(c, h, [a, b], { w: 3, stitch: o.line, dark: .5 }); }
    SEW.star(c, F + .072 * M, Y(.352), 17, .5, .2); c.fillStyle = o.line; c.fill(); SEW.star(h, F + .072 * M, Y(.352), 17, .5, .2); h.fillStyle = SEW.gray(.6); h.fill();
    o.back(c, h, K, Y);
  });
  cl.on('arm', (c, h, W, H) => { const L = UA + FA, S = k => k / L * H, us = Array.from({ length: 49 }, (_, i) => i / 48); o.cloth ? o.cloth(c, h, W, H) : SEW.fill(c, o.main, 0, 0, W, H); worn(c, W, H, 60); if (o.quilt !== false) CUFFS.slice(0, -1).forEach((k, i) => tuck(c, h, us.map(u => [u * W, S(k)]), i + 20));
    if (o.stripe !== false) { SEW.fill(c, o.light, W * .5 - 34, 0, 68, H); SEW.fill(c, o.line, W * .5 - 23, 0, 46, H); for (const s of [-1, 1]) SEW.seam(c, h, [[W * .5 + s * 36, 0], [W * .5 + s * 36, H]], { w: 3 }); }
    const top = us.map(u => [u * W, S((ARMS.at[1] - .331 + Math.sin(ARMS.out) * .068 * Math.cos((u - .5) * TAU)) / Math.cos(ARMS.out))]); for (const q of [c, h]) { SEW.path(q, [[0, -40], ...top, [W, -40]], true); q.fillStyle = q === c ? o.light : SEW.gray(.04); q.fill(); } SEW.path(c, top); c.strokeStyle = o.line; c.lineWidth = 8; c.stroke(); SEW.path(h, top); h.strokeStyle = SEW.gray(.9); h.lineWidth = 6; h.stroke(); SEW.seam(c, h, top.map(([x, y]) => [x, y + 9]), { w: 3, stitch: o.line, both: false }); });
}

// the picture of flared trousers: whatever cloth they are cut from, a gore let into the flare, a stripe down the side, a knee that has been knelt on and two back pockets
export function flares(cl, o) {
  cl.on('leg', (c, h, W, H) => { o.cloth(c, h, W, H); const F = FLARE.foot + HIP[1], L = y => (FLARE.rise - y) / (FLARE.rise - F) * H, K = -TH + HIP[1], O = W * .25, wrap = f => { for (const x of [0, W]) { c.save(); h.save(); c.translate(x, 0); h.translate(x, 0); f(); c.restore(); h.restore(); } }, st = { w: 3.5, stitch: o.stitch, both: false };
    const cr = []; for (let i = 0; i < 60; i++) { const a = noise(i * 2.1, 1), b = noise(i * 3.7, 2), q = i % 3, y = q ? q === 1 ? K + b * .12 : F + .04 + .10 * Math.abs(b) * 2 : -.15 + b * .07, x = W * (q === 1 ? .5 + a * .44 : (i * .137) % 1); cr.push([x, L(y), x + W * (.20 + .12 * a), L(y + .035 * a - .01), 18 * b, 20 + 12 * Math.abs(a)]); } SEW.creases(h, cr, .12); for (const [x, y, r, a] of [[0, K + .01, 92, .15], [W, K + .01, 92, .15], [W * .42, -.11, 80, .09]]) { const g = c.createRadialGradient(x, L(y), 0, x, L(y), r); g.addColorStop(0, `rgba(${o.rub},${a})`); g.addColorStop(1, `rgba(${o.rub},0)`); SEW.fill(c, g, x - r, L(y) - r, r * 2, r * 2); }
    SEW.path(c, [[O - 9, L(K - .02)], [O + 9, L(K - .02)], [O + 74, H], [O - 74, H]], true); c.fillStyle = o.gore; c.fill(); SEW.path(h, [[O - 9, L(K - .02)], [O + 9, L(K - .02)], [O + 74, H], [O - 74, H]], true); h.fillStyle = SEW.gray(.10); h.globalAlpha = .5; h.fill(); h.globalAlpha = 1; for (const s of [-1, 1]) SEW.seam(c, h, [[O + s * 9, L(K - .02)], [O + s * 74, H]], { w: 4, stitch: o.light }); // a gore let into the flare
    SEW.fill(c, o.line, O - 15, 0, 30, L(K - .02)); SEW.fill(c, o.light, O - 15, 0, 5, L(K - .02)); SEW.fill(c, o.light, O + 10, 0, 5, L(K - .02)); for (const s of [-1, 1]) SEW.seam(c, h, [[O + s * 17, 0], [O + s * 17, L(K - .02)]], st); if (o.stars !== false) for (let i = 0; i < 3; i++) { const y = L(K - .13 - i * .095), r = 12 + i * 5; SEW.star(c, O, y, r, .5, i * .3); c.fillStyle = o.light; c.fill(); SEW.star(h, O, y, r, .5, i * .3); h.fillStyle = SEW.gray(.6); h.fill(); }
    SEW.seam(c, h, [[W * .75, 0], [W * .75, H]], { w: 4 }); wrap(() => { SEW.seam(c, h, [[0, 0], [0, L(-.17)]], { ...st, both: true }); }); SEW.seam(c, h, [[W * .5, 0], [W * .5, L(-.18)]], { ...st, both: true }); SEW.seam(c, h, [[0, H - 18], [W, H - 18]], { w: 4, stitch: o.stitch });
    SEW.fill(h, SEW.gray(.3), 0, 0, W, L(-.076)); SEW.seam(c, h, [[0, L(-.078)], [W, L(-.078)]], st); SEW.seam(c, h, [[W * .06, L(-.078)], [W * .10, L(-.115), W * .22, L(-.125)]], st);
    const x = W * .395, P5 = [[x - 40, L(-.100)], [x + 40, L(-.100)], [x + 37, L(-.165)], [x, L(-.182)], [x - 37, L(-.165)]]; for (const q of [c, h]) { SEW.path(q, P5, true); q.fillStyle = q === c ? o.pocket : SEW.gray(.35); q.fill(); } SEW.seam(c, h, [...P5, P5[0]], st); o.icon(c, x, L(-.138), 19); c.strokeStyle = o.stitch; c.lineWidth = 3.5; c.stroke(); });
}

// ---- Bubblegum. Baby pink, chocolate and white, and it is all there for the jacket: short, soft, fur at the neck, and a heart across the back
const PINK = '#f59cc2', HOT = '#ee4f94', CREAM = '#fff3f4', BROWN = '#4a2c38', SILVER = '#d5d9e6';
export const FLARE = { rise: -.022, hold: 1, foot: -TH - SH - .022, thigh: .094, knee: .074, calf: .096, hem: .142, stack: .055, crotch: -.122, slouch: .8, over: .36, pinch: .44, waist: [.100, .112, .140] };
const BLONDE = '#f8d0a0';
export const bubblegum = {
  frame: { tall: .10, neck: .022 }, tail: { at: [-.040, .305, .118], two: true }, zip: [.140, .345, 0], hang: [-.118, -.052, -.030], goes: { board: 'sweetheart', charm: 'heart' },
  cuff: { fur: lin('#fbeef0') }, mitt: { glove: lin(HOT), cuff: lin('#fbeef0'), strap: lin(PINK), tab: lin(CREAM), palm: lin('#c93a7c') },
  charms: [.66, 1.0], kit: { glove: [lin('#fbe3ec'), .85], glove2: [lin('#f4d0de'), .82], boot0: [lin(CREAM), .62], boot1: [lin('#e9a9c6'), .7], boot2: [lin(PINK), .9], boot3: [lin(HOT), .5], boot4: [lin(HOT), .5], boot5: [[.82, .84, .9], -.15], boot6: [lin('#f3dfe4'), .5], boot7: [lin('#f7b9d3'), .5], strap: [lin(BROWN), .7] },
  sew(P) {
    const white = lin('#fbeef0'), pink = lin(PINK), hot = lin(HOT);
    coat(P); this.trousers(P);
    // the hood, lying down the back, and the fur on it that goes round the neck
    const hood = through([[0, .060, .034], [-.08, .100, .044], [-.30, .124, .054], [-.62, .112, .054], [-.82, .084, .044], [-.94, .048, .028], [-1, .004, .006]]); P.loft({ on: 'collar', n: 40, m: 56, rough: .92, bone: on(CHEST), at: (t, a) => { const q = angle(a), [w, d] = hood(-t), z = Math.sin(q) * w, y = lerp(.480, .286, t) + .9 * z * z, back = Math.max(0, -Math.cos(q)), fold = Math.sin((t * 9 - z * z * 330) + Math.sin(z * 22 + 1) * .7); return V(lerp(-.076, -.122, t ** .8) + Math.cos(q) * d - back * .0065 * fold * smooth(0, .2, t) * smooth(1, .8, t), y, z); } }); // slack cloth, hanging in curves from one side of the neck to the other
    const round = t => { const q = t * TAU, c = Math.cos(q), d = Math.sin(q); return V(-.022 + (c > 0 ? .104 : .132) * c, .452 + .030 * -c + .010 * Math.cos(q * 2), .122 * d); }; trim(P, round, t => .026 + .007 * -Math.cos(t * TAU), on(CHEST), white, { n: 44, m: 12, long: .026 });
    for (const s of [-1, 1]) trim(P, t => { const q = t * TAU; return V(Math.cos(q) * .050, .036, Math.sin(q) * .052); }, .013, on(HAND + (s > 0 ? 1 : 0)), white, { n: 20, m: 8, long: .016, up: V(0, 1, .01) });
    for (const s of [-1, 1]) glove(P, s, { fingers: hot, back: pink, cuff: white, strap: hot });
    headOf(P, { hair: BLONDE, lens: '#7b2cbf', glare: '#ff7fc4', band: HOT }); combed(P, BLONDE, '#f58cbb'); fringe(P, BLONDE, '#f58cbb'); bunch(P, BLONDE, '#f58cbb');
    for (const [x, y, z, a, r, c] of [[.052, .286, .066, .7, .030, '#7fd4ff'], [.030, .296, -.070, -.9, .026, '#c9a2ff'], [-.092, .286, .030, 2.7, .030, '#ff7ab8'], [-.118, .236, -.036, 3.5, .034, '#7fd4ff'], [-.030, .300, -.048, -1.4, .024, '#ffe38a']]) for (const g of clipParts(r)) { g.rotateZ(.35).rotateY(-a).translate(...big(V(x, y, z)).toArray()); P.put(g, [...lin(c), .16], [HEAD, HEAD, 0]); }
    for (const s of [-1, 1]) trim(P, t => big(V(-.036 + Math.cos(t * TAU) * .021, .278 + Math.sin(t * TAU) * .021, s * .101)), .009, hd, hot, { n: 16, m: 7, long: .014, up: V(0, 0, 1) });
  },
  // what you see of it when you look down yourself
  lower(P) {
    this.trousers(P, { n: 140, m: 84 }); coat(P, { arms: false, step: .0078 });
  },
  trousers(P, o) {
    P.loft({ on: 'plain', n: 12, m: 20, rough: .95, tint: lin(BROWN).map(v => v * 1.1), bone: on(PELVIS), at: (t, a) => { const q = a * TAU, k = Math.sin(t * PI); return V(-.004 + Math.cos(q) * k * .086, -.104 + Math.cos(t * PI) * .050, Math.sin(q) * k * .062); } }); // a gusset, so that sitting down opens no gap between the legs
    return pants(P, { ...FLARE, n: 90, m: 56, rough: .95, lining: lin('#1d1018'), ...o });
  },
  paint() {
    const cl = basics(new Cloth(), {}); gloves(cl, { fingers: HOT, back: PINK, stitch: CREAM });
    puffer(cl, { main: PINK, light: CREAM, line: HOT, zip: BROWN, teeth: SILVER, side: 'rgba(238,79,148,.72)', dark: '120,20,80', deep: '110,15,70', worn: '130,20,80', fade: '200,90,140',
      back(c, h, K, Y) {
        const hy = Y(.196), r = 96; for (const [k, a, b] of [[1.13, CREAM, .35], [1, HOT, .55], [.80, '#ff86b8', .5]]) { SEW.heart(c, K, hy, r * k); c.fillStyle = a; c.fill(); SEW.heart(h, K, hy, r * k); h.fillStyle = SEW.gray(b); h.fill(); } SEW.heart(c, K, hy, r * .9); c.setLineDash([7, 5]); c.lineWidth = 2.4; c.strokeStyle = CREAM; c.stroke(); c.setLineDash([]); SEW.heart(h, K, hy, r * 1.16); h.strokeStyle = SEW.gray(-.8); h.lineWidth = 4; h.stroke();
        for (const q of [c, h]) { q.font = '400 40px DreamSign, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; q.save(); q.translate(K, hy - 4); q.rotate(.10); q.scale(-1, 1); if (q === c) { q.strokeStyle = BROWN; q.lineWidth = 12; q.strokeText('DREAM', 0, 0); q.fillStyle = CREAM; q.fillText('DREAM', 0, 0); } else { q.fillStyle = SEW.gray(.8); q.fillText('DREAM', 0, 0); } q.restore(); }
      } });
    // A stitched shooting star over the sleeve stripe. Keep it large enough for the chase camera.
    cl.on('arm', (c, h, W, H) => {
      const x = W / 2, y = H * .39, r = Math.min(W * .145, H * .097);
      for (const [k, col, height] of [[1, '#67276c', .28], [.88, CREAM, .58], [.75, '#8a48b0', .42]]) {
        for (const q of [c, h]) {
          q.beginPath(); q.arc(x, y, r * k, 0, TAU);
          q.fillStyle = q === c ? col : SEW.gray(height); q.fill();
        }
      }
      for (const [dx, dy, size] of [[-.08, -.04, .62], [.39, .31, .16], [.38, -.39, .12]]) {
        for (const q of [c, h]) {
          SEW.star(q, x + r * dx, y + r * dy, r * size, .47, -.23);
          q.fillStyle = q === c ? (size > .5 ? '#ffe186' : CREAM) : SEW.gray(.92); q.fill();
        }
      }
    });
    // Corduroy: soft ridges running down the leg, each in two tones so they still show when the cloth is a few pixels wide, and rubbed paler where the knees and the seat have been
    const WALES = 54, cord = (c, h, W, H) => {
      const w = W / WALES; SEW.fill(c, BROWN, 0, 0, W, H);
      for (let i = 0; i < WALES; i++) {
        const x = i * w, v = noise(i * 1.9, 6) * .05, g = h.createLinearGradient(x, 0, x + w, 0); [[0, -.55], [.16, -.15], [.5, .34], [.84, -.15], [1, -.55]].forEach(([t, k]) => g.addColorStop(t, SEW.gray(k))); SEW.fill(h, g, x, 0, w + .5, H);
        SEW.fill(c, `rgba(255,196,214,${(.11 + v).toFixed(3)})`, x + w * .24, 0, w * .52, H); SEW.fill(c, 'rgba(22,6,20,.26)', x - w * .13, 0, w * .26, H);
      }
      for (let i = 0; i < 2600; i++) { const x = (i * 131.7) % W, y = (i * 77.1 + (i % 7) * 31) % H; c.fillStyle = i & 1 ? 'rgba(255,214,226,.05)' : 'rgba(20,4,16,.07)'; c.fillRect(x, y, 2, 5 + i % 9); }
    };
    flares(cl, { cloth: cord, stitch: PINK, gore: PINK, line: HOT, light: CREAM, pocket: '#5d3a48', rub: '255,206,218', icon: SEW.heart });
    cl.on('strap', (c, h, W, H) => { SEW.fill(c, HOT, 0, 0, W, H); }); cl.on('strap', (c, h, W, H) => { const [, , w] = AT.strap; for (let i = 0; i < 16; i++) { const x = (i + .5) * w / 16; c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x, H / 2, 2.6, H * .22, 0, 0, 7); c.fill(); h.fillStyle = SEW.gray(1); h.beginPath(); h.ellipse(x, H / 2, 2.6, H * .22, 0, 0, 7); h.fill(); } });
    cl.on('collar', (c, h, W, H) => { SEW.fill(c, PINK, 0, 0, W, H); SEW.seam(c, h, [[W * .5, 0], [W * .5, H]], { w: 4, stitch: CREAM }); aged({ worn: '130,20,80', fade: '200,90,140' })(c, W, H, 30); });
    return cl.texture();
  },
};
import * as THREE from './three.module.min.js';
function buckle() { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, l = i & 1 ? .017 : .033; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * l, Math.sin(a) * l); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: true, bevelThickness: .004, bevelSize: .003, bevelSegments: 2 }); g.rotateY(PI / 2); g.rotateZ(-.12); g.translate(.112, -.029, 0); return g; }
