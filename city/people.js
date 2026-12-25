// ---- doors: every shop, lobby and front door, as a point on the sidewalk outside it.
// {x, y: on the walking line (0.12 / 1.88 into a street), nx, ny: one step inside, sh: the shop, use: what it's for}
const NIGHTLIFE = new Set(['BAR', 'KARAOKE', 'MAHJONG', 'ARCADE', 'LIQUOR']);
const doors = [];
{
  const seen = new Set();
  for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) {
    if (blockKind(bx, by)) continue;
    const dist = districtOf(bx, by);
    for (let ly = 2; ly < 8; ly++) for (let lx = 2; lx < 8; lx++) {
      const sh = SHOP[idx(bx * 8 + lx, by * 8 + ly)];
      if (!sh || seen.has(sh) || sh.kind === SHOP_SHUT) continue;
      const X = bx * 8 + lx + 0.5, Y = by * 8 + ly + 0.5;
      const face = ly === 2 && hseg(bx, by) ? [X, by * 8 + 1.88, 0, 1] : ly === 7 && hseg(bx, by + 1) ? [X, by * 8 + 8.12, 0, -1]
                 : lx === 2 && vseg(bx, by) ? [bx * 8 + 1.88, Y, 1, 0] : lx === 7 && vseg(bx + 1, by) ? [bx * 8 + 8.12, Y, -1, 0] : null;
      if (!face) continue;
      seen.add(sh);
      // half of downtown's lobbies are offices; everywhere else a numbered door is somebody's home
      const use = sh.kind === SHOP_APTS ? (dist === 'downtown' && fract(sh.word.length * 0.37 + bx * 0.13 + by * 0.71) < 0.5 ? 'work' : 'home')
                : NIGHTLIFE.has(sh.word) ? 'bar' : 'shop';
      doors.push({ x: worldCoord(face[0]), y: worldCoord(face[1]), nx: face[2] * 0.1, ny: face[3] * 0.1, sh, use, dist });
    }
  }
}
const doorsB = bucketed(doors);
// nearest door within r blocks that passes `ok`
function nearestDoor(x, y, ok, r = 2) {
  const cx = Math.floor(x / 8), cy = Math.floor(y / 8);
  let best = null, bd = Infinity;
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) for (const d of doorsB[bi(cx + i, cy + j)]) {
    const dd = Math.hypot(rel(d.x - x), rel(d.y - y));
    if (dd < bd && ok(d)) { bd = dd; best = d; }
  }
  return best;
}
// a pub is a better night out than a liquor store
const barOK = t => d => d.use === 'bar' && d.sh.word !== 'LIQUOR' && openAt(d.sh, t);
// which doors suit each part of the routine
const USES = { home: d => d.use === 'home', lobby: d => d.use === 'home' || d.use === 'work' && d.sh.kind === SHOP_APTS, work: d => d.use === 'work' || d.use === 'shop' && openAt(d.sh, tod),
               bar: d => barOK(tod)(d), shop: d => d.use === 'shop' && openAt(d.sh, tod) };

// ---- routines: what someone wants to be doing at game hour t. `jit` staggers people by up to an hour or so.
// worker: home, work 7-17, a drink or errands, an evening stroll, home. owl: bars till 3:30, sleeps till noon, out
// again at night. errands: shops in the morning and afternoon. dogwalker: walks the dog first thing, at lunch and before
// dinner (only in daylight hours), errands in between. A few residents take late walks, even before dawn.
function activity(p, t) {
  const h = mod(t - p.jit, 24);
  if (p.nightWalk && (h >= 21 || h < 7)) return 'wander';
  if (p.role === 'worker') return h < 7 ? 'home' : h < 17 ? 'work' : h < 19.5 ? (p.social ? 'bar' : 'shop') : h < 21.5 ? 'wander' : 'home';
  if (p.role === 'dogwalker') return h < 7.5 ? 'home' : h < 9 ? 'wander' : h < 12 ? 'shop' : h < 12.5 ? 'home' : h < 14 ? 'wander' : h < 17 ? 'shop' : h < 19.5 ? 'wander' : 'home';
  if (p.role === 'owl') return h < 3.5 ? 'bar' : h < 12 ? 'home' : h < 17 ? 'wander' : h < 19 ? 'shop' : 'bar';
  return h < 8 ? 'home' : h < 12 ? 'shop' : h < 15 ? 'wander' : h < 18.5 ? 'shop' : h < 21 ? 'wander' : 'home';
}
// where that activity happens: their own home / workplace, or the nearest open bar / shop
function placeFor(p, act, t) {
  if (act === 'home') { // a walk home across town would take all night: one nearby will do (see planPerson)
    if (Math.hypot(rel(p.home.x - p.x), rel(p.home.y - p.y)) > 16) p.home = nearestDoor(p.x, p.y, USES.home, 2) || p.home;
    return p.home;
  }
  if (act === 'work') return p.work;
  if (act === 'bar') return nearestDoor(p.x, p.y, barOK(t));
  if (act === 'shop') return nearestDoor(p.x, p.y, d => d.use === 'shop' && openAt(d.sh, t) && Math.random() < 0.5)
                          || nearestDoor(p.x, p.y, d => d.use === 'shop' && openAt(d.sh, t));
  return null;
}

// ---- pedestrians: walk a graph of sidewalk corners (offsets 0.12 / 1.88 from each street base) toward wherever their
// routine sends them. Short legs (1.76) cross a street and wait for the walk signal; long legs (6.24) run along a block,
// going in at their door when they pass it, or detouring through a park (bench rest) when they're just out walking.
const people = [];
// where people live: brownstones have the most front doors, but everywhere has residents
const HOME_WEIGHT = { brownstones: 3, midtown: 3, chinatown: 2, downtown: 1.5, industrial: 0.5 };
const homesIn = {}, jobs = doors.filter(d => d.use === 'work' || d.use === 'shop');
for (const d of doors) if (d.use === 'home') (homesIn[d.dist] || (homesIn[d.dist] = [])).push(d);
function pickHome() {
  const ds = Object.keys(homesIn), w = ds.map(d => HOME_WEIGHT[d] || 1);
  let r = Math.random() * w.reduce((s, v) => s + v), k = 0;
  while ((r -= w[k]) > 0) k++;
  return pick(homesIn[ds[k]]);
}
function spawnPerson() {
  const home = pickHome();
  const work = nearestDoor(home.x + (Math.random() - 0.5) * 24, home.y + (Math.random() - 0.5) * 24, d => d.use === 'work' || d.use === 'shop', 2) || pick(jobs);
  const r = Math.random(), role = r < 0.5 ? 'worker' : r < 0.72 ? 'owl' : r < 0.93 ? 'errands' : 'dogwalker';
  const p = { x: home.x, y: home.y, path: [], last: [0, 0], wait: 0, hidden: false, sp: 0.1 + Math.random() * 0.06, legs: 0,
              shirt: pick([RED, BLUE, GREEN, MAG, ORANGE, WHITE, YEL]), pants: pick([BLUE, GRAY]), ph: Math.random() * 9,
              home, work, role, social: Math.random() < 0.6, jit: Math.random() * 1.5 - 0.5, act: '', goal: null };
  p.nightWalk = role !== 'owl' && hash(home.x, home.y, Math.floor(p.jit * 1e6)) < 0.075;
  people.push(p);
  // start the day where the routine has them: indoors somewhere, or out on the street near home
  const act = activity(p, tod), place = placeFor(p, act, tod);
  if (place) { p.x = place.x; p.y = place.y; p.act = act; p.inside = place; p.hidden = true; p.wait = Math.random() * 20; }
  else { p.act = act; p.x = home.x; p.y = home.y; }
  snapToCorner(p);
}
// start walking from wherever they are on a sidewalk line to the corner ahead
function snapToCorner(p) {
  const lx = mod(p.x, 8), ly = mod(p.y, 8), alongX = Math.abs(ly - 1.88) < 0.01 || Math.abs(ly - 0.12) < 0.01 || Math.abs(ly - 8.12) < 0.01;
  if (alongX && !(lx < 2)) { const dir = pick([-1, 1]); p.path = [{ x: p.x - lx + (dir > 0 ? 8.12 : 1.88), y: p.y }]; p.last = [dir, 0]; }
  else { const dir = pick([-1, 1]); p.path = [{ x: p.x, y: p.y - ly + (dir > 0 ? 8.12 : 1.88) }]; p.last = [0, dir]; }
}
for (let n = 0; n < 1100; n++) spawnPerson();
// a dog walker's dog is out with them while they're walking it, in daylight: on its lead a step behind and to one side,
// stopping to sniff now and then
const DOG_COLS = [BRICK, WARM, GRAY, WHITE, ORANGE, YEL];
// (with them whenever they're out in the daytime, whatever they're up to: it used to vanish whenever they stopped
// wandering. And it trots after them: where it should be eases along, so it doesn't jump sides at every corner)
const walkingDog = p => p.role === 'dogwalker' && !p.hidden && tod >= 7 && tod < 20;
function dogOf(p) {
  // (its own seed: it used to be picked from p.ph, the walker's step phase, so the dog changed breed with every step)
  const ds = p.dogSeed ??= Math.random() * 9;
  const mx = p.last[0], my = p.last[1], side = (ds * 7 | 0) % 2 ? 1 : -1, sniff = Math.sin(T * 0.7 + ds) > 0.7;
  const back = 0.09 + (sniff ? 0.04 : 0) + Math.sin(T * 1.9 + ds) * 0.01, off = 0.035 * side + Math.sin(T * 1.3 + ds) * 0.012;
  const tx = worldCoord(p.x - mx * back - my * off), ty = worldCoord(p.y - my * back + mx * off);
  let d = p.dog;
  if (!d || Math.hypot(rel(tx - d.x), rel(ty - d.y)) > 0.6) d = p.dog = { x: tx, y: ty, mx, my, t: T }; // (first sight of it, or the walker jumped: right there)
  const dt = Math.max(0, Math.min(0.25, T - d.t)), k = 1 - Math.exp(-dt * 5); d.t = T;
  const ox = d.x, oy = d.y;
  d.x = worldCoord(d.x + rel(tx - d.x) * k); d.y = worldCoord(d.y + rel(ty - d.y) * k);
  const vx = rel(d.x - ox), vy = rel(d.y - oy), v = Math.hypot(vx, vy);
  // faces the way it's going, but only when it's actually going somewhere (a walk, not the lead's little sway or a sniff),
  // and turning gradually: it used to follow every shuffle, flicking between views of itself every frame
  if (dt > 0 && v / dt > 0.12 && !sniff) {
    const turn = Math.min(1, dt * 4 * Math.min(1, v / dt / 0.3));
    d.mx += (vx / v - d.mx) * turn; d.my += (vy / v - d.my) * turn;
    const n = Math.hypot(d.mx, d.my) || 1; d.mx /= n; d.my /= n;
  }
  return { x: d.x, y: d.y, mx: d.mx, my: d.my, sniff, col: DOG_COLS[(ds * 13 | 0) % DOG_COLS.length], small: (ds * 5 | 0) % 3 === 0 };
}
const nearWalkedDog = () => mode === 'walk' && people.find(p => walkingDog(p) && (() => { const d = dogOf(p); return Math.hypot(rel(d.x - px), rel(d.y - py)) < 0.15; })());

// how far along the stretch from corner (x, y) heading (mx, my) a door is, if it's on that stretch (0 if not)
function passesAt(x, y, mx, my, d) {
  const along = rel(d.x - x) * mx + rel(d.y - y) * my, across = rel(d.x - x) * my - rel(d.y - y) * mx;
  return along > 0 && along < 6.24 && Math.abs(across) < 0.02 ? along : 0;
}
// shortest number of street stretches from every intersection to either end of a door's stretch, by breadth-first
// search over the street network; worked out the first time someone heads for that door, then kept
const routeCache = new Map();
function routeTo(d) {
  let f = routeCache.get(d);
  if (f) return f;
  f = new Int16Array(NB * NB).fill(9999);
  const bx = Math.floor(worldCoord(d.x) / 8), by = Math.floor(worldCoord(d.y) / 8);
  const queue = d.ny ? [bi(bx, by), bi(bx + 1, by)] : [bi(bx, by), bi(bx, by + 1)]; // its stretch's two intersections
  for (const k of queue) f[k] = 0;
  for (let h = 0; h < queue.length; h++) {
    const k = queue[h], x = k % NB, y = k / NB | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (exitOK(x, y, dx, dy)) {
      const m = bi(x + dx, y + dy); if (f[m] > f[k] + 1) { f[m] = f[k] + 1; queue.push(m); }
    }
  }
  routeCache.set(d, f);
  return f;
}
// corner (qx, qy in {0, 1}: west/east, north/south) of intersection (ix, iy) is sidewalk if a street runs past it
const cornerOK = (ix, iy, qx, qy) => !!(hseg(qx ? ix : ix - 1, iy) || vseg(ix, qy ? iy : iy - 1));

function planPerson(p, t) {
  const lx = mod(p.x, 8), ly = mod(p.y, 8), ix = Math.floor(p.x / 8), iy = Math.floor(p.y / 8), bx = p.x - lx, by = p.y - ly;
  const qx = lx > 1 ? 1 : 0, qy = ly > 1 ? 1 : 0, opts = [];
  p.x = worldCoord(bx + (qx ? 1.88 : 0.12)); p.y = worldCoord(by + (qy ? 1.88 : 0.12)); // exactly on the corner: no drift over many legs
  for (const [mx, my] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (mx === -p.last[0] && my === -p.last[1]) continue;
    const hi = mx ? (mx > 0) === !!qx : (my > 0) === !!qy; // moving away from the intersection: along the block
    if (hi) { if (exitOK(ix, iy, mx, my)) opts.push({ mx, my, along: true }); continue; }
    // across the intersection to the next corner; a crossing if there's a road in between, else round the sidewalk
    const nqx = mx ? 1 - qx : qx, nqy = my ? 1 - qy : qy;
    if (!cornerOK(ix, iy, nqx, nqy)) continue;
    const road = mx ? vseg(ix, qy ? iy : iy - 1) : hseg(qx ? ix : ix - 1, iy);
    opts.push({ mx, my, road });
  }
  if (!opts.length) { p.last = [-p.last[0], -p.last[1]]; return; } // turn back (only at the odd awkward corner)
  const passes = (o, d) => o.along ? passesAt(p.x, p.y, o.mx, o.my, d) : 0;
  // Head for the goal along the shortest route through the streets (routeTo): the stretch past its door if we're on
  // it; else the stretch toward the nearest end of the door's; else cross to the corner that has that stretch.
  const goal = p.goal, f = goal && routeTo(goal);
  for (const q of opts) {
    if (!goal) { q.score = Math.random() * 3 + (q.along ? 0.5 : 0); continue; }
    let cost;
    if (q.along) cost = passes(q, goal) ? -1 : 1 + f[bi(ix + q.mx, iy + q.my)];
    else { // a crossing is worth whatever the best stretch from the corner it takes us to is worth
      const nqx = q.mx ? 1 - qx : qx, nqy = q.my ? 1 - qy : qy, cx_ = bx + (nqx ? 1.88 : 0.12), cy_ = by + (nqy ? 1.88 : 0.12);
      cost = 9999;
      for (const [mx, my] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!(mx ? (mx > 0) === !!nqx : (my > 0) === !!nqy) || !exitOK(ix, iy, mx, my)) continue;
        cost = Math.min(cost, passesAt(cx_, cy_, mx, my, goal) ? 0 : 1 + f[bi(ix + mx, iy + my)]);
      }
      cost += 0.3;
    }
    q.score = -cost + Math.random() * 0.2;
  }
  const o = opts.reduce((b, q) => q.score > b.score ? q : b);
  p.last = [o.mx, o.my]; p.legs++;
  if (!o.along) {
    p.path.push({ x: p.x + o.mx * 1.76, y: p.y + o.my * 1.76, fast: o.road, gate: o.road ? t => walkSig(bx, by, o.my !== 0, t) : null });
    return;
  }
  const nrm = o.mx ? [0, qy ? 1 : -1] : [qx ? 1 : -1, 0]; // toward the block we're walking beside
  const end = { x: p.x + o.mx * 6.24, y: p.y + o.my * 6.24 };
  const cx = p.x + o.mx * 3.12 + nrm[0] * 3.12, cy = p.y + o.my * 3.12 + nrm[1] * 3.12; // block centre
  // how far along this stretch a door is, if it's on it
  const onLeg = d => passes(o, d);
  // Go in at our door if it's on this stretch. A walk across town would take game hours (a block is a minute on
  // foot, an hour is 20 seconds), so any door here that suits the routine will do: it becomes their home, their work.
  let door = goal && onLeg(goal) ? goal : null;
  if (!door && p.act && p.act !== 'wander') {
    const want = USES[p.act === 'home' && p.legs > 1 ? 'lobby' : p.act];
    // doors are bucketed by their sidewalk point, which is in the same block as this stretch's midpoint
    const mid = [worldCoord(p.x + o.mx * 3.12), worldCoord(p.y + o.my * 3.12)];
    door = doorsB[bi(Math.floor(mid[0] / 8), Math.floor(mid[1] / 8))].find(d => want(d) && onLeg(d) && (p.legs > 3 || Math.random() < 0.85)) || null;
    if (door && (p.act === 'home' || p.act === 'work')) p[p.act] = door;
  }
  if (door) {
    const along = onLeg(door), at = { x: p.x + o.mx * along, y: p.y + o.my * along };
    p.path.push(at, { x: at.x + door.nx, y: at.y + door.ny, enter: door }, { ...at }, end);
    return;
  }
  if (!goal && blockKind(Math.floor(worldCoord(cx) / 8), Math.floor(worldCoord(cy) / 8)) === 'park' && Math.random() < 0.6) {
    const [bx_, by_] = pick(BENCH), mid = { x: p.x + o.mx * 3.12, y: p.y + o.my * 3.12 };
    p.path.push(mid, { x: cx, y: cy }, { x: cx + bx_, y: cy + by_, stay: 6 + Math.random() * 12 }, { x: cx, y: cy }, { ...mid });
  }
  p.path.push(end);
}

// pick (or keep) a goal for the routine; called when someone comes out or finishes a leg
function rethink(p, t) {
  const act = activity(p, t);
  if (act !== p.act || !p.goal && act !== 'wander' || p.legs > 30) {
    p.act = act; p.goal = placeFor(p, act, t); p.legs = 0;
  }
}

// straight to wherever the routine has them right now: indoors at the place, or out from their front door
function settle(p) {
  const act = activity(p, tod), place = placeFor(p, act, tod);
  p.act = act; p.goal = null; p.loiter = false; p.legs = 0; delete p.flee;
  if (place) { p.x = place.x; p.y = place.y; p.inside = place; p.hidden = true; p.wait = 3 + Math.random() * 15; }
  else { p.x = p.home.x; p.y = p.home.y; p.inside = null; p.hidden = false; p.wait = 0; }
  snapToCorner(p);
}
// A block takes a minute to walk but a game hour lasts 20 seconds, so a routine walked out in full would run hours
// behind the clock. Only people you can see walk: out of sight they settle instantly, and anyone coming back into
// the simulated area after a while frozen catches up the same way.
const SEEN_R = 28, visR = () => viewFar() + 4; // beyond SEEN_R, anyone a building hides from you; beyond visR, anyone at all
// knocked flat by a car going (dx, dy) at speed: thrown a little way along it (unless there's a wall there), down for a
// few seconds, then up again. Pedestrians and police on foot alike (crime.js holds the officers still while they're down)
function knockDown(p, dx_, dy_, speed) {
  p.down = { t: 0, dur: 2.5 + Math.min(3, speed * 1.2), fx: dx_, fy: dy_ };
  const k = Math.min(0.6, 0.15 + speed * 0.12), nx = worldCoord(p.x + dx_ * k), ny = worldCoord(p.y + dy_ * k);
  if (!map[idx(Math.floor(nx), Math.floor(ny))]) { p.x = nx; p.y = ny; }
}
// down and getting up again: true while they're still on the ground
function stepDown(p, dt) {
  if (!p.down) return false;
  if ((p.down.t += dt) < p.down.dur) return true;
  delete p.down; p.talk = 2; // (up, dusting themselves off)
  return false;
}
// what they look like on the way down, down, and getting up
const downPose = d => d.dur === Infinity ? 'dead' : d.t < 0.2 || d.t > d.dur - 0.6 ? 'sprawl' : 'down'; // (shot: they don't get up)
// everyone near enough to see it stops and stares, and the nearest comes running to kneel by them till they're up.
// Returns how many saw it
const GAWK_R = 1.6;
function gawkAt(v) {
  let helper = null, hd = 1.2, n = 0;
  for (const p of people) {
    if (p === v || p.hidden || p.down || p.follow || p.hailing || p.help || p.talk > 10) continue;
    const d = Math.hypot(rel(p.x - v.x), rel(p.y - v.y));
    if (d > GAWK_R) continue;
    n++; p.gawk = v; p.talk = Math.max(p.talk || 0, 3 + Math.random() * 3);
    if (d < hd) { hd = d; helper = p; }
  }
  if (helper) { helper.help = v; helper.talk = 0; }
  return n;
}
// the one who came to help: over to them at a run, then crouched beside them; when they're up, a moment more with them
function stepHelp(p, dt) {
  const v = p.help;
  if (!v.down) { delete p.help; p.gawk = v; p.talk = 2; return; }
  const dx = rel(v.x - p.x), dy = rel(v.y - p.y), d = Math.hypot(dx, dy);
  if (d < 0.12) return;
  const s = Math.min(d - 0.1, p.sp * 2.5 * dt), nx = worldCoord(p.x + dx / d * s), ny = worldCoord(p.y + dy / d * s);
  if (!map[idx(Math.floor(nx), Math.floor(ny))]) { p.x = nx; p.y = ny; p.ph += dt * 8; }
}
// running from a gunshot (gun.js): flat out away from it, sliding along walls, for a few seconds; then back to the
// nearest sidewalk and on with the day, or (somewhere you can't see them) straight to wherever the routine has them
function stepFlee(p, dt) {
  const f = p.flee;
  if ((f.t -= dt) <= 0) { delete p.flee; return backToSidewalk(p); }
  const s = p.sp * 5 * dt, open = (x, y) => !map[idx(Math.floor(x), Math.floor(y))] && !isWater(x, y);
  let moved = false;
  if (open(p.x + f.x * s, p.y)) { p.x = worldCoord(p.x + f.x * s); moved = true; }
  if (open(p.x, p.y + f.y * s)) { p.y = worldCoord(p.y + f.y * s); moved = true; }
  if (!moved) [f.x, f.y] = Math.random() < 0.5 ? [-f.y, f.x] : [f.y, -f.x]; // (cornered: off another way)
  p.last = [f.x, f.y]; p.ph += dt * 9;
}
function backToSidewalk(p) {
  const d = Math.hypot(rel(p.x - px), rel(p.y - py));
  if (d > visR() || d > SEEN_R && !lineOfSight(px, py, p.x, p.y)) return settle(p);
  // the nearest sidewalk line (0.12 / 1.88 into a street, either way), then on from there to its corner
  const line = v => { const b = Math.floor(v / 8) * 8; return [b - 6.12, b + 0.12, b + 1.88, b + 8.12].reduce((m, c) => Math.abs(c - v) < Math.abs(m - v) ? c : m); };
  const lx = line(p.x), ly = line(p.y), at = Math.abs(lx - p.x) < Math.abs(ly - p.y) ? { x: worldCoord(lx), y: p.y } : { x: p.x, y: worldCoord(ly) };
  const [x, y] = [p.x, p.y];
  p.x = at.x; p.y = at.y; snapToCorner(p); p.x = x; p.y = y;
  p.path.unshift(at); p.goal = null; p.legs = 0; p.wait = 0;
}
// somebody new in the city, in place of somebody who's gone (gun.js): their own home, their own routine
function respawnPerson(p) {
  for (const k of ['down', 'dead', 'flee', 'gawk', 'help', 'talk', 'dog', 'knew', 'follow', 'hailing', 'facing']) delete p[k];
  p.home = pickHome();
  p.work = nearestDoor(p.home.x + (Math.random() - 0.5) * 24, p.home.y + (Math.random() - 0.5) * 24, d => d.use === 'work' || d.use === 'shop', 2) || pick(jobs);
  p.shirt = pick([RED, BLUE, GREEN, MAG, ORANGE, WHITE, YEL]); p.pants = pick([BLUE, GRAY]); p.ph = Math.random() * 9; p.dogSeed = null; p.dog = null; p.look = null; p.seed = null; // (somebody new)
  p.x = p.home.x; p.y = p.home.y; p.path = [];
  settle(p);
}
function stepPeople(dt, t, everywhere = false) {
  for (const p of people) {
    if (typeof streetHeldBy === 'function' && (streetHeldBy(p) || streetClears(p))) continue; // (moved by another player's game, or making way for theirs: net-street.js)
    if (p.streetOff) p.streetOff = false;
    if (p.dead) continue; // (lying where they fell: gun.js sees to them)
    if (!everywhere && !p.follow && !simulated(p.x, p.y)) continue;
    if (!everywhere && !p.follow && !(p.talk > 0)) {
      if (p.simT !== undefined && T - p.simT > 2) settle(p);
      else if (p.goal && !p.hidden) { const d = Math.hypot(rel(p.x - px), rel(p.y - py)); if (d > visR() || d > SEEN_R && !lineOfSight(px, py, p.x, p.y)) settle(p); } // (never vanishing in plain view)
      p.simT = T;
    }
    if (p.hooked) continue; // (on the end of your fishing line: fishing.js moves them)
    if (stepDown(p, dt)) continue; // (knocked down by a car)
    if (p.flee) { stepFlee(p, dt); continue; } // (running from a gunshot)
    if (p.help) { stepHelp(p, dt); continue; } // (gone to them)
    if (p.talk > 0) { if ((p.talk -= dt) <= 0) delete p.gawk; continue; } // stopped to chat with you (or to stare)
    if (p.follow) { followYou(p, dt); continue; }
    if (p.wait > 0) {
      p.wait -= dt;
      if (p.wait <= 0 && p.loiter) { p.loiter = false; p.hidden = true; p.wait = 10 + Math.random() * 20; continue; } // in they go
      if (p.wait <= 0) {
        // indoors: stay put while the routine still has them here, else come back out
        if (p.hidden && p.inside && activity(p, tod) === p.act && (p.act !== 'shop' || Math.random() < 0.3)) { p.wait = 8 + Math.random() * 12; continue; }
        p.hidden = false; p.inside = null;
        if (p.act === 'shop') p.act = ''; // errand done: find the next one
        rethink(p, tod); // and know where they're off to as they step out
      }
      continue;
    }
    if (!p.path.length) { rethink(p, tod); planPerson(p, t); }
    const w = p.path[0];
    if (!w) continue;
    if (w.gate && !w.go) { if (!w.gate(t)) continue; w.go = true; }
    const ex = rel(w.x - p.x), ey = rel(w.y - p.y), dist = Math.hypot(ex, ey), step = p.sp * (w.fast ? 2.2 : 1) * dt;
    // Street routing keeps p.last as an axis-aligned leg. Park and doorway
    // detours turn independently, including reversing after a bench stop.
    if (dist > 1e-9) p.facing = [ex / dist, ey / dist];
    if (dist <= step) {
      p.x = worldCoord(w.x); p.y = worldCoord(w.y); p.path.shift();
      if (w.stay) p.wait = w.stay;
      if (w.enter) { // the rest of the path walks back out to the line and on to the corner
        p.goal = null; p.inside = w.enter;
        // a crowd hangs about outside the bars at night: some stand by the door a while before going in
        if (w.enter.use === 'bar' && Math.random() < 0.4) {
          p.x = worldCoord(p.x - w.enter.nx + (Math.random() - 0.5) * 0.5 * (w.enter.ny ? 1 : 0));
          p.y = worldCoord(p.y - w.enter.ny + (Math.random() - 0.5) * 0.5 * (w.enter.nx ? 1 : 0));
          p.wait = 20 + Math.random() * 40; p.loiter = true;
        } else { p.hidden = true; p.wait = 6 + Math.random() * 14; }
      }
    } else { p.x = worldCoord(p.x + ex / dist * step); p.y = worldCoord(p.y + ey / dist * step); p.ph += dt * 4; }
  }
}
