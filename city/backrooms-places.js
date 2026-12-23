// ===== places in the backrooms, and the one looking at you (backrooms-peek.js has when, where and how).
// A furniture showroom, where the further in you go the further into the carpet everything's sunk. A hall of shop dummies,
// going the same way, who only ever turn to face you while you aren't looking. And a stack of chairs, up to the ceiling.
// All of it's fixed: the maze is the same every time, so they can be found again.
const PLACES = { showroom: [57.8, 34.2], dummies: [22.5, 46.5], chairs: [62, 13.6] }; // (where dev tools put you)

// ---- things built out of plain boxes: { x, y (from the thing's middle), z0, z1, hl, hw, an (turned), col, l }
function placeModel(x, y, parts, sink = 0, solid = null) {
  const boxes = parts.map(p => ({ ...boxAt(p.x, p.y, Math.cos(p.an || 0), Math.sin(p.an || 0), p.hl, p.hw, p.z0 - sink, p.z1 - sink), col: p.col, l: p.l, glow: p.glow })).filter(b => b.z1 > 0.01);
  for (const b of boxes) b.z0 = Math.max(0, b.z0); // (the rest of it's under the carpet)
  const top = Math.max(0, ...boxes.map(b => b.z1)), reach = Math.max(...boxes.map(b => Math.hypot(b.x, b.y) + Math.hypot(b.hl, b.hw))) + 0.1;
  return { x, y, reach, place: true, ...(solid && top > 0.15 && { box: boxAt(x, y, 1, 0, ...solid, 0, top) }),
    draw: (vx, vy) => { for (const b of boxes) drawBox({ ...b, x: vx + b.x, y: vy + b.y }, (i, t, L) => { BG[i] = b.glow ? C(b.col, b.l) : C(b.col, (b.l + L * 0.22) * shadeFace(HIT.face)); set(i, ' ', 0); return true; }); } };
}
const box_ = (x, y, z0, z1, hl, hw, col, l, more) => ({ x, y, z0, z1, hl, hw, col, l, ...more });
// a sofa w wide, facing south; an armchair's a narrow one
const loungeParts = (w, col) => [box_(0, 0.05, 0.08, 0.42, w / 2 - 0.16, 0.36, col, 3.4), box_(0, -0.34, 0.08, 0.86, w / 2, 0.12, col, 2.6), box_(-w / 2 + 0.09, 0.03, 0.08, 0.62, 0.09, 0.42, col, 2.9), box_(w / 2 - 0.09, 0.03, 0.08, 0.62, 0.09, 0.42, col, 2.9),
  box_(0, 0.43, 0.52, 0.64, 0.05, 0.005, WHITE, 9)]; // (and its tag)
const lampParts = () => [box_(0, 0, 0, 0.04, 0.16, 0.16, GRAY, 2), box_(0, 0, 0.04, 1.35, 0.018, 0.018, GRAY, 3), box_(0, 0, 1.3, 1.62, 0.2, 0.2, WARM, 11, { glow: true })];
const tableParts = () => [box_(0, 0, 0.36, 0.42, 0.55, 0.32, BRICK, 3.4), ...[-0.48, 0.48].flatMap(u => [-0.25, 0.25].map(v => box_(u, v, 0, 0.36, 0.03, 0.03, BRICK, 2)))];
// what's in the showroom, from the way in; sink: metres into the carpet; tag: what it says
const SHOWROOM = [
  { x: 60.2, y: 33.2, w: 2, col: GREEN, sink: 0, tag: '"Seats three." It\'s warm.' }, { x: 58.2, y: 30.2, lamp: true, sink: 0 }, { x: 60.3, y: 34.6, table: true, sink: 0.05 },
  { x: 62.9, y: 30.4, w: 0.95, col: BRICK, sink: 0.14, tag: '"Was $80. Was $80. Was $80."' }, { x: 64.2, y: 34.1, w: 2, col: BLUE, sink: 0.32, tag: '"As seen in your home."' }, { x: 62.6, y: 37.2, w: 0.95, col: GREEN, sink: 0.3, tag: '"Reserved." It has your name on it.' },
  { x: 66.2, y: 31.3, lamp: true, sink: 0.55 }, { x: 67.2, y: 36.4, w: 2, col: RED, sink: 0.5, tag: '"Do not lift."' }, { x: 68.4, y: 32.8, w: 0.95, col: BRICK, sink: 0.6, tag: 'The tag goes on down into the carpet.' },
  { x: 70.2, y: 30.3, w: 2, col: BLUE, sink: 0.76, tag: 'Only the top of it. There\'s a whole sofa under there.' }, { x: 70.3, y: 35.2, lamp: true, sink: 1.36 },
];
const showroomProps = () => SHOWROOM.map(s => ({ ...placeModel(s.x, s.y, s.lamp ? lampParts() : s.table ? tableParts() : loungeParts(s.w, s.col), s.sink, s.lamp ? [0.12, 0.12] : s.table ? [0.55, 0.32] : [s.w / 2, 0.42]), tag: s.tag }));
// the sign on its south wall
const SHOWROOM_SIGN = { x: 67, y: 40, text: 'EVERYTHING MUST STAY' };
function placesWall(i, u, uStep, z, d, mx, my) { // (after the wallpaper: backrooms.js)
  const S = SHOWROOM_SIGN; if (my !== S.y || mx < S.x - 3 || mx > S.x + 2 || py > S.y || z < 1.55 || z > 2.15) return false;
  const e = Math.abs(u) - S.x; if (Math.abs(e) > 2.9) return false;
  const bg = C(RED, 4.5); BG[i] = bg; set(i, ' ', 0);
  wallText(i, u, uStep, z, d, S.text, S.x * (Math.sign(u) || 1), 1.85, 0.26, 0.32, C(WHITE, 13), bg); return true;
}

// ---- the dummies: a whole one by the way in, and each one past it further gone
const DUMMIES = [[25.6, 46.4, 0], [28.2, 45.7, 0.12], [30.4, 47, 0.3], [27.2, 50.2, 0.42], [33.7, 46.1, 0.55], [30.6, 50.6, 0.72], [34.6, 50.3, 0.9], [37.6, 46.8, 1.08], [38.3, 51, 1.24], [34.4, 54, 1.38], [30.3, 54.2, 1.52]];
const dummyLook = () => figLook({ hair: 'bald', top: 'tee', bot: 'pants', col: Object.fromEntries(['hair', 'skin', 'top', 'inner', 'bot', 'belt', 'shoe'].map((k, j) => [k, [STONE, k === 'skin' || k === 'hair' ? 8.5 : 7 - j * 0.3]])) });
const dummyProps = () => { const look = dummyLook(); for (const k of ['BUCKLE', 'POCKET', 'BELT']) { look.base[FR[k]] = STONE; look.lvl[FR[k]] = 5.5; } return DUMMIES.flatMap(([x, y, sink], k) => [figProp(x, y, look, { z: -sink, h: 1.8, face: [Math.cos(k * 2.4), Math.sin(k * 2.4)], chat: false, still: true, dummy: true, light: 7 }), ...(sink < 1.5 ? [{ x, y, reach: 0.1, draw: () => {}, box: boxAt(x, y, 1, 0, 0.16, 0.16, 0, 1.8 - sink) }] : [])]); }; // (in your way, up to where they stop)
const placesSeen = (x, y, z) => placeOnScreen(x, y, z) && peekClear(room.grid, px, py, x, y);
function stepDummies() {
  for (const s of room.props) if (s.dummy) {
    const X = px - s.x, Y = py - s.y, d = Math.hypot(X, Y); if (d > 16 || d < 0.3) continue;
    const top = Math.max(0.1, 1.7 + s.z); if (placesSeen(s.x, s.y, top) || placesSeen(s.x, s.y, 0.1)) continue; // (you'd see it turn)
    s.face = [X / d, Y / d];
  }
}

// ---- the chairs
const CHAIR_HEAP = [62.5, 16.5];
function chairParts(x, y, z, an, over) { // (over: upside down)
  const c = Math.cos(an), s = Math.sin(an), at = (u, v) => [x + u * c - v * s, y + u * s + v * c], h = ([lo, hi]) => over ? [z + 0.85 - hi, z + 0.85 - lo] : [z + lo, z + hi];
  const p = (u, v, zz, hl, hw, l) => box_(...at(u, v), ...h(zz), hl, hw, BRICK, l, { an });
  return [p(0, 0, [0.42, 0.47], 0.21, 0.21, 4), p(0, -0.19, [0.55, 0.85], 0.21, 0.02, 3.4), ...[-0.18, 0.18].flatMap(u => [-0.18, 0.18].map(v => p(u, v, [0, 0.42], 0.018, 0.018, 2.6)))];
}
function chairHeapProps() {
  const parts = []; let n = 0;
  for (const [count, r, z] of [[7, 0.85, 0], [5, 0.62, 0.45], [4, 0.42, 0.88], [2, 0.24, 1.3], [1, 0.05, 1.74]]) for (let k = 0; k < count; k++, n++) { const t = k / count * Math.PI * 2 + n; parts.push(...chairParts(Math.cos(t) * r, Math.sin(t) * r, z + hash(n, 1, 821) * 0.08, hash(n, 2, 821) * 6.3, hash(n, 3, 821) < 0.45)); }
  return [{ ...placeModel(...CHAIR_HEAP, parts, 0, [0.95, 0.95]), chairs: true }];
}

// ---- E, by one of them
const PLACE_CHAIRS = ['You pull one. The ceiling moves.', 'You leave the chairs where they are.'];
function placeNear() {
  if (!inBackrooms()) return null;
  let best = null, at = 1.7;
  for (const s of room.props) if (s.tag || s.dummy || s.chairs) { const X = s.x - px, Y = s.y - py, d = Math.hypot(X, Y) - (s.chairs ? 0.8 : s.box?.hl > 0.8 ? 0.4 : 0); if (d < at && X * Math.cos(a) + Y * Math.sin(a) > 0) { at = d; best = s; } }
  return best;
}
const placePrompt = () => { const s = placeNear(); return !s ? '' : s.tag ? 'E: read the tag' : s.chairs ? 'E: take a chair' : 'E: look at it'; };
function placeUse() {
  const s = placeNear(); if (!s) return false;
  if (s.tag) say(s.tag, 4);
  else if (s.chairs) { say(PLACE_CHAIRS[Math.min(room.chairPulled || 0, 1)], 3); if (!room.chairPulled && actx) burst(actx.currentTime, 0.5, [filt('lowpass', 160)], 0.3); room.chairPulled = 1; }
  else say(s.z < -1 ? 'It\'s still going down.' : s.z ? 'It isn\'t standing in the floor. It stops there.' : 'Nobody. A shop dummy.', 3);
  return true;
}

// ---- the one looking at you. It's a prop with nowhere to be, till it's somewhere
const placeOnScreen = (x, y, z) => { const X = x - px, Y = y - py, d = X * Math.cos(a) + Y * Math.sin(a); if (d < 0.05 || Math.abs(-X * Math.sin(a) + Y * Math.cos(a)) > d * tf) return false; const r = hor - (z - eye) * projY / d; return r >= 0 && r < rows; };
const peekStand = (x, y) => [[-0.27, -0.27], [0.27, -0.27], [-0.27, 0.27], [0.27, 0.27]].every(([u, v]) => !peekWall(room.grid, x + u, y + v)) && !paintedAt(x, y) && Math.hypot(x - BACKSHOP.x, y - BACKSHOP.y) > 7 &&
  !room.props.some(p => p.box && inBox(p.box, x, y, 0.35));
let peekHushed = 0; // (0..1: how far the lights have stopped humming, which they do while you look at it: audio.js)
function stepPlaces(dt) {
  const on = inBackrooms();
  peekHushed += ((on && room.peek?.at?.looked > 0 && !room.peek.at.away ? 1 : 0) - peekHushed) * Math.min(1, dt * 5);
  if (!on || freecam) return;
  stepDummies();
  const P = room.peek ||= peekNew(), what = peekStep(P, dt, { grid: room.grid, you: { x: px, y: py }, heading: a, stand: peekStand, onScreen: placeOnScreen });
  const s = room.props.find(p => p.peeker), f = P.at; s.hidden = !f || P.dark > 0;
  if (f) { s.x = f.x; s.y = f.y; }
  if (what === 'dark') room.light = 0.16; else if (!P.dark && room.light != null) delete room.light;
}
// tall enough to stoop, bent sideways at the waist to see round, its arms down to its knees; and a face with nothing much on it but where it's looking
function drawPeeker(vx, vy) {
  const f = room.peek?.at; if (!f) return;
  const [ax, ay] = peekAcross({ x: px, y: py }, f.x, f.y, f.side), way = Math.sign(-dy * ax + dx * ay) || 1;
  const put = (i, col, l) => { BG[i] = C(col, l); set(i, ' ', 0); return true; };
  drawNoGlow = 1;
  try { drawShape(vx, vy, 0, 0.6, 2.42, (i, u_, z, du, dz) => {
    const u = u_ * way, bend = PEEK.head * clamp((z - 1) / (PEEK.headZ - 1), 0, 1) ** 1.6, wide = (half, at = 0) => Math.abs(u - at) < Math.max(half, du * 0.5), hx = PEEK.head, hz = PEEK.headZ, e = Math.hypot((u - hx) / Math.max(0.16, du * 0.6), (z - hz) / Math.max(0.24, dz * 0.6));
    if (e < 1) {
      if (du < 0.09 && Math.abs(z - hz - 0.03) < 0.05 && Math.abs(Math.abs(u - hx) - 0.065) < Math.max(0.03, du * 0.5)) return put(i, GRAY, 0); // eyes
      if (du < 0.035 && Math.abs(z - hz + 0.09) < Math.max(0.008, dz * 0.5) && Math.abs(u - hx) < 0.055) return put(i, BRICK, 1.5); // and a mouth, shut
      return put(i, WHITE, 9.5 - e * 2.5);
    }
    if (z > 1.84) return z < hz && wide(0.075, bend) ? put(i, WHITE, 5.5) : false; // the neck
    if (z > 0.95 && z <= 1.84) return wide(0.25 - Math.max(0, z - 1.66) * 0.6, bend) ? put(i, GRAY, 1) : z < 1.72 && (wide(0.06, bend + 0.31) || wide(0.06, bend - 0.31)) ? put(i, GRAY, 0.6) : false;
    if (z > 0.45 && (wide(0.05, 0.33) || wide(0.05, -0.33))) return put(i, z < 0.72 ? WHITE : GRAY, z < 0.72 ? 6 : 0.6); // hands
    return z <= 0.95 && (wide(0.07, 0.1) || wide(0.07, -0.1)) ? put(i, GRAY, 0.8) : false;
  }); } finally { drawNoGlow = 0; }
}
{ const shop = ROOM_DEFS.backrooms.props;
  ROOM_DEFS.backrooms.props = r => [...shop(r), ...showroomProps(), ...dummyProps(), ...chairHeapProps(), { x: 0, y: 0, reach: 1.5, hidden: true, peeker: true, draw: drawPeeker }];
}
// dev tools (dev.js, Other)
const placesDev = act => { const go = (x, y, an) => () => { closeDev(); devFree(); const S = BACKROOMS_SEAM; px = S.x - 0.3; py = S.y; a = 0; enterBackrooms(); [px, py, a] = [x, y, an]; };
  return `<div class="grp">in the backrooms</div><div class="bar">${act('Showroom', go(...PLACES.showroom, 0))}${act('Dummies', go(...PLACES.dummies, 0))}${act('Chairs', go(...PLACES.chairs, Math.PI / 2))}${act('Something looks at you', () => { if (!inBackrooms()) go(8, 42.5, 0)(); else closeDev(); (room.peek ||= peekNew()).wait = 0; })}</div>`; };
