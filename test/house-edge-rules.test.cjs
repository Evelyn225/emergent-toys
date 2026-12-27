'use strict';
const assert = require('node:assert');
const { test } = require('node:test');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../house-edge.js'), 'utf8'), context);
const H = vm.runInContext('HouseEdge', context);
const KIND = Object.fromEntries(H.KINDS.map((k, i) => [k.name, i]));

function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const run = (g, seconds) => { for (let i = 0; i < seconds * 90; i++) g.step(1 / 90); };
// A quiet table with only what the test puts on it.
function table(spots) {
  const g = H.create({ random: rng(3) });
  g.startWave(); g.queue = [{ at: 1e9, type: 'die', x: 0 }];
  return [g, spots.map(([x, z, type = 'die']) => { const e = g.spawn(type, x, z); e.speed = 0; e.hp = type === 'die' ? 1 : e.hp; return e; })];
}
const toss = (g, kind, finish, to) => { g.hand[0] = g.make(KIND[kind], finish); assert.ok(g.throwCard(0, [0, 4, 7], to, 22)); run(g, 1.2); };
const dead = list => list.filter(e => e.dead).length;

test('a pack is five cards and the last is always shiny', () => {
  const g = H.create({ random: rng(1) }), seen = new Set();
  for (let i = 0; i < 200; i++) {
    const p = g.openPack();
    assert.strictEqual(p.length, 5); assert.ok(p[4].finish > 0);
    p.forEach(c => seen.add(c.finish));
  }
  assert.strictEqual(seen.size, H.FINISHES.length);
});

test('every kind of card kills what it is thrown at, or freezes it', () => {
  for (const kind of Object.keys(KIND)) {
    const [g, [e]] = table([[0, -5]]);
    toss(g, kind, 0, [0, 0, -5]);
    if (kind === 'WELL') run(g, 1.5);
    assert.ok(e.dead, kind);
  }
});

test('kinds differ: slice cuts three, blast and spark reach the ones around, split goes wide', () => {
  const line = [[0, -4], [0, -5.4], [0, -6.8], [0, -8.2], [0, -9.6]];
  let [g, all] = table(line); toss(g, 'SLICE', 0, [0, 0, -9]);
  assert.ok(dead(all) >= 3);
  const ring = [[0, -5], [1.5, -5], [-1.5, -5], [0, -6.6]];
  for (const kind of ['BLAST', 'SPARK']) { [g, all] = table(ring); toss(g, kind, 0, [0, 0, -5]); assert.strictEqual(dead(all), 4, kind); }
  [g, all] = table([[0, -7], [2, -7], [-2, -7]]); toss(g, 'SPLIT', 0, [0, 0, -7]);
  assert.ok(dead(all) >= 2);
});

test('finishes change the card: holo throws three, gold pays double', () => {
  let [g] = table([[0, -5]]);
  g.hand[0] = g.make(KIND.SLICE, 2); g.throwCard(0, [0, 4, 7], [0, 0, -5], 22);
  assert.strictEqual(g.cards.length, 3);
  const earned = [0, 3].map(f => { const [t] = table([[0, -5, 'chip']]); toss(t, 'SLICE', f, [0, 0, -5]); run(t, 4); return t.chips; });
  assert.deepStrictEqual(earned, [4, 8]);
});

test('a killed die lands flat and pays the number on top', () => {
  for (let i = 0; i < 12; i++) {
    const [g, [e]] = table([[i % 3 - 1, -6 - i % 4]]);
    g.hand[0] = g.make(KIND.SLICE); g.throwCard(0, [0, 4, 7], [e.p[0], 0, e.p[2]], 22);
    let paid = null, up = 0;
    for (let k = 0; k < 90 * 6 && !paid; k++) { g.step(1 / 90); paid = g.events.splice(0).find(x => x.what === 'pay') || null; if (paid && !paid.off) { up = H.faceUp(e.q); } }
    assert.ok(paid);
    if (!paid.off) { assert.strictEqual(paid.n, up); assert.ok(Math.max(...H.FACES.map(f => H.turn(e.q, f)[1])) > 0.9, 'flat, not balanced on an edge'); }
  }
});

test('hands never run dry, even with three cards', () => {
  const g = H.create({ random: rng(5) }); g.startWave(); g.queue = [{ at: 1e9, type: 'die', x: 0 }];
  for (let n = 0; n < 40; n++) { for (let i = 0; i < 3; i++) if (g.hand[i]) g.throwCard(i, [0, 4, 7], [0, 0, -9], 22); run(g, 0.3); }
  run(g, 4);
  assert.ok(g.hand.every(Boolean));
});

test('letting them through loses, clearing them goes on to a dearer pack', () => {
  const g = H.create({ random: rng(2) }); g.startWave(); run(g, 60);
  assert.ok(g.over && g.hearts === 0);
  const w = H.create({ random: rng(2) }); w.startWave(); w.queue = []; run(w, 0.1);
  assert.ok(!w.fighting && !w.over);
  assert.strictEqual(w.buy(), null, 'no chips');
  w.chips = 25; assert.strictEqual(w.buy().length, 5); assert.strictEqual(w.chips, 5);
  w.startWave(); assert.ok(w.price() > 20);
});
