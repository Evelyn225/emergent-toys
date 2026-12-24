'use strict';
// What the islands give you (city/island-gifts.js): the morning's finds on Crescent Sands, what you lost coming back, what
// you haven't lost yet, the cormorants and what they pay, and the save. Run headless in a vm.
const test = require('node:test');
const assert = require('node:assert');
const { loadCity } = require('./helpers/load-city.cjs');
const js = (ev, expr) => JSON.parse(ev(`JSON.stringify(${expr})`));
const fresh = () => { const { ev } = loadCity(); ev('wrongReset(); clearInventory(); seized.length = 0; giftsLoad(); dayNum = 5; tod = 9'); return ev; };

test('the tide: things on the sand each morning, each in its own spot and all real; more, and better, after a storm', () => {
  const ev = fresh();
  const run = rough => js(ev, `(() => { let n = 0, worth = 0; const bad = []; for (let k = 0; k < 400; k++) { beach.rough = ${rough}; beachTide(k); n += beach.here.length; if (new Set(beach.here.map(e => e.spot)).size !== beach.here.length || beach.here.some(e => e.spot >= BEACH_SPOTS)) bad.push(k); for (const e of beach.here) { if (!ITEMS[e.it.id]) bad.push(e.it.id); worth += ITEMS[e.it.id].price; } } return { n: n / 400, worth: worth / n, bad }; })()`);
  const calm = run(0), storm = run(1);
  assert.deepStrictEqual([calm.bad, storm.bad, calm.n, storm.n], [[], [], 5, 8]);
  assert.ok(storm.worth > calm.worth * 1.3, `${calm.worth} ${storm.worth}`);
  assert.ok(calm.worth * 5 < 60, 'a walk on the beach, not a living');
  ev('tod = 3'); assert.strictEqual(ev('tideDay()'), 4); ev('tod = 6'); assert.strictEqual(ev('tideDay()'), 5);
});

test('what you lost comes back: from the police, the time before last, and what the backrooms threw out; unclaimed, it goes back out', () => {
  const ev = fresh();
  ev("carryItem({ id: 'pocketwatch', uses: 0 }); carryItem({ id: 'oldboot', uses: 0 }); goToJail(); carryItem({ id: 'umbrella', uses: 0 }); goToJail()");
  assert.deepStrictEqual(js(ev, 'beach.lost.map(e => e.id)'), ['pocketwatch'], 'nothing for the boot');
  ev("seized.length = 0; for (const id of ['compass', 'goldring', 'pearl', 'divewatch']) seized.push({ id, uses: 0 }); lostSort()");
  assert.deepStrictEqual(js(ev, 'beach.lost.map(e => e.id)'), ['pocketwatch', 'compass']);
  ev('beachTide(6)');
  assert.deepStrictEqual(js(ev, "[beach.lost.length, beach.here.filter(e => e.why === 'lost').map(e => e.it.id).sort()]"), [0, ['compass', 'pocketwatch']]);
  assert.match(ev("beachTake(beach.here.find(e => e.it.id === 'compass' && e.why === 'lost'))"), /^Your brass compass\. It's wet\.$/);
  ev('beachTide(7)');
  assert.deepStrictEqual(js(ev, "beach.here.filter(e => e.why === 'lost').map(e => e.it.id)"), ['pocketwatch']);
  ev("for (let k = 0; k < 40; k++) beachLose({ id: 'compass', uses: 0 })"); assert.ok(ev('beach.lost.length') <= 12);
  assert.strictEqual(ev("beachLose({ id: 'kidney' }) || beachLose({ id: 'nope' })"), false);
});

test('something you haven\'t lost yet: only once things are wrong enough; you\'ve two of it for a day, then the one', () => {
  const ev = fresh();
  ev("carryItem({ id: 'umbrella', uses: 0 }); carryItem({ id: 'pocketwatch', uses: 0 })");
  const same = () => js(ev, "(() => { let n = 0; const ids = new Set(); for (let k = 0; k < 200; k++) { beachTide(k); for (const e of beach.here) if (e.why === 'same') { n++; ids.add(e.it.id); } } return [n, [...ids]]; })()");
  assert.strictEqual(same()[0], 0); ev('wrongWake(); wrong.level = 20'); assert.strictEqual(same()[0], 0);
  ev('wrong.level = 60'); const [n, ids] = same(); assert.ok(n > 60 && n < 140, String(n)); assert.deepStrictEqual(ids, ['umbrella'], 'never the watch');
  ev("beach.owed.length = 0; do beachTide(9); while (!beach.here.some(e => e.why === 'same')); var e = beach.here.find(e => e.why === 'same')");
  assert.match(ev('beachTake(e)'), /in your bag as well/); ev('carryItem(e.it)');
  assert.deepStrictEqual(js(ev, "[beachTide(10), inv.map(i => i.id)]"), [['umbrella'], ['umbrella', 'pocketwatch']]);
  assert.deepStrictEqual(js(ev, 'beachTide(11)'), []);
});

test('the cormorants: better for better fish, about what it was worth; a tenant and they\'re gone a week', () => {
  const ev = fresh();
  const worth = w => js(ev, `(() => { let t = 0; for (let k = 0; k < 200; k++) t += roostPay(${w}).reduce((s, id) => s + ITEMS[id].price * .4, 0); return t / 200; })()`);
  const pays = [3, 20, 60, 120].map(worth); for (let k = 1; k < 4; k++) assert.ok(pays[k] > pays[k - 1] * 1.5, pays.join());
  for (const [k, w] of [[1, 20], [2, 60], [3, 120]]) assert.ok(pays[k] > w * .7 && pays[k] <= w * 1.25, `${w}: ${pays[k]}`);
  assert.strictEqual(ev("roostOffer({ id: 'umbrella' })"), null);
  assert.strictEqual(ev("roostOffer({ id: 'tuna', kg: 200 })"), 'taken'); assert.strictEqual(ev('roost.offered'), 120, 'no more than they\'ll notice');
  ev('roostMorning(6)'); assert.ok(ev('roost.gifts.length') > 0); assert.strictEqual(ev('roost.offered'), 0);
  const had = ev('roost.gifts.length'); ev('roostMorning(7)'); assert.strictEqual(ev('roost.gifts.length'), had, 'nothing for nothing, and the last ones are still there');
  assert.strictEqual(ev("roostOffer({ id: 'tenant', kg: 4 })"), 'gone'); assert.strictEqual(ev("roostOffer({ id: 'cod', kg: 4 })"), null);
  ev('roostMorning(11)'); assert.strictEqual(ev('roostAway()'), true); ev('roostMorning(12)'); assert.strictEqual(ev('roostAway()'), false);
});

test('the save: there and back, and rubbish dropped', () => {
  const ev = fresh();
  ev("beachLose({ id: 'compass', uses: 0 }); beachTide(5); beachLose({ id: 'pearl', uses: 0 }); beach.owed.push('umbrella'); roost.offered = 30; roostMorning(5); roost.gone = 9; var was = JSON.stringify(giftsSave()); giftsLoad(JSON.parse(was))");
  assert.strictEqual(ev('JSON.stringify(giftsSave()) === was'), true);
  ev("giftsLoad({ day: 'x', here: [{ it: { id: 'nope' }, spot: 1, why: 'find' }, { it: { id: 'duck', uses: 0 }, spot: 99, why: 'find' }, { it: { id: 'duck', uses: 0 }, spot: 2, why: 'find' }, { it: { id: 'duck' }, spot: 2, why: 'find' }, null], lost: [{ id: 'toString' }, 4], owed: [{}], roost: { gifts: [{}], offered: 1e9, gone: 'soon' } })");
  assert.deepStrictEqual(js(ev, '[beach, roost.gifts, roost.offered, roost.gone]'), [{ day: null, here: [{ it: { id: 'duck', uses: 0 }, spot: 2, why: 'find' }], lost: [], owed: [], rough: 0 }, [], 120, null]);
});
