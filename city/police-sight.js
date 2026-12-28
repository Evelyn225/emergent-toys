// ===== being noticed. When you're wanted, police who can see you take a moment to be sure it's you: a blink across the
// pavement, a couple of seconds from the far end of the street. How sure each one is (spot, 0 to 1) is kept on the
// officer, the cruiser or the helicopter; at 1 they have you (wanted.seen). Get out of sight and it wears off again.
// (A crime done in front of one needs no working out: addWanted.) And the arrows round the middle of the screen that
// say who's looking: one for each, or one between a few standing together. crime-ui.js draws them.
const NOTICE = { near: 0.25, far: 2.2, room: 0.8, heli: 1.5, forget: 4 }; // (seconds: right beside you; added at the edge of their sight, outdoors, in a room, from the air; to forget you)
let policeEyes = []; // everyone who's looking this frame: { who, x, y (from you, tens of metres), an, spot }
// one of them, for dt seconds: do they have you? sees: nothing in the way; f: how far off, of how far they can see (0 to 1)
function notice(c, sees, f, dt, dx, dy, far = NOTICE.far) {
  const was = c.spot || 0;
  if (!sees) { if (was > 0) c.spot = Math.max(0, was - dt / NOTICE.forget); return false; }
  c.spot = Math.min(1, was + dt / (NOTICE.near + far * clamp(f, 0, 1)));
  policeEyes.push({ who: c, x: dx, y: dy, an: Math.atan2(dy, dx), spot: Math.max(0, c.spot) });
  return c.spot >= 1;
}
// they've all lost their thread. less than 0: and they're looking somewhere else for a bit
function forgetYou(spot = 0) {
  for (const c of [...footCops, ...roomCops, ...roofCops, ...cars, ...heli ? [heli] : []]) if (c.spot !== undefined || spot) { if (spot) c.spot = spot; else delete c.spot; }
  if (!spot) { policeEyes = []; sightArrows.length = 0; }
}
// who out on the street could spot you: officers on foot, the cars on the case, and a patrol car that happens by
const POLICE_JOIN = 2; // (cars that join in having seen you, over what your stars bring)
const patrolLooks = c => c.patrol && !playerCar(c) && (c.pursuit || !(c.roadblock || c.returning || c.parked || c.wrecked || c.emptied || c.bay));
function streetPoliceSee(wx, wy, dt) {
  const range = copSight(), room_ = cars.filter(c => c.pursuit).length < UNITS[wanted.stars] + POLICE_JOIN; let seen = false; // (range: further, the better they know your face)
  const look = c => { const dx = rel(c.x - wx), dy = rel(c.y - wy), d = Math.hypot(dx, dy); return notice(c, !c.down && d < range && lineOfSight(c.x, c.y, wx, wy), d / range, dt, dx, dy); };
  for (const c of footCops) if (!c.dead && look(c)) seen = true;
  for (const c of cars) if ((c.pursuit || room_) && patrolLooks(c) && look(c)) { seen = true; if (!c.pursuit) sendUnit(c); }
  return seen;
}

// ---- the arrows. They're kept from frame to frame, so one turns and fades instead of jumping, and two police walking
// up to each other don't flick between one arrow and two
const SIGHT_ARROW = { together: 1.2, wide: 1, same: 0.25, keep: 1.5, most: 6, turn: 12, in: 0.12, out: 0.4 }; // (standing this near each other, and no further apart than this to look at; this close to look at however far apart; once together, this much slacker; at most; how quickly it turns; seconds to fade)
const sightArrows = []; // { an (which way, in the world), spot, a (how solid), who (the police it stands for), hitT (when it went red) }
const angleOff = (p, q) => Math.abs(mod(p - q + Math.PI, TAU) - Math.PI);
// who's in with whom: into whichever lot they're standing with (the middle of it), or would be drawn on top of
function sightGroups(eyes) {
  const out = [];
  for (const e of [...eyes].sort((p, q) => q.spot - p.spot || Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y))) {
    const into = out.find(o => { const k = sightArrows.some(s => s.who.has(o.of[0].who) && s.who.has(e.who)) ? SIGHT_ARROW.keep : 1, off = angleOff(Math.atan2(o.y, o.x), e.an);
      return off < SIGHT_ARROW.same * k || off < SIGHT_ARROW.wide * k && Math.hypot(o.x - e.x, o.y - e.y) < SIGHT_ARROW.together * k; });
    if (into) { const n = into.of.push(e); into.x += (e.x - into.x) / n; into.y += (e.y - into.y) / n; } else out.push({ of: [e], x: e.x, y: e.y });
  }
  return out.slice(0, SIGHT_ARROW.most).map(o => o.of);
}
function stepSightArrows(dt) {
  const left = new Set(sightArrows);
  for (const o of sightGroups(policeEyes)) {
    let x = 0, y = 0; for (const e of o) { x += Math.cos(e.an) * (.1 + e.spot); y += Math.sin(e.an) * (.1 + e.spot); }
    const an = Math.atan2(y, x), spot = o[0].spot;
    let s = [...left].find(s => s.who.has(o[0].who)) || [...left].find(s => o.some(e => s.who.has(e.who)));
    if (s) left.delete(s); else sightArrows.push(s = { an, spot: 0, a: 0, who: null, hitT: -1 });
    s.an += (mod(an - s.an + Math.PI, TAU) - Math.PI) * (1 - Math.exp(-SIGHT_ARROW.turn * dt));
    if (spot >= 1 && s.spot < 1) s.hitT = T;
    s.spot = spot; s.a = Math.min(1, s.a + dt / SIGHT_ARROW.in); s.who = new Set(o.map(e => e.who));
  }
  for (const s of left) if ((s.a -= dt / SIGHT_ARROW.out) <= 0) sightArrows.splice(sightArrows.indexOf(s), 1); // (they've lost sight of you)
}
