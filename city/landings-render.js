// ===== landings, drawn and walked about on (landings.js has what's on each). Five kinds, one to each lobby with a lift,
// in that lobby's own materials. The doors are locked; E knocks. The lift's buttons are here too: E in the car opens
// them, then click a floor, or type its number (Enter if it could be the start of a longer one), L or R.
const LANDING_LOOK = { // wall and what's below the rail; the floor; the doors; the letters
  apts: { wall: [WHITE, 3.1], low: [WHITE, 2.4], rail: 0.95, floor: [GRAY, 1.9], door: [BLUE, 1.7], ink: C(WHITE, 14), light: 0.8 },
  hotel: { wall: [STONE, 3], low: [BRICK, 2.2], rail: 0.95, floor: [RED, 1.6], door: [BRICK, 1.5], ink: C(YEL, 13), light: 0.75, runner: YEL },
  tower: { wall: [STONE, 2.6], low: [STONE, 2.6], rail: 0, floor: [GRAY, 2.3], door: [BRICK, 1.8], ink: C(ORANGE, 14), light: 1 },
  freightlobby: { wall: [BRICK, 2], low: [BRICK, 2], rail: 0, floor: [GRAY, 1.3], door: [GRAY, 2.4], ink: C(YEL, 14), light: 0.75 },
  bellelobby: { wall: [YEL, 2.8], low: [BRICK, 1.5], rail: 1.05, floor: [BRICK, 1.4], door: [WHITE, 3.4], ink: C(YEL, 14), light: 0.75, runner: RED },
};
const LANDING_H = 3, landingKind = r => r.lobby?.kind || r.kind.replace(/^landing_/, '');
// the building, as a number: the same for every landing in it
const landingSite = r => { const c = r.cell || r.lobby?.cell; return c ? idx(Math.floor(c[0]), Math.floor(c[1])) : 7; };
const landingPlanOf = (kind, site, floor) => floor % 1 ? { kind, site, floor, doors: extraDoors(kind, site, floor), out: -1, home: [] } : ({ kind, // (between two floors: extra-floor.js)
  site, floor, doors: landingDoors(kind, site, floor), out: landingLampOut(site, floor), home: landingDoors(kind, site, floor).map(d => landingIn(site, floor, d.n, dayNum, tod)) });
const landingLamps = kind => [0.2, 0.52, 0.84].map(k => 1 + k * LANDINGS[kind].len);

// a side wall. y: along it from the lift's wall; side: -1 the left as you leave the lift, seen from above; ut: u as the
// text wants it (null: no lettering, for the look through the lift's doors)
function landingSide(i, y, ut, uStep, z, d, side, L, P) {
  const K = LANDING_LOOK[P.kind], fp = Math.max(uStep, d / projY);
  set(i, ' ', 0);
  // (each lamp's pool of light on the wall)
  let lit = 0; landingLamps(P.kind).forEach((ly, k) => { if (k !== P.out) lit += Math.max(0, 1 - Math.abs(y - ly) / 2.6) * 0.5; });
  for (const D of P.doors) {
    if (D.side !== side) continue;
    const x = y - D.y, ax = Math.abs(x), hw = D.w / 2;
    if (ax > Math.max(hw + 0.1, 0.5) || z > 2.6) continue;
    if (ut !== null && z > 2.2 && wallText(i, ut, uStep, z, d, D.name, Math.sign(ut) * D.y, 2.38, 0.15, 0.24, K.ink)) return true;
    if (ax > hw + 0.09 || z > 2.14) continue;
    if (ax > hw || z > 2.05) { BG[i] = P.kind === 'freightlobby' ? C(GRAY, 1.2 + lit) : P.kind === 'bellelobby' ? C(YEL, 3.4 + lit) : C(WHITE, 2.2 + L * 0.1 + lit); return true; } // the frame
    if (z < Math.max(0.025, fp * 0.6) && P.home[D.n] && (tod >= 18 || tod < 7)) { BG[i] = C(WARM, 9); return true; } // a light on in there
    if (D.ajar && z < 2.05 && x * side > hw - 0.3) { BG[i] = C(WARM, x * side > hw - 0.06 ? 4 : 10 - z * 1.2); return true; } // left open a hand's width, with the lights on inside
    let v = K.door[1] + L * 0.12 + lit * 0.7;
    const two = P.kind === 'bellelobby', leaf = two ? Math.abs(ax - hw / 2) : ax, half = two ? hw / 2 : hw;
    if (ax > hw - 0.035 || z > 2.02) v *= 0.45; // (set back in it)
    else if (P.kind === 'freightlobby') { v -= coveGroove(x, 0.28, 0.016, fp) * 1.1; if (Math.abs(z - 1.02) < 0.05 || Math.abs(z - 1.9) < 0.05) v += 0.8; } // sheet steel, on a rail
    else {
      if (two && ax < Math.max(0.01, fp * 0.5)) v *= 0.4;
      const px_ = Math.abs(leaf - half * 0.62), pz = Math.min(...[0.2, 0.92, 1.12, 1.88].map(e => Math.abs(z - e)));
      if ((px_ < 0.012 + fp * 0.3 && z > 0.2 && z < 1.88 && !(z > 0.92 && z < 1.12)) || (pz < 0.012 + fp * 0.3 && leaf < half * 0.62)) v *= 0.72; // two panels
    }
    if (Math.abs(x - side * (hw - 0.12)) < 0.035 + fp * 0.3 && Math.abs(z - 1.02) < 0.035 + fp * 0.3) { BG[i] = C(YEL, 9); return true; } // the handle
    if (P.kind !== 'freightlobby' && !two && Math.hypot(x, z - 1.52) < 0.022 + fp * 0.25) { BG[i] = C(WHITE, P.home[D.n] ? 7 : 3); return true; } // the spyhole
    BG[i] = C(K.door[0], v); return true;
  }
  const low = z < K.rail;
  let v = (low ? K.low : K.wall)[1] + L * 0.14 + lit;
  if (z < 0.12) v *= 0.55;
  if (K.rail && Math.abs(z - K.rail) < 0.03) { BG[i] = C(P.kind === 'bellelobby' ? YEL : WHITE, 3 + lit); return true; }
  if (P.kind === 'freightlobby') { const row = Math.floor(z / 0.15); v += hash(Math.floor(y / 0.3 + (row & 1) * 0.5), row, 61) * 0.6 - 0.3; if (z > 2.72 && z < 2.84) { BG[i] = C(GRAY, 1.5 + lit); return true; } } // brick, and a pipe
  else if (P.kind === 'tower') v -= coveGroove(y, 1.5, 0.016, fp) * 0.9;
  else if (P.kind === 'bellelobby') { if (low) v -= coveGroove(y, 0.6, 0.016, fp) * 0.6; else if (fp < 0.15) v += fract(y / 0.36) < 0.5 ? 0.35 : -0.15; } // panelling, and stripes above it
  else if (P.kind === 'hotel' && low) v -= coveGroove(y, 0.8, 0.016, fp) * 0.6;
  BG[i] = C((low ? K.low : K.wall)[0], v); return true;
}
// the far end: a window, and which floor this is over it
function landingEnd(i, x, ut, uStep, z, d, L, P) {
  const K = LANDING_LOOK[P.kind], ax = Math.abs(x);
  set(i, ' ', 0);
  if (ut !== null && z > 2.3 && !(P.floor % 1) && wallText(i, ut, uStep, z, d, `FLOOR ${P.floor + 1}`, Math.sign(ut) * LANDING_W / 2, 2.56, 0.17, 0.26, K.ink)) return true;
  if (ax < 0.62 && z > 0.85 && z < 2.27) {
    if (ax > 0.55 || z < 0.92 || z > 2.2 || ax < 0.025 || Math.abs(z - 1.6) < 0.025) { BG[i] = C(WHITE, 2.6 + L * 0.1); return true; }
    BG[i] = day > 0.15 ? C(rain > 0.3 || overcast > 0.6 ? GRAY : BLUE, 1.5 + day * 5 + (z - 1.6)) : C(BLUE, 0.8); // the sky
    if (day <= 0.5 && z < 1.35 && hash(Math.floor(x * 9), Math.floor(z * 11), P.site + P.floor) < 0.22) BG[i] = C(WARM, 7); // (and other people's lights)
    return true;
  }
  const low = z < K.rail; BG[i] = C((low ? K.low : K.wall)[0], ((low ? K.low : K.wall)[1] + L * 0.14) * (z < 0.12 ? 0.55 : 1)); return true;
}
function landingFloor(i, x, y, L, fp, P) {
  const K = LANDING_LOOK[P.kind]; let v = K.floor[1] + L * 0.16;
  set(i, ' ', 0);
  landingLamps(P.kind).forEach((ly, k) => { if (k !== P.out) v += Math.max(0, 1 - Math.hypot(x, y - ly) / 2.2) * 0.7; });
  if (K.runner !== undefined) { // a runner down the middle, or a border round the carpet
    const e = Math.abs(Math.abs(x) - 1.05) < 0.05; if (e) { BG[i] = C(YEL, 2.4 + L * 0.2); return true; }
    if (P.kind === 'bellelobby' && Math.abs(x) < 1) { BG[i] = C(RED, v + 0.3); return true; }
  }
  if (P.kind === 'apts' || P.kind === 'tower') v -= Math.max(coveGroove(x, P.kind === 'tower' ? 1 : 0.5, 0.008, fp), coveGroove(y, P.kind === 'tower' ? 1 : 0.5, 0.008, fp)) * 1.2;
  BG[i] = C(K.floor[0], v); return true;
}
function landingCeil(i, x, y, L, P) {
  const k = landingLamps(P.kind).findIndex(ly => Math.abs(y - ly) < (P.kind === 'tower' ? 0.7 : 0.28) && Math.abs(x) < (P.kind === 'tower' ? 0.12 : 0.28));
  set(i, ' ', 0);
  BG[i] = k >= 0 ? (k === P.out ? C(GRAY, 2.5) : C(P.kind === 'tower' || P.kind === 'apts' ? WHITE : WARM, 14)) : C(P.kind === 'freightlobby' ? GRAY : WHITE, (P.kind === 'freightlobby' ? 1.3 : 2.6) + L * 0.12);
  return true;
}
// from the car, through its open doors
function landingFromCar(i, x, z, su, sz, c) {
  const kind = room.lobby?.kind in LANDINGS ? room.lobby.kind : 'apts', P = (room.outside?.floor === c.pos ? room.outside : room.outside = landingPlanOf(kind, landingSite(room), c.pos));
  const q = liftLook(x, z, su, sz, LANDING_W / 2 - 1, LANDINGS[kind].len, LANDING_H), fp = (q.t + 0.6) / projX, L = Math.max(0, 1 - q.t / 30) * 9 * LANDING_LOOK[kind].light;
  if (q.face === 'floor') return landingFloor(i, q.u, 1 + q.t, L, fp, P);
  if (q.face === 'ceil') return landingCeil(i, q.u, 1 + q.t, L, P);
  if (q.face === 'back') return landingEnd(i, q.u, null, fp, q.z, q.t, L, P);
  return landingSide(i, 1 + q.t, null, fp, q.z, q.t, q.face === 'left' ? 1 : -1, L, P); // (facing out of the car, right's the left wall)
}
// the lift's doors out here, shut
function landingLiftShut(i, u, uStep, z, d, L) {
  const S = room.def.lift, x = u - LANDING_W / 2, ax = Math.abs(x), fp = Math.max(uStep, d / projY);
  set(i, ' ', 0);
  if (ax < S.half + 0.1 && z < S.top + 0.1) {
    const metal = S.style === 'brass' ? C(YEL, 3.6 + L * 0.3) : C(GRAY, 3 + L * 0.25);
    if (ax > S.half || z > S.top) { if (S.style === 'cage') { const s = Math.floor((u + z) * 5) & 1; BG[i] = C(s ? YEL : GRAY, s ? 6 : 0.6); } else BG[i] = metal; return true; } // the frame
    if (S.style === 'steel') { BG[i] = C(GRAY, 2.2 + L * 0.25 - (ax < Math.max(0.012, fp * 0.5) ? 1.4 : 0)); return true; }
    if (ax < 0.03 || z < 0.1 || Math.abs(z - 1.2) < 0.03 || Math.abs(fract(ax / 0.2) - 0.5) * 0.2 < Math.max(0.014, fp * 0.5)) { BG[i] = metal; return true; }
    BG[i] = C(BRICK, 0.7); return true; // the shaft, dark
  }
  if (Math.abs(ax - S.half - 0.28) < 0.05 && x > 0 && Math.abs(z - 1.15) < 0.08) { BG[i] = room.liftCar?.st === 'moving' ? C(ORANGE, 12) : C(WHITE, 5); return true; } // the button
  return landingEnd(i, 9, null, uStep, z, d, L, room.plan);
}
const landingLeft = (r, D) => { // what's outside a door, at the wall beside it
  const wall = D.side < 0 ? 1 : LANDING_W - 1, x = wall - D.side * 0.22, y = D.y + D.w / 2 + 0.32, out = [];
  if (D.mat) out.push({ ...BX(wall - D.side * 0.3, D.y, 0.22, 0.38, 0, 0.018, solid([BRICK, GREEN, GRAY][D.n % 3])), walk: true });
  if (D.left === 'parcel') out.push(BX(x, y, 0.16, 0.2, 0, 0.24, (i, t, L) => { BG[i] = C(WARM, (2.2 + L * 0.25) * shadeFace(HIT.face) * (Math.abs(HIT.v) < 0.03 ? 0.7 : 1)); set(i, ' ', 0); return true; }));
  if (D.left === 'shoes') for (const e of [-0.09, 0.09]) out.push({ ...BX(x, y + e, 0.14, 0.05, 0, 0.09, solid(D.n & 1 ? BRICK : BLUE)), walk: true });
  if (D.left === 'papers') for (const e of [0, 1, 2]) out.push({ ...BX(x, y + e * 0.02, 0.13, 0.17, e * 0.025, e * 0.025 + 0.022, solid(WHITE)), walk: true });
  if (D.left === 'tray') out.push({ ...BX(x, y, 0.17, 0.24, 0, 0.03, solid(GRAY, { bright: 1.5 })), walk: true }, { ...BX(x, y - 0.06, 0.08, 0.08, 0.03, 0.12, solid(WHITE, { bright: 1.5 })), walk: true });
  if (D.left === 'plant') out.push(POT_PLANT(x, y, 0.9, r.floorNo * 7 + D.n));
  return out;
};
ROOM_FLOORS.landing = (i, f, wx, wy, r, x, L) => landingFloor(i, wx - LANDING_W / 2, wy, L, eye * projY / (r - hor + 0.5) / projX, room.plan);
ROOM_CEILS.landing = (i, r, x, wx, wy) => landingCeil(i, wx - LANDING_W / 2, wy, 7, room.plan);
for (const kind in LIFT_KINDS) {
  const H = LANDINGS[kind].len + 2, name = 'landing_' + kind;
  ROOM_DEFS[name] = { grid: boxRoom(LANDING_W, H, { '1,0': 'E', '2,0': 'E', '3,0': 'E' }, false), light: LANDING_LOOK[kind].light, height: LANDING_H, floor: 'landing', ceil: 'landing', sign: false,
    footstepFloor: { hotel: 'carpet', bellelobby: 'carpet' }[kind] || 'tile', ex: LANDING_W / 2, exReach: 1.2, entry: [LANDING_W / 2, 1.6, Math.PI / 2], lift: { ...LIFT_KINDS[kind], show: 2.7 },
    liftWall: (i, u, uStep, z, d, mx, my, L) => landingLiftShut(i, Math.abs(u), uStep, z, d, L),
    wall: (i, u, uStep, z, d, mx, my, L) => {
      const w = Math.abs(u);
      if (my === H - 1) return landingEnd(i, w - LANDING_W / 2, u, uStep, z, d, L, room.plan);
      return landingSide(i, w, u, uStep, z, d, mx === 0 ? -1 : 1, L, room.plan);
    },
    props: r => { r.floorNo ??= 1; r.plan = landingPlanOf(kind, landingSite(r), r.floorNo); r.knocks = {}; return r.plan.doors.flatMap(D => landingLeft(r, D)); } };
  LOBBY_KINDS.add(name);
  liftDoorway(name);
}

// out of the car onto its floor
function enterLanding(lobby, car, chased, across = 0) {
  if (chased && wanted.stars && lobby.ret) { wanted.lastX = lobby.ret[0]; wanted.lastY = lobby.ret[1]; } // (they come up after you)
  enterRoom('landing_' + lobby.kind, { word: lobby.word, neon: lobby.neon, line: '', district: lobby.district, cell: lobby.cell, ret: lobby.ret, lobby, liftCar: car, floorNo: car.pos }, [LANDING_W / 2 + clamp(across, -0.6, 0.6), 1.6, Math.PI / 2]);
}
const landingDoorNear = () => room.plan?.doors.find(D => Math.abs(py - D.y) < D.w / 2 + 0.15 && (D.side < 0 ? px - 1 : LANDING_W - 1 - px) < 1 && Math.cos(a) * D.side > 0.3) || null;
const landingPrompt = () => { const D = landingDoorNear(); return D ? D.ajar ? 'E: go in' : `E: knock on ${D.name}` : ''; };
function landingUse() {
  if (mode !== 'room' || !room.plan) return false;
  const D = landingDoorNear(); if (!D || room.answer) return !!D;
  if (D.ajar) { enterExtra(); return true; } // (extra-floor-ui.js)
  const tries = room.knocks[D.n] || 0; room.knocks[D.n] = tries + 1;
  room.answer = { at: T + 1.1, says: landingAnswer(room.plan.kind, room.plan.site, room.floorNo, D.n, dayNum, tod, tries) };
  if (actx) for (const k of [0, 0.17, 0.34]) burst(actx.currentTime + k, 0.07, [filt('lowpass', 380)], 0.22);
  return true;
}
function stepLanding() { if (room.answer && T >= room.answer.at) { say(room.answer.says, 3); room.answer = null; } }

// ---- the buttons in the car
let liftEl = null, liftTyped = '';
function openLiftButtons() {
  const c = room.car;
  if (!liftEl) {
    liftEl = panel('liftbuttons');
    const css = document.createElement('style');
    css.textContent = '#liftbuttons .lifts button.blank{min-height:26px;opacity:.45}#liftbuttons .panel{width:auto;min-width:0;max-width:92vw}#liftbuttons .lifts{display:grid;gap:8px;justify-content:center}#liftbuttons .lifts button{font:inherit;min-width:52px;min-height:44px;padding:6px;cursor:pointer;color:inherit;background:#2a2a2e;border:1px solid #666}#liftbuttons .lifts button:hover,#liftbuttons .lifts button:focus-visible{border-color:#ff9a3c}#liftbuttons .lifts button[aria-current]{color:#ff9a3c;border-color:#ff9a3c}#liftbuttons .lifts button[data-typed]{background:#5a3a12}';
    document.head.append(css);
    liftEl.addEventListener('click', e => { const b = e.target.closest('[data-floor]'); if (b) liftGo(+b.dataset.floor); });
  }
  const cols = c.n > 24 ? 5 : c.n > 8 ? 4 : c.n > 4 ? 3 : 1, floors = Array.from({ length: c.n - 1 }, (_, k) => k + 1), rows = []; // (as they are in a lift: the roof at the top, the lobby at the bottom, each row left to right)
  for (let k = 0; k < floors.length; k += cols) rows.unshift(floors.slice(k, k + cols));
  const blank = row => c.extra != null && !extraAt(c) && liftExtraRow(c, cols) === row ? `<button data-floor="${c.extra}" class="blank" style="grid-column:1/-1" aria-label="No label"></button>` : ''; // (the one between two floors)
  const button = (k, wide) => `<button data-floor="${k}"${k === c.pos ? ' aria-current="true"' : ''}${liftTyped === String(k + 1) ? ' data-typed' : ''}${wide ? ' style="grid-column:1/-1"' : ''} aria-label="${k === 0 ? 'Lobby' : k === c.n ? 'Roof' : `Floor ${k + 1}`}">${liftLabel(k, c.n)}</button>`;
  showPanel(liftEl, `<h1>Floor${liftTyped ? ' ' + liftTyped : ''}</h1><div class="lifts" style="grid-template-columns:repeat(${cols},auto)">${button(c.n, true)}${rows.map((r, at) => blank(rows.length - at) + r.map((k, j) => button(k).replace('<button', j ? '<button' : '<button style="grid-column:1"')).join('')).join('')}${blank(0)}${button(0, true)}</div><p class="hint">type a number &middot; L lobby &middot; R roof &middot; E / Esc close</p>`);
}
const closeLiftButtons = () => { liftTyped = ''; hidePanel(liftEl); };
function liftGo(k) {
  closeLiftButtons();
  if (mode !== 'room' || room.kind !== 'lift' || room.car.st === 'moving') return;
  room.heldT = 0;
  if (extraAt(room.car)) k = 0; // (from up there it only goes to the lobby)
  if (k === room.car.pos) say('You\'re on it.', 2);
  liftSend(room.car, k); if (actx) sfxLift('press');
}
// keys while they're up (goods-ui.js panelKey asks); true if handled
function liftPanelKey(e) {
  if (liftEl?.style.display !== 'flex') return false;
  const c = room.car, n = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
  if (e.code === 'Escape' || e.code === 'KeyE') closeLiftButtons();
  else if (e.code === 'KeyL') liftGo(0);
  else if (e.code === 'KeyR') liftGo(c.n);
  else if (e.code === 'Backspace') { liftTyped = liftTyped.slice(0, -1); openLiftButtons(); }
  else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && liftTyped) liftGo(+liftTyped - 1);
  else if (n) { const [typed, go] = liftType(liftTyped, n[1], c.n); liftTyped = typed; if (go !== null) liftGo(go); else openLiftButtons(); }
  return true;
}
