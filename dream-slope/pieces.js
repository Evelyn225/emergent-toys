// What the girls' outfits have in common, and the hats. An outfit is a jacket, a pair of flares, gloves and a head, and dressed() sews them together.
import { Cloth, SEW, AT, SHEET, V, noise, lerp, smooth, clamp, TAU, PI } from './clothes.js';
import { coat } from './coat.js';
import { pants } from './legs.js';
import { sd, mesh } from './util.js';
import { PELVIS, CHEST, HEAD, HAND, FLARE, lin, big, trim, glove, basics, gloves, puffer, flares, aged, tucked, comb, line } from './looks.js';

const on = b => () => [b, b, 0];
// ---- pictures small enough to print: each is a path, and whoever asked fills it
export const star = (q, x, y, r) => SEW.star(q, x, y, r * 1.25, .5, .1);
export const butterfly = (q, x, y, r, a = 0) => { q.save(); q.translate(x, y); q.rotate(a); q.scale(r * 1.25, r * 1.25); q.beginPath(); for (const s of [-1, 1]) { q.moveTo(0, -.08); q.bezierCurveTo(s * .28, -.92, s * 1.10, -.98, s * 1.02, -.40); q.bezierCurveTo(s * .98, -.02, s * .50, .08, 0, .06); q.moveTo(0, .02); q.bezierCurveTo(s * .55, .06, s * .92, .36, s * .66, .74); q.bezierCurveTo(s * .44, 1.02, s * .14, .60, 0, .30); } q.closePath(); q.restore(); };
export const cherry = (q, x, y, r) => { q.beginPath(); for (const [X, Y] of [[-.55, .55], [.55, .75]]) { q.moveTo(x + (X + .52) * r, y + Y * r); q.arc(x + X * r, y + Y * r, r * .52, 0, TAU); const e = .10, T = [x + .15 * r, y - 1.05 * r]; q.moveTo(T[0] - e * r, T[1]); q.lineTo(T[0] + e * r, T[1]); q.lineTo(x + (X + e) * r, y + (Y - .4) * r); q.lineTo(x + (X - e) * r, y + (Y - .4) * r); q.closePath(); } q.moveTo(x + .15 * r, y - 1.05 * r); q.quadraticCurveTo(x + .75 * r, y - 1.45 * r, x + 1.15 * r, y - .85 * r); q.quadraticCurveTo(x + .60 * r, y - .65 * r, x + .15 * r, y - 1.05 * r); q.closePath(); };
// a word across something on your back, a little uphill
export const word = (c, h, text, x, y, { size = 38, ink, fill, turn = .10 }) => { for (const q of [c, h]) { q.save(); q.translate(x, y); q.rotate(turn); q.scale(-1, 1); q.font = `400 ${size}px DreamSign, sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; if (q === c) { q.strokeStyle = ink; q.lineWidth = size * .34; q.strokeText(text, 0, 0); q.fillStyle = fill; } else q.fillStyle = SEW.gray(.8); q.fillText(text, 0, 0); q.restore(); } };
// a shape laid on in layers, [how big, its colour, how high it stands]
export const badge = (c, h, path, x, y, r, layers, edge = 10) => { for (const [k, col, up] of layers) for (const q of [c, h]) { path(q, x, y, r * k); q.lineJoin = 'round'; q.fillStyle = q.strokeStyle = q === c ? col : SEW.gray(up); q.lineWidth = edge; q.stroke(); q.fill(); } };

// ---- round the neck and the head
const ring = (x, f, b, y, z, dip = 0) => t => { const q = t * TAU, c = Math.cos(q); return V(x + (c > 0 ? f : b) * c, y - dip * c, z * Math.sin(q)); };
export const furCollar = (P, tint, { r = .026, long = .026 } = {}) => trim(P, t => { const q = t * TAU, c = Math.cos(q); return V(-.022 + (c > 0 ? .104 : .128) * c, .452 - .024 * c, .122 * Math.sin(q)); }, t => r - .005 * Math.cos(t * TAU), on(CHEST), tint, { n: 44, m: 12, long });
// cloth on the collar goes all the way round the neck, so it is drawn narrower to come out the right size
const finer = (c, h, W, H, cloth) => { for (const q of [c, h]) { q.save(); q.scale(1, .3); } cloth(c, h, W, H / .3); c.restore(); h.restore(); };
// a collar that stands up, padded, and is drawn in round the neck inside
export function collar(P, { rough = .9, tall = 1.5 } = {}) {
  P.tube({ path: ring(-.014, .100, .112, .436, .120, .010), flat: tall, r: t => .032 * (1 + .10 * noise(Math.cos(t * TAU) * 2 + 3, Math.sin(t * TAU) * 2)), m: 20, n: 56, on: 'collar', part: [.02, .02, .98, .98], rough, bone: on(CHEST), up: V(0, 1, .01) });
  P.loft({ on: 'collar', part: [.02, .02, .98, .98], n: 6, m: 48, rough, bone: on(CHEST), at: (t, a) => { const q = -a * TAU, c = Math.cos(q), k = lerp(1, .45, t); return V(-.014 + (c > 0 ? .100 : .112) * c * k, .452 + .014 * Math.sin(t * PI), .120 * Math.sin(q) * k); } });
}
// a hood, up. It is filled out round the head the way padding is, all in one from the fur to the crown, with one seam where the back is set in, and its front is cut open
const dome = ([x, y, z]) => { const p = [x, y, z]; let d = sd.mix(sd.ell(p, [-.014, .214, 0], [.154, .162, .142]), sd.cap(p, [-.020, -.03, 0], [-.016, .13, 0], .098, .106), .05); return sd.mix(d, sd.cap(p, [-.060, .276, 0], [-.120, .226, 0], .080, .066), .07); };
const gap = p => sd.ell(p, [.172, .176, 0], [.150, .152, .124]), BANDS = [-.050, .176, .340], behind = (x, y) => .070 - x + .10 * (y - .19);
const hood = p => {
  const [x, y, z] = p, d = dome(p); if (d > .04) return Math.max(d, -gap(p), -.055 - y);
  const a = behind(x, y), q = Math.atan2(z, y - .19), c = Math.cos(q), s = Math.sin(q), off = smooth(.02, .09, Math.hypot(z, y - .19)); let i = 0; while (i < BANDS.length - 2 && a > BANDS[i + 1]) i++; const l = BANDS[i + 1] - BANDS[i], t = (a - BANDS[i]) / l, n = noise(c * 1.6 + i * 3, s * 1.6 + i) * off, edge = Math.min(t, 1 - t) * l;
  const puff = .021 + .004 * n - .0028 * Math.exp(-((edge / .012) ** 2)) * off, pucker = (1 - Math.abs(Math.sin(q * 11 + noise(q * 2, i * 5) * 3))) ** 2 * .0016 * Math.exp(-((edge / .022) ** 2)) * off, slack = (1 - Math.abs(Math.sin(q * 2.5 + a * 17 + n * 2))) ** 2 * .0042 * off + noise(c * 2.4 + a * 8, s * 2.4 + 5) * .0055 * off;
  return Math.max(d - (puff - pucker - slack) * smooth(.0, .07, y), -gap(p), -.055 - y);
};
export function hoodUp(P, { rough, fur, inside }) {
  const g = mesh(hood, [-.260, -.07, -.185], [.11, .42, .185], .0068, () => [0, 0, 0, 0], true); P.shape(g, HEAD, v => gap([v.x, v.y, v.z]) < .004 ? [[...inside, .95]] : [[1, 1, 1, rough], 'hood', .5 + Math.atan2(v.z, v.y - .19) / TAU, clamp((behind(v.x, v.y) + .05) / .35)]);
  trim(P, t => { const q = t * TAU, c = Math.cos(q), d = Math.sin(q); return V(.070 + .012 * d - .018 * c * c, .180 + .150 * d, .124 * c); }, t => .025 + .005 * Math.sin(t * TAU), on(HEAD), fur, { n: 56, m: 12, long: .030, up: V(1, 0, .01) });
}
export const hoodCloth = (cl, o) => cl.on('hood', (c, h, W, H) => { const tuck = tucked(o), Y = a => (a + .05) / .35 * H; SEW.fill(c, o.main, 0, 0, W, H); aged(o)(c, W, H, 60); BANDS.slice(1, -1).forEach((a, i) => tuck(c, h, Array.from({ length: 65 }, (_, k) => [k / 64 * W, Y(a)]), i * 5 + 3)); });

// hats sit over the hair and above the goggles: lower behind than in front. hat(y, r): a ring of one, y up from the edge
const brow = x => .262 + .11 * (x - .13), FULL = [.158, .146, .136], around = (r, up, a) => { const q = (a - .25) * TAU, c = Math.cos(q), s = Math.sin(q), x = -.006 + (c > 0 ? FULL[0] : FULL[1]) * c * r; return V(x, brow(x) + up, FULL[2] * s * r); };
export function beanie(P, { pom }) {
  const body = (t, a) => { const u = t * .160, k = t < .30 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - .30) / .70) ** 2.3)), p = around(Math.max(.02, k * (1 + .012 * noise(Math.cos(a * TAU) * 2, t * 5 + Math.sin(a * TAU) * 2))), u, a); return lerpTo(p, -.022 * t); };
  P.loft({ on: 'hood', part: [0, .36, 1, 0], n: 26, m: 72, flip: true, rough: .95, bone: on(HEAD), at: body });
  // turned up at the bottom, and thick there
  P.loft({ on: 'hood', part: [0, 1, 1, .42], n: 14, m: 72, flip: true, rough: .95, bone: on(HEAD), at: (t, a) => { const e = Math.min(1, Math.min(t, 1 - t) / .16); return around(1.015 + .075 * Math.sqrt(1 - (1 - e) ** 2), -.006 + t * .062, a); } });
  trim(P, t => V(-.030, .400 + .078 * t, 0), t => .004 + .040 * Math.sqrt(Math.max(0, Math.sin(t * PI))), on(HEAD), pom, { n: 16, m: 18, long: .026, up: V(1, 0, 0) });
}
const lerpTo = (p, x) => { p.x += x; return p; };
export const knitted = (cl, { main, two, icon, print }) => cl.on('hood', (c, h, W, H) => { SEW.fill(c, main, 0, 0, W, H * .40); SEW.fill(c, two, 0, H * .40, W, H); for (const q of [c, h]) { q.save(); q.scale(1, .5); } SEW.knit(c, h, 0, 0, W, H * .78, 16); c.restore(); h.restore(); SEW.rib(c, h, 0, H * .41, W, H, 16, .9); for (let i = 0; i < 9; i++) { const x = (i + .5) / 9 * W, y = H * .20; c.save(); c.translate(x, y); c.scale(2.3, 1); icon(c, 0, 0, 11); c.restore(); c.fillStyle = print; c.fill(); } });
// a bucket hat, all fluff
export function bucket(P, tint) {
  const K = [[0, 1.36, -.032], [.10, 1.34, -.022], [.34, 1.06, .022], [.56, .99, .072], [.72, .87, .104], [.86, .57, .124], [1, .02, .131]], prof = t => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const u = smooth(0, 1, (t - K[i][0]) / (K[i + 1][0] - K[i][0])); return [lerp(K[i][1], K[i + 1][1], u), lerp(K[i][2], K[i + 1][2], u)]; };
  const at = (t, a) => { const [r, y] = prof(t); return around(r, y + (t < .34 ? .008 * Math.sin(a * TAU * 3 + 1) * (1 - t / .34) : 0), a); }, o = { on: 'plain', n: 22, m: 56, flip: true, bone: on(HEAD), at, size: [.95, .34], middle: t => V(-.01, lerp(.30, .31, t), 0) };
  P.loft({ ...o, size: undefined, rough: .95, tint: tint.map(v => v * .72) }); P.fur('loft', { ...o, n: 18, m: 48, tint }, .022); P.loft({ on: 'plain', n: 4, m: 48, rough: .95, tint: tint.map(v => v * .40), bone: on(HEAD), at: (t, a) => { const [r, y] = prof(t * .34); return around(r * .985, y - .004, a); } }); // and the underside of the brim
}
// ear muffs: two balls of fur and a band over the top
export function muffs(P, tint, band) {
  P.tube({ path: t => { const q = (t - .5) * PI * 1.04; return big(V(-.012, .196 + .150 * Math.cos(q), .136 * Math.sin(q))); }, r: () => .0085, flat: 1, m: 10, n: 40, on: 'plain', rough: .35, tint: band, bone: on(HEAD), up: V(1, 0, 0) });
  for (const s of [-1, 1]) trim(P, t => big(V(-.010, .188, s * (.112 + .044 * t))), t => .0012 + .050 * Math.sqrt(Math.max(0, Math.sin((.10 + t * .90) * PI))), on(HEAD), tint, { n: 14, m: 20, long: .024, up: V(1, 0, 0) });
}
// hair that hangs to the jaw and turns out at the ends
export function bob(P, hair, streak, { count = 30, low = .092 } = {}) {
  const H = lin(hair).map(v => v * .9), T = lin(streak); for (let layer = 0; layer < 2; layer++) for (let i = 0; i < count; i++) { const q = (.27 + (i + layer * .5) / count * 1.46) * PI, h = noise(i * 2.3, layer * 7 + 2), c0 = Math.cos(q), s0 = Math.sin(q), r = .006 * layer, e = .018 + .012 * h, pt = (k, y) => [c0 * (c0 > 0 ? .116 : .122) * k - .010, y, s0 * .112 * k];
    const l = line([pt(.92 + r, .275), pt(1.06 + r * 2, .215), pt(1.13 + r * 3, .150), pt(1.10 + r * 3, .100 + .008 * h), pt(1.14 + e * 7, low + .012 * h)]), c = t => big(l(t)); comb(P, { c, n: () => V(c0, .05, s0), w: t => .0200 * (.7 + .3 * smooth(0, .3, t)) * Math.max(.05, 1 - smooth(.62, 1, t) ** 1.5), h: t => .0085 * Math.max(.12, 1 - smooth(.6, 1, t)), bone: on(HEAD), tint: layer && i % 9 === 4 ? T : H.map(v => v * (1 + .12 * h)), u: (i * .137) % .78, seg: 12, m: 8, shade: t => lerp(.72, 1.05, smooth(0, .5, t)) }); }
}

// ---- cloth
// teddy: short curls lying every way
export const teddy = (col, lo, hi) => (c, h, W, H) => { SEW.fill(c, col, 0, 0, W, H); SEW.fill(h, SEW.gray(-.25), 0, 0, W, H); const N = W * H / 62; for (let i = 0; i < N; i++) { const x = (i * 131.71) % W, y = (i * 77.13 + Math.floor(i / 97) * 13.7) % H, r = 4.2 + (i * 7 % 5) * .8, v = noise(i * .77, 3); for (const X of x < 9 ? [x, x + W] : [x]) { c.fillStyle = v > 0 ? `rgba(${hi},${(.08 + v * .26).toFixed(3)})` : `rgba(${lo},${(.05 - v * .20).toFixed(3)})`; c.beginPath(); c.arc(X, y, r, 0, TAU); c.fill(); h.fillStyle = SEW.gray(.14 + v * .6); h.beginPath(); h.arc(X, y, r * .75, 0, TAU); h.fill(); } } };
// a check. lines: [where across it, how wide, colour], in parts of one square, and the same both ways
export const check = (base, lines, n = 5) => (c, h, W, H) => { const S = W / n; SEW.fill(c, base, 0, 0, W, H); for (let j = -1; j < H / S + 1; j++) for (const [at, w, col] of lines) SEW.fill(c, col, 0, (j + at - w / 2) * S, W, w * S); for (let i = -1; i <= n; i++) for (const [at, w, col] of lines) SEW.fill(c, col, (i + at - w / 2) * S, 0, w * S, H);
  c.lineWidth = 1.2; h.lineWidth = 1.6; for (let i = -H; i < W; i += 5) { c.strokeStyle = 'rgba(0,0,0,.10)'; c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke(); h.strokeStyle = SEW.gray(-.20); h.beginPath(); h.moveTo(i, 0); h.lineTo(i + H, H); h.stroke(); } };

// a picture laid on something: a round of cloth, or whatever outline edge(q) gives it, pressed on to where off(p) is nothing. part: the middle of it on the sheet, and how far it goes each way
export function decal(P, off, { from, dir, up = V(0, 1, 0), r, on: piece, part = [.5, .5, .5, .5], bone, lift = .003, rough = .85, edge = () => 1, tint = [1, 1, 1], rings = 6, n = 40 }) {
  const D = dir.clone().normalize(), X = V().crossVectors(up, D).normalize(), Y = V().crossVectors(D, X), [x, y, w, h] = AT[piece], o = P.n, e = .003, N = V(), f = p => off([p.x, p.y, p.z]);
  const spot = (a, b, down = 0) => { const p = from.clone().addScaledVector(X, a).addScaledVector(Y, b); for (let i = 0; i < 40; i++) { const d = f(p); p.addScaledVector(D, d * .8); if (Math.abs(d) < 2e-4) break; } const c = f(p); N.set(f(V(p.x + e, p.y, p.z)) - c, f(V(p.x, p.y + e, p.z)) - c, f(V(p.x, p.y, p.z + e)) - c).normalize(); P.point(p.clone().addScaledVector(N, lift - down), N.clone(), [...tint, rough], [2 + (x + (part[0] + a / r * part[2]) * w) / SHEET[0], 1 - (y + (part[1] - b / r * part[3]) * h) / SHEET[1]], bone(p)); };
  spot(0, 0); for (let k = 1; k <= rings + 1; k++) for (let j = 0; j < n; j++) { const q = j / n * TAU, l = r * edge(q) * Math.min(1, k / rings); spot(Math.cos(q) * l, Math.sin(q) * l, k > rings ? lift + .002 : 0); }
  for (let j = 0; j < n; j++) { const i = (j + 1) % n; P.I.push(o, o + 1 + i, o + 1 + j); for (let k = 0; k < rings; k++) { const a = o + 1 + k * n + j, b = o + 1 + k * n + i; P.I.push(a, b, a + n, b, b + n, a + n); } }
}
// webbing, lying on the cloth. line(t): a point well off it, and which way it is from there. w: how wide
export function webbing(P, { off, bone }, line, w, { tint, n = 30, rough = .75, lift = .002, thick = .006 }) {
  const rows = Array.from({ length: n + 1 }, (_, i) => { const [p, d, side] = line(i / n); return [-1, 0, 1].map(j => { const q = p.clone().addScaledVector(side, j * w / 2), D = d.clone().normalize(); let best = 9, at = q.clone(); for (let k = 0; k < 40; k++) { const v = off([q.x, q.y, q.z]); if (Math.abs(v) < best) { best = Math.abs(v); at.copy(q); } if (best < 4e-4) break; q.addScaledVector(D, v * .8); } return [at, D]; }); }); // if it goes past, as near as it came
  const at = (t, a) => { const k = Math.min(n - 1e-4, Math.max(0, t * n)), i = Math.floor(k), u = k - i, q = a * TAU, l = Math.cos(q), j = l < 0 ? 0 : 1, v = l < 0 ? l + 1 : l, get = r => rows[r][j][0].clone().lerp(rows[r][j + 1][0], v), D = rows[i][1][1]; return get(i).lerp(get(i + 1), u).addScaledVector(D, -(lift + thick * Math.sqrt(Math.max(0, Math.sin(q))))); };
  P.loft({ on: 'plain', n: n * 2, m: 12, rough, tint, bone, at });
}
// ---- sewn together. o.jacket, o.pants: what to paint (see puffer and flares in looks.js). o.head(P): everything above the collar, and the collar
export const dressed = o => ({
  frame: { tall: .10, neck: .022 }, zip: [.140, .345, 0], hang: o.hook ? null : [-.118, -.052, -.030], hook: o.hook, bag: o.bag, charms: [.66, 1.0], tail: o.tail, goes: o.goes, full: o.full ?? 1, shine: Math.abs(o.rough ?? .90), cuff: o.knit ? { band: lin(o.knit) } : { fur: lin(o.fur) },
  mitt: { glove: lin(o.hand[0]), cuff: lin(o.knit ? o.hand[1] : o.fur), strap: lin(o.hand[1]), tab: lin(o.hand[2]), palm: lin(o.hand[3]) },
  kit: { boot0: [lin(o.boots[0]), .62], boot1: [lin(o.boots[1]), .7], boot2: [lin(o.boots[2]), .9], boot3: [lin(o.boots[3]), .5], boot4: [lin(o.boots[3]), .5], boot5: [[.82, .84, .9], -.15], boot6: [lin(o.boots[1]), .5], boot7: [lin(o.boots[2]), .5], strap: [lin(o.boots[4]), .7] },
  sew(P) {
    const fur = lin(o.knit || o.fur), rough = o.rough ?? .90, skin = coat(P, { full: this.full, rough: y => y < -.058 ? .9 : rough }), legs = this.trousers(P); o.head(P); o.over?.(P, skin, legs);
    for (const s of [-1, 1]) { if (o.knit) for (let i = 0; i < 3; i++) P.tube({ path: t => V(Math.cos(t * TAU) * .050, .044 - i * .014, Math.sin(t * TAU) * .052), r: () => .0085, m: 8, n: 26, on: 'plain', rough: .95, tint: fur, bone: on(HAND + (s > 0 ? 1 : 0)), up: V(0, 1, .01) }); else trim(P, t => { const q = t * TAU; return V(Math.cos(q) * .050, .036, Math.sin(q) * .052); }, .013, on(HAND + (s > 0 ? 1 : 0)), fur, { n: 20, m: 8, long: .016, up: V(0, 1, .01) }); glove(P, s, { fingers: lin(o.hand[0]), back: lin(o.hand[1]), cuff: fur, strap: lin(o.hand[1]) }); }
  },
  lower(P) { this.trousers(P, { n: 140, m: 84 }); coat(P, { arms: false, step: .0078, full: this.full, rough: o.rough ?? .90 }); },
  trousers(P, q) {
    P.loft({ on: 'plain', n: 12, m: 20, rough: .95, tint: lin(o.pants.under), bone: on(PELVIS), at: (t, a) => { const b = a * TAU, k = Math.sin(t * PI); return V(-.004 + Math.cos(b) * k * .086, -.104 + Math.cos(t * PI) * .050, Math.sin(b) * k * .062); } }); // a gusset, so that sitting down opens no gap
    return pants(P, { ...FLARE, n: 90, m: 56, rough: .95, lining: lin(o.pants.under).map(v => v * .35), ...o.cut, ...q });
  },
  paint() {
    const cl = basics(new Cloth(), { warm: o.mask[0], print: o.mask[1], icon: o.icon }); gloves(cl, { fingers: o.hand[0], back: o.hand[1], stitch: o.hand[2], icon: o.icon }); puffer(cl, o.jacket); o.more?.(cl); flares(cl, { icon: o.icon, ...o.pants });
    cl.on('collar', (c, h, W, H) => { if (o.collar) return o.collar(c, h, W, H); const j = o.jacket; j.cloth ? finer(c, h, W, H, j.cloth) : SEW.fill(c, j.main, 0, 0, W, H); aged(j)(c, W, H, 30); }); return cl.texture();
  },
});
