// ===== more than one CPU core on the picture. Shading the city's walls, ground, roofs and sky is most of a frame, and
// every screen column is worked out on its own, so with a few web workers the columns are shared out between them. A worker
// loads this same bundle (with the page stubbed out), which builds the same city; every frame it's told what has changed
// (gridGather: where you're looking, the time, the weather, footprints in the snow...) and paints straight into the grid,
// which is shared memory.
// Columns go in small batches that whoever is free takes next, this thread included. So a worker that's late takes fewer,
// one that isn't there takes none, and all a frame can wait for is a batch already begun.
// The walls, floor and ceiling of a room are shared out the same way (gridRoom, below), with most of its furniture
// (render-furniture.js). Sprites, the mirror and everything drawn over the world stay on this thread.
// Shared memory needs the page "cross-origin isolated" (the headers in vercel.json and server.cjs). Without that, from a
// file, or in a browser that hasn't got it, there are no workers and nothing here does anything.
// A painter that starts reading something new that changes as you play must have it added to gridGather and gridApply:
// city-render-workers.browser.test.cjs draws the city both ways and compares them.
const GRID = { list: [], live: 0, frame: 0, ms: 0, n: 0, tries: 0, sent: null, faces: [], off: false, wait: 0, job: null, room: null, drawn: null, own: null, back: null, lagging: false, late: 400, split: false }; // (late: ms a batch can be overdue before the workers are given up on)
const GRID_BATCHES = 40, GRID_WORTH = 4; // batches of columns a frame; ms the pass takes on one thread before workers are worth having
const GRID_SRC = typeof document === 'object' && document.currentScript?.src || '';
const gridCan = () => settings.cores !== false && !GRID.off && !!gridShared && !!GRID_SRC && typeof Worker === 'function';
// how many: leave a core or so for the browser, and no more than three, or one where memory's short (each holds a city of
// its own, some 235 MB)
const gridWanted = () => clamp(Math.floor((navigator.hardwareConcurrency || 2) * 0.75) - 1, 0, navigator.deviceMemory < 8 ? 1 : 3);

// ---- what the painters read that changes while you play. Numbers and strings, by name:
const GRID_VARS = ('px,py,a,dx,dy,tf,eye,hor,projX,projY,vis,rows,cols,FS,cw,mode,groundFootprintNear,T,tod,dayNum,seasonShift,cloudT,day,night,dusk,amb,' +
  'overcast,lampsOn,litT,fogAmt,rain,wet,storm,snow,snowCover,snowFallen').split(',');
const gridVars = new Function(`return [${GRID_VARS}]`), gridSetVars = new Function('v', `[${GRID_VARS}] = v`);
// a list of things as one run of numbers, which is much quicker to send than the things
function gridPack(list, keys) { const out = new Float64Array(list.length * keys.length); let k = 0; for (const o of list) for (const key of keys) out[k++] = o[key]; return out; }
function gridUnpack(v, keys, into = []) { into.length = 0; for (let k = 0; k < v.length;) { const o = {}; for (const key of keys) o[key] = v[k++]; into.push(o); } return into; }
// (a glow has the fields of its shape, vehicle-parts.js: the ones it hasn't got arrive as NaN, which is as good as none)
const GRID_GLOW = ['x', 'y', 'r', 'k', 'tint', 'dx', 'dy', 'len', 'w', 'spread', 'streak'], GRID_SIREN = ['x', 'y', 'hx', 'hy', 'k', 'off', 'ux', 'uy', 'streak', 'wetK'], GRID_OIL = ['x', 'y', 'r', 't', 'life'], GRID_WASH = ['x', 'y', 's', 'R', 'lam'], GRID_WAKE = ['x', 'y', 't', 'v', 'hw', 's'];
// marks that are only ever added at the end and dropped from the front: what's new since the last one sent
function gridNewMarks(list, last) {
  let k = list.length; while (k > 0 && list[k - 1] !== last) k--;
  return { fresh: !k, add: list.slice(k), n: list.length };
}
function gridAddMarks(m, list, cells) {
  if (m.fresh) { list.length = 0; cells.clear(); }
  for (const o of m.add) { list.push(o); for (const key of o.cells) { const at = cells.get(key); if (at) at.push(o); else cells.set(key, [o]); } }
  while (list.length > m.n) { const old = list.shift(); for (const key of old.cells) { const at = cells.get(key); at.splice(at.indexOf(old), 1); if (!at.length) cells.delete(key); } }
}

// ---- a room you're in. Its walls are painted by functions, which can't be sent, but a worker has every kind of room
// already (ROOM_DEFS). So what goes is which kind it is and whatever this one has that's plain data: all of it, bar what
// only its furniture has, so a painter can read something new without it having to be added here.
const GRID_ROOM_NOT = new Set(['props', 'def', 'grid', 'ceilMasks', 'interiorBattens', 'interiorHanging', 'lightSources', 'lightSwitch', 'taps', 'bathroomDoors', 'homeStructuralProps', 'videoRentals', 'videoCustomer', 'runs', 'lobby', 'below', 'liftModel', 'extra']);
// (the lift car, and the island houses: what's outside is put in afterwards, from a list this thread makes as it paints them)
const GRID_ROOM_HERE = new Set(['lift', 'islandhome', 'islandshelter']);
const gridDefs = new WeakMap(); // a room's def: which of ROOM_DEFS it is, and what's different (a home's light, by its lamps)
function gridDef(def) {
  if (gridDefs.has(def)) return gridDefs.get(def);
  let out = null;
  for (const name in ROOM_DEFS) {
    const D = ROOM_DEFS[name]; if (D !== def && (D.grid !== def.grid || D.props !== def.props)) continue;
    const over = {}, odd = Object.keys(def).filter(k => def[k] !== D[k] && k !== 'block'); // (block: where you can't walk)
    if (odd.some(k => !['number', 'string', 'boolean'].includes(typeof def[k]))) continue;
    for (const k of odd) over[k] = def[k];
    out = { name, over }; break;
  }
  gridDefs.set(def, out); return out;
}
// the room as text (to tell if it's changed) or null if it's one for this thread alone
function gridRoomText() {
  const R = room, def = R && !GRID_ROOM_HERE.has(R.kind) && !(R.liftCar?.open > 0) && gridDef(R.def); // (nor with a lift standing open: who's in it is lit from that list too)
  if (!def) return null;
  try { return JSON.stringify([def, gridRoomPlain(R)], gridRoomSend); } catch (e) { return null; } // (something in it can't go: a function, a map, or a circle)
}
const gridRoomSend = (key, v) => { if (typeof v === 'function' || v instanceof Map || v instanceof Set) throw new TypeError(key); return v; };
function gridRoomPlain(R) { const out = {}; for (const k in R) if (!GRID_ROOM_NOT.has(k) && !(R[k] instanceof Set)) out[k] = k === 'liftCar' ? gridLift(R[k]) : R[k]; return out; }
// (a lift car: where it is and what it's doing. It can have the landing it's at with it too, and who's been heard from in multiplayer)
const gridLift = c => c && Object.fromEntries(Object.entries(c).filter(([, v]) => typeof v !== 'object'));
function gridRoom(m, sent) {
  const R = room, fresh = sent.room !== R;
  m.lit = ceilLit();
  if (HOME_LOOKS[R.kind]) { const { room: r, ...lit } = homeLit(); m.homeLit = lit; } else if (R.kind === 'rentroom') { const { room: r, ...lit } = rentedLit(); m.rentedLit = lit; } // (which of a home's lamps are on: only this thread has the record of it)
  if (fresh) { // a different one: what doesn't change too
    sent.room = R; sent.roomText = sent.roomGrid = null;
    m.roomNew = { sets: Object.fromEntries(Object.entries(R).filter(([, v]) => v instanceof Set)), masks: R.ceilMasks || null, battens: !!R.interiorBattens, hanging: !!R.interiorHanging,
      tall: R.props.filter(p => p.box && !p.walk).map(p => ({ box: { ...p.box } })), ...gridRoomMake(R) }; // (the ceiling's lights keep clear of these)
  }
  if (sent.roomGrid !== R.grid) { sent.roomGrid = R.grid; m.roomGrid = R.grid === R.def.grid ? null : R.grid; } // (some shops' shelves change the plan)
  if (sent.roomText !== GRID.room) m.room = sent.roomText = GRID.room;
  if (R.def.wall === gasWall) m.outside = gasOutside(R.H); else if (R.def.wall === terminalWall) m.outside = terminalOutside();
  if (R.def.wall === exchangeWall) m.prices = STOCKS.map(({ price, open }) => ({ price, open }));
  gridPiecesGather(m, sent, fresh);
}
let gridRoomIn = null; // (a worker's own copy of the last room, kept while you're outside)
function gridRoomApply(m) {
  room = gridRoomIn;
  if (m.roomNew) { const { sets, masks, battens, hanging, tall } = m.roomNew; room = Object.assign(gridRoomMade(m), { ...sets, props: tall, ...(masks && { ceilMasks: masks }), interiorBattens: battens, interiorHanging: hanging }); gridRoomIn = room; }
  if (m.room) {
    const [{ name, over }, plain] = JSON.parse(m.room), D = ROOM_DEFS[name];
    for (const k in room) if (!GRID_ROOM_NOT.has(k) && !(k in plain) && !(room[k] instanceof Set)) delete room[k];
    Object.assign(room, plain);
    if (!room.def || Object.keys(over).length || room.def !== D) room.def = { ...D, ...over };
  }
  if (m.roomGrid !== undefined) room.grid = m.roomGrid || room.def.grid;
  if (m.prices) m.prices.forEach((v, k) => Object.assign(STOCKS[k], v));
  CEIL_LIT = m.lit; CEIL_LIT_T = T; CEIL_LIT_R = room;
  if (m.homeLit) Object.assign(HOME_LIT, m.homeLit, { t: T, room, day }); else if (m.rentedLit) Object.assign(RENTED_LIT, m.rentedLit, { t: T, room, day });
  if (m.outside) Object.assign(room.def.wall === gasWall ? gasWindow : terminalView, { frame: T, out: m.outside });
}
// everything for this frame; the bulky things only when they've changed since `sent`
function gridGather(sent) {
  const far = vis * Math.hypot(1, tf) + 1, m = { v: gridVars() };
  m.lantern = heldItem()?.id === 'lantern';
  m.fire = cookCtx ? FIRES.findIndex(o => fireRoar(o) === 1) : -1;
  m.glow = carGlow.length ? gridPack(carGlow, GRID_GLOW) : null; m.glowBox = carGlowBox;
  m.siren = sirenGlow.length ? gridPack(sirenGlow, GRID_SIREN) : null;
  m.shots = [...gun.shots.filter(s => !s.indoors && T - s.t <= 0.08).map(s => [s.x0, s.y0, s.t, 1]), ...gun.copShots.filter(s => !s.room && T - s.t <= 0.08).map(s => [s.x, s.y, s.t, 0])];
  m.oil = OIL.length ? gridPack(OIL, GRID_OIL) : null;
  m.wash = washers.length ? gridPack(washers, GRID_WASH) : null;
  m.wakes = wakes.filter(w => { const [x0, y0, x1, y1] = w.bb, x = x0 + rel(px - x0), y = y0 + rel(py - y0); return x > x0 - far && x < x1 + far && y > y0 - far && y < y1 + far; }).map(w => [w.bb, gridPack(w.pts, GRID_WAKE)]);
  const { chalkDay, wash, lampWeek, demoUntil } = streetSceneState; m.scene = { chalkDay, wash, lampWeek, demoUntil };
  m.seat = body.seat?.grass ? { grass: true, x: body.seat.x, y: body.seat.y, fx: body.seat.fx, fy: body.seat.fy } : null;
  m.match = !!stadiumMatch; m.netShared = netShared(); m.texDist = settings.texDist; m.calmFx = settings.calmFx;
  const changed = (key, now, value) => { if (sent[key] !== now) { sent[key] = now; m[key] = value(); } };
  changed('buf', gridShared, () => gridShared);
  changed('bell', gridBell ||= new Int32Array(new SharedArrayBuffer(4)), () => gridBell);
  changed('ticker', liveTicker(), () => tickerCache);
  changed('tags', tagIndex, () => tagIndex);
  if (sent.paint !== paintIndex) { sent.paint = paintIndex; sent.dots = 0; m.paintAll = true; }
  if (sent.dots !== sprayDots.length) { m.paint = sprayDots.slice(sent.dots); sent.dots = sprayDots.length; }
  const homes = owned.homes.map(h => ({ cell: h.cell, kind: h.kind })), cup = { season: league.season, played: league.played, cup: league.cup };
  m.faces = sent.faces ? GRID.faces : [...paintMasks]; sent.faces = true;
  changed('glyphs', paintGlyphMasks.size, () => paintGlyphMasks);
  changed('homes', JSON.stringify(homes), () => homes);
  changed('signs', JSON.stringify(bizSigns), () => bizSigns); // (business.js)
  changed('league', JSON.stringify(cup), () => cup);
  for (const [key, list] of [['snowMarks', snowMarks], ['iceTracks', iceTracks]]) {
    const last = list[list.length - 1] || null;
    if (sent[key] !== last || sent[key + 'N'] !== list.length) { m[key] = gridNewMarks(list, sent[key]); sent[key] = last; sent[key + 'N'] = list.length; }
  }
  if (GRID.room) gridRoom(m, sent);
  return m;
}
function gridApply(m) {
  gridSetVars(m.v);
  inv.length = 0; held = -1; if (m.lantern) { inv.push({ id: 'lantern', uses: 0 }); held = 0; }
  if (m.fire < 0) cookCtx = game = null; else if (cookCtx?.spot !== FIRES[m.fire]) { cookCtx = { on: 'fire', spot: FIRES[m.fire] }; game = { g: { id: 'cook' } }; }
  carGlow = m.glow ? gridUnpack(m.glow, GRID_GLOW) : []; carGlowBox = m.glowBox;
  sirenGlow = m.siren ? gridUnpack(m.siren, GRID_SIREN) : [];
  gun.shots.length = gun.copShots.length = 0; gun.lastShotT = -9;
  for (const [x, y, t, mine] of m.shots) if (mine) { gun.shots.push({ x0: x, y0: y, t }); gun.lastShotT = t; } else gun.copShots.push({ x, y, t });
  gridUnpack(m.oil || [], GRID_OIL, OIL); gridUnpack(m.wash || [], GRID_WASH, washers);
  wakes.length = 0; for (const [bb, pts] of m.wakes) wakes.push({ bb, pts: gridUnpack(pts, GRID_WAKE) });
  Object.assign(streetSceneState, m.scene); body.seat = m.seat;
  stadiumMatch = m.match ? stadiumMatch || {} : null;
  net.on = m.netShared; if (m.netShared) net.peers.set('', {}); else net.peers.clear();
  settings.texDist = m.texDist; settings.calmFx = m.calmFx;
  if (m.ticker !== undefined) { tickerCache = m.ticker; tickerT = Infinity; }
  if (m.tags) tagIndex = m.tags;
  if (m.paintAll) { sprayDots.length = 0; reindexPaint(); }
  if (m.paint) for (const d of m.paint) { sprayDots.push(d); paintIndexDot(d); }
  if (m.glyphs) for (const [ch, mask] of m.glyphs) { paintGlyphMasks.set(ch, mask); GRID_ASKED.delete(ch); }
  for (const [key, mask] of m.faces) { if (paintMasks.size > 4000) paintMasks.delete(paintMasks.keys().next().value); paintMasks.set(key, mask); GRID_ASKED.delete(key); }
  if (m.homes) owned.homes = m.homes;
  if (m.signs) bizSigns = m.signs;
  if (m.league) Object.assign(league, m.league);
  if (m.snowMarks) gridAddMarks(m.snowMarks, snowMarks, snowMarkCells);
  if (m.iceTracks) gridAddMarks(m.iceTracks, iceTracks, iceTrackCells);
  if (mode === 'room') gridRoomApply(m); else room = null;
  if (m.buf) { gridShared = m.buf; gridUse(m.buf); const n = BG.length; CH = new Array(n).fill(' '); FOGS = new Uint8Array(n); FOGB = new Uint8Array(n); }
}
const GRID_ARRAYS = ['COL', 'BG', 'ZB', 'ZBG', 'FL', 'LAMPL', 'NOGLOW', 'BASE'];
function gridUse(from) { ({ COL, BG, ZB, ZBG, FL, LAMPL, NOGLOW, BASE } = from); }
// the same grid in new memory, for when a worker that was given up on might still be writing in the old
function gridMove() {
  const to = {};
  for (const k in gridShared) { const A = gridShared[k]; to[k] = new A.constructor(new SharedArrayBuffer(A.byteLength)); if (k !== 'ctl') to[k].set(A); }
  gridShared = to; gridUse(to);
}

// ---- things worked out once and kept that have to turn up on every thread in the same frame, or they'd flicker as the
// batches change hands: which parts of a wall are bare (graffiti-placement.js), a couple a frame, and the shapes of the
// letters painted on it (graffiti.js). Those come from drawing them on a canvas, which in a worker needs this thread for the font,
// and this thread may be waiting for that very worker: so a worker must never draw one itself. While the columns are being
// shared, whoever finds one missing asks for it and does without; it goes out to everyone with the next frame.
const GRID_ASKED = new Map();
function gridAsk(what) {
  const key = what.glyph || paintFaceKey(what.face);
  if (!GRID_ASKED.has(key)) { GRID_ASKED.set(key, what); if (typeof gridWorker !== 'undefined') postMessage(what); }
  return null;
}
function gridAnswer() {
  let faces = 0; paintMaskSpent = 0;
  for (const [key, { glyph, face }] of GRID_ASKED) {
    if (glyph) { if (!paintGlyphMasks.has(glyph)) paintGlyphMask(glyph); }
    else if (faces++ < PAINT_MASKS_A_FRAME) { paintMaskBudget = Math.max(1, paintMaskBudget); paintMaskT = T; const m = paintMask(...face, true); if (!m) continue; GRID.faces.push([key, m]); }
    else continue;
    GRID_ASKED.delete(key);
  }
}

// columns x0 to x1 of whatever you're in
function gridPaint(x0, x1) {
  if (mode !== 'room') return gridColumns(CITY, true, x0, x1, null);
  gridColumns(ROOMW, false, x0, x1, null); if (GRID_PIECES.paint) gridPiecesPaint(x0, x1);
}
// ---- the batches. ctl[0] is the frame and the next batch to take in one number, so a worker still on an old frame can't
// take one of this frame's; ctl[1 + batch] is the last frame that batch was finished for
const GRID_FRAMES = 0x1fffff, gridWide = () => Math.max(4, Math.ceil(cols / GRID_BATCHES)), gridCount = () => Math.ceil(cols / gridWide());
function gridTake(f, count) {
  const ctl = gridShared.ctl;
  for (;;) {
    const v = Atomics.load(ctl, 0), k = v & 1023;
    if (v >>> 10 !== f || k >= count) return -1;
    if (Atomics.compareExchange(ctl, 0, v, v + 1) === v) return k;
  }
}
const gridHasMiddle = k => Math.floor((cols >> 1) / gridWide()) === k; // (the batch that says what you're looking at: lookHit)
function gridWorkerFrame(m) {
  if (m.bell) gridBell = m.bell;
  gridApply(m);
  gridAsking = true;
  if (m.warm) { // its first: all of it, for practice, into a grid of its own. (Several times slower than the rest: nothing compiled or worked out yet)
    const own = {}; for (const k of GRID_ARRAYS) own[k] = gridShared[k].slice();
    gridUse(own);
    if (mode === 'room') { // (and then the street outside, for when you go out)
      gridPaint(0, cols);
      const kept = [mode, room, px, py, eye]; mode = 'walk'; [px, py] = room.ret || [N / 2, N / 2]; room = null; eye = 0.17;
      prepareSkyStars(); gridPaint(0, cols); [mode, room, px, py, eye] = kept;
    } else { prepareSkyStars(); gridPaint(0, cols); }
    gridUse(gridShared);
  }
  const count = gridCount(), wide = gridWide(), { ctl, chars, look } = gridShared;
  if (m.pieces !== undefined) GRID_PIECES.now = m.pieces;
  gridPiecesReady(mode === 'room' ? GRID_PIECES.now : null);
  let k, begun = false;
  while ((k = gridTake(m.f, count)) >= 0) {
    if (!begun) { begun = true; if (mode !== 'room') prepareSkyStars(); }
    const x0 = k * wide, x1 = Math.min(cols, x0 + wide);
    lookHit = null;
    gridPaint(x0, x1);
    for (let r = 0; r < rows; r++) for (let i = r * cols + x0, e = r * cols + x1; i < e; i++) chars[i] = CH[i].charCodeAt(0);
    if (gridHasMiddle(k)) { look[0] = lookHit ? 1 : 0; if (lookHit) { look[1] = lookHit.d; look[2] = lookHit.mx; look[3] = lookHit.my; } }
    Atomics.store(ctl, 1 + k, m.f);
  }
  GRID_PIECES.paint = null; if (mode === 'room') gridPiecesGlass(); if (m.prints) gridPiecesCheck(m.prints);
  Atomics.wait(gridBell, 0, m.f, GRID_STAY);
}
// a worker with nothing to do goes back to the browser, and Firefox has a timer on that: every five seconds it stopped all of
// them at once for a complete clean-up of the city each one holds, a tenth of a second with the frame waiting on it. So
// they wait for the next frame here instead, until the bell (the last frame sent) is rung for it. A page that's paused lets them go
const GRID_STAY = 1000; // ms
let gridBell = null;
const GRID_CHARS = Array.from({ length: 256 }, (_, k) => String.fromCharCode(k)); // (made once, not once a cell)
const gridChar = v => v < 256 ? GRID_CHARS[v] : GRID_CHARS[v] ??= String.fromCharCode(v);
// the columns of the city, or the room you're in: shared out if there are workers, else all here
function gridCity() {
  const s = GRID, start = performance.now(), here = mode === 'room';
  if (here) { prepareInteriorBattens(); prepareInteriorHanging(); } // (a room's ceiling lights, built the first time)
  s.room = here && s.live && !dream ? gridRoomText() : null;
  s.split = s.lagging = false; s.drawn = GRID_PIECES.paint = null;
  if (s.own && BG === s.own.BG) gridUse(s.own.of); // (overlapping, the last picture was put together in a grid of its own)
  const lag = gridLagCan();
  if (s.job) { if (lag && gridLagFits(s.job)) { if (gridLagged(s.job)) return; } else gridDrop(); }
  if (!s.live || !gridCan() || dream || here && !s.room || BG !== gridShared.BG || ZB !== gridShared.ZB) {
    if (s.live && !gridCan()) { gridStop(); s.tries = 0; } // (turned off in the menu)
    gridPaint(0, cols);
    if (!s.live) gridSample(performance.now() - start);
    return;
  }
  const f = gridNext(), count = gridCount(), mine = new Uint8Array(count);
  gridSend(f); gridPiecesReady(here ? GRID_PIECES.now : null);
  if (gridFinish(f, mine)) { gridStop(); gridMove(); }
  else if (lag) { gridLagOwn(); gridLagSend(); } // (this one's shown again next frame, and from then on they're a frame ahead)
  s.split = true;
}
const gridNext = () => GRID.frame = GRID.frame % GRID_FRAMES + 1;
// the workers set going on what's in front of you now
function gridSend(f) {
  const s = GRID;
  if (s.list.some(w => w.ready && !w.told)) s.sent = {}; // (a new one: everything again)
  s.faces = []; gridAnswer();
  const m = gridGather(s.sent); m.f = f;
  Atomics.store(gridShared.ctl, 0, f << 10);
  for (const w of s.list) if (w.ready) { m.warm = !w.told; w.told = true; w.postMessage(m); }
  Atomics.store(gridBell, 0, f); Atomics.notify(gridBell, 0);
  return m;
}
// this thread paints what nobody's taken yet, waits for what somebody has, and reads in the characters. True if a worker never finished
function gridFinish(f, mine) {
  const s = GRID, count = gridCount(), wide = gridWide(), { ctl, chars, look } = gridShared;
  let k;
  gridAsking = true;
  try { while ((k = gridTake(f, count)) >= 0) { mine[k] = 1; gridPaint(k * wide, Math.min(cols, (k + 1) * wide)); } } finally { gridAsking = false; }
  const waited = performance.now();
  let late = false;
  for (k = 0; k < count; k++) {
    if (mine[k]) continue;
    while (!late && Atomics.load(ctl, 1 + k) !== f) if (performance.now() - waited > s.late) late = true;
    const x0 = k * wide, x1 = Math.min(cols, x0 + wide);
    if (Atomics.load(ctl, 1 + k) !== f) { gridPaint(x0, x1); continue; } // (whoever took it has gone: done here instead)
    for (let r = 0; r < rows; r++) for (let i = r * cols + x0, e = r * cols + x1; i < e; i++) CH[i] = gridChar(chars[i]);
    if (gridHasMiddle(k)) lookHit = look[0] ? { d: look[1], mx: look[2], my: look[3] } : null;
  }
  s.wait = performance.now() - waited; s.drawn = gridPiecesDrawn(); GRID_PIECES.paint = null;
  return late;
}

// ---- a frame ahead (settings.overlap). Sharing the city out still leaves this thread
// everything else in the frame to do, with the workers idle meanwhile. Overlapped, they paint what's in front of you now
// while this thread puts together and shows the picture before it, whose city they've just finished. More frames, each
// shown one frame later.
// All of a picture has to be seen from the place its city was painted from. So render() is taken back there (gridLagged)
// from the moment the city's done until the frame's out (gridLagDone), and so are the cars near you, or they'd
// slide about over the road and the light their lamps throw on it. Everybody else is where they are now, a frame further on: nobody can tell.
const GRID_LAG_MODES = new Set(['walk', 'roof', 'elplat', 'drive', 'taxi', 'room']); // (not riding in, sailing or flying anything else that's drawn around you)
const GRID_LAG_JUMP = 1.5, GRID_LAG_OLD = 250; // units you can move and ms that can pass before the city painted ahead is no use
const gridLagCan = () => settings.overlap === true && GRID.live > 0 && gridCan() && !dream && !freecam && !cleanShot && !skateView && !chute && GRID_LAG_MODES.has(mode) && (mode !== 'room' || !!GRID.room) && BG === gridShared.BG && ZB === gridShared.ZB;
// (a room's def is a new one when its lights go on or off)
const gridLagFits = j => j.buf === gridShared && j.mode === mode && (mode !== 'room' || j.room === room && j.def === room.def) && j.chase === chaseOn && j.bumper === bumperOn && j.me === me && Math.hypot(rel(px - j.cam[0]), rel(py - j.cam[1])) < GRID_LAG_JUMP && Math.abs(eye - j.cam[6]) < GRID_LAG_JUMP && performance.now() - j.at < GRID_LAG_OLD;
const gridCam = () => [px, py, a, pitch, dx, dy, eye, tf, hor, projX, projY];
// where the numbers about your car (where it is, which way it's facing, how it's leaning) differ from the ones in `was`: put those in, and hand back what they were
function gridCarTo(car, was) { const now = {}; for (const k in was) if (typeof was[k] === 'number' && car[k] !== was[k]) { now[k] = car[k]; car[k] = was[k]; } return now; }
// the other cars close enough to see it on, and where each one is
const GRID_CARS_NEAR = 6;
const gridCarsNear = () => mode === 'room' ? [] : cars.filter(c => c !== me && Math.abs(rel(c.ex - px)) < GRID_CARS_NEAR && Math.abs(rel(c.ey - py)) < GRID_CARS_NEAR).map(c => [c, { x: c.x, y: c.y, ex: c.ex, ey: c.ey, hx: c.hx, hy: c.hy, laneYaw: c.laneYaw }]);
// a grid for the picture being put together, so the workers can have the shared one meanwhile
function gridLagOwn() {
  const s = GRID;
  if (s.own?.of !== gridShared) { s.own = { of: gridShared }; for (const k of GRID_ARRAYS) s.own[k] = new gridShared[k].constructor(gridShared[k].length); }
  for (const k of GRID_ARRAYS) if (k !== 'ZBG' || s.drawn) s.own[k].set(gridShared[k]);
  gridUse(s.own);
}
function gridLagSend() {
  const { live, yaw, fy, exact } = SMOOTH, f = gridNext(), m = gridSend(f);
  GRID.job = { f, v: m.v, lights: [carGlow, carGlowBox, sirenGlow], buf: gridShared, at: performance.now(), mode, room, def: room?.def, pieces: mode === 'room' ? GRID_PIECES.now : null, me, chase: chaseOn, bumper: bumperOn, cam: gridCam(), car: me && { ...me }, near: gridCarsNear(), smooth: { live, yaw, fy, exact } };
}
// the city painted ahead, `j`, finished off and made this frame's; and the next one begun. False if a worker let it down
function gridLagged(j) {
  const s = GRID, now = gridVars(), lights = [carGlow, carGlowBox, sirenGlow]; s.job = null;
  gridSetVars(j.v); [carGlow, carGlowBox, sirenGlow] = j.lights; prepareSkyStars(); // (the lights of the cars too, which have moved since: what this thread paints has to join up with what the others did)
  gridPiecesReady(j.pieces);
  let late; try { late = gridFinish(j.f, new Uint8Array(gridCount())); } finally { gridSetVars(now); [carGlow, carGlowBox, sirenGlow] = lights; prepareSkyStars(); }
  if (late) { gridStop(); gridMove(); s.drawn = null; return false; }
  gridLagOwn();
  s.back = { cam: gridCam(), exact: SMOOTH.exact };
  gridLagSend();
  [px, py, a, pitch, dx, dy, eye, tf, hor, projX, projY] = j.cam; Object.assign(SMOOTH, j.smooth);
  if (me && j.car) { s.back.car = me; s.back.was = gridCarTo(me, j.car); }
  s.back.near = j.near.map(([c, was]) => [c, gridCarTo(c, was)]);
  return s.split = s.lagging = true;
}
// the frame's out: back to where you really are. (The horizon and so on stay the shown picture's: that's what you're aiming at)
function gridLagDone() {
  const b = GRID.back; if (!b) return;
  GRID.back = null;
  [px, py, , pitch, , , eye] = b.cam; a = b.exact; dx = Math.cos(a); dy = Math.sin(a);
  if (b.car) Object.assign(b.car, b.was);
  for (const [c, was] of b.near) Object.assign(c, was);
}
// what's been painted ahead isn't wanted. No more of it's begun, and what has been is waited for, or it would turn up in the next
function gridDrop() {
  const s = GRID, j = s.job; s.job = null;
  if (!j || j.buf !== gridShared || !s.live) return;
  const ctl = gridShared.ctl, taken = Math.min(gridCount(), Atomics.exchange(ctl, 0, j.f << 10 | 1023) & 1023), start = performance.now();
  for (let k = 0; k < taken; k++) while (Atomics.load(ctl, 1 + k) !== j.f) if (performance.now() - start > s.late) { gridStop(); return gridMove(); }
}

// ---- starting them: once the pass has been slow for a while, a little after the city's up
function gridSample(ms) {
  const s = GRID;
  s.ms = s.n ? s.ms + (ms - s.ms) * 0.05 : ms; s.n++;
  if (s.n > 60 && s.ms > GRID_WORTH && !s.list.length && s.tries < 3 && !document.hidden && gridCan() && gridWanted()) gridStart();
}
function gridStart(count = gridWanted()) {
  const s = GRID; s.tries++;
  const src = URL.createObjectURL(new Blob([`self.gridWorker = true; (${gridWorkerPage})(); importScripts(${JSON.stringify(GRID_SRC)});`], { type: 'text/javascript' }));
  const one = () => { // (one after another: building a city is a second or two of work, and the first is some use alone)
    if (s.list.length >= count) return URL.revokeObjectURL(src);
    let w; try { w = new Worker(src); } catch (e) { s.off = true; return; }
    s.list.push(w); w.ready = w.told = false;
    w.onerror = e => { e.preventDefault?.(); s.off = true; gridStop(); };
    w.onmessage = e => {
      if (!s.list.includes(w)) return;
      if (e.data.glyph || e.data.face) return void gridAsk(e.data);
      if (e.data.pieces) return gridPiecesAnswer(w, e.data);
      if (e.data !== gridBuild()) { s.off = true; return gridStop(); } // (a newer version of the game than this page's: not the same city)
      w.ready = true; s.live++;
      one();
    };
  };
  one();
}
function gridStop() { const s = GRID; for (const w of s.list) w.terminate(); s.list.length = 0; s.live = 0; s.n = 0; s.ms = 0; s.sent = s.job = null; }
// a fingerprint of the city and of the code that paints it. (The bundle's fetched again for each worker, and there could be a new version by then)
function gridBuild() {
  let h = 2166136261; const add = v => { h = Math.imul(h ^ v, 16777619); };
  for (const f of [gridGather, gridApply, gridWorkerFrame, gridColumns, facade, baseFacade, floorCell, floorBaseCell, skyCell, roofTop, drawTerrainColumn, gridRoomApply, roomWall, roomFloor, roomCeil, gridRoomMade, gridPieceList, gridPiecePrint, gridPiecesPaint, buildRoom, drawBox, drawShape, drawArt]) { const s = f.toString(); for (let i = 0; i < s.length; i++) add(s.charCodeAt(i)); }
  add(GRID_VARS.length); add(trees.length);
  for (const name in ROOM_DEFS) for (const line of ROOM_DEFS[name].grid) for (let i = 0; i < line.length; i++) add(line.charCodeAt(i));
  for (let k = 0; k < N * N; k += 5) { add(map[k] * 4096); add(STY[k]); add(ROAD[k]); }
  return 'city ' + (h >>> 0).toString(36);
}

// ---- the worker's end. No page there: anything the bundle asks of one as it loads gets a stand-in that takes whatever
// is done to it. (Sent as text and run before the bundle, so it can't use anything outside itself.)
function gridWorkerPage() {
  const nothing = () => anything, own = new Map();
  // (a width of 8: a letter has a width, or there would be no end of columns)
  const anything = new Proxy(function () {}, {
    get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'length' ? 0 : k === 'width' ? 8 : k === 'then' ? undefined : k === 'prototype' ? t.prototype : anything,
    set: () => true, has: () => true, apply: nothing, construct: nothing,
  });
  const store = { getItem: () => null, setItem() {}, removeItem() {}, clear() {}, key: () => null, length: 0 };
  const page = new Proxy({}, { get: (t, k) => k === 'currentScript' ? null : k === 'hidden' ? true : own.has(k) ? own.get(k) : anything, set: (t, k, v) => (own.set(k, v), true) });
  const Nobody = class { observe() {} unobserve() {} disconnect() {} };
  const put = { window: self, document: page, localStorage: store, sessionStorage: store, innerWidth: 640, innerHeight: 360, devicePixelRatio: 1, screen: anything, history: anything,
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }), requestAnimationFrame: () => 0, cancelAnimationFrame() {}, setTimeout: () => 0, setInterval: () => 0,
    Audio: function () { return anything; }, Image: function () { return anything; }, HTMLElement: Nobody, Element: Nobody, MutationObserver: Nobody, ResizeObserver: Nobody, IntersectionObserver: Nobody,
    fetch: () => new Promise(() => {}), WebSocket: undefined, indexedDB: undefined, addEventListener() {}, removeEventListener() {} };
  for (const k in put) Object.defineProperty(self, k, { value: put[k], writable: true, configurable: true });
}
