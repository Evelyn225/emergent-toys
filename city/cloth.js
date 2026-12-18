// ===== cloth that moves in the wind: a thin sheet that really bends, not a flat box shaded to look like it does.
// A sheet is a box (boxAt) whose u axis is the sheet's normal: the cloth lies at u = b.disp(v, w), anywhere within
// |u| <= b.hl (its most swing either way). rayCloth marches a ray through that box to where it crosses the sheet.
// The wind's strength is clothWind() (architecture-render.js: a breeze 0.5, a storm about 2.7).

const CLOTH_STEPS = 10; // (samples across the box: enough to find a crossing of a sheet this gentle)
// The sheet as a ray hits it: HIT.v, HIT.w on it, HIT.u its offset there, HIT.face 1 or 2 for the side you see
// (as rayBox's u faces), HIT.slope how far it's turned toward (+) or away from (-) the light falling across it.
function rayCloth(ox, oy, oz, rx, ry, rz, b) {
  const qx = ox - b.x, qy = oy - b.y;
  const lu = qx * b.c + qy * b.s, lv = -qx * b.s + qy * b.c, du = rx * b.c + ry * b.s, dv = -rx * b.s + ry * b.c;
  let t0 = 0.01, t1 = Infinity;
  for (const [o, d, lo, hi] of [[lu, du, -b.hl, b.hl], [lv, dv, -b.hw, b.hw], [oz, rz, b.z0, b.z1]]) {
    if (Math.abs(d) < 1e-12) { if (o < lo || o > hi) return -1; continue; }
    const a = (lo - o) / d, c = (hi - o) / d;
    t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
  }
  if (!(t0 < t1)) return -1;
  const g = t => lu + du * t - b.disp(lv + dv * t, oz + rz * t);
  let ta = t0, ga = g(ta);
  for (let k = 1; k <= CLOTH_STEPS; k++) {
    let tb = t0 + (t1 - t0) * k / CLOTH_STEPS; const gb = g(tb);
    if (ga === 0 || ga * gb < 0) { // crossed it between ta and tb: home in
      for (let j = 0; j < 6; j++) { const tm = (ta + tb) / 2, gm = g(tm); if (ga * gm <= 0) tb = tm; else { ta = tm; ga = gm; } }
      const t = (ta + tb) / 2, v = lv + dv * t, w = oz + rz * t, e = 0.002;
      HIT.u = b.disp(v, w); HIT.v = v; HIT.w = w; HIT.face = du < 0 ? 1 : 2;
      HIT.slope = (b.disp(v + e, w) - b.disp(v - e, w)) / (2 * e) * (du < 0 ? 1 : -1); // (the cloth's tilt across, seen from your side)
      return t;
    }
    ta = tb; ga = gb;
  }
  return -1;
}
// which way the wind blows (a unit vector): mostly from the west, wandering a little
function clothWindDir() { const a = 0.35 + 0.25 * Math.sin(T * 0.031) + 0.1 * Math.sin(T * 0.11); return [Math.cos(a), Math.sin(a)]; }
// the same wind as a velocity along the ground, in cells a second: what smoke, steam, soot and leaves drift on outside
// (a breeze about 0.037, a storm about 0.2), so they lean the way the flags fly
function windVel(scale = 1) { const [fx, fy] = clothWindDir(), s = 0.074 * clothWind() * scale; return [fx * s, fy * s]; }
// a gust: 0.3 .. 1, slow and uneven, each thing its own (ph)
const clothGust = ph => 0.65 + 0.2 * Math.sin(T * 0.37 + ph) + 0.15 * Math.sin(T * 0.91 + ph * 1.7);
// light on a fold: brighter where it turns to you across the light, darker in the troughs
const clothLight = k => clamp(1 + HIT.slope * k, 0.55, 1.35);

// A banner hung from a rail along its top (z1): it swings out from the rail as a whole, more the further down, and
// ripples along its width, the bottom most. ph: its own gusts. Returns the box to draw with rayCloth.
function clothBanner(box, ph) {
  const wind = clothWind(), h = box.z1 - box.z0, gust = clothGust(ph);
  const swing = 0.01 * wind * gust * Math.sin(T * 1.3 + ph), ripple = 0.005 * wind * gust;
  const hl = Math.abs(swing) + ripple + 0.002;
  return { ...box, hl, disp: (v, w) => {
    const k = clamp((box.z1 - w) / h, 0, 1);
    return k * (swing + ripple * k * Math.sin(v * 38 - T * (2.4 + wind) + ph)) + 0.0015 * k * Math.sin(v * 15 + ph);
  } };
}

// A flag on a pole at (x, y), the hoist from z0 to z1, flying toward (fx, fy) (a unit vector) for fly: a wave running
// out along it to the free end, bigger there, quicker the harder it blows. Drawn with shade(i, t, L, along) where
// along is 0 at the pole and 1 at the free end; HIT.w the height on it.
function drawFlag(x, y, z0, z1, fx, fy, fly, ph, shade) {
  const wind = clothWind(), gust = clothGust(ph), amp = fly * (0.07 + 0.05 * wind) * gust;
  const box = boxAt(x + fx * fly / 2, y + fy * fly / 2, -fy, fx, amp + 0.002, fly / 2, z0 - fly * .08, z1); // (u: the flag's normal; v: out from the pole)
  const droop = fly * 0.12 / (0.5 + wind); // (a light breeze: it hangs a little at the free end)
  box.disp = (v, w) => { const a = (v + fly / 2) / fly; return amp * a * Math.sin(a * 7 - T * (4 + 2.5 * wind) + ph) * (0.8 + 0.2 * Math.sin(w * 90 + T * 3)); };
  const sag = v => droop * ((v + fly / 2) / fly) ** 2;
  drawBox(box, (i, t, L) => {
    const along = (HIT.v + fly / 2) / fly, lo = z0 - sag(HIT.v), hi = z1 - sag(HIT.v);
    if (HIT.w < lo || HIT.w > hi) return false; // (the sheet's outline: the free end dropping a little)
    return shade(i, t, L * clothLight(4), along);
  }, rayCloth);
}

// a flagpole on a roof (props.js roofs, kind 'flag'): a white pole with a ball on top, the flag at the head of it.
// The designs are plain ones of the city's own: two or three bands across, two halves, or a field with a stripe.
const ROOF_FLAG = { pole: 0.42, hoist: 0.09, fly: 0.15 }, ROOF_FLAG_COLS = [RED, BLUE, GREEN, YEL, WHITE, ORANGE, MAG, CYAN];
function drawRoofFlag(o, vx, vy) {
  const top = o.z + ROOF_FLAG.pole, [fx, fy] = clothWindDir(), pick = k => ROOF_FLAG_COLS[o.cols[k] * ROOF_FLAG_COLS.length | 0];
  let a = pick(0), b = pick(1), c = pick(2); if (b === a) b = a === WHITE ? RED : WHITE; if (c === a || c === b) c = WHITE === a || WHITE === b ? BLUE : WHITE;
  rod(vx, vy, o.z, vx, vy, top + 0.01, 0.0025, WHITE, 0.9);
  drawBox(boxAt(vx, vy, 1, 0, 0.006, 0.006, top + 0.01, top + 0.022), (i, t, L) => (BG[i] = C(YEL, 4 + L * 0.4), set(i, ' ', 0), true)); // (the ball)
  drawFlag(vx, vy, top - ROOF_FLAG.hoist, top, fx, fy, ROOF_FLAG.fly, o.x * 3.7 + o.y, (i, t, L, along) => {
    const h = (HIT.w - (top - ROOF_FLAG.hoist)) / ROOF_FLAG.hoist; // (0 at the foot of the flag, 1 at its head; near enough with the droop)
    const col = o.design === 0 ? (h > 0.66 ? a : h > 0.33 ? b : c) : o.design === 1 ? (h > 0.5 ? a : b) : o.design === 2 ? (along < 0.4 ? a : b) : (Math.abs(h - 0.5) < 0.14 ? b : a);
    BG[i] = C(col, Math.max(2.5, 3 + L * 0.5)); return set(i, ' ', 0), true;
  });
}
