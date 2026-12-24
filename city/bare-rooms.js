// ===== three rooms that had next to nothing in them: the barber's, the bottom of the lighthouse, and a tower's lobby.
// Each gets its walls and its fittings here, on top of what its ROOM_DEFS entry already has. Solid colour throughout.
const bareBox = (base, k) => (i, t, L) => solidCell(i, base, (k + L * .35) * shadeFace(HIT.face));
const bareRound = (base, k) => (i, t, L) => solidCell(i, base, (k + L * .45) * coveLight(HIT.nx, HIT.ny, HIT.nz));
// a box and a turned shape at (u, v) from a prop's middle; a rod between two points
const bareBlock = (vx, vy, u, v, hl, hw, z0, z1, shade) => drawBox(boxAt(vx + u, vy + v, 1, 0, hl, hw, z0, z1), shade);
const bareTurned = (vx, vy, u, v, z, profile, shade) => coveLathe(vx + u, vy + v, z, profile, shade);
const bareRod = (vx, vy, a, b, r, shade) => drawRod(vx + a[0], vy + a[1], a[2], vx + b[0], vy + b[1], b[2], r, shade);
const bareEdge = (du, dz, hw, hh) => Math.min(hw - Math.abs(du), hh - Math.abs(dz)); // how far inside a panel (under 0: outside)
const bareFurnish = (kind, more, wall) => {
  const def = ROOM_DEFS[kind], props = def.props, was = def.wall;
  def.props = r => [...props(r), ...more(r)];
  def.wall = (i, u, uStep, z, d, mx, my, L) => wall(i, Math.abs(u), z, L, mx, my, Math.max(uStep, d / projY)) || !!was?.(i, u, uStep, z, d, mx, my, L);
};

// ---- the barber's: a station at each chair (a mirror with bulbs down it, a counter, bottles, combs in blue), cuts to pick
// from on the wall, chairs to wait in, towels, a coat stand, and yesterday's hair
const BARBER_STATION = x => ROOM_MODEL(x, 1.2, (vx, vy) => {
  const wood = bareBox(BRICK, 1.8), steel = bareRound(GRAY, 3.4);
  bareBlock(vx, vy, 0, -.02, .82, .17, .1, .8, (i, t, L) => {
    const gap = HIT.face <= 4 && (Math.abs(HIT.w - .56) < .012 || Math.abs(Math.abs(HIT.u) - .28) < .012);
    const pull = Math.abs(HIT.w - .68) < .015 && Math.abs(Math.abs(HIT.u) - .55) < .08;
    return pull ? solidCell(i, YEL, 7) : solidCell(i, BRICK, ((gap ? .7 : 1.8) + L * .35) * shadeFace(HIT.face));
  });
  bareBlock(vx, vy, 0, 0, .86, .2, .8, .85, bareBox(WHITE, 4));
  bareTurned(vx, vy, 0, .02, .85, [[0, 0], [0, .1], [.05, .17], [.05, .14], [.015, .08], [.015, 0]], bareRound(WHITE, 6)); // the basin, its tap
  bareRod(vx, vy, [0, -.14, .85], [0, -.14, 1.02], .014, steel); bareRod(vx, vy, [0, -.14, 1.02], [0, -.02, 1], .014, steel);
  [[-.7, RED, .2], [-.58, GREEN, .15], [-.47, WARM, .18], [.7, CYAN, .17]].forEach(([u, col, h]) => bareTurned(vx, vy, u, -.06, .85, [[0, 0], [0, .042], [h * .65, .042], [h * .8, .018], [h, .018], [h, 0]], bareRound(col, 5)));
  bareTurned(vx, vy, .45, -.04, .85, [[0, 0], [0, .06], [.17, .06], [.17, 0]], bareRound(BLUE, 7)); // combs, standing in the blue
  for (const u of [.43, .47]) bareRod(vx, vy, [u, -.04, .95], [u + (u - .45) * 2, -.04, 1.13], .01, bareRound(WHITE, 5));
}, [.86, .2, .85]);
const BARBER_WAITING = (x, y) => ROOM_MODEL(x, y, (vx, vy) => { // three in a row against the wall, facing in
  const steel = bareRound(GRAY, 3.2);
  bareBlock(vx, vy, .02, 0, .04, .95, .26, .31, bareBox(GRAY, 2.6));
  for (const v of [-.75, .75]) bareRod(vx, vy, [.02, v, 0], [.02, v, .28], .03, steel);
  for (const v of [-.62, 0, .62]) {
    bareBlock(vx, vy, -.02, v, .22, .27, .36, .45, bareBox(RED, 3));
    bareBlock(vx, vy, .2, v, .04, .27, .5, .92, bareBox(RED, 2.4));
  }
}, [.26, .95, .92]);
const BARBER_TABLE = (x, y) => ROOM_MODEL(x, y, (vx, vy) => { // old magazines
  bareTurned(vx, vy, 0, 0, 0, [[0, 0], [0, .15], [.03, .15], [.05, .03], [.38, .03], [.38, .25], [.42, .25], [.42, 0]], bareRound(BRICK, 2.6));
  [[-.06, .02, YEL, 0], [.03, -.04, CYAN, 1], [-.01, .05, RED, 2]].forEach(([u, v, col, k]) => bareBlock(vx, vy, u, v, .11, .085, .42 + k * .015, .435 + k * .015, (i, t, L) => solidCell(i, HIT.face === 5 && Math.abs(HIT.v) < .02 ? WHITE : col, 5 + L * .3)));
}, [.22, .22, .45]);
const BARBER_TOWELS = (x, y) => ROOM_MODEL(x, y, (vx, vy) => { // a tall white cabinet, open in front, rolled towels in it
  bareBlock(vx, vy, -.14, 0, .02, .4, 0, 1.7, bareBox(WHITE, 3));
  for (const v of [-.42, .42]) bareBlock(vx, vy, 0, v, .16, .02, 0, 1.7, bareBox(WHITE, 3.6));
  for (const z of [.08, .5, .9, 1.3, 1.68]) bareBlock(vx, vy, 0, 0, .16, .42, z, z + .03, bareBox(WHITE, 4));
  [[.11, CYAN], [.53, WHITE], [.93, RED], [1.33, WHITE]].forEach(([z, col], k) => { for (let n = 0; n < (k === 3 ? 3 : 4); n++) bareRod(vx, vy, [-.1, -.29 + n * .19, z + .085], [.12, -.29 + n * .19, z + .085], .082, (i, t, L) => solidCell(i, col, 4.5 + L * .3 - (Math.abs(HIT.w - z - .085) < .02 && HIT.u > .1 ? 2 : 0) + (n & 1 ? .8 : 0))); });
}, [.18, .44, 1.72]);
const BARBER_COATS = (x, y) => ROOM_MODEL(x, y, (vx, vy) => {
  const wood = bareRound(BRICK, 2.6);
  bareTurned(vx, vy, 0, 0, 0, [[0, 0], [0, .2], [.04, .2], [.07, .035], [1.75, .025], [1.8, .05], [1.85, 0]], wood);
  for (const [u, v] of [[.17, .05], [-.12, .13], [-.05, -.17]]) bareRod(vx, vy, [0, 0, 1.58], [u, v, 1.72], .016, wood);
  bareTurned(vx, vy, .12, .05, .72, [[0, .16], [.1, .15], [.7, .1], [.88, .04], [.88, 0], [0, 0]], bareRound(BLUE, 3.2)); // somebody's coat
  bareTurned(vx, vy, -.05, -.17, 1.7, [[0, 0], [0, .14], [.02, .14], [.03, .08], [.12, .07], [.13, 0]], bareRound(WARM, 4)); // and their hat
}, [.2, .2, 1.85]);
const BARBER_HAIR = (x, y, col, s) => ROOM_MODEL(x, y, (vx, vy) => bareTurned(vx, vy, 0, 0, 0, [[0, 0], [0, s], [.012, s * .7], [.022, 0]], (i, t, L) => solidCell(i, col, 1.4 + L * .2 + hash(Math.floor(HIT.u * 40), Math.floor(HIT.v * 40), 8201) * 1.6)));
const BARBER_CUTS = [[2, BRICK, WARM, 0], [2.85, YEL, STONE, 1], [3.7, GRAY, BRICK, 2]]; // pictures of haircuts: along the wall, hair, face, which
bareFurnish('barber', () => [...[2.5, 5, 7.5].map(BARBER_STATION), BARBER_WAITING(8.7, 3.9), ...[-.62, 0, .62].map(v => SEAT(8.62, 3.9 + v, -1, 0)),
  BARBER_TABLE(8.55, 5.3), BARBER_TOWELS(1.2, 3.1), BARBER_COATS(1.35, 4.4), BARBER_HAIR(3, 2.7, BRICK, .16), BARBER_HAIR(5.5, 2.6, GRAY, .13), BARBER_HAIR(7.2, 2.75, YEL, .11)],
(i, u, z, L, mx, my, fp) => {
  if (my === 0) for (const c of [2.5, 5, 7.5]) { // the mirror: a gilt frame, bulbs down both sides, the room in it
    const du = u - c, e = bareEdge(du, z - 1.62, .86, .6);
    if (e < 0) continue;
    if (e < .13) { const bulb = Math.abs(Math.abs(du) - .795) < .05 && Math.abs(fract((z - 1.02) / .24) - .5) < .22; return bulb ? solidCell(i, YEL, 15) : solidCell(i, BRICK, 2.4 + L * .3 + (e < .03 ? -1 : 0)); }
    const s = fract((du + z) * .7); return solidCell(i, CYAN, 2.4 + (z - 1) * 1.6 + L * .1 + (s < .08 || s > .14 && s < .17 ? 2.6 : 0));
  }
  if (mx === room.W - 1) for (const [c, hair, face, cut] of BARBER_CUTS) {
    const du = u - c - .9, dz = z - 1.75, e = bareEdge(du, dz, .33, .42);
    if (e < 0) continue;
    if (e < .04) return solidCell(i, GRAY, 1);
    const head = dEll(du, dz, 0, -.02, .13, .18), top = dEll(du, dz, cut === 1 ? .03 : 0, .07, cut === 2 ? .15 : .16, cut === 0 ? .2 : .17);
    if (cut === 2 && Math.abs(du) < .05 && dz > .1 && dz < .3 || top < 1 && dz > (cut === 1 ? .02 + du * .3 : .06)) return solidCell(i, hair, cut === 2 ? 2 : 4);
    if (head < 1) return solidCell(i, face, 6);
    return dz < -.2 && Math.abs(du) < .12 + (-.2 - dz) * 1.2 ? solidCell(i, WHITE, 6) : solidCell(i, [CYAN, GREEN, RED][cut], 3 + L * .2);
  }
  return false;
});

// ---- the bottom of the lighthouse: the keeper lives here. Whitewash over a blue dado, a stove with its pipe, a bunk, oil
// for the old lamp, a rail up the stairs, and on the walls a lifebuoy, a chart, a glass and the oilskins
const LIGHT_STOVE = (x, y) => ROOM_MODEL(x, y, (vx, vy) => {
  const iron = bareRound(GRAY, 1.5), glow = .8 + .2 * Math.sin(T * 7) * Math.sin(T * 4.3);
  for (const [u, v] of [[-.16, -.16], [.16, -.16], [-.16, .16], [.16, .16]]) bareRod(vx, vy, [u, v, 0], [u, v, .16], .025, iron);
  bareTurned(vx, vy, 0, 0, .14, [[0, 0], [0, .27], [.04, .29], [.08, .24], [.3, .28], [.52, .24], [.55, .29], [.6, .29], [.6, 0]], (i, t, L) =>
    HIT.nx < -.6 && Math.abs(HIT.v) < .13 && HIT.w > .28 && HIT.w < .52 ? solidCell(i, Math.abs(HIT.v) > .1 || HIT.w > .5 || Math.abs(HIT.w - .4) < .012 ? GRAY : ORANGE, Math.abs(HIT.v) > .1 || HIT.w > .5 || Math.abs(HIT.w - .4) < .012 ? 2 : 11 * glow + (HIT.w < .38 ? 3 : 0)) : iron(i, t, L));
  bareRod(vx, vy, [.1, 0, .7], [.1, 0, 3.1], .065, iron); // the pipe
  bareTurned(vx, vy, -.08, -.05, .74, [[0, 0], [0, .1], [.09, .11], [.13, .05], [.15, 0]], bareRound(BLUE, 4)); // the kettle, its spout
  bareRod(vx, vy, [-.17, -.05, .8], [-.26, -.05, .88], .018, bareRound(BLUE, 4));
}, [.3, .3, .9]);
const LIGHT_BUNK = (x, y) => ROOM_MODEL(x, y, (vx, vy) => {
  for (const v of [-.98, .98]) bareBlock(vx, vy, 0, v, .4, .035, 0, v < 0 ? .95 : .62, bareBox(BRICK, 2));
  bareBlock(vx, vy, 0, 0, .38, .95, .24, .36, bareBox(BRICK, 1.7));
  bareBlock(vx, vy, 0, 0, .35, .93, .36, .5, bareBox(STONE, 4.5));
  bareBlock(vx, vy, .01, .25, .39, .7, .38, .54, (i, t, L) => { const s = fract((HIT.v + .7) / .47); return solidCell(i, s < .16 ? WHITE : s > .24 && s < .3 ? YEL : RED, (3 + L * .35) * shadeFace(HIT.face)); }); // a striped blanket
  bareBlock(vx, vy, 0, -.7, .24, .17, .5, .6, bareBox(WHITE, 5));
}, [.4, 1, .6]);
const LIGHT_DRUM = (x, y, col = GREEN) => ROOM_MODEL(x, y, (vx, vy) => {
  bareTurned(vx, vy, 0, 0, 0, [[0, 0], [0, .28], [.28, .28], [.29, .3], [.32, .3], [.33, .28], [.58, .28], [.59, .3], [.62, .3], [.63, .28], [.88, .28], [.88, 0]], (i, t, L) =>
    HIT.w > .87 && Math.hypot(HIT.u - .12, HIT.v) < .05 ? solidCell(i, YEL, 7) : solidCell(i, HIT.w > .4 && HIT.w < .52 ? WHITE : col, (3 + L * .4) * coveLight(HIT.nx, HIT.ny, HIT.nz)));
}, [.3, .3, .88]);
const LIGHT_RAIL = (x, y) => ROOM_MODEL(x, y, (vx, vy) => { // up the outside of the steps, a post on each
  const iron = bareRound(GRAY, 3), at = (k, h) => { const th = k / 12 * TAU; return [Math.cos(th) * .98, Math.sin(th) * .98, Math.min(3, k * .2 + .05 + h)]; };
  for (let k = 0; k < 12; k++) { bareRod(vx, vy, at(k, 0), at(k, .82), .014, iron); if (k < 11) bareRod(vx, vy, at(k, .82), at(k + 1, .82), .022, bareRound(YEL, 4)); }
}, null);
const LIGHT_LANTERN = (x, y) => ROOM_MODEL(x, y, (vx, vy) => { // a brass storm lantern on a chain
  const brass = bareRound(YEL, 4);
  bareRod(vx, vy, [0, 0, 2.62], [0, 0, 3.1], .012, brass);
  bareTurned(vx, vy, 0, 0, 2.24, [[0, 0], [0, .11], [.05, .11], [.06, .06], [.06, 0]], brass);
  bareTurned(vx, vy, 0, 0, 2.3, [[0, 0], [0, .06], [.09, .095], [.2, .06], [.2, 0]], (i, t, L) => solidCell(i, YEL, 14 + (HIT.w > 2.35 && HIT.w < 2.44 ? 1 : 0)));
  bareTurned(vx, vy, 0, 0, 2.5, [[0, 0], [0, .1], [.05, .05], [.12, .03], [.12, 0]], brass);
});
bareFurnish('lighthouse', () => [LIGHT_STOVE(6.55, 4.3), LIGHT_BUNK(1.45, 4.1), LIGHT_DRUM(1.4, 6.5), LIGHT_DRUM(2.05, 6.6), LIGHT_DRUM(1.55, 5.85, RED), LIGHT_RAIL(4, 3.6), LIGHT_LANTERN(5.7, 5.7),
  BX(6.5, 6.4, .3, .3, 0, .5, (i, t, L) => solidCell(i, WARM, ((fract(HIT.w * 6) < .12 ? .8 : 2.6) + L * .3) * shadeFace(HIT.face)))], // a crate
(i, u, z, L, mx, my, fp) => {
  if (my !== room.H - 1 && Math.abs(fract(u / 3) - .5) < .13 && z > 1.21 && z < 1.99) return Math.abs(fract(u / 3) - .5) < .1 && z > 1.3 && z < 1.9 ? false : solidCell(i, BRICK, 2.2 + L * .3); // the windows, in wooden frames
  if (my === 0) {
    const du = u - 3, dz = z - 1.65, r = Math.hypot(du, dz); // the lifebuoy
    if (r < .4 && r > .21) return solidCell(i, fract(Math.atan2(dz, du) / TAU * 4 + .125) < .3 ? RED : WHITE, 4.5 + L * .3 + (r > .36 || r < .24 ? -1.4 : 0));
    const g = Math.hypot(u - 5.75, z - 1.95); // the glass, falling when it rains
    if (g < .2) { const an = Math.atan2(z - 1.95, u - 5.75), to = weather === 'clear' ? .7 : 2.4; return g > .16 ? solidCell(i, YEL, 6 + L * .3) : g < .13 && Math.abs(Math.sin(an - to)) * g < .018 && Math.cos(an - to) > 0 ? solidCell(i, GRAY, 0.6) : solidCell(i, WHITE, 8); }
  }
  if (mx === 0) { // over the bunk: a chart of the bay
    const du = u - 3, dz = z - 1.65, e = bareEdge(du, dz, .66, .44);
    if (e >= 0) {
      if (e < .05) return solidCell(i, BRICK, 2.4 + L * .3);
      const isle = dEll(du, dz, .3, -.12, .14, .1) < 1, land = dz + .12 * Math.sin(du * 7) + du * .35 > .16;
      if (Math.abs(du + .05 - dz * .4) < .014 || Math.abs(dz + .06 + du * .3) < .014) return solidCell(i, RED, 5);
      return solidCell(i, land || isle ? WARM : CYAN, land || isle ? 6 : 5);
    }
  }
  if (mx === room.W - 1) { // oilskins on their pegs
    for (const c of [5.45, 6.2]) {
      const du = Math.abs(u - c), dz = 1.86 - z; if (Math.abs(z - 1.88) < .035 && du < .3) return solidCell(i, BRICK, 2.4 + L * .3);
      if (dz > 0 && dz < .98 && du < (dz < .14 ? .09 : dz < .76 ? .27 : .19)) return solidCell(i, YEL, dz < .14 ? 3 : 5.5 + L * .3 - (du < .015 || dz > .2 && Math.abs(du - .18) < .02 ? 3 : du > .18 ? 1 : 0)); // collar, sleeves, the front
    }
  }
  if (z < .85) return solidCell(i, BLUE, (z > .8 ? 5 : 2.4) + L * .2); // the dado
  const row = Math.floor(z / .33), stone = Math.max(coveGroove(z, .33, .02, fp), coveGroove(u + (row & 1) * .33, .66, .02, fp));
  return solidCell(i, WHITE, 3.4 + L * .3 - stone * 1.2);
});
ROOM_DEFS.lighthouse.light = .85;

// ---- the tower's lobby: a bronze on a plinth, a ring of light over it, somewhere to sit on a rug, the time in four cities
// over the desk, who's on which floor, and a painting nobody's ever looked at
const TOWER_BRONZE = (x, y) => ROOM_MODEL(x, y, (vx, vy) => { // three hoops, one inside the other, turned to each other
  bareBlock(vx, vy, 0, 0, .46, .46, 0, .5, bareBox(GRAY, 1.6)); bareBlock(vx, vy, 0, 0, .5, .5, .5, .56, bareBox(WHITE, 3.4));
  const bronze = bareRound(ORANGE, 4.4), n = 14;
  [[.62, 0], [.45, 1.15], [.28, 2.2]].forEach(([r, turn]) => { for (let k = 0; k < n; k++) { const p = q => { const th = q / n * TAU; return [Math.cos(th) * r * Math.cos(turn), Math.cos(th) * r * Math.sin(turn), 1.22 + Math.sin(th) * r]; }; bareRod(vx, vy, p(k), p(k + 1), .045, bronze); } });
  bareTurned(vx, vy, 0, 0, 1.1, [[0, 0], [.03, .08], [.12, .12], [.21, .08], [.24, 0]], bareRound(YEL, 6));
}, [.5, .5, 1.85]);
const TOWER_RING = (x, y) => ROOM_MODEL(x, y, (vx, vy) => { // two rings of light on wires
  for (const [r, z] of [[1.25, 2.95], [.75, 3.15]]) {
    const n = 22;
    for (let k = 0; k < n; k++) { const p = q => [Math.cos(q / n * TAU) * r, Math.sin(q / n * TAU) * r, z]; bareRod(vx, vy, p(k), p(k + 1), .05, (i, t, L) => HIT.w < z + .015 ? solidCell(i, WHITE, 15) : solidCell(i, ORANGE, 3 + L * .3)); }
    for (let k = 0; k < 3; k++) { const th = k / 3 * TAU + r; bareRod(vx, vy, [Math.cos(th) * r, Math.sin(th) * r, z], [0, 0, 3.6], .01, bareRound(GRAY, 3)); }
  }
}, null);
const TOWER_TABLE = (x, y) => ROOM_MODEL(x, y, (vx, vy) => {
  for (const [u, v] of [[-.2, -.42], [.2, -.42], [-.2, .42], [.2, .42]]) bareRod(vx, vy, [u, v, 0], [u, v, .34], .02, bareRound(ORANGE, 4));
  bareBlock(vx, vy, 0, 0, .28, .55, .34, .38, bareBox(GRAY, 1.3));
  bareBlock(vx, vy, .04, .25, .1, .14, .38, .41, bareBox(WHITE, 5)); bareBlock(vx, vy, .02, .24, .1, .13, .41, .43, bareBox(CYAN, 4));
  bareTurned(vx, vy, -.02, -.22, .38, [[0, 0], [0, .06], [.05, .11], [.08, .11], [.08, 0]], bareRound(ORANGE, 5));
}, [.28, .55, .4]);
const TOWER_ZONES = [['here', 0], ['LON', 5], ['TYO', 14], ['SYD', 16]];
const TOWER_ART = [[-1.3, .3, .55, .9, BLUE, 4], [.2, -.3, .8, .55, RED, 5], [1.05, .45, .5, .4, YEL, 7], [-.35, .5, .35, .3, GRAY, 1], [-.9, -.62, .6, .2, ORANGE, 6]]; // blocks of paint
bareFurnish('tower', () => [TOWER_BRONZE(10, 5.9), TOWER_RING(7, 5.2), ...couch(12.4, 4.6, 1.2, -1, 0, BLUE), TOWER_TABLE(11.35, 4.6),
  BX(11.7, 4.6, 1.15, 1.7, 0, .012, (i, t, L) => solidCell(i, Math.min(1.15 - Math.abs(HIT.u), 1.7 - Math.abs(HIT.v)) < .12 ? YEL : BLUE, 2.6 + L * .2))],
(i, u, z, L, mx, my, fp) => {
  if (mx === 0) for (let k = 0; k < 4; k++) { // the clocks, right for each
    const c = 6.2 - k * .8, du = c - u, dz = z - 2.35, r = Math.hypot(du, dz); if (r > .3) continue;
    if (r > .25) return solidCell(i, ORANGE, 4 + L * .3);
    const hour = (tod + TOWER_ZONES[k][1]) % 24, an = Math.atan2(du, dz), hand = (to, len, w) => Math.cos(an - to) > 0 && r < len && Math.abs(Math.sin(an - to)) * r < Math.max(w, fp * .5);
    return solidCell(i, hour > 7 && hour < 19 ? WHITE : GRAY, hand(hour / 12 * TAU, .13, .018) || hand(fract(hour) * TAU, .21, .012) ? (hour > 7 && hour < 19 ? 0.8 : 13) : hour > 7 && hour < 19 ? 10 : 2);
  }
  if (my === 0) { // who's where: name plates either side of the numbers
    const e = bareEdge(u - 11.9, z - 1.75, .62, .72);
    if (e >= 0) {
      if (e < .05) return solidCell(i, ORANGE, 4 + L * .3);
      const row = Math.floor((z - 1.1) / .16), q = fract((z - 1.1) / .16), at = u - 11.36;
      if (q < .35 || z > 2.38 || z < 1.1) return solidCell(i, GRAY, 1.2);
      return at < .14 ? solidCell(i, ORANGE, 9) : at > .2 && at < .5 + hash(row, 2, 8203) * .5 && fract(at * 3 + hash(row, 1, 8203)) > .12 ? solidCell(i, WHITE, 8) : solidCell(i, GRAY, 1.2);
    }
  }
  if (mx === room.W - 1) {
    const du = u - 4.6, dz = z - 1.95, e = bareEdge(du, dz, 1.75, .95);
    if (e >= 0) {
      if (e < .05) return solidCell(i, ORANGE, 3.5 + L * .3);
      for (const [cu, cz, hw, hh, col, k] of TOWER_ART) if (bareEdge(du - cu, dz - cz, hw, hh) > .015 * Math.sin(du * 23 + dz * 17)) return solidCell(i, col, k);
      return solidCell(i, WHITE, 6);
    }
  }
  if (z < .12) return false;
  if (z < 1) return solidCell(i, GRAY, 1.9 + L * .22 - coveGroove(u, 1.5, .03, fp) * 1.2); // dark stone to waist height, a bronze strip along it
  return z < 1.05 ? solidCell(i, ORANGE, 4 + L * .3) : false;
});
