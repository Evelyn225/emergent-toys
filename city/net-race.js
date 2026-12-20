// ===== street races against another player (DRIVING_PLAN.md: races against other players). A night sprint, two of
// you at the same meet: one presses E and flashes their lights (raceAsk), the other presses E to take them on
// (raceGo), and both games start the same sprint at once, two AI racers and the two of you on the grid (the one who
// asked at the back, the other beside). Each game drives its own AI racers; the other player is their real car (the
// stand-in in your traffic, net.js), placed by how far along the route they are. Whoever crosses the line first
// tells the other (raceDone), so the places count both of you; dropping out or leaving tells them too (raceOut).
// Only the sprints: the drag strip and the drift pad stay against the AI.
const NET_RACE = { ask: 20, still: 0.4 }; // an ask lasts this long (s); "stopped" for the other car (units/s)
// the other players at meet s, in a car and stopped there: [{ id, name }]
function netRacePeersAt(s) {
  if (!net.on || !s || s.kind !== 'sprint') return [];
  const now = netNow(), out = [];
  for (const p of net.peers.values()) {
    if (!p.hello || p.mismatch || p.stale) continue;
    const q = netSample(p, now);
    if (q && q.mode === 'drive' && q.veh && q.rk === 'out' && Math.abs(q.veh.v || 0) < NET_RACE.still && Math.hypot(rel(q.x - s.x), rel(q.y - s.y)) < RACE.meetR + 0.6) out.push({ id: p.id, name: p.name });
  }
  return out;
}
const netRaceAskLive = () => net.raceAsk && T - net.raceAsk.t < NET_RACE.ask;
const netRaceInviteLive = s => net.raceInvite && net.raceInvite.spot === s.id && T - net.raceInvite.t < NET_RACE.ask && net.peers.has(net.raceInvite.from);
// what the prompt at a meet says with another player there (or '' for the usual)
function netRacePrompt(s) {
  if (!net.on || s.kind !== 'sprint') return '';
  if (netRaceInviteLive(s)) return `E: take on ${net.raceInvite.name} (and two others) · ${fmt$(RACE.sprint.entry)} in, ${fmt$(RACE.sprint.prize[0])} to win`;
  if (netRaceAskLive() && net.raceAsk.spot === s.id) return `Waiting for ${net.raceAsk.name} to press E...   E: race without them`;
  const them = netRacePeersAt(s)[0];
  return them ? `E: challenge ${them.name} to the sprint · ${fmt$(RACE.sprint.entry)} in, ${fmt$(RACE.sprint.prize[0])} to win` : '';
}
// E at a meet (actions.js, before raceJoin): accept their ask, or ask them. True if that's what E did
function netRaceUse() {
  const s = raceSpotNear();
  if (!net.on || !s || s.kind !== 'sprint' || !raceNight() || Math.abs(me.v) > 0.4 || wanted.stars > 0) return false;
  if (netRaceInviteLive(s)) { // they asked: take them on (you beside them on the grid)
    const inv = net.raceInvite; net.raceInvite = null;
    if (!raceJoin({ vs: { id: inv.from, name: inv.name }, slot: RACE.grid[2], other: RACE.grid[3] }) || !race) { net.tx.send('raceOut', { spot: s.id }, inv.from); return true; }
    net.tx.send('raceGo', { spot: s.id }, inv.from);
    return true;
  }
  if (netRaceAskLive() && net.raceAsk.spot === s.id) { net.raceAsk = null; return false; } // (E again: on your own)
  const them = netRacePeersAt(s)[0];
  if (!them) return false;
  if (money < RACE.sprint.entry) return say(`It's ${fmt$(RACE.sprint.entry)} to race.`, 3), true;
  net.raceAsk = { to: them.id, name: them.name, spot: s.id, t: T };
  net.tx.send('raceAsk', { spot: s.id }, them.id);
  say(`You flash your lights at ${them.name}. If they press E, you're on.`, 4);
  return true;
}
// sent from street-races.js: you're over the line (raceFinish), or out of it (raceEnd)
function netRaceSend(r, why) {
  if (!net.on || !r.vs) return;
  if (why === 'done') net.tx.send('raceDone', { spot: r.spot.id, t: r.done }, r.vs);
  else net.tx.send('raceOut', { spot: r.spot.id }, r.vs);
}
const netRaceRival = () => race?.vs ? race.rivals.find(v => v.human === race.vs) : null;
// the race messages (true if it was one)
function netRaceMessage(type, data, from, p) {
  if (!['raceAsk', 'raceGo', 'raceDone', 'raceOut'].includes(type)) return false;
  const s = data && typeof data.spot === 'string' ? raceSpots().find(o => o.id === data.spot && o.kind === 'sprint') : null;
  if (!s) return true;
  if (type === 'raceAsk') {
    if (race || mode !== 'drive' || !me) return true;
    net.raceInvite = { from, name: p.name, spot: s.id, t: T };
    if (raceSpotNear() === s) say(`${p.name} flashes their lights at you: a race? E to take them on.`, 5);
    return true;
  }
  if (type === 'raceGo') { // they took you on: the race starts now (you at the back)
    const ask = net.raceAsk; net.raceAsk = null;
    if (!ask || ask.to !== from || ask.spot !== s.id || race || raceSpotNear() !== s || Math.abs(me.v) > 0.4 ||
      !raceJoin({ vs: { id: from, name: p.name }, slot: RACE.grid[3], other: RACE.grid[2] }) || !race) { net.tx.send('raceOut', { spot: s.id }, from); return true; }
    return true;
  }
  const v = netRaceRival();
  if (!v || race.spot.id !== s.id || race.vs !== from) return true;
  if (type === 'raceDone' && v.done == null && !v.out) { v.done = T - (race.goT ?? T); v.s = race.spot.line.len; } // (when it reached you: who crossed first, as you'd see it)
  if (type === 'raceOut' && v.done == null) { v.out = true; if (!race.over) say(`${v.name}'s out of the race.`, 3); }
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
