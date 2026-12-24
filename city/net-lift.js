// ---- shared lifts: in multiplayer a building has one car, and whoever's in it rides together (lift.js has the machine,
// lift-render.js the car, lift-view.js its doorway). Everybody runs the same machine. Press something and it happens for
// you at once, and the others are sent the car as it is now ('lift'), numbered: the highest number is the car, and of two
// the same, the lower player's. Between presses there's nothing to say, except that one of those by it (the lead: the lowest
// id heard lately) says how it stands once a second, which puts right anyone who's drifted, and is the one who shuts the
// doors when nobody's in them. The extra floor (extra-floor.js) is yours alone: going there, your car stops being the building's.
const netLifts = new Map(); // by its lobby's room key
const LIFT_STATES = ['idle', 'closing', 'moving', 'opening', 'open'];
const netLiftKey = lobby => net.on && lobby?.def?.lift && !lobby.def.lift.two && !lobby.floorNo && lobby.cell ? netRoomKey('room', lobby) : '';
function netLiftReset() { for (const c of netLifts.values()) { c.key = null; c.want = null; } netLifts.clear(); }
// the building's car for this lobby: the one you've heard of, or the one it has, from now on everybody's
function netLiftOf(lobby, key, make) {
  let c = netLifts.get(key);
  if (!c) { c = lobby.liftCar && !lobby.liftCar.private ? lobby.liftCar : make(); netLiftShare(c, key); }
  return c;
}
function netLiftShare(c, key) { Object.assign(c, { key, seq: 0, by: '', heard: new Map(), toldT: -9, want: null }); netLifts.set(key, c); return c; }

// ---- who's by it
const netLiftHere = c => mode === 'room' && (room.car === c || room.liftCar === c) || liftHut?.car === c && byLiftHut();
const netLiftLead = c => netLiftHere(c) && ![...c.heard].some(([id, t]) => id < net.selfId && netNow() - t < 2.5 && net.peers.has(id));
const netLiftViews = () => [...net.peers.values()].filter(p => p.hello && !p.mismatch && !p.stale).map(netViewOf).filter(Boolean);
const netLiftCompany = c => !!c.key && net.on && netLiftViews().some(s => s.rk === 'lift:' + c.key); // (somebody else is in it)
// somebody else is in it, or stood at its doors
function netLiftHeld(c) {
  const at = c.pos ? 'landing_' + c.key.replace(':', ':' + c.pos + ':') : c.key;
  return netLiftViews().some(s => {
    if (s.rk === 'lift:' + c.key) return true;
    if (s.rk === at) return s.y < 2.4 && Math.abs(s.x - (c.pos ? LANDING_W / 2 : c.door ?? s.x)) < 1.2;
    if (s.mode !== 'roof' || liftHut?.car !== c || c.pos !== c.n) return false;
    const [x, y] = liftFromRoof(liftHut, s.x, s.y); return Math.hypot(x - LIFT_MID, y - LIFT_SILL) < 2.5;
  });
}

// ---- pressing things. Calling it when it's busy: you're next (want), once it's shut or it's stood open a few seconds
const netLiftBusy = c => c.st === 'moving' || c.st === 'closing' && c.dest !== c.pos;
function netLiftPress(c, k, calling) {
  if (calling && c.dest !== k && (netLiftBusy(c) || c.open > 0 && netLiftCompany(c))) { c.want = { k, t: 0 }; return true; }
  if (!liftSend(c, k, calling)) return false;
  netLiftTell(c, true); return true;
}
function netLiftWanted(c, dt) {
  const w = c.want; if (!w) return;
  const here = mode === 'roof' ? c.n : room?.liftCar === c ? liftHere(room) : null;
  if (here !== w.k || !netLiftHere(c) || c.pos === w.k && c.st !== 'moving') { c.want = null; return; } // (you've gone, or it's come)
  if (netLiftBusy(c) || c.st === 'opening') { w.t = 0; return; }
  if (c.st === 'open' && (w.t += dt) < 4) return;
  c.want = null; if (liftSend(c, w.k, !netLiftCompany(c))) netLiftTell(c, true); // (with people in it, no faster than it goes for them)
}

const netLiftFirm = c => c.st === 'closing' && !!c.firm; // (shutting, and not for anybody in the way: somebody's off to a floor you can't see)
// ---- each frame: a step of a shared car. mine: you're in it, or in its doorway
function netLiftTick(c, dt, mine) {
  const here = netLiftHere(c), lead = netLiftLead(c), was = c.st;
  netLiftWanted(c, dt);
  const what = liftStep(c, dt, !netLiftFirm(c) && (mine || (here && !lead && c.st === 'open') || netLiftHeld(c))); // (the lead shuts the doors)
  if (was === 'closing' && c.st === 'opening' && (mine || lead) || lead && was === 'open' && c.st === 'closing') netLiftTell(c, true);
  else if (lead && netNow() - c.toldT > 1) netLiftTell(c);
  return what;
}
function netLiftFrame(dt) { // (the ones you're nowhere near carry on)
  if (net.on) for (const c of netLifts.values()) if (!(mode === 'room' && (room?.car === c || room?.liftCar === c)) && liftHut?.car !== c) liftStep(c, dt, !netLiftFirm(c) && netLiftHeld(c));
}
function netLiftTell(c, pressed = false) {
  if (!net.on || !c.key) return;
  if (pressed) { c.seq++; c.by = net.selfId; }
  c.toldT = netNow();
  const mine = c.extra != null && c.dest === c.extra; // (where you're off to is your business: to them the doors are just shutting)
  net.tx.send('lift', { k: c.key, q: c.seq, b: c.by, n: c.n, st: c.st, pos: c.pos, dest: mine ? c.pos : c.dest, from: c.from, open: c.open, t: c.t, len: c.len, calling: !!c.calling, firm: mine, door: c.door ?? null });
}
function netCheckLift(d) {
  if (!d || typeof d.k !== 'string' || d.k.length > 60 || !/^[a-z]+:site:\d+$/.test(d.k) || !Object.hasOwn(LIFT_KINDS, d.k.split(':')[0])) return null;
  if (!Number.isInteger(d.q) || d.q < 0 || d.q > 1e9 || typeof d.b !== 'string' || d.b.length > 60 || !Number.isInteger(d.n) || d.n < 2 || d.n > 200 || !LIFT_STATES.includes(d.st)) return null;
  if (!['pos', 'dest', 'from', 'open', 't', 'len'].every(k => netNum(d[k])) || !Number.isInteger(d.dest) || d.st !== 'moving' && !Number.isInteger(d.pos)) return null;
  if (d.st === 'moving' && !(d.len > 0) || d.st === 'open' && d.open !== 1) return null;
  const f = v => clamp(v, 0, d.n);
  return { key: d.k, seq: d.q, by: d.b, n: d.n, door: netNum(d.door) ? clamp(d.door, 1, 40) : null, car: { st: d.st, pos: f(d.pos), dest: f(d.dest), from: f(d.from), open: clamp(d.open, 0, 1), t: clamp(d.t, 0, 60), len: clamp(d.len, 0, 60), calling: d.calling === true, firm: d.firm === true } };
}
function netLiftMessage(type, data, from, p, now) {
  if (type !== 'lift') return false;
  if (!netAllow(p.liftBucket ||= {}, now, 0.05, 20)) return true;
  const d = netCheckLift(data); if (!d) return true;
  let c = netLifts.get(d.key);
  if (!c) { if (netLifts.size >= 64) return true; c = netLiftShare(liftNew(d.n), d.key); c.seq = -1; }
  c.heard.set(from, now);
  const same = d.seq === c.seq && d.by === c.by, newer = d.seq > c.seq || d.seq === c.seq && (!c.by || d.by && d.by < c.by);
  if (newer && !same || same && from < net.selfId && (d.car.st !== c.st && !(d.car.st === 'open' && c.st === 'opening') || Math.abs(d.car.pos - c.pos) > 0.3)) netLiftTake(c, d);
  else if (!newer && !same && netLiftHere(c) && now - c.toldT > 0.3) netLiftTell(c); // (they're behind)
  return true;
}
function netLiftTake(c, d) { // it's as they say. Anything of your own about it (the extra button, the landing) stays yours
  const left = c.st !== 'moving' && d.car.st === 'moving', sway = liftSway(c), n = c.n;
  Object.assign(c, d.car, { seq: d.seq, by: d.by, n }); if (d.door != null) c.door = d.door;
  c.pos = Math.min(c.pos, n); c.dest = Math.min(c.dest, n);
  if (left) { extraLeft(c); c.landing = null; }
  if (mode === 'room' && room.car === c && !calmFx()) pitch += liftSway(c) - sway;
}
// off to the extra floor: the building keeps a car, shut, where you got in, and the one you're in is nobody else's
function netLiftDetach(c) {
  if (!net.on || !c.key) return;
  const stays = netLiftShare(liftNew(c.n, c.from), c.key); Object.assign(stays, { seq: c.seq, door: c.door });
  c.key = null; c.private = true; c.want = null; netLiftTell(stays, true);
}

// ---- seeing each other over the sill: where somebody on the other side of the open doors is, in the place you're in;
// null if they aren't. (From the car, what's outside is drawn from out there, them included, so this is only for names)
let liftPassing = false; // (drawing that)
function liftAcross(s) {
  if (!s || liftPassing || !net.on || mode !== 'room' && mode !== 'roof') return null;
  if (mode === 'room' && room.kind === 'lift') {
    const c = room.car, P = c.key && c.open > 0 ? liftPlace() : null; if (!P) return null;
    if (P.mode === 'room') { if (s.rk !== netRoomKey('room', P.room)) return null; const [ox, oy] = P.at(0, 0); return { x: s.x - ox, y: s.y - oy }; }
    if (s.rk !== 'out' || s.mode !== 'roof' || Math.abs(s.z - liftHut.z) > 0.3 || near(s.x, s.y, liftHut.x, liftHut.y) > 4) return null;
    const [x, y] = liftFromRoof(liftHut, s.x, s.y); return { x, y, z: (s.z - liftHut.z) * 10, a: s.a - P.turn };
  }
  const roof = mode === 'roof', c = roof ? liftHut?.car : room.liftCar;
  if (!c?.key || c.open <= 0 || c.pos !== (roof ? c.n : liftHere(room)) || s.rk !== 'lift:' + c.key) return null;
  if (!roof) return { x: s.x - LIFT_MID + liftAt(room), y: s.y - LIFT_SILL + 1 };
  const h = liftHut, u = (s.x - LIFT_MID) / 10, v = (s.y - LIFT_SILL) / 10;
  return { x: worldCoord(h.x + u * h.s + v * h.c), y: worldCoord(h.y - u * h.c + v * h.s), z: h.z + s.z / 10, a: s.a + Math.atan2(h.s, h.c) - Math.PI / 2 };
}
