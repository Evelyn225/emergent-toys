'use strict';
// owning a business (city/business.js): buying, the days' trade, the people, trouble, and the save. No page needed
const test = require('node:test'), assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
function scene() {
  const { ev } = loadCity(); ev(`dayNum = 100; money = 50000; for (const id of REGULAR_IDS) Object.assign(regulars[id], { met: true, warmth: 9 });
    var cafe = doors.find(d => d.sh.word === 'CAFE').sh, garage = regularSpot('dee').door.sh;
    function pass(n) { for (let k = 0; k < n; k++) { dayNum++; settleBiz(); } }`); return ev;
}
const J = (ev, s) => JSON.parse(ev(`JSON.stringify(${s})`));

test('any cafe can be bought, once; only the garage Dee works out of can, and only from a friend, or from the bank once she is gone', () => {
  const ev = scene();
  assert.equal(ev("bizOffer(doors.find(d => d.sh.word === 'BAR').sh)"), null);
  assert.equal(ev("bizOffer(doors.find(d => d.sh.word === 'AUTO REPAIR' && d.sh !== garage).sh)"), null, 'not somebody else\'s garage');
  ev('money = 8999'); assert.equal(ev('buyBiz(cafe)[0]'), false); assert.equal(ev('money'), 8999); ev('money = 50000');
  assert.equal(ev('buyBiz(cafe)[0]'), true); assert.equal(ev('money'), 41000); assert.equal(ev('bizOf(cafe)'), 'cafe');
  assert.equal(ev("buyBiz(doors.find(d => d.sh.word === 'CAFE' && d.sh !== cafe).sh)[0]"), false, 'one is plenty');
  ev('regulars.dee.warmth = 1'); assert.match(ev('buyBiz(garage)[1]'), /Dee's place/);
  ev('regulars.dee.warmth = 9'); assert.equal(ev('bizOffer(garage).cost'), 14000);
  ev('regulars.dee.shot = dayNum'); assert.match(ev('buyBiz(garage)[1]'), /isn't about/); ev('regulars.dee.shot = null');
  ev("tieSet('dee', 'told')"); assert.equal(ev("tieGone('dee')"), true); assert.equal(ev('bizOffer(garage).cost'), 8000);
  assert.equal(ev('buyBiz(garage)[0]'), true); assert.equal(ev("bizDee('garage')"), false);
});

test('a day never costs you money, whatever is wrong; the safe stops at five days; you can be away a year', () => {
  const ev = scene(); ev("buyBiz(cafe); biz.cafe.staff = [{ name: 'Ines', id: 'quick', since: 100 }, { name: 'Wren', id: 'charm', since: 100 }]; biz.cafe.rep = 5; biz.cafe.trouble = { k: 'machine', day: 100 }");
  const m = ev('money'); let was = 0; for (let k = 0; k < 40; k++) { ev('pass(1)'); const t = ev('biz.cafe.till'); assert.ok(t >= was); was = t; }
  assert.equal(ev('money'), m); assert.equal(ev('biz.cafe.days'), 5);
  ev('bizCollect("cafe"); dayNum += 365; settleBiz()'); assert.equal(ev('biz.cafe.day'), ev('dayNum')); assert.equal(ev('biz.cafe.days'), 5);
  ev('dayNum = 40; settleBiz()'); assert.equal(ev('biz.cafe.day'), 40, 'somebody else\'s earlier clock: no days owed, none taken back'); ev('pass(1)'); assert.equal(ev('biz.cafe.day'), 41);
  ev('bizCollect("cafe"); net.on = true; net.clockOwner = false; net.peers.set("b", { ok: true, live: true })'); assert.equal(ev("netFollowsClock()"), true); ev('dayNum += 90; settleBiz()'); assert.deepEqual([ev('biz.cafe.day'), ev('biz.cafe.days')], [131, 0], 'a friend whose calendar is months on: nothing for free'); ev('pass(1)'); assert.equal(ev('biz.cafe.days'), 1);
});

test('better people, better things and a better name each bring in more; no single one is the whole answer', () => {
  const ev = scene(), run = (staff, better = [], price = 1) => ev(`(() => { bizReset(); dayNum = 100; money = 50000; buyBiz(cafe); const b = biz.cafe; b.staff = ${JSON.stringify(staff)}.map((id, k) => ({ name: BIZ_NAMES[k], id, since: 100 })); b.better = ${JSON.stringify(better)}; b.price = ${price};
    let n = 0; for (let k = 0; k < 120; k++) { pass(1); n += bizCollect('cafe'); if (b.trouble) { b.trouble = null; b.last = dayNum; } } return n / 120; })()`);
  const none = run([]), one = run(['steady']), two = run(['quick', 'charm']), all = run(['quick', 'charm'], ['machine', 'tables']);
  assert.ok(none < one && one < two && two < all, [none, one, two, all].join()); assert.ok(none > 20 && all < 600, `${none} to ${all} a day`);
  const cheap = run(['quick', 'charm'], ['machine', 'tables'], 0), dear = run(['quick', 'charm'], ['machine', 'tables'], 2); for (const p of [cheap, dear]) assert.ok(p > all * .8 && p < all * 1.15, `${cheap} ${all} ${dear}`);
});

test('three people a week leave their names, never the same twice, and you learn what they are like after three days', () => {
  const ev = scene(); ev('buyBiz(cafe); buyBiz(garage)');
  for (let w = 0; w < 30; w++) { ev('dayNum += 7'); const a = J(ev, "bizApplicants('cafe')"); assert.equal(a.length, 3); assert.equal(new Set(a.map(o => o.name)).size, 3); assert.equal(new Set(a.map(o => o.id)).size, 3); assert.deepEqual(J(ev, "bizApplicants('cafe')"), a); }
  const [x, y, z] = J(ev, "bizApplicants('cafe')").map(o => o.name); assert.equal(ev(`bizHire('cafe', '${x}')`), true);
  assert.ok(!J(ev, "[...bizApplicants('cafe'), ...bizApplicants('garage')]").some(o => o.name === x)); ev(`bizHire('cafe', '${y}')`); assert.equal(ev(`bizHire('cafe', '${z}')`), false, 'room for two');
  assert.match(ev('bizKnown(biz.cafe.staff[0])'), /too soon/); ev('dayNum += 3'); assert.doesNotMatch(ev('bizKnown(biz.cafe.staff[0])'), /too soon/);
});

test('trouble comes one at a time with days between, and every way out of every kind of it works and says so', () => {
  const ev = scene(); ev('buyBiz(cafe); buyBiz(garage)'); let last = -99, seen = 0;
  for (let k = 0; k < 200; k++) { ev('pass(1)'); if (ev('!!biz.cafe.trouble')) { const d = ev('dayNum'); assert.ok(d - last >= 3); last = d; seen++; ev("biz.cafe.trouble = null; biz.cafe.last = dayNum"); } }
  assert.ok(seen > 15 && seen < 50, `${seen} in 200 days`);
  for (const kind of ['cafe', 'garage']) for (const k of J(ev, 'Object.keys(BIZ_TROUBLE)')) {
    if (!ev(`BIZ_TROUBLE.${k}.at.includes('${kind}') || '${k}' === 'window'`)) continue;
    const set = `biz.${kind}.staff = [{ name: 'Ines', id: 'fingers', since: 50 }]; biz.${kind}.trouble = { k: '${k}', day: dayNum }; biz.${kind}.tried = -1; money = 9999`;
    ev(set); const text = ev(`bizTroubleText('${kind}')`), n = ev(`bizWays('${kind}').length`); assert.ok(text.length > 20 && n >= 2, k);
    for (let w = 0; w < n; w++) for (let d = 0; d < 4; d++) { ev(`dayNum++; ${set}`); const o = J(ev, `(() => { const w = bizWays('${kind}')[${w}], m = money, line = bizSettle('${kind}', ${w}), t = biz.${kind}.trouble; return { line, name: w.name, cost: w.cost || 0, spent: m - money, t: t && t.k, keep: 'keep' in biz.${kind} }; })()`);
      assert.ok(o.line.length > 8, `${k}: ${o.name}`); for (const s of [text, o.line, o.name]) assert.doesNotMatch(s, /—|undefined|NaN|\[object/); assert.equal(o.keep, false); assert.ok(o.spent === o.cost || o.spent < 0, `${k}: ${o.name} ${o.spent}`); if (o.t) assert.ok(/yourself|Say no/.test(o.name)); }
  }
  ev("biz.cafe.trouble = { k: 'machine', day: dayNum }; money = 10"); assert.equal(ev("bizSettle('cafe', 0)"), '', 'can\'t pay'); assert.equal(ev('money'), 10); assert.ok(ev('!!biz.cafe.trouble'));
});

test('what you call it goes over the door, at most fourteen letters, and only once you have paid', () => {
  const ev = scene(); ev('buyBiz(cafe)'); assert.equal(ev('signWord(cafe)'), 'CAFE'); const m = ev('money');
  assert.equal(ev(`bizRename('cafe', '<b>the wet dog</b> and more')`), true); assert.equal(ev('money'), m - 450); const s = ev('signWord(cafe)'); assert.match(s, /^[A-Z0-9 '&!.-]{1,14}$/);
  assert.equal(ev("bizRename('cafe', '   ')"), false); assert.equal(ev("signWord(doors.find(d => d.sh.word === 'CAFE' && d.sh !== cafe).sh)"), 'CAFE'); assert.equal(ev('cafe.word'), 'CAFE', 'it is still a cafe to everything else');
  ev("money = 0; biz.cafe.till = 100"); const got = ev("sellBiz('cafe')"); assert.equal(got, 5500); assert.equal(ev('money'), got); assert.equal(ev('signWord(cafe)'), 'CAFE'); assert.equal(ev("bizOf(cafe)"), '');
});

test('it is all in the save, and a save that has been messed with gives you nothing it should not', () => {
  const ev = scene(); assert.equal(ev('bizSave()'), undefined);
  ev("buyBiz(cafe); buyBiz(garage); bizHire('cafe', bizApplicants('cafe')[0].name); bizRename('cafe', 'Wet Dog'); bizImprove('garage', 'booth'); pass(4); biz.garage.trouble = { k: 'jammed', day: 103 }");
  const s = ev('JSON.stringify(bizSave())'); ev(`bizLoad(JSON.parse(${JSON.stringify(s)}))`); assert.deepEqual(J(ev, 'bizSave()'), JSON.parse(s)); assert.equal(ev('signWord(cafe)'), 'WET DOG');
  ev(`bizLoad({ cafe: { x: 'a', y: 2 }, garage: { x: biz.garage.x, y: biz.garage.y, till: 1e99, days: 99, rep: NaN, price: 7, day: 1e9, staff: [{ name: '<img>', id: 'quick' }, { name: 'Ines', id: 'constructor' }], better: ['booth', 'gold'], trouble: { k: 'constructor', day: 1 }, name: { toString: 1 }, book: [null, { day: 1 }] }, bank: {} })`);
  assert.equal(ev('biz.cafe'), null); const g = J(ev, 'biz.garage'); assert.ok(g.till <= 1e5); assert.deepEqual([g.days, g.rep, g.price, g.staff, g.better, g.trouble, g.name, g.book], [0, 50, 1, [], ['booth'], null, '', []]); ev('pass(3)');
  for (const bad of ['null', '5', '[]', '"x"']) { ev(`bizLoad(${bad})`); assert.equal(ev('bizSave()'), undefined); }
});
