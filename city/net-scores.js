// ===== Marlow's jobs with friends along (scores.js has the job itself). Whoever's job it is asks people; whoever's at the
// door when it starts, or turns up while it's on, is on the crew, and what they do is up to them. In there: more hands and
// more bags, and two at the same thing are through it in half the time. Outside: you can see the night man coming long before
// anybody inside hears him, so whistle (or sound the horn), or go and keep him talking. At the wheel: ready to go. Every bag that gets to the
// drop is split evenly between everybody on the crew, whoever carried it.
// One player's game is the referee (the host: whose job it is, or if they go, the lowest id left): it runs scoreReferee for
// everybody in there and says how things stand ('scoreNow'), and what's just happened ('scoreEv', numbered). Everybody
// else says what they're up to ('scoreMe'). Your bag is your own game's: it's only ever in one place.
const NET_SCORE = { hz: 8, here: 4, ask: 3600, lost: 10, grace: .6, see: 11, stalls: [8, 6, 4], whistle: 3, give: 600 }; // (here: how near the door counts as turned up; see: how long before he's there you can see him; give: seconds till a bag that never came is written off)
const NET_SCORE_TYPES = ['scoreAsk', 'scoreMe', 'scoreNow', 'scoreEv'];
const netScorePeer = id => { const p = net.peers.get(id); return p && p.hello && !p.mismatch ? p : null; };
const netScoreName = id => id === net.selfId ? 'You' : heist?.crew?.members.get(id)?.name || net.peers.get(id)?.name || 'Somebody';
const netScorePlace = plan => { const d = scoreDoorOf(plan); return `${SCORES[plan.k].title.toLowerCase()} on ${streetBy(d.x, d.y)}`; };
const netScoreMember = (id, name) => ({ id, name, where: 'out', bag: 0, haul: 0, work: -1, wn: 0, done: 0, rate: 0, moving: false, seen: netNow() }); // (wn: which go at something this is; done: the last one that's been settled)
const netScoreOn = () => net.on && heist?.crew ? heist.crew : null, netScoreHosting = () => { const c = netScoreOn(); return !!c && c.host === net.selfId; };

// ---- asking people along (Marlow's panel, or the list of players)
const netScoreAskable = () => net.on ? [...net.peers.values()].filter(p => p.hello && !p.mismatch) : [];
function netScoreAsk(p) {
  const plan = score.plan; if (!net.on || !plan || heist || !netScorePeer(p.id)) return false;
  (plan.asked ||= new Set()).add(p.id); net.tx.send('scoreAsk', { k: plan.k, door: plan.door }, p.id);
  netLog(`You ask ${p.name} along: ${netScorePlace(plan)}.`); say(`${p.name} knows where to be.`, 3); return true;
}
function netScoreCallOff() { for (const id of score.plan?.asked || []) if (net.on && net.peers.has(id)) net.tx.send('scoreAsk', { off: true }, id); }
// what you've been asked to: the latest, if they're still about
function netScoreAsked() {
  let best = null; for (const [id, q] of net.scoreAsks || []) { const p = netScorePeer(id); if (!p || netNow() - q.t > NET_SCORE.ask) { net.scoreAsks.delete(id); continue; } if (!best || q.t > best.t) best = { ...q, id, name: p.name }; }
  return best;
}
// who you've asked, as you stand at the door: ' (Sam's here, Jo's on the way)'
function netScoreWho() {
  const d = scoreDoorOf(score.plan), out = [...score.plan.asked || []].map(netScorePeer).filter(Boolean).map(p => `${p.name}'s ${netScoreTurnedUp(p, d) ? 'here' : 'on the way'}`);
  return out.length ? `   (${out.join(', ')})` : '';
}
// asked, and at the door before they are
function netScoreWaiting() {
  const q = heist || score.plan || !net.on ? null : netScoreAsked(); if (!q || !scoreDoorNear(q)) return '';
  const S = SCORES[q.k]; return scoreHour(S) ? `This is the place. ${q.name} has the key.` : `${q.name}'s job: come back after ${clock12(S.from)}`;
}
function netScoreTurnedUp(p, d) { const s = !p.stale && netViewOf(p); return !!s && s.rk === 'out' && near(s.x, s.y, d.x, d.y) < NET_SCORE.here; }

// ---- starting, and turning up
function netScoreCrew(id, host) { return { id, host, members: new Map([[net.selfId, netScoreMember(net.selfId, net.name)]]), seq: 0, heard: 0, sendT: 0, nowT: netNow(), stalled: 0, whistleT: -99, begun: false, emptyT: 0, out: 0, paid: 0, lastT: netNow(), handed: '', heat: 0 }; }
function netScoreStart() { // (scores.js: you've just gone in, on your own job)
  if (![...heist.plan.asked || []].some(netScorePeer)) return; // (nobody asked: it's just you)
  heist.crew = netScoreCrew(netRandomId(), net.selfId); if (heist.plan.car) { netMyCarId(heist.plan.car); netSendParked(); } // (so whoever's driving can see it, and take it)
  netScoreInvite();
}
function netScoreInvite() {
  const h = heist, c = h.crew, d = scoreDoorOf(h.plan);
  for (const id of h.plan.asked || []) { const p = netScorePeer(id); if (p && !c.members.has(id) && netScoreTurnedUp(p, d)) net.tx.send('scoreEv', { id: c.id, ev: 'join', k: h.plan.k, door: h.plan.door, help: Object.keys(SCORE_HELP).filter(k => h.plan.help[k]) }, id); }
}
function netScoreJoin(d, from, p) {
  if (heist || dream || sleep || wanted.busted || !net.scoreAsks?.has(from)) return;
  const q = net.scoreAsks.get(from); if (d.k !== q.k || d.door !== q.door || !netScoreId(d.id)) return;
  const help = Array.isArray(d.help) ? d.help : []; net.scoreAsks.delete(from);
  heist = newHeist({ k: q.k, door: q.door, help: Object.fromEntries(Object.keys(SCORE_HELP).filter(k => help.includes(k)).map(k => [k, true])) }, false);
  heist.crew = netScoreCrew(d.id, from); heist.crew.members.set(from, netScoreMember(from, p.name)); netScoreTell(); scorePin();
  say(`${p.name}'s inside. E at the door to go in after them, or stay out here and watch for the night man.`, 7);
}
// at the door while it's on: anybody on the crew who's out here can go in
function netScoreDoorPrompt() {
  const h = heist; if (h.stage !== 'in' || !scoreDoorNear(h.plan)) return '';
  const inside = [...h.crew.members.values()].filter(m => m.where === 'in' && m.id !== net.selfId).map(m => m.name);
  return h.fell ? '' : h.alarm ? 'Not with that going off.' : wanted.stars ? 'Not with the police about.' : `E: in${inside.length ? `, after ${inside.join(' and ')}` : ', with Marlow\'s key'}`;
}
function netScoreEnter() {
  const h = heist, line = netScoreDoorPrompt(); if (!line) return false;
  if (line[0] !== 'E') return say(line, 3), true;
  enterScore(h.plan); h.x = px; h.y = py; netScoreTell(); scorePin(); return true;
}

// ---- the night man, out in the street where only the crew's looking for him: he comes along the front, shines his light in as
// he passes, and goes off the other way. How long till the light, and where that puts him
const netScoreDue = h => h.warn || h.next + (h.plan.help.plan ? 3 : 1.9);
function netScoreGuard() {
  const h = heist; if (!h || h.stage !== 'in') return null;
  const due = netScoreDue(h), u = h.lit ? h.lit - SCORE_LIT : h.gone < 9 ? -SCORE_LIT - h.gone : due < NET_SCORE.see ? due : null; if (u === null) return null;
  const d = scoreDoorOf(h.plan), way = h.pass % 2 ? -1 : 1, dir = h.gone < 9 && !h.lit ? -way : way, along = -dir * (u + SCORE_LIT / 2) * SCORE_WALK, L = Math.hypot(d.nx, d.ny) || 1, nx = d.nx / L, ny = d.ny / L, tx = -ny, ty = nx;
  return { x: worldCoord(d.x - nx * .17 + tx * along), y: worldCoord(d.y - ny * .17 + ty * along), hx: tx * dir, hy: ty * dir, due: u > 0 ? u : 0, stalled: h.stall > 0 && !h.lit };
}
const NET_SCORE_GUARD = figGuardLook(41);
function netScoreDraw() { // (with the other players: net.js)
  if (!netScoreOn() || mode === 'room') return;
  const q = netScoreGuard(); if (!q) return;
  const vx = rel(q.x - px), vy = rel(q.y - py), d = Math.hypot(vx, vy); if (d > vis || d < .02) return;
  const talk = q.stalled && d < .6, fx_ = talk ? -vx / d : q.hx, fy_ = talk ? -vy / d : q.hy, z = walkGround(q.x, q.y);
  drawFigure(vx, vy, z, .178, fx_, fy_, NET_SCORE_GUARD, q.stalled ? 'stand' : 'walk' + (Math.floor(T * 7) & 7), { light: 7 });
  const lx = vx + fx_ * .035 - fy_ * .02, ly = vy + fy_ * .035 + fx_ * .02; // (his torch)
  drawArt(lx, ly, z + .085, .006, .006, ['*'], () => C(YEL, 15));
  if (!q.stalled) for (let k = 1; k < 5; k++) drawArt(lx + fx_ * k * .035, ly + fy_ * k * .035, z + .085 - k * .016, .012 + k * .004, .012, ['.'], () => C(YEL, 13 - k * 2));
}
// what E does out there: keep him talking, or whistle. (At the wheel, the horn does for a whistle: netScoreStep)
function netScoreOutside() {
  const h = netScoreOn() && heist; if (!h || h.stage !== 'in' || h.fell || mode !== 'walk') return null;
  const q = netScoreGuard(); if (!q) return null;
  const vx = rel(q.x - px), vy = rel(q.y - py), d = Math.hypot(vx, vy), left = NET_SCORE.stalls.length - h.crew.stalled;
  if (d < .32 && !h.lit && q.due && !q.stalled && left > 0 && (Math.cos(a) * vx + Math.sin(a) * vy) / d > .4) return { ev: 'stall', text: `E: ask him ${['the time', 'the way to the station', 'about his mother'][h.crew.stalled]}` };
  const at = scoreDoorOf(h.plan); if (near(at.x, at.y, px, py) < 1.6 && q.due > .4 && !q.stalled && h.crew.whistled !== h.pass && [...h.crew.members.values()].some(m => m.where === 'in')) return { ev: 'whistle', text: 'E: whistle, he\'s coming' };
  return null;
}
const netScorePrompt = () => netScoreOutside()?.text || '';
function netScoreUse() { const o = netScoreOutside(); if (!o) return false; netScoreAct(o.ev); return true; }
function netScoreAct(ev, more = {}) { // you've done something the referee needs to know about
  const c = heist.crew; if (ev === 'whistle') c.whistled = heist.pass;
  if (c.host === net.selfId) netScoreDid(ev, more, net.selfId); else net.tx.send('scoreEv', { id: c.id, ev, ...more }, c.host);
}

// ---- the referee's side
function netScoreSay(ev, data = {}) { const c = heist.crew; c.seq++; net.tx.send('scoreEv', { id: c.id, ev, q: c.seq, ...data }); netScoreHappened(ev, data); }
function netScoreDid(ev, d, from) { // something somebody on the crew did
  const h = heist, c = h.crew, m = c.members.get(from); if (!m) return;
  if (ev === 'whistle' && h.stage === 'in' && netNow() - c.whistleT > NET_SCORE.whistle) { c.whistleT = netNow(); netScoreSay('whistle', { by: from, horn: !!d.horn }); }
  if (ev === 'stall' && h.stage === 'in' && !h.lit && !(h.stall > 0) && c.stalled < NET_SCORE.stalls.length && netScoreDue(h) < NET_SCORE.see) { h.stall = NET_SCORE.stalls[c.stalled++]; netScoreSay('stall', { by: from, n: c.stalled }); netScoreNow(); }
  if (ev === 'fell' && m.where !== 'fell') { m.where = 'fell'; m.haul = m.bag = 0; m.work = -1; netScoreSay('fell', { by: from }); }
  if (ev === 'drop' && netNum(d.haul) && d.haul > 0) {
    const haul = Math.min(d.haul, netScoreMost(h) - c.paid); if (haul <= 0) return; const clean = h.alarm ? 0 : Math.round(haul * SCORE_CLEAN); m.haul = m.bag = 0; c.lastT = netNow();
    netScoreSay('paid', { by: from, haul, clean: !!clean, cash: scoreShare(haul, clean, c.members.size) });
  }
}
const netScoreMost = h => h.spots.reduce((n, s) => n + s.val * s.of, 0);
function netScoreHost(dt) {
  const h = heist, c = h.crew, now = netNow(), all = [...c.members.values()], up = m => m.id === net.selfId || net.peers.has(m.id) && now - m.seen < NET_SCORE.lost;
  if ((c.askT = (c.askT ?? 0) - dt) <= 0) { c.askT = 1; if (h.stage === 'in' && !h.alarm) netScoreInvite(); }
  const inside = all.filter(m => m.where === 'in' && up(m));
  if (h.stage === 'in') {
    const who = inside.map(m => ({ id: m.id, moving: m.moving, rate: m.rate, s: m.work >= 0 && m.wn > m.done ? h.spots[m.work] : null, m }));
    for (const s of h.spots) for (const w of who) if (w.s === s && w.m.bag >= h.cap) w.s = null;
    const work = new Map(who.map(w => [w, w.s]));
    if (inside.length) { c.begun = true; c.emptyT = 0; scoreReferee(dt, who, netScoreSay, NET_SCORE.grace); }
    else if (c.begun && (c.emptyT += dt) > 1.5) { // everybody's out
      const got = all.some(m => m.haul > 0) || c.paid > 0; if (!got && !h.alarm && !all.some(m => m.where === 'fell')) return netScoreSay('over', { keep: true });
      netScoreSay('away');
    }
    for (const [w, s] of work) if (s && !w.s) w.m.done = w.m.wn; // (that go's over, whatever they're still saying)
  } else if (!all.some(m => m.haul > 0 && net.selfId !== m.id && net.peers.has(m.id) || m.id === net.selfId && h.haul > 0)) { if ((c.emptyT += dt) > 1.5) return netScoreSay('over', {}); }
  else { c.emptyT = 0; if (now - c.lastT > NET_SCORE.give) return netScoreSay('over', {}); }
  if ((c.sendT -= dt) <= 0) { c.sendT = 1 / NET_SCORE.hz; netScoreNow(); }
}
function netScoreNow() {
  const h = heist, c = h.crew, r = v => Math.round(v * 100) / 100;
  net.tx.send('scoreNow', { id: c.id, stage: h.stage, noise: r(h.noise), t: r(h.t), next: r(h.next), warn: r(h.warn), lit: r(h.lit), gone: r(Math.min(h.gone, 99)), pass: h.pass, stall: r(Math.max(0, h.stall || 0)), stalled: c.stalled, alarm: h.alarm, paid: c.paid, spots: h.spots.map(s => [s.n, r(s.p)]),
    crew: [...c.members.values()].map(m => [m.id, m.name, m.where, m.bag, m.haul, m.work]) });
}

// ---- everybody's side
function netScoreTell() { // what you're up to, to all of them (any of them might be the referee next)
  const c = netScoreOn(); if (!c) return;
  const h = heist, m = c.members.get(net.selfId); m.where = h.fell ? 'fell' : scoreIn() || mode === 'room' && room.score ? 'in' : 'out'; m.bag = h.bag; m.haul = h.haul; m.work = h.work ? h.work.s.k : -1; m.seen = netNow(); if (m.where !== 'in') { m.work = -1; m.moving = false; m.rate = 0; }
  c.meT = netNow(); net.tx.send('scoreMe', { id: c.id, where: m.where, bag: m.bag, haul: m.haul, work: m.work, wn: m.wn, rate: Math.round(m.rate * 100) / 100, moving: m.moving });
}
function netScoreWorked() { heist.crew.members.get(net.selfId).wn++; netScoreTell(); }
// every frame, paused or not (net.js): so a pause or a hidden tab doesn't stop the job for the rest
function netScoreFrame(dt) {
  const c = netScoreOn(); if (!c) return;
  const now = netNow(), m = c.members.get(net.selfId);
  if (paused && (m.moving || m.work >= 0)) { m.moving = false; m.rate = 0; heist.work = null; netScoreTell(); }
  if (now - (c.meT ?? 0) > 1 / NET_SCORE.hz) netScoreTell();
  if (c.host === net.selfId) return netScoreHost(dt);
  if (now - c.nowT > NET_SCORE.lost) return netScoreAlone('You can\'t raise the others. '); // (nobody's refereeing: you finish it by yourself)
  const h = heist; h.t += dt; h.gone += dt; // (carried on between their updates)
  if (h.stall > 0 && !h.lit) h.stall -= dt; else if (h.lit) h.lit = Math.max(.01, h.lit - dt); else if (h.warn) h.warn = Math.max(.01, h.warn - dt); else h.next = Math.max(.01, h.next - dt);
}
function netScoreStep(dt) { // (stepScores: your own part of it)
  const h = heist, c = h.crew, m = c.members.get(net.selfId); netScoreHeat();
  if (scoreIn()) { const was = m.work, i = scoreMine(dt); m.rate = i.rate; m.moving = i.moving; m.work = h.work ? h.work.s.k : -1; h.wasIn = true; if (was !== m.work) netScoreTell(); return; }
  if (mode === 'room' && room.score) return;
  if (h.wasIn) { // out of there
    h.wasIn = false; h.work = null; h.v0 = 0; netScoreTell(); scorePin();
    if (h.haul) { newsEvent(h.S.news, px, py, { anon: true }); say(`${fmt$(h.haul)} in your bag. ${h.alarm ? 'Lose them, then get it' : 'Get it'} to ${h.drop.name}.`, 6); }
  }
  if (h.stage === 'in' && mode === 'drive' && me && K.KeyH && c.whistled !== h.pass) { const q = netScoreGuard(), d = scoreDoorOf(h.plan); if (q && q.due > .4 && near(d.x, d.y, px, py) < 2) netScoreAct('whistle', { horn: true }); }
  scoreSpill(dt); if (!h.haul || !scoreAtDrop()) return;
  if (scoreHot()) { if (T - (h.told ?? -9) > 6) { h.told = T; say(scoreClear() || 'Not with them behind you. Lose them first.', 3); } return; }
  const haul = h.haul; h.haul = h.bag = 0; netScoreAct('drop', { haul }); netScoreTell();
}
// how it's going, from the referee
function netScoreHappened(ev, d) {
  const h = heist, c = h.crew; c.lastT = netNow();
  if (['steps', 'heard', 'alarm', 'took'].includes(ev)) { scoreEvent(ev, d); if (ev === 'took' && d.to === net.selfId) netScoreTell(); return; }
  const by = netScoreName(d.by), mine = d.by === net.selfId;
  if (ev === 'whistle') { if (scoreIn()) say(`${d.horn ? 'A horn' : 'A whistle'} outside. ${by}'s seen him coming.`, 2.6); else if (mine) say(d.horn ? 'One short one. They\'ll have heard that.' : 'You whistle, two notes.', 2); if (actx && !d.horn) { const at = actx.currentTime; tone(at, 1500, .14, scoreIn() ? .05 : .1); tone(at + .2, 1900, .2, scoreIn() ? .05 : .1); } }
  if (ev === 'stall') { c.stalled = d.n; h.stall = NET_SCORE.stalls[d.n - 1]; if (mine) say(['"The time? It\'s... hang on. This watch. It was my father\'s watch."', '"The station? Left, then left, then you\'ve gone wrong."', '"My MOTHER? ...She\'s well, actually. Nobody asks."'][d.n - 1], 5); else say(`${by} has the night man talking.`, 3); }
  if (ev === 'fell') { const m = c.members.get(d.by); if (m) { m.where = 'fell'; m.haul = m.bag = 0; } if (!mine) say(`They've got ${by}, and the bag.`, 4); }
  if (ev === 'away') { h.stage = 'away'; scoreSpent(); scorePin(); c.emptyT = 0; const out = [...c.members.values()].reduce((n, m) => n + (m.id === net.selfId ? h.haul : m.haul), 0); if (!h.haul) say(out ? `Everybody's out, with ${fmt$(out)}. The drop's ${h.drop.name}.` : 'Everybody\'s out.', 5); }
  if (ev === 'paid') { h.stage === 'in' && scorePin(); c.paid += d.haul; h.mineSoFar = (h.mineSoFar || 0) + d.cash; earn(d.cash); say(`${mine ? 'Your bag\'s' : `${by}'s bag is`} at the drop.${d.clean ? ' Not a sound all night: that\'s worth extra.' : ''} ${c.members.size > 1 ? `${c.members.size} ways after Marlow` : 'After Marlow\'s share'}, ${fmt$(d.cash)} is yours.`, 6); saveGame(); }
  if (ev === 'over') netScoreOver(d);
}
function netScoreOver(d) {
  const h = heist, got = h.mineSoFar || 0, k = h.plan.k, next = score.done < SCORES.length && score.done === k; if (h.mine && !d.keep) scoreSpent();
  let line = d.keep ? 'Everybody\'s out, with nothing. It\'ll keep.' : got ? `That's the job. ${fmt$(got)}${h.crew.members.size > 1 ? ' each' : ''}.` : 'Nothing got to the drop. Marlow will have heard.';
  if (got) {
    score.took += got; noto.level = clamp(noto.level + (h.alarm ? 6 : 1), 0, 100); regularWarm('marlow', h.mine ? 2 : 1); hearOf('marlow');
    if (h.mine || next && !score.plan) { score.done++; line += scoreNote(next); if (!h.mine) line += ' Marlow knows you can do it now.'; } // (somebody else's job counts for you too, if it's the one you were up to)
  }
  scoreCarBack(h); heist = null; scorePin(); say(line, 7); saveGame();
}
// arrested, or out cold: your bag's gone. The others carry on, and you still get your share of what they bring in
function netScoreFail() { const h = heist, had = h.haul > 0; if (h.fell) return false; h.fell = true; h.wasIn = false; h.haul = h.bag = 0; h.work = null; netScoreAct('fell'); netScoreTell(); scorePin(); return had; }
// the others have gone, or you have: what's left of it is yours to finish
function netScoreAlone(why = '') {
  const h = heist; if (!h?.crew) return;
  h.crew = null; if (scoreIn()) { say(`${why}It's just you in here now.`, 4); return; }
  if (h.haul) { h.stage = 'away'; scoreSpent(); scorePin(); say(`${why}It's just you now. Get the bag to ${h.drop.name}.`, 5); return; }
  if (h.mine && (h.alarm || h.fell || h.stage === 'away')) scoreSpent(); scoreCarBack(h); heist = null; scorePin(); if (why) say(`${why}That's the end of that.`, 4);
}
function netScorePeerLeft(id) {
  net.scoreAsks?.delete(id); score.plan?.asked?.delete(id);
  const c = netScoreOn(), m = c?.members.get(id); if (!m) return;
  c.members.delete(id); if (c.members.size < 2) return netScoreAlone(`${m.name}'s gone. `);
  if (c.host === id) { c.host = [...c.members.keys()].sort()[0]; c.seq = c.heard = 0; c.nowT = netNow(); c.begun = true; c.lastT = netNow(); for (const o of c.members.values()) o.seen = netNow(); }
}

// ---- one chase, not two: get in with somebody off the crew and it's their car the police are after, so it's the
// driver who's wanted. You're clear when they are; get out before that and you're wanted again
const netScoreDriver = () => { const id = mode === 'ride' && net.ride && !net.ride.craft ? net.cars.get(net.ride.id)?.owner : ''; return id && heist.crew.members.has(id) ? id : ''; };
const netScoreStars = id => { const p = net.peers.get(id), s = p && netViewOf(p); return s ? s.stars : 0; };
function netScoreHeat() {
  const c = heist.crew, id = netScoreDriver();
  if (id) {
    if (c.handed !== id) { c.handed = id; c.handT = -9; }
    const theirs = netScoreStars(id);
    if (!wanted.stars) c.heat = theirs;
    else if (theirs >= wanted.stars) { c.heat = theirs; clearWanted(); say(`It's ${netScoreName(id)}'s car they're after now. Hold on.`, 4); } // (not till they are: somebody who's playing peaceful won't take it on)
    else if (netNow() - c.handT > 1) { c.handT = netNow(); net.tx.send('scoreEv', { id: c.id, ev: 'heat', stars: wanted.stars }, id); }
  } else if (c.handed) {
    if (c.heat && !wanted.stars && !wanted.busted) { addWanted('accomplice', px, py, false); wanted.stars = Math.max(wanted.stars, c.heat); callUnits(); }
    c.handed = ''; c.heat = 0;
  }
}
const scoreHot = () => wanted.stars || (heist.crew.handed ? heist.crew.heat : 0);
function netScoreHeatFrom(d, from) {
  if (!Number.isInteger(d.stars) || d.stars < 1 || d.stars > MAX_STARS || !net.riders?.has(from) || mode !== 'drive' || net.peaceful) return;
  if (d.stars <= wanted.stars) return;
  addWanted('getaway', px, py, false); wanted.stars = Math.max(wanted.stars, d.stars); callUnits(); say(`${netScoreName(from)}'s in, and so is the bag. Drive.`, 4);
}

// ---- what comes over the wire, checked
const netScoreId = v => typeof v === 'string' && /^[a-z0-9]{4,24}$/.test(v), netScoreIn = (v, lo, hi) => netNum(v) ? clamp(v, lo, hi) : lo;
function netScoreMessage(type, d, from, p, now) {
  if (!NET_SCORE_TYPES.includes(type)) return false;
  if (!d || typeof d !== 'object' || !netAllow(p.scoreBucket ||= {}, now, .04, 40)) return true;
  if (type === 'scoreAsk') {
    if (!netAllow(p.scoreAskBucket ||= {}, now, 3, 4)) return true;
    const asks = net.scoreAsks ||= new Map();
    if (d.off) { if (asks.delete(from)) { say(`${p.name}'s called the job off.`, 4); scorePin(); } return true; }
    if (!Number.isInteger(d.k) || !SCORES[d.k] || !Number.isInteger(d.door) || doors[d.door]?.sh.word !== SCORES[d.k].word) return true;
    const fresh = !asks.has(from); asks.set(from, { k: d.k, door: d.door, t: now }); if (!fresh) return true;
    const S = SCORES[d.k], text = `${p.name} wants you on a job: ${netScorePlace(d)}, after ${clock12(S.from)}. Turn up at the door and you're in.`;
    netLog(text, null, '#fb6'); say(text, 7); scorePin(); return true;
  }
  if (type === 'scoreEv' && d.ev === 'join') { netScoreJoin(d, from, p); return true; }
  const c = netScoreOn(); if (!c || d.id !== c.id) return true;
  const h = heist, K_ = h.spots.length;
  if (type === 'scoreMe') {
    if (!['in', 'out', 'fell'].includes(d.where)) return true;
    let m = c.members.get(from); if (!m) { if (!(c.host === net.selfId && h.plan.asked?.has(from))) return true; c.members.set(from, m = netScoreMember(from, p.name)); say(`${p.name}'s here.`, 3); }
    m.seen = now; if (m.where !== 'fell') m.where = d.where; m.bag = netScoreIn(d.bag, 0, h.cap) | 0; m.haul = netScoreIn(d.haul, 0, netScoreMost(h)); m.work = Number.isInteger(d.work) && d.work >= 0 && d.work < K_ ? d.work : -1; m.wn = netScoreIn(d.wn, 0, 1e6); m.rate = netScoreIn(d.rate, 0, 20); m.moving = d.moving === true;
    return true;
  }
  if (type === 'scoreEv') {
    if (d.ev === 'heat') { if (c.members.has(from)) netScoreHeatFrom(d, from); return true; }
    if (['whistle', 'stall', 'fell', 'drop'].includes(d.ev) && !Number.isInteger(d.q)) { if (c.host === net.selfId) netScoreDid(d.ev, d, from); return true; }
    if (from !== c.host || !Number.isInteger(d.q) || d.q <= c.heard) return true; c.heard = d.q;
    const spot = Number.isInteger(d.k) && d.k >= 0 && d.k < K_, crew = c.members.has(d.by);
    const ok = { steps: true, heard: Array.isArray(d.ids), alarm: d.why === 0 || d.why === 1, took: spot && c.members.has(d.to) && Number.isInteger(d.n) && d.n >= 0 && d.n < h.spots[spot ? d.k : 0].of, whistle: crew, stall: crew && Number.isInteger(d.n) && d.n >= 1 && d.n <= NET_SCORE.stalls.length, fell: crew, away: true, over: true,
      paid: crew && netNum(d.cash) && d.cash >= 0 && netNum(d.haul) && c.paid + d.haul <= netScoreMost(h) + 1 && d.cash <= d.haul * (1 + SCORE_CLEAN) }[d.ev];
    if (ok) { c.nowT = now; netScoreHappened(d.ev, d); } return true;
  }
  if (from !== c.host || !Array.isArray(d.spots) || !Array.isArray(d.crew)) return true; // (scoreNow)
  c.nowT = now; h.noise = netScoreIn(d.noise, 0, SCORE_NOISE.max); h.t = netScoreIn(d.t, 0, 1e4); h.next = netScoreIn(d.next, 0, 60); h.warn = netScoreIn(d.warn, 0, 5); h.lit = netScoreIn(d.lit, 0, SCORE_LIT); h.gone = netScoreIn(d.gone, 0, 99); h.pass = netScoreIn(d.pass, 0, 1e4) | 0; h.stall = netScoreIn(d.stall, 0, 20); c.stalled = netScoreIn(d.stalled, 0, NET_SCORE.stalls.length) | 0;
  h.spots.forEach((s, k) => { const v = d.spots[k]; if (Array.isArray(v)) { s.n = Math.min(s.n, netScoreIn(v[0], 0, s.of) | 0); s.p = netScoreIn(v[1], 0, s.secs); } });
  const seen = new Set([net.selfId]);
  for (const v of d.crew.slice(0, NET_MAX_PEERS + 1)) {
    if (!Array.isArray(v) || typeof v[0] !== 'string' || v[0] === net.selfId || !net.peers.has(v[0])) continue; seen.add(v[0]);
    let m = c.members.get(v[0]); if (!m) c.members.set(v[0], m = netScoreMember(v[0], netClean(v[1], NET_NAME_MAX) || 'someone')); // (somebody who came later)
    if (['in', 'out', 'fell'].includes(v[2])) m.where = v[2]; m.bag = netScoreIn(v[3], 0, 20) | 0; m.haul = netScoreIn(v[4], 0, netScoreMost(h));
  }
  return true;
}

// ---- on the screen: who's where, under the noise and the bag; and outside, the noise and the clock for whoever's keeping watch
function netScoreDoing(m) {
  if (m.where === 'fell') return 'caught'; if (m.where === 'in') return m.work >= 0 ? heist.spots[m.work].name : 'inside';
  const s = netViewOf(net.peers.get(m.id) || { snaps: [] }), q = s && netInCar(s), d = scoreDoorOf(heist.plan); if (!q) return 'outside';
  return heist.stage === 'in' && near(q.x, q.y, d.x, d.y) < 2.5 ? s.veh ? 'at the wheel' : 'keeping watch' : 'away';
}
function netScoreCrewLines(fs, y) {
  g.textBaseline = 'top'; g.font = `bold ${Math.round(fs * .82)}px monospace`;
  for (const m of heist.crew.members.values()) {
    if (m.id === net.selfId) continue;
    const text = `${m.name}: ${netScoreDoing(m)}${m.haul ? `  ${fmt$(m.haul)}` : ''}`, w = g.measureText(text).width; g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(cv.width / 2 - w / 2 - 6, y - 3, w + 12, fs + 4); g.fillStyle = netColOf(m.id); g.fillText(text, cv.width / 2 - w / 2, y); y += fs + 5;
  }
}
function netScoreOverlay() {
  const h = heist; if (h.stage !== 'in' || panelOpen() || h.fell) return;
  const d = scoreDoorOf(h.plan); if (mode === 'room' || near(d.x, d.y, px, py) > 6) return;
  const fs = clamp(Math.round(cv.height / 42), 13, 26), n = 24, q = clamp(h.noise / SCORE_NOISE.max, 0, 1), left = Math.max(0, SCORE_CLOCK - h.t), k = Math.round(q * n), top = `INSIDE [${'#'.repeat(k)}${'.'.repeat(n - k)}] ${h.alarm ? 'ALARM' : `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`}`;
  g.save(); g.textBaseline = 'top'; g.font = `bold ${fs}px monospace`; const w = g.measureText(top).width, x = (cv.width - w) / 2, y = Math.max(hudBottom, wantedBottom || 0) + FS * 4;
  g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(x - 10, y - 6, w + 20, fs * 1.6); g.fillStyle = h.alarm ? '#f44' : q > .75 ? '#f76' : q > .45 ? '#fc6' : '#9d9'; g.fillText(top, x, y); netScoreCrewLines(fs, y + fs * 1.8); g.restore();
}
function netScoreText() { // (the line at the top left)
  const h = heist, out = [...h.crew.members.values()].filter(m => m.id !== net.selfId && m.haul > 0 && m.where === 'out').map(m => `${m.name} has ${fmt$(m.haul)}`);
  if (scoreIn()) return '';
  const own = h.haul ? `${fmt$(h.haul)} to ${h.drop.name}${scoreHot() ? ' | lose them first' : ''}` : h.stage === 'away' ? `the drop's ${h.drop.name}` : h.fell ? 'you\'re out of this one' : 'keep watch, or go in';
  return `MARLOW'S JOB: ${[own, ...out].join(' | ')}`;
}
