// ===== where paint can go on a wall: not over its windows, doors, shopfronts or signs.
// A face's openings are found by asking the facade itself: it is drawn once at a grid of points (as if seen from just in
// front), and whatever isn't the wall's own colour (glass, lit rooms, doors, frames, signs) is an opening. The wall's
// colours are those covering a good share of the face; two-tone walls (brick with stone bands) are still wall. A speck
// on its own (a mortar line, a vent) doesn't count, and each opening gets a small margin round it.
// Murals then go on the biggest clear stretch of the upper wall (or not at all); the quick street tags slide along to bare wall or aren't painted; and your own can won't go on glass or a door.

const PAINT_GX = 32, PAINT_DZ = 0.03, PAINT_TOP = 2; // (samples across a cell's face; between samples up it; as high as it looks)
const PAINT_OPENING_BASES = new Set([CYAN, WARM, BLACK]); // (glass, a lit room, a dark doorway: never wall)
const PAINT_FACE_DIR = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
const paintMasks = new Map(); // face key -> { gz, open: Uint8Array (gz rows of PAINT_GX), mural }
let paintMaskBudget = 0, paintMaskT = -1;
const PAINT_MASKS_A_FRAME = 2; // (each is a few milliseconds: a wall seen for the first time waits a frame or two for its paint)
// While a frame's being drawn (soon), only this long goes on them, a column of samples at a time: a face it runs out on is
// carried on with next frame, from paintStarted. (Asked for any other way, one's finished there and then.)
const PAINT_MASK_MS = 1.5, paintStarted = new Map(); let paintClock = () => performance.now(), paintMaskSpent = 0;

// draw the facade at each grid point, from just in front of the face, in plain daylight (so a wall first seen at night
// isn't all dark: its unlit windows still glass, its wall still wall). Each sample is its colour (BG), 256 for none, 257 for a shop's rolled-down shutter
// from: one it had started on, { gz, bases, gx }; until: when to stop (at least one column's done)
function samplePaintFace(k, mx, my, face, from = null, until = Infinity) {
  const h = map[k], [fx, fy] = PAINT_FACE_DIR[face], side = face === 'N' || face === 'S', d = 0.8;
  const gz = Math.ceil(Math.min(h, PAINT_TOP) / PAINT_DZ), bases = from?.bases || new Uint16Array(PAINT_GX * gz); let gx = from?.gx || 0;
  const grid = [CH, COL, BG, ZB, ZBG, FL, LAMPL, NOGLOW]; // (painted into a cell of its own: another thread may be on the picture's first one)
  CH = [' ']; COL = new Uint8Array(1); BG = new Uint8Array(1); ZB = new Float32Array(1); ZBG = new Float32Array(1); FL = new Uint8Array(1); LAMPL = new Uint8Array(1); NOGLOW = new Uint8Array(1);
  const keep = [px, py, WH.wc, WH.dn, WH.sl, WH.live, day, night, dusk, amb, lampsOn, litT, tod];
  tod = 12; day = 1; night = 0; dusk = 0; amb = 1; lampsOn = 0; litT = 2; // (noon, every window dark, every shop's shutters up)
  WH.live = false; px = mx + 0.5 + fx * d; py = my + 0.5 + fy * d; WH.dn = d; WH.sl = 0;
  const shutter = shopShutter; let shut = false; // (a rolled-down shutter is fair game, whatever its colours: a sample it drew is wall)
  shopShutter = (...a) => (shut = shutter(...a));
  try {
    do {
      const wc = (side ? mx : my) + (gx + 0.5) / PAINT_GX, u = (side ? (face === 'N' ? -1 : 1) : face === 'W' ? 1 : -1) * wc;
      WH.wc = wc;
      for (let g = 0; g < gz; g++) { BG[0] = NONE; CH[0] = ' '; shut = false; baseFacade(0, u, 0.01, (g + 0.5) * PAINT_DZ, h, d, side, mx, my, 1, wc); bases[g * PAINT_GX + gx] = shut ? PAINT_SHUTTER : BG[0] === NONE ? 256 : BG[0]; }
    } while (++gx < PAINT_GX && (until === Infinity || paintClock() < until));
  } finally {
    shopShutter = shutter;
    [CH, COL, BG, ZB, ZBG, FL, LAMPL, NOGLOW] = grid;
    [px, py, WH.wc, WH.dn, WH.sl, WH.live, day, night, dusk, amb, lampsOn, litT, tod] = keep;
  }
  return { gz, bases, gx };
}
// a sample's kind of colour: its base, and dark, mid or bright (a dark doorway or a deck's gaps are grey too, but dark)
const PAINT_SHUTTER = 257;
const paintTone = v => v === PAINT_SHUTTER ? -2 : v === 256 ? -1 : (v >> 4) * 3 + ((v & 15) < 5 ? 0 : (v & 15) < 10 ? 1 : 2);
// which samples are openings: not one of the wall's colours; specks on their own dropped, then a margin round the rest
function paintOpenings(gz, bases) {
  const n = bases.length, count = new Map(), tones = new Int16Array(n);
  for (let j = 0; j < n; j++) { const t = tones[j] = paintTone(bases[j]); count.set(t, (count.get(t) || 0) + 1); }
  const wall = new Set([...count].filter(([t, c]) => c >= n * 0.12 && t >= 0 && !PAINT_OPENING_BASES.has(Math.floor(t / 3)) && t % 3 > 0).map(([t]) => t)); // (never a dark tone: in daylight, a wall isn't dark)
  const raw = new Uint8Array(n), open = new Uint8Array(n);
  for (let j = 0; j < n; j++) raw[j] = wall.has(tones[j]) || tones[j] === -2 ? 0 : 1;
  const at = (x, z) => x >= 0 && x < PAINT_GX && z >= 0 && z < gz ? raw[z * PAINT_GX + x] : 0;
  const kept = new Uint8Array(n);
  for (let z = 0; z < gz; z++) for (let x = 0; x < PAINT_GX; x++) {
    if (!raw[z * PAINT_GX + x]) continue;
    let near = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) near += at(x + a, z + b);
    if (near >= 2) kept[z * PAINT_GX + x] = 1;
  }
  for (let z = 0; z < gz; z++) for (let x = 0; x < PAINT_GX; x++) {
    let o = 0;
    for (let a = -1; a <= 1 && !o; a++) for (let b = -1; b <= 1 && !o; b++) { const xx = x + a, zz = z + b; if (xx >= 0 && xx < PAINT_GX && zz >= 0 && zz < gz && kept[zz * PAINT_GX + xx]) o = 1; }
    open[z * PAINT_GX + x] = o;
  }
  return { open, wall: wall.size > 0 };
}
// the biggest clear rectangle of wall in rows z0..z1 (grid), as [x0, x1, g0, g1) in grid units, or null
function paintClearRect(open, gz, g0, g1) {
  const hgt = new Int32Array(PAINT_GX);
  let best = null, area = 0;
  for (let g = g0; g < g1; g++) {
    for (let x = 0; x < PAINT_GX; x++) hgt[x] = open[g * PAINT_GX + x] ? 0 : hgt[x] + 1;
    const st = [];
    for (let x = 0; x <= PAINT_GX; x++) { // (the largest rectangle under a histogram)
      const hh = x < PAINT_GX ? hgt[x] : 0;
      let start = x;
      while (st.length && st[st.length - 1][1] >= hh) {
        const [s, v] = st.pop(), a = v * (x - s);
        if (a > area) { area = a; best = [s, x, g - v + 1, g + 1]; }
        start = s;
      }
      st.push([start, hh]);
    }
  }
  return best;
}
// a face's mask, worked out the first time it's needed (null if this frame's budget is spent: try again next frame)
const paintFaceKey = ([k, , , face]) => k * 4 + PAINT_FACE[face];
function paintMask(k, mx, my, face, soon = false) {
  const key = k * 4 + PAINT_FACE[face];
  let m = paintMasks.get(key);
  if (m) return m;
  if (gridAsking) return gridAsk({ face: [k, mx, my, face] }); // (columns shared between threads: they all get it at once, from the next frame. render-workers.js)
  if (T !== paintMaskT) { paintMaskT = T; paintMaskBudget = PAINT_MASKS_A_FRAME; paintMaskSpent = 0; }
  if (paintMaskBudget <= 0 || soon && paintMaskSpent >= PAINT_MASK_MS) return null;
  const began = paintClock(), done = samplePaintFace(k, mx, my, face, paintStarted.get(key), soon ? began + PAINT_MASK_MS - paintMaskSpent : Infinity);
  if (soon) paintMaskSpent += paintClock() - began;
  if (done.gx < PAINT_GX) { if (paintStarted.size > 60) paintStarted.delete(paintStarted.keys().next().value); paintStarted.set(key, done); return null; }
  paintStarted.delete(key); paintMaskBudget--;
  const { gz, bases } = done, { open, wall } = paintOpenings(gz, bases);
  m = { gz, open, wall, mural: undefined };
  if (paintMasks.size > 4000) paintMasks.delete(paintMasks.keys().next().value);
  paintMasks.set(key, m);
  return m;
}
// is (along 0..1 across the cell's face, in world terms; z up it) an opening?
function paintOpenAt(m, along, z) {
  const g = Math.floor(z / PAINT_DZ);
  if (g < 0 || g >= m.gz) return false;
  return m.open[g * PAINT_GX + clamp(Math.floor(along * PAINT_GX), 0, PAINT_GX - 1)] === 1;
}
// is a box of wall (along a0..a1, z z0..z1) clear of openings?
function paintClear(m, a0, a1, z0, z1) {
  const x0 = Math.max(0, Math.floor(a0 * PAINT_GX)), x1 = Math.min(PAINT_GX - 1, Math.floor(a1 * PAINT_GX));
  const g0 = Math.max(0, Math.floor(z0 / PAINT_DZ)), g1 = Math.min(m.gz - 1, Math.floor(z1 / PAINT_DZ));
  if (a0 < 0 || a1 > 1) return false;
  for (let g = g0; g <= g1; g++) for (let x = x0; x <= x1; x++) if (m.open[g * PAINT_GX + x]) return false;
  return true;
}
// where a face's mural goes, from z0 up to top: { a0, a1, z0, z1 } in world terms (across the cell's face, and up), or
// null for none: the biggest clear stretch of wall, if it's big enough for a picture. (Painting round the windows
// instead chopped the pictures into scraps: a wall that's mostly windows just doesn't get one.)
function muralPlace(m, z0, top) {
  if (m.mural !== undefined) return m.mural;
  let place = null;
  const g0 = Math.ceil(z0 / PAINT_DZ), g1 = Math.min(m.gz, Math.floor(top / PAINT_DZ));
  if (m.wall && g1 - g0 >= 4) {
    const r = paintClearRect(m.open, m.gz, g0, g1);
    const w = r ? (r[1] - r[0]) / PAINT_GX : 0, h = r ? (r[3] - r[2]) * PAINT_DZ : 0;
    if (r && w >= 0.3 && h >= 0.24 && h / w < 4) place = { a0: r[0] / PAINT_GX, a1: r[1] / PAINT_GX, z0: r[2] * PAINT_DZ, z1: r[3] * PAINT_DZ };
  }
  m.mural = place;
  return place;
}
// slide a street tag along its face (its centre at `at`, world terms, half its width `half`, its middle at z) to the
// nearest spot of bare wall, or null if there's none
function tagPlace(m, at, half, z) {
  const zh = 0.03;
  for (let s = 0; s <= 40; s++) for (const sg of s ? [1, -1] : [1]) {
    const c = at + sg * s * 0.02;
    if (c - half < 0.045 || c + half > 0.955) continue; // (clear of the corners, as streetTags keeps them)
    if (paintClear(m, c - half, c + half, z - zh, z + zh)) return c;
  }
  return null;
}
