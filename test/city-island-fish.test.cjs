'use strict';
// The islands' own fish (city/island-fish.js): how often their own fish bite, the rare ones only at
// their moment, the tenant and what it leaves you with, the catch log and what's kept of it. Run headless in a vm.
// (Whose water is whose needs the islands where they are: that's in the browser test.)
const test = require('node:test');
const assert = require('node:assert');
const { loadCity } = require('./helpers/load-city.cjs');
const j = (ev, expr) => JSON.parse(ev(`JSON.stringify(${expr})`));
const rolls = (ev, isle, water = 'sea', n = 6000) => j(ev, `(() => { const r = {}; for (let k = 0; k < ${n}; k++) { const c = rollCatch('${water}', 'rod', Math.random, '${isle}'); r[c.id] = (r[c.id] || 0) + 1; } return r; })()`);
// each island's moment, and one that isn't
const NOW = { fern: 'rain = .8', cabin: 'tod = 23', rock: 'storm = .8', sand: 'tod = 12', wood: 'fishLog.knocked = true', light: 'tod = 23' };
const calm = "tod = 9; rain = 0; storm = 0; weather = 'clear'; fishLog.knocked = false";

test('every island has three of its own, all real items, with a price, a weight and a place in the log', () => {
  const { ev } = loadCity();
  const F = j(ev, 'ISLAND_FISH'), all = Object.values(F).flatMap(f => [...f.own, f.rare]);
  assert.deepStrictEqual(Object.keys(F).sort(), [...j(ev, 'WILD_ISLANDS.map(o => o.id)'), 'light'].sort());
  assert.strictEqual(new Set(all).size, 18);
  for (const id of all) assert.ok(ev(`ITEMS.${id}.kind === 'fish' && ITEMS.${id}.price > 0 && ITEMS.${id}.kg[1] > ITEMS.${id}.kg[0] && CATCH_IDS.has('${id}')`), id);
  assert.ok(ev("Object.values(WATERS).every(w => w.fish.every(([id]) => CATCH_IDS.has(id)))"), 'the rest of the fish are in the log too');
  assert.strictEqual(ev('CATCH_PAGES.flatMap(p => p.ids).length'), ev('CATCH_IDS.size'), 'each once');
});

test('about half of what bites is the island\'s own; the rare one about 1 in 30, and never but at its moment', () => {
  for (const isle of Object.keys(NOW)) {
    const { ev } = loadCity(), F = j(ev, `ISLAND_FISH.${isle}`);
    const share = r => [...F.own, F.rare].reduce((t, id) => t + (r[id] || 0), 0) / Object.entries(r).filter(([id]) => ev(`ITEMS.${id}.kind === 'fish'`)).reduce((t, [, n]) => t + n, 0);
    ev(calm); const off = rolls(ev, isle);
    assert.ok(!off[F.rare], `${isle}: ${F.rare} at the wrong moment`);
    assert.ok(share(off) > .42 && share(off) < .58, `${isle}: ${share(off)}`);
    ev(calm + ';' + NOW[isle]); const on = rolls(ev, isle);
    assert.ok(on[F.rare] > 80 && on[F.rare] < 260, `${isle}: ${on[F.rare]} rare in 6000`);
  }
  const { ev } = loadCity(); ev(calm);
  assert.ok(!rolls(ev, 'fern').salmon && rolls(ev, 'fern', 'falls').salmon > 1000, 'the salmon are up at the falls');
  assert.ok(!Object.keys(j(ev, "(() => { const r = {}; for (let k = 0; k < 3000; k++) r[rollCatch('sea', 'rod').id] = 1; return r; })()")).some(id => ev(`Object.values(ISLAND_FISH).some(F => F.own.includes('${id}') || F.rare === '${id}')`)), 'none of them off the city');
});

test('the tenant: it wakes the wrongness, and selling it doesn\'t take any back; nobody cooks it and the sushi bar won\'t have it', () => {
  const { ev } = loadCity();
  ev("wrongReset(); clearInventory(); fishing = { catch: { id: 'tenant', kg: 4 } }; landCatch(fishing)");
  const level = ev('wrong.level');
  assert.ok(ev('wrong.woke') && level > 0);
  assert.strictEqual(ev('inv[0].id'), 'tenant');
  assert.strictEqual(ev("sushiPrice(inv[0]) || (isIngredient(inv[0]) ? 1 : 0) || (fits(inv[0], 'fish') ? 1 : 0)"), 0);
  const was = ev('money');
  assert.strictEqual(ev("sellSlot(0, 'catch')[0]"), true);
  assert.strictEqual(ev('money') - was, 90);
  assert.strictEqual(ev('wrong.level'), level);
  assert.ok(ev("isIngredient({ id: 'lobster' }) && sushiPrice({ id: 'lobster', kg: 2 }) > catchPrice({ id: 'lobster', kg: 2 })"));
});

test('the catch log: how many and the biggest, bag full or not; kept in a save, an old save has its best in it, and rubbish is dropped', () => {
  const { ev } = loadCity();
  ev("fishLog.seen = {}; clearInventory(); for (const kg of [1, 3, 2]) landCatch({ catch: { id: 'wrasse', kg } }); while (inv.length < INV_SIZE) carryItem({ id: 'rod', uses: 0 }); landCatch({ catch: { id: 'cod', kg: 5 } }); landCatch({ catch: { id: 'oldboot' } })");
  assert.deepStrictEqual(j(ev, 'fishLog.seen'), { wrasse: { n: 3, kg: 3 }, cod: { n: 1, kg: 5 } });
  assert.strictEqual(ev('catchCount()'), 2);
  ev('fishLog.knocked = true; var kept = JSON.parse(JSON.stringify(fishLog)); loadFishLog({}); ');
  assert.strictEqual(ev('fishLog.knocked'), false);
  ev('loadFishLog(kept)');
  assert.deepStrictEqual(j(ev, '[fishLog.seen, fishLog.knocked]'), [{ wrasse: { n: 3, kg: 3 }, cod: { n: 1, kg: 5 } }, true]);
  ev("fishLog.best = { id: 'tuna', kg: 30 }; loadFishLog({ caught: 9, best: fishLog.best })");
  assert.deepStrictEqual(j(ev, 'fishLog.seen'), { tuna: { n: 1, kg: 30 } });
  ev("fishLog.best = null; loadFishLog({ seen: { nope: { n: 1, kg: 1 }, cod: { n: 'x', kg: 2 }, crab: null, squid: { n: 2, kg: .4 } } })");
  assert.deepStrictEqual(j(ev, 'fishLog.seen'), { squid: { n: 2, kg: .4 } });
});
