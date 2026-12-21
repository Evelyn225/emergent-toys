// ===== the speed cameras on screen (speed-cameras.js): a yellow box with its lens on a grey pole at the kerb, the
// lens going white when it fires; the flash over the whole view (soft with Reduce flashing on), and the shutter's click.
const SPEEDCAM_ART = ['###', '#o#', ' | ', ' | ', ' | ', ' | ']; // (drawn solid: the box, its lens, the pole)
function drawSpeedCams() {
  if (mode === 'room' || !worldReady) return;
  const lit = camFlash && T - camFlash.t < 0.25 ? camFlash.cam : null;
  for (const c of speedCams()) {
    const [vx, vy] = R(c.post[0], c.post[1]);
    if (Math.hypot(vx, vy) > vis || !inView(vx, vy, 0.3)) continue;
    drawArt(vx, vy, 0, 0.07, 0.38, SPEEDCAM_ART, ch => ch === '|' ? C(GRAY, 6) : ch === 'o' ? (c === lit ? C(WHITE, 15) : C(GRAY, 1)) : C(YEL, 10), true);
  }
  for (const z of avgCams()) for (const gt of z.gates) for (const [x, y] of gt.posts) { // (an average-speed check: a camera each side of the road, each end)
    const [vx, vy] = R(x, y);
    if (Math.hypot(vx, vy) > vis || !inView(vx, vy, 0.3)) continue;
    drawArt(vx, vy, 0, 0.07, 0.38, SPEEDCAM_ART, ch => ch === '|' ? C(GRAY, 6) : ch === 'o' ? (gt === lit ? C(WHITE, 15) : C(GRAY, 1)) : C(YEL, 10), true);
  }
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
