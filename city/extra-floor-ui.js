// ===== the extra floor, walked about in (extra-floor.js has when it turns up and what's said). The flat is a deep copy
// of your nearest home, drawn the way a friend's is when you visit (room.guestHome), so nothing done in there can reach
// yours. room.extra marks it: E does nothing but talk to whoever lives there, look in the fridge, work the bathroom
// doors and leave; nothing can be put down (placeKey), and in multiplayer it's nobody's but yours (netRoomKey).
// With no home, it's a hotel room. The lift you leave by goes to the lobby.

// ---- the things that are different: drawn, never in the way, and nothing you can pick up, sell or trip over
const EXTRA_PICTURE = (() => { // a photo of the two of you by the sea. (Both of them are you)
  const w = 48, h = 28, chars = [], fg = [], bg = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let col = y < 12 ? C(CYAN, 9 - y * 0.2) : y < 17 ? C(BLUE, 6) : C(YEL, 8), ch = ' ', ink = C(WHITE, 12);
    if (y > 12 && y < 17 && (x * 3 + y * 7) % 11 < 2) ch = '~';
    for (const at of [17, 30]) {
      const dx = Math.abs(x + 0.5 - at);
      if (y >= 5 && y < 7 && dx < 3 || y >= 7 && y < 11 && dx < 3 && dx > 2.4) col = C(BRICK, 3);
      else if (y >= 7 && y < 12 && dx < 2.6) { col = C(ORANGE, 11); if (y === 8 && dx > 0.6 && dx < 2) { ch = '.'; ink = C(GRAY, 1); } if (y === 10 && dx < 1.2) { ch = '_'; ink = C(BRICK, 3); } }
      else if (y >= 12 && dx < (y < 14 ? 4 : 5)) col = C(RED, 7);
    }
    chars.push(ch); fg.push(ink); bg.push(col);
  }
  return { id: -1, w, h, chars: chars.join(''), fg, bg, title: 'By the sea' };
})();
// where one goes: the clear spot nearest to where you'd expect it, so it never lands on your own things. Worked out
// each time the room's furnished: put something where the plant is, and the plant's somewhere else
function extraSpot(r, thing) {
  const def = r.def, H = def.home || {}, hotel = def.hotelAmenities || {}, spots = Object.values(def.spots || {}).filter(Array.isArray);
  const by = thing === 'chair' ? H.dining || hotel.stove : thing === 'cat' ? H.sofa || hotel.sofa : H.tv || hotel.tv, wall = thing === 'photo';
  const id = { photo: 'f_frame', plant: 'f_plant', chair: 'f_chair', cat: 'f_lamp' }[thing], d = HOME_FURNITURE[id], out = [];
  const floor = (x, y) => r.grid[Math.floor(y)]?.[Math.floor(x)] === '.', solid = (x, y) => (wall ? '#' : '#W').includes(r.grid[y]?.[x] || ' '); // (not on the bathroom's wall: its sign's there)
  for (let y = 1; y < r.H - 1; y++) for (let x = 1; x < r.W - 1; x++) {
    if (!floor(x, y)) continue;
    if (wall) for (const [nx, ny] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { // on a wall with room to stand and look at it
      if (!solid(x - nx, y - ny)) continue;
      const p = { id, key: -1, x: x + 0.5 - nx * (0.5 - d.hy), y: y + 0.5 - ny * (0.5 - d.hy), a: nx ? nx < 0 ? Math.PI / 2 : -Math.PI / 2 : ny < 0 ? Math.PI : 0, z: 1.6 };
      if (![0.35, 0.75, 1.15].some(k => r.props.some(o => o.box && !o.walk && o.box.z1 > 0.9 && inBox(o.box, p.x + nx * k, p.y + ny * k, 0.25)))) out.push([Math.hypot(p.x - by[0], p.y - by[1]), p]);
    } else for (const [ox, oy] of [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]]) {
      const p = { id, key: -1, x: x + ox, y: y + oy, a: 0, z: 0 }, edge = Math.min(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([nx, ny]) => solid(x + nx, y + ny) ? 0 : 1));
      if (Math.hypot(p.x - def.entry[0], p.y - def.entry[1]) < 1.6 || spots.some(s => Math.hypot(p.x - s[0], p.y - s[1]) < 0.9)) continue;
      if (thing === 'chair') p.a = Math.atan2(by[1] - p.y, by[0] - p.x) - Math.PI / 2;
      out.push([Math.hypot(p.x - by[0], p.y - by[1]) + (thing === 'plant' ? edge * 3 : 0), p]);
    }
  }
  return out.sort((p, q) => p[0] - q[0]).map(e => e[1]).find(p => !furnishingFit(p, r.grid, r.props) && (!wall || !homeWallFixtureFit(p, r))) || null;
}
function extraProps(r) {
  const home = homeRecord(r), odd = extraOdd(home ? home.odd : r.kind === 'hotelroom' ? r.extra ? r.extra.odd : extraFloor.hotel : []);
  if (!odd.length || !(r.def.home || r.def.hotelAmenities)) return [];
  const placed = { ...r, props: r.props.slice() }, out = [];
  for (const thing of odd) {
    const p = extraSpot(placed, thing); if (!p) continue;
    const prop = thing === 'cat' ? ROOM_MODEL(p.x, p.y, (vx, vy) => drawAnimal(vx, vy, 0, 0.7, -vx, -vy, KITTEN_LOOK, fract(T / 6.3) < 0.04 ? 1 : 0, { light: 6 }), [0.2, 0.2, 0.7])
      : furnishingProp({ ...p, on: true, photo: 0, track: 0, ...(thing === 'photo' && { picture: EXTRA_PICTURE }) }, r);
    delete prop.furnishingKey; placed.props = [...placed.props, { ...prop, walk: false }]; // (so the next one keeps clear of it)
    out.push({ ...prop, walk: true, shotPermeable: true, extraThing: thing });
  }
  return out;
}
// actions.js enterRoom and home-furnishing-ui.js, once a room has everything else in it
function extraDress() {
  if (dream) return;
  if (room.extra) { room.props.push(...extraProps(room)); return; }
  const home = room.guestHome ? undefined : homeRecord(room) || (room.kind === 'hotelroom' ? null : undefined);
  if (home !== undefined && extraSettle(home)) saveGame();
  room.props.push(...extraProps(room));
}

// ---- through the door
function enterExtra() {
  const { lobby, liftCar: car } = room, door = room.plan.doors[0];
  const from = lobby.ret || [px, py], home = [...owned.homes].sort((p, q) => { const far = h => { const d = h.door || homeKerb(h.cell % N, Math.floor(h.cell / N)); return near(d[0], d[1], from[0], from[1]); }; return far(p) - far(q); })[0];
  const V = car.visit ??= { doing: extraDoing(tod), thing: extraThing(extraOdd(home ? home.odd : extraFloor.hotel), home?.pets || []), said: 0, new: true };
  const extra = { car, lobby, door, doing: V.doing, thing: V.thing, visit: V }, ret = lobby.ret || [px, py, 0];
  if (home) {
    const copy = JSON.parse(JSON.stringify(home)), kind = homeRoomKind(home.kind);
    copy.lights = {}; for (const p of copy.furnishings?.parts || []) if (p.id === 'f_lamp') p.on = true; // (they've the lights on)
    copy.odd = extraOdd([...(copy.odd || []), V.thing]); copy.door = null;
    enterRoom(kind, { word: 'HOME', ret: ret.slice(), cell: [home.cell % N, Math.floor(home.cell / N)], guestHome: copy, extra }, ROOM_DEFS[kind].entry);
    if (kind === 'bellehome') { const was = room.def.block; room.def = { ...room.def, block: (x, y) => x > 19.05 || !!was?.(x, y) }; } // (the balcony's locked: it'd be over somebody else's street)
  } else {
    extra.odd = extraOdd([...extraFloor.hotel, V.thing]);
    enterRoom('hotelroom', { lobby, suite: false, ret: ret.slice(), extra }, ROOM_DEFS.hotelroom.entry);
  }
  const them = extraResident(V.doing); if (them) { room.props.push(...them); room.extra.doing = them[0].resident; } // (no sink to stand at: they're watching the telly)
  room.tv = room.extra.doing === 'telly';
  if (V.new) { V.new = false; wrongAdd('extra'); if (V.thing) extraFloor.owed = { cell: home ? home.cell : null, thing: V.thing }; }
}
// and back out onto the landing, by the same door
function leaveExtra() {
  const { car, lobby, door } = room.extra;
  enterLanding(lobby, car, false);
  px = door.side < 0 ? 1.7 : LANDING_W - 1.7; py = door.y; a = door.side < 0 ? 0 : Math.PI;
}

// ---- them. Your look as you chose it, whatever face a policy's lent you
function extraResident(doing) {
  const look = figLook(netAppearanceOptions(playerAppearance || appearanceDefault())), H = room.def.home, hotel = room.def.hotelAmenities;
  const them = (x, y, o) => figProp(x, y, look, { still: true, resident: doing, ...o }); // (still: nothing happens to them, whatever you do)
  if (doing === 'washing') {
    const tap = roomTaps().findLast(t => t.prop.kitchen); if (!tap) return extraResident('telly');
    const nx = Math.round(-Math.sin(tap.prop.kitchen.angle)), ny = Math.round(Math.cos(tap.prop.kitchen.angle)); // (the way the kitchen faces)
    let d = 0.4; while (d < 1.2 && !roomOpen(tap.x + nx * d, tap.y + ny * d)) d += 0.04;
    if (!room.props.includes(tap.stream)) room.props.push(tap.stream);
    tap.on = true;
    return [them(tap.x + nx * d, tap.y + ny * d, { face: [-nx, -ny], tick: s => { s.face = T < (s.turned || 0) ? null : [-nx, -ny]; } })];
  }
  if (doing === 'telly') {
    const sofa = H?.sofa || hotel.sofa, seat = room.props.filter(p => p.seat && p.fx != null).sort((p, q) => Math.hypot(p.x - sofa[0], p.y - sofa[1]) - Math.hypot(q.x - sofa[0], q.y - sofa[1]))[0]; if (!seat) return null;
    room.props.splice(room.props.indexOf(seat), 1); // (taken)
    return [them(seat.x, seat.y, { pose: 'sit', seatZ: seat.h, face: [seat.fx, seat.fy] })];
  }
  const bed = room.props.find(p => p.furniture === 'bed'), b = bed.box, c = b.c, s = b.s, at = (u, v) => [bed.x + c * u - s * v, bed.y + s * u + c * v]; // (v: toward the foot)
  const side = b.hl > 0.7 ? -b.hl * 0.45 : 0, [x, y] = at(side, -b.hw * 0.05), [cx, cy] = at(side, b.hw * 0.3), top = room.def.home ? 0.55 : 0.58;
  return [them(x, y, { pose: 'asleep', z: top - 0.04, face: [-s, c] }), // the covers over them
    { ...ROOM_MODEL(cx, cy, (vx, vy) => coveRound(vx, vy, c, s, 0.4, b.hw * 0.62, top - 0.02, top + 0.36, 0.14, furnitureCloth(BLUE))), walk: true }];
}

// ---- E in there, and what it says it'll do
function extraReach() {
  if (nearExit()) return { kind: 'out' };
  const t = interactionFocus();
  if (t?.who?.resident) return { kind: 'talk', who: t.who };
  if (t?.kind === 'bathroom-door') return t;
  const bed = room.props.find(p => p.resident === 'asleep');
  if (bed && Math.hypot(px - bed.x, py - bed.y) < 2 && Math.cos(a) * (bed.x - px) + Math.sin(a) * (bed.y - py) > 0.3) return { kind: 'talk', who: bed };
  const f = room.def.spots?.fridge; if (f && Math.hypot(px - f[0], py - f[1]) < 1.1) return { kind: 'fridge' };
  return null;
}
function extraPrompt() {
  const t = extraReach();
  return !t ? '' : t.kind === 'bathroom-door' ? focusedInteractionPrompt(t) : { out: 'E: leave', talk: 'E: talk', fridge: 'E: open fridge' }[t.kind];
}
function extraUse() {
  const t = extraReach(); if (!t) return;
  if (t.kind === 'out') return leaveRoom();
  if (t.kind === 'bathroom-door') return bathroomDoorUse(t.who);
  if (t.kind === 'fridge') return say(extraFridge(room.guestHome?.fridge), 4);
  t.who.turned = T + 3; say(extraSays(room.extra.doing, room.extra.visit.said++), 4);
}

// ---- dev tools (dev.js, Other)
function extraDev(act) {
  const rested = extraFloor.day == null || dayNum - extraFloor.day >= EXTRA_GAP, owed = extraFloor.owed;
  return `<div class="grp">extra floor</div><p class="note">${extraFloor.due ? 'on your next ride' : rested ? `${(extraChance(wrong.woke ? wrong.level : 0) * 100).toFixed(1)}% a ride` : `not till day ${extraFloor.day + EXTRA_GAP} (today is ${dayNum})`}${owed ? `; waiting for you at home: ${owed.thing}` : ''}</p>
    <div class="bar">${act('On your next ride', () => { extraFloor.due = true; })}${act('Forget it all', () => { extraReset(); for (const h of owned.homes) delete h.odd; })}</div>`;
}
