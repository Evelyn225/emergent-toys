// Wind, the board and everything you hit, all synthesised, and the way out for the songs. Snow and steel are here; whatever else you ride on is in grounds.js.
// The ride goes through one gentle compressor, into .out. The songs go round it, by .tape. Those, and what the ride sends to the echo, are where the volume sliders act.
import { Grounds } from './grounds.js';
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
// each place has five notes of its own, for whatever rings when you do something, and a low one that its steel is tuned to
const PLACES = [{ low: 45, ring: [73, 76, 80, 83, 85] }, { low: 46, ring: [74, 77, 81, 84, 86] }, { low: 48, ring: [76, 79, 83, 86, 88] }, { low: 42, ring: [73, 76, 78, 81, 85] }, { low: 43, ring: [70, 74, 77, 81, 86] }, { low: 44, ring: [75, 79, 82, 84, 87] }];
const TAPE = .62, BEAT = 60 / 84, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export class Sound {
  zone = 0; live = false; levels = { effects: 1, music: 1 }; knobs = { effects: [], music: [] };
  start(given) { // given: a context to render into, for measuring it
    if (this.ac) { if (!this.resting) this.ac.resume?.(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A && !given) return; const ac = this.ac = given || new A(); this.live = true;
    const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, filter = (type, f, Q, to) => { const k = ac.createBiquadFilter(); k.type = type; k.frequency.value = f; k.Q.value = Q; if (to) k.connect(to); return k; };
    const squeeze = ac.createDynamicsCompressor(); squeeze.threshold.value = -20; squeeze.knee.value = 14; squeeze.ratio.value = 3; squeeze.attack.value = .006; squeeze.release.value = .22; squeeze.connect(ac.destination); this.master = gain(0, squeeze); this.master.gain.setTargetAtTime(this.muted ? 0 : .62, ac.currentTime, .25); // it comes up out of nothing
    const knob = (which, to) => { const g = gain(this.levels[which], to); this.knobs[which].push(g); return g; }; // nothing but level() turns these: what fades or muffles comes after them
    this.ride = gain(1, this.master); this.out = knob('effects', this.ride); this.near = knob('effects', this.master); this.veil = filter('lowpass', 16000, .4, this.master); this.mood = gain(.9, this.veil); this.ring = knob('effects', this.mood);
    // the songs go round all that and straight out, or the kick would push the wind and the board down with it
    this.loud = gain(this.muted ? 0 : TAPE, ac.destination); this.door = filter('lowpass', 20000, .4, this.loud); this.tape = knob('music', this.door);
    // noise with less and less of it the higher you go, its end folded into its start so that it never ticks
    const N = ac.sampleRate * 6, F = ac.sampleRate >> 2, n = this.air = ac.createBuffer(1, N, ac.sampleRate), d = n.getChannelData(0), raw = new Float32Array(N + F); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < raw.length; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .0990460; b1 = .96300 * b1 + w * .2965164; b2 = .57000 * b2 + w * 1.0526913; raw[i] = (b0 + b1 + b2 + w * .1848) * .16; } for (let i = 0; i < N; i++) { const u = i < F ? i / F : 1; d[i] = raw[i] * Math.sqrt(u) + (i < F ? raw[N + i] * Math.sqrt(1 - u) : 0); }
    const ir = ac.createBuffer(2, ac.sampleRate * 4, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let l = 0; for (let i = 0; i < q.length; i++) { const u = i / q.length, k = .75 - .6 * u; l += ((Math.random() * 2 - 1) - l) * k; q[i] = l * Math.pow(1 - u, 3.2) * Math.min(1, i / 400); } } const echo = ac.createConvolver(); echo.buffer = ir; echo.connect(gain(.55, this.veil)); this.rev = knob('effects', echo); this.nave = gain(0, echo); this.ride.connect(this.nave); // the ride itself only rings indoors
    const layer = (type, f, Q, pan = 0) => { const s = ac.createBufferSource(), g = gain(0), p = ac.createStereoPanner(), k = filter(type, f, Q, g); p.pan.value = pan; s.buffer = n; s.loop = true; s.connect(k); g.connect(p).connect(this.out); s.start(0, Math.random() * 5); return { k, g, p }; };
    this.vents = layer('bandpass', 188, 3.8);
    this.windL = layer('bandpass', 380, .6, -.55); this.windR = layer('bandpass', 430, .6, .55); this.rush = layer('bandpass', 1500, .5); this.low = layer('lowpass', 130, .4); this.snow = layer('bandpass', 1700, .35); this.carve = layer('bandpass', 1500, .8); this.scrape = layer('bandpass', 820, .9); this.fall = layer('lowpass', 1300, .3);
    { // the board catching and letting go as it skids: never evenly, since a steady beat sounds like a helicopter
      const n_ = ac.sampleRate * 5, b = ac.createBuffer(1, n_, ac.sampleRate), g = b.getChannelData(0), l = ac.createBufferSource(), lg = gain(.30), a = gain(.62, this.scrape.g); let from = 0, i = 0;
      while (i < n_) { const len = Math.min(n_ - i, ac.sampleRate * (.03 + .16 * Math.pow(Math.random(), 1.6)) | 0 || 1), to = i + len >= n_ - ac.sampleRate * .02 ? 0 : Math.random() * 2 - 1, k = i + len >= n_ - ac.sampleRate * .02 ? n_ - i : len; for (let q = 0; q < k; q++) { const u = q / k; g[i + q] = from + (to - from) * u * u * (3 - 2 * u); } from = to; i += k; }
      l.buffer = b; l.loop = true; this.scrape.k.disconnect(); this.scrape.k.connect(a); l.connect(lg).connect(a.gain); l.start(0, Math.random() * 4); this.judder = l; }
    // the edge on a steel pipe: grit dragged across it, thrown through the notes the pipe itself has, a low roar from the board, and a tick at each join.
    // Nothing in it holds a note by itself, or it sounds like an organ
    this.rail = gain(0, this.out); this.rail.connect(gain(.22, this.rev)); const drive = ac.createWaveShaper(), D_ = new Float32Array(257); for (let i = 0; i < 257; i++) D_[i] = Math.tanh((i / 128 - 1) * 2.6); drive.curve = D_; this.bite = gain(1, null); this.bite.connect(drive);
    const src = (rate, to, at) => { const s = ac.createBufferSource(); s.buffer = this.grit; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, at); return s; }; { const n_ = ac.sampleRate * 3, b = this.grit = ac.createBuffer(1, n_, ac.sampleRate), g = b.getChannelData(0); let e = 0, slow = 0; for (let i = 0; i < n_; i++) { if (Math.random() < 900 / ac.sampleRate) e = Math.max(e, Math.pow(Math.random(), 3) * 1.6); e *= .9965; slow += (Math.random() - .5 - slow) * .002; g[i] = (Math.random() * 2 - 1) * (.16 + e) * (1 + slow * 9); } for (let i = 0; i < 2000; i++) { const u = i / 2000; g[n_ - 2000 + i] = g[n_ - 2000 + i] * (1 - u) + g[i] * u; } }
    this.scr = [src(1, this.bite, .3), src(.73, this.bite, 1.4)]; this.hum = [1, 1.58, 2.24, 2.92, 4.16, 5.43].map((m, i) => { const k = filter('bandpass', 520 * m, [16, 22, 26, 30, 30, 28][i], gain([1.5, 1.7, 1.5, 1.2, .8, .5][i], this.rail)); drive.connect(k); return { k, m }; });
    this.hiss_ = filter('highpass', 3200, .5, gain(.13, this.rail)); drive.connect(this.hiss_); { const k = filter('lowpass', 240, .9, gain(1.5, this.rail)); src(.31, k, .9); }
    this.tuneRail(); this.grounds = new Grounds(ac, this.out); if (!given) this.grounds.send();
  }
  tuneRail(up = 1, k = .2) { let f = hz(PLACES[this.zone].low + 24); while (f < 420) f *= 2; for (const { k: q, m } of this.hum) q.frequency.setTargetAtTime(f * m * up, this.ac.currentTime, k); }
  // stopped: the ride falls silent, and the song goes on, quieter and from behind a door. If you are looking at something else, that stops too, until you are back
  rest(r) {
    this.resting = r; const ac = this.ac; if (!ac) return; clearTimeout(this.sleep); const away = this.away = r && (document.hidden || !document.hasFocus()); if (!away) { ac.resume(); this.nap?.(false); } const t = ac.currentTime;
    this.door.frequency.setTargetAtTime(r ? 520 : 20000, t, r ? .12 : .3); this.loud.gain.setTargetAtTime(this.volume, t, away ? .08 : .2); this.ride.gain.setTargetAtTime(r ? 0 : 1, t, r ? .05 : .15); this.veil.frequency.setTargetAtTime(r ? 420 : 16000, t, r ? .12 : .3); this.mood.gain.setTargetAtTime(r ? .6 : .9, t, .2); if (away) this.sleep = setTimeout(() => { this.nap?.(true); ac.suspend(); }, 450);
  }
  get volume() { return this.muted || this.away ? 0 : this.resting ? TAPE * .7 : TAPE; } // of the songs, before the slider
  level(which, v) { this.levels[which] = v; if (!this.ac) return; for (const g of this.knobs[which]) g.gain.setTargetAtTime(v, this.ac.currentTime, .03); }
  mute(m) { this.muted = m; if (!this.ac) return; this.master.gain.setTargetAtTime(m ? 0 : .62, this.ac.currentTime, .06); this.loud.gain.setTargetAtTime(this.volume, this.ac.currentTime, .06); }
  // put whatever is playing the songs through all this. ear: for watching them
  plug(el) { const ac = this.ac; if (!ac?.createMediaElementSource) return false; const s = ac.createMediaElementSource(el), a = this.ear = ac.createAnalyser(); a.fftSize = 1024; a.smoothingTimeConstant = .55; const fade = ac.createGain();
    s.connect(fade); fade.connect(this.tape); s.connect(a);
    // Follow media time so a seek or a pause cannot leave the next track muted.
    const blend = () => {
      const left = Number.isFinite(el.duration) ? el.duration - el.currentTime : Infinity;
      const level = Math.max(0, Math.min(1, el.currentTime / .7, left / 1.6));
      fade.gain.setTargetAtTime(level, ac.currentTime, .08);
    };
    if (!el.addEventListener) return true;
    el.addEventListener('loadstart', () => fade.gain.setTargetAtTime(0, ac.currentTime, .025));
    for (const event of ['playing', 'timeupdate', 'seeked']) el.addEventListener(event, blend);
    blend();
    return true; }
  tick(o) {
    if (this.live) { const m = o.mill, k = Math.max(m?.near || 0, (o.chute || 0) * .62), t = this.ac.currentTime; this.fall.g.gain.setTargetAtTime(k * k * .34, t, .4); if (k > .02) { this.fall.p.pan.setTargetAtTime((o.chute ? 0 : m.side) * .75, t, .15); this.fall.k.frequency.setTargetAtTime(500 + 1500 * k, t, .4); if (m.near > .02 && m.knock !== this.knock) { this.knock = m.knock; const q = m.knock % 3; this.block(t + .02, [210, 176, 236][q], .10 * k * k); if (!q) this.hit(t + .06, 74, 61, .12 * k * k, .7, 'triangle'); } } } // the windmill: water, a board at a time coming round, and now and then a groan
    if (!this.ac || !this.live || this.resting) return; const t = this.ac.currentTime, set = (p, v, k = .09) => p.setTargetAtTime(v, t, k), v = clamp(o.speed / 34, 0, 1.45), air = o.air ? 1 : 0, on = o.on, rail = o.grind && (!on || on.of === 'steel') ? 1 : 0, edge = Math.pow(clamp(Math.abs(o.lean) * .8 + (o.slip || 0) * 1.6), 1.4), skid = clamp(o.skid || 0), boost = o.boost || 0;
    this.grounds.work(.8, on?.of); const hard = this.grounds.tick(t, { on: rail ? null : on, v, edge, skid, touch: air || rail ? 0 : 1, lean: o.lean, grind: o.grind ? 1 : 0 }); const snow = air || rail ? 0 : Math.sqrt(1 - hard); // as much of the snow as there is snow
    { const h = o.hall || 0; set(this.nave.gain, h * .55, .4); this.hall_ = h; }
    // A distant ventilation fan in the otherwise empty plaza.
    set(this.vents.g.gain, (o.plaza || 0) * (.12 + .025 * Math.sin(t * .82)), .5);
    set(this.vents.p.pan, .42 * Math.sin(t * .27), .32);
    const gust = 1 + .22 * Math.sin(t * .7) + .14 * Math.sin(t * 1.93 + 1), w = v * v * gust * (air ? .26 : 1) * (1 - .6 * (this.hall_ || 0)); // off the ground it all drops away
    set(this.windL.g.gain, .03 + w * .34 * (1 + o.lean * .35), air ? .16 : .1); set(this.windR.g.gain, .03 + w * .34 * (1 - o.lean * .35), air ? .16 : .1); set(this.windL.k.frequency, 260 + v * 420 + gust * 60 - air * 90, .2); set(this.windR.k.frequency, 300 + v * 470 + gust * 50 - air * 110, .2);
    set(this.rush.g.gain, Math.max(0, v - .55) * .20 * (air ? .3 : 1) + boost * .16, .18); set(this.rush.k.frequency, 1100 + v * 900 + boost * 700, .2); set(this.low.g.gain, snow * v * .55 + .03);
    // Loose snow muffles the hiss and the edge sweeps across the stereo
    // field as weight moves from heel to toe. No extra sources or loops.
    const soft = clamp((o.powder || 0) / .32);
    set(this.carve.p.pan, clamp(o.lean * .34, -.4, .4), .075);
    set(this.snow.g.gain, snow * (.02 + v * .26) * (1 - skid * .5), snow ? .06 : .02); set(this.snow.k.frequency, (900 + v * 900) * (1 - .48 * soft)); set(this.carve.g.gain, snow * edge * (.15 + v) * .62 * (1 - skid * .6), snow ? .05 : .02); set(this.carve.k.frequency, (1250 + v * 900 + edge * 1300) * (1 - .42 * soft));
    set(this.scrape.g.gain, snow * skid * clamp(o.speed / 9) * .95, snow ? .05 : .02); set(this.scrape.k.frequency, 560 + v * 700); set(this.judder.playbackRate, .7 + v * .6); this.slide(t, rail, v, o); set(this.scrape.p.pan, clamp(o.lean * .3, -.5, .5));
    if (o.zone !== this.zone && o.zone >= 0) { this.zone = o.zone; this.tuneRail(); }
  }
  slide(t, on, v, o) { // faster is higher, brighter and rougher; it wanders as your weight does; and it rings on for a moment when you leave
    const set = (p, q, k) => p.setTargetAtTime(q, t, k); if (on) { const w = Math.sin(t * 5.3) * .5 + Math.sin(t * 8.9 + 1) * .3 + Math.sin(t * 2.1) * .4; set(this.rail.gain, .30 + .20 * v + .04 * w, .025); set(this.bite.gain, .7 + 1.1 * v + .25 * w, .04); this.tuneRail(.92 + .16 * v + .012 * w + .03 * (o.lean || 0), .06); this.scr.forEach((s, i) => set(s.playbackRate, [.75, .52][i] + v * .55, .08)); set(this.hiss_.frequency, 2600 + 1900 * v, .1);
      if (!this.on_) this.join = t + .12; while (this.join < t + .05) { const T = Math.max(t, this.join); this.hit(T, 1240, 1180, .035, .05, 'triangle'); this.puff(T, 2600, 1500, 2, .13, .03, .002); this.join += 4 / Math.max(4, o.speed); } }
    else { set(this.rail.gain, 0, this.on_ ? .09 : .05); set(this.bite.gain, 0, .02); } this.on_ = on; }
  toot() { // the little one beside the run: two short, much nearer
    if (!this.live || !this.ac) return; const ac = this.ac, t = ac.currentTime, g = ac.createGain(), k = ac.createBiquadFilter(); k.type = 'lowpass'; k.frequency.value = 2600; g.gain.value = 0; g.connect(k); k.connect(this.out); k.connect(this.rev); for (const [a, len] of [[.05, .16], [.36, .5]]) { g.gain.setTargetAtTime(.055, t + a, .02); g.gain.setTargetAtTime(0, t + a + len, .07); }
    const all = [523, 659, 784].map((f, i) => { const o = ac.createOscillator(); o.type = i ? 'triangle' : 'sine'; o.frequency.setValueAtTime(f * .97, t); o.frequency.setTargetAtTime(f, t, .05); o.connect(g); o.start(t); o.stop(t + 1.6); return o; }); all[0].onended = () => { g.disconnect(); k.disconnect(); };
  }
  ding(v, low) { if (!this.live || v < .02) return; const t = this.ac.currentTime, f = low ? 698 : 740; [[1, .075, .30], [2.76, .040, .20], [5.4, .018, .09]].forEach(([m, k, len]) => this.hit(t, f * m, f * m * .997, k * v * v, len, 'triangle')); } // the bell at a railway crossing: a small one, struck quickly, never quite in tune with itself
  whistle(side) { // a long way up, twice, and the line humming after it
    if (!this.live || !this.ac) return; const ac = this.ac, t = ac.currentTime, p = ac.createStereoPanner(), k = ac.createBiquadFilter(), g = ac.createGain(); p.pan.setValueAtTime(side * .6, t); p.pan.linearRampToValueAtTime(-side * .6, t + 22); k.type = 'lowpass'; k.frequency.value = 1500; g.gain.value = .0; g.connect(k).connect(p); p.connect(this.out); p.connect(this.rev);
    for (const [a, len] of [[.4, .5], [1.15, 1.9]]) { g.gain.setTargetAtTime(.05, t + a, .07); g.gain.setTargetAtTime(0, t + a + len, .22); }
    const all = [311, 370, 466, 622].map((f, i) => { const o = ac.createOscillator(); o.type = i > 2 ? 'sine' : 'triangle'; o.frequency.setValueAtTime(f * .96, t + .4); o.frequency.setTargetAtTime(f, t + .4, .08); o.frequency.setTargetAtTime(f * .985, t + 3, .5); o.connect(g); o.start(t); o.stop(t + 5); return o; }); all[0].onended = () => g.disconnect();
    const s = ac.createBufferSource(), r = ac.createGain(), q = ac.createBiquadFilter(); s.buffer = this.air; s.loop = true; q.type = 'bandpass'; q.frequency.value = 1300; q.Q.value = 1.6; r.gain.value = 0; s.connect(q).connect(r).connect(p); for (let u = 2; u < 24; u += .52) for (const d of [0, .13]) { const v = .8 * Math.sin(Math.PI * (u - 2) / 22); r.gain.setTargetAtTime(v, t + u + d, .012); r.gain.setTargetAtTime(v * .16, t + u + d + .04, .05); } r.gain.setTargetAtTime(0, t + 24, .3); s.start(t); s.stop(t + 26); s.onended = () => { r.disconnect(); p.disconnect(); };
  }
  shift(on) { // the wave going out, or coming back: the echo closes up and opens again, and a chord that isn't from here
    if (!this.live) return; const t = this.ac.currentTime; this.puff(t, on ? 240 : 1800, on ? 2600 : 260, .7, .5, 1.6, .25); this.veil.frequency.cancelScheduledValues(t); this.veil.frequency.setValueAtTime(on ? 500 : 900, t); this.veil.frequency.setTargetAtTime(16000, t + .5, 1.1); (on ? [-7, -3, 1, 6] : [6, 3, 0]).forEach((n, i) => this.note(n, .055, i * .11)); }
  // the nth note of the place, up or down as far as you like, on something between a music box and an electric piano
  note(n, v = .06, wait = 0, to) {
    const ac = this.ac; if (!ac || !this.live) return; const r = PLACES[this.zone].ring, f = hz(r[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)), t = ac.currentTime + wait, len = 2.4, o = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain(), p = ac.createStereoPanner(), bus = to || (this.chime ??= (() => { const c = ac.createGain(); c.connect(this.ring); const s = ac.createGain(); s.gain.value = .9; c.connect(s).connect(this.rev); return c; })());
    o.frequency.value = f; m.frequency.value = f * 4; mg.gain.setValueAtTime(f * 1.1, t); mg.gain.setTargetAtTime(0, t, .07); m.connect(mg).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .005); g.gain.setTargetAtTime(0, t + .005, .42 * Math.min(1, 880 / f)); p.pan.value = Math.sin(n * 2.4) * .4; o.connect(g).connect(p).connect(bus); o.start(t); m.start(t); o.stop(t + len); m.stop(t + len);
  }
  bell(f, v) { this.note(Math.round(Math.log2(f / hz(PLACES[this.zone].ring[0])) * 5), v); }
  hit(t, f, f2, v, len, type = 'sine') { const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + len * .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.setTargetAtTime(0, t + .004, len * .28); o.connect(g).connect(this.out); o.start(t); o.stop(t + len * 2); }
  puff(t, f, f2, Q, v, len, attack = .004, type = 'bandpass') { const ac = this.ac, s = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.air; k.type = type; k.Q.value = Q; k.frequency.setValueAtTime(f, t); k.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.setTargetAtTime(0, t + attack, len * .3); s.connect(k).connect(g).connect(this.out); s.start(t, Math.random() * 4); s.stop(t + attack + len * 2); }
  smash(kind, v) { // what it sounds like when that sort of thing goes over
    if (!this.live) return; const t = this.ac.currentTime, r = Math.random; if (kind === 'who') { this.thump(v * .6); this.puff(t + .02, 700, 260, .8, v * .3, .12, .004); return; }
    this.thump(v * .9); if (kind === 'pine' || kind === 'chair' || kind === 'torii' || kind === 'house' || kind === 'stake' || kind === 'plank') { for (let i = 0; i < 5; i++) this.block(t + i * (.02 + r() * .035), 260 + r() * 420, v * (.22 - i * .03)); this.puff(t, 2600, 900, .7, v * .35, .28, .004); }
    if (kind === 'rock' || kind === 'gate') { this.puff(t, 340, 90, .6, v * .8, kind === 'rock' ? .4 : 1.5, .01, 'lowpass'); for (let i = 0; i < (kind === 'rock' ? 4 : 11); i++) { const at = t + .06 + r() * (kind === 'rock' ? .35 : 1.4); this.hit(at, 150 + r() * 130, 70, v * .22, .09); this.puff(at, 900 + r() * 700, 500, 1.2, v * .14, .05, .002); } }
    if (/glass|vending/.test(kind)) { this.puff(t, 6800, 4200, .7, v * .45, .30, .002, 'highpass'); for (let i = 0; i < 16; i++) { const f = 2400 + r() * 5200; this.hit(t + .01 + r() * r() * .9, f, f * .97, v * .045 * (1 - i / 22), .05 + r() * .09); } }
    if (/lamp|neon|vending|phone/.test(kind)) { for (const [i, m] of [1, 1.47, 2.09, 2.83].entries()) this.hit(t + i * .004, 410 * m, 402 * m, v * (.10 - i * .02), .30 - i * .05); for (let i = 0; i < 9; i++) this.hit(t + .05 + r() * .4, 2600 + r() * 3200, 2500, v * .035, .06); this.puff(t, 5200, 3400, .9, v * .25, .20, .002); }
  }
  thump(v) { if (!this.live) return; const t = this.ac.currentTime; this.hit(t, 105, 44, v * .7, .26); this.puff(t, 500, 180, .6, v * .7, .16, .004, 'lowpass'); }
  land(hit, bad, on) { if (!this.live) return; const t = this.ac.currentTime, k = clamp(hit / 12, .12, 1), G = this.grounds, hard = on && G.has(on.of) ? on.bare : 0, snow = 1 - hard; if (hard) G.land(on.of, (.35 + .65 * k) * hard); if (on?.wet && on.of !== 'water') G.land('wet', (.3 + .7 * k) * on.wet); this.hit(t, 88, 40, (.22 + .38 * k) * (hard && on.of === 'water' ? .45 : 1), .20 + .14 * k); if (snow > .05) { this.puff(t, 700 + 500 * k, 240, .5, (.30 + .5 * k) * snow, .16 + .20 * k, .006, 'lowpass'); this.puff(t + .02, 2600, 1300, .7, (.12 + .22 * k) * snow, .22 + .25 * k, .02); } if (bad) this.puff(t + .04, 900, 420, 1.1, .5, .4, .02); } // the weight of it, and the snow thrown out, or whatever else you came down on
  stomp(k) { if (!this.live || k < .02) return; const t = this.ac.currentTime + (1 - k) * .25; this.hit(t, 62, 27, .62 * k, .55); this.puff(t, 260, 70, .5, .7 * k, .5, .012, 'lowpass'); this.puff(t + .05, 1500, 500, .6, .16 * k * k, .7, .08); } // a foot the size of a car, coming down in snow
  gum(v, n) { // hard sweets on a tiled floor
    if (!this.live || v < .03) return; const t = this.ac.currentTime, r = Math.random; if (t - (this.gum_ || 0) < .035) return; this.gum_ = t; for (let i = 0; i < n; i++) { const f = 700 + 1500 * r() ** 2, at = t + r() * .09; this.hit(at, f, f * .96, v * .09, .035); this.hit(at, f * 2.7, f * 2.6, v * .035, .02); } }
  tide(what, v = 1, tube = 0) { // the water over your head, and then under you
    if (!this.live || v < .03) return; const t = this.ac.currentTime, r = Math.random;
    if (what === 'run') { this.puff(t, tube > .5 ? 420 : 760, tube > .5 ? 300 : 520, .5, .34 * v, .75, .18, 'lowpass'); this.puff(t + .05 * r(), 2600 + 900 * r(), 1700, .6, .10 * v, .5, .14); return; }
    if (what === 'creak' || what === 'groan') { const d = what === 'groan'; for (let i = 0; i < (d ? 4 : 2); i++) this.hit(t + i * .21, (d ? 74 : 96) - i * 5, (d ? 52 : 80), .22, .5, 'triangle'); for (let i = 0; i < 7; i++) this.hit(t + r() * 1.3, 900 + r() * 900, 1500 + r() * 900, .03, .05); this.puff(t, 180, 90, .6, .4, 1.4, .3, 'lowpass'); return; }
    if (what === 'break') { this.hit(t, 92, 30, .6, .7); this.puff(t, 300, 120, .5, .7, 1.2, .25, 'lowpass'); this.puff(t + .1, 1200, 3200, .5, .35, 1.1, .5); for (let i = 0; i < 6; i++) this.hit(t + .1 + r() * .7, 260 + r() * 240, 120, .08, .12); return; }
    if (what === 'crash') { this.hit(t, 58, 24, .8, .9); this.puff(t, 900, 160, .4, 1, 2.2, .02, 'lowpass'); this.puff(t + .03, 3200, 900, .5, .5, 1.8, .05); this.puff(t + .4, 1400, 600, .5, .3, 2, .3); return; }
    this.puff(t, 500, 1900, .5, .55, .8, .08); this.hit(t, 80, 150, .3, .3);
  }
  pop(v) { if (!this.live) return; const t = this.ac.currentTime; this.hit(t, 150, 300, .20 * v, .12, 'triangle'); this.puff(t, 1100, 2800, .8, .30 * v, .16); }
  swish() { if (this.live) this.puff(this.ac.currentTime, 900, 2200, .8, .30, .26, .05); }
  clank() { if (!this.live) return; const t = this.ac.currentTime, f = hz(PLACES[this.zone].low + 24); this.thump(.35); [1, 1.58, 2.24, 2.92, 4.16, 5.43].forEach((m, i) => this.hit(t, f * m * 1.01, f * m, [.08, .10, .08, .05, .035, .02][i], .34 - i * .045)); this.puff(t, 3800, 1700, 1.2, .5, .09, .002); this.puff(t + .03, 1500, 900, .8, .35, .14); }
  block(t, f, v) { this.hit(t, f, f * .97, v, .07); this.hit(t, f * 2.42, f * 2.36, v * .35, .035); this.puff(t, 3000, 2400, 1, v * .5, .02, .002); } // two pieces of wood
  tap(k) { if (this.live && this.ac.state === 'running') { const v = this.out; this.out = this.near; this.block(this.ac.currentTime, k ? 980 : 760, .10); this.out = v; } }
  trick(chain, mark, wait) { for (let i = 0; i <= 2 + mark; i++) this.note(Math.min(chain - 1, 5) + i, .055 + i * .006, i * BEAT / 8); if (this.live) this.block(this.ac.currentTime + wait, 620 + mark * 90, .26 + mark * .05); } // up the scale from wherever the chain has got to, and the stamp comes down
  sour() { this.note(-3, .06); this.note(-5, .06, .13); }
  arrive() { if (!this.live) return; const t = this.ac.currentTime; this.block(t + .02, 880, .20); this.block(t + .20, 880, .26); [0, 2, 4, 7].forEach((n, i) => this.note(n, .05, .42 + i * BEAT / 2)); } // clappers, as before a play, and a little tune like the ones on station platforms
  touch(kind, v = 1) { // small sounds from the thing in your hand
    const ac = this.ac; if (!ac || !this.live) return; const t = ac.currentTime; if (!this.hiss) { const b = this.hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const air = (at, f, Q, g0, len, f2 = f, type = 'bandpass') => { const s = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.hiss; k.type = type; k.Q.value = Q; k.frequency.setValueAtTime(f, t + at); k.frequency.exponentialRampToValueAtTime(f2, t + at + len); g.gain.setValueAtTime(.0001, t + at); g.gain.linearRampToValueAtTime(g0 * v, t + at + Math.min(.004, len * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + at + len); s.connect(k).connect(g).connect(this.out); s.start(t + at, Math.random() * .5, len + .02); };
    const ring = (at, f, g0, len) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * (1 + (Math.random() - .5) * .03); g.gain.setValueAtTime(g0 * v, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + at + len); o.connect(g).connect(this.out); o.start(t + at); o.stop(t + at + len); };
    // a button going in: a dull knock, then the click under it. Coming back is the same, smaller and higher. The drum: one soft tooth at a time
    if (kind === 'press') { air(0, 1300, 1.1, .34, .030); air(.012, 4600, 1.6, .30, .016); ring(.012, 2150, .050, .035); ring(0, 330, .10, .045); }
    else if (kind === 'lift') { air(0, 5600, 1.6, .20, .014); ring(0, 2900, .030, .028); ring(.002, 620, .035, .03); }
    else if (kind === 'notch') { air(0, 3400, 2.2, .26, .012); ring(0, 1680, .055, .022); ring(.001, 760, .040, .020); }
    else if (kind === 'stop') { air(0, 700, 1, .30, .04); ring(0, 240, .10, .06); }
    else if (kind === 'clack') { air(0, 4200, 1.2, .34, .035); air(.016, 2600, 2, .22, .05); ring(0, 3150, .045, .11); ring(.004, 5230, .03, .16); ring(0, 1420, .05, .05); }
    else if (kind === 'spin') { air(0, 700, 1.4, .16, .24, 1900); ring(0, 2300, .010, .20); } else if (kind === 'ring') { ring(0, 2637, .05, .5); ring(.002, 4180, .03, .4); air(0, 3500, 1, .15, .03); }
    else if (kind === 'slosh') { air(0, 380, 1.6, .26, .16, 760); air(.13, 620, 1.8, .20, .20, 330); } else if (kind === 'pop') { ring(0, 520, .16, .05); air(0, 1500, 1, .22, .03); } else if (kind === 'shine') { for (let i = 0; i < 5; i++) ring(i * .055, 1046.5 * Math.pow(2, [0, 4, 7, 11, 14][i] / 12), .030, .8); }
    else if (kind === 'glug') { const o = ac.createOscillator(), g = ac.createGain(), f = 210 + Math.random() * 60; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.1, t + .11); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.16 * v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + .15); o.connect(g).connect(this.out); o.start(t); o.stop(t + .17); }
    else if (kind === 'moo') { // the little reed in the bottom of a tin that you turn over
      const o = ac.createOscillator(), w = ac.createOscillator(), wg = ac.createGain(), a = ac.createBiquadFilter(), b = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; const f = 168 * (.95 + Math.random() * .1); o.frequency.setValueAtTime(f * .82, t); o.frequency.linearRampToValueAtTime(f * 1.12, t + .22); o.frequency.linearRampToValueAtTime(f, t + .60); o.frequency.exponentialRampToValueAtTime(f * .66, t + 1.0); w.frequency.value = 27; wg.gain.value = 5; w.connect(wg).connect(o.frequency); a.type = 'bandpass'; a.Q.value = 3; a.frequency.setValueAtTime(320, t); a.frequency.linearRampToValueAtTime(760, t + .30); a.frequency.linearRampToValueAtTime(420, t + 1); b.type = 'lowpass'; b.frequency.value = 2100;
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.42 * v, t + .10); g.gain.setValueAtTime(.42 * v, t + .62); g.gain.exponentialRampToValueAtTime(.0001, t + 1.02); o.connect(a).connect(b).connect(g).connect(this.out); o.start(t); w.start(t); o.stop(t + 1.05); w.stop(t + 1.05); }
    else if (kind === 'flap') { air(0, 1500, 1.1, .34, .030); air(.006, 700, 1.4, .26, .055); air(.028, 3600, 1.4, .08, .025); } else if (kind === 'rustle') { for (let i = 0; i < 6; i++) air(i * .017 + Math.random() * .010, 2400 + Math.random() * 2600, 2.2, .10, .020); } // card, and paper against paper
    else if (kind === 'tick') { air(0, 5200, 2, .20, .022); ring(0, 4100, .02, .05); } else if (kind === 'tap') { air(0, 900, 1, .30, .05); air(0, 3000, .8, .10, .02); }
    else if (kind === 'strike') { for (let i = 0; i < 5; i++) air(i * .011, 5600 + i * 300, 1.5, .22, .016); air(.06, 500, .6, .30, .35, 1400); } else if (kind === 'fwip') air(0, 1800, .9, .20, .10, 5200);
    else if (kind === 'fan') { for (let i = 0; i < 9; i++) air(i * .024, 2600 + i * 260, 1.6, .15, .022); } else if (kind === 'whoosh') air(0, 420, .8, .30, .28, 1300); else if (kind === 'shake') { for (let i = 0; i < 4; i++) air(i * .02, 6500, 1, .06, .04); }
  }
}
