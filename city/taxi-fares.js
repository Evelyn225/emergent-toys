// ===== who gets in the cab (taxi-job.js drives it). The first couple of trips are plain ones, so you learn the job; after
// that about half of them want something: to be there by a time, a cake kept level, that car followed, a photo on
// the way. Do what they asked and it pays well over the meter; don't, and it's the meter and no more.
const FARE_KINDS = {
  hurry: { w: 3, ask: r => `"${r.name}. I've got ${Math.round(r.limit)} seconds. I'll make it worth it."` },
  cake: { w: 3, ask: r => `"${r.name}, and gently. This is a wedding cake and I've been holding it since six."` },
  tourist: { w: 2, ask: r => `"First time here! Can we stop at ${r.legs[0].name}? And ${r.legs[1].name}? I only need one photo of each."` },
  follow: { w: 2, ask: () => '"See that car? FOLLOW THAT CAR. I\'ve always wanted to say it. Also, please follow that car."' },
  drunk: { w: 3, night: true, ask: r => `"${r.name}, my friend. Slowly. Everything's already moving."` },
  robber: { w: 1.4, night: true, ask: r => `They get in fast, with a bag. "${r.name}. Just drive. Don't look at the bag."` },
  vip: { w: 3, rank: 3, ask: r => `They're wearing sunglasses indoors. "${r.name}. Smoothly. And you never saw me."` },
};
const FARE_PLAIN_TRIPS = 2, FARE_ODD = [.4, .5, .55, .6, .65], FARE_HARSH = { cake: 1.4, drunk: 2.2, vip: 3 }, FARE_FOLLOW = { t: 40, near: 9, lose: 5 }, FARE_HEAT_T = 8;
// what a tourist wants a picture of: { name, door }
function fareSights() {
  const x = me?.x ?? px, y = me?.y ?? py, out = [];
  const sight = (name, p) => { if (!p) return; const l = laneNear(p.x, p.y); if (near(l.x, l.y, p.x, p.y) < 3) out.push({ name, x: l.x, y: l.y }); };
  for (const [w, name] of [['MUSEUM', 'the museum'], ['CASINO', 'the casino'], ['GRAND HOTEL', 'the Grand Hotel'], ['AQUARIUM', 'the aquarium'], ['CINEMA', 'an old cinema'], ['VELVET', 'that club from the internet']])
    sight(name, nearestOf(doors.filter(d => d.sh.word === w), x, y));
  sight('the big wheel', WHEEL);
  return out;
}
const fareCar = c => cars.filter(o => o !== c && o.kind === 'car' && !o.parked && !o.remote && !o.patrol && !o.owned && !o.racer && !o.towTruck && Math.abs(o.v) > .4).map(o => ({ o, d: near(o.x, o.y, c.x, c.y) })).filter(q => q.d < 9).sort((p, q) => p.d - q.d)[0]?.o || null;
// what sort of fare this one is, given what's possible here and now
function fareKind(c, random = Math.random, h = tod) {
  const k = careerOf('taxi'); if (k.n < FARE_PLAIN_TRIPS || random() > FARE_ODD[k.rank]) return 'plain';
  const night = h >= 21.5 || h < 4.5, ok = Object.keys(FARE_KINDS).filter(id => {
    const f = FARE_KINDS[id]; if (f.night && !night || (f.rank || 0) > k.rank) return false;
    if (id === 'follow') return !!fareCar(c); if (id === 'robber') return !wanted.stars;
    if (id === 'tourist') return !night && fareLegs(c).length === 2;
    return true; });
  let n = random() * ok.reduce((t, id) => t + FARE_KINDS[id].w, 0);
  for (const id of ok) if ((n -= FARE_KINDS[id].w) <= 0) return id;
  return 'plain';
}
function fareLegs(c) {
  const s = fareSights().map(q => ({ ...q, d: near(q.x, q.y, c.x, c.y) })).filter(q => q.d > 5 && q.d < 70).sort((p, q) => p.d - q.d), a = s[0], b = a && s.find(q => near(q.x, q.y, a.x, a.y) > 6);
  return a && b ? [a, b] : [];
}
// into the back seat: the ride set up for what they want. -> what they say
function fareStart(r, c, kind = fareKind(c)) {
  r.kind = kind; if (kind === 'plain') return `"${r.name}, please."`;
  if (kind === 'hurry') r.limit = 16 + r.route / 1.1;
  if (kind === 'follow') { r.car = fareCar(c); if (!r.car) { r.kind = 'plain'; return `"${r.name}, please."`; } r.lost = 0; }
  if (kind === 'robber') r.heat = FARE_HEAT_T;
  if (kind === 'tourist') {
    r.legs = fareLegs(c); if (r.legs.length < 2) { r.kind = 'plain'; return `"${r.name}, please."`; }
    r.end = { x: r.dest[0], y: r.dest[1], name: r.name }; let at = c; r.route = 0;
    for (const q of [...r.legs, r.end]) { r.route += Math.abs(rel(q.x - at.x)) + Math.abs(rel(q.y - at.y)); at = q; }
    const line = FARE_KINDS.tourist.ask(r); fareLeg(r, r.legs[0]); return line;
  }
  return FARE_KINDS[r.kind].ask(r);
}
const fareLeg = (r, q) => { r.dest = [q.x, q.y]; r.name = q.name; };
// every frame with them in the back. -> 'out' if they're getting out unpaid, here and now
function fareStep(r, c, dt) {
  if (r.kind === 'hurry' && !r.late && r.took > r.limit) { r.late = true; say('"Well, that\'s that missed. Take your time now."', 4); }
  const top = FARE_HARSH[r.kind];
  if (top && !r.spoiled && (r.harsh > top || r.crashed)) { r.spoiled = true;
    say(r.kind === 'cake' ? 'There\'s a soft noise from the back. "That was the top tier."' : r.kind === 'drunk' ? '"Oh no." There\'s a sound from the back you\'ll be cleaning up.' : 'They take the sunglasses off to look at you. "I said smoothly."', 4); }
  if (r.kind === 'follow' && !r.anywhere) {
    const d = r.car && cars.includes(r.car) ? near(r.car.x, r.car.y, c.x, c.y) : Infinity;
    r.lost = d > FARE_FOLLOW.near ? r.lost + dt : 0; if (d < Infinity) r.dest = [r.car.x, r.car.y];
    if (r.lost > FARE_FOLLOW.lose) { r.anywhere = r.spoiled = true; r.dest = [c.x, c.y]; say('"You\'ve lost them. No, it\'s fine. Anywhere here."', 4); }
    else if (r.took > FARE_FOLLOW.t) { r.anywhere = true; r.dest = [c.x, c.y]; say('"That\'s the wrong car. That was ALWAYS the wrong car. Let me out here. Best ride of my life."', 6); }
  }
  if (r.anywhere) r.dest = [c.x, c.y];
  if (r.kind === 'robber' && r.heat > 0) {
    const was = r.heat; r.heat -= dt;
    if (was > FARE_HEAT_T - 2.5 && r.heat <= FARE_HEAT_T - 2.5) say('Sirens. "Those are for me. Lose them, it\'s $150. Or stop the car, and I walk."', 5);
    if (r.heat < FARE_HEAT_T - 3 && Math.abs(c.v) < STOP_V) { r.still = (r.still || 0) + dt; if (r.still > 1.2) return 'out'; } else r.still = 0;
    if (r.heat <= 0) addWanted('getaway', c.x, c.y, true);
  }
  return '';
}
// pulled up where they asked. -> true when that's not the end of it (a photo stop; police still behind you)
function fareStop(r, dt) {
  if (r.kind === 'robber' && wanted.stars) { if (!r.told) { r.told = true; say('"Not with THEM behind us! Lose them first."', 3); } return true; }
  if (r.kind !== 'tourist' || !r.legs.length) return false;
  if ((r.pose = (r.pose || 0) + dt) < 1.6) return true;
  r.pose = 0; r.legs.shift(); const q = r.legs[0] || r.end; fareLeg(r, q);
  if (actx) { burst(actx.currentTime, .03, [filt('highpass', 3000)], .1); burst(actx.currentTime + .09, .03, [filt('highpass', 2400)], .08); }
  say(r.legs.length ? `*click* "Perfect. Next, ${q.name}!"` : `*click* "That's the one. ${q.name}, please, and thank you."`, 4);
  return true;
}
// on top of the meter and the tip (taxiPay). -> { extra (it can be a cleaning bill), noTip, line }
function fareExtra(r, p) {
  const f = p.fare, ok = !r.spoiled;
  switch (r.kind) {
    case 'hurry': return r.late ? { extra: 0, noTip: true, line: 'Late.' } : { extra: Math.round(12 + f * .8), line: 'In time!' };
    case 'cake': return ok ? { extra: Math.round(18 + f * .5), line: 'The cake made it.' } : { extra: 0, noTip: true, line: 'It was a tall cake.' };
    case 'tourist': return { extra: 25, line: '"Best driver in the city!" You\'re their only one.' };
    case 'follow': return ok ? { extra: 45, line: '' } : { extra: 0, noTip: true, line: '' };
    case 'drunk': return ok ? { extra: Math.round(15 + f * .6), line: 'They tip like somebody who won\'t remember.' } : { extra: -20, noTip: true, line: 'Cleaning the back seat: $20.' };
    case 'robber': return { extra: 150, line: 'A roll of notes, and they\'re gone.' };
    case 'vip': return ok ? { extra: Math.round(30 + f * 2), line: 'You never saw them.' } : { extra: 0, noTip: true, line: '' };
  }
  return { extra: 0, line: '' };
}
// the dash, while they're in: what's left to get right
function fareNote(r) {
  if (r.kind === 'hurry') return r.late ? '   (late)' : `   ${Math.max(0, Math.ceil(r.limit - r.took))}s left`;
  if (FARE_HARSH[r.kind]) { const k = r.kind === 'cake' ? 'cake' : r.kind === 'drunk' ? 'stomach' : 'patience', q = Math.ceil(5 * clamp(1 - r.harsh / FARE_HARSH[r.kind], 0, 1)); return `   ${k} ${r.spoiled ? 'ruined' : '#'.repeat(q) + '.'.repeat(5 - q)}`; }
  if (r.kind === 'follow') return r.anywhere ? '   pull over anywhere' : `   ${Math.max(0, Math.ceil(FARE_FOLLOW.t - r.took))}s more`;
  return '';
}
