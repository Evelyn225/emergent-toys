// ===== the recorded one-offs of a car: crashes, doors, the engine starting and stopping, the horns (bought, and kept
// in the file store with the engines: car-samples.js). They're fetched when there's a car within reach, and until one
// is in, or if it never comes, what was there before plays instead: carShot says so by returning null.
const CAR_SHOTS = { // what's played: [its recordings, how loud]
  car: [['crash_car_01', 'crash_car_02', 'crash_car_03'], 1], side: [['crash_side_01', 'crash_side_02'], .9], wall: [['crash_wall_01', 'crash_wall_02', 'crash_wall_03'], .95],
  heavy: [['crash_heavy_01', 'crash_heavy_02'], .9], bump: [['fender_bender_01', 'fender_bender_02', 'fender_bender_03'], .9], swipe: [['side_swipe_01', 'side_swipe_02'], .7],
  body: [['body_hit_01', 'body_hit_02', 'body_hit_03', 'body_hit_04'], 1], glass: [['windscreen_shatter_01', 'windscreen_shatter_02'], .8],
  open: [['door_open_01', 'door_open_02', 'door_open_03'], .5], shut: [['door_close_01', 'door_close_02', 'door_close_03'], .55], truckOpen: [['truck_door_open'], .5], truckShut: [['truck_door_close'], .5],
  blast: [['car_explosion_01', 'car_explosion_02'], 1],
};
const CAR_CRASH = { bump: .2, heavy: 2, again: .25, range: [9, 1] }; // units/s: a bump from here, a heavy one from here; seconds before the same car sounds again (unless it's harder); heard from afar
const CAR_START = { door: .4, crank: .3, lead: .5, rise: .4, level: 1.6, caught: { car: .8, sports_car: .8, muscle_car: .7, van: .9, truck: .9 } }; // seconds: the door shut, the starter, how much of it before it catches (at caught, in the recording), the engine coming in; how loud, against its idle
const CAR_SCRAPE_SND = .16;
const CAR_HORNS = { car: ['car_horn_long', 414], truck: ['truck_horn_long', 220] }; // [the recording, its lower note]
let carShotsAsked = 0, carDoorWas = null, carStarting = null, carGrind = null; const carEngineOff = new WeakSet(), carCrashed = new WeakMap(), hornLoops = {};
// one of them, through dest: { s, g }, or null if it isn't in. spatial: from worldSoundProfile
function carShot(names, gain, { when = 0, spatial = null, rate = .95 + Math.random() * .1, offset = 0, dest = sfxBus } = {}) {
  const buf = actx && carFile(pick(names)); if (!buf) return null;
  const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain;
  if (spatial) { const pan = actx.createStereoPanner(); pan.pan.value = spatial.pan; shot(s, filt('lowpass', spatial.cutoff), g, pan, dest); } else shot(s, g, dest);
  s.start(actx.currentTime + when + (spatial?.delay || 0), offset); return { s, g };
}
const carShotPlay = (kind, gain, o) => carShot(CAR_SHOTS[kind][0], gain * CAR_SHOTS[kind][1], o);
// what a crash sounds like: into 'car', 'wall' or 'body', this hard (units/s lost), along (nx, ny)
function carCrashKind(c, impact, into, nx, ny) {
  if (into === 'body') return 'body';
  if (impact < CRASH_V) return 'bump';
  if (impact >= CAR_CRASH.heavy) return 'heavy';
  const nose = nx == null ? 1 : Math.abs(nx * c.hx + ny * c.hy), along = Math.abs(c.v || 0);
  return nose > .5 ? into : along > impact * 1.5 ? 'swipe' : 'side';
}
// a crash, heard: c's, yours or anybody's. Yours with no recording in: the old crash for a real one, a soft thud below it
function carCrashSound(c, impact, into, nx, ny) {
  if (!actx || !(impact >= CAR_CRASH.bump)) return;
  const was = carCrashed.get(c); if (was && T >= was.t && T - was.t < CAR_CRASH.again && impact < was.impact * 1.3) return;
  carCrashed.set(c, { t: T, impact });
  const mine = c === me, kind = carCrashKind(c, impact, into, nx, ny), p = mine ? null : worldSoundProfile(c.x, c.y, roadGroundHeight(c.x, c.y) + .05, ...CAR_CRASH.range);
  if (p && p.gain < .01) return;
  const level = into === 'body' ? clamp(.25 + impact * .12, .25, .6) : impact < CRASH_V ? .15 + .35 * impact : clamp(.45 + (impact - CRASH_V) * .3, .45, .85);
  if (carShotPlay(kind, level * (p ? p.gain * (me && mode === 'drive' ? .75 : 1) : 1), { spatial: p }) || !mine) return kind;
  if (into === 'body') { tone(actx.currentTime, 60, .18, .12 * Math.min(1, impact / 3)); playClip('crash', .2); }
  else if (impact > CRASH_V) playClip('crash', clamp(.3 + (impact - CRASH_V) * .35, .3, .8));
  else tone(actx.currentTime, 70, .12, .08 * impact);
  return kind;
}
// something blowing up at (x, y, z), heard out to range: { p: where it's heard from, recorded: whether the recording is in }
// (if not, the old crash plays, and the caller's own thump and roar carry it)
function blastSound(x, y, z, range, reference) {
  const p = worldSoundProfile(x, y, z, range, reference), recorded = p.gain > .001 && !!carShotPlay('blast', p.gain, { spatial: p });
  if (!recorded && p.gain > .001) playClip('crash', p.gain, actx.currentTime + p.delay, p);
  return { p, recorded };
}
// ---- sirens (audio.js tickSirens): which recording an emergency vehicle's is, d units from you, and how loud. A cruiser
// wails, and switches to the quick yelp once it's close behind you in a chase (and back when you've pulled well clear)
const CAR_SIRENS = { police: ['police_wail_loop', .8], yelp: ['police_yelp_loop', .8], amb: ['ambulance_loop', .95], fire: ['fire_truck_loop', .95] }, SIREN_YELP = [5, 8];
function sirenRecording(c, d) {
  if (c.kind === 'police') c.yelping = !!c.pursuit && c !== me && d < SIREN_YELP[c.yelping ? 1 : 0];
  const [name, level] = CAR_SIRENS[c.kind === 'police' && c.yelping ? 'yelp' : c.kind] || CAR_SIRENS.police, buffer = carFile(name);
  return buffer && { name, level, buffer };
}
// your car dragging along something, this step
function carScrapeSound(sp) {
  if (!actx) return;
  if (carFile('guardrail_scrape_loop')) carGrind = { ...carGrind, t: T, k: Math.min(1, sp / 2) };
  else tone(actx.currentTime, 140 + Math.random() * 60, .05, .02 * Math.min(1, sp / 2), 'sawtooth');
}
// the engine's share of its own sound while the starter turns: nothing, then in as it catches
const carStartShare = (c, now) => !carStarting || carStarting.c !== c ? 1 : clamp((now - carStarting.caught) / CAR_START.rise, 0, 1);
const carTruck = c => /^(truck|van)$/.test(carPackOf(c, carEngine(c).sound)[0]);
// getting in and out, told from one frame to the next, however it came about: a door open and shut, and at the wheel of
// a car that was standing with its engine off, the engine started (and stopped when you leave it)
function carDoorsStep(now, level) {
  const at = me && (mode === 'drive' || mode === 'taxi') ? { c: me, mode } : null, was = carDoorWas; carDoorWas = at || { c: null };
  if (!was || was.c === (at?.c ?? null)) return;
  if (at && !was.c) {
    const c = at.c, big = carTruck(c); carShotPlay(big ? 'truckOpen' : 'open', 1); carShotPlay(big ? 'truckShut' : 'shut', 1, { when: CAR_START.door });
    if (at.mode === 'drive' && carEngineOff.has(c) && !c.wrecked) {
      const [pack, rate] = carPackOf(c, carEngine(c).sound), lead = CAR_START.caught[pack] - CAR_START.lead;
      const v = carShot([pack + '_start'], level * .45 * CAR_START.level * CAR_PACKS[pack].gain, { when: CAR_START.crank, offset: lead, rate, dest: ambBus });
      carStarting = v && { c, v, caught: now + CAR_START.crank + CAR_START.lead / rate };
    }
  } else if (!at) {
    const c = was.c; if (carStarting) { carStarting.v.g.gain.setTargetAtTime(0, now, .05); carStarting = null; }
    if (mode !== 'walk' || c.wrecked || body.down || Math.hypot(rel(c.x - px), rel(c.y - py)) > 1) return;
    const big = carTruck(c), rolling = Math.abs(c.v || 0) > .05; carShotPlay(big ? 'truckOpen' : 'open', 1);
    if (rolling) return; // (bailing out: nobody shuts it)
    carShotPlay(big ? 'truckShut' : 'shut', 1, { when: .55 });
    if (was.mode === 'drive' && !c.wrecked) { const [pack, rate] = carPackOf(c, carEngine(c).sound); carShot([pack + '_stop'], level * .45 * CAR_START.level * CAR_PACKS[pack].gain, { rate, dest: ambBus }); }
  }
}
// each frame (audio.js), before the car's own sound; level the engine's
function tickCarShots(now, level) {
  if (!actx) return;
  if (now - carShotsAsked > .5 || now < carShotsAsked) { // the recordings asked for, once there's a car within reach
    carShotsAsked = now;
    if (me || mode === 'walk' && cars.some(c => Math.abs(rel(c.x - px)) < 1.5 && Math.abs(rel(c.y - py)) < 1.5)) {
      for (const [names] of Object.values(CAR_SHOTS)) names.forEach(carFile);
      for (const p in CAR_PACKS) { carFile(p + '_start'); carFile(p + '_stop'); }
      for (const [name] of Object.values(CAR_HORNS)) carFile(name);
      carFile('guardrail_scrape_loop'); carFile('car_alarm_loop');
    }
  }
  carDoorsStep(now, level);
  for (const c of cars) if (c !== me) { if (c.parked && Math.abs(c.v || 0) < .02) carEngineOff.add(c); else carEngineOff.delete(c); }
  if (carStarting) { // (the recording runs on into an idle: out of the way once you put your foot down)
    if ((me?.load || 0) > .1 && now > carStarting.caught && !carStarting.out) { carStarting.out = true; carStarting.v.g.gain.setTargetAtTime(0, now, .12); }
    if (now > carStarting.caught + 2) carStarting = null;
  }
  if (carGrind) {
    const on = me && mode === 'drive' && T >= carGrind.t && T - carGrind.t < .12; carGrind.loop ??= carLoopStart(carFile('guardrail_scrape_loop'), sfxBus);
    carGrind.loop.g.gain.setTargetAtTime(on ? CAR_SCRAPE_SND * carGrind.k : 0, now, on ? .03 : .06); carGrind.loop.s.playbackRate.setTargetAtTime(.85 + .3 * carGrind.k, now, .1);
    if (on) carGrind.last = now; else if (now - (carGrind.last ?? now - 9) > .5) { carLoopsStop([carGrind.loop], now); carGrind = null; }
  }
}
// ---- the horns: a blast has to last as long as it's held, so the steady middle of the recording goes round, cut where
// the wave meets itself best and faded across the join
function hornLoop(name) {
  if (hornLoops[name]) return hornLoops[name];
  const src = carFile(name); if (!src) return null;
  const r = src.sampleRate, d = src.getChannelData(0), from = Math.round(.25 * r), fade = Math.round(.03 * r), most = Math.min(d.length - from - fade - Math.round(.3 * r), Math.round(1.1 * r)), least = Math.round(most * .9);
  if (most < fade * 4) return null;
  let L = most, best = -Infinity;
  for (let n = least; n <= most; n++) { let s = 0; for (let i = 0; i < fade; i += 4) s += d[from + i] * d[from + n + i]; if (s > best) { best = s; L = n; } }
  const out = actx.createBuffer(1, L, r), o = out.getChannelData(0);
  for (let i = 0; i < L; i++) { const k = i < fade ? i / fade : 1; o[i] = d[from + i] * k + (k < 1 ? d[from + L + i] * (1 - k) : 0); }
  return hornLoops[name] = out;
}
// a horn voice's recording: c's, at the note f, on while it sounds. True once it's the one heard
function hornRecorded(v, c, f, now) {
  const [name, note] = CAR_HORNS[c?.kind === 'fire' ? 'truck' : 'car'], buf = c && hornLoop(name);
  if (v.rec && v.rec.name !== name || !c) { if (v.rec) carLoopsStop([v.rec], now); v.rec = null; }
  if (!buf) return false;
  if (!v.rec) { v.rec = { ...carLoopStart(buf, v.lp), name }; v.rec.g.gain.setValueAtTime(HORN.rec, now); }
  v.rec.s.playbackRate.setTargetAtTime(f / note, now, .005); return true;
}
