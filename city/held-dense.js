// ===== held items, drawn at a little over the world's own character size
// Pictures sample shaped surfaces into colour cells, lit from the top left.
// Explicitly tagged labels and wires retain their characters.
const D_RAMP = ' .:-=+*#%@', D_ASPECT = 0.6; // a character is about 0.6 as wide as it is tall
const dRamp = b => D_RAMP[clamp(Math.round(b * (D_RAMP.length - 1)), 1, D_RAMP.length - 1)];
const D_FILL = '=+*#%@', dFill = b => D_FILL[clamp(Math.round(b * (D_FILL.length - 1)), 0, D_FILL.length - 1)]; // solid: light shows in the colour
// a picture W x H cells (a column sits on x = 0, so thin upright things down the middle show): fn(x, y) for each cell's centre (in row heights from the middle, so circles come out round)
// gives null (nothing there) or [character, colour]. Returns [lines, colour of cell (ch, row, col)]
function sculpt(W, H, fn) {
  const cells = [];
  for (let r = 0; r < H; r++) { const row = []; for (let k = 0; k < W; k++) row.push(fn((k - (W >> 1)) * D_ASPECT, r + 0.5 - H / 2) || null); cells.push(row); }
  return [cells.map(row => row.map(c => c ? c[0] : ' ').join('')), (ch, r, k) => cells[r][k] ? cells[r][k][1] : 0];
}
// Surface samples fill cells; only explicitly tagged printing stays as text.
// The third thing it gives is the same picture sampled HELD_FINE times finer each way (held-raster.js draws that in your
// hand; what's put down, and everything measured off the characters, uses the first two).
function sculptSurface(W,H,sample){
  const solid=(x,y)=>{const cell=sample(x,y);if(cell&&cell[0]===' '&&cell[1]===0)return null;if(cell&&!cell[2])cell[0]='\u0001';return cell;};
  const picture=sculpt(W,H,solid);
  picture.push(k=>{
    const cells=new Array(W*k*H*k);
    for(let r=0,i=0;r<H*k;r++)for(let c=0;c<W*k;c++,i++)cells[i]=solid(((c+.5)/k-.5-(W>>1))*D_ASPECT,(r+.5)/k-H/2)||null;
    return cells;
  });
  return picture;
}
// light on a surface with normal (nx, ny up-is-negative, nz toward you): from the top left, a little in front
const dLight = (nx, ny, nz) => clamp(0.15 + 0.85 * Math.max(0, -0.45 * nx - 0.55 * ny + 0.7 * nz), 0, 1);
const dSphere = (x, y, R) => { const nx = x / R, ny = y / R, q = 1 - nx * nx - ny * ny; return q < 0 ? -1 : dLight(nx, ny, Math.sqrt(q)); };
const dCyl = (x, hw) => { const nx = x / hw; return Math.abs(nx) > 1 ? -1 : dLight(nx, -0.15, Math.sqrt(1 - nx * nx)); };
// bites out of the right-hand side, more the less there's left: true inside a bite, 'rim' just inside its edge
function dBites(x, y, f, R, n = 3) {
  const gone = Math.round((1 - f) * n);
  for (let k = 0; k < gone; k++) { const bx = R * 0.92, by = (k - 0.5) * R * 0.75, d = Math.hypot(x - bx, y - by) - R * 0.55; if (d < 0) return true; }
  for (let k = 0; k < gone; k++) { const bx = R * 0.92, by = (k - 0.5) * R * 0.75; if (Math.hypot(x - bx, y - by) - R * 0.55 < 0.7) return 'rim'; }
  return false;
}
const DENSE = {
  apple: (it, f) => sculptSurface(26, 13, (x, y) => {
    const R = 5.2;
    if (Math.abs(x - 0.25 - (y + R) * -0.18) < 0.28 && y < -R * 0.65 && y > -R * 1.2) return ['|', C(BRICK, 11)]; // the stem
    const lx = x - 1.5, ly = y + R * 1.02, lu = lx * 0.8 + ly * 0.6, lv = -lx * 0.6 + ly * 0.8; // the leaf, tilted
    if ((lu / 1.5) ** 2 + (lv / 0.55) ** 2 < 1) return [lv < 0 ? '~' : '-', C(GREEN, 9 + (lv < 0 ? 4 : 1))];
    const dimple = Math.max(0, 1 - Math.abs(x) / 1.4) * 0.9 * (y < 0 ? 1 : 0.25), r = R * (1 + 0.04 * Math.sign(y)) - dimple;
    if (Math.hypot(x / 1.08, y) > r) return null;
    const bite = dBites(x, y, f, R);
    if (bite === true) return null;
    if (bite === 'rim') return [':', C(WARM, 14)]; // white flesh where it's been bitten
    const b = dSphere(x / 1.08, y, R), spec = Math.hypot(x / 1.08 + R * 0.38, y + R * 0.42) < 0.75; // a glint, top left
    return [spec ? '@' : dFill(b), spec ? C(WHITE, 15) : C(RED, 6 + b * 9)];
  }),
  coffee: (it, f) => sculptSurface(30, 17, (x, y) => {
    const top = -4.6, bot = 7.5, hw = 4.6 - (y - top) / (bot - top) * 1.1; // a paper cup, narrowing to the base
    if (y < top - 0.2) { // the steam: two wisps curling up while it's hot
      if (f <= 0.25 || y < top - 3.6) return null;
      for (const s of [-1.6, 0, 1.6]) { const wx = s + Math.sin(y * 1.3 + T * 2.5 + s * 2) * 0.55; if (Math.abs(x - wx) < 0.22) return [Math.cos(y * 1.3 + T * 2.5 + s * 2) > 0 ? '(' : ')', C(WHITE, 6 + (y - top + 3.6) * 1.5)]; }
      return null;
    }
    if (y < top + 1.1) { // the lid: a rim, a raised dome with the sip hole
      if (Math.abs(x) > hw + 0.35) return null;
      if (y > top + 0.6) return ['=', C(WHITE, 13)];
      if (Math.abs(x) > hw - 0.3) return null;
      return [' ',C(Math.abs(x+.9)<.3?GRAY:WHITE,Math.abs(x+.9)<.3?3:8+dCyl(x,hw)*6)];
    }
    if (y > bot || Math.abs(x) > hw) return null;
    const b = dCyl(x, hw), band = y > -0.6 && y < 3.2;
    if (band) { // the sleeve: brown card, CAFE printed on it
      const word = 'CAFE', k = Math.floor((x + 1.2) / 0.6);
      if (Math.abs(y - 1.3) < 0.5 && k >= 0 && k < 4) return [word[k],C(WHITE,15),true];
      return [dFill(b * 0.8), C(BRICK, 6 + b * 8)];
    }
    return [dFill(b), C(WHITE, 7 + b * 8)];
  }),
  slice: (it, f) => sculptSurface(26, 14, (x, y) => {
    const top = -6, tip = 7, half = 7.4 * (tip - y) / (tip - top); // a wedge, point down
    if (y < top || y > tip || Math.abs(x) > half) return null;
    const eaten = (1 - f) * (tip - top - 2.5); // eaten from the crust down (the tip stays in your hand), a bite-shaped edge
    if (y < top + eaten + (eaten > 0 ? 0.9 - Math.abs(Math.sin(x * 0.9)) * 1.2 : 0)) return null;
    if (y < top + 1.6 && eaten <= 0) { const b = clamp(0.35 + 0.5 * Math.cos((y - top) / 1.6 * Math.PI - 0.6) - x * 0.02, 0, 1); return [dFill(b), C(BRICK, 6 + b * 9)]; } // the crust
    for (const [px, py] of [[-2.6, -2.6], [1.8, -2.2], [-0.4, 0.4], [2.6, 0.9], [-1.3, 3.3]]) { // pepperoni
      const d = Math.hypot(x - px, y - py);
      if (d < 1.15) return [d < 0.5 ? '@' : 'O', C(RED, 8 + (1 - d) * 5)];
    }
    const n = noise(x * 1.6, y * 1.6, 951), b = clamp(0.45 + n * 0.5, 0, 1); // the cheese, bubbled
    return [n > 0.72 ? 'o' : dFill(b), C(n > 0.72 ? ORANGE : YEL, 7 + b * 8)];
  }),
};
const sparkBurn = () => fx.spark > 0 ? clamp(1 - fx.spark / 25, 0, 1) : 0; // how far down a lit sparkler has burnt, 0..1
// the item; the hand is drawn as usual afterwards
function drawHeldDense(it, cx, hy, hsz, picture = heldPicture(it), s = heldFrame(it, picture).s) {
  g.font = s + 'px monospace';
  const w = g.measureText('M').width, { art, col, width: artW } = picture, top = hy + heldPictureTop(picture, s, hsz) + hsz * .3;
  if (it.id !== 'yoyo') { // (a yo-yo is drawn by drawYoyo, hanging from your fingers)
    g.save();
    const phase = heldUsePhase(it);
    if (HELD_FLIP.has(it.id) && phase >= 0) g.scale(.12 + .88 * Math.abs(Math.cos(phase * Math.PI * 2)), 1);
    drawHeldRaster(picture, cx - artW * w / 2, top, s, w); g.restore();
  }
  if (it.id === 'sparklers' && fx.spark > 0) drawSparks(cx, top + (sparkBurn() * 9) * s, s * 2); // (at the burning point, working its way down)
  g.font = FS + 'px monospace';
}
