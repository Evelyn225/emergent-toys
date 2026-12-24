// ===== the speed cameras on screen (speed-cameras.js): a yellow box on a grey pole at the kerb, fixed along the street
// with a window at each end (it watches both ways): the lens, and the lamp beside it that goes white when it fires. Then
// the flash over the whole view (soft with Reduce flashing on), and the shutter's click.
const SPEEDCAM_BOX = { hl: 0.045, hw: 0.032, z0: 0.29, z1: 0.38 };
function drawSpeedCam(x, y, ax, ay, lit) { // (ax, ay): the way the street runs
  const [vx, vy] = R(x, y), d = Math.hypot(vx, vy), B = SPEEDCAM_BOX;
  if (d > vis || !inView(vx, vy, 0.3)) return;
  postRod(vx, vy, 0, vx, vy, B.z0, 0.009);
  if (d > 7 * lodScale()) { drawRod(vx, vy, B.z0, vx, vy, B.z1, 0.035, (i, t, L) => { BG[i] = lit ? C(WHITE, 15) : C(YEL, 3 + L * .6); return set(i, ' ', 0), true; }); return; } // (far off: a yellow block)
  drawBox(boxAt(vx, vy, ax, ay, 0.025, 0.025, 0, 0.012), (i, t, L) => { BG[i] = C(GRAY, (1 + L * .2) * shadeFace(HIT.face)); return set(i, ' ', 0), true; }); // the plate it's bolted down by
  drawBox(boxAt(vx, vy, ax, ay, B.hl, B.hw, B.z0, B.z1), (i, t, L) => {
    const f = HIT.face, v = HIT.v, h = HIT.w - B.z0, put = c => (BG[i] = c, set(i, ' ', 0), true), body = (3 + L * .6) * shadeFace(f);
    if (f > 2) return put(f < 5 && h > .012 && h < .03 ? C(GRAY, .6 + L * .06) : C(YEL, body)); // a black band down each side
    if (Math.abs(v) > .025 || h < .018 || h > .078) return put(C(YEL, body));
    if (Math.hypot(v + .009, h - .048) < .0125) return put(Math.hypot(v + .012, h - .052) < .004 ? C(CYAN, 7) : C(BLUE, 1.4)); // the lens, a glint in it
    if (v > .008 && v < .021 && h > .03 && h < .066) return put(lit ? C(WHITE, 15) : C(WHITE, 2.4 + L * .25)); // the lamp
    return put(C(GRAY, .5));
  });
}
function drawSpeedCams() {
  if (mode === 'room' || !worldReady) return;
  const lit = camFlash && T - camFlash.t < 0.25 ? camFlash.cam : null;
  for (const c of speedCams()) drawSpeedCam(c.post[0], c.post[1], c.ax, c.ay, c === lit);
  for (const z of avgCams()) for (const gt of z.gates) for (const [x, y] of gt.posts) drawSpeedCam(x, y, z.ax, z.ay, gt === lit); // (an average-speed check: a camera each side of the road, each end)
}
let camFlashSeen = -1;
// over the frame, after it's painted (hud.js): the flash, and its click the frame it fires
function drawSpeedCamFlash() {
  const avg = mode === 'drive' && me ? avgRunSpeed(me) : null;
  if (avg != null) { // in an average-speed check: your average so far, red over the limit
    const kmh = camKmh(avg), txt = `AVERAGE SPEED CHECK   ${kmh} km/h`, font = Math.round(FS * 1.05) + 'px monospace';
    g.save(); g.font = font; const w = g.measureText(txt).width, x = cv.width / 2 - w / 2, y = Math.max(cv.height * 0.08, hudBottom + 4, navCompassBottom + 4);
    g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(x - 8, y - 3, w + 16, FS * 1.05 + 6);
    g.fillStyle = avg > SPEEDCAM.limit + SPEEDCAM.grace ? '#f66' : '#fd4'; g.textBaseline = 'top'; g.fillText(txt, x, y); g.restore();
  }
  if (!camFlash) return;
  const age = T - camFlash.t;
  if (camFlash.t !== camFlashSeen) {
    camFlashSeen = camFlash.t;
    if (typeof actx !== 'undefined' && actx) { const at = actx.currentTime; tone(at, 2600, 0.03, 0.05, 'square'); tone(at + 0.035, 1500, 0.05, 0.04, 'square'); }
  }
  if (age > 0.3 || age < 0) return;
  const peak = settings.calmFx ? 0.12 : 0.55;
  g.save(); g.globalAlpha = peak * (1 - age / 0.3); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.restore();
}
