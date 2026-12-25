// ===== Dee's garage (regulars.js): pull up at her door in the evening in a car you stole and she'll have it off you. She
// pays a slice of what it'd be new, less for the state it's in, and less again for the second and third of the same kind in a
// day. Each day she also has a list: three cars somebody's asked for, by kind and colour. Those pay properly, all
// three pays a bonus on top, and the ones driving about near you show on the minimap once you've seen the list.
const FENCE_SHARE = .12, FENCE_AGAIN = .72, FENCE_WANTED = 2.4, FENCE_BONUS = 300, FENCE_MIN = 20, FENCE_FRIEND = 1.15, FENCE_KEEPER = 10; // (FENCE_KEEPER: cars before she lets you have the one she kept)
const FENCE_TYPES = ['hatch', 'car', 'suv', 'pickup', 'van'], FENCE_COLS = [RED, BLUE, WHITE, GREEN, GRAY];
const FENCE_NAMES = { hatch: 'hatchback', car: 'sedan', suv: 'SUV', pickup: 'pickup', van: 'van', sports: 'sports car' };
const fence = { day: -1, sold: {}, got: [], seen: false, total: 0, paid: 0, kept: false };
const fenceDay = () => { if (fence.day !== dayNum) Object.assign(fence, { day: dayNum, sold: {}, got: [], seen: false }); };
// today's list: [{ type, body }], three different kinds
function fenceOrders() {
  const types = [...FENCE_TYPES], out = [];
  for (let k = 0; k < 3; k++) { const t = types.splice(Math.floor(hash(dayNum * 7 + k, 21, 6131) * types.length), 1)[0]; out.push({ type: t, body: FENCE_COLS[Math.floor(hash(dayNum * 7 + k, 22, 6131) * FENCE_COLS.length)] }); }
  return out;
}
const carKindOf = c => c.type || 'car';
const fenceOrderFor = c => rarePays(c) ? -1 : fence.day === dayNum && fence.got.length === 3 ? -1 : fenceOrders().findIndex((o, k) => o.type === carKindOf(c) && o.body === c.body && !(fence.day === dayNum && fence.got.includes(k)));
function fencePrice(c) {
  const m = carModelOf(c); if (!m) return 0;
  if (rarePays(c)) return Math.round(rareCarOf(c).worth * (1 - .5 * clamp((c.dmg || 0) / DMG_FIRE, 0, 1)) * (regularFriend('dee') ? FENCE_FRIEND : 1) * (tieIs('dee', 'covered', 'slipped') ? TIE_THANKS : 1) / 10) * 10; // (rare-car.js)
  const sold = fence.day === dayNum ? fence.sold[carKindOf(c)] || 0 : 0, order = fenceOrderFor(c) >= 0;
  const p = ITEMS[m].price * FENCE_SHARE * (1 - .65 * clamp((c.dmg || 0) / DMG_FIRE, 0, 1)) * (regularFriend('dee') ? FENCE_FRIEND : 1) * (tieIs('dee', 'covered', 'slipped') ? TIE_THANKS : 1) * (order ? FENCE_WANTED : FENCE_AGAIN ** sold);
  return Math.max(FENCE_MIN, Math.round(p / 5) * 5);
}
const deeDoor = () => { const s = regularSpot('dee'); return s && mode === 'drive' && me && Math.abs(me.v) <= .3 && near(s.door.x, s.door.y, me.x, me.y) < .9 ? s : null; };
const deeHere = () => !!deeDoor() && regularOut('dee');
// why not, or '' to go ahead
const fenceRefusal = c => wanted.stars ? '"Lose THEM first. Then come back."' : c.owned ? '"That one\'s got papers. I don\'t want papers."' : c.body === TAXI ? '"A cab? Everybody in this city\'s looking for a cab."' : c.kind !== 'car' ? '"I\'m not touching that. I can hear it."'
  : c.towTruck || c.towCall || c.errand || c.getaway ? '"That\'s somebody\'s work. Go and do it."' : !registrable(c) ? '"That\'s not a car any more. That\'s a story."' : '';
// the shutter: in it goes, out you come. (stepSleep hands it over: a second or two in a fade)
function startFence() {
  const c = me, no = !c ? 'No car.' : fenceRefusal(c); if (no) return no;
  c.v = 0; sleep = { t: 0, fence: true, car: c }; return '';
}
function stepFence(dt) {
  sleep.t += dt;
  fade = sleep.t < .7 ? sleep.t / .7 : sleep.t < 1.3 ? 1 : clamp(1 - (sleep.t - 1.3) / .8, 0, 1);
  if (sleep.t >= .7 && !sleep.done) { sleep.done = true; sleep.say = sellToDee(sleep.car); if (actx) { burst(actx.currentTime, .5, [filt('lowpass', 500)], .2); } }
  if (sleep.t > 1.5 && !sleep.said) { sleep.said = true; say(sleep.say, 6); }
  if (sleep.t > 2.1) { sleep = null; fade = 0; }
}
function sellToDee(c) { // -> what she says
  fenceDay();
  const price = fencePrice(c), order = fenceOrderFor(c), kind = carKindOf(c), s = regularSpot('dee'), one = rarePays(c) ? rareCarOf(c) : null; if (one) rareTaken(c);
  if (me === c) { [px, py] = exitSpot(c); me = null; mode = 'walk'; a = Math.atan2(rel(s.y - py), rel(s.x - px)); }
  const k = cars.indexOf(c); if (k >= 0) cars.splice(k, 1);
  const p = randomLane(); if (p) addCar({ ...p, body: pick(BODIES), type: pick(FENCE_TYPES) }); // (somebody else is out driving, somewhere: the streets never run dry)
  if (!one) fence.sold[kind] = (fence.sold[kind] || 0) + 1; fence.total++; let paid = price, line = '';
  Object.assign(regulars.dee, { met: true, heard: true }); regularWarm('dee');
  if (one) line = `${pick([`Dee walks round it twice. "${one.name}. I've got a photo of this on my wall."`, `"${one.name}." Dee puts the wrench down very gently. "I'm keeping it for a week. Then I'm selling it. Then I'm crying."`])} ${fmt$(price)}.`;
  else if (order >= 0) { fence.got.push(order); line = `"The ${garageCol(c.body)} ${FENCE_NAMES[kind]}! That's off the list." ${fmt$(price)}.`; if (fence.got.length === 3) { paid += FENCE_BONUS; line += ` All three, so there's another ${fmt$(FENCE_BONUS)} in the envelope.`; } }
  else line = `${pick(['"It never came here."', '"By midnight it\'s four other cars."', '"Nice. Leave the keys. Well. Leave the wires."'])} ${fmt$(price)}.`;
  earn(paid); fence.paid += paid;
  if (fence.total >= FENCE_KEEPER && !fence.kept && owned.cars.length < 12) { fence.kept = true; line += ' ' + deeKeeper(s); }
  saveGame(); return line;
}
// after ten cars: the one she kept back, papers and all
function deeKeeper(s) {
  const l = laneNear(s.x, s.y); spawnOwnedCar('car_sports', l.x, l.y, l.hx, l.hy);
  return `"And the red one out front? I kept that one back. It's yours, papers and all." ${giveCarKeys('car_sports')}`;
}
const fenceList = () => fenceOrders().map((o, k) => `${fence.day === dayNum && fence.got.includes(k) ? '[done] ' : ''}a ${garageCol(o.body)} ${FENCE_NAMES[o.type]}`).join(', ');
// cars on her list, near enough to see on the minimap (hud.js), once you've seen the list
function fenceMarks(mark) {
  if (!fence.seen || tieGone('dee') || fence.day !== dayNum || fence.got.length === 3) return;
  const want = fenceOrders().filter((o, k) => !fence.got.includes(k));
  for (const c of cars) if (c.kind === 'car' && !c.owned && !c.remote && !c.errand && !c.getaway && want.some(o => o.type === carKindOf(c) && o.body === c.body)) mark(c.x, c.y, '$', fract(T * 1.5) < .6 ? '#ffd34d' : '#a07a10');
}
const fenceSave = () => fence.total || fence.seen ? { ...fence, sold: { ...fence.sold }, got: [...fence.got] } : undefined;
function fenceLoad(d) {
  Object.assign(fence, { day: -1, sold: {}, got: [], seen: false, total: 0, paid: 0, kept: false }); if (!d || typeof d !== 'object') return;
  Object.assign(fence, { day: savedInt(d.day, -1, dayNum, -1), seen: d.seen === true, total: savedInt(d.total, 0, 1e6, 0), paid: Number.isFinite(d.paid) ? Math.max(0, d.paid) : 0, kept: d.kept === true,
    got: [...new Set((Array.isArray(d.got) ? d.got : []).filter(k => k === 0 || k === 1 || k === 2))] });
  for (const t of [...FENCE_TYPES, 'sports']) if (Number.isInteger(d.sold?.[t]) && d.sold[t] > 0) fence.sold[t] = Math.min(d.sold[t], 99);
}
