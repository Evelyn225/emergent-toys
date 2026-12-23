// The car you're in, heard (DRIVING_PLAN.md #10). The engine is built from its revs (c.rpm, vehicle-physics.js
// stepDrivetrain): a sawtooth at the firing rate (rpm / 60 x cylinders / 2), one at half of it under it and one at
// twice it over it, through a lowpass that opens with the throttle and the revs, and a breath of intake noise. Each
// engine has its own character: the four-cylinder's buzz, the V6's smoother hum, the V8's burble (its uneven firing:
// the note throbbing at half the crank's speed, strongest low down), the diesel's clatter (ticks of bright noise on
// every firing, over a low drone), the sports car's rasp, its turbo whistling up with the boost and blowing off when
// you lift, and pops out of the exhaust lifting off high in the revs. The limiter's bounce, the gear changes and
// the burnout are all just the revs. Beside it: the tyres squealing with the slip they're really at (c.slipF /
// c.slipR, only on hard ground: on gravel and grass they scrabble), and the wind, rising with the speed squared.
// Under it all, the tyres rolling, by what each wheel's on (CAR_ROLL): a low hum on the road, a buzz over a bridge's
// steel deck, a drum on boards, a crunch of gravel (crackling, and louder as they scrabble for grip), the swish of
// grass, the hiss of sand; and on a wet road a hiss of spray, a rush through a puddle.
// The engine and the squeal are recordings (car-samples.js); what's built here, from audio.js's noise and oscillators,
// stands in for them until they've loaded, and so for the turbo blowing off, the pops, the rolling and the wind
// (travel-sounds.js). The turbo's whistle and the drumming of boards are always built.
const CAR_SOUND = { // [the sub's share, the upper's, intake noise, the lowpass from / with the throttle (Hz), burble, clatter]
  four: { sub: .3, up: .35, breath: .25, lp: 700, open: 2600, burble: 0, clatter: 0 },
  v6: { sub: .45, up: .2, breath: .2, lp: 600, open: 2000, burble: .12, clatter: 0 },
  v8: { sub: .8, up: .15, breath: .2, lp: 450, open: 1500, burble: .55, clatter: 0 },
  diesel: { sub: .5, up: .1, breath: .15, lp: 380, open: 900, burble: .1, clatter: .55 },
  sport: { sub: .25, up: .5, breath: .35, lp: 1100, open: 4200, burble: .15, clatter: 0, turbo: true, pops: true },
};
const CAR_AUDIO = { squeal: .07, wind: .05, whistle: .018, pop: .16 };
// the rolling: [band centre (Hz), its Q, level at speed, crackle (how much it jumps about), loose (scrabbles when it slips)]
const CAR_ROLL = {
  road: [170, .7, .035, 0, 0], paint: [170, .7, .035, 0, 0], oil: [170, .7, .03, 0, 0], ice: [210, .9, .02, 0, 0],
  metal: [420, 3, .045, .1, 0], wood: [260, 1.6, .05, .35, 0], puddle: [2600, .6, .07, .3, 0],
  gravel: [1900, .8, .07, .8, 1], grass: [650, .6, .045, .25, 1], sand: [1300, .5, .04, .2, 1],
};
const CAR_HISS = .045; // a wet road's spray, flat out
let carSnd = null, carPopT = 0, carPops = 0, carLoadWas = 0, carBoost = 0, carBlown = false;
function carSoundNodes() {
  if (carSnd) return carSnd;
  const n = {}, osc = (type, f) => { const o = actx.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; }, gain = v => { const g = actx.createGain(); g.gain.value = v; return g; };
  n.out = gain(0); n.out.connect(ambBus);
  n.built = gain(1); n.built.connect(n.out); n.engine = newEngineVoice(n.out); // (the built engine, faded out for the recorded one)
  n.lp = filt('lowpass', 600, 1.2);
  n.am = gain(1); n.lp.connect(n.am).connect(n.built); // (the burble's throb)
  n.amLfo = osc('sine', 10); n.amDepth = gain(0); n.amLfo.connect(n.amDepth).connect(n.am.gain);
  n.main = osc('sawtooth', 30); n.main.connect(n.lp);
  n.sub = osc('square', 15); n.subG = gain(.3); n.sub.connect(n.subG).connect(n.lp);
  n.up = osc('sawtooth', 60); n.upG = gain(.3); n.up.connect(n.upG).connect(n.lp);
  n.breathF = filt('bandpass', 300, 1); n.breathG = gain(0); chain(noiseSrc(), n.breathF, n.breathG, n.built);
  // the diesel's clatter: bright noise, gated by a square wave at the firing rate
  n.clatF = filt('bandpass', 2600, 2); n.clatAm = gain(1); n.clatG = gain(0); chain(noiseSrc(1.3), n.clatF, n.clatAm, n.clatG, n.built);
  n.clatLfo = osc('square', 20); n.clatLfo.connect(n.clatAm.gain);
  // the turbo's whistle
  n.whistle = osc('sine', 2500); n.whistleG = gain(0); n.whistle.connect(n.whistleG).connect(n.out);
  // the tyres: a resonant band of noise and a tone wavering over it, on the effects bus
  n.sq = gain(0); n.sq.connect(sfxBus); n.tyres = newEngineVoice(sfxBus);
  n.sqF = filt('bandpass', 1100, 7); chain(noiseSrc(), n.sqF, n.sq);
  n.sqTone = osc('triangle', 1150); n.sqToneG = gain(.35); n.sqTone.connect(n.sqToneG).connect(n.sq);
  n.sqWob = osc('sine', 7); n.sqWobG = gain(25); n.sqWob.connect(n.sqWobG).connect(n.sqTone.frequency);
  // the tyres rolling (CAR_ROLL), and the wet road's hiss of spray
  n.roll = gain(0); n.roll.connect(sfxBus); n.rollF = filt('bandpass', 170, .7); chain(noiseSrc(0.9), n.rollF, n.roll);
  n.hiss = gain(0); n.hiss.connect(sfxBus); n.hissF = filt('highpass', 2400, .5); chain(noiseSrc(1.1), n.hissF, n.hiss);
  // the wind past the car
  n.wind = gain(0); n.wind.connect(ambBus); n.windF = filt('bandpass', 700, .5); chain(noiseSrc(0.8), n.windF, n.wind);
  return carSnd = n;
}
// what share of the car's wheels are on hard ground (the squeal's: off the road the tyres don't sing)
const carHardShare = c => c.surf ? c.surf.filter(k => k !== 'grass' && k !== 'gravel' && k !== 'sand').length / 4 : 1;
// the tyres rolling this frame: each wheel's ground mixed (the band's centre and Q weighted by how loud each is), up
// with the speed; the loose ground louder as they slip on it; the crackle a random jump frame to frame. And the hiss:
// how wet the road is, with the speed. Returns { gain, f, q, hiss, kinds } (kinds: the wheels' share of each ground)
function carRollMix(c, sp, slip = 0, recorded = null) { // (recorded: the kinds of ground a recording's playing for, left out)
  const kinds = {}, surf = c.surf || ['road', 'road', 'road', 'road'];
  for (const k of surf) kinds[k] = (kinds[k] || 0) + 0.25;
  const up = clamp(sp / 2, 0, 1.2) * (c.flying ? 0 : 1), scrabble = clamp((slip - 0.9) / 0.6, 0, 1);
  let gain = 0, lf = 0, q = 0, w = 0;
  for (const [k, share] of Object.entries(kinds)) {
    if (recorded?.has(k)) continue;
    const [f, Q, level, crackle, loose] = CAR_ROLL[k] || CAR_ROLL.road;
    const g = share * level * (1 + loose * scrabble * 1.5) * (1 - crackle * 0.5 + crackle * Math.random());
    gain += g; lf += Math.log(f) * g; q += Q * g; w += g;
  }
  const water = clamp(Math.max(typeof wet === 'number' ? wet : 0, (typeof rain === 'number' ? rain : 0) * 0.65), 0, 1);
  return { gain: gain * up, f: w ? Math.exp(lf / w) : 170, q: w ? q / w : .7, hiss: CAR_HISS * water * clamp(sp / 2.5, 0, 1.2) * (c.flying ? 0 : 1), kinds };
}
// one frame of it: c the car you're in (null: out of one, it all fades), level the mix's engine level
function tickCarAudio(c, dt, now, level) {
  if (!actx) return;
  const n = carSoundNodes(), off = t => { for (const g of [n.out, n.sq, n.wind, n.roll, n.hiss]) g.gain.setTargetAtTime(0, now, t); };
  if (!c || c.wrecked || mode === 'room') { off(0.15); engineVoiceOff(n.engine, now); engineVoiceOff(n.tyres, now); carBoost = 0; n.at = null; return; }
  drivetrainFromSpeed(c, dt); // (a car not on the tyre model this frame, the cab you're in: its revs from its speed)
  const E = carEngine(c), S = CAR_SOUND[E.sound] || CAR_SOUND.four, rpm = c.rpm || E.idle, x = clamp(rpm / E.red, 0, 1.05), load = clamp(c.load ?? 0, 0, 1);
  const fire = rpm / 60 * E.cyl / 2, k = 0.04; // (the firing rate, Hz)
  n.main.frequency.setTargetAtTime(fire, now, k); n.sub.frequency.setTargetAtTime(fire / 2, now, k); n.up.frequency.setTargetAtTime(fire * 2, now, k);
  n.subG.gain.setTargetAtTime(S.sub, now, .1); n.upG.gain.setTargetAtTime(S.up * (0.4 + 0.6 * x), now, .1);
  n.lp.frequency.setTargetAtTime(S.lp + S.open * load * (0.3 + 0.7 * x) + fire * 1.5, now, 0.06);
  n.breathF.frequency.setTargetAtTime(fire * 3, now, k); n.breathG.gain.setTargetAtTime(S.breath * (0.3 + 0.7 * load) * x, now, .08);
  n.amLfo.frequency.setTargetAtTime(rpm / 60 / 2, now, k); n.amDepth.gain.setTargetAtTime(S.burble * (1 - 0.75 * x), now, .1);
  n.clatLfo.frequency.setTargetAtTime(fire, now, k); n.clatG.gain.setTargetAtTime(S.clatter * (1 - 0.5 * x) * (0.6 + 0.4 * load), now, .1);
  const recorded = engineVoice(n.engine, c, E.sound, (rpm - E.idle) / (E.red - E.idle), load, now); n.built.gain.setTargetAtTime(recorded ? 0 : 1, now, .05);
  n.out.gain.setTargetAtTime(level * (0.45 + 0.35 * load + 0.2 * x) * carStartShare(c, now), now, 0.05); // (the starter turning: car-shots.js)
  // the turbo: spooling up with the throttle and the revs, blowing off when you lift
  if (S.turbo || E.turbo) { // (or a turbo kit fitted: car-tuning.js)
    TURBO_BLOW.forEach(carFile);
    const want = load * clamp((x - 0.3) / 0.5, 0, 1);
    if (load > 0.5 || carBoost < 0.2) carBlown = false;
    if (carBoost > 0.45 && want < 0.1 && !carBlown && !(carBlown = !!carShot(TURBO_BLOW, 0.32 * carBoost * level / 0.06, { dest: ambBus }))) burst(now, 0.35, [filt('highpass', 1800), filt('bandpass', 3500, 0.7)], 0.12 * carBoost * level / 0.06, 0);
    carBoost += (want - carBoost) * Math.min(1, dt * (want > carBoost ? 1.6 : 6));
    n.whistle.frequency.setTargetAtTime(1600 + 4200 * carBoost, now, 0.08); n.whistleG.gain.setTargetAtTime(CAR_AUDIO.whistle * carBoost, now, 0.08);
  } else n.whistleG.gain.setTargetAtTime(0, now, 0.1);
  // pops: lifting off high in the revs (the sports car; now and then the V8)
  const pops = S.pops || E.sound === 'v8'; if (pops) EXHAUST_POPS.forEach(carFile);
  if (pops && carLoadWas > 0.6 && load < 0.1 && x > 0.55 && Math.random() < (S.pops ? 1 : 0.35)) { carPops = 2 + Math.floor(Math.random() * 4); carPopT = 0.05; if (carShot(EXHAUST_POPS, 0.38 * Math.min(1, level / 0.06), { dest: ambBus })) carPops = 0; } // (the recording's a run of them already)
  if (carPops > 0 && (carPopT -= dt) <= 0) {
    carPops--; carPopT = 0.06 + Math.random() * 0.12;
    burst(now, 0.06, [filt('lowpass', 900 + Math.random() * 600)], CAR_AUDIO.pop * Math.min(1, level / 0.06), (Math.random() - 0.5) * 0.2);
  }
  carLoadWas = load;
  // the tyres
  const sp = Math.abs(c.v || 0), slip = c.burn ? 2 : Math.max(c.slipF || 0, c.slipR || 0);
  const squeal = clamp((slip - 1.05) / 0.8, 0, 1) * clamp((sp + (c.burn ? 1 : 0)) / 0.4, 0, 1) * carHardShare(c) * (c.flying ? 0 : 1);
  n.sq.gain.setTargetAtTime(tyreVoice(n.tyres, squeal, sp, now) ? 0 : CAR_AUDIO.squeal * squeal, now, 0.05);
  n.sqF.frequency.setTargetAtTime(950 + 300 * squeal + (Math.random() - 0.5) * 60, now, 0.05); n.sqTone.frequency.setTargetAtTime(1000 + 250 * squeal, now, 0.08);
  const all = carRollMix(c, sp, slip), rec = roadSound(c, all, sp, slip, now), roll = { ...all, built: rec.kinds.size ? carRollMix(c, sp, slip, rec.kinds) : all, rec };
  n.roll.gain.setTargetAtTime(roll.built.gain, now, 0.04); n.rollF.frequency.setTargetAtTime(roll.built.f, now, 0.08); n.rollF.Q.setTargetAtTime(roll.built.q, now, 0.08);
  n.hiss.gain.setTargetAtTime(rec.wet ? 0 : roll.hiss, now, 0.15);
  // the wind
  n.wind.gain.setTargetAtTime(rec.wind ? 0 : CAR_AUDIO.wind * Math.min(1.5, (sp / 3) ** 2), now, 0.2); n.windF.frequency.setTargetAtTime(500 + sp * 250, now, 0.2);
  n.at = { fire, rpm, sound: E.sound, squeal, wind: Math.min(1.5, (sp / 3) ** 2), boost: carBoost, pops: carPops, roll, recorded }; // (what it's heading for this frame: the tests read it)
}
