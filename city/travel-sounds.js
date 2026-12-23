// ===== the rest of what's recorded (bought, and kept in the file store with the engines: car-samples.js): the tyres on
// the road and the wind past the car, the trains, the aeroplanes, a race's countdown and the auto shop at work. As with
// the others, what was there before plays until a recording is in, or if it never comes.
//
// ---- loops: anything that goes on as long as something's happening. Say every tick how each should sound; one nobody
// spoke for that tick fades out by itself (tickSoundLoops, the end of audio.js audioTick), and is let go a second later
const soundLoops = new Map(); let soundLoopTick = 0;
function soundLoop(key, name, gain, now, { rate = 1, cutoff = 18000, pan = 0, dest = sfxBus } = {}) {
  const buf = carFile(name); if (!buf) return false;
  let v = soundLoops.get(key);
  if (!v) {
    if (gain < .0005) return true;
    const lp = filt('lowpass', cutoff), p = actx.createStereoPanner(), l = carLoopStart(buf, lp); chain(lp, p, dest);
    l.s.playbackRate.value = rate; p.pan.value = pan; soundLoops.set(key, v = { l, lp, p, name });
  }
  v.tick = soundLoopTick; if (gain >= .0005) v.last = now; v.at = gain;
  v.l.g.gain.setTargetAtTime(gain, now, .08); v.l.s.playbackRate.setTargetAtTime(rate, now, .1); v.lp.frequency.setTargetAtTime(cutoff, now, .1); v.p.pan.setTargetAtTime(pan, now, .08);
  return true;
}
function tickSoundLoops(now) {
  for (const [key, v] of soundLoops) {
    if (v.tick !== soundLoopTick) { v.l.g.gain.setTargetAtTime(0, now, .1); v.at = 0; }
    if (v.at < .0005 && now - v.last > 1) { const { l, lp, p } = v; carLoopsStop([l], now); const done = l.s.onended; l.s.onended = () => { done(); lp.disconnect(); p.disconnect(); }; soundLoops.delete(key); }
  }
  soundLoopTick++;
}
const hushSoundLoops = () => { for (const v of soundLoops.values()) v.l.g.gain.setTargetAtTime(0, actx.currentTime, .04); };

// ---- the tyres on the road, by what each wheel's on, and the wind past the car (car-audio.js)
const ROAD_LOOPS = { // [the recording, how loud at 72 km/h]
  road: ['asphalt_roll_loop', .12], paint: ['asphalt_roll_loop', .12], oil: ['asphalt_roll_loop', .1], ice: ['asphalt_roll_loop', .06],
  metal: ['metal_bridge_roll_loop', .16], gravel: ['gravel_roll_loop', .3], grass: ['grass_roll_loop', .2], sand: ['sand_roll_loop', .2], puddle: ['wet_road_roll_loop', .3],
}; // (boards have none: those stay built)
const ROAD_SND = { wet: .3, wind: .24, splash: .5, splashV: .8 };
const PUDDLES = ['puddle_splash_01', 'puddle_splash_02', 'puddle_splash_03'], TURBO_BLOW = ['turbo_blow_off_01', 'turbo_blow_off_02'], EXHAUST_POPS = ['backfire_01', 'backfire_02', 'backfire_03', 'backfire_04'];
let puddleWas = false, puddleT = -9;
// roll: carRollMix's. Returns what's recorded, so the built sound leaves it out: { kinds, wet, wind }
function roadSound(c, roll, sp, slip, now) {
  const up = c.flying ? 0 : clamp(sp / 2, 0, 1.2), scrabble = clamp((slip - .9) / .6, 0, 1), rate = clamp(.75 + .13 * sp, .75, 1.35), loud = {}, kinds = new Set();
  for (const [k, share] of Object.entries(roll.kinds)) { const L = ROAD_LOOPS[k]; if (L) loud[L[0]] = (loud[L[0]] || 0) + share * L[1] * (1 + CAR_ROLL[k][4] * scrabble * 1.5) * up; }
  const wetness = roll.hiss / CAR_HISS; if (wetness > 0) loud.wet_road_roll_loop = (loud.wet_road_roll_loop || 0) + ROAD_SND.wet * wetness;
  const inLoop = {}; for (const [name, gain] of Object.entries(loud)) inLoop[name] = soundLoop('road ' + name, name, gain, now, { rate });
  for (const k in roll.kinds) if (ROAD_LOOPS[k] && inLoop[ROAD_LOOPS[k][0]]) kinds.add(k);
  const inPuddle = !!roll.kinds.puddle && !c.flying; if (roll.hiss > 0 || inPuddle) PUDDLES.forEach(carFile);
  if (inPuddle && !puddleWas && sp > ROAD_SND.splashV && now - puddleT > .6) { puddleT = now; carShot(PUDDLES, ROAD_SND.splash * clamp(sp / 3, .3, 1)); }
  puddleWas = inPuddle;
  const w = Math.min(1.5, (sp / 3) ** 2) * ROAD_SND.wind, fast = clamp((sp - 1.5) / 1.5, 0, 1), slow = !!carFile('wind_slow_loop') && !!carFile('wind_fast_loop');
  if (slow) { const o = { rate: clamp(.85 + .06 * sp, .85, 1.2), dest: ambBus }; soundLoop('wind slow', 'wind_slow_loop', w * Math.cos(fast * Math.PI / 2), now, o); soundLoop('wind fast', 'wind_fast_loop', w * Math.sin(fast * Math.PI / 2), now, o); }
  return { kinds, wet: !!inLoop.wet_road_roll_loop, wind: slow };
}

// ---- the trains: the subway from its platform and in the carriage, the el from its platforms, aboard and in the street
const TRAIN_SND = { clack: .55, ride: .4, squeal: .3, open: .5, close: .6, warn: .22, el: [16, 3], squealFor: 3.1, warnAt: 2.4, closeAt: .9 }; // levels; the el's heard from [this far, falling off from here]; seconds before it stops, and before it leaves
const TRAIN_FILES = { squeal: 'train_brake_squeal', open: 'train_doors_open', close: 'train_doors_close', warn: 'train_door_warning' };
let trainWas = null;
// k: how fast it's going, 0 to 1
function trainLoops(key, k, near, now, o = {}) {
  const rate = .6 + .5 * k, on = near * Math.sqrt(k);
  const a_ = soundLoop(key + ' clack', 'train_clack_loop', TRAIN_SND.clack * on, now, { ...o, rate }), b = soundLoop(key + ' ride', 'metro_ride_loop', TRAIN_SND.ride * on, now, { ...o, rate });
  return a_ && b;
}
const trainShot = (what, near = 1, spatial = null) => near > .01 && carShot([TRAIN_FILES[what]], TRAIN_SND[what] * near, { spatial, rate: 1 });
// what a train did since the last tick, from how long until it stops (while it's moving) or leaves (while it's stood there)
function trainCues(was, t) {
  const S = TRAIN_SND, past = at => was.left > at && t.left <= at && was.left - t.left < .5, out = [];
  if (!t.stopped && !was.stopped && past(S.squealFor)) out.push('squeal');
  if (t.stopped && !was.stopped) out.push('open');
  if (t.stopped && was.stopped) { if (past(S.warnAt)) out.push('warn'); if (past(S.closeAt)) out.push('close'); }
  return out;
}
// each tick (audio.js); trains: the el's. True while their recordings carry it (the built rumble drops back under them)
function tickTrainSounds(now, trains) {
  const was = trainWas; trainWas = null;
  if (dream) return false;
  const files = () => Object.values(TRAIN_FILES).forEach(carFile);
  if (mode === 'room' && (room.kind === 'station' || room.kind === 'train')) {
    files();
    if (room.kind === 'train' && room.dest != null) { // riding: it pulls away as you choose, and you're there in nine seconds
      const left = room.rideT, k = clamp(left / 2, 0, 1) * clamp((9 - left) / 2, 0, 1); trainWas = { room, riding: true, left };
      if (was?.room === room && !was.riding) trainShot('close');
      if (was?.riding && was.left > TRAIN_SND.squealFor && left <= TRAIN_SND.squealFor) trainShot('squeal', .7);
      return trainLoops('subway', k, 1, now);
    }
    // stood at the platform, or coming in and going out: TRAIN_CYCLE's six seconds in, twelve stopped, six out
    const p = trainPhase(room), t = p < 6 ? { stopped: false, left: 6 - p } : p < 18 ? { stopped: true, left: 18 - p } : { stopped: false, left: 99 }, aboard = room.kind === 'train';
    trainWas = { room, ...t };
    if (was?.riding && room.kind === 'station') trainShot('open');
    else if (was?.room === room) for (const cue of trainCues(was, t)) if (!aboard || cue !== 'squeal') trainShot(cue);
    if (aboard || p >= 24 || t.stopped) return aboard && !!carFile('metro_ride_loop');
    const k = p < 6 ? 1 - p / 6 : (p - 18) / 6, vx = trainX(room) - px, vy = ST_TRACK - py, d = Math.hypot(Math.max(0, Math.abs(vx) - SUBWAY_CAR.spacing), vy); // (from its nearest carriage)
    return trainLoops('subway', k, 1 / (1 + (d / 12) ** 2), now, { pan: clamp((-Math.sin(a) * vx + Math.cos(a) * vy) / (Math.hypot(vx, vy) || 1), -.9, .9), cutoff: 14000 / (1 + d / 15) });
  }
  if (mode === 'room') return false;
  const riding = mode === 'el' && ride ? elRiding() : null, speed = t => t.stopped ? 0 : 4 * (t.left / HOP_T) * (1 - t.left / HOP_T); // (smooth()'s slope: up to speed halfway)
  if (riding) {
    files(); trainWas = { ride, stopped: riding.stopped, left: riding.left };
    if (was?.ride === ride) for (const cue of trainCues(was, riding)) trainShot(cue, cue === 'squeal' ? .7 : 1);
    return trainLoops('el', speed(riding), 1, now);
  }
  let heard = false; const seen = {};
  for (const t of trains) {
    const half = EL_CARS * EL_CAR_LEN / 2, x = worldCoord(t.x + clamp(rel(px - t.x), -half, half)), y = EL_TRACK[t.tr], [range, ref] = TRAIN_SND.el;
    if (Math.abs(rel(x - px)) > range || Math.abs(rel(y - py)) > range) continue;
    files(); const id = t.tr + ':' + t.k, s = worldSoundProfile(x, y, EL_TOP + .1, range, ref); seen[id] = { stopped: t.stopped, left: t.left };
    if (was?.el?.[id]) for (const cue of trainCues(was.el[id], t)) trainShot(cue, s.gain, s);
    if (trainLoops('el ' + id, speed(t), s.gain, now, { pan: s.pan, cutoff: s.cutoff })) heard = true;
  }
  trainWas = { el: seen }; return heard;
}

// ---- the aeroplanes: the one you're flying, and any others about: the airliners coming and going, the interceptors, one
// you've bailed out of. A jet is one recording played twice, a little apart, so you don't hear it come round
const PLANE_SND = { prop: ['propeller_plane_loop', .7, .55], jet: ['jet_engine_loop', .7, .55], airliner: ['jet_engine_loop', .55, .4] }; // [the recording, its rate shut off, and how much faster flat out]
const PLANE_LEVEL = { mine: 5, others: .8, range: [70, 5] }, AIRLINER_THRUST = { push: .1, taxi: .2, roll: 1, climb: .9, approach: .35, rollout: .7 };
const planeWas = new WeakMap();
function planeLoop(key, type, th, gain, now, { bend = 1, ...o } = {}) {
  const [name, r0, r1] = PLANE_SND[type] || PLANE_SND.jet, rate = (r0 + r1 * clamp(th, 0, 1)) * bend;
  if (type === 'prop') return soundLoop(key, name, gain, now, { ...o, rate });
  return soundLoop(key + ' a', name, gain * .7, now, { ...o, rate }) && soundLoop(key + ' b', name, gain * .7, now, { ...o, rate: rate * .93 });
}
// level: the mix's for the engine of the one you're in. True once yours is the recording
function tickPlaneSounds(dt, now, level) {
  const mine = pilot && !PLANE_TYPES[pilot.type].heli ? planeLoop('plane mine', pilot.type, pilot.throttle || 0, level * PLANE_LEVEL.mine, now, { dest: ambBus }) : false;
  if (dream) return mine;
  const other = (c, id, type, th, share) => {
    const [range, ref] = PLANE_LEVEL.range, was = planeWas.get(c), s = worldSoundProfile(c.x, c.y, c.z, range, ref); if (s.distance > range) return void planeWas.delete(c);
    const away = was && dt > 0 ? clamp((s.distance - was.d) / dt, -15, 15) : 0, v = was ? was.v + (away - was.v) * Math.min(1, dt * 5) : 0; planeWas.set(c, { d: s.distance, v }); // (going away or coming at you: its note bends)
    planeLoop('plane ' + id, type, th, s.gain * share * PLANE_LEVEL.others, now, { pan: s.pan, cutoff: s.cutoff, bend: clamp(34 / (34 + v), .7, 1.5) });
  };
  for (const c of aircraft) {
    if (c === pilot || PLANE_TYPES[c.type].heli || c.wrecked || c.ditched) continue;
    const th = airline(c) ? AIRLINER_THRUST[c.state] : c.state === 'abandoned' ? .4 : 0;
    if (th) other(c, c.id, c.type, th, .25 + .75 * th);
  }
  fighters.forEach(f => other(f, 'fighter ' + f.id, 'jet', 1, .8));
  return mine;
}

// ---- a race's countdown (race-ui.js), and the auto shop fitting what you chose (garage-ui.js)
const RACE_SHOTS = { beep: ['countdown_beep', .2], go: ['countdown_go', .2] };
const raceShot = cue => !!RACE_SHOTS[cue] && !!carShot([RACE_SHOTS[cue][0]], RACE_SHOTS[cue][1], { rate: 1 });
const raceShotsReady = () => { for (const [name] of Object.values(RACE_SHOTS)) carFile(name); };
const WRENCH = ['impact_wrench_01', 'impact_wrench_02'], SHOP_LEVEL = { wrench: .4, open: .7, close: .7, spray: .06 };
const SHOP_WORK = { tyres: 'wrench', springs: 'wrench', brakes: 'wrench', diff: 'wrench', rims: 'wrench', wing: 'wrench', kit: 'wrench', engine: 'bonnet', turbo: 'bonnet', gears: 'bonnet', stripe: 'spray', paint: 'spray' };
let shopWork = [];
const shopReady = () => { if (actx) [...WRENCH, 'hood_open', 'hood_close'].forEach(carFile); };
// part: the slot or the look it's for. One job at a time: a new one cuts the last short
function shopSound(part) {
  if (!actx) return;
  const now = actx.currentTime, kind = SHOP_WORK[part], L = SHOP_LEVEL; for (const v of shopWork) v?.g.gain.setTargetAtTime(0, now, .03); shopWork = [];
  if (kind === 'wrench') shopWork = [carShot(WRENCH, L.wrench)];
  else if (kind === 'bonnet') shopWork = [carShot(['hood_open'], L.open), carShot(WRENCH, L.wrench, { when: .8 }), carShot(['hood_close'], L.close, { when: 2.2 })];
  else if (kind === 'spray') for (const [when, len] of [[0, .35], [.45, .3], [.85, .5]]) burst(now + when, len, [filt('highpass', 3800, .7)], L.spray);
  else sfxUse('click');
}
