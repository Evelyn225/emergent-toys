// ===== other cars heard (DRIVING_PLAN.md #10): the nearest few with their engines running, each its own engine (the
// four's buzz, the V8's burble, the diesel's clatter: car-audio.js's CAR_SOUND, a lighter build of the same voice) at
// its own revs (from its speed and how hard it's pulling: drivetrainFromSpeed), with the rumble of its tyres under it.
// Each is placed where the car is (worldSoundProfile, audio.js): quieter and duller with distance, panned to its side,
// muffled behind a building. Its pitch carries the doppler of it coming at you and going away (a little more than
// real, as a film does it), so a car going by sweeps down. A parked car's engine is off; one waiting at the lights
// idles. In your own car the others come through the body: quieter, duller.
const TRAFFIC_SND = {
  voices: 4,       // how many at once: the nearest
  range: 4,        // units (40 m): nothing further off gets a voice
  ref: 0.6,        // the distance it's at half level
  level: 0.05,     // an engine at the kerb, pulling away
  roll: 0.035,     // its tyres at speed
  sound: 34.3,     // the speed of sound, units a second
  doppler: 1.6,    // how much of it
  shell: [0.6, 1500], // heard from inside your own car: the level, and the lowpass
  squeal: 0.06,    // its tyres sliding: a knocked car, a cruiser in a chase, another player drifting (net.js sk)
};
// how hard c's tyres are singing, 0 to 1: another player's by what their game says (net.js), the rest by their slide
const trafficSqueal = c => c.remote ? (c.sk === 2 ? 1 : c.sk === 1 ? 0.8 : 0)
  : c.burn ? 1 : Math.abs(c.v || 0) > 0.5 ? clamp(((c.slide || 0) - 0.06) / 0.25, 0, 1) : 0;
let trafficVoices = null;
function trafficVoice() {
  const osc = (type, f) => { const o = actx.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; }, gain = v => { const g = actx.createGain(); g.gain.value = v; return g; };
  const v = { car: null, lastD: null };
  v.pan = actx.createStereoPanner(); v.pan.connect(ambBus);
  v.out = gain(0); v.out.connect(v.pan);
  v.built = gain(1); v.built.connect(v.out); // (the built engine, faded out for the recorded one: car-samples.js)
  v.far = filt('lowpass', 18000, .5); v.far.connect(v.out); v.engine = newEngineVoice(v.far);
  v.tyreFar = filt('lowpass', 18000, .5); v.tyreFar.connect(v.pan); v.tyres = newEngineVoice(v.tyreFar);
  v.lp = filt('lowpass', 600, 1); v.am = gain(1); v.lp.connect(v.am).connect(v.built);
  v.amLfo = osc('sine', 10); v.amDepth = gain(0); v.amLfo.connect(v.amDepth).connect(v.am.gain); // (the burble's throb)
  v.main = osc('sawtooth', 30); v.main.connect(v.lp);
  v.sub = osc('square', 15); v.subG = gain(.3); v.sub.connect(v.subG).connect(v.lp);
  v.up = osc('sawtooth', 60); v.upG = gain(.2); v.up.connect(v.upG).connect(v.lp);
  v.roll = gain(0); v.roll.connect(v.pan); v.rollF = filt('bandpass', 170, .7); chain(noiseSrc(0.9), v.rollF, v.roll);
  v.sq = gain(0); v.sq.connect(v.pan); v.sqF = filt('bandpass', 1100, 6); chain(noiseSrc(1.3), v.sqF, v.sq);
  return v;
}
// a car with its engine going: not parked and still, not burnt out, not yours
const trafficRunning = c => c !== me && !c.hidden && !c.wrecked && !(c.parked && Math.abs(c.v || 0) < 0.02);
// the nearest running cars in range of (x, y): [{ c, d }], nearest first
function trafficNearest(x, y, n = TRAFFIC_SND.voices, range = TRAFFIC_SND.range) {
  const out = [];
  for (const c of cars) {
    if (!trafficRunning(c)) continue;
    const dx = rel(c.x - x), dy = rel(c.y - y);
    if (Math.abs(dx) > range || Math.abs(dy) > range) continue;
    const d = Math.hypot(dx, dy);
    if (d < range) out.push({ c, d });
  }
  return out.sort((p, q) => p.d - q.d).slice(0, n);
}
// each frame (audio.js audioTick)
function tickTrafficAudio(dt, now) {
  if (!actx) return;
  trafficVoices ??= Array.from({ length: TRAFFIC_SND.voices }, trafficVoice);
  const quiet = mode === 'room' || !worldReady;
  const [lx, ly] = quiet ? [0, 0] : worldSoundListener(), near = quiet ? [] : trafficNearest(lx, ly);
  // a car keeps its voice while it's among the nearest (no click as the set changes); new ones take a free one
  const want = new Set(near.map(e => e.c));
  for (const v of trafficVoices) if (v.car && !want.has(v.car)) { v.car = null; v.lastD = null; }
  for (const e of near) if (!trafficVoices.some(v => v.car === e.c)) { const v = trafficVoices.find(q => !q.car); if (v) { v.car = e.c; v.lastD = null; } }
  const inside = !!me && mode === 'drive', [shellK, shellF] = inside ? TRAFFIC_SND.shell : [1, 18000];
  for (const v of trafficVoices) {
    const c = v.car;
    if (!c) { v.out.gain.setTargetAtTime(0, now, 0.15); v.roll.gain.setTargetAtTime(0, now, 0.15); v.sq.gain.setTargetAtTime(0, now, 0.1); engineVoiceOff(v.engine, now); engineVoiceOff(v.tyres, now); v.at = null; continue; }
    drivetrainFromSpeed(c, dt); // (its revs, from its speed and how it's changing: vehicle-physics.js)
    const E = carEngine(c), S = CAR_SOUND[E.sound] || CAR_SOUND.four, rpm = c.rpm || E.idle, x = clamp(rpm / E.red, 0, 1.05), load = clamp(c.load ?? 0, 0, 1);
    const p = worldSoundProfile(c.x, c.y, roadGroundHeight(c.x, c.y) + 0.05, TRAFFIC_SND.range * 1.5, TRAFFIC_SND.ref);
    const vr = v.lastD == null || !(dt > 0) ? 0 : (p.distance - v.lastD) / dt; v.lastD = p.distance; // (closing: negative)
    const dop = clamp(TRAFFIC_SND.sound / (TRAFFIC_SND.sound + vr * TRAFFIC_SND.doppler), 0.8, 1.25);
    const fire = rpm / 60 * E.cyl / 2 * dop, k = 0.05;
    v.main.frequency.setTargetAtTime(fire, now, k); v.sub.frequency.setTargetAtTime(fire / 2, now, k); v.up.frequency.setTargetAtTime(fire * 2, now, k);
    v.subG.gain.setTargetAtTime(S.sub, now, .1); v.upG.gain.setTargetAtTime(S.up * (0.4 + 0.6 * x), now, .1);
    v.amLfo.frequency.setTargetAtTime(rpm / 60 / 2 * dop, now, k); v.amDepth.gain.setTargetAtTime(S.burble * (1 - 0.75 * x), now, .1);
    const cut = Math.min(p.cutoff, shellF, S.lp + S.open * load * (0.3 + 0.7 * x) + fire * 1.5);
    v.lp.frequency.setTargetAtTime(cut, now, 0.08);
    const far = Math.min(p.cutoff, shellF); v.far.frequency.setTargetAtTime(far, now, 0.08); v.tyreFar.frequency.setTargetAtTime(far, now, 0.08);
    const recorded = engineVoice(v.engine, c, E.sound, (rpm - E.idle) / (E.red - E.idle), load, now, dop); v.built.gain.setTargetAtTime(recorded ? 0 : 1, now, .05);
    const sp = Math.abs(c.v || 0), gain = TRAFFIC_SND.level * p.gain * shellK * (0.35 + 0.4 * load + 0.25 * x) * (c.ev || c.patrol ? 1.2 : 1);
    v.out.gain.setTargetAtTime(gain, now, 0.06);
    const roll = TRAFFIC_SND.roll * p.gain * shellK * clamp(sp / 2, 0, 1.2);
    v.roll.gain.setTargetAtTime(roll, now, 0.06); v.rollF.frequency.setTargetAtTime(170 * dop, now, 0.08);
    const squeal = TRAFFIC_SND.squeal * p.gain * shellK * trafficSqueal(c) * (typeof carHardShare === 'function' ? carHardShare(c) : 1);
    v.sq.gain.setTargetAtTime(tyreVoice(v.tyres, squeal > 0 ? trafficSqueal(c) : 0, sp, now, dop, squeal / Math.max(.001, trafficSqueal(c)) / CAR_AUDIO.squeal) ? 0 : squeal, now, 0.05); v.sqF.frequency.setTargetAtTime((950 + 200 * trafficSqueal(c)) * dop + (Math.random() - 0.5) * 50, now, 0.05);
    v.pan.pan.setTargetAtTime(p.pan, now, 0.06);
    v.at = { id: c.id, sound: E.sound, fire, dop, gain, roll, squeal, pan: p.pan, cut, occluded: !!p.occluded, d: p.distance, recorded }; // (what it's heading for: the tests read it)
  }
}
