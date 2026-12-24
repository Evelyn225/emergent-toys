// ===== the jade shop, in Chinatown: red lacquer walls with gold trim and a lattice, a carved jade dragon coiling
// across the back wall through gold clouds, hanging scrolls, red lanterns overhead, glass cases of bangles and little
// figures, a tall vase in the corner, a lucky cat waving on the counter, incense curling up. The bangles and dragons
// it sells are lucky (see luck() in goods.js).
const JADE_W = 12, JADE_H = 9;
function jadeWall(i, su, uStep, z, d, mx, my, L) {
  const u = Math.abs(su), fp = Math.max(uStep, d / projY), red = 3.4 + L * .2, gold = 5 + L * .35;
  if (z < .85) return solidCell(i, BRICK, 2.9 + L * .2 - (z < .1 ? 1 : Math.max(coveGroove(u, .7, .04, fp), coveGroove(z - .1, .62, .03, fp)) * 1.2)); // dark wood panelling
  if (Math.abs(z - .88) < .035 || Math.abs(z - 2.62) < .035) return solidCell(i, YEL, gold); // gold trim
  if (z > 2.62) return solidCell(i, RED, 2.6 + L * .15);
  if (my === 0) { // the back wall: a jade dragon in relief, coiling through gold clouds
    const W = JADE_W - 3.3, mid = x => 1.72 + .42 * Math.sin(x * 1.25 - .8), dz = z - mid(u), hx = u - W - .3, hz = z - mid(W);
    if (hx > -.6 && hx < .62) { // the head: horns swept back, the jaw open, a red eye
      const skull = (hx / .36) ** 2 + (hz / .2) ** 2 < 1, snout = hx > .1 && hx < .58 && hz > -.02 && hz < .12 || hx > .1 && hx < .5 && hz > -.17 && hz < -.09;
      if (Math.hypot(hx - .06, hz - .06) < .05) return solidCell(i, RED, 11);
      if (skull || snout) return solidCell(i, GREEN, 4.5 + L * .35 + hz * 5);
      if (hx < .05 && Math.abs(hz - .2 + hx * .35) < .04 || hx > .35 && hx < .6 && Math.abs(hz - .19 - (hx - .35) * .5) < .025) return solidCell(i, YEL, gold + 2); // a horn, a whisker
    }
    if (u > 1.4 && u < W) {
      const w = .17 * Math.min(1, (u - 1.4) / 1.2 + .15); // (thin at the tail)
      if (Math.abs(dz) < w) return dz < -w * .45 ? solidCell(i, YEL, gold) : solidCell(i, GREEN, 4 + L * .35 + dz / w * 1.8 - (fract(u * 5 + Math.abs(dz) * 5) < .22 && fp < .06 ? 1.4 : 0)); // the belly; the scales
      if (dz > 0 && dz < w + .09 * (1 - Math.abs(fract(u * 4) - .5) * 2)) return solidCell(i, ORANGE, 5 + L * .2); // the crest
      const leg = [3.1, 6.6].some(c => Math.abs(u - c + (z - mid(c)) * .5) < .06 && z < mid(c) && z > mid(c) - .5); if (leg) return solidCell(i, GREEN, 4 + L * .3);
    }
    const cloud = noise(u * 1.4, z * 2.2, 1301);
    if (cloud > .68) return solidCell(i, YEL, cloud > .74 ? 3.2 + L * .2 : 5 + L * .25); // the clouds, their edges bright
    return solidCell(i, RED, red);
  }
  const bay = (fract(u / 2.6) - .5) * 2.6, ax = Math.abs(bay); // hanging scrolls between the lattice
  if (ax < .36 && Math.abs(Math.abs(z - 1.75) - .7) < .035) return solidCell(i, BRICK, 4 + L * .2); // the rods it hangs between
  if (ax < .31 && Math.abs(z - 1.75) < .7) return jadeScroll(i, bay, z - 1.05, Math.floor(u / 2.6) + mx, L);
  const lattice = Math.max(coveGroove(u + z, .5, .035, fp), coveGroove(u - z, .5, .035, fp)); // red lacquer with a gold lattice worked over it
  return lattice > .5 ? solidCell(i, YEL, 3 + L * .25) : solidCell(i, RED, red);
}
// an ink landscape on silk: a red sun, hills one behind another, water, a seal in the corner. a: from its middle; b: up from its foot
function jadeScroll(i, a, b, seed, L) {
  if (Math.abs(a) > .27 || b < .06 || b > 1.34) return solidCell(i, CYAN, 1.6 + L * .1); // the mount
  if (a > .15 && a < .23 && b > .12 && b < .22) return solidCell(i, RED, 6);
  const sun = seed & 1 ? .11 : -.1; if (Math.hypot(a - sun, b - 1.05) < .065) return solidCell(i, RED, 7);
  for (const [base, tall, k] of [[.35, .22, 1.5], [.55, .32, 3.5], [.78, .3, 5]]) if (b > .28 && b < base + tall * noise(a * 7 + seed * 3 + base * 9, base * 5, 1306)) return solidCell(i, GRAY, k); // the nearest hills the darkest
  return solidCell(i, STONE, b < .28 && fract(b * 16) < .3 ? 5 : 7 + L * .2);
}
function jadeFloor(i, f, wx, wy) { // dark red tiles, a patterned runner up the middle
  const x = Math.abs(wx - JADE_W / 2);
  if (x < 1) { const m = Math.abs(fract(wy / .8) - .5) * .8 + x; return x > .82 && x < .92 || m > .3 && m < .38 ? solidCell(i, YEL, 2 + f * 4) : solidCell(i, RED, 1.6 + f * 3); }
  return solidCell(i, (Math.floor(wx) + Math.floor(wy)) & 1 ? BRICK : RED, 1.2 + f * 2);
}
// carved jade on a little wooden stand, at the height z
const JADE_PIECES = [
  [[0, 0], [0, .05], [.03, .075], [.08, .085], [.13, .06], [.16, .035], [.2, .05]], // a vase
  [[0, 0], [0, .045], [.03, .07], [.07, .08], [.11, .07], [.145, .035], [.15, 0]], // a globe
  [[0, 0], [0, .1], [.03, .1], [.05, .04], [.09, .03], [.13, .055], [.17, .045], [.2, 0]], // a seated figure
  [[0, 0], [0, .04], [.03, .05], [.07, .12], [.075, .115], [.035, .03], [.03, 0]], // a bowl
];
const jadeStone = (i, t, L) => { const k = coveLight(HIT.nx, HIT.ny, HIT.nz); return solidCell(i, GREEN, 3.5 + L * .5 * k + Math.pow(Math.max(0, HIT.nx * .2 + HIT.ny * .6 + HIT.nz * .75), 10) * 5); };
function drawJadePiece(vx, vy, z, kind) {
  drawBox(boxAt(vx, vy, 1, 0, .1, .1, z, z + .04), (i, t, L) => solidCell(i, BRICK, 1.5 + L * .2));
  if (kind === 4) { sparseRing(vx, vy, z + .17, .1, 1, 0, .028, GREEN, 1.5, 10); return; } // a bangle, on edge
  coveLathe(vx, vy, z + .04, JADE_PIECES[kind], jadeStone);
}
// a glass display case on a red lacquer base: the jade stands on velvet inside it, under a gold frame
const jadeCase = (x, y, hl, hw) => ROOM_MODEL(x, y, (vx, vy) => {
  BXD(vx, vy, hl, hw, 0, .5, (i, t, L) => { // the base, panelled, velvet on top
    const f = HIT.face, w = HIT.w, along = f <= 2 ? HIT.v : HIT.u;
    if (f === 5) return solidCell(i, RED, 2.6 + L * .25);
    if (w > .44) return solidCell(i, YEL, (4 + L * .35) * shadeFace(f));
    return solidCell(i, w < .06 ? BRICK : RED, (2 + L * .22) * shadeFace(f) - coveGroove(along + .225, .45, .03, t / projX));
  });
  for (let k = 0; k < 8; k++) drawJadePiece(vx - hl + .22 + (k % 4) * (2 * hl - .44) / 3, vy + (k < 4 ? -.17 : .17), .5, Math.floor(hash(k, x * 7 + y, 1307) * 5));
  for (const a of [-1, 1]) for (const b of [-1, 1]) BXD(vx + a * (hl - .02), vy + b * (hw - .02), .02, .02, .5, 1, jadeGold);
  for (const e of [-1, 1]) { BXD(vx, vy + e * (hw - .02), hl, .02, .97, 1, jadeGold); BXD(vx + e * (hl - .02), vy, .02, hw, .97, 1, jadeGold); }
}, [hl, hw, 1]);
const jadeGold = (i, t, L) => solidCell(i, YEL, (4.5 + L * .4) * shadeFace(HIT.face));
// the big vase in the corner, on its stand: carved in bands
const JADE_VASE = (x, y) => ROOM_MODEL(x, y, (vx, vy) => {
  drum(vx, vy, .25, 0, .16, (i, t, L) => solidCell(i, BRICK, 1.6 + L * .25));
  coveLathe(vx, vy, .16, [[0, 0], [0, .17], [.12, .22], [.4, .33], [.62, .34], [.82, .24], [.94, .12], [1.12, .11], [1.24, .19], [1.25, .16], [1.1, .08]], (i, t, L) => {
    const w = HIT.w - .16, a = Math.atan2(HIT.ny, HIT.nx) / TAU;
    if (Math.abs(w - .82) < .02 || Math.abs(w - .16) < .02) return solidCell(i, YEL, 5 + L * .3);
    jadeStone(i, t, L); if (w > .3 && w < .7 && Math.abs(fract(a * 7) - .5) + Math.abs(w - .5) * 1.6 < .36) BG[i] = C(GREEN, 2.4 + L * .2); return true;
  });
});
// the lucky cat by the till, waving
const JADE_CAT = (x, y, z) => ROOM_MODEL(x, y, (vx, vy) => {
  const white = (i, t, L) => solidCell(i, WHITE, 3 + L * .6 * coveLight(HIT.nx ?? 0, HIT.ny ?? 0, HIT.nz ?? 1)), up = .33 + Math.sin(T * 4) * .05;
  coveLathe(vx, vy, z, [[0, 0], [0, .12], [.1, .14], [.2, .1], [.24, .06]], (i, t, L) => HIT.w - z > .17 ? solidCell(i, RED, 5 + L * .3) : white(i, t, L)); // the body, its red collar
  dot(vx, vy, z + .31, .095, (i, t, L) => solidCell(i, WHITE, 4 + L * .5));
  for (const e of [-1, 1]) { BXD(vx + e * .055, vy, .025, .02, z + .37, z + .43, (i, t, L) => solidCell(i, WHITE, 4 + L * .4)); BXD(vx + e * .035, vy + .092, .012, .006, z + .31, z + .335, (i) => solidCell(i, GRAY, .5)); }
  BXD(vx, vy + .098, .012, .006, z + .275, z + .295, i => solidCell(i, RED, 9)); BXD(vx, vy + .13, .035, .012, z + .06, z + .14, (i, t, L) => solidCell(i, YEL, 8)); // the nose; its gold coin
  coveTube(vx + .11, vy + .03, z + .18, vx + .15, vy + .06, z + up, .03, WHITE);
});
const JADE_INCENSE = (x, y) => ROOM_MODEL(x, y, (vx, vy) => {
  BXD(vx, vy, .2, .2, 0, .42, solid(BRICK, { panel: .2 }));
  coveLathe(vx, vy, .42, [[0, 0], [0, .06], [.05, .11], [.11, .1], [.11, .08], [.07, 0]], (i, t, L) => solidCell(i, YEL, 3 + L * .4 * coveLight(HIT.nx, HIT.ny, HIT.nz)));
  for (const e of [-1, 0, 1]) { rod(vx + e * .03, vy, .5, vx + e * .05, vy, .73, .006, RED, 1.2); dot(vx + e * .05, vy, .74, .013, i => solidCell(i, ORANGE, 14)); }
});
ROOM_DEFS.jade = { grid: boxRoom(JADE_W, JADE_H), light: 1.3, fill: 0.9, floor: 'jade', ceil: 'lantern', sign: true, signAt: 3, wall: jadeWall, keeper: [6, 1.6],
  props: r => {
    const p = [...counterBox(6, 2.2, 1.6), standing(6, 1.6, GREEN)];
    p.push(JADE_CAT(7.1, 2.2, 1.05));
    for (const [x, y] of [[2.2, 4.2], [9.8, 4.2], [2.2, 6.6], [9.8, 6.6]]) p.push(jadeCase(x, y, 0.9, 0.45));
    p.push(JADE_VASE(10.9, 1.4), JADE_INCENSE(1.2, 1.4));
    if (chance(0.5)) p.push(standing(4.2, 5.4, shirt()));
    return p;
  } };
ROOM_FOR.JADE = 'jade';
let jadeIncenseT = 0;
function stepJadeIncense(dt) { // a thread of incense smoke curling up in the corner, into the haze
  if (mode !== 'room' || room.kind !== 'jade' || (jadeIncenseT -= dt) > 0) return;
  jadeIncenseT = 0.7;
  haze.push({ at: placeKey(), kind: 'smoke', s: 1, x: 1.2 + (Math.random() - 0.5) * 0.05, y: 1.4, z: 0.75, r: 0.1, rMax: 0.45, vx: 0, vy: 0.02, vz: 0.35, life: 0.8, fade: 1 / 5, seed: Math.random() * 100 });
}
