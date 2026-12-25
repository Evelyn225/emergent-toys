// ===== Priya's errands (regulars.js): three a day, whichever way you like to get about. She hands you the thing there
// and then. A fragile one mustn't be thrown around; a rush has a clock on it; a round is three doors; and sometimes it's
// a car that wants to be somewhere else, preferably with all its corners. No waiting about: it pays when it's handed over.
const ODD_KINDS = {
  fragile: { name: 'Fragile', things: ['a cake with four tiers', 'a fish tank (occupied)', 'somebody\'s grandmother\'s vase', 'a chandelier, in one piece', 'a box marked THIS WAY UP, twice'] },
  rush: { name: 'Rush', things: ['a passport', 'the wedding rings', 'a violin, for a concert that has started', 'house keys', 'a speech, for the person giving it'] },
  round: { name: 'Three doors', things: ['three lunches', 'invitations', 'dry cleaning', 'three identical lamps'] },
  move: { name: 'Move a car', things: ['their car home', 'a car to its new owner', 'a car back from a party', 'a car out of a no-parking zone'] },
};
const ODD_PAY = { fragile: [32, 1.35], rush: [36, 1.5], round: [40, 1.15], move: [42, 1.3] }; // dollars: to start with, and a cell of the way
const ODD_FIRM = 8, ODD_SHARE = 40, ODD_SHARE_DAYS = 5; // (after this many errands she makes it a firm, and you've a share of it: this much a day, up to so many days)
const oddDay = { day: -1, done: [], share: null };
let odd = null; // the one you're on: { kind, thing, stops: [{x,y,name}], i, pay, t, limit, care, v0, car }
const oddHash = (k, s) => hash(dayNum * 13 + k, s, 5519);
const oddName = d => `${/^No\./.test(d.sh.word) ? d.sh.word : 'the ' + d.sh.word.toLowerCase()} on ${streetBy(d.x, d.y)}`;
let oddDoorsMemo = null;
function oddDoors() { // doors a parcel could go to: homes and shops with a way in, a sensible way off
  const s = regularSpot('priya'); if (!s) return [];
  return oddDoorsMemo ||= doors.filter(d => !d.sh.base && d.sh.kind !== SHOP_SHUT && !d.sh.islandCabin && !d.sh.stadium && (q => q > 12 && q < 62)(near(d.x, d.y, s.x, s.y)));
}
// today's three: always the same three, however often you ask
function oddOffers() {
  if (oddDay.day !== dayNum) Object.assign(oddDay, { day: dayNum, done: [] });
  const s = regularSpot('priya'), list = oddDoors(); if (!s || list.length < 12) return [];
  const kinds = Object.keys(ODD_KINDS), skip = Math.floor(oddHash(0, 1) * kinds.length); kinds.splice(skip, 1);
  return kinds.map((kind, k) => {
    const at = n => list[Math.floor(oddHash(k * 5 + n, 2) * list.length)], n = kind === 'round' ? 3 : 1, stops = [];
    for (let j = 0; j < n; j++) { const f = at(0), close = j ? list.filter(d => (q => q > 6 && q < 26)(near(d.x, d.y, f.x, f.y)) && !stops.some(q => near(q.x, q.y, d.x, d.y) < 5)) : null, d = close?.length ? close[Math.floor(oddHash(k * 5 + j, 2) * close.length)] : at(j); stops.push({ x: worldCoord(d.x - d.nx), y: worldCoord(d.y - d.ny), name: oddName(d) }); }
    if (n > 1) stops.sort((p, q) => near(p.x, p.y, s.x, s.y) - near(q.x, q.y, s.x, s.y));
    let way = 0, x = s.x, y = s.y; for (const q of stops) { way += Math.abs(rel(q.x - x)) + Math.abs(rel(q.y - y)); x = q.x; y = q.y; }
    const [base, per] = ODD_PAY[kind], things = ODD_KINDS[kind].things;
    return { k, kind, thing: things[Math.floor(oddHash(k, 3) * things.length)], stops, way, pay: Math.round((base + per * way) * (tieIs('priya', 'warned') ? TIE_ERRAND : 1) / 5) * 5, limit: kind === 'rush' ? Math.round((40 + way / .95) / 5) * 5 : 0, done: !!oddDay.done[k] };
  });
}
function startOdd(k) {
  const o = oddOffers()[k]; if (!o || o.done || odd) return false;
  odd = { ...o, i: 0, t: 0, care: 1, v0: 0, car: null };
  if (o.kind === 'move') {
    const s = regularSpot('priya'), types = ['hatch', 'car', 'suv', 'van'], l = laneNear(s.x, s.y);
    const c = addCar({ x: l.x, y: l.y, hx: l.hx, hy: l.hy, body: pick(BODIES.filter(b => b !== TAXI)), type: types[Math.floor(oddHash(k, 4) * types.length)], errand: true, mine: true });
    parkCar(c); odd.car = c;
  }
  oddPin(); return true;
}
// the stop you're on the way to: a pin of its own on the map, unless you've put one there yourself
function oddPin() {
  if (mapWaypoint && mapWaypoint.id !== 'odd') return;
  const q = oddTarget(); mapWaypoint = q ? { id: 'odd', name: q.what, x: q.x, y: q.y } : null; MAP_NAV.path = null; MAP_NAV.routeFrom = null; MAP_NAV.next = 0;
}
function oddTarget() {
  if (!odd) return null;
  if (odd.kind === 'move' && odd.car !== me) return { x: odd.car.x, y: odd.car.y, what: 'The car to move' };
  const q = odd.stops[odd.i]; return { x: q.x, y: q.y, what: q.name[0].toUpperCase() + q.name.slice(1) };
}
const oddCondition = k => k > .95 ? 'perfect' : k > .7 ? 'a bit shaken' : k > .35 ? 'not what it was' : 'in pieces';
function oddText() {
  if (!odd) return '';
  const q = odd.stops[odd.i], left = odd.limit ? Math.ceil(odd.limit - odd.t) : 0, to = odd.kind === 'move' && odd.car !== me ? 'get in: it\'s marked' : `to ${q.name}`;
  return `ERRAND: ${odd.thing} ${to}${odd.stops.length > 1 ? ` (${odd.i + 1} of ${odd.stops.length})` : ''}${odd.limit ? left > 0 ? ` | ${left}s` : ' | late' : odd.kind === 'fragile' ? ` | ${oddCondition(odd.care)}` : odd.kind === 'move' ? ` | ${oddCondition(1 - (odd.car.dmg || 0) / DMG_FIRE)}` : ''}`;
}
function endOdd(line, paid = 0) {
  const o = odd; odd = null; if (o.car) { delete o.car.errand; o.car.mine = o.car === me; if (o.car !== me) o.car.parked = true; }
  oddPin();
  if (paid > 0) { oddDay.done[o.k] = true; earn(paid); const c = careerPaid('odd', paid); regularWarm('priya'); if (careerOf('odd').n === ODD_FIRM && oddDay.share == null) oddDay.share = dayNum; line += ` ${fmt$(paid)}${c.note}.`; }
  say(line, 5); saveGame();
}
// arrested, or knocked out: whatever it was doesn't get there
function failOdd() { if (!odd) return false; oddDay.done[odd.k] = true; const o = odd; odd = null; if (o.car) { delete o.car.errand; o.car.mine = false; } oddPin(); return true; }
function stepOdd(dt) {
  if (!odd || dream) return;
  const o = odd; o.t += dt;
  const was = o.limit && o.t - dt <= o.limit && o.t > o.limit; if (was) say('That\'s the time gone. They\'ll still take it, for less.', 4);
  if (mode === 'drive' && me) { // a jolt: how much speed went, all at once
    const v = Math.abs(me.v), lost = o.v0 - v; o.v0 = v;
    if (o.kind === 'fragile' && lost > .35 && lost / Math.max(dt, 1e-3) > 6) { o.care = Math.max(0, o.care - lost * .35); say(o.care > .35 ? 'Something in the box shifts.' : 'Something in the box is now several things.', 3); }
  } else o.v0 = 0;
  if (o.kind === 'fragile' && body.down && !o.fell) { o.fell = true; o.care = Math.max(0, o.care - .4); } else if (!body.down) o.fell = false;
  if (o.kind === 'move') {
    if (!cars.includes(o.car) || o.car.wrecked) return endOdd('"The car... no. No, I\'ll tell them. You\'ve done enough." No pay.');
    if ((me === o.car) !== !!o.in) { o.in = me === o.car; oddPin(); }
  }
  const q = o.stops[o.i], d = near(px, py, q.x, q.y), there = o.kind === 'move' ? me === o.car && d < 1.6 && Math.abs(me.v) < STOP_V : mode === 'walk' && d < .3 && body.z < .1 || mode === 'drive' && d < .75 && Math.abs(me.v) < STOP_V;
  if (!there) return;
  if (o.i < o.stops.length - 1) { o.i++; oddPin(); if (actx) sfxUse('click'); return say(pick(['"Oh, lovely." One down.', 'The door opens, a hand takes it, the door shuts.', '"Is it still warm? It\'s still warm!"']), 3); }
  const care = o.kind === 'move' ? 1 - (o.car.dmg || 0) / DMG_FIRE : o.care, late = o.limit && o.t > o.limit, paid = Math.max(5, Math.round(o.pay * (o.kind === 'fragile' || o.kind === 'move' ? clamp(.25 + care * .75, .25, 1) : late ? .5 : 1)));
  if (o.kind === 'move') { const c = me; [px, py] = exitSpot(c); me = null; mode = 'walk'; c.player = false; c.v = 0; parkCar(c); }
  endOdd(late ? '"I\'d nearly given up on you."' : o.kind === 'fragile' ? care > .95 ? '"Not a scratch! How?"' : `They open it. It's ${oddCondition(care)}.` : o.kind === 'move' ? care > .95 ? 'You hand over the keys. Not a mark on it.' : `You hand over the keys. It's ${oddCondition(care)}.` : '"You\'re a lifesaver. Tell Priya she\'s one too."', paid);
}
// your share of the firm, since you last asked for it
const oddShareDue = () => oddDay.share == null ? 0 : clamp(dayNum - oddDay.share, 0, ODD_SHARE_DAYS) * ODD_SHARE;
function takeOddShare() { const n = oddShareDue(); if (n) { oddDay.share = dayNum; earn(n); } return n; }
const oddSave = () => oddDay.day >= 0 || oddDay.share != null ? { day: oddDay.day, done: oddDay.done.map(Boolean), share: oddDay.share } : undefined; // (the errand under way isn't kept: she'll have given it to somebody)
function oddLoad(d) {
  odd = null; Object.assign(oddDay, { day: -1, done: [], share: null }); if (!d || typeof d !== 'object') return;
  oddDay.day = savedInt(d.day, -1, dayNum, -1); oddDay.done = (Array.isArray(d.done) ? d.done : []).slice(0, 3).map(Boolean); oddDay.share = savedInt(d.share, 0, dayNum, null);
}
