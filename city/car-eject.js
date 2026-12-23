// ===== through the windscreen (after GTA IV): a head-on crash hard enough, nose first into a wall or another car,
// throws you out over the bonnet. You fly on with most of the speed the car lost, come down, skid and tumble along the
// road, lie there a moment and get up, hurt: worse the harder it was, and past what you can take, it's the hospital
// (passOut, actions.js). Not from a police car or an ambulance on a call (belted in on duty), a cab you're riding in,
// or anything slower than EJECT.v. main.js's drive() notes the crash (carEjectNote) and throws you at the end of the
// step (carEjectNow); the walk step hands the tumble to carEjectStep while you're down.
const EJECT = {
  v: 2.1,          // the speed lost in the crash, nose first (units/s: 76 km/h; a saloon tops out at 83)
  frontal: 0.85,   // how square on it has to be (the crash's direction against the car's heading)
  keep: 0.75,      // of the speed it lost, what you fly on with
  up: 2.6,         // m/s up off the bonnet
  hurt: [30, 30, 85], // health: this much at EJECT.v, this much more per unit/s over it, at most this
  skid: 3.5,       // how fast the road takes your speed once you're down (per s)
  lie: 1.4,        // seconds flat once you've stopped
};
let ejectPending = null; // { impact, nx, ny } from this step's crash
// a crash in drive(): impact (units/s lost), the way it went (nx, ny: into what it hit)
function carEjectNote(c, impact, nx, ny) {
  if (c !== me || mode !== 'drive' || c.patrol || c.ev || impact < EJECT.v) return false;
  const f = nx * c.hx + ny * c.hy; // (+: nose first)
  if (f < EJECT.frontal) return false;
  if (!ejectPending || ejectPending.t !== T || impact > ejectPending.impact) ejectPending = { impact, nx, ny, t: T };
  return true;
}
// the end of drive(): out you go, if this step's crash was the one
function carEjectNow(c) {
  const e = ejectPending; ejectPending = null;
  if (!e || e.t !== T || c !== me || mode !== 'drive') return false;
  const [hl] = carFootprint(c), hx = c.hx, hy = c.hy, fly = e.impact * EJECT.keep;
  c.v = 0; c.yawV = 0;
  leaveCar(); // (out of it as from E: the car stays, a race or a shift ends: actions.js)
  if (mode !== 'walk') return false;
  // from the windscreen, over the bonnet: as far out past the nose as there's room for, feeling forward from your seat
  // (never through a wall or the trim on it; no room at all, and it's where you'd have stepped out)
  for (let d = 0; d <= hl + 0.08; d += 0.02) { const x = worldCoord(c.x + hx * d), y = worldCoord(c.y + hy * d); if (!free(x, y)) break; px = x; py = y; }
  a = Math.atan2(hy, hx); pitch = -0.35;
  body.z = 0.9; body.vz = EJECT.up; body.peak = body.z; body.seat = null; body.crouch = 0;
  body.mx = hx * fly; body.my = hy * fly; body.hop = 1;
  body.down = { t: 0, ground: 0, hurt: Math.min(EJECT.hurt[2], EJECT.hurt[0] + EJECT.hurt[1] * (e.impact - EJECT.v)) };
  if (typeof actx !== 'undefined' && actx) { if (!carShotPlay('glass', 1, { when: 0.04 })) { playClip('crash', 0.8); tone(actx.currentTime + 0.05, 340, 0.08, 0.06, 'square'); } } // (and the glass)
  say(pick(['Through the windscreen.', 'You go out through the glass.', 'No seatbelt. Out over the bonnet you go.']), 3);
  return true;
}
// each frame while you're down (main.js's walk step, in place of walking): flying on, then skidding along the road,
// then flat a moment. True while it has you.
function carEjectStep(dt) {
  const d = body.down; if (!d) return false;
  const air = body.z > 0 || body.vz > 0;
  if (!air) {
    if (!d.landed) { // down on the road: what it cost you
      d.landed = true;
      if (hurt(d.hurt)) { body.down = null; passOut('Thrown through the windscreen.'); return true; }
    }
    d.lt = (d.lt || 0) + dt;
    const k = Math.exp(-EJECT.skid * dt); body.mx *= k; body.my *= k;
    if (Math.hypot(body.mx, body.my) < 0.05) { body.mx = body.my = 0; d.ground += dt; }
  }
  // (what's clear with you up in the air may not be as you come down: back the way you came till it is. And move() lets
  // you walk out of a wall you're in, which would fly you on through it: not from there)
  const way = d.way ??= []; while (!free(px, py) && way.length) { [px, py] = way.pop(); body.mx = body.my = 0; }
  if (free(px, py)) { if (body.mx || body.my) { way.push([px, py]); move(body.mx * dt, body.my * dt); } } else body.mx = body.my = 0;
  d.t += dt;
  if (d.ground >= EJECT.lie) { body.down = null; say(pick(['You get up off the road.', 'Up, slowly. Nothing\'s broken. Probably.']), 3); }
  return true;
}
// how far your eyes are down while you're lying in the road (moves.js eyeLift): flat out once you've landed
const carEjectEyeDrop = () => body.down && body.down.landed ? 1.25 * Math.min(1, (body.down.lt || 0) * 4) : 0;
