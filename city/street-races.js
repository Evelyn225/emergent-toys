// ===== night street races (DRIVING_PLAN.md tier 5): checkpoint sprints against three rivals, a drag strip at the
// Docks, and a drift zone in a Docks yard. After dark (RACE.night), pull up at a meet in a car and press E. The routes
// are worked out from the street grid once the world's built (raceSpots), so they follow whatever streets exist.
// The rivals drive on the tyre model like you (vehicle-physics.js): an AI at the wheel that steers along the route,
// brakes for the corners and swings round traffic. Drawing, the HUD and the keys: race-ui.js.
const RACE = {
  night: [21, 5], // [from, until) in game hours
  sprint: { entry: 100, prize: [500, 150, 0, 0], segs: [20, 27], turns: 5, gateEvery: 4, gateR: 1.5, offRoute: 7, offT: 8 },
  drag: { entry: 100, prize: 250, wait: 8, len: 40.23, sixty: 1.829, eighth: 20.12, tree: [1, 1.5, 2, 2.5], react: [0.17, 0.45] }, // (402 m, 18 m, 201 m; the ambers and the green, s)
  drift: { secs: 60, minV: 0.8, from: 10, upTo: 80, bank: 0.7, comboT: 2, comboMax: 5, medals: [4000, 12000, 25000], pay: [60, 150, 300] },
  meetR: 2.4, // how near the start you need to be to join (units)
  grid: [[-0.45, -0.3], [0.45, -0.3], [-0.45, -1.05], [0.45, -1.05]], // [across (+ right of travel), along] from the start line; you're the last
  rival: { skill: [0.95, 0.99, 1.03], corner: 1.2, look: 1.1, brakeK: 0.7 },
  countdown: 3,
  // the police (sprints and the drag; the drift pad's a private yard): a cruiser that sees you racing joins in, and
  // now and then somebody calls a race in, a while after the off. One star either way; the race goes on, and the
  // prize is still paid at the finish, but you've then got them to lose.
  cops: { chance: 0.3, sprint: [15, 45], drag: [6, 12], seenV: 1.2 },
  // the night series: the sprints run in one night score points (by place: pts), against the same three regulars,
  // one to a grid slot (the slowest first), and whoever has the most when the last is run takes the bonus. Level on
  // points goes to who has more wins, then more seconds, and so on. Each sprint counts once a night.
  series: { pts: [10, 6, 4, 2, 1], bonus: 1000, regulars: ['Dex', 'Marisol', 'Kofi'] },
};
let race = null; // the one under way: { spot, phase, t0, ... }
let raceRecords = { best: {}, wins: 0, races: 0, drag: null, drift: 0, medal: 0, champ: 0, series: null, book: {} }; // (book: your record at each kind for the odds, race-bets.js)
const raceNight = (t = tod) => t >= RACE.night[0] || t < RACE.night[1];
let RACE_SPOTS = null;
function raceSpots() {
  if (!RACE_SPOTS && worldReady) RACE_SPOTS = buildRaceSpots();
  return RACE_SPOTS || [];
}

// ---- the routes, from the street grid. A node is an intersection (bx, by), at (bx*8+1, by*8+1).
const raceNode = (bx, by) => [bx * 8 + 1, by * 8 + 1];
const RACE_DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
function raceSegOn(bx, by, d) { // the street from node (bx, by) in direction d
  const [ex, ey] = RACE_DIRS[d];
  return ex === 1 ? hseg(bx, by) : ex === -1 ? hseg(bx - 1, by) : ey === 1 ? vseg(bx, by) : vseg(bx, by - 1);
}
const raceInTown = (bx, by) => by > SHORE_N && by < SHORE_S && !BRIDGE_X.includes(bx) && districtOf(bx, by) !== 'sea' && districtOf(bx, by) !== 'waterfront';
// a street a car can get along: some line across it is clear every half unit (street scenes, works, kiosks)
function raceStreetClear(x0, y0, x1, y1) {
  const L = Math.hypot(x1 - x0, y1 - y0), hx = (x1 - x0) / L, hy = (y1 - y0) / L;
  for (let s = 0.5; s < L; s += 0.5) {
    if (![0, -0.45, 0.45].some(o => { const x = x0 + hx * s - hy * o, y = y0 + hy * s + hx * o; return carBodyClear(x, y, hx, hy) && !isWater(x, y); })) return false;
  }
  return true;
}
// a sprint: a walk through the grid from (bx, by), mostly straight on, turning now and then, never back over itself
function raceWalk(bx, by, seed) {
  const R = RACE.sprint, nodes = [[bx, by]], seen = new Set([bx + ',' + by]);
  let d = -1, turns = 0, k = 0;
  const want = R.segs[0] + Math.floor(hash(bx, by, seed) * (R.segs[1] - R.segs[0] + 1));
  while (nodes.length - 1 < want && k++ < 200) {
    const [x, y] = nodes.at(-1), opts = [];
    for (let e = 0; e < 4; e++) {
      if (d >= 0 && e === (d + 2) % 4) continue;
      const [ex, ey] = RACE_DIRS[e], nx = x + ex, ny = y + ey;
      if (!raceSegOn(x, y, e) || seen.has(nx + ',' + ny) || !raceInTown(nx, ny)) continue;
      opts.push([e, e === d ? 2.2 : 1]);
    }
    if (!opts.length) return null;
    let r = hash(x * 7 + nodes.length, y * 13, seed + 5) * opts.reduce((t, o) => t + o[1], 0), pick_ = opts[0][0];
    for (const [e, w] of opts) if ((r -= w) <= 0) { pick_ = e; break; }
    if (d >= 0 && pick_ !== d) turns++;
    d = pick_; const [ex, ey] = RACE_DIRS[d], n = [x + ex, y + ey];
    const [ax, ay] = raceNode(x, y), [cx, cy] = raceNode(...n);
    if (!raceStreetClear(ax, ay, cx, cy)) return null;
    nodes.push(n); seen.add(n.join(','));
  }
  return nodes.length - 1 >= R.segs[0] && turns >= R.turns ? nodes : null;
}
// the points a racer follows, the distance along at each, and the checkpoints (every corner, every few blocks on a
// straight, the finish). The start line is 3 units along the first street.
function raceLine(points) {
  const at = [0];
  for (let k = 1; k < points.length; k++) at.push(at[k - 1] + Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]));
  return { points, at, len: at.at(-1) };
}
function raceSprintSpot(nodes, id, name) {
  const pts = nodes.map(n => raceNode(...n)), [x0, y0] = pts[0], [x1, y1] = pts[1], L = Math.hypot(x1 - x0, y1 - y0), hx = (x1 - x0) / L, hy = (y1 - y0) / L;
  const start = [x0 + hx * 3, y0 + hy * 3], line = raceLine([start, ...pts.slice(1)]), gates = [];
  let straight = 0;
  for (let k = 1; k < line.points.length; k++) {
    const last = k === line.points.length - 1, p = line.points[k], q = line.points[k - 1], r = line.points[k + 1];
    const turn = !last && Math.abs((p[0] - q[0]) * (r[1] - p[1]) - (p[1] - q[1]) * (r[0] - p[0])) > 0.01;
    straight++;
    if (last || turn || straight >= RACE.sprint.gateEvery) { gates.push({ x: p[0], y: p[1], s: line.at[k], turn, last }); straight = 0; }
  }
  return { id, kind: 'sprint', name, x: start[0], y: start[1], hx, hy, line, gates };
}
function buildRaceSpots() {
  const spots = [], used = [];
  // the sprints: starts spread round town, each a walk that comes out long enough and twisty enough
  const starts = [];
  for (let by = SHORE_N + 2; by < SHORE_S - 1; by++) for (let bx = 0; bx < NB; bx++)
    if (raceInTown(bx, by) && degree(bx, by) >= 3) starts.push([bx, by, hash(bx, by, 911)]);
  starts.sort((p, q) => p[2] - q[2]);
  for (const [bx, by] of starts) {
    if (spots.length >= 3) break;
    if (used.some(([ux, uy]) => Math.hypot(ux - bx, uy - by) < 9)) continue;
    let nodes = null;
    for (let seed = 1; seed < 12 && !nodes; seed++) nodes = raceWalk(bx, by, 300 + seed);
    if (!nodes) continue;
    const [sx, sy] = raceNode(bx, by), [tx, ty] = raceNode(...nodes[1]);
    const street = streetName((sx + tx) / 2, (sy + ty) / 2) || DISTRICT_TITLE[districtName(bx, by)];
    spots.push(raceSprintSpot(nodes, 'sprint' + spots.length, `${titleCase(street)} sprint`)); used.push([bx, by]);
  }
  const drag = raceDragSpot(); if (drag) spots.push(drag);
  const drift = raceDriftSpot(); if (drift) spots.push(drift);
  return spots;
}
const titleCase = s => String(s).toLowerCase().replace(/(^|[\s&.-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
// the drag strip: the longest clear straight in the Docks (else anywhere), at least 6 blocks: 402 m and room to stop
function raceDragSpot() {
  let best = null;
  for (const docks of [true, false]) {
    for (let by = SHORE_N + 1; by <= SHORE_S; by++) {
      let run = 0;
      for (let bx = 0; bx <= NB; bx++) {
        const ok = bx < NB && hseg(bx, by) && (!docks || districtName(bx, by) === 'industrial' || districtName(bx, by - 1) === 'industrial'); // (the Docks: the industrial district, not the shore road past the Belle)
        if (ok) { run++; continue; }
        if (run >= 6 && (!best || run > best.run)) {
          const x0 = (bx - run) * 8 + 1, y = by * 8 + 1;
          if (raceStreetClear(x0 + 1, y, x0 + run * 8 - 1, y)) best = { run, x0, y };
        }
        run = 0;
      }
    }
    if (best) { best.docks = docks; break; }
  }
  if (!best) return null;
  const docks_ = best.docks;
  const x = best.x0 + 3, y = best.y, line = raceLine([[x, y], [x + RACE.drag.len, y], [best.x0 + best.run * 8 - 1, y]]);
  return { id: 'drag', kind: 'drag', name: docks_ ? 'Docks drag strip' : 'Drag strip', x, y, hx: 1, hy: 0, line, finish: [x + RACE.drag.len, y], end: best.x0 + best.run * 8 - 1 };
}
// the drift pad: the container yard in the Docks (a 2 x 2 superblock, no streets through it; the city's parking garages
// are only facades), laid out with no containers and only the fence round it (driftPadBlock, props.js)
function raceDriftSpot() {
  const b = driftPadBlock(); if (!b) return null;
  const zone = [b.x0 * 8 + 2.25, b.y0 * 8 + 2.25, (b.x1 + 1) * 8 - 0.25, (b.y1 + 1) * 8 - 0.25]; // (inside the fence)
  return { id: 'drift', kind: 'drift', name: b.docks ? 'Docks yard drift' : 'Yard drift', x: (zone[0] + zone[2]) / 2, y: (zone[1] + zone[3]) / 2, hx: 1, hy: 0, zone };
}
const raceInZone = (z, x, y) => x >= z[0] && x <= z[2] && y >= z[1] && y <= z[3];

// ---- where you are along a line: the distance along it of the nearest point, searching near the last one
function raceProgress(line, x, y, hint = 0) {
  const P = line.points;
  let best = Infinity, s = 0, seg = 0;
  for (let k = Math.max(0, hint - 2); k < Math.min(P.length - 1, hint + 4); k++) {
    const [ax, ay] = P[k], [bx, by] = P[k + 1], lx = bx - ax, ly = by - ay, L2 = lx * lx + ly * ly || 1;
    const t = clamp((rel(x - ax) * lx + rel(y - ay) * ly) / L2, 0, 1), qx = ax + lx * t, qy = ay + ly * t, d = Math.hypot(rel(x - qx), rel(y - qy));
    if (d < best) { best = d; s = line.at[k] + t * Math.sqrt(L2); seg = k; }
  }
  return { s, seg, off: best };
}
// the point d along the line, moved `across` to the right of the way it runs
function raceAt(line, d, across = 0) {
  const P = line.points, A = line.at;
  let k = 0;
  while (k < P.length - 2 && A[k + 1] < d) k++;
  const [ax, ay] = P[k], [bx, by] = P[k + 1], L = A[k + 1] - A[k] || 1, t = clamp((d - A[k]) / L, 0, 1), hx = (bx - ax) / L, hy = (by - ay) / L;
  return [ax + (bx - ax) * t - hy * across, ay + (by - ay) * t + hx * across, hx, hy, k];
}

// ---- joining. You're in a car, near the start, slow, at night: E. The prompt says what it is and what it costs.
function raceSpotNear() {
  if (mode !== 'drive' || !me || race) return null;
  for (const s of raceSpots()) {
    const d = s.kind === 'drift' ? (raceInZone(s.zone, me.x, me.y) ? 0 : Infinity) : Math.hypot(rel(me.x - s.x), rel(me.y - s.y));
    if (d < RACE.meetR) return s;
  }
  return null;
}
function racePromptText() {
  if (race) return '';
  const s = raceSpotNear(); if (!s) return '';
  if (!raceNight()) return `${s.name}: the racers meet here after ${RACE.night[0]}:00`;
  if (me.wrecked || me.patrol || me.ev) return `${s.name}: not in that`;
  if (wanted.stars > 0 && s.kind !== 'drift') return `${s.name}: nobody races with the police after you`;
  if (Math.abs(me.v) > 0.4) return `${s.name}: stop to join`;
  { const vs = typeof netRacePrompt === 'function' ? netRacePrompt(s) : ''; if (vs) return `${s.name}   ${vs}`; } // (another player at the meet: net-race.js)
  const best = s.kind === 'drift' ? raceRecords.drift ? `best ${Math.round(raceRecords.drift)}` : ''
    : s.kind === 'drag' ? raceRecords.drag ? `best ${raceRecords.drag.et.toFixed(2)} s` : ''
    : raceRecords.best[s.id] ? `best ${raceClock(raceRecords.best[s.id])}` : '';
  const what = s.kind === 'sprint' ? `E: race three others · ${s.gates.length} checkpoints · ${fmt$(RACE.sprint.entry)} in, ${fmt$(RACE.sprint.prize[0])} to win`
    : s.kind === 'drag' ? `E: a 402 m drag · ${fmt$(RACE.drag.entry)} in, ${fmt$(RACE.drag.prize)} to win`
    : `E: a ${RACE.drift.secs} s drift run · slide for points`;
  const bet = typeof raceBetPrompt === 'function' ? raceBetPrompt(s) : ''; // (race-bets.js)
  return `${s.name}   ${what}${bet ? '   ' + bet : ''}${best ? '   ' + best : ''}${s.kind === 'sprint' ? '   ' + raceSeriesPrompt(s) : ''}`;
}
const raceOrd = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
const raceClock = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
function raceJoin(opts = {}) { // opts.vs { id, name }: against another player too (net-race.js), you at opts.slot, them at opts.other
  const s = raceSpotNear();
  if (!s || !raceNight() || me.wrecked || me.patrol || me.ev || Math.abs(me.v) > 0.4) return false;
  if (wanted.stars > 0 && s.kind !== 'drift') return say('Nobody races with the police after you. Lose them first.', 3), true;
  const entry = s.kind === 'sprint' ? RACE.sprint.entry : s.kind === 'drag' ? RACE.drag.entry : 0;
  if (money < entry) return say(`It's ${fmt$(entry)} to race.`, 3), true;
  money -= entry; raceRecords.races++;
  race = { spot: s, kind: s.kind, phase: 'grid', t0: T, entry, rivals: [], cp: 0, hint: 0, offT: 0, cues: [], callAt: raceCallAt(s.kind), vs: opts.vs?.id,
    series: s.kind === 'sprint' && !raceSeriesNow().done.includes(s.id) };
  if (typeof raceBetPlace === 'function') raceBetPlace(race, opts); // (money on it: race-bets.js)
  if (s.kind === 'drift') {
    Object.assign(race, { phase: 'run', score: 0, pending: 0, combo: 1, driftT: 0, calmT: 0, dmg0: me.dmg || 0, outT: 0, best: 0 });
    if (opts.vs) race.rivals.push({ human: opts.vs.id, name: opts.vs.name, car: null, s: 0, done: null, score: null }); // (a drift-off: their score comes over the wire, net-race.js)
    raceCue('go'); return true;
  }
  // onto the grid: you at the back, facing up the street; the rivals round you
  const slots = s.kind === 'drag' ? [[-0.4, 0], [0.4, 0]] : RACE.grid, you = opts.slot || slots.at(-1);
  racePlace(me, s, you); a = Math.atan2(s.hy, s.hx); px = me.x; py = me.y;
  raceClearRoad(s);
  const n = s.kind === 'drag' ? (opts.vs ? 0 : 1) : opts.vs ? 2 : 3, types = raceRivalTypes(me);
  for (let k = 0; k < n; k++) {
    const c = addCar({ type: types[k % types.length], x: s.x, y: s.y, hx: s.hx, hy: s.hy, body: pick(BODIES), racer: true, parked: false });
    c.look = s.kind === 'sprint' ? [{ glow: GREEN, rims: 'dark' }, { glow: MAG, rims: 'chrome', stripe: WHITE }, { glow: CYAN, rims: 'sport', stripe: YEL }][k] // (the regulars: the same look every night)
      : { glow: pick([MAG, CYAN, GREEN, BLUE, RED]), rims: pick(['sport', 'dark', 'chrome']), ...(k === 0 ? { stripe: pick([WHITE, YEL, RED]) } : {}) };
    racePlace(c, s, slots[k]);
    race.rivals.push({ name: s.kind === 'sprint' ? RACE.series.regulars[k] : null, car: c, skill: s.kind === 'drag' ? 1 : RACE.rival.skill[k], across: slots[k][0], hint: 0, s: 0, done: null, stuckT: 0, react: RACE.drag.react[0] + Math.random() * (RACE.drag.react[1] - RACE.drag.react[0]) });
  }
  if (opts.vs) race.rivals.push({ human: opts.vs.id, name: opts.vs.name, car: null, s: 0, done: null, hint: 0, across: (opts.other || RACE.grid[2])[0] }); // (driven by them: net-race.js)
  if (s.kind === 'drag') Object.assign(race, { phase: 'tree', foul: false, launch: null, splits: {}, rivalSplits: {}, rivalTime: null });
  raceCue('grid');
  return true;
}
function racePlace(c, s, [across, along]) {
  c.x = c.ex = worldCoord(s.x + s.hx * along - s.hy * across); c.y = c.ey = worldCoord(s.y + s.hy * along + s.hx * across);
  c.hx = s.hx; c.hy = s.hy; c.v = 0; c.yawV = 0; c.travelA = Math.atan2(s.hy, s.hx); c.steerA = 0; c.slide = 0;
}
// rivals in about what you're in: the kinds that go within 15% of your car's top speed (a sports car races sports cars)
function raceRivalTypes(c) {
  const top = (c.handling || vehicleStats(c)).boost * carTune(c).top;
  const t = ['sports', 'car', 'suv', 'hatch', 'pickup'].filter(k => VEHICLE_STATS[k].boost >= top * 0.86 && VEHICLE_STATS[k].boost <= top * 1.12);
  return t.length ? t : top > 3.6 ? ['sports'] : ['car'];
}
// the traffic sent elsewhere: everything on the strip (the drag), or on the grid (a sprint)
function raceClearRoad(s) {
  for (const c of cars) {
    if (c === me || c.racer || c.parked || c.owned || c.remote || c.ev || c.pursuit || c.patrol || playerCar(c)) continue;
    if (!raceOnStrip(s, c.x, c.y)) continue;
    const l = randomLane(); if (!l) continue;
    Object.assign(c, l); c.ex = c.x; c.ey = c.y; c.v = 0; c.loose = false; c.merging = null; c.laneYaw = null; plan(c);
  }
}
function raceOnStrip(s, x, y) {
  const rx = rel(x - s.x), ry = rel(y - s.y), al = rx * s.hx + ry * s.hy, ac = -rx * s.hy + ry * s.hx;
  return s.kind === 'drag' ? al > -3 && al < s.end - s.x + 1 && Math.abs(ac) < 1.4 : al > -2.5 && al < 2 && Math.abs(ac) < 1.4;
}

// ---- each frame
function stepRace(dt) {
  if (!race) return stepRaceLeftovers(dt);
  const r = race, s = r.spot, c = me;
  // out of the car, or it's wrecked: it's over
  if (!r.over && (mode !== 'drive' || !c || c.wrecked)) raceEnd(c?.wrecked ? 'wrecked' : 'left');
  if (r.over) { stepRaceRivals(dt); if (r.over === 'done' && mode === 'drive' && c && !c.wrecked) raceCops(r, c); if (T - r.overT > (raceDriftWaiting(r) ? 6 + RACE.drag.wait : 6)) { if (typeof raceBetSettle === 'function') raceBetSettle(r, true); race = null; } return; } // (the result on the screen a while; the rivals drive on, then go: stepRaceLeftovers)
  if (r.kind === 'drift') return stepDrift(dt);
  if (r.kind === 'drag') raceClearRoad(s);
  const t = T - r.t0;
  if (r.phase === 'grid') {
    const n = Math.ceil(RACE.countdown - t);
    if (n !== r.count) { r.count = n; if (n > 0) raceCue('beep'); }
    if (t >= RACE.countdown) { r.phase = 'go'; r.goT = T; raceCue('go'); }
  } else if (r.phase === 'tree') {
    const lit = RACE.drag.tree.filter(x => t >= x).length;
    if (lit !== r.lit) { r.lit = lit; raceCue(lit === 4 ? 'go' : 'beep'); }
    if (lit === 4) { r.phase = 'go'; r.goT = T0(r); }
  }
  stepRaceRivals(dt);
  if (r.vs && typeof netRaceStep === 'function') netRaceStep(); // (where the other player's got to: net-race.js)
  if (r.phase !== 'go') return;
  raceCops(r, c);
  const p = raceProgress(s.line, c.x, c.y, r.hint); r.hint = p.seg; r.s = p.s;
  if (r.kind === 'sprint') {
    const g = s.gates[r.cp];
    if (g && Math.hypot(rel(c.x - g.x), rel(c.y - g.y)) < RACE.sprint.gateR) { r.cp++; raceCue(g.last ? 'finish' : 'gate'); if (g.last) return raceFinish(); }
    r.offT = p.off > RACE.sprint.offRoute ? r.offT + dt : 0;
    if (r.offT > RACE.sprint.offT) raceEnd('lost');
  } else { // the drag: the splits as you cross them, and the finish
    if (r.waitT != null) return raceDragWait(); // (over the line against another player: their time to come)
    const run = rel(c.x - s.x), el = T - r.goT;
    for (const [k, at] of [['sixty', RACE.drag.sixty], ['eighth', RACE.drag.eighth], ['quarter', RACE.drag.len]])
      if (r.splits[k] == null && run >= at) r.splits[k] = { t: el, v: Math.abs(c.v) };
    if (r.splits.quarter) return raceFinish();
    if (el > 30 || p.off > 3) raceEnd('lost');
  }
}
const T0 = r => r.t0 + RACE.drag.tree[3];
// when (seconds after the off) somebody'll call this one in, or null (roll: for the tests)
function raceCallAt(kind, roll = Math.random(), when = Math.random()) {
  const w = RACE.cops[kind];
  return w && roll < RACE.cops.chance ? w[0] + (w[1] - w[0]) * when : null;
}
// the police and a race under way (or just over): a cruiser seeing you at it, or the call coming in
function raceCops(r, c) {
  if (r.kind === 'drift' || r.copped) return null;
  const el = T - (r.goT ?? T);
  if (Math.abs(c.v || 0) > RACE.cops.seenV && copSees(c.x, c.y)) {
    r.copped = 'seen'; addWanted('racing', c.x, c.y, true);
    say('A cruiser\'s seen the race. Lights on behind you.', 4); return 'seen';
  }
  if (r.callAt != null && el >= r.callAt) {
    r.copped = 'called'; addWanted('racing', c.x, c.y, false);
    say('Somebody\'s called the race in. The police are on their way.', 4); return 'called';
  }
  return null;
}
// you held still on the grid (true): the car's kept where it is, though the engine revs. On the drag tree, any
// throttle before the green is a jump start: the red light, and you've lost.
function raceHold(c, f) {
  if (!race || race.over || c !== me || race.kind === 'drift') return false;
  if (race.phase === 'grid') return true;
  if (race.phase === 'tree') {
    if (f > 0.3 && T - race.t0 > RACE.drag.tree[0] * 0.5) { race.foul = true; race.phase = 'go'; race.goT = T0(race); raceCue('foul'); return false; }
    return true;
  }
  if (race.kind === 'drag' && race.phase === 'go' && race.launch == null && f > 0.3) race.launch = T - race.goT;
  return false;
}
function racePlaces() { // [you, ...rivals] by who's furthest on (finished first)
  const r = race, all = [{ you: true, s: r.done != null ? 1e9 - r.done : r.s || 0 }, ...r.rivals.map(v => ({ v, s: v.done != null ? 1e9 - v.done : v.s }))];
  return all.sort((p, q) => q.s - p.s);
}
const racePlace_ = () => racePlaces().findIndex(o => o.you) + 1;
// over the line in the drag against another player who isn't yet: your time goes to them now, and it's decided when
// theirs comes (each timed from their own green, so the lag between the two games doesn't pick the winner), they drop
// out, or RACE.drag.wait goes by with neither
const raceDragHuman = r => r.kind === 'drag' && r.rivals.find(v => v.human);
function raceDragWait() {
  const r = race, h = raceDragHuman(r);
  if (h.done != null || h.out || T - r.waitT > RACE.drag.wait) raceFinish(r.done);
}
function raceFinish(el = T - race.goT) {
  const r = race, s = r.spot;
  r.done = el;
  const h = raceDragHuman(r);
  if (h && !r.foul && h.done == null && !h.out && r.waitT == null) {
    r.waitT = T; raceCue('finish'); r.ghostAt = typeof ghostSelf === 'function' ? ghostSelf('car') : null; // (where you crossed, for the ghost: ghosts.js)
    if (typeof netRaceSend === 'function') { netRaceSend(r, 'done'); r.sent = true; }
    return;
  }
  if (r.kind === 'sprint') {
    const place = 1 + r.rivals.filter(v => v.done != null).length, prize = RACE.sprint.prize[place - 1] || 0;
    money += prize; if (place === 1) raceRecords.wins++;
    const best = raceRecords.best[s.id], record = !best || el < best; if (record) raceRecords.best[s.id] = el;
    if (typeof ghostDone === 'function') ghostDone(s.id, el, record); // (a new best keeps its ghost: ghosts.js)
    const vs = r.rivals.find(v => v.human);
    r.result = { place, time: el, prize, record, ...vs && { vs: { name: vs.name, beat: vs.done == null } } };
  } else {
    const rv = r.rivals[0], rt = rv.foul ? null : rv.done, won = !r.foul && (rt == null || el < rt), et = el - (r.launch ?? 0);
    if (won) { money += RACE.drag.prize; raceRecords.wins++; }
    const record = !r.foul && (!raceRecords.drag || et < raceRecords.drag.et);
    if (record) raceRecords.drag = { et, trap: r.splits.quarter.v };
    if (typeof ghostDone === 'function') ghostDone('drag', el, record, r.ghostAt); // (a new best keeps its ghost: ghosts.js)
    r.result = { won, foul: r.foul, react: r.launch, et, splits: r.splits, rival: rt, prize: won ? RACE.drag.prize : 0, record,
      ...rv.human && { vs: { name: rv.name, beat: won, foul: !!rv.foul } } };
  }
  raceEnd('done');
}
function raceEnd(why) {
  const r = race; if (!r || r.over) return;
  r.over = why; r.overT = T;
  if (why !== 'done') r.result = { lost: why };
  if (r.series) r.result.series = raceSeriesScore(r);
  if (typeof raceBetSettle === 'function') raceBetSettle(r); // (the bet, paid or kept: race-bets.js)
  if (r.vs && !r.sent && typeof netRaceSend === 'function') netRaceSend(r, why); // (racing another player: they hear how it went, net-race.js)
  raceCue(why === 'done' && (r.result.place === 1 || r.result.won) ? 'win' : 'end');
  if (r.kind === 'drift') return;
  if (typeof saveGame === 'function') saveGame();
}

// ---- the night series (RACE.series). raceRecords.series: { night, done: [sprint ids], res: { name: [place, ...] } },
// a place of 0 for a sprint you didn't finish; 'You' is you. From another night it's over and a new one starts.
const raceNightOf = (t = tod, d = dayNum) => t < RACE.night[1] ? d - 1 : d;
function raceSeriesNow() {
  const q = raceRecords.series;
  return q && q.night === raceNightOf() ? q : { night: raceNightOf(), done: [], res: {} };
}
const raceSeriesPts = places => places.reduce((n, p) => n + (p > 0 ? RACE.series.pts[p - 1] || 0 : 0), 0);
function raceSeriesTable(q) { // [[name, points], ...] best first: points, then the most wins, then seconds...
  const key = ([n, ps]) => [raceSeriesPts(ps), ...RACE.series.pts.map((_, k) => ps.filter(p => p === k + 1).length)];
  return Object.entries(q.res).map(([n, ps]) => [n, ps, key([n, ps])])
    .sort((x, y) => { for (let k = 0; k < x[2].length; k++) if (x[2][k] !== y[2][k]) return y[2][k] - x[2][k]; return x[0] === 'You' ? 1 : y[0] === 'You' ? -1 : 0; })
    .map(([n, , k]) => [n, k[0]]);
}
// a sprint for the series over (finished or not): everyone's place into the table, and the bonus once all are run
function raceSeriesScore(r) {
  const q = raceSeriesNow(), total = raceSpots().filter(s => s.kind === 'sprint').length;
  const order = racePlaces().filter(o => o.you ? r.done != null : true);
  const named = o => o.you ? 'You' : o.v.name;
  for (const o of order) if (named(o)) (q.res[named(o)] ||= []).push(order.indexOf(o) + 1);
  if (r.done == null) (q.res.You ||= []).push(0);
  q.done.push(r.spot.id); raceRecords.series = q;
  const table = raceSeriesTable(q), last = q.done.length >= total, champ = last && table[0][0] === 'You';
  const place = table.findIndex(t => t[0] === 'You') + 1;
  if (champ) { money += RACE.series.bonus; raceRecords.champ++; }
  return { round: q.done.length, of: total, table, last, champ, place, bonus: champ ? RACE.series.bonus : 0 };
}
function raceSeriesPrompt(s) {
  const q = raceSeriesNow(), total = raceSpots().filter(x => x.kind === 'sprint').length;
  if (q.done.includes(s.id)) return q.done.length >= total ? 'the series is run for tonight' : 'run tonight: not for the series';
  if (!q.done.length) return `night series: ${total} sprints, ${fmt$(RACE.series.bonus)} to the winner`;
  const t = raceSeriesTable(q), at = t.findIndex(x => x[0] === 'You') + 1, mine = t[at - 1]?.[1] ?? 0;
  return `series ${q.done.length}/${total}: you ${mine} pts, ${at === 1 ? 'leading' : raceOrd(at)}`;
}

// ---- the rivals
function stepRaceRivals(dt) {
  const r = race; if (!r) return;
  for (const v of r.rivals) {
    const c = v.car;
    if (!cars.includes(c)) continue;
    const held = !r.over && (r.phase === 'grid' || r.phase === 'tree' || r.kind === 'drag' && r.phase === 'go' && T - r.goT < v.react);
    const p = raceProgress(r.spot.line, c.x, c.y, v.hint); v.hint = p.seg; v.s = p.s;
    if (v.done == null && r.phase === 'go' && !held) {
      if (r.kind === 'sprint' && p.s >= r.spot.line.len - 0.6) v.done = T - r.goT;
      if (r.kind === 'drag' && rel(c.x - r.spot.x) >= RACE.drag.len) v.done = T - r.goT;
    }
    const stop = held || v.done != null || r.over && r.result?.lost === 'left';
    raceDrive(c, v, stop, dt);
  }
}
// leftovers once a race is over: rivals drive off, then go once you can't see them
function stepRaceLeftovers(dt) {
  for (let k = cars.length - 1; k >= 0; k--) {
    const c = cars[k]; if (!c.racer) continue;
    if (Math.hypot(rel(c.x - px), rel(c.y - py)) > 14 || c.wrecked) cars.splice(k, 1);
    else { c.v *= Math.exp(-dt); c.brake = true; }
  }
}
// the driver: the point a little up the route (at its own line across the road, or round whatever's in front), the
// speed the next corner allows, then the wheel and pedals to get there; the same tyre model as yours
function raceDrive(c, v, stop, dt) {
  const r = race, line = r.spot.line, H = vehicleStats(c), u = c.v, traction = roadTraction(c.x, c.y), skill = v.skill;
  const brakeA = RACE.rival.brakeK * 2.5 * H.brake * (0.55 + traction * 0.45);
  // a car in the way: the line across the road with the most room ahead (looked at five times a second)
  if ((v.lookT = (v.lookT || 0) - dt) <= 0) { v.lookT = 0.2; v.dodge = raceDodge(c, v); }
  const across = v.dodge ?? v.across, look = RACE.rival.look + 0.45 * Math.abs(u);
  const [tx, ty] = raceAt(line, Math.min(line.len, v.s + look), across);
  // the next corner within reach: slow enough at it to get round
  let want = stop ? 0 : H.boost * skill * carTune(c).top;
  for (let k = Math.max(1, v.hint); k < line.points.length - 1; k++) { // (from the corner it's in: near it, where it is snaps onto the street after)
    const dist = line.at[k] - v.s; if (dist > 14) break; if (dist < -1.5) continue;
    const [p, q, s] = [line.points[k - 1], line.points[k], line.points[k + 1]];
    const turn = Math.abs(mod(Math.atan2(s[1] - q[1], s[0] - q[0]) - Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI, TAU) - Math.PI);
    if (turn < 0.3) continue;
    const vc = RACE.rival.corner * skill * Math.sqrt((H.grip || 1) * (0.5 + traction * 0.5)) * (1.6 / turn) ** 0.5;
    want = Math.min(want, Math.sqrt(vc * vc + 2 * brakeA * Math.max(0, dist - 0.6)));
  }
  if (v.blocked != null) want = Math.min(want, Math.max(0, v.blocked));
  if (!stop && r.kind === 'sprint' && v.done == null) { // a little give: not running away, not left behind
    const gap = v.s - (r.s || 0);
    want *= gap > 8 ? 0.94 : gap < -12 ? 1.05 : 1;
  }
  const oldA = Math.atan2(c.hy, c.hx), turn = mod(Math.atan2(rel(ty - c.y), rel(tx - c.x)) - oldA + Math.PI, TAU) - Math.PI;
  const L = 2 * vehicleDims(c)[0] * .62, yawWant = clamp(4 * turn, -2.4, 2.4) - 0.25 * ((c.yawV || 0) - clamp(4 * turn, -2.4, 2.4));
  const s = stop ? 0 : clamp(Math.atan(yawWant * L / Math.max(u, 0.1)) / steerLock(Math.abs(u), H), -1, 1);
  const f = stop ? (Math.abs(u) > 0.02 ? -1 : 0) : u > want ? -clamp((u - want) * 4, 0, 1) : clamp((want - u) * 4, 0, 1);
  c.travelA ??= oldA;
  const held = stop && r.phase !== 'go' && !r.over;
  const angle = held ? oldA : vehicleStep(c, oldA, { f, s, hand: false, top: H.boost * skill * carTune(c).top, H, brake: H.brake * (0.55 + traction * 0.45), accel: H.accel * (0.75 + traction * 0.25), traction, assist: 1 }, dt);
  if (held) { c.v = 0; c.yawV = 0; }
  c.brake = f < 0;
  // moving it: walls stop it short, cars take a knock (and you feel it, if it's you). Pressed into one already, it's
  // pushed out first (as yours is), and drawing away from a car it's touching isn't a hit
  separateCars(c);
  const ox = c.x, oy = c.y, n = Math.max(1, Math.ceil(Math.abs(c.v * dt) / 0.035), Math.ceil(Math.abs(angle - oldA) / 0.06));
  const sx = Math.cos(c.travelA) * c.v * dt / n, sy = Math.sin(c.travelA) * c.v * dt / n;
  for (let k = 1; k <= n; k++) {
    const ha = oldA + (angle - oldA) * k / n, hx = Math.cos(ha), hy = Math.sin(ha), x = worldCoord(c.x + sx), y = worldCoord(c.y + sy);
    if (!carBodyClear(x, y, hx, hy, ...carFootprint(c)) || isWater(x, y)) {
      if (Math.abs(c.v) > CRASH_V) damageCar(c, crashDamage(Math.abs(c.v)) * 0.4);
      c.v *= 0.3; c.yawV = 0; c.travelA = ha; c.hx = hx; c.hy = hy; break;
    }
    const o = cars.find(q => q !== c && !q.hidden && Math.abs(rel(q.ex - x)) < 0.7 && Math.abs(rel(q.ey - y)) < 0.7 && carContact(c, q, x, y, hx, hy));
    const hit = o && carContact(c, o, x, y, hx, hy), oa = o && (o.travelA ?? Math.atan2(o.hy, o.hx));
    if (hit && (Math.cos(c.travelA) * c.v - Math.cos(oa) * (o.v || 0)) * hit.nx + (Math.sin(c.travelA) * c.v - Math.sin(oa) * (o.v || 0)) * hit.ny > 0.02) {
      const closing = carImpulse(c, o, x, y, hx, hy, hit.nx, hit.ny, !!o.remote || playerCar(o));
      if (closing > CRASH_V) { damageCar(c, crashDamage(closing) * 0.5); damageCar(o, crashDamage(closing) * 0.5); }
      if (closing > 0.15 && !o.racer) knockLoose(o);
      break;
    }
    c.x = x; c.y = y; c.hx = hx; c.hy = hy;
  }
  if (c.slide > 0.05 && typeof leaveTireMarks === 'function') leaveTireMarks(c, c.hx, c.hy, ox, oy);
  c.ex = c.x; c.ey = c.y;
  carVertical(c, dt);
  // stuck (into a wall, round the wrong way): after 4 s, put back on the route where you won't see it happen
  v.stuckT = !stop && Math.abs(c.v) < 0.2 ? v.stuckT + dt : 0;
  if (v.stuckT > 4 && Math.hypot(rel(c.x - px), rel(c.y - py)) > 4) {
    const [x, y, hx, hy] = raceAt(line, Math.min(line.len - 1, v.s + 1.5), v.across);
    if (carBodyClear(x, y, hx, hy)) { Object.assign(c, { x, y, ex: x, ey: y, hx, hy, v: 0.6, yawV: 0, travelA: Math.atan2(hy, hx) }); v.stuckT = 0; }
  }
}
// what's in front: for each line across the road, how much room before a car; the best line (yours if it's clear)
function raceDodge(c, v) {
  const line = race.spot.line, lines = [v.across, -0.6, -0.2, 0.2, 0.6], room = lines.map(() => 6);
  let slowest = Infinity;
  for (const o of cars) {
    if (o === c || o.hidden || Math.abs(rel(o.ex - c.x)) > 7 || Math.abs(rel(o.ey - c.y)) > 7) continue;
    const p = raceProgress(line, o.ex, o.ey, v.hint), ahead_ = p.s - v.s;
    if (ahead_ < 0.2 || ahead_ > 6 || p.off > 1.4) continue;
    const [lx, ly, hx, hy] = raceAt(line, p.s), side = -rel(o.ex - lx) * hy + rel(o.ey - ly) * hx;
    lines.forEach((l, k) => { if (Math.abs(side - l) < 0.32) room[k] = Math.min(room[k], ahead_); });
    if (Math.abs(side - v.across) < 0.32) slowest = Math.min(slowest, o.v);
  }
  let k = 0;
  lines.forEach((l, j) => { if (room[j] > room[k] + 0.6) k = j; });
  const stopIn = 0.8 + c.v * c.v / 4; // (about what it takes to come down to their speed)
  v.blocked = room[k] < stopIn ? (Number.isFinite(slowest) ? Math.max(0, slowest) + room[k] * 0.4 : room[k] * 0.6) : null;
  return k === 0 ? null : lines[k];
}

// ---- the drift run: points while you slide in the zone (more for a bigger angle, more for speed, and the combo for
// keeping it going); a slide banks when you straighten up, and a knock or a spin loses what wasn't banked
function stepDrift(dt) {
  const r = race, D = RACE.drift, c = me, z = r.spot.zone, t = T - r.t0;
  const inside = raceInZone(z, c.x, c.y);
  r.outT = inside ? 0 : r.outT + dt;
  const beta = Math.abs(mod((c.travelA ?? Math.atan2(c.hy, c.hx)) - Math.atan2(c.hy, c.hx) + Math.PI, TAU) - Math.PI) * 180 / Math.PI;
  const hurt = (c.dmg || 0) > r.dmg0 + 0.5; r.dmg0 = c.dmg || 0;
  if (r.pending && (hurt || beta > 110)) { r.lostT = T; r.lostWhy = hurt ? 'crashed' : 'spun out'; r.pending = 0; r.driftT = 0; r.combo = 1; raceCue('lose'); }
  const sliding = inside && Math.abs(c.v) > D.minV && beta > D.from && beta < D.upTo + 30;
  if (sliding) {
    r.driftT += dt; r.calmT = 0;
    r.combo = Math.min(D.comboMax, 1 + Math.floor(r.driftT / D.comboT));
    r.pending += (Math.min(beta, D.upTo) - 5) * Math.abs(c.v) * 36 / 20 * r.combo * dt;
  } else if (r.pending) {
    r.calmT += dt;
    if (r.calmT > D.bank || !inside || Math.abs(c.v) < 0.4) { r.score += r.pending; r.bankT = T; r.banked = r.pending; r.pending = 0; r.driftT = 0; r.combo = 1; raceCue('bank'); }
  }
  r.angle = beta;
  if (t >= D.secs || r.outT > 3) {
    r.score += r.pending; r.pending = 0;
    const medal = D.medals.filter(m => r.score >= m).length, pay = medal > raceRecords.medal ? D.pay.slice(raceRecords.medal, medal).reduce((p, q) => p + q, 0) : 0;
    money += pay; const record = r.score > raceRecords.drift;
    if (record) raceRecords.drift = r.score;
    raceRecords.medal = Math.max(raceRecords.medal, medal);
    r.result = { score: r.score, medal, pay, record, early: t < D.secs };
    const h = r.rivals.find(v => v.human);
    if (h) { r.result.vs = { name: h.name, score: null }; raceDriftVs(r); } // (against another player: theirs, now or when it comes)
    if (typeof raceBetSettle === 'function') raceBetSettle(r);
    r.over = 'done'; r.overT = T; raceCue(medal ? 'win' : 'end');
    if (r.vs && typeof netRaceSend === 'function') { netRaceSend(r, 'done'); r.sent = true; }
    if (typeof saveGame === 'function') saveGame();
  }
}
// a drift-off against another player: who scored more, once both scores are in (or they dropped out)
const raceDriftWaiting = r => r.kind === 'drift' && r.result?.vs && r.result.vs.score == null && !r.result.vs.out;
function raceDriftVs(r) {
  const h = r.rivals.find(v => v.human), vs = r.result?.vs; if (!h || !vs || vs.score != null || vs.out) return;
  if (h.out) { vs.out = true; vs.beat = true; if (typeof raceBetSettle === 'function') raceBetSettle(r); return; }
  if (h.score == null) return;
  vs.score = h.score; vs.beat = r.result.score > h.score;
  if (typeof raceBetSettle === 'function') raceBetSettle(r);
}
const raceCue = k => { if (race) race.cues.push(k); };

// ---- saved: the records only (a race under way isn't: it's gone if you load)
function loadRaces(d) {
  raceRecords = { best: {}, wins: 0, races: 0, drag: null, drift: 0, medal: 0, champ: 0, series: null, book: {} }; race = null;
  if (!d || typeof d !== 'object') return;
  for (const k of ['wins', 'races', 'medal']) if (Number.isFinite(d[k]) && d[k] >= 0) raceRecords[k] = Math.floor(d[k]);
  raceRecords.medal = Math.min(raceRecords.medal, RACE.drift.medals.length);
  if (Number.isFinite(d.drift) && d.drift >= 0) raceRecords.drift = d.drift;
  if (d.drag && Number.isFinite(d.drag.et) && d.drag.et > 0 && Number.isFinite(d.drag.trap)) raceRecords.drag = { et: d.drag.et, trap: d.drag.trap };
  if (d.best && typeof d.best === 'object') for (const [k, v] of Object.entries(d.best)) if (/^sprint\d$/.test(k) && Number.isFinite(v) && v > 0) raceRecords.best[k] = v;
  if (Number.isFinite(d.champ) && d.champ >= 0) raceRecords.champ = Math.floor(d.champ);
  if (d.book && typeof d.book === 'object') for (const k of ['sprint', 'drag']) { const b = d.book[k]; if (Array.isArray(b) && b.length === 2 && b.every(x => Number.isInteger(x) && x >= 0) && b[0] <= b[1]) raceRecords.book[k] = b; }
  const q = d.series; // (tonight's series, if the save's from tonight: checked here, dropped by raceSeriesNow otherwise)
  if (q && Number.isInteger(q.night) && Array.isArray(q.done) && q.res && typeof q.res === 'object') {
    const done = [...new Set(q.done.filter(k => /^sprint\d$/.test(k)))], res = {};
    for (const [n, ps] of Object.entries(q.res)) if (typeof n === 'string' && n.length <= 24 && Array.isArray(ps) && ps.length <= done.length && ps.every(p => Number.isInteger(p) && p >= 0 && p <= 8)) res[n] = ps;
    if (done.length) raceRecords.series = { night: q.night, done, res };
  }
}
