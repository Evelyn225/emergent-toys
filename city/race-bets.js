// ===== betting on the night races (DRIVING_PLAN.md tier 5). At a sprint or drag meet, X puts money on yourself
// with Lou, who runs the book at the meets: each press goes up a step (RACE_BET.steps, as far as you can cover on top
// of the entry), round to nothing. The odds are his: from how often you've won that kind of race (a sprint starts you
// at about one in four, the drag one in two), less his cut, as the nearest odds a bookie would quote. Win and he pays
// the stake back and the winnings; lose, and he's kept it. Against another player it's between the two of you: the
// one who asks names the stake ($ a side, it goes with the ask, net-race.js), the one who takes them on has to cover
// it, and the winner takes both (each game pays its own player, by its own result). A drift-off can be bet on that
// way too; the drift pad on your own has no book. Leaving the race, or wrecking, loses the bet.
const RACE_BET = {
  steps: [0, 100, 250, 500, 1000, 2500],
  prior: { sprint: 0.25, drag: 0.5 }, weight: 4, // (your chance before he's seen you race; how many races that's worth)
  cut: 0.8, // (the odds he offers, against the fair ones)
  max: 2500,
  bookie: 'Lou',
};
const RACE_ODDS = [[1, 5], [1, 4], [2, 7], [1, 3], [2, 5], [1, 2], [4, 7], [4, 6], [4, 5], [1, 1], [6, 5], [11, 8], [6, 4], [7, 4], [2, 1], [9, 4], [5, 2], [3, 1], [7, 2], [4, 1], [9, 2], [5, 1], [6, 1], [8, 1]];
let raceStake = 0; // what X has you putting on the next race
const raceBetKind = s => s && (s.kind === 'sprint' || s.kind === 'drag');
const raceOddsText = ([n, d]) => n === d ? 'evens' : `${n}/${d}`;
// the odds on you at a kind of race: [n, d] to 1, from your record at it (raceRecords.book[kind] = [wins, runs])
function raceOdds(kind) {
  const [w, n] = raceRecords.book?.[kind] || [0, 0], k = RACE_BET.weight;
  const p = (w + RACE_BET.prior[kind] * k) / (n + k), fair = (1 - p) / p * RACE_BET.cut;
  let best = RACE_ODDS[0];
  for (const o of RACE_ODDS) if (Math.abs(Math.log(o[0] / o[1] / fair)) < Math.abs(Math.log(best[0] / best[1] / fair))) best = o;
  return best;
}
const raceBetPays = (stake, [n, d]) => stake + Math.round(stake * n / d);
// what you can put on: the steps you can cover with the entry (or their stake, against a player) on top
const raceBetMax = entry => RACE_BET.steps.filter(x => x <= Math.max(0, money - entry)).at(-1) || 0;
// X at a meet: the next step up, round to nothing (true if it was that)
function raceBetKey() {
  if (mode !== 'drive' || !me || race) return false;
  const s = raceSpotNear(); if (!s || !raceNight()) return false;
  const vs = typeof netRacePeersAt === 'function' && net.on && netRaceKind(s) && (netRacePeersAt(s).length || netRaceInviteLive(s));
  if (!raceBetKind(s) && !vs) return false;
  if (vs && netRaceInviteLive(s)) return say(`${net.raceInvite.name} named the stake: ${net.raceInvite.bet ? fmt$(net.raceInvite.bet) + ' a side' : 'nothing on it'}.`, 3), true;
  if (vs && netRaceAskLive() && net.raceAsk.spot === s.id) return say('You\'ve asked them already. E to race on your own.', 3), true;
  const entry = s.kind === 'sprint' ? RACE.sprint.entry : s.kind === 'drag' ? RACE.drag.entry : 0, top = raceBetMax(entry);
  if (top < RACE_BET.steps[1]) { raceStake = 0; return say(`You can't cover a bet on top of the ${fmt$(entry)}.`, 3), true; }
  const next = RACE_BET.steps[RACE_BET.steps.indexOf(raceStake) + 1];
  raceStake = next != null && next <= top ? next : 0;
  say(!raceStake ? 'No bet.' : vs ? `${fmt$(raceStake)} a side, if they'll have it. E to ask them.`
    : `${RACE_BET.bookie} will take ${fmt$(raceStake)} on you at ${raceOddsText(raceOdds(s.kind))}: ${fmt$(raceBetPays(raceStake, raceOdds(s.kind)))} back if you win. E to race.`, 4);
  return true;
}
// the meet's prompt: what X does there
function raceBetPrompt(s, vs = false) {
  if (!vs && !raceBetKind(s)) return '';
  const entry = s.kind === 'sprint' ? RACE.sprint.entry : s.kind === 'drag' ? RACE.drag.entry : 0, stake = Math.min(raceStake, raceBetMax(entry)); // (what you can still cover)
  if (vs) return stake ? `X: ${fmt$(stake)} a side` : 'X: put money on it';
  const o = raceOddsText(raceOdds(s.kind));
  return stake ? `X: ${fmt$(stake)} on you at ${o}` : `X: bet on yourself (${o})`;
}
// at the off (raceJoin): the stake taken. opts.bet: the stake a side against another player
function raceBetPlace(r, opts = {}) {
  const vs = !!opts.vs, stake = vs ? Math.max(0, Math.floor(opts.bet || 0)) : raceBetKind(r.spot) ? Math.min(raceStake, raceBetMax(0)) : 0; // (on your own: as much of it as you've still got)
  if (!stake || money < stake) return null;
  money -= stake;
  r.bet = vs ? { stake, vs: true, pays: stake * 2 } : { stake, odds: raceOdds(r.kind), pays: raceBetPays(stake, raceOdds(r.kind)) };
  return r.bet;
}
// whether you won what you bet on: true, false, or null (not known yet)
function raceBetWon(r) {
  const res = r.result; if (!res) return null;
  if (res.lost) return false;
  if (r.bet?.vs) {
    const vs = res.vs; if (!vs) return null;
    if (r.kind === 'drift') return vs.out ? true : vs.score == null ? null : !!vs.beat;
    return !!vs.beat;
  }
  return r.kind === 'sprint' ? res.place === 1 : !!res.won;
}
// a race over, or its result in (raceEnd, raceDriftVs): the book on your record, and the bet paid or kept. final:
// the race is going (stepRace) with it still not known, so the stake's handed back
function raceBetSettle(r, final = false) {
  if (!r) return;
  if (!r.formed && raceBetKind(r.spot) && r.result) { // (every sprint and drag counts toward the odds, bet or not)
    const won = raceBetWon({ ...r, bet: null });
    if (won != null) { r.formed = true; const b = (raceRecords.book ||= {})[r.kind] ||= [0, 0]; b[0] += won ? 1 : 0; b[1]++; }
  }
  const b = r.bet; if (!b || b.done) return;
  const won = raceBetWon(r);
  if (won == null && !final) return;
  b.done = true; b.won = won;
  b.paid = won ? b.pays : won == null ? b.stake : 0;
  money += b.paid;
  if (r.result) r.result.bet = b;
}
// the line under a result
function raceBetLine(b, vsName) {
  if (!b || !b.done) return b ? [`${fmt$(b.stake)} riding on it...`, '#aef'] : null;
  if (b.won == null) return [`No result: your ${fmt$(b.stake)} back`, '#aef'];
  if (b.vs) return b.won ? [`You take the ${fmt$(b.pays)} pot`, '#4f4'] : [`${fmt$(b.stake)} to ${vsName || 'them'}`, '#f86'];
  return b.won ? [`${RACE_BET.bookie} pays ${fmt$(b.paid)} (${fmt$(b.stake)} at ${raceOddsText(b.odds)})`, '#4f4'] : [`${RACE_BET.bookie} keeps your ${fmt$(b.stake)}`, '#f86'];
}
