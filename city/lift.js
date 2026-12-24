// ===== lifts: the car, as a machine. It's at a floor (0 the lobby, n the roof) or between two, its doors open by 0..1.
// Call it and it comes; press a floor and the doors shut, it goes, they open. lift-render.js has the car you ride in.
// Pure: no room, no player, no drawing.
const LIFT = {
  storey: 3.3,          // metres a floor
  doors: 0.8,           // seconds to open or shut
  start: 2.5, floor: 0.25, max: 9, // a ride: this long, and this much more a floor, up to this
  callMax: 3.5,         // the longest you wait for it to come
  hold: 6,              // seconds the doors stay open with nobody by them
};
const liftFloors = height => Math.max(2, Math.round(height * 10 / LIFT.storey)); // (height in cells, as the map has it: the roof's number, counting up from 0)
const liftLabel = (k, n) => k <= 0 ? 'L' : k >= n ? 'R' : String(k + 1);
const liftNew = (n, at = 0) => ({ n, pos: clamp(at, 0, n), dest: clamp(at, 0, n), open: 0, st: 'idle', t: 0, len: 0, from: 0, calling: false });
const liftRide = floors => Math.min(LIFT.max, LIFT.start + LIFT.floor * floors);
// send it to floor k. calling: from outside, so it doesn't keep you waiting
function liftSend(c, k, calling = false) {
  if (c.st === 'moving') return false;
  c.dest = k === c.extra ? k : clamp(Math.round(k), 0, c.n); c.calling = calling;
  if (c.dest === c.pos) { if (c.st !== 'open') c.st = 'opening'; else c.t = 0; } else c.st = 'closing';
  return true;
}
// a step. held: somebody's in the doorway. Returns 'shut', 'leave', 'arrive' or 'open' as each happens
function liftStep(c, dt, held = false) {
  if (c.st === 'closing') {
    if (held && c.dest === c.pos) { c.st = 'opening'; return ''; } // (shutting on their own, and somebody's come)
    c.open = Math.max(0, c.open - dt / LIFT.doors);
    if (c.open > 0) return '';
    if (c.dest === c.pos) { c.st = 'idle'; return 'shut'; }
    const d = Math.abs(c.dest - c.pos);
    c.st = 'moving'; c.t = 0; c.from = c.pos; c.len = c.calling ? Math.min(LIFT.callMax, 0.8 + LIFT.floor * d) : liftRide(d);
    return 'leave';
  }
  if (c.st === 'moving') {
    c.t += dt;
    const k = clamp(c.t / c.len, 0, 1);
    c.pos = c.from + (c.dest - c.from) * k * k * (3 - 2 * k);
    if (k < 1) return '';
    c.pos = c.dest; c.st = 'opening'; return 'arrive';
  }
  if (c.st === 'opening') {
    c.open = Math.min(1, c.open + dt / LIFT.doors);
    if (c.open < 1) return '';
    c.st = 'open'; c.t = 0; return 'open';
  }
  if (c.st === 'open') { c.t = held ? 0 : c.t + dt; if (c.t > LIFT.hold) c.st = 'closing'; }
  return '';
}
const liftDir = c => c.st === 'moving' ? Math.sign(c.dest - c.from) : 0;
const liftReads = c => c.two ? ' ' : c.extra != null && (c.dest === c.extra || c.pos === c.extra) ? ' ' : liftLabel(Math.round(c.pos), c.n); // (c.extra: extra-floor.js. That one hasn't a name)
// looking through an opening into a box of a room: from (u, z) in the opening (u across, from the box's middle), with
// the ray going (su, sz) for each metre in. What it meets: 'back', 'left', 'right', 'floor' or 'ceil', how far in, and
// where across and up
function liftLook(u, z, su, sz, half, depth, h, mid = 0) {
  let t = depth, face = 'back';
  if (su < 0 && (-half + mid - u) / su < t) { t = (-half + mid - u) / su; face = 'left'; }
  if (su > 0 && (half + mid - u) / su < t) { t = (half + mid - u) / su; face = 'right'; }
  if (sz < 0 && -z / sz < t) { t = -z / sz; face = 'floor'; }
  if (sz > 0 && (h - z) / sz < t) { t = (h - z) / sz; face = 'ceil'; }
  return { face, t, u: u + su * t, z: z + sz * t };
}
// the lift's little house on the roof (lift-view.js), once you've been up in it: { x, y: the middle of its sill; c, s: the way
// its doors face; z: the roof; lobby, car }. And whether (x, y) is in it, with your feet at that height
let liftHut = null;
function liftHutBlocks(x, y, feet) {
  const h = liftHut; if (!h || feet < h.z - 0.05 || feet >= h.z + 0.27) return false;
  const X = rel(x - h.x), Y = rel(y - h.y), along = X * h.c + Y * h.s, across = -X * h.s + Y * h.c;
  return along < 0 && along > -0.215 && Math.abs(across) < 0.115;
}
