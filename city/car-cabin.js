// ===== inside the car, from the driver's seat (or the back of a cab). The bonnet, the dashboard, the doors, the pillars
// and the roof are round you and belong to the car: turn your head, or look up or down, and they stay where they are
// while your view goes past them, with the mirror, the wipers and the rain on the glass. Straight ahead it's the bonnet
// and dashboard across the foot of the screen.
// The cabin's a box round your head, `front` ahead of you, W to each side, `back` behind. Heights in it are slopes from
// your eye at the windscreen, down positive. Everything on its front wall is laid out in cells of the straight-ahead view.
const CABIN = { side: 1.35, back: 1.5, roof: .72, pillar: .1, post: [-.52, -.36] }; // (post: the pillar between the doors, from and to, ahead of you)
// how you're looking about in it: [round to the right (radians), the row straight ahead is on]. Not the shake of a kerb or the
// sway of a drink: those move you and the car together
function cabinLook() {
  const turn = mode === 'drive' ? look : a - carYaw(me);
  return [mod(turn + Math.PI, TAU) - Math.PI, (rows >> 1) + (pitch - carCam.tip) * rows];
}
function cabinView() {
  let [turn, mid] = cabinLook();
  // looking about, the cabin slides with the picture between whole cells (smooth-view.js), so it's drawn for where the
  // scene was; straight ahead it's fixed to the screen, and holds still however the road moves
  const slides = SMOOTH.live && (Math.abs(turn) > 2e-3 || T - lookT < 4 && mode === 'drive' && lookT > 0); // (4 s: until it's back on the road, stepDriveLook)
  if (slides) { turn -= SMOOTH.yaw; mid -= SMOOTH.fy; } else turn = Math.abs(turn) > 2e-3 ? turn : 0;
  mid = Math.round(mid);
  const s = Math.sin(turn), c = Math.cos(turn), cx = cols / 2, home = rows >> 1, W = Math.max(CABIN.side, tf * 1.15);
  return { s, c, mid, home, W, slides, straight: !turn && mid === home,
    // the cell a place on the windscreen (cells of the straight-ahead view) is seen in, or -1
    at(x, r) {
      const u = (x - cx) / projX, f = c + u * s; if (f < .05) return -1;
      const X = Math.floor(cx + (u * c - s) / f * projX), R = Math.floor(mid + (r - home) / f);
      return X < 0 || X >= cols || R < 0 || R >= rows ? -1 : R * cols + X;
    } };
}
function carCabin() {
  if (chaseOn || bumperOn) return carMirror(); // (on the bumper cam there's only the mirror)
  const cab = cabinView();
  windscreenRain(me, cab); cabinWalls(cab); carMirror(cab);
  if (cab.slides) smoothSnap();
}
// the inside of the box, column by column, as colour, never in the fog. The windows are left alone
function cabinWalls({ s, c, mid, home, W, straight }) {
  const k = hudCells(), top = rows - dashRows(), cx = cols / 2, lit = .6 + day * .8, B = CABIN.back;
  const roof = -Math.max(CABIN.roof, home / projY * 1.1), sill = (top + 2 * k - home) / projY, trim = C(GRAY, 1.5 + lit * .5), ledge = C(GRAY, 2.2 + lit * .6);
  for (let x = 0; x < cols; x++) {
    const u = (x + .5 - cx) / projX, f = c - u * s, r = s + u * c; // (this column's way: ahead, to the right)
    const wall = f > 0 && Math.abs(r) <= W * f ? 0 : f < 0 && Math.abs(r) * B <= -f * W ? 2 : 1; // the windscreen, the back, a side
    const t = wall === 0 ? 1 / f : wall === 2 ? -B / f : W / Math.abs(r), along = f * t, across = r * t;
    // a pillar all the way up: the windscreen's, the one between the doors, the back window's
    const post = wall === 0 ? Math.abs(across) > W - CABIN.pillar : wall === 2 ? Math.abs(across) > W - .3 : along > 1 - CABIN.pillar || along > CABIN.post[0] && along < CABIN.post[1] || along < .2 - B;
    const X = cx + across * projX;
    for (let R = straight ? top : 0; R < rows; R++) {
      const y = (R + .5 - mid) / projY * t; let bg = NONE;
      if (y < roof) bg = y > roof - .03 ? C(GRAY, 2.4 + lit * .5) : trim; // the lining, its edge catching the light
      else if (post) bg = y < sill ? C(GRAY, 1.8 + lit * .5) : y < sill + .025 ? ledge : C(GRAY, 1);
      else if (wall === 0) bg = dashColour(X, home + y * projY, top, k, lit);
      else if (y >= sill) bg = wall === 1 ? doorColour(along, y - sill, lit) : seatColour(across, y - sill, W, ledge);
      if (bg === NONE) continue;
      const i = R * cols + x; set(i, ' ', 0); BG[i] = bg; FOGS[i] = FOGB[i] = 0;
    }
  }
}
// the bonnet, the dashboard and the wheel, at a place in the straight-ahead view (top: the row the bonnet's crown is on)
function dashColour(x, r, top, k, lit) {
  const c = me, dx = (x - cols / 2) / cols, q = (r - top) / k - .5, band = Math.floor((r - top) / k), glow = Math.max(night, overcast * .6); // (q, band: how far down it, in readable rows)
  if (band < 0) return NONE;
  if (band === 0) return Math.abs(dx) < .34 ? C(c.body, 3.5 + lit * 4 - Math.abs(dx) * 6 + (Math.abs(dx) < .012 ? 1.2 : 0)) : NONE; // the bonnet's crown, the sky along its crease; beside it, the road
  if (band === 1) return C(c.body, Math.max(1, 2.6 + lit * 3.2 - Math.abs(dx) * 5 + (Math.abs(Math.abs(dx) - .34) < .008 ? 1.2 : 0))); // its shoulders, falling away to the wings
  if (mode === 'drive') {
    const wr = Math.max(10, cols * .14), wy = DASH_ROWS - 1.2, wh = DASH_ROWS - 3.2; // the wheel: its hub just above the screen's foot
    const ex = dx * cols / wr, ey = (q - wy) / wh, d = Math.hypot(ex, ey);
    if (Math.abs(d - 1) < .1) return C(GRAY, ey < -.8 ? 4.5 + lit : 2.6); // the rim, lit along its top
    if (d < .24) return C(GRAY, d < .1 ? 5 + lit : 3); // the hub and its boss
    if (d < 1 && Math.abs(ey + .12) < .09) return C(GRAY, 2.4); // the spokes out to each side
    for (const sx of [-.4, .4]) { const dd = Math.hypot((ex - sx) / .2, (q - 3.6) / 1.25); if (dd < 1) return dd > .7 ? C(GRAY, 3.5 + lit * .5) : C(glow > .3 ? CYAN : GRAY, glow > .3 ? 4 + glow * 3 : 2); } // two dials behind the wheel: a bright bezel, the face lit after dark
  }
  return band === 2 ? C(GRAY, 2.2 + lit * .6) : C(GRAY, Math.max(0, .9 - q * .06)); // the dashboard's top, catching the light, and its face, darker toward you
}
// a door, `along` it from your shoulder forward, y down from the foot of its window: its top edge in the car's paint, a
// handle, the armrest
function doorColour(along, y, lit) {
  if (y < .05) return C(me.body, y < .02 ? 3.2 + lit * 2.4 : 2 + lit * 2);
  if (Math.abs(along + .44) < .012) return C(BLACK, 0); // (the gap between the doors)
  const u = along > -.44 ? along : along + .95; // (the back door's the same again)
  if (y > .09 && y < .125 && u > .42 && u < .6) return C(GRAY, 5);
  if (y > .24 && y < .31 && u > -.2 && u < .5) return C(GRAY, y < .255 ? 3.2 : 2.2);
  return C(GRAY, y < .24 ? 1.5 : 1);
}
// the back seat under the back window, and two headrests up against the glass
function seatColour(across, y, W, ledge) {
  if (y < .025) return ledge;
  const seam = Math.abs(Math.abs(across) - W * .33) < .012;
  return C(GRAY, seam ? .5 : y < .12 ? 2.2 : 1.4);
}

// ---- rain on the windscreen, from the front seat: drops landing on the glass (more of them the faster you go, and
// running up it at speed), and two wiper blades sweeping them off from their spindles at the foot of the glass:
// steadily in a downpour, now and then in a drizzle. Where a drop is (d.x, d.y) and the blades are is in cells of the straight-ahead view, over the whole width of
// the glass; cab.at puts them where you see them.
const SCREEN_DROPS = [], SCREEN_DROPS_MAX = 360;
const wiper = { a: 0, t: 0, lastT: 0, wet: 0 }; // a: 0 parked .. 1 up at the far end; t: where it is in its sweep
const WIPE_ARC = 2.4; // radians a blade swings through
function windscreenRain(c, cab) {
  const dt = clamp(T - wiper.lastT, 0, 0.1); wiper.lastT = T;
  const fall = mode === 'room' || partSheltered(px, py, 0.1) ? 0 : Math.max(rain, snow * 0.6), top = rows - dashRows();
  wiper.wet = fall > 0.04 ? 1 : Math.max(0, wiper.wet - dt / 20); // (keep wiping a little after it stops)
  const span = cab.W * projX * 2; // (the glass, pillar to pillar)
  let n = fall * (75 + Math.abs(c.v) * 35) * dt * span / cols; n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
  for (let k = 0; k < n; k++) { if (SCREEN_DROPS.length >= SCREEN_DROPS_MAX) SCREEN_DROPS.shift(); SCREEN_DROPS.push({ x: cols / 2 + (Math.random() - .5) * span, y: Math.random() * top, size: Math.random(), snow: snow > rain }); }
  // the blades: a sweep every 1.1 s in a downpour, a pause between sweeps in light rain, parked when it's dry
  const period = 1.1, pause = fall > 0.5 ? 0 : fall > 0.15 ? 1.2 : 3;
  if (wiper.wet > 0 || wiper.t > 0) {
    wiper.t += dt;
    if (wiper.t > period + pause) wiper.t = wiper.wet > 0 ? wiper.t - period - pause : 0;
  }
  const prev = wiper.a, k = Math.min(1, wiper.t / period); wiper.a = k < 1 ? 0.5 - 0.5 * Math.cos(k * TAU) : 0; // (up and back)
  const len = cols * cw * 0.36, piv = [[cols * 0.3, top], [cols * 0.68, top]], ang = q => Math.PI - 0.2 - q * WIPE_ARC; // (parked lying along the foot to the left, sweeping up and over to the right)
  const lo = Math.min(prev, wiper.a), hi = Math.max(prev, wiper.a);
  for (let j = SCREEN_DROPS.length - 1; j >= 0; j--) { // drops: running down, or up and out at speed; wiped where a blade went past
    const d = SCREEN_DROPS[j];
    if (!d.snow) d.y += (Math.abs(c.v) > 1.2 ? -(Math.abs(c.v) - 1.2) * 4 : 0.6 + d.size) * dt;
    let gone = d.y < 0 || d.y >= top;
    if (!gone && hi > lo) for (const [x0, y0] of piv) {
      const ex = (d.x - x0) * cw, ey = (y0 - d.y) * FS, r = Math.hypot(ex, ey), q = (Math.PI - 0.2 - Math.atan2(ey, ex)) / WIPE_ARC;
      if (r < len && q >= lo - 0.02 && q <= hi + 0.02) { gone = true; break; }
    }
    if (gone) { SCREEN_DROPS.splice(j, 1); continue; }
    const i = cab.at(d.x, d.y), big = d.size > 0.7;
    if (i < 0) continue;
    if (d.snow) { set(i, big ? '*' : '.', C(WHITE, 13)); FOGS[i] = 0; continue; }
    set(i, big ? 'o' : d.size > 0.35 ? ',' : '.', C(WHITE, big ? 12 : 10)); FOGS[i] = 0; // (catching the light; the street behind it as it was)
  }
  if (!(wiper.wet > 0 || wiper.t > 0)) return;
  for (const [x0, y0] of piv) { // each blade: its arm out from the spindle, the rubber along it
    const th = ang(wiper.a), ux = Math.cos(th), uy = Math.sin(th);
    for (let s = 0; s <= len; s += Math.min(cw, FS) * 0.5) {
      const y = y0 - uy * s / FS, i = y < top ? cab.at(x0 + ux * s / cw, y) : -1;
      if (i < 0) continue;
      BG[i] = C(BLACK, 0); set(i, ' ', 0); FOGS[i] = FOGB[i] = 0;
    }
  }
}
