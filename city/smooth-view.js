// ===== a steady picture as you look about. The scene is a grid of character cells, so a small turn of the head used to
// move it in jumps of a whole row, or not at all while the edges in it flickered. Now the scene is drawn looking
// exactly a whole number of cells round and up (smoothAim), and the shader slides the finished picture the rest of the
// way, to the pixel (viewCell): sideways and round by the angle left over, down by the fraction of a row, and tilted by
// what the whole-cell tilt (view-roll.js) rounds off.
// What isn't in the world (the dash, what's in your hand, the rod) mustn't slide with it, so those cells are marked: the
// grid is copied once the scene's drawn and whatever has changed by the end stays put.
// WebGL only: without it (the canvas fallback) the picture moves in whole cells, as before.
const SMOOTH = { off: false, live: false, yaw: 0, fy: 0, roll: 0, exact: 0, ch: [], col: null, bg: null, fixed: null };
const smoothOn = () => !SMOOTH.off && !!GLP && !GLP_OFF;
// the start of a frame: which way to draw the scene. `row` is the horizon's exact row; it's drawn at row | 0
function smoothAim(row) {
  const s = SMOOTH; s.exact = a; s.yaw = s.fy = s.roll = 0; s.live = smoothOn();
  if (!s.live) return;
  s.fy = row - (row | 0);
  const step = Math.atan(1 / projX); a = Math.round(a / step) * step; s.yaw = s.exact - a; // (a cell's width, in the middle)
}
// the scene's drawn: back to exactly where you're looking, for whatever's drawn over it
function smoothSceneDone() {
  const s = SMOOTH;
  if (!s.live) return;
  a = s.exact; dx = Math.cos(a); dy = Math.sin(a); smoothSnap();
}
function smoothSnap() { // (a copy of the grid, to see what's been drawn over it since)
  const s = SMOOTH, n = cols * rows;
  if (!s.col || s.col.length !== n) { s.ch = new Array(n); s.col = new Uint8Array(n); s.bg = new Uint8Array(n); s.fixed = new Uint8Array(n); }
  for (let i = 0; i < n; i++) s.ch[i] = CH[i];
  s.col.set(COL); s.bg.set(BG);
}
function smoothTilt(roll) { const s = SMOOTH; if (s.live && roll) { s.roll = Math.tan(roll) * cw / FS; smoothSnap(); } } // (rollView has just moved the lot)
function smoothMark() { // before it's presented: the cells that stay put
  const s = SMOOTH;
  if (s.live) for (let i = 0, n = cols * rows; i < n; i++) s.fixed[i] = CH[i] !== s.ch[i] || COL[i] !== s.col[i] || BG[i] !== s.bg[i] ? 1 : 0;
}
// where something at (column, row) of the scene ends up on screen, for what's drawn in pixels over it: names, speech
// bubbles. c, r in cells, worked out from the exact view (dx, dy, hor)
const smoothRow = (c, r) => SMOOTH.live ? r + SMOOTH.fy - (c - cols / 2) * SMOOTH.roll : r;
// and where a cell of the grid does (the odd character the shader has no glyph for)
function smoothCell(i) {
  const s = SMOOTH, c = i % cols, r = Math.floor(i / cols);
  if (!s.live || s.fixed[i]) return [c, r];
  const mid = cols / 2, t = Math.tan(s.yaw), tx = (c + 0.5 - mid) / projX, x = (tx - t) / (1 + tx * t), sc = mid + projX * x - 0.5;
  const scene = r + 0.5 - Math.round(-(c + 0.5 - mid) * s.roll);
  return [sc, smoothRow(sc + 0.5, hor + (scene - hor) * (1 - x * t) / Math.sqrt(1 + t * t)) - 0.5];
}
// the slope of the line through the middle of the screen: where the crosshair is
const aimSlope = () => (hor + (SMOOTH.live ? SMOOTH.fy : 0) - (rows >> 1)) / projY;
// in the shaders: the place in the grid (in cells) to show at place q of the screen. A marked cell's code has 128 added
const SMOOTH_GLSL = `
uniform vec4 view; uniform float horizon; // view: tan of the angle left over, rows down, rows of tilt a column, columns per unit of slope (0: no sliding)
bool stays(vec2 c) { return texture2D(cells, (c + 0.5) / grid).r > 0.5; }
vec2 viewCell(vec2 q) {
  if (view.w <= 0.0 || stays(floor(q))) return q;
  float mid = grid.x * 0.5, tx = (q.x - mid) / view.w, den = 1.0 - tx * view.x;
  vec2 s = vec2(mid + view.w * (tx + view.x) / den, q.y + (q.x - mid) * view.z - view.y);
  s.y = horizon + (s.y - horizon) * sqrt(1.0 + view.x * view.x) / den;
  s.x = clamp(s.x, 0.0, grid.x - 0.001);
  s.y = clamp(s.y + floor(0.5 - (floor(s.x) + 0.5 - mid) * view.z), 0.0, grid.y - 0.001);
  return stays(floor(s)) ? q : s; // (behind the dash: there's no scene there to slide in)
}`;
function smoothUniforms(gl, U, world) {
  const s = SMOOTH, on = world && s.live;
  gl.uniform4f(U('view'), on ? Math.tan(s.yaw) : 0, on ? s.fy : 0, on ? s.roll : 0, on ? projX : 0); gl.uniform1f(U('horizon'), hor);
}
