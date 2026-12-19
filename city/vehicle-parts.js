// ---- vehicle parts (drawn by city-sprites.js drawVehicleBody): wheels as real round things that roll, wing mirrors,
// number plates, and the fire engine. Body frame as there: u along the car (+ forward), v across (+ its left), w up.

// wheels: a tyre on its rim, sat on the road (its centre one radius up), turning as the car goes. Each is a short
// cylinder on its own (rayWheel), set a little in from the side so it sits in the arch the body leaves open for it.
const WHEEL_R = 0.03, WHEEL_TYRE_W = 0.012, WHEEL_INSET = 0.003;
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
};
function rimFor(m, type) {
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
  const shade = (i, t, L) => {
    const f = HIT.face, du = HIT.u, dz = HIT.w - R, r = Math.hypot(du, dz) / R, ang = Math.atan2(dz, du) + roll;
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
    BG[i] = C(GRAY, r < .13 ? rim.hub * .5 + L * .1 : rim.hub + L * .25); return set(i, ' ', 0), true; // the hub, a dark nut in its middle
  };
  for (const u of axles) for (const sd of [-1, 1]) {
    const v = sd * (hw - WHEEL_INSET - W), x = vx + hx * u - hy * v, y = vy + hy * u + hx * v;
    vehicleDrawBox({ ...boxAt(x, y, hx, hy, R, W, 0, 2 * R), R, zc: R }, shade, rayWheel);
  }
}
// the arch a wheel sits in, on a side of the body (u, w on it): 'hole' where the wheel itself is (leave it to
// drawWheels), 'well' for the dark inside of the arch round it, 'lip' for its edge, else null
function wheelArch(u, w, axles, R) {
  for (const a of axles) {
    const d = Math.hypot(u - a, w - R) / R;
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
function drawMirrors(vx, vy, hx, hy, u, hw, z, paint, big = false) {
  const mw = big ? .014 : .009, mt = big ? .03 : .014;
  for (const sd of [-1, 1]) {
    const v = sd * (hw + mw), x = vx + hx * u - hy * v, y = vy + hy * u + hx * v;
    vehicleDrawBox(boxAt(x, y, hx, hy, .006, mw, z, z + mt), (i, t, L) => {
      const f = HIT.face;
      if (f === 2 && Math.abs(HIT.v - v) < mw * .8 && HIT.w > z + mt * .15 && HIT.w < z + mt * .85) BG[i] = C(CYAN, 2.5 + L * .25 + (HIT.w > z + mt * .5 ? .8 : 0)); // the glass: the sky behind
      else BG[i] = paint(f, L);
      return set(i, ' ', 0), true;
    });
  }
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
  const braking = !wreck && (m.brake || m.v < 0.05), at = (u, v) => [vx + hx * u - hy * v, vy + hy * u + hx * v];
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
      if (Math.abs(v) > .074 && w > .05 && w < .09) { BG[i] = w > .07 ? C(RED, braking ? 15 : 6 + L * .15) : C(ORANGE, indicatorLit(m, Math.sign(v)) ? 15 : 4); return set(i, ' ', 0), true; } // the lights, the indicator under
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
  if (!wreck && vx * vx + vy * vy < MIRROR_NEAR * MIRROR_NEAR) drawMirrors(vx, vy, hx, hy, .352, hw + .004, .09, (f, L) => C(GRAY, .8 + L * .1 * shadeFace(f)), true);
}
