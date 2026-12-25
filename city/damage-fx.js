// ===== car damage you can see and feel (the rules are in damage.js): smoke out of the bonnet, grey and then black;
// the bang when a burning car goes up (it hurts whoever's in it or near it, and throws you clear); the driver of a
// burning car in the traffic getting out and away; the dashboard's warning lights; and the respray at an AUTO REPAIR.
let carSmokeT = 0;
// smoke comes away moving with the car, and the air slows it (smoke.js stepHaze): it streams back off it rather than
// being left hanging in the road in separate puffs
const SMOKE_CARRY = .75, smokeDrift = c => { const [vx, vy] = carVelocity(c); return { vx: vx * SMOKE_CARRY, vy: vy * SMOKE_CARRY }; };
function stepCarDamage(dt) {
  for (const c of stepCarFires(dt)) carBang(c);
  for (const c of cars) if (c.bail && !c.ejected) { c.ejected = true; ejectDriver(c); if (c === me && mode === 'taxi') say('Your driver ran for it. E: get out!', 4); } // (the driver, out and running; no fare after that)
  if (me && burning(me) && !me.warnedFire) { me.warnedFire = true; say('Engine fire. Get out!', 4); }
  if (me && !burning(me)) me.warnedFire = false;
  stepCarWounds(dt); // (what's come off, and the sparks off a dragging bumper)
  stepCarSurfaces(dt); // (dust off gravel and sand, turf off the grass; the dash's ICE / OIL / AQUAPLANING)
  if ((carSmokeT -= dt) > 0) return;
  carSmokeT = 0.1;
  for (const c of cars) if (c.wounds?.radiator && !c.wrecked && Math.hypot(rel(c.x - px), rel(c.y - py)) < 10) radiatorSteam(c);
  for (const c of cars) { // smoke from the ones that are smoking, near enough to see
    const smoking = c.dmg >= DMG_SMOKE || c.wrecked && T - (c.boomT || 0) < 30;
    if (!smoking || Math.hypot(rel(c.x - px), rel(c.y - py)) > 14) continue;
    // how bad: a wisp just past DMG_SMOKE, thickening to a full column as it nears catching fire (a wreck or a fire: the lot)
    const sev = c.wrecked || burning(c) ? 1 : clamp((c.dmg - DMG_SMOKE) / (DMG_FIRE - DMG_SMOKE), 0, 1);
    if (Math.random() > 0.3 + 0.7 * sev) continue; // (fewer puffs while it's only a wisp)
    const [hl, , top] = vehicleDims(c), ax = Math.cos(carYaw(c)), ay = Math.sin(carYaw(c)), at = c.wrecked ? 0 : hl * 0.6, black = c.dmg >= DMG_BAD || c.wrecked || burning(c);
    haze.push({ at: '', kind: black ? 'soot' : 'engine', s: 0.1, x: c.x + ax * at + (Math.random() - 0.5) * 0.04, y: c.y + ay * at + (Math.random() - 0.5) * 0.04, z: top,
      r: 0.035 + 0.015 * sev, rMax: 0.1 + 0.12 * sev, ...smokeDrift(c), vz: black ? 0.16 : 0.12, life: 1, fade: 1 / 3, seed: Math.random() * 100,
      a: 0.4 + 0.6 * sev }); // (a: how dense it's drawn, smoke.js drawHaze)
  }
  while (haze.length > 140) haze.shift();
}
// ---- the blast: a fireball that swells in a tenth of a second and burns down to flames on the wreck, bits of it thrown
// out burning, a flash and the ground shaking under you, a boom with a long low roll, and anyone in it or beside it hurt.
// BLASTS are drawn into the scene with the particles (particles.js drawParticles) and the flash over it (render.js).
const BLASTS = []; // { x, y, z, t }
const BLAST_FIRE_T = 8; // seconds of flames on the wreck after the ball's gone
const BLAST_R = 0.34; // the fireball at its biggest (cells: 3.4 m)
const BLAST_HURT_R = 1.1, BLAST_HURT = 60; // on foot: 60 health right at it, nothing past 11 m
const BLAST_CAR_R = 0.7, BLAST_CAR_HURT = 25; // at the wheel of another car beside it: the doors take some of it
const BLAST_DENT_R = 0.8, BLAST_DENT = 80; // the cars round it: dented and smoking close by, and one already badly hit goes up in turn
function carBang(c) {
  const g0 = terrainHeight(c.x, c.y), top = g0 + (vehicleDims(c)[2] || 0.15);
  BLASTS.push({ x: c.x, y: c.y, z: g0 + 0.12, top, t: T, inside: c === me && (mode === 'drive' || mode === 'taxi') });
  while (BLASTS.length > 6) BLASTS.shift();
  if (c === radio.car) { radio.car = null; if (radio.cur?.who === 'car') radioStop(); } // (its stereo's gone with it)
  for (let k = 0; k < 22; k++) { // a column of black smoke rolling up out of it
    const a = Math.random() * TAU, r = Math.random() * 0.2;
    haze.push({ at: '', kind: 'soot', s: 0.1, x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, z: g0 + 0.08 + Math.random() * 0.25,
      r: 0.12, rMax: 0.45 + Math.random() * 0.2, vx: Math.cos(a) * 0.25, vy: Math.sin(a) * 0.25, vz: 0.25 + Math.random() * 0.3, life: 1, fade: 1 / (5 + Math.random() * 3), seed: Math.random() * 100 });
  }
  for (let k = 0; k < 70; k++) { // burning bits and sparks thrown out every way, coming down on the street
    const a = Math.random() * TAU, sp = 0.25 + Math.random() * 0.9, hot = Math.random() < 0.65;
    partAdd({ kind: 'debris', hot, x: c.x + Math.cos(a) * 0.08, y: c.y + Math.sin(a) * 0.08, z: g0 + 0.08 + Math.random() * 0.1,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 0.3 + Math.random() * 0.9, age: 0, life: hot ? 1 + Math.random() * 1.5 : 4 + Math.random() * 4, ground: g0, seed: Math.random() });
  }
  for (const o of cars) { // the cars round it (yours too), their alarms set off
    const od = o === c ? Infinity : Math.hypot(rel(o.x - c.x), rel(o.y - c.y));
    if (od < BLAST_DENT_R) damageCar(o, BLAST_DENT * (1 - od / BLAST_DENT_R));
  }
  const d = Math.hypot(rel(c.x - px), rel(c.y - py));
  if (actx) {
    const { p, recorded } = blastSound(c.x, c.y, g0 + 0.05, 60, 12), k = recorded ? 0.3 : 1; // (the recording's own crack and roar, or these: car-shots.js)
    if (p.gain > 0.001) {
      const at = actx.currentTime + p.delay, lp = Math.min(p.cutoff || 8000, 9000);
      burst(at, 0.35, [filt('lowpass', lp)], 0.55 * k * p.gain, p.pan); // the crack
      burst(at, 2.6, [filt('lowpass', Math.min(lp, 380))], 0.9 * k * p.gain, p.pan); // the roar rolling off
      tone(at, 46, 1.6, 0.35 * p.gain, 'sine', p.pan); // the thump in your chest
      tone(at, 40, 0.9, 0.12 * p.gain, 'sawtooth', p.pan);
    }
  }
  if (c === me && (mode === 'drive' || mode === 'taxi')) { leaveCar(); hurt(45); return say('Blown out onto the tarmac.', 5); }
  if (onFootMode() && mode !== 'room' && d < BLAST_HURT_R) {
    const dead = hurt(BLAST_HURT * (1 - d / BLAST_HURT_R));
    if (!dead) say(d < 0.5 ? 'Thrown by the blast.' : 'Knocked down by the blast.', 3);
  } else if ((mode === 'drive' || mode === 'taxi') && me && c !== me && d < BLAST_CAR_R) {
    hurt(BLAST_CAR_HURT * (1 - d / BLAST_CAR_R));
    say('The blast hits your car.', 3);
  }
  if (c.owned) say(`Your ${ITEMS[c.model].name} is burnt out. Use its key fob to tow and fix it (${fmt$(TOW_FEE)}).`, 6);
}
// how big the fireball is at age t (seconds), and how hot (1: white at the heart): the ball, then flames on the wreck
function blastFire(t) {
  if (t < 0.12) return [BLAST_R * (0.4 + 0.6 * t / 0.12), 1];
  if (t < 1.4) { const k = (t - 0.12) / 1.28; return [BLAST_R * (1 - 0.6 * k), 1 - 0.55 * k]; }
  const k = (t - 1.4) / BLAST_FIRE_T;
  return k < 1 ? [0.17 * (1 - k * 0.5), 0.9 * (1 - k * 0.6)] : [0, 0];
}
// into the scene: each fireball near enough to see, filled cell by cell and depth-tested, ragged and flickering
function drawBlasts() {
  for (let n = BLASTS.length - 1; n >= 0; n--) {
    const b = BLASTS[n], t = T - b.t, [R, heat] = blastFire(t);
    if (R <= 0) { BLASTS.splice(n, 1); continue; }
    const ball = t < 1.4, cz = ball ? b.z + t * 0.06 : b.top + R * 0.25; // (the ball lifts as it burns; then flames on the wreck)
    const vx = rel(b.x - px), vy = rel(b.y - py), depth = dx * vx + dy * vy;
    if (depth < 0.05 || depth > vis) continue;
    const sc = projX / depth, cc = cols / 2 + (-dy * vx + dx * vy) * sc, cr = hor - (cz - eye) * projY / depth;
    const rc = R * sc, rr = R * projY / depth * (ball ? 1 : 1.5); // (flames stand taller than they're wide)
    const c0 = Math.max(0, Math.floor(cc - rc * 1.4)), c1 = Math.min(cols - 1, Math.ceil(cc + rc * 1.4));
    const r0 = Math.max(0, Math.floor(cr - rr * 1.4)), r1 = Math.min(rows - 1, Math.ceil(cr + rr * 1.4));
    for (let r = r0; r <= r1; r++) for (let x = c0; x <= c1; x++) {
      const nx = (x + 0.5 - cc) / Math.max(0.5, rc), ny = (r + 0.5 - cr) / Math.max(0.5, rr);
      const up = ball ? 0 : Math.max(0, -ny) * 0.6; // (flames: thinner towards the tips)
      const dd = Math.hypot(nx * (1 + up), ny), edge = 1 + 0.45 * (noise(nx * 2.3 + b.t, ny * 2.3 + T * 3.5, 917) - 0.5);
      if (dd >= edge) continue;
      const i = r * cols + x, z = depth - R * Math.sqrt(Math.max(0, 1 - dd * dd));
      if (z >= ZB[i]) continue;
      const h = (1 - dd / edge) * heat * (0.75 + 0.5 * noise(nx * 4 + T * 6, ny * 4 - T * 9, 918));
      const base = h > 0.75 ? WHITE : h > 0.5 ? YEL : h > 0.25 ? ORANGE : RED;
      BG[i] = C(base, Math.min(15, 6 + h * 12)); set(i, h > 0.6 ? '#' : h > 0.35 ? '*' : h > 0.15 ? '+' : '.', C(h > 0.5 ? WHITE : YEL, 15));
      ZB[i] = z; FOGS[i] = FOGB[i] = 0; NOGLOW[i] = 0;
    }
  }
}
// your own car going up with you in it: how far the view jolts (rows), for render.js. No other blast moves the picture
function blastShake() {
  let s = 0;
  for (const b of BLASTS) if (b.inside) {
    const t = T - b.t, d = Math.hypot(rel(b.x - px), rel(b.y - py));
    if (t < 0.8 && d < 5) s += (1 - t / 0.8) * (1 - d / 5);
  }
  if (calmFx()) return 0;
  return s > 0 ? Math.round(Math.sin(T * 63) * Math.min(1, s) * rows * 0.035) : 0;
}
// over the picture (render.js): the flash, orange-white, brightest close to it
function blastOverlay() {
  if (mode === 'room') return;
  let f = 0;
  for (const b of BLASTS) {
    const t = T - b.t, d = Math.hypot(rel(b.x - px), rel(b.y - py));
    if (calmFx()) { if (t < 1 && d < 15) f = Math.max(f, Math.sin(Math.PI * t) * clamp(1.15 - d / 13, 0, 1) * 0.15); } // (a soft warm glow, not a flash)
    else if (t < 0.35 && d < 15) f = Math.max(f, (1 - t / 0.35) * clamp(1.15 - d / 13, 0, 1) * 0.7);
  }
  if (f > 0.01) { g.fillStyle = `rgba(255,200,130,${f})`; g.fillRect(0, 0, cv.width, cv.height); }
}
// at the wheel: the warning lights, and in the driver's seat the fire coming up over the bonnet
function damageDash() {
  const c = me;
  if (c) surfaceDash();
  if (c?.tyres && !c.wrecked) { // a flat (red, blinking), or worn bald (yellow): to the left of the damage light
    const flat = tyresFlat(c) > 0.3, worn = Math.max(...c.tyres.wear) > 0.75, cooked = Math.max(...c.tyres.heat) > 1.1;
    if (flat || worn || cooked) {
      const off = c.dmg >= DMG_DENTS ? (burning(c) ? 13 : 6) + 2 : 0, label = flat ? 'FLAT TYRE' : worn ? 'TYRES WORN' : 'TYRES HOT';
      dashText(rows - 2, cols - label.length - 3 - off, label, C(flat ? RED : YEL, flat ? (fract(T * 2) < 0.5 ? 15 : 7) : 13));
    }
  }
  if (!c || !c.dmg) return;
  const fire = burning(c), bad = c.dmg >= DMG_BAD, blink = fract(T * 2) < 0.5;
  const label = fire ? 'FIRE! GET OUT' : c.dmg >= DMG_SMOKE ? 'ENGINE' : 'DAMAGE';
  if (c.dmg >= DMG_DENTS) dashText(rows - 2, cols - label.length - 3, label, C(fire || bad ? RED : YEL, fire || bad ? (blink ? 15 : 7) : 13));
  if (fire && !chaseOn) for (let x = 0; x < cols; x++) { // flames over the hood, flickering
    const h = Math.floor((0.5 + 0.5 * Math.sin(x * 0.7 + T * 11)) * (1 + Math.sin(x * 0.23 - T * 3)) * 2), mid = Math.abs(x - cols / 2) < cols * 0.3;
    if (!mid) continue;
    const b0 = rows - dashRows() - 1; // (just above the bonnet)
    for (let r = b0; r > b0 - h; r--) { const i = r * cols + x; BG[i]=C(r===b0?ORANGE:YEL,r===b0?9+h:13);set(i,' ',0); FOGS[i] = FOGB[i] = 0; }
  }
}
// ---- what the wheels are on (vehicle-physics.js carSurface, DRIVING_PLAN.md #9): dust off gravel and sand when it's
// dry, turf off the grass, a warning on the dash on ice, oil or a puddle too fast; and on the ground, oil's dark stain
// with a sheen on it in the wet, and black ice's glassy patches (slickFloor, from city-render.js floorCell)
let surfFxT = 0, surfDash = '', surfDashT = 0;
function stepCarSurfaces(dt) {
  if (me?.surf && !me.flying && !me.wrecked) {
    const k = me.surf, sp = Math.abs(me.v || 0);
    const w = k.includes('ice') ? 'ICE' : k.includes('oil') ? 'OIL' : k.includes('puddle') && sp > AQUA.v0 ? 'AQUAPLANING' : '';
    if (w) { surfDash = w; surfDashT = 0.8; }
  }
  surfDashT -= dt;
  if ((surfFxT -= dt) > 0 || mode === 'room') return;
  surfFxT = 0.06;
  const dry = Math.max(wet, rain * 0.65) < 0.35;
  for (const c of cars) {
    const sp = Math.abs(c.v || 0);
    if (!c.flying && !c.wrecked && (c.burn || (c.slipR || 0) > 1.5 && sp > 0.5 && Math.max(...(c.tyres?.heat || [0])) > 0.7 || c.remote && c.sk === 1 && sp > 0.5)) tyreSmoke(c, sp); // (another player's: what their game says, net.js)
    if (!c.surf || sp < 0.35 || c.flying || c.wrecked || c.parked && !c.loose) continue;
    const x = c.ex ?? c.x, y = c.ey ?? c.y;
    if (Math.abs(rel(x - px)) > 10 || Math.abs(rel(y - py)) > 10) continue;
    const yaw = carYaw(c), hx = Math.cos(yaw), hy = Math.sin(yaw), [hl, hw] = vehicleDims(c), g0 = terrainHeight(x, y), k = Math.min(1, sp / 2);
    for (let i = 0; i < 4; i++) {
      const kind = c.surf[i], grit = dry && (kind === 'gravel' || kind === 'sand'), turf = kind === 'grass';
      if (!grit && !turf || Math.random() > (grit ? 0.55 : 0.35) * k) continue;
      const u = i < 2 ? hl * 0.62 : -hl * 0.62, v = i & 1 ? hw * 0.78 : -hw * 0.78, wx = x + hx * u - hy * v, wy = y + hy * u + hx * v;
      if (grit) haze.push({ at: '', kind: 'dust', s: 0.1, x: wx - hx * 0.02, y: wy - hy * 0.02, z: g0 + 0.006, r: 0.02, rMax: 0.05 + 0.06 * k,
        vx: -hx * sp * 0.15 + (Math.random() - 0.5) * 0.05, vy: -hy * sp * 0.15 + (Math.random() - 0.5) * 0.05, vz: 0.03, life: 1, fade: 1 / (kind === 'sand' ? 1.4 : 1.9), seed: Math.random() * 100 });
      else partAdd({ kind: 'debris', base: dry ? GREEN : WARM, x: wx, y: wy, z: g0 + 0.004, vx: -hx * sp * (0.2 + Math.random() * 0.2) + (Math.random() - 0.5) * 0.15,
        vy: -hy * sp * (0.2 + Math.random() * 0.2) + (Math.random() - 0.5) * 0.15, vz: 0.1 + Math.random() * 0.15 * k, age: 0, life: 0.8 + Math.random() * 0.8, ground: g0, seed: Math.random() });
    }
  }
}
// smoke off the back tyres (a burnout, or a hard slide on hot ones) and, burning out, rubber laid on the road under
// them (main.js tireMarks)
function tyreSmoke(c, sp) {
  const x = c.ex ?? c.x, y = c.ey ?? c.y;
  if (Math.abs(rel(x - px)) > 12 || Math.abs(rel(y - py)) > 12 || c.surf && carHardShare(c) < 0.5) return;
  const yaw = carYaw(c), hx = Math.cos(yaw), hy = Math.sin(yaw), [hl, hw] = vehicleDims(c), g0 = terrainHeight(x, y), u = -hl * 0.62;
  for (const e of [-1, 1]) {
    const wx = x + hx * u - hy * hw * 0.78 * e, wy = y + hy * u + hx * hw * 0.78 * e;
    if (Math.random() < (c.burn ? 0.8 : 0.45)) haze.push({ at: '', kind: 'tyre', s: 0.1, x: wx - hx * 0.03, y: wy - hy * 0.03, z: g0 + 0.01, r: 0.03, rMax: c.burn ? 0.22 : 0.14,
      vx: -hx * (0.15 + sp * 0.2) + (Math.random() - 0.5) * 0.1, vy: -hy * (0.15 + sp * 0.2) + (Math.random() - 0.5) * 0.1, vz: 0.06, life: 1, fade: 1 / (c.burn ? 2.6 : 1.8), seed: Math.random() * 100 });
    if (c.burn && Math.random() < 0.5) tireMarks.push({ x: worldCoord(wx + (Math.random() - 0.5) * 0.01), y: worldCoord(wy + (Math.random() - 0.5) * 0.01), c: hx, s: hy, hl: 0.012 + Math.random() * 0.01, t: T });
  }
  if (tireMarks.length > 256) tireMarks.splice(0, tireMarks.length - 256);
}
// the rev counter: ten cells lit from the left with the revs, green, then yellow, red near the redline (flashing on
// the limiter)
function tachoBar(r, c0, car) {
  if (hudCells() !== 1) return tachoBarOver(r, c0, car);
  const E = carEngine(car), n = 10, x = clamp((car.rpm || E.idle) / E.red, 0, 1), cut = car.cutT > T && fract(T * 8) < 0.5;
  if (r < 0 || r >= rows) return;
  for (let k = 0; k < n && c0 + k < cols; k++) {
    const i = r * cols + c0 + k, f = (k + 1) / n, on = f <= x + 0.05;
    set(i, ' ', 0); BG[i] = on ? C(f > 0.9 ? RED : f > 0.7 ? YEL : GREEN, cut ? 6 : 12) : C(GRAY, 2); FOGB[i] = FOGS[i] = 0;
  }
}
// the same when the grid's cells are too small to go by (Detail: Ultra, Extreme): blocks over the frame, beside dashText's
function tachoBarOver(r, c0, car) {
  const E = carEngine(car), n = 10, x = clamp((car.rpm || E.idle) / E.red, 0, 1), cut = car.cutT > T && fract(T * 8) < 0.5;
  for (let k = 0; k < n; k++) {
    const f = (k + 1) / n, on = f <= x + 0.05;
    hudReadouts.push({ r, c: c0 + k, s: '\u2588', col: on ? C(f > 0.9 ? RED : f > 0.7 ? YEL : GREEN, cut ? 6 : 12) : C(GRAY, 2), fs: readFS(), width: cw * hudCells(), rows, cols });
  }
}
// the dash: what's under you, a moment after you're off it (from damageDash, a row above its own)
function surfaceDash() {
  if (surfDashT <= 0 || !surfDash) return;
  const col = surfDash === 'ICE' ? CYAN : surfDash === 'OIL' ? MAG : BLUE;
  dashText(rows - 3, cols - surfDash.length - 3, surfDash, C(col, fract(T * 3) < 0.5 ? 15 : 9));
}
// a floor cell at (wx, wy), d away, the ground already painted (city-render.js floorCell): oil, black ice
const slickWeather = () => OIL.length > 0 || frosty();
function slickFloor(i, wx, wy, d) {
  if (OIL.length && d < 16) {
    const o = oilAt(wx, wy);
    if (o > 0) {
      BG[i] = hazeTint(BG[i], C(GRAY, 0.4), Math.min(0.85, o));
      if (wet > 0.1 && d < 5 && noise(wx * 30, wy * 30, 917) > 0.68) // (a film on the wet: the rainbow in it, faint)
        BG[i] = hazeTint(BG[i], C(noise(wx * 12, wy * 12, 918) > 0.5 ? MAG : CYAN, 3 + day * 3), 0.3 * Math.min(1, o));
      return;
    }
  }
  if (frosty() && d < 22 && blackIceAt(wx, wy)) { // glassy: darker than the road round it, and glinting near
    BG[i] = hazeTint(BG[i], C(CYAN, 2 + day * 4), 0.28);
    if (d < 6 && hash(Math.floor(wx * 80), Math.floor(wy * 80), 919) > 0.93) set(i, '.', C(WHITE, 10 + day * 4));
  }
}
// ---- the respray
function sprayPrompt() {
  if (mode !== 'drive' || !me || Math.abs(me.v) > 0.3 || !sprayShopAt(me.x, me.y)) return '';
  const dee = deePrompt(); if (dee) return dee; // (fence.js)
  const why = sprayRefusal(me);
  if (me.owned && why !== 'wreck' && why !== 'seen') return 'AUTO REPAIR   E: garage'; // (garage-ui.js)
  if (why === 'seen') return '"Not with the cops watching!"';
  if (why === 'wreck') return '';
  return `AUTO REPAIR   E: respray and repair (${fmt$(SPRAY_FEE)})${registrable(me) ? `   X: register it (${fmt$(registerFee(me))})` : ''}`; // (property.js registerCar)
}
// X at the door, in a car you stole: papers in your name, and it's yours to keep
function registerKey() {
  if (mode !== 'drive' || !me || Math.abs(me.v) > 0.3 || !sprayShopAt(me.x, me.y) || !registrable(me)) return false;
  if (sprayRefusal(me) === 'seen') return say('"Not with the cops watching!"', 3), true;
  const [ok, line] = registerCar(me);
  say(line, ok ? 6 : 3);
  return true;
}
function startRespray() {
  const why = sprayRefusal(me);
  if (why === 'seen') return say('"Not with the cops watching!"', 3);
  if (why === 'money') return say(`You can't afford a respray (${fmt$(SPRAY_FEE)}).`, 3);
  if (why) return;
  pay(SPRAY_FEE); me.v = 0;
  sleep = { t: 0, spray: true };
  say('You drive in.', 2);
}
function stepSpray(dt) { // (stepSleep hands it over: ten minutes in a fade)
  sleep.t += dt;
  fade = sleep.t < 1 ? sleep.t : sleep.t < 2 ? 1 : clamp(1 - (sleep.t - 2) / 1.2, 0, 1);
  if (sleep.t >= 1 && !sleep.done) { sleep.done = true; sleep.lost = applyRespray(me); if ((tod += 1 / 6) >= 24) { tod -= 24; dayNum++; } }
  if (sleep.t > 2 && !sleep.said) { sleep.said = true; say(`Resprayed and repaired.${sleep.lost ? ' Police lost track of it.' : ''}`, 5); }
  if (sleep.t > 3.2) { sleep = null; fade = 0; }
}

// ---- where it was hit (the rules: damage.js carWound). What came off lies in the road: a hubcap rolling away and
// falling flat, a wing mirror, a bumper (CAR_BITS, drawn with the particles). A holed radiator steams out of the
// grille; a hanging bumper drags sparks off the road behind it. In the driving seat you're told what went.
const CAR_BITS = []; // { kind: 'hubcap' | 'mirror' | 'bumper', x, y, z, vx, vy, vz, yaw, body, t, seed, down }
const CAR_BITS_MAX = 24, CAR_BIT_LIFE = 120;
const WOUND_SAY = {
  radiator: () => 'Radiator holed: less power.',
  wheel: e => `Wheel bent: pulls ${e.side > 0 ? 'right' : 'left'}.`,
  mirror: () => 'Mirror gone.',
  hang: () => 'Bumper dragging.',
  bumper: () => 'Bumper gone.',
  tyre: e => `${cap(TYRE_NAMES[tyreIndex(e.u > 0, e.v)])} tyre blown.`,
};
let woundSparkT = 0, woundScrapeT = 0, rimSlapT = 0;
function carBitOff(e) {
  const c = e.c, yaw = carYaw(c), hx = Math.cos(yaw), hy = Math.sin(yaw), [vx, vy] = carVelocity(c), g0 = terrainHeight(c.x, c.y);
  const x = worldCoord(c.x + hx * e.u - hy * e.v), y = worldCoord(c.y + hy * e.u + hx * e.v), out = e.side || 0;
  const bit = { kind: e.what, x, y, z: g0, ground: g0, vx: vx * 0.7, vy: vy * 0.7, vz: 0, yaw, body: c.body, t: T, seed: Math.random(), down: false };
  const kick = Math.min(1, (e.speed || 0) / 2), along = (Math.random() - 0.5) * 2; // (flung by the knock: off to the side, and some way along the car)
  if (e.what === 'hubcap') { // off the wheel and away on its edge, the way the knock sends the car (or out from the side, if it hardly moves it)
    const s = 0.25 + 0.6 * kick, cv = Math.hypot(vx, vy), [dx_, dy_] = cv > 0.15 ? [vx / cv, vy / cv] : [-hy * out, hx * out];
    bit.vx = vx + (dx_ + hx * along * 0.3) * s; bit.vy = vy + (dy_ + hy * along * 0.3) * s; bit.z = g0 + 0.03;
  }
  else if (e.what === 'mirror') { const s = 0.1 + 0.3 * kick; bit.z = g0 + 0.09; bit.vx = vx * 0.5 + (hx * along * 0.5 - hy * out) * s; bit.vy = vy * 0.5 + (hy * along * 0.5 + hx * out) * s; bit.vz = 0.15; }
  else { bit.kind = 'bumper'; bit.vx = vx * 0.6; bit.vy = vy * 0.6; bit.yaw = yaw + Math.PI / 2 + (Math.random() - 0.5) * 0.6; bit.half = carFootprint(c)[1] * 0.9; }
  CAR_BITS.push(bit);
  while (CAR_BITS.length > CAR_BITS_MAX) CAR_BITS.shift();
}
function stepCarWounds(dt) {
  stepWounds(dt);
  const told = [];
  for (const e of WOUND_EVENTS.splice(0)) {
    if (!cars.includes(e.c)) continue;
    if (e.what === 'hubcap' || e.what === 'mirror' || e.what === 'bumper') carBitOff(e);
    if (e.what === 'land') { // down from a jump: the thump, and from the driving seat how long and how far
      if (actx) { const p = worldClip('crash', 0.3, e.c.x, e.c.y, terrainHeight(e.c.x, e.c.y), 20, 4); if (p.gain > 0.001) { tone(actx.currentTime + p.delay, 48, 0.25, Math.min(0.5, e.speed * 0.6) * p.gain, 'sine', p.pan); if (e.speed > AIR.hard) burst(actx.currentTime + p.delay, 0.2, [filt('lowpass', 900)], 0.3 * p.gain, p.pan); } }
      const air = T - (e.c.airT ?? T), far = Math.hypot(rel(e.c.x - (e.c.airX ?? e.c.x)), rel(e.c.y - (e.c.airY ?? e.c.y))) * 10;
      if (e.c === me && (mode === 'drive' || mode === 'taxi') && air > 0.35 && !burning(me)) told.push(`Airborne ${air.toFixed(1)} s, ${Math.round(far)} m.${e.speed > AIR.hard ? ' Hard landing.' : ''}`);
    }
    if (e.what === 'tyre' && actx) { // the bang of it going (heard from wherever it is)
      const p = worldClip('crash', 0.4, e.c.x, e.c.y, terrainHeight(e.c.x, e.c.y) + 0.03, 20, 4);
      if (p.gain > 0.001) { const at = actx.currentTime + p.delay; burst(at, 0.07, [filt('highpass', 700)], 0.5 * p.gain, p.pan); burst(at + 0.05, 0.6, [filt('bandpass', 2500)], 0.08 * p.gain, p.pan); } // (the pop, and the air rushing out)
    }
    if (e.c === me && (mode === 'drive' || mode === 'taxi') && WOUND_SAY[e.what] && !burning(me)) told.push(WOUND_SAY[e.what](e));
  }
  if (told.length) say(told.join(' '), 3 + told.length);
  for (let k = CAR_BITS.length - 1; k >= 0; k--) { // rolling, falling, sliding to a stop
    const b = CAR_BITS[k], sp = Math.hypot(b.vx, b.vy);
    if (T - b.t > CAR_BIT_LIFE) { CAR_BITS.splice(k, 1); continue; }
    if (b.z > b.ground) { b.vz -= 0.98 * dt; b.z = Math.max(b.ground, b.z + b.vz * dt); }
    if (sp < 1e-3) { b.vx = b.vy = 0; if (b.kind === 'hubcap') b.down = true; continue; }
    const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
    if (ballBlocked(nx, ny, 0.02)) { b.vx *= -0.4; b.vy *= -0.4; if (b.kind === 'hubcap' && sp < 0.6) b.down = true; continue; } // (off a kerb post, a wall: back a little)
    b.x = worldCoord(nx); b.y = worldCoord(ny);
    const drag = b.kind === 'hubcap' && !b.down ? 0.25 : b.kind === 'bumper' ? 2.4 : 1.6; // (a hubcap rolls a long way; a bumper scrapes to a stop)
    const k1 = Math.max(0, sp - drag * dt) / sp; b.vx *= k1; b.vy *= k1;
    if (b.kind === 'hubcap' && !b.down) { const turn = (b.seed - 0.5) * 0.9 * dt; const cs = Math.cos(turn), sn = Math.sin(turn); [b.vx, b.vy] = [b.vx * cs - b.vy * sn, b.vx * sn + b.vy * cs]; if (sp < 0.08) b.down = true; } // (curving off as it slows, then over it goes)
  }
  const spark = (woundSparkT -= dt) <= 0;
  if (spark) woundSparkT = 0.04;
  // on the rim: sparks off the road from that wheel, and the slap of the rubber from the driving seat
  for (const c of cars) {
    const t = c.tyres, sp = Math.abs(c.v || 0);
    if (!t || sp < 0.4 || c.wrecked || !(tyresFlat(c) > 0.8) || !spark) continue;
    if (Math.hypot(rel(c.x - px), rel(c.y - py)) > 10) continue;
    const yaw = carYaw(c), hx = Math.cos(yaw), hy = Math.sin(yaw), [hl, hw] = carFootprint(c), [vx, vy] = carVelocity(c), g0 = terrainHeight(c.x, c.y);
    for (let i = 0; i < 4; i++) {
      if (t.flat[i] < 0.8 || Math.random() > 0.3 + sp * 0.25) continue;
      const u = (i < 2 ? 1 : -1) * hl * 0.62, v = (i & 1 ? 1 : -1) * hw * 0.95, x = c.x + hx * u - hy * v, y = c.y + hy * u + hx * v;
      partAdd({ kind: 'spark', x, y, z: g0 + 0.004, vx: -vx * 0.35 + (Math.random() - 0.5) * 0.25, vy: -vy * 0.35 + (Math.random() - 0.5) * 0.25, vz: 0.04 + Math.random() * 0.12, age: 0, life: 0.15 + Math.random() * 0.2, seed: Math.random() });
    }
  }
  if (me && (mode === 'drive' || mode === 'taxi') && actx && tyresFlat(me) > 0.5 && Math.abs(me.v) > 0.1 && (rimSlapT -= dt) <= 0) {
    rimSlapT = 0.5 / (1 + Math.abs(me.v) * 4); // (once a turn of the wheel, near enough)
    tone(actx.currentTime, 55 + Math.random() * 15, 0.05, 0.05 * Math.min(1, Math.abs(me.v)), 'square');
  }
  // a bumper dragging: sparks off the road behind it, and a scrape you can hear from the driving seat
  for (const c of cars) {
    const W = c.wounds, sp = Math.abs(c.v || 0);
    if (!W?.hang || sp < 0.25 || c.wrecked || !spark) continue;
    if (Math.hypot(rel(c.x - px), rel(c.y - py)) > 10) continue;
    const yaw = carYaw(c), hx = Math.cos(yaw), hy = Math.sin(yaw), [hl, hw] = carFootprint(c), end = W.hang & 1 ? hl : -hl, g0 = terrainHeight(c.x, c.y);
    const [vx, vy] = carVelocity(c), n = 1 + (sp > 1 ? 2 : 0);
    for (let k = 0; k < n; k++) {
      const v = (Math.random() - 0.5) * hw * 1.6, x = c.x + hx * end - hy * v, y = c.y + hy * end + hx * v;
      partAdd({ kind: 'spark', x, y, z: g0 + 0.004, vx: -vx * 0.3 + (Math.random() - 0.5) * 0.3, vy: -vy * 0.3 + (Math.random() - 0.5) * 0.3, vz: 0.05 + Math.random() * 0.15, age: 0, life: 0.2 + Math.random() * 0.25, seed: Math.random() });
    }
    if (c === me && actx && (woundScrapeT -= 0.04) <= 0) { woundScrapeT = 0.12; tone(actx.currentTime, 110 + Math.random() * 50, 0.1, 0.018 * Math.min(1, sp / 2), 'sawtooth'); }
  }
}
// steam out of a holed radiator's grille (from stepCarDamage's smoke, ten times a second): a wisp on the move, a cloud
// when it stands
function radiatorSteam(c) {
  const [hl, , top] = vehicleDims(c), yaw = carYaw(c), ax = Math.cos(yaw), ay = Math.sin(yaw), still = Math.abs(c.v || 0) < 0.3;
  if (!still && Math.random() < 0.5) return;
  const g0 = terrainHeight(c.x, c.y);
  haze.push({ at: '', kind: 'steam', s: 0.1, x: c.x + ax * (hl + 0.01) + (Math.random() - 0.5) * 0.04, y: c.y + ay * (hl + 0.01) + (Math.random() - 0.5) * 0.04, z: g0 + Math.min(top * 0.6, 0.08),
    r: 0.03, rMax: still ? 0.16 : 0.1, ...smokeDrift(c), vz: 0.1, life: 1, fade: 1 / 2.2, seed: Math.random() * 100 });
}
// into the scene with the particles (particles.js drawParticles): each bit a speck or a few
function drawCarBits() {
  const lit = Math.max(0.35, amb);
  for (const s of SPIKES) { // a police spike strip: a row of steel teeth across the road, glinting
    const d = Math.hypot(rel(s.x - px), rel(s.y - py));
    if (d > 12) continue;
    const n = clamp(Math.round(2 * s.half * projX / Math.max(0.05, d)), 3, 60), g = terrainHeight(s.x, s.y);
    for (let k = 0; k <= n; k++) {
      const q = (k / n * 2 - 1) * s.half, glint = hash(k, Math.floor(T * 3), 3401) > 0.85;
      speck(s.x + s.ax * q, s.y + s.ay * q, g + 0.004, k & 1 ? '^' : '.', C(glint ? WHITE : GRAY, glint ? 12 : 3 + 6 * lit), 0.97);
    }
  }
  for (const b of CAR_BITS) {
    if (Math.abs(rel(b.x - px)) > 8 || Math.abs(rel(b.y - py)) > 8) continue;
    if (b.kind === 'hubcap') {
      if (b.down) speck(b.x, b.y, b.ground + 0.003, '-', C(GRAY, 3 + 6 * lit), 0.97);
      else speck(b.x, b.y, b.ground + 0.03, 'oO0O'[Math.floor((T - b.t) * 10 + b.seed * 4) & 3], C(GRAY, 4 + 8 * lit));
    } else if (b.kind === 'mirror') speck(b.x, b.y, b.z + 0.006, b.z > b.ground ? '\'' : ']', C(b.body ?? GRAY, 3 + 7 * lit), 0.97);
    else { // a bumper: a bent bar lying across the road, a speck a cell along it (its end kinked up)
      const n = clamp(Math.round(2 * b.half * projX / Math.max(0.05, Math.hypot(rel(b.x - px), rel(b.y - py)))), 2, 40);
      for (let k = 0; k <= n; k++) {
        const s = (k / n * 2 - 1) * b.half, x = b.x + Math.cos(b.yaw) * s, y = b.y + Math.sin(b.yaw) * s, kink = k === n;
        speck(x, y, b.ground + 0.006 + (kink ? 0.006 : 0), kink ? '/' : '=', C(b.body ?? GRAY, 3 + 6 * lit), 0.97);
      }
    }
  }
}
