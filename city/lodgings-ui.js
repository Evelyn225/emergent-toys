// ===== the rented room and Bernie, on screen (lodgings.js has the rules, rented-room.js the room): the rent book, her chair
// by the door, and how a new game begins. Nothing here opens by itself, and nothing here stops you walking off.

// ---- the rent book: on the table. What's due, paying it, handing back the key
let rentEl = null, rentLeaving = false;
function openRentBook(note = '') {
  const home = homeRecord(room); if (!home || home !== rentedRoom()) return;
  if (!rentEl) { rentEl = panel('rent-book'); rentEl.addEventListener('click', e => { const b = e.target.closest('[data-rent]'); if (b && !b.disabled) rentChoose(b.dataset.rent); }); }
  const r = home.rent ||= newRent(), row = (id, k, name, v, off = false) => `<button class="item" data-rent="${id}" ${off ? 'disabled' : ''}><span class="k">${k}</span><span>${name}</span><span class="lead"></span><span class="v">${v}</span></button>`;
  const part = r.owed && money < r.owed, days = r.due - dayNum;
  const state = r.owed ? `You owe ${fmt$(r.owed)}.${r.telly ? ` ${LANDLORD} has the telly till it's paid.` : ' Pay when you can.'}` : `Paid for ${days === 1 ? 'today' : `another ${days} days`}. ${fmt$(RENT)} a week, taken by itself.`;
  const elsewhere = owned.homes.length > 1;
  showPanel(rentEl, `<h1>Rent book</h1><p class="hint" role="status">${note || state}</p>${row('pay', 1, r.owed ? part ? 'Pay a week off' : 'Settle up' : 'Pay a week ahead', fmt$(r.owed && !part ? r.owed : RENT), money < RENT)}${elsewhere ? row('leave', 2, rentLeaving ? 'Hand back the key: sure?' : 'Hand back the key', 'your things go to your closet', !!r.owed) : ''}`);
}
function rentChoose(id) {
  if (id === 'leave') {
    if (!rentLeaving) { rentLeaving = true; return openRentBook(); }
    const [ok, line] = leaveRentedRoom(); rentLeaving = false; if (!ok) return openRentBook(line);
    hidePanel(rentEl); leaveRoom(); saveGame(); return say(line, 5);
  }
  rentLeaving = false; const [ok, line] = payRent(); if (ok) { saveGame(); if (actx) sfxUse('click'); }
  openRentBook(line);
}
function rentPanelKey(e) {
  if (rentEl?.style.display !== 'flex') return false;
  const n = /^(?:Digit|Numpad)([12])$/.exec(e.code);
  if (e.code === 'Escape' || e.code === 'KeyE') { rentLeaving = false; hidePanel(rentEl); } else if (n) rentEl.querySelectorAll('[data-rent]')[n[1] - 1]?.click();
  return true;
}
// the week's charge, and the one line about it, once there's nothing else going on
function stepLodgings() {
  if (!owned.homes.length) return;
  settleRent(mode === 'room' && room?.kind === 'rentroom' && !room.guestHome);
  if (rentNote && !sleep && !dream && !(wakeT > 0) && !wanted.stars && !(msgT > 0)) { say(rentNote, 6); rentNote = ''; }
  if (mapWaypoint?.id === 'bernie' && mapWaypoint.name !== 'Bernie, by your door' && bernieCoffee() >= 0 && bernieSpot()) berniePin('Bernie, by your door', bernieSpot());
  const who = SCENE_ACTORS.bernie;
  if (who.dead) { if (bernie.shot == null) { bernie.shot = dayNum; bernie.met = true; } else if (dayNum > bernie.shot && who.down) { for (const k in who) delete who[k]; } }
}

// ---- Bernie, on her chair. She's drawn, hit and mourned like the rest of the street's people (street-scenes-render.js)
SCENE_LOOKS.bernie = figLook({ hair: 'bun', top: 'long', col: { hair: [WHITE, 11], skin: [SKIN, 10], top: [MAG, 6], inner: [STONE, 13], bot: [WET, 5], shoe: [BRICK, 4] } });
const BERNIE_SEAT = .044, BERNIE_H = .165;
function bernieActor(add) {
  const s = owned.homes.length ? bernieSpot() : null; if (!s && !SCENE_ACTORS.bernie.dead) return;
  const near_ = s && near(px, py, s.x, s.y) < .45, hello = near_ && T - bernieSeen < 1.6 && T >= bernieSeen;
  add('bernie', !!s && bernieOut(), s || { x: 0, y: 0 }, BERNIE_H, s?.nx || 0, s?.ny || 0, (hello ? 'sitwave' : 'sit') + Math.round(BERNIE_SEAT / (BERNIE_H / FIG_TALL)));
}
FIG_POSES.sitwave = seat => ({ ...FIG_POSES.sit(seat), arms: [FIG_POSES.wave().arms[0], FIG_POSES.sit(seat).arms[1]] });
let bernieSeen = -99; // (when she last put a hand up: once, as you come by)
function drawBernieChair() {
  const s = owned.homes.length ? bernieSpot() : null; if (!s || !bernieOut() || SCENE_ACTORS.bernie.dead || near(px, py, s.x, s.y) > Math.min(vis, 6)) return;
  if (near(px, py, s.x, s.y) < .4 && T - bernieSeen > 60) bernieSeen = T;
  const [vx, vy] = R(s.x, s.y), z = outdoorGroundHeight(s.x, s.y), tx = -s.ny, ty = s.nx, at = (u, v) => [vx + tx * u + s.nx * v, vy + ty * u + s.ny * v];
  const rod_ = (u, v, a_, uu, vv, b_, r, sh) => { const [ax, ay] = at(u, v), [bx, by] = at(uu, vv); drawRod(ax, ay, z + a_, bx, by, z + b_, r, sh); };
  const box = (u, v, hl, hw, z0, z1, sh) => { const [x, y] = at(u, v); drawBox(boxAt(x, y, tx, ty, hl, hw, z + z0, z + z1), sh); };
  const steel = bareRound(GRAY, 3), web = (i, t, L) => solidCell(i, fract(HIT.u * 90) < .5 ? GREEN : STONE, (3 + L * .35) * shadeFace(HIT.face));
  for (const e of [-1, 1]) { rod_(e * .024, -.02, 0, e * .024, .022, .043, .0022, steel); rod_(e * .024, .022, 0, e * .024, -.024, .088, .0022, steel); }
  box(0, 0, .024, .022, .04, .0435, web); box(0, -.0235, .024, .0015, .058, .088, web);
  const [fx_, fy_] = at(.047, .004), cup = (u, v, zz, prof, sh) => { const [x, y] = at(u, v); coveLathe(x, y, z + zz, prof, sh); };
  drawBox(boxAt(fx_, fy_, tx, ty, .016, .016, z, z + .028), (i, t, L) => solidCell(i, SKIN, (3 + L * .3) * shadeFace(HIT.face) - coveGroove(HIT.w, .009, .0015, t / projX))); // a crate for a table
  cup(.042, .002, .028, [[0, 0], [0, .0045], [.022, .0045], [.024, .003], [.03, .003], [.03, 0]], (i, t, L) => solidCell(i, HIT.w > z + .051 ? STONE : GREEN, 4 + L * .3 * coveLight(HIT.nx, HIT.ny, HIT.nz))); // the thermos
  if (bernie.coffee === dayNum) cup(.053, .008, .028, [[0, 0], [0, .003], [.01, .004], [.01, 0]], bareRound(WHITE, 6)); // and what you brought her
}
const BERNIE_FACING = .88; // (looking right at her, she comes before whoever's passing: hud.js and actions.js ask twice)
function bernieNear(facing = .5) {
  if (mode !== 'walk' || body.z > .15 || freecam || !owned.homes.length || SCENE_ACTORS.bernie.dead || !bernieOut()) return false;
  const s = bernieSpot(); if (!s) return false;
  const vx = rel(s.x - px), vy = rel(s.y - py), d = Math.hypot(vx, vy);
  return d < .24 && (Math.cos(a) * vx + Math.sin(a) * vy) / d > facing;
}
const BERNIE_CAFES = new Set(['CAFE', 'COFFEE', 'DONUTS']); // (wherever does a coffee to take away)
// the pin on your map for her errand: the cafe, then (coffee in hand) back to her, then gone. Quietly: it's the map you've got, as you've got it
function berniePin(name = '', at = null) {
  mapWaypoint = at && { id: 'bernie', name, x: at.x, y: at.y }; MAP_NAV.path = null; MAP_NAV.routeFrom = null; MAP_NAV.next = 0;
}
function bernieUse(facing) {
  if (!bernieNear(facing)) return false;
  const talk = bernieTalk(), cafe = talk.cafe && !mapWaypoint && doors.filter(d => BERNIE_CAFES.has(d.sh?.word) && openAt(d.sh, tod)).sort((p, q) => near(p.x, p.y, px, py) - near(q.x, q.y, px, py))[0];
  if (cafe) berniePin('Coffee for Bernie', cafe); else if (mapWaypoint?.id === 'bernie' && bernie.coffee === dayNum) berniePin();
  saveGame(); say(talk.say, talk.t); return true;
}

// out of your own front door with her sat beside it, and you've never met: you come out looking her way, down the street (actions.js leaveRoom)
function bernieGlance() {
  if (bernie.met || !bernieOut() || SCENE_ACTORS.bernie.dead) return;
  const s = bernieSpot(); if (!s || near(s.x, s.y, px, py) > .6) return;
  const along = -s.ny * rel(s.x - px) + s.nx * rel(s.y - py) > 0 ? 1 : -1; a = Math.atan2(s.nx * along, -s.ny * along);
}

// ---- a new game: a week's rent paid, a bed you've just got up out of, and the city downstairs
// Which building: a lived-in street, somewhere to get a coffee a minute's walk off, room for Bernie by the door, and
// something to look at out of the window
function lodgingView(sh) { // how far you can see, straight out of the window, in cells
  const cell = SHOP.indexOf(sh), r = { cell: [cell % N, Math.floor(cell / N)], def: ROOM_DEFS.rentroom }, e = homeExterior(r), west = e.faces.west === 'west', y = Math.floor((e.y0 + e.y1) / 2);
  let far = 0; while (far < 24 && !(map[idx(worldCoord(west ? e.x0 - 1 - far : e.x1 + far), y)] > e.up)) far++;
  return far;
}
function lodgingPlaces() {
  const cafes = doors.filter(d => BERNIE_CAFES.has(d.sh?.word)), out = [];
  for (const d of doors) {
    if (d.sh.kind !== SHOP_APTS || d.use !== 'home' || !['midtown', 'brownstones', 'chinatown', 'downtown'].includes(d.dist) || homeAt(d.sh) || d.sh.belle) continue;
    const cafe = Math.min(...cafes.map(c => near(c.x, c.y, d.x, d.y))); if (cafe > 14 || cafe < 1.5) continue;
    if (!bernieSpotBy(d) || !free(d.x, d.y)) continue;
    const view = lodgingView(d.sh); if (view < 4) continue;
    const life = doors.filter(o => o.use !== 'home' && near(o.x, o.y, d.x, d.y) < 8).length;
    out.push({ d, view, cafe, life, score: (view > 20 ? 8 : Math.min(view, 14)) * .5 + Math.min(life, 12) * .6 - cafe * .25 });
  }
  return out.sort((p, q) => q.score - p.score);
}
function moveIn() {
  const best = lodgingPlaces().slice(0, 8); if (!best.length) return null;
  const { d } = best[Math.floor(Math.random() * best.length)], cell = SHOP.indexOf(d.sh);
  owned.homes.push(rentRow(cell, [d.x, d.y])); const home = rentedRoom();
  enterOwnHome(home); [px, py, a] = [4.5, 4.4, -2.72]; pitch = 0; // (up, and looking at the bed, the window and the morning)
  say(`Your first morning at ${d.sh.word}. One room, one window, and the first week's rent is paid.`, 7); firstStepsAgain();
  return 'room';
}
