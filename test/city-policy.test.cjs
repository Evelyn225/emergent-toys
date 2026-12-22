'use strict';
// Continuance (city/policy.js): each plan, the weekly charge, what it leaves you with and for how long, and the save.
const test = require('node:test'), assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const scene = () => { const { ev } = loadCity(); ev('money = 1000; dayNum = 10; policyReset(); wrongReset()'); return { ev, js: code => JSON.parse(ev(`JSON.stringify(${code})`)) }; };

test('uncovered, dying is the $80 bill and nothing else, and nothing is saved', () => {
  const { ev, js } = scene();
  ev('noto.level = 50'); assert.equal(ev("policyRevive({ name: 'Evelyn' })"), null); assert.equal(ev('hospitalised()'), 80);
  assert.deepEqual(js('[policyLook(), policyTall(), policyLateSteps(), noto.level, wrong.woke]'), [null, 0, false, 50, false]);
  assert.equal(ev("policyTalk('Hey.', 'Evelyn')"), 'Hey.'); assert.equal(ev('policyPaper()'), null); assert.equal(ev('policySave()'), undefined);
});
test('a week up front, then weekly; short of the money it lapses, once, politely', () => {
  const { ev, js } = scene();
  assert.equal(ev("policySign('plus')[0]"), true); assert.deepEqual(js('[money, policy.due]'), [960, 17]);
  assert.equal(ev("policySign('plus')[0]"), false); assert.equal(ev("policySign('nope')[0]"), false); assert.equal(ev('money'), 960);
  ev('dayNum = 16; policySettle()'); assert.equal(ev('money'), 960); ev('dayNum = 17; policySettle(); policySettle()'); assert.equal(ev('money'), 920);
  ev('dayNum = 31; policySettle()'); assert.deepEqual(js('[money, policy.due, policy.plan]'), [840, 38, 'plus'], 'two weeks slept through are two charges');
  ev('money = 39; policy.letter = null; dayNum = 38; policySettle()'); assert.deepEqual(js('[money, policy.plan]'), [39, null]); assert.match(ev('policy.letter'), /lapsed/);
  ev('policy.letter = null; dayNum = 60; policySettle()'); assert.equal(ev('policy.letter'), null);
  assert.equal(ev("policySign('premium')[0]"), false); assert.equal(ev('policy.plan'), null);
});
test('a plan that ran out the day you died does not cover you', () => {
  const { ev } = scene(); ev("policySign('basic'); money = 0; dayNum = 17"); assert.equal(ev('policyRevive()'), null);
});
test('Basic: somebody else until the next time, unknown to the police, and known as them for the day', () => {
  const { ev, js } = scene();
  ev("policySign('basic'); noto.level = 80"); assert.deepEqual(js('policyRevive()'), { plan: 'basic', skip: true });
  assert.deepEqual(js('[Math.abs(policyTall()), noto.level, policy.known, wrong.level]'), [0.12, 0, 11, 12]); assert.deepEqual(js('policyLook()'), js('netCheckLook(policyLook())'));
  ev('dayNum = 11'); assert.ok(js("Array.from({ length: 40 }, () => policyTalk('Hey.'))").some(l => l.includes(ev('policy.face.name'))));
  ev('dayNum = 12'); assert.ok(js("Array.from({ length: 40 }, () => policyTalk('Hey.'))").every(l => l === 'Hey.')); assert.notEqual(ev('policyLook()'), null);
  assert.deepEqual(js("policyRevive({ shared: true })"), { plan: 'basic', skip: false }); assert.equal(ev('policy.known'), 12);
  ev('policyCancel(); policyRevive()'); assert.deepEqual(js('[policyLook(), policyTall()]'), [null, 0]);
  for (let k = 0; k < 60; k++) assert.notEqual(ev('policyFace(Math.random).skin'), 2, 'never your own skin');
});
test('Plus: one thing wrong, the name only if there is one', () => {
  const { ev, js } = scene(); ev("policySign('plus')");
  assert.deepEqual([...new Set(js("Array.from({ length: 30 }, () => (policyRevive(), policy.off))"))], ['steps']);
  assert.deepEqual([...new Set(js("Array.from({ length: 30 }, () => (policyRevive({ name: 'Evelyn' }), policy.off))"))].sort(), ['name', 'steps']);
  for (let k = 0; k < 20; k++) { const n = ev(`policyMisname('Evelyn', ${k})`); assert.equal([...n].filter((c, i) => c !== 'Evelyn'[i]).length, 1, n); assert.equal(n[0], 'E'); assert.equal(n.length, 6); }
  assert.equal(ev("policyMisname('')"), ''); assert.equal(ev("policyMisname('X1')"), '');
  ev("policy.off = 'name'"); const said = js("Array.from({ length: 60 }, () => policyTalk('Hey.', 'Evelyn'))"); assert.ok(said.some(l => l.includes(ev("policyMisname('Evelyn')")))); assert.ok(said.includes('Hey.')); assert.ok(!said.some(l => l.includes('Evelyn')));
});
test('Premium: tomorrow\'s paper has somebody else, at your minute', () => {
  const { ev, js } = scene(); ev("policySign('premium'); tod = 16.2"); assert.deepEqual(js('policyRevive()'), { plan: 'premium', skip: false });
  assert.equal(ev('policyPaper()'), null, 'not today'); ev('dayNum = 11'); assert.match(ev('policyPaper()'), /^[A-Z]+, [A-Z][a-z]+, \d\d\. Suddenly, at 4:1[12]pm yesterday\. /); ev('dayNum = 12'); assert.equal(ev('policyPaper()'), null);
  assert.equal(ev('policyLook()'), null); assert.equal(ev('wrong.level'), 9);
});
test('the save round-trips; an older one has none; a broken one is harmless', () => {
  const { ev, js } = scene(); ev("policySign('basic'); policyRevive()"); const d = js('policySave()');
  ev('policyLoad(undefined)'); assert.equal(ev('policySave()'), undefined); ev(`policyLoad(${JSON.stringify(d)})`); assert.deepEqual(js('policySave()'), d);
  ev("policyLoad({ plan: 'constructor', due: 'x', face: { look: 9, tall: 40, name: '<b>' }, off: 'x', notice: { day: 1 } })");
  assert.deepEqual(js('[policy.plan, policy.off, policy.notice, policyTall(), policy.face.name]'), [null, null, null, 0.12, 'Martin']);
});
