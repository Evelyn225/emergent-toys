// ---- vehicle parts (drawn by city-sprites.js drawVehicleBody): wheels as real round things that roll, wing mirrors,
// number plates, and the fire engine. Body frame as there: u along the car (+ forward), v across (+ its left), w up.

// wheels: a tyre on its rim, sat on the road (its centre one radius up), turning as the car goes. Each is a short
// cylinder on its own (rayWheel), set a little in from the side so it sits in the arch the body leaves open for it.
const WHEEL_R = 0.03, WHEEL_TYRE_W = 0.012, WHEEL_INSET = 0.003;
const TYRE_SQUASH = 0.3; // (a flat: the rim down this much of the radius, the tyre flattened under it on the road)
// a bumper hanging (damage.js): come away at one corner, that end down on the road, the other still on its bracket;
// out in front of the face it came off. Drawn in six short lengths, each a little lower.
function drawHangingBumpers(m, vx, vy, hx, hy, hl, hw, body) {
  const hang = m.wounds?.hang || 0;
  if (!hang || m.wrecked) return;
  const n = 6, at = (u, v) => [vx + hx * u - hy * v, vy + hy * u + hx * v];
  for (const end of [1, -1]) {
    if (!(hang & (end > 0 ? 1 : 2))) continue;
    const s = hash(m.id ?? 0, end, 4417) < 0.5 ? -1 : 1, u = end * (hl + 0.005); // (s: the side that's come away)
    for (let k = 0; k < n; k++) {
      const v = (-1 + (2 * k + 1) / n) * hw * 0.96, drop = (v * s / hw + 1) / 2, w = 0.016 - 0.012 * drop * drop;
      const [x, y] = at(u, v);
      vehicleDrawBox(boxAt(x, y, hx, hy, 0.004, hw * 0.96 / n + 0.001, w - 0.004, w + 0.004), (i, t, L) => {
        BG[i] = C(body, Math.max(.6, (1.5 + L * .45) * shadeFace(HIT.face) + (HIT.face === 5 ? .6 : 0))); return set(i, ' ', 0), true;
      });
    }
  }
}
// a wheel clamp (impound.js): a yellow plate over the outside of the wheel, an arm over the top of the tyre, a lock
function drawWheelClamp(x, y, hx, hy, sd, R, W, cz) {
  const out = (v, u = 0) => [x + hx * u - hy * v * sd, y + hy * u + hx * v * sd];
  const paint = (lv, glint) => (i, t, L) => { BG[i] = C(YEL, Math.max(.5, (lv + L * .5) * shadeFace(HIT.face))); return set(i, glint && HIT.face === 5 ? '.' : ' ', C(WHITE, 6)), true; };
  let [px_, py_] = out(W + 0.004);
  vehicleDrawBox(boxAt(px_, py_, hx, hy, R * 0.7, 0.003, cz - R * 0.55, cz + R * 0.55), paint(5.5)); // the plate
  [px_, py_] = out(W * 0.2);
  vehicleDrawBox(boxAt(px_, py_, hx, hy, 0.006, W * 0.95, cz + R * 0.95, cz + R * 1.12), paint(5)); // the arm over the tread
  [px_, py_] = out(W + 0.012);
  vehicleDrawBox(boxAt(px_, py_, hx, hy, 0.008, 0.006, cz - 0.006, cz + 0.008), paint(1.6, true)); // the lock
}
// a cylinder lying across the car (its axis along v) in box b: centre height b.zc, radius b.R, half width b.hw. Sets
// HIT as rayBox does: face 3 / 4 the outer / inner disc (v > 0 / v < 0), 7 the tread; HIT.w the height above ground.
function rayWheel(ox, oy, oz, rx, ry, rz, b) {
  const qx = ox - b.x, qy = oy - b.y, R = b.R, W = b.hw;
  const lu = qx * b.c + qy * b.s, lv = -qx * b.s + qy * b.c, du = rx * b.c + ry * b.s, dv = -rx * b.s + ry * b.c, lz = oz - b.zc;
  let best = -1, face = 0;
  if (Math.abs(dv) > 1e-12) for (const [vv, f] of [[W, 3], [-W, 4]]) { // the two discs
    const t = (vv - lv) / dv;
    if (t > 0.01 && (best < 0 || t < best)) { const u = lu + du * t, z = lz + rz * t; if (u * u + z * z <= R * R) { best = t; face = f; } }
  }
  const a = du * du + rz * rz; // the tread: (u, z) on the circle, v within the width
  if (a > 1e-12) {
    const bb = lu * du + lz * rz, disc = bb * bb - a * (lu * lu + lz * lz - R * R);
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      for (const t of [(-bb - sq) / a, (-bb + sq) / a]) if (t > 0.01) { if ((best < 0 || t < best) && Math.abs(lv + dv * t) <= W) { best = t; face = 7; } break; }
    }
  }
  if (best < 0) return -1;
  HIT.face = face; HIT.u = lu + du * best; HIT.v = lv + dv * best; HIT.w = oz + rz * best;
  return best;
}
// how far round its wheels have turned (radians): from how far it's gone since it was last drawn. Backwards in reverse
function wheelRoll(m, R) {
  if (m._rollT === undefined) { m._rollT = T; m.roll = hash(m.id ?? 0, 7, 31) * TAU; } // (parked cars don't all line their spokes up)
  const dt = clamp(T - m._rollT, 0, 0.2); m._rollT = T;
  if (!m.wrecked) m.roll += (m.v || 0) * dt / R;
  return m.roll;
}
// the rims: spokes, and how bright the metal is (lo: the gaps between the spokes)
const RIMS = {
  alloy: { spokes: 5, hi: 3.2, lo: 0.9, hub: 4 }, // (most cars: silver five-spokes)
  sport: { spokes: 10, hi: 3.8, lo: 0.6, hub: 4.5 }, // (thin and many: the sports car)
  dark: { spokes: 6, hi: 1.6, lo: 0.5, hub: 2.4 }, // (the SUV and the pickup: dark grey alloys)
  steel: { spokes: 8, hi: 2.2, lo: 1.4, hub: 1.2, holes: true }, // (vans, police, the big trucks: plain steel, a ring of holes)
  chrome: { spokes: 7, hi: 4.8, lo: 1.3, hub: 5.2 }, // (fitted at the garage: car-tuning.js)
};
function rimFor(m, type) {
  if (RIMS[m.look?.rims]) return RIMS[m.look.rims]; // (what you had fitted: car-tuning.js)
  if (m.kind === 'police' || m.kind === 'fire' || m.kind === 'amb' || type === 'van') return RIMS.steel;
  if (m.model === 'car_sports' || type === 'sports') return RIMS.sport;
  if (type === 'suv' || type === 'pickup') return RIMS.dark;
  return RIMS.alloy;
}
// A wheel: the tread dark with its grooves; the sidewall; the rim, its spokes turning with the car (blurred to a
// disc once they'd only flicker); the hub and its cap. axles: u of each; R: radius; hw: the car's half width
function drawWheels(m, vx, vy, hx, hy, axles, R, hw, rim, W = WHEEL_TYRE_W) {
  const roll = m.roll || 0, spin = Math.abs(m.v || 0) / R / 30, blur = clamp((spin - 0.3) / 0.6, 0, 1); // (spin: how far round a frame at 30 fps)
  const wreck = !!m.wrecked, mid = rim.hi * 0.5 + rim.lo * 0.5;
  let cz = R, bare = false; // (this wheel: its centre's height, down on a flat; its hubcap knocked off: damage.js)
  const shade = (i, t, L) => {
    if (HIT.w < 0) return false; // (a flat's rim sits down into the tyre: what would be under the road isn't drawn)
    const f = HIT.face, du = HIT.u, dz = HIT.w - cz, r = Math.hypot(du, dz) / R, ang = Math.atan2(dz, du) + roll;
    if (wreck) { BG[i] = r > .68 && f !== 7 ? C(GRAY, .3) : C(GRAY, .6 + L * .06 + (r < .3 ? .4 : 0)); return set(i, ' ', 0), true; } // (the tyres burnt off: bare rims)
    if (f === 7) { const groove = blur < .5 && fract(ang * 14 / TAU) < .3; BG[i] = groove ? C(BLACK, 0) : C(GRAY, L * .07); return set(i, ' ', 0), true; } // the tread, its grooves black
    if (r > .7) { BG[i] = r > .9 ? C(BLACK, 0) : C(GRAY, L * .06 + (r < .76 ? 1 : 0)); return set(i, ' ', 0), true; } // the sidewall: black rubber at its edge, a sheen across it, the bead lit where it meets the rim
    if (r > .3) {
      const lit = L * .22;
      if (r > .64) { BG[i] = C(GRAY, rim.hi + lit + .4); return set(i, ' ', 0), true; } // the rim's lip
      let on;
      if (rim.holes) on = !(r > .42 && r < .56 && fract(ang * rim.spokes / TAU) < .45); // (a steel wheel: a ring of holes)
      else on = Math.cos(rim.spokes * ang) > (rim.spokes > 6 ? .3 : .1) || r < .36;
      const lv = on ? rim.hi : rim.lo;
      BG[i] = C(GRAY, lv + (mid - lv) * blur + lit); return set(i, ' ', 0), true;
    }
    if (bare) { // the hubcap's off: the bare hub, dark, its wheel nuts round it
      const nut = r > .13 && r < .24 && Math.cos(5 * ang) > .7;
      BG[i] = C(GRAY, r < .07 ? 1.6 : nut ? 1 + (2.6 - 1) * (1 - blur) + L * .12 : .7 + L * .06); return set(i, ' ', 0), true;
    }
    BG[i] = C(GRAY, r < .13 ? rim.hub * .5 + L * .1 : rim.hub + L * .25); return set(i, ' ', 0), true; // the hub, a dark nut in its middle
  };
  const st = wheelSteer(m), front = Math.max(...axles), cs = Math.cos(st), sn = Math.sin(st);
  const saved = vehicleDrawFrame; if (saved?.ground) vehicleDrawFrame = saved.ground; // (the wheels stay on the road while the body leans over them)
  try {
    for (const u of axles) for (const sd of [-1, 1]) {
      const v = sd * (hw - WHEEL_INSET - W), x = vx + hx * u - hy * v, y = vy + hy * u + hx * v;
      const turned = u === front && st !== 0, wx = turned ? hx * cs - hy * sn : hx, wy = turned ? hy * cs + hx * sn : hy; // (the front pair turned with the steering)
      const k = (u === front ? 0 : 2) + (sd > 0 ? 1 : 0); // (as vehicle-physics.js's tyres and damage.js's hubcaps number them)
      cz = R * (1 - TYRE_SQUASH * (wreck ? 0 : m.tyres?.flat?.[k] || 0)); bare = !!(m.wounds?.hubs & (1 << k));
      vehicleDrawBox({ ...boxAt(x, y, wx, wy, R, W, cz - R, cz + R), R, zc: cz }, shade, rayWheel);
      if (m.impound && u === front && sd === m.impound.side) drawWheelClamp(x, y, wx, wy, sd, R, W, cz); // (impound.js)
    }
  } finally { vehicleDrawFrame = saved; }
}
// how far the front wheels are turned (radians; + toward its right, the way your heading goes up as you steer right).
// Yours: from the steering (main.js drive). A cab easing round: toward where it's heading. The rest of the traffic
// swings round a corner in a moment (traffic.js), so its wheels turn in just before and straighten just after
const STEER_MAX = 0.45, WHEEL_BASE = 0.27;
function wheelSteer(m) {
  if (m.wrecked || m.parked) return 0;
  if (playerCar(m)) return m.steerA || 0;
  if (m.pursuit || m.loose) return 0;
  if (m.turnCurv) return clamp(Math.atan(WHEEL_BASE * m.turnCurv), -STEER_MAX, STEER_MAX); // (round a junction's arc: traffic.js turnArc)
  if (m.laneYaw != null) return clamp((mod(Math.atan2(m.hy, m.hx) - m.laneYaw + Math.PI, TAU) - Math.PI) * 2, -STEER_MAX, STEER_MAX); // (easing out round something and back)
  if (m.sigUntil > T) return m.sigSide * STEER_MAX * clamp((m.sigUntil - T - SIGNAL_HOLD + 0.3) / 0.3, 0, 1);
  if (m.nh && m.left < 0.2) return Math.sign(m.hx * m.nh[1] - m.hy * m.nh[0]) * STEER_MAX * clamp(1 - m.left / 0.2, 0, 1);
  return 0;
}
// the body on its springs: the nose dips when it brakes and lifts as it pulls away, it leans out on a bend, and it
// rocks as someone gets in or out. A spring each way, a little underdamped so it settles with a bob. Returns
// [pitch, roll] (radians: + nose down, + its right side up) or null when it's sitting level
const LEAN = { near: 3, pitch: 0.012, roll: 0.05, maxP: 0.035, maxR: 0.045, k: 140, c: 13, rock: 0.5 };
function vehicleLean(m, hx, hy) {
  const yaw = Math.atan2(hy, hx), v = m.v || 0, inside = !!(m.player || m.rider);
  const sprung = carSprung(m); // (on the tyre model, its springs are worked out with it: vehicle-physics.js; this estimate takes over smoothly after)
  if (sprung) { Object.assign(m, { _leanT: T, _lv: v, _ly: yaw, _in: inside, pa: sprung[0], pv: m.susp.pv, ra: sprung[1], rv: m.susp.rv }); return sprung.slice(0, 2); }
  if (m._leanT === undefined) Object.assign(m, { _leanT: T, _lv: v, _ly: yaw, _in: inside, pa: 0, pv: 0, ra: 0, rv: 0 });
  const dt = clamp(T - m._leanT, 0, 0.1);
  if (dt > 1e-4) {
    m._leanT = T;
    const acc = (v - m._lv) / dt, yr = (mod(yaw - m._ly + Math.PI, TAU) - Math.PI) / dt; m._lv = v; m._ly = yaw;
    const still = m.wrecked || m.parked && !inside, L = LEAN;
    const tp = still ? 0 : clamp(-acc * L.pitch, -L.maxP, L.maxP), tr = still ? 0 : clamp(yr * v * L.roll, -L.maxR, L.maxR);
    if (inside !== m._in) { m.rv += (hash(m.id ?? 0, Math.floor(T), 5) < 0.5 ? -1 : 1) * L.rock; m._in = inside; if (inside) m.startT = T; } // (someone getting in or out; in, they start it up)
    for (let k = 0, n = Math.ceil(dt / 0.02), h = dt / n; k < n; k++) { // (small steps: a stiff spring)
      m.pv += ((tp - m.pa) * L.k - m.pv * L.c) * h; m.pa += m.pv * h;
      m.rv += ((tr - m.ra) * L.k - m.rv * L.c) * h; m.ra += m.rv * h;
    }
    m.pa = clamp(m.pa, -L.maxP * 1.5, L.maxP * 1.5); m.ra = clamp(m.ra, -L.maxR * 1.5, L.maxR * 1.5);
  }
  return Math.abs(m.pa) + Math.abs(m.ra) > 0.002 ? [m.pa, m.ra] : null;
}
// the body's frame, pitched and rolled on the ground's (vehicleGroundFrame, movement.js)
function leanFrame(fr, p, r) {
  const mix = (a, b, ca, cb) => a.map((q, k) => q * ca + b[k] * cb);
  const cp = Math.cos(p), sp = Math.sin(p), cr = Math.cos(r), sr = Math.sin(r);
  const f = mix(fr.f, fr.up, cp, -sp), up1 = mix(fr.up, fr.f, cp, sp);
  const side = mix(fr.side, up1, cr, sr), up = mix(up1, fr.side, cr, -sr);
  return { ...fr, f, side, up, tilted: true };
}
// the arch a wheel sits in, on a side of the body (u, w on it): 'hole' where the wheel itself is (leave it to
// drawWheels), 'well' for the dark inside of the arch round it, 'lip' for its edge, else null
function wheelArch(u, w, axles, R) {
  const up = w - R; if (up >= R * 1.3) return null; // (asked for every cell of a side, and most are well above the wheels)
  for (const a of axles) {
    const d = Math.sqrt((u - a) * (u - a) + up * up) / R;
    if (d < 1) return 'hole';
    if (d < 1.2) return 'well';
    if (d < 1.3 && w > R) return 'lip';
  }
  return null;
}
// a number plate on the front or back (v, w on it; w0, w1: its bottom and top): white, a dark border, a line of dark
// characters across it. Lit at night at the back. Returns whether (v, w) was on it
const PLATE_HW = 0.025;
function plateShade(i, L, v, w, w0, w1, lamp = false) {
  if (Math.abs(v) > PLATE_HW || w < w0 || w > w1) return false;
  const mid = (w0 + w1) / 2, edge = Math.abs(v) > PLATE_HW * .93 || Math.abs(w - mid) > (w1 - w0) * .43;
  const ink = !edge && Math.abs(w - mid) < (w1 - w0) * .17 && Math.abs(v) < PLATE_HW * .74 && fract((v + PLATE_HW) * 150) < .4;
  BG[i] = edge ? C(GRAY, 1.4 + L * .1) : ink ? C(GRAY, 1 + L * .05) : C(WHITE, (lamp ? 9 : 6) + L * .25);
  return set(i, ' ', 0), true;
}
// a wing mirror each side (within MIRROR_NEAR of the eye: beyond, they're less than a cell): a little housing in the body's colour off the front of the door, its glass to the back.
// u: how far forward; z: its bottom; paint(f, L): the housing
const MIRROR_NEAR = 4;
function drawMirrors(vx, vy, hx, hy, u, hw, z, paint, big = false, gone = 0) { // gone: the ones snapped off (bits: 1 the - side, 2 the +; damage.js carWound)
  const mw = big ? .014 : .009, mt = big ? .03 : .014;
  for (const sd of [-1, 1]) {
    if (gone & (sd < 0 ? 1 : 2)) continue;
    const v = sd * (hw + mw), x = vx + hx * u - hy * v, y = vy + hy * u + hx * v;
    vehicleDrawBox(boxAt(x, y, hx, hy, .006, mw, z, z + mt), (i, t, L) => {
      const f = HIT.face;
      if (f === 2 && Math.abs(HIT.v - v) < mw * .8 && HIT.w > z + mt * .15 && HIT.w < z + mt * .85) BG[i] = C(CYAN, 2.5 + L * .25 + (HIT.w > z + mt * .5 ? .8 : 0)); // the glass: the sky behind
      else BG[i] = paint(f, L);
      return set(i, ' ', 0), true;
    });
  }
}

// ---- the exhaust: a tailpipe under the back bumper (two on the sports car), and on a cold day the breath of it, a
// wisp that hangs about it idling, thinning out to nothing as it pulls away; a cough of it as it starts
const EXHAUST = { near: 3, start: 2.5, gone: .5 }; // (gone: the speed there's none left to see at, 18 km/h)
const exhaustCold = () => season() === 'winter' || snow > 0 || season() !== 'summer' && (tod < 9 || tod > 20);
function drawExhaust(m, vx, vy, hx, hy, hl, hw, twin = false) {
  if (m.wrecked || vx * vx + vy * vy > EXHAUST.near * EXHAUST.near) return;
  const pipes = twin ? [-hw * 0.3, hw * 0.3] : [-hw * 0.55], u = -hl - 0.003;
  for (const v of pipes) {
    const x = vx + hx * u - hy * v, y = vy + hy * u + hx * v;
    vehicleDrawBox(boxAt(x, y, hx, hy, 0.006, 0.0045, 0.007, 0.0155), (i, t, L) => {
      const f = HIT.face, mouth = f === 2 && Math.hypot(HIT.v, HIT.w - 0.0112) < 0.0028;
      BG[i] = mouth ? C(BLACK, 0) : C(GRAY, 1.6 + L * 0.18 * shadeFace(f)); return set(i, ' ', 0), true; // (dull steel, the hole in it black)
    });
  }
  const running = playerCar(m) || !m.parked, starting = m.startT !== undefined && T - m.startT < EXHAUST.start;
  const sp = Math.abs(m.v || 0), thin = 1 - sp / EXHAUST.gone;
  if (!running || thin <= 0 || !(starting || exhaustCold())) return;
  const back = 0.04, k = starting ? 1 - (T - m.startT) / EXHAUST.start : 0;
  const x = vx + hx * (u - back) - hy * pipes[0], y = vy + hy * (u - back) + hx * pipes[0], seed = (m.id ?? 0) * 3.7;
  const hwide = 0.045 + back * 0.6 + k * 0.03, tall = (0.05 + k * 0.05) * (0.4 + 0.6 * thin);
  drawShape(x, y, 0.004, hwide, tall, (i, uu, z) => {
    const r = z / tall, n = noise(uu * 90 + seed, z * 110 - T * 3, 91 + seed) * 0.6 + noise(uu * 40 - T * .5, z * 45 - T * 1.4, 17 + seed) * 0.4;
    if (n < 0.52 + r * 0.22 + Math.abs(uu) / hwide * 0.25 - k * 0.12 + (1 - thin) * 0.2) return false;
    BG[i] = C(WHITE, (1.6 + (n - .5) * 6 + k * 2.5) * (0.45 + 0.55 * amb) * (1 - r * 0.6)); return set(i, ' ', 0), true;
  });
}

// ---- the weather on the paint: rain beading on it while it's wet (close up: specks of light on the roof and sides),
// road dirt thrown up the lower body and the back (some cars are filthier than others; worse while the roads are wet),
// and snow lying on the roof, bonnet and boot of one that's been parked while it fell
const WEATHER_NEAR = 3;
function bodyWeather(m, d2) {
  const id = m.id ?? 0, wetK = clamp((wet - 0.15) / 0.5, 0, 1) * (d2 < WEATHER_NEAR * WEATHER_NEAR ? 1 : 0);
  const dirt = m.wrecked ? 0 : clamp((m.dirt ?? hash(id, 4, 77) ** 2 * 0.65) + wet * 0.35, 0, 1), snowy = snowCover > 0.25 && !!m.parked && !playerCar(m) && !m.wrecked;
  const weathered = (c, lv, f, u, v, w, L) => {
    if (dirt > 0.05 && f !== 5 && f !== 1 && w < 0.055) {
      const g = (1 - w / 0.055) * dirt * 1.8 + noise(u * 80, w * 120, id) * 0.5 - 0.55;
      if (g > 0) c = C(STONE, Math.max(0.6, lv * 0.45 + 0.5 + g * 0.6)); // (grime: dull and brownish, thickest at the sills)
    }
    if (wetK > 0 && (f === 5 || f === 3 || f === 4) && hash(Math.floor(u * 420), Math.floor((f === 5 ? v : w) * 420), id) < (f === 5 ? 0.025 : 0.01) * wetK) c = C(WHITE, 3.6 + L * 0.25); // (a bead of water catching the light)
    return c;
  };
  return [weathered, snowy];
}
// is there snow on the top at (u, v)? Thick in the middle, ragged toward the edges
const snowLies = (u, v, hl, hw) => Math.min(hl - Math.abs(u), hw - Math.abs(v)) > 0.004 + noise(u * 90, v * 90, 33) * 0.01 * (1.2 - snowCover);

// ---- its red lights: on only while it's braking, or held stopped with somebody in it (not parked, a wreck or going backwards)
const brakeLit = m => !m.wrecked && !m.parked && !(m.v < -0.05) && !!(m.brake || Math.abs(m.v) < 0.05);
const lampOff = L => C(RED, 2.2 + L * .08); // the lens, unlit

// ---- its lamps on the road after dark: the headlights' beam spreading out ahead, the brake lights' red close behind
// (next to nothing on the road itself: it's in a puddle you see it, dim), white behind when it backs up, the indicators' amber at the corners, its neon. On a wet
// road each lamp that faces you is also reflected, a thin streak running toward you; from the side there's none, the
// lamps being pointed elsewhere. The nearest few cars only, fading in as they come; gathered just
// before the street under them is painted (carLightsGather, render.js), so they stay with the car however fast it's going
const CAR_GLOW = { near: 4, fade: 1, cars: 8, night: 0.35,
  head: { len: 1.7, spread: .3, k: .8 }, brake: { len: .28, spread: .35, k: 1, dim: .55 }, back: { len: .4, spread: .4, k: .6 },
  streak: { len: .7, w: .03, facing: .1 } };
let carGlow = [], carGlowN = 0, carGlowBox = null;
function carGlowReset() { carGlow = []; carGlowN = 0; carGlowBox = null; }
// every car's lamps, and the emergency vehicles' flashing ones, where the cars are now
function carLightsGather() {
  carGlowReset(); sirenReset();
  for (const m of cars) {
    if ((m.player || m.rider) && !chaseOn) continue; // (first person: you're inside it)
    if (m.patrol && !playerCar(m) && netCopCarNear(m)) continue; // (another player's chase: city-sprites.js)
    const vx = rel(m.ex - px), vy = rel(m.ey - py);
    if (Math.abs(vx) > vis || Math.abs(vy) > vis) continue;
    const steering = m.kind === 'taxi' && !playerCar(m) && !m.parked && m.laneYaw != null, hx = steering ? Math.cos(m.laneYaw) : m.hx, hy = steering ? Math.sin(m.laneYaw) : m.hy;
    if ((m.ev || m.patrol) && lightsOn_(m) && Math.hypot(vx, vy) < vis) sirenAdd(m, vx, vy, hx, hy);
    carGlowAdd(m, vx, vy, hx, hy);
  }
}
function carGlowAdd(m, vx, vy, hx, hy) {
  const dist = Math.hypot(vx, vy), fade = clamp((CAR_GLOW.near - dist) / CAR_GLOW.fade, 0, 1);
  if (night < CAR_GLOW.night || m.wrecked || carGlowN >= CAR_GLOW.cars || !fade) return;
  const live = playerCar(m) || !m.parked, litL = indicatorLit(m, 1), litR = indicatorLit(m, -1);
  if (!live && !litL && !litR && m.look?.glow == null) return; // (neon stays lit parked: car-tuning.js)
  const [hl, hw] = vehicleDims(m), x0 = px + vx, y0 = py + vy, G = CAR_GLOW, wetK = clamp(wet * 2, 0, 1);
  const put = (u, v, reach, s) => { const x = x0 + hx * u - hy * v, y = y0 + hy * u + hx * v; carGlow.push({ x, y, ...s });
    const b = carGlowBox ??= [x, y, x, y]; b[0] = Math.min(b[0], x - reach); b[1] = Math.min(b[1], y - reach); b[2] = Math.max(b[2], x + reach); b[3] = Math.max(b[3], y + reach); };
  const disc = (u, v, r, k, tint) => put(u, v, r, { r, k: k * fade, tint });
  // a pair of lamps at one end (e: 1 the front, -1 the back): the light they throw on the road, and in the wet their reflections
  const lamps = (e, { len, spread, k, dim }, across, tint) => {
    put(e * hl, 0, len + hw, { dx: hx * e, dy: hy * e, len, w: hw * .9, spread, k: k * fade, tint, dim });
    if (wetK > 0) for (const sd of [-1, 1]) {
      const u = e * hl, v = sd * hw * across, ex = -(vx + hx * u - hy * v), ey = -(vy + hy * u + hx * v), el = Math.hypot(ex, ey) || 1, facing = (ex * hx + ey * hy) * e / el;
      if (facing > G.streak.facing) put(u, v, G.streak.len, { dx: ex / el, dy: ey / el, streak: Math.min(G.streak.len, el * .6), k: Math.min(1, k * 1.1) * fade * wetK * Math.min(1, facing * 1.4), tint, dim });
    }
  };
  carGlowN++;
  if (live) { lamps(1, G.head, .75, WHITE); if (brakeLit(m)) lamps(-1, G.brake, .7, RED); }
  if (live && (m.v || 0) < -0.01) lamps(-1, G.back, .45, WHITE);
  for (const sd of [-1, 1]) if (sd > 0 ? litL : litR) for (const e of [1, -1]) disc(e * (hl + 0.03), sd * hw * 0.9, 0.09, 0.9, ORANGE);
  if (m.look?.glow != null) for (const u of [hl * .5, 0, -hl * .5]) disc(u, 0, 0.2, 1, m.look.glow); // (neon under it: car-tuning.js)
}
// the strongest of them at (wx, wy): [intensity 0..1, its colour, whether it lies on the water in a puddle (a
// reflection does; light thrown on the road doesn't show there), how far it's dimmed on ground that isn't one (or
// undefined: not at all)] or null. puddle: only the reflections
function carGlowAt(wx, wy, puddle = false) {
  const b = carGlowBox; if (!b || wx < b[0] || wx > b[2] || wy < b[1] || wy > b[3]) return null;
  let best = 0, tint = 0, over = false, dim;
  for (const s of carGlow) {
    if (puddle && s.dim && s.len) continue;
    const x = wx - s.x, y = wy - s.y; let g;
    if (s.r) g = 1 - Math.hypot(x, y) / s.r;
    else {
      const u = x * s.dx + y * s.dy, v = y * s.dx - x * s.dy;
      if (u < 0) continue;
      if (s.streak) g = (1 - u / s.streak) * (1 - Math.abs(v) / CAR_GLOW.streak.w);
      else { const w = s.w + u * s.spread; g = u < s.len && Math.abs(v) < w ? (1 - u / s.len) * (1 - (v / w) ** 2) : 0; }
      if (s.streak && u > s.streak || g < 0) continue;
    }
    g *= s.k; if (g > best) { best = g; tint = s.tint; over = !s.len; dim = s.dim; }
  }
  return best > 0.02 ? [Math.min(1, best), tint, over, dim] : null;
}
// the road (base, level) under it: white light brightens the road's own colour; a coloured lamp's comes in through the
// ordered dither, thinning out to nothing at its edge rather than stopping, and shows less where it's bright already
function carGlowColour(base, level, [k, tint], row, column) {
  const th = BAYER[(row & 3) * 4 + (column & 3)];
  if (tint === WHITE) return C(base, Math.min(15, level + k * 6 + (th - .5) * Math.min(1, k * 6)));
  return th < k * 5 - Math.max(0, level - 3) * .12 ? C(tint, Math.min(15, level * .7 + k * 5)) : C(base, level);
}

// and on ground where it hardly shows: a breath of its colour, no brighter than the road, and only close in (dim: how far)
const carGlowFaint = (ground, [k, tint, , dim], row, column) => BAYER[(row & 3) * 4 + (column & 3)] < (k - 1 + dim) * 5 ? C(tint, Math.min(3, .6 + (ground & 15) * .5)) : ground;

// ---- an emergency vehicle's lights on the road, flash by flash with the light bar (strobe, city-sprites.js): the red
// lamp lights the ground on its own side and the blue on the other, both round the front and back a little, dying away
// with distance. After dark, mostly: by day there's next to nothing to see. In the wet, a streak toward you under each
const SIREN_GLOW = { cars: 4, r: 1.15, k: .8, day: .12, behind: .15, streak: .9, w: .04 };
let sirenGlow = [];
function sirenReset() { sirenGlow = []; }
function sirenAdd(m, vx, vy, hx, hy) {
  const G = SIREN_GLOW, dist = Math.hypot(vx, vy), k = G.k * (G.day + (1 - G.day) * clamp(night * 1.5, 0, 1)) * clamp((vis - dist) / 2, 0, 1), wetK = clamp(wet * 2, 0, 1);
  if (k < .02) return;
  const s = { x: px + vx, y: py + vy, hx, hy, k, dist, off: vehicleDims(m)[1] * .6, ux: -vx / (dist || 1), uy: -vy / (dist || 1), streak: wetK * Math.min(G.streak, dist * .6), wetK };
  sirenGlow.push(s); sirenGlow.sort((p, q) => p.dist - q.dist); if (sirenGlow.length > G.cars) sirenGlow.length = G.cars; // (the nearest few)
}
function sirenAt(wx, wy) { // [how bright, its colour, a reflection] or null, like carGlowAt
  const on = strobe(); if (on < 0) return null;
  const G = SIREN_GLOW, sd = on === RED ? 1 : -1; let best = 0, over = false;
  for (const s of sirenGlow) {
    const x = wx - s.x, y = wy - s.y; if (Math.abs(x) > G.r || Math.abs(y) > G.r) continue;
    const d = Math.hypot(x, y) || 1e-6, side = (y * s.hx - x * s.hy) * sd / d; // (1: straight out on that lamp's side)
    if (d < G.r) { const e = (side + 1) / 2, g = s.k * (1 - d / G.r) ** 2 * (G.behind + (1 - G.behind) * e * e * (3 - 2 * e)); if (g > best) { best = g; over = false; } }
    if (s.streak > 0) {
      const lx = x + s.hy * sd * s.off, ly = y - s.hx * sd * s.off, u = lx * s.ux + ly * s.uy, v = ly * s.ux - lx * s.uy;
      if (u > 0 && u < s.streak && Math.abs(v) < G.w) { const g = s.k * s.wetK * (1 - u / s.streak) * (1 - Math.abs(v) / G.w); if (g > best) { best = g; over = true; } }
    }
  }
  return best > .02 ? [Math.min(1, best), on, over] : null;
}

// ---- the people in it, seen through the glass: a head and shoulders for each seat that's taken, painted on the glass
// (a couple of cells across, the shape is what reads; no depth behind it). Each seat holds a real someone: the seed and
// clothes a passer-by is drawn from (people.js), so whoever you drag out of it (actions.js ejectDriver) is the one you
// saw at the wheel. Seats across the cabin box (u, v from its centre): the driver on its left (v < 0), maybe someone
// beside them, now and then someone in the back. A police car: its one officer, until they're out on foot. Yours: you
const OCC_SHIRTS = [RED, BLUE, GREEN, MAG, ORANGE, WHITE, YEL];
function carSeats(m) {
  if (m.wrecked) return null;
  if (playerCar(m)) return m.remote ? null : [YOU_SEAT];
  if (m.parked || m.mine || m.owned || m.emptied) return null; // (nobody left in it)
  if (m.kind === 'police') return m.dropped ? null : (m._seats ??= [{ row: 0, side: -1, seed: cruiserOfficerSeed(m), cop: true }]);
  if (m._seats) return m._seats;
  const h = k => hash(m.id ?? 0, k, 613), who = (row, side, k) => ({ row, side, seed: h(k) * 1e9 | 0, shirt: OCC_SHIRTS[Math.floor(h(k + 1) * OCC_SHIRTS.length)], pants: h(k + 2) < 0.6 ? BLUE : GRAY });
  const seats = [who(0, -1, 1)];
  if (h(9) < 0.3) seats.push(who(0, 1, 4));
  if (h(11) < 0.12) seats.push(who(1, h(12) < .5 ? -1 : 1, 7));
  return m._seats = seats;
}
// you, at the wheel of whatever you're driving: as you've dressed yourself (player-appearance.js)
const YOU_SEAT = { row: 0, side: -1, you: true };
let youSeatLook = null, youSeatFor;
function seatLook(s) {
  if (s.you) { if (youSeatFor !== playerLook() || !youSeatLook) { youSeatFor = playerLook(); youSeatLook = figLook(netAppearanceOptions(playerLook() || appearanceDefault())); } return youSeatLook; }
  return s.cop ? copLook(s) : streetLook(s);
}
// a seat's colours as they show through the glass: [base, level] of the hair (a hat, if there's one), the skin, the top
function seatColours(s) {
  const l = seatLook(s), at = k => [l.base[FR[k]], l.lvl[FR[k]]];
  const skin = at('SKIN'), hair = l.hat ? at('HAT') : l.hair === 'bald' ? skin : at('HAIR');
  return { hair, skin, top: at('TOP') };
}
// Who you see through the glass at (u, v, w) of face f: the ray that met the glass (cabRay, kept by cabIsect) carried
// on into the cabin, to a head (a ball: the face toward the front, hair over the top and back, a hat if they wear one)
// and shoulders (a block in their top's colour), whichever it meets first. Real things in there: they shift against
// the glass as you go past, and the one nearer you hides the one beyond. Dimmed and tinted by the glass. Cabin box: chl
// half length, gw half width, glass from top to cab. Paints it and returns true, or false (just glass, then)
let cabRay = null;
function cabIsect(ox, oy, oz, rx, ry, rz, b) { const t = rayBox(ox, oy, oz, rx, ry, rz, b); if (t > 0) cabRay = [rx * b.c + ry * b.s, -rx * b.s + ry * b.c, rz]; return t; }
function occupantShade(i, L, m, f, u, v, w, chl, gw, top, cab, glass) {
  let seats = carSeats(m); if (!seats || !cabRay) return false;
  if (m.rider && !playerCar(m)) seats = [...seats, m._fare ??= { row: 1, side: 1, seed: hash(m.id ?? 0, 21, 613) * 1e9 | 0, shirt: OCC_SHIRTS[(m.id ?? 0) % OCC_SHIRTS.length], pants: GRAY }]; // (a cab's fare, in the back)
  const [du, dv, dw] = cabRay, gh = cab - top, rh = gh * 0.22, hc = cab - gh * 0.38;
  let best = Infinity, hit = null;
  for (const s of seats) {
    const su = s.row ? -chl * 0.5 : chl * 0.05, sv = s.side * gw * 0.5;
    // the head
    const qu = u - su, qv = v - sv, qw = w - hc, a = du * du + dv * dv + dw * dw, bb = qu * du + qv * dv + qw * dw, disc = bb * bb - a * (qu * qu + qv * qv + qw * qw - rh * rh);
    if (disc >= 0) { const t = (-bb - Math.sqrt(disc)) / a; if (t > 0 && t < best) { best = t; hit = { s, head: true, nu: (qu + du * t) / rh, nv: (qv + dv * t) / rh, nw: (qw + dw * t) / rh }; } }
    // the shoulders and chest: a block from the seat up to the neck (face: 1/2 front/back, 3/4 sides, 5 top)
    let t0 = 0, t1 = Infinity, face = 0;
    for (const [o, d, lo, hi, fLo, fHi] of [[u, du, su - rh * 1.1, su + rh * 0.8, 2, 1], [v, dv, sv - rh * 1.7, sv + rh * 1.7, 4, 3], [w, dw, top - 0.02, hc - rh * 0.75, 6, 5]]) {
      if (Math.abs(d) < 1e-12) { if (o < lo || o > hi) t0 = Infinity; continue; }
      const ta = (lo - o) / d, tb = (hi - o) / d, near = Math.min(ta, tb);
      if (near > t0) { t0 = near; face = ta < tb ? fLo : fHi; }
      t1 = Math.min(t1, Math.max(ta, tb));
    }
    if (t0 <= t1 && t0 > 0 && t0 < best) { // (its shoulders sloping in to the neck)
      const hv = Math.abs(v + dv * t0 - sv), hw_ = w + dw * t0 - (hc - rh * 1.9);
      if (hv < rh * 1.7 - Math.max(0, hw_) * 1.4) { best = t0; hit = { s, head: false, face }; }
    }
  }
  if (!hit) return false;
  const col = seatColours(hit.s), dim = (0.03 + L * 0.0012) * (1 - night * 0.75); // (in the shade of the roof)
  let c, k;
  if (hit.head) {
    const lit = 0.65 + 0.35 * Math.max(0, hit.nw * 0.6 + hit.nu * 0.3 - hit.nv * 0.2), hair = hit.nw > 0.35 || hit.nu < -0.1; // (lit from above; the hair over the top and the back of the head)
    [c, k] = hair ? col.hair : col.skin; k *= lit;
  } else { [c, k] = col.top; k *= hit.face === 5 ? 1 : hit.face <= 2 ? 0.85 : 0.7; }
  BG[i] = hazeTint(C(c, Math.max(0.4, k * dim * 10)), glass, 0.4); return set(i, ' ', 0), true;
}

// ---- the van's panels, on the lower body and the load space above it alike (u, v, w from the middle of the van, on the
// road). At the back, two doors: a window each in a rubber seal, hinges down the outside, a handle by the split. Down
// each side, pressed panels with a lip that catches the light; on the right a sliding door, its rail behind it.
const VAN = { doors: [-0.115, 0.0225], rail: 0.112, win: [0.012, 0.06, 0.122, 0.168], hinges: [0.07, 0.113, 0.165], press: [[-0.208, -0.124], [-0.106, 0.012]], pressW: [0.074, 0.166] };
function vanShade(i, L, m, f, u, v, w, fp, lvB, paint) {
  const put = c => (BG[i] = c, set(i, ' ', 0), true), line = (d, wd = .003) => roadLine(Math.abs(d), wd, fp) * .4;
  if (f === 2) {
    const [v0, v1, w0, w1] = VAN.win, av = Math.abs(v), e = Math.min(av - v0, v1 - av, w - w0, w1 - w);
    if (e > 0) { // a window
      if (e < Math.max(.003, fp * .5)) return put(C(GRAY, .6 + L * .06));
      const sky = (w - w0) / (w1 - w0);
      return put(m.look?.tint ? C(GRAY, .5 + L * .05 + sky * (.4 + day * .5)) : C(CYAN, 1 + L * .12 + sky * (.6 + day * .8)));
    }
    if (v > .005 && v < .026 && Math.abs(w - .098) < .004) return put(C(GRAY, 2.6 + L * .3)); // the handle
    if (v > .005 && v < .026 && w > .088 && w <= .094) return paint(lvB * .6); // (its recess)
    if (av > .068 && VAN.hinges.some(h => Math.abs(w - h) < .0045)) return put(C(GRAY, 1 + L * .12)); // the hinges
    return paint(lvB * (1 - Math.max(line(v, .004), line(av - .067), w > .176 ? .25 : 0)));
  }
  if (f !== 3 && f !== 4) return false;
  const [d0, d1] = VAN.doors, [p0, p1] = VAN.pressW;
  let k = 1 - Math.max(line(u - d1), w > .07 && w < .1 ? line(u - .136) : 0); // (the driver's door)
  if (f === 4) { // the sliding door
    k = Math.min(k, 1 - line(u - d0));
    if (u < d0 && u > -.205 && Math.abs(w - VAN.rail) < .0035) return put(C(GRAY, .7 + L * .06)); // its rail
    if (u > .003 && u < .018 && Math.abs(w - .058) < .0035) return put(C(GRAY, 2.6 + L * .3)); // its handle
  }
  if (u < d1) for (const [a, b] of VAN.press) if (u > a && u < b && w > p0 && w < p1) {
    const lip = Math.max(.0035, fp * .6);
    k *= w < p0 + lip ? 1.18 : w > p1 - lip || u < a + lip || u > b - lip ? .68 : .92; // (sunk in: its top edge in shadow, the bottom one lit)
  }
  return paint(lvB * k * (w > .178 ? .8 : 1)); // (the gutter)
}

// ---- the fire engine: a tall crew cab up front, red with a white roof and a white stripe; behind it the body,
// roller-shutter lockers down both sides, a hose reel in the back one; the ladder along the top on its turntable;
// chrome bumper and grille, a light bar, big mirrors on arms; three axles. hl .37, hw .1 (traffic.js VEHICLES.fire)
const FIRE_ENGINE = {
  cab: [0.2, 0.37], cabTop: 0.172, body: [-0.37, 0.196], bodyTop: 0.15, z0: 0.03, R: 0.045, tyre: 0.017,
  axles: [0.3, -0.17, -0.255], stripe: [0.068, 0.08],
  // lockers down each side: [u0, u1, w0, w1]. The rearmost holds a hose reel
  lockers: [[0.075, 0.185, 0.045, 0.142], [-0.07, 0.065, 0.045, 0.142], [-0.31, -0.08, 0.095, 0.142], [-0.362, -0.318, 0.045, 0.142]],
  ladder: { u0: -0.33, u1: 0.41, z: 0.184, t: 0.012, hw: 0.042, rung: 1 / 45 },
};
function drawFireEngine(m, vx, vy, hx, hy) {
  const F = FIRE_ENGINE, hw = 0.1, wreck = !!m.wrecked, lightsOn = !wreck && (night > 0.4 || overcast > 0.5);
  const braking = brakeLit(m), at = (u, v) => [vx + hx * u - hy * v, vy + hy * u + hx * v];
  const red = (f, L, k = 1) => wreck ? C(GRAY, .6 + L * .06) : C(RED, (2.6 + L * .55) * shadeFace(f) * k);
  const chrome = (L, k = 1) => C(GRAY, (2.4 + L * .3) * k);
  wheelRoll(m, F.R);
  const box = (u0, u1, z0, z1, w = hw) => { const [x, y] = at((u0 + u1) / 2, 0); return boxAt(x, y, hx, hy, (u1 - u0) / 2, w, z0, z1); };
  const fp = t => t / projY;
  // the cab
  const [c0, c1] = F.cab, cu = (c0 + c1) / 2;
  vehicleDrawBox(box(c0, c1, F.z0, F.cabTop), (i, t, L) => {
    const f = HIT.face, u = HIT.u + cu, v = HIT.v, w = HIT.w;
    if ((f === 3 || f === 4) && wheelArch(u, w, F.axles, F.R) === 'hole') return false;
    if (f === 6) { BG[i] = C(GRAY, .5); return set(i, ' ', 0), true; }
    if (wreck) { BG[i] = red(f, L); return set(i, ' ', 0), true; }
    if (f === 5) { BG[i] = C(WHITE, 3 + L * .6); return set(i, ' ', 0), true; } // the white roof
    if (f === 2) { BG[i] = red(f, L, .8); return set(i, ' ', 0), true; } // (its back, against the body)
    if (f === 1) { // the front: the windscreen, the grille, lamps, the bumper and its plate
      if (w > .104 && w < .162 && Math.abs(v) < hw * .9) { BG[i] = Math.abs(v) < .003 ? red(f, L, .6) : C(CYAN, 1.6 + L * .14 + (w - .104) / .058 * (.6 + day * .8)); return set(i, ' ', 0), true; } // two panes, the pillar between
      if (w < .052) { if (plateShade(i, L, v, w, .03, .046)) return true; BG[i] = chrome(L, w > .046 ? 1.2 : .9); return set(i, ' ', 0), true; } // the chrome bumper
      if (w > .056 && w < .094 && Math.abs(v) < .046) { BG[i] = C(GRAY, 1.2 + roadBands(w, .007, .5, fp(t)) * 1.6 + L * .12); return set(i, ' ', 0), true; } // the grille
      if (w > .058 && w < .078 && Math.abs(v) > .056 && Math.abs(v) < .086) { BG[i] = lightsOn ? C(WHITE, 15) : C(WHITE, 6 + L * .2); return set(i, ' ', 0), true; } // the headlamps
      if (w > .058 && w < .078 && Math.abs(v) >= .086) { BG[i] = C(ORANGE, indicatorLit(m, Math.sign(v)) ? 15 : 4); return set(i, ' ', 0), true; } // the indicators
      if (w > F.stripe[0] + .02 && w < F.stripe[1] + .02 && Math.abs(v) > .088) { BG[i] = C(WHITE, 5 + L * .4); return set(i, ' ', 0), true; } // (the stripe round the corner)
      BG[i] = red(f, L); return set(i, ' ', 0), true;
    }
    // the sides: a door window and the crew cab's, the stripe, a step under each door, the handles
    const arch = wheelArch(u, w, F.axles, F.R);
    if (arch === 'well') { BG[i] = C(GRAY, .3); return set(i, ' ', 0), true; }
    if (arch === 'lip') { BG[i] = chrome(L, .8); return set(i, ' ', 0), true; }
    if (w > .108 && w < .16 && (u > .29 && u < .36 || u > .208 && u < .276)) { BG[i] = C(CYAN, 1.6 + L * .14 + (w - .108) / .052 * (.6 + day * .8)); return set(i, ' ', 0), true; }
    if (w > F.stripe[0] && w < F.stripe[1]) { BG[i] = C(WHITE, 5 + L * .4); return set(i, ' ', 0), true; } // the stripe
    if (w < .048 && u > .2 && u < .25) { BG[i] = chrome(L, fract(w * 80) < .3 ? .6 : 1); return set(i, ' ', 0), true; } // the crew step (the front one's under the arch)
    if (Math.abs(w - .098) < .0025 && (u > .285 && u < .298 || u > .207 && u < .22)) { BG[i] = chrome(L, 1.2); return set(i, ' ', 0), true; } // the door handles, at the back edge of each door
    const seam = Math.min(Math.abs(u - .2045), Math.abs(u - .282), Math.abs(u - .366));
    BG[i] = red(f, L, 1 - roadLine(seam, .002, fp(t)) * .35); return set(i, ' ', 0), true;
  });
  // the body
  const [b0, b1] = F.body, bu = (b0 + b1) / 2;
  vehicleDrawBox(box(b0, b1, F.z0, F.bodyTop), (i, t, L) => {
    const f = HIT.face, u = HIT.u + bu, v = HIT.v, w = HIT.w;
    if ((f === 3 || f === 4) && wheelArch(u, w, F.axles, F.R) === 'hole') return false;
    if (f === 6) { BG[i] = C(GRAY, .5); return set(i, ' ', 0), true; }
    if (wreck) { const sc = hash(Math.floor(u * 30), Math.floor(w * 50), m.id ?? 1); BG[i] = C(sc < .3 ? BLACK : GRAY, sc < .3 ? 0 : 1 + L * .12 + sc * .8); return set(i, ' ', 0), true; }
    if (f === 5) { BG[i] = C(GRAY, 1.4 + L * .2 + (fract(u * 90 + v * 90) < .2 ? .5 : 0)); return set(i, ' ', 0), true; } // the top: chequer-plate walkway
    if (f === 1) { BG[i] = red(f, L, .7); return set(i, ' ', 0), true; }
    if (f === 2) { // the back: the rear step, chevrons, the plate, tail lights, the pump panel's door
      if (w < .044) { BG[i] = chrome(L, fract(v * 60) < .3 ? .6 : 1); return set(i, ' ', 0), true; } // the step
      if (plateShade(i, L, v, w, .05, .066, lightsOn)) return true;
      if (Math.abs(v) > .074 && w > .05 && w < .09) { BG[i] = w > .08 ? !wreck && (m.v || 0) < -0.01 ? C(WHITE, 15) : C(GRAY, 1.4 + L * .1) : w > .065 ? braking ? C(RED, 15) : lampOff(L) : C(ORANGE, indicatorLit(m, Math.sign(v)) ? 15 : 4); return set(i, ' ', 0), true; } // the lights, the indicator under
      if (w < .1) { const c = fract((Math.abs(v) + w) * 16) < .5; BG[i] = C(c ? RED : YEL, c ? 8 : 11); return set(i, ' ', 0), true; } // the chevrons
      if (Math.abs(v) < .06 && w > .104 && w < .144) { BG[i] = C(GRAY, 2.2 + L * .2 - (fract(w * 90) < .25 ? .8 : 0)); return set(i, ' ', 0), true; } // a shutter
      BG[i] = red(f, L); return set(i, ' ', 0), true;
    }
    // the sides
    const arch = wheelArch(u, w, F.axles, F.R);
    if (arch === 'well') { BG[i] = C(GRAY, .3); return set(i, ' ', 0), true; }
    if (arch === 'lip') { BG[i] = chrome(L, .8); return set(i, ' ', 0), true; }
    for (const [k, [u0, u1, w0, w1]] of F.lockers.entries()) if (u > u0 && u < u1 && w > w0 && w < w1) {
      if (k === F.lockers.length - 1) { // the hose reel: red hose coiled round a drum, seen through the open bay
        const r = Math.hypot((u - (u0 + u1) / 2) * 1.2, w - (w0 + w1) / 2);
        if (r < .02) { BG[i] = chrome(L, r < .008 ? 1.3 : .8); return set(i, ' ', 0), true; }
        if (r < .042) { BG[i] = C(RED, (fract(r * 260) < .5 ? 5 : 8) + L * .15); return set(i, ' ', 0), true; }
        BG[i] = C(GRAY, .5); return set(i, ' ', 0), true;
      }
      const edge = Math.min(u - u0, u1 - u, w - w0, w1 - w);
      if (edge < .004) { BG[i] = chrome(L, .7); return set(i, ' ', 0), true; } // its frame
      if (w < w0 + .014 && w > w0 + .008 && Math.abs(u - (u0 + u1) / 2) < (u1 - u0) * .3) { BG[i] = chrome(L, 1.3); return set(i, ' ', 0), true; } // the bar handle along the bottom
      BG[i] = C(GRAY, 2.3 + L * .28 - (fract(w * 110) < .22 ? .9 : 0)); return set(i, ' ', 0), true; // the shutter's slats
    }
    if (w < .045 && w > .036) { BG[i] = C(WHITE, 5 + L * .4); return set(i, ' ', 0), true; } // the stripe, low along the body
    if (w < .036) { BG[i] = chrome(L, .85); return set(i, ' ', 0), true; } // the running board
    BG[i] = red(f, L); return set(i, ' ', 0), true;
  });
  drawWheels(m, vx, vy, hx, hy, F.axles, F.R, hw, RIMS.steel, F.tyre);
  // the ladder: two rails and the rungs between them (you see through it), on a turntable at the back, resting on
  // a bracket over the cab
  const LD = F.ladder, lu = (LD.u0 + LD.u1) / 2;
  vehicleDrawBox(box(-.32, -.24, F.bodyTop, LD.z, .06), (i, t, L) => { BG[i] = wreck ? C(GRAY, .5) : C(GRAY, (1.8 + L * .25) * shadeFace(HIT.face)); return set(i, ' ', 0), true; }); // the turntable
  vehicleDrawBox(box(.25, .28, F.cabTop, LD.z, .03), (i, t, L) => { BG[i] = C(GRAY, 1 + L * .1); return set(i, ' ', 0), true; }); // the rest
  vehicleDrawBox(box(LD.u0, LD.u1, LD.z, LD.z + LD.t, LD.hw), (i, t, L) => {
    const f = HIT.face, u = HIT.u + lu, v = HIT.v, rail = Math.abs(v) > LD.hw - .007;
    const rung = Math.abs(fract(u / LD.rung) - .5) > .36;
    if (!rail && f !== 3 && f !== 4 && !rung) return false; // (between the rungs: through to what's under it)
    BG[i] = wreck ? C(GRAY, .5) : C(GRAY, (3.2 + L * .35) * (f === 5 ? 1 : .75)); return set(i, ' ', 0), true;
  });
  // the light bar on the cab, and a lamp on each back corner: red and white
  { const [x, y] = at(.31, 0); vehicleDrawBox(boxAt(x, y, hx, hy, .02, hw * .86, F.cabTop, F.cabTop + .014), (i, t, L) => {
    const side = HIT.v > 0 ? RED : BLUE, on = !wreck && lightsOn_(m) && strobe() === side;
    BG[i] = on ? C(side === RED ? RED : WHITE, 15) : C(side === RED ? RED : WHITE, side === RED ? 3.5 : 2.5 + (HIT.face === 5 ? .8 : 0)); return set(i, ' ', 0), true;
  }); }
  for (const s of [-1, 1]) { const [x, y] = at(b0 + .012, s * hw * .82); vehicleDrawBox(boxAt(x, y, hx, hy, .01, .012, F.bodyTop, F.bodyTop + .012), i => {
    const on = !wreck && lightsOn_(m) && strobe() === (s > 0 ? RED : BLUE); BG[i] = on ? C(WHITE, 15) : C(RED, 4); return set(i, ' ', 0), true; }); }
  // big mirrors out on arms from the front corners of the cab
  if (!wreck && vx * vx + vy * vy < MIRROR_NEAR * MIRROR_NEAR) drawMirrors(vx, vy, hx, hy, .352, hw + .004, .09, (f, L) => C(GRAY, .8 + L * .1 * shadeFace(f)), true, m.wounds?.mirrors);
}
