// ===== aircraft on screen (aircraft.js says where they are). They pitch and bank, so their parts are boxes and rods
// in the aircraft's own frame: forward along the fuselage, right along the right wing, up through the roof.
// A plane: the fuselage (a rod, tapering to the tail), the cockpit glass, wings (swept on the jets), the tailplane and
// fin, the engines, a spinning propeller on the light plane, wheels while it's low, and its lights: red on the left
// wingtip, green on the right, a white strobe, a red beacon on top, landing lights coming in. A helicopter: the cabin,
// its glass, the tail boom and fin, skids, the main rotor a blur with two blades, the tail rotor.
// ---- an oriented box: centre (px, py, pz) (px, py camera-relative), unit axes A[0..2], half extents E[0..2]
function rayOBox(ox, oy, oz, rx, ry, rz, b) {
  const qx = ox - b.px, qy = oy - b.py, qz = oz - b.pz;
  let t0 = -Infinity, t1 = Infinity, face = 0;
  for (let k = 0; k < 3; k++) {
    const A = b.A[k], e = b.E[k], o = qx * A[0] + qy * A[1] + qz * A[2], d = rx * A[0] + ry * A[1] + rz * A[2];
    if (Math.abs(d) < 1e-12) { if (Math.abs(o) > e) return -1; continue; }
    let ta = (-e - o) / d, tb = (e - o) / d, plus = false;
    if (ta > tb) { const s = ta; ta = tb; tb = s; plus = true; }
    if (ta > t0) { t0 = ta; face = k * 2 + (plus ? 1 : 2); }
    if (tb < t1) t1 = tb;
    if (t0 > t1) return -1;
  }
  if (t0 < 0.01) return -1;
  const hx = qx + rx * t0, hy = qy + ry * t0, hz = qz + rz * t0, A = b.A;
  HIT.u = hx * A[0][0] + hy * A[0][1] + hz * A[0][2]; HIT.v = hx * A[1][0] + hy * A[1][1] + hz * A[1][2]; HIT.w = hx * A[2][0] + hy * A[2][1] + hz * A[2][2];
  HIT.face = face;
  return t0;
}
function drawOBox(px_, py_, pz, A, E, shade) {
  const hx = Math.abs(A[0][0]) * E[0] + Math.abs(A[1][0]) * E[1] + Math.abs(A[2][0]) * E[2];
  const hy = Math.abs(A[0][1]) * E[0] + Math.abs(A[1][1]) * E[1] + Math.abs(A[2][1]) * E[2];
  const hz = Math.abs(A[0][2]) * E[0] + Math.abs(A[1][2]) * E[1] + Math.abs(A[2][2]) * E[2];
  drawBox({ x: px_, y: py_, c: 1, s: 0, hl: hx, hw: hy, z0: pz - hz, z1: pz + hz, px: px_, py: py_, pz, A, E }, shade, rayOBox);
}
// how lit a face is that points along n (the light comes from up over your left shoulder, as everywhere)
const faceLit = n => 0.55 + 0.45 * Math.max(0, -n[0] * 0.45 + n[1] * 0.3 + n[2] * 0.84);
// the frame of an aircraft heading yaw, nose up pitch, banked roll (right wing down)
function craftFrame(yaw, pitch, roll) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const f = [cy * cp, sy * cp, sp], r0 = [-sy, cy, 0], u0 = [f[1] * r0[2] - f[2] * r0[1], f[2] * r0[0] - f[0] * r0[2], f[0] * r0[1] - f[1] * r0[0]];
  const r = [r0[0] * cr - u0[0] * sr, r0[1] * cr - u0[1] * sr, r0[2] * cr - u0[2] * sr], u = [u0[0] * cr + r0[0] * sr, u0[1] * cr + r0[1] * sr, u0[2] * cr + r0[2] * sr];
  return { f, r, u };
}
// a point on the aircraft: its position (camera-relative x, y; world z) plus a along f, b along r, c along u
const at = (o, F, a_, b_, c_) => [o[0] + F.f[0] * a_ + F.r[0] * b_ + F.u[0] * c_, o[1] + F.f[1] * a_ + F.r[1] * b_ + F.u[1] * c_, o[2] + F.f[2] * a_ + F.r[2] * b_ + F.u[2] * c_];
// a panel in the aircraft's frame (centre a, b, c; half extents along f, r, u), in one colour
function craftPanel(o, F, a_, b_, c_, ef, er, eu, col, k = 1, ch = ' ') {
  const p = at(o, F, a_, b_, c_), axes = [F.f, F.r, F.u];
  drawOBox(p[0], p[1], p[2], axes, [ef, er, eu], (i, t, L) => {
    const n = axes[(HIT.face - 1) >> 1].map(v => HIT.face & 1 ? v : -v);
    BG[i] = C(col, (2 + L * 0.5) * faceLit(n) * k); return set(i, ch, C(GRAY, L * 0.4)), true;
  });
}
// A tapered tube, for drawBox: a cone frustum from a (radius ra) to b (radius rb), rounded off at both ends by a ball
// of its radius there. The ray meets its real surface (not just its outline), so it can be lit round: HIT.u, v, w is
// where on it (camera-relative x, y; world z), HIT.n the surface's normal, HIT.s how far along it (0 at a, 1 at b)
function rayTube(ox, oy, oz, rx, ry, rz, b) {
  const ex = b.bx - b.ax, ey = b.by - b.ay, ez = b.bz - b.az, h = Math.hypot(ex, ey, ez), dx_ = ex / h, dy_ = ey / h, dz_ = ez / h;
  const Wx = ox - b.ax, Wy = oy - b.ay, Wz = oz - b.az, k = (b.rb - b.ra) / h;
  const Rd = rx * dx_ + ry * dy_ + rz * dz_, Wd = Wx * dx_ + Wy * dy_ + Wz * dz_, RR = rx * rx + ry * ry + rz * rz, WR = Wx * rx + Wy * ry + Wz * rz;
  const qa = RR - (1 + k * k) * Rd * Rd, qb = 2 * (WR - (1 + k * k) * Wd * Rd - k * b.ra * Rd), qc = Wx * Wx + Wy * Wy + Wz * Wz - Wd * Wd - (b.ra + k * Wd) ** 2;
  let best = Infinity, cx = 0, cy = 0, cz = 0, rad = 1, s = 0;
  const disc = qb * qb - 4 * qa * qc;
  if (Math.abs(qa) > 1e-12 && disc >= 0) for (const e of [-1, 1]) { // the cone's side
    const t = (-qb + e * Math.sqrt(disc)) / (2 * qa), y = Wd + t * Rd;
    if (t > 0.01 && t < best && y >= 0 && y <= h) { best = t; s = y / h; cx = b.ax + dx_ * y; cy = b.ay + dy_ * y; cz = b.az + dz_ * y; rad = b.ra + k * y; }
  }
  for (const [px_, py_, pz_, r_, s_] of [[b.ax, b.ay, b.az, b.ra, 0], [b.bx, b.by, b.bz, b.rb, 1]]) { // and the two ends
    const qx = ox - px_, qy = oy - py_, qz = oz - pz_, B = qx * rx + qy * ry + qz * rz, Cq = qx * qx + qy * qy + qz * qz - r_ * r_, D = B * B - RR * Cq;
    if (D < 0) continue;
    const t = (-B - Math.sqrt(D)) / RR;
    if (t > 0.01 && t < best) { best = t; s = s_; cx = px_; cy = py_; cz = pz_; rad = r_; }
  }
  if (best === Infinity) return -1;
  HIT.u = ox + rx * best; HIT.v = oy + ry * best; HIT.w = oz + rz * best; HIT.face = 0; HIT.s = s;
  const nx = HIT.u - cx, ny = HIT.v - cy, nz = HIT.w - cz, nl = Math.hypot(nx, ny, nz) || 1;
  HIT.n = [nx / nl, ny / nl, nz / nl];
  return best;
}
function drawTube(a_, b_, ra, rb, shade) {
  const m = Math.max(ra, rb) + 0.01;
  drawBox({ x: (a_[0] + b_[0]) / 2, y: (a_[1] + b_[1]) / 2, c: 1, s: 0, hl: Math.abs(b_[0] - a_[0]) / 2 + m, hw: Math.abs(b_[1] - a_[1]) / 2 + m,
    z0: Math.min(a_[2], b_[2]) - m, z1: Math.max(a_[2], b_[2]) + m, ax: a_[0], ay: a_[1], az: a_[2], bx: b_[0], by: b_[1], bz: b_[2], ra, rb }, shade, rayTube);
}
const craftLight = (p, col, r = 0.03) => dot(p[0], p[1], p[2], r, (i, t, L) => { BG[i] = C(col, 14); return set(i, ' ', 0), true; });
function drawAircraft() {
  if (dream) return;
  for (const a of aircraft) {
    if (a === pilot && mode === 'air' && !chaseOn || a.sinkT != null && T - a.sinkT > 4) continue; // (you're in it, looking out; or it's under)
    const vx = rel(a.x - px), vy = rel(a.y - py), T_ = PLANE_TYPES[a.type];
    if (Math.hypot(vx, vy) > vis + 4 || !inView(vx, vy, (T_.span || 1) / 2 + 0.3)) continue;
    if (T_.heli) drawHeliCraft(a, T_, vx, vy); else drawPlaneCraft(a, T_, vx, vy);
  }  drawFighters(); // (the interceptors: fighters.js)
}
// the interceptors: grey, swept, a sharp canopy, the afterburners glowing; their tracers streaking past
function drawFighters() {
  for (const f of fighters) {
    const vx = rel(f.x - px), vy = rel(f.y - py);
    if (Math.hypot(vx, vy) > vis + 4 || !inView(vx, vy, 1)) continue;
    drawPlaneCraft(f, FIGHTER_T, vx, vy);
    const F = craftFrame(f.yaw, f.pitch, f.roll), o = [vx, vy, f.z + FIGHTER_T.r], d = Math.max(0.5, dx * vx + dy * vy);
    for (const e of [-1, 1]) { const p = at(o, F, -FIGHTER_T.len / 2 - 0.02, e * 0.035, 0.01); dot(p[0], p[1], p[2], Math.max(0.03, d * 0.6 / projX), (i, t, L) => { BG[i] = C(fract(T * 9) < 0.5 ? ORANGE : YEL, 14); return set(i, ' ', 0), true; }); } // (afterburners)
  }
  for (const r of tracers) {
    const vx = rel(r.x - px), vy = rel(r.y - py), l = 0.04;
    rod(vx, vy, r.z, vx - r.vx * l, vy - r.vy * l, r.z - r.vz * l, 0.012, YEL, 2);
  }
}

function drawPlaneCraft(a, T_, vx, vy) {
  const F = craftFrame(a.yaw, a.pitch, a.roll), gear = a.z < 0.6, h = T_.r + (gear ? T_.r * 0.9 + 0.02 : 0), o = [vx, vy, a.z + h], L2 = T_.len / 2;
  const depth = dx * vx + dy * vy, far = depth > 22, wreck = a.wrecked, body = wreck ? GRAY : T_.body, burnt = wreck ? 0.3 : 1;
  const nightLit = Math.max(night, overcast * 0.6);
  // the fuselage: a barrel, the nose tapering to a point and dipping a little, the tail cone sweeping up; lit round, its
  // livery on it: the cheat line along each side in the stripe colour, the row of windows above it, the flight deck's
  // windscreen wrapped round the nose, a paler belly
  const R = T_.r, fus = (a0, c0, r0, a1, c1, r1) => drawTube(at(o, F, a0, 0, c0), at(o, F, a1, 0, c1), r0, r1, (i, t, L) => {
    const n = HIT.n, along = (HIT.u - o[0]) * F.f[0] + (HIT.v - o[1]) * F.f[1] + (HIT.w - o[2]) * F.f[2], s = along / L2; // (-1 tail .. 1 nose)
    const nr = n[0] * F.r[0] + n[1] * F.r[1] + n[2] * F.r[2], nu = n[0] * F.u[0] + n[1] * F.u[1] + n[2] * F.u[2], phi = Math.atan2(nu, Math.abs(nr)); // (up the side: 0 level, +-pi/2 top, belly)
    const lit = (2.4 + L * 0.6) * faceLit(n) ** 1.5 * burnt; // (contrasty, so it reads round)
    if (!wreck && s > 0.78 && phi > 0.12 && phi < 0.62 && Math.abs(nr) > 0.25) { BG[i] = C(GRAY, 0.5 + lit * 0.15); return set(i, ' ', 0), true; } // the windscreen
    if (!wreck && phi > -0.32 && phi < -0.05 && s < 0.8) { BG[i] = C(T_.stripe, lit); return set(i, ' ', 0), true; } // the cheat line
    const win = !T_.fighter && !far && !wreck && phi > 0.08 && phi < 0.3 && s > -0.62 && s < 0.7 && fract(along / (R * 0.45)) < 0.42;
    BG[i] = win ? (nightLit > 0.3 ? C(WARM, 10) : C(GRAY, 1.2)) : C(phi < -0.75 ? GRAY : body, phi < -0.75 ? lit * 1.1 : lit); // the cabin windows: dark by day, lit warm after dark
    return set(i, ' ', 0), true;
  });
  fus(L2 * 0.6, 0, R, -L2 * 0.35, 0, R); // the barrel
  fus(L2 * 0.6, 0, R, L2 - R * 0.25, -R * 0.22, R * 0.25); // the nose
  fus(-L2 * 0.35, 0, R, -L2 + R * 0.3, R * 0.45, R * 0.32); // the tail cone
  // wings: the jets' swept back in two pieces each side, the Skylark's straight and up on top of the cabin; a fairing
  // where they meet the fuselage, winglets on the airliner's tips
  const { sweep, chord, wz } = wingGeom(T_), thick = T_.r * (T_.prop ? 0.12 : 0.11);
  for (const e of [-1, 1]) {
    craftPanel(o, F, -T_.len * 0.02, e * T_.span * 0.14, wz, chord, T_.span * 0.14, thick, body, burnt * 0.85); // (a shade greyer than the body)
    craftPanel(o, F, -T_.len * 0.02 - sweep, e * T_.span * 0.37, wz + (T_.prop ? 0 : 0.02), chord * 0.75, T_.span * 0.13, thick * 0.6, body, burnt * 0.85);
    if (T_.engines === 'wing') craftPanel(o, F, -T_.len * 0.02 - sweep * 1.45, e * T_.span * 0.5, wz + 0.02 + T_.r * 0.3, chord * 0.28, 0.006, T_.r * 0.3, wreck ? GRAY : T_.stripe, burnt); // winglet
    if (!far) craftLight(at(o, F, -sweep - chord * 0.3, e * T_.span * 0.5, wz), e < 0 ? RED : GREEN, Math.max(0.02, T_.r * 0.25)); // nav lights
  }
  if (!T_.prop) craftPanel(o, F, -T_.len * 0.02, 0, -R * 0.55, chord * 1.15, R * 0.75, R * 0.4, body, burnt * 0.92); // the wing-to-body fairing
  // the tail: tailplane and fin (the fin in the stripe colour)
  craftPanel(o, F, -L2 + chord * 0.5, 0, T_.r * 0.4, chord * 0.55, T_.span * 0.17, 0.008, body, burnt);
  craftPanel(o, F, -L2 + chord * 0.6, 0, T_.r * 0.4 + T_.tail / 2, chord * 0.65, T_.r * 0.06, T_.tail / 2, wreck ? GRAY : T_.stripe, burnt);
  craftPanel(o, F, -L2 + chord * 0.9, 0, T_.r * 0.4 + T_.tail * 0.98, chord * 0.4, T_.r * 0.06, T_.tail * 0.03, wreck ? GRAY : T_.stripe, burnt); // (its swept-back tip)
  if (far) return;
  // engines
  if (T_.engines === 'wing') for (const e of [-1, 1]) { // the engines under the wings, their intakes dark
    const p0 = at(o, F, T_.len * 0.1, e * T_.span * 0.2, -T_.r * 1.3), p1 = at(o, F, -T_.len * 0.04, e * T_.span * 0.2, -T_.r * 1.3), r_ = T_.r * 0.38;
    drawTube(p0, p1, r_, r_ * 0.8, (i, t, L) => { BG[i] = HIT.s < 0.02 && Math.abs((HIT.n[0] * F.f[0] + HIT.n[1] * F.f[1] + HIT.n[2] * F.f[2])) > 0.6 ? C(GRAY, 0.4) : C(GRAY, (1.3 + L * 0.3) * faceLit(HIT.n) * burnt); return set(i, ' ', 0), true; });
    craftPanel(o, F, T_.len * 0.03, e * T_.span * 0.2, -T_.r * 0.95, T_.len * 0.04, 0.008, T_.r * 0.2, GRAY, burnt); // (the pylon it hangs from)
  }
  if (T_.engines === 'tail') for (const e of [-1, 1]) { const p0 = at(o, F, -L2 * 0.45, e * T_.r * 1.6, T_.r * 0.5), p1 = at(o, F, -L2 * 0.8, e * T_.r * 1.6, T_.r * 0.5); postRod(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], T_.r * 0.5, GRAY, 1.2); }
  // the Skylark's propeller: the spinner and a blur of a disc
  if (T_.prop) {
    const sp = at(o, F, L2 + 0.01, 0, 0);
    dot(sp[0], sp[1], sp[2], 0.02, (i, t, L) => { BG[i] = C(T_.stripe, 9); return set(i, ' ', 0), true; });
    if (a.v > 0.05 || a.engine) drawOBox(...at(o, F, L2 + 0.015, 0, 0), [F.f, F.r, F.u], [0.004, 0.13, 0.13], (i, t, L) => {
      if (Math.hypot(HIT.v, HIT.w) > 0.13 || hash(i, Math.floor(T * 40), 3) > 0.35) return false;
      BG[i] = C(GRAY, 3); return set(i, ' ', 0), true; // the prop's blur
    });
  }
  // the wheels, while it's down low
  if (gear) for (const [fa, fb] of [[L2 * 0.7, 0], [-0.05, -T_.span * 0.12], [-0.05, T_.span * 0.12]]) {
    const top = at(o, F, fa, fb, -T_.r * 0.7), foot = [top[0], top[1], Math.max(0.02, a.z + 0.02)];
    postRod(top[0], top[1], top[2], foot[0], foot[1], foot[2], 0.008, GRAY, 1);
    dot(foot[0], foot[1], foot[2], Math.max(0.018, T_.r * 0.18), (i, t, L) => { BG[i] = C(BLACK, 0); return set(i, ' ', 0), true; }); // the tyre
  }
  // the lights: the beacon on top, the strobe on the tail, landing lights when it's low and moving
  if (wreck) return;
  if (fract(T * 1.1 + a.id * 0.3) < 0.15) craftLight(at(o, F, 0, 0, T_.r * 1.1), RED, Math.max(0.02, T_.r * 0.22));
  if (fract(T * 0.9 + a.id * 0.17) < 0.06) craftLight(at(o, F, -L2, 0, T_.r * 0.4 + T_.tail), WHITE, Math.max(0.02, T_.r * 0.25));
  if (a.z > 0.05 && a.z < 3 && nightLit > 0.3) craftLight(at(o, F, L2 * 0.6, 0, -T_.r), WHITE, T_.r * 0.4);
}
function drawHeliCraft(a, T_, vx, vy) {
  const F = craftFrame(a.yaw, a.pitch, a.roll), o = [vx, vy, a.z + 0.16];
  drawHeliModel(o, F, 1, { body: a.wrecked ? GRAY : T_.body, stripe: T_.stripe, rotor: T_.rotor, wreck: a.wrecked, spin: a.rotor || 0, ang: a.rotorA || 0, id: a.id });
}
// ---- a helicopter, rounded: the cabin a fat capsule with a glass bubble for a nose and windows down its sides, the
// engine housing hunched on top, the tail boom tapering back to the fin and the little tailplane, skids on their
// struts, the rotor (its blades, and a blur round them when it's going), the tail rotor. o: the middle of the cabin
// (camera-relative x, y; world z), F: its frame, s: its size (1: the Hornet). look: { body, belly, stripe, checker
// (the police's yellow and blue squares down the side), bright, rotor (radius), spin (0 stopped .. 1 flying), ang (the
// blades' angle), wreck, police (its lights), id }
function drawHeliModel(o, F, s, look) {
  const { body, stripe, wreck, spin = 1, ang = 0, bright = 1 } = look, burnt = wreck ? 0.3 : 1, P = (a_, b_, c_) => at(o, F, a_ * s, b_ * s, c_ * s);
  const skin = glassy => (i, t, L) => {
    const n = HIT.n, ru = HIT.u - o[0], rv = HIT.v - o[1], rw = HIT.w - o[2], along = (ru * F.f[0] + rv * F.f[1] + rw * F.f[2]) / s;
    const nr = n[0] * F.r[0] + n[1] * F.r[1] + n[2] * F.r[2], nu = n[0] * F.u[0] + n[1] * F.u[1] + n[2] * F.u[2], phi = Math.atan2(nu, Math.abs(nr)); // (round the side: 0 level, + up)
    const lit = (2.6 + L * 0.6) * faceLit(n) ** 1.3 * burnt * bright;
    if (glassy && !wreck && (along > 0.1 && phi > -0.45 || along > -0.02 && phi > 0.2 && phi < 0.9)) { BG[i] = C(CYAN, 1.1 + lit * 0.3 + (fract((along + phi) * 7) < 0.07 ? 1.5 : 0)); return set(i, ' ', 0), true; } // the bubble, the side windows, a streak of sky across them
    if (!wreck && phi > -0.42 && phi < -0.12 && along < 0.12) { // the band down each side
      BG[i] = look.checker ? ((Math.floor(along * 28) + (phi > -0.27)) & 1 ? C(YEL, lit * 1.5) : C(BLUE, lit * 1.1)) : C(stripe, lit); return set(i, ' ', 0), true; }
    BG[i] = C(look.belly != null && phi < -0.75 ? look.belly : body, lit); return set(i, ' ', 0), true;
  };
  drawTube(P(0.11, 0, -0.005), P(-0.1, 0, 0.012), 0.085 * s, 0.068 * s, skin(true)); // the cabin
  drawTube(P(0.11, 0, -0.005), P(0.19, 0, -0.035), 0.085 * s, 0.038 * s, skin(true)); // the nose
  drawTube(P(0.05, 0, 0.062), P(-0.11, 0, 0.055), 0.042 * s, 0.032 * s, skin(false)); // the engine housing
  drawTube(P(-0.12, 0, 0.025), P(-0.5, 0, 0.07), 0.034 * s, 0.013 * s, skin(false)); // the tail boom
  craftPanel(o, F, -0.5 * s, 0, 0.125 * s, 0.045 * s, 0.006 * s, 0.065 * s, wreck ? GRAY : stripe, burnt); // the fin
  craftPanel(o, F, -0.43 * s, 0, 0.065 * s, 0.025 * s, 0.075 * s, 0.004 * s, body, burnt * bright); // the tailplane
  for (const e of [-1, 1]) { // skids on struts, their toes turned up
    const s0 = P(0.17, e * 0.085, -0.15), s1 = P(-0.15, e * 0.085, -0.15), s2 = P(0.22, e * 0.085, -0.12);
    postRod(s0[0], s0[1], s0[2], s1[0], s1[1], s1[2], 0.008 * s, GRAY, 1.1); postRod(s0[0], s0[1], s0[2], s2[0], s2[1], s2[2], 0.008 * s, GRAY, 1.1);
    for (const f of [-0.09, 0.09]) { const p0 = P(f, e * 0.05, -0.06), p1 = P(f, e * 0.085, -0.15); postRod(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.006 * s, GRAY, 1.1); }
  }
  const m0 = P(0, 0, 0.09), m1 = P(0, 0, 0.125);
  postRod(m0[0], m0[1], m0[2], m1[0], m1[1], m1[2], 0.012 * s, GRAY, 1); // the mast
  if (wreck) return;
  const R = look.rotor * s;
  drawOBox(...P(0, 0, 0.128), [F.f, F.r, F.u], [R, R, 0.004 * s], (i, t, L) => { // the rotor: two blades round and round, a blur between them when it's going
    const r = Math.hypot(HIT.u, HIT.v);
    if (r > R) return false;
    const blade = Math.abs(fract(Math.atan2(HIT.v, HIT.u) / Math.PI - ang / Math.PI) - 0.5) > 0.47 - 0.02 * (r < R * 0.2);
    if (!blade && (spin < 0.3 || hash(i, Math.floor(T * 30), 7) > 0.22 * spin)) return false;
    BG[i] = C(GRAY, blade ? 1.4 + L * .2 : 2.4); return set(i, ' ', 0), true; // the blades, or their blur
  });
  const tr = P(-0.5, 0.014, 0.08); // the tail rotor
  drawOBox(tr[0], tr[1], tr[2], [F.r, F.f, F.u], [0.003 * s, 0.07 * s, 0.07 * s], (i, t, L) => {
    if (Math.hypot(HIT.v, HIT.w) > 0.07 * s || spin > 0.3 && hash(i, Math.floor(T * 40), 9) > 0.4) return false;
    BG[i] = C(GRAY, 3); return set(i, ' ', 0), true; // the tail rotor's blur
  });
  // the lights, never smaller than a character however far off: red and green either side, the red beacon on top
  // blinking, a white strobe on the tail; the police's red and blue flashing under the cabin and the searchlight's lamp
  const id = look.id || 0, lamp = (p, col, r) => { const d = Math.max(0.5, dx * p[0] + dy * p[1]); craftLight(p, col, Math.max(r * s, d * 0.7 / projX)); };
  lamp(P(-0.02, -0.088, -0.01), RED, 0.012); lamp(P(-0.02, 0.088, -0.01), GREEN, 0.012);
  if (fract(T * 1.2 + id * 0.3) < 0.2) lamp(P(-0.06, 0, 0.1), RED, 0.02);
  if (fract(T * 0.9 + id * 0.17) < 0.07) lamp(P(-0.52, 0, 0.16), WHITE, 0.018);
  if (look.police) {
    const flash = Math.floor(T * 6) & 1;
    if (flash) lamp(P(0.02, -0.045, -0.085), RED, 0.02); else lamp(P(0.02, 0.045, -0.085), BLUE, 0.02);
    lamp(P(0.17, 0, -0.07), WHITE, 0.025);
  }
}

