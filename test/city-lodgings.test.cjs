'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), { loadCity } = require('./helpers/load-city.cjs');
const week = fs.readFileSync(path.join(__dirname, '../city/events.js'), 'utf8'); // (the calendar's loaded with the page)
const city = () => { const { ev } = loadCity(); ev(week); return { ev, js: s => JSON.parse(ev(`JSON.stringify(${s})`) ?? 'null') }; };
const settle = "for (let k = 0; k < 7; k++) dayNum++; rentNote = ''; settleRent();";

test('a rented room: $40 for the first week, one at a time, with its own street door', () => {
  const { ev, js } = city();
  ev('money = 39; var no = buy("home_room")'); assert.equal(js('no[0]'), false); assert.equal(ev('money'), 39);
  ev('money = 100; var r = buy("home_room")'); assert.equal(js('r[0]'), true); assert.equal(ev('money'), 60);
  assert.equal(ev('homeRoomKind(owned.homes[0].kind)'), 'rentroom'); assert.equal(js('owned.homes[0].door').length, 2);
  assert.equal(js('buy("home_room")[0]'), false); assert.equal(ev('money'), 60);
});
test('rent is taken by itself once a week, and never your last few dollars', () => {
  const { ev, js } = city(); ev('money = 140; buy("home_room"); settleRent();'); assert.equal(ev('money'), 100);
  ev(settle); assert.equal(ev('money'), 60); assert.match(ev('rentNote'), /paid/); assert.equal(ev('rentedRoom().rent.due - dayNum'), 7);
  ev(settle); assert.equal(ev('money'), 20);
  ev(settle); assert.equal(ev('money'), 20); assert.equal(ev('rentedRoom().rent.owed'), 40); assert.match(ev('rentNote'), /No rush/); assert.equal(js('rentedRoom().rent.telly'), false);
});
test('two weeks behind he borrows the telly, never while you are in, and that is as bad as it gets', () => {
  const { ev, js } = city(); ev('money = 40; buy("home_room");'); ev(settle);
  ev("for (let k = 0; k < 7; k++) dayNum++; settleRent(true);"); assert.equal(js('rentedRoom().rent.telly'), false, 'not while you are looking');
  ev('settleRent()'); assert.equal(js('rentedRoom().rent.telly'), true); assert.match(ev('rentNote'), /telly/);
  for (let k = 0; k < 6; k++) ev(settle); assert.equal(ev('rentedRoom().rent.owed'), 80); assert.equal(ev('owned.homes.length'), 1); assert.equal(ev('money'), 0);
  ev('money = 50; var p = payRent()'); assert.equal(js('p[0]'), true); assert.equal(ev('rentedRoom().rent.owed'), 40); assert.equal(js('rentedRoom().rent.telly'), true);
  ev('money = 40; p = payRent(); settleRent(true);'); assert.equal(js('rentedRoom().rent.telly'), true); ev('settleRent()'); assert.equal(js('rentedRoom().rent.telly'), false);
});
test('you can pay ahead, up to a point, and a jump in the calendar (somebody else\'s clock) costs one week at most', () => {
  const { ev, js } = city(); ev('money = 1000; buy("home_room"); var n = 0; while (payRent()[0]) n++;');
  assert.ok(ev('n') >= 3 && ev('n') <= 4); ev('var had = money; dayNum += 400; settleRent();'); assert.equal(ev('had - money'), 40);
  ev('had = money; dayNum -= 300; settleRent();'); assert.equal(ev('had - money'), 0); assert.ok(ev('rentedRoom().rent.due - dayNum') <= 7);
});
test('moving out: only with somewhere to go and nothing owing, and everything you kept there comes with you', () => {
  const { ev, js } = city(); ev('money = 5000; buy("home_room");'); assert.equal(js('leaveRentedRoom()[0]'), false);
  ev(`buy('home_studio'); var h = rentedRoom(); h.decor.push({ id: 'yoyo', uses: 0, shelfPlacement: { key: 'a', level: 0, u: 0, v: 0 } }); h.fridge.push({ id: 'coffee', uses: 2 }); h.pets.push('petcat');
    homeFurnishings(h).parts.push({ key: 1, id: 'f_plant', x: 2, y: 2, a: 0, z: 0, on: true, track: 0, photo: 0 }); h.rent.owed = 40;`);
  assert.equal(js('leaveRentedRoom()[0]'), false); ev('h.rent.owed = 0;'); assert.equal(js('leaveRentedRoom()[0]'), true);
  assert.deepEqual(js('closet.map(i => i.id)'), ['yoyo', 'coffee', 'f_plant']); assert.equal(js('closet[0].shelfPlacement'), null); assert.deepEqual(js('owned.homes.map(h => [h.kind, h.pets])'), [['home_studio', ['petcat']]]);
});
test('Bernie: hello, a coffee, and then a bit more each day', () => {
  const { ev, js } = city(); ev('money = 140; buy("home_room"); tod = 9; rain = snow = 0;'); assert.equal(ev('bernieOut()'), true);
  assert.equal(ev('berniePrompt()'), 'E: say hello'); assert.match(ev('bernieTalk().say'), /3C/);
  const ask = js('bernieTalk()'); assert.equal(ask.cafe, true); assert.equal(ev('money'), 105);
  assert.match(ev('bernieTalk().say'), /Fireworks tomorrow/); assert.equal(js('bernieTalk(() => 0).cafe ?? null'), null); assert.equal(ev('money'), 105, 'the five dollars is once');
  ev("carryItem({ id: 'coffee', uses: 4 })"); assert.match(ev('berniePrompt()'), /give Bernie/);
  assert.match(ev('bernieTalk().say'), /by the telly/); assert.equal(ev("inv.some(i => i.id === 'coffee')"), false); assert.deepEqual(js('homeFurnishings(rentedRoom()).parts.map(p => p.id)'), ['f_plant']);
  const warmth = ev('bernie.warmth'); ev('bernieTalk(); bernieTalk();'); assert.equal(ev('bernie.warmth'), warmth, 'nothing to be had by pressing E a lot');
  ev('for (let k = 0; k < 9; k++) { dayNum++; bernieTalk(); }'); assert.equal(ev('bernie.gifts'), 3); assert.deepEqual(js('homeFurnishings(rentedRoom()).parts.map(p => p.id)'), ['f_plant', 'f_clock', 'f_lamp']);
});
test('Bernie keeps her hours, stays in out of the rain, and covers you the once', () => {
  const { ev, js } = city(); ev('money = 40; buy("home_room"); rain = snow = 0;');
  assert.deepEqual(js('[3, 9, 14, 18, 23].map(h => (tod = h, bernieOut()))'), [false, true, false, true, false]); ev('tod = 9; rain = .6'); assert.equal(ev('bernieOut()'), false);
  ev('bernie.met = true; bernie.warmth = BERNIE_FRIEND;'); ev(settle); assert.equal(ev('rentedRoom().rent.owed'), 0); assert.match(ev('rentNote'), /Bernie squared/); ev(settle); assert.equal(ev('rentedRoom().rent.owed'), 40);
});
test('she sits on level pavement with her back to the wall, not in the doorway, and nobody walks through her', () => {
  const { ev, js } = city(); ev("var list = doors.filter(d => d.sh.kind === SHOP_APTS).map(d => [d, bernieSpotBy(d)]).filter(q => q[1])"); assert.ok(ev('list.length') > 50);
  assert.equal(ev(`list.every(([d, s]) => { const far = Math.hypot(rel(s.x - d.x), rel(s.y - d.y)); return far > .15 && far < .45 && !map[idx(Math.floor(s.x), Math.floor(s.y))] && map[idx(Math.floor(s.x - s.nx * .1), Math.floor(s.y - s.ny * .1))] > .3; })`), true);
  ev('money = 40; buy("home_room"); tod = 9; rain = snow = 0; var s = bernieSpot();'); if (js('s')) { assert.equal(ev('streetSceneBlocked(s.x, s.y)'), true); ev('tod = 3'); assert.equal(ev('streetSceneBlocked(s.x, s.y)'), false); }
});
test('saves: nothing until you have met her, and rubbish in a save does no harm', () => {
  const { ev, js } = city(); assert.equal(ev('bernieSave()'), undefined);
  ev(`bernieLoad({ met: true, warmth: 'x', gifts: 99, told: [1, 'jail', 'y'.repeat(50)], day: 'z', coffee: 3 })`); assert.deepEqual(js('[bernie.warmth, bernie.gifts, bernie.told, bernie.day, bernie.coffee]'), [0, 3, ['jail'], -1, 3]);
  ev('var copy = JSON.parse(JSON.stringify(bernieSave())); bernieLoad(copy)'); assert.deepEqual(js('bernieSave()'), js('copy')); ev('bernieLoad(null)'); assert.equal(ev('bernieSave()'), undefined);
  assert.deepEqual(js('[restoreRent(null), restoreRent({ due: 1e9, owed: 1e9, telly: 1 }), restoreRent({ due: dayNum + 3, owed: 40, telly: true })]').map((r, k) => [r.due - ev('dayNum'), r.owed, r.telly]), [[7, 0, false], [35, 80, false], [3, 40, true]]);
});
