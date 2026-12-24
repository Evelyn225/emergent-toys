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
// A flying surface: a thin plate that tapers and sweeps, for wings, fins and tailplanes. It grows out from the middle of
// the aircraft along one axis (side -1/1: the left or right wing, 0: up, a fin) between base and tip, off to the side by
// `off` along the other one; root and tip are its [leading, trailing] edges along the fuselage. look(q, s): what's painted
// q of the way back from the leading edge (0..1) and s of the way out (0..1): [colour, how bright]
function rayPlate(ox, oy, oz, rx, ry, rz, b) {
  const qx = ox - b.px, qy = oy - b.py, qz = oz - b.pz, P = b.plate;
  let t0 = 0, t1 = Infinity, face = 0;
  const [A, B, N] = b.A, ou = qx * A[0] + qy * A[1] + qz * A[2], ov = qx * B[0] + qy * B[1] + qz * B[2], ow = qx * N[0] + qy * N[1] + qz * N[2];
  const du = rx * A[0] + ry * A[1] + rz * A[2], dv = rx * B[0] + ry * B[1] + rz * B[2], dw = rx * N[0] + ry * N[1] + rz * N[2];
  for (let k = 0; k < 6; k++) { // (its six sides: leading and trailing edges, root and tip, the two faces)
    const [nu, nv, nw, lim] = P[k], dist = lim - nu * ou - nv * ov - nw * ow, sp = nu * du + nv * dv + nw * dw;
    if (Math.abs(sp) < 1e-12) { if (dist < 0) return -1; continue; }
    const t = dist / sp;
    if (sp < 0) { if (t > t0) { t0 = t; face = k + 1; } } else if (t < t1) t1 = t;
    if (t0 > t1) return -1;
  }
  if (t0 < 0.01) return -1;
  HIT.u = ou + du * t0; HIT.v = ov + dv * t0; HIT.w = ow + dw * t0; HIT.face = face;
  return t0;
}
function craftPlate(o, F, side, off, base, tip_, root, tip, thick, look, k = 1) {
  const B = side ? F.r.map(v => v * side) : F.u, N = side ? F.u : F.r, A = F.f, hs = (tip_ - base) / 2, vm = (tip_ + base) / 2;
  const lo = Math.min(root[1], tip[1]), hi = Math.max(root[0], tip[0]), um = (lo + hi) / 2, eu = (hi - lo) / 2;
  const p = side ? at(o, F, um, vm * side, off) : at(o, F, um, off, vm);
  const edge = (a, b, sg) => { const l = Math.hypot(2 * hs, a - b) || 1, nu = sg * 2 * hs / l, nv = sg * (a - b) / l; return [nu, nv, 0, nu * (a - um) - nv * hs]; };
  const plate = [edge(root[0], tip[0], 1), edge(root[1], tip[1], -1), [0, -1, 0, hs], [0, 1, 0, hs], [0, 0, 1, thick], [0, 0, -1, thick]];
  const ext = j => Math.abs(A[j]) * eu + Math.abs(B[j]) * hs + Math.abs(N[j]) * thick;
  drawBox({ x: p[0], y: p[1], c: 1, s: 0, hl: ext(0), hw: ext(1), z0: p[2] - ext(2), z1: p[2] + ext(2), px: p[0], py: p[1], pz: p[2], A: [A, B, N], plate }, (i, t, L) => {
    const [nu, nv, nw] = plate[HIT.face - 1], s = clamp((HIT.v + hs) / (2 * hs), 0, 1), a = root[0] + (tip[0] - root[0]) * s, b = root[1] + (tip[1] - root[1]) * s;
    const [col, m = 1] = look(clamp((a - um - HIT.u) / Math.max(1e-6, a - b), 0, 1), s, t / projX / Math.max(1e-6, a - b));
    BG[i] = C(col, (2 + L * 0.5) * faceLit([0, 1, 2].map(j => A[j] * nu + B[j] * nv + N[j] * nw)) * k * m); return set(i, ' ', 0), true;
  }, rayPlate);
}
// a hinge line across a flying surface: dark, a cell wide at least while it's near enough to be worth drawing
const hingeAt = (q, at_, fp) => fp < 0.12 && Math.abs(q - at_) < Math.max(0.012, fp * 0.5);
// ---- what's turning: n blades from a hub, (a, b) across the disc from its middle, R its radius, wide how broad a blade is
// at the root, ang where the first one's got to. The blades themselves, their tips painted; when they're going round
// (spin 0..1) each leaves three paler, thinner ones behind it. Anywhere else you see through it.
function bladeShade(i, t, L, a, b, R, n, wide, ang, spin, tip) {
  const r = Math.hypot(a, b);
  if (r > R) return false;
  const gap = TAU / n, th = ang - Math.atan2(b, a), w = Math.max(wide * (1 - 0.4 * r / R), 0.5 * t / projX);
  for (let g = 0; g < (spin < 0.3 ? 1 : 4); g++) { // the blade, then where it's just been
    const q = mod(th - g * 0.2 * spin, gap), off = Math.min(q, gap - q);
    if (off > 1.3 || r * Math.sin(off) > (g ? w * (1 - g * 0.2) : w) || g && r < R * 0.3) continue;
    BG[i] = g ? C(GRAY, 1.4 + g * 0.8 + L * .15) : r > R * 0.88 ? C(tip, 4 + L * .3) : C(GRAY, 1.2 + L * .2); return set(i, ' ', 0), true;
  }
  return false;
}
// A tapered tube, for drawBox: a cone frustum from a (radius ra) to b (radius rb), rounded off at both ends by a ball
// of its radius there. The ray meets its real surface (not just its outline), so it can be lit round: HIT.u, v, w is
// where on it (camera-relative x, y; world z), HIT.n the surface's normal, HIT.s how far along it (0 at a, 1 at b)
const tubeRay = [0, 0, 0];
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
  tubeRay[0] = rx; tubeRay[1] = ry; tubeRay[2] = rz; // (the way it was going, to look on through a canopy: heliInside)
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
  // wings: the jets' swept back and tapering, the Skylark's straight and up on top of the cabin with a strut to each; a
  // fairing where they meet the fuselage, winglets on the airliner's tips
  const { sweep, chord, wz } = wingGeom(T_), thick = T_.r * (T_.prop ? 0.12 : 0.11), wm = -T_.len * 0.02, wt = wm - sweep * 1.45, tc = chord * (T_.prop ? 0.8 : 0.45);
  const trim = wreck ? GRAY : T_.stripe;
  const wing = (q, s, fp) => far ? [body, 0.85] : hingeAt(q, 0.76, fp) && s > 0.15 || q > 0.76 && Math.abs(s - 0.6) < 0.012 ? [GRAY, 0.4] : T_.prop && s > 0.9 ? [trim] : [body, q < 0.07 ? 1.05 : 0.85]; // (the flaps and ailerons' hinge; a shade greyer than the body)
  for (const e of [-1, 1]) {
    craftPlate(o, F, e, wz, 0, T_.span * 0.5, [wm + chord, wm - chord], [wt + tc, wt - tc], thick, wing, burnt);
    if (T_.engines === 'wing') craftPlate(o, F, 0, e * T_.span * 0.5, wz, wz + T_.r * 0.65, [wt + tc * 0.7, wt - tc * 0.9], [wt - tc * 0.3, wt - tc * 1.2], 0.006, () => [trim], burnt); // winglet
    if (T_.prop && !far) { const p0 = at(o, F, wm + chord * 0.2, e * R * 0.8, -R * 0.5), p1 = at(o, F, wm + chord * 0.2, e * T_.span * 0.24, wz); postRod(...p0, ...p1, 0.006, GRAY); } // the strut
    if (!far) craftLight(at(o, F, wt + tc * 0.6, e * T_.span * 0.5, wz), e < 0 ? RED : GREEN, Math.max(0.012, T_.r * 0.14)); // nav lights
  }
  if (!T_.prop) craftPanel(o, F, -T_.len * 0.02, 0, -R * 0.55, chord * 1.15, R * 0.75, R * 0.4, body, burnt * 0.92); // the wing-to-body fairing
  // the tail: tailplane and fin, swept back on the jets; the fin in the stripe colour with a pale tip, the rudder and the
  // elevators hinged along the back
  const tz = T_.r * 0.4, back = T_.prop ? 0.05 : -0.4, tail = (q, s, fp) => !far && hingeAt(q, 0.68, fp) ? [GRAY, 0.4] : null;
  for (const e of [-1, 1]) craftPlate(o, F, e, tz, 0, T_.span * 0.17, [-L2 + chord * 1.05, -L2 - chord * 0.05], [-L2 + chord * (T_.prop ? 0.85 : 0.35), -L2 + chord * back], 0.008, (q, s, fp) => tail(q, s, fp) || [body], burnt);
  craftPlate(o, F, 0, 0, tz, tz + T_.tail, [-L2 + chord * 1.4, -L2], [-L2 + chord * (T_.prop ? 0.7 : 0.35), -L2 + chord * back], T_.r * 0.06, (q, s, fp) => tail(q, s, fp) || (s > 0.86 && !wreck ? [WHITE] : [trim]), burnt);
  if (T_.fighter && !far) drawTube(at(o, F, L2 * 0.5, 0, R * 0.7), at(o, F, L2 * 0.12, 0, R * 0.75), R * 0.5, R * 0.55, (i, t, L) => { // its canopy: a bubble in two pieces, the bar between them
    const n = HIT.n, up = n[0] * F.u[0] + n[1] * F.u[1] + n[2] * F.u[2], bar = Math.abs(HIT.s - 0.42) < Math.max(0.03, t / projX * 1.5);
    BG[i] = bar && !wreck ? C(GRAY, (1.5 + L * .3) * faceLit(n)) : C(CYAN, wreck ? 0 : 1 + L * .1 + Math.max(0, up) * 1.6); return set(i, ' ', 0), true;
  });
  if (far) return;
  // engines
  if (T_.engines === 'wing') for (const e of [-1, 1]) { // the engines under the wings, their intakes dark
    const p0 = at(o, F, T_.len * 0.1, e * T_.span * 0.2, -T_.r * 1.3), p1 = at(o, F, -T_.len * 0.04, e * T_.span * 0.2, -T_.r * 1.3), r_ = T_.r * 0.38;
    drawTube(p0, p1, r_, r_ * 0.8, (i, t, L) => { BG[i] = HIT.s < 0.02 && Math.abs((HIT.n[0] * F.f[0] + HIT.n[1] * F.f[1] + HIT.n[2] * F.f[2])) > 0.6 ? C(GRAY, 0.4) : C(GRAY, (1.3 + L * 0.3) * faceLit(HIT.n) * burnt); return set(i, ' ', 0), true; });
    craftPanel(o, F, T_.len * 0.03, e * T_.span * 0.2, -T_.r * 0.95, T_.len * 0.04, 0.008, T_.r * 0.2, GRAY, burnt); // (the pylon it hangs from)
  }
  if (T_.engines === 'tail') for (const e of [-1, 1]) { const p0 = at(o, F, -L2 * 0.45, e * T_.r * 1.6, T_.r * 0.5), p1 = at(o, F, -L2 * 0.8, e * T_.r * 1.6, T_.r * 0.5); postRod(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], T_.r * 0.5, GRAY, 1.2); }
  // the Skylark's propeller: the spinner and its two blades, stopped where they stopped when the engine's off
  if (T_.prop) {
    const sp = at(o, F, L2 + 0.01, 0, 0);
    dot(sp[0], sp[1], sp[2], 0.02, (i, t, L) => { BG[i] = C(T_.stripe, 9); return set(i, ' ', 0), true; });
    const going = a.v > 0.05 || a.engine;
    if (!wreck || !going) drawOBox(...at(o, F, L2 + 0.015, 0, 0), [F.f, F.r, F.u], [0.004, 0.13, 0.13], (i, t, L) =>
      bladeShade(i, t, L, HIT.v, HIT.w, 0.13, 2, 0.015, going ? T * 23 : 0.5 + (a.id || 0) * 1.3, going ? 1 : 0, YEL));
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
// struts, the rotor (its blades, and paler ones trailing each when it's going), the tail rotor. o: the middle of the cabin
// (camera-relative x, y; world z), F: its frame, s: its size (1: the Hornet). look: { body, belly, stripe, checker
// (the police's yellow and blue squares down the side), bright, rotor (radius), spin (0 stopped .. 1 flying), ang (the
// blades' angle), wreck, police (its lights), id }
// What you see through the glass: the ray that met it (tubeRay) carried on inside, to the two seats, the instrument
// panel, the bulkhead behind and, while it's flying, the pilot in the right-hand seat. (ru, rv, rw): where it met the
// glass, from the middle of the cabin. Gives [colour, level], or null (just glass)
const HELI_INSIDE = [ // [back, front, left, right, bottom, top (the aircraft's own frame, at size 1), colour, level]
  [-0.034, -0.026, -0.07, 0.07, -0.07, 0.07, GRAY, 1.6], // the bulkhead
  [-0.03, 0.15, -0.06, 0.06, -0.075, -0.066, GRAY, 1], // the floor
  [0.128, 0.15, -0.045, 0.045, -0.07, -0.02, GRAY, 0.7], // the instrument panel
  ...[-1, 1].flatMap(e => [[-0.002, 0.012, e * 0.034 - 0.022, e * 0.034 + 0.022, -0.05, 0.032, BRICK, 2.6], [0, 0.06, e * 0.034 - 0.022, e * 0.034 + 0.022, -0.056, -0.042, BRICK, 3.2]]), // the seats
];
const HELI_PILOT = [[0.013, 0.036, 0.013, 0.055, -0.042, 0.018, BLUE, 3], [0.03, 0.085, 0.02, 0.048, -0.042, -0.028, BLUE, 2.4], [0.012, 0.042, 0.02, 0.048, 0.022, 0.052, WHITE, 5]]; // a flying suit, a white helmet
function heliInside(ru, rv, rw, F, s, flown) {
  const loc = (x, y, z) => [F.f, F.r, F.u].map(A => (x * A[0] + y * A[1] + z * A[2]) / s), q = loc(ru, rv, rw), d = loc(tubeRay[0], tubeRay[1], tubeRay[2]);
  let best = Infinity, hit = null, face = 0;
  for (const set_ of flown ? [HELI_INSIDE, HELI_PILOT] : [HELI_INSIDE]) for (const b of set_) {
    let t0 = 0, t1 = Infinity, f = 0;
    for (let k = 0; k < 3; k++) {
      if (Math.abs(d[k]) < 1e-12) { if (q[k] < b[k * 2] || q[k] > b[k * 2 + 1]) t0 = Infinity; continue; }
      const ta = (b[k * 2] - q[k]) / d[k], tb = (b[k * 2 + 1] - q[k]) / d[k];
      if (Math.min(ta, tb) > t0) { t0 = Math.min(ta, tb); f = k; }
      t1 = Math.min(t1, Math.max(ta, tb));
    }
    if (t0 > 0 && t0 <= t1 && t0 < best) { best = t0; hit = b; face = f; }
  }
  if (!hit) return null;
  if (hit === HELI_INSIDE[2] && d[0] > 0) return Math.abs(fract((q[1] + d[1] * best) * 45) - .5) < .28 && Math.abs(q[2] + d[2] * best + 0.035) < .007 ? [GREEN, 6] : [GRAY, 0.6]; // (the dials, from behind)
  if (hit === HELI_PILOT[2] && q[0] + d[0] * best > 0.034 && q[2] + d[2] * best < 0.042) return [GRAY, 0.6]; // (the visor)
  return [hit[6], hit[7] * (face === 2 ? 1.15 : face === 0 ? 1 : 0.8)];
}
function drawHeliModel(o, F, s, look) {
  const { body, stripe, wreck, spin = 1, ang = 0, bright = 1 } = look, burnt = wreck ? 0.3 : 1, P = (a_, b_, c_) => at(o, F, a_ * s, b_ * s, c_ * s);
  const skin = glassy => (i, t, L) => {
    const n = HIT.n, ru = HIT.u - o[0], rv = HIT.v - o[1], rw = HIT.w - o[2], along = (ru * F.f[0] + rv * F.f[1] + rw * F.f[2]) / s;
    const nr = n[0] * F.r[0] + n[1] * F.r[1] + n[2] * F.r[2], nu = n[0] * F.u[0] + n[1] * F.u[1] + n[2] * F.u[2], phi = Math.atan2(nu, Math.abs(nr)); // (round the side: 0 level, + up)
    const lit = (2.6 + L * 0.6) * faceLit(n) ** 1.3 * burnt * bright;
    const front = along > 0.1, fp = Math.max(0.004, 0.5 * t / projX / s), across = (ru * F.r[0] + rv * F.r[1] + rw * F.r[2]) / s, rw_ = (ru * F.u[0] + rv * F.u[1] + rw * F.u[2]) / s; // (how far to the right of the middle, and above it)
    if (glassy && !wreck && (front && phi > -0.45 || along > -0.02 && phi > 0.2 && phi < 0.9)) { // the canopy and the side windows
      const rim = front ? Math.min((phi + 0.45) * 0.07, Math.abs(across), along - 0.1, Math.abs(rw_ - 0.045), Math.abs(rw_ + 0.03)) : Math.min((phi - 0.2) * 0.08, (0.9 - phi) * 0.08, along + 0.02, 0.1 - along);
      if (rim < fp) { BG[i] = C(look.checker ? BLUE : body, lit * 0.55); return set(i, ' ', 0), true; } // its frame: round each pane, the post up the middle of the windscreen, the bars over and under it
      const inside = t < 9 && heliInside(ru, rv, rw, F, s, spin > 0.1);
      const sky = 1.1 + lit * 0.3 + (Math.abs(fract((along + rw_) * 9) - 0.5) < 0.09 ? 1.2 : 0); // (streaks of sky across the glass)
      BG[i] = inside ? C(inside[0], inside[1] * (0.6 + L * 0.1) * (1 - night * 0.4)) : C(CYAN, sky); return set(i, ' ', 0), true;
    }
    if (glassy && !wreck && phi > -0.75 && phi <= 0.2 && along > -0.024 - fp && along < 0.104 && Math.min(Math.abs(along + 0.02), Math.abs(along - 0.1), Math.abs(phi + 0.7) * 0.08) < fp * 0.8) { BG[i] = C(body, lit * 0.6); return set(i, ' ', 0), true; } // the doors' shut lines
    if (!wreck && phi > -0.42 && phi < -0.12 && along < 0.12) { // the band down each side
      BG[i] = look.checker ? ((Math.floor(along * 28) + (phi > -0.27)) & 1 ? C(YEL, lit * 1.5) : C(BLUE, lit * 1.1)) : C(stripe, lit); return set(i, ' ', 0), true; }
    BG[i] = C(look.belly != null && phi < -0.75 ? look.belly : body, lit); return set(i, ' ', 0), true;
  };
  drawTube(P(0.11, 0, -0.005), P(-0.1, 0, 0.012), 0.085 * s, 0.068 * s, skin(true)); // the cabin
  drawTube(P(0.11, 0, -0.005), P(0.19, 0, -0.035), 0.085 * s, 0.038 * s, skin(true)); // the nose
  drawTube(P(0.05, 0, 0.062), P(-0.11, 0, 0.055), 0.042 * s, 0.032 * s, skin(false)); // the engine housing
  drawTube(P(-0.12, 0, 0.025), P(-0.5, 0, 0.07), 0.034 * s, 0.013 * s, skin(false)); // the tail boom
  for (const e of [-1, 1]) drawTube(P(-0.07, e * 0.03, 0.062), P(-0.135, e * 0.045, 0.066), 0.013 * s, 0.013 * s, (i, t, L) => { // the exhausts, black inside
    BG[i] = C(GRAY, HIT.s > 0.95 ? 0.2 : (1.2 + L * .2) * faceLit(HIT.n)); return set(i, ' ', 0), true;
  });
  const plate = (side, off, b0, b1, r0, r1, look_, k) => craftPlate(o, F, side, off * s, b0 * s, b1 * s, r0.map(v => v * s), r1.map(v => v * s), 0.005 * s, look_, k), finCol = wreck ? GRAY : stripe;
  plate(0, 0, 0.065, 0.2, [-0.425, -0.515], [-0.515, -0.57], (q, s_) => s_ > 0.82 && !wreck ? [body] : [finCol], burnt); // the fin, swept back, its tip in the body's colour
  plate(0, 0, 0.06, -0.01, [-0.455, -0.515], [-0.515, -0.545], () => [finCol], burnt); // and the little one under it, that keeps the tail rotor off the ground
  for (const e of [-1, 1]) { // the tailplane, an end plate on each side
    plate(e, 0.062, 0, 0.08, [-0.395, -0.455], [-0.415, -0.455], () => [body], burnt * bright);
    plate(0, e * 0.08, 0.04, 0.095, [-0.4, -0.455], [-0.43, -0.47], () => [finCol], burnt);
  }
  for (const e of [-1, 1]) { // skids on struts, their toes turned up
    const s0 = P(0.17, e * 0.085, -0.15), s1 = P(-0.15, e * 0.085, -0.15), s2 = P(0.22, e * 0.085, -0.12);
    postRod(s0[0], s0[1], s0[2], s1[0], s1[1], s1[2], 0.008 * s, GRAY, 1.1); postRod(s0[0], s0[1], s0[2], s2[0], s2[1], s2[2], 0.008 * s, GRAY, 1.1);
    for (const f of [-0.09, 0.09]) { const p0 = P(f, e * 0.05, -0.06), p1 = P(f, e * 0.085, -0.15); postRod(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.006 * s, GRAY, 1.1); }
  }
  const m0 = P(0, 0, 0.09), m1 = P(0, 0, 0.125);
  postRod(m0[0], m0[1], m0[2], m1[0], m1[1], m1[2], 0.012 * s, GRAY, 1); // the mast
  if (wreck) return;
  const R = look.rotor * s;
  drawOBox(...P(0, 0, 0.128), [F.f, F.r, F.u], [R, R, 0.004 * s], (i, t, L) => bladeShade(i, t, L, HIT.u, HIT.v, R, look.blades || 2, 0.02 * s, ang, spin, YEL)); // the rotor
  const hub = P(0, 0, 0.13); dot(hub[0], hub[1], hub[2], 0.016 * s, (i, t, L) => { BG[i] = C(GRAY, 1 + L * .2); return set(i, ' ', 0), true; });
  const tr = P(-0.52, 0.016, 0.08); // the tail rotor
  drawOBox(tr[0], tr[1], tr[2], [F.r, F.f, F.u], [0.003 * s, 0.07 * s, 0.07 * s], (i, t, L) => bladeShade(i, t, L, HIT.v, HIT.w, 0.07 * s, 2, 0.01 * s, ang * 1.7, spin, YEL));
  // the lights, never smaller than a character however far off: red and green either side, the red beacon on top
  // blinking, a white strobe on the tail; the police's red and blue flashing under the cabin and the searchlight's lamp
  const id = look.id || 0, lamp = (p, col, r) => { const d = Math.max(0.5, dx * p[0] + dy * p[1]); craftLight(p, col, Math.max(r * s, d * 0.7 / projX)); };
  lamp(P(-0.02, -0.088, -0.01), RED, 0.008); lamp(P(-0.02, 0.088, -0.01), GREEN, 0.008);
  if (fract(T * 1.2 + id * 0.3) < 0.2) lamp(P(-0.06, 0, 0.1), RED, 0.02);
  if (fract(T * 0.9 + id * 0.17) < 0.07) lamp(P(-0.52, 0, 0.16), WHITE, 0.018);
  if (look.police) {
    const flash = Math.floor(T * 6) & 1;
    if (flash) lamp(P(0.02, -0.045, -0.085), RED, 0.02); else lamp(P(0.02, 0.045, -0.085), BLUE, 0.02);
    lamp(P(0.17, 0, -0.07), WHITE, 0.025);
  }
}

