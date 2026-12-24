// static props are bucketed by block, so a frame only visits the ones within draw distance (see forNear)
function bucketed(items) {
  const b = Array.from({ length: NB * NB + (worldReady ? 1 : 0) }, () => []);
  for (const it of items) b[bi(Math.floor(it.x / 8), Math.floor(it.y / 8))].push(it);
  return b;
}
// visit a point on every street segment: `s` along it (block-local 2..8), `o` across it (0..2, 0 = north / west side).
// fn(x, y, ax, ay, bx, by, 'h' | 'v'): ax/ay points from that side toward the middle of the street
function alongStreets(s, o, fn) {
  for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) {
    if (hseg(bx, by)) fn(bx * 8 + s, by * 8 + o, 0, o < 1 ? 1 : -1, bx, by, 'h');
    if (vseg(bx, by)) fn(bx * 8 + o, by * 8 + s, o < 1 ? 1 : -1, 0, bx, by, 'v');
  }
}

// lamps stand at the curb edge of the sidewalk (sidewalk is 0..0.3), two per block side, a curved arm
// reaching REACH out over the street. {x, y, ax, ay}: ax/ay = the arm's direction
const CURB = 0.25, REACH = 0.24, HEAD = CURB + REACH, LAMP_AT = [3.5, 6.5];
const LAMP_TOP = 0.95, NECK = REACH / 2;
const lampGlowCells = new Array(N * N);
const lamps = [];
for (const s of LAMP_AT) for (const o of [CURB, 2 - CURB]) alongStreets(s, o, (x, y, ax, ay) => lamps.push({ x, y, ax, ay }));
// the footbridge out to the lighthouse: a lamp every 30m, alternating sides, reaching over the deck
const FB_LAMP = 3;
for (let y = FOOTBRIDGE.y0 + 1.5, k = 0; y < FOOTBRIDGE.y1; y += FB_LAMP, k++) { const s = k & 1 ? 1 : -1; lamps.push({ x: FOOTBRIDGE.x + s * FOOTBRIDGE.hw, y, ax: -s, ay: 0 }); }
const lampsB = bucketed(lamps);
// is (x, y) up against a lamp post (grown by pad)? A kicked ball bounces off one; you and your car go straight past
function lampAt(x, y, pad) {
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const l of lampsB[bi(Math.floor(x / 8) + i, Math.floor(y / 8) + j)])
    if (Math.abs(rel(x - l.x)) < 0.028 + pad && Math.abs(rel(y - l.y)) < 0.028 + pad) return true;
  return false;
}
// light pool on the ground, under the lamp heads of whichever streets exist here
function glow(wx, wy) {
  let d = Infinity;
  const heads=lampGlowCells[idx(Math.floor(wx), Math.floor(wy))];
  if(heads)for (const l of heads) {
    const ex = rel(wx - l.gx), ey = rel(wy - l.gy);
    if (ex * ex + ey * ey < 0.31) d = Math.min(d, Math.hypot(ex, ey)); // (none of its light gets past 0.55)
  }
  const own = typeof heldItem === 'function' && mode === 'walk' && heldItem()?.id === 'lantern' ? Math.max(0, 1 - Math.hypot(rel(wx - px), rel(wy - py)) / 0.45) * 0.85 : 0; // a paper lantern in your hand
  return Math.max(0, 1 - d / 0.55, own);
}

// parks: grass, a cross of dirt paths through each block (block-local centre 5), a pond, trees, benches.
// A superblock park also grows over the streets it swallowed.
const POND = [3.5, 3.5, 0.85]; // block-local x, y, base radius
// a lumpy, slightly oval pond outline (different per park): how far (lx, ly) is outside it (inside: below 0)
function pondEdgeSD(lx, ly, bx, by) {
  if (worldReady) {
    const [x, y] = cityWorldSourcePoint(bx * 8 + 4, by * 8 + 4);
    bx = Math.floor(x / 8); by = Math.floor(y / 8);
  }
  const ex = (lx - POND[0]) / 1.15, ey = ly - POND[1], ang = Math.atan2(ey, ex);
  return Math.hypot(ex, ey) - POND[2] * (0.75 + 0.55 * noise(Math.cos(ang) * 1.4 + bx * 3.1, Math.sin(ang) * 1.4 + by * 2.3, 13));
}
// the same, from a grid worked out once per park (every pixel of a park asks, some of them more than once: the shape
// itself was an atan2 and a noise each time); far from the pond, 9
const POND_SD = new Map(), POND_RES = 0.05, POND_X0 = POND[0] - 2.1, POND_Y0 = POND[1] - 1.8, POND_NX = 85, POND_NY = 73;
function pondSD(lx, ly, bx, by) {
  const gx = (lx - POND_X0) / POND_RES, gy = (ly - POND_Y0) / POND_RES;
  if (!(gx >= 0 && gy >= 0 && gx < POND_NX - 1 && gy < POND_NY - 1)) return 9;
  const key = bx * NB + by;
  let g = POND_SD.get(key);
  if (!g) {
    g = new Float32Array(POND_NX * POND_NY);
    for (let y = 0; y < POND_NY; y++) for (let x = 0; x < POND_NX; x++) g[y * POND_NX + x] = pondEdgeSD(POND_X0 + x * POND_RES, POND_Y0 + y * POND_RES, bx, by);
    POND_SD.set(key, g);
  }
  const x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0, k = y0 * POND_NX + x0;
  return (g[k] * (1 - fx) + g[k + 1] * fx) * (1 - fy) + (g[k + POND_NX] * (1 - fx) + g[k + POND_NX + 1] * fx) * fy;
}
// in it? `pad` grows it, for shores and keeping trees out
const inPond = (lx, ly, bx, by, pad = 0) => pondSD(lx, ly, bx, by) < pad;
// relative to block center, and the way each faces: toward the path through the middle
const BENCH = [[0.35, -2, -1, 0], [0.35, 2, -1, 0], [-2, 0.35, 0, -1], [2, -0.35, 0, 1]];
// the skatepark: smooth concrete in the south-east quarter of one park, clear of its pond, paths and benches. Set
// once the city is in its final place (skatepark.js buildSkatepark, from world-bootstrap.js), which also builds the
// ledges and rails on it; skatepark-render.js draws them and the concrete
let SKATEPARK = null;
const inSkatepark = (x, y, pad = 0) => !!SKATEPARK && x > SKATEPARK.bx * 8 + SKATEPARK.x0 - pad && x < SKATEPARK.bx * 8 + SKATEPARK.x1 + pad &&
  y > SKATEPARK.by * 8 + SKATEPARK.y0 - pad && y < SKATEPARK.by * 8 + SKATEPARK.y1 + pad;
const trees = [], benches = [], parks = [];
for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) {
  const kind = blockKind(bx, by), dist = districtOf(bx, by);
  if (kind === 'park') {
    parks.push([bx, by]);
    for (let k = 0; k < 50; k++) {
      const x = 0.3 + hash(bx, by, k * 2) * 7.4, y = 0.3 + hash(bx, by, k * 2 + 1) * 7.4;
      if (ROAD[idx(bx * 8 + x, by * 8 + y)] || x < 2 && !blockKind(bx - 1, by) || y < 2 && !blockKind(bx, by - 1)) continue;
      if (Math.abs(x - 5) < 0.5 || Math.abs(y - 5) < 0.5 || inPond(x, y, bx, by, 0.4)) continue;
      trees.push({ x: bx * 8 + x, y: by * 8 + y, s: 1 });
    }
    for (const [x, y, fx, fy] of BENCH) benches.push({ x: bx * 8 + 5 + x, y: by * 8 + 5 + y, fx, fy });
  }
  if (kind === 'waterfront') for (let k = 0; k < 4; k++) { // promenade: trees and benches facing the water
    const x = bx * 8 + 1 + k * 2, south = by === SHORE_S, y = south ? by * 8 + 2.35 : by * 8 + 7.6;
    if (onBridge(bx, by) && k === 0 || south && Math.abs(x - FOOTBRIDGE.x) < 1.5) continue; // (keep the way onto the footbridge clear)
    if (k & 1) benches.push({ x, y, fx: 0, fy: south ? 1 : -1 }); else trees.push({ x, y, s: 0.8 }); // facing the water
  }
}
// street trees down the brownstone blocks, between the lamps
// (the north / west sidewalk borders the block on the far side of the street, the other one block (bx, by))
alongStreets(5, CURB, (x, y, ax, ay, bx, by, o) => {
  if (districtOf(o === 'h' ? bx : bx - 1, o === 'h' ? by - 1 : by) === 'brownstones') trees.push({ x, y, s: 0.75 });
});
alongStreets(5, 2 - CURB, (x, y, ax, ay, bx, by) => { if (districtOf(bx, by) === 'brownstones') trees.push({ x, y, s: 0.75 }); });
// the island: benches looking out to sea either side of the lighthouse
benches.push({ x: ISLE.x - 2.2, y: ISLE.y + 0.8, fx: -1, fy: 0 }, { x: ISLE.x + 2.6, y: ISLE.y - 0.6, fx: 1, fy: 0 });
// the Botanical Gardens: trees wherever there's lawn to spare, benches along the paths facing across them
const gx2w = (gx, gy) => [GARDEN.x0 + gx, GARDEN.y0 + gy];
const GARDEN_PENS = [{ gx0: 16, gy0: 0.5, gx1: 21.4, gy1: 2.7, kind: 'bear' }, { gx0: 5.2, gy0: 10.6, gx1: 7.8, gy1: 12.8, kind: 'tortoise' }];
const GARDEN_BEDS = [[4.5, 5.6, 1.4, 0.45], [12.5, 1.2, 2.2, 0.5], [18.4, 4.7, 1.2, 0.4], [14.5, 13.3, 2.4, 0.35], [1.0, 4.0, 0.45, 1.6], [9.6, 5.4, 0.6, 0.6], [1.4, 12.6, 0.8, 0.5]];
const GARDEN_SHED = { gx: 21, gy: 12.9 };
const inPen = (gx, gy, pad = 0) => GARDEN_PENS.find(p => gx > p.gx0 - pad && gx < p.gx1 + pad && gy > p.gy0 - pad && gy < p.gy1 + pad) || null;
const inBed = (gx, gy) => GARDEN_BEDS.findIndex(([x, y, rx, ry]) => Math.hypot((gx - x) / rx, (gy - y) / ry) < 1);
const gardenBuilt = (gx, gy, pad) => GLASSHOUSES.some(g => gx > g.gx0 - pad && gx < g.gx1 + 1 + pad && gy > g.gy0 - pad && gy < g.gy1 + 1 + pad);
// Exclusive ground surfaces, indexed by metre-independent world cells. Keep exact boundaries: only the nearby
// path segments / beds can be candidates, rather than scanning every feature for every rendered ground pixel.
const GARDEN_SEGMENTS = GARDEN_PATHS.flatMap(pl => pl.slice(1).map(([bx, by], i) => {
  const [ax, ay] = pl[i], vx = bx - ax, vy = by - ay;
  return { ax, ay, bx, by, vx, vy, inv: 1 / (vx * vx + vy * vy) };
}));
const GARDEN_GROUND = Array.from({ length: GARDEN.w * GARDEN.h }, (_, i) => {
  const x = i % GARDEN.w, y = Math.floor(i / GARDEN.w);
  const overlaps = (x0, y0, x1, y1) => x + 1 >= x0 && y + 1 >= y0 && x <= x1 && y <= y1;
  return {
    lake: overlaps(LAKE.x - LAKE.rx * 1.2 - 0.2, LAKE.y - LAKE.ry * 1.2 - 0.2, LAKE.x + LAKE.rx * 1.2 + 0.2, LAKE.y + LAKE.ry * 1.2 + 0.2),
    jetty: overlaps(JETTY.gx0, JETTY.gy - JETTY.hw, JETTY.gx1, JETTY.gy + JETTY.hw),
    pens: GARDEN_PENS.filter(p => overlaps(p.gx0, p.gy0, p.gx1, p.gy1)),
    paths: GARDEN_SEGMENTS.filter(s => overlaps(Math.min(s.ax, s.bx) - 0.25, Math.min(s.ay, s.by) - 0.25, Math.max(s.ax, s.bx) + 0.25, Math.max(s.ay, s.by) + 0.25)),
    beds: GARDEN_BEDS.map((b, k) => ({ b, k })).filter(({ b: [bx, by, rx, ry] }) => overlaps(bx - rx, by - ry, bx + rx, by + ry)),
  };
});
const GARDEN_SURFACE = { kind: 'lawn', edge: -Infinity, bed: -1 }; // reusable hit, like the renderer's HIT
function gardenSurface(gx, gy) {
  const out = GARDEN_SURFACE, cell = gx >= 0 && gy >= 0 && gx < GARDEN.w && gy < GARDEN.h ? GARDEN_GROUND[Math.floor(gy) * GARDEN.w + Math.floor(gx)] : null;
  out.kind = 'lawn'; out.edge = -Infinity; out.bed = -1;
  if (!cell) return out;
  if (cell.jetty && onJetty(gx, gy)) { out.kind = 'jetty'; return out; }
  if (cell.lake) {
    out.edge = gardenLakeEdge(gx, gy);
    if (out.edge > 0) { out.kind = 'lake'; return out; }
    if (out.edge > -0.18) { out.kind = 'reeds'; return out; }
  }
  for (const p of cell.pens) if (gx > p.gx0 && gx < p.gx1 && gy > p.gy0 && gy < p.gy1) { out.kind = p.kind; return out; }
  for (const s of cell.paths) {
    const t = clamp(((gx - s.ax) * s.vx + (gy - s.ay) * s.vy) * s.inv, 0, 1), x = gx - s.ax - s.vx * t, y = gy - s.ay - s.vy * t;
    if (x * x + y * y < 0.0625) { out.kind = 'gravel'; out.edge = Math.sqrt(x * x + y * y) / .25; return out; }
  }
  for (const { b: [x, y, rx, ry], k } of cell.beds) { const q = ((gx - x) / rx) ** 2 + ((gy - y) / ry) ** 2; if (q < 1) { out.kind = 'bed'; out.bed = k; out.edge = Math.sqrt(q); return out; } }
  return out;
}
for (let k = 0; k < 280; k++) {
  const gx = 0.6 + hash(k, 1, 801) * (GARDEN.w - 1.2), gy = 0.6 + hash(k, 2, 801) * (GARDEN.h - 1.2);
  if (gardenPathDist(gx, gy) < 0.55 || gardenLakeEdge(gx, gy) > -0.5 || inPen(gx, gy, 0.4) || inBed(gx, gy) >= 0 || gardenBuilt(gx, gy, 0.5) || GLASSHOUSES.some(g => Math.hypot(gx - g.door[0], gy - g.door[1]) < 1.6) || Math.hypot(gx - GARDEN_SHED.gx, gy - GARDEN_SHED.gy) < 1) continue;
  const [x, y] = gx2w(gx, gy); trees.push({ x, y, s: 0.8 + hash(k, 3, 801) * 0.6 });
}
// Keep street-tree trunks clear of the emergency vehicles parked outside their stations.
for (let i = trees.length - 1; i >= 0; i--) {
  const t = trees[i];
  if (SERVICES.some(b => Math.abs(rel(t.x - b.x)) < 0.7 && Math.abs(rel(t.y - b.y)) < 0.35)) trees.splice(i, 1);
}
for (const pl of GARDEN_PATHS) for (let k = 1; k < pl.length; k += 2) { // a bench beside every other bend, facing the path
  const [ax, ay] = pl[k - 1], [bx, by] = pl[k], mx = (ax + bx) / 2, my = (ay + by) / 2, l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l, ny = (bx - ax) / l;
  const gx = mx + nx * 0.4, gy = my + ny * 0.4;
  if (gardenLakeEdge(gx, gy) > -0.2 || inPen(gx, gy, 0.2) || gardenBuilt(gx, gy, 0.2)) continue;
  const [x, y] = gx2w(gx, gy); benches.push({ x, y, fx: -nx, fy: -ny });
}
// what kind each tree is: leafy round ones, pines, birches, poplars, and blossom (mostly in Chinatown, the Shotengai and
// the Gardens). Weights per kind for where it stands
const TREE_MIX = { street: { oak: 6, birch: 3, blossom: 1 }, waterfront: { pine: 1, poplar: 1 }, park: { oak: 9, pine: 4, birch: 4, poplar: 2, blossom: 1 },
  eastern: { oak: 3, blossom: 4, pine: 2, birch: 1 }, gardens: { oak: 4, pine: 3, birch: 3, poplar: 2, blossom: 3 } };
for (const t of trees) {
  const bx = Math.floor(t.x / 8), by = Math.floor(t.y / 8), d = districtOf(bx, by), r = hash(Math.floor(t.x * 13), Math.floor(t.y * 13), 811);
  const mix = inGardens(t.x, t.y) ? TREE_MIX.gardens : blockKind(bx, by) === 'waterfront' ? TREE_MIX.waterfront : t.s === 0.75 ? TREE_MIX.street : d === 'chinatown' || d === 'shotengai' ? TREE_MIX.eastern : TREE_MIX.park;
  const tot = Object.values(mix).reduce((a, b) => a + b, 0);
  let w = r * tot; t.kind = Object.keys(mix).find(k => (w -= mix[k]) < 0) || 'oak';
  t.seed = hash(Math.floor(t.x * 7), Math.floor(t.y * 7), 812);
}
const treesB = bucketed(trees), benchesB = bucketed(benches);

// boats out on the sea, each on a route: a racetrack loop (out along one lane, a U-turn, back along the lane beside
// it) on a stretch of open water clear of the bridges, the footbridge, the island and the piers. The road bridges span
// the whole strait at deck level, so they split the bay into basins no boat leaves. Sailboats tack round a short loop
// of their own; tugs and ferries run the length of theirs.
const BOAT_R = 0.6, BOAT_HL = { sail: 0.3, tug: 0.35, ferry: 0.8 }; // U-turn radius (legs 2R apart); half lengths
function blockedOn(y0, y1) { // x intervals [a, b] that the band y0..y1 of sea is closed across
  const out = BRIDGE_X.map(bx => [bx * 8 - 0.4, bx * 8 + 2.4]);
  if (y1 > FOOTBRIDGE.y0 && y0 < FOOTBRIDGE.y1) out.push([FOOTBRIDGE.x - 0.6, FOOTBRIDGE.x + 0.6]);
  const ir = ISLE.r * 1.35 + 0.6; // past the widest the coast goes, and its surf
  if (y1 > ISLE.y - ir && y0 < ISLE.y + ir) out.push([ISLE.x - ir, ISLE.x + ir]);
  for (const [x0, py0, x1, py1] of PIERS) if (y1 > py0 - 0.4 && y0 < py1 + 0.4) out.push([x0 - 0.4, x1 + 0.4]);
  if (y1 > AIRPORT.y0 - 1.2 && y0 < AIRPORT.y1 + 1.2) out.push([AIRPORT.x0 - 1.2, AIRPORT.x1 + 1.2]); // the airport, and the rocks round it
  if (y1 > CAUSEWAY.y0 && y0 < CAUSEWAY.y1) out.push([CAUSEWAY.x - CAUSEWAY.hw - 0.5, CAUSEWAY.x + CAUSEWAY.hw + 0.5]);
  return out;
}
function freeSpan(x, y0, y1) { // the open stretch [a, b] of that band (b > a, may run past N) that x is in, or null
  const o = BRIDGE_X[0] * 8 - 0.4; // measure from a bridge: it closes every band, so nothing wraps round past it
  const bl = blockedOn(y0, y1).map(([a, b]) => [worldCoord(a - o), worldCoord(a - o) + b - a]).sort((p, q) => p[0] - q[0]);
  const merged = [];
  for (const [a, b] of bl) { const m = merged[merged.length - 1]; if (m && a <= m[1]) m[1] = Math.max(m[1], b); else merged.push([a, b]); }
  const t = worldCoord(x - o);
  for (let k = 0; k < merged.length; k++) {
    const a = merged[k][1], b = k + 1 < merged.length ? merged[k + 1][0] : N;
    if (t >= a && t < b) return [a + o, b + o];
  }
  return null;
}
// where boat b is at time t: x, y and which way it's heading along x (+1 east, -1 west, between on the turns)
function boatAt(b, t) {
  const R_ = BOAT_R, Ls = b.b - b.a, P = 2 * Ls + 2 * Math.PI * R_, s = mod(b.ph * P + t * b.sp, P);
  if (s < Ls) return { x: b.a + s, y: b.y, dir: 1 };
  if (s < Ls + Math.PI * R_) { const th = (s - Ls) / R_; return { x: b.b + Math.sin(th) * R_, y: b.y + R_ - Math.cos(th) * R_, dir: Math.cos(th) }; }
  if (s < 2 * Ls + Math.PI * R_) return { x: b.b - (s - Ls - Math.PI * R_), y: b.y + 2 * R_, dir: -1 };
  const th = (s - 2 * Ls - Math.PI * R_) / R_;
  return { x: b.a - Math.sin(th) * R_, y: b.y + R_ + Math.cos(th) * R_, dir: -Math.cos(th) };
}
const boats = [];
for (let k = 0; k < 28; k++) {
  const kind = ['sail', 'sail', 'tug', 'ferry'][k & 3], hl = BOAT_HL[kind];
  for (let tries = 0; tries < 30; tries++) {
    const y = SHORE_S * 8 + 9 + hash(k, 1 + tries * 7, 92) * (N - SHORE_S * 8 - 16 - 2 * BOAT_R), x = hash(k, 2 + tries * 7, 92) * N;
    const span = freeSpan(x, y - 0.3, y + 2 * BOAT_R + 0.3);
    if (!span) continue;
    let a = span[0] + hl + BOAT_R, b = span[1] - hl - BOAT_R; // the straight legs: the turns and the hull stay inside
    if (b - a < 3) continue;
    if (kind === 'sail') { const L = Math.min(b - a, 4 + hash(k, 5, 92) * 8), c = a + hash(k, 6, 92) * (b - a - L); a = c; b = c + L; }
    boats.push({ kind, a, b, y, sp: (kind === 'sail' ? 0.06 : 0.12) * (0.7 + hash(k, 3, 92) * 0.6), ph: hash(k, 4, 92) });
    break;
  }
}

// landmark, construction-site and industrial props. Fences and shipping containers are real boxes (solids): drawn
// with drawBox and solid to walk or drive into. {x, y, c, s: long axis, hl, hw, z0, z1, kind, k: a per-thing seed}
const extras = [], cranes = [], stacks = [], solids = [], radios = [], potties = [];
// the drift run's yard (street-races.js): the container superblock in the Docks (else the first one). A function, as
// the superblocks move when the world's laid out (world-bootstrap.js) and the answer has to follow them
function driftPadBlock() {
  const sup = SUPER.filter(r => r[4] === 'yard').map(([x0, y0, x1, y1]) => ({ x0, y0, x1, y1, docks: districtName(x0, y0) === 'industrial' }));
  return sup.find(r => r.docks) || sup[0] || null;
}
function driftYardAt(bx, by) { const p = driftPadBlock(); return p && bx >= p.x0 && bx <= p.x1 && by >= p.y0 && by <= p.y1 ? p : null; }
const solidBox = (x, y, alongX, hl, hw, z0, z1, kind, k) => solids.push({ x, y, c: alongX ? 1 : 0, s: alongX ? 0 : 1, hl, hw, z0, z1, kind, k });
for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) {
  const X = bx * 8, Y = by * 8, lm = landmarkOf.get(bi(bx, by)), kind = blockKind(bx, by);
  if (lm === 'radio') radios.push({ x: X + 5, y: Y + 5 });
  if (kind === 'construction') {
    cranes.push({ x: X + 7, y: Y + 6.2, H: 7 + hash(bx, by, 98) * 2, slew: hash(bx, by, 99) * 6.28 });
    // the hoarding round the site: three panels a side, open at the corners
    for (const s of [3.5, 5, 6.5]) for (const [x, y, ax] of [[s, 2.1, 1], [s, 7.9, 1], [2.1, s, 0], [7.9, s, 0]])
      solidBox(X + x, Y + y, ax, 0.7, 0.012, 0, 0.22, 'hoarding', bx * 7 + by);
    // a portapotty or two inside the fence, doors facing the site (west: the box's -u end, face 2)
    for (let k = 0, n = hash(bx, by, 95) < 0.5 ? 2 : 1; k < n; k++) { solidBox(X + 7.3, Y + 2.95 + k * 0.15, true, 0.06, 0.065, 0, 0.23, 'potty', bx * 13 + by + k); potties.push(solids[solids.length - 1]); }
  }
  const pad = kind === 'yard' && driftYardAt(bx, by); // (the Docks yard kept clear for the drift run, street-races.js: no containers, only the fence round it)
  if (kind === 'yard') { // container stacks on a loose grid (so they never overlap), a chain-link fence with gates
    for (let k = 0; k < 6 && !pad; k++) {
      if (hash(bx, by, k * 3 + 43) < 0.2) continue; // an empty bay
      const col = k & 1, row = k >> 1, x = X + 3.2 + col * 2.6 + (hash(bx, by, k * 3 + 40) - 0.5) * 0.4, y = Y + 3 + row * 1.9 + (hash(bx, by, k * 3 + 41) - 0.5) * 0.3;
      const n = 1 + (hash(bx, by, k * 3 + 42) * 3 | 0), alongX = hash(bx, by, k * 3 + 44) > 0.25;
      for (let lv = 0; lv < n; lv++) solidBox(x, y, alongX, 0.6, 0.125, lv * 0.26, lv * 0.26 + 0.25, 'container', bx * 31 + by * 7 + k * 3 + lv);
    }
    for (const s of [3.5, 6.5]) for (const [x, y, ax, out] of [[s, 2.1, 1, by === pad?.y0], [s, 7.9, 1, by === pad?.y1], [2.1, s, 0, bx === pad?.x0], [7.9, s, 0, bx === pad?.x1]])
      if (!pad || out) solidBox(X + x, Y + y, ax, 1.2, 0.01, 0, 0.2, 'chain', 0);
  }
  if (districtOf(bx, by) === 'industrial' && !kind && hash(bx, by, 51) < 0.45) { // a smokestack on the warehouse roof
    const x = X + 3 + hash(bx, by, 52) * 4, y = Y + 3 + hash(bx, by, 53) * 4;
    if (map[idx(x, y)]) stacks.push({ x, y, z: map[idx(x, y)], H: 3 + hash(bx, by, 54) * 3 });
  }
}
// subway: stations with a sidewalk entrance on a block's north side, spread out across town. The stairwell is a
// hole in the sidewalk SUBWAY_HOLE (half length along the street, half width) round the entrance point
const SUBWAY_HOLE = [0.14, 0.065];
const stations = [], STATION_AT = new Map(); // block -> its station
{
  const cand = [];
  for (let by = 1; by < SHORE_S; by++) for (let bx = 0; bx < NB; bx++)
    if (!blockKind(bx, by) && hseg(bx, by) && by !== EL_ROW && !gasStationAt(bx * 8, by * 8)) cand.push([hash(bx, by, 71), bx, by]); // (a forecourt's driveway is no place for the steps)
  cand.sort((p, q) => p[0] - q[0]);
  for (const [, bx, by] of cand) {
    if (stations.length >= 20) break;
    if (stations.some(s => Math.hypot(relB(s.bx - bx), s.by - by) < 5)) continue;
    let name = ST_NAMES[by];
    if (stations.some(s => s.name === name)) name = AVE_NAMES[bx].replace(' AVE', '') + ' AVE';
    stations.push({ name, bx, by, x: bx * 8 + 5, y: by * 8 + 1.84 });
    STATION_AT.set(bi(bx, by), stations[stations.length - 1]);
  }
}

// the Chinatown night market: five stalls along the sidewalk of one Chinatown street (the plain block nearest the
// middle of Chinatown, off the el's street, with no subway steps in the way), facing the road, red lanterns strung
// above. Open 8pm to 2am; by day they're tarped over. at = where you stand to be served
const nightMarketOpen = t => t >= 20 || t < 2;
const NIGHT_MARKET = (() => {
  const seed = DIST_SEEDS.find(s => s[2] === 'chinatown'); let best = null, bd = Infinity;
  for (let by = 1; by < SHORE_S; by++) for (let bx = 0; bx < NB; bx++) {
    if (districtOf(bx, by) !== 'chinatown' || blockKind(bx, by) || !hseg(bx, by) || by === EL_ROW || by === EL_ROW + 1 || STATION_AT.has(bi(bx, by))) continue;
    // Keep the whole market on a built-up street. A source street can become
    // coastline when its opposite neighborhood moves to a different headland.
    const builtUp = [2.75, 3.95, 5.15, 6.35, 7.55].every(at => {
      const x = bx * 8 + at, y = by * 8 + 1, centre = citySourcePoint(x, y);
      return [-1.2, 1.2].every(offset => {
        if (!map[idx(Math.floor(x), Math.floor(y + offset))]) return false;
        const wall = citySourcePoint(x, y + offset);
        return Math.abs(wall[0] - centre[0]) < 1e-6 && Math.abs(wall[1] - centre[1] - offset) < 1e-6;
      });
    });
    if (!builtUp) continue;
    const d = Math.hypot(relB(bx - seed[0]), by - seed[1]);
    if (d < bd) { bd = d; best = { bx, by }; }
  }
  return best;
})();
// each stall: a waist-high counter with the goods laid out on it, two poles, a striped canopy above with the sign on
// its front, and (after dark) someone behind the counter to sell to you
const NIGHT_STALL = { roofHalf: .16, counterHalf: .13, postU: .14, postHalf: .006 };
const NIGHT_MARKET_GROUPS = [];
const STALLS = NIGHT_MARKET ? [['STREET FOOD', 2.75, RED], ['CHARMS', 3.95, MAG], ['CURIOS', 5.15, ORANGE], ['FORTUNES', 6.35, BLUE], ['GOLDFISH', 7.55, CYAN]].map(([word, dx, canopy], k) => {
  const x = NIGHT_MARKET.bx * 8 + dx, y = NIGHT_MARKET.by * 8 + 1.78;
  const parts=[],add=(...args)=>{solidBox(...args);const o=solids[solids.length-1];parts.push(o);return o;};
  Object.assign(add(x,y+.02,true,NIGHT_STALL.roofHalf,.15,.21,.26,'stallroof',k),{word,canopy,fs:-1});
  for(const s of [-1,1])add(x+s*NIGHT_STALL.postU,y-.08,true,NIGHT_STALL.postHalf,NIGHT_STALL.postHalf,0,.21,'stallpole',k);
  const counter=Object.assign(add(x,y,true,NIGHT_STALL.counterHalf,.09,0,.1,'stall',k),{word,canopy,fs:-1,at:[x,y-.3]});
  const shirt=[WHITE,RED,BLUE,MAG,CYAN][k];
  const seller={x:x+.1-(k%3)*.1,y:y+.14,z:0,person:shirt,when:()=>nightMarketOpen(tod)};
  extras.push(seller);
  NIGHT_MARKET_GROUPS.push({counter,parts,seller});
  return counter;
}) : [];
if (NIGHT_MARKET) for (let x = NIGHT_MARKET.bx * 8 + 2.4; x < NIGHT_MARKET.bx * 8 + 7.8; x += 0.45) // the lanterns, on a string along the street
  extras.push({ x, y: NIGHT_MARKET.by * 8 + 1.45, z: 0.3, lantern: true, first: x === NIGHT_MARKET.bx * 8 + 2.4, last: x + 0.45 >= NIGHT_MARKET.bx * 8 + 7.8 });
// the Sunset Pier: booths down both sides (two games, a prize stall, a food stall), facing in across the
// boardwalk; strings of bulbs on posts along the edges; people milling about and queueing for the wheel.
// side -1: the west edge, facing east. at = where you stand to be served (in front of the counter)
const BOOTHS = [['RING TOSS', -1, 2.3, { game: 'ringtoss' }], ['HIGH STRIKER', -1, 3.6, { game: 'strength' }],
                ['PRIZES', 1, 2.3, { prizes: true }], ['FAIR FOOD', 1, 3.6, { stock: true }], ['DUCK POND', -1, 4.9, { game: 'ducks' }], ['DARTS', 1, 4.9, { game: 'darts' }]].map(([word, side, dy, what], k) => {
  const x = side < 0 ? FAIR.x0 + 0.27 : FAIR.x1 - 0.27, y = FAIR.y0 + dy;
  solidBox(x, y, false, 0.5, 0.22, 0, 0.30, 'booth', k);
  const o = solids[solids.length - 1], fs = side < 0 ? -1 : 1, look = { fs, word, awning: [RED, BLUE, MAG, GREEN, YEL, CYAN][k] };
  // the rest of it (fair-booths.js): a tent roof, the awning coming down over the counter to its scalloped edge, the sign, a flag on each corner
  const out = x - side * 0.22, part = (d, u, hl, hw, z0, z1, kind, n = 0) => { solidBox(out - side * d, y + u * fs, false, hl, hw, z0, z1, kind, n); Object.assign(solids[solids.length - 1], look); };
  for (let n = 0; n < 4; n++) part(-0.22, 0, 0.51, 0.23 - n * 0.055, 0.30 + n * 0.022, 0.322 + n * 0.022, 'boothroof', n);
  for (let n = 0; n < 4; n++) part(0.0125 + n * 0.025, 0, 0.5, 0.0125, 0.291 - n * 0.011, 0.301 - n * 0.011, 'boothawning', n);
  part(0.101, 0, 0.5, 0.0015, 0.222, 0.262, 'boothvalance'); part(0.014, 0, 0.5, 0.016, 0.104, 0.113, 'boothcounter'); part(-0.004, 0, 0.43, 0.008, 0.322, 0.41, 'boothsign');
  for (const s of [-1, 1]) { part(-0.012, s * 0.485, 0.003, 0.003, 0.30, 0.47, 'boothpole'); part(-0.012, s * 0.485 + 0.036 * fs, 0.033, 0.0015, 0.435, 0.467, 'boothflag', k * 2 + s); }
  if (what.game === 'strength') { part(-0.05, 0.585, 0.034, 0.012, 0, 0.62, 'boothtower'); part(0, 0.585, 0.034, 0.034, 0, 0.02, 'boothpad'); }
  const u = what.game === 'ducks' || what.game === 'ringtoss' ? 0.41 : what.game === 'strength' ? 0.02 : what.game ? 0.36 : 0.05; // whoever's running it, behind the counter
  extras.push({ x: out + side * 0.1, y: y + u * fs, z: 0.012, person: [RED, WHITE, BLUE, WHITE, CYAN, YEL][k], when: () => fairOpen() });
  return Object.assign(o, look, { side, at: [x - side * 0.42, y], ...what });
});
for (let y = FAIR.y0 + 1; y < FAIR.y1 - 0.5; y += 1.5) for (const x of [FAIR.x0 + 0.06, FAIR.x1 - 0.06])
  extras.push({ x, y, z: 0, fairPost: true });
// the crowd at the fair: a few queueing for the wheel, the rest wandering the boardwalk (see stepFairFolk in fair.js).
// You can talk to any of them (E), same as anyone on the street
const fairFolk = [];
for (let k = 0; k < 14; k++) { // somewhere on the boardwalk clear of everything, or in the wheel's queue
  const queue = k < 3, x = queue ? WHEEL_BOARD.x - 0.15 + k * 0.12 : FAIR.x0 + 0.9 + hash(k, 1, 57) * (FAIR.x1 - FAIR.x0 - 1.8);
  const y = queue ? WHEEL_BOARD.y - 0.12 - k * 0.1 : FAIR.y0 + 0.8 + hash(k, 2, 57) * (WHEEL.y - FAIR.y0 - 1.6);
  if (!queue && fairBlocked(x, y, 0.15)) continue;
  fairFolk.push({ x, y, tx: x, ty: y, wait: hash(k, 3, 57) * 6, ph: 0, talk: 0, fair: true, queue, role: 'fair', path: [],
                  shirt: [RED, BLUE, GREEN, YEL, MAG, WHITE][k % 6], pants: [BLUE, GRAY, BRICK][k % 3] });
}
// the aquarium's sign over its doors: a big neon fish, lit after dark
extras.push({ x: AQUARIUM.doorU, y: AQUARIUM.by * 8 + 8.03, z: 0.41, fishSign: true });
// the Shotengai: banners hanging from the arcade roof across the street, bicycles parked along the shopfronts
const BANNER_WORDS = ['SALE', 'WELCOME', 'OPEN', 'FESTIVAL', 'LUCKY', 'NEW', 'RAMEN', 'KARAOKE', 'SMILE'];
for (const s of [3.5, 6.5]) alongStreets(s, 1, (x, y, ax, ay, bx, by, o) => {
  if (districtOf(bx, by) !== 'shotengai' && districtOf(o === 'h' ? bx : bx - 1, o === 'h' ? by - 1 : by) !== 'shotengai') return;
  const w = BANNER_WORDS[hash(bx * 7 + s, by, 701) * BANNER_WORDS.length | 0], col = NEON[hash(bx, by * 3 + s, 702) * 4 | 0], hw = 0.0225 * (w.length + 4) * 0.85;
  if ([-1, 1].some(e => !arcadeAt(x + (o === 'h' ? 0 : e * hw), y + (o === 'h' ? e * hw : 0)))) return; // (its cords hang from the arcade roof: none, no banner)
  extras.push({ x, y, z: 0.42, banner: w, col, c: o === 'h' ? 1 : 0, s: o === 'h' ? 0 : 1 }); // hung across the street, facing along it
});
for (const s of [2.6, 3.4, 5.6, 7.2]) for (const off of [0.16, 1.84]) alongStreets(s, off, (x, y, ax, ay, bx, by, o) => {
  if (districtOf(bx, by) !== 'shotengai' || hash(bx * 13 + s * 7, by * 5 + off, 703) > 0.35 || !map[idx(x - ax * 0.25, y - ay * 0.25)] && !map[idx(x + ax * 0.25, y + ay * 0.25)]) return;
  const col = [RED, BLUE, GREEN, WHITE, YEL][hash(bx, by + s, 704) * 5 | 0];
  extras.push({ x, y, z: 0, bike: col, c: ax ? 0 : 1, s: ax ? 1 : 0 }); // parked along the shopfront
});
// the Gardens' railings (gaps for the gates), the pens' fences, lamp posts along the paths, the gardeners' shed
for (const [gate, along, len] of [['h', 0, GARDEN.w], ['h', GARDEN.h, GARDEN.w], ['v', 0, GARDEN.h], ['v', GARDEN.w, GARDEN.h]]) {
  const gateMid = gate === 'h' ? 11 : 7;
  for (const [start, end] of [[0, gateMid - 0.62], [gateMid + 0.62, len]]) {
    for (let s = start; s < end; s += 1) {
      const length = Math.min(1, end - s), mid = s + length / 2;
      const [x, y] = gx2w(gate === 'h' ? mid : along, gate === 'h' ? along : mid);
      solidBox(x, y, gate === 'h', length / 2, 0.01, 0, 0.2, 'railing', 0);
    }
  }
}
for (const p of GARDEN_PENS) for (const [ax, ay, bx, by] of [[p.gx0, p.gy0, p.gx1, p.gy0], [p.gx0, p.gy1, p.gx1, p.gy1], [p.gx0, p.gy0, p.gx0, p.gy1], [p.gx1, p.gy0, p.gx1, p.gy1]]) {
  const alongX = ay === by, len = alongX ? bx - ax : by - ay;
  for (let s = 0; s < len - 0.01; s += 1) { const l = Math.min(1, len - s), [x, y] = gx2w(alongX ? ax + s + l / 2 : ax, alongX ? ay : ay + s + l / 2); solidBox(x, y, alongX, l / 2, 0.01, 0, 0.12, 'railing', 1); }
}
for (const pl of GARDEN_PATHS) for (let k = 1; k < pl.length; k++) if (k % 2 === 0) {
  const [gx, gy] = pl[k]; if (gardenLakeEdge(gx + 0.3, gy + 0.3) > -0.1) continue;
  const [x, y] = gx2w(gx + 0.28, gy + 0.28);
  extras.push({ x, y, z: 0, parkLamp: true });
}
{ const [x, y] = gx2w(GARDEN_SHED.gx, GARDEN_SHED.gy); solidBox(x, y, true, 0.35, 0.25, 0, 0.3, 'shed', 2); }
// dockside cranes on the industrial piers
for (const [x0, y0, x1, y1] of PIERS.filter(p => !p.marina)) if (x1 - x0 > 2 && x0 !== FAIR.x0 && hash(x0, y0, 55) < 0.7) cranes.push({ x: (x0 + x1) / 2, y: y0 + 4, H: 5 + hash(x0, 1, 55) * 2, slew: hash(x0, 2, 55) * 6.28 });
// the marina office: a clapboard hut at the foot of the jetty, its sign facing the road; bollards down the fingers
solidBox(MARINA.office.x, MARINA.office.y, true, 0.55, 0.3, 0, 0.3, 'marina', 0);
for (const fy of MARINA.fingers) for (const s of [-1, 1]) for (const ox of [-3.1, -1.2, 1.2, 3.1]) solidBox(MARINA.x + ox, fy + s * 0.12, true, 0.025, 0.025, 0, 0.04, 'bollard', 0);
// the bait and tackle hut (fishing.js): weathered clapboard on the promenade just west of the Sunset Pier, its hatch
// facing the road. A gabled tin roof (in slices, each narrower and higher), the sign along its ridge, a net hung out to
// dry on a rack beside it, lobster pots stacked against its east end, a barrel at the corner, and the old boy who runs
// it behind the hatch while it's open. hatch: where along its front the hatch is
const FISH_HUT = { x: FAIR.x0 - 1.05, y: SHORE_S * 8 + 3.6, hl: 0.42, hw: 0.27, h: 0.27, hatch: -0.08 };
solidBox(FISH_HUT.x, FISH_HUT.y, true, FISH_HUT.hl, FISH_HUT.hw, 0, FISH_HUT.h, 'fishhut', 0);
for (let k = 0; k < 5; k++) solidBox(FISH_HUT.x, FISH_HUT.y, true, FISH_HUT.hl + 0.05, (FISH_HUT.hw + 0.06) * (1 - k / 5) + 0.012, FISH_HUT.h + k * 0.018, FISH_HUT.h + (k + 1) * 0.018, 'hutroof', k);
for (let k = 0; k < 3; k++) solidBox(FISH_HUT.x + FISH_HUT.hatch, FISH_HUT.y - FISH_HUT.hw - 0.0125 - k * 0.025, true, 0.12, 0.0125, 0.222 - k * 0.006, 0.23 - k * 0.006, 'hutawning', k); // (over your head as you stand at the hatch)
solidBox(FISH_HUT.x + FISH_HUT.hatch, FISH_HUT.y - FISH_HUT.hw - 0.012, true, 0.11, 0.012, 0.088, 0.096, 'hutcounter', 0);
solidBox(FISH_HUT.x, FISH_HUT.y, true, 0.34, 0.006, FISH_HUT.h + 0.09, FISH_HUT.h + 0.16, 'hutsign', 0);
solidBox(FISH_HUT.x - 0.84, FISH_HUT.y + 0.02, true, 0.27, 0.006, 0, 0.25, 'netrack', 0);
for (const [ox, oy, base] of [[0.5, -0.11, 0], [0.5, 0.11, 0], [0.5, -0.02, 0.068]]) { // three pots, one on the others: each a slatted half-barrel (in slices, narrowing to the top)
  for (const [k, hw, za, zb] of [[0, 0.055, 0, 0.035], [1, 0.044, 0.035, 0.055], [2, 0.026, 0.055, 0.068]]) { solidBox(FISH_HUT.x + ox, FISH_HUT.y + oy, false, 0.1, hw, base + za, base + zb, 'lobsterpot', k); solids[solids.length - 1].base = base; }
}
solidBox(FISH_HUT.x + 0.53, FISH_HUT.y - 0.06, true, 0.014, 0.014, 0.136, 0.17, 'potbuoy', 0); // (a marker buoy left on top)
solidBox(FISH_HUT.x - FISH_HUT.hl - 0.075, FISH_HUT.y - FISH_HUT.hw + 0.07, true, 0.048, 0.048, 0, 0.115, 'barrel', 0);
solidBox(FISH_HUT.x - FISH_HUT.hl - 0.075, FISH_HUT.y - FISH_HUT.hw + 0.2, true, 0.055, 0.04, 0, 0.05, 'fishcrate', 0); // the morning's catch, on ice
// somewhere to cook out of doors (cooking.js): a public grill on the sand at the two beaches nearest the Sunset Pier,
// one in the first park, and a ring of stones for a campfire on Lighthouse Island. { x, y, on: 'grill' | 'fire' }
const GRILLS = [];
{
  const beach = bx => blockKind(bx, SHORE_S) === 'waterfront' && hash(bx & (NB - 1), 1, 47) < 0.35 && !BRIDGE_X.includes(bx) && bx !== FAIR_BX && bx !== ISLE_BX && bx !== MARINA_BX;
  const near = []; for (let d = 1; d < NB && near.length < 2; d++) for (const bx of [FAIR_BX + d, FAIR_BX - d]) if (near.length < 2 && beach(mod(bx, NB))) near.push(mod(bx, NB));
  for (const bx of near) { const x = bx * 8 + 5.5; GRILLS.push({ x, y: shoreS(x) - 0.75, on: 'grill' }); }
  park: for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) if (blockKind(bx, by) === 'park') { GRILLS.push({ x: bx * 8 + 6.4, y: by * 8 + 2.6, on: 'grill' }); break park; }
  GRILLS.push({ x: ISLE.x - 1.6, y: ISLE.y + 0.4, on: 'fire' });
}
for (const o of GRILLS) solidBox(o.x, o.y, true, o.on === 'fire' ? 0.07 : 0.06, o.on === 'fire' ? 0.07 : 0.04, 0, o.on === 'fire' ? 0.11 : 0.1, o.on === 'fire' ? 'campfire' : 'grill', 0), Object.assign(solids[solids.length - 1], { spot: o });
extras.push({ x: FISH_HUT.x + FISH_HUT.hatch, y: FISH_HUT.y - FISH_HUT.hw + 0.09, z: 0.02, person: YEL, when: () => hutOpen(tod) }); // (in his oilskins, behind the hatch)
const extrasB = bucketed(extras), solidsB = bucketed(solids);
// is (x, y) up against a bench (grown by pad)? Its seat and back, 1.5 m long and about half a metre deep, 45 cm up:
// you walk round it, and jump (or ollie) over it; feet over its seat clear it. Sitting on one is moves.js's business
const BENCH_HL = .078, BENCH_HW = .026, BENCH_TOP = .045;
function benchAt(x, y, pad, feet = -Infinity) {
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const b of benchesB[bi(Math.floor(x / 8) + i, Math.floor(y / 8) + j)] || []) {
    const qx = rel(x - b.x), qy = rel(y - b.y);
    if (Math.abs(qx) > .2 || Math.abs(qy) > .2) continue;
    const u = -qx * b.fy + qy * b.fx, v = qx * b.fx + qy * b.fy; // (along the seat; across it, toward where you sit facing)
    if (Math.abs(u) >= BENCH_HL + pad || Math.abs(v) >= BENCH_HW + pad) continue;
    if (feet >= terrainHeight(b.x, b.y) + BENCH_TOP - .004) continue;
    return true;
  }
  return false;
}
// is (x, y) inside one of the solids (grown by pad)? only the ones standing on the ground count
function solidAt(x, y, pad, feet = -Infinity) { // feet: how high your feet are (cells); a low thing (o.low) below them you clear
  if(quietPlaceBlocked(x,y,pad,feet===-Infinity?0:feet))return true;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const o of solidsB[bi(Math.floor(x / 8) + i, Math.floor(y / 8) + j)]) {
    if (o.walkStep) continue;
    if(o.bowl){if(skateBowlOuterWall(o,x,y,pad,feet))return true;continue;}
    if (o.z0 > 0 && !o.spot || o.low && feet >= (o.streetRail?skateStreetRailHeight(o,x,y):o.z1) - .004) continue;
    const qx = rel(x - o.x), qy = rel(y - o.y);
    if (o.ramp) { // (you roll up a ramp: only a kicker's tall back stops you, coming at it from behind or low down its side)
      if (o.ramp !== 'kicker' || feet >= o.z0+(o.z1-o.z0)*.7) continue;
      const u = qx * o.c + qy * o.s;
      if (u > o.hl - .02 && u < o.hl + pad && Math.abs(-qx * o.s + qy * o.c) < o.hw + pad) return true;
      continue;
    }
    if (Math.abs(qx * o.c + qy * o.s) < o.hl + pad && Math.abs(-qx * o.s + qy * o.c) < o.hw + pad) return true;
  }
  return false;
}

// chinatown: strings of lanterns across its streets, two per block side. {x, y, ax, ay}: across-street direction
// strung wall to wall, so only where there's a building on both sides of the street to tie it to
const LANTERN_SPAN = 1.01, lanterns = []; // ends enter the facades, rather than stopping short of them
function lanternAnchored(l) {
  return [-1, 1].every(sign =>
    map[idx(l.x + l.ax * 1.2 * sign, l.y + l.ay * 1.2 * sign)] >= .5 &&
    map[idx(Math.floor(l.x + l.ax * LANTERN_SPAN * sign), Math.floor(l.y + l.ay * LANTERN_SPAN * sign))] >= .5);
}
for (const s of [3, 6]) alongStreets(s, 1, (x, y, ax, ay, bx, by, o) => {
  const lanternDist = d => d === 'chinatown' || d === 'shotengai';
  const d0 = districtOf(bx, by), d1 = districtOf(o === 'h' ? bx : bx - 1, o === 'h' ? by - 1 : by);
  const side = d0 !== 'belle' && d1 !== 'belle' && (lanternDist(d0) || lanternDist(d1));
  ax = Math.abs(ax); ay = Math.abs(ay);
  const string = { x, y, ax, ay };
  if (side && lanternAnchored(string)) lanterns.push(string);
});
const lanternsB = bucketed(lanterns);

// suspension bridges: two towers each, cables sagging between them, lit up at night like a necklace
let BRIDGE_Y0 = SHORE_S * 8 + 2, BRIDGE_LEN = N - BRIDGE_Y0 + SHORE_N * 8 + 8; // shore road to shore road, over the wrap
const TOWERS = [0.2, 0.8].map(f => BRIDGE_Y0 + BRIDGE_LEN * f), TOWER_H = 7, DECK_EDGE = [0.05, 1.95];
const bridgeBits = []; // cable points and suspenders: {x, y, z, kind}
const cableZ = t => { // cable height along the bridge, t = 0..1
  const [a, b] = [0.2, 0.8];
  if (t < a) return 0.3 + (TOWER_H - 0.3) * t / a;
  if (t > b) return 0.3 + (TOWER_H - 0.3) * (1 - t) / (1 - b);
  const m = (t - a) / (b - a); return TOWER_H - (TOWER_H - 0.9) * 4 * m * (1 - m);
};
for (const bx of BRIDGE_X) for (const e of DECK_EDGE) for (let s = 0; s < BRIDGE_LEN; s += 0.5) {
  const t = s / BRIDGE_LEN, z = cableZ(t), x = bx * 8 + e, y = worldCoord(BRIDGE_Y0 + s);
  bridgeBits.push({ x, y, z, kind: 'cable', z2: s + 0.5 < BRIDGE_LEN ? cableZ((s + 0.5) / BRIDGE_LEN) : null }); // z2: the next point's height
  if ((s * 2 | 0) % 4 === 0 && z > 0.5) bridgeBits.push({ x, y, z: 0.05, h: z - 0.05, kind: 'hanger' });
}
const bridgeB = bucketed(bridgeBits);
const towers = BRIDGE_X.flatMap(bx => TOWERS.map(y => ({ x: bx * 8 + 1, y: worldCoord(y) })));

// street food: a rare cart at the curb, a few kinds. Two art frames each so the steam/umbrella shimmer.
// each cart's look (drawCart in city-sprites.js): w its length, roof an umbrella / awning / candy floss, trim the
// second colour of its stripes, tall a kiosk with a serving window, hot if steam comes off it
const VENDOR_TYPES = [
  { name: 'HOT DOGS', item: 'a hot dog', price: 3, color: RED, w: 0.32, roof: 'umbrella', trim: YEL, hot: true },
  { name: 'TACOS', item: 'two tacos', price: 5, color: ORANGE, w: 0.5, roof: 'awning', trim: WHITE, tall: true, hot: true },
  { name: 'ICE CREAM', item: 'a double scoop', price: 4, color: MAG, w: 0.3, roof: 'umbrella', trim: WHITE },
  { name: 'COFFEE', item: 'a coffee', price: 2, color: BRICK, w: 0.26, roof: 'awning', trim: WHITE, hot: true },
  { name: 'NOODLES', item: 'a bowl of noodles', price: 6, color: YEL, w: 0.4, roof: 'awning', trim: RED, hot: true },
];
const vendors = [];
// on a sidewalk between the lamps, clear of the subway entrances; o/x offset = toward the building behind the cart
alongStreets(4.4, 1.78, (x, y, ax, ay, bx, by, o) => {
  if (hash(bx, by, o === 'h' ? 200 : 202) < 0.03 && !blockKind(bx, by) && districtOf(bx, by) !== 'industrial') {
    const type = VENDOR_TYPES[vendors.length % VENDOR_TYPES.length], off = type.tall ? 0.025 : 0.12; // (in a kiosk, the vendor stands inside it)
    vendors.push({ x, y, ox: o === 'v' ? off : 0, oy: o === 'h' ? off : 0, type, shirt: pick([RED, BLUE, GREEN, WHITE]) });
  }
});
// and a cotton candy cart at the foot of the Sunset Pier
const CANDY_CART = { name: 'COTTON CANDY', item: 'a cotton candy', price: 3, color: MAG, w: 0.3, roof: 'floss', trim: WHITE };
vendors.push({ x: FAIR.cx + 1.1, y: FAIR.y0 + 0.9, ox: 0.12, oy: 0, type: CANDY_CART, shirt: WHITE });

// vending machines: on the sidewalk against a building, at the edge of a frontage (beside a shopfront, not across it),
// clear of subway entrances, facing the street. {x, y, kind, c, s: the box's axis along the street, fs: which side of it (+-1) is the front}
const VENDING = { DRINKS: { title: 'DRINK MACHINE', stock: ['soda', 'water', 'energy'] },
                  SNACKS: { title: 'SNACK MACHINE', stock: ['chips', 'candy'] },
                  CIGARETTES: { title: 'CIGARETTE MACHINE', stock: ['cigarettes'] } };
const VM_HL = 0.045, VM_HW = 0.035, VM_H = 0.19, machines = [];
for (const s of [2.12, 4.88, 6.12]) for (const o of [VM_HW + 0.005, 2 - VM_HW - 0.005]) alongStreets(s, o, (x, y, ax, ay, bx, by, ori) => {
  const r = hash(bx * 3 + s, by * 5 + o, ori === 'h' ? 210 : 211);
  if (r > ({ industrial: 0.03, shotengai: 0.3 }[districtOf(bx, by)] || 0.07)) return; // (the Shotengai: one on every corner)
  const wall = idx(x - ax * 0.1, y - ay * 0.1); // the cell behind it
  if (!map[wall] || stations.some(t => Math.hypot(rel(t.x - x), t.y - y) < 0.7)) return;
  const c = Math.abs(ay), sn = Math.abs(ax);
  machines.push({ x, y, kind: Object.keys(VENDING)[Math.floor(r / 0.07 * 3 + s) % 3], c, s: sn, fs: Math.sign(-sn * ax + c * ay) });
});
const machinesB = bucketed(machines);
const machineAt = (x, y, pad) => machinesB[bi(Math.floor(x / 8), Math.floor(y / 8))].some(m =>
  Math.abs((x - m.x) * m.c + (y - m.y) * m.s) < VM_HL + pad && Math.abs(-(x - m.x) * m.s + (y - m.y) * m.c) < VM_HW + pad);

// rooftop clutter: one item on some lots, placed inside the lot so it sits on the roof
const roofs = [];
for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) {
  if (blockKind(bx, by)) continue;
  const dist = districtOf(bx, by);
  for (let ly = 0; ly < 2; ly++) for (let lx = 0; lx < 2; lx++) {
    const lot = [bx * 2 + lx, by * 2 + ly], r = hash(...lot, 13);
    const x = bx * 8 + 2 + lx * 3 + 0.6 + hash(...lot, 14) * 1.8, y = by * 8 + 2 + ly * 3 + 0.6 + hash(...lot, 15) * 1.8, h = map[idx(x, y)];
    if (bx === GRAND_HOTEL.bx && by === GRAND_HOTEL.by) continue;
    if (dist === 'belle') continue; // the district has geometric mansards, bays and turrets (belle.js)
    if (dist === 'industrial' || dist === 'brownstones' && r > 0.3) continue;
    if (!h) continue; // (no roof there: a forecourt)
    if (h >= 5 && r < 0.5) roofs.push({ x, y, z: h, kind: 'antenna', turn: hash(...lot, 18) * Math.PI });
    else if (r < 0.35) roofs.push({ x, y, z: h, kind: 'tank', turn: hash(...lot, 18) * Math.PI });
    else if (r < 0.55) { // a billboard facing out of the block, over one of the two streets its lot is on
      const alongX = hash(...lot, 18) < 0.5;
      roofs.push({ x, y, z: h, kind: 'board', word: ADS[hash(...lot, 16) * ADS.length | 0], neon: NEON[hash(...lot, 17) * 4 | 0],
                   c: alongX ? (lx ? 1 : -1) : 0, s: alongX ? 0 : (ly ? 1 : -1) });
    } else if (r < 0.62 && h < 5) roofs.push({ x, y, z: h, kind: 'flag', design: hash(...lot, 19) * 4 | 0, cols: [hash(...lot, 20), hash(...lot, 21), hash(...lot, 22)] }); // a flagpole (cloth.js)
  }
}
const roofsB = bucketed(roofs);
