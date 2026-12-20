// ===== stunt jumps on screen (stunt-jumps.js): the ramps, a shadow under any car in the air, and bars top and bottom
// while time's slowed off a lip.
// the ramps: a plank deck on a frame, a yellow and black band along the lip
function drawStuntRamps() {
  if (mode === 'room' || !worldReady) return;
  for (const j of stuntJumps()) {
    const [vx, vy] = R(j.x, j.y);
    if (Math.hypot(vx, vy) > vis || !inView(vx, vy, 0.4)) continue;
    drawBox({ ...boxAt(vx, vy, j.dx, j.dy, STUNT.hl, STUNT.hw, j.z0, j.z0 + STUNT.h), back: 0 }, (i, t, L) => {
      const u = HIT.u, v = HIT.v, w = HIT.w - j.z0;
      if (HIT.slope || HIT.face === 5) {
        if (u > STUNT.hl - 0.035) { BG[i] = fract((v + u) / 0.05) < 0.5 ? C(YEL, 4 + L * 0.5) : C(GRAY, 0.6 + L * 0.06); return set(i, ' ', 0), true; } // (the lip)
        const gap = fract((u + STUNT.hl) / 0.045) < 0.14; // (between the planks)
        BG[i] = C(WARM, (gap ? 0.8 : 1.8 + (hash(Math.floor((u + 1) / 0.045), 0, 9111) - 0.5) * 0.6) + L * 0.25);
        return set(i, ' ', 0), true;
      }
      if (HIT.face === 1) { BG[i] = fract(v / 0.05) < 0.5 ? C(YEL, 3 + L * 0.35) : C(GRAY, 0.5 + L * 0.05); return set(i, ' ', 0), true; } // (the lip's face, striped)
      // the sides: the frame, its posts and a brace across
      const post = fract((u + STUNT.hl) / 0.15) < 0.18, brace = Math.abs(w / STUNT.h - fract((u + STUNT.hl) / 0.15)) < 0.12;
      BG[i] = C(WARM, (post || brace ? 1.3 : 0.6) + L * 0.15 * shadeFace(HIT.face));
      return set(i, ' ', 0), true;
    }, rayWedge);
  }
}
// a car in the air: its shadow on the ground under it, smaller and fainter the higher it is. Before the sprites, as
// the puddles are (render.js), so the car's drawn over it.
function drawAirShadows() {
  if (mode === 'room' || !worldReady) return;
  for (const c of cars) {
    if (!c.flying || !Number.isFinite(c.z) || !Number.isFinite(c.gz)) continue;
    const up = c.z - c.gz, rx_ = rel(c.x - px), ry_ = rel(c.y - py);
    if (up < 0.02 || Math.hypot(rx_, ry_) > vis) continue;
    const k = (eye - c.gz) * projY;
    if (k <= 0) continue;
    const dims = vehicleDims(c), grow = 1 + up * 0.25, hl = dims.hl * grow, hw = dims.hw * grow, hx = c.hx, hy = c.hy;
    const dark = Math.round(clamp(5 - up * 3, 1.5, 5) * clamp(amb, 0.35, 1));
    let c0 = cols, c1 = -1, r0 = rows, r1 = -1, behind = 0;
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      const X = rx_ + su * hl * hx - sv * hw * hy, Y = ry_ + su * hl * hy + sv * hw * hx, depth = dx * X + dy * Y;
      if (depth < 0.01) { behind++; continue; }
      const col = cols / 2 + (-dy * X + dx * Y) * projX / depth, row = hor + k / depth;
      c0 = Math.min(c0, col); c1 = Math.max(c1, col); r0 = Math.min(r0, row); r1 = Math.max(r1, row);
    }
    if (behind === 4) continue;
    if (behind) { c0 = 0; c1 = cols; r1 = rows; r0 = Math.min(r0, rows); }
    c0 = Math.max(0, Math.floor(c0)); c1 = Math.min(cols, Math.ceil(c1) + 1);
    r0 = Math.max(0, Math.floor(r0), Math.ceil(hor)); r1 = Math.min(rows, Math.ceil(r1) + 1);
    for (let col = c0; col < c1; col++) {
      const cx = 2 * (col + 0.5) / cols - 1, rx = dx - dy * tf * cx, ry = dy + dx * tf * cx;
      for (let r = r0; r < r1; r++) {
        const i = r * cols + col, d = k / (r - hor + 0.5);
        if (d <= 0 || ZB[i] >= 0 && ZB[i] < d * 0.97) continue; // (something in front of the ground there)
        const ex = rx * d - rx_, ey = ry * d - ry_, u = (ex * hx + ey * hy) / hl, v = (-ex * hy + ey * hx) / hw;
        const e = Math.max(Math.abs(u), Math.abs(v)) ** 4 + Math.min(Math.abs(u), Math.abs(v)) ** 4; // (a rounded box)
        if (e >= 1) continue;
        const by = e > 0.6 ? Math.ceil(dark / 2) : dark;
        if (BG[i] < BG_UNSET) BG[i] = (BG[i] & ~15) | Math.max(0, (BG[i] & 15) - by);
        COL[i] = (COL[i] & ~15) | Math.max(0, (COL[i] & 15) - by);
      }
    }
  }
}
// bars top and bottom while time's slowed (hud.js)
function drawStuntSlow() {
  const s = stuntTimeScale();
  if (s >= 1) return;
  const h = Math.round(cv.height * 0.08 * clamp((1 - s) / (1 - STUNT.slow), 0, 1));
  g.save(); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, h); g.fillRect(0, cv.height - h, cv.width, h); g.restore();
}
