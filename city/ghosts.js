// ===== ghost replays: your best run, run again beside you. Every courier rooftop run (on foot), every night sprint and
// every drag (in a car; the drag's best by elapsed time, its ghost in your own lane, the other being taken) is recorded as you go; when it's a new best, the recording is kept, and the next time you run that route
// the ghost runs it too, at the pace you set: a pale cyan you (or your car), see-through, that nothing hits. In a sprint
// the HUD says how far ahead or behind it you are. Kept in their own localStorage entry, not the save (ghost-ui.js).
// In a room with other players, starting a run asks them for theirs (net-race.js): the quickest of their bests and
// yours is the one that runs, and the HUD names whose it is. Theirs are kept for the visit, not stored.
const GHOST = {
  dt: 0.2,    // seconds between samples (played back on a smooth curve through them)
  maxT: 600,  // a run longer than 10 minutes isn't recorded
  linger: 1,  // seconds the ghost waits at the finish before it goes
  v: 1,
  peerSecs: 300, // a run longer than this isn't sent to other players (a sprint's about a minute)
};
let ghosts = {};      // route id -> { secs, kind: 'car' | 'foot', sig, car: { type, body, look } (a car), pts: [x, y, z, a, p, ...] }
let ghostRec = null;  // the run being recorded: { id, kind, sig, car, pts }
let peerGhosts = {};  // route id -> the quickest another player has sent: as ghosts, with { name, from }
let ghostAsked = null; // the run other players were last asked about (its id and sig)
let ghostsRead = false; // (read from storage the first time there's a run: ghost-ui.js; by then the city's built)
// p: in a car, how far along the race line (for the gap); on foot, what you were doing
const GHOST_POSE = ['stand', 'walk', 'run', 'reach', 'crouch'];
const ghostSig = (x, y) => Math.round(x * 10) + ',' + Math.round(y * 10); // (where the route is: a ghost from a city built differently isn't shown)

// the run under way that can have a ghost, or null: { id, kind, sig, t (seconds into it) }. On the grid before the
// green, a sprint's ghost sits on the line (grid: true) and nothing is recorded yet.
function ghostRun() {
  const r = typeof race !== 'undefined' ? race : null;
  if (r && !r.over && r.kind === 'sprint' && (r.phase === 'grid' || r.phase === 'go') && me)
    return { id: r.spot.id, kind: 'car', sig: ghostSig(r.spot.x, r.spot.y), t: r.phase === 'go' ? T - r.goT : 0, grid: r.phase === 'grid' };
  // the drag: on the line through the tree (and a jumped start's wait for the green), timed from the green; over the
  // line against another player and waiting for their time, it holds what it's got (hold)
  if (r && !r.over && r.kind === 'drag' && (r.phase === 'tree' || r.phase === 'go') && me) {
    const grid = r.phase === 'tree' || T < r.goT;
    return { id: 'drag', kind: 'car', sig: ghostSig(r.spot.x, r.spot.y), t: grid ? 0 : T - r.goT, grid, hold: r.waitT != null };
  }
  if (courierJob && !courierJob.street) {
    const route = courierRoute(); if (!route) return null;
    return { id: 'courier:' + route.id, kind: 'foot', sig: ghostSig(route.recipient.x, route.recipient.y), t: courierJob.took };
  }
  return null;
}
// where you are now, as a sample
function ghostSelf(kind) {
  if (kind === 'car') return [me.x, me.y, 0, Math.atan2(me.hy, me.hx), race?.s || 0];
  const z = mode === 'ladder' && climbing ? climbing.z : mode === 'roof' ? roofH + Math.max(0, body.z) / 10 : walkGround(px, py) + Math.max(0, body.z) / 10;
  const sp = Math.hypot(body.mx || 0, body.my || 0);
  const pose = mode === 'ladder' ? 3 : body.z > 0.05 ? 4 : sp > 0.65 ? 2 : sp > 0.05 ? 1 : 0;
  return [px, py, z, a, pose];
}
const ghostRound = v => Math.round(v * 100) / 100;
function ghostPush(rec, s) { for (const v of s) rec.pts.push(ghostRound(v)); }

// each frame (main.js, after the races and the courier have stepped): a sample every GHOST.dt of the run
function stepGhosts() {
  const run = ghostRun();
  if (run && !ghostsRead) { ghostsRead = true; if (typeof ghostLoadStore === 'function') ghostLoadStore(); }
  const ask = run && !run.hold ? run.id + '@' + run.sig : null;
  if (ask && ask !== ghostAsked && settings.ghosts !== false && typeof netGhostAsk === 'function') netGhostAsk(run); // (net-race.js)
  ghostAsked = ask || (run?.hold ? ghostAsked : null);
  if (run?.hold) return;
  if (!run || run.grid) { ghostRec = null; return; }
  if (!ghostRec || ghostRec.id !== run.id || run.t + 1e-6 < (ghostRec.pts.length / 5 - 1) * GHOST.dt) // (a new run, or the clock went back: a load)
    ghostRec = { id: run.id, kind: run.kind, sig: run.sig, pts: [], car: run.kind === 'car' ? { type: me.type, body: me.body, look: me.look ? { ...me.look } : undefined } : undefined };
  if (run.t > GHOST.maxT) { ghostRec.over = true; return; }
  while (ghostRec.pts.length / 5 * GHOST.dt <= run.t) ghostPush(ghostRec, ghostSelf(run.kind));
}
// the run's over and counted (courier.js finishCourier, street-races.js raceFinish): a new best keeps the recording.
// Returns whether it was kept. last: where you crossed the line, if that wasn't this frame (the drag, waiting on
// another player's time)
function ghostDone(id, secs, best, last = null) {
  const rec = ghostRec; ghostRec = null;
  if (!best || !rec || rec.id !== id || rec.over || !(secs > 0) || rec.pts.length < 10) return false;
  const at = last || ghostSelf(rec.kind);
  while (rec.pts.length / 5 * GHOST.dt < secs) ghostPush(rec, at); // (any it missed this frame)
  ghostPush(rec, at); // (the last one: where you crossed the line, at the time you did)
  ghosts[id] = { secs: ghostRound(secs), kind: rec.kind, sig: rec.sig, car: rec.car, pts: rec.pts, end: secs - (rec.pts.length / 5 - 2) * GHOST.dt };
  if (typeof ghostStore === 'function') ghostStore();
  return true;
}

// sample k's time: every GHOST.dt, but the last, which is when you finished
const ghostTimeOf = (g, k) => k < g.pts.length / 5 - 1 ? k * GHOST.dt : (k - 1) * GHOST.dt + (g.end ?? GHOST.dt);
// the ghost's own sample k (clamped to the run)
const ghostPt = (g, k) => { const n = g.pts.length / 5, i = 5 * clamp(k, 0, n - 1); return g.pts.slice(i, i + 5); };
// where the ghost is t seconds into its run: a smooth curve through the samples (Catmull-Rom), the heading the short way round
function ghostAt(g, t) {
  const n = g.pts.length / 5;
  t = clamp(t, 0, g.secs);
  let k = Math.min(n - 2, Math.floor(t / GHOST.dt));
  const t0 = ghostTimeOf(g, k), t1 = ghostTimeOf(g, k + 1), f = clamp((t - t0) / Math.max(1e-6, t1 - t0), 0, 1);
  const p0 = ghostPt(g, k - 1), p1 = ghostPt(g, k), p2 = ghostPt(g, k + 1), p3 = ghostPt(g, k + 2);
  const cr = (a0, a1, a2, a3) => a1 + 0.5 * f * (a2 - a0 + f * (2 * a0 - 5 * a1 + 4 * a2 - a3 + f * (3 * (a1 - a2) + a3 - a0)));
  const along = j => cr(rel(p0[j] - p1[j]), 0, rel(p2[j] - p1[j]), rel(p3[j] - p1[j]));
  const x = worldCoord(p1[0] + along(0)), y = worldCoord(p1[1] + along(1));
  const turn = Math.atan2(Math.sin(p2[3] - p1[3]), Math.cos(p2[3] - p1[3]));
  return { x, y, z: p1[2] + (p2[2] - p1[2]) * f, a: p1[3] + turn * f, p: f < 0.5 ? p1[4] : p2[4], s: p1[4] + (p2[4] - p1[4]) * f, f };
}
// the ghost for a run: your best, or another player's if theirs is quicker (it has their name on it)
function ghostFor(run) {
  const fits = g => g && g.sig === run.sig && g.kind === run.kind ? g : null;
  const own = fits(ghosts[run.id]), theirs = fits(peerGhosts[run.id]);
  return theirs && (!own || theirs.secs < own.secs) ? theirs : own;
}
// the ghost to show now, or null: { x, y, z, a, p, kind, car, g }
function ghostView() {
  if (settings.ghosts === false || !ghostsRead) return null;
  const run = ghostRun(); if (!run) return null;
  const g = ghostFor(run);
  if (!g || run.t > g.secs + GHOST.linger) return null;
  return { ...ghostAt(g, run.t), kind: g.kind, car: g.car, g, t: run.t };
}
// in a sprint: seconds behind the ghost (+) or ahead of it (-), from when it was where you are now along the line
function ghostGap() {
  const run = ghostRun(); if (!run || run.grid || run.kind !== 'car' || settings.ghosts === false) return null;
  const g = ghostFor(run); if (!g) return null;
  const s = race.s || 0, n = g.pts.length / 5;
  if (!(s > 1)) return null;
  for (let k = 1; k < n; k++) {
    const s1 = g.pts[5 * k + 4];
    if (s1 < s) continue;
    const s0 = g.pts[5 * (k - 1) + 4], t0 = ghostTimeOf(g, k - 1), t1 = ghostTimeOf(g, k);
    return run.t - (t0 + (t1 - t0) * clamp((s - s0) / Math.max(1e-6, s1 - s0), 0, 1));
  }
  return run.t - g.secs; // (past where it finished)
}

// ---- kept (ghost-ui.js reads and writes them): checked on the way in, as a save is
function ghostsData() { return { v: GHOST.v, layout: CITY_LAYOUT_ID, ghosts }; }
// one ghost as stored or sent: the shape we expect, or null. maxT: the longest run taken
function ghostCheck(id, g, maxT = GHOST.maxT) {
  if (typeof id !== 'string' || !/^(sprint\d|drag|courier:[a-z0-9_-]{1,40})$/.test(id) || !g || typeof g !== 'object' || !['car', 'foot'].includes(g.kind) || typeof g.sig !== 'string' || g.sig.length > 24) return null;
  if (!Number.isFinite(g.secs) || g.secs <= 0 || g.secs > maxT + 1) return null;
  if (!Array.isArray(g.pts) || g.pts.length < 10 || g.pts.length % 5 || g.pts.length > 5 * (maxT / GHOST.dt + 3) || !g.pts.every(Number.isFinite)) return null;
  const look = g.car?.look && typeof g.car.look === 'object' ? (typeof loadLook === 'function' ? loadLook(g.car.look) : g.car.look) : undefined; // (as a save's: car-tuning.js)
  const car = g.kind === 'car' && g.car && Object.hasOwn(VEHICLES, g.car.type) ? { type: g.car.type, body: Number.isFinite(g.car.body) ? g.car.body : undefined, look } : undefined;
  if (g.kind === 'car' && !car) return null;
  return { secs: g.secs, kind: g.kind, sig: g.sig, car, pts: g.pts, end: Number.isFinite(g.end) ? clamp(g.end, 0, GHOST.dt) : GHOST.dt };
}
function loadGhosts(d) {
  ghosts = {}; ghostRec = null; ghostsRead = true;
  if (!d || typeof d !== 'object' || d.v !== GHOST.v || d.layout !== CITY_LAYOUT_ID || !d.ghosts || typeof d.ghosts !== 'object') return;
  for (const [id, g] of Object.entries(d.ghosts)) { const ok = ghostCheck(id, g); if (ok) ghosts[id] = ok; }
}
// ---- other players' (net-race.js carries them): yours to send, for a run they're starting, or null
function ghostForPeer(id, sig) {
  if (!ghostsRead && typeof ghostLoadStore === 'function') ghostLoadStore();
  const g = typeof id === 'string' && Object.hasOwn(ghosts, id) ? ghosts[id] : null;
  if (!g || g.sig !== sig || g.secs > GHOST.peerSecs) return null;
  return { id, v: GHOST.v, secs: g.secs, kind: g.kind, sig: g.sig, car: g.car, pts: g.pts, end: g.end };
}
// theirs, sent: kept if it's the quickest anyone's sent for that run. Returns it kept (with name), or null
function ghostFromPeer(d, name, from) {
  if (!d || typeof d !== 'object' || d.v !== GHOST.v) return null;
  const g = ghostCheck(d.id, d, GHOST.peerSecs); if (!g) return null;
  const was = peerGhosts[d.id];
  if (was && was.sig === g.sig && was.from !== from && was.secs <= g.secs) return null;
  return peerGhosts[d.id] = { ...g, name, from };
}
