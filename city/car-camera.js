// ===== the camera at the wheel (DRIVING_PLAN.md #11). Three views, V going round them at the wheel: behind the car
// (the chase cam), the driver's seat, and down on the front bumper (in the back of a cab, V still only swaps the first
// two). Whichever it is, the view widens as the car gets going, and kerbs, landings and crashes shake it. Behind the
// car the camera hangs back as it pulls away and closes up under braking, and in a turn it's thrown out wide and turns
// to look back in at the car, so the view swings into the bend. (main.js renderCameraView and chaseCam put this on the
// picture; render.js puts the bumper's eye down low; hud.js leaves the bonnet off it.)
const CARCAM = {
  fovFrom: .6, fovTo: 4.2, fov: { chase: 14, cabin: 9, bumper: 16 }, fovRate: 2.5, // degrees wider flat out (from 22 km/h, all of it at 150)
  lagK: .035, lagMin: -.12, lagMax: .16, lagRate: 4, // the chase cam's distance (cells) per unit of acceleration
  swingK: .08, swingMax: .12, swingRate: 3, aim: .45, // thrown out sideways per unit of cornering; it aims this far ahead of the car
  kerbK: 2.4, kerbDead: .03, hitK: .4, decay: 5, // shake: from the body's heave speed jumping (kerbs, landings); from a crash's closing speed
  pitch: .03, yaw: .012, // a full shake: this much of the screen's height up and down, this many radians side to side
  bumperEye: .05, bumperAt: .96, // the bumper cam: half a metre up, at the very front
};
const carCam = { fov: 0, lag: 0, swing: 0, shake: 0, tip: 0, hv: null, jit: 0, pin: 0 };
// the chase cam's way past what stands behind the car: a wall pulls it in (main.js chaseCam), and so do the lamp
// posts, traffic lights, tree trunks and the el's pillars (each [radius, cells]), so it never sits inside one or has
// one filling the picture. It comes in quickly and goes back out slowly (carCam.pin: how far it's pulled in), never
// nearer than `skin` to a post's surface.
const CAMPOST = { pad: .07, skin: .015, inRate: 14, outRate: 2.2, lamp: .028, light: .03, tree: .025, pillar: .05 };
function chasePostBack(cx, cy, bx, by, reach) {
  let soft = reach, hard = reach;
  const look = (list, r) => { for (const o of list) {
    const dx = rel(o.x - cx), dy = rel(o.y - cy), t = -(dx * bx + dy * by), d = Math.abs(dy * bx - dx * by);
    for (const [R, k] of [[r + CAMPOST.pad, 0], [r + CAMPOST.skin, 1]]) {
      if (t <= 0 || d >= R || t - Math.sqrt(R * R - d * d) > reach) continue; // (beside the line, or past the camera)
      const at = Math.max(0, t - Math.sqrt(R * R - d * d));
      if (k) hard = Math.min(hard, at); else soft = Math.min(soft, at);
    }
  } };
  const gx = Math.floor(cx / 8), gy = Math.floor(cy / 8);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const b = bi(gx + i, gy + j);
    look(lampsB[b], CAMPOST.lamp); look(lightsB[b], CAMPOST.light); look(treesB[b], CAMPOST.tree); look(elPillarsB[b], CAMPOST.pillar);
  }
  return [soft, hard];
}
const carViewOn = () => !!me && (mode === 'drive' || mode === 'taxi') && !freecam;
const bumperCamOn = () => !!me && mode === 'drive' && !third && bumper && !freecam;
const carView = () => third ? 'chase' : bumperCamOn() ? 'bumper' : 'cabin';
// looking about at the wheel. From behind the car the camera goes right round it, as far as you like; in the driver's
// seat and on the bumper it's your neck. A moment after you stop, it swings back to the road the short way round;
// stopped, behind the car, it stays where you put it until you pull away
const DRIVE_LOOK = { neck: 1.8, hold: 1.2, back: 2.5, still: .08 };
const driveLook = v => third ? mod(v + Math.PI, Math.PI * 2) - Math.PI : clamp(v, -DRIVE_LOOK.neck, DRIVE_LOOK.neck);
function stepDriveLook(dt) {
  look = driveLook(look); // (V from behind the car to the seat, looking back)
  if (third && me && Math.abs(me.v || 0) < DRIVE_LOOK.still && !K.KeyW && !K.KeyS && !K.ArrowUp && !K.ArrowDown) return;
  if (T - lookT <= DRIVE_LOOK.hold) return;
  const k = 1 - Math.min(1, dt * DRIVE_LOOK.back); look *= k;
  if (!third && !bumper) pitch *= k; // (in the seat, up and down too: the dashboard moves with your head, car-cabin.js)
}
// V at the wheel: behind it, the driver's seat, the bumper, round again
function cycleCarView() {
  if (mode !== 'drive') { third = !third; return; }
  if (third) { third = false; bumper = false; }
  else if (!bumper) bumper = true;
  else { bumper = false; third = true; }
}
function stepCarCam(dt) {
  if (!carViewOn()) { carCam.fov = carCam.lag = carCam.swing = carCam.shake = carCam.jit = carCam.pin = 0; carCam.hv = null; return; }
  const c = me, ease = r => 1 - Math.exp(-r * dt);
  const f = clamp((Math.abs(c.v || 0) - CARCAM.fovFrom) / (CARCAM.fovTo - CARCAM.fovFrom), 0, 1);
  carCam.fov += (f * f * (3 - 2 * f) * CARCAM.fov[carView()] * Math.PI / 180 - carCam.fov) * ease(CARCAM.fovRate);
  carCam.lag += (clamp((c.accA || 0) * CARCAM.lagK, CARCAM.lagMin, CARCAM.lagMax) - carCam.lag) * ease(CARCAM.lagRate);
  carCam.swing += (calmFx() ? -carCam.swing : clamp(-(c.latA || 0) * CARCAM.swingK, -CARCAM.swingMax, CARCAM.swingMax) - carCam.swing) * ease(CARCAM.swingRate);
  // a kerb, a pothole, a landing: the body's heave speed changing all at once (suspensionStep)
  const s = c.susp, hv = s && T - s.t < 0.2 ? s.hv : 0;
  if (carCam.hv !== null) carCam.shake += Math.max(0, Math.abs(hv - carCam.hv) - CARCAM.kerbDead) * CARCAM.kerbK;
  carCam.hv = hv;
  carCam.shake = Math.min(1, carCam.shake) * Math.exp(-CARCAM.decay * dt);
}
// a crash (main.js, traffic.js, through carImpulse): the harder it was, the harder it shakes
function carCamKick(c, hit) {
  if (c && c === me && hit > 0) { carCam.shake = Math.min(1, carCam.shake + hit * CARCAM.hitK); carRumbleKick(hit); } // (and the controller: car-rumble.js)
}
// the shake this frame: [pitch (screen heights), yaw (radians)]; none with calm effects on (the pause menu)
function carCamShake() {
  const s = carCam.shake;
  if (s < 1e-3 || calmFx()) return [0, 0];
  return [(Math.sin(T * 61) + 0.6 * Math.sin(T * 97 + 1)) / 1.6 * s * CARCAM.pitch, (Math.sin(T * 53 + 2) + 0.5 * Math.sin(T * 89)) / 1.5 * s * CARCAM.yaw];
}
// the bumper cam's spot: the middle of the front bumper
function bumperCamSpot(c, yaw) {
  const [hl] = carFootprint(c);
  return [worldCoord(c.x + Math.cos(yaw) * hl * CARCAM.bumperAt), worldCoord(c.y + Math.sin(yaw) * hl * CARCAM.bumperAt)];
}
