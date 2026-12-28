// ===== how a car in the traffic steers. It has front wheels and a heading: it only changes direction by rolling with the
// wheels turned, never tighter than its lock, so it can't spin on the spot or slide sideways. stepTraffic (traffic.js)
// says how far off the middle of the lane it wants to be (`target`: + toward the kerb, - toward the middle of the road)
// and steerToward gets it there. A car keeps: c.off, how far off the lane it is; c.psi, how far its nose is turned from
// the way the lane goes (+ toward the kerb); c.steer, the curve its wheels are set to (one over the radius).
// Round a corner the lane itself curves (TURN_CURVE), easing into the bend and out of it as a driver winds the wheel on
// and off. The city drives on the left: the turn by the kerb is a left, and the one across the traffic a right.
const STEER = {
  lock: 2.5,        // the wheels hard over: a 4 m circle, about what a car can do
  wind: 6,          // how fast the wheel's wound on (curve a second)
  reach: [.09, .6], // how gradually it goes across: over this many cells standing, and this many more for each cell a second
  easy: .3,         // and this many more in no hurry, drifting back in to the lane (less than 0: in a hurry, it swings harder)
  grip: .6,         // the most it's flung sideways changing lanes (cells/s^2)
  nose: .8,         // the most the nose turns off the lane, crawling (less with speed)
};
// a bend from one lane to the one across it: the wheel wound on over the first 30%, held, and off over the last.
// For a bend that starts one unit short of where the lanes cross and ends one unit past it: [along the old lane,
// along the new one, heading (0 to pi/2), how curved], at even steps along it, and how long it is
const TURN_CURVE = (() => {
  const n = 64, q = .3, sub = 16, pts = [], prof = u => Math.min(1, u / q, (1 - u) / q) / (1 - q) * Math.PI / 2;
  let x = 0, y = 0, th = 0; pts.push([0, 0, 0, 0]);
  for (let i = 0; i < n * sub; i++) { const u = (i + .5) / (n * sub), k = prof(u); th += k / (n * sub) / 2; x += Math.cos(th) / (n * sub); y += Math.sin(th) / (n * sub); th += k / (n * sub) / 2; if ((i + 1) % sub === 0) pts.push([x, y, th, prof((i + 1) / (n * sub))]); }
  const long = 1 / x; return { n, long, pts: pts.map(p => [p[0] * long - 1, p[1] * long, p[2], p[3] / long]), tight: long * (1 - q) / (Math.PI / 2) };
})();
// how far short of the crossing a bend starts (and past it that it ends): the kerbside turn is tight, the one across the
// traffic wide. Both start inside the junction, so one waiting at its line is square to it, and neither goes over the kerb
const TURN_R = { kerb: .58, across: .98 };
const turnSide = (hx, hy, nx, ny) => Math.sign(hx * ny - hy * nx); // (+1: a right, across the traffic; -1: a left, by the kerb; 0: straight on)
const turnReach = side => side > 0 ? TURN_R.across : TURN_R.kerb;
// where the bend is at s (cells past the crossing along the lanes, - before it), for one of reach r:
// [along the old lane from the crossing, along the new one, heading, curve]
function bendAt(s, r) {
  const f = clamp((s + r) / (2 * r), 0, 1) * TURN_CURVE.n, i = Math.min(TURN_CURVE.n - 1, Math.floor(f)), t = f - i, a_ = TURN_CURVE.pts[i], b = TURN_CURVE.pts[i + 1], m = k => a_[k] + (b[k] - a_[k]) * t;
  return [m(0) * r, m(1) * r, m(2), m(3) / r];
}
// the curve to set the wheels to, to end up `target` off the lane and square to it (critically damped: no weaving)
function steerWant(off, psi, target, v, easy = 0) {
  v = Math.abs(v); const a_ = STEER.reach[0] + STEER.reach[1] * v * (easy < 0 ? .6 : 1) + Math.max(0, easy), nose = STEER.nose / (1 + 1.6 * v * v), e = clamp(target - off, -2 * a_ * nose, 2 * a_ * nose), most = Math.min(STEER.lock, STEER.grip * (easy < 0 ? 2 : 1) / Math.max(.01, v * v));
  return clamp(e / (a_ * a_) - 2 * psi / a_, -most, most);
}
// roll it `d` cells (backward if it's less than 0) steering for `target`; how far along the lane that takes it. Standing, only the wheels turn
function steerToward(c, target, d, dt, easy = 0) {
  c.psi ||= 0; c.steer ||= 0;
  const want = steerWant(c.off, c.psi, target, c.v, easy); c.steer += clamp(want - c.steer, -STEER.wind * dt, STEER.wind * dt);
  if (!d) return 0;
  const n = Math.max(1, Math.ceil(Math.abs(d) / .02)), ds = d / n; let along = 0;
  for (let k = 0; k < n; k++) { c.psi += c.steer * ds / 2; along += Math.cos(c.psi) * ds; c.off += Math.sin(c.psi) * ds; c.psi += c.steer * ds / 2; }
  if (Math.abs(c.psi) < 1e-4 && Math.abs(c.off - target) < 1e-4) { c.psi = c.steer = 0; c.off = target; }
  return along;
}
function boxesHit(ax, ay, ac, as, al, aw, bx, by, bc, bs, bl, bw) {
  const rx = bx - ax, ry = by - ay;
  for (const [ux, uy] of [[ac, as], [-as, ac], [bc, bs], [-bs, bc]])
    if (Math.abs(rx * ux + ry * uy) >= al * Math.abs(ux * ac + uy * as) + aw * Math.abs(uy * ac - ux * as) + bl * Math.abs(ux * bc + uy * bs) + bw * Math.abs(uy * bc - ux * bs)) return false;
  return true;
}
// if it steered for `target` from where it is now, how far would it get before touching any of these? Infinity: right by
// them. (each: al, side, how far on it is and how far across; c, s, the way it points; fp, its size)
function steerClear(c, target, things, v = clamp(c.v, .25, .9), room = .03 + .03 * v) {
  if (!things.length) return Infinity;
  const [hl, hw] = carFootprint(c), far = Math.max(...things.map(o => o.al + o.fp[0] + o.fp[1])) + hl, ds = .02;
  const hits = (x, y, psi, by) => things.some(o => boxesHit(x, y, Math.cos(psi), Math.sin(psi), hl + by, hw + by, o.al, o.side, o.c, o.s, o.fp[0], o.fp[1]));
  let x = 0, off = c.off, psi = c.psi || 0, k = c.steer || 0, go = Math.min(v, Math.max(.06, c.v)); // (go: how fast it's going by then, pulling away)
  if (hits(x, off, psi, room)) room = hits(x, off, psi, 0) ? -.03 : 0; // (up against it already)
  for (let s = 0; x < far && s < 6; s += ds) {
    const turn = STEER.wind * ds / go; k += clamp(steerWant(off, psi, target, go) - k, -turn, turn);
    psi += k * ds / 2; x += Math.cos(psi) * ds; off += Math.sin(psi) * ds; psi += k * ds / 2; go = Math.min(v, Math.sqrt(go * go + .8 * ds));
    if (hits(x, off, psi, room)) return s;
  }
  return Infinity;
}
// the way round something, out to `target` or a bit further if that's what it takes: { target, free: how far it'd get
// (Infinity: right round), pace: how fast it can go and still make it }
function steerRound(c, target, things) {
  const v = clamp(c.v, .25, .9);
  // already on its way round: it sticks to the line it picked, unless that would really touch (it doesn't change its mind halfway for a hair)
  if (c.rounding && c.roundOff && Math.sign(c.roundOff) === Math.sign(target) && Math.abs(c.roundOff) > Math.abs(target) - .03 && steerClear(c, c.roundOff, things, v, .012) === Infinity) return { target: c.roundOff, free: Infinity, pace: c.roundPace };
  const most = target > -BLOCKED.centre && target < 0 ? -BLOCKED.centre + .01 : target < 0 ? -.95 : BLOCKED.kerb; let best = { target, free: -1, pace: v };
  for (const k of [1, 1.25, 1.5]) {
    const to = target < 0 ? Math.max(most, target * k) : Math.min(most, target * k), free = steerClear(c, to, things, v);
    if (free === Infinity) return { target: to, free, pace: [1.3, 1.1, .95, .7, .5].find(q => q > v + .05 && steerClear(c, to, things, q) === Infinity) || v }; // (no faster than it's been checked at: quicker, it swings wider)
    if (free > best.free) best = { target: to, free, pace: v };
  }
  return best;
}
