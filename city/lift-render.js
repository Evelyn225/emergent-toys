// ===== lifts, the car and the riding of it (lift.js has the machine). In a lobby with a lift, E calls it: the floor
// it's at shows over the doors, a bell goes, they open on the lit car. Walk in (or E), E again for the buttons,
// and walk out: onto the roof, a landing (landings-render.js), or back into the lobby. Coming down from the roof, the car's there waiting.
// The car's a room of its own that keeps the lobby it belongs to (room.lobby), and you're in it while it goes.
// Three of them: steel (the apartments, the towers, the hotel), the freight lift's cage, the Belle Époque's brass one;
// from the cages you see the shaft go by. In multiplayer the car's your own: nobody else is in it (net-core.js).
// x: half the doors' width; top: their height; show: how high the floor shows once it's called
const LIFT_KINDS = {
  apts: { style: 'steel', half: 0.86, top: 2.18, show: 2.82, wall: [WHITE, 3.6], floor: [GRAY, 2.4], name: 'elevator' },
  hotel: { style: 'steel', half: 0.86, top: 2.18, show: 2.82, wall: [STONE, 3], floor: [BRICK, 2], name: 'elevator' },
  tower: { style: 'steel', half: 0.6, top: 2.2, wall: [STONE, 3], floor: [WHITE, 3], name: 'elevator' },
  freightlobby: { style: 'cage', half: 0.95, top: 2.4, show: 3.2, wall: [BRICK, 2.2], floor: [GRAY, 1.6], name: 'freight lift' },
  bellelobby: { style: 'brass', half: 0.75, top: 2.4, show: 3.05, wall: [YEL, 3.4], floor: [BRICK, 1.6], name: 'lift' },
};
const liftHere = r => r.floorNo || 0; // (the floor this room's doors are on: landings-render.js)
for (const k in LIFT_KINDS) ROOM_DEFS[k].lift = LIFT_KINDS[k];
LOBBY_KINDS.add('lift'); // (no shop bell on the way in)
const LIFT_W = 1, LIFT_D = 2, LIFT_H = 2.5, LIFT_MID = 2; // the car inside: half its width, how deep, how high; its middle, in its own room

// ---- the lobby's car, made the first time it's wanted, somewhere up the building
function lobbyLift(r = room) {
  if (r.liftCar) return r.liftCar;
  const n = r.cell ? liftFloors(map[idx(...buildingMiddle(...r.cell))]) : 6;
  return (r.liftCar = liftNew(n, Math.floor(Math.random() * (n + 1))));
}
// which doors: a tower has three, and it's the ones you're standing at
const liftDoorX = (r, x = px) => r.kind === 'tower' ? TOWER_LIFTS.reduce((b, c) => Math.abs(c - x) < Math.abs(b - x) ? c : b) : r.def.ex;
const liftAt = r => r.liftX ?? liftDoorX(r);
const byLiftDoors = () => Math.abs(px - liftAt(room)) < room.def.lift.half + 0.3 && py < 2.4;

function liftPrompt() {
  const L = room.def.lift, c = room.liftCar;
  if (!c || c.st === 'idle' || c.st === 'closing' && c.dest === c.pos) return `E: call the ${L.name}`;
  if (c.st === 'open' || c.st === 'opening') return byLiftDoors() ? `E: get in` : '';
  return `The ${L.name} is on its way.`;
}
function callLift() {
  const c = lobbyLift();
  if (c.st === 'moving' || c.st === 'closing' && c.dest !== c.pos) return;
  if (c.open > 0.5 && c.pos === liftHere(room) && byLiftDoors()) return enterLift();
  if (c.open > 0) { if (byLiftDoors()) liftSend(c, liftHere(room), true); return; }
  room.liftX = liftDoorX(room);
  liftSend(c, liftHere(room), true);
  if (actx) sfxLift('press');
}
// walking at the open doors takes you in (main.js's move)
const liftWalkIn = (dx_, dy_) => !!room.liftCar && room.liftCar.open > 0.7 && room.liftCar.pos === liftHere(room) && dy_ < -0.3 && py < 1.5 && Math.abs(px + dx_ * 0.3 - liftAt(room)) < room.def.lift.half;

// into the car, turned round to face the doors. From the roof it's there already
function enterLift(fromRoof = false) {
  const lobby = room.floorNo ? room.lobby : room, c = lobbyLift(lobby);
  const chased = !fromRoof && (roomCops.some(p => !p.dead) || !!roomLead); // (or going into another room would lose them: every lift a way out)
  if (fromRoof) { c.pos = c.dest = c.n; c.open = 1; c.st = 'open'; c.t = 0; roofLot = null; roofH = 0; body.z = body.vz = body.peak = 0; }
  enterRoom('lift', { word: lobby.word, neon: lobby.neon, line: '', district: lobby.district, lobby, car: c, chased, walked: T }, [LIFT_MID, 1.9, Math.PI / 2]);
  extraRoll(c); // (extra-floor.js: once in a long while there's another button)
}
// out of it, wherever it is: the roof, a landing or the lobby
function exitLift() {
  const { lobby, car, chased } = room;
  if (!lobby?.def) { room = null; mode = 'walk'; return; } // (a car on its own: only ever a test's)
  if (car.pos === car.n) { room = lobby; return roofFromLobby(chased); }
  const across = px - LIFT_MID;
  if (car.pos) return enterLanding(lobby, car, chased, across);
  room = lobby; mode = 'room'; px = liftAt(lobby) + clamp(across, -lobby.def.lift.half + 0.25, lobby.def.lift.half - 0.25); py = 1.6;
  car.pos = car.dest = 0; car.open = 1; car.st = 'open'; car.t = 0;
  if (chased && wanted.stars && lobby.ret) { wanted.lastX = lobby.ret[0]; wanted.lastY = lobby.ret[1]; } // (they were in here with you)
  transitSync();
}

// E in the car: the buttons (landings-render.js)
function liftUse() {
  if (mode !== 'room' || room.kind !== 'lift') return false;
  const c = room.car;
  if (c.st === 'open' || c.st === 'opening' || c.st === 'idle') { liftTyped = ''; openLiftButtons(); }
  return true;
}
function liftCarPrompt() {
  const c = room.car;
  if (c.st === 'moving') return `${c.dest > c.from ? 'Going up' : 'Going down'}${liftReads(c) === ' ' ? '' : ': ' + liftReads(c)}`;
  if (c.st === 'closing') return '';
  return 'E: choose a floor';
}
// main.js's move: at the doors, from inside. They only let you out open, and not on the step that brought you in
function liftWalkOut() {
  if (room.walked != null) { room.walked = T; return; }
  if (room.car.open > 0.7 && room.car.st !== 'moving') exitLift();
}
// the give in the cable: a small dip as it starts and stops (the view's pitch; not with calm effects on)
const liftSway = c => c.st !== 'moving' ? 0 : liftDir(c) * 0.018 * (Math.exp(-c.t * 5) * Math.sin(c.t * 14) - Math.exp(-(c.len - c.t) * 5) * Math.sin((c.len - c.t) * 14));
function stepLift(dt) {
  if (mode !== 'room' || !room) return;
  const inside = room.kind === 'lift', c = inside ? room.car : room.liftCar;
  if (!c) return;
  if (inside && room.walked != null) { // (still on the walk that brought you in: till you stop, the doors don't let you straight back out)
    if (px !== room.wasX || py !== room.wasY) { room.wasX = px; room.wasY = py; room.walked = T; }
    else if (T - room.walked > 0.12) room.walked = null;
  }
  const before = liftSway(c), what = liftStep(c, dt, inside || c.pos === liftHere(room) && byLiftDoors());
  if (inside && !calmFx()) pitch += liftSway(c) - before;
  if (what && actx) sfxLift(what);
  if (what === 'leave') extraLeft(c);
  if (what === 'open' && inside) extraRoll(c);
  if (what === 'arrive' && inside) room.walked = null;
  if (!inside) return room.floorNo ? stepLanding() : liftLeaves(room, c.pos ? 0 : c.open);
  // sitting in there with the police outside: they press the button too
  if (room.chased && wanted.stars && c.st !== 'moving') {
    if ((room.heldT = (room.heldT || 0) + dt) > 5) { exitLift(); say('Somebody out here pressed the button.', 3); }
  }
}
function sfxLift(what) {
  const at = actx.currentTime;
  if (what === 'arrive') { tone(at, 880, 0.9, 0.06); tone(at + 0.02, 1760, 0.5, 0.02); }
  else if (what === 'press') tone(at, 620, 0.06, 0.03, 'triangle');
  else if (what === 'leave' || what === 'shut') burst(at, 0.12, [filt('lowpass', 240)], 0.16);
  else if (what === 'open') burst(at, 0.07, [filt('lowpass', 420)], 0.06);
}

// ---- how it looks. A surface of the car: face 'back', 'left', 'right', 'floor' or 'ceil'; u: across (the back, the
// floor) or in from the doors (the sides); v: up, or in from the doors (floor and ceiling); px_: how much one screen
// cell covers there; c: the machine, for the shaft going by
const LIFT_LAMP = [WARM, 13];
function liftShaft(i, u, z, c, k = 1) { // brick, and at each floor the edge of its slab and a crack of light under the doors
  const h = z + c.pos * LIFT.storey, f = mod(h, LIFT.storey);
  BG[i] = f < 0.25 ? C(GRAY, 2.2 * k) : f < 0.31 ? C(WARM, 6 * k) : C(BRICK, (0.9 + 0.5 * hash(Math.floor(u * 4 + (Math.floor(h / 0.12) & 1) * 0.5), Math.floor(h / 0.12), 211)) * k);
  set(i, ' ', 0); return true;
}
function liftSurface(i, style, face, u, v, L, fp, c) {
  set(i, ' ', 0);
  if (face === 'ceil') {
    const lamp = Math.abs(u) < 0.45 && Math.abs(v - LIFT_D / 2) < 0.45;
    BG[i] = lamp ? C(...LIFT_LAMP) : C(style === 'brass' ? BRICK : GRAY, style === 'steel' ? 3 : 1.4); return true;
  }
  if (face === 'floor') {
    const edge = Math.max(LIFT_W - 0.08 < Math.abs(u) ? 1 : 0, v > LIFT_D - 0.08 ? 1 : 0);
    if (style === 'brass') BG[i] = edge ? C(YEL, 3) : C(RED, 1.8 + L * 0.12);
    else if (style === 'cage') BG[i] = C(GRAY, 1.5 + L * 0.12 - coveGroove(u, 0.2, 0.012, fp) * 0.8); // planks of steel
    else BG[i] = C(GRAY, edge ? 0.8 : 1.3 + L * 0.1);
    return true;
  }
  // the walls
  if (style === 'steel') {
    if (v < 0.12) { BG[i] = C(GRAY, 1); return true; }
    if (v > 0.9 && v < 0.96) { BG[i] = C(WHITE, 4 + L * 0.3); return true; } // the handrail
    if (v > 0.84 && v <= 0.9) { BG[i] = C(GRAY, 1.5 + L * 0.1); return true; } // its shadow
    BG[i] = C(GRAY, 2.7 + L * 0.28 + v * 0.35 - coveGroove(u, 0.66, 0.012, fp) * 1.1); return true;
  }
  const metal = style === 'brass' ? [YEL, 3.6 + L * 0.35] : [GRAY, 2.6 + L * 0.35];
  if (style === 'brass' && v < 0.95) { // panelled below
    const p = Math.max(coveGroove(u, 0.5, 0.02, fp), v > 0.88 ? 1 : 0, v < 0.1 ? 1 : 0);
    BG[i] = v > 0.89 ? C(...metal) : C(BRICK, 1.7 + L * 0.2 - p * 0.7); return true;
  }
  if (style === 'cage' && v < 0.3 || v > LIFT_H - 0.12 || v > 1.18 && v < 1.24) { BG[i] = C(...metal); return true; } // kick plate, top and middle rails
  const wide = Math.max(0.014, fp * 0.5);
  const bar = style === 'brass' ? Math.min(Math.abs(fract((u + v) * 3) - 0.5), Math.abs(fract((u - v) * 3) - 0.5)) / 3 * 0.7 < wide : Math.abs(fract(u * 5) - 0.5) / 5 < wide;
  if (bar) { BG[i] = C(...metal); return true; }
  return liftShaft(i, u, v, c);
}
// the floor it's at, lit up over the doors, and an arrow by it as it goes. x: from the middle; u, u0: along the wall
function liftShow(i, u, uStep, z, d, c, u0, x, at, h) {
  set(i, ' ', 0);
  const way = liftDir(c), k = (z - at) / (h * 0.7) + 0.5, ax = Math.abs(Math.abs(x) - 0.26); // (one each side, so it reads the same from in and out)
  if (way && k > 0 && k < 1 && ax < 0.07 * (way > 0 ? 1 - k : k)) { BG[i] = C(ORANGE, 12); return true; }
  BG[i] = C(GRAY, 0.6);
  return wallText(i, u, uStep, z, d, liftReads(c), u0, at, 0.13, h, C(ORANGE, 15), C(GRAY, 0.6)) || true;
}
// through the open doors from the lobby: the car
function liftOpening(i, u, z, d, L) {
  const c = room.liftCar; if (!c || c.open <= 0) return false;
  const S = room.def.lift, x = u - liftAt(room);
  if (Math.abs(x) > c.open * S.half || z > S.top) return false;
  const q = liftLook(x, z, WH.sl, (z - eye) / WH.dn, LIFT_W, LIFT_D, LIFT_H), fp = (d + q.t) / projX;
  const flat = q.face === 'floor' || q.face === 'ceil', side = q.face === 'left' || q.face === 'right';
  return liftSurface(i, S.style, q.face, side ? q.t : q.u, flat ? q.t : q.z, L * 0.9 + 2, fp, c);
}
// through them from the car: the lobby it's in, or the roof, plainly
function liftOutside(i, x, z, c) {
  const su = WH.sl, sz = (z - eye) / WH.dn, r = room.lobby, S = r?.def?.lift || LIFT_KINDS.apts;
  set(i, ' ', 0);
  if (c.pos > 0 && c.pos < c.n) return landingFromCar(i, x, z, su, sz, c);
  if (c.pos > 0) { // out over the roof: gravel, a parapet, and the sky
    const q = liftLook(x, z, su, sz, 40, 9, 40);
    if (q.face === 'floor') BG[i] = C(GRAY, 0.5 + day * 2.2 * (1 - q.t / 14) + hash(Math.floor(q.u * 5), Math.floor(q.t * 5), 223) * 0.4);
    else if (q.z < 0.9) BG[i] = C(STONE, 0.6 + day * 2.2);
    else BG[i] = day > 0.15 ? C(rain > 0.3 || overcast > 0.6 ? GRAY : BLUE, 1 + day * 5) : C(BLUE, 0.7);
    return true;
  }
  const W = r?.W || 8, H = r?.H || 7, h = r?.def?.height || 3, ex = r?.def ? liftAt(r) : 4;
  const q = liftLook(x, z, su, sz, W / 2 - 1, H - 2, h, W / 2 - ex), k = Math.max(0.55, 1 - q.t / 16) * (r?.def?.light || 0.8) * 1.7;
  if (q.face === 'ceil') BG[i] = C(WHITE, 2.6 * k);
  else if (q.face === 'floor') BG[i] = C(S.floor[0], S.floor[1] * k * (S === LIFT_KINDS.tower && (Math.floor(q.u + ex) + Math.floor(q.t)) & 1 ? 0.5 : 1));
  else if (q.face === 'back' && Math.abs(q.u - (W / 2 - ex)) < 1 && q.z < 2.2) BG[i] = C(day > 0.3 ? WHITE : WARM, 2 + day * 6); // the street doors
  else BG[i] = C(S.wall[0], (q.z < 0.12 ? 0.5 : 1) * S.wall[1] * k);
  return true;
}
// the wall the doors are in, from inside
function liftFront(i, u, uStep, z, d, L) {
  const c = room.car, S = room.lobby?.def?.lift || LIFT_KINDS.apts, top = Math.min(S.top, 2.18), x = Math.abs(u) - LIFT_MID, half = S.half, ax = Math.abs(x), fp = Math.max(uStep, d / projY);
  if (z > top) return liftShow(i, u, uStep, z, d, c, Math.sign(u) * LIFT_MID, x, (LIFT_H + top) / 2, 0.22);
  if (ax > half) {
    if (S.style === 'steel') return liftSurface(i, 'steel', 'back', x, z, L, fp, c);
    set(i, ' ', 0); BG[i] = ax < half + 0.03 ? C(S.style === 'brass' ? YEL : GRAY, 3.4 + L * 0.3) : C(S.style === 'brass' ? BRICK : GRAY, 1.7 + L * 0.2); return true; // the doorposts
  }
  if (ax < c.open * half) return liftOutside(i, x, z, c);
  // the leaves, slid back by c.open
  set(i, ' ', 0);
  if (S.style === 'steel') { BG[i] = C(GRAY, 3 + L * 0.3 - (ax - c.open * half < Math.max(0.012, fp * 0.5) ? 2 : 0)); return true; }
  const s = ax - c.open * half, metal = S.style === 'brass' ? C(YEL, 3.6 + L * 0.35) : C(GRAY, 2.6 + L * 0.35);
  const gap = S.style === 'brass' ? 0.16 : 0.22, wide = Math.max(0.014, fp * 0.5);
  if (s < 0.03 || z < 0.1 || Math.abs(z - 1.2) < 0.03 || Math.abs(fract(s / gap / (1 - c.open * 0.7)) - 0.5) * gap < wide) { BG[i] = metal; return true; }
  return c.st === 'moving' ? liftShaft(i, x, z, c) : liftOutside(i, x, z, c);
}
const liftExtraRow = (c, cols) => c.extra < 1 ? 0 : Math.floor((Math.floor(c.extra) - 1) / cols) + 1; // (the row it's over: 0 the lobby's)
// the buttons, on the wall to your right as you face the doors: one a floor, the roof at the top, as openLiftButtons has them
function liftButtons(i, y, z, L) {
  const c = room.car, e = y - 2.55, cols = c.n > 24 ? 5 : c.n > 8 ? 4 : c.n > 4 ? 3 : 1, rows = Math.ceil((c.n - 1) / cols) + 2, up = Math.min(0.11, 0.62 / rows), hw = Math.max(0.09, cols * 0.045), top = 1.24 + rows * up / 2;
  if (Math.abs(e) > hw + 0.03 || Math.abs(z - 1.24) > rows * up / 2 + 0.03) return false;
  set(i, ' ', 0);
  const row = rows - 1 - Math.floor((top - z) / up), q = (e / hw + 1) / 2 * cols, col = Math.floor(q), end = row === 0 || row === rows - 1;
  const k = row === 0 ? 0 : row === rows - 1 ? c.n : (row - 1) * cols + col + 1;
  if (row >= 0 && row < rows && (end || k < c.n && col >= 0 && col < cols) && Math.abs(fract((top - z) / up) - 0.5) < 0.36 && (end ? Math.abs(e) < 0.045 : Math.abs(q - col - 0.5) < 0.36)) {
    BG[i] = c.st !== 'open' && c.st !== 'idle' && c.dest === k ? C(ORANGE, 14) : C(WHITE, 5); return true;
  }
  if (c.extra != null && !extraAt(c) && Math.abs(e) < 0.045 && Math.abs(z - top + up * (rows - 1 - liftExtraRow(c, cols))) < up * 0.13) { BG[i] = C(GRAY, 1.2); return true; } // the one between two of them, that isn't lit
  BG[i] = C(GRAY, 3 + L * 0.2); return true;
}
ROOM_FLOORS.lift = (i, f, wx, wy, r, x, L) => liftSurface(i, liftStyle(), 'floor', wx - LIFT_MID, 3 - wy, L, eye * projY / (r - hor + 0.5) / projX, room.car);
ROOM_CEILS.lift = (i, r, x, wx, wy) => liftSurface(i, liftStyle(), 'ceil', wx - LIFT_MID, 3 - wy, 7, 0.02, room.car);
const liftStyle = () => room.lobby?.def?.lift?.style || 'steel';
ROOM_DEFS.lift = { grid: ['####', '#..#', '#..#', '#DD#'], light: 1, height: LIFT_H, floor: 'lift', ceil: 'lift', sign: false, doorWall: true,
  wall: (i, u, uStep, z, d, mx, my, L) => {
    if (my === 3) return liftFront(i, u, uStep, z, d, L);
    const w = Math.abs(u), fp = Math.max(uStep, d / projY);
    if (mx === 0 && liftButtons(i, w, z, L)) return true;
    return liftSurface(i, liftStyle(), my === 0 ? 'back' : 'left', my === 0 ? w - LIFT_MID : 3 - w, z, L, fp, room.car);
  },
  props: r => { r.car ??= liftNew(6); return []; } };

// ---- the lobbies' doors: whatever each paints there, with the opening cut into it and the floor over the top
function liftDoorway(kind) {
  const def = ROOM_DEFS[kind], S = def.lift, shut = def.liftWall;
  def.liftWall = (i, u, uStep, z, d, mx, my, L) => {
    const c = room.liftCar;
    if (c) {
      if (c.pos === liftHere(room) && liftOpening(i, u, z, d, L)) return true;
      const x = liftAt(room), tower = kind === 'tower';
      const at = tower ? 2.47 : S.show, band = tower ? 0.2 : 0.24;
      if (Math.abs(u - x) < (tower ? 0.6 : 0.4) && Math.abs(z - at) < band / 2 + 0.03 && (c.st !== 'idle' || tower)) {
        return liftShow(i, u, uStep, z, d, c, x, u - x, at, band);
      }
    }
    return shut(i, u, uStep, z, d, mx, my, L);
  };
}
for (const kind in LIFT_KINDS) liftDoorway(kind);
// the apartments' and the hotel's doors are built, not painted (hotel-roof-lift.js): their leaves draw back into the
// wall, and the dark behind them goes while they're open
function liftLeaves(r, open) {
  const o = r.liftModel ??= r.props.find(p => p.hotelLift || p.apartmentLift) || false; if (!o) return;
  const parts = (o.hotelLift || o.apartmentLift).parts;
  if (o.openTo === open) return; o.openTo = open;
  const dark = o.dark ??= parts.find(p => p.role === 'reveal'), at = parts.indexOf(dark);
  if (open > 0 && at >= 0) parts.splice(at, 1); else if (open <= 0 && at < 0) parts.unshift(dark);
  for (const p of parts) if (p.role === 'leaf') { const e = Math.sign(p.box.x), hl = Math.max(0.02, 0.427 * (1 - open)); p.view.hl = hl; p.box.x = open > 0 ? e * (0.857 - hl) : e * 0.43; }
}
