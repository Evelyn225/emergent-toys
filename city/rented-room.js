// ===== the room you start out renting (lodgings.js has the rent): one window, a bed under somebody else's string lights,
// boxes you haven't opened, and a table with the rent book on it. Solid colour throughout, like the other fitted rooms.
// Two moods, on one switch: the ceiling light, or with that off (or after dark) the small lamps, which do the walls more
// good than the ceiling light ever did.
const RENTED = { w: 9, h: 9, pendant: [4.1, 4.6], bedside: [1.36, 2.6], table: [1.72, 6.35], rug: [4.15, 5, 1.6, 1.15], stain: [6.6, 6.2], string: { x0: 1.08, x1: 4.92, z: 2.42, sag: .17, hooks: 4 } };
const rentedPlan = () => {
  const extra = {}, wc = { x0: 6, y0: 1, x1: 8, y1: 3, sign: [-9, -9, 0] };
  for (let y = 1; y <= wc.y1; y++) extra[`5,${y}`] = 'W';
  for (let x = 5; x <= 7; x++) extra[`${x},${wc.y1}`] = 'W';
  extra[`${wc.x0},${wc.y1}`] = '.'; extra['4,8'] = extra['5,8'] = 'D';
  const home = { bed: [2.2, 1.66], closet: [7.68, 4.65], sofa: [2.5, 6.37], tv: [4.6, 2.16], shelf: [1.2, 7.4], fridge: [7.62, 5.64], pet: [1.45, 3.35], dining: RENTED.table };
  return { home, wc, balcony: null, frenchDoor: null, tier: 0, homePassages: [], shelfAxis: [0, 1], bedBounds: [home.bed[0], home.bed[1], 1.02, .56],
    windows: [{ face: 'west', center: 4.35, half: 1.15, bottom: .95, top: 2.5 }], lamps: [RENTED.pendant],
    grid: boxRoom(RENTED.w, RENTED.h, extra, false), entry: [5, 7.35, -Math.PI / 2] };
};
// ---- light: how much each lamp adds to a spot on a wall, the floor or the ceiling, in palette levels
// what's switched on, looked up once a frame: the ceiling light, the small ones (the bedside lamp and the string lights: after
// dark, or whenever the big one's off), and any floor lamps you've put in
const RENTED_LIT = { t: NaN, room: null, day: 0, big: true, small: false, lamps: [] };
function rentedLit() {
  const lit = RENTED_LIT; if (lit.t === T && lit.room === room && lit.day === day) return lit;
  const home = homeRecord(room); lit.t = T; lit.room = room; lit.day = day; lit.big = home?.lights?.fixed0 !== false; lit.small = day < .45 || !lit.big;
  lit.lamps = home && lit.small ? homeFurnishings(home).parts.filter(p => p.id === 'f_lamp' && p.on) : [];
  return lit;
}
const rentedSmallOn = () => rentedLit().small;
function rentedGlow(x, y, z) {
  const lit = rentedLit(); let k = 0;
  if (lit.big) k += 3.4 / (1 + .26 * ((x - RENTED.pendant[0]) ** 2 + (y - RENTED.pendant[1]) ** 2 + (z - 2.2) ** 2));
  if (lit.small) {
    k += 5.5 / (1 + 1.5 * ((x - RENTED.bedside[0]) ** 2 + (y - RENTED.bedside[1]) ** 2 + (z - 1) ** 2));
    if (y < 3.4) { const s = RENTED.string, ex = Math.max(0, s.x0 - x, x - s.x1); k += 3.2 / (1 + 1.6 * (ex * ex + (y - 1) ** 2 + (z - 2.35) ** 2)); }
    for (const p of lit.lamps) k += 4.5 / (1 + 1.3 * ((x - p.x) ** 2 + (y - p.y) ** 2 + (z - 1.5) ** 2));
  }
  return k;
}
const rentedLift = (i, k) => { BG[i] = BG[i] & 240 | clamp((BG[i] & 15) + k | 0, 0, 15); };
// the sun through the window, on the floor: a leaning patch of it, the glazing bars across it
function rentedSun(x, y) {
  if (day < .5 || rain > .2) return 0;
  const lean = (tod - 13) * .09, u = x - 1.35, v = y - 4.35 - lean * u;
  if (u < 0 || u > 2.3 || Math.abs(v) > 1.05) return 0;
  return Math.abs(v) < .05 || Math.abs(u - 1.45) < .05 ? .4 : 2.4 * (day - .5) * 2 * (1 - u * .16);
}

// ---- walls: striped paper over dusty blue boards, paler where somebody's picture was
const RENTED_POSTER = { x: 2.75, z: 1.72, w: .42, h: .56 };
function rentedPoster(i, du, dz, L) { // the pier at sundown, taped up by its corners
  const { w, h } = RENTED_POSTER, ex = w - Math.abs(du), ez = h - Math.abs(dz);
  if (ex < .1 && ez < .1 && ex + ez < .13) return solidCell(i, STONE, 7 + L * .3); // tape
  if (Math.min(ex, ez) < .035) return solidCell(i, STONE, 5 + L * .3);
  const sea = -.14, r = Math.hypot(du - .08, dz - .02);
  if (dz < sea) return Math.abs(du - .08) < .1 + (sea - dz) * .3 && fract(dz * 14) < .5 ? solidCell(i, YEL, 9) : solidCell(i, BLUE, 3.4 + (sea - dz) * 3);
  if (dz < sea + .07 && du < -.02 && (dz > sea + .045 || fract(du * 11) < .35)) return solidCell(i, GRAY, 1); // the pier
  if (Math.hypot(du + .2, dz - sea - .15) < .1 && Math.hypot(du + .2, dz - sea - .15) > .065) return solidCell(i, GRAY, 1); // its wheel
  if (r < .17) return solidCell(i, YEL, 13);
  return dz > .28 ? solidCell(i, MAG, 3.4) : dz > .1 ? solidCell(i, RED, 6) : solidCell(i, ORANGE, 9);
}
function rentedWall(i, u, uStep, z, d, mx, my, L) {
  const def = room.def, au = Math.abs(u), face = mx === 0 ? 'west' : my === 0 ? 'north' : mx === room.W - 1 ? 'east' : my === room.H - 1 ? 'south' : null;
  for (const win of def.windows) if (face === win.face && Math.abs(au - win.center) < win.half && z > win.bottom && z < win.top) return homeWall(i, u, uStep, z, d, mx, my, L);
  const flat = face === 'north' || face === 'south' || !face && (py < my || py > my + 1) && !(px < mx || px > mx + 1), fp = Math.max(uStep, d / projY);
  const x = flat ? au : px < mx + .5 ? mx : mx + 1, y = flat ? py < my + .5 ? my : my + 1 : au, glow = rentedGlow(x, y, z);
  if (z > .94 && z < 1) return solidCell(i, STONE, 4.4 + L * .3 + glow * .6); // the rail
  if (z <= .94) { // tongue and groove, painted blue about four tenants ago
    return solidCell(i, WET, 2.6 + L * .3 + glow * .55 - coveGroove(au, .16, .014, fp) * 1.6);
  }
  if (face === 'south') { const du = au - RENTED_POSTER.x, dz = z - RENTED_POSTER.z; if (Math.abs(du) < RENTED_POSTER.w && Math.abs(dz) < RENTED_POSTER.h) return rentedPoster(i, du, dz, L); }
  let k = 3.7 + L * .3 + glow;
  if (fp < .22) k += fract(au / .44) < .5 ? .55 : -.35; // a broad stripe
  if (face === 'north' && Math.abs(au - 3.05) < .36 && Math.abs(z - 1.62) < .27) { // where a picture hung for years
    if (Math.hypot(au - 3.05, z - 1.8) < Math.max(.014, fp * .6)) return solidCell(i, GRAY, 2);
    k += 1.7;
  }
  if (z > 2.62) k -= (z - 2.62) * 1.6; // grubbier towards the top
  return solidCell(i, STONE, k);
}
// ---- floor: the boards, a braided rag rug, a doormat, the sun
const RENTED_BRAID = [[BRICK, 4], [STONE, 4.6], [WET, 4], [RED, 3.2], [STONE, 4.2], [GREEN, 2.6], [WARM, 4.6], [BLUE, 3]];
ROOM_FLOORS.rented = (i, f, wx, wy, r, x, L) => {
  const fp = homeBalconyPavingFootprint(ZB[i], eye), [cx, cy, rx, ry] = RENTED.rug, e = Math.hypot((wx - cx) / rx, (wy - cy) / ry), glow = rentedGlow(wx, wy, 0) + rentedSun(wx, wy);
  if (e < 1) {
    const at = (1 - e) * 8.6, n = Math.floor(at), [col, k] = RENTED_BRAID[clamp(n, 0, 7)], fine = 1 - smooth(clamp((fp - .01) / .03, 0, 1));
    const plait = fine ? Math.sin(Math.atan2((wy - cy) / ry, (wx - cx) / rx) * 58 * e + n * 2) * .5 * fine : 0;
    return solidCell(i, col, k + L * .18 + plait + glow * .7 - coveGroove(at, 1, .12, fp * 6) * .8);
  }
  if (Math.abs(wx - 5) < .5 && wy > 7.25 && wy < 7.8) return solidCell(i, GREEN, 1.4 + L * .12 + (fp < .04 ? hash(Math.floor(wx * 30), Math.floor(wy * 30), 51) * 1.2 : .6));
  homeFloorWood(i, wx, wy, L, fp, 0); rentedLift(i, 1 + glow * .8);
  if (rentedSun(wx, wy) > 1) BG[i] = C(WARM, (BG[i] & 15) * .8); // (the sun warms the wood)
  return true;
};
ROOM_CEILS.rented = (i, r, x, wx, wy) => { // a tide mark over the kitchen, from whoever is upstairs
  const [sx, sy] = RENTED.stain, q = Math.atan2(wy - sy, wx - sx), e = Math.hypot(wx - sx, (wy - sy) * 1.2) / (.72 + .12 * Math.sin(q * 3 + 1) + .07 * Math.sin(q * 7));
  let k = 2.4 + 2 * room.def.light + rentedGlow(wx, wy, 3) * .8;
  if (e < 1) k -= e > .86 ? 1.6 : .55;
  return solidCell(i, STONE, k);
};

// ---- what's in it
const rentedCloth = (base, k) => (i, t, L) => solidCell(i, base, k + L * .32 * coveLight(HIT.nx, HIT.ny, HIT.nz));
const RENTED_QUILT = [[RED, 4], [STONE, 5], [WET, 4.6], [WARM, 5], [GREEN, 3], [STONE, 4.4], [MAG, 2.8], [BLUE, 3.4]];
// an iron bedstead, its head to the west wall, and a patchwork quilt that's been got out from under in a hurry
function RENTED_BED(x, y) {
  const model = ROOM_MODEL(x, y, (vx, vy) => {
    const iron = bareRound(GRAY, 1.3), sheet = rentedCloth(STONE, 4.2);
    for (const [u, top] of [[-1, 1.16], [1, .8]]) {
      for (const v of [-.5, .5]) { bareRod(vx, vy, [u, v, 0], [u, v, top], .026, iron); bareTurned(vx, vy, u, v, top, [[0, 0], [0, .03], [.03, .045], [.06, .03], [.075, 0]], bareRound(YEL, 5)); }
      for (const z of [top - .06, .34]) bareRod(vx, vy, [u, -.5, z], [u, .5, z], .018, iron);
      for (const v of [-.3, -.1, .1, .3]) bareRod(vx, vy, [u, v, .34], [u, v, top - .06], .012, iron);
    }
    coveRound(vx, vy, 1, 0, .96, .46, .3, .52, .06, sheet);
    coveRound(vx - .7, vy + .02, .996, .087, .2, .36, .5, .66, .07, sheet); // the pillow
    coveRound(vx + .24, vy + .01, 1, 0, .75, .49, .3, .57, .05, (i, t, L) => { // the quilt, over the sides
      const v = HIT.nz > .5 ? HIT.v : HIT.v + (HIT.v > 0 ? 1 : -1) * (.57 - HIT.w), a = Math.floor((HIT.u + 5) / .19), b = Math.floor((v + 5) / .19), [col, k] = RENTED_QUILT[Math.floor(hash(a, b, 912) * 8)], fp = t / projX;
      return solidCell(i, col, k + L * .3 * coveLight(HIT.nx, HIT.ny, HIT.nz) - Math.max(coveGroove(HIT.u + 5, .19, .012, fp), coveGroove(v + 5, .19, .012, fp)) * 1.2);
    });
    coveRound(vx - .4, vy - .06, .985, .17, .15, .47, .54, .7, .075, (i, t, L) => solidCell(i, WET, 3.4 + L * .32 * coveLight(HIT.nx, HIT.ny, HIT.nz) + Math.sin(HIT.v * 21 + HIT.u * 9) * .4)); // thrown back: the lining
  });
  return { ...model, furniture: 'bed', radius: 1.2, box: boxAt(x, y, 0, -1, .53, 1.02, 0, .66) }; // (along the bed is v, as FURNITURE_BED has it)
}
const RENTED_NIGHTSTAND = (x, y) => ({ ...ROOM_MODEL(x, y, (vx, vy) => { // a stool with a lamp, a book and a glass of water
  for (const u of [-.13, .13]) for (const v of [-.13, .13]) bareBlock(vx, vy, u, v, .018, .018, 0, .5, bareBox(BRICK, 2));
  coveRound(vx, vy, 1, 0, .2, .2, .5, .54, .015, 'wood', 5);
  const on = rentedSmallOn(), z = .54;
  bareTurned(vx, vy, -.05, -.04, z, [[0, 0], [0, .06], [.05, .075], [.13, .05], [.17, .02], [.2, .018], [.2, 0]], bareRound(WET, 4));
  bareTurned(vx, vy, -.05, -.04, z + .16, [[0, .075], [0, .13], [.2, .085], [.2, .05], [0, .075]], (i, t, L) => solidCell(i, on ? WARM : STONE, on ? 13 - Math.abs(HIT.w - z - .24) * 14 : 4 + L * .35 * coveLight(HIT.nx, HIT.ny, HIT.nz)));
  coveRound(vx + .1, vy + .08, .92, .39, .055, .08, z, z + .025, .006, rentedCloth(RED, 3.4));
}), box: boxAt(x, y, 1, 0, .2, .2, 0, .55) });
function RENTED_STRING() { // two or three hooks, and little bulbs all the way along
  const s = RENTED.string, mid = (s.x0 + s.x1) / 2, span = (s.x1 - s.x0) / s.hooks, n = 5, pts = [];
  for (let k = 0; k <= s.hooks * n; k++) { const f = k / n % 1; pts.push([s.x0 + k * span / n - mid, .05, s.z - s.sag * 4 * f * (1 - f)]); }
  return { ...ROOM_MODEL(mid, 1, (vx, vy) => {
    const flex = bareRound(GREEN, 1.2), on = rentedSmallOn();
    if (Math.hypot(vx, vy) < 3) for (let k = 1; k < pts.length; k++) bareRod(vx, vy, pts[k - 1], pts[k], .006, flex);
    for (let k = 0; k < pts.length; k++) { const [u, v, z] = pts[k]; bareTurned(vx, vy, u, v, z - .06, [[0, 0], [.02, .034], [.05, .036], [.07, .014], [.075, 0]], (i, t, L) => solidCell(i, on ? k % 4 === 2 ? ORANGE : WARM : STONE, on ? 14.5 : 5)); }
  }), radius: 2.6 };
}
function RENTED_WINDOW(win) { // curtains, a radiator that's always on, and a sill with a jar on it
  return { ...ROOM_MODEL(1, win.center, (vx, vy) => {
    const H = win.half;
    for (const side of [-1, 1]) bareBlock(vx, vy, .13, side * (H + .02), .035, .23, .62, 2.62, (i, t, L) => solidCell(i, YEL, 3.6 + L * .22 + Math.sin(HIT.v * 52 + Math.sin(HIT.w * 3)) * .95 + (2.62 - HIT.w) * -.25));
    bareRod(vx, vy, [.13, -H - .32, 2.64], [.13, H + .32, 2.64], .016, bareRound(BRICK, 3));
    for (let k = 0; k < 11; k++) coveRound(vx + .1, vy - .5 + k * .1, 1, 0, .055, .044, .12, .74, .03, (i, t, L) => solidCell(i, STONE, HIT.nz > .6 ? 5 : 1.6 + L * .22 + 2.6 * (1 - Math.abs(HIT.v) / .044)));
    bareRod(vx, vy, [.1, -.62, .2], [.1, -.62, 0], .014, bareRound(GRAY, 3)); bareRod(vx, vy, [.1, -.62, .2], [.1, -.5, .2], .014, bareRound(GRAY, 3));
    bareTurned(vx, vy, .1, .62, .95, [[0, 0], [0, .05], [.1, .05], [.12, .035], [.12, 0]], bareRound(CYAN, 3)); // a jar, two stalks in it
    for (const [u, v, col] of [[.02, .05, RED], [-.03, -.04, YEL]]) { bareRod(vx, vy, [.1, .62, 1], [.1 + u, .62 + v, 1.26], .006, bareRound(GREEN, 4)); bareTurned(vx, vy, .1 + u, .62 + v, 1.24, [[0, 0], [.02, .035], [.05, .03], [.06, 0]], bareRound(col, 6)); }
  }), radius: 1.5, box: boxAt(1.09, win.center, 1, 0, .09, .58, 0, .75) };
}
const RENT_BOOK = { col: RED };
const RENTED_TABLE = (x, y) => [{ ...ROOM_MODEL(x, y, (vx, vy) => {
  drawFurnitureTable(vx, vy, .42, .52, .76);
  coveRound(vx + .1, vy + .06, .97, -.24, .105, .15, .76, .785, .006, (i, t, L) => solidCell(i, HIT.nz > .5 && Math.abs(HIT.u) < .06 && Math.abs(HIT.v + .03) < .035 ? STONE : RENT_BOOK.col, 3.6 + L * .32)); // the rent book, its label
  bareRod(vx, vy, [.03, .22, .79], [.13, .24, .79], .007, bareRound(YEL, 6)); // a pencil
  bareTurned(vx, vy, -.18, -.24, .76, [[0, 0], [0, .042], [.095, .045], [.095, .036], [.03, .032], [.03, 0]], bareRound(WET, 5)); // yesterday's mug
}), rentBook: true, box: boxAt(x, y, 1, 0, .42, .52, 0, .8) }, ...homeChair(x + .78, y + .02, -1, 0, BRICK)];
const RENTED_CRATE = (x, y) => ({ ...ROOM_MODEL(x, y, (vx, vy) => { // the telly's stand
  bareBlock(vx, vy, 0, 0, .25, .5, .02, .5, (i, t, L) => {
    const gap = HIT.face < 5 ? coveGroove(HIT.w, .16, .02, t / projX) : 0, hole = HIT.face === 2 && Math.abs(HIT.v) < .1 && Math.abs(HIT.w - .39) < .025;
    return hole ? solidCell(i, GRAY, .6) : solidCell(i, SKIN, (3 + L * .3 + (HIT.face < 5 ? hash(Math.floor(HIT.w / .16), 3, 8) * .9 : 0)) * shadeFace(HIT.face) - gap * 1.6);
  });
}), box: boxAt(x, y, 1, 0, .25, .5, 0, .5) });
const RENTED_BOXES = [[2.35, 7.6, .29, .23, 0, .42, .04, 'BOOKS'], [3.08, 7.5, .27, .25, 0, .36, -.1, 'MISC'], [2.4, 7.64, .22, .19, .42, .72, .12, '']]; // x, y, half width, half depth, bottom, top, turn, written on it
const RENTED_BOX = ([x, y, hl, hw, z0, z1, turn, word]) => {
  const c = Math.cos(turn), s = Math.sin(turn);
  return { ...ROOM_MODEL(x, y, (vx, vy) => {
    drawBox(boxAt(vx, vy, c, s, hl, hw, z0, z1), (i, t, L) => {
      const k = (3.6 + L * .32) * shadeFace(HIT.face);
      if (HIT.face === 4 && word && hotelFittingText(i, -HIT.u, HIT.w, t, word, 0, (z0 + z1) / 2, .085, .12, C(GRAY, 1), C(SKIN, k))) return true;
      const tape = HIT.face === 5 ? Math.abs(HIT.v) < .028 : HIT.face < 3 && Math.abs(HIT.v) < .028 && HIT.w > z1 - .1;
      return solidCell(i, tape ? STONE : SKIN, k + (tape ? 1 : 0));
    });
    if (word === 'MISC') { // the one you've started on: flaps up, a cup, a racket's handle
      for (const e of [-1, 1]) drawBox(boxAt(vx - s * e * (hw + .05), vy + c * e * (hw + .05), c, s, hl, .06, z1 - .015, z1), (i, t, L) => solidCell(i, SKIN, 4.4 + L * .3));
      bareRod(vx, vy, [-.08, .02, z1 - .1], [-.17, .06, z1 + .3], .018, bareRound(BRICK, 3)); bareTurned(vx, vy, .1, -.05, z1, [[0, 0], [0, .06], [.05, .085], [.09, .05], [.1, 0]], bareRound(GREEN, 4));
    }
  }), box: boxAt(x, y, c, s, hl, hw, z0, z1) };
};
const RENTED_HOOKS = (x, y = 8) => ({ ...ROOM_MODEL(x, y, (vx, vy) => { // by the door: a coat, a scarf, a spare hook
  bareBlock(vx, vy, 0, -.02, .5, .018, 1.62, 1.74, bareBox(BRICK, 2.6));
  for (const u of [-.32, 0, .32]) bareRod(vx, vy, [u, -.03, 1.67], [u, -.12, 1.7], .012, bareRound(YEL, 5));
  coveRound(vx - .32, vy - .13, 1, 0, .17, .07, .82, 1.66, .06, (i, t, L) => solidCell(i, GREEN, 2.4 + L * .3 * coveLight(HIT.nx, HIT.ny, HIT.nz) + Math.sin(HIT.u * 34) * .4));
  for (const e of [-1, 1]) coveRound(vx - .32 + e * .2, vy - .12, 1, 0, .05, .05, .98, 1.56, .04, rentedCloth(GREEN, 1.9));
  for (const [u, z] of [[-.05, 1.02], [.05, 1.16]]) coveRound(vx + u, vy - .1, 1, 0, .045, .03, z, 1.7, .02, (i, t, L) => solidCell(i, fract(HIT.w * 6) < .5 ? RED : STONE, 4 + L * .25));
}), radius: .7, box: boxAt(x - .16, y - .12, 1, 0, .36, .11, .8, 1.75) });
const RENTED_KITCHEN = (x, y, pipe = .62, top = 3, foot = 0) => ({ ...ROOM_MODEL(x, y, (vx, vy) => { // over the counter: a shelf, mugs, jars; the pipes, up to the stain
  bareBlock(vx, vy, .22, 0, .12, .5, 1.52, 1.55, bareBox(BRICK, 2.8));
  for (const v of [-.4, .4]) bareBlock(vx, vy, .28, v, .06, .012, 1.4, 1.52, bareBox(GRAY, 2));
  [[-.38, RED, .1], [-.24, STONE, .1], [-.06, WARM, .17], [.1, GREEN, .14], [.28, WET, .1], [.4, YEL, .1]].forEach(([v, col, h]) => bareTurned(vx, vy, .2, v, 1.55, [[0, 0], [0, .045], [h, .045], [h, .036], [h - .02, 0]], bareRound(col, 4.4)));
  bareRod(vx, vy, [.32, pipe, foot], [.32, pipe, top], .03, bareRound(STONE, 3.4)); bareRod(vx, vy, [.33, pipe + .1, .5], [.33, pipe + .1, top], .018, bareRound(BRICK, 5));
}), radius: 1 });

HOME_ROOM_SIZE.home_room = [RENTED.w, RENTED.h];
ROOM_DEFS.rentroom = { ...rentedPlan(), builtWindows: true, builtSkirting: true, builtCornices: true, doorWall: true, ownWalls: true, light: .9, height: 3, floor: 'rented', ceil: 'rented', wall: rentedWall,
  spots: { bed: [2.2, 1.66], closet: [7, 4.65], tv: [4.3, 2.16], shelf: [1.7, 7.4], fridge: [6.8, 5.64], stove: [6.8, 6.85], pet: [1.45, 3.35], rent: [2.1, 6.35] },
  props: r => {
    const { bed, closet, shelf, fridge } = r.def.home, telly = !homeRecord(r)?.rent?.telly;
    return [...homeWindowCasings(r), HOME_ENTRY_DOOR(r), RENTED_BED(...bed), RENTED_NIGHTSTAND(...RENTED.bedside), RENTED_STRING(), RENTED_WINDOW(r.def.windows[0]),
      ...RENTED_TABLE(...RENTED.table), RENTED_CRATE(4.7, 2.16), ...(telly ? [{ ...TELEVISION(4.68, 2.16, r, .62, Math.PI / 2), telly: true }] : []),
      FURNITURE_STORAGE(...closet, .62, .29, 2.02, Math.PI / 2), HOME_FRIDGE(...fridge, { angle: Math.PI / 2, height: 1.3, halfWidth: .34, halfDepth: .34 }),
      FITTED_KITCHEN(7.64, 6.85, .55, .33, Math.PI / 2, WET), RENTED_KITCHEN(7.64, 6.85), FURNITURE_STORAGE(...shelf, .5, .18, 1.05, -Math.PI / 2, true),
      ...RENTED_BOXES.map(RENTED_BOX), RENTED_HOOKS(6.45), ...toilet(7.45, 1.42, -1, porcelain), washbasin(6.4, 1.35, 0, 1), HOME_PENDANT(...RENTED.pendant, 3, r, 0)];
  } };
