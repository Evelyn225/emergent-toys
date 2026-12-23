'use strict';
// Wrongness (city/wrong.js): asleep till woken, fades to its base and no further, and never more than a day's worth.
const test = require('node:test'), assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const scene = () => { const { ev } = loadCity(); return { ev, js: code => JSON.parse(ev(`JSON.stringify(${code})`)) }; };

test('dormant, nothing happens and nothing is saved, whatever you do', () => {
  const { ev } = scene();
  ev('wrongWatch(500)');
  assert.equal(ev('wrong.woke'), false); assert.equal(ev('wrong.level'), 0); assert.equal(ev('wrongSave()'), undefined);
  assert.equal(ev("(() => { let n = 0; for (dayNum = 0; dayNum < 300; dayNum++) for (const k in WRONG_ODD) n += wrongMay(k); return n; })()"), 0);
  assert.equal(ev("wrongTalk('Hey.', {})"), 'Hey.'); assert.equal(ev('wrongPaper()'), null); assert.equal(ev('wrongOrder()'), null);
});
test('the backrooms wake it: ten the first time, three once a day after', () => {
  const { ev } = scene();
  ev('dayNum = 5; wrongBackrooms(); wrongBackrooms()'); assert.equal(ev('wrong.level'), 10); assert.equal(ev('wrong.base'), 2.5);
  ev('dayNum = 6; wrongBackrooms()'); assert.equal(ev('wrong.level'), 9); // (10 - 4 + 3)
  ev('wrongWatch(5)'); assert.equal(ev('wrong.level'), 9); ev('wrongWatch(1)'); assert.equal(ev('wrong.level'), 11);
});
test('it fades four a day, to its base, which stops at 30: never to nothing', () => {
  const { ev } = scene();
  ev('wrongBackrooms(); wrong.level = 50; dayNum += 5; wrongSettle()'); assert.equal(ev('wrong.level'), 30);
  ev('dayNum += 400; wrongSettle()'); assert.equal(ev('wrong.level'), 2.5);
  ev("for (let k = 0; k < 200; k++) wrongAdd('backrooms'); dayNum += 400; wrongSettle()"); assert.equal(ev('wrong.level'), 30);
  ev('dayNum -= 100; wrongSettle()'); assert.equal(ev('wrong.level'), 30, 'the clock going back does nothing');
});
test('a day has one oddity at most, two past 50, only ones its level allows, and quiet days at every level', () => {
  const { js } = scene();
  for (const [level, most] of [[5, 0], [12, 1], [30, 1], [50, 1], [60, 2], [100, 2]]) {
    const r = js(`(() => { wrongWake(); const n = [0, 0, 0], kinds = new Set(); for (dayNum = 0; dayNum < 1000; dayNum++) { wrong.level = ${level}; wrong.day = dayNum; const p = wrongPlan(); n[p.length]++; p.forEach(k => kinds.add(k)); let said = 0; for (let j = 0; j < 3; j++) for (const k in WRONG_ODD) if (wrongMay(k)) { wrongSpend(k); said++; } if (said !== p.length) n[p.length] = NaN; } return { n, kinds: [...kinds], ok: [...kinds].every(k => WRONG_ODD[k] <= ${level}), all: Object.values(WRONG_ODD).filter(v => v <= ${level}).length }; })()`);
    assert.ok(r.ok && r.kinds.length === r.all, `${level}: ${r.kinds}`); assert.ok(r.n.slice(most + 1).every(v => v === 0), `${level}: ${r.n}`);
    if (most) assert.ok(r.n[0] > (level < 90 ? 80 : -1) && r.n[most] > 200, `${level}: ${r.n}`);
  }
});
test('nothing during a chase or a delivery', () => {
  const { ev } = scene();
  ev("wrongWake(); wrong.level = 100; wrong.day = dayNum; while (!wrongPlan().includes('talk')) { dayNum++; wrong.day = dayNum; }");
  assert.equal(ev("wrongMay('talk')"), true); ev('wanted.stars = 1'); assert.equal(ev("wrongMay('talk')"), false);
  ev('wanted.stars = 0; courierJob = {}'); assert.equal(ev("wrongMay('talk')"), false); ev('courierJob = null');
});
test('asked for by dev tools, each happens once, even dormant, and costs the day nothing', () => {
  const { ev } = scene();
  ev("wrongForce = 'talk'"); assert.ok(ev("WRONG_TALK.includes(wrongTalk('Hey.'))")); assert.equal(ev("wrongTalk('Hey.')"), 'Hey.');
  ev("wrongForce = 'echo'; var p1 = {}, p2 = {}"); assert.equal(ev("wrongTalk('One.', p1)"), 'One.'); assert.equal(ev("wrongTalk('Two.', p1)"), 'Two.', 'the same person says their own');
  assert.equal(ev("wrongTalk('Three.', p2)"), 'Two.'); assert.equal(ev("wrongTalk('Four.', p1)"), 'Four.');
  ev("wrongForce = 'order'"); assert.ok(ev('WRONG_ORDER.includes(wrongOrder())')); ev("wrongForce = 'paper'"); assert.equal(typeof ev('wrongPaper()'), 'string');
  assert.equal(ev('wrongSpentToday().length'), 0); assert.equal(ev('wrong.woke'), false);
});
test('the save keeps it, an older one has none, and a broken one is harmless', () => {
  const { ev, js } = scene();
  ev("dayNum = 9; wrongBackrooms(); wrongSpend('talk')"); const before = js('wrongSave()');
  ev('wrongReset()'); assert.equal(ev('wrong.woke'), false); ev(`wrongLoad(${JSON.stringify(before)})`); assert.deepEqual(js('wrongSave()'), before);
  ev('wrongLoad(undefined)'); assert.equal(ev('wrong.woke'), false);
  ev("wrongLoad({ level: 'x', base: 900, spent: { day: 9, kinds: ['nope', 'talk'] }, paper: 4 })"); assert.deepEqual(js('[wrong.level, wrong.base, wrong.spent.kinds, wrong.paper]'), [30, 30, ['talk'], null]);
});
