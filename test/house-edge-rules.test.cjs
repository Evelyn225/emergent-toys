'use strict';
const assert = require('node:assert');
const { test } = require('node:test');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../house-edge.js'), 'utf8'), context);
const H = vm.runInContext('HouseEdge', context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../house-edge-push.js'), 'utf8'), context);
const Push = vm.runInContext('Push', context);
const KIND = Object.fromEntries(H.KINDS.map((k, i) => [k.name, i]));

function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const plain = v => JSON.parse(JSON.stringify(v));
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
    assert.ok(p.every(c => c.finish <= 1), 'starting packs stop at foil');
    p.forEach(c => seen.add(c.finish));
  }
  assert.strictEqual(seen.size, 2); g.wave = 1;
  for (let i = 0; i < 200; i++) g.openPack().forEach(c => seen.add(c.finish));
  assert.strictEqual(seen.size, H.FINISHES.length);
});

test('every kind of card kills what it is thrown at, or freezes it', () => {
  for (const kind of Object.keys(KIND)) {
    const [g, [e]] = table([[0, -5]]);
    toss(g, kind, 0, [0, 0, -5]);
    if (['WELL', 'MIRROR', 'FUSE', 'PICKUP', 'SNOWBALL'].includes(kind)) run(g, 1.5);
    assert.ok(kind === 'MIDAS' ? e.gilt === 3 : kind === 'CLOCK' ? g.clock > g.time : e.dead, kind);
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
  assert.deepStrictEqual(earned, [H.MONEY.chip, H.MONEY.chip * 2]);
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

test('killed dice and chips can fall off the back and pay exactly once, even at wave end', () => {
  for (const type of ['die', 'chip']) for (const last of [false, true]) {
    const z = H.FAR, [g, [e]] = table([[0, z, type]]);
    if (last) g.queue = [];
    g.hand[0] = g.make(KIND.SLICE);
    assert.ok(g.throwCard(0, [0, 4, 7], [0, 0, z], 22));
    let fell = false; const payments = [];
    for (let i = 0; i < 450; i++) {
      g.step(1 / 90);
      if (e.p[2] < H.BACK_EDGE && e.p[1] < -3) fell = true;
      payments.push(...g.events.splice(0).filter(event => event.what === 'pay'));
    }
    assert.ok(e.dead && fell, type + ' should fall below the rear edge rather than land on invisible felt');
    assert.ok(!g.enemies.includes(e));
    assert.strictEqual(payments.length, 1);
    assert.strictEqual(payments[0].n, H.MONEY.off);
    assert.strictEqual(payments[0].off, true);
    if (last) assert.ok(!g.fighting, 'the last falling body still clears the wave');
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

test('the second eight: each does its own thing', () => {
  const ring = [[0, -5], [1.5, -5], [-1.5, -5], [0, -6.6]];
  let [g, all] = table(ring); g.hand[0] = g.make(KIND.FUSE); g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); run(g, 0.9); assert.strictEqual(dead(all), 0, 'still walking'); run(g, 1); assert.ok(dead(all) >= 3, 'fuse');
  [g, all] = table(ring); toss(g, 'METEOR', 0, [0, 0, -5]); run(g, 0.6); assert.strictEqual(dead(all), 4, 'meteor');
  [g, all] = table([[0, -5], [1.4, -5], [2.8, -5], [4.2, -5]]); toss(g, 'PLAGUE', 0, [0, 0, -5]); run(g, 3); assert.strictEqual(dead(all), 4, 'plague gets to the one at the end');
  [g, all] = table([[0, -5], [2, -7], [-2, -7], [1, -9], [-1, -10], [3, -11]]); toss(g, 'RICOCHET', 0, [0, 0, -5]); run(g, 2); assert.ok(dead(all) >= 2, 'ricochet');
  [g, all] = table([[0, -5], [3, -5], [-3, -8]]); toss(g, 'GUST', 0, [0, 0, -5]); assert.ok(all[1].p[2] < -6.5 && all[2].p[2] < -9.5, 'gust');
});

test('a wall holds them back, and then it does not', () => {
  const [g, all] = table([[0.3, -9], [-0.6, -9]]); all.forEach(e => { e.speed = 2; });
  g.hand[0] = g.make(KIND.WALL); g.throwCard(0, [0, 4, 7], [0, 0, -3], 22); run(g, 1); assert.strictEqual(g.walls.length, 1);
  run(g, 4); assert.ok(all.every(e => e.p[2] < g.walls[0].p[2]), 'held');
  run(g, 3); assert.ok(!g.walls.length && all.some(e => e.p[2] > -2.5), 'let go');
});

test('loaded dice really land on six', () => {
  for (let i = 0; i < 20; i++) {
    const [g, [e]] = table([[i % 5 - 2, -4 - i % 6]]);
    g.hand[0] = g.make(KIND.LOADED); g.throwCard(0, [0, 4, 7], [e.p[0], 0, e.p[2]], 18 + i % 7);
    let paid = null; for (let k = 0; k < 540 && !paid; k++) { g.step(1 / 90); paid = g.events.splice(0).find(x => x.what === 'pay') || null; }
    assert.strictEqual(paid.n, 6, 'throw ' + i); if (!paid.off) assert.strictEqual(H.faceUp(e.q), 6);
  }
});

test('mirror does what you threw last', () => {
  const [g, all] = table([[0, -5], [1.5, -5], [-1.5, -5], [0, -6.6]]);
  g.hand[0] = g.make(KIND.BLAST); g.throwCard(0, [0, 4, 7], [0, 0, -18], 30); run(g, 1.5);
  toss(g, 'MIRROR', 0, [0, 0, -5]);
  assert.strictEqual(dead(all), 4);
});

test('the binder counts what you find, and does not believe its storage', () => {
  const b = H.book(null); assert.strictEqual(H.found(b), 0);
  const g = H.create({ random: rng(4) }), a = g.make(2, 1), c = g.make(2, 1);
  assert.deepStrictEqual([...H.collect(b, [a, c])], [a], 'the second of a pair is not new');
  assert.strictEqual(H.found(H.book(JSON.stringify(b))), 1);
  for (const bad of ['', '{', '[]', '7', 'null', '{"got":7}', '{"got":[-1,1.5,"9",null,{"a":1}],"best":"x"}', '{"got":{"length":99}}']) {
    const r = H.book(bad); assert.strictEqual(r.got.length, H.POCKETS()); assert.strictEqual(H.found(r), 0, bad); assert.strictEqual(r.best, 0);
  }
  assert.strictEqual(H.book('{"got":[1e15]}').got[0], 9999);
});

// ---------- charms and the store
const shopping = (chips = 9999) => { const g = H.create({ random: rng(7) }); g.openPack(); g.startWave(); g.queue = []; run(g, 0.1); g.stock(); g.chips = chips; return g; };
const withCharm = (id, spots) => { const [g, all] = table(spots); g.charms.push(id); return [g, all]; };

test('charms do what they say', () => {
  let g = H.create({ random: rng(1) }); g.charms.push('POCKET'); g.startWave(); assert.strictEqual(g.hand.length, 4);
  let all;
  // Dice that land on one or six: turn a body so the wanted face is up and let it settle.
  const settle = (id, face) => { const [t] = table([]); if (id) t.charms.push(id); const e = t.spawn('die', 0, -5); e.speed = 0; e.dead = true; e.v = [0, 0, 0]; e.w = [0, 0, 0]; e.p[1] = 0.45; e.q = face === 6 ? [1, 0, 0, 0] : [0, 0, 0, 1]; run(t, 1); return t.chips; };
  assert.deepStrictEqual([settle('', 1), settle('SNAKE', 1), settle('', 6), settle('ROLLER', 6)], [1, 10, 6, 12]);
  const waits = ['', 'HANDS'].map(id => { const [t] = table([]); if (id) t.charms.push(id); t.throwCard(0, [0, 4, 7], [0, 0, -9], 22); return t.wait[0] - t.time; }); assert.ok(waits[1] < waits[0] / 1.9);
  for (const id of ['SHARP', 'FEATHER']) { [g, all] = withCharm(id, [[0, -5, 'big']]); all[0].hp = 9; g.hand[0] = g.make(KIND.LOADED); g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); run(g, 1); assert.strictEqual(all[0].hp, 7, id); }
  g = H.create({ random: rng(1) }); g.charms.push('FEATHER'); for (let i = 0; i < 12; i++) g.deck.push(g.make(0)); g.startWave(); g.queue = [{ at: 1e9, type: 'die', x: 0 }]; const big = g.spawn('big', 0, -5); big.speed = 0; big.hp = 9; toss(g, 'LOADED', 0, [0, 0, -5]); assert.strictEqual(big.hp, 8, 'too many cards for a feather');
  for (const [id, want] of [['', 1], ['WIDE', 2]]) { [g, all] = table([[0, -5], [2.6, -5]]); if (id) g.charms.push(id); toss(g, 'BLAST', 0, [0, 0, -5]); assert.strictEqual(dead(all), want, 'wide ' + id); }
  [g, all] = withCharm('CAT', [[0, -5], [1.8, -5]]); g.kills = 12; toss(g, 'SLICE', 0, [0, 0, -5]); assert.strictEqual(dead(all), 2, 'cat');
  [g, all] = withCharm('COLD', [[0, -5], [1.4, -5]]); all[0].ice = 5; toss(g, 'SLICE', 0, [0, 0, -5]); assert.strictEqual(dead(all), 2, 'cold');
  [g, all] = withCharm('RUBBER', [[0, -5], [2, -8]]); toss(g, 'WALL', 0, [0, 0, -5]); assert.strictEqual(dead(all), 2, 'rubber');
  const far = ['', 'WEIGHT'].map(id => { const [t, [e]] = table([[0, -9]]); if (id) t.charms.push(id); e.speed = 1; run(t, 2); return e.p[2] + 9; }); assert.ok(far[1] < far[0] * 0.86);
  [g, all] = withCharm('INSURE', [[0, 3], [2, 3]]); all.forEach(e => { e.speed = 2; }); run(g, 1); assert.strictEqual(g.hearts, H.HEARTS - 1, 'only the first is free');
  [g] = withCharm('LEECH', [[0, -5]]); g.hearts = 2; g.kills = 39; toss(g, 'SLICE', 0, [0, 0, -5]); assert.strictEqual(g.hearts, 3);
  [g] = withCharm('STREAK', [[0, -5, 'big']]); g.row = 9; g.rowAt = g.time; g.enemies[0].hp = 1; g.hand[0] = g.make(KIND.LOADED); g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); run(g, 0.9); assert.strictEqual(g.chips, 8);
  const shine = ['', 'PENNY'].map(id => { const t = H.create({ random: rng(9) }); if (id) t.charms.push(id); let n = 0; for (let i = 0; i < 400; i++) n += t.openPack().slice(0, 4).filter(c => c.finish).length; return n; }); assert.ok(shine[1] > shine[0] * 1.7);
  g = shopping(100); g.charms.push('PIGGY', 'LONER'); g.openPack(); g.startWave(); assert.ok(!g.alone, 'a pack was opened'); g.queue = []; run(g, 0.1); assert.strictEqual(g.chips, 120); g.startWave(); assert.ok(!g.alone, 'until the store has been'); g.queue = []; run(g, 0.1); g.startWave(); assert.ok(g.alone);
  [g] = withCharm('SHOE', []); const thrown = []; for (let i = 0; i < 6; i++) { g.hand[0] = g.make(0); g.cards = []; g.throwCard(0, [0, 4, 7], [0, 0, -9], 22); thrown.push(g.cards.length); } assert.deepStrictEqual(thrown, [1, 1, 3, 1, 1, 3]);
  [g] = withCharm('HOARD', []); for (let i = 0; i < 15; i++) g.deck.push(g.make(0)); let extra = 0; for (let i = 0; i < 90; i++) { g.hand[0] = g.make(0); g.cards = []; g.throwCard(0, [0, 4, 7], [0, 0, -9], 22); extra += g.cards.length - 1; } assert.ok(extra > 15 && extra < 45);
  const out = ['', 'DOMINO'].map(id => { const [t, [a]] = table([[0, -6, 'big']]); if (id) t.charms.push(id); a.hp = 9; const b = t.spawn('die', 0, -4); b.dead = true; b.v = [0, 2, -9]; run(t, 0.6); return 9 - a.hp; }); assert.ok(out[1] > out[0]);
});

test('the store sells what it shows, once, for what it says', () => {
  const g = shopping();
  assert.deepStrictEqual(plain(g.shelf.map(s => s.what)), ['charm', 'charm', 'pack', 'pack', 'card', 'heart']);
  const charm = g.shelf[0], price = g.cost(charm); g.take(charm);
  assert.strictEqual(g.chips, 9999 - price); assert.ok(g.own(charm.id));
  assert.strictEqual(g.take(charm), null, 'sold'); assert.strictEqual(g.take({ what: 'charm', id: 'SHARP' }), null, 'not on the shelf');
  assert.strictEqual(g.take(g.shelf[5]), null, 'hearts are full'); g.hearts = 2; g.take(g.shelf[5]); assert.strictEqual(g.hearts, 3);
  const n = g.deck.length; g.take(g.shelf[4]); assert.strictEqual(g.deck.length, n + 1); g.take(g.shelf[3]); assert.strictEqual(g.take(g.shelf[3]), null, 'packs sell once'); assert.strictEqual(g.deck.length, n + 6);
  for (let i = 0; i < 12 && g.charms.length < g.slots; i++) { g.reroll(); g.shelf.slice(0, 3).forEach(s => g.take(s)); }
  assert.strictEqual(g.charms.length, 5); assert.strictEqual(new Set(g.charms).size, 5, 'no two the same');
  g.reroll(); assert.strictEqual(g.take(g.shelf[0]), null, 'no room'); const before = g.chips; assert.ok(g.sell(g.charms[0])); assert.ok(g.chips > before); assert.ok(g.take(g.shelf[0]));
  const poor = shopping(0); assert.ok(poor.shelf.every(s => poor.take(s) === null) && !poor.reroll());
});

test('every wave ends with a pick of three, and the store opens every third', () => {
  const g = H.create({ random: rng(7) }); g.openPack();
  for (let w = 1; w <= 7; w++) {
    g.startWave(); g.queue = []; g.enemies = []; run(g, 0.1); assert.ok(g.picking() && g.shelf.length === 3 && g.shelf.every(s => g.cost(s) === 0)); assert.ok(g.shelf.some(s => s.card && s.card.finish), 'one is shiny'); assert.ok(!g.reroll());
    const h = H.create({ random: rng(1) }); assert.ok(h.load(g.save())); assert.strictEqual(h.save(), g.save());
    assert.strictEqual(g.storeIn(), [2, 1, 0][(w - 1) % 3]); const had = [g.deck.length, g.charms.length, g.chips, g.hearts].reduce((a, b) => a + b), other = g.shelf[1];
    if (w === 5) assert.ok(g.pass()); else { assert.ok(g.take(g.shelf[w % 3])); assert.ok([g.deck.length, g.charms.length, g.chips, g.hearts].reduce((a, b) => a + b) > had); } assert.strictEqual(g.take(other), null, 'only one'); assert.ok(!g.pass());
    assert.deepStrictEqual(plain(g.shelf.map(s => s.what)), w % 3 ? [] : ['charm', 'charm', 'pack', 'pack', 'card', 'heart']);
  }
});

test('cards can be polished up to prism, and cut down to five', () => {
  const g = shopping(1e6), c = g.deck[0];
  const steps = []; while (g.polish(c)) steps.push(c.finish);
  assert.deepStrictEqual(steps, [1, 2, 3, 4]);
  while (g.cut(g.deck[g.deck.length - 1]));
  assert.strictEqual(g.deck.length, H.MIN_DECK); assert.ok(!g.cut({}));
  g.startWave(); assert.ok(!g.polish(g.deck[1]) && !g.sell('CAT'), 'not in the middle of a fight');
});

// ---------- upgrades that last, and saving
test('upgrades change how a run starts, and need the one before them', () => {
  const all = H.PERKS.map(p => p.id), b = H.book(null); b.tickets = 1e5;
  assert.ok(!H.upgrade(b, 'QUICK') && !H.upgrade(b, 'nope')); for (const id of all) assert.ok(H.upgrade(b, id), id); assert.ok(!H.upgrade(b, 'BLAST'), 'only once');
  assert.strictEqual(1e5 - b.tickets, H.PERKS.reduce((n, p) => n + p.cost, 0));
  assert.deepStrictEqual(plain(H.book(JSON.stringify({ perks: ['QUICK', 'MONEY', 'SIXTH', 7, null] })).perks), ['MONEY'], 'no skipping ahead by editing storage');
  const g = H.create({ random: rng(2), perks: all, favourite: { kind: KIND.WELL, finish: 4 } });
  assert.deepStrictEqual(plain(g.deck.map(c => [c.kind, c.finish])), [[0, 1], [0, 1], [0, 1], [KIND.WELL, 4]]);
  assert.deepStrictEqual([g.hearts, g.chips, g.slots, g.packs, g.gift.length], [6, 20, 6, 2, 3]);
  assert.ok(!g.choose('nope') && g.choose(g.gift[1]) && !g.choose(g.charms[0])); assert.strictEqual(g.charms.length, 1);
  for (let i = 0; i < 40; i++) { const p = g.openPack(); assert.ok(p.every(c => c.finish <= 1) && p[3].finish === 1 && p[4].finish === 1); }
  g.wave = 1; assert.ok(g.openPack()[4].finish >= 2); g.wave = 0;
  g.startWave(); g.queue = [{ at: 1e9, type: 'die', x: 0 }]; g.hearts = 1; const back = g.spawn('die', 0, -2); g.spawn('die', 1, 3.09); run(g, 0.4); assert.ok(!g.over && g.hearts === 1 && back.p[2] < -4, 'second wind'); g.spawn('die', 1, 3.09); run(g, 0.2); assert.ok(g.over, 'but only once');
});

test('tickets: more for lasting longer, and spares are traded without losing the last one', () => {
  const worth = (wave, over) => { const g = H.create({ random: rng(1) }); g.wave = wave; g.over = over; return g.tickets(); }, rich = H.create({ random: rng(1) }); rich.wave = 3; const n = rich.tickets(); rich.chips = 350; assert.strictEqual(rich.tickets(), n + 3); rich.chips = 1e5; assert.strictEqual(rich.tickets(), n + 10);
  assert.ok(worth(1, true) >= 1 && worth(9, true) > worth(5, true) && worth(15, false) > worth(15, true) + 9);
  const b = H.book(null); b.got[0] = 4; b.got[4] = 2; b.got[7] = 1; assert.strictEqual(H.spares(b), 3 + H.SPARE[4]); assert.strictEqual(H.trade(b), 3 + H.SPARE[4]);
  assert.deepStrictEqual([b.got[0], b.got[4], b.got[7], b.tickets, H.spares(b)], [1, 1, 1, 3 + H.SPARE[4], 0]);
});

test('a run comes back as it was, and a broken save is no run at all', () => {
  const g = shopping(300); g.take(g.shelf[0]); g.polish(g.deck[2]); const text = g.save(), h = H.create({ random: rng(8) });
  assert.ok(h.load(text)); assert.strictEqual(h.save(), text); assert.strictEqual(h.deck.length, 8); h.startWave(); assert.strictEqual(h.wave, 2); assert.ok(h.hand.every(Boolean));
  const d = JSON.parse(text);
  for (const bad of ['', 'null', '[]', '{}', ...[{ wave: 0 }, { wave: 1.5 }, { hearts: 99 }, { chips: -1 }, { chips: '9' }, { deck: [] }, { deck: [[99, 0]] }, { deck: [[0, 9]] }, { deck: 'x' }, { charms: ['<img>'] }, { charms: ['CAT', 'CAT'] }, { shelf: [{ what: 'x' }] }, { shelf: [null] }, { shelf: [{ what: 'card' }] }, { shelf: [{ what: 'chips', n: 50 }] }, { shelf: [{ what: 'chips', n: 1e9, free: true }] }, { shelf: [{ what: 'pack', free: true }] }].map(x => JSON.stringify({ ...d, ...x }))]) assert.ok(!H.create({ random: rng(1) }).load(bad), bad.slice(0, 60));
});

// ---------- cards that set each other up
test('every pair does more together than apart, and is called out once', () => {
  const called = g => plain(g.events.filter(e => e.what === 'combo').map(e => e.id)), line = (n, gap = 1.7) => Array.from({ length: n }, (_, i) => [0, -5 - i * gap]);
  const ice = all => all.forEach(e => { e.ice = 9; }), sick = e => { e.sick = { t: 9, left: 3, dmg: 1, gold: false }; };
  let g, all, plainly;
  const both = (spots, kind, set, to = [0, 0, -5]) => [false, true].map(on => { [g, all] = table(spots); if (on) set(g, all); toss(g, kind, 0, to); return dead(all); });
  plainly = both([[0, -5], [1.6, -5], [-1.6, -5]], 'ANVIL', (g, all) => { all[0].ice = 9; }); assert.ok(plainly[1] > plainly[0], 'shatter ' + plainly); assert.deepStrictEqual(called(g), ['SHATTER']);
  plainly = both([0, 1, 2, 3, 4, 5, 6, 7].map(i => [(i % 4 - 1.5) * 1.6, -5 - (i >> 2) * 1.6]), 'SPARK', (g, all) => ice(all), [-2.4, 0, -5]); assert.ok(plainly[1] === 8 && plainly[0] < 8, 'conduct ' + plainly); assert.ok(called(g).includes('CONDUCT'));
  plainly = [false, true].map(on => { [g, all] = table(line(5).map(p => [...p, 'big'])); all.forEach(e => { e.hp = 99; e.p[1] = 0.45; }); if (on) ice(all.slice(0, 2)); toss(g, 'SLICE', 0, [0, 0, -14]); return all.filter(e => e.hp < 99).length; }); assert.ok(plainly[1] > plainly[0], 'skate ' + plainly); assert.deepStrictEqual(called(g), ['SKATE']);
  [g, all] = table([[0, -5, 'big'], [0, -7.5, 'big']]); sick(all[0]); toss(g, 'SLICE', 0, [0, 0, -7.5]); assert.ok(called(g).includes('CARRY'));
  [g, all] = table([[0, -5, 'big'], [1.5, -5, 'big'], [-1.5, -5, 'big']]); all.forEach(e => { e.hp = 20; }); sick(all[1]); g.hand[0] = g.make(KIND.BLAST); g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); run(g, 0.62); assert.ok(all.every(e => e.sick), 'outbreak'); assert.deepStrictEqual(called(g), ['OUTBREAK']);
  [g, all] = table([[0, -8, 'big'], [2.6, -8, 'big']]); all.forEach(e => { e.hp = 99; }); g.hand[0] = g.make(KIND.WELL); g.throwCard(0, [0, 4, 7], [0, 0, -8], 22); run(g, 0.7); assert.strictEqual(g.wells.length, 1); toss(g, 'BLAST', 0, [0, 0, -8]); assert.deepStrictEqual(called(g), ['IMPLODE']); assert.ok(!g.wells.length);
  [g, all] = table([[1.2, -7], [-1.2, -7]]); toss(g, 'WALL', 0, [0, 0, -5]); toss(g, 'ANVIL', 0, [0, 0, -5]); assert.strictEqual(dead(all), 2, 'timber'); assert.ok(called(g).includes('TOPPLE')); run(g, 1); assert.ok(!g.walls.length);
  [g, all] = table([[0, 0.9, 'die'], [0.8, 1.2, 'die']]); all.forEach(e => { e.hp = 99; }); g.traps.push({ p: [0, 0, -1.5], r: 1.4, left: 4, dmg: 2, gold: false, finish: 0, size: 1, t: 1, snap: 0 }); toss(g, 'GUST', 0, [0, 0, 0.9]); assert.ok(called(g).includes('SWEEP')); assert.strictEqual(g.traps[0].left, 4);
  [g, all] = table([[0, -5, 'big'], [1.5, -5]]); all[0].hp = 99; g.hand[0] = g.make(KIND.FUSE); g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); run(g, 0.6); assert.strictEqual(g.fuses.length, 1); g.hand[1] = g.make(KIND.SPARK); g.throwCard(1, [0, 4, 7], [0, 0, -5], 26); run(g, 0.6); assert.ok(called(g).includes('SETOFF')); assert.ok(!g.fuses.length);
  // The hand lights up for a pair only while it can still be set off.
  const lights = (kind, set, spots = [[0, -5, 'big'], [1.5, -5, 'big']]) => { [g, all] = table(spots); const off = g.primed(KIND[kind]); set(); const on = g.primed(KIND[kind]); return [off && off.id, on && on.id]; };
  assert.deepStrictEqual(lights('ANVIL', () => ice(all)), [null, 'SHATTER']); assert.deepStrictEqual(lights('SPARK', () => ice(all)), [null, 'CONDUCT']); assert.deepStrictEqual(lights('SLICE', () => ice(all)), [null, 'SKATE']);
  assert.deepStrictEqual(lights('GHOST', () => sick(all[0])), [null, 'CARRY']); assert.deepStrictEqual(lights('GHOST', () => all.forEach(sick)), [null, null], 'nobody left to give it to'); assert.deepStrictEqual(lights('JACKPOT', () => sick(all[0])), [null, 'OUTBREAK']);
  assert.deepStrictEqual(lights('BLAST', () => g.wells.push({ p: [0, 0, -5], r: 3, t: 0, life: 1.5 })), [null, 'IMPLODE']); assert.deepStrictEqual(lights('BLAST', () => g.wells.push({ p: [0, 0, -5], r: 3, t: 1.4, life: 1.5 })), [null, null], 'too late to get there');
  assert.deepStrictEqual(lights('ANVIL', () => g.walls.push({ p: [0, 0, -4], w: 2, h: 2, t: 0, life: 5 })), [null, 'TOPPLE']); assert.deepStrictEqual(lights('GUST', () => g.traps.push({ p: [0, 0, -8], r: 1, left: 4 })), [null, 'SWEEP']); assert.deepStrictEqual(lights('SPARK', () => g.fuses.push({ p: [0, 0, -5], t: 1 })), [null, 'SETOFF']);
  assert.deepStrictEqual(lights('MIRROR', () => { g.last = KIND.ANVIL; ice(all); }), [null, 'SHATTER']); assert.deepStrictEqual(lights('FROST', () => ice(all)), [null, null]);
  for (const c of H.COMBOS) for (const a of c.first) for (const b of c.then) assert.ok(H.partners(a).includes(b) && H.partners(b).includes(a));
});

test('oil, echo, saw and ace do what they say', () => {
  let g, all; const put = (kind, finish = 0, to = [0, 0, -5]) => { g.hand[0] = g.make(KIND[kind], finish); assert.ok(g.throwCard(0, [0, 4, 7], to, 22)); };
  // Oil slows whoever is on it, and burns when something sets it off.
  [g, all] = table([[0, -6], [3.4, -6]]); g.slicks.push({ p: [0, 0, -5], r: 2.2, t: 0, life: 8, dmg: 1, gold: false, seed: 0 }); all.forEach(e => { e.speed = 1; }); run(g, 1); assert.ok(all[0].p[2] < all[1].p[2] - 0.4, 'slower on oil');
  [g, all] = table([[0, -5, 'big'], [1.4, -5, 'big'], [1.4, -6.4, 'big']]); all.forEach(e => { e.hp = 99; }); put('OIL'); run(g, 0.7); assert.strictEqual(g.slicks.length, 1); assert.strictEqual(g.primed(KIND.BLAST).id, 'WILDFIRE'); put('SPARK'); run(g, 4); assert.ok(g.events.some(e => e.id === 'WILDFIRE')); assert.ok(all.every(e => e.hp <= 95), 'it burns for a while'); assert.ok(!g.slicks.length);
  // Echo: only the next card, once.
  [g] = table([]); put('ECHO'); assert.strictEqual(g.echo, 1); run(g, 0.05); put('BLAST'); run(g, 1.2); assert.strictEqual(g.events.filter(e => e.what === 'blast').length, 2); assert.strictEqual(g.echo, 0); g.events.length = 0; put('BLAST'); run(g, 1.2); assert.strictEqual(g.events.filter(e => e.what === 'blast').length, 1);
  [g] = table([]); put('ECHO', 4); put('BLAST'); run(g, 1.2); assert.strictEqual(g.events.filter(e => e.what === 'blast').length, 3, 'prism echoes twice');
  // Saw: everyone in a line behind where it lands, and nobody beside it.
  [g, all] = table([[0, -5], [0, -9, 'big'], [0, -13, 'big'], [3, -9, 'big']]); all.slice(1).forEach(e => { e.hp = 99; }); put('SAW'); run(g, 4); assert.ok(all[0].dead && all[1].hp < 99 && all[2].hp < 99 && all[3].hp === 99); assert.ok(!g.saws.length);
  // Ace: past the small ones to the biggest first, then the next two, armour or not. Big ones take three times as much.
  [g, all] = table([[0, -5], [-2, -11, 'big'], [2, -8, 'steel']]); all[1].hp = 20; all[1].id = 1; put('ACE'); for (let i = 0; i < 200 && all[1].hp === 20; i++) { assert.ok(!all[0].dead && !all[2].dead); run(g, 0.01); } assert.strictEqual(all[1].hp, 2); run(g, 2); assert.ok(all[0].dead && all[2].dead);
  [g, all] = table([[2, -8, 'steel']]); put('ACE', 0, [-2, 0, -4]); run(g, 1.4); assert.ok(all[0].dead);
  [g] = table([]); put('ACE'); run(g, 6); assert.ok(!g.cards.length, 'it comes down when there is nobody to hunt');
});
test('the relics about combos and big ones', () => {
  const pair = id => { const [g, all] = table([[0, -5, 'big'], [1.4, -5, 'big']]); if (id) g.charms.push(id); all.forEach(e => { e.hp = 99; e.ice = 9; }); g.chips = 0; g.wait = [0, g.time + 9, g.time + 9]; g.hand = [g.make(KIND.ANVIL), null, null]; g.deck = [0, 0, 0, 0].map(k => g.make(k)); g.draw = []; g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); run(g, 0.75); return [g, all]; };
  assert.strictEqual(pair('CHEM')[0].chips - pair()[0].chips, 4); assert.ok(!pair()[0].hand[1] && pair('SLEIGHT')[0].hand[1]);
  const lost = id => 99 - pair(id)[1][0].hp; assert.strictEqual(lost('GIANT'), lost() * 2);
  const ice = id => { const [g, all] = table([[0, -5, 'big']]); if (id) g.charms.push(id); all[0].hp = 99; toss(g, 'FROST', 0, [0, 0, -5]); return all[0].ice; }; assert.ok(ice('ICEBOX') > ice() + 3);
  const booms = id => { const [g] = table([]); if (id) g.charms.push(id); toss(g, 'BLAST', 0, [0, 0, -5]); return g.events.filter(e => e.what === 'blast').length; }; assert.deepStrictEqual([booms(), booms('BANG')], [1, 2]);
  const last = hearts => { const [g, all] = table([[0, -5, 'big']]); g.charms.push('ALLIN'); g.hearts = hearts; all[0].hp = 99; toss(g, 'SLICE', 0, [0, 0, -5]); return 99 - all[0].hp; }; assert.deepStrictEqual([last(2), last(1)], [1, 3]);
});

// ---------- the newer enemies
test('each new enemy asks for something different', () => {
  let [g, [steel]] = table([[0, -5, 'steel']]); for (let i = 0; i < 3; i++) { assert.ok(!steel.dead, 'two blasts bounce off'); steel.speed = 0; steel.p = [0, 0.44, -5]; steel.v = [0, 0, 0]; toss(g, 'BLAST', 0, [0, 0, -5]); run(g, 1); } assert.ok(steel.dead, 'and the third does it');
  for (const kind of ['SLICE', 'SPLIT', 'RETURN', 'ANVIL', 'RICOCHET', 'GHOST', 'ACE', 'LOADED']) { [g, [steel]] = table([[0, -5, 'steel']]); toss(g, kind, 0, [0, 0, -5]); run(g, 1.5); assert.ok(steel.dead, kind + ' cracks steel'); }
  // Whoever a direct hit kills is sent into the ones behind, harder than a blast would.
  { const [g, line] = table([[0, -5], [0, -6.1, 'steel']]); toss(g, 'LOADED', 0, [0, 0, -5]); run(g, 1.5); assert.ok(line.every(e => e.dead), 'the one behind goes too, steel or not'); }
  { const [g, [boss]] = table([[0, -6, 'boss']]); boss.speed = 0; toss(g, 'ANVIL', 0, [0, 0, -6]); assert.strictEqual(boss.full - boss.hp, 9, 'three times as hard on a boss'); }
  let split; [g, [split]] = table([[0, -5, 'split']]); split.hp = 1; g.hand[0] = g.make(KIND.LOADED); g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); run(g, 1); assert.ok(split.dead); assert.strictEqual(g.enemies.filter(e => e.type === 'die').length, 2);
  g = H.create({ random: rng(3) }); g.startWave(); g.queue = []; g.spawn('gold', 1, 0); run(g, 6); assert.ok(!g.fighting && g.hearts === H.HEARTS, 'a gold one that gets away costs nothing and does not hold up the wave');
});

test('bosses take turns, and each has its trick', () => {
  assert.deepStrictEqual(plain([5, 10, 15, 20, 7].map(w => (H.bossOf(w) || [null])[0])), ['boss', 'twin', 'house', 'bouncer', null]);
  const at = wave => { const g = H.create({ random: rng(5) }); g.wave = wave - 1; g.startWave(); g.queue = g.queue.filter(q => ['boss', 'twin', 'house'].includes(q.type)); run(g, 2.2); return [g, g.enemies.filter(e => e.boss)]; };
  let [g, all] = at(5); assert.strictEqual(all.length, 1); run(g, 5); assert.ok(g.enemies.length >= 3, 'brings friends');
  [g, all] = at(10); assert.strictEqual(all.length, 2); const speed = all[1].speed; all[0].hp = 1; all[0].p = [0, 1.1, -5]; all[1].p[0] = 3; g.hand[0] = g.make(KIND.LOADED); g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); run(g, 1); assert.ok(all[0].dead && all[1].speed === speed * 2, 'gets angry');
  [g, all] = at(15); all[0].hp = Math.ceil(all[0].full * 2 / 3) + 0.5; all[0].p[2] = -6; g.hand[0] = g.make(KIND.LOADED); g.throwCard(0, [0, 4, 7], [0, 0, -6], 22); run(g, 2.5); const n = g.enemies.length - 1; assert.ok(n >= 1 && n <= 6, 'rolls ' + n);
});

test('every upgrade does something, and says what it brings and what it keeps', () => {
  const harm = (kind, finish) => { const g = shopping(); g.startWave(); g.queue = [{ at: 1e9, type: 'die', x: 0 }]; const all = Array.from({ length: 15 }, (_, i) => { const e = g.spawn('die', (i % 5 - 2) * 1.2, -6 - Math.floor(i / 5) * 1.3); e.hp = e.full = 50; e.speed = 0; return e; }); g.hand[0] = g.make(kind, finish); g.throwCard(0, [0, 4, 7], [0, 0, -6], 22); run(g, 4); return all.reduce((n, e) => n + 50 - e.hp, 0); };
  for (const k of ['RETURN', 'ANVIL', 'GHOST', 'ACE']) assert.ok(harm(KIND[k], 1) > harm(KIND[k], 0), 'foil ' + k);
  for (const k of ['RETURN', 'ANVIL', 'GHOST', 'ACE']) assert.ok(harm(KIND[k], 4) > harm(KIND[k], 2), 'prism ' + k + ' beats holo');
  H.KINDS.forEach((_, kind) => { for (let f = 0; f < 4; f++) { const text = H.upgradeDoes({ kind, finish: f }); assert.ok(text.startsWith(H.FINISHES[f + 1].name + ': ') && text.startsWith(H.finishDoes(kind, f + 1))); assert.strictEqual(/Keeps everything/.test(text), f > 0); } assert.strictEqual(H.upgradeDoes({ kind, finish: 4 }), ''); });
});

test('each finish keeps what the ones before it did, however the card got there', () => {
  const thrown = f => { const [g] = table([[0, -5]]); g.hand[0] = g.make(KIND.BLAST, f); g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); return [g.cards.length, g.cards[0].bounce]; };
  assert.deepStrictEqual([0, 1, 2, 3, 4].map(thrown), [[1, 0], [1, 2], [3, 2], [3, 2], [3, 2]]);
  const paid = [2, 3, 4].map(f => { const [g] = table([[0, -5, 'chip']]); toss(g, 'SLICE', f, [0, 0, -5]); run(g, 4); return g.chips / H.MONEY.chip; }); assert.deepStrictEqual(paid, [1, 2, 2]);
  const doves = f => { const [g] = table([[0, -12]]); g.hand[0] = g.make(KIND.DOVES, f); g.throwCard(0, [0, 4, 7], [0, 0, -12], 22); run(g, 0.3); return g.cards.filter(c => c.dove && !c.ghost).length; }; assert.deepStrictEqual([0, 1, 4].map(doves), [4, 6, 6]);
  const [g] = table([]); g.fighting = false; g.deck = Array.from({ length: 8 }, () => g.make(KIND.BLAST, 2)); assert.ok(g.merge(g.deck[0])); assert.strictEqual(g.deck[0].finish, 3);
  assert.strictEqual(H.keeps({ kind: KIND.BLAST, finish: 1 }), ''); assert.strictEqual(H.keeps({ kind: KIND.BLAST, finish: 4 }), ' Also bounces, throws copies and pays double.'); assert.strictEqual(H.keeps({ kind: KIND.ANVIL, finish: 2 }), ' Also hits harder.');
});

test('every upgrade raises the price of the next one, until the store opens', () => {
  const g = shopping(1e6), [a, b] = g.deck, was = g.polishCost(b); g.polish(a); assert.ok(g.polishCost(b) > was); const now = g.polishCost(b);
  const h = H.create({ random: rng(8) }); assert.ok(h.load(g.save())); assert.strictEqual(h.polishCost(h.deck[1]), now, 'kept with the run');
  const old = JSON.parse(g.save()); delete old.ups; assert.ok(h.load(JSON.stringify(old))); assert.strictEqual(h.polishCost(h.deck[1]), was, 'a run from before this is still a good run');
  const clear = () => { g.startWave(); g.queue = []; g.enemies = []; run(g, 0.1); if (g.picking()) g.pass(); }; clear(); assert.strictEqual(g.ups, 1); clear(); assert.strictEqual(g.storeIn(), 0); assert.strictEqual(g.ups, 0);
});

test('buying a shiny card costs less than making one, and a full row of charms leaves room for a second card', () => {
  const g = shopping(1e6); for (let f = 1; f < 5; f++) { let up = 0; const c = g.make(0); while (c.finish < f) { up += g.polishCost(c); c.finish++; } assert.ok(g.cost({ what: 'card', card: g.make(0, f) }) < up, 'finish ' + f); }
  g.charms.push(...H.CHARMS.map(c => c.id).filter(id => !g.own(id)).slice(0, g.slots - g.charms.length)); g.stock(); assert.deepStrictEqual(plain(g.shelf.map(s => s.what)), ['charm', 'pack', 'pack', 'card', 'card', 'heart']);
  assert.ok(g.shelf.filter(s => s.card).every(s => s.card.finish > 0)); const h = H.create({ random: rng(8) }); assert.ok(h.load(g.save())); assert.strictEqual(h.shelf.length, 6);
});

test('removing a card earns chips, and the store has a card that goes with your deck', () => {
  const g = shopping(1e6); assert.strictEqual(g.cutCost(), 0); g.take(g.shelf.find(s => s.what === 'card'));
  const h = H.create({ random: rng(8) }); assert.ok(h.load(g.save())); assert.strictEqual(h.cutCost(), 0);
  const chips = g.chips; assert.ok(g.cut(g.deck[0])); assert.ok(g.chips > chips); assert.strictEqual(g.cutCost(), 0);
  for (let i = 0; i < 60; i++) { g.deck = [g.make(KIND.FROST)]; g.stock(); const k = g.shelf.find(s => s.card).card.kind; assert.ok(k === KIND.FROST || H.partners(KIND.FROST).includes(k)); }
});

test('removal pays a fixed positive amount per finish regardless of previous cuts or wave', () => {
  const g = shopping(0), amounts = [3, 5, 8, 12, 20];
  g.deck = Array.from({ length: H.MIN_DECK }, () => g.make(KIND.FROST));
  for (const wave of [3, 12]) {
    g.wave = wave;
    for (let f = 0; f < amounts.length; f++) {
      const card = g.make(KIND.SLICE, f);
      g.deck.push(card); const before = g.chips;
      assert.equal(g.cutPay(card), amounts[f]);
      assert.ok(g.cut(card));
      assert.equal(g.chips - before, amounts[f]);
    }
  }
  assert.equal(g.deck.length, H.MIN_DECK);
  assert.ok(!g.cut(g.deck[0]), 'minimum deck size stays intact');
  const card = g.make(KIND.SLICE, 4); g.deck.push(card); g.fighting = true;
  assert.ok(!g.cut(card), 'no removing a card mid-wave');
});

test('side bets: placed between waves, one at a time, kept with the run and paid for a clean wave', () => {
  const g = shopping(500), { levels } = g.terms(), top = levels[2].stake; assert.ok(levels.every((l, i) => !i || l.stake > levels[i - 1].stake && l.win / l.stake >= levels[i - 1].win / levels[i - 1].stake) && levels[0].win > levels[0].stake);
  assert.ok(![3, -1, 1.5, NaN, undefined].some(n => g.wager(n))); assert.ok(g.wager(2)); assert.ok(!g.wager(0), 'one at a time'); assert.strictEqual(g.chips, 500 - top);
  const h = H.create({ random: rng(8) }); assert.ok(h.load(g.save())); assert.deepStrictEqual(plain(h.bet), plain(g.bet)); assert.strictEqual(h.chips, 500 - top);
  const old = JSON.parse(g.save()); old.offer = 'STREAK'; delete old.level; const k = H.create({ random: rng(8) }); assert.ok(k.load(JSON.stringify(old)), 'a run saved with one of the old bets'); assert.deepStrictEqual([k.bet, k.chips], [null, 500], 'gets its chips back');
  for (let i = 0; i < 8; i++) { g.stock(); assert.strictEqual(g.offer, g.bet.id, 'new stock leaves it alone'); }
  assert.ok(g.unbet() && !g.unbet()); assert.strictEqual(g.chips, 500); assert.ok(!shopping(1).wager(0), 'not without the chips');
  const played = act => { const g = shopping(100); g.offer = 'FAST'; g.wager(2); const { stake, win } = g.bet; g.startWave(); g.queue = [{ at: 1e9, type: 'die', x: 0 }]; act(g); g.queue = []; g.enemies = []; run(g, 0.1); assert.strictEqual(g.bet, null); return g.chips - 100 + stake === win; };
  assert.ok(played(() => {})); assert.ok(!played(g => { g.spawn('die', 0, 3.09); run(g, 0.3); }), 'a heart lost is the bet lost');
});

test('the more is bet the harder the wave, by what it says', () => {
  const wave = (id, level) => { const g = shopping(500); g.wave = 9; g.offer = id; let text = ''; if (level >= 0) { text = g.terms().levels[level].text; g.wager(level); } g.startWave(); const n = g.queue.length, some = Array.from({ length: 200 }, () => g.spawn('die', 0)), sum = k => some.reduce((s, e) => s + k(e), 0) / 200; g.hand[0] = g.make(0); g.throwCard(0, [0, 4, 7], [0, 0, -9], 22); return { FAST: sum(e => e.speed), CROWD: n, TOUGH: sum(e => e.hp), CLOSE: sum(e => e.p[2]), SLOW: g.took[0], text }; };
  for (const { id, by } of H.BETS) { const all = [-1, 0, 1, 2].map(l => wave(id, l)); for (let i = 1; i < 4; i++) { assert.ok(all[i][id] > all[i - 1][id], id + ' ' + i); for (const other of H.BETS) if (other.id !== id && other.id !== 'TOUGH' && other.id !== 'FAST') assert.strictEqual(all[i][other.id], all[0][other.id], id + ' leaves ' + other.id); } assert.strictEqual(new Set(all.map(a => a.text)).size, 4);
    if (id === 'CROWD') all.slice(1).forEach(a => assert.strictEqual(parseInt(a.text, 10), a.CROWD - all[0].CROWD)); if (id === 'SLOW') by.forEach((k, i) => assert.ok(Math.abs(all[i + 1].SLOW / all[0].SLOW - 1 - k) < 1e-9)); }
  const g = shopping(500); g.offer = 'CROWD'; g.wager(2); g.startWave(); g.spawn('die', 0, 3.09); run(g, 0.3); assert.ok(!g.queue.some(q => q.extra), 'once it is lost the extra ones stay home');
});

test('a daily run turns up the same things whatever happens in the fights', () => {
  const day = seed => { const g = H.create({ random: rng(seed), daily: 20261227 }), out = [g.openPack()]; for (let w = 0; w < 4; w++) { g.startWave(); out.push(g.queue.slice()); for (let i = 0; i < seed * 7; i++) { g.hand[0] = g.make(0); g.throwCard(0, [0, 4, 7], [0, 0, -9], 22); } g.queue = []; g.enemies = []; run(g, 0.1); out.push(g.shelf, g.offer); g.chips = 999; out.push(g.buy()); } return JSON.parse(JSON.stringify(out, (k, v) => k === 'id' && typeof v === 'number' ? undefined : v)); };
  assert.deepStrictEqual(day(1), day(5)); const cards = daily => H.create({ random: rng(1), daily }).openPack().map(c => c.kind * 5 + c.finish).join(); assert.notStrictEqual(cards(20261227), cards(20261228));
});

test('each table is harder than the last and pays more', () => {
  const at = table => { const g = H.create({ random: rng(4), table }); g.wave = 9; g.stock(); const price = g.price(), shelf = g.cost(g.shelf[0]), t = g.tickets(); g.startWave(); const boss = g.spawn('boss', 0, -5).full, big = g.spawn('big', 0, -5).full; return { hearts: g.hearts, price, shelf, t, boss, big, n: g.queue.length }; };
  const one = at(1), top = at(H.TABLES.length); assert.ok(top.hearts < one.hearts && top.price > one.price && top.shelf > one.shelf && top.t > one.t * 2 && top.boss > one.boss * 1.4 && top.big === one.big + 2 && top.n > one.n * 1.15);
  const g = H.create({ random: rng(4), table: 3 }); g.wave = 2; g.stock(); const text = g.save();
  assert.deepStrictEqual(plain(H.peek(text, 8)), { table: 3, daily: 0, perks: [] }); assert.strictEqual(H.peek(text, 2).table, 1, 'not a table that is still shut'); assert.ok(!H.create({ random: rng(1) }).load(text)); assert.ok(H.create({ random: rng(1), table: 3 }).load(text));
  g.wave = 15; const n = g.tickets(); g.paid = n; assert.strictEqual(g.tickets(), 0, 'paid once');
});

test('the joker, the jackpot, the ghost and the trap', () => {
  const kinds = new Set(), [j] = table([]); for (let i = 0; i < 300; i++) { j.hand[0] = j.make(KIND.JOKER); kinds.add(j.throwCard(0, [0, 4, 7], [0, 0, -9], 22).kind); j.cards = []; } assert.strictEqual(kinds.size, H.KINDS.length - 2); assert.ok(!kinds.has(KIND.JOKER) && !kinds.has(KIND.MIRROR));
  let [g, all] = table([[0, -4], [0, -8], [0, -12], [2, -8]]); toss(g, 'GHOST', 0, [0, 0, -4]); assert.deepStrictEqual(all.map(e => e.dead), [true, true, true, false]);
  [g, all] = table([[0, -10, 'big']]); all[0].hp = 99; g.hand[0] = g.make(KIND.TRAP); g.throwCard(0, [0, 4, 7], [0, 0, -6], 22); run(g, 1); assert.strictEqual(g.traps.length, 1); assert.strictEqual(all[0].hp, 99); all[0].p[2] = -6; run(g, 0.1); assert.strictEqual(all[0].hp, 97); for (let i = 0; i < 5; i++) { all[0].p = [0, 1, -6]; run(g, 0.7); } assert.strictEqual(all[0].hp, 91, 'four snaps, then it is spent'); assert.strictEqual(g.traps.length, 0);
  const rolls = {}; for (let s = 1; s < 60; s++) { const h = H.create({ random: rng(s) }); h.startWave(); h.queue = [{ at: 1e9, type: 'die', x: 0 }]; const far = h.spawn('big', 3, -14); far.hp = 50; h.hand[0] = h.make(KIND.JACKPOT); h.throwCard(0, [0, 4, 7], [-2, 0, -4], 22); run(h, 1); assert.ok(h.chips >= 1 && h.chips <= 6); rolls[h.chips] = far.hp; } assert.strictEqual(Object.keys(rolls).length, 6); assert.deepStrictEqual([rolls[5], rolls[6]], [50, 48]);
});

test('a boss spills chips when it goes, and the wave still ends', () => {
  const [g, [boss]] = table([[0, -6, 'boss']]); boss.boss = true; boss.hp = 1; g.hand[0] = g.make(KIND.LOADED); g.throwCard(0, [0, 4, 7], [0, 0, -6], 22); run(g, 1.1); assert.strictEqual(g.enemies.filter(e => e.type === 'chip' && e.dead).length, 12); g.queue = []; run(g, 8); assert.ok(!g.fighting && g.chips > 40, 'chips ' + g.chips);
});

// ---------- decks, packs, merging and levels
test('every deck starts a run with what it says, and a run remembers its deck', () => {
  for (const d of H.DECKS) {
    const g = H.create({ random: rng(5), start: d.id }); assert.deepStrictEqual(plain(g.deck.map(c => c.kind)), plain(d.cards)); assert.strictEqual(g.chips, d.chips || 0); assert.deepStrictEqual(plain(g.charms), plain(d.charms || []));
    const from = H.PACKS.find(p => p.id === d.pack), got = g.openPack(); if (from.kinds) assert.ok(got.every(c => from.kinds.includes(c.kind)), d.id); if (d.shiny) assert.ok(got.every(c => c.finish)); assert.ok(g.deck.length >= H.MIN_DECK);
    g.startWave(); g.queue = []; g.enemies = []; run(g, 0.1); const h = H.create({ random: rng(1) }); assert.ok(h.load(g.save())); assert.strictEqual(h.start, d.id);
  }
  const g = H.create({ random: rng(5), start: 'SHORT', perks: ['BLAST'] }); assert.deepStrictEqual(plain(g.deck.map(c => c.kind)), []); assert.strictEqual(H.create({ start: '<b>' }).start, 'HOUSE');
});
test('packs hold what they say and cost what the shelf says', () => {
  const g = shopping();
  for (const p of H.PACKS) for (let i = 0; i < 30; i++) { const before = g.chips, price = g.price(p.id), got = g.buy(p.id); g.chips = 9999; assert.strictEqual(before - price, 9999 - price); assert.strictEqual(got.length, 5); if (p.kinds) assert.ok(got.every(c => p.kinds.includes(c.kind))); assert.ok(got[4].finish >= (p.id === 'LUCKY' ? 2 : 1)); if (p.id === 'LUCKY') assert.ok(got[3].finish); }
  for (let i = 0; i < 30; i++) { g.stock(); const [a, b] = g.shelf.filter(s => s.what === 'pack'); assert.notStrictEqual(a.id, b.id); assert.strictEqual(g.cost(a), g.price(a.id)); }
  const pack = g.shelf.find(s => s.what === 'pack'), was = g.chips, n = g.cost(pack); g.take(pack); assert.strictEqual(was - g.chips, n);
  const h = H.create({ random: rng(1) }), d = JSON.parse(g.save()); d.shelf[2].id = '<img>'; assert.ok(h.load(JSON.stringify(d))); assert.strictEqual(h.shelf[2].id, 'ANY');
});
test('three the same make one a finish up, and nothing else does', () => {
  const g = shopping(0); g.deck = [0, 0, 0, 1, 1, 2, 3].map(k => g.make(k)); assert.strictEqual(g.merges(), 1); const c = g.deck[1];
  assert.ok(!g.merge(g.deck[3]), 'only two'); assert.ok(!g.merge(g.make(0)), 'not in the deck'); assert.ok(g.merge(c)); assert.strictEqual(g.deck.length, 5); assert.strictEqual(c.finish, 1); assert.ok(g.deck.includes(c)); assert.strictEqual(g.chips, 0, 'free');
  g.deck.push(g.make(1)); assert.ok(!g.merge(g.deck[2]), 'the deck would be too small'); g.deck = Array.from({ length: 9 }, () => g.make(0, 4)); assert.ok(!g.merge(g.deck[0]), 'nothing above prism'); assert.strictEqual(g.merges(), 0);
  g.deck = Array.from({ length: 9 }, () => g.make(0)); g.startWave(); assert.ok(!g.merge(g.deck[0]), 'not in a fight');
});
test('charms that grow with the way you play', () => {
  // What one plain card takes off a die that is big enough to live through it.
  const bite = (charm, set, kind = 'RETURN') => { const [g, [e]] = table([[0, -5, 'big']]); if (charm) g.charms.push(charm); e.hp = 99; set && set(g, e); const was = e.hp; toss(g, kind, 0, [0, 0, -5]); return was - e.hp; };
  const kinds = n => g => { g.deck = Array.from({ length: n }, (_, i) => g.make(i)); };
  const rich = n => g => { g.chips = n; }, base = bite('', kinds(4)); assert.ok(base >= 1);
  const most = H.RICHES[H.RICHES.length - 1]; assert.strictEqual(bite('', rich(most)), bite('', rich(0)), 'chips do nothing by themselves');
  const more = n => (bite('WALLET', rich(n)) - bite('WALLET', rich(0))); assert.deepStrictEqual([0, H.RICHES[0] - 9, ...H.RICHES, most * 50].map(n => Math.sign(more(n))), [0, 0, 1, 1, 1, 1]);
  assert.ok(more(H.RICHES[0]) < more(H.RICHES[1]) && more(H.RICHES[1]) < more(most)); assert.strictEqual(more(most), more(most * 50), 'it stops growing');
  assert.ok(bite('', rich(most), 'LOADED') > bite('', rich(0), 'LOADED'), 'loaded dice like money too');
  const same = n => g => { g.deck = Array.from({ length: n }, () => g.make(KIND.RETURN)).concat(Array.from({ length: 4 }, () => g.make(KIND.SLICE))); };
  assert.strictEqual(bite('SOCKS', same(1)), bite('', same(1))); assert.ok(bite('SOCKS', same(2)) > bite('SOCKS', same(1))); assert.ok(bite('SOCKS', same(4)) > bite('SOCKS', same(2))); assert.strictEqual(bite('SOCKS', same(9)), bite('SOCKS', same(4)), 'three at most');
  assert.strictEqual(bite('ALBUM', kinds(4)), bite('', kinds(4))); assert.ok(bite('ALBUM', kinds(5)) > bite('ALBUM', kinds(4))); assert.ok(bite('ALBUM', kinds(10)) > bite('ALBUM', kinds(9)));
  const mixed = n => g => { g.deck = []; for (const c of H.COMBOS.slice(0, n)) g.pulled[c.id] = 3; }; assert.strictEqual(bite('SHAKER', mixed(1)), bite('', mixed(1))); assert.ok(bite('SHAKER', mixed(2)) > bite('SHAKER', mixed(1))); assert.strictEqual(bite('SHAKER', mixed(8)), bite('SHAKER', mixed(H.COMBOS.length)), 'four at most');
  const stuck = how => (g, e) => { e[how] = g.time + 9; }; for (const how of ['oil', 'held']) assert.strictEqual(bite('PAPER', stuck(how)), 2 * bite('', stuck(how)), how); assert.strictEqual(bite('PAPER'), bite(''));
  assert.strictEqual(bite('ICEBOX', (g, e) => { e.ice = 5; }) * 2, bite('', (g, e) => { e.ice = 5; }) * 3);
});
test('a wall and a spill really do hold dice for fly paper', () => {
  for (const [kind, how] of [['WALL', 'held'], ['OIL', 'oil']]) { const [g, [e]] = table([[0, -6]]); e.speed = 0.8; e.hp = 99; g.hand[0] = g.make(KIND[kind]); g.throwCard(0, [0, 4, 7], [0, 0, -4.5], 22); let on = false; for (let i = 0; i < 400; i++) { g.step(1 / 90); on = on || e[how] > g.time; } assert.ok(on, kind); }
});
test('the store leads with a charm that goes with the deck, though not every time', () => {
  const offers = fill => { let fit = 0; for (let i = 0; i < 200; i++) { const g = H.create({ random: rng(i + 1) }); g.deck = fill(g); g.stock(); const c = g.shelf.find(s => s.what === 'charm'); if (g.goes(c.id)) fit++; } return fit / 200; };
  const cold = offers(g => Array.from({ length: 10 }, (_, i) => g.make(i < 4 ? KIND.FROST : KIND.SLICE))); assert.ok(cold > 0.6 && cold < 0.95, 'fits ' + cold);
  const g = H.create({ random: rng(1) }); g.deck = Array.from({ length: 10 }, () => g.make(KIND.FROST)); assert.ok(g.goes('ICEBOX') && g.goes('SOCKS') && !g.goes('PAPER') && !g.goes('ALBUM') && !g.goes('POCKET'));
});
test('levels open every card, relic and deck once, and what is closed never turns up', () => {
  const listed = what => H.LEVELS.flatMap(l => plain(l[what])); for (const w of ['kinds', 'charms', 'decks']) assert.strictEqual(new Set(listed(w)).size, listed(w).length);
  assert.ok(listed('charms').every(id => H.CHARMS.some(c => c.id === id))); assert.ok(listed('decks').every(id => H.DECKS.some(d => d.id === id)));
  const none = H.openTo(0), all = H.openTo(1e7, [], H.DARES.map(d => d.id)); assert.deepStrictEqual([none.kinds.length, none.charms.length, none.decks.length], [9, 15, 1]); assert.deepStrictEqual([all.kinds.length, all.charms.length, all.decks.length], [H.KINDS.length, H.CHARMS.length, H.DECKS.length]);
  assert.strictEqual(H.levelOf(0).n, 1); assert.strictEqual(H.levelOf(49).n, 1); assert.strictEqual(H.levelOf(50).n, 2); assert.strictEqual(H.levelOf(1e7).n, H.LEVELS.length + 1);
  for (let xp = 0; xp < 2400; xp += 150) { const pool = H.openTo(xp), g = H.create({ random: rng(xp + 1), pool }); const seen = g.openPack(); for (let w = 0; w < 6; w++) { g.startWave(); g.queue = []; g.enemies = []; run(g, 0.05); seen.push(...g.shelf.filter(s => s.card).map(s => s.card)); assert.ok(g.shelf.every(s => s.what !== 'charm' || pool.charms.includes(s.id))); g.stock(); assert.strictEqual(g.shelf.length, 6); g.chips = 9999; for (const s of g.shelf.slice(2, 5)) seen.push(...g.take(s)); assert.ok(g.shelf.every(s => s.what !== 'charm' || pool.charms.includes(s.id))); } assert.ok(seen.every(c => pool.kinds.includes(c.kind)), 'xp ' + xp); }
});
test('xp: a win is worth far more, and nothing is paid twice', () => {
  const at = (wave, over, more) => { const g = H.create({ random: rng(1), ...more }); g.wave = wave; g.over = over; return g; };
  assert.strictEqual(at(1, true).xp(), 5); assert.strictEqual(at(5, true).xp(), 40); assert.ok(at(15, false).xp() > at(15, true).xp() * 2); assert.ok(at(5, true, { table: 3 }).xp() > 40);
  const g = at(15, false); g.xpaid += g.xp(); assert.strictEqual(g.xp(), 0); g.wave = 17; assert.strictEqual(g.xp(), 20);
});
test('an old book keeps its cards open, and a broken one is not trusted', () => {
  const got = Array(120).fill(0); got[KIND.ACE * 5 + 2] = 1; const b = H.book(JSON.stringify({ v: 1, got, runs: 3, wins: 1 })); assert.strictEqual(b.xp, 400); assert.deepStrictEqual(plain(b.early), [KIND.ACE]); assert.ok(H.openTo(b.xp, b.early).kinds.includes(KIND.ACE));
  assert.deepStrictEqual(plain(H.book(JSON.stringify(b))), plain(b), 'only counted once');
  const c = H.book('{"xp":-5,"early":["x",99,3],"deck":"<b>","beat":["HOT","x"]}'); assert.deepStrictEqual([c.xp, plain(c.early), c.deck, plain(c.beat)], [0, [3], 'HOUSE', ['HOT']]);
});
test('the best throw gets every kill it caused, however late', () => {
  const [g, all] = table([[0, -5], [0.9, -5], [-0.9, -5]]); g.hand[0] = g.make(KIND.WELL); g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); run(g, 0.5); g.hand[1] = g.make(KIND.SLICE); g.throwCard(1, [0, 4, 7], [4, 0, -1], 22); run(g, 3);
  assert.ok(all.every(e => e.dead)); assert.deepStrictEqual(plain(g.feat), { n: 3, kind: KIND.WELL, finish: 0 });
  const h = H.create({ random: rng(1) }); g.queue = []; g.enemies = []; run(g, 0.1); h.load(g.save()); assert.deepStrictEqual(plain(h.feat), plain(g.feat)); const d = JSON.parse(g.save()); d.feat = [1, 99, 0]; d.pulled = { SHATTER: 'x' }; assert.ok(h.load(JSON.stringify(d))); assert.strictEqual(h.feat.n, 0); assert.deepStrictEqual(plain(h.pulled), {});
});

// ---------- the back room
test('toys are bought once, with tickets, and an odd book cannot claim one', () => {
  const b = H.book('{}'); assert.deepStrictEqual([plain(b.toys), b.toy, b.tokens, b.dark], [[], '', 0, false]); b.tickets = 25;
  assert.ok(!H.buyToy(b, 'x')); assert.ok(!H.buyToy(b, 'SLOT')); assert.ok(H.buyToy(b, 'LAMP')); assert.ok(!H.buyToy(b, 'LAMP')); assert.strictEqual(b.tickets, 15); b.toy = 'LAMP'; assert.deepStrictEqual(plain(H.book(JSON.stringify(b))), plain(b));
  const c = H.book('{"fed":true,"toys":["LAMP","<b>"],"toy":"RADIO","tokens":999,"dark":"yes"}'); assert.deepStrictEqual([plain(c.toys), c.toy, c.tokens, c.dark], [['LAMP'], '', H.TOKENS, false]);
  // The bell was free once. Nobody keeps it without paying, and once paid for it stays.
  const d = H.book('{"toys":["BELL","LAMP"],"toy":"BELL","tickets":9}'); assert.deepStrictEqual([plain(d.toys), d.toy], [['LAMP'], '']); assert.ok(H.TOYS.every(t => t.cost > 0)); assert.ok(H.buyToy(d, 'BELL')); d.toy = 'BELL'; const e = H.book(JSON.stringify(d)); assert.deepStrictEqual([plain(e.toys), e.toy], [['BELL', 'LAMP'], 'BELL']);
});
test('a capsule always holds something that is not full yet, and every one of them does what it says', () => {
  const b = H.book('{}'), random = rng(4), most = H.BOOSTS.reduce((n, t) => n + t.most, 0); for (let i = 0; i < most; i++) { const r = H.prize(b, random), t = H.BOOSTS.find(x => x.id === r.id); assert.ok(t && r.n === b.boosts[t.id] && r.n <= t.most); }
  assert.ok(H.BOOSTS.every(t => b.boosts[t.id] === t.most)); const was = b.tickets, last = H.prize(b, random); assert.strictEqual(last.id, ''); assert.strictEqual(b.tickets - was, last.tickets); assert.ok(last.tickets > 0); assert.deepStrictEqual(plain(H.book(JSON.stringify(b)).boosts), plain(b.boosts));
  const make = boosts => { const g = H.create({ random: rng(2), boosts }); g.startWave(); g.queue = []; g.enemies = []; return g; }, all = b.boosts, off = make(null), on = make(all);
  assert.strictEqual(on.chips - off.chips, 20); const wait = g => { g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); return g.took[0]; }; assert.ok(Math.abs(wait(on) / wait(off) - 0.9) < 1e-9); on.wave = off.wave = 12; assert.ok(on.price() < off.price() && on.price() > off.price() * 0.9); assert.ok(on.tickets() > off.tickets() && on.tickets() <= Math.ceil(off.tickets() * 1.2) && on.xp() === Math.round(off.xp() * 1.2));
  const boss = g => g.spawn('king' in H.TYPES ? 'king' : H.BOSS[0], 0, -10).hp; assert.ok(boss(on) < boss(off) && boss(on) > boss(off) * 0.8); const walk = g => { const e = g.spawn('die', 0, -20), z = e.p[2]; run(g, 2); return e.p[2] - z; }; assert.ok(walk(on) < walk(off));
});
test('the coin pusher cannot be talked into anything by an odd book', () => {
  const b = H.book('{"fed":true,"tokens":-4,"boosts":{"CHIPS":999,"PRICE":"8","SLOW":-1,"BOSS":2.5,"<b>":3},"bed":[[0,1,2,3],["x"],7,[1,2,3]],"since":"a"}'); assert.strictEqual(b.tokens, 0); assert.strictEqual(H.book(null).tokens, 0, 'none until the sheet is off'); assert.strictEqual(H.book('{"shown":"yes"}').shown, false); assert.strictEqual(b.boosts.CHIPS, 10); assert.ok(['PRICE', 'SLOW', 'BOSS'].every(k => b.boosts[k] === 0)); assert.strictEqual(b.boosts['<b>'], undefined); assert.deepStrictEqual(plain(b.bed), [[0, 1, 2, 3]]); assert.strictEqual(b.since, 0);
  assert.deepStrictEqual(plain(Push.bedOf([[0, 1, 2, 3], [99, 0, 0, 0], [0, 900, 0, 0], [0, 0, -5, 0], [0, 0, 0, 999], 'x', null])), [[0, 1, 2, 3]]); assert.strictEqual(Push.bedOf('x').length, 0); assert.strictEqual(H.create({ boosts: 'x' }).chips, 0); assert.ok(H.chipsFor(0) === 2 && H.chipsFor(5) === 6 && H.chipsFor(500) === 12);
  // The slot machine that stood there before is paid back, once.
  const old = H.book('{"toys":["SLOT","LAMP"],"toy":"SLOT","tickets":5,"tokens":2}'); assert.deepStrictEqual([plain(old.toys), old.toy, old.tickets, old.tokens], [['LAMP'], '', 37, 0]); const again = H.book(JSON.stringify(old)); assert.deepStrictEqual([again.tickets, again.tokens], [37, 0]);
});
test('the coin pusher never jams, and everything that goes in comes out over the front', () => {
  for (const [seed, wide] of [[1, 190], [4, 30]]) {
    const random = rng(seed), m = Push.create({ random }), n = { won: 0, gold: 0, ball: 0 }; for (let i = 0; i < 160; i++) { assert.ok(m.drop((random() - 0.5) * wide)); for (let k = 0; k < 40; k++) m.step(1 / 60); for (const e of m.events.splice(0)) { assert.notStrictEqual(e.what, 'lost'); if (e.what === 'won') { assert.ok(e.y > Push.EDGE - 1 && Math.abs(e.x) <= Push.HALF, 'over the front'); n[e.k >= Push.BALL ? 'ball' : e.k === Push.GOLD ? 'gold' : 'won']++; } } assert.ok(m.items.every(i => Math.abs(i.x) <= Push.HALF + 1), 'inside the walls'); }
    assert.ok(n.ball >= 3 && n.ball < 20, 'capsules: ' + n.ball); assert.ok(n.won / 160 > 0.35 && n.won / 160 < 0.95, 'came back: ' + n.won); assert.ok(n.gold > 30, 'gold: ' + n.gold); assert.ok(m.items.length < 130 && m.items.every(i => Number.isFinite(i.x + i.y + i.z)));
    // A shake moves everything a little, keeps most of it, and a tower and a shower each add what they say.
    const was = m.items.length; m.shake(); for (let k = 0; k < 60; k++) m.step(1 / 60); assert.ok(m.items.length < was && m.items.length > was * 0.55, 'a shake: ' + was + ' to ' + m.items.length); const then = m.items.length; m.shower(3); m.tower(0); assert.strictEqual(m.items.length, then + 11); m.events = []; for (let k = 0; k < 50; k++) m.step(1 / 60);
    const kept = plain(m.save()); assert.deepStrictEqual(plain(Push.bedOf(kept)), kept); const back = Push.create({ random, bed: kept }); assert.strictEqual(back.items.length, kept.length); for (let k = 0; k < 200; k++) { back.step(1 / 60); m.step(1 / 60); } assert.ok(back.items.length > m.items.length - 7, 'kept as it lay: ' + [kept.length, m.items.length, back.items.length]);
  }
});
test('tokens turn gold on a steady beat, and a bomb throws what is round it and is kept only before detonation', () => {
  const m = Push.create({ random: rng(3) }), kinds = []; for (let i = 0; i < 28; i++) { const k = m.next(); kinds.push(k); m.drop(0); for (let n = 0; n < 40; n++) m.step(1 / 60); }
  assert.deepStrictEqual(kinds.map((k, i) => k === Push.BOMB ? i + 1 : 0).filter(Boolean), [14, 28]); assert.strictEqual(kinds.filter(k => k === Push.GOLD).length, 9);
  const b = Push.create({ random: rng(3) }), n = b.items.length; b.drop(0, Push.BOMB); assert.ok(b.save().some(i => i[0] === Push.BOMB)); for (let k = 0; k < 60 && !b.events.some(e => e.what === 'bang'); k++) b.step(1 / 60);
  assert.ok(b.events.some(e => e.what === 'bang')); assert.ok(!b.items.some(i => i.k === Push.BOMB)); assert.ok(b.save().every(i => i[0] < Push.KINDS)); assert.ok(b.items.length > n - 6); assert.ok(b.items.filter(i => i.vz > 40).length > 5, 'thrown up'); for (let k = 0; k < 120; k++) b.step(1 / 60); assert.ok(b.items.every(i => Math.abs(i.x) <= Push.HALF + 1 && Number.isFinite(i.z)));
});
test('each toy brings a little luck, and a kept run remembers which', () => {
  const at = toy => { const g = H.create({ random: rng(2), toy }); g.startWave(); g.queue = []; g.enemies = []; return g; };
  assert.strictEqual(at('SLOT').toy, ''); assert.strictEqual(at('').chips, 0); assert.strictEqual(H.create({ toy: '<b>' }).toy, '');
  const wait = toy => { const g = at(toy); g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); return g.took[0]; }; assert.ok(Math.abs(wait('LAMP') / wait('') - 0.9) < 1e-9);
  const g = at('BELL'); run(g, 0.1); const h = H.create({ random: rng(1) }); assert.ok(h.load(g.save())); assert.strictEqual(h.toy, 'BELL'); const d = JSON.parse(g.save()); d.toy = 'x'; assert.ok(h.load(JSON.stringify(d))); assert.strictEqual(h.toy, '');
  const boss = toy => { const g = H.create({ random: rng(3), toy }); g.wave = 4; g.startWave(); for (let i = 0; i < 400 && !g.enemies.some(e => e.boss); i++) g.step(1 / 90); return g.enemies.find(e => e.boss).full; }; assert.ok(boss('BOBBLE') < boss(''));
  const far = toy => { const g = H.create({ random: rng(3), toy }); g.startWave(); for (let i = 0; i < 270; i++) g.step(1 / 90); return Math.max(...g.enemies.map(e => e.p[2])); }; assert.ok(far('BELL') < far(''));
});

// The second lot of cards, charms, decks, bosses and the dares.
const still = (g, spots) => spots.map(([x, z, hp = 1, type = 'die']) => { const e = g.spawn(type, x, z); e.speed = 0; e.hp = e.full = hp; return e; });
test('the newer cards each do their own thing', () => {
  let [g] = table([]), all = still(g, [[0, -5], [0, -8], [0, -11], [2.4, -5]]); g.hand[0] = g.make(KIND.SKIP); g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); let hops = 0; for (let i = 0; i < 270; i++) { g.step(1 / 90); hops += g.events.filter(e => e.what === 'skip').length; g.events.length = 0; } assert.strictEqual(hops, 3); assert.ok(dead(all.slice(0, 3)) >= 2, 'it carries on up the table'); assert.ok(!all[3].dead);
  [g] = table([]); all = still(g, [[0, -5, 6]]); toss(g, 'DRILL', 0, [0, 0, -5]); run(g, 1); assert.ok(all[0].dead, 'six hits');
  [g] = table([]); all = still(g, [[-2.4, -7], [-0.8, -7], [0.8, -7], [2.4, -7]]); toss(g, 'DOVES', 0, [0, 0, -7]); run(g, 1); assert.ok(dead(all) >= 3, 'one each');
  [g] = table([]); all = still(g, [[0, -6], [1, -7], [-1, -7], [0.6, -5], [-0.6, -5]]); toss(g, 'PICKUP', 0, [0, 0, -6]); run(g, 1); assert.ok(dead(all) >= 3, 'it rains');
  [g] = table([]); all = still(g, [[0, -4, 1], [0, -6, 1], [0, -8, 1], [0, -10, 1]]); toss(g, 'SNOWBALL', 0, [0, 0, -4]); run(g, 3); assert.strictEqual(dead(all), 4, 'it keeps rolling');
  const hurt = n => { const [t] = table([]), [e] = still(t, [[0, -5, 30]]); t.charms = ['SHOE', 'LEECH', 'COLD', 'CAT'].slice(0, n); toss(t, 'CHARMER', 0, [0, 0, -5]); return 30 - e.hp; }; assert.strictEqual(hurt(4) - hurt(0), 4, 'one for every charm');
});
test('Midas pays three times over, slows them, and leaves bosses alone; Clock nearly stops them', () => {
  const paid = gild => { const [g] = table([]), [e] = still(g, [[0, -5]]); if (gild) { toss(g, 'MIDAS', 0, [0, 0, -5]); assert.ok(!e.dead); } e.q = [0, 0, 0, 1]; toss(g, 'SLICE', 0, [e.p[0], 0, e.p[2]]); run(g, 3); return g.chips; };
  assert.ok(paid(true) > paid(false)); const [g] = table([]), [boss] = still(g, [[0, -5, 40, 'boss']]); toss(g, 'MIDAS', 0, [0, 0, -5]); assert.ok(!boss.gilt);
  const walked = stop => { const [t] = table([]), e = t.spawn('die', 0, -14); if (stop) t.clock = t.time + 2; const z = e.p[2]; run(t, 2); return e.p[2] - z; }; assert.ok(walked(true) < walked(false) * 0.25);
});
test('the newer charms do what they say', () => {
  const one = (id, f) => { const [g] = table([]); if (id) g.charms.push(id); return f(g); };
  const walk = g => { g.next = 0; const e = g.spawn('die', 0, -14), z = e.p[2]; run(g, 1); return e.p[2] - z; }; assert.ok(one('STOP', walk) < one('', walk) * 0.7);
  const clear = lost => g => { g.wave = 4; g.queue = []; g.enemies = []; g.lost = lost; const n = g.chips; run(g, 0.1); return g.chips - n; }; assert.strictEqual(one('TIP', clear(0)) - one('', clear(0)), 40); assert.strictEqual(one('TIP', clear(1)) - one('', clear(1)), 0);
  const cut = g => { still(g, [-4, -5.6, -7.2, -8.8, -10.4, -12].map(z => [0, z, 9])); g.hand[0] = g.make(KIND.SLICE); g.throwCard(0, [0, 1, 3], [0, 0, -9], 22); let n = 0; for (let i = 0; i < 90; i++) { g.step(1 / 90); n += g.events.filter(e => e.what === 'pierce').length; g.events.length = 0; } return n; }; assert.strictEqual(one('SPUR', cut) - one('', cut), 1);
  assert.strictEqual(one('GLASS', g => { g.startWave(); g.hand[0] = g.make(KIND.SLICE); g.throwCard(0, [0, 4, 7], [0, 0, -9], 22); return g.cards.at(-1).finish; }), 4);
  const sick = g => { const all = still(g, [[0, -5], [1.1, -5]]); all[0].sick = { t: 9, tick: 9, dmg: 1 }; g.hand[0] = g.make(KIND.SLICE); toss(g, 'SLICE', 0, [0, 0, -5]); return all[1].dead; }; assert.ok(one('APPLE', sick) && !one('', sick));
  const fires = g => { still(g, [[0, -5]]); g.hand[0] = g.make(KIND.BLAST); g.throwCard(0, [0, 4, 7], [0, 0, -5], 22); run(g, 0.7); return g.slicks.length; }; assert.ok(one('MATCH', fires) > one('', fires));
  assert.ok(one('DUST', g => { for (let i = 0; i < 200; i++) g.spawn('die', 0, -9); const n = g.enemies.filter(e => e.gilt).length; return n > 5 && n < 45; }));
  assert.deepStrictEqual([one('OPENER', g => !!g.spawn('steel', 0, -9).armour), one('', g => !!g.spawn('steel', 0, -9).armour)], [false, true]);
  const bitten = g => { const [far] = still(g, [[0, -9, 2]]), e = g.spawn('die', 1, 4); e.p[2] = 20; run(g, 0.2); return far.dead; }; assert.ok(one('CACTUS', bitten) && !one('', bitten));
  assert.strictEqual(one('CROWN', g => { const [b] = still(g, [[0, -5, 1, 'boss']]); toss(g, 'SLICE', 0, [0, 0, -5]); assert.ok(b.dead); return g.crowns; }), 1);
});
test('the newer enemies: one goes off, one jumps', () => {
  let [g] = table([]), all = still(g, [[0, -5, 1, 'bomb'], [1.2, -5, 1]]); toss(g, 'SLICE', 0, [0, 0, -5]); assert.ok(all[0].dead && all[1].dead, 'takes its neighbour with it');
  [g] = table([]); const e = g.spawn('hop', 0, -14); let jumps = 0; for (let i = 0; i < 360; i++) { g.step(1 / 90); if (e.air > 0) jumps++; } assert.ok(jumps > 10);
});
test('the newer bosses: a guard, a vanishing act and a loan', () => {
  let [g] = table([]), [e] = still(g, [[0, -8, 60, 'bouncer']]); assert.strictEqual(e.armour, 3); e.armour = 0; run(g, 7); assert.strictEqual(e.armour, 3, 'he gets it back');
  [g] = table([]); [e] = still(g, [[1, -8, 60, 'magician']]); const x = e.p[0]; run(g, 4.2); assert.ok(e.p[0] * x < 0, 'other side'); assert.ok(g.enemies.length >= 3, 'and leaves two behind');
  [g] = table([]); g.chips = 500; [e] = still(g, [[0, -8, 1, 'shark']]); run(g, 7.5); assert.ok(e.took >= 20 && g.chips === 500 - e.took); const had = g.chips, took = e.took; toss(g, 'SLICE', 0, [e.p[0], 0, e.p[2]]); assert.ok(e.dead && g.chips >= had + took * 2);
  [g] = table([]); g.chips = 3; still(g, [[0, -8, 60, 'shark']]); run(g, 9); assert.strictEqual(g.chips, 0, 'never below nothing');
  for (let tour = 0; tour < H.TOURS; tour++) for (let w = 5; w <= 60; w += 5) assert.ok(H.BOSSES[H.bossOf(w, tour)[0]]); assert.strictEqual(new Set([...Array(H.TOURS)].flatMap((_, t) => [5, 10, 15].map(w => H.bossOf(w, t)[0]))).size, 6, 'all six turn up');
});
test('dares: met once, collected once, and only then is the prize in the game', () => {
  const ids = H.DARES.map(d => d.id); assert.strictEqual(new Set(ids).size, ids.length); for (const d of H.DARES) assert.ok(d.tickets > 0 || d.kind !== undefined && H.KINDS[d.kind] || H.CHARMS.some(c => c.id === d.charm) || H.DECKS.some(x => x.id === d.deck) || H.BACKS.some(x => x.id === d.back), d.id);
  assert.ok(H.BACKS.every(b => b.id === 'HOUSE' || H.dareFor('backs', b.id)), 'every back can be won');
  const fresh = H.create({ random: rng(1) }), b = H.book('{}'); assert.deepStrictEqual(plain(H.daring(fresh, b)), [], 'nothing is done before you start'); fresh.openPack(); fresh.startWave(); assert.deepStrictEqual(plain(H.daring(fresh, b)), []);
  const lucky = H.create({ random: rng(1) }); lucky.deck = [0, 1].map(k => lucky.make(k, 4)); assert.deepStrictEqual(plain(H.daring(lucky, b)), [], 'a lucky first pack is not a run');
  fresh.top = 30; assert.deepStrictEqual(plain(H.daring(fresh, b)), ['ROLL']); assert.strictEqual(H.claim(b, 'ROLL'), false, 'not until it is written down'); b.met.push('ROLL'); assert.deepStrictEqual(plain(H.daring(fresh, b)), []);
  assert.ok(!H.openTo(1e7, [], b.dares).kinds.includes(KIND.PICKUP)); assert.ok(H.claim(b, 'ROLL')); assert.strictEqual(H.claim(b, 'ROLL'), false); assert.ok(H.openTo(0, [], b.dares).kinds.includes(KIND.PICKUP));
  const t = b.tickets; b.met.push('MERGE'); H.claim(b, 'MERGE'); assert.strictEqual(b.tickets, t + 5); const back = H.book(JSON.stringify(b)); assert.deepStrictEqual(plain(back.dares).sort(), ['MERGE', 'ROLL']); assert.strictEqual(back.tickets, b.tickets);
});
test('a book with nonsense dares and backs is cleaned up', () => {
  for (const bad of ['"x"', '{"a":1}', '[1,null,"NOPE","<img>"]', '["ROLL","ROLL"]', 'null']) { const b = H.book(`{"v":1,"dares":${bad},"met":${bad},"back":"<img>","kills":"9e99","seen":-4}`); assert.ok(b.dares.every(x => x === 'ROLL') && b.dares.length < 2 && !b.met.some(x => b.dares.includes(x)), bad); assert.strictEqual(b.back, 'HOUSE'); assert.ok(Number.isFinite(b.kills) && b.kills >= 0); assert.ok(b.seen >= 0); }
  assert.strictEqual(H.book('{"back":"DRAGON"}').back, 'HOUSE', 'only one that was won');
});
test('a run remembers its tour and tally, and one from before there were any still loads', () => {
  const g = H.create({ random: rng(2), tour: 4 }); g.openPack(); g.startWave(); g.queue = []; run(g, 0.1); g.tally.steel = 7; g.crowns = 2; const d = JSON.parse(g.save()), h = H.create({ random: rng(2) }); assert.ok(h.load(JSON.stringify(d))); assert.deepStrictEqual([h.tour, h.tally.steel, h.crowns], [4, 7, 2]);
  for (const k of ['tour', 'tally', 'crowns', 'counted']) delete d[k]; const o = H.create({ random: rng(2) }); assert.ok(o.load(JSON.stringify(d))); assert.strictEqual(o.tour, 0); assert.ok(o.tally.bought && !o.tally.steel);
  for (const junk of [{ tally: 'x' }, { tally: { steel: -1, clean: 'a' } }, { tour: 99 }, { crowns: 1e9 }]) { const j = H.create({ random: rng(2) }); j.load(JSON.stringify({ ...d, ...junk })); assert.ok(j.tour < H.TOURS && j.crowns < 1000 && Object.values(j.tally).every(n => Number.isInteger(n) && n >= 0)); }
});
test('the newer decks deal what they promise', () => {
  const deal = id => { const g = H.create({ random: rng(4), start: id }); g.openPack(); return g; };
  assert.deepStrictEqual(plain(deal('BLADE').charms), ['SPUR']); const full = H.create({ random: rng(4), start: 'FULL' }); for (let i = 0; i < 3; i++) full.openPack(); assert.ok(full.deck.length >= 18); const base = deal('HOUSE').hearts, glass = deal('GLASS'); assert.strictEqual(glass.hearts, base - 3); assert.ok(glass.deck.every(c => c.finish > 0)); assert.ok(deal('MAGIC').deck.some(c => c.kind === KIND.DOVES));
});
test('Avalanche and Cash in', () => {
  let [g] = table([]), all = still(g, [[0, -5, 1], [0, -7, 1]]); all.forEach(e => { e.ice = 5; }); toss(g, 'SNOWBALL', 0, [0, 0, -5]); run(g, 1.5); assert.ok(g.pulled.AVALANCHE);
  [g] = table([]); all = still(g, [[0, -5, 1]]); all[0].gilt = 3; toss(g, 'ANVIL', 0, [0, 0, -5]); assert.ok(g.pulled.CASHIN);
});
test('Clock cannot stop time for good', () => {
  const g = H.create({ random: rng(6) }); g.deck = [0, 1, 2, 3, 4].map(() => g.make(KIND.CLOCK, 4)); g.startWave(); let still = 0; for (let i = 0; i < 90 * 60 && g.fighting; i++) { if (g.clock > g.time) still++; const slot = g.hand.findIndex(Boolean); if (i % 45 === 0 && slot >= 0) g.throwCard(slot, [0, 4, 7], [0, 0, -5], 22); g.step(1 / 90); } assert.ok(still / 90 < 12.5, 'stopped for ' + still / 90);
});
test('a deck a level opens never holds a card that is still locked', () => {
  H.LEVELS.forEach((l, i) => l.decks.forEach(id => { let xp = 0; while (H.levelOf(xp).n < i + 2) xp += 5; const open = H.openTo(xp).kinds; for (const k of H.DECKS.find(d => d.id === id).cards) assert.ok(open.includes(k), id + ' has ' + H.KINDS[k].name); }));
});
test('dares cannot be cheated or blocked', () => {
  const steel = id => { const [g] = table([]); if (id) g.charms.push(id); still(g, [[0, -5, 1, 'steel']]); toss(g, 'ANVIL', 0, [0, 0, -5]); return g.tally.steel; }; assert.deepStrictEqual([steel(''), steel('OPENER')], [1, 1]);
  const g = H.create({ random: rng(1) }); g.charms.push('CAT'); g.sell('CAT'); assert.strictEqual(g.tally.charmed, 1);
  const b = H.create({ random: rng(1) }); b.wave = 3; b.chips = 500; b.stock(); assert.ok(b.wager(0)); assert.strictEqual(b.tally.bought, 0); b.startWave(); assert.strictEqual(b.tally.bought, 1);
});
test("today's waves do not depend on the deck you hold, and an old daily run keeps its hearts", () => {
  const wave = extra => { const g = H.create({ daily: 20261228, random: rng(1) }); g.openPack(); for (let i = 0; i < extra; i++) g.deck.push(g.make(0)); g.wave = 7; g.startWave(); return plain(g.queue.map(q => q.type)); }; assert.deepStrictEqual(wave(0), wave(5));
  const g = H.create({ daily: 20261228, start: 'RICH', random: rng(1) }); g.openPack(); g.startWave(); g.queue = []; run(g, 0.1); const h = H.create({ daily: 20261228, start: 'GLASS', random: rng(1) }); assert.ok(h.load(g.save())); assert.deepStrictEqual([h.hearts, h.most], [5, 5]);
});
test('storage that has been meddled with does not reach the screens', () => {
  assert.strictEqual(H.book(JSON.stringify({ v: 1, xp: 1, got: Array(600).fill(1), fave: 500 })).fave, -1);
  const g = H.create({ random: rng(1) }); g.openPack(); g.startWave(); g.queue = []; run(g, 0.1); const d = JSON.parse(g.save()); d.shelf = [{ what: 'chips', n: 5, free: 1 }]; assert.strictEqual(H.create({ random: rng(1) }).load(JSON.stringify(d)), false);
});
test('emptying the whole hand at once takes longer to come back than one card at a time', () => {
  const [g] = table([]); const waits = [0, 1, 2].map(i => { g.throwCard(i, [0, 4, 7], [0, 0, -9], 22); return g.wait[i] - g.time; }); assert.ok(waits[0] < waits[1] && waits[1] < waits[2]);
  run(g, 4); assert.ok(g.hand.every(Boolean)); g.throwCard(2, [0, 4, 7], [0, 0, -9], 22); assert.ok(Math.abs(g.wait[2] - g.time - waits[0]) < 1e-9, 'back to normal');
});
test('a kept run goes on with the upgrades it started with', () => {
  const g = H.create({ random: rng(3), perks: ['MORE'] }); g.wave = 3; g.stock(); const text = g.save(), seen = H.peek(text, 1); assert.deepStrictEqual(plain(seen.perks), plain(H.book(JSON.stringify({ perks: ['MORE'] })).perks));
  assert.strictEqual(H.peek('{"v":1}', 1).perks, undefined); assert.deepStrictEqual(plain(H.peek('{"perks":["<b>",4,"nope"]}', 1).perks), []);
});

test('the last dice of a wave do not hold it up', () => {
  for (const [wave, type, most] of [[4, 'die', H.PACE.settle + 0.5], [5, 'boss', H.PACE.settle + H.PACE.boss + 0.5]]) {
    const g = H.create({ random: rng(3), wide: 4 }); g.wave = wave - 1; g.startWave(); g.queue = []; g.enemies = []; const had = g.chips, e = g.spawn(type, 0, -6); e.hp = 0.5; g.hand[0] = g.make(KIND.BLAST); g.throwCard(0, [0, 4, 7], [0, 0, -6], 24);
    let gone = 0; for (let i = 0; i < 900 && g.fighting; i++) { g.step(1 / 90); if (!gone && !g.enemies.some(x => !x.dead)) gone = g.time; } assert.ok(!g.fighting && g.time - gone < most, type + ' took ' + (g.time - gone)); assert.ok(g.chips > had, 'and it still pays');
  }
});

test('first throw perk leaves starting cards alone, and rewards an opening attack', () => {
  const g = H.create({ random: rng(3), perks: ['BLAST'] });
  assert.ok(g.deck.every(c => c.kind === KIND.SLICE)); g.startWave();
  const throwOne = () => { g.hand[0] = g.make(KIND.SLICE); return g.throwCard(0, [0,4,7], [0,0,-5], 22).who.more; };
  assert.deepStrictEqual([throwOne(), throwOne()], [1, 0]); g.startWave(); assert.strictEqual(throwOne(), 1);
});
test('free picks offer a missing combo partner alongside a different card', () => {
  const g = H.create({ random: rng(3) }); g.deck = [g.make(KIND.FROST)]; g.startWave(); g.queue = []; g.enemies = []; run(g, .1);
  const [a,b] = g.shelf; assert.ok(H.partners(KIND.FROST).includes(a.card.kind)); assert.notStrictEqual(a.card.kind, b.card.kind);
});
test('empty and airborne coin pusher beds restore without spawning a new pile', () => {
  const empty = Push.create({ bed: [], random: rng(3) }); assert.strictEqual(empty.items.length, 0);
  empty.drop(0, Push.GOLD); const bed = empty.save(); assert.deepStrictEqual(plain(Push.bedOf(bed)), plain(bed));
  assert.deepStrictEqual(plain(Push.create({ bed, fed: empty.fed }).save()), plain(bed));
  const saved = H.book(JSON.stringify({ bedSaved: true, bed: [], deckNews: ['HOT','HOT','nope'] }));
  assert.ok(saved.bedSaved); assert.deepStrictEqual(plain(saved.deckNews), ['HOT']);
});
test('higher difficulty leaves more aiming time, and side bets pay more', () => {
  const one = H.create({ table: 1, random: rng(4) }), high = H.create({ table: H.TABLES.length, random: rng(4) });
  assert.ok(high.spawn('die',0).p[2] < one.spawn('die',0).p[2]);
  one.offer = 'CLOSE'; for (const [i,l] of one.terms().levels.entries()) assert.ok(l.win >= Math.floor(l.stake * [1.75,2.25,3][i]));
});
