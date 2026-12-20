'use strict';
// Speed cameras (city/speed-cameras.js, DRIVING_PLAN.md tier 5): flashed over 60 km/h in a 50, the fine by how far
// over; in your own car it's posted home and paid when you're next in, with no home it's taken at once; not your
// car, no fine; an emergency vehicle on a call, none either. The letters still owed are kept in the save.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');

// a camera on an east-west street at (100, 101); you in a car of your own
function scene({ home = true, owned: mine = true } = {}) {
  const { ev } = loadCity();
  ev(`money = 1000; loadSpeedCams(null); owned.homes.length = 0; ${home ? 'owned.homes.push({ cell: 1, kind: "home" });' : ''}
    SPEED_CAMS = [{ id: 0, x: 100, y: 101, ax: 1, ay: 0, post: [100, 102.2], lastT: -99 }];
    var homeRecord = r => r && r.mine ? owned.homes[0] : null;
    mode = 'drive'; me = addCar({ type: 'car', x: 98, y: 101.4, hx: 1, hy: 0, body: RED, owned: ${mine} }); me.player = true;
    var through = (v, across = 0.4) => { me.v = v; let got = null; for (let x = 98; x < 102 && !got; x += v / 30) { T += 1 / 30; me.x = x; me.y = 101 + across; got = stepSpeedCams(); } return got; }`);
  return ev;
}

test('flashed only over 60 km/h, only on its stretch of road, once a pass; the fine by how far over, capped', () => {
  const ev = scene();
  assert.equal(ev('through(1.6)'), null, '58 km/h: within the grace');
  assert.equal(ev('through(2.5, 1.25)'), null, 'on the sidewalk past it, not the road');
  const hit = JSON.parse(ev('JSON.stringify(through(1.8))'));
  assert.deepEqual(hit, { why: 'posted', kmh: 65, amt: 100 }, '65 km/h: $40 and $4 a km/h over 50');
  assert.match(ev('msgText'), /Flash: 65 km\/h in a 50 .*\$100\.00 fine is in the post to your place/);
  assert.equal(ev('through(2)'), null, 'the same camera rests a few seconds');
  ev('T += 5');
  assert.equal(JSON.parse(ev('JSON.stringify(through(2, -0.4))')).kmh, 72, 'the other way, the other lane: flashed too');
  assert.equal(ev('camFine(200)'), 400);
  assert.equal(ev('camFines.owed.length'), 2); assert.equal(ev('money'), 1000, 'nothing paid yet');
  assert.ok(ev('camFlash && camFlash.cam.id === 0'));
});

test('not your car: the fine goes to its owner; a cruiser or ambulance with its lights on: no fine', () => {
  const ev = scene({ owned: false });
  assert.equal(JSON.parse(ev('JSON.stringify(through(2.5))')).why, 'stolen');
  assert.match(ev('msgText'), /Not your car: the fine goes to whoever it's registered to/);
  ev('T += 5; me.patrol = true; me.siren = true');
  assert.equal(JSON.parse(ev('JSON.stringify(through(2.5))')).why, 'duty');
  ev('T += 5; me.siren = false');
  assert.equal(JSON.parse(ev('JSON.stringify(through(2.5))')).why, 'stolen', 'no lights: just a stolen cruiser');
  assert.equal(ev('camFines.owed.length + camFines.count'), 0);
});

test('with no home to post it to, it comes out of your account; what you cannot cover waits', () => {
  const ev = scene({ home: false });
  assert.deepEqual(JSON.parse(ev('JSON.stringify(through(1.8))')), { why: 'fined', kmh: 65, amt: 100, paid: 100 });
  assert.equal(ev('money'), 900);
  ev('T += 5; money = 30');
  ev('through(1.8)');
  assert.equal(ev('money'), 0);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(camFines.owed.map(f => f.amt))')), [70]);
});

test('the post at home: paid in order while the money lasts, once each time you come in', () => {
  const ev = scene();
  ev('through(1.8); T += 5; through(2.5); T += 5; through(2)'); // $100, $200, $130
  assert.deepEqual(JSON.parse(ev('JSON.stringify(camFines.owed.map(f => f.amt))')), [100, 200, 130]);
  ev('money = 350; mode = "room"; room = { mine: true }; stepSpeedCams()');
  assert.equal(ev('money'), 50, 'the first two, not the third');
  assert.match(ev('msgText'), /3 letters on the mat: speed camera fines\. You pay \$300\.00; \$130\.00 more when you have it/);
  ev('money = 500; msgText = ""; stepSpeedCams()');
  assert.equal(ev('money'), 500, 'not again while you stay in');
  ev('room = null; mode = "walk"; stepSpeedCams(); mode = "room"; room = { mine: true }; stepSpeedCams()');
  assert.equal(ev('money'), 370); assert.equal(ev('camFines.owed.length'), 0); assert.equal(ev('camFines.paid'), 430);
  // somebody else's room: no post
  ev('T += 5; mode = "drive"; room = null; through(1.8); mode = "room"; room = { mine: false }; stepSpeedCams()');
  assert.equal(ev('camFines.owed.length'), 1);
});

test('saved: the letters owed and the tally, checked on load', () => {
  const ev = scene();
  ev('through(1.8)');
  const d = JSON.parse(ev('JSON.stringify(camFines)'));
  ev(`loadSpeedCams(${JSON.stringify({ ...d, owed: [...d.owed, { day: 1, amt: -5, kmh: 70 }, { day: 'x', amt: 50, kmh: 70 }, { day: 2, amt: 9999, kmh: 300 }, null] })})`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(camFines)')), d);
  ev('loadSpeedCams({ paid: -3, count: "lots", owed: "none" })');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(camFines)')), { owed: [], paid: 0, count: 0 });
});

test('late fees: a letter a week overdue when you open it is half as much again, once, and kept in the save', () => {
  const ev = scene();
  ev('dayNum = 10; through(1.8); T += 5; dayNum = 15; through(2.5)'); // $100 on day 10, $200 on day 15
  ev('dayNum = 17; money = 0; mode = "room"; room = { mine: true }; stepSpeedCams()');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(camFines.owed.map(f => [f.amt, !!f.late]))')), [[150, true], [200, false]], 'the first is a week old: $100 to $150');
  assert.match(ev('msgText'), /2 letters on the mat: speed camera fines \(1 with a late fee\), \$350\.00\. You can't cover it yet/);
  ev('room = null; mode = "walk"; stepSpeedCams(); dayNum = 30; money = 1000; mode = "room"; room = { mine: true }; stepSpeedCams()');
  assert.equal(ev('money'), 1000 - 150 - 300, 'the first not charged again; the second late now too');
  // saved with its late fee, and not charged again after a load
  ev('room = null; mode = "drive"; T += 5; dayNum = 31; through(1.8); dayNum = 40');
  const d = JSON.parse(ev('camFines.owed[0].late = true; camFines.owed[0].amt = 150; JSON.stringify(camFines)'));
  ev(`loadSpeedCams(${JSON.stringify(d)})`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(camFines.owed)')), d.owed);
  ev('mode = "walk"; stepSpeedCams(); mode = "room"; room = { mine: true }; stepSpeedCams()');
  assert.equal(ev('money'), 550 - 150);
});

test('an average-speed check: timed from one gantry to the other, either way; off the street, forgotten', () => {
  const ev = scene();
  // 400 m of an east-west street at y = 101, gantries at x = 100 and 140
  ev(`SPEED_CAMS = []; AVG_CAMS = [{ id: 0, vert: false, line: 101, a0: 100, a1: 140, ax: 1, ay: 0, street: 'TEST ST', len: 40,
      gates: [{ x: 100, y: 101, posts: [[100, 99.8], [100, 102.2]], lastT: -99 }, { x: 140, y: 101, posts: [[140, 99.8], [140, 102.2]], lastT: -99 }] }];
    var along = (v, from, to, at = () => 101.4) => { me.v = Math.abs(v); me.travelA = to > from ? 0 : Math.PI; const out = []; const d = Math.sign(to - from);
      for (let x = from; d * (to - x) > 0; x += d * Math.abs(v) / 30) { T += 1 / 30; me.x = x; me.y = at(x); const r = stepSpeedCams(); if (r) out.push(r); } return out; }`);
  // 54 km/h the whole way: started, nothing at the end
  let r = JSON.parse(ev('JSON.stringify(along(1.5, 99, 141))'));
  assert.deepEqual(r.map(o => o.why), ['start', 'under']);
  assert.match(ev('msgText'), /Average speed check: 50 km\/h for the next 400 m/);
  // 72 km/h: fined at the far end, by the average
  r = JSON.parse(ev('JSON.stringify(along(2, 99, 141))'));
  assert.deepEqual(r.at(-1), { why: 'posted', kmh: 72, amt: 130 });
  assert.match(ev('msgText'), /Average speed: 72 km\/h in a 50 on TEST ST/);
  assert.ok(ev('camFlash.cam === AVG_CAMS[0].gates[1]'), 'the far gantry flashes');
  // fast, then slow for the far camera: the average still catches it (100 km/h for 300 m, 40 for the last 100)
  ev('along(2.78, 99, 130); along(1.11, 130, 141)');
  assert.equal(ev('camFines.owed.at(-1).kmh > 60'), true);
  // the other way along
  r = JSON.parse(ev('JSON.stringify(along(2.2, 141, 99))'));
  assert.equal(r.at(-1).kmh, 79);
  // off the street halfway (down a side street and back on): forgotten
  ev('var n = camFines.owed.length');
  r = JSON.parse(ev('JSON.stringify(along(2.5, 99, 141, x => x > 115 && x < 120 ? 104 : 101.4))'));
  assert.deepEqual(r.map(o => o.why), ['start']);
  assert.equal(ev('camFines.owed.length - n'), 0);
  // coming onto it from a side street in the middle: nothing to time
  r = JSON.parse(ev('JSON.stringify(along(2.5, 110, 141))'));
  assert.deepEqual(r, []);
});
