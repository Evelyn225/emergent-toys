// ===== the controller rumbling at the wheel (DRIVING_PLAN.md #13). A gamepad's two motors: the small fast one (weak)
// buzzes with the tyres sliding (from just before they squeal: the same slip car-audio.js hears), a burnout, rough
// ground under the wheels (gravel, grass, sand, faster the quicker you go) and the rev limiter; the big slow one
// (strong) thumps for a kerb, a pothole or a landing (the body's heave speed jumping, as the camera shake reads it:
// car-camera.js) and for a crash, by how hard it was. One effect is renewed every few frames, a little longer than
// the gap, so it runs on without a break; it stops when you're out of the car. Through controller-core.js's
// controllerPlay: only with a controller in use and Controller vibration on (the pause menu), never paused.
const RUMBLE = {
  every: .06, hold: 120, // a new effect every 60 ms, each 120 ms long
  slipFrom: .8, slipFull: 1.8, slip: .55, burn: .6, // the tyres: from just under the squeal's slip to sliding
  rough: .22, roughV: 2, // rough ground: this much buzz at 72 km/h and up
  limiter: .25, // the limiter cutting in
  kerbK: 5, kerbDead: .03, hitK: .5, decay: 9, // thumps: per heave speed jump, per unit of crash speed; how fast they die
  floor: .02, // under this both motors count as still
};
const ROUGH = new Set(['gravel', 'grass', 'sand']);
const carRumble = { thump: 0, hv: null, t: 0, on: false, at: [0, 0] };
// a crash (car-camera.js's carCamKick passes them on): the harder, the bigger the thump
function carRumbleKick(hit) { carRumble.thump = Math.min(1, carRumble.thump + hit * RUMBLE.hitK); }
// what the motors want this frame: [weak, strong], each 0..1
function carRumbleTarget(c) {
  const sp = Math.abs(c.v || 0), slip = c.burn ? 2 : Math.max(c.slipF || 0, c.slipR || 0);
  const slide = clamp((slip - RUMBLE.slipFrom) / (RUMBLE.slipFull - RUMBLE.slipFrom), 0, 1) * clamp((sp + (c.burn ? 1 : 0)) / .4, 0, 1);
  const rough = c.surf ? c.surf.filter(k => ROUGH.has(k)).length / 4 : 0;
  let weak = c.flying ? 0 : Math.max(slide * (c.burn ? RUMBLE.burn : RUMBLE.slip), rough * RUMBLE.rough * Math.min(1, sp / RUMBLE.roughV));
  if ((c.cutT ?? -1) > T) weak = Math.max(weak, RUMBLE.limiter);
  return [Math.min(1, weak), Math.min(1, carRumble.thump)];
}
function stepCarRumble(dt) {
  const c = me, driving = !!c && mode === 'drive' && !freecam;
  if (!driving) {
    carRumble.thump = 0; carRumble.hv = null; carRumble.at = [0, 0];
    if (carRumble.on) { carRumble.on = false; if (typeof controllerStopRumble === 'function') controllerStopRumble(); }
    return;
  }
  const s = c.susp, hv = s && T - s.t < 0.2 ? s.hv : 0;
  if (carRumble.hv !== null) carRumble.thump = Math.min(1, carRumble.thump + Math.max(0, Math.abs(hv - carRumble.hv) - RUMBLE.kerbDead) * RUMBLE.kerbK);
  carRumble.hv = hv;
  const [weak, strong] = carRumble.at = carRumbleTarget(c);
  carRumble.thump *= Math.exp(-RUMBLE.decay * dt);
  if ((carRumble.t -= dt) > 0) return;
  carRumble.t = RUMBLE.every;
  const still = weak < RUMBLE.floor && strong < RUMBLE.floor;
  if (still) { if (carRumble.on) { carRumble.on = false; controllerStopRumble(); } return; }
  carRumble.on = true; controllerPlay(weak, strong, RUMBLE.hold);
}
