// ===== the homes you can buy, each with a look of its own: the studio's painted arch and pale boards, the loft's brick and
// concrete, the Belle Époque flat's papered walls and marble fireplace, Fern House's whitewashed boards and wood stove.
// The walls, floors and ceilings are the same surfaces as before, in other paint, and lit by the lamps that are on.
// What's been put in (rugs, pictures, curtains, a few more pieces) gives way to your own things: a piece that would stand
// where you've already put something isn't there (homeLookProps).
const HOME_LOOKS = {
  home: {
    curtain: [WET, 4], small: [[1.38, 1.3, .9], [7.95, 1.4, 1]],
    rugs: [[2.9, 5.35, 1.7, .95, 'berber'], [7.4, 10.9, 2.2, 1.35, 'stripe'], [7, 13.55, .6, .33, 'mat']],
    wall(i, h, z, L, k, fp) {
      if (h.face === 'east' && h.y > 4.95 && h.y < 8.2 && z > .8 && z < 1.62) return solidCell(i, WET, 4.6 + L * .24 + k * .7 - Math.max(coveGroove(h.y, .2, .014, fp), coveGroove(z, .1, .012, fp)) * 1.5); // tiles
      if (h.face === 'north' && Math.abs(h.x - 2.75) < 1.65 && (z < 1.05 || Math.hypot(h.x - 2.75, z - 1.05) < 1.65)) return solidCell(i, ORANGE, 3 + L * .24 + k * .7); // the arch
      return h.face === 'south' ? solidCell(i, WET, 3.4 + L * .3 + k * .8) : solidCell(i, STONE, 4.6 + L * .34 + k);
    },
    floor(i, x, y, L, fp, k) { BG[i] = C(SKIN, (BG[i] & 15) * .72 + 1.1 + k * .7); return true; },
    ceil: (i, x, y, k) => solidCell(i, STONE, 5 + k),
  },
  loft: {
    curtain: null, small: [[1.4, 2.35, .9], [1.4, 4.95, .9], [10.3, 8.3, 1.1]],
    rugs: [[2.9, 10.3, 2.3, 1.75, 'persian'], [13, 10.7, 2, 1.55, 'berber'], [3.3, 4.9, 1.9, 1.3, 'berber'], [10, 18.6, .8, 1.7, 'stripe']],
    wall(i, h, z, L, k, fp) {
      if (h.face) return brickCell(i, h.flat ? h.x : h.y, z, fp, 3.1 + L * .32 + k * .8);
      return solidCell(i, STONE, 4.4 + L * .34 + k);
    },
    floor(i, x, y, L, fp, k) { // poured concrete, sawn into bays, and polished by a lot of feet
      const fine = 1 - smooth(clamp((fp - .1) / .3, 0, 1)), cloud = (noise(x * .9, y * .9, 31) - .5) * 1.3 * fine;
      return solidCell(i, STONE, 2.5 + L * .3 + k * .8 + cloud - Math.max(coveGroove(x + .5, 3, .016, fp), coveGroove(y + 1, 3, .016, fp)) * 1.4);
    },
    ceil: (i, x, y, k, fp) => solidCell(i, BRICK, 3.4 + k * .9 + (hash(Math.floor(x / .24), 5, 13) - .5) * .9 - coveGroove(x, .24, .02, fp) * 1.3),
  },
  bellehome: {
    curtain: [YEL, 3.4], small: [[1.4, 2.35, .9], [1.4, 4.95, .9], [11.6, 24.6, 1.1]], fire: [9.5, 9.5],
    rugs: [[2.9, 12.3, 2.3, 1.75, 'persian'], [13, 13, 2.2, 1.7, 'persian'], [3.3, 5.1, 2, 1.4, 'berber'], [9, 22.6, 1.1, 1.9, 'persian'], [12.4, 3.6, 1.5, 1.2, 'stripe']],
    wall(i, h, z, L, k, fp) {
      if (Math.abs(z - 3) < Math.max(.035, fp * .55)) return solidCell(i, YEL, 4 + L * .2 + k * .5); // the picture rail
      if (z >= 3) return solidCell(i, STONE, 5 + L * .34 + k);
      const u = h.flat ? h.x : h.y, row = Math.floor(z / .62), a = fract(u / .62 + (row & 1) * .5) - .5, b = fract(z / .62) - .5, fine = 1 - smooth(clamp((fp - .05) / .1, 0, 1));
      const leaf = Math.abs(a) * 2.6 + Math.abs(b) * 1.7, on = leaf < .62 && leaf > .4 || leaf < .22; // the damask
      return solidCell(i, WET, 3 + L * .3 + k * .8 + (on ? 1.15 * fine : 0));
    },
    floor(i, x, y, L, fp, k) { BG[i] = C(SKIN, (BG[i] & 15) * .85 + 1 + k * .7); return true; },
    ceil(i, x, y, k, fp) { // a plaster rose over each lamp, and a gilt line round the living room
      let lift = 0; for (const [lx, ly] of room.def.lamps) { const e = Math.hypot(x - lx, y - ly); if (e < .72) lift = e > .62 || e > .3 && e < .38 ? 1.6 : .7; }
      if (y > 9 && Math.abs(Math.min(x - 1, 19 - x, y - 9, 25 - y) - .7) < .04 && fp < .06) return solidCell(i, YEL, 4 + k);
      return solidCell(i, STONE, 5.4 + k + lift);
    },
  },
  islandhome: {
    curtain: [BLUE, 3.4, STONE], small: [[2.35, 1.38, .9], [5.85, 1.38, .9]], fire: [8.8, 12],
    rugs: [[3, 15.3, 2, 1.35, 'braid'], [14.7, 6, 2.1, 1.6, 'stripe'], [4.1, 4.4, 1.5, .8, 'berber'], [12, 21.9, .7, .4, 'mat']],
    wall(i, h, z, L, k, fp) {
      const u = h.flat ? h.x : h.y;
      if (z < .8) return solidCell(i, BRICK, 3 + L * .26 + k * .8 - coveGroove(u, .2, .016, fp) * 1.5);
      if (z < .88) return solidCell(i, BRICK, 4.4 + L * .26 + k * .8);
      if (z > 3.24) return solidCell(i, BRICK, 2.6 + L * .24 + k * .6);
      return solidCell(i, STONE, 4.8 + L * .34 + k + (hash(Math.floor(z / .3), h.flat ? 3 : 8, 41) - .5) * .7 - coveGroove(z, .3, .018, fp) * 1.5);
    },
    floor(i, x, y, L, fp, k) { BG[i] = C(SKIN, (BG[i] & 15) * .75 + 1.4 + L * .08 + k * .7); return true; },
    ceil: (i, x, y, k, fp) => solidCell(i, SKIN, 3.4 + k * .8 - coveGroove(x, .3, .02, fp) * 1.2),
  },
};

// ---- light. What's switched on, looked up once a frame: [x, y, height, how strong, how quickly it falls off]
const HOME_LIT = { t: NaN, room: null, day: 0, lamps: [], small: false, sun: [], lean: 0 };
function homeLit() {
  const s = HOME_LIT; if (s.t === T && s.room === room && s.day === day) return s;
  const look = HOME_LOOKS[room.kind], home = homeRecord(room), top = (room.def.height || 3) - .75;
  s.t = T; s.room = room; s.day = day; s.small = day < .45; s.lamps = [];
  (room.def.lamps || []).forEach(([x, y], k) => { if (home?.lights?.['fixed' + k] !== false) s.lamps.push([x, y, top, 2.9, .24]); });
  if (home) for (const p of homeFurnishings(home).parts) if (p.id === 'f_lamp' && p.on) s.lamps.push([p.x, p.y, 1.5, 3.4, .8]);
  if (s.small) for (const [x, y, z] of look?.small || []) s.lamps.push([x, y, z, 3.6, 1.1]);
  if (look?.fire && homeFireLit()) s.lamps.push([look.fire[0], look.fire[1], .5, 3.6 + Math.sin(T * 7) * .3 + Math.sin(T * 11.3) * .25, .5]);
  s.sun = day > .5 && rain < .2 ? room.def.windows.filter(w => w.face === 'west') : []; s.lean = (tod - 13) * .09;
  return s;
}
const homeFireLit = () => day < .55 || seasonIdx() === 3; // (of an evening, and all day in winter)
function homeGlow(x, y, z) {
  let k = 0;
  for (const [lx, ly, lz, power, fall] of homeLit().lamps) { const e = (x - lx) ** 2 + (y - ly) ** 2; if (e < 30) k += power / (1 + fall * (e + (z - lz) ** 2)); }
  return Math.min(k, 5);
}
function homeSun(x, y) { // through the west windows, a leaning patch of it on the floor
  const s = homeLit(), u = x - 1.35; if (u < 0 || u > 2.4 || !s.sun.length) return 0;
  for (const w of s.sun) { const v = y - w.center - s.lean * u; if (Math.abs(v) < w.half - .12) return Math.abs(v) < .05 || Math.abs(u - 1.5) < .05 ? .4 : 4 * (day - .5) * (1 - u * .16); }
  return 0;
}

// ---- the painters. Which way a wall's face looks can be told from how far along it the ray came out
function homeLookWall(i, u, uStep, z, d, mx, my, L, face) {
  const look = HOME_LOOKS[room.kind], au = Math.abs(u), fx = Math.floor(au) === mx, fy = Math.floor(au) === my, open = (x, y) => !'#WD'.includes(room.grid[y]?.[x] || '#');
  const flat = face ? face === 'north' || face === 'south' : fx !== fy ? fx : py < my ? open(mx, my - 1) : py > my + 1 && open(mx, my + 1);
  const x = flat ? au : px < mx + .5 ? mx : mx + 1, y = flat ? py < my + .5 ? my : my + 1 : au, fp = Math.max(uStep, d / projY), k = homeGlow(x, y, z);
  return look.wall(i, { face, flat, x, y }, z, L, k, fp);
}
const LOOK_BRAID = [[BLUE, 3.4], [STONE, 5], [WET, 4], [STONE, 4.4], [RED, 3.4], [STONE, 5], [BLUE, 3], [WET, 4.4]];
function homeRug(i, rug, x, y, L, fp, k) {
  const [cx, cy, rx, ry, kind] = rug, dx = x - cx, dy = y - cy, fine = 1 - smooth(clamp((fp - .04) / .12, 0, 1)), at = (col, v) => (solidCell(i, col, v + L * .2 + k * .7), true);
  if (kind === 'braid') {
    const e = Math.hypot(dx / rx, dy / ry); if (e >= 1) return false;
    const n = (1 - e) * 8.6, [col, v] = LOOK_BRAID[clamp(Math.floor(n), 0, 7)]; return at(col, v - coveGroove(n, 1, .12, fp * 5) * .8);
  }
  const ex = rx - Math.abs(dx), ey = ry - Math.abs(dy), edge = Math.min(ex, ey); if (edge < 0) return false;
  if (kind === 'mat') return at(GREEN, edge < .05 ? 1 : 1.7);
  if (kind === 'stripe') { const n = Math.floor((dx + rx) / .3); return at(...edge < .16 ? [WET, 2.8] : [[STONE, 5], [WET, 3.6], [STONE, 5], [WET, 3.6], [SKIN, 4.6], [WET, 3.6]][n % 6]); }
  if (kind === 'berber') { // cream wool, brown diamonds
    const a = Math.abs(fract(dx / .8) - .5) + Math.abs(fract(dy / .8) - .5); return at(STONE, Math.abs(a - .5) < .06 && edge > .12 ? 5.6 - 2.8 * fine : 5.6);
  }
  if (ex < .07) return at(STONE, 5); // persian: the fringe, two borders, a field and its medallion
  if (edge < .3) return edge < .1 || edge > .25 ? at(YEL, 3.6) : at(BLUE, 2.2 + (fract((ex < ey ? dy : dx) / .3) < .4 ? 1.4 * fine : 0));
  const m = Math.abs(dx) / (rx - .3) + Math.abs(dy) / (ry - .3);
  if (m < .5) return m > .44 ? at(YEL, 3.6) : m < .16 ? at(RED, 3.6) : at(BLUE, 2.4 + (Math.sin(dx * 13) * Math.sin(dy * 13) > .45 ? 1.4 * fine : 0));
  return at(RED, 2.9 + (Math.sin(dx * 11) * Math.sin(dy * 11) > .5 ? 1.1 * fine : 0));
}
function homeLookFloor(i, x, y, L, fp) { // (over what the floor's own painter has put down)
  const look = HOME_LOOKS[room.kind]; if (!look) return true;
  const sun = homeSun(x, y), k = homeGlow(x, y, 0) + sun;
  for (const rug of look.rugs) if (Math.abs(x - rug[0]) < rug[2] && Math.abs(y - rug[1]) < rug[3] && homeRug(i, rug, x, y, L, fp, k)) return true;
  return look.floor(i, x, y, L, fp, k);
}
function homeLookCeil(i, x, y) {
  const h = room.def.height, fp = Math.abs(ZB[i]) / projX; // (the ceiling's further off than it looks: near enough)
  HOME_LOOKS[room.kind].ceil(i, x, y, (homeGlow(x, y, h) * .7) - 1.4 + 1.4 * room.def.light / (room.homeBaseLight || room.def.light), fp);
}

// ---- things on the walls. At x, y on a wall whose face looks out from `face`; u runs to the right as you look at it
const LOOK_FACES = { north: [1, 0], south: [-1, 0], west: [0, -1], east: [0, 1] };
function lookHang(x, y, face, reach, draw) {
  const [c, s] = LOOK_FACES[face];
  return { ...ROOM_MODEL(x, y, (vx, vy) => draw((u, v, hl, hw, z0, z1, shade) => drawBox(boxAt(vx + c * u - s * v, vy + s * u + c * v, c, s, hl, hw, z0, z1), shade))), radius: reach, homeHung: true };
}
const LOOK_PICTURES = { // each drawn from -1, -1 to 1, 1: the colour, and how bright
  sunset: (a, b) => Math.hypot(a - .2, b * .8 - .1) < .3 ? [YEL, 12] : b < -.25 ? [BLUE, fract(b * 5) < .3 && Math.abs(a - .2) < .5 ? 6 : 3] : b < .1 ? [ORANGE, 8] : b < .5 ? [RED, 5] : [MAG, 3],
  peaks: (a, b) => { const near = -.35 + .5 * (1 - Math.abs(a + .35) * 1.6), far = -.1 + .75 * (1 - Math.abs(a - .3) * 1.5); return b < near ? [GREEN, 2.4] : b < far ? b > .35 ? [WHITE, 11] : [BLUE, 4] : [CYAN, 6 - b]; },
  abstract: (a, b) => a < -.3 ? b > .1 ? [RED, 5] : [STONE, 9] : Math.hypot(a - .3, b) < .5 ? [YEL, 9] : b < -.55 ? [GRAY, 1.5] : a > .75 ? [BLUE, 4] : [STONE, 9],
  bloom: (a, b) => { for (const [x, y, col] of [[-.35, .35, RED], [.05, .6, MAG], [.4, .25, ORANGE]]) { const e = Math.hypot(a - x, (b - y) * 1.1); if (e < .1) return [YEL, 10]; if (e < .27) return [col, 6.5]; if (b < y && b > -.4 && Math.abs(a - x * (b + .9) / (y + .9)) < .05) return [GREEN, 4]; } return b < -.3 && Math.abs(a) < .32 - (b + .9) * .1 ? [WET, 5] : [STONE, 8]; },
  waves: (a, b) => { const w = b + .12 * Math.sin(a * 6); return w > .3 ? a > .3 && a < .75 && b < .45 + (.75 - a) * .9 && b > .32 ? [WHITE, 12] : [CYAN, 7] : fract(w * 3.4) < .22 ? [WHITE, 10] : [BLUE, 3.6 + w]; },
  portrait: (a, b) => { const e = Math.hypot(a * 1.5, (b - .25) * 1.15); return e < .4 ? b > .45 || Math.abs(a) > .22 ? [BRICK, 2] : [SKIN, 7] : b < -.12 && Math.abs(a) < .65 + b * -.2 ? Math.abs(a) < .12 && b > -.5 ? [STONE, 8] : [BLUE, 2] : [BRICK, 3 - b]; },
  skyline: (a, b) => { const n = Math.floor((a + 1) * 4.5), top = -.35 + hash(n, 3, 19) * .85; return b < top ? hash(Math.floor((a + 1) * 18), Math.floor((b + 1) * 14), 7) > .72 ? [YEL, 11] : [GRAY, 1] : b > .5 && Math.hypot(a - .55, b - .7) < .14 ? [STONE, 12] : [BLUE, 3 + b]; },
};
function LOOK_PICTURE(x, y, face, hl, hh, z, kind, frame = [BRICK, 3]) {
  const paint = LOOK_PICTURES[kind];
  return { ...lookHang(x, y, face, hl + .1, part => part(0, .03, hl, .03, z - hh, z + hh, (i, t, L) => {
    const eu = hl - Math.abs(HIT.u), ez = hh - Math.abs(HIT.w - z), rim = Math.max(.045, t / projX * .7);
    if (HIT.face !== 3 || Math.min(eu, ez) < rim) return solidCell(i, frame[0], frame[1] + L * .3);
    const [col, k] = paint(HIT.u / hl, (HIT.w - z) / hh); return solidCell(i, col, k * (.62 + L * .035));
  })), hung: [x, y, hl, z - hh, z + hh, face] };
}
function LOOK_MIRROR(x, y, face, hl, hh, z) {
  return { ...lookHang(x, y, face, hl + .1, part => part(0, .035, hl, .035, z - hh, z + hh, (i, t, L) => {
    const a = HIT.u / hl, b = (HIT.w - z) / hh, over = b > .2 && Math.hypot(a, (b - .2) / .8) > 1;
    if (HIT.face !== 3 || Math.min(hl - Math.abs(HIT.u), hh - Math.abs(HIT.w - z)) < .06 || over) return solidCell(i, YEL, 4 + L * .3);
    return solidCell(i, WET, 5 + L * .2 + (Math.abs(a * .8 - b * .7 - .1) < .1 || Math.abs(a * .8 - b * .7 + .2) < .04 ? 3 : 0) + b);
  })), hung: [x, y, hl, z - hh, z + hh, face] };
}
function LOOK_CURTAINS(win, { W, H, grid }, [col, k, stripe], long) {
  const face = win.face, x = face === 'west' ? 1 : face === 'east' ? W - 1 : win.center, y = face === 'north' ? 1 : face === 'south' ? H - 1 : win.center, top = (win.top ?? 2.95) + .12, bottom = long ? .1 : (win.bottom ?? .85) - .18;
  const cloth = (i, t, L) => solidCell(i, stripe && fract(HIT.w / .4) < .3 ? stripe : col, k + L * .24 + Math.sin(HIT.u * 46) * .9 - (top - HIT.w) * .2);
  const [c, s] = LOOK_FACES[face], tuck = side => grid[Math.floor(y + s * side * (win.half + .2) + c * .5)]?.[Math.floor(x + c * side * (win.half + .2) - s * .5)] === '.' ? .02 : .27; // (in a corner, clear of the next wall)
  return lookHang(x, y, face, win.half + .4, part => {
    for (const side of [-1, 1]) part(side * (win.half - tuck(side)), .19, .2, .03, bottom, top, cloth);
    part(0, .19, win.half + .32, .014, top, top + .03, bareBox(YEL, 4));
  });
}

// ---- and the rest
const lookLamp = (vx, vy, u, v, z, col = WET) => { // a table lamp
  const on = homeLit().small;
  bareTurned(vx, vy, u, v, z, [[0, 0], [0, .07], [.06, .09], [.17, .05], [.22, .02], [.25, .018], [.25, 0]], bareRound(col, 4));
  bareTurned(vx, vy, u, v, z + .2, [[0, .1], [0, .16], [.23, .1], [.23, .05], [0, .1]], (i, t, L) => solidCell(i, on ? WARM : STONE, on ? 13 : 5 + L * .3 * coveLight(HIT.nx, HIT.ny, HIT.nz)));
};
const lookVase = (vx, vy, u, v, z, col, flower) => {
  bareTurned(vx, vy, u, v, z, [[0, 0], [0, .05], [.1, .085], [.2, .045], [.25, .055], [.25, 0]], bareRound(col, 4));
  for (const [a, b, h] of [[.07, .03, .5], [-.08, .02, .46], [.01, -.05, .56]]) { bareRod(vx, vy, [u, v, z + .22], [u + a, v + b, z + h], .009, bareRound(GREEN, 4)); bareTurned(vx, vy, u + a, v + b, z + h - .02, [[0, 0], [.02, .05], [.07, .045], [.09, 0]], bareRound(flower, 6)); }
};
const LOOK_NIGHTSTAND = (x, y) => ({ ...ROOM_MODEL(x, y, (vx, vy) => {
  for (const u of [-.15, .15]) for (const v of [-.15, .15]) bareBlock(vx, vy, u, v, .02, .02, 0, .3, bareBox(BRICK, 2.4));
  bareBlock(vx, vy, 0, 0, .19, .19, .28, .52, (i, t, L) => solidCell(i, BRICK, (3 + L * .3) * shadeFace(HIT.face)));
  lookLamp(vx, vy, 0, 0, .52);
}), box: boxAt(x, y, 1, 0, .2, .2, 0, .9), radius: .4 });
const LOOK_TOP = (x, y, z, draw) => ({ ...ROOM_MODEL(x, y, (vx, vy) => draw(vx, vy, z)), radius: 1.2 }); // (what's standing on something)
const LOOK_BEAM = (x, y, hl, h, col, k) => ({ ...ROOM_MODEL(x, y, (vx, vy) => bareBlock(vx, vy, 0, 0, hl, .1, h - .24, h, (i, t, L) => solidCell(i, col, (k + homeGlow(HIT.u + x, y, h - .3) * .5) * (HIT.face === 6 ? .8 : 1)))), radius: hl });
function LOOK_FIREPLACE(x, y) { // marble, against the north wall
  const marble = (i, t, L) => solidCell(i, STONE, (6 + L * .32 + (noise(HIT.u * 5, HIT.w * 5 + HIT.v, 12) > .68 ? -1.2 : 0)) * shadeFace(HIT.face));
  return { ...ROOM_MODEL(x, y, (vx, vy) => {
    const lit = homeFireLit();
    bareBlock(vx, vy, 0, .06, .68, .04, 0, .98, (i, t, L) => { // the firebox: soot, and what's burning
      const w = HIT.w, a = Math.abs(HIT.u); if (HIT.face !== 3) return solidCell(i, GRAY, .7);
      const flame = .22 + .34 * (1 - (a / .5) ** 2) * (.7 + .3 * Math.sin(T * 8 + HIT.u * 9) * Math.sin(T * 5.3 + HIT.u * 21));
      if (w < .13 && a < .46) return solidCell(i, lit ? ORANGE : BRICK, lit ? 7 + Math.sin(T * 3 + HIT.u * 30) * 2 : 1.6); // the logs
      if (lit && a < .46 && w < flame) return solidCell(i, w < flame * .55 ? YEL : ORANGE, w < flame * .55 ? 13 : 9);
      return solidCell(i, lit ? BRICK : GRAY, lit ? 2 : .8);
    });
    for (const e of [-1, 1]) { bareBlock(vx, vy, e * .82, .15, .16, .15, 0, 1.12, marble); bareBlock(vx, vy, e * .82, .17, .19, .17, 0, .12, marble); }
    bareBlock(vx, vy, 0, .15, .67, .15, .84, 1.12, marble); bareBlock(vx, vy, 0, .19, 1.12, .19, 1.12, 1.19, marble);
    bareBlock(vx, vy, 0, .42, .95, .16, 0, .03, bareBox(GRAY, 2)); // the hearth
    lookVase(vx, vy, .82, .19, 1.19, GREEN, RED); bareTurned(vx, vy, -.8, .19, 1.19, [[0, 0], [0, .09], [.03, .09], [.05, .03], [.22, .03], [.24, .06], [.26, 0]], bareRound(YEL, 5));
    bareBlock(vx, vy, 0, .17, .13, .06, 1.19, 1.42, (i, t, L) => HIT.face === 3 && Math.hypot(HIT.u, HIT.w - 1.32) < .075 ? solidCell(i, WHITE, 11) : solidCell(i, BRICK, 3 + L * .3)); // a clock
  }), box: boxAt(x, y + .29, 1, 0, 1.12, .29, 0, 1.45), radius: 1.5 };
}
function LOOK_STOVE(x, y, ceiling) { // Fern's: iron, with a window in its door, a pipe, and logs in beside it
  return { ...ROOM_MODEL(x, y, (vx, vy) => {
    const lit = homeFireLit(), iron = (i, t, L) => solidCell(i, GRAY, (1.5 + L * .22) * shadeFace(HIT.face));
    bareBlock(vx, vy, .3, 0, .95, .42, 0, .05, bareBox(STONE, 3.4)); // the slab it's on
    for (const u of [-.26, .26]) for (const v of [-.2, .2]) bareBlock(vx, vy, u, v, .03, .03, .05, .22, iron);
    bareBlock(vx, vy, 0, 0, .34, .27, .2, .86, (i, t, L) => {
      if (HIT.face === 3 && Math.abs(HIT.u) < .23 && HIT.w > .36 && HIT.w < .72) return lit ? solidCell(i, HIT.w < .5 + .12 * Math.sin(T * 7 + HIT.u * 17) ? YEL : ORANGE, 9 + Math.sin(T * 9 + HIT.u * 20)) : solidCell(i, GRAY, .5);
      return iron(i, t, L);
    });
    bareBlock(vx, vy, 0, 0, .38, .3, .86, .9, iron); bareRod(vx, vy, [0, -.08, .9], [0, -.08, ceiling], .07, bareRound(GRAY, 1.6));
    for (const [u, z] of [[.68, .14], [.88, .14], [1.08, .14], [.78, .31], [.98, .31], [.88, .48]]) { bareRod(vx, vy, [u, -.26, z], [u, .26, z], .09, (i, t, L) => solidCell(i, BRICK, 2.6 + L * .3 * coveLight(HIT.nx, HIT.ny, HIT.nz))); bareBlock(vx, vy, u, .27, .07, .01, z - .07, z + .07, bareBox(SKIN, 5)); }
  }), box: boxAt(x + .3, y, 1, 0, .95, .42, 0, .95), radius: 1.6 };
}
const LOOK_DESK = (x, y) => LOOK_TOP(x, y, .78, (vx, vy, z) => { // a laptop, a lamp, a mug and some post
  lookLamp(vx, vy, .55, -.12, z, ORANGE);
  bareBlock(vx, vy, -.08, .06, .17, .12, z, z + .015, bareBox(GRAY, 4));
  bareBlock(vx, vy, -.08, -.07, .17, .01, z, z + .22, (i, t, L) => HIT.face === 3 && Math.abs(HIT.u) < .15 && HIT.w > z + .03 && HIT.w < z + .2 ? solidCell(i, CYAN, 6) : solidCell(i, GRAY, 4));
  bareTurned(vx, vy, -.42, .08, z, [[0, 0], [0, .042], [.095, .045], [.095, .036], [.03, .032], [.03, 0]], bareRound(RED, 5));
  bareBlock(vx, vy, -.6, -.1, .1, .14, z, z + .03, bareBox(STONE, 8));
});
const HOME_LOOK_PROPS = {
  home: () => [
    LOOK_NIGHTSTAND(1.38, 1.3), ...tableBox(7.4, 1.52, .85, .36), LOOK_DESK(7.4, 1.52), ...homeChair(7.3, 2.45, 0, -1, WET),
    HOME_PALM(8.5, 3.55, 1.5), RENTED_KITCHEN(12.64, 7.3, .62, 3, .18), RENTED_HOOKS(8.75, 14),
    LOOK_PICTURE(3, 14, 'south', .75, .5, 1.75, 'peaks'), LOOK_PICTURE(11.2, 14, 'south', .55, .7, 1.75, 'bloom', [STONE, 5]), LOOK_PICTURE(13, 10.4, 'east', 1, .6, 1.75, 'abstract', [GRAY, 1.4]), LOOK_PICTURE(1, 10.6, 'west', .6, .6, 1.75, 'sunset'),
  ],
  loft: r => [
    LOOK_NIGHTSTAND(1.4, 2.35), LOOK_NIGHTSTAND(1.4, 4.95), RENTED_KITCHEN(18.64, 16.2, 1.66, 3.6, .18),
    ...[9.4, 13.2, 16.7].map(y => LOOK_BEAM(10, y, 9, 3.6, BRICK, 2)), LOOK_BEAM(5, 5.6, 4, 3.6, BRICK, 2),
    { ...ROOM_MODEL(10, 20.4, (vx, vy) => { // the duct
      bareRod(vx, vy, [-9, 0, 3.22], [9, 0, 3.22], .2, (i, t, L) => solidCell(i, GRAY, 3 + L * .24 * coveLight(HIT.nx, HIT.ny, HIT.nz)));
      for (const u of [-7, -3.5, 0, 3.5, 7]) { bareRod(vx, vy, [u - .04, 0, 3.22], [u + .04, 0, 3.22], .23, bareRound(GRAY, 4)); bareBlock(vx, vy, u, 0, .01, .01, 3.4, 3.6, bareBox(GRAY, 2)); }
    }), radius: 9.5 },
    FURNITURE_STORAGE(9.6, 8.27, 1.05, .24, .82), LOOK_TOP(9.6, 8.27, .82, (vx, vy, z) => { lookLamp(vx, vy, .7, 0, z, GRAY); lookVase(vx, vy, -.7, 0, z, ORANGE, YEL); bareBlock(vx, vy, -.1, 0, .16, .11, z, z + .09, bareBox(BLUE, 4)); }),
    LOOK_PICTURE(9.6, 8, 'north', 1.05, .6, 2, 'abstract', [GRAY, 1.4]), LOOK_PICTURE(16.6, 8, 'north', .55, .7, 1.8, 'portrait'),
    LOOK_PICTURE(5, 21, 'south', 1.1, .65, 1.75, 'skyline', [GRAY, 1.4]), LOOK_PICTURE(15.4, 21, 'south', .6, .75, 1.75, 'bloom', [STONE, 5]), LOOK_PICTURE(19, 11.2, 'east', 1, .6, 1.75, 'sunset', [GRAY, 1.4]), LOOK_PICTURE(9, 4.2, 'east', .7, .5, 1.75, 'peaks'),
    HOME_PALM(18.4, 9, 1.8), HOME_PALM(1.6, 14.3, 1.7), RENTED_HOOKS(13.5, 21),
  ],
  bellehome: () => [
    LOOK_NIGHTSTAND(1.4, 2.35), LOOK_NIGHTSTAND(1.4, 4.95), LOOK_FIREPLACE(9.5, 9), LOOK_MIRROR(9.5, 9, 'north', .8, .62, 2.2),
    LOOK_PICTURE(16.8, 9, 'north', .5, .65, 1.95, 'portrait', [YEL, 4]), LOOK_PICTURE(19, 9.7, 'east', .55, .45, 1.95, 'waves', [YEL, 4]), LOOK_PICTURE(19, 16.6, 'east', .9, .6, 1.95, 'peaks', [YEL, 4]),
    LOOK_PICTURE(4, 25, 'south', 1.1, .65, 1.95, 'sunset', [YEL, 4]), LOOK_PICTURE(15.4, 25, 'south', .55, .7, 1.95, 'bloom', [YEL, 4]), LOOK_PICTURE(1, 18.4, 'west', .9, .6, 1.95, 'waves', [YEL, 4]), LOOK_PICTURE(9, 4.4, 'east', .5, .65, 1.95, 'portrait', [YEL, 4]),
    FURNITURE_STORAGE(11.9, 24.7, .85, .22, .84, Math.PI), LOOK_TOP(11.9, 24.7, .84, (vx, vy, z) => { lookLamp(vx, vy, -.55, 0, z, YEL); lookVase(vx, vy, .45, 0, z, BLUE, MAG); }), LOOK_MIRROR(11.9, 25, 'south', .5, .6, 1.85),
    HOME_PALM(18.3, 15.3, 1.9), HOME_PALM(7.9, 9.7, 1.5),
  ],
  islandhome: r => [
    LOOK_NIGHTSTAND(2.35, 1.38), LOOK_NIGHTSTAND(5.85, 1.38), LOOK_STOVE(8.3, 11.5, 3.4), RENTED_HOOKS(9.4, 23),
    ...[13.6, 17.6, 20.6].map(y => LOOK_BEAM(7, y, 6, 3.4, BRICK, 2.4)), ...[13.6, 18.6].map(y => LOOK_BEAM(18.5, y, 4.5, 3.4, BRICK, 2.4)), LOOK_BEAM(5, 6.6, 4, 3.4, BRICK, 2.4), LOOK_BEAM(14, 7.8, 4, 3.4, BRICK, 2.4),
    LOOK_PICTURE(4.1, 1, 'north', .9, .5, 2.1, 'waves'), LOOK_PICTURE(3, 11, 'north', .7, .45, 2.2, 'sunset'), LOOK_PICTURE(10, 5.8, 'west', .8, .55, 1.8, 'waves'), LOOK_PICTURE(18.2, 11, 'north', 1, .6, 1.8, 'peaks'), LOOK_PICTURE(13, 13.8, 'east', .7, .5, 1.8, 'bloom'),
  ],
};
// the look's own things in a home, less whatever would be in the way of what you've put there yourself
function homeLookProps(r) {
  const look = HOME_LOOKS[r.kind], list = [...(look.curtain ? r.def.windows.map(w => LOOK_CURTAINS(w, r, look.curtain, r.kind === 'bellehome')) : []), ...HOME_LOOK_PROPS[r.kind](r)], home = homeRecord(r);
  if (!home) return list;
  const yours = [...homeFurnishings(home).parts.filter(p => !HOME_FURNITURE[p.id].rug).map(furnishingBox), ...workshopProps(r).map(p => p.box).filter(Boolean)];
  if (!yours.length) return list;
  const hits = b => yours.some(q => q.z0 < b.z1 && q.z1 > b.z0 && furnishingOverlap(b, q)), gone = list.filter(p => { if (p.box) return !p.walk && hits(p.box); if (!p.hung) return false; const [x, y, hl, z0, z1, face] = p.hung, [c, s] = LOOK_FACES[face]; return hits({ x, y, c, s, hl, hw: .12, z0, z1 }); });
  return list.filter(p => !gone.some(q => q === p || q.box && !p.box && !p.hung && !p.homeHung && Math.hypot(p.x - q.x, p.y - q.y) < .02)); // (and what was standing on it)
}
for (const kind of Object.keys(HOME_LOOKS)) { const def = ROOM_DEFS[kind], props = def.props; def.props = r => [...props(r), ...homeLookProps(r)]; }
// The studio's kitchen and bathroom have moved to its far wall since some people furnished theirs: what's now standing in
// a wall or in the cooker goes to the closet
function homeLookSettle() {
  const home = mode === 'room' && room.kind === 'home' && !room.guestHome && homeRecord(room); if (!home) return;
  const F = homeFurnishings(home), fitted = room.props.filter(p => p.furnishingKey == null && p.box && !p.walk && p.x > 9 && p.y < 9), stuck = F.parts.filter(p => p.y < 9 && !HOME_FURNITURE[p.id].rug && furnishingFit(p, room.grid, fitted));
  if (!stuck.length || closet.length + stuck.length > HOME_STORE_SIZE) return;
  F.parts = F.parts.filter(p => !stuck.includes(p));
  for (const p of stuck) closet.push({ id: p.id, furnishing: { on: p.on, track: p.track, photo: p.photo } });
  refreshFurnishedRoom(); saveGame(); say('The kitchen\'s been moved. What was in the way is in your closet.', 5);
}
