// ===== what comes out of the pan, in your hand: a picture for each thing you can cook (cooking.js: RECIPES), in the
// dish you'd serve it in. MEALS[id]: food(x, y, it, f) is what's to eat there and dish(x, y) what it sits on, each
// [colour, level] or null; x across and y down in row-heights from the middle. Food goes from the right as you eat it,
// unless the meal has its own way of going (eats). A fish dish is the very fish that went in it (fish-forms.js).
const mealNoise = (x, y, s, w = 1.2) => hash(Math.floor(x / w), Math.floor(y), s); // (a speck is two cells across, one down)
const mealIn = (x, y, cx, cy, rx, ry) => dEll(x, y, cx, cy, rx, ry) < 1;
const mealLit = (x, y, cx, cy, rx, ry, col, lo = 8, hi = 15) => mealIn(x, y, cx, cy, rx, ry) ? [col, lo + (hi - lo) * dBall(x, y, cx, cy, rx, ry)] : null; // a rounded lump
// a plate, seen a little from above: rim, well, and its thickness under it
const mealPlate = (col = WHITE, cy = 5, rx = 10, ry = 3) => (x, y) => {
  const d = dEll(x, y, 0, cy, rx, ry);
  if (d < 1) return d > .84 ? ['rim', 14, col] : d > .66 ? [col, 11] : [col, 12.5 - (y - cy) * .4];
  return mealIn(x, y, 0, cy + 1.1, rx * .97, ry) ? [col, 7] : null;
};
// a bowl: its rim at `top`, `deep` from there to its foot; band: a painted stripe round it
const mealBowl = (col = WHITE, top = 0, rx = 9, ry = 2.4, deep = 7.4, band = null) => (x, y) => {
  const d = dEll(x, y, 0, top, rx, ry), q = (y - top) / deep;
  if (d < 1) return d > .82 ? ['rim', 14, col] : [col, 5 + (y - top + ry) * .8];
  if (q > 0 && q < .9 && Math.abs(x) < rx * Math.sqrt(1 - q ** 2.4)) return band && q > .42 && q < .58 ? [band, 11 - x * .3] : [col, 11 - x * .42 - q * 2];
  return q >= .9 && q < 1.08 && Math.abs(x) < rx * .42 ? [col, 6] : null;
};
const mealInBowl = (x, y, top = 0, rx = 9, ry = 2.4) => dEll(x, y, 0, top, rx, ry) < .82;
const mealStrands = (x, y, col, hi = 14) => [col, Math.sin(x * 2.1 + Math.sin(y * 1.3 + x * .35) * 2.4) > -.15 ? hi : hi - 4]; // noodles, tangled
// the fish itself, cooked: its own outline, browned; picked to the bone from the tail end as it goes
function mealFish(it, x, y, cx, cy, long, f, rot = 0, grill = true) {
  const F = FISH_FORMS[it.of] || FISH_FORMS.trout, fr = fishFrame(F), k = 2 * fr.nose / long, u = (rot ? y - cy : x - cx) * k, v = (rot ? x - cx : y - cy) * k;
  const along = (u + fr.nose) / (2 * fr.nose), left = f < 1 ? .28 + f * .56 : 1, c = fishFormAt(F, u, v + fr.mid);
  if (!c) return null;
  if (along > left && along < .84) return Math.abs(v) < k * .5 ? [WHITE, 14, 1] : Math.abs(v) < F.D * .7 && fract(u / k * .42) < .4 ? [WHITE, 11, 1] : null; // (the bones)
  const at = (u + fr.nose) / F.L, g = fishGirth(F, at), h = Math.max(.5, (v < 0 ? F.U : F.D) * g) + .3;
  if (at > 1 || at < 0 || Math.abs(v) > h || F.wave) return [BRICK, F.wave ? 9 - v : 8]; // (tail and fins, crisped)
  if (Math.abs(u + fr.nose - 2.4 * k) < k * .5 && Math.abs(v + F.U * .3) < k * .5) return [WHITE, 14];
  if (grill && at > .3 && fract((at * 3.4 + v / F.L * .8)) < .24) return [BRICK, 5];
  return v > h * .45 ? [YEL, 13] : [ORANGE, 12 - (v / h + 1) * -.6 - at * 2];
}
const mealBread = (x, y, cx, cy, w, h, grill = true) => { // a slice, crust round it
  const X = Math.abs(x - cx), Y = y - cy; if (X > w + (Y < -h * .4 ? .7 : 0) || Math.abs(Y) > h) return null;
  if (X > w - .7 + (Y < -h * .4 ? .7 : 0) || Math.abs(Y) > h - .9) return [BRICK, 8];
  return grill && fract((x + y * .5) / 3) < .24 ? [BRICK, 9] : [WARM, 13];
};
const MEALS = {
  panfish: { dish: mealPlate(BLUE), food(x, y, it, f) { // the whole fish, a knob of butter running off it
    if (f > .3 && Math.abs(x + .6) < 1.3 && Math.abs(y - .6) < 1) return [YEL, y < .6 ? 15 : 12];
    return mealFish(it, x, y, 0, 2, 19, f, 0, false) || (dEll(x, y, 0, 5.8, 6.6, 1.3) < 1 ? [YEL, 11] : null);
  }, eats: 'own' },
  fishchips: { steam: [-3, 2], dish(x, y) { // in the paper, newsprint and all
    const w = 5 + (3 - y) * .32; if (y < -.6 + Math.abs(Math.sin(x * .9)) * 1.1 || y > 8.6 || Math.abs(x) > w) return null;
    return Math.abs(x) > w - .7 ? [STONE, 8] : fract(y * .5) < .5 && y > 1.5 && mealNoise(x, y, 8120, .6) > .35 ? [GRAY, 8] : [STONE, 13];
  }, food(x, y, it) {
    if (mealIn(x, y, -1.2, -2.8, 6.2, 2.3)) return [mealNoise(x, y, 8121) > .72 ? BRICK : ORANGE, 8 + 6 * dBall(x, y, -1.2, -2.8, 6.2, 2.3)]; // (battered)
    for (let k = 0; k < 9; k++) { const cx = -5.6 + k * 1.45, lean = (hash(k, 1, 8122) - .5) * .5, top = -3.6 - hash(k, 2, 8122) * 2.6 - (k > 6 ? .8 : 0); if (y > top && y < 1.2 && Math.abs(x - cx - lean * (y + 1)) < .62) return [YEL, k & 1 ? 14 : 11]; }
    return mealIn(x, y, 5.4, .1, 1.5, 1) ? [GREEN, 11] : null; // (mushy peas, a bit)
  } },
  fishcurry: { steam: [-3, 3], dish: mealBowl(BLUE, 0, 9.4, 2.9, 7, WHITE), food(x, y) { return mealCurry(x, y, GREEN, WHITE); } },
  chickencurry: { steam: [-3, 1], dish: mealBowl(BRICK, 0, 9.4, 2.9, 7), food(x, y) { // a naan stood in it
    const X = x - 6.4 - (-1 - y) * .3; if (mealIn(X, y, 0, -2.6, 2.5, 4) && y < .4) return mealNoise(x, y, 8145) > .74 ? [BRICK, 9] : [WARM, 14 - Math.max(0, X)];
    return mealCurry(x, y, ORANGE, WARM); } },
  grilledfish: { dish: (x, y) => Math.abs(x) < 10 && y > 3.6 && y < 7.8 && !(Math.abs(x) > 8.6 && y > 6.6) ? [y > 6.6 ? BRICK : WARM, y > 6.6 ? 8 : fract(y * .37 + Math.sin(x * .3) * .1) < .3 ? 9 : 12] : null, food(x, y, it, f) { // on a board, with lemon, leaves under it
    const fish = mealFish(it, x, y, 0, 2, 19, f); if (fish) return fish;
    for (const cx of [6.4, 3.6]) { const d = dEll(x, y, cx, 5.8, 1.7, 1.3); if (d < 1) return [YEL, d > .7 ? 11 : 15]; }
    return y > 4.2 && y < 6.8 && Math.abs(x) < 7.4 && mealNoise(x, y, 8123) > .5 ? [GREEN, 9 + mealNoise(x, y, 8124) * 4] : null;
  }, eats: 'own' },
  fishstick: { W: 34, H: 22, steam: null, dish: (x, y) => Math.abs(x) < .32 && y > -9.6 ? [WARM, y > 9 ? 7 : 10] : null, food: (x, y, it, f) => mealFish(it, x, y, 0, -1.6, 16.5, f, 1), eats: 'own' },
  fishsandwich: { steam: null, food(x, y) { // cut across: bread, leaf, a slab of white fish, bread
    const w = 8.2; if (Math.abs(x) > w || y < -5 || y > 6) return null;
    if (y < -2) return Math.abs(x) > w - (y < -4 ? 1.4 : .5) ? (y < -4 ? null : [BRICK, 8]) : [y < -4 ? BRICK : WARM, y < -4 ? 9 : 14];
    if (y < -1) return [GREEN, fract(x * .7) < .5 ? 13 : 9];
    if (y < 0 && fract(x * .4 + .2) < .5) return [WHITE, 15]; // (tartar sauce)
    if (y < 3) return Math.abs(x) > w - .6 ? [ORANGE, 9] : y < 0 || y > 2 ? [ORANGE, 11] : [WHITE, 13 - (fract(x * .5 + y * .3) < .25 ? 4 : 0)];
    if (y < 4 && fract(x * .5) < .55) return [RED, 11];
    return y > 5 ? [BRICK, 8] : [WARM, 13];
  } },
  friedeggs: { dish: mealPlate(YEL), food(x, y) { // two slices, an egg sliding off each
    for (const [cx, cy] of [[-4, 1.6], [4, 2.4]]) {
      const d = dEll(x, y, cx, cy - .4, 3.1 + Math.sin(y * 2 + cx) * .5, 2.2);
      if (mealIn(x, y, cx + .2, cy - .8, 1.35, 1.1)) return [y < cy - 1 && x < cx ? YEL : ORANGE, 15];
      if (d < 1) return [WHITE, d > .82 ? 11 : 15];
      const b = mealBread(x, y, cx, cy + .6, 3.6, 3.6, false); if (b) return b;
    }
    return null;
  } },
  omelette: { dish: mealPlate(GREEN), food(x, y) { // folded over, browned, mushrooms falling out of the fold
    const X = x / 8, top = 4.6 - 5.4 * Math.sqrt(Math.max(0, 1 - X * X)); if (Math.abs(X) > 1 || y < top || y > 5.8) return null;
    if (y > 3.9) return mealNoise(x, y, 8125) > .56 ? [mealNoise(x, y, 8126) > .5 ? BRICK : WARM, 10] : [YEL, 15];
    if (mealNoise(x, y, 8127) > .9) return [GREEN, 12]; // (chives)
    return mealNoise(x, y, 8128, 1.8) > .74 ? [ORANGE, 9] : [YEL, 14 - (y - top) * .7 - Math.max(0, x) * .25];
  } },
  baconeggs: { W: 43, dish(x, y) { // out of the skillet
    const d = dEll(x, y, -1.6, 3, 9, 4.2);
    if (d < 1) return d > .86 ? [GRAY, 9] : [GRAY, 4];
    if (mealIn(x, y, -1.6, 4.5, 9, 4.2)) return [GRAY, 6];
    return x > 6 && x < 11.8 && Math.abs(y - 1.6 + (x - 6) * .32) < .9 ? [GRAY, x > 10.6 ? 5 : 8] : null; // (its handle)
  }, food(x, y) {
    for (const cy of [4.6, 6]) if (x > -7.4 && x < 4.6 - (cy - 4.6) * 1.2 && Math.abs(y - cy - Math.sin(x * 1.5 + cy) * .45) < .72) return [fract(x * .21 + cy * .3) < .3 ? WARM : RED, fract(x * .21 + cy * .3) < .3 ? 14 : 9];
    for (const [cx, cy] of [[-4.8, 1.6], [1.4, 1.4]]) { const d = dEll(x, y, cx, cy, 3 + Math.sin(y * 2 + cx) * .4, 1.9); if (mealIn(x, y, cx, cy - .3, 1.3, 1)) return [YEL, 15]; if (d < 1) return [WHITE, d > .8 ? 11 : 15]; }
    return null;
  } },
  grilledcheese: { food(x, y) { // half of one, cut corner to corner, the cheese running out of it
    if (y < 1.2) { // the top slice
      const w = 9.2 * (y + 7.4) / 8.6; if (y < -7 || Math.abs(x) > w) return null;
      return w - Math.abs(x) < 1 ? [BRICK, 8] : fract((x + y * .5) / 3.4) < .3 ? [BRICK, 9] : [WARM, 14];
    }
    if (Math.abs(x) < 9 && y < 3) return [YEL, y < 2.2 ? 15 : 13];
    for (const [cx, end] of [[-6, 6.4], [-1.2, 5], [3.6, 7.6], [6.4, 5]]) if (Math.abs(x - cx) < .9 && y < end) return [YEL, y > end - 1 ? 14 : 12];
    return Math.abs(x) < 9.2 && y < 5.6 ? [y > 4.4 ? BRICK : WARM, y > 4.4 ? 8 : 12] : null; // the bottom one, edge on
  } },
  toast: { steam: null, food(x, y) { // one slice, butter melting into it
    if (Math.abs(x + .3) < 1.8 && Math.abs(y + .6) < 1.1) return [YEL, y < -.6 ? 15 : 13];
    if (mealIn(x, y, .3, .6, 3.8, 2.6)) return [YEL, 11];
    return mealBread(x, y, 0, 0, 6.6, 6.4);
  } },
  pomodoro: { dish: mealBowl(WHITE, 1.4, 10, 2.8, 6, RED), food(x, y) { // a nest of it, sauce over the top, a leaf of basil
    if (mealIn(x, y, .8, -3.5, 1.7, .8) || mealIn(x, y, -.9, -2.9, 1.3, .7)) return [GREEN, x > .6 ? 13 : 10];
    if (mealIn(x, y, -.2, -1.6, 5 + Math.sin(y * 3) * .8, 2)) return [RED, mealNoise(x, y, 8129) > .7 ? 14 : 11];
    if (!mealIn(x, y, 0, .6, 7.8, 3.9) || y > 3.4) return null;
    return fract(x * .3 + y * .2) < .16 ? [RED, 11] : mealStrands(x, y, YEL);
  } },
  bolognese: { dish: mealPlate(RED, 5, 10, 3), food(x, y) { // twirled up high, meat all down it, cheese like snow
    const w = 7.6 * Math.sqrt(Math.max(0, (y + 5) / 11)); if (y < -4.6 || y > 6.2 || Math.abs(x) > w) return null;
    if (y < 1.4 + Math.sin(x * 1.1) * 1.6) return y < -1.4 && mealNoise(x, y, 8130, .6) > .5 ? [WHITE, 15] : mealNoise(x, y, 8131) > .52 ? [BRICK, 7] : mealNoise(x, y, 8132) > .5 ? [RED, 9] : [BRICK, 10];
    return mealStrands(x, y, YEL);
  } },
  macncheese: { dish(x, y) { // baked in its dish, two ears to carry it by
    if (Math.abs(x) > 8.4 && Math.abs(x) < 10.2 && y > .6 && y < 2.6) return y > 1.6 && Math.abs(x) < 9.4 ? null : [CYAN, 9];
    const w = 8.6 - Math.max(0, y - 1) * .16; if (y < .4 || y > 7.4 || Math.abs(x) > w) return null;
    return y < 1.4 ? ['rim', 13, CYAN] : [CYAN, 11 - x * .3 - (y > 6.4 ? 3 : 0)];
  }, food(x, y) {
    if (y > .4 || y < -2.6 - Math.sin(x * 1.1) * .6 || Math.abs(x) > 8 - Math.max(0, -1 - y)) return null;
    const cx = fract(x / 2.4 + (Math.floor(y) & 1) * .5); // (elbows, and a crust on them)
    return mealNoise(x, y, 8133) > .78 ? [BRICK, 10] : cx < .27 ? [ORANGE, 9] : [YEL, cx < .6 ? 15 : 12];
  } },
  homeburger: { steam: null, food(x, y) { // stacked by hand, and leaning
    x -= (3 - y) * .06; const X = Math.abs(x);
    if (y < -1.6) return mealIn(x, y, 0, -1.6, 7.8, 5.2) ? [mealNoise(x, y, 8134, .6) > .88 && y < -3 ? WHITE : ORANGE, 7 + 7 * dBall(x, y, 0, -1.6, 7.8, 6)] : null;
    if (y < -.6) return X < 8.4 ? [GREEN, fract(x * .55) < .5 ? 14 : 9] : null;
    if (y < .4) return X < 7.6 ? fract(x * .27) < .3 ? [WHITE, 14] : [RED, 11] : null; // (onion rings, tomato)
    if (y < 1.4 || y < 2.6 && fract(x * .22 + .1) < .3) return X < 7.9 ? [YEL, 14] : null;
    if (y < 3.8) return X < 8 ? [BRICK, mealNoise(x, y, 8135) > .5 ? 6 : 4] : null;
    return y < 6.6 && X < 7.6 - Math.max(0, y - 5) ? [ORANGE, 10 - (y > 5.4 ? 3 : 0)] : null;
  } },
  friedrice: { dish: mealBowl(RED, 1.2, 8.8, 2.4, 6.6, YEL), food(x, y) { // turned out of a cup, domed, with a spoon in it
    if (Math.abs(x - 4.6 - (-1 - y) * .55) < .42 && y < -1 && y > -7) return [GRAY, 13, 1];
    if (!mealIn(x, y, 0, 1.2, 7.4, 6) || y > 2.6) return null;
    const n = mealNoise(x, y, 8136); // egg, spring onion, peas
    return n > .84 ? [YEL, 15] : n > .74 ? [GREEN, 12] : n > .68 ? [ORANGE, 12] : [WHITE, mealNoise(x, y, 8137, .6) > .45 ? 14 : 11];
  } },
  roastchicken: { W: 40, dish: mealPlate(STONE, 5.6, 11, 2.9), food(x, y) { // the whole bird, legs up, potatoes round it
    for (const [cx, cy, r] of [[-8, 5, 1.7], [7.8, 5, 1.8], [-5.4, 6.2, 1.6], [5, 6.4, 1.6], [0, 6.8, 1.7]]) { const p = mealLit(x, y, cx, cy, r * 1.1, r * .85, YEL, 8); if (p) return p; }
    for (const s of [-1, 1]) { // legs: a drumstick each side, the bone end in a paper frill
      const u = x * s; if (u > 5 && u < 7.4 && Math.abs(y + 2.2 + (u - 5) * .7) < .7) return u > 6.4 ? [WHITE, 15] : [WARM, 12];
      const leg = mealLit(x, y, s * 4, -.2, 2.4, 2.3, BRICK, 7, 13); if (leg) return leg;
    }
    const b = mealLit(x, y, 0, 1.4, 6.8, 4.8, ORANGE, 6, 13); if (!b) return null;
    return Math.abs(x) < .35 && y < 1 ? [BRICK, 7] : mealNoise(x, y, 8138) > .87 ? [GREEN, 9] : b; // (a line down its breast; herbs)
  } },
  skewers: { W: 34, H: 22, steam: null, food(x, y, it, f) { return mealSkewers(x, y, f); }, dish(x, y) { return [-1, 1].some(s => Math.abs(x - s * (9.4 - y) * .28) < .34) && y > -10 ? [WARM, y > 8 ? 7 : 10] : null; }, eats: 'own' },
  stirfry: { dish: mealBowl(GRAY, 1.2, 9, 2.5, 6.4, RED), food(x, y) { // chopsticks stood in the noodles
    for (const o of [0, 1.7]) if (Math.abs(x - 3.4 - o - (-1 - y) * .42) < .36 && y < -.6 && y > -8.6) return [RED, y < -7 ? 14 : 10, 1];
    if (!mealIn(x, y, 0, 1, 7.4, 4.2) || y > 2.8) return null;
    for (const [cx, cy] of [[-4, -.6], [.6, -1.8], [2.6, .8], [-1.6, 1.2]]) if (Math.abs(x - cx) < 1.25 && Math.abs(y - cy) < 1) return [y < cy ? WHITE : WARM, y < cy ? 14 : 12]; // tofu, golden underneath
    for (const [cx, cy, l] of [[-2.2, -2.2, 1.9], [4.4, -.8, 1.7], [-5.6, 1, 1.5]]) if (mealIn(x, y, cx, cy, l, .9)) return [GREEN, Math.abs(y - cy) < .4 ? 14 : 9]; // bok choy
    return mealStrands(x, y, YEL, 13);
  } },
  risotto: { dish: mealPlate(BRICK, 4, 10.2, 3.9), food(x, y) { // spread flat and loose, mushrooms laid on it, cheese shaved over
    const d = dEll(x, y, 0, 3.6, 7.8 + Math.sin(x * 1.3 + y) * .3, 2.8); if (d > 1) return null;
    for (const [cx, cy] of [[-4, 3], [0, 2.2], [3.6, 3.6], [-.8, 4.8]]) { // sliced: a cap and a stalk
      if (mealIn(x, y, cx, cy - .3, 1.7, .8)) return [BRICK, 9]; if (Math.abs(x - cx) < .36 && y > cy && y < cy + 1.2) return [WARM, 13];
    }
    const n = mealNoise(x, y, 8139, .6); return n > .93 ? [GREEN, 11] : [n > .55 ? WHITE : YEL, d > .84 ? 11 : 12 + n * 2];
  } },
  jacketpotato: { dish: mealPlate(GREEN, 5.4, 10, 2.8), food(x, y) { // split open, steaming, cheese pouring down the front
    if (y > -3.4 && y < -1.2 && Math.abs(x) < 4.6 - Math.abs(y + 2.2) * .8) return [y < -2.4 ? WHITE : YEL, 15];
    for (const [cx, end] of [[-3, 1.6], [-1.6, 3], [.6, 1.2], [2.6, 3.4]]) if (Math.abs(x - cx) < .92 && y > -1.6 && y < end) return [YEL, 13];
    if (Math.abs(x) < 5 && y < -1.4 && y > -3) return [WARM, 14];
    const p = mealLit(x, y, 0, 1.6, 7.8, 4.6, BRICK, 5, 12); return p && y > -2.6 ? mealNoise(x, y, 8140) > .84 ? [BRICK, 4] : p : null;
  } },
  tomatosoup: { dish(x, y) { // a big mug of it, two handles
    const u = Math.abs(x); if (y > 0 && y < 5 && u > 7.2 && u < 10 && !(u < 8.9 && y > 1 && y < 4)) return [CYAN, 8]; return mealBowl(CYAN, -1.4, 8.4, 2.7, 8.6)(x, y);
  }, food(x, y, it, f) {
    const top = -1.4 + (1 - f) * 1.8, k = .55 + .45 * f; if (f <= 0 || dEll(x, y, 0, top, 8.4, 2.7) > .82 * k || dEll(x, y, 0, -1.4, 8.4, 2.7) > .82) return null; // (the level sinks)
    if (mealIn(x, y, 0, top, 1.3, .7)) return [GREEN, 12];
    const r = Math.hypot(x / 3.1, y - top); return Math.abs(r - 1.25 * k) < .22 ? [WHITE, 14] : [RED, 12 - x * .15]; // (a ring of cream, basil in the middle)
  }, eats: 'own' },
  grilledveg: { W: 38, steam: null, dish(x, y) { return y > 5.4 && y < 8 && Math.abs(x) < 10.4 ? [GRAY, y < 6.4 ? 8 : 5] : null; }, food(x, y) { // on a slate: peppers, a mushroom, onion, barred from the grill
    const bar = Math.abs(fract((y + x * .25) / 3) - .5) < .17, lit = (col, l) => bar ? [BRICK, 6] : [col, l];
    for (const [cx, col] of [[-8.2, RED], [-5.2, YEL], [-2.2, GREEN]]) if (Math.abs(x - cx) < 1.25 && y > -4.6 + Math.abs(x - cx) && y < 5.6) return lit(col, x < cx ? 14 : 11); // peppers, stood up in strips
    if (mealIn(x, y, 6.6, 3, 3.4, 2.7)) { const d = dEll(x, y, 6.6, 3, 3.4, 2.7); return d > .72 || d < .42 && d > .2 ? [MAG, 11] : d < .2 ? null : [WHITE, 15]; } // an onion ring or two
    if (y < 1 && mealIn(x, y, 2, 1, 3, 4)) return lit(WARM, 13 - (x - 2) * .7); // a big flat mushroom
    return y >= 1 && y < 5.6 && Math.abs(x - 2) < 1 ? [STONE, 14 - (x > 2 ? 3 : 0)] : null;
  } },
};
function mealCurry(x, y, sauce, lump) { // rice banked up one side, the curry on the other
  if (mealIn(x, y, -3.6, -.2, 4.4, 3.4) && y < 1.6) return mealNoise(x, y, 8141, .6) > .93 ? [GREEN, 11] : [WHITE, mealNoise(x, y, 8142, .6) > .4 ? 15 : 12];
  if (!mealInBowl(x, y, 0, 9.4, 2.9)) return mealIn(x, y, 3.2, -1.6, 1.6, 1.2) ? [lump, 13] : null;
  for (const [cx, cy] of [[3.2, -1.2], [6, .2], [2, .9]]) { const p = mealLit(x, y, cx, cy, 1.5, 1, lump, 10, 15); if (p) return p; }
  return mealNoise(x, y, 8143) > .86 ? [RED, 12] : mealNoise(x, y, 8144) > .88 ? [WARM, 12] : [sauce, 10 + (y & 1)];
}
function mealSkewers(x, y, f) { // two of them, held together: chicken, pepper, onion, and again
  for (const s of [-1, 1]) {
    const X = x - s * (9.4 - y) * .28, k = Math.floor((y + 9) / 2.6), q = fract((y + 9) / 2.6); if (y < -9 || k > 4 || k < Math.min(f > 0 ? 4 : 5, Math.round((1 - f) * 5))) continue;
    const kind = (k + (s > 0 ? 1 : 0)) % 3, w = kind ? 1.6 : 2.2;
    if (Math.abs(X) < w - (q < .2 || q > .8 ? .5 : 0) && q < .92) return kind === 0 ? [fract((x + y) * .4) < .3 ? BRICK : ORANGE, fract((x + y) * .4) < .3 ? 6 : 12 - X] : kind === 1 ? [s > 0 ? GREEN : RED, 12 - X] : [q < .5 ? WHITE : MAG, q < .5 ? 14 : 11];
  }
  return null;
}
function heldMeal(it, f) {
  const M = MEALS[it.id], burnt = it.q === 'burnt', own = M.eats === 'own', W = M.W || 36, H = M.H || 21, smoke = M.steam === undefined ? [-3.1, 2.7] : M.steam;
  return sculptSurface(W, H, (x, y) => {
    const gone = !own && f < 1 && x > (M.dish ? -7.6 + f * 14.6 : -4.8 + f * 11.6) + Math.sin(y * 1.7) * .8; // (a ragged edge to it)
    const bit = !gone && (f > 0 || !own) && M.food(x, y, it, f);
    if (bit) {
      const [col, level, kept] = bit; // (kept: a bone, a spoon: nothing burns it)
      if (burnt && !kept) return ['#', C(col === BRICK || col === ORANGE || hash(Math.floor(x), Math.floor(y), 8112) > .85 ? BRICK : GRAY, .8 + level * .4 + hash(x, y, 8112))];
      return ['#', C(col, clamp(level, 1, 15))];
    }
    const under = M.dish?.(x, y);
    if (under) return ['#', under[0] === 'rim' ? C(it.q === 'perfect' ? CYAN : under[2], it.q === 'perfect' ? 15 : under[1]) : C(under[0], clamp(under[1], 1, 15))];
    return smoke && !burnt && y < -3 ? dSteam(x, y, -5, f, smoke, 4) : null;
  });
}
for (const recipe of RECIPES) DENSE[recipe.id] = heldMeal;
