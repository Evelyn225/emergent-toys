// ===== people diving out of the way of a car (DRIVING_PLAN.md, after GTA IV's pedestrians). Somebody in the path of a
// car coming at them sees it, takes a moment to react (PED_DODGE.react), and if there's still time to get clear they
// throw themselves aside, away from its line: flat on the pavement a moment, up again, and a few words for the driver
// if it was you. Too close, too fast, and they freeze, and it hits them as before (main.js, traffic.js). The cars
// that can do it are the ones that don't stop for people: yours, one rolling loose or knocked out of its lane, a
// cruiser or racer driving on the tyres, another player's. Lane traffic already waits for them (traffic.js room_).
// The dive is a knock-down of its own (p.down with dive: true): drawn the same way, sprawled then flat then up, and a
// car goes over somebody who's down. Officers on foot dive too. A car up on the pavement at speed sends the people
// beside its way running (p.flee, as from a gunshot: people.js stepFlee) as well. stepPedDodge runs before
// stepPeople (traffic.js stepTraffic).
const PED_DODGE = {
  look: 3.5, // how far ahead of a car anyone looks at it (units)
  see: 1.8, // how soon before it'd reach them they notice it (s)
  react: [0.6, 1.1], // from noticing to moving (s), each time
  path: 0.17, // how far from the car's line its bumper still hits you (main.js: 0.15 round the bumper)
  clear: 0.21, // where a dive lands you, off its line
  speed: 0.7, // how fast the dive takes you sideways (units/s: 7 m/s for a third of a second)
  fly: 0.3, // seconds in the air
  dur: 1.5, // down and up again (s)
  minV: 0.5, // slower than this (18 km/h) nobody bothers
  // a car up on the pavement and going (above 29 km/h): the people near its way, not right in it, scatter
  scatter: { v: 0.8, wide: 0.7, see: 1.4, run: [1, 1.6] },
};
const PED_SHOUTS = ['"Watch where you\'re going!"', '"Are you crazy?!"', '"Slow down, maniac!"', '"You nearly killed me!"', '"Learn to drive!"', '"HEY!"'];
// the cars that could run somebody down: moving, and not lane traffic (which stops for people)
function pedDodgeCars() {
  const out = [];
  for (const c of cars) {
    if (c.wrecked || Math.abs(c.v || 0) < PED_DODGE.minV) continue;
    if (c === me && mode === 'drive' || c.loose || c.pursuit || c.racer || c.remote || playerCar(c)) out.push(c);
  }
  return out;
}
// p in c's path: [time till it reaches them (s), which side of its line they're on (+1 left of travel, -1 right), how
// far off its line], or null
function pedThreat(c, p, wide = PED_DODGE.path) {
  const sg = Math.sign(c.v), a = c.travelA ?? Math.atan2(c.hy, c.hx), dx = Math.cos(a) * sg, dy = Math.sin(a) * sg;
  const rx = rel(p.x - c.x), ry = rel(p.y - c.y), along = rx * dx + ry * dy, lat = -rx * dy + ry * dx;
  const nose = carFootprint(c)[0];
  if (along < nose * 0.5 || along > PED_DODGE.look || Math.abs(lat) > wide) return null;
  return [(along - nose) / Math.abs(c.v), lat >= 0 ? 1 : -1, Math.abs(lat), dx, dy];
}
const pedOpen = (x, y) => !map[idx(Math.floor(x), Math.floor(y))] && !isWater(x, y);
const pedOnPavement = c => roadBump(c.x, c.y) >= SUSPENSION.kerb * 0.9; // (up the kerb: vehicle-physics.js)
function stepPedDodge(dt, rand = Math.random) {
  // the dives under way: sideways through the air, then down a moment (stepDown in people.js counts that)
  for (const p of [...people, ...footCops]) {
    const d = p.down; if (!d || !d.dive) continue;
    if (d.left > 0) {
      const s = Math.min(d.left, dt * d.v), nx = worldCoord(p.x + d.fx * s), ny = worldCoord(p.y + d.fy * s);
      d.left -= s; if (pedOpen(nx, ny)) { p.x = nx; p.y = ny; } else d.left = 0;
    }
    if (d.t + dt >= d.dur && d.by === me && mode === 'drive' && !d.shouted) { // (getting up: a word for the driver, if it was you)
      d.shouted = true;
      if (Math.hypot(rel(p.x - px), rel(p.y - py)) < 3 && rand() < 0.6 && !(msgT > 0)) say(pick(PED_SHOUTS), 2);
    }
  }
  const movers = pedDodgeCars(), all = [...people, ...footCops];
  if (!movers.length) { for (const p of all) delete p.dodge; return; }
  const paved = movers.filter(c => Math.abs(c.v) > PED_DODGE.scatter.v && pedOnPavement(c));
  for (const p of all) {
    if (p.hidden || p.down || p.dead || p.hooked || p.follow) { delete p.dodge; continue; }
    if (!simulated(p.x, p.y)) continue;
    let th = null, by = null;
    for (const c of movers) {
      if (Math.abs(rel(p.x - c.x)) > PED_DODGE.look || Math.abs(rel(p.y - c.y)) > PED_DODGE.look) continue;
      const t = pedThreat(c, p);
      if (t && t[0] < PED_DODGE.see && (!th || t[0] < th[0])) { th = t; by = c; }
    }
    if (!th) {
      if (p.dodge && T - p.dodge.t0 > 2) delete p.dodge;
      if (!p.flee && people.includes(p)) for (const c of paved) { // (beside its way, on the pavement: they run for it)
        const t = pedThreat(c, p, PED_DODGE.scatter.wide);
        if (!t || t[0] > PED_DODGE.scatter.see) continue;
        const [, side, , dx, dy] = t, run = PED_DODGE.scatter.run;
        p.flee = { t: run[0] + rand() * (run[1] - run[0]), x: -dy * side * 0.8 + dx * 0.6, y: dx * side * 0.8 + dy * 0.6 }; p.talk = 0;
        break;
      }
      continue;
    }
    if (!p.dodge) p.dodge = { t0: T, at: T + PED_DODGE.react[0] + rand() * (PED_DODGE.react[1] - PED_DODGE.react[0]) };
    if (T < p.dodge.at) continue; // (still taking it in)
    // which way: away from the car's line, unless there's a wall there; can they get clear before it's on them?
    const [tti, side, off, dx, dy] = th;
    let way = side, need = PED_DODGE.clear - off;
    const land = w => { const n = w === side ? need : PED_DODGE.clear + off; return pedOpen(p.x - dy * w * n, p.y + dx * w * n) ? n : null; };
    if (land(way) == null) { way = -side; if (land(way) == null) { delete p.dodge; continue; } need = land(way); }
    if (tti < need / PED_DODGE.speed * 0.7) continue; // (no time: frozen to the spot)
    p.down = { t: 0, dur: PED_DODGE.dur, fx: -dy * way, fy: dx * way, dive: true, v: need / PED_DODGE.fly, left: need, by };
    delete p.dodge; delete p.flee; if (p.path) p.talk = 0;
  }
}
