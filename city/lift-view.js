// ===== the lift's doorway: seeing through it, and walking through it. The car (lift-render.js) is a room of its own, but
// its doorway is exactly the lobby's (or the landing's, or the one on the roof): the car's metre square for metre square
// with what's outside it, only shifted, and on the roof turned as well. So what you see out of the doors is the real place,
// drawn from where you'd be standing in it, and when you step over the sill you're put exactly there. Nothing on the screen moves.
const LIFT_SILL = 3; // how far up the car's own room the doors are (its y)
const liftBox = { x: 0.115, y: 0.215, z: 0.27 }; // the lift's little house on the roof, in cells: half its width, how deep, how high

// ---- what's outside the car, where it's stopped: { mode, room, turn, at(x, y) } turns the car's x, y into its own; null between floors
function liftPlace(r = room) {
  const { lobby, car: c } = r;
  if (!lobby?.def || c.st === 'moving') return null;
  if (c.two) return fallsPlace(r); // (falls-cave.js)
  if (c.pos === c.n) {
    const h = liftHutOf(lobby), t = Math.atan2(h.s, h.c) - Math.PI / 2;
    return { mode: 'roof', room: lobby, turn: t, scale: 0.1, at: (x, y) => { const u = (x - LIFT_MID) / 10, v = (y - LIFT_SILL) / 10; return [h.x + u * h.s + v * h.c, h.y - u * h.c + v * h.s]; } };
  }
  const out = c.pos ? liftLanding(lobby, c) : lobby, X = (c.pos ? out.def.ex : (c.door ??= out.def.ex)) - LIFT_MID; // (a tower has three: the one you called)
  return { mode: 'room', room: out, turn: 0, scale: 1, at: (x, y) => [x + X, y - LIFT_SILL + 1] };
}
// the landing at the floor it's on: the same one from the car, from outside it, and when you come back to it, till the lift goes
function liftLanding(lobby, c) {
  if (c.landing?.floorNo !== c.pos) c.landing = landingAt(lobby, c, c.pos);
  return c.landing;
}
const landingAt = (lobby, c, floorNo) => makeRoom('landing_' + lobby.kind, { word: lobby.word, neon: lobby.neon, line: '', district: lobby.district, cell: lobby.cell, ret: lobby.ret, lobby, liftCar: c, floorNo });
// the lift's house on the roof: by the middle of the building, clear of whatever else is up there, its doors to the street you
// came in from if they can be. It's still there if you leave by the edge
function liftHutOf(lobby) {
  if (liftHut?.lobby === lobby) return liftHut;
  const [bx, by] = buildingMiddle(...lobby.cell), z = map[idx(bx, by)], lot = roofCells(bx, by), out = lobby.ret ? lobby.ret[2] + Math.PI : 0;
  const things = roofs.filter(o => near(o.x, o.y, bx + 0.5, by + 0.5) < 6);
  const good = (x, y, c, s) => {
    for (const along of [-0.25, -0.1, 0.05, 0.25, 0.4]) for (const u of [-0.15, 0, 0.15]) { const X = x + along * c - u * s, Y = y + along * s + u * c; if (!lot.has(idx(Math.floor(X), Math.floor(Y))) || roofHeightAt(X, Y) !== z || things.some(o => near(o.x, o.y, X, Y) < 0.22)) return false; }
    return true;
  };
  const was = liftHut; liftHut = null;
  let best = null;
  for (let ring = 0; ring < 5 && !best; ring++) for (let k = 0; k < (ring ? 8 : 1) && !best; k++) for (const turn of [0, 1, 3, 2]) {
    const x = bx + 0.5 + Math.cos(k * Math.PI / 4) * ring * 0.25, y = by + 0.5 + Math.sin(k * Math.PI / 4) * ring * 0.25, t = out + turn * Math.PI / 2, c = Math.round(Math.cos(t)), s = Math.round(Math.sin(t));
    if (good(x, y, c, s)) { best = { x, y, c, s }; break; }
  }
  if (!best) best = { x: bx + 0.5, y: by + 0.5, c: Math.round(Math.cos(out)), s: Math.round(Math.sin(out)) };
  if (was && was.lobby !== lobby && was.car.pos === was.car.n) was.car.open = 0;
  return (liftHut = { ...best, z, lobby, car: lobbyLift(lobby) });
}
// where you are in the car's own x, y, from the roof
const liftFromRoof = (h, x, y) => { const X = rel(x - h.x) * 10, Y = rel(y - h.y) * 10; return [X * h.s - Y * h.c + LIFT_MID, X * h.c + Y * h.s + LIFT_SILL]; };
const byLiftHut = (d = 5) => { if (mode !== 'roof' || !liftHut || Math.abs(roofH - liftHut.z) > 0.01) return false; const [x, y] = liftFromRoof(liftHut, px, py); return y > LIFT_SILL - 0.3 && Math.hypot(x - LIFT_MID, y - LIFT_SILL) < d; };

// ---- over the sill (never exactly on it: from there the wall it's in has no thickness to look through)
function liftIn(lobby, car, x, y, heading) {
  const chased = mode === 'room' && (roomCops.some(p => !p.dead) || !!roomLead); // (or going into another room would lose them: every lift a way out)
  if (mode === 'roof') { roofLot = null; roofH = 0; } else if (car.two) { if (room.kind === 'backrooms') car.deep = room; } else if (!room.floorNo) car.door ??= liftAt(room);
  fx.skating = false; body.seat = null; mode = 'room';
  room = makeRoom('lift', { word: lobby.word, neon: lobby.neon, line: '', district: lobby.district, lobby, car, chased });
  px = x; py = Math.min(y, LIFT_SILL - 0.003); a = mod(heading, Math.PI * 2);
  transitSync(); if (!netLiftCompany(car)) extraRoll(car); // (extra-floor.js: once in a long while there's another button)
}
function liftOut(x = px, y = Math.max(py, LIFT_SILL + 0.02)) {
  const P = liftPlace(); if (!P) { if (!room.lobby?.def) { room = null; mode = 'walk'; } return; } // (a car on its own: only ever a test's)
  const { lobby, car, chased } = room;
  room = P.room; mode = P.mode; [px, py] = P.at(x, y); a = mod(a + P.turn, Math.PI * 2); car.t = 0;
  if (P.mode === 'roof') {
    roofH = liftHut.z; roofLot = roofCells(Math.floor(px), Math.floor(py)); notePoliceRoofEntry(px, py, lobby.ret, chased);
    say(`${lobby.def.upSay ? lobby.def.upSay + ' ' : ''}Roof, ${Math.round(roofH * 10)}m up.`, lobby.def.upSay ? 3 : 2);
  } else if (chased && wanted.stars && lobby.ret) { wanted.lastX = lobby.ret[0]; wanted.lastY = lobby.ret[1]; } // (they were in here with you, or they come up after you)
  transitSync(); fallsArrive();
}
// main.js's move, first: a step (fx_, fy_) at the open doors, either way, is taken here. True if it was
function liftThrough(fx_, fy_) {
  if (dream || !fx_ && !fy_) return false;
  let c, x, y, u = fx_, v = fy_, half, wall, h = null;
  if (mode === 'roof') {
    h = liftHut; if (!h || Math.abs(roofH - h.z) > 0.01) return false;
    c = h.car; if (c.pos !== c.n) return false;
    [x, y] = liftFromRoof(h, px, py); u = (fx_ * h.s - fy_ * h.c) * 10; v = (fx_ * h.c + fy_ * h.s) * 10; half = h.lobby.def.lift.half; wall = 0.5;
  } else if (mode !== 'room') return false;
  else if (room.kind === 'lift') { c = room.car; if (!room.lobby?.def) return false; x = px; y = py; half = room.lobby.def.lift.half; wall = 0.25; }
  else { c = room.liftCar; if (!c || c.pos !== liftHere(room)) return false; x = px - liftAt(room) + LIFT_MID; y = py - 1 + LIFT_SILL; half = room.def.lift.half; wall = 0.25; }
  if (c.open <= 0.7 || c.st === 'moving') return false;
  const inside = mode === 'room' && room.kind === 'lift', side = inside ? -1 : 1, off = (y - LIFT_SILL) * side, next = (y + v - LIFT_SILL) * side;
  if (off >= wall && next >= wall || off < -0.3) return false; // (nowhere near it)
  const e = x - LIFT_MID, room_ = half - 0.12;
  if (off >= wall && Math.abs(e) > room_) { // walking into the doorpost: round it, if it's only just
    if (Math.abs(e) > half + 0.2 || Math.abs(v) < Math.abs(u)) return false;
    x -= Math.sign(e) * Math.min(Math.abs(e) - room_ + 1e-3, Math.abs(v));
  } else { x = LIFT_MID + clamp(e + u, -room_, room_); y += v; }
  if (inside) { if (y > LIFT_SILL - 0.002) liftOut(x, Math.max(y, LIFT_SILL + 0.003)); else { px = x; py = y; } }
  else if (y <= LIFT_SILL + 0.002) liftIn(h ? h.lobby : room.floorNo || c.two && room.lobby ? room.lobby : room, c, x, y, h ? a - (Math.atan2(h.s, h.c) - Math.PI / 2) : a);
  else if (h) { px = worldCoord(h.x + ((x - LIFT_MID) * h.s + (y - LIFT_SILL) * h.c) / 10); py = worldCoord(h.y + (-(x - LIFT_MID) * h.c + (y - LIFT_SILL) * h.s) / 10); }
  else { px = x - LIFT_MID + liftAt(room); py = y - LIFT_SILL + 1; }
  return true;
}
// E at the open doors: you walk in, rather than being in. Any key of your own stops it
let liftStroll = null;
const liftStrollIn = () => { liftStroll = { t: 0 }; };
function stepLiftStroll(dt) {
  if (!liftStroll) return;
  const inside = mode === 'room' && room?.kind === 'lift', roof = mode === 'roof' && liftHut;
  if ((liftStroll.t += dt) > 3 || dream || ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].some(k => K[k]) || !inside && !roof && !(mode === 'room' && room?.liftCar)) { liftStroll = null; return; }
  const [x, y] = inside ? [px, py] : roof ? liftFromRoof(liftHut, px, py) : [px - liftAt(room) + LIFT_MID, py - 1 + LIFT_SILL];
  const X = LIFT_MID - x, Y = (Math.abs(X) > 0.3 && y > LIFT_SILL + 0.5 ? LIFT_SILL + 0.4 : 1.9) - y, d = Math.hypot(X, Y); // (in front of them first)
  if (inside && d < 0.08) { liftStroll = null; return; }
  const n = Math.min(d, dt * 2.4), u = X / d * n, v = Y / d * n;
  if (roof) move((u * liftHut.s + v * liftHut.c) / 10, (-u * liftHut.c + v * liftHut.s) / 10); else move(u, v);
}

// ---- up on the roof
function liftRoofPrompt() {
  const lobby = room?.def?.lift ? room : null; if (lobby) liftHutOf(lobby);
  if (!byLiftHut()) return null;
  const c = liftHut.car, L = liftHut.lobby.def.lift, at = liftWaits(c, c.n);
  return at === 'open' ? `E: take the ${L.name} down` : at === 'call' ? `E: call the ${L.name}` : `The ${L.name} is on its way.`;
}
function liftRoofUse() {
  if (!byLiftHut()) return false;
  const c = liftHut.car;
  if (liftWaits(c, c.n) === 'coming') return true;
  if (c.pos === c.n && c.open > 0.5 && c.dest === c.n) liftStrollIn();
  else { liftPress(c, c.n, true); if (actx) sfxLift('press'); }
  return true;
}
function drawLiftHut() {
  const h = liftHut; if (!h || homeBalconyActive()) return;
  const X = rel(h.x - h.c * liftBox.y / 2 - px), Y = rel(h.y - h.s * liftBox.y / 2 - py);
  if (Math.hypot(X, Y) > vis || !inView(X, Y, 0.3)) return;
  const deep = [];
  const S = h.lobby.def.lift, c = h.car, top = S.top, here = c.pos === c.n;
  const [nx, ny] = liftFromRoof(h, px, py);
  if (here && ny >= LIFT_SILL && ny < LIFT_SILL + 0.15 && Math.abs(nx - LIFT_MID) < S.half) return liftHutClose(h, S, c, nx - LIFT_MID, ny - LIFT_SILL);
  drawBox(boxAt(X, Y, h.c, h.s, liftBox.y / 2, liftBox.x, h.z, h.z + liftBox.z), (i, t, L) => {
    const z = (HIT.w - h.z) * 10, x = -HIT.v * 10, ax = Math.abs(x);
    set(i, ' ', 0);
    if (HIT.face === 5 || HIT.face === 6) { BG[i] = snowCover > 0.3 ? C(WHITE, 1 + L * 0.5) : C(GRAY, 0.6 + L * 0.16); return true; }
    if (HIT.face === 1) { // the doors' side
      if (ax < S.half && z < top) {
        if (here && ax < c.open * S.half) {
          const cx = 2 * (i % cols + 0.5) / cols - 1, rx = dx - dy * tf * cx, ry = dy + dx * tf * cx, dn = Math.max(1e-4, -(rx * h.c + ry * h.s));
          deep.push([i, liftInside(i, S.style, c, x, z, (rx * h.s - ry * h.c) / dn, (hor - (i / cols | 0) - 0.5) / projY / dn, t * 10, 1 / dn) / 10, t]); return true;
        }
        BG[i] = C(S.style === 'brass' ? YEL : GRAY, 1 + L * 0.28 - (Math.abs(ax - (here ? c.open : 0) * S.half) < Math.max(0.012, t * 5 / projX) ? 0.8 : 0)); return true;
      }
      if (ax < S.half + 0.08 && z < top + 0.08) { BG[i] = C(GRAY, 1.6 + L * 0.35); return true; } // the frame
    }
    const lip = z > liftBox.z * 10 - 0.14; // the edge of its roof
    BG[i] = C(lip ? GRAY : STONE, (0.7 + L * (lip ? 0.32 : 0.24)) * shadeFace(HIT.face) * (z < 0.15 ? 0.7 : 1)); return true;
  });
  for (const [i, far, t] of deep) if (Math.abs(ZB[i] - t) < 1e-4) ZB[i] = far; // (whoever's in there is behind the doorway, not behind a wall)
}

// the same, stood in its doorway: nearer than drawBox draws anything
function liftHutClose(h, S, c, x0, off) {
  const from = (eye - h.z) * 10;
  for (let q = 0; q < cols; q++) {
    const cx = 2 * (q + 0.5) / cols - 1, rx = dx - dy * tf * cx, ry = dy + dx * tf * cx, dn = -(rx * h.c + ry * h.s); if (dn < 1e-4) continue;
    const t = off / dn, sl = (rx * h.s - ry * h.c) / dn, x = x0 + sl * off, ax = Math.abs(x); if (ax > liftBox.x * 10) continue;
    for (let r = 0; r < rows; r++) {
      const i = r * cols + q, rz = (hor - r - 0.5) / projY, z = from + rz * t; if (z < 0 || z > liftBox.z * 10 || ZB[i] <= t / 10) continue;
      set(i, ' ', 0); ZB[i] = ZBG[i] = Math.max(0.001, t / 10); FL[i] = 0;
      if (ax < c.open * S.half && z < S.top) ZB[i] = liftInside(i, S.style, c, x, z, sl, rz / dn, t, 1 / dn) / 10; else BG[i] = C(GRAY, 1.6 + 5 * amb);
    }
  }
}

// ---- in, from outside: what the ray through the doorway at x, z (metres; sl, sz: across and up for each metre in) meets.
// d: how far off the doorway is; per: how much further for each metre in. Lit as it is when you're in it. Returns how far off that is
function liftInside(i, style, c, x, z, sl, sz, d, per) {
  const q = liftLook(x, z, sl, sz, LIFT_W, LIFT_D, LIFT_H), far = d + q.t * per;
  if (q.face === 'floor') { liftSurface(i, style, 'floor', q.u, q.t, Math.max(0, 1 - far / 30) * 7, far / projX, c); return far; }
  if (q.face === 'ceil') { liftSurface(i, style, 'ceil', q.u, q.t, 7, 0.02, c); return far; }
  const L = Math.max(0, 1 - far / 40) * (q.face === 'back' ? 10 : 14);
  const fp = Math.max(far * per / projX / (q.face === 'back' ? 1 : Math.max(1e-4, Math.abs(sl))), far / projY); // (how much wall one column covers, as render has it: the cages' bars are as wide as that)
  if (!(q.face === 'left' && liftButtons(i, LIFT_SILL - q.t, q.z, L, c))) liftSurface(i, style, q.face, q.face === 'back' ? q.u : q.t, q.z, L, fp, c);
  return far;
}

// ---- out, from inside. The car's front wall (liftFront) leaves the cells the doorway's in to this; once the car's drawn,
// what's outside is drawn over again from where you'd be in it, into buffers of its own, and those cells are taken from it
const liftOutCells = [], liftInCells = []; // (and the cells of the car seen from outside, which has its own light and not the lobby's: put back as they were once that's been round)
let liftBuf = null;
function liftOutside(i, d) { liftOutCells.push([i, d]); BG[i] = C(GRAY, 0.4); set(i, ' ', 0); return true; }
function liftViewBegin() { liftOutCells.length = liftInCells.length = 0; }
function liftLitBack() { for (const [i, bg, d] of liftInCells) if (Math.abs(ZB[i] - d) < 1e-4) BG[i] = bg; liftInCells.length = 0; }
function liftViewDone() {
  const cells = liftOutCells.filter(([i, d]) => Math.abs(ZB[i] - d) < 1e-3); // (not where somebody in here with you is stood in the way)
  if (!cells.length) return;
  const P = liftPlace(); if (!P) return;
  if (liftBuf?.CH.length !== cols * rows) liftBuf = coveViewBuffers();
  const B = liftBuf, was = { CH, COL, BG, ZB, ZBG, FL, FOGS, FOGB, BASE, LAMPL };
  const kept = [mode, room, px, py, a, roofH, amb, vis, eye, dx, dy, tf, projX, projY, hor, lookHit, figFineT, figFineN], wh = { ...WH }, hit = { ...HIT }, cell = ROOMW.cell;
  try {
    ({ CH, COL, BG, ZB, ZBG, FL, FOGS, FOGB, BASE, LAMPL } = B);
    const mask = coveWindowMask(cells);
    ZB.fill(0); FL.fill(0); FOGS.fill(0); FOGB.fill(0);
    if (P.mode === 'room') { ROOMW.cell = (x, y) => y < 1 ? 0 : cell(x, y); liftLeaves(P.room, room.car.pos ? 0 : room.car.open); } // (you're in its wall, where the lift is)
    [px, py] = P.at(px, py); a += P.turn; mode = P.mode; room = P.room; if (mode === 'roof') roofH = liftHut.z;
    liftPassing = true; viewLight(); render(0, true, mask);
  } finally {
    liftPassing = false;
    ROOMW.cell = cell;
    [mode, room, px, py, a, roofH, amb, vis, eye, dx, dy, tf, projX, projY, hor, lookHit, figFineT, figFineN] = kept;
    ({ CH, COL, BG, ZB, ZBG, FL, FOGS, FOGB, BASE, LAMPL } = was);
    Object.assign(WH, wh); Object.assign(HIT, hit);
  }
  for (const [i] of cells) { CH[i] = B.CH[i]; COL[i] = B.COL[i]; BG[i] = B.BG[i]; FOGS[i] = B.FOGS[i]; FOGB[i] = B.FOGB[i]; ZB[i] = B.ZB[i] / P.scale; }
}
