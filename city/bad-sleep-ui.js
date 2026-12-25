// ===== the bad dream itself (bad-sleep.js has the odds, the signs and the doors). The city you wake into is the real one,
// stopped: the world's own steps don't run (main.js), the clock and the sky hold at 7:00, and the traffic and the crowd are put
// by till you wake (dreamHide). All you can do is walk, look, go through doors and lie down, so there's nothing to undo.
//
// dream: { t: how long you've been up, seed, out: been out of the bedroom yet, bed: the room you started in, at: where you
// lay, door: the street outside it, way: the door that goes back to it now, sign: what's over that, from: where you came
// into this room, words/rooms: what each shop's called and has in it, names: every shop's name, folk, away: what's hidden }
const DREAM_WAY = { near: 10, far: 30 }; // (how far off the way back is, in tens of metres)
const DREAM_FOLK = { n: 6, near: 0.75, far: 2.6, lost: 4.5, wait: 2.5 };
let dreamDrawing = false; // (drawing one of them: nobody else is drawn, figures.js)

// shops with their name up over the door you'd go in by: the way back has to be one you can read from the street
const dreamSigned = d => ARCH_DETAILS.some(o => o.kind === 'fascia' && SHOP[o.ownerCell] === d.sh && o.nx * d.nx + o.ny * d.ny < 0);
const dreamHide = () => [cars, people, footCops].map(list => [list, list.splice(0)]);
function dreamBegin() { // the night's passed and you're in your room, the screen black (actions.js stepSleep)
  const lobby = room.lobby || room, hs = homeSpot(), bed = room.props.filter(p => p.furniture === 'bed').sort((p, q) => Math.hypot(p.x - px, p.y - py) - Math.hypot(q.x - px, q.y - py))[0];
  const ret = lobby.ret || nearestDoor(px, py, () => true, 99) && [px, py, 0], street = d => near(d.x, d.y, ret[0], ret[1]);
  const signs = doors.filter(d => d.sh.kind !== SHOP_APTS && d.sh.kind !== SHOP_SHUT && !d.sh.islandCabin && !d.sh.stadium && !d.sh.base && d.sh !== SHOP[idx(...(lobby.cell || [0, 0]))]);
  dream = { t: 0, seed: 1 + Math.floor(Math.random() * 1e6), out: false, bed: room, at: [px, py], bedAt: hs === 'bed' || !bed ? [px, py] : [bed.x, bed.y], door: ret.slice(),
    sign: room.lobby ? room.lobby.word : homeRecord(room) ? 'HOME' : room.word, from: null, words: new Map(), rooms: new Map(), names: [...new Set(signs.map(d => d.sh.word))], folk: [], away: dreamHide(), held, pose: [px, py, a] };
  held = -1; fx.skating = false;
  const wrongSign = d => dreamSigned(d) && d.sh.word !== dream.sign; // (a hotel's own sign on another hotel wouldn't look out of place)
  const pickOne = list => list[Math.floor(Math.random() * list.length)];
  dream.way = pickOne(signs.filter(d => street(d) > DREAM_WAY.near && street(d) < DREAM_WAY.far && wrongSign(d))); // (within a walk of your own front door)
  if (!dream.way) { // (an island, say: nothing for miles. You come out somewhere that has a street)
    const d = pickOne(signs.filter(d => d.dist === 'midtown')); dream.door = [d.x, d.y, Math.atan2(d.ny, d.nx)];
    dream.way = pickOne(signs.filter(e => { const far = near(e.x, e.y, d.x, d.y); return far > DREAM_WAY.near && far < DREAM_WAY.far && wrongSign(e); }));
  }
}
// waking up: you close your eyes (or you've died, or it's been five minutes), and it's the real one
function dreamWake() { if (dream && !sleep?.waking) { body.seat = null; sleep = { t: 0, waking: true }; } }
function dreamOver() { // ...at the black: everything back where it was
  const d = dream; if (!d) return;
  dream = null;
  for (const [list, was] of d.away) list.unshift(...was);
  room = d.bed; mode = 'room'; [px, py, a] = d.pose; pitch = 0; roofLot = null; body.z = body.vz = body.mx = body.my = 0; body.seat = null;
  transitSync(); badSleepOver(dayNum - 1); dreamFind(); held = d.held; saveGame(); // (in your bag, not your hand)
}

// ---- every frame, in place of the world (main.js)
function stepDream(dt) {
  if (sleep) return;
  dream.t += dt; stepParticles(dt); stepSteam(dt);
  if (dream.t >= BAD_SLEEP.wake) return dreamWake();
  if (mode !== 'walk') { dream.folk.length = 0; return; }
  const F = DREAM_FOLK, facing = f => { const ex = rel(px - f.x), ey = rel(py - f.y), d = Math.hypot(ex, ey) || 1; f.facing = [ex / d, ey / d]; return d; };
  const seen = (x, y) => lineOfSight(px, py, x, y) && wrongInView(x, y, near(x, y, px, py));
  const spot = (lo, hi, unseen) => { for (let k = 0; k < 12; k++) { // up a kerb, not on top of another
    const an = Math.random() * Math.PI * 2, d = lo + Math.random() * (hi - lo), x = px + Math.cos(an) * d, y = py + Math.sin(an) * d;
    if (wrongClear(x, y) && pedOnPavement({ x, y }) && !dream.folk.some(f => near(f.x, f.y, x, y) < 0.4) && !(unseen && seen(x, y))) return [worldCoord(x), worldCoord(y)];
  } return null; };
  if (dream.folk.length < F.n) { const at = spot(F.near, F.far, dream.streetT > 0.5); if (at) dream.folk.push({ x: at[0], y: at[1], away: 0, look: figStreetLook(Math.random() * 1e9 | 0, GRAY, GRAY) }); }
  dream.streetT += dt;
  dream.folk = dream.folk.filter(f => {
    const d = facing(f), look = seen(f.x, f.y);
    if (look) { f.away = 0; return true; }
    if (d > F.lost) return false;
    if ((f.away += dt) > F.wait && d > F.near * 1.5) { // nearer, while your back's turned
      f.away = 0; // (somewhere a little different each time: with only the one spot to try, a wall or the road there held them for good)
      const r = Math.max(F.near, d * (0.55 + Math.random() * 0.25)), an = Math.atan2(-f.facing[1], -f.facing[0]) + (Math.random() - 0.5) * 0.5, x = px + Math.cos(an) * r, y = py + Math.sin(an) * r;
      if (wrongClear(x, y) && pedOnPavement({ x, y }) && !seen(x, y)) { f.x = worldCoord(x); f.y = worldCoord(y); }
    }
    return true;
  });
}
function drawDream(R) { // (city-sprites.js, with the people)
  if (!dream) return;
  dreamDrawing = true;
  try { for (const f of dream.folk) drawFigure(...R(f.x, f.y), walkGround(f.x, f.y), 0.175, f.facing?.[0] || 0, f.facing?.[1] || 1, f.look, 'stand'); } finally { dreamDrawing = false; }
}
// nothing but your footsteps and the lights (audio.js)
const dreamMix = mix => { for (const k in mix) mix[k] = k === 'fluorescent' ? (mode === 'room' ? 0.5 : 0.12) : 0; };

// ---- E, and what it'll do
function dreamReach() {
  if (mode === 'walk') {
    const f = dream.folk.find(f => { const d = near(f.x, f.y, px, py); return d < 0.4 && wrongInView(f.x, f.y, d); }); if (f) return { kind: 'talk' };
    const sh = lookHit && lookHit.d < 0.35 && !seamWall(lookHit) && SHOP[idx(lookHit.mx, lookHit.my)];
    return sh && sh.kind !== SHOP_SHUT && !sh.islandCabin && !sh.stadium && !sh.base ? { kind: 'in', sh } : null;
  }
  if (mode !== 'room') return null;
  if (nearExit()) return { kind: 'out' };
  const own = room === dream.bed && (homeSpot() === 'bed' || Math.hypot(px - dream.bedAt[0], py - dream.bedAt[1]) < 1.7);
  if (own || room.props.some(p => (p.furniture === 'bed' || p.hospitalBed) && Math.hypot(px - p.x, py - p.y) < 1.7)) return { kind: 'bed', own };
  const t = interactionFocus(); return t?.kind === 'bathroom-door' ? t : null;
}
function dreamPrompt() {
  const t = dreamReach();
  return !t ? '' : t.kind === 'in' ? `E: enter ${dreamWord(t.sh)}` : t.kind === 'bathroom-door' ? focusedInteractionPrompt(t) : { talk: 'E: talk', out: 'E: leave', bed: 'E: sleep' }[t.kind];
}
function dreamUse() {
  const t = dreamReach(); if (!t) return;
  if (t.kind === 'talk') return say('"Morning."', 2);
  if (t.kind === 'out') return leaveRoom();
  if (t.kind === 'bathroom-door') return bathroomDoorUse(t.who);
  if (t.kind === 'in') return dreamEnter(t.sh);
  const ok = dreamSleepy(t.own); if (ok !== true) return say(ok, 3);
  dreamWake();
}
function dreamEnter(sh) {
  const kind = dreamRoom(sh), from = [px, py, a], cell = [lookHit.mx, lookHit.my];
  if (kind === 'bed') { room = dream.bed; mode = 'room'; body.seat = null; [px, py, a] = room.def.entry || dream.pose; if (!room.def.entry) [px, py] = room.def.spawn || [room.W / 2, room.H - 1.6]; pitch = 0; transitSync(); }
  else {
    const lobby = { word: 'HOTEL', neon: sh.neon, ret: from.slice(), cell };
    enterRoom(kind, kind === 'hotelroom' ? { lobby, suite: false } : { word: dreamWord(sh), neon: sh.neon, cell, district: districtAt(px, py), ret: from.slice(), line: '' }, ROOM_DEFS[kind].entry || [0, 0, -Math.PI / 2]);
    if (!ROOM_DEFS[kind].entry) [px, py] = room.def.spawn || [room.W / 2, room.H - 1.6];
    room.props = room.props.filter(p => !p.fig); // (nobody in)
  }
  dream.from = from;
}
function dreamLeave() { // straight out onto the street, whatever's meant to be downstairs
  const [x, y, an] = dream.out && dream.from || dream.door;
  dream.out = true; dream.streetT = 0; body.seat = null; [px, py] = [x, y]; a = an + Math.PI; pitch = 0; room = null; mode = 'walk'; transitSync();
}
// the keys that work in there (main.js): walking's its own thing
function dreamKey(e) {
  if (e.code === 'Escape' || paused) return false;
  K[e.code] = 1; if (e.repeat) return true;
  audioStart();
  if (e.code === 'KeyN') toggleSound();
  if (sleep) return true;
  if (e.code === 'KeyE') interact();
  if (e.code === 'Space') jump();
  if (e.code === 'KeyM') say('You can\'t find your map.', 2);
  return true;
}

// ---- dev tools (dev.js, Other): from wherever you are, by way of the nearest hotel if you're not at home
function dreamDevBegin() {
  if (dream || sleep) return;
  if (net.on) return say('Not in multiplayer.', 3);
  closeDev(); clearWanted();
  if (mode === 'room' && homeRecord(room) && !room.extra) { sleep = { t: 0, home: true, bad: true }; return; }
  const from = mode === 'room' ? room.ret || room.lobby?.ret || [px, py] : [px, py], d = doors.filter(d => d.sh.word === 'HOTEL').sort((p, q) => near(p.x, p.y, ...from) - near(q.x, q.y, ...from))[0];
  devFree(); [px, py] = [d.x, d.y];
  sleep = { t: 0, bad: true, lobby: { word: 'HOTEL', neon: d.sh.neon, ret: [d.x, d.y, Math.atan2(d.ny, d.nx)], cell: [worldCoord(Math.floor(d.x + d.nx * 5)), worldCoord(Math.floor(d.y + d.ny * 5))], line: '' } };
}
function dreamDev(act) {
  const night = sleepNight(), left = dream && Math.max(0, BAD_SLEEP.wake - dream.t);
  const note = dream ? `in one: ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} left; your bed's behind the door marked ${dream.sign} at ${Math.round(dream.way.x)}, ${Math.round(dream.way.y)}`
    : badSleepRested(night) ? `${(badSleepChance() * 100).toFixed(1)}% tonight` : `not till day ${badSleep.night == null ? BAD_SLEEP.first : badSleep.night + BAD_SLEEP.gap} (today is ${dayNum})`;
  return `<div class="grp">bad sleep</div><p class="note">${note}</p><div class="bar">${dream ? act('Wake up', () => { closeDev(); dreamWake(); }) + act('Take me to the door', () => { const w = dream.way; dreamLeave(); px = w.x; py = w.y; a = Math.atan2(w.ny, w.nx); }) : act('Bad dream now', dreamDevBegin)}</div>`;
}
