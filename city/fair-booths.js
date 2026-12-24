// ===== looking into things: the booths on the Sunset Pier and the bait and tackle hut's hatch (fishing-render.js). Each
// is one box, and what's in it is worked out along the line you're looking down as it comes in through the front: what
// stands nearest covers what's behind it, and whoever's serving stands in among it all.
//   x: along the front, + to your right as you face it; s: how far in; w: height
const LOOK = { x: 0, w: 0, dx: 0, ds: 1, dw: 0, X: 0, W: 0, at: 0, end: 0, face: 0 }; // (X, W: where the line is at the depth last asked about; at: how far along it the thing you see is)
// start down the line that came in at this cell (HIT), t away, through o's front (fs: which of its broad sides that is)
function lookIn(o, fs, t) {
  const vx = rel(o.x - px), vy = rel(o.y - py), cu = -(vx * o.c + vy * o.s), cv = vx * o.s - vy * o.c;
  LOOK.x = HIT.u * fs; LOOK.w = HIT.w; LOOK.dx = (HIT.u - cu) / t * fs; LOOK.ds = Math.max(1e-4, (cv - HIT.v) / t * fs); LOOK.dw = (HIT.w - eye) / t;
}
// the room it's in: where the line ends up. face: 0 the back, 1 an end, 2 the floor, 3 the ceiling
function lookRoom(x0, x1, deep, floor, ceil) {
  const R_ = LOOK; let e = deep / R_.ds, f = 0;
  const side = R_.dx > 1e-9 ? (x1 - R_.x) / R_.dx : R_.dx < -1e-9 ? (x0 - R_.x) / R_.dx : Infinity, flat = R_.dw > 1e-9 ? (ceil - R_.w) / R_.dw : R_.dw < -1e-9 ? (floor - R_.w) / R_.dw : Infinity;
  if (side < e) { e = side; f = 1; } if (flat < e) { e = flat; f = R_.dw > 0 ? 3 : 2; }
  R_.end = R_.at = Math.max(0, e); R_.face = f; R_.X = R_.x + R_.dx * e; R_.W = R_.w + R_.dw * e;
  return f;
}
// is depth s still in the room, along this line? (sets X and W there)
function lookAt(s) { const e = s / LOOK.ds; if (e > LOOK.end) return false; LOOK.at = e; LOOK.X = LOOK.x + LOOK.dx * e; LOOK.W = LOOK.w + LOOK.dw * e; return true; }
// a table top at height w: the depth the line comes down onto it, or Infinity
const lookDown = w => LOOK.dw < -1e-9 && LOOK.w > w ? (w - LOOK.w) / LOOK.dw * LOOK.ds : Infinity;
// somebody's standing nearer than what the line got to: they're already drawn, leave them
const lookPerson = (i, t) => ZB[i] >= 0 && ZB[i] < t + LOOK.at - .002;

// ---- soft toys, seen from the front: a and b run -1 to 1 across and up. [colour, how bright], or 0
const TOY_COL = [WARM, MAG, CYAN, YEL, ORANGE, WHITE, GREEN, RED];
const oval = (a, b, x, y, rx, ry = rx) => ((a - x) / rx) ** 2 + ((b - y) / ry) ** 2;
function softToy(a, b, n) {
  if (a < -1 || a > 1 || b < -1 || b > 1) return 0;
  const kind = Math.floor(hash(n, 1, 2301) * 4), col = TOY_COL[hash(n, 2, 2301) * TOY_COL.length | 0], m = Math.abs(a), pale = col === WHITE ? MAG : WHITE;
  if (kind === 3) { // a penguin
    if (oval(m, b, .16, .5, .07) < 1) return [GRAY, 0]; if (oval(a, b, 0, .33, .17, .1) < 1 || oval(m, b, .3, -.9, .24, .1) < 1) return [ORANGE, 9];
    if (oval(a, b, 0, -.25, .42, .52) < 1 || oval(m, b, .17, .45, .22, .25) < 1) return [WHITE, 10];
    const d = Math.min(oval(a, b, 0, -.1, .62, .82), oval(m, b, .66, -.1, .16, .45)); return d < 1 ? [BLUE, 5 - d * 2] : 0;
  }
  if (oval(m, b, .17, .5, .07) < 1 || oval(a, b, 0, .36, .1, .07) < 1) return [GRAY, 0]; // eyes, nose
  if (oval(a, b, 0, .3, .22, .16) < 1) return [pale, 9]; // muzzle
  let d = oval(a, b, 0, .42, .46, .42); if (d < 1) return [col, 10 - d * 3];
  d = kind === 1 ? oval(m, b, .2, .85, .12, .3) : oval(m, b, .38, .78, .17); if (d < 1) return d < .35 ? [pale, 8] : [col, 8]; // ears, a rabbit's long
  if (oval(a, b, 0, -.38, .28, .32) < 1) return [pale, 8]; // belly
  if (kind === 2 && Math.abs(b + .03) < .09 && m < .36) return [col === RED ? YEL : RED, 9]; // a bow tie
  if (oval(m, b, .42, -.8, .1) < 1) return [pale, 8]; // soles
  d = Math.min(oval(a, b, 0, -.4, .48, .5), oval(m, b, .55, -.2, .2, .32), oval(m, b, .42, -.78, .24, .22)); return d < 1 ? [col, 9 - d * 3] : 0;
}
// a row of them, one every so far, at the depth you're looking at (up: the middle of the row)
const toyRow = (pitch, r, up, n, from = -9, to = 9) => { const k = Math.floor(LOOK.X / pitch); return k < from || k > to ? 0 : softToy((LOOK.X - (k + .5) * pitch) / r, (LOOK.W - up) / r, k + n); };
const stripes = (u, n) => fract(u * n) < .5;

// ---- what's in each booth. Every one's gone through from the front to the back. [colour, how bright]
const BOOTH = { deep: .42, floor: .015, ceil: .288, counter: .113 };
const boardsUnder = s => [BRICK, 2.6 - coveGroove(s, .045, .005, 0) * 1.4]; // (a stage or a table, seen from above)
const BOOTH_IN = {
  // bottles stood shoulder to shoulder on a table, a ring over the neck of one here and there, and what you could win
  ringtoss() {
    if (lookAt(.03) && LOOK.W < .148) { const a = LOOK.X + .38, h = LOOK.W - BOOTH.counter; if (Math.abs(a) < .026 && h > 0 && h < .032) return [[RED, YEL, CYAN, GREEN][h / .008 & 3], Math.abs(a) > .02 ? 6 : 9]; } // the rings you throw
    const top = .078, on = lookDown(top);
    for (let k = 0; k < 4; k++) {
      const s = .15 + k * .055; if (on < s || !lookAt(s)) break;
      if (Math.abs(LOOK.X) > .4) continue;
      const q = LOOK.X / .06 + (k & 1) * .5, a = (fract(q) - .5) * .06, h = LOOK.W - top, n = hash(Math.floor(q), k, 2302), m = Math.abs(a);
      if (n > .86 && Math.abs(h - .044) < .004 && m < .017) return [[RED, YEL, CYAN][n * 97 % 3 | 0], 11];
      if (h < .036 ? m < .0145 : h < .064 && m < .0055 + Math.max(0, .046 - h) * .9) return h > .058 ? [YEL, 10] : [n < .5 ? GREEN : n < .75 ? CYAN : ORANGE, a < -.005 && a > -.0095 ? 12 : 6.5 - m * 200];
    }
    if (on < .37 && on > .13 && lookAt(on)) return Math.abs(LOOK.X) < .41 ? boardsUnder(LOOK.X) : 0;
    if (lookAt(.13) && LOOK.W < top && Math.abs(LOOK.X) < .41) return [LOOK.W > top - .008 ? YEL : RED, stripes(LOOK.X, 12) ? 5 : 3.5]; // the table's skirt
    if (lookAt(.385)) return toyRow(.115, .046, .215, 40);
    return 0;
  },
  // a painted strongman, the mallets, and the big toys nobody's won. (The tower's outside: boothtower)
  strength() {
    if (lookAt(.33)) {
      const a = LOOK.X + .1, h = LOOK.W, m = Math.abs(a);
      if (h > .236 && h < .243 && m < .15) return [GRAY, 9]; // the barbell over his head
      if (oval(m, h, .14, .24, .014, .032) < 1) return [GRAY, 4];
      if (oval(a, h, 0, .205, .017, .02) < 1) return h > .216 ? [BRICK, 3] : Math.abs(h - .2) < .0035 && m < .012 ? [GRAY, 1] : oval(m, h, .006, .209, .0022) < 1 ? [GRAY, 0] : [ORANGE, 11]; // his head, and the moustache
      if (m > .03 && m < .062 && h > .17 && h < .238 && Math.abs(m - .04 - (h - .17) * .2) < .009) return [ORANGE, 10]; // arms up
      if (h > .115 && h < .185 && m < .024 + (h - .115) * .22) return stripes(h, 55) || m > .05 ? [RED, 9] : [WHITE, 10]; // the leotard
      if (h <= .115 && h > .02 && Math.abs(m - .015) < .0115) return h < .035 ? [GRAY, 2] : [ORANGE, 9];
    }
    if (lookAt(.36)) { // two mallets on hooks
      for (const x of [.13, .2]) { const a = Math.abs(LOOK.X - x), h = LOOK.W; if (h > .2 && h < .236 && a < .028) return [h > .207 && h < .229 ? BRICK : YEL, a > .023 ? 7 : 5]; if (a < .004 && h > .06 && h < .2) return [WARM, 8]; }
    }
    if (lookAt(.38)) return LOOK.X > .25 || LOOK.X < -.29 ? toyRow(.115, .052, .2, 60) || toyRow(.115, .052, .09, 71) : 0;
    return 0;
  },
  // shelves of it, right up to the roof
  prizes() {
    if (lookAt(.035)) { // a jar of sweets, on the counter
      const a = LOOK.X + .33, h = LOOK.W - BOOTH.counter; if (h > 0 && h < .05 && Math.abs(a) < .026) return h > .042 ? [RED, 8] : [TOY_COL[hash(Math.floor(a * 260), Math.floor(h * 260), 2303) * 8 | 0], Math.abs(a + .014) < .003 ? 13 : 8];
    }
    if (lookAt(.2)) { const y = softToy((LOOK.X - .37) / .085, (LOOK.W - .115) / .1, 9004); if (y) return y; } // the big one, that nobody has the tickets for
    for (let k = 0; k < 3; k++) {
      const z = .045 + k * .08, on = lookDown(z);
      if (lookAt(.3)) { if (LOOK.W > z - .008 && LOOK.W < z) return [YEL, 6]; }
      if (on > .3 && on < BOOTH.deep && lookAt(on)) return [BRICK, 3.5];
      if (on > .345 && lookAt(.345) && LOOK.W > z && LOOK.W < z + .072) {
        const c = Math.floor(LOOK.X / .078), n = c + k * 31 + 200, r = hash(n, 4, 2304), a = (LOOK.X - (c + .5) * .078) / .035, b = (LOOK.W - z - .035) / .035;
        const y = r < .72 ? softToy(a, b, n) : r < .86 ? oval(a, b, 0, -.15, .8) < 1 ? [stripes(Math.atan2(b + .15, a) / TAU + .5, 3) ? RED : WHITE, 11 - oval(a, b, .3, -.4, 1) * 3] : 0 // a beach ball
          : b < .5 && Math.abs(a) < .8 ? [Math.abs(a) < .14 || Math.abs(b + .25) < .14 ? YEL : MAG, 8] : b < .75 && oval(Math.abs(a), b, .2, .6, .22, .14) < 1 ? [YEL, 10] : 0; // something wrapped
        if (y) return y;
      }
    }
    return 0;
  },
  // popcorn going round in its glass case, candy floss, corn dogs under the lamp, lemonade; the menu in pictures
  food() {
    if (lookAt(.05)) {
      const h = LOOK.W - BOOTH.counter, a = LOOK.X + .33, m = Math.abs(a);
      if (h > 0 && m < .075 && h < .15) { // the popcorn machine
        if (h > .125 || h < .012 || m > .068) return [h > .13 && h < .143 && stripes(a, 40) ? YEL : RED, 8];
        if (h > .088 && h < .115 && m < .03 - (h - .088) * .3) return [GRAY, 7]; // the kettle
        const heap = .05 - a * a * 6 + noise(a * 90, 3, 2305) * .012, k = hash(Math.floor(a * 190), Math.floor(h * 190), 2306);
        if (h < heap) return [k > .4 ? YEL : WHITE, 9 + k * 5];
        return hash(Math.floor(a * 150), Math.floor(h * 150 + T * 9), 2307) > .965 ? [WHITE, 13] : [ORANGE, 4.5 + (1 - h / .15) * 2];
      }
      const l = LOOK.X - .36, n = Math.abs(l);
      if (h > 0 && h < .1 && n < .036) { // the lemonade
        if (h > .092) return [YEL, 7]; if (h < .02) return n < .02 ? [GRAY, 5] : 0; if (n > .032) return [WHITE, 8];
        return h > .078 ? [CYAN, 5] : oval(fract(l * 38 + (h > .05 ? .5 : 0)) - .5, fract(h * 36) - .5, 0, 0, .34) < 1 ? [YEL, 13] : [YEL, 8 + Math.sin(h * 90 + T) * .6];
      }
      const g = LOOK.X - .2; if (h > 0 && h < .06 && Math.abs(g) < .075) { // the corn dogs, on their sticks
        if (h > .052 || h < .008) return [GRAY, 7]; const q = Math.abs(fract(g * 34) - .5) / 34; return h > .02 && h < .044 && q < .0085 ? [ORANGE, 8 - q * 300] : h <= .02 && q < .0022 ? [WARM, 10] : [RED, 3];
      }
    }
    if (lookAt(.16) && LOOK.W > .185) { // bags of candy floss on a line
      const x = Math.floor(LOOK.X / .07), a = LOOK.X - (x + .5) * .07, b = LOOK.W - .228; if (Math.abs(LOOK.W - .272) < .002) return [GRAY, 6];
      if ((LOOK.X > .14 || LOOK.X < -.14) && Math.abs(LOOK.X) < .45) { const d = oval(a, b, 0, 0, .025, .034); if (d < 1) return [x & 1 ? MAG : CYAN, 11 - d * 3 + noise(a * 160, b * 160, 2308) * 2]; if (Math.abs(a) < .003 && b > 0 && b < .044) return [WHITE, 8]; }
    }
    if (lookAt(.41)) { // the menu
      const h = LOOK.W - .16, a = LOOK.X; if (Math.abs(a) < .3 && Math.abs(h) < .075) {
        if (Math.abs(a) > .292 || Math.abs(h) > .068) return [YEL, 7];
        const c = Math.floor((a + .3) / .15), u = (a + .3) / .15 - c - .5, v = h / .068;
        if (v < -.5) return v > -.75 && Math.abs(u) < .26 && hash(Math.floor(u * 26), c, 2309) > .3 ? [WHITE, 7] : [GREEN, 1.4];
        if (c === 0) return oval(u, v, 0, .3, .1, .42) < 1 ? [ORANGE, 9] : Math.abs(u) < .02 && v < 0 ? [WARM, 10] : [GREEN, 1.4];
        if (c === 1) return v < .3 && Math.abs(u) < .17 + v * .1 ? [stripes(u, 11) ? RED : WHITE, 10] : v >= .3 && oval(u, v, 0, .3, .2, .35) < 1 ? [YEL, 11] : [GREEN, 1.4];
        if (c === 2) return oval(u, v, 0, .35, .23, .42) < 1 ? [MAG, 11] : Math.abs(u) < .03 && v < 0 ? [WHITE, 10] : [GREEN, 1.4];
        return v < .4 && Math.abs(u) < .14 + v * .06 ? [YEL, 11] : Math.abs(u - .05 - (v - .4) * .1) < .02 && v < .85 && v > .3 ? [RED, 10] : [GREEN, 1.4];
      }
    }
    return 0;
  },
  // a long tin bath with the ducks going round in it, and a pond painted on the back
  ducks() {
    if (lookAt(.028)) { const h = LOOK.W - BOOTH.counter; for (const x of [-.36, -.33, -.3]) if (Math.abs(LOOK.X - x - h * .3) < .0028 && h > 0 && h < .1) return [h < .03 ? RED : WARM, 9]; } // the rods, hook and all
    const water = .098, on = lookDown(water), wide = .36;
    for (let k = 0; k < 3; k++) {
      const s = .09 + k * .09; if (on < s || !lookAt(s)) break; if (Math.abs(LOOK.X) > wide - .01) continue;
      const way = k & 1 ? -1 : 1, q = LOOK.X * way / .17 - T * .1 + k * .37, n = Math.floor(q), a = fract(q) - .5, h = LOOK.W - water - .003 * Math.sin(T * 1.7 + n * 2 + k), col = hash(mod(n, 97), k, 2310) > .88 ? MAG : YEL;
      const A = a * .17; if (oval(A, h, .0155, .0375, .0025) < 1) return [GRAY, 0]; if (oval(A, h, .0255, .033, .0075, .0035) < 1) return [ORANGE, 11];
      let d = oval(A, h, .0125, .034, .011); if (d < 1) return [col, 12 - d * 3]; if (oval(A, h, -.006, .015, .011, .006) < 1) return [col, 8]; d = oval(A, h, -.003, .012, .025, .014); if (d < 1 && h > 0) return [col, 11.5 - d * 3];
    }
    if (on > .05 && on < .33 && lookAt(on) && Math.abs(LOOK.X) < wide) return [CYAN, 5 + 2.5 * Math.sin(LOOK.X * 60 + on * 40 + T * 2) * Math.sin(on * 90 - T * 1.3)];
    if (lookAt(.05) && LOOK.W < water + .008 && Math.abs(LOOK.X) < wide + .01) return [GRAY, 6 + (LOOK.W > water ? 3 : 0)]; // the bath
    if (lookAt(.41)) {
      const x = LOOK.X, h = LOOK.W, d = oval(x, h, .22, .235, .026); if (d < 1) return [YEL, 13];
      if (h < .17 + .018 * Math.sin(x * 11) + .008 * Math.sin(x * 27)) { const r = Math.floor(x * 70); return hash(r, 1, 2311) > .6 && h < .11 + hash(r, 2, 2311) * .06 ? h > .1 + hash(r, 2, 2311) * .06 - .012 ? [BRICK, 5] : [GREEN, 9] : [GREEN, h < .1 ? 4 : 6]; }
      return oval(x, h, -.2, .24, .06, .013) < 1 || oval(x, h, -.17, .25, .035, .013) < 1 ? [WHITE, 12] : [CYAN, 8];
    }
    return 0;
  },
  // three rows of balloons on a board (some gone, a dart where one was), and a shelf of toys over them
  darts() {
    if (lookAt(.035)) { const h = LOOK.W - BOOTH.counter, a = LOOK.X + .3; if (h > 0 && Math.abs(a) < .07) { if (h < .012) return [BRICK, 5]; const q = fract(a * 60) - .5; if (h < .04 && Math.abs(q) < (h > .026 ? .36 : .12)) return [h > .026 ? TOY_COL[1 + (Math.floor(a * 60) & 3)] : GRAY, 9]; } } // the darts, points down
    if (lookAt(.37)) { const y = toyRow(.095, .03, .252, 90); if (y) return y; if (Math.abs(LOOK.W - .217) < .0045) return [YEL, 7]; }
    if (lookAt(.395) && Math.abs(LOOK.X) < .42) {
      const q = LOOK.X / .068, p = (LOOK.W - .046) / .056, c = Math.floor(q), r = Math.floor(p); if (p > 3 || LOOK.W < .04) return 0;
      if (r >= 0) {
        const a = (fract(q) - .5) * .068, b = (fract(p) - .5) * .056, n = hash(c, r, 2312), col = DART_COLS[(c * 3 + r * 5 + 70) % DART_COLS.length];
        if (n > .8) { if (Math.abs(a) < .003 && Math.abs(b) < .003) return [GRAY, 12]; if (oval(a, b, .004, .008, .008) < 1) return [col, 8]; }
        else { if (oval(a, b, -.008, .01, .0045, .006) < 1) return [WHITE, 14]; const d = oval(a, b, 0, .003, .0205, .0225); if (d < 1) return [col, 11.5 - d * 4]; if (Math.abs(a) < .003 && b < -.019 && b > -.026) return [col, 8]; }
      }
      return [WARM, 4.5 + hash(Math.floor(LOOK.X * 150), Math.floor(LOOK.W * 150), 2313) * .9]; // the cork
    }
    return 0;
  },
};
const boothInside = o => o.game === 'ringtoss' ? 'ringtoss' : o.game === 'strength' ? 'strength' : o.game === 'ducks' ? 'ducks' : o.game === 'darts' ? 'darts' : o.stock ? 'food' : 'prizes';
const boothGlow = () => fairOpen() ? Math.max(night, overcast * .6) : 0; // (their lights are off when the pier is shut)
const boothCanvas = (o, u, k) => C(stripes(u, 7) ? o.awning : WHITE, k); // candy stripes
const boothFold = (u, fp) => fp < .012 ? Math.sin(u * TAU * 14) * .35 : 0; // (the canvas hanging in soft pleats)

// a coloured bulb every so far along a line, chasing round after dark: 0 where there isn't one
function boothBulb(u, v, pitch, r, glow) {
  const k = Math.floor(u / pitch), d = oval(fract(u / pitch) - .5, v / pitch, 0, 0, r / pitch); if (d > 1) return 0;
  return glow > .3 ? C(YEL, mod(k - Math.floor(T * 4), 3) ? 10 : 15) : C(WARM, 9 - d * 3);
}
SOLID_SHADE.booth = o => (i, t, L) => {
  const f = HIT.face, w = HIT.w, glow = boothGlow(), fp = t / projX;
  if (f === 5 || f === 6) return BG[i] = C(BRICK, 1), set(i, ' ', 0), true;
  const front = (f === 3 || f === 4) && Math.sign(HIT.v) === o.fs;
  if (!front) { // laced canvas down to a wooden skirt
    const u = f >= 3 ? HIT.u : HIT.v, half = f >= 3 ? o.hl : o.hw, k = (1.6 + L * .33) * shadeFace(f);
    if (half - Math.abs(u) < .012) return solidCell(i, WHITE, k); if (w < .05) return solidCell(i, o.awning, k * .6 - coveGroove(u, .05, .005, fp));
    if (w < .058) return solidCell(i, YEL, k); BG[i] = boothCanvas(o, u, k + boothFold(u, fp) * k * .3); return set(i, ' ', 0), true;
  }
  const x = HIT.u * o.fs, edge = o.hl - Math.abs(x), k = (1.8 + L * .36) * shadeFace(f);
  if (edge < .026) { const c = Math.sqrt(Math.max(0, 1 - ((edge - .013) / .013) ** 2)); return solidCell(i, fract((w + x * .8) * 16) < .5 ? o.awning : WHITE, k * (.65 + c * .5)); } // a barber's pole at each corner
  if (w < BOOTH.counter) { // under the counter: panels, a gold diamond in each
    const n = x / .1185, a = Math.abs(fract(n + .5) - .5) * .1185, b = Math.abs(w - .058);
    if (w < .01) return solidCell(i, GRAY, k * .4); if (a < .0035 || w > .1) return solidCell(i, YEL, k * .8);
    const d = Math.abs(fract(n) - .5) * .1185 / .036 + b / .036; if (d < 1) return solidCell(i, d < .5 ? WHITE : YEL, k * (d < .5 ? 1.05 : .95));
    return solidCell(i, o.awning, k * .72);
  }
  if (!fairOpen()) { // shut: the front's rolled down and laced
    if (Math.abs(Math.abs(x) - .24) < .004) return solidCell(i, GRAY, k); if (w < .122) return solidCell(i, WARM, k * .8);
    BG[i] = boothCanvas(o, x, k * .8 + boothFold(x, fp) * k * .3); return set(i, ' ', 0), true;
  }
  if (fp > .035) return solidCell(i, w > .17 ? GRAY : o.awning, 1.5 + glow * 3); // (a long way off: a dim opening)
  lookIn(o, o.fs, t); const wall = lookRoom(-o.hl + .02, o.hl - .02, BOOTH.deep, BOOTH.floor, BOOTH.ceil), end = LOOK.end, X = LOOK.X, W = LOOK.W, lit = .5 + L * .028 + glow * .5;
  let seen = BOOTH_IN[boothInside(o)]();
  if (!seen) { // the booth itself
    LOOK.at = end; const s = end * LOOK.ds;
    seen = wall === 2 ? boardsUnder(X) : wall === 3 ? oval(fract(X * 5) - .5, fract(s * 5) - .5, 0, 0, .13) < 1 ? [YEL, 8 + glow * 7] : [GRAY, 2] : [stripes(wall ? s : X, 9) ? o.awning : WHITE, wall ? 3.2 : 3.8];
  }
  if (lookPerson(i, t)) { BG[i] = BG_UNSET; return false; }
  return solidCell(i, seen[0], seen[1] ? Math.min(15, Math.max(.6, seen[1] * lit)) : 0);
};
SOLID_SHADE.boothroof = o => (i, t, L) => { BG[i] = boothCanvas(o, HIT.face === 1 || HIT.face === 2 ? HIT.v : HIT.u, (1.8 + L * .34) * (HIT.face === 5 ? 1 : .86)); return set(i, ' ', 0), true; };
SOLID_SHADE.boothawning = o => (i, t, L) => { BG[i] = boothCanvas(o, HIT.u, HIT.face === 6 ? 1.4 + L * .1 + boothGlow() * 3 : (2 + L * .36) * (HIT.face === 5 ? 1 : .88)); return set(i, ' ', 0), true; };
SOLID_SHADE.boothvalance = o => (i, t, L) => { // its scalloped edge, a bulb in the dip between each pair
  const p = 1 / 14, q = fract(HIT.u / p) - .5, up = HIT.w - o.z0, glow = boothGlow(), bulb = boothBulb(HIT.u + p / 2, up - .017, p, .0068, glow);
  if (bulb) { BG[i] = bulb; return set(i, ' ', 0), true; }
  const low = .022 * (1 - Math.sqrt(Math.max(0, 1 - 4 * q * q))); if (up < low) return false;
  BG[i] = up < low + .005 ? C(YEL, 3 + L * .4) : boothCanvas(o, HIT.u, 1.9 + L * .34); return set(i, ' ', 0), true;
};
SOLID_SHADE.boothcounter = () => (i, t, L) => solidCell(i, WARM, (2.4 + L * .4) * shadeFace(HIT.face) - coveGroove(HIT.u, .125, .003, t / projX));
SOLID_SHADE.boothpole = () => (i, t, L) => solidCell(i, WHITE, 2 + L * .4);
SOLID_SHADE.boothflag = o => (i, t, L) => { // a pennant, flapping
  const u = (HIT.u + o.hl) / (2 * o.hl), b = (HIT.w - (o.z0 + o.z1) / 2 - Math.sin(T * 5 + o.k - u * 5) * .003 * u) / (o.z1 - o.z0) * 2.4;
  return Math.abs(b) < 1 - u ? solidCell(i, o.awning, 3 + L * .5 + Math.sin(T * 5 + o.k - u * 5)) : false;
};
SOLID_SHADE.boothsign = o => (i, t, L) => {
  const f = HIT.face, w = HIT.w, glow = boothGlow(), mid = (o.z0 + o.z1) / 2, h = .056;
  if (f !== 3 && f !== 4 || Math.sign(HIT.v) !== o.fs) return solidCell(i, YEL, (1.4 + L * .3) * shadeFace(f));
  const x = HIT.u * o.fs, ex = o.hl - Math.abs(x), ey = Math.min(w - o.z0, o.z1 - w);
  const bulb = ey < ex ? boothBulb(x, ey - .007, .0287, .0052, glow) : boothBulb(w - mid, ex - .008, .022, .0052, glow); if (bulb) { BG[i] = bulb; return set(i, ' ', 0), true; }
  if (Math.min(ex, ey) < .014) return solidCell(i, RED, 2.2 + L * .3 + glow * 2);
  BG[i] = C(o.awning === RED ? BLUE : o.awning, 2 + L * .12 + glow * 4);
  const n = o.word.length + 2, vx = rel(o.x - px), vy = rel(o.y - py), ch = signLine(o.word, (x / o.hl + 1) / 2 * n - 1, (mid + h / 2 - w) / h, i, mid, midDepth(vx, vy), t, 2 * o.hl / n, h, farDepth(vx, vy, o.hl), o.fs * o.c, o.fs * o.s);
  return set(i, ch !== null && (ch !== ' ' || Math.abs(w - mid) < h / 2) ? ch : ' ', C(WHITE, 15)), true;
};
// the high striker's tower: up through the colours to the bell. The weight goes up every so often: nearly
const strikerRise = t => { const n = Math.floor(t / 7), q = (t - n * 7) / 1.9, top = .3 + hash(n, 3, 2314) * .62; return q < 1 ? top * 4 * q * (1 - q) : 0; };
SOLID_SHADE.boothtower = o => (i, t, L) => {
  const f = HIT.face, w = HIT.w, k = (2 + L * .38) * shadeFace(f), q = (w - .04) / .5, glow = boothGlow();
  if (f < 3 || Math.sign(HIT.v) !== o.fs) return solidCell(i, o.awning, k * .8);
  const x = HIT.u * o.fs, m = Math.abs(x); if (m > o.hl - .004) return solidCell(i, YEL, k);
  if (oval(x, w, 0, .585, .025, .024) < 1) return solidCell(i, oval(x, w, 0, .578, .006) < 1 ? GRAY : YEL, oval(x, w, 0, .578, .006) < 1 ? 1 : 5 + L * .5 + glow * 4); // the bell
  if (q < 0 || q > 1) return solidCell(i, RED, k);
  if (Math.abs(q - .03 - strikerRise(T) * .95) < .022 && m < .013) return solidCell(i, GRAY, 6 + L * .5); // the weight
  if (m < .0035) return solidCell(i, GRAY, 1); // its track
  if (coveGroove(q, .125, .012, t / projX / .5) > .5) return solidCell(i, GRAY, 2);
  return solidCell(i, [BLUE, CYAN, GREEN, GREEN, YEL, YEL, ORANGE, RED][Math.min(7, q * 8 | 0)], k * 1.05 + glow * 4);
};
SOLID_SHADE.boothpad = () => (i, t, L) => solidCell(i, HIT.face === 5 && Math.hypot(HIT.u, HIT.v) < .022 ? RED : GRAY, (2 + L * .35) * shadeFace(HIT.face));

// ---- the bait and tackle hut's hatch: on the sill in front of him the scales, a jar and his tackle box; behind him
// lures on a rail, and tins, reels and rods against the back wall
function hutInside() {
  if (lookAt(.022)) {
    const x = LOOK.X, h = LOOK.W - .096;
    let a = x + .068, m = Math.abs(a); if (h > 0 && h < .03 && m < .025) return h > .025 && m < .008 ? [GRAY, 8] : Math.abs(h - .016) < .0015 ? [GRAY, 2] : Math.abs(h - .012) < .003 && m < .004 ? [YEL, 10] : [RED, h > .016 ? 7 : 6]; // the tackle box
    a = x - .078; m = Math.abs(a); if (h > 0 && h < .01 && m < .014) return [GRAY, 6]; if (oval(a, h, 0, .021, .013) < 1) return oval(a, h, 0, .021, .0095) < 1 ? Math.abs(a - (h - .021) * .5) < .0014 && h > .021 ? [RED, 9] : [WHITE, 11] : [YEL, 8]; if (h > .033 && h < .038 && m < .017) return [YEL, 9]; // the scales
    a = x - .049; m = Math.abs(a); if (h > 0 && h < .024 && m < .009) return h > .02 ? [GREEN, 6] : [hash(Math.floor(a * 420), Math.floor(h * 420), 2315) > .5 ? MAG : BRICK, 6]; // worms
  }
  if (lookAt(.17)) {
    const u = LOOK.X / .034, k = Math.floor(u), a = (fract(u) - .5) * .034, w = LOOK.W, n = hash(k, 5, 1608), b = w - .186 + n * .012;
    if (Math.abs(w - .21) < .002) return [GRAY, 8]; if (oval(a, b, 0, 0, .008, .0135) < 1) return b > .004 ? [WHITE, 10] : [[YEL, RED, GREEN, ORANGE][n * 4 | 0], 9]; if (Math.abs(a) < .0016 && b > 0 && w < .21) return [GRAY, 5];
  }
  for (let k = 0; k < 2; k++) {
    const z = .075 + k * .062, on = lookDown(z); if (lookAt(.36) && LOOK.W > z - .006 && LOOK.W < z) return [WARM, 6]; if (on > .36 && on < .44 && lookAt(on)) return [WARM, 4];
    if (on > .39 && lookAt(.39)) { const u = LOOK.X / .036, c = Math.floor(u), a = (fract(u) - .5) * .036, h = LOOK.W - z, n = hash(c, k, 2316);
      if (n < .7 ? h > 0 && h < .032 && Math.abs(a) < .0145 : oval(a, h, 0, .015, .015) < 1) return n < .7 ? h > .027 ? [GRAY, 8] : h > .009 && h < .019 ? [WHITE, 9] : [n < .35 ? RED : BLUE, 7] : oval(a, h, 0, .015, .006) < 1 ? [GRAY, 10] : [YEL, 5]; }
  }
  if (lookAt(.43)) for (const [x, lean, col] of [[-.2, .25, YEL], [.17, -.2, BLUE], [.24, .15, RED]]) if (Math.abs(LOOK.X - x - LOOK.W * lean) < .0032) return [col, 8];
  return 0;
}
function drawHutHatch(o, i, t, L, glow) {
  lookIn(o, -1, t); const wall = lookRoom(-.36, .36, .45, .03, .255), X = LOOK.X, W = LOOK.W, end = LOOK.end; LOOK.x += FISH_HUT.hatch; // (from here on x is from the middle of the hatch)
  let seen = hutInside();
  if (!seen) { LOOK.at = end; const s = end * LOOK.ds; seen = wall === 2 ? boardsUnder(X) : wall === 3 ? [BRICK, 1.5] : [BRICK, (wall ? 2.6 : 3.2) - coveGroove(W, 1 / 30, .004, 0) * 1.2 + s * 0]; }
  if (lookPerson(i, t)) { BG[i] = BG_UNSET; return false; }
  return solidCell(i, seen[0], Math.max(.6, seen[1] * (.5 + L * .028 + glow * .45)));
}
