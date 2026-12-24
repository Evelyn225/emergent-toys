// ===== the airport terminal, inside (world.js has the building and its doors; you go in and out by them with E). A
// long hall, the landside along the near wall where the main doors are: check-in desks with their baggage belt behind
// on the left, the café on the right, the restrooms in the corner; the departures board hung over the middle; security
// across the hall, through the arches; then the gates, rows of seats looking out through the glass at the planes
// (whichever are really parked at the gates out there), a door out to the apron between each two gates.
// The hall's x runs the other way to the world's (you face the planes, south, coming in), so gate 1 is on the right.
const TERMINAL_GATE_X = [27, 16, 5], TERMINAL_ROOM_DOOR_X = [16, 23, 9]; // (by gate; by door, as TERMINAL_DOORS)
const TERMINAL_GRID = ['########DD############DD########', ...Array.from({ length: 8 }, () => '#' + '.'.repeat(30) + '#'),
  '#' + '.'.repeat(27) + 'WWW#', '#' + '.'.repeat(27) + 'W..#', '#' + '.'.repeat(30) + '#', '#' + '.'.repeat(27) + 'W..#', '###############DD###############'];

// in by one of the building's doors: the main doors into check-in, the airside ones in by the gates
function enterTerminal(d) {
  enterRoom('terminal', { word: 'ASCII CITY', neon: BLUE, ret: [px, py, a], line: '' }, d ? [TERMINAL_ROOM_DOOR_X[d], 1.8, Math.PI / 2] : [16, 12.2, -Math.PI / 2]);
}
// and out: by the door you walk into, the main doors or the nearer airside one
function leaveTerminal() {
  const d = py < room.H / 2 ? (px > room.W / 2 ? 1 : 2) : 0, o = TERMINAL_DOORS[d];
  px = worldCoord(TERMINAL.x + o.u); py = worldCoord(TERMINAL.y + (o.land ? -1 : 1) * (TERMINAL.hw + 0.22)); a = o.land ? -Math.PI / 2 : Math.PI / 2;
}

// ---- out of the windows. The gates' side: the airliners parked at them, nose in, a jet bridge out to each; the apron,
// the taxiway, the grass and the runway, the sea beyond. Real distances (metres), though the gates are closer together
// in here than out there, so each plane's a regional jet, stubby enough not to clip its neighbours
const TV_PLANE = gx => [ // { b: box, kind }
  { b: boxAt(gx, -10.5, 0, 1, 7.5, 1.5, 0.9, 3.9), kind: 'body' }, { b: boxAt(gx, -11.5, 1, 0, 5.2, 1.6, 1.7, 2), kind: 'wing' },
  ...[-3.2, 3.2].map(e => ({ b: boxAt(gx + e, -10, 0, 1, 1.2, 0.7, 0.8, 1.9), kind: 'engine' })),
  { b: boxAt(gx, -16.8, 0, 1, 1.4, 0.15, 3.9, 8), kind: 'fin' }, { b: boxAt(gx, -17, 1, 0, 3.2, 0.8, 3.9, 4.15), kind: 'wing' }];
// the jet bridge: the rotunda on its post a step out from the wall (clear of the glass), the tunnel angled out from it
// to the plane's front door, the cab on the end, and the drive leg on its wheels under the far end of the tunnel
const TV_BRIDGE = gx => {
  const rx = gx - 4.4, ry = -1.5, dx = gx - 2.2, dy = -4.6, len = Math.hypot(dx - rx, dy - ry), c = (dx - rx) / len, s = (dy - ry) / len;
  const lx = rx + (dx - rx) * 0.72, ly = ry + (dy - ry) * 0.72;
  return [
    { b: boxAt(rx, ry, 1, 0, 1, 1, 2.2, 4.6), kind: 'bridge' }, { b: boxAt(rx, ry, 1, 0, 0.32, 0.32, 0, 2.2), kind: 'leg' },
    { b: boxAt((rx + dx) / 2, (ry + dy) / 2, c, s, len / 2, 0.8, 2.45, 4.35), kind: 'bridge' },
    { b: boxAt(dx, dy, 1, 0, 0.75, 1.05, 2.3, 4.5), kind: 'bridge' },
    { b: boxAt(lx, ly, c, s, 0.18, 0.5, 0.5, 2.45), kind: 'leg' }, { b: boxAt(lx, ly, -s, c, 0.8, 0.3, 0, 0.55), kind: 'wheels' }];
};
function terminalOutside() {
  const out = [];
  TERMINAL_GATE_X.forEach((gx, k) => {
    out.push(...TV_BRIDGE(gx));
    if (aircraft.some(c => c.type === 'airliner' && c.gate === k && c.state === 'parked')) out.push(...TV_PLANE(gx));
  });
  return out;
}
function terminalView(i, x, z) {
  const rx = x - px, ry = -py, rz = z - eye;
  if (ry >= -0.01) return set(i, ' ', 0);
  const f = terminalView.frame === T ? terminalView : Object.assign(terminalView, { frame: T, out: terminalOutside() });
  const lit = Math.max(night, overcast * 0.6), sun = 2 + day * 7, flood = lit * 6;
  let best = Infinity, hit = null, hf = 0, hu = 0, hv = 0, hw = 0;
  for (const o of f.out) {
    const t = rayBox(px, py, eye, rx, ry, rz, o.b);
    if (t > 1 && t < best) { best = t; hit = o; hf = HIT.face; hu = HIT.u; hv = HIT.v; hw = HIT.w; }
  }
  const tg = rz < 0 ? -eye / rz : Infinity;
  if (hit && best < tg) {
    const k = shadeFace(hf), L = Math.max(sun, flood) * k;
    if (hit.kind === 'bridge') { // ribbed steel, a strip of windows along it (lit inside after dark), pale on top, dark under
      if (hf === 6) { BG[i] = C(GRAY, 0.5 + L * 0.08); return set(i, ' ', 0); }
      if (hf === 5) { BG[i] = C(WHITE, 1 + L * 0.2); return set(i, ' ', 0); }
      const along = hf <= 2 ? hv : hu, win = hw > 3.25 && hw < 3.75 && Math.abs(fract(along * 0.9) - 0.5) < 0.32;
      if (win) { BG[i] = lit > 0.35 ? C(WARM, 2 + lit * 4) : C(CYAN, 1 + day * 2); return set(i, ' ', 0); }
      return solidCell(i, WHITE, 0.9 + L * 0.22 - (Math.abs(hw - 3.2) < 0.05 || Math.abs(hw - 3.8) < 0.05 || best < 14 && fract(along * 2.5) < 0.12 ? .8 : 0));
    }
    if (hit.kind === 'leg') { return solidCell(i, GRAY, 0.8 + L * 0.15 + (fract(hw * 2) < 0.15 ? 1 : 0)); }
    if (hit.kind === 'wheels') { return solidCell(i, GRAY, Math.hypot(fract(hu / .8) * .8 - .4, hw - .27) < .1 ? 3 : 0.4 + L * 0.06); }
    if (hit.kind === 'body') { // white, the airline's blue cheat line, a row of windows, the flight deck's windows on the nose
      if (hf === 1 && hw > 2.8 && hw < 3.4 && Math.abs(hv) < 1) { return solidCell(i, GRAY, Math.abs(hv) < 0.06 ? 3 : 0.6); }
      if (Math.abs(hw - 2.3) < 0.2) { BG[i] = C(BLUE, 2 + L * 0.2); return set(i, ' ', 0); }
      return Math.abs(hw - 2.9) < 0.15 && fract(hu * 1.2) < 0.4 ? solidCell(i, lit > 0.4 ? WARM : GRAY, lit > 0.4 ? 11 : 2) : solidCell(i, WHITE, 1.4 + L * 0.3);
    }
    if (hit.kind === 'fin') { BG[i] = C(hw > 6 ? BLUE : WHITE, 1.4 + L * 0.3); return set(i, ' ', 0); }
    if (hit.kind === 'engine') { return solidCell(i, GRAY, hf <= 2 && Math.hypot(hv, hw - 1.35) < .42 ? .5 : 1.2 + L * 0.25); }
    BG[i] = C(WHITE, 1.2 + L * 0.25); return set(i, ' ', 0); // a wing, a tailplane
  }
  if (tg < Infinity) { // the ground, out to wherever the ray comes down
    const gx = px + rx * tg, d = -(py + ry * tg); // (metres out from the glass)
    if (d > 130) { // the sea
      return solidCell(i, BLUE, 0.6 + day * 3 + (noise(gx * 0.05 + T * 0.1, d * 0.05, 93) > 0.6 ? 1 : 0));
    }
    if (d > 80 && d < 95) { return Math.abs(d - 87.5) < 0.9 && fract(gx / 12) < 0.5 ? solidCell(i, WHITE, 2 + day * 5) : solidCell(i, GRAY, 0.5 + day * 1.4); } // the runway
    if (d > 44 && d < 52) { return Math.abs(d - 48) < 0.4 ? solidCell(i, YEL, 2 + day * 5) : solidCell(i, GRAY, 0.6 + day * 1.6); } // the taxiway
    if (d > 52) { return solidCell(i, GREEN, 0.5 + day * 2 + (noise(gx * .3, d * .2, 94) > .55 ? .8 : 0)); } // grass
    const lead = TERMINAL_GATE_X.some(g => Math.abs(gx - g) < 0.12) && d < 30; // the apron: concrete, a yellow line in to each gate
    if (lead) return solidCell(i, YEL, 3 + day * 5 + flood * .5);
    return solidCell(i, GRAY, 1 + day * 2.6 + flood * 0.35 - Math.max(coveGroove(gx, 7.5, .15, tg / projX), coveGroove(d, 7.5, .15, tg / projX * Math.max(1, tg / 5))));
  }
  const el = rz / Math.hypot(rx, ry); // the sky: dusk low down, stars at night
  return night > 0.6 && hash(Math.floor(Math.atan2(rx, -ry) * 90), Math.floor(el * 90), 95) > 0.985 ? solidCell(i, WHITE, 7) : solidCell(i, BLUE, 0.4 + day * 6 - el * day * 2);
}
// the landside: the road out front, the bay, the city across it, lit up after dark
function terminalLandView(i, x, z) {
  const H = room.H, rx = x - px, ry = H - 1 - py, rz = z - eye;
  if (ry <= 0.01) return set(i, ' ', 0);
  if (rz < 0) {
    const tg = -eye / rz, d = py + ry * tg - (H - 1), gx = px + rx * tg;
    if (d < 4) { return solidCell(i, STONE, 1 + day * 3 - coveGroove(gx, 1.5, .05, tg / projX)); } // the pavement
    if (d < 20) { return Math.abs(d - 12) < 0.2 && fract(gx / 4) < 0.5 ? solidCell(i, YEL, 2 + day * 5) : solidCell(i, GRAY, 0.5 + day * 1.6); } // the road
    return solidCell(i, BLUE, 0.6 + day * 3 + (noise(gx * 0.05, d * 0.05 + T * 0.05, 96) > 0.62 ? 1 : 0)); // the bay
  }
  const el = rz / Math.hypot(rx, ry), az = Math.atan2(rx, ry), col = Math.floor(az * 60), sky = 0.015 + 0.06 * hash(col, 3, 97) ** 2;
  if (el < sky) { // the skyline across the water, its windows lit at night
    const on = night > 0.3 && hash(col, Math.floor(el * 400), 98) > 0.7;
    return on ? solidCell(i, WARM, 7) : solidCell(i, GRAY, 0.5 + day * 1.8);
  }
  BG[i] = C(BLUE, 0.4 + day * 6); return set(i, ' ', 0);
}

// ---- its walls: the planes' side glass from the floor nearly to the ceiling, between steel mullions; the landside
// glass over the desks and the café; adverts on the end walls; the restrooms' sign
function terminalWall(i, u, uStep, z, d, mx, my, L) {
  const H = room.H, c = roomAt(mx, my);
  if (c === 'W') return mx === 28 && my === 12 && wallText(i, u, uStep, z, d, 'RESTROOMS', 12.5, 2.2, 0.12, 0.16, C(WHITE, 14), C(BLUE, 2.5));
  if (my === 0) { // the gates' glass
    if (z > 4.4 || z < 0.3) return solidCell(i, GRAY, 1.8 + L * .15 + (Math.abs(z - .27) < .03 || Math.abs(z - 4.43) < .03 ? 1.5 : 0));
    if (fract(u / 2) < 0.03 || Math.abs(z - 2.7) < 0.04) return solidCell(i, GRAY, fract(u / 2) < .012 ? 5 : 3); // (its lit edge)
    return terminalView(i, u, z), true;
  }
  if (my === H - 1) { // the landside: glass above the desks and the café, a wall below
    if (z < 1.6 || z > 4) return solidCell(i, STONE, 2.6 + L * .25 - coveGroove(Math.abs(u), 1.5, .03, Math.max(uStep, d / projY)) + (z > 4 && z < 4.08 || z < 1.6 && z > 1.54 ? 1 : 0));
    if (fract(Math.abs(u) / 2) < 0.03) return solidCell(i, GRAY, 3);
    return terminalLandView(i, Math.abs(u), z), true;
  }
  if ((mx === 0 || mx === room.W - 1) && z > 1.2 && z < 3.6) { // an advert lit up on each end
    const end = mx === 0, word = end ? 'FLY AIR 9' : 'WELCOME', mid = end ? -6.5 : 6.5;
    BG[i] = C(end ? BLUE : MAG, 4);
    return wallText(i, u, uStep, z, d, word, mid, 2.4, 0.38, 0.6, C(WHITE, 15), C(end ? BLUE : MAG, 4)) || (set(i, ' ', 0), true);
  }
  { const fp = Math.max(uStep, d / projY); return solidCell(i, STONE, 2.6 + L * .25 - Math.max(coveGroove(z, 1.25, .03, fp), coveGroove(Math.abs(u), 1.5, .03, fp))); } // stone panels
}
// the floor: polished terrazzo, carpet at the gates, a mat inside each door
ROOM_FLOORS.terrazzo = (i, f, wx, wy, r, x, L) => {
  const mat = TERMINAL_ROOM_DOOR_X.some((dx, k) => Math.abs(wx - dx) < 1.2 && (k ? wy < 2.2 : wy > room.H - 2.2));
  const carpet = wy < 6.6 && TERMINAL_GATE_X.some(g => Math.abs(wx - g) < 3.6);
  if (mat) return solidCell(i, BRICK, 1.2 + f * 1.8 + (fract(wy / .2) < .4 && f > .45 ? .7 : 0));
  if (carpet) return solidCell(i, BLUE, 1.2 + f * 2 + (f > .5 && hash(Math.floor(wx * 9), Math.floor(wy * 9), 344) > .7 ? .8 : 0));
  const fp = eye * projY / (r - hor + .5) / projX;
  return solidCell(i, STONE, 2 + f * 3.5 - Math.max(coveGroove(wx, 1.5, .03, fp), coveGroove(wy, 1.5, .03, fp)) - (f > .6 && hash(Math.floor(wx * 30), Math.floor(wy * 30), 343) > .9 ? .8 : 0));
};

// ---- what's in it
// the departures board, both faces: departures toward the doors, arrivals toward the gates
const TBOARD = { hl: 3, z0: 2.7, z1: 4.3, row: 0.26, n: 27, status: 17 };
const departuresBoard = (x, y) => ({ x, y, draw: (vx, vy) => {
  for (const e of [-1, 1]) rod(vx + e * TBOARD.hl * 0.85, vy, TBOARD.z1, vx + e * TBOARD.hl * 0.85, vy, room.def.height, 0.02, GRAY, 0.9);
  const lines = { 3: boardLines(true), 4: boardLines(false) };
  drawBox(boxAt(vx, vy, 1, 0, TBOARD.hl, 0.06, TBOARD.z0, TBOARD.z1), (i, t) => {
    const f = HIT.face, row = Math.floor((TBOARD.z1 - 0.04 - HIT.w) / TBOARD.row);
    if (f !== 3 && f !== 4) { BG[i] = C(GRAY, 1.6); return set(i, ' ', 0), true; }
    BG[i] = C(BLACK, 3);
    if (row < 0 || row > 5) return set(i, ' ', 0), true;
    const z0 = TBOARD.z1 - 0.04 - (row + 1) * TBOARD.row, line = row ? lines[f][row - 1] : null;
    if (row && !line) return set(i, ' ', 0), true;
    const ch = faceText(row ? line.text : (f === 3 ? 'DEPARTURES' : 'ARRIVALS').padEnd(TBOARD.n), i, t, vx, vy, TBOARD.hl, z0, TBOARD.row);
    const col = !row ? C(WHITE, 15) : Math.floor(faceQ(HIT.u, TBOARD.hl) * TBOARD.n) >= TBOARD.status ? C(statusCol(line.status), 14) : C(YEL, 14);
    return set(i, ch && ch !== ' ' ? ch : ' ', col), true;
  });
} });
// a walk-through metal detector: two grey posts and a head, a light on top going green (red now and then)
const detector = x => ROOM_MODEL(x, 7.3, (vx, vy) => {
  for (const e of [-0.55, 0.55]) BXD(vx + e, vy, 0.06, 0.3, 0, 2.15, solid(GRAY));
  BXD(vx, vy, 0.62, 0.3, 2.15, 2.4, solid(GRAY, { top: '=' }));
  dot(vx, vy, 2.48, 0.06, (i, t, L) => { const red = fract(T / 7 + x) < 0.08; BG[i] = C(red ? RED : GREEN, 10); return set(i, ' ', 0), true; });
});
const glassScreen = (x0, x1) => BX((x0 + x1) / 2, 7.3, (x1 - x0) / 2, 0.05, 0, 1.1, (i, t, L) => { // the barrier along security: glass panels
  if (HIT.face === 5 || HIT.w > 1.06) { BG[i] = C(GRAY, 3); return set(i, ' ', 0), true; }
  return fract(HIT.u / 1.2) < 0.03 ? solidCell(i, GRAY, 4) : HIT.face <= 2 ? (BG[i] = C(GRAY, 2), set(i, ' ', 0), true) : false; // (see-through)
});
// a row of airport seats along x, facing the windows (-y): steel frame, blue seats, their backs on the +y side
const seatRow = (x, y, hl) => ({ ...ROOM_MODEL(x, y, (vx, vy) => {
  BXD(vx, vy, hl, 0.25, 0.4, 0.48, (i, t, L) => { return solidCell(i, BLUE, (3 + L * .35) * shadeFace(HIT.face) - coveGroove(HIT.u + .275, .55, .06, t / projX) * 2.2); });
  BXD(vx, vy + 0.22, hl, 0.04, 0.48, 0.95, (i, t, L) => { return solidCell(i, BLUE, (2.7 + L * .35) * shadeFace(HIT.face) - coveGroove(HIT.u + .275, .55, .06, t / projX) * 2 + (HIT.w > .9 ? 1 : 0)); });
  BXD(vx, vy, hl * .97, .03, .34, .4, solid(GRAY)); for (const e of [-1, 1]) { BXD(vx + e * hl * .8, vy, .03, .03, .04, .34, solid(GRAY)); BXD(vx + e * hl * .8, vy, .03, .24, 0, .04, solid(GRAY)); } // the beam, on two feet
}, [hl, 0.27, 0.95]), seatRow: { x0: x - hl + 0.28, x1: x + hl - 0.28, y, fx: 0, fy: -1 } }); // (C: sit in one)
const suitcase = (x, y, col) => BX(x, y, 0.2, 0.12, 0, 0.62, (i, t, L) => { return solidCell(i, col, (2.2 + L * 0.35) * shadeFace(HIT.face) - (HIT.face < 5 && fract(HIT.w * 9) < 0.25 ? .8 : 0)); });

ROOM_DEFS.terminal = { grid: TERMINAL_GRID, height: 5, light: 1.15, floor: 'terrazzo', ceil: 'strip', sign: false, wall: terminalWall, keeper: [23.5, 12.2],
  wc: { x0: 29, y0: 10, x1: 31, y1: 13, sign: [28, 10, 10.5] },
  props: r => {
    const desk = solid(BLUE, { panel: 0.5, trim: 1, top: '=' }), counter = solid(BRICK, { panel: 0.6, trim: 1, top: '=' });
    const p = [
      BX(8, 12.72, 6.6, 0.2, 0, 0.45, (i, t, L) => { // the baggage belt behind the desks, running
        if (HIT.face === 5) return solidCell(i, GRAY, fract(HIT.u * 2 - T * 0.6) < 0.12 ? 2.6 : 1.2);
        BG[i] = C(GRAY, (1.8 + L * 0.3) * shadeFace(HIT.face)); return set(i, ' ', 0), true; }),
      BX(23.5, 11.3, 2.2, 0.35, 0, 1.05, counter), { ...standing(23.5, 12.2, WHITE), face: [0, -1] }, // the café, and its barista
      BX(22.4, 11.3, 0.3, 0.22, 1.05, 1.55, (i, t, L) => { const f = HIT.face, w = HIT.w; return f === 4 && w > 1.42 && w < 1.48 && Math.abs(fract(HIT.u * 10) - .5) < .25 ? solidCell(i, RED, 9) : solidCell(i, GRAY, f === 4 && w > 1.12 && w < 1.36 && Math.abs(HIT.u) < .24 ? .7 : (3 + L * 0.45) * shadeFace(f)); }), // the espresso machine
      ...glassCase(24.8, 11.3, 0.6, 0.3, 1.5, caseGoods('pastry', [WARM, BRICK, YEL], false, 7), BRICK),
      aisleSign(23.5, 11.3, 'CAFE  GLYPH', C(WARM, 4), C(BRICK, 15), 0.75),
      departuresBoard(16, 9.4), aisleSign(16, 7.3, 'SECURITY', C(GRAY, 4), C(WHITE, 15), 0.6),
      glassScreen(1, 13.35), detector(14), detector(18), glassScreen(18.65, 31),
      BX(16, 7.3, 1.35, 0.35, 0, 0.9, (i, t, L) => { // the X-ray belt between the arches, the tunnel over it
        if (HIT.face === 5) return solidCell(i, GRAY, fract(HIT.u * 3 - T * 0.5) < 0.12 ? 2.6 : 1.2);
        BG[i] = C(GRAY, (1.7 + L * 0.3) * shadeFace(HIT.face)); return set(i, ' ', 0), true; }),
      BX(16, 7.3, 0.6, 0.4, 0.9, 1.6, (i, t, L) => { const f = HIT.face, w = HIT.w; return f <= 2 && w < 1.35 && Math.abs(HIT.v) < .32 ? solidCell(i, GRAY, fract(HIT.v * 12) < .2 ? .3 : 1) : f === 4 && Math.abs(w - 1.45) < .025 ? solidCell(i, BLUE, 5) : solidCell(i, GRAY, (3 + L * 0.35) * shadeFace(f)); }), // rubber flaps at each end
      { ...figProp(12.6, 7.9, figGuardLook(11), { chat: false }), face: [1, 0] }, { ...figProp(19.4, 7.9, figGuardLook(12), { chat: false }), face: [-1, 0] },
      ...toilet(30.2, 12.45, 1, porcelain), washbasin(29.4, 10.3, 0, 1), // the restrooms
    ];
    [3.5, 6.5, 9.5, 12.5].forEach((x, k) => { // check-in: four desks, an agent at each, a sign over it
      p.push(BX(x, 11.4, 1.05, 0.33, 0, 1, desk), { ...standing(x, 12.25, BLUE), face: [0, -1] }, aisleSign(x, 11.4, `CHECK-IN ${k + 1}`, C(BLUE, 3.5), C(WHITE, 15), 0.6));
      if (chance(0.7)) p.push({ ...standing(x - 0.2, 10.35, shirt()), face: [0, 1] }, suitcase(x + 0.35, 10.3, pick([RED, BLUE, GRAY, GREEN])));
    });
    TERMINAL_GATE_X.forEach((g, k) => { // each gate: four rows of seats facing the glass, the podium, its sign; people waiting
      for (const [dx, y] of [[-1.7, 3], [1.7, 3], [-1.7, 4.5], [1.7, 4.5]]) {
        p.push(seatRow(g + dx, y, 1.25));
        for (const s of [-0.825, 0, 0.825]) if (chance(0.3)) p.push({ ...sitting(g + dx + s, y, shirt(), 0.48), face: [0, -1] });
      }
      const pd = g + (k < 2 ? 3 : -3); // (gate 3's on the far side, out of the way of the door)
      p.push(BX(pd, 1.7, 0.5, 0.28, 0, 1.05, desk), { ...standing(pd, 1.15, BLUE), face: [0, 1] }, aisleSign(g, 1.9, `GATE ${k + 1}`, C(BLACK, 4), C(YEL, 15), 0.55));
    });
    for (const [x, y] of [[21, 9], [26, 9]]) p.push(...tableBox(x, y, 0.4, 0.4), STOOL(x - 0.7, y, RED, 0.62), STOOL(x + 0.7, y, RED, 0.62)); // the café's tables
    p.push(...shoppers([[9, 8.4, 0, 1], [20.5, 9.9, 1, 0], [5, 6, 0, -1], [26.5, 6.2, 0, -1], [11, 5.8, -1, 0]], 0.5));
    return p;
  } };
STOCK_ROOM.terminal = ['coffee', 'latte', 'croissant', 'sandwich', 'water'];
