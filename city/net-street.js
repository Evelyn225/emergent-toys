// ===== one street for everybody: in multiplayer, players near each other see the same traffic and the same people.
// There's no server, so one of them runs it (the keeper) and tells the rest where everything is, a few times a second;
// the others' own cars and people make way for it. Whoever's keeping it stops being asked the moment they go indoors, or
// away, or too far off, and the street carries on from where it was in each player's own game: a car or a person here is
// always an ordinary one (it can be hailed, hit, robbed, talked to), only moved by what the keeper says. Touch one and
// it's yours for as long as that lasts: you tell the keeper what became of it, and they show it. (The police, the
// ambulances and the shifts are still each player's own: net.js and emergency-net.js share what's seen of them.)
// Checks and the two decisions (who keeps it, what's sent) are here; the clock and the lights' phase go with 'clock'.
const STREET = {
  near: 20, far: 27, // cells: how close to start sharing, and how far apart before it stops
  every: 0.2, slow: 4, // s between messages, and how many of them till the far things are sent again
  close: 14, cars: 44, people: 30, // cells: sent every time within close; cars and people as far off as this
  most: { c: 200, p: 220 }, settle: 5, // (settle: s back on the street before you'd keep it for somebody who's been out longer)
  lost: 2.4, calm: 0.6,
};
const STREET_KINDS = ['car', 'taxi'], STREET_TYPES = Object.keys(VEHICLE_STATS);
const STREET_POSE = { ok: 0, down: 1, dead: 2, run: 3, stare: 4 };
const sharedStreet = { keeper: '', out: 0, t: 0, n: 0, linked: new Map(), gone: new Map(), taken: new Map(), walkers: [], personAt: 0 };
const streetOn = () => NET_FEATURES.street && net.on && net.peers.size > 0;
const streetPeer = id => { const p = net.peers.get(id); return p && p.hello && !p.mismatch && !p.stale ? p : null; };
const streetSnap = p => p.snaps[p.snaps.length - 1];
const streetUp = s => !!s && s.rk === 'out' && s.mode !== 'air' && !s.away; // (somebody whose streets are running)
const streetMine = () => netRoomKey() === 'out' && mode !== 'air' && !netAway() && !dream;
const streetFollowing = () => !!sharedStreet.keeper;

// who should keep the street for `me`: '' if it's me. Each: { id, x, y, up, follows, kept (somebody follows them), fresh }
function streetKeeperOf(me_, others, now = '') {
  if (!me_.up) return '';
  const dist = o => Math.hypot(rel(o.x - me_.x), rel(o.y - me_.y));
  const cur = now && others.find(o => o.id === now);
  if (cur && cur.up && dist(cur) < STREET.far && (!cur.follows || cur.follows === me_.id && cur.id < me_.id)) return now;
  const beats = (p, q) => p.kept !== q.kept ? p.kept : p.fresh !== q.fresh ? !p.fresh : p.id < q.id;
  let best = me_;
  for (const o of others) if (o.up && !o.follows && dist(o) < STREET.near && beats(o, best)) best = o;
  return best === me_ ? '' : best.id;
}
const streetSelf = () => ({ k: sharedStreet.keeper, n: [...net.peers.values()].some(p => streetSnap(p)?.street?.k === net.selfId && !p.stale), f: sharedStreet.out < STREET.settle });
function netCheckStreet(d) { return d && typeof d === 'object' ? { k: typeof d.k === 'string' ? d.k.slice(0, 40) : '', n: !!d.n, f: !!d.f } : null; }

// ---- what's sent: numbers in a row, positions in fiftieths of a metre's tenth (1/500 cell)
const stQ = v => Math.round(v * 500), stU = v => v / 500;
function streetCarPack(c) {
  const yaw = carYaw(c), sig = turnSignal(c);
  return [c.id, stQ(c.ex), stQ(c.ey), Math.round(yaw * 100), Math.round((c.v || 0) * 100), Math.round((c.off || 0) * 100),
    (c.brake ? 1 : 0) | (c.wrecked ? 2 : 0) | (c.loose ? 4 : 0) | (c.parked ? 8 : 0) | (sig < 0 ? 16 : 0) | (sig > 0 ? 32 : 0) | (c.emptied || c.bail ? 64 : 0) | (rareCarOf(c) ? RARE_IDS.indexOf(c.look.rare) + 1 << 7 : 0), // (a one-off's number, above the flags: rare-car.js)
    STREET_KINDS.indexOf(c.kind), STREET_TYPES.indexOf(c.type), c.body | 0, Math.round(c.dmg || 0), (c.hy ? 2 : 0) + (c.hx + c.hy < 0 ? 1 : 0)];
}
function streetPersonPose(p) { return p.dead ? STREET_POSE.dead : p.down ? STREET_POSE.down : p.flee ? STREET_POSE.run : p.streetPose ?? (p.help || p.gawk ? STREET_POSE.stare : STREET_POSE.ok); }
function streetPersonPack(p, k) {
  const pose = streetPersonPose(p), f = p.down ? [-p.down.fx, -p.down.fy] : p.flee ? [p.flee.x, p.flee.y] : p.help || p.gawk ? [rel((p.help || p.gawk).x - p.x), rel((p.help || p.gawk).y - p.y)] : p.follow ? p.last : p.facing || p.last;
  return [k, stQ(p.x), stQ(p.y), Math.round(Math.atan2(f[1], f[0]) * 100), pose, p.seed ??= Math.random() * 1e9 | 0, p.shirt | 0, (p.pants ?? GRAY) | 0, p.role === 'dogwalker' ? Math.round((p.dogSeed ??= Math.random() * 9) * 1000) : -1];
}
const stInts = (r, n) => Array.isArray(r) && r.length === n && r.every(Number.isInteger);
const stInWorld = v => v >= -OCEAN_SIZE * 500 && v <= OCEAN_SIZE * 1000;
function streetCarCheck(r) {
  if (!stInts(r, 12) || r[0] < 0 || !stInWorld(r[1]) || !stInWorld(r[2]) || !STREET_KINDS[r[7]] || r[8] < -1 || r[8] >= STREET_TYPES.length || r[9] < 0 || r[9] > 15 || r[11] < 0 || r[11] > 3) return null;
  const F = r[6], s = r[11] & 1 ? -1 : 1;
  return { id: r[0], x: worldCoord(stU(r[1])), y: worldCoord(stU(r[2])), yaw: mod(r[3] / 100, Math.PI * 2), v: clamp(r[4] / 100, -4, 8), off: clamp(r[5] / 100, -1, 1), brake: !!(F & 1), wrecked: !!(F & 2), loose: !!(F & 4), parked: !!(F & 8),
    sig: F & 16 ? -1 : F & 32 ? 1 : 0, empty: !!(F & 64), rare: RARE_IDS[(F >> 7 & 31) - 1], kind: STREET_KINDS[r[7]], type: STREET_TYPES[r[8]], body: r[9], dmg: clamp(r[10], 0, 200), hx: r[11] & 2 ? 0 : s, hy: r[11] & 2 ? s : 0 };
}
function streetPersonCheck(r) {
  if (!stInts(r, 9) || r[0] < 0 || !stInWorld(r[1]) || !stInWorld(r[2]) || r[4] < 0 || r[4] > 4 || r[6] < 0 || r[6] > 15 || r[7] < 0 || r[7] > 15) return null;
  return { id: r[0], x: worldCoord(stU(r[1])), y: worldCoord(stU(r[2])), yaw: mod(r[3] / 100, Math.PI * 2), pose: r[4], seed: r[5], shirt: r[6], pants: r[7], dog: r[8] < 0 ? null : Math.min(9, r[8] / 1000) };
}
function netCheckStreetMessage(d) {
  if (!d || typeof d !== 'object') return null;
  const list = (l, n, f) => Array.isArray(l) ? l.slice(0, n).map(f).filter(Boolean) : [];
  return { full: !!d.full, x: netNum(d.x) ? d.x : 0, y: netNum(d.y) ? d.y : 0, c: list(d.c, STREET.most.c, streetCarCheck), p: list(d.p, STREET.most.p, streetPersonCheck), gone: list(d.gone, 40, k => Number.isInteger(k) ? k : null).filter(Number.isInteger) };
}
// the traffic anybody can see: not a player's car, the police's or a job's
const streetCarOk = c => STREET_KINDS.includes(c.kind) && !(playerCar(c) || c.remote || c.netId || c.ev || c.patrol || c.pursuit || c.returning || c.racer || c.extra || c.owned || c.mine || c.rider || c.hidden || c.returnCar || c.towed || c.towCall || c.incidentGhost || c.fireIncident || c.roadblock);
const streetPersonOk = p => !p.hidden && !p.follow && !p.hooked;

// ---- the keeper's side: what's round each of those following
function streetSend(full) {
  for (const p of net.peers.values()) {
    const s = p.hello && !p.mismatch && !p.stale && streetSnap(p);
    if (!s || s.street?.k !== net.selfId || !streetUp(s)) continue;
    const r = full ? STREET.cars : STREET.close, rp = full ? STREET.people : STREET.close, c = [], q = [];
    const inside = (o, x, y, d) => Math.abs(rel(x - s.x)) < d && Math.abs(rel(y - s.y)) < d;
    for (const o of cars) if (c.length < STREET.most.c && o.street?.from !== p.id && !sharedStreet.taken.has(o.id) && inside(o, o.ex, o.ey, r) && streetCarOk(o)) c.push(streetCarPack(o));
    people.forEach((o, k) => { if (q.length < STREET.most.p && o.street?.from !== p.id && streetPersonOk(o) && inside(o, o.x, o.y, rp)) q.push(streetPersonPack(o, k)); });
    net.tx.send('street', { full, x: s.x, y: s.y, c, p: q }, p.id);
  }
}
// ...and a follower's: what they've got hold of (hit, hailed, shot at), and what they've driven off in
function streetReport() {
  const c = [], p = [];
  for (const o of sharedStreet.linked.values()) if (o.street.mine) (o.kind ? c : p).push(o.kind ? [o.street.id, ...streetCarPack(o).slice(1)] : streetPersonPack(o, o.street.id));
  if (c.length || p.length || sharedStreet.gone.size) net.tx.send('street', { full: false, x: px, y: py, c, p, gone: [...sharedStreet.gone.keys()] }, sharedStreet.keeper);
}

// ---- one of ours, moved by somebody else's word
const streetKey = (from, isCar, id) => (isCar ? 'c' : 'p') + id;
function streetDisturbed(o) {
  if (!o.kind) return !!(o.follow || o.hooked || o.flee || o.help || o.gawk || o.talk > 0 || o.hailing || o.dodge || o.down && !o.down.street || o.dead && !o.streetDead);
  return !!(o.loose || o.hail || o.rider || o.player || o.mine || o.owned || o.rush || o.merging || o.towCall || o.towed || o.fireT != null || (o.dmg || 0) > (o.street.dmg || 0) + 0.5);
}
function streetLink(o, from, w) {
  o.street = { from, id: w.id, mine: false, t: netNow(), x: w.x, y: w.y, vx: 0, vy: 0, yaw: w.yaw, v: w.v || 0, dmg: w.dmg || 0, calm: 0 };
  streetPut(o, w, true);
}
function streetPut(o, w, first) { // a fresh word on it
  const s = o.street, now = netNow(), dt = now - s.t;
  if (!first && dt > 0.02) { const k = 1 / Math.min(dt, 1.2), dx = rel(w.x - s.x) * k, dy = rel(w.y - s.y) * k, on = Math.hypot(dx, dy) < 6; s.vx = on ? dx : 0; s.vy = on ? dy : 0; }
  Object.assign(s, { t: now, x: w.x, y: w.y, yaw: w.yaw, v: w.v || 0, dmg: w.dmg || 0 });
  if (o.kind) {
    const free_ = w.loose || w.wrecked || w.parked;
    Object.assign(o, { kind: w.kind, type: w.type, body: w.body, v: w.v, brake: w.brake, off: w.off, dmg: w.dmg, wrecked: w.wrecked, parked: w.parked, emptied: w.empty, hidden: false, pit: null, gas: null, pass: null, uturn: null, backing: 0, turned: null, turnCurv: 0,
      hx: free_ ? Math.cos(w.yaw) : w.hx, hy: free_ ? Math.sin(w.yaw) : w.hy, sigSide: w.sig, sigUntil: w.sig ? T + 0.5 : 0, left: 4 });
    s.free = free_; o.nh = [o.hx, o.hy];
    if (first) { o.ex = w.x; o.ey = w.y; o.laneYaw = w.yaw; o.jamT = 0; o.look = w.rare ? { ...RARE[w.rare].look, rare: w.rare } : undefined; o.tune = w.rare ? { ...RARE[w.rare].tune } : undefined; o.tuneSpec = null; }
  } else {
    if (o.seed !== w.seed || o.shirt !== w.shirt || o.pants !== w.pants) { o.seed = w.seed; o.shirt = w.shirt; o.pants = w.pants; o.look = null; }
    o.role = w.dog == null ? o.role === 'dogwalker' ? 'errands' : o.role : 'dogwalker'; if (w.dog != null) o.dogSeed = w.dog;
    if (first) { o.x = w.x; o.y = w.y; o.dog = null; }
    const f = [Math.cos(w.yaw), Math.sin(w.yaw)]; o.hidden = false; o.facing = f; o.last = f;
    if (w.pose === STREET_POSE.down || w.pose === STREET_POSE.dead) { const dead = w.pose === STREET_POSE.dead; o.down = Object.assign(o.down?.street && o.down || { t: 0.05, street: true }, { dur: dead ? Infinity : 1e6, fx: -f[0], fy: -f[1] }); if (dead) o.dead = o.streetDead = true; }
    else if (o.down?.street) { delete o.down; if (o.streetDead) { delete o.dead; delete o.streetDead; } }
    o.streetPose = w.pose === STREET_POSE.run || w.pose === STREET_POSE.stare ? w.pose : undefined;
  }
}
// back in our own hands, from wherever it is
function streetLane(c) {
  if (c.wrecked || c.parked || c.loose || c.player || c.mine) return;
  const vert = c.hx === 0, dir = Math.sign(c.hx + c.hy) || 1, ex = c.ex, ey = c.ey, off = c.off, lane = vert ? worldCoord(Math.round((ex - 1) / 8) * 8 + 1 + 0.4 * dir) : worldCoord(Math.round((ey - 1) / 8) * 8 + 1 - 0.4 * dir);
  if (!vert && !c.hx || !vert && c.hy) toLane(c);
  const side = vert ? rel(ex - lane) * dir : -rel(ey - lane) * dir; // (how far off its lane's line it is, on c.off's scale)
  if (Math.abs(side) < 0.95 && ROAD[idx(Math.floor(vert ? lane : ex), Math.floor(vert ? ey : lane))]) { c.x = vert ? lane : ex; c.y = vert ? ey : lane; c.off = side; plan(c); laneSpot(c); }
  else { c.x = ex; c.y = ey; c.off = 0; plan(c); c.merging = rejoinLane(c); if (!c.merging) toLane(c); }
}
function streetTake(o) { // you've got hold of it
  if (o.street.mine) return;
  o.street.mine = true; o.street.calm = 0;
  if (o.kind) streetLane(o); else if (!o.path?.length) backStreet(o);
}
function backStreet(p) { if (!p.dead) { const [x, y] = [p.x, p.y]; backToSidewalk(p); if (p.hidden) { p.hidden = false; p.x = x; p.y = y; } } }
function streetRelease(o, hide = false) {
  const s = o.street; if (!s) return;
  sharedStreet.linked.delete(streetKey(s.from, !!o.kind, s.id)); delete o.street;
  if (o.kind) { if (!s.mine && !streetDisturbed({ ...o, street: s })) { if (hide && !trafficSeen(o.ex, o.ey) || o.wrecked) { if (o.wrecked) { o.wrecked = o.parked = false; o.dmg = 0; } trafficFar(o); } else { o.parked = false; streetLane(o); } } return; }
  delete o.streetPose;
  if (o.streetDead) { delete o.streetDead; delete o.dead; delete o.down; return respawnPerson(o); }
  if (o.down?.street) delete o.down;
  if (s.mine) return;
  if (hide) { settle(o); o.hidden = true; o.wait = 5 + Math.random() * 15; } else backStreet(o);
}
function streetReset() { for (const o of [...sharedStreet.linked.values()]) streetRelease(o); sharedStreet.linked.clear(); sharedStreet.gone.clear(); }

// ---- a spare one of ours to be it: a car from the far side of town, somebody indoors
function streetSpareCar(w) {
  let best = null, bd = 30;
  for (const c of cars) if (!c.street && trafficPlain(c)) { const d = near(c.x, c.y, px, py); if (d > bd) { bd = d; best = c; } }
  return best || addCar({ kind: w.kind, body: w.body, type: w.type, x: w.x, y: w.y, hx: w.hx, hy: w.hy });
}
function streetSparePerson() {
  for (let k = 0; k < people.length; k++) {
    const p = people[sharedStreet.personAt = (sharedStreet.personAt + 1) % people.length];
    if (!p.street && !p.dead && !p.follow && !p.hooked && !p.down && !p.flee && !(p.talk > 0) && !p.hailing && (p.hidden || near(p.x, p.y, px, py) > 60)) return p;
  }
  return null;
}
// ---- messages
function netStreetMessage(type, data, from, p, now) {
  if (type !== 'street') return false;
  if (!NET_FEATURES.street || !netAllow(p.streetBucket ||= {}, now, 0.12, 10)) return true;
  const m = netCheckStreetMessage(data); if (!m) return true;
  if (from === sharedStreet.keeper) streetHear(m, from);
  else if (streetSnap(p)?.street?.k === net.selfId && !sharedStreet.keeper) streetHeld(m, from);
  return true;
}
const streetYours = o => !!o.kind && !!(o.player || o.mine || o.rider || o.owned);
function streetHear(m, from) { // the keeper's street
  const seen = new Set();
  for (const [list, isCar] of [[m.c, true], [m.p, false]]) for (const w of list) {
    const key = streetKey(from, isCar, w.id); seen.add(key);
    if (isCar && sharedStreet.gone.has(w.id)) continue;
    let o = sharedStreet.linked.get(key);
    if (o) { if (!o.street.mine && !streetYours(o)) streetPut(o, w); continue; } // (not one you've just got into: theirs was on its way before they knew)
    o = isCar ? streetSpareCar(w) : streetSparePerson(); if (!o) continue;
    if (!isCar) { o.inside = null; o.wait = 0; o.path = []; o.loiter = false; o.goal = null; }
    streetLink(o, from, w); sharedStreet.linked.set(key, o);
  }
  // near enough that they'd have told us of it, and they didn't: gone indoors, or off in somebody's hands
  for (const [key, o] of [...sharedStreet.linked]) if (!seen.has(key) && !o.street.mine) {
    const r = m.full ? o.kind ? STREET.cars : STREET.people : STREET.close, x = rel(o.street.x - m.x), y = rel(o.street.y - m.y);
    if (Math.max(Math.abs(x), Math.abs(y)) < r - 1.5) streetRelease(o, true);
  }
}
function streetHeld(m, from) { // a follower's got hold of some of ours
  for (const id of m.gone) { const c = cars.find(o => o.id === id); if (c && !sharedStreet.taken.has(id)) { sharedStreet.taken.set(id, netNow() + 3); if (c.street) streetRelease(c); if (trafficPlain(c) || c.rareDay != null && rareIdle(c) || c.wrecked && !playerCar(c)) trafficFar(c); } }
  const put = (o, w) => {
    if (!o || o.street && o.street.from !== from) return;
    const at = netNow(); if (o.streetOwn > at) return;
    if (!o.street) { if (streetDisturbed(Object.assign(o, { street: { dmg: Infinity } }))) { delete o.street; return; } streetLink(o, from, { ...w, x: o.kind ? o.ex : o.x, y: o.kind ? o.ey : o.y }); sharedStreet.linked.set(streetKey(from, !!o.kind, w.id), o); }
    streetPut(o, w);
  };
  for (const w of m.c) { const c = cars.find(o => o.id === w.id); if (c && streetCarOk(c)) put(c, w); }
  for (const w of m.p) if (people[w.id] && streetPersonOk(people[w.id])) put(people[w.id], w);
}

// ---- every frame, from netFrame, and what traffic.js and people.js ask of it
function netStreetFrame(dt, now) {
  sharedStreet.walkers = [];
  if (!streetOn()) { if (sharedStreet.keeper || sharedStreet.linked.size) { streetReset(); sharedStreet.keeper = ''; } return; }
  const up = streetMine(); sharedStreet.out = up ? sharedStreet.out + dt : 0;
  const others = [];
  for (const p of net.peers.values()) {
    const s = p.hello && !p.mismatch && !p.stale && streetSnap(p); if (!s) continue;
    others.push({ id: p.id, x: s.x, y: s.y, up: streetUp(s), follows: s.street?.k || '', kept: !!s.street?.n, fresh: !!s.street?.f });
    const v = p.view || s; if (v.rk === 'out' && !v.veh && !v.ride && !v.craft && (v.mode === 'walk' || !v.mode)) { // (on foot in the street: the traffic stops for them too)
      const w = p.walker ||= { x: v.x, y: v.y, still: 0 }; w.still = Math.hypot(rel(v.x - w.x), rel(v.y - w.y)) < 0.02 ? w.still + dt : 0; if (!w.still) { w.x = v.x; w.y = v.y; } sharedStreet.walkers.push(w);
    }
  }
  const me_ = { id: net.selfId, x: px, y: py, up, follows: sharedStreet.keeper, kept: streetSelf().n, fresh: sharedStreet.out < STREET.settle };
  const k = streetKeeperOf(me_, others, sharedStreet.keeper);
  if (k !== sharedStreet.keeper) { streetReset(); sharedStreet.keeper = k; sharedStreet.hush = 1.2; TRAFFIC.at = k ? TRAFFIC.at : [px, py]; }
  for (const M of [sharedStreet.gone, sharedStreet.taken]) for (const [id, t] of M) if (now > t) M.delete(id);
  for (const [key, o] of [...sharedStreet.linked]) {
    const s = o.street; if (!s || o.kind && !cars.includes(o)) { sharedStreet.linked.delete(key); delete o.street; continue; }
    if (!streetPeer(s.from) || !k && streetSnap(net.peers.get(s.from)).street?.k !== net.selfId) { streetRelease(o); continue; }
    if (k && streetYours(o)) { sharedStreet.gone.set(s.id, now + 3); sharedStreet.linked.delete(key); delete o.street; continue; } // (yours now)
    if (streetDisturbed(o)) { if (k) { streetTake(o); s.calm = 0; continue; } s.mine = true; streetRelease(o); o.streetOwn = now + 2; continue; }
    if (s.mine) { if ((s.calm += dt) > STREET.calm) { s.mine = false; s.t = now; s.x = o.kind ? o.ex : o.x; s.y = o.kind ? o.ey : o.y; s.vx = s.vy = 0; s.v = 0; } continue; }
    if (now - s.t > (k ? STREET.lost : 0.9)) { if (k) streetRelease(o, true); else streetRelease(o); continue; }
    streetMove(o, dt, now);
  }
  if (sharedStreet.hush > 0) sharedStreet.hush -= dt;
  if ((sharedStreet.t -= dt) <= 0) { sharedStreet.t = STREET.every; sharedStreet.n++; if (k) streetReport(); else streetSend(sharedStreet.n % STREET.slow === 0); }
}
// on from where they said it was, the way it was going; and what's drawn eased onto that
function streetMove(o, dt, now) {
  const s = o.street, age = Math.min(now - s.t, 1.1), e = 1 - Math.exp(-9 * dt), isCar = !!o.kind;
  const lead = isCar && !s.free ? [Math.cos(s.yaw) * s.v, Math.sin(s.yaw) * s.v] : [s.vx, s.vy], x = o[isCar ? 'ex' : 'x'], y = o[isCar ? 'ey' : 'y'];
  let dx = rel(s.x + lead[0] * age - x), dy = rel(s.y + lead[1] * age - y); const far = Math.hypot(dx, dy) > 2.5;
  // (carried along with it, and only the difference eased out: it doesn't trail behind)
  const nx = far ? x + dx : x + lead[0] * dt * (age < 1.1 ? 1 : 0) + (dx - lead[0] * dt) * e, ny = far ? y + dy : y + lead[1] * dt * (age < 1.1 ? 1 : 0) + (dy - lead[1] * dt) * e;
  if (isCar) {
    o.ex = worldCoord(nx); o.ey = worldCoord(ny); o.x = s.free ? o.ex : worldCoord(nx - o.hy * o.off); o.y = s.free ? o.ey : worldCoord(ny + o.hx * o.off);
    o.laneYaw ??= s.yaw; o.laneYaw += (mod(s.yaw - o.laneYaw + Math.PI, Math.PI * 2) - Math.PI) * (1 - Math.exp(-10 * dt));
  } else {
    const v = Math.hypot(rel(nx - o.x), rel(ny - o.y)) / Math.max(dt, 1e-3); o.x = worldCoord(nx); o.y = worldCoord(ny);
    if (o.down?.street) o.down.t = Math.min(o.down.t + dt, 1); else if (v > 0.03) o.ph += dt * (o.streetPose === STREET_POSE.run ? 9 : 4);
  }
}
// is it moved by somebody else's word? (traffic.js, people.js: leave it alone)
const streetHeldBy = o => !!o.street && !o.street.mine;
// following someone else's street, your own passers-by keep off it
function streetClears(p) {
  if (!sharedStreet.keeper || p.street || p.follow || p.hooked || p.dead || p.down || p.flee || p.help || p.gawk || p.talk > 0 || p.hailing) return false;
  if (!p.streetOff) { if (!p.hidden) { if (!(sharedStreet.hush > 0) && near(p.x, p.y, px, py) < 12 && lineOfSight(px, py, p.x, p.y)) return false; settle(p); } p.streetOff = true; }
  p.hidden = true; if (!(p.wait > 3)) p.wait = 4 + Math.random() * 15;
  return true;
}
function streetClearCars() { // ...and your own traffic (from stepTrafficFlow, in its place)
  if (!sharedStreet.keeper) return false;
  for (const c of cars) if (!c.street && trafficPlain(c) && simulated(c.x, c.y) && (sharedStreet.hush > 0 || !trafficSeen(c.x, c.y))) trafficFar(c);
  return true;
}
