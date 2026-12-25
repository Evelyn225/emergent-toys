// ===== what's in your hand, painted into one small picture and then drawn whole. Drawn a square at a time under the
// swing of your arm, every square had its own soft edge and the background showed through as a grid of thin lines.
// Each of an item's cells is HELD_FINE by HELD_FINE pixels here (held-dense.js samples its shape that finely).
const HELD_FINE = 2;
const heldRaster = { canvas: null, picture: null, s: 0, pw: 0, ph: 0 };
function paintHeldRaster(picture, s, w) {
  const R = heldRaster, k = picture.fine ? HELD_FINE : 1, W = picture.wide, H = picture.height;
  R.picture = picture; R.s = s; R.pw = Math.max(1, Math.round(w / k)); R.ph = Math.max(1, Math.round(s / k));
  R.canvas ||= document.createElement('canvas');
  R.canvas.width = W * k * R.pw; R.canvas.height = H * k * R.ph; // (also clears it)
  const c = R.canvas.getContext('2d'), { art, col, fine, turn } = picture, solid = '\u0001';
  const turning = (r, x) => turn && r >= 2 && r < H - 2 && x >= turn[0] && x < turn[1]; // (a page going over: heldPageTurn)
  for (let r = 0; r < H * k; r++) {
    const row = r / k | 0;
    let under = 0; // (what lettering is printed on: the colour just before it)
    for (let x = 0; x < W * k; x++) {
      const at = x / k | 0; let colour = 0;
      if (fine && !turning(row, at)) {
        const cell = fine[r * W * k + x];
        if (cell?.[0] === solid) colour = under = cell[1]; else if (cell?.[2]) colour = under;
      } else if (art[row][at] === solid) colour = col(solid, row, at);
      if (colour) { c.fillStyle = PAL[colour]; c.fillRect(x * R.pw, r * R.ph, R.pw, R.ph); }
    }
  }
  // lettering, wires and the like, over it at their own size
  c.font = s + 'px monospace'; c.textBaseline = 'top'; c.lineJoin = 'round'; c.lineWidth = Math.max(2, s * .14); c.strokeStyle = 'rgba(0,0,0,0.55)';
  const letters = [];
  for (let r = 0; r < H; r++) for (let x = 0; x < art[r].length; x++) if (art[r][x] !== ' ' && art[r][x] !== solid) letters.push([art[r][x], x * k * R.pw, r * k * R.ph, PAL[col(art[r][x], r, x)]]);
  for (const [ch, x, y] of letters) c.strokeText(ch, x, y);
  for (const [ch, x, y, colour] of letters) { c.fillStyle = colour; c.fillText(ch, x, y); }
}
// (x, top): where its characters would have started; s, w: their size
function drawHeldRaster(picture, x, top, s, w) {
  const R = heldRaster;
  if (R.picture !== picture || R.s !== s) paintHeldRaster(picture, s, w);
  const k = picture.fine ? HELD_FINE : 1, grip = picture.gripRows; // (its middle stays over your fingers, and its base in them)
  g.drawImage(R.canvas, Math.round(x + picture.width * w / 2 - picture.width * k * R.pw / 2), Math.round(top + grip * s - grip * k * R.ph));
}
// a picture straight from sculptSurface (the revolver, the fire hose): drawn from its top left
const rawPictures = new WeakMap();
function drawSculpted(sculpted, x, top, s) {
  let p = rawPictures.get(sculpted);
  if (!p) { const [art, col, finer] = sculpted; rawPictures.set(sculpted, p = { art, col, width: art[0].length, wide: art[0].length, height: art.length, gripRows: art.length, fine: finer ? finer(HELD_FINE) : null }); }
  g.font = s + 'px monospace'; drawHeldRaster(p, x, top, s, g.measureText('M').width);
}
