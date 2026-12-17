// ===== car damage you can see and feel (the rules are in damage.js): smoke out of the bonnet, grey and then black;
// the bang when a burning car goes up (it hurts whoever's in it or near it, and throws you clear); the driver of a
// burning car in the traffic getting out and away; the dashboard's warning lights; and the respray at an AUTO REPAIR.
let carSmokeT = 0;
function stepCarDamage(dt) {
  for (const c of stepCarFires(dt)) carBang(c);
  for (const c of cars) if (c.bail && !c.ejected) { c.ejected = true; ejectDriver(c); if (c === me && mode === 'taxi') say('Your driver bails out and runs. E: get out, now!', 4); } // (the driver, out and running; no fare after that)
  if (me && burning(me) && !me.warnedFire) { me.warnedFire = true; say('Flames out of the hood. Get out, now!', 4); }
  if (me && !burning(me)) me.warnedFire = false;
  if ((carSmokeT -= dt) > 0) return;
  carSmokeT = 0.1;
  for (const c of cars) { // smoke from the ones that are smoking, near enough to see
    const smoking = c.dmg >= DMG_SMOKE || c.wrecked && T - (c.boomT || 0) < 30;
    if (!smoking || Math.hypot(rel(c.x - px), rel(c.y - py)) > 14) continue;
    const [hl, , top] = VEHICLES[c.kind], ax = Math.cos(carYaw(c)), ay = Math.sin(carYaw(c)), at = c.wrecked ? 0 : hl * 0.6, black = c.dmg >= DMG_BAD || c.wrecked || burning(c);
    haze.push({ at: '', kind: black ? 'soot' : 'engine', s: 0.1, x: c.x + ax * at + (Math.random() - 0.5) * 0.04, y: c.y + ay * at + (Math.random() - 0.5) * 0.04, z: top,
      r: 0.045, rMax: black ? 0.22 : 0.2, vx: 0, vy: 0, vz: black ? 0.16 : 0.12, life: 1, fade: black ? 1 / 3 : 1 / 3, seed: Math.random() * 100 });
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
  const g0 = terrainHeight(c.x, c.y), top = g0 + (VEHICLES[c.kind]?.[2] || 0.15);
  BLASTS.push({ x: c.x, y: c.y, z: g0 + 0.12, top, t: T });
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
    const p = worldClip('crash', 1, c.x, c.y, g0 + 0.05, 60, 12);
    if (p.gain > 0.001) {
      const at = actx.currentTime + p.delay, lp = Math.min(p.cutoff || 8000, 9000);
      burst(at, 0.35, [filt('lowpass', lp)], 0.55 * p.gain, p.pan); // the crack
      burst(at, 2.6, [filt('lowpass', Math.min(lp, 380))], 0.9 * p.gain, p.pan); // the roar rolling off
      tone(at, 46, 1.6, 0.35 * p.gain, 'sine', p.pan); // the thump in your chest
      tone(at, 40, 0.9, 0.12 * p.gain, 'sawtooth', p.pan);
    }
  }
  if (c === me && (mode === 'drive' || mode === 'taxi')) { leaveCar(); hurt(45); return say('It goes up with you half out of the door. You hit the tarmac, singed.', 5); }
  if (onFootMode() && mode !== 'room' && d < BLAST_HURT_R) {
    const dead = hurt(BLAST_HURT * (1 - d / BLAST_HURT_R));
    if (!dead) say(d < 0.5 ? 'The blast throws you off your feet. Your ears are ringing.' : 'The blast knocks you flat.', 3);
  } else if ((mode === 'drive' || mode === 'taxi') && me && c !== me && d < BLAST_CAR_R) {
    hurt(BLAST_CAR_HURT * (1 - d / BLAST_CAR_R));
    say('The blast rocks the car. Glass everywhere.', 3);
  }
  if (c.owned) say(`Your ${ITEMS[c.model].name} is a burnt-out shell. The garage will tow it and fix it up (the key fob, ${fmt$(TOW_FEE)}).`, 6);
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
// near enough to feel it: how far the view jolts (rows), for render.js
function blastShake() {
  let s = 0;
  for (const b of BLASTS) {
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
  if (!c || !c.dmg) return;
  const fire = burning(c), bad = c.dmg >= DMG_BAD, blink = fract(T * 2) < 0.5;
  const label = fire ? 'FIRE! GET OUT' : c.dmg >= DMG_SMOKE ? 'ENGINE' : 'DAMAGE';
  if (c.dmg >= DMG_DENTS) dashText(rows - 2, cols - label.length - 3, label, C(fire || bad ? RED : YEL, fire || bad ? (blink ? 15 : 7) : 13));
  if (fire && !chaseOn) for (let x = 0; x < cols; x++) { // flames over the hood, flickering
    const h = Math.floor((0.5 + 0.5 * Math.sin(x * 0.7 + T * 11)) * (1 + Math.sin(x * 0.23 - T * 3)) * 2), mid = Math.abs(x - cols / 2) < cols * 0.3;
    if (!mid) continue;
    const b0 = rows - DASH_ROWS - 1; // (just above the bonnet)
    for (let r = b0; r > b0 - h; r--) { const i = r * cols + x; BG[i]=C(r===b0?ORANGE:YEL,r===b0?9+h:13);set(i,' ',0); FOGS[i] = FOGB[i] = 0; }
  }
}
// ---- the respray
function sprayPrompt() {
  if (mode !== 'drive' || !me || Math.abs(me.v) > 0.3 || !sprayShopAt(me.x, me.y)) return '';
  const why = sprayRefusal(me);
  return why === 'seen' ? '"Not with the cops watching!" The shutter stays down.' : why === 'wreck' ? '' : `AUTO REPAIR   E: respray and fix it up (${fmt$(SPRAY_FEE)})`;
}
function startRespray() {
  const why = sprayRefusal(me);
  if (why === 'seen') return say('"Not with the cops watching!" The shutter stays down.', 3);
  if (why === 'money') return say(`"A respray's ${fmt$(SPRAY_FEE)}." You can't cover it.`, 3);
  if (why) return;
  pay(SPRAY_FEE); me.v = 0;
  sleep = { t: 0, spray: true };
  say('The shutter rolls up and you drive in.', 2);
}
function stepSpray(dt) { // (stepSleep hands it over: ten minutes in a fade)
  sleep.t += dt;
  fade = sleep.t < 1 ? sleep.t : sleep.t < 2 ? 1 : clamp(1 - (sleep.t - 2) / 1.2, 0, 1);
  if (sleep.t >= 1 && !sleep.done) { sleep.done = true; sleep.lost = applyRespray(me); if ((tod += 1 / 6) >= 24) { tod -= 24; dayNum++; } }
  if (sleep.t > 2 && !sleep.said) { sleep.said = true; say(`Ten minutes later the shutter rolls up: new paint, the dents knocked out.${sleep.lost ? ' Nobody\'s looking for this car now.' : ''}`, 5); }
  if (sleep.t > 3.2) { sleep = null; fade = 0; }
}
