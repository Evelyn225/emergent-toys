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
}
let camFlashSeen = -1;
// over the frame, after it's painted (hud.js): the flash, and its click the frame it fires
function drawSpeedCamFlash() {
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
