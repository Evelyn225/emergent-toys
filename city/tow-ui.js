// ===== the tow truck on screen (tow-job.js): a pickup with an A-frame mast in its bed, a boom out over the tail, the
// cable down to a wheel-lift bar across the back, and an amber light bar on the cab roof, flashing while it's working.
// city-sprites.js's drawVehicle calls drawTowRig for any car with towTruck set (it stays one when the shift's over).
function drawTowRig(m, vx, vy, hx, hy) {
  const [hl, hw, top, cab, chl, cof] = vehicleDims(m), wreck = !!m.wrecked;
  const at = (u, v) => [vx + hx * u - hy * v, vy + hy * u + hx * v];
  const paint = (col, lv) => (i, t, L) => { const f = HIT.face; BG[i] = C(wreck ? GRAY : col, wreck ? 0.6 : (lv + L * 0.12) * shadeFace(f)); return set(i, ' ', 0), true; };
  const box = (u, v, l, w, z0, z1, shade) => { const [x, y] = at(u, v); vehicleDrawBox(boxAt(x, y, hx, hy, l, w, z0, z1), shade); };
  const steel = paint(GRAY, 1.4), yellow = paint(YEL, 3.5);
  const mastU = -hl * 0.2, tipU = -hl - 0.055, boomZ = cab + 0.005;
  for (const sd of [-1, 1]) box(mastU, sd * hw * 0.35, 0.008, 0.008, top - 0.01, boomZ + 0.012, yellow); // the A-frame's legs, up out of the bed
  box((mastU + tipU) / 2, 0, (mastU - tipU) / 2, 0.009, boomZ, boomZ + 0.014, yellow); // the boom, back over the tail
  box(tipU, 0, 0.003, 0.003, 0.034, boomZ, steel); // the cable
  box(tipU + 0.01, 0, 0.018, hw * 0.75, 0.018, 0.034, steel); // the wheel-lift bar
  // the light bar: amber, its two halves taking turns while it's out on a job
  const working = !wreck && typeof tow !== 'undefined' && tow && tow.truck === m, ph = fract(T * 2.2) < 0.5;
  for (const sd of [-1, 1]) box(cof, sd * hw * 0.32, 0.012, hw * 0.3, cab, cab + 0.014,
    (i, t, L) => { BG[i] = working && (sd > 0) === ph ? C(ORANGE, 15) : C(ORANGE, wreck ? 1 : 4 + L * 0.1); return set(i, ' ', 0), true; });
}
// the car on the hook, drawn with that end up on the wheel-lift (50 cm) and the other end's wheels on the road: the
// ground under it, as drawVehicle's frame sees it, raised toward the hooked end
const TOW_LIFT = 0.05;
function towLiftSample(m) {
  const end = tow?.hooked?.car === m ? tow.hooked.end : 0;
  if (!end) return roadGroundHeight;
  const axle = vehicleDims(m)[0] * 0.62;
  return (x, y) => roadGroundHeight(x, y) + TOW_LIFT * clamp(((rel(x - m.x) * m.hx + rel(y - m.y) * m.hy) * end + axle) / (2 * axle), 0, 1);
}
