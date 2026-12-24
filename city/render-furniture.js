// A room's furniture, drawn by the render workers along with the walls behind it (render-workers.js). Each piece is a
// function with things of its own shut inside, so it can't be sent. Instead a worker makes the room for itself, from what
// it was made from here and the same rolls of the dice (makeRoom), and has the same pieces in the same order.
// Whether they really are the same isn't taken on trust. Each side draws a piece small, from a couple of places, and adds up
// what it drew (gridPiecePrint); only a piece that comes out the same on every worker is left to them. The rest is
// drawn here as ever: people, whatever moves, whatever has changed since, and anything you can see through, which has to
// be drawn after the people behind it. And the few with words on them, which are laid out from whichever cell comes first.
// A piece that changes by itself, from something the workers aren't told of, has to be marked here: true, or a function that
// says whether it's doing it now. (One that isn't is only found out in its turn, some seconds later.)
const GRID_MADE = new WeakMap(); // a room: what it was furnished with when it was made
// made: the pieces, in an order both sides have. ok: a bit for each worker that has it the same. at: where it stood. own: it stays with this thread.
// now: the pieces the workers are told to draw. paint: the ones being painted at the moment. next: the next to be checked. gen: goes up when all have to be checked again
const GRID_PIECES = { room: null, made: [], ok: [], own: [], at: [], props: null, count: 0, has: null, now: null, key: '', paint: null, spans: new Float64Array(0), next: 0, gen: 0, beat: 0, lights: '', glass: new Map() };
const GRID_CHECK_MS = 1, GRID_CHECK_BEAT = 8; // ms a frame spent on checking when there's any to do; after that, one piece again every so many frames
function gridRolls(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const gridPieceList = R => [...GRID_MADE.get(R) || [], ...R.interiorBattens?.fixtures || [], ...R.interiorHanging?.fixtures || []].filter(p => !p.fig && !p.tick && !!(p.draw || p.box));

// ---- what a worker makes the room from
const gridFlat = o => o && Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v !== 'object' && typeof v !== 'function' || Array.isArray(v) && v.every(x => typeof x !== 'object')));
function gridRoomMake(R) {
  if (R.rolls === undefined || R.kind === 'stadium') return null; // (the ground's all the match)
  let home = null; try { home = !R.guestHome && homeRecord(R); home = home ? JSON.stringify(home) : null; } catch (e) {}
  return { make: true, lobby: gridFlat(R.lobby), home };
}
function gridRoomMade(m) { // (in a worker)
  const P = GRID_PIECES; P.made = []; P.now = null; P.glass.clear();
  if (!m.roomNew.make || !m.room) return {};
  const [{ name, over }, plain] = JSON.parse(m.room), { lobby, home } = m.roomNew;
  try {
    if (home) { const h = JSON.parse(home); owned.homes = [...owned.homes.filter(o => o.cell !== h.cell), h]; }
    const r = makeRoom(plain.kind, { ...plain, ...(lobby && { lobby }) }, plain.rolls);
    r.def = { ...ROOM_DEFS[name], ...over }; room = r; prepareInteriorBattens(); prepareInteriorHanging();
    P.made = gridPieceList(r); return r;
  } catch (e) { P.made = []; return {}; } // (then it's only the walls)
}

// ---- one piece, by itself
const gridNoWall = () => { WH.dn = 1; WH.sl = 0; WH.wc = 1; WH.off = 0; }; // (lettering on furniture goes by the last wall painted unless it says otherwise, and that's a different one on each thread)
const gridPieceDraw = p => p.draw ? p.draw(p.x - px, p.y - py, p) : drawBox({ ...p.box, x: p.box.x - px, y: p.box.y - py }, p.shade);
const GRID_PRINT = { cols: 48, rows: 28, grid: null, far: 30 }, gridBits = new Float32Array(1), gridBitsInt = new Int32Array(gridBits.buffer);
// what a piece says of itself: every number and word in it, bar what drawing it leaves there
const GRID_PIECE_NOT = new Set(['view', 'reach', 'gridReach', 'through', 'whole', 'hidden']);
function gridPieceSays(o, add, depth = 0) {
  for (const k in o) {
    const v = o[k]; if (GRID_PIECE_NOT.has(k)) continue;
    if (typeof v === 'number') { gridBits[0] = v; add(gridBitsInt[0]); } else if (typeof v === 'string') { for (let i = 0; i < v.length; i++) add(v.charCodeAt(i)); } else if (typeof v === 'boolean') add(v ? 1 : 2);
    else if (v && typeof v === 'object' && depth < 5 && !(v instanceof Map) && !(v instanceof Set)) gridPieceSays(v, add, depth + 1);
  }
}
// what it looks like, as a number: from two sides, and small. null if you can see through it or it has words on it (whole), looked into the first time
function gridPiecePrint(p, first) {
  const G = GRID_PRINT, n = G.cols * G.rows, far = G.far;
  G.grid ||= { CH: new Array(n), COL: new Uint8Array(n), BG: new Uint8Array(n), ZB: new Float32Array(n), ZBG: new Float32Array(n), FL: new Uint8Array(n), NOGLOW: new Uint8Array(n), LAMPL: new Uint8Array(n) };
  const was = [cols, rows, CH, COL, BG, ZB, ZBG, FL, NOGLOW, LAMPL, px, py, a, dx, dy, eye, tf, hor, projX, projY, FAR.on, lodDither, CLIP0, CLIP1];
  const here = [px, py, a], glass = first === 1; let h = 2166136261, seen = false, words = false; const add = v => { h = Math.imul(h ^ v, 16777619); };
  const look = (x, y, away, an, back) => {
    a = an; dx = Math.cos(a); dy = Math.sin(a); px = x - dx * away; py = y - dy * away;
    CH.fill(back ? 'x' : 'o'); COL.fill(back ? 37 : 85); BG.fill(back ? 36 : 84); ZB.fill(far); ZBG.fill(far); FL.fill(1); NOGLOW.fill(0);
    gridNoWall(); drawnThrough = drawnWords = false; gridPieceDraw(p); if (glass && drawnThrough) seen = true; if (glass && drawnWords) words = true;
  };
  try {
    ({ CH, COL, BG, ZB, ZBG, FL, NOGLOW, LAMPL } = G.grid); cols = G.cols; rows = G.rows; FAR.on = null; lodDither = 0; CLIP0 = 0; CLIP1 = Infinity;
    tf = 1; projX = cols / 2; projY = projX * 0.55; hor = rows / 2 - 3; eye = 1.6;
    const x = p.draw ? p.x : p.box.x, y = p.draw ? p.y : p.box.y;
    if (p.gridReach === undefined) { // how far it goes from its middle: measured the once, from the same place on every thread
      if (!p.draw) p.gridReach = Math.hypot(p.box.hl, p.box.hw);
      else {
        const real = drawBox; let r = p.radius ?? 1; px = x - 3; py = y; a = 0; dx = 1; dy = 0; ZB.fill(far);
        drawBox = (b, ...o) => { r = Math.max(r, Math.hypot(b.x - 3, b.y) + Math.hypot(b.hl || 0, b.hw || 0) + 0.1); return real(b, ...o); };
        try { gridPieceDraw(p); } finally { drawBox = real; }
        p.gridReach = r;
      }
    }
    const away = clamp(p.gridReach, 0.6, 4) + 0.5, [hx, hy, ha] = here;
    if (first) gridPieceSays(p, add);
    // (something that goes all round the room is looked at from where you are as well)
    for (const [vx, vy, back, an] of [[x, y, away, 0.7], [x, y, away, 3.9], ...(p.gridReach > 4 ? [[hx, hy, 0, ha], [hx, hy, 0, ha + 2.4]] : [])]) {
      look(vx, vy, back, an, false);
      if (seen) return null;
      let sum = 0;
      for (let i = 0; i < n; i++) {
        if (ZB[i] !== far || ZBG[i] !== far || CH[i] !== 'o') { add(i); add(CH[i].charCodeAt(0)); add(COL[i]); add(BG[i]); gridBits[0] = ZB[i]; add(gridBitsInt[0]); gridBits[0] = ZBG[i]; add(gridBitsInt[0]); add(NOGLOW[i]); sum++; } else if (glass && (BG[i] !== 84 || COL[i] !== 85)) return null;
      }
      if (glass && sum) { // over something else, would it be any different?
        const ch = CH.slice(), col = COL.slice(), bg = BG.slice(), z = ZB.slice();
        look(vx, vy, back, an, true);
        for (let i = 0; i < n; i++) if (z[i] !== ZB[i] || z[i] !== far && (ch[i] !== CH[i] || col[i] !== COL[i] || bg[i] !== BG[i])) return null;
      }
    }
    if (words) { p.whole = true; return null; }
    return h;
  } finally { [cols, rows, CH, COL, BG, ZB, ZBG, FL, NOGLOW, LAMPL, px, py, a, dx, dy, eye, tf, hor, projX, projY, FAR.on, lodDither, CLIP0, CLIP1] = was; }
}

// ---- this thread: some to be checked with this frame, and which of them the workers are to draw
const gridPiecesAgain = () => { const P = GRID_PIECES; P.gen++; P.next = 0; P.ok.fill(0); };
function gridPiecesGather(m, sent, fresh) {
  const P = GRID_PIECES, R = room;
  if (fresh || P.room !== R) {
    P.room = R; P.glass.clear(); P.made = m.roomNew?.make ? gridPieceList(R) : []; P.props = null; P.now = null; P.key = '';
    P.ok = new Uint32Array(P.made.length); P.own = P.made.map(p => !!(p.here === true || p.bathroomDoor || p.hotelLift || p.apartmentLift)); P.at = P.made.map(p => [p.x, p.y]);
    gridPiecesAgain();
  }
  if (P.props !== R.props || P.count !== R.props.length) { P.props = R.props; P.count = R.props.length; P.has = new Set(R.props); }
  if (P.glass.size) { gridPiecesSeen(P.glass); P.glass.clear(); } // (found out while painting)
  const home = homeRecord(R), lights = home ? JSON.stringify(home.lights) : ''; if (lights !== P.lights) { P.lights = lights; gridPiecesAgain(); } // (someone else can switch them)
  const n = P.made.length; if (!n) { if (sent.pieces !== null) m.pieces = sent.pieces = null; return; }
  const moving = furnishingPlacement?.part?.key, there = k => { const p = P.made[k], [x, y] = P.at[k]; return !P.own[k] && !p.through && !p.whole && !p.hidden && !(p.here && p.here()) && p.x === x && p.y === y && P.has.has(p) && !(moving != null && p.furnishingKey === moving); };
  const check = [], one = k => {
    if (!there(k)) return;
    let h = null; try { h = gridPiecePrint(P.made[k], P.ok[k] ? 0 : 1); if (h === null && !P.made[k].whole) P.made[k].through = true; } catch (e) { P.own[k] = true; }
    if (h === null) P.ok[k] = 0; else check.push([k, h, !P.ok[k]]);
  };
  if (P.next < n) { const start = performance.now(); while (P.next < n && performance.now() - start < GRID_CHECK_MS) one(P.next++); } else if (++P.beat % GRID_CHECK_BEAT === 0) one((P.beat / GRID_CHECK_BEAT) % n);
  if (check.length) m.prints = { gen: P.gen, check };
  // (blood and puddles go on the floor before the furniture does)
  const all = (1 << GRID.list.length) - 1, wet = pools.length && pools.some(b => b.at === bloodRoomKey()) || puddles.length && puddles.some(q => q.at === placeKey()), now = [];
  if (GRID.list.every(w => w.ready) && !wet) for (let k = 0; k < n; k++) if (P.ok[k] === all && there(k)) now.push(k);
  const key = now.join(); if (key !== P.key || !P.now) { P.key = key; P.now = now; }
  if (sent.pieces !== P.now) m.pieces = sent.pieces = P.now;
}
function gridPiecesSeen(list) { for (const [k, what] of list) { if (what & 1) GRID_PIECES.made[k].through = true; if (what & 2) GRID_PIECES.made[k].whole = true; } }
function gridPiecesAnswer(w, { gen, pieces, glass }) {
  if (glass) { if (glass.room === GRID_PIECES.room?.rolls) gridPiecesSeen(glass.list); return; }
  const P = GRID_PIECES, bit = 1 << GRID.list.indexOf(w); if (gen !== P.gen) return;
  for (const [k, same] of pieces) if (same) P.ok[k] |= bit; else P.ok[k] &= ~bit;
}
// ---- a worker: the same ones drawn here
// (glass, or words, that didn't show in the check from where that looks)
function gridPiecesGlass() { const P = GRID_PIECES; if (P.glass.size) { postMessage({ pieces: [], glass: { room: room.rolls, list: [...P.glass] } }); P.glass.clear(); } }
function gridPiecesCheck({ gen, check }) {
  const P = GRID_PIECES;
  postMessage({ gen, pieces: check.map(([k, h, first]) => { let mine = null; try { if (P.made[k]) mine = gridPiecePrint(P.made[k], first ? 2 : 0); } catch (e) {} return [k, mine === h]; }) });
}

// ---- either: painting them, in columns x0 to x1 with the walls just done
// first, for the frame: which columns each could be in
function gridPiecesReady(list) {
  const P = GRID_PIECES; P.paint = list?.length ? list : null; if (!P.paint) return;
  if (P.spans.length < P.made.length * 2) P.spans = new Float64Array(P.made.length * 2);
  for (const k of list) {
    const p = P.made[k], x = (p.draw ? p.x : p.box.x) - px, y = (p.draw ? p.y : p.box.y) - py, r = p.gridReach, f = dx * x + dy * y, l = -dy * x + dx * y;
    let c0 = 0, c1 = cols;
    if (f + r < 0.02 || f - r > vis) c1 = -1;
    else if (f - r > 0.05) { const lo = l - r, hi = l + r; c0 = Math.floor(cols / 2 + lo * projX / (lo < 0 ? f - r : f + r)) - 1; c1 = Math.ceil(cols / 2 + hi * projX / (hi > 0 ? f - r : f + r)) + 2; }
    P.spans[k * 2] = c0; P.spans[k * 2 + 1] = c1;
  }
}
function gridPiecesPaint(x0, x1) {
  const P = GRID_PIECES;
  for (let r = 0; r < rows; r++) ZBG.set(ZB.subarray(r * cols + x0, r * cols + x1), r * cols + x0); // (render: how far off the background is)
  farColumns(x0, x1); CLIP0 = x0; CLIP1 = x1;
  gridNoWall();
  try { for (const k of P.paint) if (P.spans[k * 2] < x1 && P.spans[k * 2 + 1] > x0) { drawnThrough = drawnWords = false; gridPieceDraw(P.made[k]); if (drawnThrough || drawnWords) P.glass.set(k, P.glass.get(k) | (drawnThrough ? 1 : 0) | (drawnWords ? 2 : 0)); } } finally { CLIP0 = 0; CLIP1 = Infinity; FAR.on = null; }
}
const gridPiecesDrawn = () => { const P = GRID_PIECES; return P.paint ? new Set(P.paint.map(k => P.made[k])) : null; };

// (a worker's ready once all of the bundle has run, and this is the end of it)
if (typeof gridWorker !== 'undefined') { onmessage = e => gridWorkerFrame(e.data); postMessage(gridBuild()); }
