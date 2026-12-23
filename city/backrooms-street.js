// ===== the street in the backrooms. Once things have gone far enough (wrong.js), there's a gap in the south wall that wasn't
// there, and through it the street outside your home: the shops on your side and the shops across from it, in the right
// order, with the right names. All of it is paint, straight onto the walls and the floor, 2.6m high because that's
// where the ceiling is, under the same strip lights. Your front door's there. It's painted on.
// The maze itself doesn't change: the street is ten more rows on the bottom of it, for this visit only (room.street).
const PAINTED = { level: 60, door: 26, cell: 4, deep: 8, kerb: 1.6 }; // (door: where the gap is, opposite your own front door; cell: metres of wall to a shop)
let paintedForce = false; // (dev tools: next time, at any level)

// the block outside a home: six cells along your side and the six across from them, left to right as you'd see yours
function paintedStreet(home) {
  const cx = home.cell % N, cy = Math.floor(home.cell / N), [kx, ky] = homeKerb(cx, cy), ex = rel(kx - cx - 0.5), ey = rel(ky - cy - 0.5), alongX = Math.abs(ey) > Math.abs(ex);
  const nx = alongX ? 0 : -Math.sign(ex), ny = alongX ? -Math.sign(ey) : 0, rx = -ny, ry = nx; // (n: into your building from the street; r: to your right as you face it)
  const bx = cx >> 3, by = cy >> 3, own = [], over = [];
  for (let k = 2; k < 8; k++) {
    const at = depth => { const s = 1 + depth; return alongX ? [bx * 8 + k, Math.floor(ky + ny * s)] : [Math.floor(kx + nx * s), by * 8 + k]; };
    const paint = ([x, y]) => { const i = idx(worldCoord(x), worldCoord(y)), sh = map[i] ? SHOP[i] : null; return { x, y, i, sh, home: false }; };
    own.push(paint(at(0.5))); over.push(paint(at(-2.5)));
  }
  const right = (p, q) => (p.x - q.x) * rx + (p.y - q.y) * ry; own.sort(right); over.sort(right);
  const mine = own.findIndex(c => (alongX ? c.x === cx : c.y === cy)); own[mine] = { ...own[mine], i: home.cell, sh: SHOP[home.cell], home: true };
  for (const side of [own, over]) for (let k = 0; k < 6;) { // a building's one building, however wide: one sign across it, and one door (yours, if it's yours)
    let e = k + 1; while (e < 6 && side[k].sh && side[e].sh === side[k].sh) e++;
    const run = side.slice(k, e), yours = run.findIndex(c => c.home), flats = run[0].sh?.kind === SHOP_APTS || yours >= 0, door = yours >= 0 ? yours : flats ? run.length >> 1 : run.length - 1;
    run.forEach((c, j) => Object.assign(c, { door: j === door, flats, mid: flats ? k + door + 0.5 : (k + e) / 2, wide: e - k })); k = e;
  }
  return { own, over, mine, x1: PAINTED.door + PAINTED.cell * mine + PAINTED.cell / 2 };
}
// whose street: the nearest home that has one (Fern House is on an island)
function paintedHome() {
  const S = BACKROOMS_SEAM, homes = owned.homes.filter(h => h.kind !== 'home_island' && SHOP[h.cell]);
  return homes.sort((p, q) => near(p.cell % N, Math.floor(p.cell / N), S.x, S.cy) - near(q.cell % N, Math.floor(q.cell / N), S.x, S.cy))[0] || null;
}
function paintedOpen() { // on your way in (backrooms.js)
  if (wrong.woke) wrongSettle();
  const home = paintedHome(); if (!home || !paintedForce && !(wrong.woke && wrong.level >= PAINTED.level)) return;
  paintedForce = false;
  const st = room.street = paintedStreet(home), W = room.W, y0 = room.H; // (its floor starts one row past the maze's south wall)
  st.x0 = st.x1 - PAINTED.cell * 6; st.y0 = y0; st.y1 = y0 + PAINTED.deep;
  const cut = (row, x0, x1) => row.slice(0, x0) + '.'.repeat(x1 - x0) + row.slice(x1), solid = '#'.repeat(W);
  room.grid = [...room.grid.slice(0, -1), cut(room.grid[y0 - 1], PAINTED.door - 1, PAINTED.door + 1), ...Array.from({ length: PAINTED.deep }, () => cut(solid, st.x0, st.x1)), solid];
  room.H = room.grid.length;
}
const paintedAt = (x, y) => !!room?.street && y >= room.street.y0 && y < room.street.y1 && x >= room.street.x0 && x < room.street.x1;

// ---- the paint. t: metres in from the left of a shop's four, z: up from the floor
function paintedShop(i, c, t, tu, uStep, z, d, L) {
  const lit = 0.55 + L * 0.03, dz = d / projY, edge = (v, at, w = 0.02) => Math.abs(v - at) < Math.max(w, (v === z ? dz : uStep) * 0.5), flat = (col, l, ch = ' ', ink = 0) => { BG[i] = C(col, l * lit); return set(i, ch, ink), true; };
  const brush = (noise(tu * 1.5, z * 9, 731) - 0.5) * 0.8; // (one coat, with a wide brush)
  if (!c.sh) { // nothing built: a hedge, and the sky
    if (z < 0.95 + noise(tu * 2, 1, 733) * 0.35) return flat(GREEN, 4 + brush * 2);
    return flat(CYAN, 7 + brush);
  }
  const sh = c.sh, shut = sh.kind === SHOP_SHUT, { flats, door } = c;
  if (z > 2.3) { const w = fract(t / 1.33); return w > 0.25 && w < 0.75 ? flat(BLUE, 3.5 + brush) : paintedWall(i, c, tu, uStep, z, dz, L); } // (the bottoms of the windows upstairs, and then the ceiling)
  if (flats) {
    if (door && z < 2.06 && Math.abs(t - 2) < 0.52) { // the front door
      const e = Math.abs(t - 2);
      if (e > 0.44 || z > 1.98) return flat(WHITE, 8 + brush);
      if (Math.abs(t - 2.32) < Math.max(0.035, uStep * 0.5) && edge(z, 1.02, 0.035)) return flat(YEL, 12);
      const panel = e < 0.32 && e > 0.05 && (z > 0.2 && z < 0.85 || z > 1.15 && z < 1.8);
      return flat(c.home ? RED : GREEN, (panel ? 5 : 6.5) + brush);
    }
    if (z > 0.85 && z < 1.8 && (Math.abs(t - 0.75) < 0.42 || Math.abs(t - 3.25) < 0.42)) { const m = t < 2 ? 0.75 : 3.25; return Math.abs(t - m) > 0.36 || z < 0.91 || z > 1.74 || edge(t, m) ? flat(WHITE, 8 + brush) : flat(BLUE, 3.5 + (fract((t + z) * 0.9) < 0.2 ? 2.5 : 0) + brush); }
  } else {
    if (z > 1.94 && z < 2.24) return flat(sh.neon, 3.4 + brush);
    if (shut) { if (z < 1.9 && t > 0.15 && t < 3.85) return flat(GRAY, fract(z * 7) < 0.25 ? 3 : 4.5); }
    else if (door && z < 1.88 && Math.abs(t - 3.15) < 0.44) return Math.abs(t - 3.15) > 0.37 || z > 1.8 || z < 0.3 ? flat(sh.neon, 5 + brush) : Math.abs(t - 2.88) < Math.max(0.03, uStep * 0.5) && z > 0.9 && z < 1.2 ? flat(GRAY, 9) : flat(BLUE, 4 + brush);
    else if (z > 0.5 && z < 1.82 && t > 0.3 && t < (door ? 2.45 : 3.7)) return t < 0.36 || t > (door ? 2.39 : 3.64) || z < 0.56 || z > 1.76 ? flat(WHITE, 7 + brush) : flat(CYAN, 3.5 + (fract((t + z) * 0.6) < 0.18 ? 3 : 0) + brush); // (the light on the glass is painted on as well)
  }
  return paintedWall(i, c, tu, uStep, z, dz, L);
}
function paintedWall(i, c, tu, uStep, z, dz, L) { set(i, ' ', 0); shopWall(i, tu / 10, z / 10, STY[c.i], L, Math.max(uStep, dz) / 10, sk0(SEED[c.i])); return true; }
// true if it's one of the street's walls (backrooms.js backroomsWall)
function paintedStreetWall(i, u, uStep, z, d, mx, my, L) {
  const st = room.street; if (!st || my < st.y0 - 1 || my < st.y0 && py < st.y0) return false; // (the far side of that wall's only wallpaper)
  if (z < 0.07) { BG[i] = C(BRICK, 1.5 + L * 0.12); return set(i, ' ', 0), true; } // (they didn't take the skirting board off)
  const x = Math.abs(u), P = PAINTED.cell;
  if (my >= st.y0 && my < st.y1) { // the ends: the road going on, and the sky, up to where the ceiling cuts it off
    const v = x - (st.y0 + st.y1) / 2, hz = 1.25, drop = hz - z, brush = (noise(x * 1.5, z * 9, 731) - 0.5) * 0.8, lit = 0.55 + L * 0.03;
    const put = (col, l) => { BG[i] = C(col, l * lit); return set(i, ' ', 0), true; };
    if (drop > 0) { const w = drop / hz * 4; return Math.abs(v) < w * 0.6 ? put(Math.abs(v) < w * 0.02 + uStep * 0.4 && fract(3 / (drop + 0.1)) < 0.6 ? YEL : GRAY, Math.abs(v) < w * 0.02 + uStep * 0.4 ? 9 : 2.2 + brush) : Math.abs(v) < w ? put(STONE, 4.5 + brush) : put(BRICK, 3.5 + brush); }
    return Math.abs(v) > -drop / 1.35 * 4 + 0.12 ? put(Math.floor(-drop * 3 + 0.4) & 1 ? BRICK : STONE, 3.5 + brush) : put(CYAN, 8 + brush);
  }
  const south = my >= st.y1, s = south ? st.x1 - x : x - st.x0, k = Math.floor(s / P), t = s - k * P; if (k < 0 || k > 5) return false;
  // (left to right as you face it: the far side's are in your side's order, so they run the other way)
  const c = south ? st.own[k] : st.over[5 - k]; paintedShop(i, c, t, s, uStep, z, d, L);
  const label = !c.sh || c.sh.kind === SHOP_SHUT ? '' : c.sh.word; if (!label) return true;
  const mid = st.x1 - c.mid * P, w = Math.min(0.24, (P * (c.flats ? 1 : c.wide) - 0.6) / label.length);
  wallText(i, u, uStep, z, d, label, mid * (Math.sign(u) || 1), c.flats ? 2.18 : 2.09, w, c.flats ? 0.15 : 0.2, C(c.flats || c.sh.neon !== WHITE ? WHITE : GRAY, c.flats ? 11 : 13), BG[i]);
  return true;
}
{ const maze = ROOM_FLOORS.backrooms; // and the ground: asphalt, a pavement each side with its kerb, and a line down the middle, in gloss
  ROOM_FLOORS.backrooms = (i, f, wx, wy, r, x, L) => {
    if (!paintedAt(wx, wy)) return maze(i, f, wx, wy, r, x, L);
    const v = wy - room.street.y0, e = Math.min(v, PAINTED.deep - v), l = 0.5 + f * 0.9, blur = r / projY * 2;
    if (e < PAINTED.kerb) { BG[i] = C(STONE, ((fract(wx / 1.2) < 0.03 + blur * 0.2 ? 3.3 : 4.2) + noise(wx, wy, 737) * 0.4) * l); return set(i, ' ', 0); }
    if (e < PAINTED.kerb + 0.12) { BG[i] = C(WHITE, 5.5 * l); return set(i, ' ', 0); }
    if (Math.abs(v - PAINTED.deep / 2) < 0.08 && fract(wx / 3) < 0.55) { BG[i] = C(YEL, 8 * l); return set(i, ' ', 0); }
    BG[i] = C(GRAY, (2 + noise(wx * 0.8, wy * 0.8, 739) * 0.6) * l); return set(i, ' ', 0);
  };
}

// ---- your front door
const paintedDoorNear = () => { const st = mode === 'room' && room.street; return !!st && Math.abs(px - PAINTED.door) < 0.9 && st.y1 - py < 1.5 && Math.sin(a) > 0.5; };
const paintedPrompt = () => paintedDoorNear() ? 'E: enter your apartment' : '';
function paintedUse() { if (!paintedDoorNear()) return false; say('It\'s painted on.', 3); return true; }
// dev tools (dev.js, Other)
const paintedDev = act => `<div class="grp">the street in the backrooms</div><p class="note">${paintedHome() ? `from wrongness ${PAINTED.level}, every visit` : 'only if you own a home on a street'}</p><div class="bar">${act('Take me there', () => {
  if (!paintedHome()) return say('Buy a home first.', 3);
  closeDev(); devFree(); const S = BACKROOMS_SEAM; px = S.x - 0.3; py = S.y; a = 0; paintedForce = true; enterBackrooms(); px = PAINTED.door; py = room.street.y0 - 2; a = Math.PI / 2;
})}</div>`;
