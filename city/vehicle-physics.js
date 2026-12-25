// ===== how a car handles (DRIVING_PLAN.md, tier 1). A two-axle ("bicycle") model: each axle's tyres make a sideways
// force from their slip angle, up to a peak and then falling away as they slide; what the tyres spend on braking or
// driving comes out of what's left for cornering; and the weight moves forward under braking and back under
// throttle, so a car turns in harder on the brakes and its tail steps out if you lift mid-corner. Understeer,
// oversteer, power slides and handbrake turns all come out of that rather than being special cases.
// Units: 1 = 10 m, seconds. Directions are in the yaw's own sense (a turn that increases the heading `a` is +): the
// sideways axis n = (-sin a, cos a), the yaw rate is da/dt, a + steer angle turns the car toward +n.
// Below parking speeds the car simply rolls where its wheels point (no slip), so parking stays easy.
const DRIVE = {
  g: 0.981,        // gravity, units/s²
  mu: 1.75,        // tyre grip: an arcade road tyre (a real one is about 1), so corners can be taken at city speeds
  B: 14, C: 1.45,  // the tyre curve's stiffness and shape: grip peaks near 7.5° of slip and falls to ~3/4 sliding
  lock: 0.5,       // full lock at a crawl, radians, for an ordinary car (VEHICLE_STATS steer scales it)
  lockV: 1.1,      // the speed at which full lock has halved (a keyboard can't saturate the front tyres at speed)
  steerRate: 2.6,  // how fast the front wheels turn, radians a second; they come back to centre at the same rate
  slow: 0.25, fast: 0.6, // below `slow` the car rolls where its wheels point; above `fast` it's all tyre forces
  aero: 0.04,      // air drag, per unit of speed squared
  coast: 0.35,     // engine braking with the throttle off (a share of the speed a second; was 0.7 before the
                   // tyres had weight on them, but lifting off then threw the weight forward like a stab of the brakes)
  long: 1.4,       // the tyres grip harder pulling or braking than sideways (and the launches stay quick)
  transfer: 0.3,   // how much of the weight really shifts (more makes a lift of the throttle mid-corner snap the tail round)
  power: 1.2,      // above this speed the engine's pull falls off (it has only so much power)
  handbrakeGrip: 0.12, // a locked rear wheel's share of its sideways grip
  slideDamp: 4, castor: 1,    // how much the car's weight slows a slide's swing (see vehicleStep)
  driftHold: 30,    // with the aids on, how firmly a drift steered into the turn is held at its angle
  driftYaw: 1.2,   // with the aids on, how fast you can turn the car holding full lock: a share of what the grip alone allows
  sub: 1 / 240,    // the step the forces are worked out on
};
// the driving aids (stability control and counter-steer help): 0 for none, 1 as each car comes; pause menu
const driveAssist = () => clamp(Number(settings.driveAssist ?? 0), 0, 1); // (off unless you turn them up: pause menu)
// The chassis by kind (c.type for the traffic's cars, else c.kind): where the engine drives (f/r/a), the front's share
// of the weight, the centre of gravity's height as a share of the roof's, the rear tyres' grip next to the front's
// (more: it runs wide before its tail steps out, as road cars are set up; the sports car's is nearly even), and how
// much its stability control does (a van barely lets go; the sports car lets you slide it).
const CHASSIS = {
  car: { drive: 'f', front: .58, cg: .45, rear: 1.18, aid: .7 }, taxi: { drive: 'f', front: .58, cg: .45, rear: 1.18, aid: .75 },
  hatch: { drive: 'f', front: .6, cg: .45, rear: 1.2, aid: .6 }, suv: { drive: 'a', front: .55, cg: .55, rear: 1.2, aid: .85 },
  pickup: { drive: 'r', front: .58, cg: .5, rear: 1.1, aid: .55 }, van: { drive: 'r', front: .52, cg: .55, rear: 1.25, aid: .9 },
  sports: { drive: 'r', front: .5, cg: .38, rear: 1.05, aid: .35 }, police: { drive: 'r', front: .54, cg: .45, rear: 1.1, aid: .5 },
  amb: { drive: 'r', front: .5, cg: .55, rear: 1.25, aid: .9 }, fire: { drive: 'r', front: .5, cg: .55, rear: 1.3, aid: 1 },
};
const carChassis = c => c && (c.kind === 'car' && CHASSIS[c.type] || CHASSIS[c.kind]) || CHASSIS.car;
// the tyre curve: sideways force for a slip angle, as a share of the most the tyre can give
const tyreCurve = slip => Math.sin(DRIVE.C * Math.atan(DRIVE.B * slip));
// full lock at this forward speed
const steerLock = (u, H) => DRIVE.lock * (H.steer || 1) / (1 + (u / DRIVE.lockV) ** 2);
// The car's geometry and grip for this step: wheelbase, the axles' distances from the centre of gravity, its height,
// and the sideways grip (traction is roadTraction's; the weather costs some grip, not all of it).
function carGeometry(c, H, traction) {
  const dims = vehicleDims(c), ch = carChassis(c), L = 2 * dims[0] * .62, front = ch.front, tn = carTune(c); // (tuned: car-tuning.js)
  const wetT = clamp(1 - (1 - traction) * tn.wet, 0, 1); // (the tyres: semi-slicks lose more of their grip in the wet, winter tyres less)
  return { L, lf: L * (1 - front), lr: L * front, h: Math.max(dims[2], dims[3] || 0) * ch.cg * tn.cg, front,
    mu: DRIVE.mu * (H.grip || 1) * tn.grip * (.4 + .6 * wetT), ch, tn };
}
// One frame of the player's car. Reads and writes c.v (signed speed: - rolling backwards), c.travelA (the direction
// it's going, or the reverse of it backing up), c.yawV (yaw rate), c.steerA (the front wheels' angle), and leaves
// c.latA / c.lonA (sideways / forward acceleration) and c.slide (how far past their grip the tyres are, 0 to 1).
// in: { f: throttle -1..1 (- brakes, then reverses), s: steer -1..1, hand: handbrake, top: the speed it's held to, H: handling,
// brake: braking (with the weather in it), accel: pull (likewise), traction, assist: the aids (else the pause menu's),
// power: the speed the engine's pull starts to fall off above (else DRIVE.power) }.
// Returns the new heading.
function vehicleStep(c, a, inp, dt) {
  if (c.flying) return airStep(c, a, inp, dt); // (off the ground: airtime, below)
  const H = inp.H, G = carGeometry(c, H, inp.traction), ch = G.ch;
  let vx = Math.cos(c.travelA ?? a) * (c.v || 0), vy = Math.sin(c.travelA ?? a) * (c.v || 0);
  let r = c.yawV || 0, d = c.steerA || 0, lonA = c.lonA || 0, latA = 0, slide = 0;
  const vWas = c.v || 0, [tyreF, tyreR, tyrePull, tyreDrag] = tyreEffect(c); // (heat, wear, flats: the tyres below)
  const [surfF, surfR, surfDrag, surfSplit] = carSurface(c, a), trackW = (vehicleDims(c)?.[1] || .08) * .78; // (grass, gravel, ice, a puddle, oil: what the wheels are on, below)
  const [bumpF, bumpR] = carBumpGrip(c); // (an axle that's just gone over a kerb is light a moment: suspensionStep)
  // a burnout (a rear-drive car, throttle and brake held together, near enough stopped); the engine and gearbox
  const burn = !!inp.burn && ch.drive === 'r' && Math.abs(c.v || 0) < 0.6, tn = G.tn, bias = tn.bias, stop = 2.5 * tn.stop, top = Math.min(inp.top * tn.top, tn.limit ? tn.limit * Math.cbrt((inp.power ?? DRIVE.power) * tn.power * inp.accel * tn.accel / (DRIVE.aero * tn.drag)) : Infinity); // (tuning: the brakes' balance and bite, a turbo's top end; short gears run out of revs)
  c.burn = burn;
  const gearPull = stepDrivetrain(c, (c.v || 0) * Math.cos((c.travelA ?? a) - a), burn ? 1 : Math.max(0, inp.f), dt, burn, H);
  const turboK = turboStep(c, burn ? 0 : Math.max(0, inp.f), dt, tn); // (a turbo kit's shove, once it's spooled: car-tuning.js)
  let slipF = 0, slipR = 0;
  const n = Math.max(1, Math.ceil(dt / DRIVE.sub)), h = dt / n;
  const assist = inp.assist ?? driveAssist(), ease = inp.hand ? 0 : Math.min(1, (T - (c.handT ?? -9)) / 0.8); // (no aids holding the handbrake; they ease back in after)
  const aid = assist * ch.aid * ease, counter = assist * (0.3 + 0.4 * ch.aid) * ease;
  // the drift catch: past this angle of slide the aids pull the tail back in, straight after the handbrake too (a
  // flick and then holding the turn shouldn't spin it), and partly while it's held at speed (there it starts a drift;
  // slower, it's a handbrake turn, left alone). The sports car lets the slide go furthest, the van least.
  const catchA = Math.max(assist * (inp.hand ? clamp((Math.abs(c.v || 0) - 1.2) / 1.2, 0, .6) : 1), inp.hand ? 0 : tn.hold * Math.max(0, inp.f)), slideMax = 0.6 + 0.5 * (1 - ch.aid);
  const hold = inp.hand ? 0 : assist * ease, holdA = 0.35 + 0.35 * (1 - ch.aid); // (the drift held, below: the sports car's widest, the van's least)
  if (inp.hand) c.handT = T;
  if (inp.hand && Math.abs(c.v || 0) > 1) c.drift = true; // (a drift you meant: started on the handbrake at speed; it lasts till the car's straight again)
  for (let k = 0; k < n; k++) {
    const hx = Math.cos(a), hy = Math.sin(a);
    let u = vx * hx + vy * hy, w = -vx * hy + vy * hx;
    // the wheel: toward where you're steering, at most full lock for this speed; sliding, the aids point the front
    // wheels some of the way along where the car is actually going (counter-steer)
    const beta = u > DRIVE.slow ? Math.atan2(w, u) : 0;
    const betaF = u > DRIVE.slow ? Math.atan2(w + G.lf * r, u) : 0; // (the way the front axle is actually going)
    let target = inp.s * steerLock(Math.abs(u), H) + (c.wounds?.toe || 0) + tyrePull; // (a wheel knocked out of line, damage.js, or a flat: it pulls)
    // counter-steering a slide (the tail out: the car turning one way and going sideways the other), the wheel goes as far as you like: full opposite lock points the front wheels the usual
    // lock beyond the way the front's going, at any speed (the lock shrinks with speed so a keyboard can't saturate the
    // tyres turning in, not so you can't catch the tail)
    if (Math.abs(beta) > 0.06 && inp.s * beta > 0 && beta * r < 0) target += Math.abs(inp.s) * (beta > 0 ? Math.max(0, betaF) : Math.min(0, betaF));
    // the castor: the tail stepping out, the front wheels trail round toward the way the front's going by themselves,
    // aids or not, unless you hold them into the turn (or the handbrake's on): a slide you let go of mostly catches itself
    if (!inp.hand && Math.abs(beta) > 0.06 && beta * r < 0) target += DRIVE.castor * (1 - Math.max(0, -inp.s * Math.sign(beta))) * (1 - Math.abs(inp.s) * (inp.s * beta > 0 ? 1 : 0)) * (beta > 0 ? Math.max(0, betaF) : Math.min(0, betaF));
    if (Math.abs(beta) > 0.06) target += counter * (1 - Math.max(0, -inp.s * Math.sign(beta))) * (beta - Math.sign(beta) * 0.06); // (the aid's counter-steer, less of it as you steer into the turn)
    target = clamp(target, -DRIVE.lock * 1.4, DRIVE.lock * 1.4);
    d += clamp(target - d, -DRIVE.steerRate * h, DRIVE.steerRate * h);
    // the pedals: what the engine and brakes ask of the tyres, forward (+) along the car
    let pull = 0, brakeF = 0, brakeR = 0;
    const f = inp.f;
    if (burn) { brakeF = 2.5 * inp.brake * .65; slipR += GEARBOX.burnSlip * h; } // (the fronts held, the backs spinning)
    else if (f > 0 && u >= -0.02) pull = inp.accel * tn.accel * f * gearPull * turboK * Math.min(1, (inp.power ?? DRIVE.power) * tn.power / Math.max(Math.abs(u), 1e-3)) * (u <= top ? 1 : 0);
    else if (f > 0) { brakeF = stop * inp.brake * f * bias; brakeR = stop * inp.brake * f * (1 - bias); } // (rolling back: the brakes first)
    else if (f < 0 && u > 1e-6) { brakeF = stop * inp.brake * -f * bias; brakeR = stop * inp.brake * -f * (1 - bias); }
    else if (f < 0 && !(c.revT > T)) pull = -0.8 * inp.accel * -f * (u > -0.5 ? 1 : 0); // reverse, up to 18 km/h
    brakeF *= surfF; brakeR *= surfR; // (the ABS holds each axle's brakes to what its ground will take)
    // the weight shifts with the last step's acceleration; neither axle ever goes light enough to lift
    const down = tn.down ? tn.down * DRIVE.g * (1 - G.front) * (u / 2.78) ** 2 : 0; // (a spoiler's downforce, with the speed squared: car-tuning.js)
    const downF = tn.front ? tn.front * DRIVE.g * G.front * (u / 2.78) ** 2 : 0; // (a race kit's splitter: car-tuning.js KITS)
    const shift = DRIVE.transfer * lonA * G.h / G.L, zf = Math.max(.15, DRIVE.g * G.front - shift) + down * .5 + downF, zr = Math.max(.15, DRIVE.g * (1 - G.front) + shift) + down;
    const gripF = G.mu * zf * tyreF * surfF * bumpF, gripR = G.mu * zr * ch.rear * tyreR * surfR * bumpR;
    const split = ch.drive === 'f' ? 1 : ch.drive === 'r' ? 0 : .45;
    // traction control: the driven wheels pull no harder than their grip allows (they spin up to it, which costs
    // the cornering grip: a rear-drive car's tail steps out under power)
    let xf = pull * split, xr = pull * (1 - split);
    const longF = gripF * DRIVE.long, longR = gripR * DRIVE.long;
    if (Math.abs(xf) > longF * .95 * tn.cap) xf = Math.sign(xf) * longF * .95 * tn.cap; // (a limited-slip diff puts a little more down: car-tuning.js)
    if (Math.abs(xr) > longR * .95 * tn.cap) xr = Math.sign(xr) * longR * .95 * tn.cap;
    // braking isn't limited by grip (the brakes have ABS, and the weather's already in inp.brake), but it uses up
    // most of what the tyres have for cornering: trail-braking turns in, braking hard mid-corner pushes wide
    const usedF = Math.min(.95, Math.hypot(xf, brakeF) / longF), usedR = Math.min(.95, Math.hypot(xr, brakeR) / longR);
    let latF = gripF * Math.sqrt(1 - usedF * usedF), latR = gripR * Math.sqrt(1 - usedR * usedR);
    let handDecel = 0;
    if (inp.hand) { // the rear wheels locked: they drag, and keep only a little of their sideways grip
      latR = gripR * DRIVE.handbrakeGrip;
      handDecel = (Math.abs(u) > 0.8 ? 0.65 * inp.brake : 5 * inp.brake) * surfR;
    }
    const dyn = clamp((Math.hypot(u, w) - DRIVE.slow) / (DRIVE.fast - DRIVE.slow), 0, 1);
    let du, dw, dr, sf = 0, sr = 0;
    if (dyn > 0) {
      // each tyre's slip: the angle between where it points and where it's going, in its own frame (so a car going
      // sideways or backwards after a spin is still worked out right)
      const cd = Math.cos(d), sd = Math.sin(d), wf = w + G.lf * r;
      const af = Math.atan2(-u * sd + wf * cd, Math.abs(u * cd + wf * sd)), ar = Math.atan2(w - G.lr * r, Math.abs(u));
      const fyf = -latF * tyreCurve(af), fyr = -latR * tyreCurve(ar);
      sf = Math.abs(af) * DRIVE.B / 1.87; sr = Math.abs(ar) * DRIVE.B / 1.87; // (1: at the peak)
      slipF += Math.min(2, sf) * h; slipR += Math.min(2, inp.hand && Math.abs(u) > 0.3 ? 2 : sr) * h; // (for the tyres' heat: locked, the back ones are all slip)
      const fx = xf * Math.cos(d) - fyf * Math.sin(d) + xr;
      const fy = xf * Math.sin(d) + fyf * Math.cos(d) + fyr;
      du = fx + w * r; dw = fy - u * r;
      dr = (G.lf * (fyf * Math.cos(d) + xf * Math.sin(d)) - G.lr * fyr) / (G.lf * G.lr);
      // stability control: hold the yaw rate near what the wheels ask for (no more than the grip allows)
      // stability control, going by what you're asking on the stick, not where the front wheels point (the aid's own
      // counter-steer would read as you wanting to go straight, and kill a drift you're steering): the car may turn up
      // to a little past the grip's limit the way you're steering, no faster and not the other way; turning less than
      // the wheel you've put on asks for (pushing wide), it's helped round
      if (aid > 0) {
        const lim = G.mu * DRIVE.g / Math.max(Math.abs(u), .3), ask = clamp(u * Math.tan(inp.s * steerLock(Math.abs(u), H)) / G.L, -lim, lim);
        // (drifting, the way the car's rotating, whichever way you've the wheel: counter-steer in a drift isn't asking to
        // turn the other way, and the drift hold below sees to the angle. Not drifting, no more than the wheel asks:
        // the tail stays in on the power)
        const most = c.drift ? -Math.sign(beta) * DRIVE.driftYaw * lim : ask;
        let over = r - clamp(r, Math.min(0, most) - .15, Math.max(0, most) + .15);
        if (!over && !c.drift && inp.s && Math.sign(inp.s) * (r - ask) < -0.15) over = r - ask + Math.sign(inp.s) * 0.15;
        if (over) dr -= aid * 9 * over;
      }
      // one side on ice, the other on the road: braking, the gripping side pulls harder and the car slews round toward it
      if (surfSplit) dr += BLACK_ICE.split * (brakeF + brakeR + handDecel) * surfSplit * Math.sign(u) * trackW / (G.lf * G.lr);
      if (catchA > 0 && u > 0.3) {
        const ahead = beta - r * 0.3, over = ahead - clamp(ahead, -slideMax, slideMax); // (where the slide will be in a moment at this rate of swing: the slide goes the other way to the yaw)
        if (over) dr += catchA * 22 * over;
      }
      // the body's weight: a slide grows less suddenly than the bare tyre forces would make it (aids or not), so
      // there's time to catch it with opposite lock before it's a spin. Only while it's growing: a slide coming back in,
      // or a knock swinging the car straight along a wall, isn't held up
      if (Math.abs(beta) > 0.1 && u > 0.5 && dw * w > 0) dr += DRIVE.slideDamp * dw / u;
      // holding a drift (one started on the handbrake): steering into the turn, the aid keeps the slide near an angle set by
      // how far you're steering and how much throttle you're giving it (it neither dies on you nor runs away into a spin).
      // Let go of the wheel and the angle comes down to nothing, gently; counter-steer and it comes down quicker the more
      // lock you give it, settling straight rather than snapping through and flicking the car the other way
      if (c.drift && Math.abs(beta) < 0.05 && !inp.hand) c.drift = false;
      if (hold > 0 && c.drift && u > 0.5) {
        const into = -Math.sign(beta) * inp.s, K = into > 0 ? DRIVE.driftHold : DRIVE.driftHold * (0.25 + 0.5 * -into);
        const want = Math.sign(beta) * holdA * Math.max(0, into) * (0.4 + 0.6 * Math.max(0, inp.f));
        dr += hold * (K * (beta - want) + 2 * Math.sqrt(DRIVE.driftHold) * dw / u); // (damped, the same whatever the angle wanted: the slide's own rate of change, dw / u, so it settles instead of swinging)
      }
    } else { du = xf * Math.cos(d) + xr; dw = 0; dr = 0; }
    // drag: air, engine braking off the throttle, and the brakes, all against the way it's rolling
    const sg = Math.sign(u);
    let resist = DRIVE.aero * tn.drag * u * Math.abs(u) + (f === 0 && !inp.hand ? DRIVE.coast * u : 0);
    const stopping = (brakeF + brakeR + handDecel + tyreDrag + surfDrag) * sg;
    const u0 = u;
    u += (du - resist) * h; w += dw * h;
    if (stopping && Math.abs(u) <= Math.abs(stopping) * h) { u = 0; if (f) c.revT = T + 0.25; } // (the brakes stop it; keep holding them a moment and it backs up)
    else u -= stopping * h;
    if (f > 0 && u > top) u = u0 <= top ? top : Math.max(top, u - 1.5 * h); // (held at its top speed; over it, as when you let go of Shift, it winds down)
    if (f < 0 && u < -0.5 && u0 >= -0.5) u = -0.5; // (and backing up, held at 18 km/h)
    // the low-speed end: rolling where the wheels point, turning about the rear axle (so the middle of the car, where
    // its position is, moves a little toward the inside of the turn)
    const rk = u * Math.tan(d) / G.L;
    if (dyn > 0) r += dr * h;
    // (slowing to a crawl, it settles onto its wheels; shoved sideways, its tyres scrub the sideways speed off, no
    // faster than their grip allows, so a car knocked sideways slides a little before it stops)
    const scrub = (1 - dyn) * G.mu * DRIVE.g * h;
    w += clamp(G.lr * rk - w, -scrub, scrub); if (!burn) r += clamp(rk - r, -scrub * 2 / G.L, scrub * 2 / G.L);
    if (burn) { // the tail swung round the held front wheels: it turns about the front axle
      r += clamp(inp.s * GEARBOX.burnSpin * surfR - r, -6 * h, 6 * h); w = -G.lf * r;
    }
    a += r * h;
    const nx = Math.cos(a), ny = Math.sin(a);
    lonA = du - resist; latA = dw + u * r;
    vx = nx * u - ny * w; vy = ny * u + nx * w;
    slide = Math.max(slide, clamp(Math.max(sf, sr) - 1, 0, 1), inp.hand && Math.abs(u) > 0.8 ? 1 : 0);
  }
  const hx = Math.cos(a), hy = Math.sin(a), u = vx * hx + vy * hy, sp = Math.hypot(vx, vy);
  if (sp < 1e-4) { c.v = 0; c.travelA = a; }
  else { c.v = u >= 0 ? sp : -sp; c.travelA = u >= 0 ? Math.atan2(vy, vx) : Math.atan2(-vy, -vx); }
  c.yawV = r; c.steerA = d; c.lonA = lonA; c.latA = latA; c.slide = slide;
  c.accA = dt > 1e-6 ? (c.v - vWas) / dt : 0; // (what the body feels, the brakes too: lonA leaves them out, for the weight on the tyres)
  if (dt > 1e-6) { tyreStep(c, slipF / dt, slipR / dt, u, dt, burn ? GEARBOX.burnWheel : 0); c.slipF = slipF / dt; c.slipR = slipR / dt; } // (and for the squeal, car-audio.js)
  suspensionStep(c, hx, hy, dt);
  return a;
}

// ===== the suspension (DRIVING_PLAN.md #7). The body rides on springs over its four wheels: three ways it can move,
// up and down (heave, units), nose down (pitch, radians, + nose down) and over (roll, radians, + the car's left side up,
// its left being (-hy, hx), as in vehicleLean and leanFrame, vehicle-parts.js). Each is a damped spring pulled toward where the
// forces and the road put it: braking dives the nose, pulling away squats it, a corner leans it out, and the wheels
// ride the street's kerbs, repair patches, trenches, lids and paving slabs (roadBump). What it's for: the body you see
// (vehicleLean, drawVehicle) and the view from the driving seat (carRide, render.js). It doesn't change the grip.
const SUSPENSION = { kerb: 0.012, lip: 0.0012, trench: -0.0016, lid: -0.001, slab: -0.0005, maxP: 0.06, maxR: 0.06 };
// a bump costs grip: the axle whose wheels jump up or drop (a kerb, mostly) goes light a moment. A kerb's height in
// one go takes `loss` of its grip (at most `max`), coming back over `fade` seconds; a patch's lip barely registers.
const BUMP = { loss: 0.6, max: 0.7, fade: 0.12 };
// per kind: how quick the springs are (hz), how damped (zeta), and how far it leans per unit/s² of cornering and of
// braking or pulling away (a soft van rolls and bobs; the sports car is stiff and low)
const SPRINGS = {
  car: { hz: 1.5, zeta: .35, roll: .022, pitch: .011 }, taxi: { hz: 1.4, zeta: .32, roll: .024, pitch: .012 },
  hatch: { hz: 1.6, zeta: .35, roll: .022, pitch: .012 }, suv: { hz: 1.3, zeta: .32, roll: .033, pitch: .013 },
  pickup: { hz: 1.3, zeta: .3, roll: .032, pitch: .013 }, van: { hz: 1.2, zeta: .3, roll: .04, pitch: .015 },
  sports: { hz: 2.2, zeta: .5, roll: .011, pitch: .007 }, police: { hz: 1.7, zeta: .4, roll: .018, pitch: .01 },
  amb: { hz: 1.15, zeta: .3, roll: .04, pitch: .015 }, fire: { hz: 1.1, zeta: .3, roll: .03, pitch: .012 },
};
function carSprings(c) {
  const b = c.kind === 'car' && SPRINGS[c.type] || SPRINGS[c.kind] || SPRINGS.car, tn = carTune(c);
  return tn === TUNE_PLAIN ? b : tn.springs ??= { hz: b.hz * tn.hz, zeta: b.zeta, roll: b.roll * tn.roll, pitch: b.pitch * tn.roll }; // (tuned: car-tuning.js)
}
// what's under a wheel at (x, y): its height above the asphalt, units. The pavement, and everything off the street, is
// up a kerb; on the asphalt, the edge of a newer patch is a lip, a utility trench and a manhole lid sag a little.
// (The patches and trenches are where roadSurface draws them, road-surface.js; the pavement's edge is its kerb line.)
function roadBump(x, y) {
  const S = SUSPENSION, road = ROAD[idx(Math.floor(x), Math.floor(y))];
  const slabs = () => S.kerb + (fract(x / .06) < .06 || fract(y / .06 + (Math.floor(x / .06) & 1) / 2) < .06 ? S.slab : 0);
  if (!road) return isWater(x, y) ? 0 : slabs();
  const bx = Math.floor(x / 8), by = Math.floor(y / 8), lx = mod(x, 8), ly = mod(y, 8);
  if (road === 3) {
    const n = ly < 0.3 ? vseg(bx, by - 1) : ly > 1.7 ? vseg(bx, by) : -1, w = lx < 0.3 ? hseg(bx - 1, by) : lx > 1.7 ? hseg(bx, by) : -1;
    if (n === 0 || w === 0) return slabs();
  } else {
    if (road === 1 && onBridge(bx, by)) return 0;
    const e = road === 1 ? lx : ly;
    if (Math.min(e, 2 - e) < 0.292) return slabs();
  }
  const pu = Math.floor(x / .4), pv = Math.floor(y / .4), ph = hash(pu, pv, 1901), fx = fract(x / .4), fy = fract(y / .4);
  if (ph > .82 && fx > .2 && fx < .2 + .3 * hash(pu, pv, 1902) + .2 && fy > .3 && fy < .55) { // a patch: proud of the road at its edges
    const fx1 = .2 + .3 * hash(pu, pv, 1902) + .2, rim = Math.min(fx - .2, fx1 - fx, fy - .3, .55 - fy) * .4;
    return rim < .006 ? S.lip : 0;
  }
  if (ph < .06 && Math.abs(fract(x / .4 + y / .4 * .02) - .5) < .025) return S.trench;
  if (road !== 3 && typeof manholeAt === 'function') { const m = manholeAt(x, y); if (m && Math.hypot(rel(x - m[0]), rel(y - m[1])) < .03) return S.lid; }
  return 0;
}
// one frame of the springs, after the tyres have had their say (vehicleStep); (hx, hy): where the car now faces
function suspensionStep(c, hx, hy, dt) {
  const sp = carSprings(c), dims = vehicleDims(c), ch = carChassis(c), L = 2 * dims[0] * .62, lf = L * (1 - ch.front), lr = L * ch.front, tw = dims[1] * .88;
  const inside = !!(c.player || c.rider), placed = Number.isFinite(c.x) && Number.isFinite(c.y) && typeof ROAD !== 'undefined';
  const at = (u, v) => placed ? roadBump(c.x + hx * u - hy * v, c.y + hy * u + hx * v) : 0;
  const down = c.tyres?.flat || [0, 0, 0, 0], sink = TYRE.sink; // (a flat drops its corner)
  const fl = at(lf, tw) - sink * down[1], fr = at(lf, -tw) - sink * down[0], rl = at(-lr, tw) - sink * down[3], rr = at(-lr, -tw) - sink * down[2];
  const wh = [fl, fr, rl, rr], was_ = c.susp && T - c.susp.t < 0.5 && c.susp.wh || wh; // (each wheel's ground last frame: for the grip a bump costs, BUMP)
  const want = [(fl + fr + rl + rr) / 4,
    clamp(-(c.accA || 0) * sp.pitch, -.04, .04) + (rl + rr - fl - fr) / 2 / L,
    clamp((c.latA || 0) * sp.roll, -.055, .055) + (fl + rl - fr - rr) / 2 / (2 * tw)]; // (latA toward its left: the body leans away, left side up)
  let s = c.susp;
  if (!s || !(T - s.t < 0.5)) s = c.susp = { h: want[0], hv: 0, p: want[1], pv: 0, r: want[2], rv: 0, zh: want[0], was: want, t: T, inside };
  if (inside !== s.inside) { s.rv += (hash(c.id ?? 0, Math.floor(T), 5) < 0.5 ? -1 : 1) * 0.5; s.inside = inside; } // (someone getting in or out)
  const w = 2 * Math.PI * sp.hz, n = Math.max(1, Math.ceil(dt / DRIVE.sub)), h = dt / n, was = s.was;
  // the target's own speed: a wheel going up a kerb shoves the body up through the damper, not only the spring
  const kerb = carTune(c).kerb, rate = want.map((q, k) => dt > 1e-6 ? clamp((q - was[k]) / dt * kerb, -1.5 * kerb, 1.5 * kerb) : 0); // (lowered, it takes kerbs harder)
  for (let k = 1; k <= n; k++) {
    const f = k / n, tH = was[0] + (want[0] - was[0]) * f, tP = was[1] + (want[1] - was[1]) * f, tR = was[2] + (want[2] - was[2]) * f;
    s.hv += (w * w * (tH - s.h) + 2 * sp.zeta * w * (rate[0] - s.hv)) * h; s.h += s.hv * h;
    s.pv += (w * w * (tP - s.p) + 2 * sp.zeta * w * (rate[1] - s.pv)) * h; s.p += s.pv * h;
    s.rv += (w * w * (tR - s.r) + 2 * sp.zeta * w * (rate[2] - s.rv)) * h; s.r += s.rv * h;
  }
  s.p = clamp(s.p, -SUSPENSION.maxP, SUSPENSION.maxP); s.r = clamp(s.r, -SUSPENSION.maxR, SUSPENSION.maxR); s.h = clamp(s.h, want[0] - .03, want[0] + .03);
  const fade = Math.exp(-dt / BUMP.fade), jolt = (i, j) => clamp(Math.max(Math.abs(wh[i] - was_[i]), Math.abs(wh[j] - was_[j])) / SUSPENSION.kerb * BUMP.loss, 0, BUMP.max);
  s.bf = Math.max((s.bf || 0) * fade, jolt(0, 1)); s.br = Math.max((s.br || 0) * fade, jolt(2, 3)); s.wh = wh;
  s.zh = want[0]; s.was = want; s.t = T;
}
// what a bump's left of each axle's grip this frame: [front, rear], 1 for all of it (suspensionStep keeps the jolt)
const carBumpGrip = c => c.susp && T - c.susp.t < 0.2 ? [1 - (c.susp.bf || 0), 1 - (c.susp.br || 0)] : [1, 1];
// a car's body on its springs, if they're being worked out this frame: [pitch, roll, heave above where its wheels
// put it]; else null (lane traffic, which doesn't run on the tyre model: vehicleLean estimates it)
const carSprung = c => c.susp && T - c.susp.t < 0.2 ? [c.susp.p, c.susp.r, c.susp.h - c.susp.zh] : null;
// the view from the driving seat: [eye lift, horizon shift in rows] (render.js). It dips and rises with the body as you
// brake and pull away, eased (RIDE_EASE seconds) so a kerb or a pothole doesn't jolt the picture. None behind the car.
const RIDE_EASE = .35, rideView = { car: null, t: 0, z: 0, p: 0 };
function carRide(projY) {
  if (!(mode === 'drive' || mode === 'taxi') || !me || calmFx()) return [0, 0]; // (calm effects: no bouncing)
  const b = carSprung(me), V = rideView;
  if (!b || chaseOn) { V.car = null; return [0, 0]; }
  if (V.car !== me || T < V.t || T - V.t > .5) Object.assign(V, { car: me, z: 0, p: 0 });
  else { const k = 1 - Math.exp(-(T - V.t) / RIDE_EASE); V.z += (b[2] - V.z) * k; V.p += (b[0] - V.p) * k; }
  V.t = T;
  return [V.z, -V.p * projY];
}

// ===== cars hitting cars (DRIVING_PLAN.md #4). Each car is a rigid body: a mass, a moment of inertia from its
// footprint, a velocity (c.v along c.travelA, or along its heading for the lane traffic) and a yaw rate (c.yawV). Two
// that touch swap momentum through the point where they touch, so a blow off-centre spins them: clip a parked car's
// rear corner and it swings round; a nudge at the rear quarter puts a car into a spin (the PIT).
const CAR_MASS = { car: 1, taxi: 1, hatch: .8, suv: 1.35, pickup: 1.5, van: 1.3, sports: .9, police: 1.15, amb: 1.8, fire: 3.5 };
const carMass = c => c.kind === 'car' && CAR_MASS[c.type] || CAR_MASS[c.kind] || 1;
function carInertia(c) { const [hl, hw] = carFootprint(c); return carMass(c) * ((2 * hl) ** 2 + (2 * hw) ** 2) / 12; }
const CRASH = { bounce: 0.2, rub: 0.35, nudge: 0.35, block: 0.4 }; // how much of the closing speed comes back; friction between the
// panels; a knock gentler than `nudge` doesn't shift a car that's standing still
// a wall hit (main.js): the spin the knock puts on the car, from where on it the wall took it. (nx, ny): into the
// wall, a unit; v: the speed going into it; bounce: how much comes back. Square on (both front corners at once) it's
// through the middle and doesn't turn the car; one corner catching swings the rest of the car on round it.
function wallSpin(c, hx, hy, nx, ny, v, bounce) {
  const [hl, hw] = carFootprint(c), cs = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([s, t]) => [hx * hl * s - hy * hw * t, hy * hl * s + hx * hw * t]);
  const best = Math.max(...cs.map(([rx, ry]) => rx * nx + ry * ny));
  let sx = 0, sy = 0, sw = 0; // (the corners furthest in, by how far: two level corners share it)
  for (const [rx, ry] of cs) { const w = Math.exp(-(best - (rx * nx + ry * ny)) / 0.01); sx += rx * w; sy += ry * w; sw += w; }
  const rx = sx / sw, ry = sy / sw, rn = rx * ny - ry * nx, I = carInertia(c);
  const j = (1 + bounce) * v / (1 / carMass(c) + rn * rn / I);
  return -rn * j / I;
}
function carVelocity(c) {
  const ang = c.travelA ?? Math.atan2(c.hy, c.hx), v = c.v || 0;
  return [Math.cos(ang) * v, Math.sin(ang) * v];
}
// set a car's velocity: its speed signed by whether it's rolling forwards or back, and its direction of travel
function setCarVelocity(c, vx, vy) {
  const sp = Math.hypot(vx, vy), fwd = vx * c.hx + vy * c.hy >= 0;
  if (sp < 1e-5) { c.v = 0; c.travelA = Math.atan2(c.hy, c.hx); return; }
  c.v = fwd ? sp : -sp; c.travelA = fwd ? Math.atan2(vy, vx) : Math.atan2(-vy, -vx);
}
// where two touching cars touch: the corners of each that are inside the other, averaged (the middle between them if
// neither has a corner in: an edge across an edge). A at (x, y) facing (hx, hy); B where it's drawn (ex, ey).
function carContactPoint(A, x, y, hx, hy, B) {
  const inside = (px_, py_, cx, cy, chx, chy, [l, w]) => { const rx = rel(px_ - cx), ry = rel(py_ - cy); return Math.abs(rx * chx + ry * chy) <= l && Math.abs(-rx * chy + ry * chx) <= w; };
  const corners = (cx, cy, chx, chy, [l, w]) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([s, t]) => [cx + chx * l * s - chy * w * t, cy + chy * l * s + chx * w * t]);
  const fa = carFootprint(A), fb = carFootprint(B), pts = [];
  for (const p of corners(x, y, hx, hy, fa)) if (inside(p[0], p[1], B.ex, B.ey, B.hx, B.hy, fb)) pts.push(p);
  for (const p of corners(B.ex, B.ey, B.hx, B.hy, fb)) if (inside(p[0], p[1], x, y, hx, hy, fa)) pts.push([x + rel(p[0] - x), y + rel(p[1] - y)]);
  if (!pts.length) return [x + rel(B.ex - x) / 2, y + rel(B.ey - y) / 2];
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
}
// The knock between A (at its pose x, y, hx, hy) and B, touching along normal (nx, ny) from A toward B (carContact's).
// fixedB: B doesn't move (another player's car: theirs to move). Changes both cars' velocity and yaw rate and returns
// the closing speed at the point they hit, units/s (0 if they were already parting).
function carImpulse(A, B, x, y, hx, hy, nx, ny, fixedB = false) {
  const [cx, cy] = carContactPoint(A, x, y, hx, hy, B);
  const rax = rel(cx - x), ray = rel(cy - y), rbx = rel(cx - B.ex), rby = rel(cy - B.ey);
  const [avx, avy] = carVelocity(A), [bvx, bvy] = fixedB ? [0, 0] : carVelocity(B), wa = A.yawV || 0, wb = fixedB ? 0 : B.yawV || 0;
  // the two points' velocities, and how fast they're closing along the normal
  const pax = avx - wa * ray, pay = avy + wa * rax, pbx = bvx - wb * rby, pby = bvy + wb * rbx;
  const relx = pbx - pax, rely = pby - pay, closing = -(relx * nx + rely * ny);
  if (closing <= 0) return 0;
  if (closing < CRASH.nudge && !A.shoving && !B.loose && Math.abs(B.v || 0) < 0.05 && !(B.yawV)) fixedB = true; // (a car standing on its brakes doesn't budge for a nudge; it does for one driven into it under power, a shove)
  // (a roadblock's there to be broken through: its cruisers, standing across the street, give more than their weight, hit fast)
  const give = B.roadblock && B.parked && closing > CRASH_V ? CRASH.block : 1;
  const ima = 1 / carMass(A), imb = fixedB ? 0 : 1 / (carMass(B) * give), iia = 1 / carInertia(A), iib = fixedB ? 0 : 1 / (carInertia(B) * give);
  const kick = (tx, ty) => { const ra = rax * ty - ray * tx, rb = rbx * ty - rby * tx; return ima + imb + ra * ra * iia + rb * rb * iib; };
  const j = (1 + (A.shoving ? 0 : CRASH.bounce)) * closing / kick(nx, ny); // (a shove: no bounce, they go on together)
  // friction along the panels, no more than the push allows, and only up to stopping them sliding
  const tx = -ny, ty = nx, slideV = relx * tx + rely * ty, jt = clamp(-slideV / kick(tx, ty), -CRASH.rub * j, CRASH.rub * j);
  const ix = nx * j + tx * jt, iy = ny * j + ty * jt; // (the impulse on B, pushing it away from A; A gets the opposite)
  setCarVelocity(A, avx - ix * ima, avy - iy * ima); A.yawV = wa - (rax * iy - ray * ix) * iia;
  if (!fixedB) { setCarVelocity(B, bvx + ix * imb, bvy + iy * imb); B.yawV = wb + (rbx * iy - rby * ix) * iib; }
  // where each was hit (damage.js): the front, a wheel, a mirror, a bumper
  carWoundAt(A, cx, cy, crashDamage(closing) * vehicleStats(B).strength, closing, x, y, hx, hy);
  carWoundAt(B, cx, cy, crashDamage(closing) * vehicleStats(A).strength, closing, B.ex, B.ey, B.hx, B.hy);
  carCamKick(A, closing); carCamKick(B, closing); // (felt in the controller, if it was yours: car-camera.js)
  return closing;
}

// ---- the tyres (DRIVING_PLAN.md #6): four of them, each with its heat, its wear and how far down it's gone.
// c.tyres = { heat, wear, flat, leak }, four each, indexed (front ? 0 : 2) + (on the + side ? 1 : 0) (the side
// drawMirrors and damage.js's hubcaps call +). heat: 0 stone cold, 0.3 to 0.8 at their best (they sit at 0.35), past 1 cooking; wear: 0
// new, 1 bald; flat: 0 up, 1 on the rim; leak: seconds a punctured one takes to go right down (0: whole). Sliding heats
// and wears them; a gunshot low on a wheel (gun.js) or a police spike strip (crime.js) punctures one. A flat costs that
// axle its grip, drags, pulls the car toward it and drops that corner. Lane traffic only slows. The respray puts new
// tyres on (repairCar).
const TYRE = {
  warm: 0.35,      // the heat just driving along keeps them at
  cool: 0.08,      // a second, back toward that
  slipHeat: 0.05,  // per unit of slip past 0.3 (1: at the tyre's peak), per unit/s, a second: a long drift cooks them in ~7 s
  cold: 0.92, hot: 0.82, // the share of their grip stone cold, and cooked
  wearSlip: 0.0012, wearRoll: 0.00001, worn: 0.15, // wear a second from sliding (likewise), from rolling; the grip a bald one's lost
  rim: 0.55,       // the grip left on the bare rim
  drag: 0.5,       // rolling drag of a flat, units/s^2 (one on the rim: a saloon's top speed 83 km/h down to 67)
  pullF: 0.022, pullR: 0.008, // the steering's pull toward a flat at the front, at the back (radians)
  sink: 0.01,      // how far its corner drops (10 cm)
  shot: 0.5, spikes: 1.2, // seconds to go right down: shot, spiked (hollow spikes: a slower hiss)
};
const carTyres = c => c.tyres ??= { heat: [TYRE.warm, TYRE.warm, TYRE.warm, TYRE.warm], wear: [0, 0, 0, 0], flat: [0, 0, 0, 0], leak: [0, 0, 0, 0] };
const tyreIndex = (front, v) => (front ? 0 : 2) + (v > 0 ? 1 : 0);
const TYRE_NAMES = ['front left', 'front right', 'back left', 'back right']; // (the + side is on your right as you sit in it)
const heatGrip = h => h < 0.3 ? TYRE.cold + (1 - TYRE.cold) * Math.max(0, h) / 0.3 : h <= 0.8 ? 1 : Math.max(TYRE.hot, 1 - (h - 0.8) * 0.25);
const tyreGrip = (t, i) => heatGrip(t.heat[i]) * (1 - TYRE.worn * t.wear[i]) * (1 - (1 - TYRE.rim) * t.flat[i]);
// what the tyres do to this step: each axle's share of its grip, the steering pull toward a flat, the flats' drag
function tyreEffect(c) {
  const t = c.tyres;
  if (!t) return [1, 1, 0, 0];
  return [(tyreGrip(t, 0) + tyreGrip(t, 1)) / 2, (tyreGrip(t, 2) + tyreGrip(t, 3)) / 2,
    TYRE.pullF * (t.flat[1] - t.flat[0]) + TYRE.pullR * (t.flat[3] - t.flat[2]), TYRE.drag * (t.flat[0] + t.flat[1] + t.flat[2] + t.flat[3])];
}
// after a step on the tyre model: each axle's slip this frame (time-averaged, 1: at the peak) heats and wears its pair
function tyreStep(c, slipF, slipR, u, dt, spinR = 0) { // (spinR: the back wheels' own speed, spinning on the spot in a burnout)
  const t = carTyres(c), warm = TYRE.warm, tn = carTune(c); // (softer compounds heat and wear faster: car-tuning.js)
  for (let i = 0; i < 4; i++) {
    const over = Math.max(0, Math.min(2, i < 2 ? slipF : slipR) - 0.3), sp = Math.max(Math.abs(u), i < 2 ? 0 : spinR);
    t.heat[i] = clamp(t.heat[i] + ((warm - t.heat[i]) * TYRE.cool + TYRE.slipHeat * tn.heat * over * sp) * dt, 0, 1.6);
    t.wear[i] = Math.min(1, t.wear[i] + (TYRE.wearSlip * over * sp + TYRE.wearRoll * sp) * tn.wear * dt);
  }
}
// a punctured tyre going down (every car, every frame: damage.js stepWounds)
function tyreLeaks(c, dt) {
  const t = c.tyres;
  if (t) for (let i = 0; i < 4; i++) if (t.leak[i] > 0 && t.flat[i] < 1) t.flat[i] = Math.min(1, t.flat[i] + dt / t.leak[i]);
}
// punctured: going down over secs (it stays punctured; only a quicker one speeds it up)
function puncture(c, i, secs) {
  if (!c || c.wrecked || c.remote) return false;
  const t = carTyres(c);
  if (t.leak[i] > 0 && t.leak[i] <= secs) return false;
  const fresh = !(t.leak[i] > 0);
  t.leak[i] = secs;
  if (fresh && typeof woundEvent === 'function') { const [hl, hw] = carFootprint(c); woundEvent(c, 'tyre', (i < 2 ? 1 : -1) * hl * 0.62, (i & 1 ? 1 : -1) * hw, i & 1 ? 1 : -1, 0); }
  return fresh;
}
const tyresFlat = c => c?.tyres ? Math.max(...c.tyres.flat) : 0;
// a lane car (not on the tyre model) on a flat: it limps along
const laneTyreCap = c => c.tyres ? 1 - 0.6 * tyresFlat(c) : 1;
// a shot into a car's box at (u, v) in its own frame, lz up from the road (gun.js): low on a wheel, that tyre
function tyreShot(c, u, v, lz) {
  const [hl, hw] = carFootprint(c), axle = hl * 0.62;
  if (!(lz < 0.065) || Math.abs(v) < hw * 0.55 || Math.abs(Math.abs(u) - axle) > 0.045) return false;
  return puncture(c, tyreIndex(u > 0, v), TYRE.shot);
}
// saved with an owned car (save.js): wear and flats (a leaking one's saved flat)
const savedTyres = t => ({ wear: t.wear.slice(), flat: t.flat.map((f, i) => t.leak[i] > 0 ? 1 : f) });
function loadTyres(o) {
  const four = (a, lo, hi) => [0, 1, 2, 3].map(i => clamp(Number(Array.isArray(a) ? a[i] : 0) || 0, lo, hi));
  const flat = four(o?.flat, 0, 1);
  return { heat: [TYRE.warm, TYRE.warm, TYRE.warm, TYRE.warm], wear: four(o?.wear, 0, 1), flat, leak: flat.map(f => f > 0 ? TYRE.shot : 0) };
}

// ---- the drivetrain (DRIVING_PLAN.md #10): an engine turning at c.rpm through a gearbox (c.gear: 1 up, -1 reverse).
// An automatic changes up earlier the lighter your foot, holds a gear longer flat out, and changes down as you slow
// or floor it; you hear each change (the revs dropping), the pull doesn't break. Manual (the pause menu's gearbox; Q up, Z down): the gear
// you're in pulls hardest in the middle of its range, bogs low down and cuts out at the rev limiter, which holds
// the car to that gear's top speed. The rev limiter bounces the needle (and the note) off the redline wherever it's
// reached: a burnout, free-revving in the air, flat out in a low gear. A burnout: on a rear-drive car, throttle and
// brake together at a standstill: the front brakes hold, the back wheels spin (smoke, rubber, hot tyres), steering
// swings the tail round the front wheels. What the sound's made of: car-audio.js.
// Each engine: cylinders, idle and redline rpm, gears, seconds a change takes, the gearing's spread (first's ratio
// over top's), and its sound (car-audio.js).
const ENGINES = {
  four: { cyl: 4, idle: 850, red: 6500, gears: 5, shift: .22, spread: 3.2, sound: 'four' },
  v6: { cyl: 6, idle: 750, red: 6000, gears: 5, shift: .25, spread: 3.1, sound: 'v6' },
  v8: { cyl: 8, idle: 700, red: 5800, gears: 4, shift: .22, spread: 2.6, sound: 'v8' },
  diesel: { cyl: 4, idle: 750, red: 4300, gears: 5, shift: .35, spread: 3.4, sound: 'diesel' },
  sport: { cyl: 6, idle: 950, red: 7800, gears: 6, shift: .12, spread: 3.6, sound: 'sport', turbo: true },
};
const ENGINE_OF = { car: 'four', taxi: 'four', hatch: 'four', suv: 'v6', pickup: 'v8', van: 'diesel', sports: 'sport', police: 'v8', amb: 'diesel', fire: 'diesel' };
const GEARBOX = { top: .86, cut: .07, gap: .7, rise: 9, fall: 4, burnSpin: 1.6, burnSlip: 2, burnWheel: 2 }; // top gear's rpm flat out over the redline; the limiter's cut, seconds; the manual's pull through a change (the clutch in); how fast the revs climb and drop free (a second, share of the range); a burnout's swing (rad/s at full lock), wheelspin and the back wheels' speed (cells/s)
function carEngine(c) {
  const E = ENGINES[c && (c.kind === 'car' && ENGINE_OF[c.type] || ENGINE_OF[c.kind])] || ENGINES.four;
  return !E.turbo && c?.tune?.turbo && carTune(c).turbo ? E.turboed ??= { ...E, turbo: true } : E; // (a turbo kit fitted: car-tuning.js)
}
const manualGears = () => !!settings.manualGears;
// the dash's gear: '3rd', 'rev' backing up, 'manual' after it with the manual box (the rev counter beside it is lit
// cells, damage-fx.js tachoBar: the dash's readouts are digits and lower case)
function gearDash(c) {
  const g = c.gear || 1;
  return (g < 0 ? 'rev' : g + (['st', 'nd', 'rd'][g - 1] || 'th')) + (manualGears() ? ' manual' : '');
}
// rpm per cell a second of road speed in gear g (1 first .. n top): top gear at the redline's .86 flat out
function gearRatio(c, g, H = vehicleStats(c)) {
  const E = carEngine(c), top = GEARBOX.top * E.red / Math.max(1, Math.min(H.boost || 3, Math.cbrt(DRIVE.power * (H.accel || 1) / DRIVE.aero))); // (geared for the fastest it really goes: where the air holds it, or its boost)
  return top * carTune(c).final * E.spread ** ((E.gears - Math.max(1, g)) / (E.gears - 1)); // (short gears: higher revs at a speed, car-tuning.js)
}
// how hard the engine pulls at this share of its redline (manual only: the automatic keeps it in its band)
const torqueAt = x => clamp(1 - 2.2 * (x - 0.65) ** 2, 0.25, 1); // (its best at two thirds of the redline)
// the manual's gear change (Q, Z: main.js): false if there's no gear that way
function shiftGear(c, dir) {
  const E = carEngine(c), g = c.gear || 1;
  if (g < 0 || g + dir < 1 || g + dir > E.gears) return false;
  c.gear = g + dir; c.shiftT = E.shift; c.shiftAt = T; c.shiftDir = dir;
  return true;
}
// one frame of the engine and gearbox: u, speed along the car (cells/s); thr, the throttle 0..1; free, the wheels
// not on the road (in the air) or spinning (a burnout). Leaves c.rpm, c.gear, c.load; returns what the pull is
// worth this frame (a change's gap, the limiter's cut, manual's torque).
function stepDrivetrain(c, u, thr, dt, free = false, H = vehicleStats(c)) {
  const E = carEngine(c), manual = manualGears() && c === me, spd = Math.abs(u);
  let g = c.gear;
  if (!g) { g = 1; while (g < E.gears && spd * gearRatio(c, g, H) > E.red * 0.6) g++; } // (a car first driven already moving: in the gear for its speed)
  if ((c.shiftT || 0) > 0) c.shiftT -= dt;
  if (u < -0.03 && !free) g = -1; // (backing up)
  else if (g < 0) g = 1;
  else if (!manual && !free && !(c.shiftT > 0)) { // the automatic
    const sliding = c.slide > 0.15, up = E.red * (sliding ? 0.97 : 0.48 + 0.44 * thr), down = E.red * (sliding ? 0.2 : 0.26 + 0.34 * thr); // (mid-slide it holds the gear it's in)
    if (g < E.gears && spd * gearRatio(c, g, H) > up) { g++; c.shiftT = E.shift; c.shiftAt = T; c.shiftDir = 1; }
    else if (g > 1 && spd * gearRatio(c, g, H) < down && spd * gearRatio(c, g - 1, H) < up * 0.9) { g--; c.shiftT = E.shift * 0.7; c.shiftAt = T; c.shiftDir = -1; }
  }
  c.gear = g;
  const road = spd * gearRatio(c, g, H);
  // what the revs head for: the wheels' speed through the gear (slipping the clutch pulling away), or free
  let want = free ? E.idle + thr * (E.red * 1.1 - E.idle) : Math.max(road, E.idle * (1 + (g === 1 || g < 0 ? 1.4 : 0.3) * thr * clamp(1 - road / (E.idle * 2.2), 0, 1)));
  const rpm0 = c.rpm || E.idle;
  if (c.cutT > T) want = Math.min(want, E.red - 450); // (the limiter's cut: the revs drop back)
  if (c.shiftT > 0) want = rpm0 + (want - rpm0) * Math.min(1, dt / Math.max(dt, c.shiftT)); // (through a change they swing over to the new gear's)
  const rate = (want > rpm0 ? GEARBOX.rise * (0.3 + 0.7 * thr) : GEARBOX.fall) * E.red; // (free, they climb with the throttle and die back slower)
  let rpm = free || c.cutT > T || c.shiftT > 0 ? rpm0 + clamp(want - rpm0, -rate * dt, rate * dt) : want;
  if (rpm >= E.red) { rpm = E.red; if (thr > 0.05 && !(c.cutT > T)) c.cutT = T + GEARBOX.cut; } // (the rev limiter)
  c.rpm = Math.max(E.idle * 0.9, rpm); c.load = thr; c.rpmT = T;
  let pull = manual && c.shiftT > 0 ? GEARBOX.gap : 1; // (the manual's clutch is in through a change; the automatic's are seamless: you hear them, the revs dropping)
  if (c.cutT > T) pull = 0;
  else if (manual && g > 0) pull *= torqueAt(c.rpm / E.red);
  return pull;
}
// a car not driven on the tyre model this frame (the cab you're riding in): its revs from its speed, the automatic
function drivetrainFromSpeed(c, dt) {
  if (c.rpmT === T) return;
  const was = c.v0 ?? c.v ?? 0; c.v0 = c.v || 0;
  stepDrivetrain(c, c.v || 0, clamp(((c.v || 0) - was) / Math.max(dt, 1e-3) / 1.5 + 0.2, 0, 1), dt);
}

// ---- what the wheels are on (DRIVING_PLAN.md #9). Each wheel finds its own ground: the road, its painted lines,
// a bridge's steel deck, a pier's boards, the park's and the gardens' grass, their gravel paths, the beach's sand,
// sea ice, black ice, a puddle, a car's oil. Each has its grip next to the dry road's (roadTraction's weather comes on
// top: snow, and the road's own wet), what the wet does to it besides, and its rolling drag. An axle's grip is its
// two wheels' (one on ice, half of it); braking, a wheel on the grippier side pulls harder, and the car slews toward
// it. A puddle at speed lifts the tyre off the road (aquaplaning). Black ice: on a frosty day (snow out or settled),
// in patches on the bridges' decks and on the road in the shade under the el, which the snow never reaches (it
// looks clear). Oil: damage.js's leaks. Drawn: damage-fx.js (slickFloor, the dust).
// [grip on the dry, the most the wet takes off it (1: nothing), rolling drag in cells a second squared]
const SURFACE = {
  road: [1, 1, 0], paint: [1, .72, 0], metal: [1, .85, 0], wood: [.9, .8, .02],
  grass: [.62, .75, .25], gravel: [.72, .95, .15], sand: [.55, 1, .3],
  ice: [.25, 1, 0], oil: [.42, 1, 0], puddle: [1, 1, .06],
};
const AQUA = { v0: 1.5, span: 1, most: .75, drag: .04 }; // aquaplaning from 54 km/h, as bad as it gets 36 km/h later; the water's drag a cell a second
const BLACK_ICE = { el: .64, deck: .66, scale: 5, split: .3 }; // black ice: how much of the shade under the el and of a bridge's deck (noise over this), its patches' size; split: how hard uneven grip slews the car braking
const frosty = () => snowCover > 0.05 || snow > 0.1;
// black ice at (x, y)? (on a bridge's deck: where surfaceAt calls the ground metal, audio-mix.js)
function blackIceAt(x, y) {
  if (!frosty()) return false;
  const over = underEl(y, x) ? BLACK_ICE.el : ROAD[idx(Math.floor(x), Math.floor(y))] === 1 && onBridge(Math.floor(x / 8), Math.floor(y / 8)) ? BLACK_ICE.deck : 0;
  return over > 0 && noise(x * BLACK_ICE.scale, y * BLACK_ICE.scale, 913) > over;
}
// a painted line under (x, y): a street's centre dashes or a crossing's stripes (where roadSurface paints them,
// road-surface.js ROAD_SURFACE: the centre line 60 cm wide, dashed every 5 m; the zebra's bars 1.25 m)
function roadPaintAt(x, y) {
  const road = ROAD[idx(Math.floor(x), Math.floor(y))];
  if (!road) return false;
  const bx = Math.floor(x / 8), by = Math.floor(y / 8), lx = mod(x, 8), ly = mod(y, 8);
  const band = (u, p) => { const f = fract(u / p); return Math.min(f, 1 - f) < .25; };
  if (road === 3) {
    const n = ly < 0.3 ? vseg(bx, by - 1) : ly > 1.7 ? vseg(bx, by) : -1, w = lx < 0.3 ? hseg(bx - 1, by) : lx > 1.7 ? hseg(bx, by) : -1;
    if (n === 0 || w === 0) return false;
    return (n === 1 || w === 1) && band(n === 1 ? lx : ly, .25);
  }
  if (road === 1 && onBridge(bx, by)) return false;
  const e = road === 1 ? lx : ly;
  return Math.abs(e - 1) < .03 && band((road === 1 ? y : x) + .125, .5);
}
// the ground under a wheel at (x, y) going sp: [kind, grip, drag]
function wheelSurface(x, y, sp) {
  const water = clamp(Math.max(wet, rain * 0.65), 0, 1), s = surfaceAt('walk', null, x, y, true);
  let kind = s === 'stone' ? 'road' : SURFACE[s] ? s : 'road', grip, drag;
  const oil = OIL.length ? oilAt(x, y) : 0;
  if (oil > 0.3) kind = 'oil';
  else if (s === 'ice' || blackIceAt(x, y)) kind = 'ice';
  else if (wet > 0.05 && puddleAt(x, y)) kind = 'puddle';
  else if (kind === 'road' && water > 0.05 && roadPaintAt(x, y)) kind = 'paint';
  const [dry, inWet, roll] = SURFACE[kind];
  grip = dry * (1 - water * (1 - inWet)); drag = roll;
  if (kind === 'oil') grip = 1 - (1 - dry) * Math.min(1, oil);
  if (kind === 'puddle') { grip *= 1 - AQUA.most * clamp((sp - AQUA.v0) / AQUA.span, 0, 1); drag += AQUA.drag * sp; }
  return [kind, grip, drag];
}
const SURF_PLAIN = [1, 1, 0, 0];
// what the four wheels are on this frame: [the front axle's grip, the rear's, the rolling drag, how much grippier
// the right side is than the left (-1..1)]; leaves c.surf (the four kinds, tyreIndex order) and c.surfGrip. A car
// standing still keeps what it found (it re-looks after a second, or once it's moved a centimetre).
function carSurface(c, a) {
  const sp = Math.abs(c.v || 0), k = c.surfK;
  if (k && Math.abs(c.x - k[0]) + Math.abs(c.y - k[1]) < 1e-3 && T - k[2] < 1 && sp < 0.05) return k[3];
  const [hl, hw] = vehicleDims(c) || [0.2, 0.08], hx = Math.cos(a), hy = Math.sin(a), lu = hl * .62, tw = hw * .78;
  const kinds = c.surf || (c.surf = ['road', 'road', 'road', 'road']), g = c.surfGrip || (c.surfGrip = [1, 1, 1, 1]);
  let drag = 0;
  for (let i = 0; i < 4; i++) {
    const u = i < 2 ? lu : -lu, v = i & 1 ? tw : -tw, [kind, grip, roll] = wheelSurface(c.x + hx * u - hy * v, c.y + hy * u + hx * v, sp);
    kinds[i] = kind; g[i] = kind === 'ice' ? Math.min(1, grip * carTune(c).ice) : grip; drag += roll / 4; // (winter tyres: car-tuning.js)
  }
  const out = g[0] + g[1] + g[2] + g[3] === 4 && !drag ? SURF_PLAIN
    : [(g[0] + g[1]) / 2, (g[2] + g[3]) / 2, drag, (g[1] + g[3] - g[0] - g[2]) / Math.max(.1, g[0] + g[1] + g[2] + g[3])];
  c.surfK = [c.x, c.y, T, out];
  return out;
}

// ---- airtime (DRIVING_PLAN.md #8). A car's height (c.z, the ground under it when it's on it) and its vertical
// speed (c.vz). On the ground it rides the ground's rise and fall; where the ground falls away faster than gravity
// pulls the car down after it (a bridge's crest at speed, a hill's brow off-road) it leaves it and flies: no grip, so
// no steering, throttle or brakes, still turning as it was, till it comes down. Landing, the springs take it; hard, it
// costs the car (damage.js). Every car on the tyre model: yours, loose ones, cruisers. c.air: off the ground at all;
// c.flying: high enough off it that the tyres have nothing (a hop of a centimetre or two over a hillside's
// ridge isn't flight). Drawn: city-sprites.js drawVehicle's frame (carAirFrame); the eye: render.js (carEyeZ).
const AIR = {
  g: 0.98,       // gravity, cells a second squared
  lift: 0.003,   // off the ground by more than this (3 cm), the tyres have nothing to push on
  slope: 0.4,    // the steepest ground it follows (as speed up per speed along): a sharper step is a bump, for the springs
  hard: 0.35,    // coming down faster than this onto the ground (3.5 m/s: a drop of 60 cm) costs the car
  dmg: 40,       // damage per unit of landing speed past that
  stale: 0.5,    // seconds unstepped (a lane car's, or one just placed): it's put back on the ground
};
const carGroundSample = (x, y) => Math.max(roadGroundHeight(x, y), stuntRampHeight(x, y)); // (a stunt ramp's slope is ground too: stunt-jumps.js)
const carGroundZ = (c, hx = c.hx, hy = c.hy) => vehicleGroundFrame(vehicleDims(c), c.x, c.y, hx, hy, carGroundSample).z;
// a frame in the air: the tyres have nothing to push on. It flies on the way it was going (less a little air drag),
// turning as it was; the front wheels still turn to the steering, for what good it does
function airStep(c, a, inp, dt) {
  const H = inp.H, v = c.v || 0, d = c.steerA || 0, target = clamp(inp.s * steerLock(Math.abs(v), H), -DRIVE.lock, DRIVE.lock);
  c.v = v - Math.sign(v) * Math.min(Math.abs(v), DRIVE.aero * v * v * dt);
  c.steerA = d + clamp(target - d, -DRIVE.steerRate * dt, DRIVE.steerRate * dt);
  c.lonA = c.latA = c.slide = 0; c.accA = dt > 1e-6 ? (c.v - v) / dt : 0;
  stepDrivetrain(c, v, Math.max(0, inp.f || 0), dt, true, H); c.burn = false; // (the wheels in the air: the revs go free)
  if (inp.hand) c.handT = T;
  const na = a + (c.yawV || 0) * dt;
  suspensionStep(c, Math.cos(na), Math.sin(na), dt);
  return na;
}
// after a car has moved this frame: up and down
function carVertical(c, dt) {
  if (!(dt > 0) || !Number.isFinite(c.x) || !Number.isFinite(c.y)) return;
  const g = carGroundZ(c), sp = Math.abs(c.v || 0);
  if (!Number.isFinite(c.z) || !(T - (c.zT ?? -9) < AIR.stale)) { c.z = g; c.vz = 0; c.gz = g; c.air = c.flying = false; c.zT = T; c.zFresh = true; return; }
  const groundV = clamp((g - (c.gz ?? g)) / dt, -sp * AIR.slope - 0.05, sp * AIR.slope + 0.05); // (how fast the ground under it is rising)
  if (c.zFresh) { c.zFresh = false; c.z = g; c.vz = groundV; c.gz = g; c.zT = T; return; } // (just put down: it takes up the ground's own rise or fall, not a hop)
  if (c.air) {
    c.vz -= AIR.g * dt; c.z += c.vz * dt;
    if (c.z <= g) { const hit = Math.max(0, groundV - c.vz); c.z = g; c.vz = groundV; c.air = false; carLanded(c, hit, true); }
  } else if (groundV < c.vz - AIR.g * dt) { // the ground drops away faster than it can fall: off it goes
    c.vz -= AIR.g * dt; c.z += c.vz * dt; c.air = true; c.airT = T; c.airX = c.x; c.airY = c.y;
    if (c.z <= g) { c.z = g; c.vz = groundV; c.air = false; }
  } else { // on it: a dip's far side (the ground rising faster than it was) presses it into its springs
    if (groundV > c.vz + 0.05) carLanded(c, groundV - c.vz, false);
    c.z = g; c.vz = groundV;
  }
  c.flying = c.air && c.z - g > AIR.lift;
  c.gz = g; c.zT = T;
}
// down: the springs take it; from the air, a hard one dents it (a dip's far side only compresses them)
function carLanded(c, hit, fromAir) {
  if (c.susp) c.susp.hv -= hit * 0.25;
  if (!fromAir) return;
  c.landT = T; c.landHit = hit;
  if (hit > AIR.hard && typeof damageCar === 'function') damageCar(c, (hit - AIR.hard) * AIR.dmg);
  if (hit > 0.12 && typeof woundEvent === 'function') woundEvent(c, 'land', 0, 0, 0, hit);
}
// the frame it's drawn in (city-sprites.js drawVehicle): in the air, at its height, its nose following its path
function carAirFrame(m, frame) {
  if (!m.flying || !Number.isFinite(m.z) || !(T - (m.zT ?? -9) < AIR.stale)) return frame;
  const { hx, hy } = frame, along = clamp((m.vz || 0) / Math.max(0.3, Math.abs(m.v || 0)), -0.5, 0.5) * 0.7 * (m.v < 0 ? -1 : 1);
  const n = v => { const l = Math.hypot(...v); return v.map(q => q / l); };
  const f = n([hx, hy, along]), normal = n([-hx * along, -hy * along, 1]);
  const side = n([normal[1] * f[2] - normal[2] * f[1], normal[2] * f[0] - normal[0] * f[2], normal[0] * f[1] - normal[1] * f[0]]);
  const up = [f[1] * side[2] - f[2] * side[1], f[2] * side[0] - f[0] * side[2], f[0] * side[1] - f[1] * side[0]];
  return { z: m.z, f, side, up, hx, hy, tilted: true };
}
// the ground (or the air) under you at the wheel, for the eye (render.js)
const carEyeZ = (c, fallback) => c && Number.isFinite(c.z) && T - (c.zT ?? -9) < AIR.stale ? c.z : fallback;
