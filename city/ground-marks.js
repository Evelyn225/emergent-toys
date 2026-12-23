// ===== what feet and wheels leave on wet and snowy ground, outdoors.
// In settled snow: a line of boot prints behind you and the people walking near you, and two tyre tracks behind every
// car nearby. Each stays where it was made (world-anchored), fades over a few minutes and fills in faster while it's
// still snowing; when the snow melts they go with it. floorCell (city-render.js) and the terrain take them off the snow.
// In puddles: rain rings them (a field of drops, each one spreading out and fading: puddleRipple, drawn in reflect()),
// and stepping or driving through one throws up a splash (spray particles: particles.js) and sends its own rings out.

const SNOW_MARK_LIFE = 300, SNOW_MARK_MAX = 2600; // seconds, and how many marks at most (the oldest go first)
const SNOW_MARK_GRID = 4; // (cells of a quarter of a city cell, for finding the marks near a point)
const PRINT = { hl: 0.014, hw: 0.0055, side: 0.0075, stride: 0.055 }; // a boot (28 by 11 cm), either side of the line, 55 cm a step
const TYRE_W = 0.0095; // half a tyre's width (19 cm)
const snowMarks = [], snowMarkCells = new Map();
let snowFallen = 0; // snow come down since the start, in deep-snow units: a mark made before is filled in by what fell since
const snowMarkKey = (gx, gy) => (gx + 50000) * 100000 + gy + 50000;

function addSnowMark(m, x0, y0, x1, y1) {
  m.t = T; m.f0 = snowFallen; m.cells = [];
  for (let gx = Math.floor(x0 * SNOW_MARK_GRID); gx <= Math.floor(x1 * SNOW_MARK_GRID); gx++)
    for (let gy = Math.floor(y0 * SNOW_MARK_GRID); gy <= Math.floor(y1 * SNOW_MARK_GRID); gy++) {
      const key = snowMarkKey(gx, gy);
      let list = snowMarkCells.get(key);
      if (!list) snowMarkCells.set(key, list = []);
      list.push(m); m.cells.push(key);
    }
  snowMarks.push(m);
}
function dropSnowMark() {
  const old = snowMarks.shift();
  for (const key of old.cells) {
    const list = snowMarkCells.get(key), at = list.indexOf(old);
    if (at >= 0) list.splice(at, 1);
    if (!list.length) snowMarkCells.delete(key);
  }
}
// how much of a mark is left: it fades with age and fills in as more snow falls on it
const snowMarkLeft = m => Math.max(0, 1 - (T - m.t) / SNOW_MARK_LIFE) * clamp(1 - (snowFallen - m.f0) / 0.5, 0, 1);
function trimSnowMarks() {
  if (snowCover < 0.05) { while (snowMarks.length) dropSnowMark(); return; }
  while (snowMarks.length && (snowMarks.length > SNOW_MARK_MAX || snowMarkLeft(snowMarks[0]) <= 0)) dropSnowMark();
}
// is there snow here deep enough to mark?
const snowTakesMark = (x, y) => snowCover > 0.15 && snowExposed(x, y) && settledSnow(x, y) > 0.35;

// a boot print at (x, y), its toe along (c, s)
function snowPrint(x, y, c, s) {
  const r = PRINT.hl + 0.002;
  addSnowMark({ kind: 'print', x, y, c, s }, x - r, y - r, x + r, y + r);
}
// a tyre's track from (x0, y0) to (x1, y1); or (tread false) the snow scuffed between a walker's prints: half as
// wide as their stride, and shallow, so the line of them reads from further off than the prints do
function snowTyre(x0, y0, x1, y1, hw = TYRE_W, depth = 1, tread = true) {
  const ex = rel(x1 - x0), ey = rel(y1 - y0), w = hw + 0.002;
  addSnowMark({ kind: 'tyre', x: x0, y: y0, ex, ey, d2: ex * ex + ey * ey || 1e-9, hw, depth, tread }, Math.min(x0, x0 + ex) - w, Math.min(y0, y0 + ey) - w, Math.max(x0, x0 + ex) + w, Math.max(y0, y0 + ey) + w);
}
// how deep the marks are at (x, y), 0..1 (foot: the ground one screen cell covers there, for a soft edge)
function snowMarkAt(x, y, foot) {
  const list = snowMarkCells.get(snowMarkKey(Math.floor(x * SNOW_MARK_GRID), Math.floor(y * SNOW_MARK_GRID)));
  if (!list) return 0;
  const soft = Math.max(0.0015, foot);
  let mark = 0;
  for (const m of list) {
    const qx = rel(x - m.x), qy = rel(y - m.y);
    let inside;
    if (m.kind === 'print') {
      const u = qx * m.c + qy * m.s, v = -qx * m.s + qy * m.c;
      const hw = PRINT.hw * (u > 0.004 ? 1 : u < -0.008 ? 0.85 : 0.75); // (the toe broadest, the heel a bit narrower, the instep narrowest)
      const e = Math.hypot(u / PRINT.hl, v / hw);
      inside = clamp((1 - e) * Math.min(PRINT.hl, hw) / soft + 0.5, 0, 1);
      if (inside > 0 && foot < 0.002 && Math.abs(u + 0.002) < 0.0012) inside *= 0.55; // the sole's tread, close up
    } else {
      const k = clamp((qx * m.ex + qy * m.ey) / m.d2, 0, 1), d = Math.hypot(qx - m.ex * k, qy - m.ey * k);
      inside = clamp((m.hw - d) / soft + 0.5, 0, 1) * m.depth;
      if (inside > 0 && m.tread && foot < 0.003) { // the tread: chevrons across it, close up
        const along = (qx * m.ex + qy * m.ey) / Math.sqrt(m.d2), across = (-qx * m.ey + qy * m.ex) / Math.sqrt(m.d2);
        if (fract(along * 160 + Math.abs(across) * 60) < 0.35) inside *= 0.7;
      }
    }
    if (inside > 0) mark = Math.max(mark, inside * snowMarkLeft(m));
  }
  return mark;
}

// ---- puddles
// is there a puddle at (x, y)? (as the ground's shading decides: city-render.js floorCell, only on the hard ground)
function puddleAt(x, y) {
  if (wet <= 0.05 || snowCover >= 0.2 || noise(x * 3, y * 3, 41) >= wet * 0.5) return false;
  if (isWater(x, y) || onPier(x, y)) return false;
  const s = surfaceAt('walk', null, x, y, true);
  return s === 'stone' || s === 'metal';
}
// rings spreading out from something that went into a puddle (a foot, a wheel): { x, y, t, r (how far they go) }
const puddleRings = [];
function puddleDisturb(x, y, r) { puddleRings.push({ x, y, t: T, r }); if (puddleRings.length > 24) puddleRings.shift(); }
const RAIN_RIPPLE = { grid: 0.045, period: 0.8, life: 0.55, reach: 0.02 }; // a drop's spot, how often one comes, how long its ring lasts, how far it gets
// the drop falling in one spot just now: where, how far its ring has got (r, or -1 for no drop) and how far through it is
// (f). A puddle's cells ask for the same few over and over, so each is worked out once a frame.
const RAIN_DROPS = { bits: 7, key: null, x: null, y: null, r: null, f: null, frame: null, now: 0, T: NaN, rain: NaN };
function rainDrop(gx, gy) {
  const D = RAIN_DROPS, k = (gx & (1 << D.bits) - 1) << D.bits | gy & (1 << D.bits) - 1, key = gx * 1048576 + gy;
  if (D.frame[k] === D.now && D.key[k] === key) return k;
  D.frame[k] = D.now; D.key[k] = key; D.r[k] = -1;
  const ph = hash(gx, gy, 711), n = Math.floor(T / RAIN_RIPPLE.period + ph), age = (T / RAIN_RIPPLE.period + ph - n) * RAIN_RIPPLE.period;
  if (age > RAIN_RIPPLE.life || hash(gx + n * 7, gy, 712) > rain * 0.9) return k; // (fewer drops in a drizzle)
  D.x[k] = (gx + hash(gx, gy + n * 3, 713)) * RAIN_RIPPLE.grid; D.y[k] = (gy + hash(gx + n * 5, gy, 714)) * RAIN_RIPPLE.grid;
  D.f[k] = age / RAIN_RIPPLE.life; D.r[k] = RAIN_RIPPLE.reach * (0.25 + 0.75 * Math.sqrt(D.f[k]));
  return k;
}
// how much ripple there is on a puddle at (x, y), 0..1: the rain's rings and any you made
function puddleRipple(x, y, foot) {
  let rip = 0;
  // (a ring is about 3 cm across: wherever a cell covers more ground than that, its line is widened to the cell so
  // the cell can't miss it, and dimmed by how little of the cell it really covers)
  const w = Math.max(0.003, foot * 0.75), thin = clamp(0.004 / w, 0.45, 1);
  if (rain > 0.05) {
    const G = RAIN_RIPPLE.grid, gx0 = Math.floor(x / G), gy0 = Math.floor(y / G), D = RAIN_DROPS, m = RAIN_RIPPLE.reach + w + 1e-6; // (m: no ring reaches further)
    if (!D.key) { const n = 1 << 2 * D.bits; for (const k of ['key', 'x', 'y', 'r', 'f', 'frame']) D[k] = new Float64Array(n); }
    if (D.T !== T || D.rain !== rain) { D.T = T; D.rain = rain; D.now++; }
    const gx1 = Math.min(gx0 + 1, Math.floor((x + m) / G)), gya = Math.max(gy0 - 1, Math.floor((y - m) / G)), gy1 = Math.min(gy0 + 1, Math.floor((y + m) / G));
    for (let gx = Math.max(gx0 - 1, Math.floor((x - m) / G)); gx <= gx1; gx++) for (let gy = gya; gy <= gy1; gy++) {
      const k = rainDrop(gx, gy), R_ = D.r[k];
      if (R_ < 0) continue;
      const ex = x - D.x[k], ey = y - D.y[k], f = D.f[k], d = Math.sqrt(ex * ex + ey * ey);
      if (d > R_ + w) continue;
      const ring = clamp(1 - Math.abs(d - R_) / w, 0, 1), inner = f > 0.3 ? clamp(1 - Math.abs(d - R_ * 0.55) / w, 0, 1) * 0.5 : 0;
      rip = Math.max(rip, Math.max(ring, inner) * (1 - f) * thin);
    }
  }
  for (const q of puddleRings) {
    const age = T - q.t, life = 1.1;
    if (age > life) continue;
    const f = age / life, R_ = q.r * (0.2 + 0.8 * Math.sqrt(f)), d = Math.hypot(rel(x - q.x), rel(y - q.y));
    if (d > R_ + w * 2) continue;
    for (const k of [1, 0.65, 0.35]) rip = Math.max(rip, clamp(1 - Math.abs(d - R_ * k) / (w * 1.4), 0, 1) * (1 - f) * (1.2 - k * 0.4));
  }
  return Math.min(1, rip);
}
// a splash where a foot or a wheel goes into a puddle: drops thrown up and out (vx, vy: which way it's going, cells
// a second), and rings
function puddleSplash(x, y, n, vx, vy, up) {
  const g = Math.max(0, terrainHeight(x, y));
  for (let k = 0; k < n; k++) {
    const a_ = Math.random() * Math.PI * 2, out = (0.03 + Math.random() * 0.07) * (0.5 + up); // (a foot's: up to 30 cm high and out; a car's at speed, a metre and more)
    partAdd({ kind: 'spray', x, y, z: g + 0.002, vx: Math.cos(a_) * out + vx * (0.2 + Math.random() * 0.4), vy: Math.sin(a_) * out + vy * (0.2 + Math.random() * 0.4),
      vz: (0.16 + Math.random() * 0.16) * up, age: 0, life: 1.2, ground: g, seed: Math.random() });
  }
  puddleDisturb(x, y, 0.02 + 0.015 * up);
}

// ---- who's making them: you on foot, the people walking near you, the cars near you
const MARK_NEAR = 7; // (cells: further off, nobody would see them made)
const markLast = new WeakMap(); // a walker's or a car's last position, and how far since the last print { x, y, run, side }
let myMark = null;
function stepWalkerMarks(key, x, y, ground) {
  let w = key === 'me' ? myMark : markLast.get(key);
  if (!w || Math.hypot(rel(x - w.x), rel(y - w.y)) > 0.3) { w = { x, y, run: 0, side: 1, hx: 1, hy: 0 }; if (key === 'me') myMark = w; else markLast.set(key, w); return; }
  const mx = rel(x - w.x), my = rel(y - w.y), d = Math.hypot(mx, my);
  w.x = x; w.y = y;
  if (d < 1e-5 || !ground) return;
  w.hx = mx / d; w.hy = my / d; w.run += d;
  if (w.run < PRINT.stride) return;
  w.run = 0; w.side = -w.side;
  const fx = x - w.hy * PRINT.side * w.side, fy = y + w.hx * PRINT.side * w.side;
  if (snowTakesMark(fx, fy)) {
    snowPrint(worldCoord(fx), worldCoord(fy), w.hx, w.hy);
    if (w.px != null) snowTyre(w.px, w.py, worldCoord(x), worldCoord(y), PRINT.side * 0.8, 0.55, false);
    w.px = worldCoord(x); w.py = worldCoord(y);
    return;
  }
  w.px = null;
  if (puddleAt(fx, fy)) puddleSplash(worldCoord(fx), worldCoord(fy), key === 'me' ? 7 : 4, w.hx * d * 30, w.hy * d * 30, key === 'me' ? 0.8 : 0.6);
}
function stepCarMarks(m, dt) {
  const kind = vehicleDims(m);
  if (!kind || m.parked || m.wrecked) { markLast.delete(m); return; }
  const x = m.ex ?? m.x, y = m.ey ?? m.y, last = markLast.get(m);
  if (!last || Math.hypot(rel(x - last.x), rel(y - last.y)) > 0.6) { markLast.set(m, { x, y, t: T, spray: 0 }); return; }
  const mx = rel(x - last.x), my = rel(y - last.y), d = Math.hypot(mx, my), speed = d / Math.max(T - last.t, dt, 1e-3);
  const [hl, hw] = kind, hx = m.hx ?? mx / (d || 1), hy = m.hy ?? my / (d || 1), side = hw * 0.78;
  if (d >= 0.025) {
    for (const e of [-1, 1]) {
      const ox = -hy * side * e, oy = hx * side * e;
      if (snowTakesMark(x + ox, y + oy)) snowTyre(worldCoord(last.x + ox), worldCoord(last.y + oy), worldCoord(x + ox), worldCoord(y + oy));
    }
    last.x = x; last.y = y; last.t = T;
  }
  // through a puddle at speed: spray off the wheels, out to the sides and behind
  if (speed > 0.3 && wet > 0.05 && (last.spray -= dt) <= 0) {
    last.spray = 0.07;
    for (const [u, e] of [[hl * 0.6, -1], [hl * 0.6, 1], [-hl * 0.6, -1], [-hl * 0.6, 1]]) {
      const wx = x + hx * u - hy * side * e, wy = y + hy * u + hx * side * e;
      if (!puddleAt(wx, wy)) continue;
      const k = clamp(speed / 2, 0, 1);
      puddleSplash(worldCoord(wx), worldCoord(wy), 2 + Math.round(k * 5), -hx * speed * 0.3 - hy * e * speed * 0.35, -hy * speed * 0.3 + hx * e * speed * 0.35, 0.5 + k);
    }
  }
}
function stepGroundMarks(dt) {
  if (dt > 0 && snow > 0.3) snowFallen += dt / 45 * snow; // (as fast as the cover builds: state.js)
  if (mode === 'room') return;
  trimSnowMarks();
  const marking = snowCover > 0.15 || wet > 0.05;
  if (!marking) return;
  if (mode === 'walk') stepWalkerMarks('me', px, py, !body.z && !body.vz && !skatingNow());
  else myMark = null;
  for (const p of people) {
    if (p.hidden || p.inside || Math.abs(rel(p.x - px)) > MARK_NEAR || Math.abs(rel(p.y - py)) > MARK_NEAR) continue;
    stepWalkerMarks(p, p.x, p.y, true);
  }
  for (const m of cars) {
    const x = m.ex ?? m.x, y = m.ey ?? m.y;
    if (Math.abs(rel(x - px)) > MARK_NEAR || Math.abs(rel(y - py)) > MARK_NEAR) { markLast.delete(m); continue; }
    stepCarMarks(m, dt);
  }
}
