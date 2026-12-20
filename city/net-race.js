// ===== street races against another player (DRIVING_PLAN.md: races against other players). A night sprint, two of
// you at the same meet: one presses E and flashes their lights (raceAsk), the other presses E to take them on
// (raceGo), and both games start the same sprint at once, two AI racers and the two of you on the grid (the one who
// asked at the back, the other beside). Each game drives its own AI racers; the other player is their real car (the
// stand-in in your traffic, net.js), placed by how far along the route they are. Whoever crosses the line first
// tells the other (raceDone), so the places count both of you; dropping out or leaving tells them too (raceOut).
// The drag the same way: the two of you in the two lanes and no AI, each on your own tree; your time from your own
// green goes over the wire when you cross the line, and whoever's quicker wins once both times are in (street-races.js
// raceDragWait), so the lag between the games doesn't decide it. The drift pad: a drift-off, both of you on the pad
// for the same 60 s from the off, and the scores swapped at the end (the higher wins; nothing's paid for it).
// Ghosts too (netGhostAsk / netGhostMessage, at the end): starting a sprint, a drag or a courier run asks the others
// for their best on it (ghostAsk), and a quicker one than yours runs beside you instead (ghost).
const NET_RACE = { ask: 20, still: 0.4 }; // an ask lasts this long (s); "stopped" for the other car (units/s)
const netRaceKind = s => s && (s.kind === 'sprint' || s.kind === 'drag' || s.kind === 'drift');
const netRaceLanes = s => s.kind === 'drag' ? { asker: [-0.4, 0], taker: [0.4, 0] } : { asker: RACE.grid[3], taker: RACE.grid[2] }; // (where each of you starts)
const netRaceTerms = s => s.kind === 'drift' ? `${RACE.drift.secs} s each, the higher score wins` : s.kind === 'drag' ? `${fmt$(RACE.drag.entry)} in, ${fmt$(RACE.drag.prize)} to win` : `${fmt$(RACE.sprint.entry)} in, ${fmt$(RACE.sprint.prize[0])} to win`;
// the other players at meet s, in a car and stopped there: [{ id, name }]
function netRacePeersAt(s) {
  if (!net.on || !netRaceKind(s)) return [];
  const now = netNow(), out = [];
  for (const p of net.peers.values()) {
    if (!p.hello || p.mismatch || p.stale) continue;
    const q = netSample(p, now);
    const at = q && (s.kind === 'drift' ? raceInZone(s.zone, q.x, q.y) : Math.hypot(rel(q.x - s.x), rel(q.y - s.y)) < RACE.meetR + 0.6);
    if (at && q.mode === 'drive' && q.veh && q.rk === 'out' && Math.abs(q.veh.v || 0) < NET_RACE.still) out.push({ id: p.id, name: p.name });
  }
  return out;
}
const netRaceEntry = s => s.kind === 'drift' ? 0 : s.kind === 'drag' ? RACE.drag.entry : RACE.sprint.entry;
const netRaceAskLive = () => net.raceAsk && T - net.raceAsk.t < NET_RACE.ask;
const netRaceInviteLive = s => net.raceInvite && net.raceInvite.spot === s.id && T - net.raceInvite.t < NET_RACE.ask && net.peers.has(net.raceInvite.from);
// what the prompt at a meet says with another player there (or '' for the usual)
function netRacePrompt(s) {
  if (!net.on || !netRaceKind(s)) return '';
  if (netRaceInviteLive(s)) return `E: take on ${net.raceInvite.name}${s.kind === 'drift' ? ' at a drift-off' : s.kind === 'drag' ? ' down the strip' : ' (and two others)'} · ${netRaceTerms(s)}${net.raceInvite.bet ? ` · ${fmt$(net.raceInvite.bet)} a side` : ''}`;
  if (netRaceAskLive() && net.raceAsk.spot === s.id) return `Waiting for ${net.raceAsk.name} to press E...   E: race without them`;
  const them = netRacePeersAt(s)[0];
  const bet = typeof raceBetPrompt === 'function' ? raceBetPrompt(s, true) : ''; // (money on it: race-bets.js)
  return them ? `E: challenge ${them.name} to ${s.kind === 'drift' ? 'a drift-off' : 'the ' + s.kind} · ${netRaceTerms(s)}${bet ? '   ' + bet : ''}` : '';
}
// E at a meet (actions.js, before raceJoin): accept their ask, or ask them. True if that's what E did
function netRaceUse() {
  const s = raceSpotNear();
  if (!net.on || !netRaceKind(s) || !raceNight() || Math.abs(me.v) > 0.4 || wanted.stars > 0) return false;
  if (netRaceInviteLive(s)) { // they asked: take them on (you beside them on the grid)
    const inv = net.raceInvite, l = netRaceLanes(s), entry = netRaceEntry(s);
    if (inv.bet && money < entry + inv.bet) return say(`You can't cover ${fmt$(inv.bet)} a side${entry ? ` and the ${fmt$(entry)}` : ''}.`, 3), true;
    net.raceInvite = null;
    if (!raceJoin({ vs: { id: inv.from, name: inv.name }, slot: l.taker, other: l.asker, bet: inv.bet }) || !race) { net.tx.send('raceOut', { spot: s.id }, inv.from); return true; }
    net.tx.send('raceGo', { spot: s.id }, inv.from);
    return true;
  }
  if (netRaceAskLive() && net.raceAsk.spot === s.id) { net.raceAsk = null; return false; } // (E again: on your own)
  const them = netRacePeersAt(s)[0];
  if (!them) return false;
  const entry = netRaceEntry(s), bet = typeof raceStake === 'number' ? Math.min(raceStake, raceBetMax(entry)) : 0; // (the stake X set, as much as you can cover: race-bets.js)
  if (money < entry) return say(`It's ${fmt$(entry)} to race.`, 3), true;
  net.raceAsk = { to: them.id, name: them.name, spot: s.id, t: T, bet };
  net.tx.send('raceAsk', { spot: s.id, bet }, them.id);
  say(`You flash your lights at ${them.name}${bet ? `: ${fmt$(bet)} a side` : ''}. If they press E, you're on.`, 4);
  return true;
}
// sent from street-races.js: you're over the line (raceFinish), or out of it (raceEnd)
function netRaceSend(r, why) {
  if (!net.on || !r.vs) return;
  if (why === 'done') net.tx.send('raceDone', r.kind === 'drift' ? { spot: r.spot.id, score: Math.round(r.result?.score ?? r.score ?? 0) } : { spot: r.spot.id, t: r.done, ...r.kind === 'drag' && { foul: !!r.foul } }, r.vs);
  else net.tx.send('raceOut', { spot: r.spot.id }, r.vs);
}
const netRaceRival = () => race?.vs ? race.rivals.find(v => v.human === race.vs) : null;
// the race messages (true if it was one)
function netRaceMessage(type, data, from, p) {
  if (!['raceAsk', 'raceGo', 'raceDone', 'raceOut'].includes(type)) return false;
  const s = data && typeof data.spot === 'string' ? raceSpots().find(o => o.id === data.spot && netRaceKind(o)) : null;
  if (!s) return true;
  if (type === 'raceAsk') {
    if (race || mode !== 'drive' || !me) return true;
    const bet = Number.isInteger(data.bet) && data.bet > 0 && data.bet <= (typeof RACE_BET === 'object' ? RACE_BET.max : 0) ? data.bet : 0; // (a stake a side: race-bets.js)
    net.raceInvite = { from, name: p.name, spot: s.id, t: T, bet };
    if (raceSpotNear() === s) say(`${p.name} flashes their lights at you: a race${bet ? `, ${fmt$(bet)} a side` : ''}? E to take them on.`, 5);
    return true;
  }
  if (type === 'raceGo') { // they took you on: the race starts now (you at the back)
    const ask = net.raceAsk; net.raceAsk = null;
    if (!ask || ask.to !== from || ask.spot !== s.id || race || raceSpotNear() !== s || Math.abs(me.v) > 0.4 ||
      !raceJoin({ vs: { id: from, name: p.name }, slot: netRaceLanes(s).asker, other: netRaceLanes(s).taker, bet: ask.bet }) || !race) { net.tx.send('raceOut', { spot: s.id }, from); return true; }
    return true;
  }
  const v = netRaceRival();
  if (!v || race.spot.id !== s.id || race.vs !== from) return true;
  if (type === 'raceDone' && v.done == null && !v.out) {
    if (race.kind === 'drift') { // their score (checked); yours may already be in
      if (!Number.isFinite(data.score) || data.score < 0 || data.score > 1e7) return true;
      v.done = 1; v.score = Math.round(data.score); raceDriftVs(race);
      return true;
    }
    if (race.kind === 'drag') { // their time from their own green (checked), and whether they jumped it
      if (!Number.isFinite(data.t) || data.t <= 0 || data.t > 60) return true;
      v.done = data.t; v.foul = data.foul === true; v.s = race.spot.line.len;
    } else { v.done = T - (race.goT ?? T); v.s = race.spot.line.len; } // (a sprint: when it reached you, who crossed first as you'd see it)
  }
  if (type === 'raceOut' && v.done == null) { v.out = true; if (!race.over) say(`${v.name}'s out of the race.`, 3); else if (race.kind === 'drift') raceDriftVs(race); }
  return true;
}
// every frame in a race against someone: how far along they are, from where their car is; gone, and they're out
function netRaceStep() {
  if (net.raceAsk && !netRaceAskLive()) net.raceAsk = null;
  const v = netRaceRival(); if (!v || v.done != null || v.out) return;
  const p = net.peers.get(race.vs), q = p && !p.stale ? netSample(p, netNow()) : null;
  if (!p || !net.on) { v.out = true; return; }
  if (!q || q.mode !== 'drive' || q.rk !== 'out') return;
  const at = raceProgress(race.spot.line, q.x, q.y, v.hint); v.hint = at.seg; v.s = at.s;
}

// ---- ghosts (ghosts.js): starting a run that can have one, everyone here is asked for their best on it; each answers
// with theirs, if they have one on the same streets, and the quickest is the one that runs beside you (if it beats yours)
function netGhostAsk(run) {
  if (!netShared()) return;
  net.tx.send('ghostAsk', { id: run.id, sig: run.sig });
}
function netGhostMessage(type, data, from, p, now) {
  if (type !== 'ghostAsk' && type !== 'ghost') return false;
  if (!data || typeof data !== 'object' || !netAllow(p.ghostBucket ||= {}, now, 3, 4)) return true; // (a few, then one every 3 s)
  if (type === 'ghostAsk') {
    const g = typeof data.sig === 'string' ? ghostForPeer(data.id, data.sig) : null;
    if (g) net.tx.send('ghost', g, from);
    return true;
  }
  const run = ghostRun(), g = ghostFromPeer(data, p.name || 'Someone', from);
  if (g && run && run.id === data.id && ghostFor(run) === g && settings.ghosts !== false)
    say(`${p.name || 'Someone'}'s best is on the line with you: ${g.secs.toFixed(2)} s.`, 4);
  return true;
}
