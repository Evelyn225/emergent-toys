// ===== the shapes of the fish: what each kind looks like in your hand, off the hook (denseFish) and coming up on the
// line (drawLineFish). The stranger ones off the islands have pictures of their own (island-fish-ui.js: ISLAND_FISH_ART).
//
// A form is a fish side on, head left, in row-heights: L its body snout to tail joint; U and D how far its back and belly
// reach from the middle; p where it's deepest (0 the snout, 1 the tail joint); n how blunt the head is (.5 round, 1 a
// point); k the thickness of its tail joint against the deepest part. tail: [shape, length, spread]. top and bot are its
// fins along the back and the belly: [from, to, height, shape] ('s' spines, 'r' rounded, 't' tall in front, 'e' a low
// even fringe). back, side and belly are [colour, level]; fin is the fins' colour; from is how far down the belly's
// colour starts (-1 the back, 1 the belly). eye: [along, up, colour]. barbels: [along, length, lean] hung off its chin.
// mark(u, v, x, y, b) paints whatever's particular to it: u along it, v across, b the light on it.
const FISH_FORMS = {
  // ---- the sea
  mackerel: { L: 16, U: 2, D: 2, p: .4, n: .75, k: .14, tail: ['fork', 3, 2.7], top: [[.3, .44, 1.5, 't'], [.62, .7, 1.1, 't']], bot: [[.62, .7, 1.1, 't']], back: [BLUE, 7], side: [CYAN, 9], belly: [WHITE, 12], from: .15,
    mark: (u, v, x, y, b) => u > .24 && v < 0 && fract(x * .62 + Math.sin(y * 2) * .3) < .4 ? C(BLUE, 2) : 0 }, // (dark waves down its back)
  herring: { L: 13, U: 1.7, D: 2, p: .42, n: .7, k: .2, tail: ['fork', 3, 2.4], top: [[.44, .58, 1.4, 't']], back: [BLUE, 6], side: [CYAN, 12], belly: [WHITE, 14], from: .2 },
  seabass: { L: 16, U: 2.7, D: 2.4, p: .36, n: .8, k: .3, tail: ['fork', 3, 2.7], top: [[.32, .56, 1.9, 's'], [.62, .8, 1.4, 't']], bot: [[.68, .82, 1.4, 't']], back: [GRAY, 6], side: [GRAY, 11], belly: [WHITE, 13], from: .35, jaw: 2,
    mark: (u, v) => u > .26 && Math.abs(v + .1) < .16 ? C(GRAY, 6) : 0 }, // (its lateral line)
  flounder: { L: 14, U: 4.3, D: 4.3, p: .5, n: .62, k: .22, tail: ['round', 2.6, 1.9], top: [[.1, .94, 1.5, 'e']], bot: [[.24, .94, 1.5, 'e']], back: [BRICK, 7], side: [BRICK, 8], belly: [BRICK, 7], fin: [BRICK, 4], from: 2, flat: true, eye: [.13, .34, WHITE], eye2: [.2, .02],
    mark: (u, v, x, y) => u > .28 && hash(Math.floor(x / 1.3), Math.floor(y / 1.2), 1711) > .84 ? C(ORANGE, 12) : hash(Math.floor(x * 1.2), Math.floor(y), 1712) > .8 ? C(BRICK, 4) : 0 }, // (flat out on its side: a fringe all round, both eyes on the top, orange spots)
  cod: { L: 17, U: 2.8, D: 2.9, p: .3, n: .62, k: .17, tail: ['square', 2.6, 2], top: [[.26, .42, 1.9, 'r'], [.46, .66, 1.7, 'r'], [.7, .86, 1.4, 'r']], bot: [[.46, .64, 1.4, 'r'], [.68, .84, 1.2, 'r']], back: [GREEN, 5], side: [WARM, 8], belly: [WHITE, 12], fin: [GREEN, 4], from: .4, barbels: [[.07, 1.4, .1]], jaw: 1.6,
    mark: (u, v, x, y) => u > .24 && Math.abs(v + .22 - Math.max(0, .5 - u) * .5) < .13 ? C(WHITE, 13) : v < .2 && hash(Math.floor(x * 1.5), Math.floor(y * 1.5), 1713) > .76 ? C(GREEN, 3) : 0 },
  conger: { L: 21, U: 1.5, D: 1.5, p: .16, n: .5, k: .3, tail: ['point', 2, .5], top: [[.2, 1, 1.1, 'e']], bot: [[.42, 1, 1, 'e']], back: [GRAY, 4], side: [GRAY, 6], belly: [STONE, 11], fin: [GRAY, 2], from: .4, wave: 1.5, jaw: 2.2, eye: [.07, .25, WHITE] },
  bream: { L: 13, U: 3.8, D: 3, p: .36, n: .52, k: .16, tail: ['fork', 3.2, 3], top: [[.26, .88, 1.7, 's']], bot: [[.64, .86, 1.3, 's']], back: [GRAY, 9], side: [WHITE, 11], belly: [WHITE, 14], fin: [GRAY, 7], from: .4, eye: [.17, .22, YEL], jaw: 1.2,
    mark: (u, v) => u < .16 && u > .06 && v < -.28 && v > -.75 ? C(YEL, 13) : u > .22 && u < .29 && v < -.1 && v > -.6 ? C(GRAY, 3) : 0 }, // (gold between the eyes, a dark patch at the gill)
  bluefish: { L: 16.5, U: 2.4, D: 2.4, p: .4, n: .68, k: .24, tail: ['fork', 3.2, 3], top: [[.32, .5, 1.2, 's'], [.54, .84, 1.6, 't']], bot: [[.56, .84, 1.5, 't']], back: [BLUE, 7], side: [CYAN, 7], belly: [WHITE, 12], from: .4, jaw: 2.8, teeth: true },
  monkfish: { L: 15.5, U: 3, D: 3.6, p: .26, n: .4, k: .2, tail: ['round', 2.8, 1.7], top: [[.66, .84, 1.4, 'r']], bot: [[.7, .86, 1.1, 'r']], back: [BRICK, 5], side: [BRICK, 7], belly: [WARM, 11], fin: [BRICK, 4], from: .72, eye: [.17, .55, YEL], lure: true, gape: true, pect: 1.6,
    mark: (u, v, x, y) => hash(Math.floor(x * 1.1), Math.floor(y), 1714) > .76 ? C(BRICK, 3) : 0 }, // (mostly mouth; a rod of its own over it)
  tuna: { L: 17, U: 3.3, D: 3.2, p: .4, n: .72, k: .1, tail: ['moon', 2.6, 4.4], top: [[.32, .46, 2, 't'], [.54, .6, 2.4, 't']], bot: [[.6, .66, 2.4, 't']], back: [BLUE, 4], side: [GRAY, 11], belly: [WHITE, 14], fin: [YEL, 11], from: .5, mid: -.15, finlets: YEL, jaw: 1.8 },
  mullet: { L: 16, U: 2.2, D: 2.2, p: .4, n: .48, k: .3, tail: ['fork', 3, 2.5], top: [[.36, .46, 1.5, 't'], [.66, .78, 1.3, 't']], bot: [[.66, .78, 1.1, 't']], back: [GRAY, 6], side: [GRAY, 11], belly: [WHITE, 13], from: .5,
    mark: (u, v, x, y) => u > .24 && v < .45 && fract(y * .5 + .2) < .5 ? C(GRAY, 7) : 0 }, // (lines along it, end to end)
  // ---- the ponds and the lake
  carp: { L: 15.5, U: 3.9, D: 3, p: .38, n: .66, k: .3, tail: ['fork', 3.2, 2.9], top: [[.34, .82, 1.8, 't']], bot: [[.7, .82, 1.3, 't']], back: [WARM, 5], side: [YEL, 7], belly: [YEL, 11], fin: [BRICK, 6], from: .55, barbels: [[.03, 1.2, .3], [.08, 1.5, .4]], jaw: 1,
    mark: (u, v, x, y, b) => u > .25 && fract(x * .5 + (Math.floor(y) & 1) * .5) < .34 ? C(BRICK, 3 + b * 3) : 0 }, // (big scales)
  perch: { L: 14, U: 3.4, D: 2.4, p: .36, n: .74, k: .26, tail: ['fork', 2.8, 2.4], top: [[.26, .58, 2.3, 's'], [.64, .82, 1.5, 't']], bot: [[.32, .44, 1.3, 't'], [.66, .8, 1.4, 't']], back: [GREEN, 6], side: [YEL, 8], belly: [WHITE, 12], botFin: [RED, 12], from: .55,
    mark: (u, v) => u > .26 && v < .4 && fract(u * 6.4) < .42 ? C(GREEN, 2) : 0 }, // (bars, and red fins under it)
  bluegill: { L: 11, U: 4.2, D: 3.7, p: .42, n: .56, k: .24, tail: ['fork', 2.8, 2.5], top: [[.26, .9, 1.6, 's']], bot: [[.6, .88, 1.4, 's']], back: [GREEN, 5], side: [BLUE, 8], belly: [ORANGE, 11], fin: [GREEN, 4], from: .4,
    mark: (u, v) => u > .24 && u < .37 && v < .02 && v > -.38 ? C(GRAY, 1) : u < .22 && v > .1 ? C(BLUE, 11) : u > .4 && fract(u * 5) < .3 && v < .4 ? C(BLUE, 4) : 0 }, // (the dark flap on its gill, a blue cheek)
  catfish: { L: 17.5, U: 2.4, D: 2.7, p: .24, n: .42, k: .3, tail: ['round', 2.8, 2], top: [[.3, .4, 2, 't']], bot: [[.5, .9, 1.4, 'e']], back: [BRICK, 4], side: [BRICK, 6], belly: [WARM, 11], fin: [BRICK, 3], from: .45, eye: [.13, .3, YEL], whiskers: true, jaw: 2 },
  strayfish: { L: 10, U: 3.4, D: 3.5, p: .44, n: .6, k: .3, tail: ['veil', 5.4, 3.6], top: [[.3, .78, 2.2, 'r']], bot: [[.66, .86, 1.6, 't']], back: [ORANGE, 10], side: [ORANGE, 13], belly: [YEL, 14], fin: [ORANGE, 9], from: .5, eye: [.17, .16, WHITE] },
  trout: { L: 16, U: 2.6, D: 2.4, p: .4, n: .68, k: .34, tail: ['square', 2.8, 2.3], top: [[.42, .58, 1.7, 't'], [.82, .87, 1.2, 'r']], bot: [[.66, .78, 1.3, 't']], back: [BRICK, 5], side: [YEL, 7], belly: [YEL, 12], fin: [BRICK, 6], from: .5, jaw: 1.8,
    mark: (u, v, x, y) => { const h = hash(Math.floor(x / 1.2), Math.floor(y), 1715); return u > .2 && v < .45 && fract(x / 1.2) < .45 && h > .5 ? h > .86 ? C(RED, 12) : C(GRAY, 1) : 0; } }, // (black spots, and red ones)
  tench: { L: 14.5, U: 3.1, D: 3, p: .42, n: .58, k: .48, tail: ['round', 2.8, 2.6], top: [[.4, .6, 1.9, 'r']], bot: [[.36, .5, 1.5, 'r'], [.66, .8, 1.5, 'r']], back: [GREEN, 4], side: [GREEN, 6], belly: [YEL, 9], fin: [GREEN, 2], from: .6, eye: [.14, .2, RED], barbels: [[.04, 1.1, .3]] },
  orfe: { L: 15, U: 2.3, D: 2.4, p: .4, n: .64, k: .24, tail: ['fork', 3.2, 2.7], top: [[.44, .6, 1.7, 't']], bot: [[.38, .48, 1.3, 't'], [.68, .82, 1.4, 't']], back: [ORANGE, 11], side: [ORANGE, 13], belly: [WHITE, 13], fin: [ORANGE, 8], from: .5,
    mark: (u, v, x) => u > .3 && v < -.45 && hash(Math.floor(x), 5, 1716) > .7 ? C(BRICK, 4) : 0 },
  pike: { L: 20.5, U: 1.9, D: 1.9, p: .5, n: .62, k: .32, tail: ['fork', 2.8, 2.4], top: [[.76, .92, 1.8, 'r']], bot: [[.5, .58, 1.2, 't'], [.78, .92, 1.6, 'r']], back: [GREEN, 4], side: [GREEN, 6], belly: [YEL, 12], fin: [BRICK, 7], from: .5, snout: [.2, .5], eye: [.19, .3, YEL], jaw: 3.6, teeth: true,
    mark: (u, v, x, y) => u > .28 && v < .45 && hash(Math.floor(x / 1.2), Math.floor(y), 1717) > .64 ? C(YEL, 12) : 0 }, // (a duck's bill full of teeth, its fins right at the back)
  goldkoi: { L: 15, U: 2.9, D: 2.8, p: .38, n: .6, k: .26, tail: ['veil', 5, 3.2], top: [[.32, .7, 2, 'r']], bot: [[.36, .5, 1.7, 't'], [.66, .8, 1.6, 't']], back: [YEL, 12], side: [YEL, 14], belly: [WHITE, 14], fin: [YEL, 11], from: .6, barbels: [[.05, 1.2, .3]],
    mark: (u, v, x, y) => fract(x * .35 - T * .9 + y * .25) < .08 ? C(WHITE, 15) : u > .2 && fract(x * .19 + .3) < .5 && v < .3 ? C(ORANGE, 12) : 0 }, // (the shimmer, running along it)
  // ---- the islands'
  seatrout: { L: 16.5, U: 2.4, D: 2.3, p: .4, n: .7, k: .28, tail: ['square', 2.9, 2.4], top: [[.42, .56, 1.7, 't'], [.83, .88, 1.1, 'r']], bot: [[.68, .8, 1.3, 't']], back: [CYAN, 6], side: [CYAN, 11], belly: [WHITE, 14], fin: [CYAN, 6], from: .4, jaw: 1.8,
    mark: (u, v, x, y) => u > .2 && v < .1 && fract(x / 1.2) < .45 && hash(Math.floor(x / 1.2), Math.floor(y), 1718) > .64 ? C(GRAY, 1) : 0 },
  salmon: { L: 18, U: 3, D: 2.7, p: .42, n: .74, k: .26, tail: ['fork', 3, 2.9], top: [[.42, .56, 1.8, 't'], [.83, .88, 1.2, 'r']], bot: [[.68, .8, 1.5, 't']], back: [GRAY, 6], side: [ORANGE, 10], belly: [WHITE, 13], fin: [GRAY, 6], from: .55, mid: -.3, jaw: 2.4, kype: true,
    mark: (u, v, x, y) => u > .1 && v < -.25 && fract(x / 1.2) < .45 && hash(Math.floor(x / 1.2), Math.floor(y), 1719) > .6 ? C(GRAY, 1) : 0 }, // (pink along the side, a hook to its jaw)
  pollock: { L: 16.5, U: 2.4, D: 2.7, p: .34, n: .72, k: .16, tail: ['fork', 2.8, 2.3], top: [[.28, .4, 1.6, 't'], [.45, .64, 1.6, 't'], [.69, .85, 1.3, 't']], bot: [[.42, .64, 1.4, 't'], [.69, .85, 1.1, 't']], back: [BRICK, 5], side: [WARM, 8], belly: [WHITE, 12], fin: [BRICK, 4], from: .4, under: true, jaw: 2,
    mark: (u, v) => u > .24 && Math.abs(v + (u < .45 ? .5 : .12)) < .15 ? C(BRICK, 2) : 0 }, // (a dark line that dips over the fin; the lower jaw juts)
  johndory: { L: 12.5, U: 4.6, D: 4.2, p: .46, n: .72, k: .1, tail: ['round', 2.8, 1.8], top: [[.3, .62, 3.4, 's'], [.66, .92, 1.1, 'e']], bot: [[.4, .52, 1.6, 's'], [.6, .92, 1.1, 'e']], back: [WARM, 6], side: [YEL, 8], belly: [YEL, 10], fin: [BRICK, 6], from: .5, eye: [.2, .4, YEL], jaw: 2.4,
    mark: (u, v, x, y) => { const d = Math.hypot((x + 1), y * 1.05); return d < 1.35 ? C(GRAY, 1) : d < 2.1 ? C(YEL, 13) : fract(y * .36 + Math.sin(x * .5) * .2) < .3 ? C(BRICK, 5) : 0; } }, // (the thumbprint, ringed)
  wrasse: { L: 15, U: 3, D: 2.8, p: .4, n: .72, k: .42, tail: ['round', 2.8, 2.5], top: [[.26, .88, 1.6, 's']], bot: [[.62, .84, 1.4, 'r']], back: [GREEN, 6], side: [GREEN, 8], belly: [ORANGE, 10], fin: [CYAN, 8], from: .55, lips: true,
    mark: (u, v, x, y) => u < .26 && fract((x + y) * .42) < .34 ? C(CYAN, 12) : u > .28 && fract(x / 1.2) < .45 && hash(Math.floor(x / 1.2), Math.floor(y), 1720) > .66 ? C(CYAN, 13) : 0 }, // (thick lips, blue scribbles on the cheek)
  garfish: { L: 21.5, U: 1.2, D: 1.2, p: .55, n: .5, k: .3, tail: ['fork', 2.6, 2], top: [[.78, .92, 1.3, 't']], bot: [[.76, .92, 1.3, 't']], back: [GREEN, 6], side: [CYAN, 11], belly: [WHITE, 14], fin: [GREEN, 5], from: .2, snout: [.26, .24], eye: [.29, .05, WHITE], jaw: 4.6 }, // (all beak)
  gurnard: { L: 16, U: 2.7, D: 2.1, p: .24, n: .58, k: .16, tail: ['square', 2.8, 2.1], top: [[.3, .44, 2.1, 's'], [.5, .86, 1.2, 'r']], bot: [[.54, .86, 1.1, 'r']], back: [RED, 7], side: [RED, 10], belly: [WHITE, 12], fin: [RED, 6], from: .5, eye: [.15, .45, YEL], wing: true, legs: true, jaw: 1.6,
    mark: (u, v, x, y) => u < .26 && u > .05 && hash(Math.floor(x * 1.4), Math.floor(y), 1721) > .62 ? C(BRICK, 5) : 0 }, // (a bony head, blue wings, and it walks on its feelers)
  redmullet: { L: 14, U: 2.6, D: 2.2, p: .3, n: .42, k: .24, tail: ['fork', 3.2, 2.6], top: [[.32, .48, 1.8, 's'], [.62, .74, 1.4, 't']], bot: [[.64, .76, 1.2, 't']], back: [RED, 9], side: [RED, 12], belly: [WHITE, 13], fin: [YEL, 10], from: .55, eye: [.18, .4, WHITE], barbels: [[.08, 2.4, .5], [.14, 2.2, .5]],
    mark: (u, v, x, y) => u > .26 && Math.abs(v - .25) < .2 ? C(YEL, 13) : 0 }, // (a yellow stripe, two long feelers under its chin)
  whiting: { L: 16.5, U: 2, D: 2.2, p: .32, n: .74, k: .16, tail: ['square', 2.6, 1.9], top: [[.28, .42, 1.6, 't'], [.46, .66, 1.4, 'r'], [.7, .86, 1.2, 'r']], bot: [[.38, .66, 1.2, 'r'], [.7, .86, 1.1, 'r']], back: [WARM, 8], side: [WHITE, 11], belly: [WHITE, 14], fin: [STONE, 7], from: .3, jaw: 1.6,
    mark: (u, v) => u > .25 && u < .31 && v < .05 && v > -.5 ? C(GRAY, 1) : 0 }, // (one black spot, at the root of its fin)
};
// how thick a form is at u along it (0 the snout, 1 the tail joint), against its deepest
function fishGirth(F, u) {
  if (u < 0 || u > 1) return 0;
  if (F.snout && u < F.snout[0]) return F.snout[1] * (.55 + .45 * Math.min(1, u / F.snout[0]));
  const s = F.snout?.[0] || 0, lo = F.snout?.[1] || 0;
  if (u < F.p) return lo + (1 - lo) * (1 - (1 - (u - s) / (F.p - s)) ** 2) ** F.n;
  return 1 - (1 - F.k) * ((u - F.p) / (1 - F.p)) ** 1.6;
}
// its picture's size, and where its snout is: worked out once a form
function fishFrame(F) {
  if (F.frame) return F.frame;
  const front = F.whiskers ? 3.4 : 0, wave = F.wave || 0, reach = fins => Math.max(0, ...(fins || []).map(([, , h]) => h)), long = F.L + F.tail[1], up = Math.max(F.U + reach(F.top), F.lure ? F.U + 3 : 0, F.tail[2]) + wave,
    down = Math.max(F.D + Math.max(reach(F.bot), F.legs ? 2 : 0, F.whiskers ? 2 : 0, ...(F.barbels || []).map(b => b[1])), F.tail[2]) + wave;
  return F.frame = { nose: (long - front) / 2, mid: (up - down) / 2, W: Math.ceil((long + front + 2.4) / D_ASPECT), H: Math.ceil(up + down + 1.6) };
}
let fishEyeLong = .92; // how long the white of an eye is: a cell, whichever way round the fish is
// what's at (x, y) on a fish of this form: a colour, or 0
function fishFormAt(F, x, y) {
  const { nose, mid } = fishFrame(F), u = (x + nose) / F.L, fin = F.fin || [F.back[0], Math.max(2, F.back[1] - 2)];
  y -= mid;
  if (F.wave) y -= Math.sin(u * 6.6 - 1.2 + Math.sin(T * 1.6) * .3) * F.wave * Math.min(1, Math.max(0, u) * 1.6);
  if (u > 1) { // the tail
    const [kind, len, spread] = F.tail, q = (x + nose - F.L) / len, stalk = F.k * (F.U + F.D) / 2, ay = Math.abs(y);
    if (q > 1) return 0;
    const ray = fract(y * .5 + .25) < .5 ? 1 : 0;
    if (kind === 'moon') return ay < stalk + q * 1.2 * spread && ay > Math.max(0, q - .42) * spread * 1.5 && ay < spread ? C(F.back[0], F.back[1] + 1) : 0;
    if (kind === 'point') return ay < Math.max(.5, spread * (1 - q)) ? C(...fin) : 0;
    let w = kind === 'round' ? stalk + (spread - stalk) * Math.sin(Math.min(1, q * 1.5) * Math.PI / 2) * (q > .75 ? .72 : 1) : stalk + (spread - stalk) * Math.min(1, q * 1.35);
    if (kind === 'veil') w = stalk + (spread - stalk) * Math.sin(Math.min(1, q * 1.3) * Math.PI / 2) + Math.sin(T * 2.4 + q * 5) * .3;
    if (ay > Math.max(.5, w)) return 0;
    if (kind === 'fork' && q > .45 && ay < (q - .45) * spread * 1.35) return 0;
    if (kind === 'veil' && q > .4 && ay < (q - .4) * spread * .9) return 0;
    return C(fin[0], fin[1] + ray * 1.6 - q * .8);
  }
  if (F.lure) { // a rod over its mouth, bait on the end
    const lx = x + nose;
    if (Math.hypot((lx - .4) / .7, (y + F.U + 1.9) / .7) < 1) return C(WHITE, 14);
    if (lx > .8 && lx < 3.6 && Math.abs(y + F.U + 2 - (lx - .8) * .5) < .55) return C(BRICK, 9);
  }
  if (F.whiskers) { // a cat's: two reaching out in front, two trailing back under its chin
    const q = x + nose, sway = Math.sin(T * 1.7) * .15;
    if (q < .3 && q > -3.4 && (Math.abs(y + .7 - q * (.45 + sway)) < .5 || Math.abs(y - .9 + q * (.55 + sway)) < .5)) return C(WARM, 11);
    if (q > .9 && q < 5.4 && Math.abs(y - F.D * fishGirth(F, u) - .5 - Math.min(1, (q - .9) * .6)) < .5) return C(WARM, 11);
  }
  for (const [at, len, lean] of F.barbels || []) {
    const base = F.D * fishGirth(F, at), q = y - base; if (q > -.4 && q < len && Math.abs(x + nose - at * F.L - q * lean) < .36) return C(F.back[0], 8);
  }
  if (u < 0) return 0;
  const g = fishGirth(F, u), half = Math.max(.5, (y < 0 ? F.U : F.D) * g), v = y / half;
  if (Math.abs(v) > 1) {
    if (F.finlets != null && u > .68 && u < .97 && Math.abs(y) < half + .9 && fract(x * .55) < .45) return C(F.finlets, 13);
    if (F.legs && y > 0 && u > .2 && u < .36 && y < half + 1.9 && fract((x - y * .4) * .55) < .4) return C(RED, 9);
    for (const [u0, u1, h, kind] of (y < 0 ? F.top : F.bot) || []) {
      const q = (u - u0 - (Math.abs(y) - half) * (kind === 'e' ? 0 : .012)) / (u1 - u0); if (q < 0 || q > 1) continue;
      const spine = fract(x * .8) < .5, tall = kind === 't' ? h * (1 - q * .75) : kind === 's' ? h * (1 - q * .5) * (spine ? 1 : .62) : kind === 'e' ? h : h * Math.max(.5, Math.sin(Math.PI * Math.min(1, q * .9 + .08)) ** .5);
      if (Math.abs(y) - half < tall) { const col = y > 0 && F.botFin || fin; return C(col[0], col[1] + (spine ? 1.6 : 0)); }
    }
    return 0;
  }
  const lit = dLight(0, v * .8, Math.sqrt(Math.max(0, 1 - v * v * .64))), ex = F.eye?.[0] ?? .13, ey = -(F.eye?.[1] ?? .2) * F.U, lx = x + nose;
  // the head: its eye (or both of them), its mouth, the edge of its gill
  for (const [au, av] of F.eye2 ? [[ex, ey], [F.eye2[0], -F.eye2[1] * F.U]] : [[ex, ey]]) {
    const ox = lx - au * F.L, oy = y - av;
    if (Math.abs(ox) < .31 && Math.abs(oy) < .51) return C(GRAY, 1);
    if (ox > 0 && ox < fishEyeLong && Math.abs(oy) < .51) return C(F.eye?.[2] ?? WHITE, 14);
  }
  if (F.gape && lx < 4.6 && y > -.6 + lx * .1 && y < 2.2) return Math.abs(y - .8) > .75 && fract(lx * .8) < .5 ? C(WHITE, 15) : C(RED, 3); // (a great wide one, teeth top and bottom)
  const my = F.D * (F.snout ? .06 : .24), jaw = F.jaw ?? 1.2;
  if (lx < jaw && Math.abs(y - my) < .5) return F.teeth ? fract(lx * .8) < .5 ? C(WHITE, 15) : C(GRAY, 1) : C(GRAY, 2);
  if (F.lips && lx < 1.3) return C(ORANGE, 13);
  if (F.kype && lx < 1.2 && y > my) return C(ORANGE, 12);
  if (F.under && lx < 1.4 && y > my) return C(F.belly[0], 12);
  const gill = F.snout ? F.snout[0] + .07 : F.p * .6 + .03;
  if (!F.flat && Math.abs(lx - gill * F.L - (1 - v * v) * .8) < .34 && Math.abs(v) < .8) return C(F.back[0], Math.max(1, F.back[1] - 4));
  // the fin at its side, folded back
  if (F.wing) { const q = (lx - gill * F.L - 1.2) / 5.4; if (q > 0 && q < 1 && y > -.4 + q * .4 && y < .4 + q * 2.6) return C(fract(q * 4) < .4 ? CYAN : BLUE, 11); }
  else if (!F.flat) { const q = (lx - gill * F.L - 1.3) / (F.pect ? 3.4 : 2.6); if (q > 0 && q < 1 && Math.abs(y - F.D * .3 - q * .5) < (F.pect || .8) * (1 - q * .5)) return C(fin[0], fin[1] + 1); }
  const special = F.mark?.(u, v, x, y, lit); if (special) return special;
  const [col, level] = v > (F.from ?? .4) ? F.belly : v < (F.mid ?? -.35) ? F.back : F.side;
  return C(col, Math.min(15, level * (.78 + .55 * lit)));
}
const fishForm = id => FISH_FORMS[id] || FISH_FORMS.seabass;
function denseFish(it) {
  const F = fishForm(it.id), { W, H, nose } = fishFrame(F), swing = FLAPPING(it) ? Math.sin(T * 14) : Math.sin(T * 1.3) * .2;
  fishEyeLong = it.hang ? 1.02 : .92;
  const cell = (x, y) => { const c = fishFormAt(F, x, y - swing * Math.max(0, x) / 9 * 1.1); return c ? ['#', c] : null; }; // (the tail end swings)
  if (!it.hang) return sculptSurface(W, H + 1, cell);
  return sculptSurface(Math.round((H + 2) / D_ASPECT), Math.round(W * D_ASPECT), (x, y) => cell(y + W * D_ASPECT / 2 - nose - .5, x)); // hooked by the mouth: head up
}
for (const id in FISH_FORMS) DENSE[id] = denseFish;

// ---- on the end of a line, built like the other animals but nose-up, hanging, twelve units snout to tail (frames 0, 1:
// the tail flicking). A few builds between them: [half its width, half its depth, half its length, the tail's spread]
const LINE_FISH_BUILDS = { fish: [1.1, 2.4, 4.6, 1.9], slim: [1, 1.6, 4.9, 1.7], deep: [1, 3.4, 4.3, 1.9], disc: [.55, 3.9, 4.5, 1.2], eel: [.8, 1.1, 5.6, .5], tuna: [1.7, 2.3, 4.8, 3], head: [2.3, 2.6, 4, 1] };
const LINE_FISH_BUILD = {
  mackerel: 'slim', herring: 'slim', mullet: 'slim', orfe: 'slim', whiting: 'slim', seatrout: 'slim', flounder: 'disc', johndory: 'disc', glassflounder: 'disc', moonfish: 'disc', stingray: 'disc',
  conger: 'eel', garfish: 'eel', pike: 'eel', wolffish: 'eel', mosssturgeon: 'eel', bream: 'deep', carp: 'deep', bluegill: 'deep', perch: 'deep', strayfish: 'deep', tench: 'deep', tuna: 'tuna',
  monkfish: 'head', catfish: 'head', gurnard: 'head',
};
for (const [name, [w, d, l, spread]] of Object.entries(LINE_FISH_BUILDS)) ANIMAL_BODIES['linefish-' + name] = frame => {
  const R = AR, flick = frame ? .9 : -.9, z = 11.4 - l, end = Math.max(1.4, z - l + .4);
  const parts = [figEll([0, 0, z], AN_I, [w, d, l], h => h.l[1] < -.45 ? R.PALE : R.BODY)]; // (a pale belly)
  if (name === 'head') parts[0] = figCap([0, 0, 7], [0, 0, 1.8], .8, () => R.BODY), parts.push(figEll([0, 0, 8.8], AN_I, [w, d, 2.7], h => h.l[1] < -.45 ? R.PALE : R.BODY)); // (all head, a thin tail after it)
  if (name === 'disc') parts.push(figBox([0, 0, z], AN_I, [.2, d + .5, l * .72], () => R.MARK)); // (its fringe)
  else if (name !== 'eel') parts.push(figCap([0, d * .85, z - 1.4], [0, d + .8, z + 1], .45, () => R.MARK)); // the dorsal fin
  if (name === 'tuna') parts.push(figCap([0, -d * .85, z - 1.4], [0, -d - 1, z - 2.6], .4, () => R.MARK));
  parts.push(figCap([0, 0, end + 1.2], [0, spread + flick, -.2], .45, () => R.MARK), figCap([0, 0, end + 1.2], [0, -spread + flick, -.2], .45, () => R.MARK)); // the tail, forked
  return { parts, decals: animalEyes([0, d * .3, 10.2], name === 'disc' ? .5 : Math.min(w, 1.05), 0, .3, .1) };
};
const LINE_FISH_LOOKS = new Map();
function lineFishLook(id, col) {
  const key = id + '/' + col; let look = LINE_FISH_LOOKS.get(key);
  if (!look) {
    const F = FISH_FORMS[id], dark = F && F.back[0] === BLUE, body = F ? dark ? F.back : F.side : [col, 11], mark = F ? !dark && F.fin || F.back : [col, 7]; // (the blue-backed ones are blue from any way off)
    LINE_FISH_LOOKS.set(key, look = animalLook('linefish-' + (LINE_FISH_BUILD[id] || 'fish'), { body: [body[0], Math.max(8, body[1])], mark: [mark[0], Math.max(5, mark[1])], pale: F ? F.belly : [WHITE, 13] }));
  }
  return look;
}
// (x, y) from you, its snout at height z on the line, side on to you, so long (metres) and hanging below it. id: which
// fish it is, if you're near enough to say (the anglers' are any old silver thing: col)
function drawLineFish(x, y, z, col, metres, id = '') {
  const L = metres / 10;
  drawAnimal(x, y, Math.max(0, z - L), L * FIG_TALL / 12, -dy, dx, lineFishLook(id, col), Math.sin(T * 16) > 0 ? 0 : 1);
}
