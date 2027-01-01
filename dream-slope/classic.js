// Classic, what you have on until you choose. The old mountain team's kit: mustard and navy, a helmet with the sunset on it, a red bag and a long red
// scarf behind. It is the one that isn't cute, except that somebody has put pompoms on the scarf, and mended the bag with a heart.
import { SEW, V, noise, lerp, smooth, clamp, TAU, PI } from './clothes.js';
import { lin, big, headOf, trim, HEAD, CHEST, SCARF } from './looks.js';
import { dressed, collar, decal, webbing } from './pieces.js';
import { patch } from './legs.js';
import { sd, mesh } from './util.js';

const MUSTARD = '#dd9c22', NAVY = '#2a3858', CREAM = '#f4ead3', RED = '#cf3b35', WINE = '#8c2530', GOLD = '#ffc345', FIRE = '#f4573c', PLUM = '#5d4390', EARTH = '#705a45', INK = '#1b2238', TAIL2 = 21, LINK = .175;
const on = b => () => [b, b, 0], gauss = (x, w) => Math.exp(-(x * x) / (w * w));
const peak = (q, x, y, r) => { q.beginPath(); q.moveTo(x - r * 1.15, y + r * .75); q.lineTo(x - r * .25, y - r * .80); q.lineTo(x + r * .18, y - r * .12); q.lineTo(x + r * .48, y - r * .45); q.lineTo(x + r * 1.15, y + r * .75); q.closePath(); };

const diamond = (q, x, y, r) => { q.beginPath(); q.moveTo(x - r * .62, y); q.lineTo(x, y - r); q.lineTo(x + r * .62, y); q.lineTo(x, y + r); q.closePath(); };

// ---- the helmet: a shell round the head, cut away over the face
const dome = p => sd.mix(sd.ell(p, [-.008, .214, 0], [.136, .124, .121]), sd.ell(p, [-.030, .160, 0], [.112, .088, .110]), .045), brim = x => lerp(.100, .250, smooth(.010, .072, x));
const shell = p => { const d = dome(p), low = brim(p[0]) - p[1]; return -sd.mix(-Math.max(d, -(d + .020)), -low, .012); };
const unbig = v => [v.x / 1.1, (v.y - .05) / 1.1 + .05, v.z / 1.1], hat = p => dome([p[0] / 1.1, (p[1] - .05) / 1.1 + .05, p[2] / 1.1]) * 1.1;
const HAT = [0, .5]; // the left half of the sheet's hood. The badge and the patch have the rest
function helmet(P) {
  const g = mesh(shell, [-.17, .07, -.145], [.15, .36, .145], .0062, () => [0, 0, 0, 0], true), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const v = big(V().fromBufferAttribute(q, i)); q.setXYZ(i, v.x, v.y, v.z); }
  P.shape(g, HEAD, v => { const p = unbig(v), d = dome(p), edge = p[1] - brim(p[0]); return d < -.0075 && edge > .004 || d < -.014 ? [[...lin(INK), .9]] : [[1, 1, 1, .30], 'hood', lerp(...HAT, .5 + p[2] / .27), (p[0] + .155) / .31]; });
  const lip = t => { const w = t * TAU, c = Math.cos(w), d = Math.sin(w); let k = .15, y = .2; for (let i = 0; i < 40; i++) { y = brim(c * k); k -= dome([c * k, y, d * k]) * .7; } return big(V(c * (k - .005), y + .002, d * (k - .005))); }; P.tube({ path: lip, r: () => .0085, flat: .8, m: 9, n: 150, on: 'plain', rough: .8, tint: lin(INK), bone: on(HEAD), up: V(0, 1, .01) });
  // the strap of the goggles goes round the outside of it
  const r = (y, a) => { let k = .17; for (let i = 0; i < 24; i++) k -= dome([Math.cos(a) * k, y, Math.sin(a) * k]) * .8; return k; }, strap = (lo, hi, up, tint) => P.loft({ on: 'plain', n: 7, m: 60, rough: .85, tint, bone: on(HEAD), at: (t, a) => { const w = lerp(1.02, TAU - 1.02, a), y = .200 - .010 * Math.cos(w) + lerp(hi, lo, t), k = r(y, w) + up * Math.sqrt(Math.sin(t * PI)) - .001; return big(V(Math.cos(w) * k, y, Math.sin(w) * k)); } });
  strap(-.0165, .0165, .0055, lin(INK)); strap(-.005, .005, .0068, lin(FIRE));
  // a cup over each ear, with a star in it
  for (const s of [-1, 1]) { const at = (r, out, a) => { const w = s * a * TAU; return big(V(-.006 + Math.cos(w) * r, .122 + Math.sin(w) * r, s * (.123 + out))); }, K = [[.0445, -.016], [.0475, .004], [.0440, .016], [.0385, .0185], [.0370, .0155], [.0345, .0165], [.0310, .0180], [0, .0185]], T = [INK, INK, INK, CREAM, CREAM, RED, RED, RED];
    for (let i = 0; i < K.length - 1; i++) P.loft({ on: 'plain', n: 3, m: 32, rough: i < 2 ? .8 : .35, tint: lin(T[i]), bone: on(HEAD), at: (t, a) => at(lerp(K[i][0], K[i + 1][0], t), lerp(K[i][1], K[i + 1][1], t), a) });
    decal(P, p => Math.abs(p[2]) - (.123 + .0185) * 1.1, { from: big(V(-.006, .122, s * .18)), dir: V(0, 0, -s), r: .026, on: 'plain', part: [.5, .5, .2, .2], bone: on(HEAD), lift: .0022, rough: .35, tint: lin(CREAM), rings: 3, n: 40, edge: a => { const k = Math.abs(((a / TAU * 4 + 4) % 1) - .5) * 2; return lerp(.30, 1, k ** 2.2); } }); }
  for (const s of [-1, 1]) for (const x of [-.050, .012]) decal(P, hat, { from: big(V(x, .46, s * (.052 - x * .1))), dir: V(0, -1, 0), up: V(0, 0, 1), r: .020, on: 'plain', part: [.5, .5, .2, .2], bone: on(HEAD), lift: .0012, rough: .9, tint: lin(INK), rings: 2, n: 24, edge: a => .30 / Math.hypot(.30 * Math.cos(a), Math.sin(a)) }); // vents
  for (const s of [-1, 1]) decal(P, hat, { from: big(V(-.052, .262, s * .20)), dir: V(.10, -.10, -s), r: .040, on: 'hood', part: [.594, .5, .088, .47], bone: on(HEAD), rough: .45 });
}
// ---- the bag: small, flat against the back, stuffed full, with a pocket on the outside
const BAG = { x: -.232, y: .182 }, bag = ([x, y, z]) => { const v = y - BAG.y, p = [x - BAG.x - z * z * .9 + .02 * v, v, z * (1 + .9 * Math.max(0, v))]; return sd.box(p, [0, 0, 0], [.050, .148, .108], .040) - .0035 * noise(z * 16, y * 17 + x * 9) - .0022 * (1 - Math.abs(Math.sin(y * 42 + z * 9 + noise(z * 8, y * 9) * 2))) ** 3; }, pouch = ([x, y, z]) => sd.box([x + .288 - z * z * .9, y - .122, z], [0, 0, 0], [.020, .066, .078], .020) - .0030 * noise(z * 19 + 4, y * 21);
const both = p => sd.mix(bag(p), pouch(p), .008);
function pack(P, skin) {
  const red = lin('#c93732'), dark = lin(WINE), navy = lin(NAVY), cream = lin(CREAM), at = on(CHEST), hem = gauss;
  P.shape(mesh(bag, [-.34, .01, -.155], [-.13, .36, .155], .0072, () => [0, 0, 0, 0], true), CHEST, v => { const k = .80 + .20 * smooth(.02, .16, v.y), low = smooth(.088, .082, v.y), top = smooth(.258, .262, v.y - .2 * v.z * v.z); return [[...red.map((c, i) => lerp(lerp(c, dark[i], low), navy[i], top) * k), .86]]; });
  P.shape(mesh(pouch, [-.345, .02, -.12], [-.245, .21, .12], .0060, () => [0, 0, 0, 0], true), CHEST, v => [[...red.map(c => c * 1.12 * (.84 + .16 * smooth(.05, .14, v.y))), .84]]);
  const band = (pts, w, tint, n = 26, lift = .002) => webbing(P, { off: both, bone: at }, t => { const k = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k)), u = k - i, A = pts[i], B = pts[i + 1]; return [V(...A[0]).lerp(V(...B[0]), u), V(...A[1]).lerp(V(...B[1]), u), V(...A[2]).lerp(V(...B[2]), u).normalize()]; }, w, { tint, n, lift });
  for (const s of [-1, 1]) { // the lid is buckled down either side of the pocket
    const z = s * .066, S = [0, 0, 1]; band([[[-.20, .44, z], [0, -1, 0], S], [[-.32, .40, z], [.7, -.7, 0], S], [[-.40, .28, z], [1, -.1, 0], S], [[-.40, .20, z], [1, 0, 0], S]], .020, lin(INK));
    const b = [-.305 + z * z * .9, .216, z]; for (const [w, h, x, col] of [[.034, .030, 0, cream], [.022, .016, -.005, lin(INK)]]) P.shape(mesh(p => sd.box([p[0] - b[0] - x, p[1] - b[1], p[2] - z], [0, 0, 0], [.0060, h / 2, w / 2], .004), [b[0] - .02, b[1] - .024, z - .024], [b[0] + .02, b[1] + .024, z + .024], .0034, () => [0, 0, 0, 0], true), CHEST, () => [[...col, .35]]);
    band([[[-.40, .070, s * .05], [1, 0, 0], [0, 1, 0]], [[-.36, .070, s * .13], [.8, 0, -s * .6], [0, 1, 0]], [[-.24, .075, s * .25], [0, 0, -s], [0, 1, 0]], [[-.200, .080, s * .25], [0, 0, -s], [0, 1, 0]]], .014, lin(INK), 22); }
  P.tube({ path: t => { const q = t * PI; return V(-.218 - .004 * Math.sin(q), .334 + .034 * Math.sin(q), Math.cos(q) * .030); }, r: () => .0068, m: 8, n: 18, flat: .6, on: 'plain', rough: .75, tint: lin(INK), bone: at, up: V(1, 0, 0) });
  { const y = .262; band([[[-.200, y, -.25], [0, 0, 1], [0, 1, 0]], [[-.22, y, -.25], [0, 0, 1], [0, 1, 0]], [[-.38, y, -.12], [.9, 0, .3], [0, 1, 0]], [[-.40, y, 0], [1, 0, 0], [0, 1, 0]], [[-.38, y, .12], [.9, 0, -.3], [0, 1, 0]], [[-.22, y, .25], [0, 0, -1], [0, 1, 0]], [[-.200, y, .25], [0, 0, -1], [0, 1, 0]]], .008, lin(GOLD), 44, .0005); } // piping round the lid
  decal(P, both, { from: V(-.42, .128, -.012), dir: V(1, 0, 0), up: V(0, 1, 0), r: .050, on: 'hood', part: [.594, .5, .088, .47], bone: at, rough: .7 });
  // the patch, a bit crooked
  decal(P, both, { from: V(-.40, .400, -.006), dir: V(.80, -.60, 0), up: V(0, 1, .25), r: .037, on: 'hood', part: [.781, .5, .088, .47], bone: at, lift: .0045, rough: .9, edge: a => { const c = Math.cos(a), d = Math.sin(a); return clamp(.52 + .30 * Math.abs(c) ** .6 + .18 * (d < 0 ? Math.abs(d) ** 6 * 1.9 : -(Math.abs(d) ** 9) * 1.35), .2, 1); } });
  // over the shoulders and down the front, and across
  for (const s of [-1, 1]) webbing(P, skin, t => { const q = lerp(2.70, -.30, t), z = s * lerp(.088, .104, smooth(.3, 1, t)), y = .290; return [V(Math.cos(q) * .34, y + Math.sin(q) * .34, z), V(-Math.cos(q), -Math.sin(q), 0), V(0, 0, 1)]; }, .036, { tint: lin(INK), n: 34, thick: .011, lift: .001 });
  for (const s of [-1, 1]) webbing(P, skin, t => { const q = lerp(2.70, -.30, t), z = s * lerp(.088, .104, smooth(.3, 1, t)), y = .290; return [V(Math.cos(q) * .34, y + Math.sin(q) * .34, z), V(-Math.cos(q), -Math.sin(q), 0), V(0, 0, 1)]; }, .009, { tint: lin(GOLD), n: 34, thick: .0035, lift: .0105 });
  for (const s of [-1, 1]) webbing(P, skin.under, t => { const f = lerp(.80, 2.95, t); return [V(Math.cos(f) * .32, lerp(.238, .100, smooth(0, .7, t)), s * Math.sin(f) * .32), V(-Math.cos(f), 0, -s * Math.sin(f)), V(0, 1, 0)]; }, .018, { tint: lin(INK), n: 26, thick: .006, lift: .002 }); // and back to the bag under the arm
  webbing(P, skin, t => [V(.34, .268, lerp(-.10, .10, t)), V(-1, 0, 0), V(0, 1, 0)], .016, { tint: lin(INK), n: 20, thick: .006, lift: .006 });
}
// ---- the scarf: twice round the neck, and its two ends, which have a few bones each
function scarf(P) {
  const wool = [1, 1, 1]; collar(P, { rough: .97, tall: 1.25 });
  P.tube({ path: t => { const q = t * TAU, c = Math.cos(q); return V(-.016 + (c > 0 ? .096 : .106) * c, .474 - .020 * c + .012 * Math.sin(q + .6), .112 * Math.sin(q)); }, flat: 1.15, r: t => .027 * (1 + .12 * noise(Math.cos(t * TAU) * 2 + 7, Math.sin(t * TAU) * 2)), m: 18, n: 56, on: 'collar', part: [.02, .02, .98, .98], rough: .97, tint: wool, bone: on(CHEST), up: V(0, 1, .01) });
  for (const [K, L, w, z] of [[SCARF, .84, .060, 1], [TAIL2, .60, .054, -1]]) {
    const bone = p => { const u = clamp(-p.y / LINK, 0, 4.999), b = Math.floor(u), f = u - b; return f > .5 ? [K + b, K + Math.min(4, b + 1), b < 4 ? (f - .5) : 0] : [K + b, K + Math.max(0, b - 1), b > 0 ? .5 - f : 0]; };
    P.loft({ on: 'hair', part: [.01, 0, .99, L / .84], n: 46, m: 20, rough: .97, bone, at: (t, a) => { const q = a * TAU, y = -t * L, W = w * lerp(.62, 1, smooth(0, .22, t)) * (1 + .05 * noise(t * 9, z)), l = Math.cos(q), curl = Math.sin(t * 8 + z * 1.4); return V(Math.sin(q) * .0105 + .34 * l * l * curl * W * .6 + .010 * noise(l * 1.3 + z, t * 7), y, l * W); } });
    trim(P, t => V(0, -L - .070 + .078 * t, 0), t => .003 + .034 * Math.sqrt(Math.max(0, Math.sin(t * PI))), on(K + Math.min(4, Math.floor((L + .03) / LINK))), lin(CREAM), { n: 14, m: 16, long: .020, up: V(1, 0, 0) });
  }
}
// knitting, with a row of diamonds and a few stripes towards the end
const wool = (c, h, W, H, col, size = 9) => { SEW.fill(c, col, 0, 0, W, H); SEW.knit(c, h, 0, 0, W, H, size); };
// the same kit in two sets of colours: yours, and the one who rides ahead of you. The names are what those colours are on yours
const YOURS = { MUSTARD, NAVY, CREAM, RED, WINE, GOLD, FIRE, PLUM, EARTH, LILAC: '#7c5fb4', PALM: '#3d2b60', UNDER: '#4a3626', GORE: '#553d2a', CARGO: '#634730', SIDE: '#33405f', LINE: '#f2b24a', BOW: '#ff9fc0', MASK: RED, shade: ['rgba(150,88,10,.30)', '110,60,0', '90,45,0', '150,90,10', '236,196,100'] };
const kit = ({ MUSTARD, NAVY, CREAM, RED, WINE, GOLD, FIRE, PLUM, EARTH, LILAC, PALM, UNDER, GORE, CARGO, SIDE, LINE, BOW, MASK, shade }) => { const jacket = { main: MUSTARD, light: NAVY, line: CREAM, zip: INK, teeth: '#e9dfc8', side: shade[0], dark: shade[1], deep: shade[2], worn: shade[3], fade: shade[4], stripe: false, back() { } };
return { ...dressed({
  rough: .88, full: .95, knit: NAVY, fur: CREAM, hand: [PLUM, LILAC, CREAM, PALM], boots: ['#b7a888', '#2b2d38', '#8b7c62', INK, INK], mask: [MASK, CREAM], icon: diamond, jacket, hook: [-.262, .300, .118], bag: [[-.225, .09, 0], [-.225, .28, 0], .105],
  tail: { at: [-.118, .470, .030], two: true, cloth: true, low: true }, cut: { thigh: .102, knee: .088, calf: .098, hem: .120, stack: .045, slouch: 1 },
  pants: { cloth: (c, h, W, H) => { SEW.fill(c, EARTH, 0, 0, W, H); for (let i = 0; i < W; i += 3) { const v = noise(i * .7, 9); c.fillStyle = v > 0 ? `rgba(255,240,214,${(v * .025).toFixed(3)})` : `rgba(40,22,10,${(-v * .035).toFixed(3)})`; c.fillRect(i, 0, 3, H); } for (let y = 0; y < H; y += 16) { SEW.fill(h, SEW.gray(.14), 0, y, W, 2); } for (let x = 0; x < W; x += 16) SEW.fill(h, SEW.gray(.14), x, 0, 2, H); }, under: UNDER, icon: peak, stitch: '#e9d6ae', gore: GORE, line: SIDE, light: LINE, pocket: CARGO, rub: '255,236,204', stars: false },
  collar: (c, h, W, H) => wool(c, h, W, H, RED, 8),
  head(P) { scarf(P); headOf(P, { lens: '#3d1fae', glare: '#c77be8', frame: '#27304c', band: INK }); helmet(P); },
  over(P, skin, legs) { pack(P, skin);
    for (const l of legs) { const T = v => (l.rise - v) / (l.rise - l.F), tint = [1, 1, 1]; patch(P, l, [.135, .335, T(-.250), T(-.395)], { up: .016, on: 'leg', part: [.52, .36, .72, .50], tint, puff: .6, round: .07 }); patch(P, l, [.125, .345, T(-.236), T(-.288)], { up: .025, on: 'leg', part: [.52, .30, .72, .36], tint: [.86, .86, .86], puff: .1, round: .10, n: 8 }); patch(P, l, [.220, .254, T(-.278), T(-.302)], { up: .032, tint: lin(GOLD), rough: .5, n: 6, m: 6, round: .2 }); } },
  more(cl) {
    cl.on('arm', (c, h, W, H) => { for (const [y, w, col] of [[.345, 62, NAVY], [.338, 7, CREAM], [.497, 11, FIRE], [.530, 7, GOLD], [.300, 0, NAVY]]) if (w) { SEW.fill(c, col, 0, y * H, W, w); } for (const y of [.345 * H, .345 * H + 62]) SEW.seam(c, h, [[0, y], [W, y]], { w: 3, stitch: CREAM, both: false }); });
    cl.on('hair', (c, h, W, H) => { wool(c, h, W, H, RED, 8); const band = (y, w, col) => { c.save(); c.globalAlpha = .92; SEW.fill(c, col, 0, y, W, w); c.restore(); }; for (const [y, w, col] of [[H * .905, 9, CREAM], [H * .955, 5, CREAM], [H * .64, 9, CREAM], [H * .69, 5, CREAM]]) band(y, w, col); for (const Y of [.10, .24, .38, .52, .80]) for (let i = 0; i < 4; i++) { const x = (i + .5) * W / 4, y = Y * H, k = (a, b, col) => { SEW.path(c, [[x - a, y], [x, y - b], [x + a, y], [x, y + b]], true); c.fillStyle = col; c.fill(); }; k(34, 14, CREAM); k(22, 9, WINE); } });
    cl.on('hood', (c, h, W, H) => {
      const M = W / 2; SEW.fill(c, CREAM, 0, 0, M, H); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(120,90,50,${(.02 + .03 * Math.abs(noise(i, 2))).toFixed(3)})`; c.fillRect((i * 97) % M, (i * 53) % H, 30 + i % 9 * 6, 1.5); }
      for (const [z, w, col] of [[-.030, .026, NAVY], [-.004, .010, GOLD], [.006, .012, FIRE], [.018, .006, NAVY]]) SEW.fill(c, col, (.5 + z / .27) * M, 0, w / .27 * M, H);
      const X = .594 * W, Y = H / 2, R = 88, disk = (q, col, r, y = 0) => { q.beginPath(); q.arc(X, Y + y, r, 0, TAU); q.fillStyle = col; q.fill(); }; SEW.fill(c, CREAM, X - 96, 0, 192, H); disk(c, CREAM, R); disk(c, NAVY, R * .90);
      c.save(); c.beginPath(); c.arc(X, Y, R * .80, 0, TAU); c.clip(); const g = c.createLinearGradient(0, 0, 0, H); [[0, '#3b2a78'], [.40, '#a5508f'], [.58, '#ff8a5a'], [.70, '#ffcf7a']].forEach(q => g.addColorStop(...q)); SEW.fill(c, g, X - R, 0, R * 2, H); disk(c, GOLD, R * .30, -R * .02); const tri = (pts, col) => { SEW.path(c, pts.map(([a, b]) => [X + a * R, Y + b * R]), true); c.fillStyle = col; c.fill(); }; tri([[-1, .9], [-.15, -.34], [.20, .10], [.45, -.10], [1, .9]], NAVY); tri([[-.42, .05], [-.15, -.34], [.14, .03], [.02, .12], [-.10, -.01], [-.24, .16]], CREAM); tri([[.32, 0], [.45, -.10], [.62, .18], [.48, .10], [.40, .16]], CREAM); SEW.fill(c, '#51639a', X - R, Y + R * .52, R * 2, R); c.restore();
      c.beginPath(); c.arc(X, Y, R * .95, 0, TAU); c.setLineDash([9, 6]); c.strokeStyle = GOLD; c.lineWidth = 4; c.stroke(); c.setLineDash([]); h.beginPath(); h.arc(X, Y, R * .86, 0, TAU); h.strokeStyle = SEW.gray(.6); h.lineWidth = 7; h.stroke();
      const U = .781 * W; SEW.fill(c, BOW, U - 94, 0, 190, H); for (let y = 8; y < H; y += 26) for (let x = 0; x < 190; x += 26) { c.beginPath(); c.arc(U - 90 + x + (y / 26 & 1) * 13, y, 4.5, 0, TAU); c.fillStyle = '#fff4f6'; c.fill(); }
    });
  },
}) }; };
export const classic = kit(YOURS);
// Whoever rides ahead of you wears it in red. It is cut once for both of you: theirs is the same shape, dyed. from: what a colour is on yours, to: what it is on theirs
const THEIRS = { MUSTARD: '#c9302c', NAVY: '#5a1722', CREAM, RED: '#e2b04c', WINE: '#8c2f2c', GOLD, FIRE: '#f0e2c4', PLUM: '#2b2d36', EARTH: '#c3b595', LILAC: '#4b4e5c', PALM: '#1d1f27', UNDER: '#8f836a', GORE: '#a5967a', CARGO: '#b3a585', SIDE: '#7a1f28', LINE: '#e9d6ae', BOW: '#a9d4ff', MASK: '#2c3d66', shade: ['rgba(96,8,10,.30)', '80,6,8', '64,4,8', '110,12,14', '236,120,100'] };
const DYE = [...Object.keys(YOURS).filter(k => !['shade', 'RED', 'MASK'].includes(k)) /* what is red on yours and isn't knitted is the bag and your ears */.map(k => [YOURS[k], THEIRS[k]]), ['#c93732', '#2c3d66'], ['#3d1fae', '#c2410c'], ['#c77be8', '#ffc06a']].filter(([a, b]) => a !== b);
const DYES = [...DYE, ...[INK, CREAM, '#27304c', '#ffffff'].map(c => [c, c])].map(([a, b]) => { const from = lin(a), l = Math.hypot(...from); return { from: from.map(v => v / l), to: lin(b).map(v => v / l) }; });
// C: colours, four to a point. Every shade of a colour becomes the same shade of the other, and what is nobody's colour stays
const dye = C => { for (let i = 0; i < C.length; i += 4) { const l = Math.hypot(C[i], C[i + 1], C[i + 2]); let best = .9975, to; for (const d of DYES) { const k = (C[i] * d.from[0] + C[i + 1] * d.from[1] + C[i + 2] * d.from[2]) / l; if (k > best) { best = k; to = d.to; } } if (to) for (let j = 0; j < 3; j++) C[i + j] = to[j] * l; } return C; };
export const ahead = { ...kit(THEIRS), dye };
