// ===== the view tilting with what you're in (DRIVING_PLAN.md #7: roll in the view). The column renderer has one
// horizon row for every column, so the picture can't be turned; instead, once the scene's drawn and before the dash,
// what's in your hand and the HUD, each column of cells slides up or down in proportion to how far it is from the
// middle (a shear). Uprights stay upright, which in a grid of letters reads as the tilt. What's uncovered at the top
// and bottom of a column repeats its edge row (sky above, the road below).
// At the wheel, from the driving seat or the bumper: the body's roll on its springs (vehicle-physics.js carSprung), a
// little more than the body's own so you can see it; never in the chase cam, which swings into the bend instead.
// Flying: 40% of the aircraft's bank, the chase camera leaning with it. None with calm effects on.
const VIEW_ROLL = { car: 1.5, air: 0.4, max: 0.3 };
let viewRollTmp = null;
function viewRoll() { // radians, positive = the world tilting up on the right (you rolling to the right)
  if (freecam || calmFx()) return 0;
  let r = 0;
  if ((mode === 'drive' || mode === 'taxi') && me && !chaseOn) { const b = carSprung(me); r = b ? b[1] * VIEW_ROLL.car : 0; }
  else if (mode === 'air' && pilot && !wreckCam) r = (pilot.roll || 0) * VIEW_ROLL.air;
  return clamp(r, -VIEW_ROLL.max, VIEW_ROLL.max);
}
// the rows column x moves by for a roll of r (up is negative)
const viewRollShift = (x, r) => Math.round(-(x + 0.5 - cols / 2) * Math.tan(r) * cw / FS);
function rollView(r = viewRoll()) {
  if (!r || viewRollShift(0, r) === 0) return;
  const bufs = [CH, COL, BG, ZB, ZBG, FL, FOGS, FOGB, LAMPL, NOGLOW];
  if (!viewRollTmp || viewRollTmp.length !== rows) viewRollTmp = new Array(rows);
  const t = viewRollTmp;
  for (let x = 0; x < cols; x++) {
    const k = viewRollShift(x, r);
    if (!k) continue;
    for (const A of bufs) {
      for (let y = 0; y < rows; y++) t[y] = A[y * cols + x];
      for (let y = 0; y < rows; y++) A[y * cols + x] = t[clamp(y - k, 0, rows - 1)];
    }
  }
}
