// Shared by vehicle drawing, collision and emergency fire positions.
// Sizes in cells (1 = 10m): [half length, half width, body top, cabin top, cabin half length, cabin offset along]
const VEHICLES = {
  car: [0.21, 0.09, 0.075, 0.13, 0.11, -0.02], taxi: [0.21, 0.09, 0.075, 0.13, 0.11, -0.02],
  police: [0.22, 0.09, 0.075, 0.13, 0.11, -0.02], amb: [0.25, 0.1, 0.15, 0, 0, 0], fire: [0.37, 0.1, 0.14, 0.17, 0.06, 0.29],
  // the traffic's own kinds of car (c.type, on a kind 'car'): a short hatchback, its roof running to the tail; a tall
  // SUV on big wheels; a pickup, its cab forward of an open bed; a van, all cabin; and the sports car (property.js)
  hatch: [0.18, 0.088, 0.075, 0.135, 0.1, -0.05], suv: [0.22, 0.1, 0.095, 0.165, 0.13, -0.045],
  pickup: [0.25, 0.1, 0.085, 0.155, 0.065, 0.065], van: [0.23, 0.1, 0.08, 0.175, 0.185, -0.03], sports: [0.21, 0.09, 0.075, 0.13, 0.11, -0.02],
};
// a vehicle's size and shape (VEHICLES): its type's, if it's one of the traffic's kinds of car, else its kind's
const vehicleDims = c => c.kind === 'car' && VEHICLES[c.type] || VEHICLES[c.kind] || VEHICLES.car;
// How each drives (never shown): multipliers on an ordinary car's pickup, braking, steering and grip (main.js drive);
// the top speed it's driven at, and flat out (Shift); how much a crash takes out of it (strength: damage.js divides by
// it, and a car hitting another hits as hard as it's strong); and how fast the traffic drives one (cruise).
const VEHICLE_STATS = {
  car: { accel: 1, brake: 1, steer: 1, grip: 1, top: 2.3, boost: 3.3, strength: 1, cruise: 1 }, // (a saloon)
  taxi: { accel: 1, brake: 1, steer: 1.05, grip: 1, top: 2.2, boost: 3.2, strength: 1, cruise: 1 },
  hatch: { accel: 1.1, brake: 1.05, steer: 1.18, grip: 1.05, top: 2.0, boost: 2.9, strength: 0.8, cruise: 0.95 }, // nippy, light, flimsy
  suv: { accel: 0.9, brake: 0.85, steer: 0.85, grip: 0.95, top: 2.2, boost: 3.1, strength: 1.4, cruise: 1 }, // heavy and tall: leans on its brakes
  pickup: { accel: 0.85, brake: 0.8, steer: 0.78, grip: 0.9, top: 2.1, boost: 3.0, strength: 1.6, cruise: 0.95 }, // built like a tank, turns like one
  van: { accel: 0.75, brake: 0.8, steer: 0.75, grip: 0.88, top: 1.9, boost: 2.6, strength: 1.3, cruise: 0.85 }, // slow everything
  sports: { accel: 1.4, brake: 1.2, steer: 1.2, grip: 1.15, top: 2.8, boost: 4.2, strength: 0.75, cruise: 1.1 }, // quick, sharp and fragile
  police: { accel: 1.25, brake: 1.15, steer: 1.12, grip: 1.1, top: 2.6, boost: 3.6, strength: 1.5, cruise: 1 }, // built for it, and a push bar
  amb: { accel: 1.35, brake: .8, steer: .7, grip: .85, top: 2.0, boost: 2.6, strength: 1.7, cruise: 1 }, // heavy and slow to turn, but quick off the line
  fire: { accel: .7, brake: .65, steer: .55, grip: .8, top: 1.7, boost: 2.1, strength: 3, cruise: 1 }, // the heaviest thing on the road: everything takes a while
};
const vehicleStats = c => c && (c.kind === 'car' && VEHICLE_STATS[c.type] || VEHICLE_STATS[c.kind]) || VEHICLE_STATS.car;
// the traffic's mix of cars, by weight
const CAR_TYPE_MIX = [['car', 40], ['hatch', 22], ['suv', 18], ['pickup', 10], ['van', 10]];
const SIGNAL_HOLD = 0.7; // a car's indicator keeps blinking this long after it's turned the corner (city-sprites.js turnSignal)
function pickCarType(r = Math.random()) {
  let w = r * CAR_TYPE_MIX.reduce((s, [, n]) => s + n, 0);
  for (const [t, n] of CAR_TYPE_MIX) if ((w -= n) < 0) return t;
  return 'car';
}

// ---- traffic lights, at intersections where three or four streets meet (corners and the bridges just flow).
// 16s cycle: vertical green 0-6, yellow 6-7, all red 7-8, horizontal green 8-14, yellow, all red.
// Intersections are addressed by their base cell (x, y multiples of 8).
const CYCLE = 16, HALF = CYCLE / 2, GREEN_T = HALF - 2;
const signalled = (x, y) => degree(x >> 3, y >> 3) >= 3;
let lightShift = 0; // (s: in multiplayer everyone's lights change together: net.js)
const phase = (x, y, t) => mod(t + lightShift + hash(worldCoord(x), worldCoord(y), 9) * CYCLE, CYCLE);
const light = (x, y, vert, t) => {
  if (!signalled(x, y)) return 'G';
  const p = phase(x, y, t) - (vert ? 0 : HALF); return p >= 0 && p < GREEN_T ? 'G' : p >= GREEN_T && p < GREEN_T + 1 ? 'Y' : 'R';
};
// pedestrians walking parallel to an axis may start crossing during the first 3s of its green (cars wait for stragglers)
const walkSig = (x, y, vert, t) => { if (!signalled(x, y)) return true; const p = phase(x, y, t) - (vert ? 0 : HALF); return p >= 0 && p < 3; };
// signal poles on the right-hand corner facing each street that comes in: {x, y, vert, bx, by} (bx/by = base cell)
const lights = [];
for (let j = 0; j < NB; j++) for (let i = 0; i < NB; i++) {
  if (degree(i, j) < 3) continue;
  const bx = i * 8, by = j * 8;
  if (vseg(i, j - 1)) lights.push({ x: bx + 2 - CURB, y: by - 0.25, vert: true, bx, by });
  if (vseg(i, j)) lights.push({ x: bx + CURB, y: by + 2.25, vert: true, bx, by });
  if (hseg(i - 1, j)) lights.push({ x: bx - 0.25, y: by + CURB, vert: false, bx, by });
  if (hseg(i, j)) lights.push({ x: bx + 2.25, y: by + 2 - CURB, vert: false, bx, by });
}
const lightsB = bucketed(lights);

// ---- cars. Lanes: right-hand traffic, lane = street base + 1 +/- 0.4. A car can sit `off` to the right of its lane
// (pulling over for a siren; emergency vehicles run a little left of theirs); ex/ey is where it really is.
// Choose straight/right/left for the next intersection among the streets that exist there (taxis with a fare and
// emergency vehicles steer toward c.dest). B = the intersection's base coordinate along our heading,
// `left` = distance to where we turn (or, going straight, where we leave it).
function plan(c) {
  const vert = c.hx === 0, along = vert ? c.y : c.x, dir = c.hx + c.hy, m = mod(along, 8);
  c.B = dir > 0 ? along - m + 8 : m >= 2 ? along - m : along - m - 8;
  const ix = (vert ? Math.floor(c.x / 8) : c.B / 8), iy = (vert ? c.B / 8 : Math.floor(c.y / 8)); // the intersection, in blocks
  let opts = [[c.hx, c.hy], [c.hy, -c.hx], [-c.hy, c.hx]].filter(o => exitOK(ix, iy, o[0], o[1])); // straight, right, left
  if (!opts.length) opts = [[c.hx, c.hy]]; // can't happen on a checked street network (see streetProblems)
  if (c.dest && c.ev && !c.pursuit && c.state === 'out') { // on a call: the shortest way through the streets to the stretch the scene is on
    const f = sceneRoute(c), [sx, sy] = c.sceneAt;
    const cost = o => (o[0] ? c.sceneH : !c.sceneH) && ((o[0] < 0 ? ix - 1 : ix) & (NB - 1)) === sx && ((o[1] < 0 ? iy - 1 : iy) & (NB - 1)) === sy ? -1 : f[bi(ix + o[0], iy + o[1])];
    c.nh = opts.reduce((b, o) => cost(o) < cost(b) ? o : b);
  } else if (c.dest) { // score each choice from the intersection itself, not from where we are now
    const ex = rel(c.dest[0] - (vert ? c.x : c.B + 1)), ey = rel(c.dest[1] - (vert ? c.B + 1 : c.y));
    c.nh = opts.reduce((b, o) => o[0] * ex + o[1] * ey > b[0] * ex + b[1] * ey ? o : b);
  } else {
    const w = opts.map(o => wanderWeight(c, o)), r = Math.random() * w.reduce((s, v) => s + v);
    let k = 0, acc = w[0]; while (acc < r && k < w.length - 1) acc += w[++k];
    c.nh = opts[k];
  }
  planTurn(c);
}
// how far it is to where it turns (or leaves the junction, going straight on)
function planTurn(c) {
  const vert = c.hx === 0, along = vert ? c.y : c.x, dir = c.hx + c.hy, straight = c.nh[0] === c.hx && c.nh[1] === c.hy;
  const P = straight ? (dir > 0 ? c.B + 2 : c.B)
          : vert ? c.B + 1 - 0.4 * c.nh[0] : c.B + 1 + 0.4 * c.nh[1]; // the new lane's coordinate
  c.left = worldReady ? Math.max(0, (P - along) * dir) : worldCoord((P - along) * dir);
}

// how many stretches of street it is from each intersection to either end of the one a call's scene is on (breadth
// first, over the street network): worked out once a call. sceneAt, sceneH: that stretch's block, and which way it runs
function sceneRoute(c) {
  const [x, y] = c.dest, key = x + ',' + y;
  if (c.sceneKey === key) return c.sceneF;
  const bx = Math.floor(worldCoord(x) / 8), by = Math.floor(worldCoord(y) / 8), horiz = Math.abs(mod(y, 8) - 1) < 0.8;
  const f = new Int16Array(NB * NB).fill(9999), queue = horiz ? [bi(bx, by), bi(bx + 1, by)] : [bi(bx, by), bi(bx, by + 1)];
  for (const k of queue) f[k] = 0;
  for (let h = 0; h < queue.length; h++) {
    const k = queue[h], qx = k % NB, qy = k / NB | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (exitOK(qx, qy, dx, dy)) {
      const m = bi(qx + dx, qy + dy); if (f[m] > f[k] + 1) { f[m] = f[k] + 1; queue.push(m); }
    }
  }
  Object.assign(c, { sceneKey: key, sceneF: f, sceneAt: [bx, by], sceneH: horiz });
  return f;
}

const BODIES = [RED, BLUE, WHITE, TAXI, TAXI, GREEN, GRAY];
// World units are 10m: 72km/h, 4.5m/s² acceleration and 9m/s² braking.
const COP_CAR_SPEED = 2, COP_CAR_ACCEL = 0.45, COP_CAR_BRAKE = 0.9;
const CRUISER_CORNER = 1.1; // the speed a cruiser takes a right-angle corner at, flat out (smaller turns faster: steerCruiser)
const CAR_FOOTPRINTS = { car: [0.24, 0.11], amb: [0.25, 0.1], fire: [0.37, 0.1] };
for (const t of ['hatch', 'suv', 'pickup', 'van']) CAR_FOOTPRINTS[t] = [VEHICLES[t][0] + 0.03, VEHICLES[t][1] + 0.02]; // (as an ordinary car's is round its body)
function carFootprint(c) {
  return c.kind === 'car' && CAR_FOOTPRINTS[c.type] || CAR_FOOTPRINTS[c.kind] || CAR_FOOTPRINTS.car;
}
// A person's small footprint against the actual rotated vehicle, rather than a broad bumper circle.
function carPersonOverlap(c,p,x=c.x,y=c.y,hx=c.hx,hy=c.hy) {
  const rx=rel(p.x-x),ry=rel(p.y-y),[hl,hw]=carFootprint(c);
  const along=Math.max(0,Math.abs(rx*hx+ry*hy)-hl),across=Math.max(0,Math.abs(-rx*hy+ry*hx)-hw);
  return Math.max(0,.035-Math.hypot(along,across));
}
// Minimum separating translation between two rotated bodies, with toroidal world coordinates.
// the way a car's body points: in a bend, or steering round something, not the way its lane goes
const bodyWay = o => o.laneYaw != null && o.psi != null && !o.parked && !o.loose && !o.merging && !o.pursuit && !playerCar(o) ? [Math.cos(o.laneYaw), Math.sin(o.laneYaw)] : [o.hx, o.hy];
function carContact(c, o, x = c.ex, y = c.ey, hx = bodyWay(c)[0], hy = bodyWay(c)[1]) {
  if (c.towed === o || o.towed === c) return null; // (a tow truck and what's on its hook: tow-job.js)
  const rx = rel(o.ex - x), ry = rel(o.ey - y);
  if (Math.abs(rx) > 0.95 || Math.abs(ry) > 0.95) return null;
  const [hl, hw] = carFootprint(c), [ol, ow] = carFootprint(o);
  if (rx * rx + ry * ry > (hl + hw + ol + ow) ** 2) return null;
  const [ohx, ohy] = bodyWay(o);
  let depth = Infinity, nx = 0, ny = 0;
  for (const [ax, ay] of [[hx, hy], [-hy, hx], [ohx, ohy], [-ohy, ohx]]) {
    const span = hl * Math.abs(ax * hx + ay * hy) + hw * Math.abs(-ax * hy + ay * hx)
      + ol * Math.abs(ax * ohx + ay * ohy) + ow * Math.abs(-ax * ohy + ay * ohx);
    const along = rx * ax + ry * ay, overlap = span - Math.abs(along);
    if (overlap <= 0) return null;
    if (overlap < depth) { depth = overlap; const sign = along < 0 ? -1 : 1; nx = ax * sign; ny = ay * sign; }
  }
  return { depth, nx, ny };
}
// Two cars pressed into each other (a shove, or one driving into the other at a crawl) are pushed apart the shortest way
// out, each by its share (the lighter one goes further); if a wall stops one of them, the other takes all of it.
// Another player's car stays put: theirs to move. Returns whether c is clear of every car afterwards.
// would c, moved to (x, y), be further into o than it is now?
function carIntrudes(c, o, x, y, hx = c.hx, hy = c.hy) {
  const h = carContact(c, o, x, y, hx, hy);
  return !!h && h.depth > (carContact(c, o)?.depth ?? 0) + 1e-4;
}
function separateCars(c) {
  const shift = (car, dx, dy) => {
    if (!dx && !dy) return true;
    const x = worldCoord(car.x + dx), y = worldCoord(car.y + dy);
    if (!carBodyClear(x, y, car.hx, car.hy, ...carFootprint(car)) || isWater(x, y)) return false;
    car.x = x; car.y = y; car.ex = worldCoord(car.ex + dx); car.ey = worldCoord(car.ey + dy);
    if (car === me && mode === 'drive') { px = x; py = y; }
    return true;
  };
  let clear = true;
  for (const o of cars) {
    if (o === c || o.hidden) continue;
    const hit = carContact(c, o, c.x, c.y, c.hx, c.hy);
    if (!hit) continue;
    const d = hit.depth + 0.002, share = o.remote ? 1 : carMass(o) / (carMass(c) + carMass(o));
    const ok = share < 1 && shift(c, -hit.nx * d * share, -hit.ny * d * share) && (shift(o, hit.nx * d * (1 - share), hit.ny * d * (1 - share)) || shift(c, -hit.nx * d * (1 - share), -hit.ny * d * (1 - share)))
      || shift(c, -hit.nx * d, -hit.ny * d) || !o.remote && shift(o, hit.nx * d, hit.ny * d);
    clear &&= ok;
  }
  return clear;
}
function resolveCruiserContact(c, o, hit) {
  const { nx, ny } = hit, depth = hit.depth + 0.0001, spinBefore = o.yawV || 0;
  const ca0 = c.travelA ?? Math.atan2(c.hy, c.hx), oa0 = o.travelA ?? Math.atan2(o.hy, o.hx);
  const closing0 = (Math.cos(ca0) * c.v - Math.cos(oa0) * o.v) * nx + (Math.sin(ca0) * c.v - Math.sin(oa0) * o.v) * ny;
  const knock = carImpulse(c, o, c.x, c.y, c.hx, c.hy, nx, ny, !!o.remote); // (where they touch, before they're parted: vehicle-physics.js)
  const movingPlayer = o === me && mode === 'drive', share = movingPlayer ? depth / 2 : 0;
  const ox = worldCoord(o.x + nx * share), oy = worldCoord(o.y + ny * share);
  const canPush = share && carBodyClear(ox, oy, o.hx, o.hy, ...carFootprint(o)) && !isWater(ox, oy);
  const back = canPush ? depth - share : depth, cx = worldCoord(c.x - nx * back), cy = worldCoord(c.y - ny * back);
  if (!carBodyClear(cx, cy, c.hx, c.hy, ...carFootprint(c)) || isWater(cx, cy)) return false;
  c.x = cx; c.y = cy;
  if (canPush) { o.x = ox; o.y = oy; o.ex = ox; o.ey = oy; px = ox; py = oy; }
  const closing = closing0;
  if (closing > 0) {
    if(c.pursuit)c.contactRecoveryT=T+1.3;
    // Impact requires actual body contact; following someone's bumper alone cannot spin them out.
    const rear = rel(c.x - o.x) * o.hx + rel(c.y - o.y) * o.hy;
    if (c.pursuit && movingPlayer && closing > 0.35 && Math.abs(o.v) > 0.7 && rear < -0.06 && Math.abs(nx * o.hy - ny * o.hx) > 0.5) {
      o.spunT = T + 2.5; wanted.pitPending = true; damageCar(o, 8);
      o.yawV = (o.yawV || 0) + (Math.sign((o.yawV || 0) - spinBefore) || 1) * 2.5; // (the tail swings out the way the knock sent it, and on round)
    }
    if (typeof carCrashSound === 'function') carCrashSound(movingPlayer ? o : c, knock, 'car', nx, ny); // (car-shots.js)
    if (closing > 0.5) { damageCar(o, (closing - 0.5) * 10 * vehicleStats(c).strength); damageCar(c, (closing - 0.5) * 6 * vehicleStats(o).strength); } // (a proper knock: both of them, the heavier hitting the harder)
    if (!c.pursuit) c.v *= .3; // (a cruiser not chasing anyone just stops; one in pursuit keeps after you)
    if (knock > 0.15 && !playerCar(o)) knockLoose(o);
  }
  c.ex = c.x; c.ey = c.y; c.routeT = 0;
  return true;
}
// The full rotated footprint, including the rear bumper. Separating axes keep even a sideways drift out of walls.
function carBodyClear(x, y, hx, hy, hl = 0.24, hw = 0.11) {
  if(!airportBridgeCarClear(x,y,hx,hy,hl,hw))return false;
  const ex = Math.abs(hx) * hl + Math.abs(hy) * hw, ey = Math.abs(hy) * hl + Math.abs(hx) * hw;
  if(worldReady&&ROAD_BRIDGES.some(b=>y+ey>=b.y0&&y-ey<=b.y1&&[-1,1].some(side=>Math.abs(x-b.x-side*.97)<ex+.01)))return false;
  const diagonal = 0.5 * (Math.abs(hx) + Math.abs(hy));
  for (let my = Math.floor(y - ey); my <= Math.floor(y + ey); my++) for (let mx = Math.floor(x - ex); mx <= Math.floor(x + ex); mx++) {
    if (!map[idx(mx, my)]) continue;
    const qx = mx + 0.5 - x, qy = my + 0.5 - y;
    if (Math.abs(qx) < ex + 0.5 && Math.abs(qy) < ey + 0.5 && Math.abs(qx * hx + qy * hy) < hl + diagonal && Math.abs(-qx * hy + qy * hx) < hw + diagonal) return false;
  }
  return architectureCarClear(x, y, hx, hy, hl, hw) && landmarkCarClear(x, y, hx, hy, hl, hw) && gasCarClear(x, y, hx, hy, hl, hw) && streetSceneCarClear(x,y,hx,hy,hl,hw) && skateRampCarClear(x, y, hx, hy, hl, hw);
}
// how much of a car's footprint at (x, y) is clear of the solid world: 1 all of it; else the largest of 0.8, 0.6, 0.4,
// 0.2 of it (about its middle) that is, or 0 (main.js: a car stuck inside something can still drive out of it)
function carClearScale(x, y, hx, hy, hl = 0.24, hw = 0.11) {
  if (carBodyClear(x, y, hx, hy, hl, hw)) return 1;
  for (const k of [0.8, 0.6, 0.4, 0.2]) if (carBodyClear(x, y, hx, hy, hl * k, hw * k)) return k;
  return 0;
}
// A short local route around buildings for a cruiser in close pursuit. The wider street network still handles
// dispatch from far away; nearby cruisers can leave their lane, reverse and intercept rather than circling a block.
function pursuitRoute(c, tx, ty) {
  const first = idx(Math.floor(c.x), Math.floor(c.y)), last = idx(Math.floor(tx), Math.floor(ty)), prev = new Map([[first, first]]), queue = [first];
  const blocked = new Set(cars.filter(o => o !== c && o !== me && o.parked && near(c.x, c.y, o.ex, o.ey) < 24).map(o => idx(Math.floor(o.ex), Math.floor(o.ey))));
  if (me && me !== c && me.parked) blocked.add(idx(Math.floor(me.ex), Math.floor(me.ey)));
  let best = first, bestDist = Infinity; waysLeft = WAYS_NEW;
  for (let k = 0; k < queue.length && k < 1800; k++) {
    const cell = queue[k], x = cell % N, y = Math.floor(cell / N), dist = Math.hypot(rel(x + 0.5 - tx), rel(y + 0.5 - ty));
    if (dist < bestDist) { bestDist = dist; best = cell; }
    if (cell === last) break;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = idx(x + ox, y + oy), nx = next % N + 0.5, ny = Math.floor(next / N) + 0.5;
      if (prev.has(next) || map[next] || blocked.has(next) || Math.hypot(rel(nx - c.x), rel(ny - c.y)) > 24 || isWater(nx, ny) || wayBlocked(cell, ox, oy)) continue;
      prev.set(next, cell); queue.push(next);
    }
  }
  const path = [];
  for (let cell = best; cell !== first; cell = prev.get(cell)) path.push([cell % N + 0.5, Math.floor(cell / N) + 0.5]);
  if (best === last && !map[last]) path.unshift([tx, ty]);
  return path.reverse();
}
// A cruiser (or an ambulance or fire engine on a call) heading for (tx, ty). Above a crawl it drives on the tyres like
// your car does (vehicle-physics.js): an AI at the wheel steers for the heading it wants, brakes for the corner after
// `next` (the route's following point), and can run wide or slide on a wet road. At a crawl it manoeuvres as before,
// swinging straight round to its goal, so it can still stop on a spot, merge into a lane and box you in.
const CRUISER_CRAWL = 0.3;
function steerCruiser(c, tx, ty, speed, dt, arrive = true, next = null) {
  const vx = rel(tx - c.x), vy = rel(ty - c.y), distance = Math.hypot(vx, vy), oldAngle = Math.atan2(c.hy, c.hx);
  const traction = roadTraction(c.x, c.y), braking = COP_CAR_BRAKE * (0.55 + traction * 0.45);
  if (distance < 0.025 && arrive) { c.v = 0; c.brake = true; c.yawV = 0; return; }
  const wantedAngle = Math.atan2(vy, vx), turn = mod(wantedAngle - oldAngle + Math.PI, TAU) - Math.PI;
  // Brake before reversing direction or arriving. Slow turns align the tyres instead of orbiting the goal.
  let targetSpeed = Math.min(speed, COP_CAR_SPEED);
  if (arrive) targetSpeed = Math.min(targetSpeed, Math.sqrt(2 * braking * Math.max(0, distance - 0.02)));
  targetSpeed *= Math.max(0, Math.cos(turn));
  if (next) { // the corner after this point: no faster at it than the tyres will take round it
    const turnThere = Math.abs(mod(Math.atan2(rel(next[1] - ty), rel(next[0] - tx)) - wantedAngle + Math.PI, TAU) - Math.PI);
    if (turnThere > 0.3) targetSpeed = Math.min(targetSpeed, Math.sqrt(CRUISER_CORNER ** 2 / turnThere + 2 * braking * distance));
  }
  const pull = COP_CAR_ACCEL * (c.contactRecoveryT>T?2:1) * (0.75 + traction * 0.25);
  let angle;
  if (Math.abs(c.v) < CRUISER_CRAWL) {
    const turnRate = c.v < 0.3 ? 3.2 : 1.8;
    angle = oldAngle + clamp(turn, -turnRate * dt, turnRate * dt);
    c.brake = targetSpeed < c.v;
    c.v += clamp(targetSpeed - c.v, -braking * dt, pull * dt);
    c.travelA ??= oldAngle;
    const slip = mod(angle - c.travelA + Math.PI, TAU) - Math.PI;
    c.travelA += slip * (1 - Math.exp(-dt * 12 * traction));
    if (c.v < 0.3) c.travelA = angle;
    c.yawV = dt > 0 ? (angle - oldAngle) / dt : 0; c.slide = 0; c.lonA = c.latA = 0;
  } else {
    // the driver: aim the yaw rate at the heading error, then the wheel angle that gives that yaw rate
    const H = vehicleStats(c), u = c.v, L = 2 * vehicleDims(c)[0] * .62;
    const yawWant = clamp(4 * turn, -2.2, 2.2) - 0.25 * ((c.yawV || 0) - clamp(4 * turn, -2.2, 2.2));
    const s = clamp(Math.atan(yawWant * L / Math.max(u, 0.1)) / steerLock(u, H), -1, 1);
    let f = u > targetSpeed ? -clamp((u - targetSpeed) * 4, 0, 1) : clamp((targetSpeed - u) * 4, 0, 1);
    c.travelA ??= oldAngle;
    angle = vehicleStep(c, oldAngle, { f, s, hand: false, top: Math.min(speed, COP_CAR_SPEED), H, brake: braking / 2.5, accel: pull, traction, assist: 1, power: 2.4 }, dt);
    c.brake = f < 0;
  }
  const ox = c.x, oy = c.y, step = Math.min(distance, c.v * dt), samples = Math.max(1, Math.ceil(step / 0.035), Math.ceil(Math.abs(angle - oldAngle) / 0.06));
  const sx = Math.cos(c.travelA) * step / samples, sy = Math.sin(c.travelA) * step / samples;
  for (let k = 1; k <= samples; k++) {
    const ha = oldAngle + (angle - oldAngle) * k / samples, nhx = Math.cos(ha), nhy = Math.sin(ha), nx = worldCoord(c.x + sx), ny = worldCoord(c.y + sy);
    if (!cruiserSpotClear(c, nx, ny, nhx, nhy) || isWater(nx, ny)) { c.v = 0; c.yawV = 0; c.travelA = oldAngle; c.routeT = 0; break; }
    const other = (c.near || cars).find(o => o !== c && carContact(c, o, nx, ny, nhx, nhy));
    if (other) {
      const hit = carContact(c, other, nx, ny, nhx, nhy);
      const before = [c.x, c.y, c.hx, c.hy];
      c.x = nx; c.y = ny; c.hx = nhx; c.hy = nhy;
      if (!resolveCruiserContact(c, other, hit)) { [c.x, c.y, c.hx, c.hy] = before; c.v = 0; c.routeT = 0; }
      break;
    }
    c.x = nx; c.y = ny; c.hx = nhx; c.hy = nhy;
  }
  if (c.slide > 0.05 && typeof leaveTireMarks === 'function') leaveTireMarks(c, c.hx, c.hy, ox, oy); // (sliding: rubber on the road, main.js)
  c.off = 0; c.ex = c.x; c.ey = c.y;
  carVertical(c, dt); // (airtime: vehicle-physics.js)
}
// A car knocked out of its lane (or off its spot, parked): it slides on its tyres (vehicle-physics.js), the driver
// standing on the brakes, or for a parked car the handbrake holding it, until it stops. Whatever it runs into, it
// knocks in turn. Stopped, a driven one sits a moment (shaken) and then pulls back into the traffic; a parked one
// stays where it ended up.
// the lane a car knocked out of the traffic drives back into: the one running the way it's facing, a little ahead of it
// (if that's road and there's room), else wherever a cruiser would go back to (crime.js)
function rejoinLane(c) {
  const vert = Math.abs(c.hy) > Math.abs(c.hx), dir = Math.sign(vert ? c.hy : c.hx) || 1;
  for (const ahead of [0.7, 1.2, 0.3]) {
    const l = vert ? { x: worldCoord(Math.round((c.x - 1) / 8) * 8 + 1 + 0.4 * dir), y: worldCoord(c.y + dir * ahead), hx: 0, hy: dir }
      : { x: worldCoord(c.x + dir * ahead), y: worldCoord(Math.round((c.y - 1) / 8) * 8 + 1 - 0.4 * dir), hx: dir, hy: 0 };
    if ((ROAD[idx(Math.floor(l.x), Math.floor(l.y))] === 1 || ROAD[idx(Math.floor(l.x), Math.floor(l.y))] === 2) && near(l.x, l.y, c.x, c.y) < 1.6
      && carBodyClear(l.x, l.y, l.hx, l.hy) && !cars.some(o => o !== c && carContact(c, o, l.x, l.y, l.hx, l.hy))) return l;
  }
  return policeReturnLane(c);
}
function knockLoose(c) {
  if (playerCar(c) || c.remote || c.pursuit || c.merging || c.racer) return; // (a cruiser's driver keeps driving; yours is yours; a racer races on: street-races.js)
  if (!c.parked && c.laneYaw != null) [c.hx, c.hy] = [Math.cos(c.laneYaw), Math.sin(c.laneYaw)]; // (from the way it was pointing)
  c.loose = true; c.pit = null; c.pass = null; c.off = c.psi = c.steer = 0; c.laneYaw = null; c.x = c.ex; c.y = c.ey;
}
const SHOVE_DRAG = 0.5; // units/s^2: a car being pushed along on its locked tyres (a saloon pulls about 1 from rest, so the two creep up to speed)
function stepLooseCar(c, dt) {
  const oldAngle = Math.atan2(c.hy, c.hx), traction = roadTraction(c.x, c.y), H = vehicleStats(c), driven = !c.parked && !c.wrecked;
  c.travelA ??= oldAngle;
  // a driver stands on the brakes; a parked car has its handbrake on; one you bailed out of (c.rolling) has nobody at
  // the controls: it rolls on in gear, slowing only as the engine and the air hold it back
  // being shoved along by a car under power (main.js: c.shovedT), whichever way it's pointing (a roadblock's cruiser
  // is pushed sideways): its tyres skid, a steady drag less than a car's pull from a standstill, so the car pushing
  // it gets it moving, slowly
  const nobody = !!c.rolling, shoved = T - (c.shovedT ?? -9) < 0.15;
  let angle;
  if (shoved) {
    c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), SHOVE_DRAG * dt); c.yawV = (c.yawV || 0) * Math.exp(-4 * dt); c.slide = 1;
    angle = oldAngle + c.yawV * dt;
  } else angle = vehicleStep(c, oldAngle, { f: nobody ? 0 : c.v >= 0 ? -1 : 1, s: 0, hand: !driven && !nobody, top: 0, H,
    brake: nobody ? 0 : (0.55 + traction * 0.45) * H.brake * (driven ? 1 : 0.5), accel: 0, traction, assist: driven ? 1 : 0 }, dt);
  if (nobody) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 0.12 * dt); // (and the tyres' own drag, which brings it to rest at last)
  const ox = c.x, oy = c.y, n = Math.max(1, Math.ceil(Math.abs(c.v * dt) / 0.035), Math.ceil(Math.abs(angle - oldAngle) / 0.06));
  const sx = Math.cos(c.travelA) * c.v * dt / n, sy = Math.sin(c.travelA) * c.v * dt / n;
  for (let k = 1; k <= n; k++) {
    const ha = oldAngle + (angle - oldAngle) * k / n, hx = Math.cos(ha), hy = Math.sin(ha), x = worldCoord(c.x + sx), y = worldCoord(c.y + sy);
    if (!carBodyClear(x, y, hx, hy, ...carFootprint(c)) || isWater(x, y)) { // (into a wall: it stops dead, a crunch if it was quick)
      if (typeof carCrashSound === 'function') carCrashSound(c, Math.abs(c.v), 'wall');
      if (Math.abs(c.v) > CRASH_V) damageCar(c, crashDamage(Math.abs(c.v)) * 0.5);
      if (Math.abs(c.v) > 0.3) carWoundToward(c, Math.cos(c.travelA) * Math.sign(c.v), Math.sin(c.travelA) * Math.sign(c.v), crashDamage(Math.abs(c.v)) * 0.5, Math.abs(c.v), hx, hy);
      c.v = 0; c.yawV = 0; break;
    }
    const other = cars.find(o => o !== c && !o.hidden && carContact(c, o, x, y, hx, hy));
    if (other) { // (into another car: it takes the knock and comes loose too; this one stops where it was)
      const hit = carContact(c, other, x, y, hx, hy), closing = carImpulse(c, other, x, y, hx, hy, hit.nx, hit.ny, !!other.remote || playerCar(other));
      if (typeof carCrashSound === 'function') carCrashSound(playerCar(other) && other === me ? other : c, closing, 'car', hit.nx, hit.ny);
      if (closing > CRASH_V) { damageCar(c, crashDamage(closing) * 0.6); damageCar(other, crashDamage(closing) * 0.6); }
      if (closing > 0.15) knockLoose(other);
      break;
    }
    c.x = x; c.y = y; c.hx = hx; c.hy = hy;
  }
  if (c.slide > 0.05 && typeof leaveTireMarks === 'function') leaveTireMarks(c, c.hx, c.hy, ox, oy);
  const sp = Math.abs(c.v);
  if (sp > 0.4) { // somebody in the way: knocked flat (people.js), and it ploughs on, slower
    const sg = Math.sign(c.v), bx = c.x + c.hx * 0.22 * sg, by = c.y + c.hy * 0.22 * sg;
    const p = [...people, ...footCops].find(q => !q.hidden && !q.down && Math.hypot(rel(q.x - bx), rel(q.y - by)) < 0.15);
    if (p) { knockDown(p, Math.cos(c.travelA) * sg, Math.sin(c.travelA) * sg, sp); c.v *= 0.6; }
  }
  c.ex = c.x; c.ey = c.y; c.brake = !nobody;
  carVertical(c, dt); // (airtime: vehicle-physics.js)
  if (Math.abs(c.v) < 0.02 && Math.abs(c.yawV || 0) < 0.05 && !c.air && !shoved) { // at rest (not while it's being pushed)
    c.loose = c.rolling = false; c.v = 0; c.yawV = 0; c.travelA = null;
    if (driven) { c.parked = true; c.stranded = T; } // (the driver gathers themself before pulling out: stepTraffic)
    else c.parked = true; // (a wreck, or a parked one knocked along: it stays where it stopped, not back into the traffic)
  }
}
// what stands in the street and stops your car (main.js free: walls and fences, planters, booths, barriers, monuments,
// parked aircraft) as well as the buildings. The police chasing you used to look only at the buildings
function streetOpen(x, y, pad = .03) {
  const z = typeof walkGround === 'function' ? walkGround(x, y) : 0;
  return !winterShopBlocked(x, y) && !roadBridgeRailAt(x, y, z) && !solidAt(x, y, pad) && !fairBlocked(x, y, pad) && !airportBlocked(x, y, pad) && !aircraftAt(x, y, pad)
    && !architectureBlocked(x, y, pad) && !landmarkBlocked(x, y, pad) && !streetSceneBlocked(x, y, pad, z) && !islandSightBlocked(x, y, z) && Math.hypot(rel(x - LIGHTHOUSE.x), rel(y - LIGHTHOUSE.y)) > LIGHTHOUSE.r;
}
// a cruiser at (x, y): its body clear, and nothing standing where its leading bumper is (way -1: its back one). Already
// in among something (put there, or knocked into it), it may move as it could before
function cruiserSpotClear(c, x, y, hx, hy, way = 1) {
  const [hl, hw] = carFootprint(c);
  if (!carBodyClear(x, y, hx, hy, hl, hw)) return false;
  const open = (x, y, hx, hy) => [-.75, 0, .75].every(k => streetOpen(x + hx * hl * way - hy * hw * k, y + hy * hl * way + hx * hw * k, .01));
  return open(x, y, hx, hy) || !open(c.x, c.y, c.hx, c.hy);
}
// can a car not get from the middle of `cell` to the middle of the one next to it (ox, oy)? Remembered: nothing it looks at moves.
// Only so many are looked at for one route (WAYS_NEW): the nearest, the rest taken as open till the next, half a second on
const waysBlocked = new Map(), WAYS_NEW = 120;
let waysLeft = 0, routedT = -1;
function wayBlocked(cell, ox, oy) {
  const x = cell % N, y = Math.floor(cell / N), key = ox + oy > 0 ? cell * 2 + (oy ? 1 : 0) : idx(x + ox, y + oy) * 2 + (oy ? 1 : 0);
  let b = waysBlocked.get(key);
  if (b === undefined) { if (waysLeft-- <= 0) return false; b = false; for (let k = 0; k <= 4 && !b; k++) b = !streetOpen(worldCoord(x + .5 + ox * k / 4), worldCoord(y + .5 + oy * k / 4), .1); waysBlocked.set(key, b); }
  return b;
}
function cruiserLineClear(c, tx, ty) {
  if (!lineOfSight(c.x, c.y, tx, ty)) return false;
  const vx = rel(tx - c.x), vy = rel(ty - c.y), distance = Math.hypot(vx, vy);
  if (distance < 0.02) return true;
  const hx = vx / distance, hy = vy / distance, steps = Math.ceil(distance / 0.15);
  const parked = cars.filter(o => o !== c && o.parked && near(c.x, c.y, o.ex, o.ey) < distance + 0.6);
  for (let k = 0; k <= steps; k++) {
    const x = c.x + vx * k / steps, y = c.y + vy * k / steps;
    if (!carBodyClear(x, y, hx, hy) || isWater(x, y) || !streetOpen(x, y, .1)) return false;
    if (parked.some(o => carContact(c, o, x, y, hx, hy))) return false;
  }
  return true;
}
function stepPursuitCar(c, dt) {
  c.pursuitDrive = true;
  // A blocked bumper should trigger a short reverse and a fresh approach, not a long idle.
  if(c.backout>0){
    c.backout=Math.max(0,c.backout-dt);
    const x=worldCoord(c.x-c.hx*.45*dt),y=worldCoord(c.y-c.hy*.45*dt);
    if(cruiserSpotClear(c,x,y,c.hx,c.hy,-1)&&!isWater(x,y)&&!cars.some(o=>o!==c&&carContact(c,o,x,y,c.hx,c.hy))){c.x=x;c.y=y;}
    c.ex=c.x;c.ey=c.y;c.v=0;c.routeT=0;return;
  }
  let [tx, ty] = c.dest, distance = Math.hypot(rel(tx - c.x), rel(ty - c.y));
  const driving = mode === 'drive' && me;
  if (wanted.seen && driving) { const lead = Math.min(0.6, distance / 6), heading = me.travelA ?? Math.atan2(me.hy, me.hx); tx += Math.cos(heading) * me.v * lead; ty += Math.sin(heading) * me.v * lead; }
  if(c.detourGoal&&T<c.detourUntil&&near(c.x,c.y,...c.detourGoal)>.15)[tx,ty]=c.detourGoal;
  else c.detourGoal=null;
  // The look along the way to you is a long one from far off: ten times a second is plenty there, each car on its own frames.
  // And one new route a frame between them, so a pack of cruisers doesn't hold a frame up (a car with none yet doesn't wait)
  if (distance < 1.5 || c.detourGoal || !(c.lineT > T) || c.lineT > T + .2) { c.lineT = T + .08 + c.id % 5 * .01; c.direct = cruiserLineClear(c, tx, ty); }
  const direct = c.direct;
  if (!direct && (c.routeT = (c.routeT || 0) - dt) <= 0 && (routedT !== T || !c.route?.length)) { routedT = T; c.routeT = 0.6; c.route = pursuitRoute(c, tx, ty); }
  let goal = direct ? [tx, ty] : c.route?.[0];
  if (!goal) { c.v = 0; return; }
  if (!direct && c.route.length > 1 && Math.hypot(rel(goal[0] - c.x), rel(goal[1] - c.y)) < 0.18) { c.route.shift(); goal = c.route[0]; }
  const stopForOfficer = mode !== 'drive' && distance < 1.05;
  const stoppedDriver = driving && wanted.seen && Math.abs(me.v) < 0.1 && near(c.x, c.y, me.x, me.y) < 0.52;
  const before=[c.x,c.y,c.hx,c.hy];
  // pulling up on a driver who's stopped (or nearly): it boxes them in, it doesn't ram them (that's for a car on the run)
  const pullUp = driving && Math.abs(me.v) < 0.3 ? Math.max(0.15, Math.sqrt(2 * COP_CAR_BRAKE * 0.55 * Math.max(0, distance - 0.55))) : COP_CAR_SPEED;
  // once it's hit you, it sits on your bumper: no faster than you're getting away from it, and a touch slower, or it would shove you along
  let hold = COP_CAR_SPEED;
  if (driving && c.contactRecoveryT > T && near(c.x, c.y, me.x, me.y) < 0.62) {
    const [vx, vy] = carVelocity(me), d = near(c.x, c.y, me.x, me.y) || 1;
    hold = Math.max(0, (vx * rel(me.x - c.x) + vy * rel(me.y - c.y)) / d * 0.85 - 0.05); // (dropping back a touch)
  }
  steerCruiser(c, goal[0], goal[1], stopForOfficer || stoppedDriver ? 0 : Math.min(COP_CAR_SPEED, pullUp, hold), dt, direct || c.route.length <= 1, !direct && c.route[1]);
  const facing=(rel(goal[0]-c.x)*c.hx+rel(goal[1]-c.y)*c.hy)/(near(c.x,c.y,...goal)||1);
  // (or wedged at an angle against a wall, unable to swing round to a goal behind it)
  const wedged=facing<=.5&&near(c.x,c.y,...goal)>.1&&c.hx*before[2]+c.hy*before[3]>1-1e-7;
  c.stuckT=(facing>.5||wedged)&&!stopForOfficer&&!stoppedDriver&&distance>.8&&near(c.x,c.y,before[0],before[1])<.05*dt?(c.stuckT||0)+dt:0;
  if(c.stuckT>.45){
    c.stuckT=0;c.backout=.45;c.routeT=0;
    if(!wedged)for(const side of [c.detourSide||1,-(c.detourSide||1)]){
      const x=worldCoord(c.x+c.hx*.8-c.hy*side*.55),y=worldCoord(c.y+c.hy*.8+c.hx*side*.55);
      if(cruiserSpotClear(c,x,y,c.hx,c.hy)&&!isWater(x,y)){c.detourGoal=[x,y];c.detourUntil=T+2;c.detourSide=-side;break;}
    }
  }
}
let carId = 0;
function addCar(props) {
  const c = { id: carId++, v: 0, brake: false, off: 0, cruise: 1 + Math.random() * 0.5, kind: 'car', ...props };
  if (c.body === TAXI && c.kind === 'car') c.kind = 'taxi';
  if (c.kind === 'car' && !c.type) c.type = pickCarType();
  if (!('cruise' in props)) c.cruise *= vehicleStats(c).cruise;
  c.ex = c.x; c.ey = c.y; plan(c); cars.push(c);
  return c;
}
// snap a car onto the nearest lane in the direction it points and hand it back to the AI
function toLane(c) {
  const vert = Math.abs(c.hy) > Math.abs(c.hx), dir = Math.sign(vert ? c.hy : c.hx) || 1;
  if (vert) { c.x = worldCoord(Math.round((c.x - 1) / 8) * 8 + 1 + 0.4 * dir); c.hx = 0; c.hy = dir; }
  else { c.y = worldCoord(Math.round((c.y - 1) / 8) * 8 + 1 - 0.4 * dir); c.hx = dir; c.hy = 0; }
  if (worldReady && !ROAD[idx(c.x, c.y)]) {
    // Former wrapping bridge lanes can disappear in the finite world. Choose
    // an existing stretch instead of snapping to an imaginary infinite grid.
    let best = null, distance = Infinity;
    for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) {
      if (!(vert ? vseg(bx, by) : hseg(bx, by))) continue;
      const along = clamp(vert ? c.y : c.x, (vert ? by : bx) * 8 + 2.5, (vert ? by : bx) * 8 + 7.5);
      const lane = (vert ? bx : by) * 8 + 1 + (vert ? .4 : -.4) * dir;
      const x = vert ? lane : along, y = vert ? along : lane, d = Math.hypot(x - c.x, y - c.y);
      if (d < distance && !cars.some(o => o !== c && Math.hypot(o.ex - x, o.ey - y) < 1)) { best = { x, y }; distance = d; }
    }
    if (best) { c.x = best.x; c.y = best.y; }
  }
  c.ex = c.x; c.ey = c.y; c.laneYaw = null; c.psi = c.steer = 0; c.pass = null; c.pit = null; c.gas = null; plan(c);
}

// Routing keeps cardinal headings; the body and passenger camera follow the actual steering.
function carYaw(c) {
  return !playerCar(c) && !c.parked && c.laneYaw != null ? c.laneYaw : Math.atan2(c.hy, c.hx);
}
// round a junction a car's lane curves from one street to the next (TURN_CURVE, car-steer.js). While it's in the bend:
// [dx, dy] from its lane point to where the bend really is, how curved it is there (+ to the right), the way it points,
// and how far along the lanes a cell of the bend takes it. null when it isn't in one
const TURN_GRIP = 0.5; // (cells/s^2 sideways an ordinary driver takes a corner at: about 0.5 g)
function turnArc(c) {
  let h0x, h0y, nx, ny, s, side;
  if (c.nh && (side = turnSide(c.hx, c.hy, c.nh[0], c.nh[1])) && c.left < turnReach(side)) { // coming up to the crossing
    h0x = c.hx; h0y = c.hy; nx = c.nh[0]; ny = c.nh[1]; s = -c.left;
  } else if (c.turned && c.turned.nx === c.hx && c.turned.ny === c.hy) { // just past it
    const t = c.turned, qx = rel(c.x - t.x), qy = rel(c.y - t.y);
    s = qx * c.hx + qy * c.hy;
    if (s < 0 || s >= t.r || Math.abs(qx * c.hy - qy * c.hx) > 0.05) { c.turned = null; return null; }
    h0x = t.hx; h0y = t.hy; nx = c.hx; ny = c.hy; side = turnSide(h0x, h0y, nx, ny);
  } else return null;
  const [u, w, th, k] = bendAt(s, turnReach(side)), ax = h0x * u + nx * w, ay = h0y * u + ny * w; // (on the bend, from the crossing)
  const lx = s < 0 ? h0x * s : nx * s, ly = s < 0 ? h0y * s : ny * s; // (on the lanes, from the crossing)
  return [ax - lx, ay - ly, side * k, h0x * Math.cos(th) + nx * Math.sin(th), h0y * Math.cos(th) + ny * Math.sin(th), 2 / TURN_CURVE.long];
}
// where a car on its lane really is (ex, ey) and the way it points (laneYaw): its lane point, round the bend in a turn,
// `off` to the side, its nose turned `psi` off the way the lane goes
function laneSpot(c) {
  const arc = turnArc(c), hx = arc ? arc[3] : c.hx, hy = arc ? arc[4] : c.hy;
  c.turnCurv = (arc ? arc[2] : 0) - (c.steer || 0); c.bending = !!arc; // (how the front wheels are turned: wheelSteer)
  c.laneStep = trafficStep; // (fresh: queuePoint may use its lane point)
  c.ex = worldCoord(c.x + hy * c.off + (arc ? arc[0] : 0)); c.ey = worldCoord(c.y - hx * c.off + (arc ? arc[1] : 0));
  c.laneYaw = Math.atan2(hy, hx) - (c.psi || 0);
}
// the corner it's coming up to, or in: how fast it can take it, and how far off that is. null if it's going straight on
function turnPace(c) {
  const grip = TURN_GRIP * TURN_CURVE.tight * (vehicleStats(c).grip || 1) * (code(c) ? 2.2 : c.rush ? 1.5 : 1) * (1 + .3 * (driverOf(c).hurry - .5)) * roadMood.pace;
  if (c.turned && c.turned.nx === c.hx && c.turned.ny === c.hy) return [Math.sqrt(grip * c.turned.r), 0];
  const side = c.nh ? turnSide(c.hx, c.hy, c.nh[0], c.nh[1]) : 0; if (!side) return null;
  const r = turnReach(side); return [Math.sqrt(grip * r), Math.max(0, c.left - r * .8)];
}
function taxiLaneTarget(c, line) {
  const along = o => rel(o.ex - c.x) * c.hx + rel(o.ey - c.y) * c.hy;
  if (c.pass && (c.pass.hx !== c.hx || c.pass.hy !== c.hy || !cars.includes(c.pass.car) || along(c.pass.car) < -3.2 || !c.pass.car.parked && !c.pass.car.loose && c.pass.car.hx * c.hx + c.pass.car.hy * c.hy < 0.5)) c.pass = null; // (done, or it's turned off)
  if (!c.pass && c.left > 2 && ROAD[idx(Math.floor(c.x), Math.floor(c.y))] !== 3) {
    let obstacle = null, distance = 3.2;
    for (const o of c.near) {
      if (o === c || o.hidden || !(c.rush && !o.parked && !o.loose && !playerCar(o) && o.hx === c.hx && o.hy === c.hy && o.v < c.cruise * 1.6)) continue;
      const al = along(o), across = Math.abs(rel(o.ex - c.x) * c.hy - rel(o.ey - c.y) * c.hx);
      const mergeRoom = 3.2;
      if (across < 0.24 && al > 0.5 && al < distance && line > al + mergeRoom && c.left > al + mergeRoom) { obstacle = o; distance = al; }
    }
    if (obstacle) {
      const offset = -0.8;
      const ox = c.x + c.hy * offset, oy = c.y - c.hx * offset;
      const occupied = cars.some(o => {
        if (o === c || o === obstacle) return false;
        const rx = rel(o.ex - ox), ry = rel(o.ey - oy), al = rx * c.hx + ry * c.hy;
        const closing = c.cruise * (c.rush ? 1.8 : 1) - (o.hx * c.hx + o.hy * c.hy) * o.v;
        return Math.abs(rx * c.hy - ry * c.hx) < 0.3 && al > -1 && al < Math.max(6, closing * 4);
      });
      if (!occupied) c.pass = { car: obstacle, offset, hx: c.hx, hy: c.hy };
    }
  }
  if (!c.pass) return 0;
  // Ease out over 22m, hold beside the obstacle, and merge only after the rear bumper clears it.
  const al = along(c.pass.car);
  let u = 1;
  if (al > 1) u = (3.2 - al) / 2.2;
  else if (al < -1) u = (al + 3.2) / 2.2;
  u = clamp(u, 0, 1);
  return c.pass.offset * u * u * (3 - 2 * u);
}
// a random lane position on an existing street segment: anywhere, or (near) in the blocks within `near` cells of (x, y).
// Near somewhere with no streets round it (out over the bay, at the airport) there may be none: then null
function randomLane(near = 0, x = 0, y = 0) {
  for (let k = 0; !near || k < 64; k++) {
    const bx = near ? worldBlock(Math.floor((x + (Math.random() * 2 - 1) * near) / 8)) : Math.random() * NB | 0;
    const by = near ? worldBlock(Math.floor((y + (Math.random() * 2 - 1) * near) / 8)) : Math.random() * NB | 0;
    const vert = Math.random() < 0.5, dir = pick([-1, 1]);
    if (!(vert ? vseg(bx, by) : hseg(bx, by))) continue;
    const along = (vert ? by : bx) * 8 + 2.5 + Math.random() * 4.5, lane = (vert ? bx : by) * 8 + 1 + (vert ? 0.4 : -0.4) * dir;
    return { x: vert ? lane : along, y: vert ? along : lane, hx: vert ? 0 : dir, hy: vert ? dir : 0 };
  }
  return null;
}
const cars = [];
while (cars.length < 420) {
  const p = randomLane();
  if (cars.some(o => Math.hypot(rel(o.x - p.x), rel(o.y - p.y)) < 1)) continue;
  addCar({ ...p, body: pick(BODIES) });
}

// where a car stands in the queue: its lane point while it's partway round a junction's arc (and was stepped along
// its lane this frame or last), else where it is. Traffic queues behind traffic on these (see carGap)
let trafficStep = 0;
const queuePoint = o => o.bending && o.laneStep >= trafficStep - 1 ? [worldCoord(o.x + o.hy * o.off), worldCoord(o.y - o.hx * o.off)] : [o.ex, o.ey];
function laneAhead(c, x, y, band) {
  const [qx, qy] = queuePoint(c), rx = rel(x - qx), ry = rel(y - qy), al = rx * c.hx + ry * c.hy;
  return al > 0 && al < 2 && Math.abs(rx * c.hy - ry * c.hx) < band ? al : Infinity;
}
// distance ahead of car c to point (x,y) if it's inside c's path (half-width `band`), else Infinity
function ahead(c, x, y, band) {
  const rx = rel(x - c.ex), ry = rel(y - c.ey), al = rx * c.hx + ry * c.hy;
  return al > 0 && al < 2 && Math.abs(rx * c.hy - ry * c.hx) < band ? al : Infinity;
}

// spatial buckets of 2x2 cells, so each car only checks what's around it (ahead() never looks past 2 cells)
let GN = N / 2, carGrid = Array.from({ length: GN * GN }, () => []), pplGrid = Array.from({ length: GN * GN }, () => []);
const bucketOf = (x, y) => worldReady && !inWorldGrid(x,y) ? GN * GN : Math.floor(worldCoord(y) / 2) * GN + Math.floor(worldCoord(x) / 2);
function fillGrid(grid, items, xk, yk) { // empties only the buckets it filled last time
  const used = grid.used || (grid.used = []);
  for (const k of used) grid[k].length = 0;
  used.length = 0;
  for (const o of items) { const k = bucketOf(o[xk], o[yk]); if (!grid[k].length) used.push(k); grid[k].push(o); }
}
function nearby(grid, x, y, out) { // everything in the 3x3 buckets round (x, y)
  out.length = 0;
  const gx = Math.floor(worldCoord(x) / 2), gy = Math.floor(worldCoord(y) / 2);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    if (worldReady && (gx+i<0 || gy+j<0 || gx+i>=GN || gy+j>=GN)) continue;
    for (const o of grid[((gy + j) & (GN - 1)) * GN + ((gx + i) & (GN - 1))]) out.push(o);
  }
  return out;
}
const nearPeople = [];
// only the neighbourhood round you is simulated; everything further away waits, unseen, where it is
const simR = () => viewFar() + 16, simulated = (x, y, r = simR()) => Math.abs(rel(x - px)) < r && Math.abs(rel(y - py)) < r;

// ---- emergency vehicles: now and then an ambulance, fire engine or police car is called out to somewhere in the
// neighbourhood round you. It leaves from the nearest station or hospital of its kind (or, if there's none near,
// comes in from a few blocks off), lights and siren going, ignoring red lights; cars ahead of it pull over and cross
// traffic waits. At the scene it pulls in to the kerb, lights still turning, for a while; then it drives back to
// base like any other car and parks out front again.
// state: 'out' (on a call) -> 'scene' -> 'back'. ev marks the vehicle; code(c) = running lights and siren.
const EV_BODY = { amb: WHITE, fire: RED, police: BLUE };
const code = c => c.ev && c.mine ? !!(c.player && c.siren) : !c.returning && c.state !== 'back' && (c.state === 'out' || !!c.pursuit); // (one you've taken: when you put the siren on, emergency-theft.js)
const lightsOn_ = c => !c.returning && c.state !== 'back' && (code(c) || c.state === 'scene');
const BASE_R = 50; // a station further away than this (500m) doesn't send the call; one comes in from off-screen
let evTimer = 45;
const nearestBase = (kind, free) => SERVICES.filter(b => b.kind === kind && (!free || !b.out || bayReady(b)))
  .reduce((best, b) => { const d = Math.hypot(rel(b.x - px), rel(b.y - py)); return d < best[1] ? [b, d] : best; }, [null, Infinity]);
function spawnEmergency(kind = pick(['amb', 'amb', 'fire', 'police']), at = null, fireIncident = null) {
  let scene = at; // somewhere on a street a few blocks from you, so you'll see it go by or pull up (or where it's needed)
  for (let tries = 0; tries < 200 && !scene; tries++) {
    const p = randomLane(12, px, py);
    if (!p) return null; // (no streets near: nothing to see go by)
    const d = Math.hypot(rel(p.x - px), rel(p.y - py));
    if (d > 3 && d < 10) scene = [p.x, p.y];
  }
  if (!scene) return null;
  if(kind==='fire'&&typeof createCityFire==='function'){
    fireIncident=fireIncident||createCityFire(scene);if(!fireIncident)return null;
    // Doorway coordinates describe the fire, not a drivable street segment.
    const lane=laneNear(fireIncident.x,fireIncident.y);scene=[lane.x,lane.y];
  }
  const [base, bd] = nearestBase(kind, true), props = { kind, body: EV_BODY[kind], ev: true, state: 'out', cruise: 2.1, dest: scene, born: T, fireIncident };
  if (base && bd < BASE_R) { // out of the station, westbound from the kerb
    bayTake(base);
    return addCar({ ...props, x: base.x, y: base.lane, hx: -1, hy: 0, base });
  }
  for (let tries = 0; tries < 200; tries++) { // no station near: it comes in from a few blocks away
    const p = randomLane(32, px, py);
    if (!p) return null;
    const d = Math.hypot(rel(p.x - px), rel(p.y - py));
    if (d < 16 || d > 30 || cars.some(o => Math.hypot(rel(o.x - p.x), rel(o.y - p.y)) < 1.2)) continue;
    return addCar({ ...props, ...p, base: nearestBase(kind, false)[0] });
  }
  return null;
}
// the call's progress: at the scene, waiting there, heading home, home
function evArrive(c) {
  if (c.state === 'out') { c.state = 'scene'; c.until = T + 20 + Math.random() * 25; c.dest = null; return; }
  if (c.state === 'back') c.home = true; // (taken off the road in stepEmergency, not mid-loop)
}
function endCall(c) { // parked at its station again (or just gone, if it came from off-screen)
  const k = cars.indexOf(c);
  if (k >= 0) cars.splice(k, 1);
  if (c.base) c.base.out = false;
}
function stepEmergency(dt) {
  for (const c of cars.slice()) {
    if (!c.ev || c.remote || c.mine || c.bay || c.pursuit || c.returning || c.waitingCrew) continue; // crime.js owns the crew and return trip during a pursuit; a stolen one is yours
    if (c.home) { endCall(c); continue; }
    const far = Math.hypot(rel(c.x - px), rel(c.y - py));
    if (c.state === 'scene' && T > c.until && !fireActive(c.fireIncident)) { c.state = 'back'; c.cruise = 1.3; c.dest = c.base ? [c.base.x, c.base.lane] : null; c.born = T; }
    // out of the neighbourhood that's simulated, it can't get anywhere (the traffic there is frozen): it's home
    if (far > simR() * 0.8 && (c.state === 'back' || T - c.born > 90)) endCall(c);
    else if (c.state === 'back' && !c.base && far > goneAt(30)) endCall(c);
  }
  if ((typeof netEmergencyAuthority!=='function'||netEmergencyAuthority()) && !cars.some(c => c.ev && c.state === 'out') && cars.filter(c => c.ev && !c.mine && !c.bay).length < 3 && (evTimer -= dt) < 0) {
    spawnEmergency(); evTimer = 60 + Math.random() * 90;
  }
}

// on foot, every car is solid, and so are the emergency vehicles waiting outside their stations: walk round them. (One
// that drives into you: car-hits-you.js. From inside one's outline any way out of it is open)
function parkedCarAt(x, y, pad) {
  const inCar = (cx, cy, hx, hy, c) => {
    const [hl, hw] = vehicleDims(c), at = (qx, qy) => Math.min(hl + pad - Math.abs(qx * hx + qy * hy), hw + pad - Math.abs(-qx * hy + qy * hx)), deep = at(rel(x - cx), rel(y - cy));
    return deep > 0 && deep > Math.max(0, at(rel(px - cx), rel(py - cy))) - 1e-9;
  };
  for (const c of cars) if (!c.player && !c.remote && !c.hidden && !c.flying && Math.abs(rel(c.ex - x)) < 0.6 && Math.abs(rel(c.ey - y)) < 0.6 && inCar(c.ex, c.ey, c.hx, c.hy, c)) return true;
  for (const b of SERVICES) if (!b.out && Math.abs(rel(b.x - x)) < 0.6 && Math.abs(rel(b.y - y)) < 0.6 && inCar(b.x, b.y, -1, 0, b)) return true;
  return false;
}

// a ring of cars all stopped, each waiting on the next (three or four turning across each other in a junction): the one
// with the lowest id in it goes. (Two waiting on each other: stepTraffic's `stuck`)
function trafficRing(c) {
  let low = c.id, o = c.blk;
  for (let k = 0; k < 8 && o; k++, o = o.blk) { if (o === c) return low === c.id; if (o.parked || playerCar(o) || !(o.v < 0.05)) return false; low = Math.min(low, o.id); }
  return false;
}
// somebody's sat just the other side of the junction at (nx, ny), where c is going: it waits at the line, not in the middle
// (not a parked car or a wreck: that never moves off, and traffic goes round it)
function junctionFull(c, nx, ny) {
  const [hx, hy] = c.nh, x = nx + 1 + hx * 1.4 + hy * 0.4, y = ny + 1 + hy * 1.4 - hx * 0.4; // (its lane, on the way out)
  for (const o of nearby(carGrid, x, y, junctionCars)) if (o !== c && !o.parked && o.v < 0.1 && Math.abs(rel(o.ex - x)) < 0.5 && Math.abs(rel(o.ey - y)) < 0.5) return true;
  return false;
}
const junctionCars = [];
// ---- you, coming up fast behind a car in its lane, or leaning on the horn, or on its side of the road and heading
// straight at it: most drivers get over to the kerb and let you by (some haven't looked in the mirror)
const YIELD = { fast: 0.5, back: 5, horn: 3, front: 6, band: 0.34, hold: 1.1, nerve: 0.85 }; // (fast: how much quicker than them, cells a second)
function yieldsToYou(c) {
  if (mode !== 'drive' || !me || c === me || c.patrol || c.ev || c.pursuit || c.rush || c.hail) return false;
  const v = Math.abs(me.v || 0), an = me.travelA ?? Math.atan2(me.hy, me.hx), ux = Math.cos(an), uy = Math.sin(an);
  const rx = rel(c.x - me.x), ry = rel(c.y - me.y), al = rx * ux + ry * uy, dot = ux * c.hx + uy * c.hy;
  if (al < -0.5 || Math.abs(dot) < 0.92) return false;
  if (Math.abs(rx * c.hy - ry * c.hx) > YIELD.band) return false; // (not in its lane)
  if (dot < 0) return v > 0.6 && al < YIELD.front;
  return v - c.v > YIELD.fast && v > 1.2 && al < YIELD.back && hash(c.id, 7, 2101) < YIELD.nerve || !!me.horn && al < YIELD.horn;
}
// turning round when there's no way by (a lane blocked right across): how long it waits first (s), the circle it
// turns on (cells), how fast it goes round and backs up, the clear road it wants ahead to swing round in, and how far
// it will back up at most; hold: backed up, how long it waits for a gap to turn in before it gives that up
const UTURN = { wait: 4, r: 0.4, speed: 0.35, back: 0.3, room: 0.75, backMax: 1, hold: 9 };
// the half circle from its lane over into the oncoming one, now heading back: where it is at angle th, and which way
// it points
function uturnPose(u, th) {
  const R = u.r, ux = -u.hy, uy = u.hx, cx = u.x + ux * R, cy = u.y + uy * R; // (u: toward the oncoming lane)
  return [worldCoord(cx - ux * R * Math.cos(th) + u.hx * R * Math.sin(th)), worldCoord(cy - uy * R * Math.cos(th) + u.hy * R * Math.sin(th)),
    ux * Math.sin(th) + u.hx * Math.cos(th), uy * Math.sin(th) + u.hy * Math.cos(th)];
}
// starting from wherever it is across its lane (pulled partway out round something, say), the half circle that ends on
// the oncoming lane's line
const uturnFrom = c => ({ x: c.x + c.hy * c.off, y: c.y - c.hx * c.off, hx: c.hx, hy: c.hy, r: Math.max(UTURN.r * 0.6, UTURN.r + c.off / 2), lx: c.x - c.hy * 0.8, ly: c.y + c.hx * 0.8, th: 0 });
// room to turn round here: not in or by a junction, nothing in the way all round the half circle, nothing coming
function uturnClear(c, line) {
  const along = c.hx ? c.x : c.y, m = mod(along, 8);
  if (line < 1 || (c.hx + c.hy > 0 ? m - 2 : 8 - m) < 1) return false; // (a junction just ahead, or just behind)
  const u = uturnFrom(c);
  for (let th = 0; th <= Math.PI + 1e-6; th += Math.PI / 8) {
    const [x, y, hx, hy] = uturnPose(u, th);
    if (ROAD[idx(Math.floor(x), Math.floor(y))] === 3 || isWater(x, y) || !carBodyClear(x, y, hx, hy)) return false;
    if (cars.some(o => o !== c && !o.hidden && near(o.ex, o.ey, x, y) < 1 && carContact(c, o, x, y, hx, hy))) return false;
  }
  return !cars.some(o => o !== c && !o.parked && o.v > 0.05 && o.hx === -c.hx && o.hy === -c.hy && (([qx, qy]) => {
    const rx = rel(qx - c.x), ry = rel(qy - c.y), al = rx * c.hx + ry * c.hy, side = rx * c.hy - ry * c.hx;
    return side < -0.4 && side > -1.3 && al > -0.8 && al < 3.5;
  })(queuePoint(o)));
}
function stepUturn(c, dt) {
  const u = c.uturn, th = Math.min(Math.PI, u.th + UTURN.speed / u.r * dt), [x, y, hx, hy] = uturnPose(u, th);
  if (c.near.some(o => o !== c && !o.hidden && carContact(c, o, x, y, hx, hy))) { c.v = 0; c.brake = true; return; } // (somebody's come into it: wait)
  u.th = th; c.v = UTURN.speed; c.brake = false; c.ex = x; c.ey = y; c.laneYaw = Math.atan2(hy, hx) - (c.psi || 0) * clamp(1 - th, 0, 1); c.turnCurv = 1 / u.r; // (its nose already turned a bit, pulling out: from there)
  c.sigSide = 1; c.sigUntil = T + SIGNAL_HOLD;
  if (th >= Math.PI) { c.x = worldCoord(u.lx); c.y = worldCoord(u.ly); c.hx = -u.hx; c.hy = -u.hy; c.off = c.psi = c.steer = 0; c.uturn = null; c.turned = null; c.pass = null; plan(c); laneSpot(c); }
}
// backing up along its lane, if nothing's behind and it isn't backing into a junction
function stepBacking(c, dt) {
  const d = Math.min(UTURN.back * dt, c.backing), [chl] = carFootprint(c), nx = worldCoord(c.x - c.hx * d), ny = worldCoord(c.y - c.hy * d);
  const rx = nx - c.hx * (chl + 0.05), ry = ny - c.hy * (chl + 0.05);
  const behind = c.near.some(o => o !== c && !o.hidden && carContact(c, o, worldCoord(nx + c.hy * c.off), worldCoord(ny - c.hx * c.off)));
  if (behind || !c.faceBack && ROAD[idx(Math.floor(rx), Math.floor(ry))] === 3) { c.backing = 0; c.v = 0; c.faceBack = false; return; } // (into a junction only to let somebody by: `faceOff`)
  c.off -= Math.sin(c.psi || 0) * d; c.psi = (c.psi || 0) * Math.exp(-2 * d); c.steer = 0;
  c.x = nx; c.y = ny; c.left += d; c.backing -= d; c.v = c.backing > 0 ? -UTURN.back : 0; laneSpot(c);
  if (c.backing <= 0) c.faceBack = false;
  if (c.backing <= 0 && !c.backRoom) c.turnWait = T + UTURN.hold; // (backed up: it turns round now, or as soon as there's a gap)
}
// getting round things in the lane: how long one's sat still before it counts (s), how near a junction it must be
// before it's a queue instead (cells past it), how far out a car is before it's over the middle of the road, and the
// extra room left behind you so there's space to pull out round you; kerb: the furthest in it'll go before it's on the
// pavement; back: stopped too close to swing out, how long before it backs up for room
const BLOCKED = { wait: 1.5, junction: 1.2, centre: 0.5, gap: 0.25, kerb: 0.23, back: 0.8 };
let walkStill = 0, walkAt = null;
// how it goes round them: seen this far off, it drifts across over this stretch (cells from its bumper), as a driver
// does, instead of driving up to it and braking. (pace: how fast it goes by with little room to spare)
const SWERVE = { look: 3.4, from: 2.5, next: 1.5, pace: 1.05 };
const swerveNear = [];
function stepTraffic(dt, t, everywhere = false) {
  const walkers = typeof sharedStreet === 'object' ? sharedStreet.walkers : []; // (the other players on foot: net-street.js)
  trafficStep++;
  // how long you, and anybody's car, have been sat still (traffic goes round, after a moment: BLOCKED)
  walkStill = mode === 'walk' && walkAt && Math.hypot(rel(px - walkAt[0]), rel(py - walkAt[1])) < 0.02 ? walkStill + dt : 0;
  if (!walkStill) walkAt = [px, py];
  for (const o of cars) if (playerCar(o)) o.stillT = Math.abs(o.v || 0) < 0.05 ? (o.stillT || 0) + dt : 0;
  if (typeof stepPedDodge === 'function') stepPedDodge(dt); // (somebody in the way of a car diving aside: ped-dodge.js)
  if (typeof stepTrafficSlips === 'function') stepTrafficSlips(dt); // (a car on black ice or oil losing it: traffic-slips.js)
  stepPeople(dt, t, everywhere);
  const street_ = mode !== 'room' ? [px, py] : room?.ret || room?.lobby?.ret; // (indoors px and py are the room's own: from the door, then, or a car left outside a shop is miles off)
  for (let k = cars.length - 1; k >= 0; k--) { // left behind: back into the traffic, mended; a wreck's towed away
    const c = cars[k], d = street_ ? Math.hypot(rel(c.x - street_[0]), rel(c.y - street_[1])) : 0;
    if(c.bay||c.emergencyShift||c.incidentGhost||c.incidentCrew||fireActive(c.fireIncident))continue;
    if (c.ev && c.mine && !c.player && c.parked && d > goneAt(45)) { returnStolenEv(c, k); continue; } // (a stolen ambulance, fire engine or police car: home to its station)
    if (c.stranded != null && c.parked && !c.loose && !playerCar(c) && T - c.stranded > 3 && !c.wrecked && c.fireT == null && !c.bail && (c.dmg || 0) < DMG_BAD) {
      c.stranded = null; c.parked = false; c.merging = rejoinLane(c); continue; // (knocked out of its lane: drives back into it)
    }
    if (c.towCall || c.towed) continue; // (a tow call, or on the hook: tow-job.js)
    if (c.owned || playerCar(c) || !c.parked) continue; // (another player's car is theirs to keep or lose: net.js)
    if ((c.wrecked || c.fireT != null) && d > goneAt(30)) cars.splice(k, 1);
    else if (d > goneAt(45) && c.fireT == null) { c.parked = c.mine = false; c.v = 0; repairCar(c); toLane(c); }
  }
  stepStationBays(); // (the vehicles parked outside the stations: station-bays.js)
  stepEmergency(dt);
  stepRoadMood(); // (the weather, on everybody's driving: drivers.js)
  fillGrid(carGrid, cars, 'ex', 'ey'); fillGrid(pplGrid, people, 'x', 'y');
  // a car crossing our path sideways is long (0.45), one in line with us is narrow (0.2). Around an emergency vehicle
  // (which runs off-centre) the band is wider: it waits for the car in front to get properly out of the way, and
  // cars coming up behind it see it even though it isn't square in their lane
  const cross = (c, o) => Math.abs(c.hx * o.hy - c.hy * o.hx);
  // (one that's partway out round something, or turning round, is in front across the whole lane: no creeping up beside it)
  const band = (c, o) => code(c) || code(o) || (o.state === 'scene' || o.state === 'back' && o.off > 0.1) && !c.goingRound || o.uturn || o.goingRound && o.hx === c.hx && o.hy === c.hy ? 0.3 : c.kind === 'taxi' && (c.pass || c.off < -0.07) ? 0.26 : o.hx === c.hx && o.hy === c.hy ? (o.off > 0.15 || o.parked || o.loose ? carFootprint(c)[1] + carFootprint(o)[1] + 0.02 : 0.3) : 0.12; // (the same way as us: as wide as the pair of us, or one a bit off the middle of the lane drives up beside the next)
  // (cars queue on their lane points: a car partway round a junction's arc keeps its place in the lanes' logic, so the
  // arcs can't box a junction in; what's drawn, and what you and the people round it bump into, is on the arc)
  const carGap = (c, o) => laneAhead(c, ...queuePoint(o), band(c, o) + 0.25 * cross(c, o)) - (Math.max(0.55, carFootprint(c)[0] + carFootprint(o)[0] + 0.03) - 0.13 * cross(c, o)); // (a van or a pickup needs more than a car)
  const evs = cars.filter(code), live = c => !(c.street && !c.street.mine) && !playerCar(c) && !c.parked && !c.racer && (everywhere || c.ev || c.pursuit || c.returning&&typeof netPoliceObserved==='function'&&netPoliceObserved(c) || simulated(c.x, c.y));
  for (const c of cars) {
    c.blk = null; let best = Infinity;
    const on = live(c); if (c.asleep = !on && !playerCar(c) && !c.remote && !c.racer && !c.street) continue; // (too far off to be worth driving: sat where it is, whatever speed it was doing)
    if (!on) continue;
    for (const o of nearby(carGrid, c.ex, c.ey, c.near || (c.near = []))) if (o !== c) { const g = carGap(c, o); if (g < best) { best = g; c.blk = o; } }
  }
  for (const c of cars) if (c.loose && !playerCar(c) && !c.remote) stepLooseCar(c, dt);
  for (const c of cars) {
    if (c.loose || !live(c)) continue; // driven by you, knocked loose (stepLooseCar), or too far away to matter
    if (c.waitingCrew) { c.v = 0; c.brake = true; c.ex = c.x; c.ey = c.y; continue; }
    if (c.pit) { stepPit(c, dt); continue; } // (at a gas station: gas.js)
    if (c.pursuit && c.dest && (c.pursuitDrive || Math.hypot(rel(c.dest[0] - c.x), rel(c.dest[1] - c.y)) < 18)) { stepPursuitCar(c, dt); continue; }
    if (c.merging) {
      const l = c.merging;
      const canMerge = near(l.x, l.y, c.x, c.y) < 0.08 && carBodyClear(l.x, l.y, l.hx, l.hy)
        && !c.near.some(o => o !== c && carContact(c, o, l.x, l.y, l.hx, l.hy));
      if (!canMerge) {
        let goal = [l.x, l.y];
        const direct = cruiserLineClear(c, l.x, l.y);
        if (!direct) {
          if ((c.routeT = (c.routeT || 0) - dt) <= 0) { c.routeT = 0.6; c.route = pursuitRoute(c, l.x, l.y); }
          goal = c.route?.[0];
          if (goal && c.route.length > 1 && Math.hypot(rel(goal[0] - c.x), rel(goal[1] - c.y)) < 0.18) { c.route.shift(); goal = c.route[0]; }
        }
        if (goal) steerCruiser(c, goal[0], goal[1], 1.2, dt, direct || c.route.length <= 1, !direct && c.route[1]); else c.v = 0;
        continue;
      }
      const dx = rel(c.x - l.x), dy = rel(c.y - l.y), al = dx * l.hx + dy * l.hy; // (from right where it is, pointing the way it's pointing)
      const nose = mod(Math.atan2(l.hy, l.hx) - Math.atan2(c.hy, c.hx) + Math.PI, TAU) - Math.PI; c.psi = Math.abs(nose) <= STEER.nose + 0.3 ? nose : 0; c.steer = 0; c.off = dx * l.hy - dy * l.hx; // (hemmed in and facing right the wrong way: just put straight)
      c.x = worldCoord(l.x + al * l.hx); c.y = worldCoord(l.y + al * l.hy); c.hx = l.hx; c.hy = l.hy; c.merging = null; c.travelA = null; plan(c); laneSpot(c);
    }
    if (c.uturn) { stepUturn(c, dt); continue; }
    if (c.backing > 0) { stepBacking(c, dt); continue; }
    let room_ = Infinity; drivePedalsReset(); // (room_: how far till it has to be stopped. Somebody moving in front, a corner, a limit: drivers.js)
    const taxi = c.kind === 'taxi';
    // both stopped, each waiting on the other: lower id goes
    const ring = c.v < 0.05 && !!c.blk && trafficRing(c), stuck = o => c.blk === o && !faceOff(c, o) && (ring || o.blk === c && c.v < 0.05 && o.v < 0.05 && c.id < o.id);
    // (sat there letting us by, and there's room: by it goes)
    const letsUs = o => o.giveWay?.includes(c) && o.v < 0.05 && !o.parked && bodyRoom(c, o, -0.03) === Infinity;
    c.giveWay = null;
    for (const o of c.near) if (o !== c && !stuck(o) && !letsUs(o)) { const g = carGap(c, o); if (g === Infinity) continue; if (c.pursuit) room_ = Math.min(room_, g); else if (c.rounding && (o.parked || o.loose || doubleParked(o) || playerCar(o) || c.pass?.car === o)) continue; else if (c.pass?.car === o || !taxi && !code(c) && (o.parked || o.loose || doubleParked(o))) driveRound(g); else if (o.hx * c.hx + o.hy * c.hy > .9 && !o.loose && !o.parked) driveBehind(c, g, speedOf(o)); else room_ = Math.min(room_, g); }
    // (and stopping for you, in your car or on foot, room left to pull out round you)
    if (mode === 'walk' && !(c.rounding && walkStill > BLOCKED.wait)) room_ = Math.min(room_, ahead(c, px, py, 0.2) - 0.4 - BLOCKED.gap);
    for (const w of walkers) if (!(c.rounding && w.still > BLOCKED.wait)) room_ = Math.min(room_, ahead(c, w.x, w.y, 0.2) - 0.4 - BLOCKED.gap); // (and for the other players on foot: net-street.js)
    for (const o of c.near) if (playerCar(o) && o !== c && !(c.rounding && (o.stillT || 0) > BLOCKED.wait)) { const g = laneAhead(c, o.ex, o.ey, 0.2) - 0.55 - BLOCKED.gap; if (c.pursuit) room_ = Math.min(room_, g); else if (g < Infinity) driveBehind(c, g, o.v * Math.cos((o.travelA ?? Math.atan2(o.hy, o.hx)) - Math.atan2(c.hy, c.hx))); }
    // somebody coming the other way out over the middle, getting round something on their side: wait for them
    for (const o of c.near) if (o !== c && o.roundBlock && o.off < -BLOCKED.centre && o.hx === -c.hx && o.hy === -c.hy) room_ = Math.min(room_, ahead(c, o.ex, o.ey, 0.3) - 0.6);
    { const g = oncomingOut(c); if (g < Infinity) driveStop(c, g); }
    if (!c.pursuit) { const g = standingAcross(c); if (g < Infinity) driveStop(c, g); }
    for (const m of nearby(pplGrid, c.ex, c.ey, nearPeople)) if (!m.hidden) { room_ = Math.min(room_, ahead(c, m.x, m.y, 0.12) - 0.35); driveForPeople(c, m); }
    driveLookOn(c); // (further along, and round the corner)
    if (c.pursuit) { // dispatch and pursuit do not queue behind ordinary traffic or pedestrians: they drive round it, not through it
      if (c.dest && room_ < 0.5) { c.pursuitDrive = true; continue; }
      room_ = Infinity; drivePedalsReset();
    }

    const vert = c.hx === 0, along = vert ? c.y : c.x, dir = c.hx + c.hy;
    const line = worldCoord(((dir > 0 ? c.B : c.B + 2) - along) * dir);
    const nx = vert ? c.x - mod(c.x, 8) : c.B, ny = vert ? c.B : c.y - mod(c.y, 8); // the next intersection
    if (line > 0.1 && line < DRIVER.sight && !code(c) && !c.rush) { // (past the line already: on through, whatever the light does)
      const s = light(nx, ny, vert, t);
      // an emergency vehicle about to cross in front: hold back as if the light were red
      const siren = evs.some(e => e.nodeX === nx && e.nodeY === ny && (e.hx === 0) !== vert);
      if (siren || s !== 'G' && !lightTooLate(c, s, line - 0.25)) room_ = Math.min(room_, line - 0.25);
      else if (line < 2.5 && junctionFull(c, nx, ny)) {
        room_ = Math.min(room_, line - 0.25); c.fullT = (c.fullT || 0) + (c.v < .05 ? dt : 0);
        if (c.fullT > 2.5) { c.fullT = 0; anotherWay(c, nx, ny); }
      } else if (s === 'G') c.fullT = 0;
    }
    straightOver(c, line);
    if (c.gas) driveCap(.7); // (slowing to turn in for gas)
    if (code(c)) { c.nodeX = nx; c.nodeY = ny; }
    // don't turn into a lane if a car is sitting right where we'd land
    // (waiting to turn, it waits square to its lane, short of the arc: started round it, it'd be poking into the very
    // lane it's waiting on. Once on the arc, it stops where it is)
    const side_ = turnSide(c.hx, c.hy, c.nh[0], c.nh[1]), turnR = side_ > 0 ? CROSSING.wait + crossLong(c) : turnReach(side_); // (one turning across the traffic waits with its nose short of the lane they come out by)
    const holdTurn = () => c.left < turnR ? 0 : c.left - turnR - 0.02;
    // (and short of the junction, it waits at the line, not just over it)
    if (!c.pursuit && c.left < turnR + 0.6 && (c.nh[0] !== c.hx || c.nh[1] !== c.hy)) {
      const lx = c.x + c.hx * c.left + c.nh[0] * 0.3, ly = c.y + c.hy * c.left + c.nh[1] * 0.3;
      if (c.near.some(o => o !== c && (([ox, oy]) => Math.hypot(rel(ox - lx), rel(oy - ly)))(queuePoint(o)) < 0.45)) room_ = Math.min(room_, line > 0.05 && line < c.left && !code(c) ? line - 0.25 : holdTurn());
    }
    // left turn: yield to oncoming traffic that's moving and near
    if (side_ <= 0) { if (!c.turned) c.crossing = null; }
    else if (!c.pursuit && c.left < 2.6 && c.left > CROSSING.go + crossLong(c)) { // (once it's going, it goes)
      if (oncomingSoon(c) || crossingFirst(c)) { room_ = Math.min(room_, holdTurn()); c.crossing = null; }
      else if (c.left < CROSSING.wait + crossLong(c) + 0.15) c.crossing = [c.hx, c.hy, nx, ny];
    }
    if (!c.pursuit && !code(c) && line > 0 && line < 2.5 && line < c.left && c.v * c.v < 2 * 2.6 * (line + 0.1) && crossedBy(c)) room_ = Math.min(room_, line - 0.25); // (stopped at the lights it's 0.25 short: a green isn't a go till they're through)
    // a siren coming up behind in our lane: pull over to the right and stop until it's gone by
    const behind = e => { // e is in our lane, up to 5 cells back
      const rx = rel(c.x - e.x), ry = rel(c.y - e.y), al = rx * c.hx + ry * c.hy;
      return e.hx === c.hx && e.hy === c.hy && Math.abs(rx * c.hy - ry * c.hx) < 0.3 && al > 0 && al < 5;
    };
    // pull in only where the kerb is free: not mid-junction, and not on top of a car that's already pulled in there
    const kerbTaken = c.off < 0.1 && c.near.some(o => o !== c && o.off > 0.1 && o.hx === c.hx && o.hy === c.hy &&
      Math.abs(rel(o.x - c.x) * c.hx + rel(o.y - c.y) * c.hy) < 0.55 && Math.abs(rel(o.x - c.x) * c.hy - rel(o.y - c.y) * c.hx) < 0.3);
    const pull = !code(c) && c.state !== 'scene' && c.left > 1 && line > 1 && ROAD[idx(Math.floor(c.x), Math.floor(c.y))] !== 3 && !kerbTaken && evs.some(behind);
    if (!code(c) && c.state !== 'scene' && !kerbTaken && c.left > 0.6 && line > 0.5 && yieldsToYou(c)) c.yieldT = T + YIELD.hold;
    const yields = !pull && c.yieldT > T && ROAD[idx(Math.floor(c.x), Math.floor(c.y))] !== 3;
    // a parked car sitting in our lane (you leave yours wherever you get out; a wreck stops wherever it ends up, often
    // across the lane at an angle): swing out far enough to clear it as it sits, or in toward the kerb if that's
    // nearer, then back in; one that leaves no way past, wait behind it. Not alongside it till we're out far enough.
    // Likewise round anything else sat in the lane going nowhere: a car knocked loose, yours (or another player's)
    // stopped a couple of seconds, you on foot standing in the road. Not yours sat at a red light (that's a queue), and
    // not out into the oncoming lane while something's coming.
    // (which side: out toward the middle of the road, as you'd pass anything; in by the kerb only if that's hardly a move)
    let passOff = 0, passWait = Infinity, gapAhead = Infinity, rounding = false, queued = 0;
    if (!code(c) && !(taxi && (c.hail || c.stopT > T))) {
      const [chl, chw] = carFootprint(c), needs = [], round = []; // (needs: what's in its way; round: all there is about, to steer clear of)
      const inTheWay = o => o !== c && !o.hidden && (o.parked || o.loose || doubleParked(o) || playerCar(o) && (o.stillT || 0) > BLOCKED.wait);
      const over = o => taxi && c.pass?.car === o; // (one a cab in a hurry is overtaking: taxiLaneTarget)
      const seen = c.near.filter(o => inTheWay(o) || over(o));
      if (c.v > 0.3) for (const o of nearby(carGrid, c.ex + c.hx * 2.6, c.ey + c.hy * 2.6, swerveNear)) if (inTheWay(o) && !seen.includes(o)) seen.push(o);
      const blockers = seen.map(o => ({ x: o.ex, y: o.ey, hx: o.hx, hy: o.hy, fp: carFootprint(o), car: playerCar(o), over: over(o), pad: taxi ? 0.19 : 0.12 })); // (cabs swing wide)
      if (mode === 'walk' && walkStill > BLOCKED.wait) blockers.push({ x: px, y: py, hx: c.hx, hy: c.hy, fp: [0.06, 0.06], pad: 0.12 });
      for (const w of walkers) if (w.still > BLOCKED.wait) blockers.push({ x: w.x, y: w.y, hx: c.hx, hy: c.hy, fp: [0.06, 0.06], pad: 0.12 });
      for (const o of blockers) {
        const rx = rel(o.x - c.x), ry = rel(o.y - c.y), al = rx * c.hx + ry * c.hy, side = rx * c.hy - ry * c.hx; // (side: on c.off's scale, + toward the kerb)
        const [ol, ow] = o.fp, cs = o.hx * c.hx + o.hy * c.hy, sn = o.hx * c.hy - o.hy * c.hx, cos = Math.abs(cs), sin = Math.abs(sn);
        const across = ol * sin + ow * cos, length = ol * cos + ow * sin, clear = chw + across + o.pad;
        if (al > -(chl + length) && al < SWERVE.look + length && Math.abs(side) < 1.6) round.push({ al, side, clear, c: cs, s: sn, fp: o.fp });
        if (Math.abs(side - c.off) >= clear && Math.abs(side) >= clear || al < -(chl + length) || al > SWERVE.look + length) continue; // (not in the way)
        if (o.car && !c.rounding && c.off > -0.15 && line < al + length + BLOCKED.junction && light(nx, ny, vert, t) !== 'G') { queued = Math.min(queued || Infinity, Math.max(0.01, al)); continue; } // (sat at the lights: a queue. Not once it's on its way round, though: it carries on)
        const out = side - clear, inward = side + clear, outOk = out >= -0.95, inOk = inward <= BLOCKED.kerb, kerbSide = inOk && (!outOk || inward < -out && (inward < 0.12 || out < -BLOCKED.centre));
        needs.push({ al, side, length, c: cs, s: sn, fp: o.fp, outOk, inOk, off: o.over ? c.pass.offset : kerbSide ? Math.max(0, inward) : outOk ? Math.min(0, out) : 0 });
      }
      if (queued) needs.splice(0, Infinity, ...needs.filter(q => q.al < queued - 0.3)); // (queuing behind that one: what's beside it, or past it, can wait till they've moved)
      needs.sort((p, q) => p.al - q.al);
      if (needs.length) {
        const n = needs[0]; gapAhead = n.al - n.length - chl; passOff = n.off;
        for (const q of needs) if (q.al < n.al + SWERVE.next && Math.sign(q.off) === Math.sign(passOff) && Math.abs(q.off) > Math.abs(passOff)) passOff = q.off; // (another just past it: round the pair of them in one go, not in and out)
        // out past whatever's beside it too, if there's a gap on the far side of that
        let gap = true;
        if (passOff < 0) { for (const q of round.filter(q => q.al < n.al + SWERVE.next && q.al > n.al - SWERVE.next).sort((p, q) => q.side - p.side)) if (Math.abs(q.side - passOff) < q.clear - 0.001) passOff = q.side - q.clear;
          if (passOff < -0.95) { gap = false; passOff = 0; passWait = gapAhead - 0.06; } }
        // out over the middle of the road: only if nothing's coming the other way for as long as it takes to get by
        if (gap && passOff < -BLOCKED.centre && c.off > -BLOCKED.centre) {
          const span = n.al + n.length + chl + 0.6, time = span / Math.max(c.v, 0.4);
          if (cars.some(o => o !== c && !o.parked && o.hx === -c.hx && o.hy === -c.hy && (([qx, qy]) => {
            const rx = rel(qx - c.x), ry = rel(qy - c.y), al = rx * c.hx + ry * c.hy, side = rx * c.hy - ry * c.hx;
            return side < -0.4 && side > -1.3 && al > -0.6 && al < span + o.v * time + 0.6;
          })(queuePoint(o)))) { passOff = 0; passWait = Math.max(0, gapAhead - 0.06); }
        }
        if (!gap); else if (!n.outOk && !n.inOk) { passOff = 0; passWait = gapAhead - 0.06; } // (no way round: queue behind it)
        else if (passOff && gapAhead < SWERVE.from) { // swinging out: how far can it get, steering for there from here?
          const way = steerRound(c, passOff, round); rounding = way.free === Infinity; passOff = way.target;
          if (rounding) { driveCap(way.pace); c.noWay = false; c.roundOff = way.target; c.roundPace = way.pace; }
          else {
            passWait = way.free - 0.02;
            // too close to swing out: back up a bit first, if that would do it
            c.tightT = c.v < 0.05 ? (c.tightT || 0) + dt : 0;
            if (c.tightT > BLOCKED.back && !(T - c.backedT < 2.5)) {
              const back = [0.15, 0.3, 0.45, 0.6, 0.8].find(b => steerRound({ ...c, off: c.off - Math.sin(c.psi || 0) * b, psi: (c.psi || 0) * Math.exp(-2 * b), steer: 0, v: 0 }, passOff, round.map(q => ({ ...q, al: q.al + b }))).free === Infinity);
              c.tightT = 0; c.backedT = T; c.noWay = !back; if (back) { c.backing = back; c.backRoom = true; }
            }
          }
        }
      }
    }
    c.rounding = rounding;
    const passing = passOff !== 0 && gapAhead < SWERVE.from;
    if (passing && passOff < -0.15 && c.off > passOff + 0.1) { c.sigSide = 1; c.sigUntil = T + 0.4; } // (signalling as it pulls out)
    c.goingRound = passing;
    c.roundBlock = passing && passOff < -BLOCKED.centre; // (out over the middle getting round something: oncoming traffic waits)
    if (c.backing > 0) continue;
    // face to face with somebody, out on their side of the road: back up till there's room to steer in again
    if (faceStuck(c, dt) || noseStuck(c, dt)) continue;
    // sat behind it a few seconds and still no way by (something else in the way too, a lane blocked right across,
    // the other side never clear): turn round and go back the way it came, backing up first if it's too close to swing
    // round. Can't do either: it waits
    const atLight = line < 1.5 && light(nx, ny, vert, t) !== 'G';
    c.stuckT = c.v >= 0.05 ? 0 : gapAhead < Infinity ? (c.stuckT || 0) + (atLight ? 0 : passOff && !c.noWay ? dt * 0.3 : dt) : queued ? c.stuckT || 0 : 0; // (a red light only holds the count: started again each time, a short green would never be long enough)
    if (c.turnWait > T) {
      if (rounding || gapAhead === Infinity && !queued) c.turnWait = 0; // (never mind: it can get by. Not because the lights have gone red, though: it's made its mind up)
      else if (uturnClear(c, line)) { c.turnWait = c.stuckT = 0; c.uturn = uturnFrom(c); continue; }
      else { c.v = 0; c.brake = true; c.sigSide = 1; c.sigUntil = T + 0.4; laneSpot(c); continue; }
    }
    if (c.stuckT > UTURN.wait) {
      c.stuckT = 0;
      if (gapAhead >= UTURN.room) { if (uturnClear(c, line)) { c.uturn = uturnFrom(c); continue; } }
      else { // (only if it could turn round from there: no backing and forth for nothing)
        const back = Math.min(UTURN.backMax, UTURN.room - gapAhead + 0.04), [x0, y0] = [c.x, c.y];
        c.x = worldCoord(x0 - c.hx * back); c.y = worldCoord(y0 - c.hy * back); const could = uturnClear(c, line + back); c.x = x0; c.y = y0;
        if (could) { c.backing = back; c.backRoom = false; }
      }
    }
    if (passWait < Infinity) { if (passOff) driveRound(passWait); else driveStop(c, passWait); } // (no way by: up to it and stop)
    // a cab you've paid to step on it: out into the oncoming lane round anything slower in front, if nothing's coming
    // and there's no junction to get through first; back in once past
    let overtake = false;
    if (!taxi && c.rush && !code(c) && c.left > 1 && line > (c.off < -0.3 ? 1.2 + c.v * 1.1 : 4.5) && ROAD[idx(Math.floor(c.x), Math.floor(c.y))] !== 3) {
      const slow = c.near.some(o => {
        if (o === c || o.hx !== c.hx || o.hy !== c.hy || o.off < -0.3) return false;
        const rx = rel(o.ex - c.x), ry = rel(o.ey - c.y), al = rx * c.hx + ry * c.hy;
        return Math.abs(rx * c.hy - ry * c.hx) < 0.3 && al > -0.7 && al < 1.8 && o.v < c.cruise * 1.6;
      });
      const ox = c.x - c.hy * 0.8, oy = c.y + c.hx * 0.8; // the middle of the oncoming lane, beside us
      const look = c.off < -0.4 ? 1.6 : 5; // pulling out: the whole block clear. Already out: only a car right on us aborts it
      const coming = slow && cars.some(o => {
        if (o === c || o.hx === c.hx && o.hy === c.hy && o.off > -0.3) return false;
        const rx = rel(o.ex - ox), ry = rel(o.ey - oy), al = rx * c.hx + ry * c.hy;
        return Math.abs(rx * c.hy - ry * c.hx) < 0.45 && al > -0.6 && al < look;
      });
      overtake = slow && !coming;
    }
    if (taxi && (pull || yields)) c.pass = null;
    let offTarget = driverOf(c).lane, halt = false; // (nobody sits dead in the middle of the lane)
    { const van = typeof STREET_SCENES === 'object' && STREET_SCENES.moving; if (van && near(c.x, c.y, van.x, van.y) < 4.5) offTarget = Math.min(0, offTarget); } // (there's barely a lane left beside it: street-scenes.js)
    const arriving = c.ev && c.dest && c.state === 'out' && line > 0.5 && ahead(c, ...c.dest, 1.1) < 1.8 && !c.pursuit;
    if (code(c)) offTarget = arriving && kerbFree(c) ? 0.32 : arriving && c.off > -0.2 ? c.off : -0.2; // (over to the kerb as it gets there)
    else if (c.state === 'scene') offTarget = c.off > 0.3 || kerbFree(c) ? 0.32 : c.off; // at the scene: pulled in to the kerb, unless somebody's there
    else if (pull || yields) offTarget = 0.32;
    else if (taxi && !passing) offTarget = taxiLaneTarget(c, line) || offTarget;
    else if (overtake) offTarget = -0.8;
    else if (passing) offTarget = Math.sign(c.off) === Math.sign(passOff) && Math.abs(c.off) > Math.abs(passOff) ? c.off : passOff; // (out already, round the one before: it stays out)
    // coming back in from out over the line (an overtake given up near a junction, say): not on top of whoever's beside you
    if (!code(c) && c.off > 0.15 && offTarget < c.off - 0.05 && passingUs(c)) { offTarget = c.off; if (c.v < 0.4) halt = true; }
    if (!code(c) && c.off < -0.1 && offTarget > c.off && c.near.some(o => o !== c && !o.parked && o.hx === c.hx && o.hy === c.hy && o.off > -0.3 && (([qx, qy]) => {
      const rx = rel(qx - c.x), ry = rel(qy - c.y), al = rx * c.hx + ry * c.hy;
      return Math.abs(rx * c.hy - ry * c.hx) < 0.3 && Math.abs(al) < 0.62;
    })(queuePoint(o)))) offTarget = c.off;
    const was = [c.off, c.psi || 0, c.steer || 0];
    // still out over the middle and there's a junction coming: slow down and get in, behind whoever's alongside. Not round the corner like that
    if (!code(c) && !c.pursuit && !passing && !overtake && c.off < -0.35 && line > 0 && line < (c.pass ? 1.8 : 3)) { driveSlow(c, line - 1.5, 0.5); if (offTarget < -0.3) driveStop(c, line - 0.3); }
    if (yields) driveCap(.875); // (eases off, but doesn't stop dead in front of you)
    else if (pull) { if (c.off > 0.3) halt = true; else driveCap(0.35); } // (over to the kerb, then stopped)
    else if (!taxi && !code(c) && !c.rush && (passing || Math.abs(c.off - offTarget) > 0.1)) driveCap(SWERVE.pace); // (going round something, or coming back in: easing off, not stopping)
    if (c.state === 'scene' && offTarget > c.off + 0.05 && c.off < 0.26 && line > 0.4 && c.v > 0.02) driveCap(0.3); // (rolling the last of the way in to the kerb)
    else if (c.state === 'scene' || c.waitingCrew) halt = true;
    // taxi business: pull up for a hail, wait for a destination, stop on arrival
    if (c.hail) { const d = Math.hypot(rel(px - c.x), rel(py - c.y)); if (d < 1) halt = true; if (d > 6) c.hail = false; }
    if (c.rider && !c.dest || c.stopT > T) halt = true; // (a cab whose driver's been arrested sits there a while)
    // pulled up next to you to let an officer out; after that it keeps rolling alongside instead of stopping and starting
    if (c.pursuit && mode === 'walk' && (!c.dropped || T - c.dropT < 0.8) && Math.hypot(rel(px - c.x), rel(py - c.y)) < 1.2) halt = true;
    let there = 1; // (how near it has to get)
    if (c.ev && c.dest && c.state === 'out') { // nearly there: easing up to it, or in behind another one that got there first
      const al = ahead(c, ...c.dest, 1.1), first = sceneAhead(c); if (al < Infinity) driveStop(c, Math.max(0.1, al - 0.4), 1);
      if (first < Infinity) { driveStop(c, Math.max(0.1, first - 1), 1); if (first < 1.15) there = 2.4; }
    }
    if (c.dest && !c.pursuit && Math.hypot(rel(c.dest[0] - c.x), rel(c.dest[1] - c.y)) < (c.ev ? there : 1.2)) { // (1: the far lane of the street counts)
      if (c.ev) { if (ROAD[idx(Math.floor(c.x), Math.floor(c.y))] !== 3) evArrive(c); } // not in the middle of a junction
      else { halt = true; c.arrived = true; }
    }

    if (room_ < Infinity) driveStop(c, room_);
    if (halt) driveCap(0);
    if (!c.pursuit) { const turn = turnPace(c); if (turn) driveSlow(c, turn[1], turn[0]); }
    driveCap((code(c) || c.pursuit ? c.cruise : paceOf(c) * (c.rush ? 1.8 : 1)) * laneTyreCap(c)); // (on a flat, it limps: vehicle-physics.js)
    drivePedals(c, dt, c.kind === 'police' ? COP_CAR_ACCEL : (code(c) || c.rush ? 1.4 : driverOf(c).accel) * vehicleStats(c).accel);
    // roll it on, steering for there (car-steer.js): as far along its lane as that takes it
    const arc = turnArc(c), step = clamp(steerToward(c, offTarget, c.v * dt, dt, passing || pull || yields || taxi || code(c) || c.state === 'scene' ? (yields || c.rush ? -1 : 0) : STEER.easy) * (arc ? arc[5] : 1), 0, c.left);
    const nextX=vert?c.x:worldCoord(c.x+dir*step),nextY=vert?worldCoord(c.y+dir*step):c.y;
    const nose = () => [c.hx * Math.cos(c.psi) + c.hy * Math.sin(c.psi), c.hy * Math.cos(c.psi) - c.hx * Math.sin(c.psi)];
    if(!streetSceneCarClear(nextX+c.hy*c.off,nextY-c.hx*c.off,...nose(),...carFootprint(c))) {
      // A hailed cab may try to pull into the moving van's kerb space. It straightens
      // up where it is; if forward motion is blocked too, wait for room.
      [c.off,c.psi]=[was[0],was[1]*Math.exp(-20*c.v*dt)];c.steer=0;
      if(!streetSceneCarClear(nextX+c.hy*c.off,nextY-c.hx*c.off,...nose(),...carFootprint(c))){[c.off,c.psi]=was;c.v=0;laneSpot(c);continue;}
    }
    // never into a car that isn't in the lanes (yours, a parked one, a wreck, one knocked loose, a racer, another
    // player's): its real shape, not the queue's narrow band, so one sitting at an angle or half in the lane is seen;
    // pressed into one already (you drove into it), only a step that eases out of it
    { const ex = worldCoord(nextX + c.hy * c.off), ey = worldCoord(nextY - c.hx * c.off);
      if (c.near.some(o => o !== c && !o.hidden && (o.parked || o.loose || o.racer || playerCar(o) || outOfLane(c, o)) && carIntrudes(c, o, ex, ey, ...nose()))) { [c.off, c.psi] = was; c.v = 0; laneSpot(c); continue; } }
    if (vert) c.y = worldCoord(c.y + dir * step); else c.x = worldCoord(c.x + dir * step);
    c.left -= step;
    if (c.rider) c.fare += step;
    if (c.left <= 0) {
      const side = Math.sign(c.hx * c.nh[1] - c.hy * c.nh[0]); // (turning: its indicator keeps going through the turn, then cancels)
      if (side) { c.sigSide = side; c.sigUntil = T + SIGNAL_HOLD; c.turned = { x: c.x, y: c.y, hx: c.hx, hy: c.hy, nx: c.nh[0], ny: c.nh[1], r: turnReach(side) }; } // (the second half of the arc: turnArc)
      if (side) { c.turnRun = side === c.lastTurn ? (c.turnRun || 1) + 1 : 1; c.lastTurn = side; } else c.turnRun = 0; // (wanderWeight)
      [c.hx, c.hy] = c.nh; plan(c);
    }
    laneSpot(c);
    const gz = GAS_ZONE[idx(Math.floor(c.x), Math.floor(c.y))];
    if (gz || c.gas) gasConsider(c, gz || null);
  }
}

// run selfTest() in the console: 3 simulated minutes of the whole city, reports collisions / stuck cars
function selfTest(steps = 9000) {
  let crashes = 0, turns = 0, worst = 0;
  const still = new Map();
  for (let k = 0; k < steps; k++) {
    const before = cars.map(c => c.hx + ',' + c.hy);
    stepTraffic(0.02, T += 0.02, true);
    if (typeof stepCityFires === 'function') stepCityFires(0.02); // (or a fire somebody's called in never goes out, and its engine never leaves)
    cars.forEach((c, i) => {
      if (before[i] !== c.hx + ',' + c.hy) turns++;
      const s = c.v < 0.01 && c.state !== 'scene' && !(c.parked && c.stranded == null) ? (still.get(c) || 0) + 0.02 : 0; still.set(c, s); // (a crew at work isn't stuck, nor is one left parked: on fire, say, for a crew to come to)
      worst = Math.max(worst, s);
    });
    fillGrid(carGrid, cars, 'ex', 'ey');
    for (const c of cars) for (const o of nearby(carGrid, c.ex, c.ey, nearPeople))
      if (o.id > c.id && Math.hypot(rel(c.ex - o.ex), rel(c.ey - o.ey)) < 0.3) crashes++;
  }
  console.log(`selftest: crash-frames=${crashes} turns=${turns} longest stop=${worst.toFixed(1)}s`);
  return { crashes, turns, worst };
}
