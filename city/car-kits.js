// ===== a body kit fitted at the garage (car-tuning.js KITS), drawn on the car (city-sprites.js drawVehicleBody calls
// drawCarKit after the wheels). The street kit, in the body's colour: a lip under the front bumper, a skirt along each
// sill between the wheels, a valance under the back bumper. The race kit, in carbon (dark, with a sheen on its top
// faces): a splitter standing out from under the nose, two canards on each front corner, deeper skirts, a diffuser
// under the tail with four fins, and the arches flared out over the wheels. A bumper torn off or hanging (damage.js) takes its end of the kit with it. The small
// pieces (the canards) only within MIRROR_NEAR, where they're more than a cell.
const KIT_SHAPE = { // (chunky on purpose: thinner than a few centimetres, it's lost in the cells from a few metres off)
  street: { lip: [.012, .008, .004, .013], skirt: [.0055, .004, .026], back: [.01, .006, .004, .013] }, // lip/back: [half length, out past the body, z0, z1]; skirt: [half width, z0, z1]
  race: { lip: [.017, .026, .003, .011], skirt: [.007, .003, .03], back: [.013, .016, .002, .012], flare: .009 }, // flare: how far the arches stand out
};
function drawCarKit(m, vx, vy, hx, hy, hl, hw, axles, R, body) {
  const K = KIT_SHAPE[m.look?.kit]; if (!K || m.wrecked) return;
  const race = m.look.kit === 'race', near = vx * vx + vy * vy < MIRROR_NEAR * MIRROR_NEAR;
  const at = (u, v) => [vx + hx * u - hy * v, vy + hy * u + hx * v], gone = (m.wounds?.bumpers | m.wounds?.hang) || 0;
  const paint = (f, L) => C(body, Math.max(.6, (1.5 + L * .45) * shadeFace(f) + (f === 5 ? .6 : 0)));
  const carbon = (f, L) => f === 6 ? C(BLACK, 0) : C(GRAY, (f === 5 ? 1 : .45) + L * .1 * shadeFace(f));
  const shade = race ? carbon : paint, fill = col => (i, t, L) => (BG[i] = col(HIT.face, L), set(i, ' ', 0), true);
  const box = (u, v, du, dv, z0, z1, col = shade) => { const [x, y] = at(u, v); vehicleDrawBox(boxAt(x, y, hx, hy, du, dv, z0, z1), fill(col)); };
  // the front: a lip (or a splitter, with an endplate each side), out past the bumper
  const [lh, lo, lz0, lz1] = K.lip;
  if (!(gone & 1)) {
    box(hl + lo - lh, 0, lh, hw * (race ? 1.02 : .92), lz0, lz1);
    if (race) for (const sd of [-1, 1]) {
      box(hl + lo - lh, sd * hw * 1.02, lh, .002, lz0, lz1 + .01); // (the endplates)
      if (near) for (const z of [.026, .038]) box(hl - .014, sd * (hw + .006), .011, .006, z, z + .0035); // the canards, two a side
    }
  }
  // the skirts, between the wheel arches; the race kit's arches flared out over the wheels in the body's colour
  const [sw, sz0, sz1] = K.skirt, u0 = axles[1] + R * 1.3, u1 = axles[0] - R * 1.3;
  for (const sd of [-1, 1]) {
    if (u1 > u0) box((u0 + u1) / 2, sd * (hw + sw * .7), (u1 - u0) / 2, sw, sz0, sz1);
    if (K.flare) for (const ax of axles) box(ax, sd * (hw + K.flare / 2), R * 1.35, K.flare / 2, R * 1.75, R * 2.25, paint);
  }
  // the back: a valance, or a diffuser and its fins
  const [bh, bo, bz0, bz1] = K.back;
  if (!(gone & 2)) {
    box(-hl - bo + bh, 0, bh, hw * (race ? .9 : .92), bz0, bz1);
    if (race) for (const f of [-.66, -.22, .22, .66]) box(-hl - bo + bh, f * hw, bh, .0025, bz0, bz1 + .014);
  }
}
