// ===== the rear-view mirror (DRIVING_PLAN.md #12). From the driver's seat and on the bumper cam, a strip across the top
// of the screen shows what's behind: the city drawn a second time from the driver's head looking back, with a wider lens
// (a mirror takes in more than a window's worth), every other column (the one beside it copied), only the cells the
// strip needs, into buffers of its own; then turned left for right, as a mirror does, into its frame. Off in the pause
// menu (Rear-view mirror). car-cabin.js calls carMirror() over the frame, before it's painted.
const MIRROR = {
  w: .3, rows: 6, top: 2, // a third of the screen wide, six rows deep, two rows down from the top (the stalk, the rim)
  lens: 1.3, maxFov: 150 * Math.PI / 180, // its view this much wider than yours (no more than 150 degrees)
  level: .58, // the horizon this far down it
  step: 2, // every other column drawn
  every: 2, // and drawn afresh every other frame (about 3 ms a time, most of it the people and cars in it)
  frame: 2.2, // the frame's brightness (GRAY)
};
const MIRROR_VIEW = { buf: null, passes: 0, rect: null, key: '', frame: 0 };
const mirrorOn = () => settings.mirror !== false && !!me && mode === 'drive' && !third && !freecam && !cleanShot && rows > 20 && cols > 40;
// where it goes on screen: [x0, y0, width, height] in cells
function mirrorRect() {
  const w = Math.max(12, Math.round(cols * MIRROR.w)) & ~1, h = Math.round(MIRROR.rows * hudCells());
  return [(cols - w) >> 1, Math.round(MIRROR.top * hudCells()), w, h];
}
function mirrorBuffers() {
  const n = cols * rows, b = MIRROR_VIEW.buf;
  if (b && b.CH.length === n && b.BASE.length === cols) return b;
  return MIRROR_VIEW.buf = { CH: new Array(n), COL: new Uint8Array(n), BG: new Uint8Array(n), ZB: new Float32Array(n), ZBG: new Float32Array(n), FL: new Uint8Array(n), FOGS: new Uint8Array(n), FOGB: new Uint8Array(n), BASE: new Int32Array(cols), LAMPL: new Uint8Array(n), NOGLOW: new Uint8Array(n) };
}
// the cells the strip needs drawn behind you; and (for the puddles' and the sea's reflections, which look up the sky
// mirrored about the horizon) the cells they read
function mirrorMask([x0, y0, w, h], horizon) {
  const mask = { cells: new Uint8Array(cols * rows), columns: new Uint8Array(cols) };
  for (let x = x0; x < x0 + w; x += MIRROR.step) {
    mask.columns[x] = 1;
    for (let r = y0; r < y0 + h; r++) {
      mask.cells[r * cols + x] = 1;
      if (r > horizon) for (let k = -1; k <= 1; k++) { const s = 2 * horizon - r - 1 + k; if (s >= 0 && s < rows) mask.cells[s * cols + x] = 1; }
    }
  }
  return mask;
}
// draw it: the scene behind you into its own buffers, then flipped into the strip
// (cab: the driver's seat, where it hangs from the roof ahead of you and stays there as you look about: car-cabin.js)
function carMirror(cab) {
  MIRROR_VIEW.rect = null;
  if (!mirrorOn()) return;
  const rect = mirrorRect(), [x0, y0, w, h] = rect, view = mirrorBuffers();
  const key = [cols, rows, ...rect].join(), fresh = key !== MIRROR_VIEW.key || MIRROR_VIEW.frame++ % MIRROR.every === 0;
  // where you see it: moved across and down from its place in the straight-ahead view. Looking well away from it, it's out of sight
  const ox = !cab || cab.straight ? 0 : Math.round(-cab.s / cab.c * projX), oy = !cab || cab.straight ? 0 : Math.round(cab.mid + (y0 - cab.home) / cab.c) - y0;
  if (cab && (cab.c < .2 || x0 + ox + w < 0 || x0 + ox > cols || y0 + oy + h < 0 || y0 + oy > rows)) return;
  if (fresh) mirrorScene(rect, view);
  MIRROR_VIEW.key = key;
  const place = (x, r) => { x += ox; r += oy; return x < 0 || x >= cols || r < 0 || r >= rows ? -1 : r * cols + x; };
  // into the strip, turned round: the mirror's left is what's behind you on your left, the back view's right
  for (let r = y0; r < y0 + h; r++) for (let x = x0; x < x0 + w; x++) {
    const sx = x0 + w - 1 - (x - x0), s = r * cols + (sx - (sx - x0) % MIRROR.step), i = place(x, r); if (i < 0) continue;
    CH[i] = view.CH[s]; COL[i] = view.COL[s]; BG[i] = view.BG[s]; FOGS[i] = view.FOGS[s]; FOGB[i] = view.FOGB[s]; ZB[i] = 0; NOGLOW[i] = view.NOGLOW[s];
  }
  // its frame: a dark rim round it, and the stalk up to the roof
  const rim = C(GRAY, MIRROR.frame), stalk = x0 + (w >> 1);
  const edge = (x, r) => { const i = place(x, r); if (i < 0) return; set(i, ' ', 0); BG[i] = rim; FOGS[i] = FOGB[i] = 0; ZB[i] = 0; NOGLOW[i] = 1; };
  for (let x = x0 - 1; x <= x0 + w; x++) { edge(x, y0 - 1); edge(x, y0 + h); }
  for (let r = y0; r < y0 + h; r++) { edge(x0 - 1, r); edge(x0 + w, r); }
  for (let r = Math.min(0, -oy); r < y0 - 1; r++) edge(stalk, r);
  MIRROR_VIEW.rect = [x0 + ox, y0 + oy, w, h];
}
// the scene behind you, from the driver's head, into the mirror's own buffers
function mirrorScene(rect, view) {
  const [, y0, , h] = rect;
  const screen = { CH, COL, BG, ZB, ZBG, FL, FOGS, FOGB, BASE, LAMPL, NOGLOW };
  const saved = [px, py, a, pitch, FOV, eye, dx, dy, tf, projX, projY, hor, lookHit, figFineT, figFineN, chaseOn, bumperOn];
  const wh = { ...WH }, hit = { ...HIT };
  try {
    ({ CH, COL, BG, ZB, ZBG, FL, FOGS, FOGB, BASE, LAMPL, NOGLOW } = view);
    ZB.fill(0); FL.fill(0); FOGS.fill(0); FOGB.fill(0);
    const horizon = Math.round(y0 + h * MIRROR.level);
    chaseOn = bumperOn = false; // (from the driver's head, whichever view you're in; your own car not drawn)
    px = me.x; py = me.y; a = carYaw(me) + Math.PI;
    FOV = Math.min(MIRROR.maxFov, (FOV - carCam.fov) * MIRROR.lens); // (not widened with speed: car-camera.js)
    pitch = (horizon - (rows >> 1)) / rows;
    render(0, true, mirrorMask(rect, horizon)); MIRROR_VIEW.passes++;
  } finally {
    [px, py, a, pitch, FOV, eye, dx, dy, tf, projX, projY, hor, lookHit, figFineT, figFineN, chaseOn, bumperOn] = saved;
    ({ CH, COL, BG, ZB, ZBG, FL, FOGS, FOGB, BASE, LAMPL, NOGLOW } = screen);
    Object.assign(WH, wh); Object.assign(HIT, hit);
  }
}
