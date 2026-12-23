// Recorded engines and tyres (bought, so they're kept in file storage and never in the repository: audio/ascii-city/vehicles/README.txt).
// Each engine is five loops held at steady revs, from idle to the redline, and one off the throttle. Two neighbours are
// heard at a time, faded across by the revs and played faster or slower to sit exactly on them. The tyres are two loops:
// a squeal as they start to let go, and the roar of a full slide. car-audio.js (your car) and traffic-audio.js (the
// others) each make voices of them and say every frame how they should sound. Until a car's recordings are in, or if
// they never come, the built sound plays instead: a voice says so by returning false.
const CAR_PACKS = { // [the revs each loop was recorded at: idle to redline], the one off the throttle's, how loud, and how much lower to play it
  car: { at: [840, 1980, 3390, 4800, 6210], off: 3960, idle: 850, red: 6500, gain: 5.4 },
  sports_car: { at: [960, 2460, 4350, 6240, 8130], off: 5100, idle: 950, red: 8500, gain: 5.4 },
  muscle_car: { at: [690, 1770, 3090, 4410, 5730], off: 3630, idle: 700, red: 6000, gain: 7.5 },
  van: { at: [810, 1530, 2460, 3390, 4320], off: 2820, idle: 800, red: 4500, gain: 5.4 },
  truck: { at: [600, 960, 1410, 1860, 2310], off: 1590, idle: 600, red: 2400, gain: 5.4 },
};
const CAR_LOOPS = ['idle', 'low', 'mid', 'high', 'redline', 'decel'];
const CAR_PACK_OF = { four: ['car', 1], v6: ['car', .88], v8: ['muscle_car', 1], diesel: ['van', 1], sport: ['sports_car', 1] }; // [the engine, its pitch: the V6 is the four, deeper]
const carPackOf = (c, sound) => sound === 'diesel' && (c.type === 'amb' || c.type === 'fire' || c.kind === 'amb' || c.kind === 'fire') ? ['truck', 1] : CAR_PACK_OF[sound] || CAR_PACK_OF.four;
const TYRE_SMP = { gain: .2, roar: [.35, .85] }; // how loud, and the squeal's level that the roar comes in over
// where the files are. A browser under test looks beside the game instead, and leaves the store's monthly allowance alone
const CAR_SOUND_STORE = 'https://j64memuhhb0qp7sf.public.blob.vercel-storage.com/';
const carSoundDir = () => navigator.webdriver ? AUDIO_DIR + 'vehicles/' : CAR_SOUND_STORE;
const CAR_SOUND_RETRY = { failed: 5, stalled: 20, tries: 3 }; // seconds till a file's asked for again, and how many times in all
const carClips = {}, carAsked = {}; // name -> its buffer once it's in, null till then; and when it was last asked for, and how often
const carClip = name => carFile(name + '_loop');
function carFile(name) {
  if (carClips[name]) return carClips[name];
  const R = CAR_SOUND_RETRY, ask = carAsked[name] ??= { at: -Infinity, wait: 0, tries: 0 }, now = performance.now() / 1000;
  if (now - ask.at > ask.wait && ask.tries < R.tries) {
    const turn = ++ask.tries; ask.at = now; ask.wait = R.stalled; carClips[name] = null;
    fetch(carSoundDir() + name + '.ogg').then(r => { if (!r.ok) { r.body?.cancel(); throw new Error('no recording'); } return r.arrayBuffer(); }).then(b => actx.decodeAudioData(b))
      .then(b => { carClips[name] = b; }).catch(() => { if (ask.tries === turn) ask.wait = R.failed; });
  }
  return null;
}
// how loud each of a pack's six loops is and how fast it plays, x of the way from idle to the redline (0 to 1) with the
// throttle at load. Equal power across each fade, so the middle of one isn't a dip. Idling it's on the throttle whatever the pedal
function carLoopMix(P, x, load) {
  const at = P.at, rpm = P.idle + clamp(x, 0, 1.05) * (P.red - P.idle), gains = [0, 0, 0, 0, 0, 0]; let i = 0;
  while (i < at.length - 2 && rpm > at[i + 1]) i++;
  const f = clamp((rpm - at[i]) / (at[i + 1] - at[i]), 0, 1), on = Math.max(clamp(load, 0, 1), clamp(1 - (rpm - at[0]) / (at[1] - at[0]), 0, 1));
  gains[i] = Math.cos(f * Math.PI / 2) * Math.sqrt(on); gains[i + 1] = Math.sin(f * Math.PI / 2) * Math.sqrt(on); gains[5] = Math.sqrt(1 - on);
  gains[0] *= 1.5; // (recorded quieter than the rest)
  return { gains, rates: [...at, P.off].map(r => rpm / r) };
}
// how loud the squeal and the roar are, for tyres squealing this hard (0 to 1)
function tyreLoopMix(k) {
  const [a, b] = TYRE_SMP.roar, h = clamp((k - a) / (b - a), 0, 1), v = TYRE_SMP.gain * Math.sqrt(clamp(k, 0, 1));
  return [v * Math.cos(h * Math.PI / 2), v * Math.sin(h * Math.PI / 2)];
}
function carLoopStart(buffer, dest) {
  const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = buffer; s.loop = true; g.gain.value = 0;
  s.connect(g); g.connect(dest); s.start(0, Math.random() * buffer.duration); return { s, g };
}
function carLoopsStop(loops, now) { for (const { s, g } of loops) { g.gain.setTargetAtTime(0, now, .04); s.onended = () => { s.disconnect(); g.disconnect(); }; s.stop(now + .3); } }
// a voice for one engine, into dest: { pack, loops }. engineVoice(v, ...) each frame; true once it's playing
const newEngineVoice = dest => ({ dest, pack: null, loops: [] });
function engineVoice(v, c, sound, x, load, now, pitch = 1) {
  const [pack, lower] = carPackOf(c, sound), P = CAR_PACKS[pack];
  const clips = CAR_LOOPS.map(k => carClip(pack + '_' + k));
  if (v.pack !== pack) { carLoopsStop(v.loops, now); v.loops = []; v.pack = pack; }
  if (!v.loops.length) { if (!clips.every(Boolean)) return false; v.loops = clips.map(b => carLoopStart(b, v.dest)); }
  const m = carLoopMix(P, x, load);
  v.loops.forEach((l, k) => { l.g.gain.setTargetAtTime(m.gains[k] * P.gain, now, .04); l.s.playbackRate.setTargetAtTime(m.rates[k] * lower * pitch, now, .04); });
  return true;
}
function engineVoiceOff(v, now) { if (v.loops.length) { carLoopsStop(v.loops, now); v.loops = []; } }
// and one for its tyres: k how hard they squeal, v the car's speed, level on top of that
function tyreVoice(t, k, speed, now, pitch = 1, level = 1) {
  const clips = [carClip('tyre_squeal'), carClip('drift')];
  if (!t.loops.length) { if (!clips.every(Boolean)) return false; if (k <= 0) return true; t.loops = clips.map(b => carLoopStart(b, t.dest)); }
  const m = tyreLoopMix(k); if (k > 0) t.last = now;
  t.loops.forEach((l, i) => { l.g.gain.setTargetAtTime(m[i] * level, now, .06); l.s.playbackRate.setTargetAtTime((.9 + .12 * k + .02 * Math.min(4, speed)) * pitch, now, .1); });
  if (k <= 0 && now - t.last > 1) engineVoiceOff(t, now); // (nothing left running between slides)
  return true;
}
