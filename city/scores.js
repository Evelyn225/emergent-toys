// ===== Marlow's jobs (regulars.js): a heist you talk over first, then do, then get away with. He names a place; you
// buy as much help as you like (or none); then after dark you let yourself in with his key and it's a question of nerve.
// Everything you take makes a noise and the noise only dies down while you're still. Somebody walks past with a torch now and
// then, and moving or working while they do is the loudest thing of all. Fill the meter and the alarm goes. You can carry
// so much, and you can stop whenever you like: it isn't yours until it's at the drop, with nobody behind you.
// With friends about you can bring them along: net-scores.js. The same rules run for one or for several (scoreReferee), and
// what they decide comes back as things that happened (scoreEvent), to you or to all of you.
// (Breaking in on your own, and the museum and the Grand Hotel, are as they were: crime-ui.js, museum.js, grand-hotel.js.)
const SCORES = [
  { id: 'jeweler', word: 'JEWELER', title: 'The jeweler', from: 21, to: 5, cap: 5, news: 'burglary', pitch: '"A jeweler. Four cases and a safe, and a lock my nephew could open. We\'ll start there."',
    spots: [['the watches', 1.9, 3.9, 1.2, 180, 13, 3, 2], ['the front counter', 5, 2.1, 1.2, 160, 12, 3, 2], ['the bracelets', 8.2, 4.3, 1.2, 200, 14, 3, 2], ['the safe in the back', 11, 2.5, 1, 500, 25, 5, 2]] },
  { id: 'bank', word: 'BANK', title: 'The bank', from: 21, to: 5, cap: 5, news: 'bankjob', pitch: '"A bank. I know. But this one\'s vault was fitted by a man I play cards with, and he plays cards badly."',
    spots: [['the left-hand till', 4, 2.4, 1.25, 230, 10, 2.5, 1], ['the middle till', 7, 2.4, 1.25, 230, 10, 2.5, 1], ['the right-hand till', 10, 2.4, 1.25, 230, 10, 2.5, 1], ['the manager\'s desk', 2.4, 6.2, .95, 160, 6, 2, 1], ['the vault', 12.4, 4.5, 1.3, 1100, 25, 5, 4]] },
  { id: 'casino', word: 'CASINO', title: 'The casino', from: 2, to: 5, cap: 6, news: 'bankjob', pitch: '"The casino. They shut at two and count till three, and then for two hours it\'s one man and a sandwich. I\'ve been thinking about that sandwich for eleven years."',
    spots: [['the cashier\'s cage', 11, 2.2, 1.3, 1800, 26, 5, 4], ['the big table', 10.7, 9.2, 1.1, 420, 9, 2.5, 1], ['a chip float', 7.1, 6.6, 1.1, 300, 8, 2.5, 1], ['the other float', 16.7, 6.6, 1.1, 300, 8, 2.5, 1], ['a slot machine', 1.6, 7.2, 1.3, 280, 20, 4, 1], ['the slot by the door', 1.6, 12.4, 1.3, 280, 20, 4, 1]] },
];
const SCORE_HELP = {
  plan: { name: 'The inside word', cost: [60, 150, 250], note: 'what each thing is worth, and more warning of the guard' },
  camera: { name: 'Somebody to see to the camera', cost: [120, 350, 400], note: 'if it goes wrong, nobody knows it was you' },
  felt: { name: 'Felt soles and a quiet drill', cost: [70, 140, 200], note: 'everything makes less noise' },
  bag: { name: 'A bigger bag', cost: [60, 120, 180], note: 'two more things out of the door' },
  car: { name: 'A fast car at the door', cost: [90, 150, 150], note: 'with the engine warm' },
};
const SCORE_CUT = .3, SCORE_CLEAN = .15, SCORE_CLOCK = 170, SCORE_REST = 2; // (his share; extra for no alarm; seconds until the night man's back; days before the next one)
const SCORE_NOISE = { walk: 1.6, run: 8, still: 3.6, lit: 34, felt: .68, max: 100 };
const score = { done: 0, day: -99, took: 0, plan: null }; // plan: { k, door, help: {} }: the one that's on
const SCORE_WALK = .13, SCORE_LIT = 2.6; // (how fast the night man goes by, cells a second; how long his light's in the window)
let heist = null; // under way: { S, plan, mine (it's your plan with Marlow), crew (net-scores.js; null on your own), stage: 'in' | 'away', haul, bag, cap, noise, spots, t, work, next, warn, lit, alarm, drop }
const scoreDoorOf = plan => doors[plan.door];
// which one he's got in mind. Once you've done all three they come round again, for less
function scoreOffer() {
  if (score.plan) return score.plan; if (dayNum - score.day < SCORE_REST) return null;
  const k = score.done < SCORES.length ? score.done : Math.floor(hash(dayNum, 31, 7717) * SCORES.length), S = SCORES[k], s = regularSpot('marlow');
  const list = doors.map((d, i) => [d, i]).filter(([d]) => d.sh.word === S.word).sort(([p], [q]) => near(p.x, p.y, s.x, s.y) - near(q.x, q.y, s.x, s.y)); if (!list.length) return null;
  return { k, door: list[score.done < SCORES.length ? 0 : Math.floor(hash(dayNum, 32, 7717) * Math.min(5, list.length))][1], help: {} };
}
function takeScore() { const p = scoreOffer(); if (!p || score.plan) return false; score.plan = p; scorePin(); return true; }
function buyScoreHelp(id) {
  const p = score.plan, h = SCORE_HELP[id]; if (!p || !h || p.help[id] || heist) return false;
  const cost = h.cost[p.k]; if (!pay(cost)) return false;
  p.help[id] = true; return true;
}
function scorePin() {
  if (mapWaypoint && mapWaypoint.id !== 'score') return;
  const q = scoreTarget(); mapWaypoint = q ? { id: 'score', name: q.what, x: q.x, y: q.y } : null; MAP_NAV.path = null; MAP_NAV.routeFrom = null; MAP_NAV.next = 0;
}
function scoreTarget() {
  if (heist && (heist.stage === 'away' || heist.crew && heist.haul && !scoreIn())) return { x: heist.drop.x, y: heist.drop.y, what: 'The drop' };
  if (heist) return null;
  const ask = !score.plan && net.on ? netScoreAsked() : null, plan = score.plan || ask; if (!plan) return null;
  const d = scoreDoorOf(plan); return { x: worldCoord(d.x - d.nx), y: worldCoord(d.y - d.ny), what: `${SCORES[plan.k].title} (${ask ? `${ask.name}'s` : 'Marlow\'s'} job)` };
}
const scoreHour = S => S.from < S.to ? tod >= S.from && tod < S.to : tod >= S.from || tod < S.to;
// at the door of the place, on foot: the plan's door, or null
function scoreDoorNear(plan = heist ? null : score.plan) { if (mode !== 'walk' || !plan) return null; const d = scoreDoorOf(plan); return near(d.x, d.y, px, py) < .3 && lookHit && lookHit.d < .4 && SHOP[idx(lookHit.mx, lookHit.my)] === d.sh ? d : null; }
function scoreDoorPrompt() {
  if (heist?.crew) return netScoreDoorPrompt();
  const d = scoreDoorNear(); if (!d) return netScoreWaiting();
  const S = SCORES[score.plan.k]; return wanted.stars ? 'Not with the police about.' : scoreHour(S) && !openAt(d.sh, tod) ? 'E: in, with Marlow\'s key' + (net.on ? netScoreWho() : '') : `Marlow's job: come back after ${clock12(S.from)}`;
}
const scoreClear = () => wanted.stars ? 'Not with them behind you. Lose them first.' : '';
const scoreFront = d => [worldCoord(d.x - d.nx), worldCoord(d.y - d.ny), Math.atan2(d.ny, d.nx)];
function newHeist(p, mine = true) {
  const S = SCORES[p.k], d = scoreDoorOf(p);
  return { S, plan: p, mine, crew: null, stage: 'in', haul: 0, bag: 0, cap: S.cap + (p.help.bag ? 2 : 0), noise: 0, t: 0, work: null, next: 11, warn: 0, lit: 0, pass: 0, gone: 99, heard: false, alarm: false, x: px, y: py, drop: scoreDrop(...scoreFront(d)),
    spots: S.spots.map(([name, x, y, z, val, noise, secs, n], k) => ({ k, name, x, y, z, val, noise, secs, n, of: n, p: 0 })) };
}
function enterScore(p) { // through the door, into the dark
  const S = SCORES[p.k], d = scoreDoorOf(p), ret = scoreFront(d), cell = [Math.floor(worldCoord(d.x + d.nx)), Math.floor(worldCoord(d.y + d.ny))];
  enterRoom(ROOM_FOR[S.word], { ...d.sh, cell, district: districtAt(...cell), ret, line: '', burgled: true, camera: !p.help.camera, light: .3, loot: 9, score: true }, [0, 0, -Math.PI / 2]);
  px = room.W / 2; py = room.H - 1.6; room.props = room.props.filter(q => !q.fig || q.still && !q.cutout);
}
function startScore() {
  if (heist?.crew) return netScoreEnter();
  const d = scoreDoorNear(); if (!d) return false;
  const p = score.plan, S = SCORES[p.k]; if (wanted.stars || !scoreHour(S) || openAt(d.sh, tod)) return say(scoreDoorPrompt(), 3), true;
  if (p.help.car) { const at = scoreFront(d), l = laneNear(...at), c = addCar({ x: l.x, y: l.y, hx: l.hx, hy: l.hy, body: GRAY, type: 'sports', getaway: true, mine: true }); parkCar(c); p.car = c; }
  enterScore(p); heist = newHeist(p); if (net.on) netScoreStart();
  if (mapWaypoint?.id === 'score') scorePin();
  say(`The key turns. It's dark, and it's all still here. Out before the night man's back: ${Math.round(SCORE_CLOCK / 60 * 2) / 2} minutes or so.`, 5); return true;
}
const scoreIn = () => mode === 'room' && heist?.stage === 'in' && !!room.score;
const scoreSpot = () => { let best = null, bd = 1.25; for (const s of heist.spots) { const d = Math.hypot(s.x - px, s.y - py); if (s.n && d < bd) { bd = d; best = s; } } return best; };
function scorePrompt() { // (crime-ui.js crimePrompt: instead of the usual burglar's)
  const h = heist, s = scoreSpot(), due = h.alarm && policeDueIn() > 0 ? `ALARM! Police in ${Math.ceil(policeDueIn())}s   ` : h.alarm ? 'ALARM! Get out!   ' : '';
  if (h.work) return due + `Working on ${h.work.s.name}...   E: stop`;
  return due + (s ? h.bag >= h.cap ? 'The bag\'s full.   ' : `E: ${s.name}${h.plan.help.plan ? ` (${fmt$(s.val).replace('.00', '')})` : ''}   ` : '') + (nearExit() ? 'E: out, with what you\'ve got' : s ? '' : 'Quietly.');
}
function scoreUse() { // E in there. -> true if it was ours
  if (!scoreIn()) return heist?.crew ? netScoreUse() : false;
  const h = heist, s = scoreSpot();
  if (h.work) { h.work = null; return true; }
  if (nearExit() && !(s && Math.hypot(s.x - px, s.y - py) < .7)) { leaveRoom(); return true; } // (stepScore sees you're out)
  if (!s) return true;
  if (h.bag >= h.cap) { say('It won\'t go in. The bag\'s full.', 2); return true; }
  h.work = { s, x: px, y: py }; if (h.crew) netScoreWorked(); return true;
}
// your own feet and hands in there this frame: { s: what you're working on, rate: the noise you make walking, moving }
function scoreMine(dt) {
  const h = heist, v = Math.hypot(px - h.x, py - h.y) / Math.max(dt, 1e-3), moving = v > .15; h.x = px; h.y = py;
  if (h.work && (Math.hypot(px - h.work.x, py - h.work.y) > .35)) h.work = null;
  return { s: h.work?.s || null, moving, rate: moving && body.crouch < .5 ? (v > 2.05 ? SCORE_NOISE.run : SCORE_NOISE.walk) * (1 + h.bag * .08) : 0 };
}
// the guard, the noise, the clock and what comes loose, for everybody who's in there. tell(what, about): it happened
function scoreReferee(dt, who, tell, grace = .3) {
  const h = heist, felt = h.plan.help.felt ? SCORE_NOISE.felt : 1, loud = () => who.filter(w => w.moving || w.s); h.t += dt;
  // the guard going by: footsteps, then the light. (Not while somebody's got him talking)
  h.gone += dt;
  if (h.stall > 0 && !h.lit) h.stall -= dt;
  else {
    h.next -= dt;
    if (!h.lit && !h.warn && h.next <= 0) { h.warn = h.plan.help.plan ? 3 : 1.9; tell('steps', {}); }
    else if (h.warn) { if ((h.warn -= dt) <= 0) { h.warn = 0; h.lit = SCORE_LIT; h.heard = false; } }
    else if (h.lit) {
      if (!h.heard && h.lit < SCORE_LIT - grace && loud().length) { const ids = loud().map(w => w.id); h.heard = true; h.noise += SCORE_NOISE.lit * felt; for (const w of who) if (ids.includes(w.id)) w.s = null; tell('heard', { ids, back: h.noise >= SCORE_NOISE.max }); }
      if ((h.lit -= dt) <= 0) { h.lit = 0; h.gone = 0; h.pass++; h.next = 12 + hash(Math.floor(h.t), 5, 919) * 12; }
    }
  }
  if (h.alarm) h.noise = SCORE_NOISE.max;
  else {
    let made = 0; for (const w of who) made += w.s ? w.s.noise / w.s.secs : w.rate;
    if (made || loud().length) h.noise += made * felt * dt; else h.noise = Math.max(0, h.noise - SCORE_NOISE.still * dt);
    if (h.noise >= SCORE_NOISE.max) tell('alarm', { why: 0 }); else if (h.t > SCORE_CLOCK) tell('alarm', { why: 1 });
  }
  for (const s of h.spots) { // (two of you at the same thing: twice as fast, and the same noise for it in the end)
    const on = who.filter(w => w.s === s); if (!on.length || !s.n) { s.p = 0; continue; }
    if ((s.p += dt * on.length) >= s.secs) { s.p = 0; for (const w of on) w.s = null; tell('took', { to: on[0].id, k: s.k, n: s.n - 1 }); }
  }
}
const SCORE_ALARMS = ['Something, somewhere, was loud enough.', 'A key in the front door. "...hello?"'];
function scoreEvent(what, d) {
  const h = heist, inside = scoreIn();
  if (what === 'steps' && inside) { say('Footsteps outside...', h.plan.help.plan ? 3 : 1.9); if (actx) for (let k = 0; k < 4; k++) burst(actx.currentTime + k * .42, .05, [filt('lowpass', 320)], .16); }
  if (what === 'heard' && inside) { say(d.back ? 'The light swings back.' : 'The light stops. Then it moves on.', 2); if (!h.crew || d.ids.includes(net.selfId)) h.work = null; }
  if (what === 'alarm' && !h.alarm) {
    h.alarm = true; h.noise = SCORE_NOISE.max; if (h.mine) tieAlarm(); if (inside) raiseAlarm(h.S.news === 'bankjob');
    say(SCORE_ALARMS[d.why] + (inside || !h.crew ? ' ALARM. Take what you\'ve got and go.' : ' ALARM. Get them out of there.'), 4);
  }
  if (what === 'took') {
    const s = h.spots[d.k], name = s.name[0].toUpperCase() + s.name.slice(1), me_ = !h.crew || d.to === net.selfId; s.n = d.n; s.p = 0; if (h.work?.s === s) h.work = null;
    if (me_) { h.bag++; h.haul += s.val; if (actx) sfxUse('click'); }
    if (me_ || inside) say(`${me_ ? '' : `${netScoreName(d.to)} has it. `}${name}: ${fmt$(s.val)}.${s.n ? ' There\'s more.' : ' That\'s the last of it.'}${me_ && h.bag >= h.cap ? ' The bag\'s full.' : ''}`, 2.5);
  }
}
function scoreDrop(x, y) {
  const list = doors.filter(d => d.sh.word === 'STORAGE' && (q => q > 16 && q < 60)(near(d.x, d.y, x, y))), d = (list.length ? list : doors.filter(d => d.sh.word === 'STORAGE')).sort((p, q) => Math.abs(near(p.x, p.y, x, y) - 28) - Math.abs(near(q.x, q.y, x, y) - 28))[0];
  return { x: worldCoord(d.x - d.nx), y: worldCoord(d.y - d.ny), name: `the storage unit on ${streetBy(d.x, d.y)}` };
}
const scoreSpent = () => { if (heist.mine) { tieRobbed(); score.plan = null; score.day = dayNum; } }; // (that job's been done, or tried)
const scoreCarBack = h => { const c = h.plan.car; if (c) { c.getaway = false; if (c !== me) c.mine = false; h.plan.car = null; } };
// the bag, in a car that hits something: some of it goes out of the window
function scoreSpill(dt) {
  const h = heist; if (!(mode === 'drive' || mode === 'ride') || !me || !h.haul) { h.v0 = 0; return; }
  const v = Math.abs(me.v), lost = (h.v0 || 0) - v; h.v0 = v;
  if (lost > (mode === 'ride' ? .9 : .5) && lost / Math.max(dt, 1e-3) > 8) { const n = Math.min(h.haul, Math.round(h.haul * clamp(lost * .035, .02, .08) / 5) * 5); if (n) { h.haul -= n; say(`The bag splits. ${fmt$(n)} goes out of the window.`, 3); } }
}
const scoreAtDrop = () => { const d = near(px, py, heist.drop.x, heist.drop.y); return mode === 'walk' && d < .35 || (mode === 'drive' || mode === 'ride') && !!me && d < .8 && Math.abs(me.v) < STOP_V; };
const scoreShare = (haul, clean, heads = 1) => Math.round((haul + clean) * (1 - scoreCut()) / heads / 5) * 5; // (what each of you gets of a bag, after Marlow)
const scoreNote = first => first && score.done === SCORES.length ? ' There\'s a note in the unit: "THAT WAS THE ONE. I\'M DONE. - M." Underneath: "COME BY THURSDAY."' : '';
function stepScores(dt) {
  if (!heist || dream) return;
  const h = heist; if (h.crew) return netScoreStep(dt);
  if (h.stage === 'in') {
    if (scoreIn()) return scoreReferee(dt, [scoreMine(dt)], scoreEvent);
    if (mode !== 'walk') return; // (still on the way out)
    if (!h.haul) { scoreCarBack(h); if (h.alarm) scoreSpent(); heist = null; scorePin(); return say(h.alarm ? 'Out, with nothing. Marlow will have heard.' : 'Out, with nothing. It\'ll keep.', 4); }
    h.stage = 'away'; h.v0 = 0; scoreSpent(); scorePin();
    newsEvent(h.S.news, px, py, { anon: true });
    return say(`${fmt$(h.haul)} in the bag. ${h.alarm ? 'Lose them, then get it' : 'Nobody\'s noticed. Get it'} to ${h.drop.name}.`, 6);
  }
  scoreSpill(dt); if (!scoreAtDrop()) return;
  if (wanted.stars) { if (T - (h.told ?? -9) > 6) { h.told = T; say(scoreClear(), 3); } return; }
  const clean = h.alarm ? 0 : Math.round(h.haul * SCORE_CLEAN), mine = scoreShare(h.haul, clean), first = score.done < SCORES.length; scoreCarBack(h); heist = null; scorePin();
  earn(mine); score.done++; score.took += mine; regularWarm('marlow', 2); noto.level = clamp(noto.level + (h.alarm ? 6 : 1), 0, 100);
  say(`${clean ? 'Not a sound, all night: that\'s worth extra. ' : ''}After Marlow's share, ${fmt$(mine)} is yours.${scoreNote(first)}`, 8); saveGame();
}
// arrested, or out cold: the bag's gone, and that's that job
function failScore() { if (!heist) return false; if (heist.crew) return netScoreFail(); const had = heist.haul > 0; scoreSpent(); scoreCarBack(heist); heist = null; scorePin(); return had; }
function marlowText() {
  if (!heist) return score.plan ? `MARLOW'S JOB: ${SCORES[score.plan.k].title.toLowerCase()}, after ${clock12(SCORES[score.plan.k].from)}` : '';
  if (heist.crew) return netScoreText();
  return heist.stage === 'away' ? `MARLOW'S JOB: ${fmt$(heist.haul)} to ${heist.drop.name}${wanted.stars ? ' | lose them first' : ''}` : '';
}
// ---- the screen: the noise, the bag and the clock, over the room; a mark over whatever's still there to take
function scoreOverlay() {
  if (heist?.crew && !scoreIn()) return netScoreOverlay();
  if (!scoreIn() || panelOpen()) return;
  const h = heist, fs = clamp(Math.round(cv.height / 42), 13, 26), n = 24, q = clamp(h.noise / SCORE_NOISE.max, 0, 1), left = Math.max(0, SCORE_CLOCK - h.t);
  if (h.lit) scoreTorch(1 - h.lit / SCORE_LIT);
  g.save(); g.textBaseline = 'top'; g.font = `bold ${fs}px monospace`;
  for (const s of h.spots) {
    if (!s.n) continue; const at = netProject(s.x - px, s.y - py, s.z + .12); if (!at) continue;
    const near_ = Math.hypot(s.x - px, s.y - py) < 1.25, f = clamp(projY * .1 / at.depth * FS, 11, 34) * (near_ ? 1.15 : 1), text = '$'.repeat(s.n);
    g.font = `bold ${Math.round(f)}px monospace`; const w = g.measureText(text).width, x = at.c * cw - w / 2, y = smoothRow(at.c, at.r) * FS - f + Math.sin(T * 3 + s.x) * f * .08;
    g.fillStyle = '#000'; g.fillText(text, x + 1.5, y + 1.5); g.fillStyle = near_ ? '#ffe36b' : '#b0913a'; g.fillText(text, x, y);
  }
  g.font = `bold ${fs}px monospace`;
  const k = Math.round(q * n), top = `NOISE [${'#'.repeat(k)}${'.'.repeat(n - k)}]`, low = `BAG ${h.bag}/${h.cap}   ${fmt$(h.haul)}   ${h.alarm ? 'ALARM' : `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`}`, w = Math.max(g.measureText(top).width, g.measureText(low).width), x = (cv.width - w) / 2, y = Math.max(hudBottom, wantedBottom || 0) + FS * 4; // (under whatever's being said)
  g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(x - 10, y - 6, w + 20, fs * 2.7);
  g.fillStyle = h.alarm ? (fract(T * 4) < .5 ? '#f44' : '#fff') : q > .75 ? '#f76' : q > .45 ? '#fc6' : '#9d9'; g.fillText(top, x, y); g.fillStyle = '#ddd'; g.fillText(low, x, y + fs * 1.3);
  if (h.work) { const m = Math.round(clamp(h.work.s.p / h.work.s.secs, 0, 1) * 16), t = `[${'='.repeat(m)}${' '.repeat(16 - m)}]`, tw = g.measureText(t).width; g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(cv.width / 2 - tw / 2 - 6, cv.height * .58 - 4, tw + 12, fs + 8); g.fillStyle = '#ffe36b'; g.fillText(t, cv.width / 2 - tw / 2, cv.height * .58); }
  if (h.warn || h.lit) { const t = h.lit ? 'KEEP STILL' : 'footsteps...', tw = g.measureText(t).width; g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(cv.width / 2 - tw / 2 - 8, y + fs * 3.1, tw + 16, fs + 8); g.fillStyle = h.lit ? '#fff' : '#fc6'; g.fillText(t, cv.width / 2 - tw / 2, y + fs * 3.1 + 4); }
  if (h.crew) netScoreCrewLines(fs, y + fs * (h.warn || h.lit ? 5 : 3.1));
  g.restore();
}
// the guard's torch through the window, crossing the room in the same cells everything else is drawn in
function scoreTorch(q) {
  const cx = cv.width * (-.15 + 1.3 * q), cy = cv.height * (.42 + .06 * Math.sin(q * 9)), r = cv.height * .34;
  g.save(); g.fillStyle = '#ffe9b0';
  for (let y = Math.floor((cy - r) / FS); y <= (cy + r) / FS; y++) for (let x = Math.floor((cx - r) / cw); x <= (cx + r) / cw; x++) {
    const d = Math.hypot((x + .5) * cw - cx, (y + .5) * FS - cy) / r; if (d >= 1) continue;
    g.globalAlpha = Math.ceil((1 - d) * 5) / 5 * .34; g.fillRect(x * cw, y * FS, cw, FS);
  }
  g.restore();
}
const scoresSave = () => score.done || score.plan ? { done: score.done, day: score.day, took: score.took, plan: score.plan ? { k: score.plan.k, door: score.plan.door, key: score.plan.key, help: { ...score.plan.help } } : null } : undefined;
function scoresLoad(d) {
  heist = null; Object.assign(score, { done: 0, day: -99, took: 0, plan: null }); if (!d || typeof d !== 'object') return;
  score.done = savedInt(d.done, 0, 1e6, 0); score.day = savedInt(d.day, -99, dayNum, -99); score.took = Number.isFinite(d.took) ? Math.max(0, d.took) : 0;
  const p = d.plan; if (p && SCORES[p.k] && doors[p.door]?.sh.word === SCORES[p.k].word) score.plan = { k: p.k, door: p.door, key: p.key === true || undefined, help: Object.fromEntries(Object.keys(SCORE_HELP).filter(id => p.help?.[id] === true).map(id => [id, true])) };
}
