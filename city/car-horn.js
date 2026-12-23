// ===== horns. Yours on H at the wheel (an emergency vehicle's H is still its lights and siren), held as long as you
// hold it; other players hear it on your car (net.js sends it with the car). The traffic has its own: a car stuck
// behind you while you sit in its lane (not at a red light) gives it a tap after a couple of seconds and leans on it
// the longer you stay; one you cut up, pulling in front and making it brake, or coming at it on its side of the road,
// lets you have it; and one sitting in your way when you sound yours may sound back. Each kind of car has its own
// pitch: two notes a third apart, a van's lower, a sports car's higher, a fire engine's air horn. Placed in the world
// like the engines (worldSoundProfile, audio.js).
const HORN = {
  near: 6,               // cars further than this from you (units) don't bother
  ahead: [0.15, 1.25],   // you're in its way: this far in front of it (units, nose to centre)
  side: 0.32,            // and this near its line
  still: 0.15,           // both stopped (units/s)
  wait: 1.8,             // seconds stuck before the first tap
  again: [2.2, 4.5],     // then again every so often, longer each time
  cut: [0.6, 0.5],       // cut up: you moving in front of it, it closing on you this much faster (units/s), within this much past ahead[0]
  head: [3, 0.6],        // head-on: you within this far, coming at it this fast along its line
  cool: 4,               // seconds before the same car honks at you for that again
  back: [0.35, 0.9, 0.5],// sounding yours at a car stopped in your way: it answers after this long (s), maybe (chance)
  bump: [0.35, 0.8, 1.2, 2.2], // a car you knock into: it leans on it after [from, to] s, for [from, to] s
  voices: 3,             // traffic horns heard at once
  range: 6, ref: 0.8,    // heard: out to 60 m, half level at 8 m
  level: 0.09,
  rec: 3.2,                // the recorded one's level against the built one's (car-shots.js)
};
const HORN_NOTES = { car: 410, taxi: 430, hatch: 450, sports: 500, suv: 370, pickup: 350, van: 330, police: 390, amb: 360, fire: 190 };
const hornNote = c => HORN_NOTES[c.kind === 'police' || c.kind === 'amb' || c.kind === 'fire' ? c.kind : c.type] || HORN_NOTES.car;
let hornEvents = [], hornWas = false, hornBackAt = null, hornBumps = [];
const HORN_SHOUTS = ['"Are you BLIND?!"', '"Hey! Watch it!"', '"What the hell, man?!"', '"Learn to drive!"', '"You\'re paying for that!"'];
// sound a car's horn for len seconds (heard: tickHorns)
function honk(c, len) { if (!hornEvents.some(e => e.c === c && T < e.t0 + e.len)) hornEvents.push({ c, len, t0: T, f: hornNote(c) }); }
// the lane traffic that might honk: driving itself, near you
const hornDriver = c => c !== me && !c.parked && !c.player && !c.remote && !c.racer && !c.ev && !c.patrol && !c.wrecked && !c.loose && !c.hidden && !c.rider && c.kind !== 'taxi';
// a red (or amber) light just ahead of c: waiting there isn't your fault
function hornRedAhead(c) {
  for (let d = 0; d <= 2.6; d += 0.4) {
    const x = c.x + c.hx * d, y = c.y + c.hy * d;
    if (ROAD[idx(Math.floor(x), Math.floor(y))] !== 3) continue;
    return light(Math.floor(x / 8) * 8, Math.floor(y / 8) * 8, Math.abs(c.hy) > Math.abs(c.hx), T) !== 'G';
  }
  return false;
}
// where o is from c: [along its line (from its nose), across it]
function hornRel(c, o) {
  const dx = rel(o.x - c.x), dy = rel(o.y - c.y), [hl] = carFootprint(c);
  return [dx * c.hx + dy * c.hy - hl, Math.abs(-dx * c.hy + dy * c.hx)];
}
// each frame (main.js): you holding H; the traffic's patience with you
// you've knocked into car c (main.js): somebody's at its wheel, so a long blast at you in a moment, and now and then
// a word through the window. Not a parked car, a cruiser or an ambulance, a racer, another player's, or a wreck.
function hornBumped(c, impact, rand = Math.random) {
  if (!c || c.parked || c.emptied || c.wrecked || c.remote || c.patrol || c.pursuit || c.ev || c.racer || c.player || playerCar(c) || c.towed) return false;
  if (T < (c.hornCool || 0) || hornBumps.some(b => b.c === c)) return false;
  const B = HORN.bump;
  hornBumps.push({ c, at: T + B[0] + rand() * (B[1] - B[0]), len: B[2] + rand() * (B[3] - B[2]) * Math.min(1, 0.4 + impact), shout: rand() < 0.5 });
  c.hornCool = T + HORN.cool + 2;
  return true;
}
function stepCarHorns(dt) {
  hornEvents = hornEvents.filter(e => T < e.t0 + e.len + 0.2 && cars.includes(e.c));
  for (const b of hornBumps) if (T >= b.at && cars.includes(b.c) && !b.c.wrecked && !b.c.emptied) { // (a car you knocked into)
    honk(b.c, b.len);
    if (b.shout && mode === 'drive' && Math.hypot(rel(b.c.x - px), rel(b.c.y - py)) < 2 && !(msgT > 0.5)) say(pick(HORN_SHOUTS), 2);
  }
  hornBumps = hornBumps.filter(b => T < b.at && cars.includes(b.c));
  const you = mode === 'drive' && me && !me.wrecked ? me : null;
  const on = !!(you && !you.ev && K.KeyH);
  if (you) you.horn = on;
  if (on && !hornWas) { // you've just sounded it: a car sat in your way may give it back
    const o = cars.find(c => hornDriver(c) && Math.abs(c.v || 0) < HORN.still && (() => { const [al, ac] = hornRel(you, c); return al > 0 && al < 1.4 && ac < HORN.side; })());
    hornBackAt = o && Math.random() < HORN.back[2] ? { c: o, t: T + HORN.back[0] + Math.random() * (HORN.back[1] - HORN.back[0]) } : null;
  }
  hornWas = on;
  if (hornBackAt && T >= hornBackAt.t) { if (cars.includes(hornBackAt.c)) honk(hornBackAt.c, 0.35); hornBackAt = null; }
  const them = [you, ...cars.filter(c => c.remote && !c.parked)].filter(Boolean); // (you, and other players' cars: net.js)
  if (!them.length) return;
  for (const c of cars) {
    if (!hornDriver(c) || Math.abs(rel(c.x - px)) > HORN.near || Math.abs(rel(c.y - py)) > HORN.near) { if (c.hornWait) c.hornWait = 0; continue; }
    let blocked = false;
    for (const o of them) {
      const [al, ac] = hornRel(c, o);
      if (ac > HORN.side) continue;
      const ov = (o.v || 0) * (Math.cos(o.travelA ?? Math.atan2(o.hy, o.hx)) * c.hx + Math.sin(o.travelA ?? Math.atan2(o.hy, o.hx)) * c.hy); // (o's speed along c's line)
      if (al > HORN.ahead[0] && al < HORN.ahead[1] && Math.abs(c.v || 0) < HORN.still && Math.abs(o.v || 0) < HORN.still && !hornRedAhead(c)) blocked = true;
      if (T < (c.hornCool || 0)) continue;
      if (al > 0 && al < HORN.ahead[0] + HORN.cut[1] && ov > 0.25 && (c.v || 0) > 0.5 && (c.v || 0) - ov > HORN.cut[0]) { honk(c, 0.5 + Math.random() * 0.3); c.hornCool = T + HORN.cool; } // cut up
      else if (al > 0 && al < HORN.head[0] && ov < -HORN.head[1]) { honk(c, 1 + Math.random() * 0.5); c.hornCool = T + HORN.cool; } // coming at it
    }
    if (!blocked) { c.hornWait = 0; c.hornN = 0; continue; }
    c.hornWait = (c.hornWait || 0) + dt;
    if (c.hornWait >= (c.hornN ? c.hornNext : HORN.wait)) {
      c.hornN = (c.hornN || 0) + 1; honk(c, Math.min(1.6, 0.18 + 0.25 * c.hornN));
      c.hornNext = c.hornWait + HORN.again[0] + Math.random() * (HORN.again[1] - HORN.again[0]);
    }
  }
}

// ---- heard (audio.js, each frame): yours, the nearest other player's, and the traffic's
let hornVoices = null;
function hornVoice() {
  const g = v => { const n = actx.createGain(); n.gain.value = v; return n; };
  const v = { c: null, out: g(0), pan: actx.createStereoPanner(), bp: filt('bandpass', 1100, 0.9), lp: filt('lowpass', 4000, 0.7) };
  v.a = actx.createOscillator(); v.a.type = 'square'; v.b = actx.createOscillator(); v.b.type = 'square';
  v.built = g(1); v.a.connect(v.bp); v.b.connect(v.bp); v.bp.connect(v.built).connect(v.lp).connect(v.out).connect(v.pan).connect(sfxBus);
  v.a.start(); v.b.start();
  return v;
}
function tickHorns(dt, now) {
  if (!actx) return;
  hornVoices ??= Array.from({ length: HORN.voices + 2 }, hornVoice);
  const quiet = mode === 'room' || !worldReady;
  const sounding = [];
  if (!quiet) {
    if (me?.horn && mode === 'drive') sounding.push({ c: me, mine: true });
    const remote = cars.filter(c => c.remote && c.horn).sort((p, q) => Math.hypot(rel(p.x - px), rel(p.y - py)) - Math.hypot(rel(q.x - px), rel(q.y - py)))[0];
    if (remote) sounding.push({ c: remote });
    for (const e of hornEvents) if (T >= e.t0 && T < e.t0 + e.len && sounding.length < HORN.voices + 2) sounding.push({ c: e.c, e });
  }
  for (let k = 0; k < hornVoices.length; k++) {
    const v = hornVoices[k], s = sounding[k];
    if (!s) { v.out.gain.setTargetAtTime(0, now, 0.02); hornRecorded(v, null, 0, now); v.c = null; v.at = null; continue; }
    const f = s.e?.f || hornNote(s.c), p = s.mine ? { gain: 1, pan: 0, cutoff: 2600, distance: 0 } : worldSoundProfile(s.c.x, s.c.y, roadGroundHeight(s.c.x, s.c.y) + 0.08, HORN.range * 1.5, HORN.ref);
    const shell = me && mode === 'drive' && !s.mine ? 0.6 : 1;
    v.a.frequency.setTargetAtTime(f, now, 0.005); v.b.frequency.setTargetAtTime(f * 1.26, now, 0.005); // (a major third)
    v.lp.frequency.setTargetAtTime(Math.min(p.cutoff, 4000), now, 0.02); v.pan.pan.setTargetAtTime(p.pan, now, 0.02);
    const recorded = hornRecorded(v, s.c, f, now); v.built.gain.setTargetAtTime(recorded ? 0 : 1, now, 0.005);
    const gain = HORN.level * p.gain * shell * (s.mine ? 0.55 : 1);
    v.out.gain.setTargetAtTime(gain, now, 0.012);
    v.c = s.c; v.at = { f, gain, pan: p.pan, mine: !!s.mine, id: s.c.id, recorded }; // (for the tests)
  }
}
