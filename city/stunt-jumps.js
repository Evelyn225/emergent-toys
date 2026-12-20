// ===== stunt jumps (DRIVING_PLAN.md #8): wooden kicker ramps hidden round the map, nothing marking them on the map or
// the minimap. Most sit in a lot beside a street, facing across it: hit one fast enough and you fly over the road and
// land in the lot on the far side. A few are out on open ground past the edge of town. The ramp is part of the ground
// for every car on the tyre model (carGroundSample, vehicle-physics.js), so the airtime is the same physics as a
// bridge's crest: up the slope, off the lip with its rise, gravity brings it down. Off the lip fast enough to make it,
// time slows while you're climbing (not with other players on: their game doesn't slow with yours). Landed past the
// far side, on your wheels and pointing roughly the way you went, it counts, once: $100, and $2000 more for the set.
// Short of it, or landed sideways, it doesn't, and you're told by how much.
const STUNT = {
  n: 12,          // how many: road crossings first, then open ground
  roads: 9,       // of them, across a street
  apart: 30,      // at least this far apart (units: 300 m)
  hl: 0.3,        // the ramp: half its length (6 m long)
  hw: 0.17,       // half its width (3.4 m wide)
  h: 0.15,        // the lip's height (1.5 m): a slope of a quarter
  run: 5,         // clear ground before it, to get up to speed (50 m)
  land: [2.6, 5.6], // and to land on, from the lip (out on open ground)
  reach: 3,       // across a street: its far side no further than this from the lip (30 m; about 80 km/h does it)
  past: 0.4,      // and down this far past it (4 m) to count
  open: 2.2,      // out on open ground, how far you have to fly (22 m)
  pay: 100, all: 2000,
  slow: 0.3,      // time slowed to this off the lip
  slowFor: 0.55,  // for this long (game seconds), then back over
  slowEase: 0.3,
  turn: 1.05,     // landed more than this (60°) off the way you took off: it doesn't count
  tryV: 1,        // off the lip slower than this (36 km/h): not a go at it
};
let STUNT_JUMPS = null;
let stuntDone = new Set(); // the keys of the ones done (in the save)
let stuntRun = null; // this go: { j, phase: 'ramp' | 'air', t, x0, y0, a0, slow }
function stuntJumps() {
  if (!STUNT_JUMPS && worldReady) STUNT_JUMPS = buildStuntJumps();
  return STUNT_JUMPS || [];
}
const stuntKey = j => `${j.lx},${j.ly},${j.dx},${j.dy}`;
// the ground along a line from (x, y) the way (dx, dy), from s0 to s1: test(X, Y) at every quarter unit
function stuntAlong(x, y, dx, dy, s0, s1, test) {
  for (let s = s0; s <= s1 + 1e-9; s += 0.25) if (!test(x + dx * s, y + dy * s, s)) return false;
  return true;
}
const stuntRoadCell = (X, Y) => !!ROAD[idx(Math.floor(mod(X, NB * 8)), Math.floor(mod(Y, NB * 8)))];
const stuntLand = (X, Y) => !isWater(X, Y) && !(typeof seaAt === 'function' && seaAt(X, Y));
// a ramp with its lip at (x, y), facing (dx, dy): the run-up, the ramp, and the landing clear and flat; road
// crossing: the street just past the lip, clear to fly over (no lamp posts in the way), and it's far enough past the
// street's far side to make it at full speed. Returns the jump, or null.
function stuntTry(x, y, dx, dy, road) {
  const g0 = roadGroundHeight(x, y), car = (X, Y) => stuntLand(X, Y) && carBodyClear(worldCoord(X), worldCoord(Y), dx, dy);
  const flat = (X, Y, tol) => Math.abs(roadGroundHeight(X, Y) - g0) < tol;
  if (!stuntAlong(x, y, dx, dy, -STUNT.run, 0, (X, Y, s) => car(X, Y) && flat(X, Y, 0.04) && (s < -2 * STUNT.hl - 0.4 || !stuntRoadCell(X, Y)))) return null;
  let last = -1, gap = false; // (the far side of the street: the last road under the flight)
  if (!stuntAlong(x, y, dx, dy, 0.25, road ? STUNT.reach : STUNT.land[0] - 0.25, (X, Y, s) => {
    if (gap) return true;
    if (stuntRoadCell(X, Y)) last = s; else if (last > 0) gap = true;
    return car(X, Y) && flat(X, Y, 0.06);
  })) return null;
  if (road ? last < 1 || last + STUNT.past > STUNT.reach : last >= 0) return null;
  const land = road ? [last + STUNT.past, last + STUNT.past + 3] : STUNT.land;
  if (!stuntAlong(x, y, dx, dy, ...land, (X, Y) => car(X, Y) && flat(X, Y, 0.06) && !stuntRoadCell(X, Y))) return null;
  return { lx: worldCoord(x), ly: worldCoord(y), dx, dy, z0: g0, road, need: road ? last + STUNT.past : STUNT.open,
    x: worldCoord(x - dx * STUNT.hl), y: worldCoord(y - dy * STUNT.hl) }; // (x, y: the ramp's middle)
}
// the set, the same for everyone (from the map alone): lots facing across streets, then open ground out of town
function buildStuntJumps() {
  const out = [], S = NB * 8, far = (x, y) => out.every(o => Math.hypot(rel(o.lx - x), rel(o.ly - y)) > STUNT.apart);
  const cand = [];
  for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) for (const vert of [false, true]) {
    if (!(vert ? vseg(bx, by) : hseg(bx, by))) continue;
    cand.push({ bx, by, vert, r: hash(bx, by, vert ? 9103 : 9101) });
  }
  cand.sort((p, q) => p.r - q.r);
  for (const c of cand) {
    if (out.length >= STUNT.roads) break;
    const line = (c.vert ? c.bx : c.by) * 8 + 1, mid = (c.vert ? c.by : c.bx) * 8 + 3 + Math.floor(c.r * 47) % 5 + 0.5; // (the street's middle, and a way along it)
    for (const side of hash(c.bx, c.by, 9105) < 0.5 ? [-1, 1] : [1, -1]) {
      let j = null;
      for (const off of [1.3, 1.6, 2]) { // (out from the street's middle, facing back across it)
        const x = c.vert ? line + side * off : mid, y = c.vert ? mid : line + side * off, dx = c.vert ? -side : 0, dy = c.vert ? 0 : -side;
        if (far(x, y) && (j = stuntTry(x, y, dx, dy, true))) break;
      }
      if (j) { out.push(j); break; }
    }
  }
  for (let k = 0; k < 60000 && out.length < STUNT.n; k++) {
    const x = Math.floor(hash(k, 1, 9107) * S) + 0.5, y = Math.floor(hash(k, 2, 9107) * S) + 0.5;
    if (!stuntLand(x, y) || stuntRoadCell(x, y) || raceInTown(Math.floor(x / 8), Math.floor(y / 8)) || !far(x, y)) continue;
    const d = [[1, 0], [0, 1], [-1, 0], [0, -1]][Math.floor(hash(k, 3, 9107) * 4)], j = stuntTry(x, y, d[0], d[1], false);
    if (j) out.push(j);
  }
  out.forEach((j, i) => { j.id = i; j.key = stuntKey(j); });
  return out;
}
// the ramp at (x, y), and how far along it (0 at the foot, 1 at the lip), or null
function stuntRampAt(x, y) {
  for (const j of stuntJumps()) {
    const rx = rel(x - j.x), ry = rel(y - j.y);
    if (Math.abs(rx) > 0.5 || Math.abs(ry) > 0.5) continue;
    const u = rx * j.dx + ry * j.dy, v = -rx * j.dy + ry * j.dx;
    if (Math.abs(u) <= STUNT.hl && Math.abs(v) <= STUNT.hw) return { j, k: (u + STUNT.hl) / (2 * STUNT.hl) };
  }
  return null;
}
// the ramp's top at (x, y): part of the ground for a car (vehicle-physics.js carGroundSample); -Infinity off it
function stuntRampHeight(x, y) {
  if (!STUNT_JUMPS) return -Infinity;
  const at = stuntRampAt(x, y);
  return at ? at.j.z0 + STUNT.h * at.k : -Infinity;
}
// time's pace this frame (main.js): slowed off a lip you're going to make
function stuntTimeScale() {
  const r = stuntRun;
  if (!r || !r.slow || r.phase !== 'air' || (typeof net !== 'undefined' && net.on)) return 1;
  const e = T - r.t - STUNT.slowFor;
  return e < 0 ? STUNT.slow : e < STUNT.slowEase ? STUNT.slow + (1 - STUNT.slow) * e / STUNT.slowEase : 1;
}
// how far it'll fly from the lip at this speed: up at the slope's rise, from the lip's height
function stuntReach(v) {
  const vz = v * STUNT.h / (2 * STUNT.hl), t = (vz + Math.sqrt(vz * vz + 2 * AIR.g * STUNT.h)) / AIR.g;
  return v * t;
}
// each frame, after the driving (main.js): up a ramp, off its lip, down again
function stepStuntJumps() {
  if (mode !== 'drive' || !me || me.wrecked) { stuntRun = null; return null; }
  const r = stuntRun;
  if (!r || r.phase === 'ramp') {
    const at = stuntRampAt(me.x, me.y), sp = me.v || 0;
    if (at && sp > 0.3 && me.hx * at.j.dx + me.hy * at.j.dy > 0.7) { // (up it, nose first)
      stuntRun = { j: at.j, phase: 'ramp', t: T };
      return null;
    }
    if (r && me.air && T - r.t < 0.5 && sp > STUNT.tryV) { // off the lip (rolled off it slowly: not a go)
      const j = r.j, reach = stuntReach(Math.abs(sp));
      stuntRun = { j, phase: 'air', t: T, a0: Math.atan2(me.hy, me.hx), slow: settings.stuntSlow !== false && reach > j.need * 0.95 };
      return 'off';
    }
    if (r && T - r.t > 0.5) stuntRun = null;
    return null;
  }
  if (me.air) return null;
  // down
  stuntRun = null;
  const j = r.j, d = (rel(me.x - j.lx) * j.dx + rel(me.y - j.ly) * j.dy) * 10;
  const turned = Math.abs(mod(Math.atan2(me.hy, me.hx) - r.a0 + Math.PI, Math.PI * 2) - Math.PI);
  return stuntLanded(j, d, turned, T - r.t);
}
// down off a ramp: d metres past the lip, turned this far from the way it took off, after so long in the air
function stuntLanded(j, d, turned, air) {
  const need = Math.round(j.need * 10), m = Math.round(d);
  if (turned > STUNT.turn) { say(`Stunt jump: ${m} m, but you landed sideways. It doesn't count.`, 4); return { ok: false, why: 'sideways', d }; }
  if (d < j.need * 10) { say(`Stunt jump: ${m} m. You needed ${need} m.`, 4); return { ok: false, why: 'short', d }; }
  if (stuntDone.has(j.key)) { say(`Stunt jump: ${m} m, ${air.toFixed(1)} s in the air. You've done this one.`, 4); return { ok: true, again: true, d }; }
  stuntDone.add(j.key);
  const n = stuntJumps().filter(o => stuntDone.has(o.key)).length, total = stuntJumps().length, all = n >= total;
  const pay = STUNT.pay + (all ? STUNT.all : 0);
  money += pay;
  say(`STUNT JUMP ${n} of ${total}: ${m} m, ${air.toFixed(1)} s in the air. +${fmt$(pay)}${all ? '. That\'s every one of them.' : ''}`, 6);
  if (typeof saveGame === 'function') saveGame();
  return { ok: true, n, total, pay, d };
}
const stuntData = () => [...stuntDone];
function loadStuntJumps(d) { stuntDone = new Set(Array.isArray(d) ? d.filter(k => typeof k === 'string') : []); stuntRun = null; }
