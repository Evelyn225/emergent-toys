// ---- shops
const WORDS = ['HOTEL','BAR','PIZZA','24/7','CAFE','RAMEN','PAWN','DELI','LIQUOR','BOOKS','ARCADE','NOODLES',
  'LAUNDRY','BARBER','PHARMACY','TATTOO','SUSHI','TACOS','FLORIST','RECORDS','GYM','DINER','BANK','VIDEO',
  'PHONES','KEBAB','DONUTS','THAI','CINEMA','MOTEL','KARAOKE','DUMPLINGS','PET SHOP','HARDWARE','COFFEE','PHO','SPORTS','SKATE','STORAGE',
  'BURGERS','CHICKEN','JUICE','ICE CREAM','TOYS','THRIFT','TOBACCO','REALTY'];
const PRODUCE = ['GROCERY','MARKET','FRUIT','BODEGA'];
// each district leans on its own shop names; the rest come from WORDS
const DIST_WORDS = {
  chinatown: ['DUMPLINGS','NOODLES','TEA HOUSE','HERBS','KARAOKE','BAKERY','DIM SUM','JADE','RAMEN','PHO','MAHJONG'],
  belle: ['HOTEL','CAFE','TAILOR','ANTIQUES','FLORIST','BAKERY','DELICATESSEN','BOOKS','JEWELER','TEA HOUSE'],
  downtown: ['BANK','CAFE','HOTEL','COFFEE','SUSHI','GYM','PHARMACY','PHONES','DELI','BAR','SPORTS','JUICE','BURGERS','REALTY','CARS'],
  industrial: ['AUTO REPAIR','STORAGE','TIRES','HARDWARE','DINER','BAR','WELDING','24/7','CHICKEN','TOBACCO','CARS'],
  brownstones: ['CAFE','BOOKS','FLORIST','BAKERY','LAUNDRY','BARBER','PIZZA','RECORDS','DELI','BAR','PET SHOP','SKATE','BAGELS','THRIFT','ICE CREAM','TOYS','REALTY'],
  shotengai: ['PACHINKO','CRANE GAME','IZAKAYA','YAKITORI','TAKOYAKI','RAMEN','SUSHI','BENTO','KARAOKE','CAPSULE','MANGA','RECORDS','DRUGSTORE','ARCADE','KISSATEN','24/7','GACHA','HARDWARE'],
};
const GLYPHS = { BOOKS: '|][|', RECORDS: '()O', VIDEO: '[]', LIQUOR: 'il!', BAR: 'il!Y', PHARMACY: '+=o', PHONES: '[]#',
  HARDWARE: 'T7/', FLORIST: '*@&', 'PET SHOP': '~>o', ARCADE: '[]#', TATTOO: '*%', LAUNDRY: 'O@', HERBS: '%&*', JADE: 'o@*',
  'TEA HOUSE': 'oc]', TIRES: 'O0o', 'AUTO REPAIR': 'T7/', SPORTS: 'oO@', SKATE: '=_o', TOYS: 'o*@&', THRIFT: '|]&', TOBACCO: 'i=', MANGA: '|][|', DRUGSTORE: '+=o', GACHA: 'oO@' };
const LINES = ['Welcome to {}!', 'Looking for anything special?', 'Cash only, sorry.', 'Nice weather, huh?', 'Take your time.'];
// opening hours [open, close) in game hours; close < open wraps past midnight; [0, 24] never closes
const HOURS = { VELVET: [20, 4], CASINO: [14, 2], EXCHANGE: [8, 19], BAR: [16, 3], KARAOKE: [19, 4], ARCADE: [11, 2], CINEMA: [12, 1], '24/7': [0, 24], HOTEL: [0, 24], MOTEL: [0, 24],
  CAFE: [6, 18], COFFEE: [6, 18], DONUTS: [5, 15], BAKERY: [6, 16], DINER: [6, 23], PIZZA: [11, 2], KEBAB: [11, 4], DELI: [7, 22],
  CARS: [9, 19], REALTY: [9, 18], BURGERS: [11, 1], CHICKEN: [11, 2], JUICE: [7, 18], 'ICE CREAM': [12, 22], BAGELS: [6, 14], TOYS: [10, 19], THRIFT: [10, 18], TOBACCO: [8, 22],
  BANK: [9, 17], PHARMACY: [8, 22], GYM: [5, 23], LIQUOR: [10, 23], 'DIM SUM': [8, 15], 'TEA HOUSE': [9, 21], MAHJONG: [14, 2],
  NOODLES: [11, 1], RAMEN: [11, 1], DUMPLINGS: [10, 23], PHO: [9, 22], LAUNDRY: [0, 24], BODEGA: [0, 24], STORAGE: [0, 24], AQUARIUM: [9, 21],
  PACHINKO: [10, 23], 'CRANE GAME': [10, 2], IZAKAYA: [17, 3], YAKITORI: [17, 2], TAKOYAKI: [11, 23], BENTO: [7, 21], CAPSULE: [0, 24], MANGA: [10, 23], DRUGSTORE: [9, 23], KISSATEN: [7, 20], GACHA: [10, 22], GAS: [0, 24], PAWN: [10, 2] };
const hoursOf = word => HOURS[word] || [9, 20];
const openAt = (sh, t) => { // is this shop open at game hour t?
  if (sh.kind === SHOP_APTS) return true;
  if (sh.kind === SHOP_SHUT) return false;
  const o = sh.hours[0], c = sh.hours[1]; // (not unpacked with [o, c]: every cell of a shopfront asks, and that's several times slower)
  return c - o >= 24 || (o < c ? t >= o && t < c : t >= o || t < c);
};
// storefront kinds: lit display, closed shutter, neon interior, produce stand out front, apartment lobby door
const SHOP_LIT = 0, SHOP_SHUT = 1, SHOP_NEON = 2, SHOP_PRODUCE = 3, SHOP_APTS = 4;
function shopOf(seed, dist) {
  let kind = (seed * 7919 | 0) % 4;
  const apts = dist === 'brownstones' ? 0.75 : dist === 'industrial' ? 0.15 : 0.5;
  if (kind === SHOP_SHUT && fract(seed * 331) < apts) kind = SHOP_APTS;
  if (kind === SHOP_SHUT && fract(seed * 53) < 0.5) kind = SHOP_LIT; // (not so many boarded-up shops)
  if (kind === SHOP_PRODUCE && fract(seed * 197) < 0.7) kind = SHOP_LIT; // (a grocer on every corner, not every other door)
  if (dist === 'brownstones' && kind !== SHOP_APTS && fract(seed * 77) < 0.5) kind = SHOP_APTS; // mostly front doors
  if (dist === 'shotengai' && kind !== SHOP_PRODUCE && fract(seed * 57) < 0.8) kind = fract(seed * 91) < 0.4 ? SHOP_NEON : SHOP_LIT; // shops, shops, shops
  const local = DIST_WORDS[dist], words = kind === SHOP_PRODUCE ? PRODUCE : local && fract(seed * 13) < 0.7 ? local : WORDS;
  const word = kind === SHOP_APTS ? 'No.' + (100 + (seed * 900 | 0)) : words[(seed * 104729 | 0) % words.length];
  return { kind, word, neon: kind === SHOP_APTS ? WHITE : dist === 'chinatown' ? pickBy(seed, [RED, YEL, RED, GREEN]) : NEON[(seed * 1000 | 0) % 4],
           glyphs: GLYPHS[word] || 'o#=@', hours: hoursOf(word) };
}
const pickBy = (seed, a) => a[(seed * 4813 | 0) % a.length];

// ---- the world: an N x N tile of cells (1 cell ~ 10m) that repeats forever.
// NB x NB blocks of 8x8 cells. Each block's first two columns are the street on its west side and its first two
// rows the street on its north side; the 6x6 inside holds buildings, a park, a plaza...
// The city is a coastal strip: block rows 1..SHORE_S-1 are town, SHORE_N and SHORE_S are waterfront, and the rows
// between SHORE_S and the wrap are open sea, wider than the draw distance, so from either shore the city ends at water.
// Two bridges cross it. Streets are segments between intersections and some are left out, so blocks can merge
// into superblocks (the big park, industrial yards); every intersection keeps 0 or at least 2 streets, so there
// are no dead ends.
let SHORE_N = 0, SHORE_S = 25, BRIDGE_X = [9, 22];
let EL_ROW = 13; // the elevated train runs above H(., EL_ROW), all the way round
const GRAND_HOTEL = { bx: 6, by: 7, doorU: 6 * 8 + 5 };
const relB = v => worldReady ? v : mod(v + NB / 2, NB) - NB / 2;
const bi = (bx, by) => worldReady ? (bx >= 0 && by >= 0 && bx < NB && by < NB ? by * NB + bx : NB * NB) : (by & (NB - 1)) * NB + (bx & (NB - 1));
const idx = (x, y) => worldReady ? (inWorldGrid(x, y) ? Math.floor(y) * N + Math.floor(x) : N * N) : (y & (N - 1)) * N + (x & (N - 1));

// districts: small neighbourhoods (~5 blocks across, a few minutes' walk) from a jittered grid of seeds, nearest seed
// wins (wrapping east-west), with wobbly borders. Downtown sits round the middle of town, industry along the shores,
// the rest a mix.
const DISTRICTS = ['downtown', 'midtown', 'chinatown', 'industrial', 'brownstones', 'shotengai', 'belle'];
const DIST_SEEDS = [];
for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++)
  DIST_SEEDS.push([(i + 0.2 + hash(i, j, 61) * 0.6) * NB / 6, SHORE_N + 1 + (j + 0.2 + hash(i, j, 62) * 0.6) * (SHORE_S - SHORE_N - 1) / 5, '']);
// a neighbourhood is never the same kind as one next door, so walking a few blocks always takes you somewhere new
for (const seed of DIST_SEEDS) {
  const [sx, sy] = seed, r = hash(sx * 7 | 0, sy * 7 | 0, 63);
  const centre = Math.hypot(relB(sx - NB / 2), sy - (SHORE_S + SHORE_N) / 2), shore = sy < SHORE_N + 4 || sy > SHORE_S - 4;
  if (centre < 4.5) { seed[2] = 'downtown'; continue; }
  const next = DIST_SEEDS.filter(o => o !== seed && o[2] && Math.hypot(relB(o[0] - sx), o[1] - sy) < 7.5).map(o => o[2]);
  const weights = { midtown: 3, brownstones: 3, industrial: shore ? 5 : 0.7, chinatown: DIST_SEEDS.filter(o => o[2] === 'chinatown').length < 2 ? 2 : 0 };
  const opts = Object.keys(weights).filter(t => weights[t] && !next.includes(t)), pool = opts.length ? opts : Object.keys(weights).filter(t => weights[t]);
  let x = r * pool.reduce((t, k) => t + weights[k], 0), k = 0;
  while ((x -= weights[pool[k]]) > 0) k++;
  seed[2] = pool[k];
}
// one compact architecture district, replacing the inland yard seed near the north-west side of town
DIST_SEEDS[7][2] = 'belle';
// the Shotengai: the midtown neighbourhood nearest the south side of downtown becomes covered shopping streets
{
  let best = null, bd = Infinity;
  for (const s of DIST_SEEDS) if (s[2] === 'midtown') { const d = Math.hypot(relB(s[0] - NB / 2), s[1] - (SHORE_S + SHORE_N) / 2 - 5); if (d < bd) { bd = d; best = s; } }
  best[2] = 'shotengai';
}
let DIST = new Array(NB * NB), DIST_OWNER = new Int16Array(NB * NB).fill(-1); // (which seed each block belongs to)
for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) {
  if (by === SHORE_N || by === SHORE_S) { DIST[bi(bx, by)] = 'waterfront'; continue; }
  if (by > SHORE_S) { DIST[bi(bx, by)] = 'sea'; continue; }
  let best = '', bd = Infinity, bk = -1;
  DIST_SEEDS.forEach(([sx, sy, d], k) => {
    const dd = Math.hypot(relB(bx - sx), by - sy) + noise(bx * 0.9, by * 0.9, 77) * 1.6;
    if (dd < bd) { bd = dd; best = d; bk = k; }
  });
  DIST[bi(bx, by)] = best; DIST_OWNER[bi(bx, by)] = bk;
  if (by === SHORE_N + 1 || by === SHORE_S - 1) DIST_SEEDS[bk][3] = true; // reaches the waterfront
}
const districtOf = (bx, by) => DIST[bi(bx, by)];
// what a neighbourhood is called: industry on the shore is the Docks; inland, with no water in sight, the Yards
const seedName = s => s[2] === 'industrial' && !s[3] ? 'yards' : s[2];
const districtName = (bx, by) => { const k = DIST_OWNER[bi(bx, by)]; return k < 0 ? DIST[bi(bx, by)] : seedName(DIST_SEEDS[k]); };
// what each is called (the HUD's place line, the map, the papers)
const DISTRICT_TITLE = { downtown: 'Downtown', midtown: 'Midtown', chinatown: 'Chinatown', industrial: 'the Docks', yards: 'the Yards', belle: 'Belle Époque Quarter',
                         brownstones: 'the Brownstones', waterfront: 'the Waterfront', sea: 'the Bay', shotengai: 'the Shotengai' };
const districtAt = (wx, wy) => districtOf(Math.floor(wx / 8), Math.floor(wy / 8));

// block kinds: '' = buildings; open kinds: park, plaza, landmark, construction, yard, waterfront, sea
let KIND = new Array(NB * NB).fill('');
// superblocks: [x0, y0, x1, y1, kind] - the streets inside are removed
const SUPER = [[10, 3, 12, 4, 'park'], [3, 21, 4, 22, 'yard'], [28, 22, 29, 23, 'yard'], [15, 14, 16, 14, 'plaza'], [7, 10, 9, 11, 'gardens'], [17, 7, 18, 7, 'stadium']]; // (the last: the Yards ground, stadium.js)
for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) {
  const d = DIST[bi(bx, by)], h = hash(bx, by, 7);
  KIND[bi(bx, by)] = d === 'waterfront' ? 'waterfront' : d === 'sea' ? 'sea'
    : d === 'industrial' ? (h < 0.14 ? 'yard' : h < 0.19 ? 'construction' : '')
    : d === 'brownstones' ? (h < 0.07 ? 'park' : h < 0.1 ? 'plaza' : '')
    : d === 'chinatown' ? (h < 0.08 ? 'plaza' : h < 0.1 ? 'park' : '')
    : (h < 0.03 ? 'park' : h < 0.07 ? 'landmark' : h < 0.1 ? 'construction' : h < 0.14 ? 'plaza' : '');
}
for (const [x0, y0, x1, y1, k] of SUPER) for (let by = y0; by <= y1; by++) for (let bx = x0; bx <= x1; bx++) KIND[bi(bx, by)] = k;
// A paved hotel square opens up the view of the dome from the south.
KIND[bi(GRAND_HOTEL.bx, GRAND_HOTEL.by)] = '';
KIND[bi(GRAND_HOTEL.bx, GRAND_HOTEL.by + 1)] = 'plaza';
const blockKind = (bx, by) => KIND[bi(bx, by)];

// street segments. H(bx, by): the street along the north side of block (bx, by), between intersections (bx, by) and
// (bx+1, by). V(bx, by): the street along its west side, between intersections (bx, by) and (bx, by+1).
let HSEG = new Uint8Array(NB * NB), VSEG = new Uint8Array(NB * NB);
for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) {
  HSEG[bi(bx, by)] = by > SHORE_N && by <= SHORE_S ? 1 : 0; // the shore roads are H(., SHORE_N+1) and H(., SHORE_S)
  VSEG[bi(bx, by)] = by > SHORE_N && by < SHORE_S ? 1 : 0; // nothing crosses the waterfront promenades...
  if (BRIDGE_X.includes(bx) && !(by > SHORE_N && by < SHORE_S)) VSEG[bi(bx, by)] = 1; // ...but the bridges
}
for (const [x0, y0, x1, y1] of SUPER) {
  for (let by = y0 + 1; by <= y1; by++) for (let bx = x0; bx <= x1; bx++) HSEG[bi(bx, by)] = 0;
  for (let by = y0; by <= y1; by++) for (let bx = x0 + 1; bx <= x1; bx++) VSEG[bi(bx, by)] = 0;
}
const hseg = (bx, by) => HSEG[bi(bx, by)], vseg = (bx, by) => VSEG[bi(bx, by)];
// streets leaving intersection (bx, by) heading (dx, dy)
const exitOK = (bx, by, dx, dy) => dx > 0 ? hseg(bx, by) : dx < 0 ? hseg(bx - 1, by) : dy > 0 ? vseg(bx, by) : vseg(bx, by - 1);
const degree = (bx, by) => hseg(bx, by) + hseg(bx - 1, by) + vseg(bx, by) + vseg(bx, by - 1);
const onBridge = (bx, by) => worldReady ? BRIDGE_X.includes(bx)&&by>=21&&by<27 : BRIDGE_X.includes(bx & (NB - 1)) && (by & (NB - 1)) >= SHORE_S;
// A city that grew rather than one laid out with a ruler: the avenues (every 6th street each way, the shore roads,
// the el street, the bridges) run straight through, but side streets come and go. The old districts have the
// staggered T-junctions of streets that never lined up; industry swallows streets into yards; midtown loses the odd
// one; downtown is mostly planned. A street only goes if no intersection is left a dead end and every street can
// still reach every other.
const AVENUE_V = bx => bx % 6 === 0 || BRIDGE_X.includes(bx), AVENUE_H = by => by % 6 === 4 || by === EL_ROW || by === SHORE_N + 1 || by === SHORE_S;
const LOSE = { brownstones: 0.12, chinatown: 0.15, industrial: 0.3, midtown: 0.1, downtown: 0.03, shotengai: 0.06 }; // chance a side street goes
const STAGGER = { brownstones: 0.8, chinatown: 0.8 };                                              // and of the old-town stagger
function connected() { // can every intersection with streets reach every other?
  const seen = new Uint8Array(NB * NB), stack = [];
  let total = 0, start = -1;
  for (let k = 0; k < NB * NB; k++) if (degree(k % NB, k / NB | 0)) { total++; if (start < 0) start = k; }
  stack.push(start); seen[start] = 1; let n = 1;
  while (stack.length) {
    const k = stack.pop(), bx = k % NB, by = k / NB | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (exitOK(bx, by, dx, dy)) {
      const m = bi(bx + dx, by + dy); if (!seen[m]) { seen[m] = 1; n++; stack.push(m); }
    }
  }
  return n === total;
}
const removed = []; // [bx, by, 'h' | 'v'] streets that went (they become lanes, see below)
for (let by = SHORE_N + 1; by < SHORE_S; by++) for (let bx = 0; bx < NB; bx++) for (const o of ['v', 'h']) {
  const k = bi(bx, by), arr = o === 'v' ? VSEG : HSEG;
  if (!arr[k] || (o === 'v' ? AVENUE_V(bx) : AVENUE_H(by))) continue;
  const d = DIST[k], stagger = o === 'v' && ((bx + by) & 1) && hash(bx, by, 64) < (STAGGER[d] || 0);
  if (!stagger && hash(bx, by, o === 'v' ? 65 : 66) >= (LOSE[d] || 0)) continue;
  arr[k] = 0;
  const ends = o === 'v' ? [[bx, by], [bx, by + 1]] : [[bx, by], [bx + 1, by]];
  if (ends.some(([x, y]) => degree(x, y) === 1) || !connected()) arr[k] = 1; else removed.push([bx, by, o]);
}

function streetProblems() { // for the tests: every intersection has no streets or at least two, all connected
  const bad = [];
  for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) if (degree(bx, by) === 1) bad.push([bx, by]);
  if (!connected()) bad.push('disconnected');
  return bad;
}

// ROAD: what kind of street a cell is. 0 not a street, 1 north-south street, 2 east-west street, 3 intersection
let ROAD = new Uint8Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const lx = x & 7, ly = y & 7, bx = x >> 3, by = y >> 3;
  ROAD[y * N + x] = lx < 2 && ly < 2 ? (degree(bx, by) ? 3 : 0) : lx < 2 ? (vseg(bx, by) ? 1 : 0) : ly < 2 ? (hseg(bx, by) ? 2 : 0) : 0;
}

// the coast: a wavy shoreline inside each waterfront row (periodic, so it meets itself across the wrap)
const TAU = Math.PI * 2;
const wave = (x, k) => 0.8 * Math.sin(TAU * x / CITY_SOURCE_N * 3 + k) + 0.5 * Math.sin(TAU * x / CITY_SOURCE_N * 11 + 2 * k) + 0.3 * Math.sin(TAU * x / CITY_SOURCE_N * 23 + 3 * k);
const shoreS = x => SHORE_S * 8 + 4.6 + wave(x - (worldReady ? CITY_LAYOUT.cityX : 0), 1);
const shoreN = x => SHORE_N * 8 + 3.4 + wave(x - (worldReady ? CITY_LAYOUT.cityX : 0), 4);
// lighthouse island: a small rocky island out in the bay off the foot of Broadway, its lighthouse on the far side,
// reached by a long footbridge from the waterfront promenade. The coast wobbles (isleR), so it isn't a circle.
let ISLE_BX = 16, ISLE = { x: ISLE_BX * 8 + 5, y: SHORE_S * 8 + 33, r: 5 };
const LIGHTHOUSE = { x: ISLE.x + 1.2, y: ISLE.y + 2.2, r: 0.26 };
const FOOTBRIDGE = { x: ISLE.x, hw: 0.16, y0: SHORE_S * 8 + 2.6, y1: ISLE.y - 2.5 }; // a deck 3m wide, running south
const isleR = th => ISLE.r * (1 + 0.16 * Math.sin(3 * th + 1) + 0.08 * Math.sin(5 * th + 2) + 0.05 * Math.sin(9 * th));
function isleEdge(x, y) { // how far inside the island's coast (x, y) is, in cells; negative out at sea
  const ex = rel(x - ISLE.x), ey = rel(y - ISLE.y);
  if (!worldReady && (Math.abs(ex) > ISLE.r * 1.5 || Math.abs(ey) > ISLE.r * 1.5)) return -ISLE.r;
  return isleR(Math.atan2(ey, ex)) - Math.hypot(ex, ey);
}
function onIsland(x, y, margin = 0) {
  // The wavy radius never exceeds 1.29 * r. Most ground cells are far away;
  // avoid the angle, trigonometry and distance calculation outside its bounds.
  const reach = ISLE.r * 1.5 + margin;
  return Math.abs(rel(x - ISLE.x)) <= reach && Math.abs(rel(y - ISLE.y)) <= reach && isleEdge(x, y) > -margin;
}
const onFootbridge = (x, y) => Math.abs(rel(x - FOOTBRIDGE.x)) < FOOTBRIDGE.hw && worldCoord(y) > FOOTBRIDGE.y0 && worldCoord(y) < FOOTBRIDGE.y1;
// ---- the airport: ASCII City International, on reclaimed land out in the bay west of the first bridge, joined to the
// promenade by a causeway you can walk or drive. North to south: the landside road where the causeway comes in, the
// hangars (west), the terminal and the control tower and two helipads (east); the apron in front of them, the taxiway,
// grass, the runway (east-west: 09 / 27), grass, and rocks round the shore.
const AIRPORT = { x0: 14, x1: 66, y0: SHORE_S * 8 + 16, y1: SHORE_S * 8 + 33 };
const RUNWAY = { x0: 17, x1: 63, y: AIRPORT.y0 + 13, hw: 1.5 }; // 460m by 30m
const TAXIWAY = { x0: 18.5, x1: 61.5, y: AIRPORT.y0 + 9.2, hw: 0.45 }; // joined to the runway at both ends
const APRON = { x0: 16, x1: 64, y0: AIRPORT.y0 + 4.4, y1: AIRPORT.y0 + 8.6 };
const CAUSEWAY = { x: 40, hw: 0.75, y0: SHORE_S * 8 + 2.6, y1: AIRPORT.y0 + 1.5 };
const STANDS_X = [33.5, 40, 46.5]; // the gates, in front of the terminal
const HELIPADS = [{ x: 56.5, y: AIRPORT.y0 + 3.2, r: 1 }, { x: 60.8, y: AIRPORT.y0 + 3.2, r: 1 }];
const TOWER = { x: 51.5, y: AIRPORT.y0 + 2.6, r: 0.28, h: 3.6, cab: 0.5 }; // a 36m shaft, the glass cab on top
// the buildings, as boxes { x, y, hl (east-west), hw (north-south), h, kind }: you walk round them, aircraft hit them
const AIRPORT_BLDG = [
  { x: 40, y: AIRPORT.y0 + 3.4, hl: 7, hw: 1.05, h: 1.2, kind: 'terminal' },
  { x: 20.2, y: AIRPORT.y0 + 2.6, hl: 3, hw: 1.8, h: 1.4, kind: 'hangar' },
  { x: 27.2, y: AIRPORT.y0 + 2.6, hl: 3, hw: 1.8, h: 1.4, kind: 'hangar' },
];
// how far inside the island's shore (x, y) is, in cells (negative: out in the water). The corners are rounded off and
// the shore wobbles a little, so it reads as made ground, not a box
function airportEdge(x, y) {
  const ex = rel(x - (AIRPORT.x0 + AIRPORT.x1) / 2), ey = rel(y - (AIRPORT.y0 + AIRPORT.y1) / 2), hx = (AIRPORT.x1 - AIRPORT.x0) / 2, hy = (AIRPORT.y1 - AIRPORT.y0) / 2;
  if (!worldReady && (Math.abs(ex) > hx + 3 || Math.abs(ey) > hy + 3)) return -3;
  const R = 2.5, qx = Math.abs(ex) - hx + R, qy = Math.abs(ey) - hy + R;
  const box = Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - R; // (a rounded rectangle's signed distance)
  return -box + 0.25 * Math.sin(x * 1.3) * Math.sin(y * 0.9 + 1);
}
function onAirport(x, y) {
  // The rounded shore stays inside the airport rectangle plus its .25-cell wave.
  return Math.abs(rel(x - (AIRPORT.x0 + AIRPORT.x1) / 2)) <= (AIRPORT.x1 - AIRPORT.x0) / 2 + .25 &&
    Math.abs(rel(y - (AIRPORT.y0 + AIRPORT.y1) / 2)) <= (AIRPORT.y1 - AIRPORT.y0) / 2 + .25 && airportEdge(x, y) > 0;
}
const onCauseway = (x, y) => Math.abs(rel(x - CAUSEWAY.x)) < CAUSEWAY.hw && worldCoord(y) > CAUSEWAY.y0 && worldCoord(y) < CAUSEWAY.y1 || worldReady && x > AIRPORT.x1 - 2 && x < CAUSEWAY.x + CAUSEWAY.hw && Math.abs(y - (AIRPORT.y0 + 1)) < CAUSEWAY.hw;
const onRunway = (x, y) => Math.abs(rel(y - RUNWAY.y)) < RUNWAY.hw && worldCoord(x) > RUNWAY.x0 && worldCoord(x) < RUNWAY.x1;
// The hangars are Nissen-style: an arched roof springing from the ground along both long sides (a slice of a cylinder
// lying front to back), a flat wall at the back, and at the front (the apron side, +y) a wall with a wide opening whose
// top follows the arch down to the shoulders, under a straight lintel. Inside is a floor you walk and taxi across.
const HANGAR_DOOR = { hw: 2.7, lintel: 1.02, frame: 0.12 }; // the opening's half width, its top, and the frame round it
const HANGAR_WALL = 0.08; // (the thickness of its walls, for walking into them)
const hangarArch = b => { const r = (b.hl * b.hl + b.h * b.h) / (2 * b.h); return { r, z0: b.h - r }; }; // the arch's circle: through the feet and the crown
// the underside of the roof `across` from the hangar's middle line (0 at and past its feet)
function hangarRoof(b, across) {
  const { r, z0 } = hangarArch(b);
  return Math.max(0, z0 + Math.sqrt(Math.max(0, r * r - across * across)));
}
// is (across, z) in the front wall's opening?
const hangarDoor = (b, across, z) => Math.abs(across) < HANGAR_DOOR.hw && z < Math.min(HANGAR_DOOR.lintel, hangarRoof(b, across) - HANGAR_DOOR.frame);
// The terminal: a building like any other, walled in glass between concrete piers all the way round, its name along
// the top. You go in by its doors, with E: the main doors in the middle of the landside, and two out on the apron, each
// between two gates. Inside is the hall (terminal.js): check-in, the café, security, the gates, the planes out of the
// windows. TERMINAL_DOORS: where along it each door is (u east of its middle), and which side
const TERMINAL = AIRPORT_BLDG[0];
const TERMINAL_DOORS = [{ u: 0, land: true }, { u: -3.2, land: false }, { u: 3.2, land: false }], TERMINAL_DOOR_W = [0.6, 0.35];
const terminalBay = u => fract(u * 0.8 + 0.5); // (a pier every 12.5m: 0..1 across the bay between two)
// standing at one of its doors (just outside, near enough to touch it)? Its index, or -1
function terminalDoor(x, y) {
  const u = rel(x - TERMINAL.x), v = rel(y - TERMINAL.y);
  return TERMINAL_DOORS.findIndex(d => Math.abs(u - d.u) < TERMINAL_DOOR_W[d.land ? 0 : 1] && (d.land ? v > -TERMINAL.hw - 0.4 && v < -TERMINAL.hw : v < TERMINAL.hw + 0.4 && v > TERMINAL.hw));
}
// the airport building whose footprint (x, y) is in (grown by pad), or undefined
const airportBldgAt = (x, y, pad = 0) => AIRPORT_BLDG.find(b => Math.abs(rel(x - b.x)) < b.hl + pad && Math.abs(rel(y - b.y)) < b.hw + pad);
// a building, the tower, in the way at (x, y) (grown by pad)? A hangar only by its walls, and under the roof where it
// comes down too low to stand (or taxi) under; the terminal, all of it
function airportBlocked(x, y, pad = 0) {
  if (Math.abs(rel(y - (AIRPORT.y0 + AIRPORT.y1) / 2)) > 12 || Math.abs(rel(x - (AIRPORT.x0 + AIRPORT.x1) / 2)) > 30) return false;
  if (Math.hypot(rel(x - TOWER.x), rel(y - TOWER.y)) < TOWER.r + pad) return true;
  const b = airportBldgAt(x, y, pad);
  if (!b) return false;
  if (b.kind === 'terminal') return true; // (you go in by its doors: terminalDoor)
  const across = Math.abs(rel(x - b.x)), along = rel(y - b.y); // (along: + toward the front)
  if (hangarRoof(b, across + pad) < 0.2) return true; // the sides, where the arch comes down to the ground
  if (along < -b.hw + HANGAR_WALL + pad) return true; // the back wall
  return along > b.hw - HANGAR_WALL - pad && across + pad > HANGAR_DOOR.hw; // the front wall either side of the opening
}
// the top of whatever's built at (x, y), for what flies: a building's roof, the tower's cab, or 0. Something at height z
// inside a building, under its roof, is on its floor: 0 (leave z out for the top of what's there)
function airportHeight(x, y, z = Infinity) {
  if (Math.abs(rel(y - (AIRPORT.y0 + AIRPORT.y1) / 2)) > 12 || Math.abs(rel(x - (AIRPORT.x0 + AIRPORT.x1) / 2)) > 30) return 0;
  const t = Math.hypot(rel(x - TOWER.x), rel(y - TOWER.y));
  if (t < TOWER.cab) return t < TOWER.r ? TOWER.h + 0.62 : TOWER.h + 0.6;
  const b = airportBldgAt(x, y);
  if (!b) return 0;
  const roof = b.kind === 'hangar' ? hangarRoof(b, Math.abs(rel(x - b.x))) : b.h;
  return z < roof - 0.05 ? 0 : roof;
}
// under an airport building's roof (out of the rain and snow)?
const airportIndoors = (x, y, z) => !!airportBldgAt(x, y) && z < airportHeight(x, y) - 0.02;
// the Sunset Pier: a wide boardwalk out into the bay off the first stretch of shore east of the island that isn't
// docks or a bridge. Game booths and a prize stall down its sides, a carousel in the middle, the Ferris wheel out at
// the end (its wheel stands across the pier, east-west, so you see it face on from the promenade).
let FAIR_BX = (() => { for (let bx = ISLE_BX + 3; ; bx++) if (!BRIDGE_X.includes(bx) && districtOf(bx, SHORE_S - 1) !== 'industrial') return bx; })();
const FAIR = { x0: FAIR_BX * 8 + 2.2, x1: FAIR_BX * 8 + 7.8, y0: SHORE_S * 8 + 3, y1: SHORE_S * 8 + 17 };
FAIR.cx = (FAIR.x0 + FAIR.x1) / 2;
const WHEEL = { x: FAIR.cx, y: FAIR.y1 - 2.6, R: 1.9, hub: 2.2, n: 12, rev: 60 }; // 19m radius, 42m to the top, once round a minute
const CAROUSEL = { x: FAIR.cx, y: FAIR.y0 + 4.6, r: 0.55, rev: 9 };
const WHEEL_BOARD = { x: WHEEL.x, y: WHEEL.y - 0.55 }; // where you queue: the platform in front of the bottom car
// where the wheel's car k is (angle round the hub, 0 = level with it on the east side), at time t
const wheelAngle = (k, t) => TAU * (t / WHEEL.rev + k / WHEEL.n) - Math.PI / 2;
// the carousel's drum and the wheel's legs are in the way; the booths are solids (props.js)
const fairBlocked = (x, y, pad = 0) => Math.hypot(rel(x - CAROUSEL.x), rel(y - CAROUSEL.y)) < CAROUSEL.r + pad ||
  Math.abs(rel(x - WHEEL.x)) < 0.35 + pad && Math.abs(rel(y - WHEEL.y)) < 0.35 + pad ||
  [-1, 1].some(sx => [-1, 1].some(sy => Math.hypot(rel(x - WHEEL.x - sx * 0.95), rel(y - WHEEL.y - sy * 0.42)) < 0.06 + pad)); // (the wheel's A-frame feet, round)
// piers: walkable decks out over the water [x0, y0, x1, y1]; wider docks along the industrial shore
const PIERS = [[FAIR.x0, FAIR.y0, FAIR.x1, FAIR.y1]];
// the marina, on the industrial shore west of the island: a jetty straight out from the promenade, two long finger
// piers across it and a T at the end. Boats lie in the slips along the fingers (boats.js says whose they are), and
// the marina office stands on the promenade at the foot of the jetty
let MARINA_BX = 13, MARINA = { x: MARINA_BX * 8 + 4, y0: SHORE_S * 8 + 3, fingers: [SHORE_S * 8 + 7, SHORE_S * 8 + 10], end: SHORE_S * 8 + 12.6, reach: 3.3 };
MARINA.office = { x: MARINA.x - 2.2, y: SHORE_S * 8 + 3.55 };
const MARINA_HEAD = [MARINA.x - 2, MARINA.end - .9, MARINA.x + 2, MARINA.end];
for (const p of [[MARINA.x - 0.2, MARINA.y0, MARINA.x + 0.2, MARINA.end], MARINA_HEAD,
  ...MARINA.fingers.map(fy => [MARINA.x - MARINA.reach, fy - 0.15, MARINA.x + MARINA.reach, fy + 0.15])]) PIERS.push(Object.assign(p, { marina: true }));
const inMarina = (x, y) => Math.abs(rel(x - MARINA.x)) < MARINA.reach + 1.2 && rel(y - MARINA.y0) > -1.2 && rel(y - MARINA.end) < 0.8;
for (let bx = 0; bx < NB; bx++) {
  if (BRIDGE_X.includes(bx) || bx === ISLE_BX || bx === MARINA_BX) continue;
  const dock = districtOf(bx, SHORE_S - 1) === 'industrial';
  if (dock && hash(bx, 4, 43) < 0.5) PIERS.push([bx * 8 + 3.6, SHORE_S * 8 + 3, bx * 8 + 6.4, SHORE_S * 8 + 11]);
  else if (hash(bx, 5, 43) < 0.35 && bx !== FAIR_BX) PIERS.push([bx * 8 + 4.6, SHORE_S * 8 + 3, bx * 8 + 5.4, SHORE_S * 8 + 13]);
  if (hash(bx, 6, 43) < 0.25) PIERS.push([bx * 8 + 4.6, N + SHORE_N * 8 - 9, bx * 8 + 5.4, N + SHORE_N * 8 + 5]);
}
function onPier(x, y) {
  // Ground shading calls this for thousands of cells. Index the rectangles directly:
  // destructuring in a some() callback creates an iterator for every candidate pier.
  if (worldReady) {
    for (let n = 0; n < PIERS.length; n++) {
      const p = PIERS[n];
      if (x >= p[0] && x < p[2] && y >= p[1] && y < p[3]) return true;
    }
  } else {
    for (let n = 0; n < PIERS.length; n++) {
      const p = PIERS[n];
      if (worldCoord(x - p[0]) < p[2] - p[0] && worldCoord(y - p[1]) < p[3] - p[1]) return true;
    }
  }
  return onFootbridge(x, y) || onCauseway(x, y);
}
const seaAt = (wx, wy) => {
  // Only membership is needed here, rather than the exact distance to every coast.
  if (worldReady) return !onIsland(wx, wy) && !onAirport(wx, wy) &&
    !onCityIsland(wx, wy) && !wildIslandAt(wx, wy);
  const y = worldCoord(wy);
  return (y > shoreS(wx) || y < shoreN(wx)) && !onIsland(wx, wy) && !onAirport(wx, wy);
};
// ---- the Botanical Gardens: a walled garden over three blocks by two (the streets inside it are gone). In garden
// coordinates gx, gy (cells from its north-west inside corner): a lake to the east with a jetty for the swan boats,
// the glass conservatory to the north-west, the aviary to the south-west, enclosures, winding gravel paths between.
const GARDEN = { x0: 7 * 8 + 2, y0: 10 * 8 + 2, w: 22, h: 14 };
const gardenLocal = (x, y) => [worldCoord(x) - GARDEN.x0, worldCoord(y) - GARDEN.y0];
const inGardens = (x, y) => { const gx = worldCoord(x) - GARDEN.x0, gy = worldCoord(y) - GARDEN.y0; return gx >= 0 && gy >= 0 && gx < GARDEN.w && gy < GARDEN.h; };
const LAKE = { x: 15, y: 8.2, rx: 4.6, ry: 3.4 };
function gardenLakeEdge(gx, gy) { // how far inside the lake's shore (gx, gy) is (cells, roughly); negative on land
  const ex = (gx - LAKE.x) / LAKE.rx, ey = (gy - LAKE.y) / LAKE.ry, ang = Math.atan2(ey, ex);
  const r = 1 + 0.12 * Math.sin(3 * ang + 1) + 0.07 * Math.sin(5 * ang + 2);
  return (r - Math.hypot(ex, ey)) * Math.min(LAKE.rx, LAKE.ry);
}
const JETTY = { gx0: 9.3, gx1: 11.6, gy: 8.2, hw: 0.18 }; // a wooden jetty out from the west shore
const onJetty = (gx, gy) => gx > JETTY.gx0 && gx < JETTY.gx1 && Math.abs(gy - JETTY.gy) < JETTY.hw;
const gardenLake = (x, y) => { if (!inGardens(x, y)) return false; const [gx, gy] = gardenLocal(x, y); return gardenLakeEdge(gx, gy) > 0 && !onJetty(gx, gy); };
// the paths: gravel, 2.5m wide, winding between the four gates and round the lake (garden coordinates)
const GARDEN_PATHS = [
  [[11, 0], [10.4, 2.2], [8.2, 4.4], [7.6, 6.6], [8.4, 8.2], [10, 8.2]],                 // north gate, past the conservatory, to the jetty
  [[0, 7], [2.6, 6.8], [5.2, 7.6], [7.6, 6.6]],                                          // the west gate
  [[11, 14], [10.4, 12.2], [8.6, 10.6], [8.4, 8.2]],                                     // the south gate
  [[22, 7], [20.6, 6.4], [20.4, 3.6], [17.2, 3.4], [13.2, 3.6], [10.4, 2.2]],           // the east gate, round the top of the lake
  [[20.6, 6.4], [21, 9.6], [19.6, 12.4], [15.4, 12.8], [11.6, 12.6], [10.4, 12.2]],     // and round the bottom
  [[4.2, 4.6], [5.2, 7.6], [4.6, 8.6]],                                                  // the conservatory door to the aviary door
];
function gardenPathDist(gx, gy) {
  let best = Infinity;
  for (const pl of GARDEN_PATHS) for (let k = 1; k < pl.length; k++) {
    const [ax, ay] = pl[k - 1], [bx, by] = pl[k], vx = bx - ax, vy = by - ay, t = clamp(((gx - ax) * vx + (gy - ay) * vy) / (vx * vx + vy * vy), 0, 1);
    best = Math.min(best, Math.hypot(gx - ax - vx * t, gy - ay - vy * t));
  }
  return best;
}
const GARDEN_GATES = [[11, 0, 'h'], [11, 14, 'h'], [0, 7, 'v'], [22, 7, 'v']]; // gx, gy of each gate's middle, and which way the railing runs
const gardensOpen = t => t >= 8 && t < 20;
// the two glass houses: cells of the map, with a shop each for their doors (STY 18 the conservatory, 19 the aviary)
const GLASSHOUSES = [{ word: 'CONSERVATORY', gx0: 2, gy0: 1, gx1: 6, gy1: 3, h: 1.1, dome: 1.6, sty: 18, fee: 5, door: [4.5, 4] },
                     { word: 'AVIARY', gx0: 2, gy0: 9, gx1: 4, gy1: 11, h: 0.9, dome: 1.2, sty: 19, fee: 0, door: [3.5, 9] }];
// open water you can't walk or drive on (park ponds are separate, see inPond)
const isWater = (wx, wy) => seaAt(wx, wy) && !(ROAD[idx(Math.floor(wx), Math.floor(wy))]) && !onPier(wx, wy) || gardenLake(wx, wy);

// ---- buildings: N x N cell heights (1 = 10m), facade style, per-lot seed and shop
// STY 0 office, 1 glass, 2 brick, 7 tenement, 8 warehouse, 9 brownstone, 10 chinatown shophouse;
// 3-6 are landmarks and construction (clock tower, cathedral, video-screen tower, steel frame)
let map = new Float32Array(N * N), STY = new Uint8Array(N * N), SEED = new Float32Array(N * N), SHOP = new Array(N * N);
const LANDMARK_TYPES = ['clock', 'cathedral', 'screens', 'radio'], landmarkOf = new Map();
for (let by = 0, n = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++)
  if (blockKind(bx, by) === 'landmark') landmarkOf.set(bi(bx, by), LANDMARK_TYPES[n++ % 4]);
function setCells(bx, by, x0, y0, x1, y1, h, sty) { // block-local cell rectangle [x0..x1] x [y0..y1]
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = idx(bx * 8 + x, by * 8 + y); map[i] = h; STY[i] = sty; }
}
// how a district cuts its 6x6 block into lots: lot index for block-local cell (x, y) in 2..7
const LOTS = {
  grid: (x, y) => ((y - 2) / 3 | 0) * 2 + ((x - 2) / 3 | 0),           // 2x2 lots of 3x3
  rows: (x, y) => ((y - 2) / 3 | 0) * 3 + ((x - 2) / 2 | 0),           // 3x2 narrow row houses, 2 wide
  whole: () => 0,                                                    // one big building
  halves: (x, y) => (y - 2) / 3 | 0,                                 // two long sheds
};
// per district: lot layout (by block hash), height (by lot hash) and facade style
const BUILD = {
  downtown: { lots: h => h < 0.25 ? LOTS.whole : LOTS.grid, height: (h, w) => 5 + Math.floor(h ** 1.4 * (w ? 13 : 10)), sty: s => s < 0.45 ? 1 : s < 0.8 ? 0 : 14 },
  midtown: { lots: () => LOTS.grid, height: h => 1 + Math.floor(h ** 2 * 8), sty: s => [0, 1, 2, 7, 14, 15, 16, 2][s * 8 | 0] },
  chinatown: { lots: () => LOTS.rows, height: h => 2 + Math.floor(h * 3.5), sty: s => s < 0.75 ? 10 : 7 },
  industrial: { lots: h => h < 0.5 ? LOTS.whole : LOTS.halves, height: h => 1 + Math.round(h * 2) / 2, sty: s => s < 0.75 ? 8 : s < 0.9 ? 15 : 2 },
  brownstones: { lots: () => LOTS.rows, height: h => 1.3 + Math.round(h * 5) / 10, sty: s => s < 0.75 ? 9 : s < 0.9 ? 16 : 2 },
  shotengai: { lots: () => LOTS.rows, height: h => 1.6 + Math.round(h * 6) / 4, sty: () => 17 }, // narrow, 16-30m, every one with signs
  belle: { lots: h => h < 0.3 ? LOTS.whole : h < 0.65 ? LOTS.halves : LOTS.grid, height: h => 2.2 + Math.floor(h * 2.4), sty: () => 24 },
};
// the Shotengai's streets have a roof over them (city-render.js draws it, from underneath)
const ARCADE_Z = 0.62; // 6m up
// Cache one facade-to-facade span per metre of shopping street. Missing lots,
// open squares and coastal edges have open sky, rather than unsupported roof panels.
const ARCADE_SPANS = new Map(), ARCADE_CELLS = new Map(), ARCADE_BLOCKS = new Set(); let arcadeSpanSize = 0;
function prepareArcadeSpans() {
  if(arcadeSpanSize===N)return;
  ARCADE_SPANS.clear();ARCADE_CELLS.clear();ARCADE_BLOCKS.clear();arcadeSpanSize=N;
  for(let by=0;by<NB;by++)for(let bx=0;bx<NB;bx++)if(districtOf(bx,by)==='shotengai')
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)ARCADE_BLOCKS.add(bi(bx+dx,by+dy));
}
function arcadeSpanFor(ns, lane, along) {
  prepareArcadeSpans();
  const key=(ns?'v':'h')+lane+','+along;
  if(ARCADE_SPANS.has(key))return ARCADE_SPANS.get(key);
  const at=(cross)=>ns?idx(cross,along):idx(along,cross);
  const cx=ns?lane+1:along+.5,cy=ns?along+.5:lane+1;
  let span=null;
  if(ROAD[at(lane)] && districtAt(cx,cy)==='shotengai') {
    let lo=lane-1,hi=lane+2;
    while(lo>=lane-3 && !(map[at(lo)]>=ARCADE_Z))lo--;
    while(hi<=lane+4 && !(map[at(hi)]>=ARCADE_Z))hi++;
    if(lo>=lane-3 && hi<=lane+4) {
      // Border roads belong to one district, but their opposite facade may
      // belong to another. Keep the canopy between two Shotengai buildings.
      let clear=[lo,hi].every(q=>districtAt(ns?q+.5:along+.5,ns?along+.5:q+.5)==='shotengai');
      for(let q=lo+1;clear&&q<hi;q++) {
        const x=ns?q+.5:along+.5,y=ns?along+.5:q+.5;
        if(map[at(q)] || isWater(x,y)) {clear=false;break;}
      }
      if(clear)span={ns,lo:lo+1,hi,along};
    }
  }
  ARCADE_SPANS.set(key,span);return span;
}
function arcadeSpanAt(x,y) {
  x=worldCoord(x);y=worldCoord(y);
  prepareArcadeSpans();
  if(worldReady&&!inWorldGrid(x,y) || !ARCADE_BLOCKS.has(bi(Math.floor(x/8),Math.floor(y/8))))return null;
  const cell=idx(Math.floor(x),Math.floor(y));
  if(ARCADE_CELLS.has(cell))return ARCADE_CELLS.get(cell);
  if(map[cell])return null;
  for(const ns of [true,false]) {
    const cross=ns?x:y,along=Math.floor(ns?y:x),lane=Math.round((cross-1)/8)*8;
    if(Math.abs(cross-lane-1)>4)continue;
    const span=arcadeSpanFor(ns,lane,along);
    if(span && cross>=span.lo && cross<span.hi){ARCADE_CELLS.set(cell,span);return span;}
  }
  ARCADE_CELLS.set(cell,null);return null;
}
const arcadeAt = (x,y) => !!arcadeSpanAt(x,y);
for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) {
  const kind = blockKind(bx, by), lm = landmarkOf.get(bi(bx, by));
  if (lm === 'clock') setCells(bx, by, 4, 4, 5, 5, 12, 3);
  if (lm === 'cathedral') { setCells(bx, by, 3, 4, 6, 7, 3, 4); setCells(bx, by, 3, 3, 3, 3, 8, 4); setCells(bx, by, 6, 3, 6, 3, 8, 4); }
  if (lm === 'screens') setCells(bx, by, 3, 3, 6, 6, 6, 5);
  if (kind === 'construction') setCells(bx, by, 2, 2, 4, 4, 3 + (hash(bx, by, 96) * 3 | 0), 6);
  if (kind) continue;
  const dist = DIST[bi(bx, by)], B = BUILD[dist], layout = B.lots(hash(bx, by, 31)), lotShop = [];
  for (let y = 2; y < 8; y++) for (let x = 2; x < 8; x++) {
    const li = layout(x, y), k = bi(bx, by) * 8 + li, i = idx(bx * 8 + x, by * 8 + y);
    map[i] = B.height(hash(k, 1, 3), layout === LOTS.whole);
    STY[i] = B.sty(hash(k, 11, 3));
    SEED[i] = hash(k, 5, 3);
    SHOP[i] = lotShop[li] || (lotShop[li] = shopOf(SEED[i], dist));
  }
}

// A street that went between two built-up blocks doesn't leave a 20m gap: the buildings on one side grow into half
// of it, leaving a 10m lane between them (walkable, unlit, no traffic).
function copyCell(from, to) { map[to] = map[from]; STY[to] = STY[from]; SEED[to] = SEED[from]; SHOP[to] = SHOP[from]; }
for (const [bx, by, o] of removed) {
  if (o === 'v' && !blockKind(bx - 1, by) && !blockKind(bx, by))
    for (let y = by * 8 + 2; y < by * 8 + 8; y++) { const from = idx(bx * 8 - 1, y); if (map[from]) copyCell(from, idx(bx * 8, y)); }
  if (o === 'h' && !blockKind(bx, by - 1) && !blockKind(bx, by))
    for (let x = bx * 8 + 2; x < bx * 8 + 8; x++) { const from = idx(x, by * 8 - 1); if (map[from]) copyCell(from, idx(x, by * 8)); }
}
for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) { // a crossing nothing uses any more: its corner fills in too
  const from = idx(bx * 8 - 1, by * 8 - 1);
  if (!degree(bx, by) && map[from] && !blockKind(bx - 1, by - 1) && map[idx(bx * 8, by * 8 + 2)] !== undefined) copyCell(from, idx(bx * 8, by * 8));
}

// ---- emergency services: police stations, fire stations and hospitals, where the emergency vehicles live (see
// stepEmergency). Each takes the lot on the north-west corner of a built-up block, fronting the street along the
// block's north side, its vehicle parked at the kerb out front: x, y = that parking spot (lane = the lane beside it).
// They're their own buildings, not the district's: STY 11 police (grey stone, 4-5 floors), 12 fire station (red
// brick, 2-3 floors, a hose tower at the back), 13 hospital (a white tower with a helipad, sh.pad = its middle).
const SERVICE_BUILD = { police: { sty: 11, h: 1.5 }, fire: { sty: 12, h: 1.05 }, amb: { sty: 13, h: 3.6 } };
const BASE_KINDS = { police: { word: 'POLICE', neon: BLUE, n: 4, title: 'Police station' },
                     fire: { word: 'FIRE DEPT', neon: RED, n: 3, title: 'Fire station' },
                     amb: { word: 'HOSPITAL', neon: WHITE, n: 3, title: 'Hospital' } };
const SERVICES = [];
{
  const cand = [];
  for (let by = SHORE_N + 2; by < SHORE_S - 1; by++) for (let bx = 0; bx < NB; bx++)
    if (!blockKind(bx, by) && !(bx === GRAND_HOTEL.bx && by === GRAND_HOTEL.by) && hseg(bx, by) && by !== EL_ROW && SHOP[idx(bx * 8 + 3, by * 8 + 2)]) cand.push([hash(bx, by, 81), bx, by]);
  cand.sort((p, q) => p[0] - q[0]);
  const gap = (b, bx, by) => Math.hypot(relB(b.bx - bx), b.by - by);
  for (const kind in BASE_KINDS) {
    const K_ = BASE_KINDS[kind];
    for (const [, bx, by] of cand) {
      if (SERVICES.filter(b => b.kind === kind).length >= K_.n) break;
      if (SERVICES.some(b => gap(b, bx, by) < (b.kind === kind ? 8 : 3))) continue;
      const sh = SHOP[idx(bx * 8 + 3, by * 8 + 2)]; // the lot's shop, shared by all its cells (lanes included)
      const lot = [];
      for (let y = by * 8; y < by * 8 + 8; y++) for (let x = bx * 8; x < bx * 8 + 8; x++) if (SHOP[idx(x, y)] === sh) lot.push([x, y]);
      if (kind !== 'amb' && lot.length > 12) continue; // a whole block is too big for a police or fire station
      Object.assign(sh, { kind: SHOP_LIT, word: K_.word, neon: K_.neon, base: kind, hours: [0, 24] });
      const B_ = SERVICE_BUILD[kind];
      for (const [x, y] of lot) { map[idx(x, y)] = B_.h; STY[idx(x, y)] = B_.sty; }
      if (kind === 'fire') { // the hose tower, at the back corner of the lot
        const [tx, ty] = lot.reduce((b, c) => c[1] - c[0] * 0.1 > b[1] - b[0] * 0.1 ? c : b);
        map[idx(tx, ty)] = 2.1;
      }
      if (kind === 'amb') sh.pad = [lot.reduce((s, c) => s + c[0], 0) / lot.length + 0.5, lot.reduce((s, c) => s + c[1], 0) / lot.length + 0.5];
      const frontY = Math.min(...lot.map(c => c[1])), front = lot.filter(c => c[1] === frontY);
      const doorX = (Math.min(...front.map(c => c[0])) + Math.max(...front.map(c => c[0])) + 1) / 2;
      // Keep a broad path straight out of hospital doors, including the recovery exit. Other services stay nearby.
      const offsets = kind === 'amb' ? [2.1, -2.1, 1, -1] : [0.9, -0.9, 1.4, -1.4];
      const parkingX = offsets.map(off => doorX + off).find(x => [3.5, 6.5].every(s => Math.abs(x - bx * 8 - s) >= 0.5));
      SERVICES.push({ kind, bx, by, x: parkingX, y: frontY - 0.26,
        door: [doorX, frontY - 0.12], lane: by * 8 + 1.4, out: false });
    }
  }
}

// The district's anchor: a full city block in pale stone, with a taller central lantern room for its copper dome.
{
  const sh = GRAND_HOTEL.sh = { kind: SHOP_LIT, word: 'GRAND HOTEL', neon: YEL, glyphs: '#', hours: [0, 24], grandHotel: true };
  for (let y = 2; y <= 7; y++) for (let x = 2; x <= 7; x++) {
    const tower = x >= 4 && x <= 5 && y >= 4 && y <= 5, upper = x >= 3 && x <= 6 && y >= 3 && y <= 6;
    const i = idx(GRAND_HOTEL.bx * 8 + x, GRAND_HOTEL.by * 8 + y);
    map[i] = tower ? 3.75 : upper ? 3.15 : 2.7; STY[i] = 25; SHOP[i] = sh; SEED[i] = 0.5;
  }
}

// ---- the aquarium: the south half of the block across the shore road from the Sunset Pier, one building, its
// front on the promenade (aquarium.js has the inside, and the fish in its windows)
const AQUARIUM = { bx: FAIR_BX, by: SHORE_S - 1, x0: FAIR_BX * 8 + 2, x1: FAIR_BX * 8 + 8, doorU: FAIR_BX * 8 + 5 };
{
  const sh = AQUARIUM.sh = { kind: SHOP_LIT, word: 'AQUARIUM', neon: CYAN, glyphs: 'o#=@', hours: hoursOf('AQUARIUM'), aqua: true };
  for (let y = 5; y <= 7; y++) for (let x = 2; x <= 7; x++) { const i = idx(AQUARIUM.bx * 8 + x, AQUARIUM.by * 8 + y); map[i] = 1.8; STY[i] = 2; SHOP[i] = sh; }
}

// ---- the casino: downtown, on the block just south of the plaza, its doors facing the plaza across the street (casino.js
// has its front and its inside)
const CASINO = { bx: 15, by: 15 };
{
  const sh = CASINO.sh = { kind: SHOP_NEON, word: 'CASINO', neon: YEL, glyphs: '7$o*', hours: hoursOf('CASINO'), casino: true };
  for (let y = 2; y <= 5; y++) for (let x = 2; x <= 7; x++) { const i = idx(CASINO.bx * 8 + x, CASINO.by * 8 + y); map[i] = 2.6; STY[i] = 20; SHOP[i] = sh; SEED[i] = 0.5; }
}

// ---- the stock exchange: next door to the casino, facing the plaza too (exchange.js)
const EXCHANGE = { bx: 16, by: 15 };
{
  const sh = EXCHANGE.sh = { kind: SHOP_LIT, word: 'EXCHANGE', neon: GREEN, glyphs: '$%#', hours: hoursOf('EXCHANGE'), exchange: true };
  for (let y = 2; y <= 5; y++) for (let x = 2; x <= 7; x++) { const i = idx(EXCHANGE.bx * 8 + x, EXCHANGE.by * 8 + y); map[i] = 3.2; STY[i] = 21; SHOP[i] = sh; SEED[i] = 0.5; }
}

// ---- the museum: downtown, across the street from the plaza, a copper dome over the middle of it (museum.js)
const MUSEUM = { bx: 14, by: 16 };
{
  const sh = MUSEUM.sh = { kind: SHOP_LIT, word: 'MUSEUM', neon: WHITE, glyphs: '#', hours: [10, 18], fee: 10, museum: true };
  for (let y = 2; y <= 7; y++) for (let x = 2; x <= 7; x++) { const i = idx(MUSEUM.bx * 8 + x, MUSEUM.by * 8 + y); map[i] = x >= 4 && x <= 5 && y >= 4 && y <= 5 ? 3.4 : 1.32; STY[i] = 23; SHOP[i] = sh; SEED[i] = 0.5; }
}

// ---- the Yards ground (stadium.js): two blocks, the street between them gone. A ring of stands 15m high round the
// pitch (low inside, so you see the grass from the el or the air), the gates on the south front, onto the street.
// Cell coordinates: x along the pair of blocks, 14 cells (140m), y 6 cells (60m); STY 26
const STADIUM_SITE = { bx: 17, by: 7 };
{
  const sh = STADIUM_SITE.sh = { kind: SHOP_LIT, word: 'THE YARDS GROUND', neon: RED, glyphs: '#', hours: [0, 24], stadium: true };
  const x0 = STADIUM_SITE.bx * 8 + 2, x1 = STADIUM_SITE.bx * 8 + 15, y0 = STADIUM_SITE.by * 8 + 2, y1 = STADIUM_SITE.by * 8 + 7;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = idx(x, y), ring = x === x0 || x === x1 || y === y0 || y === y1;
    map[i] = ring ? (y === y0 ? 1.7 : 1.35) : .03; STY[i] = 26; SHOP[i] = sh; SEED[i] = hash(x, y, 2301); // (the main stand, on the north side, the tallest)
  }
}

// ---- the Velvet Rope, a strip club in midtown (stripclub.js)
const CLUB = { bx: 8, by: 2 };
{
  const sh = CLUB.sh = { kind: SHOP_NEON, word: 'VELVET', neon: MAG, glyphs: 'X*', hours: hoursOf('VELVET'), fee: 20, club: true };
  for (let y = 2; y <= 5; y++) for (let x = 2; x <= 7; x++) { const i = idx(CLUB.bx * 8 + x, CLUB.by * 8 + y); map[i] = 1.6; STY[i] = 22; SHOP[i] = sh; SEED[i] = 0.5; }
}

// the glass houses go up in the Gardens
for (const gh of GLASSHOUSES) {
  const sh = gh.sh = { kind: SHOP_LIT, word: gh.word, neon: GREEN, glyphs: '%*@', hours: [9, 19], fee: gh.fee, glass: gh.sty };
  for (let gy = gh.gy0; gy <= gh.gy1; gy++) for (let gx = gh.gx0; gx <= gh.gx1; gx++) {
    const i = idx(GARDEN.x0 + gx, GARDEN.y0 + gy), mid = gx > gh.gx0 && gx < gh.gx1 && gy > gh.gy0 && gy < gh.gy1;
    map[i] = mid || gh.gx1 - gh.gx0 === 2 && gx === gh.gx0 + 1 && gy === gh.gy0 + 1 ? gh.dome : gh.h; STY[i] = gh.sty; SHOP[i] = sh; SEED[i] = 0.5;
  }
}

// ---- gas stations: a few corner lots (the north-east one of a built-up block, streets along its north and east sides)
// are a forecourt instead of a building: a canopy over two pump islands with a lane either side of each, the shop a low
// building along the back. It's on the kerb side of the cars going north up the side street and west along the main
// one: now and then one of them pulls in, fills up, and pulls back out onto the main street (gas.js).
// Measured from the forecourt's north-west corner (x0, y0), 3 cells wide and 2 deep, the shop the row of cells behind:
// lanes = the middle of each lane (a car fills up with its middle at slotX, its filler cap by the pump), islands = the
// middle of each island, from ix0 to ix1, its pump at pumpX
const GAS = { lanes: [0.42, 1.02, 1.62], islands: [0.72, 1.32], ix0: 1.1, ix1: 1.9, pumpX: 1.5, slotX: 1.37, h: 0.38 };
const GAS_BRANDS = [['ANSI OIL', RED], ['APEX', BLUE], ['NOVA', GREEN], ['SUNSTOP', YEL], ['ROCKET', ORANGE], ['METRO', CYAN]];
let GAS_STATIONS = [], GAS_CELL = new Uint8Array(N * N); // (1: forecourt, 2: the shop)
{
  const taken = new Set([...SERVICES, GRAND_HOTEL, AQUARIUM, CASINO, EXCHANGE, MUSEUM, CLUB].map(b => bi(b.bx, b.by))), cand = [];
  for (let by = SHORE_N + 2; by < SHORE_S - 1; by++) for (let bx = 0; bx < NB; bx++) {
    const d = DIST[bi(bx, by)];
    if (blockKind(bx, by) || !hseg(bx, by) || !vseg(bx + 1, by) || by === EL_ROW || taken.has(bi(bx, by))) continue;
    if (!['midtown', 'industrial', 'brownstones', 'downtown'].includes(d)) continue;
    let built = true;
    for (let y = 2; y <= 4; y++) for (let x = 5; x <= 7; x++) if (!map[idx(bx * 8 + x, by * 8 + y)]) built = false;
    if (built) cand.push([hash(bx, by, 85) * (d === 'downtown' ? 2.5 : 1), bx, by]); // (fewer downtown)
  }
  cand.sort((p, q) => p[0] - q[0]);
  for (const [, bx, by] of cand) {
    if (GAS_STATIONS.length >= 6) break;
    if (GAS_STATIONS.some(s => Math.hypot(relB(s.bx - bx), s.by - by) < 6)) continue;
    const k = GAS_STATIONS.length, [brand, col] = GAS_BRANDS[k % GAS_BRANDS.length];
    const sh = { kind: SHOP_LIT, word: 'GAS', neon: col, glyphs: 'o#=@', hours: hoursOf('GAS') };
    const st = sh.gas = { k, bx, by, x0: bx * 8 + 5, y0: by * 8 + 2, brand, col, price: 3.09 + Math.round(hash(bx, by, 86) * 60) / 100 }; // (no way back to sh: shop records stay plain data)
    for (let y = 2; y <= 4; y++) for (let x = 5; x <= 7; x++) {
      const i = idx(bx * 8 + x, by * 8 + y), shop = y === 4;
      map[i] = shop ? GAS.h : 0; STY[i] = shop ? 2 : 0; SHOP[i] = shop ? sh : null; SEED[i] = shop ? 0.5 : 0; GAS_CELL[i] = shop ? 2 : 1;
    }
    GAS_STATIONS.push(st);
  }
}
const onForecourt = (x, y) => GAS_CELL[idx(Math.floor(x), Math.floor(y))] === 1;
const gasStationAt = (x, y) => GAS_STATIONS.find(s => s.bx === worldBlock(Math.floor(x / 8)) && s.by === worldBlock(Math.floor(y / 8)));

// Belle Époque: preserve flat roofs with public access. Other buildings have recessed courts / clipped wings
// and a real mansard above the masonry. A lot's material and vines are stable across all its faces.
const BELLE_BUILDINGS = [];
let BELLE_ROOF_CELLS = new Array(N * N);
{
  const lots = new Map();
  for (let i = 0; i < map.length; i++) if (map[i] && STY[i] === 24) {
    const sh = SHOP[i];
    if (!lots.has(sh)) lots.set(sh, []);
    lots.get(sh).push(i);
  }
  for (const [sh, cells] of lots) {
    const x0 = Math.min(...cells.map(i => i % N)), x1 = Math.max(...cells.map(i => i % N)) + 1;
    const y0 = Math.min(...cells.map(i => Math.floor(i / N))), y1 = Math.max(...cells.map(i => Math.floor(i / N))) + 1;
    const seed = SEED[cells[0]], access = sh.kind === SHOP_APTS || sh.word === 'HOTEL' || sh.word === 'MOTEL';
    const b = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, x0, x1, y0, y1, h: map[cells[0]], seed, access, material: Math.floor(seed * 5), ivy: fract(seed * 91) < 0.38, balconies: fract(seed * 77) < 0.62 };
    sh.belle = b;
    if (!access) for (const i of cells) {
      const x = i % N, y = Math.floor(i / N);
      const corner = x === x0 && y === y0 || x === x1 - 1 && y === y1 - 1;
      const court = x1 - x0 >= 5 && x >= x0 + 2 && x < x1 - 2 && y < y0 + 2;
      if (corner || court) { map[i] = 0; SHOP[i] = null; STY[i] = 0; }
    }
    BELLE_BUILDINGS.push({ ...b, sh });
  }
}
function belleRoofHeight(x, y) {
  const b = BELLE_ROOF_CELLS[idx(Math.floor(x), Math.floor(y))];
  if (!b || b.access) return 0;
  let inset = 0;
  for (const r of b.roofRects)
    inset = Math.max(inset, Math.min(x - r.x0, r.x1 - x, y - r.y0, r.y1 - y));
  return b.h + 0.45 * clamp(inset / 0.65, 0, 1);
}

function buildingMiddle(mx, my) { // the cell of (mx, my)'s building nearest its middle
  const sh = SHOP[idx(mx, my)], lot = [[mx, my]], seen = new Set([idx(mx, my)]);
  for (let n = 0; n < lot.length && lot.length < 80; n++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = lot[n][0] + dx, y = lot[n][1] + dy, k = idx(x, y);
    if (!seen.has(k) && SHOP[k] === sh) { seen.add(k); lot.push([x, y]); }
  }
  const cx = lot.reduce((s, c) => s + c[0], 0) / lot.length, cy = lot.reduce((s, c) => s + c[1], 0) / lot.length;
  return lot.reduce((b, c) => Math.hypot(c[0] - cx, c[1] - cy) < Math.hypot(b[0] - cx, b[1] - cy) - 1e-9 ? c : b);
}
// ---- street names, for talk, directions and the HUD
const ord = n => n + ((n % 100 / 10 | 0) === 1 ? 'TH' : [, 'ST', 'ND', 'RD'][n % 10] || 'TH');
let ST_NAMES = ['', 'BAYSIDE DR', 'KING ST', 'CANAL ST', 'MERCER ST', '5TH ST', 'GRAND ST', 'MOTT ST', 'HOUSTON ST', '9TH ST',
  'BLEECKER ST', 'SPRING ST', '12TH ST', 'BROOME ST', '14TH ST', 'WATER ST', 'PEARL ST', '17TH ST', 'HUDSON ST', 'BANK ST',
  '20TH ST', 'FRONT ST', 'DOCK ST', '23RD ST', 'HARBOR ST', 'WATERFRONT DR'];
let AVE_NAMES = Array.from({ length: NB }, (_, bx) => bx === 16 ? 'BROADWAY' : ord(bx < 16 ? bx + 1 : bx) + ' AVE');
const BRIDGE_NAMES = { 9: 'IRON BRIDGE', 22: 'HARBOR BRIDGE' };
function streetName(wx, wy) { // '' when not on a street
  const x = Math.floor(wx), y = Math.floor(wy), r = ROAD[idx(x, y)], bx = (x >> 3) & (NB - 1), by = (y >> 3) & (NB - 1);
  const ave = onBridge(bx, by) ? BRIDGE_NAMES[bx] : AVE_NAMES[bx];
  if (r !== 3) return r === 1 ? ave : r === 2 ? ST_NAMES[by] : '';
  const h = hseg(bx, by) || hseg(bx - 1, by), v = vseg(bx, by) || vseg(bx, by - 1);
  return h && v ? ST_NAMES[by] + ' & ' + ave : h ? ST_NAMES[by] : ave;
}
