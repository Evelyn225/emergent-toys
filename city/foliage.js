// Leaves, for anything that grows: street planters, park and island bushes, window boxes, potted plants. They used to be
// plain balls and looked it.
// A bush (rayFoliage) is still an ellipsoid to aim at, but what you see are leaves lying on it: a few skins, one inside
// another, each with leaf shapes and holes between them, round a dark middle. So the edge is ragged, and there's depth
// between the leaves. A blade (foliageBlade) is one leaf, or a length of palm frond, flat, wherever you want it.
const FOLIAGE_SKINS = [1, .87, .74], FOLIAGE_CORE = .62;
const FOLIAGE_ROWS = [3, 4, 5, 7, 10, 14]; // rows of leaves from the bottom of a bush to the top: fewer (so bigger) further off, or they'd only flicker
// b: a box (boxAt), and seed, leaf (how long a leaf is) and sink (how much of the ellipsoid is under the bottom of the
// box and cut off, 0 to .5: a bush sits on the ground, a ball only touches it)
function rayFoliage(ox, oy, oz, rx, ry, rz, b, limit = Infinity) {
  const sink = b.sink || 0, h = (b.z1 - b.z0) / 2 / (1 - sink), cz = b.z1 - h, x = ox - b.x, y = oy - b.y, r = Math.max(b.hl, b.hw);
  const u = (x * b.c + y * b.s) / b.hl, v = (-x * b.s + y * b.c) / b.hw, w = (oz - cz) / h, du = (rx * b.c + ry * b.s) / b.hl, dv = (-rx * b.s + ry * b.c) / b.hw, dw = rz / h;
  const A = du * du + dv * dv + dw * dw, q = u * du + v * dv + w * dw, m = u * u + v * v + w * w;
  if (q * q - A * (m - 1) < 0) return -1;
  const most = Math.PI * r / Math.max(b.leaf, 2.2 * Math.hypot(x, y) / projY); let rows = 3;
  for (const n of FOLIAGE_ROWS) if (n <= most) rows = n;
  for (let k = 0; k <= FOLIAGE_SKINS.length; k++) {
    const core = k === FOLIAGE_SKINS.length, s = core ? FOLIAGE_CORE : FOLIAGE_SKINS[k], disc = q * q - A * (m - s * s);
    if (disc < 0) return -1; // (missed this skin, so every one inside it)
    const t = (-q - Math.sqrt(disc)) / A; if (t < .01) continue;
    if (t >= limit) return -1; // (behind what's drawn there: every skin further in is too)
    const W = oz + rz * t; if (W < b.z0) continue;
    const nu = (u + du * t) / s, nv = (v + dv * t) / s, nw = (w + dw * t) / s;
    let tone = .5, rib = 0;
    if (!core) {
      const lat = (Math.asin(clamp(nw, -1, 1)) / Math.PI + .5) * rows, row = Math.min(rows - 1, Math.floor(lat));
      const round = Math.max(3, Math.round(2 * rows * Math.cos(((row + .5) / rows - .5) * Math.PI)));
      const lon = mod((Math.atan2(nv, nu) / (Math.PI * 2) + hash(row, k * 7 + 1, b.seed)) * round, round), at = Math.floor(lon) % round;
      const id = row * 64 + at, turn = hash(id, k * 7 + 2, b.seed) * Math.PI, e = lon - at - .5, f = lat - row - .5;
      const along = (e * Math.cos(turn) + f * Math.sin(turn)) / .62, across = Math.abs(f * Math.cos(turn) - e * Math.sin(turn));
      if (across > .4 * (1 - along * along)) continue; // between the leaves: on to the next skin in
      tone = hash(id, k * 7 + 3, b.seed); rib = across < .07 ? 1 : 0;
    }
    HIT.u = nu * s * b.hl; HIT.v = nv * s * b.hw; HIT.w = W;
    const gx = nu / b.hl, gy = nv / b.hw, gz = nw / h, g = Math.hypot(gx, gy, gz);
    HIT.nx = (gx * b.c - gy * b.s) / g; HIT.ny = (gx * b.s + gy * b.c) / g; HIT.nz = gz / g; HIT.face = 0;
    HIT.leaf = tone; HIT.deep = k / FOLIAGE_SKINS.length; HIT.rib = rib;
    return t;
  }
  return -1;
}
rayFoliage.inBox = true;
// how light the leaf just hit is, of 1: by which way it faces, how deep in it lies and a little of its own
const foliageLight = () => (.72 + .34 * HIT.nz + (HIT.leaf - .5) * .5) * (1 - .62 * HIT.deep);
const FOLIAGE_FALL = [YEL, ORANGE, ORANGE, RED];
// paint it. turns: goes yellow and red in autumn, a leaf at a time; bloom: a colour, for a bush in flower
function foliagePaint(i, L, level = 1, turns = false, bloom = null) {
  const sn = seasonIdx(), out = HIT.deep === 0, flower = bloom !== null && out && sn !== 3 && HIT.leaf > .83;
  const base = flower ? bloom : turns && sn === 2 ? FOLIAGE_FALL[Math.floor(HIT.leaf * 3.99)] : GREEN;
  BG[i] = C(base, Math.max(.35, (1.5 + L * .34) * level * foliageLight() * (flower ? 1.7 : sn === 3 ? .8 : 1)));
  set(i, ' ', 0); return true;
}
// ---- blades. from, to: its two ends; width: across the middle; roll: how far it's turned about its own length;
// ends: how wide it is at each end, of 1 (a leaf comes to a point at both, a piece of a frond goes on into the next);
// comb: cut into this many leaflets a side, as a palm's is
function foliageBlade(from, to, width, roll = 0, ends = [0, 0], comb = 0) {
  const d = to.map((v, k) => v - from[k]), len = Math.hypot(...d), ax = d.map(v => v / len), flat = Math.hypot(ax[0], ax[1]);
  const side = flat > .001 ? [-ax[1] / flat, ax[0] / flat, 0] : [1, 0, 0];
  const up = [ax[1] * side[2] - ax[2] * side[1], ax[2] * side[0] - ax[0] * side[2], ax[0] * side[1] - ax[1] * side[0]];
  const cr = Math.cos(roll), sr = Math.sin(roll), over = side.map((v, k) => v * cr + up[k] * sr), normal = up.map((v, k) => v * cr - side[k] * sr);
  const reach = k => Math.abs(d[k]) / 2 + width / 2 * Math.abs(over[k]) + .0005, mid = k => (from[k] + to[k]) / 2;
  return { x: mid(0), y: mid(1), c: 1, s: 0, hl: reach(0), hw: reach(1), z0: mid(2) - reach(2), z1: mid(2) + reach(2), from, ax, over, normal, len, width, ends, comb };
}
function rayBlade(ox, oy, oz, rx, ry, rz, b) {
  const n = b.normal, down = rx * n[0] + ry * n[1] + rz * n[2]; if (Math.abs(down) < 1e-6) return -1;
  const x = ox - b.fx, y = oy - b.fy, z = oz - b.fz, t = -(x * n[0] + y * n[1] + z * n[2]) / down; if (t < .01) return -1;
  const X = x + rx * t, Y = y + ry * t, Z = z + rz * t, p = (X * b.ax[0] + Y * b.ax[1] + Z * b.ax[2]) / b.len; if (p < 0 || p > 1) return -1;
  const across = (X * b.over[0] + Y * b.over[1] + Z * b.over[2]) / (b.width / 2), wide = Math.abs(across), belly = Math.sin(Math.PI * p) ** .75;
  if (wide > Math.max(belly * (b.ends[0] || b.ends[1] ? 0 : 1), b.ends[0] + (b.ends[1] - b.ends[0]) * p)) return -1;
  // leaflets, swept forward: the gaps between them close up when they'd be finer than a cell
  if (b.comb && wide > .14 && b.len / b.comb > t / projY && mod((p - wide * .5 * b.width / b.len) * b.comb, 1) > .62) return -1;
  const f = down > 0 ? -1 : 1; HIT.nx = n[0] * f; HIT.ny = n[1] * f; HIT.nz = n[2] * f;
  HIT.u = X; HIT.v = Y; HIT.w = oz + rz * t; HIT.face = 0; HIT.rib = wide < .16 ? 1 : 0; HIT.along = p; return t;
}
function drawBlade(b, vx, vy, z, shade) {
  drawBox({ ...b, x: vx + b.x, y: vy + b.y, z0: z + b.z0, z1: z + b.z1, fx: vx + b.from[0], fy: vy + b.from[1], fz: z + b.from[2] }, shade, rayBlade);
}
// ---- potted plants: a palm (fronds going up out of the pot and over) or a rubber plant (broad leaves up a few stems)
const POT_PALM_FROM = 1.75; // metres: anything this tall is a palm, and some shorter
function potPlantLeaves(h, seed) {
  const blades = [], stems = [], palm = h >= POT_PALM_FROM || hash(seed, 1, 4411) < .3, spread = clamp(h * .23, .24, .6);
  if (palm) {
    const n = h > 1.5 ? 10 : 7;
    for (let k = 0; k < n; k++) {
      // the first few stand nearly upright and only nod at the tip; the rest are shorter and arch further over, all round the pot
      const low = k / (n - 1), turn = k * 2.4 + hash(seed, k, 4413) * .7, top = (h - .34) * (1 - .52 * low), out = spread * (.45 + .55 * Math.min(1, low * 2.2)) * (.8 + .2 * hash(seed, k, 4414)), nod = top * (.14 + .2 * low);
      const at = s => { const r = .03 + out * (.25 * s + .75 * s * s), over = Math.max(0, s - .62) / .38; return [Math.cos(turn) * r, Math.sin(turn) * r, .3 + top * Math.sin(Math.min(1, s / .72) * Math.PI / 2) - nod * over * over]; };
      stems.push([at(0), at(.2)], [at(.2), at(.4)]);
      const joints = [.36, .52, .68, .84, 1], wide = [.3, .9, 1, .75, .06], width = .16 + h * .045;
      for (let j = 0; j < 4; j++) { const p = at(joints[j]), q = at(joints[j + 1]); blades.push({ ...foliageBlade(p, q, width, (hash(seed, k, 4415) - .5) * .5, [wide[j], wide[j + 1]], Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / .08))), tone: hash(seed, k, 4416) }); }
    }
  } else {
    const n = 3;
    for (let k = 0; k < n; k++) {
      const turn = k * 2.1 + hash(seed, k, 4417) * 1.2, tall = h * [.9, .72, .56][k] - .3, lean = .05 + .05 * k;
      const at = s => [Math.cos(turn) * (.03 + lean * s), Math.sin(turn) * (.03 + lean * s), .3 + tall * s], count = Math.max(4, Math.round(tall / .07));
      stems.push([at(0), at(.5)], [at(.5), at(1)]);
      for (let j = 0; j < count; j++) {
        // up the stem by turns, held out flat low down and nearly upright at the tip
        const s = .1 + .9 * (j + .5) / count, a = turn + j * 2.4, lift = .1 + 1.1 * s ** 3, len = (.27 - .09 * s) * clamp(spread / .26, .9, 1.15), root = at(s);
        const tip = [root[0] + Math.cos(a) * Math.cos(lift) * len, root[1] + Math.sin(a) * Math.cos(lift) * len, root[2] + Math.sin(lift) * len];
        blades.push({ ...foliageBlade(root, tip, len * .52, (hash(seed, k * 20 + j, 4418) - .5) * .8), tone: hash(seed, k * 20 + j, 4419) });
      }
    }
  }
  return { palm, blades, stems };
}
