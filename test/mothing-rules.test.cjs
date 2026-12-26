'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadMothing } = require('./helpers/load-mothing.cjs');

const M = loadMothing();
const plain = v => JSON.parse(JSON.stringify(v));    // out of the vm's realm, so deepStrictEqual compares data alone
const DAY = 20814;                                   // 2026-12-27
const NOW = DAY * 864e5;
const byName = name => M.SPECIES.find(s => s.name === name).id;
const card = (s, more) => ({ s, number: 0xE5E225, finish: 0, day: DAY, ...more });
const game = more => Object.assign(M.fresh(DAY), more);

test('the same date, night and lure bring the same visitors', () => {
  const night = { day: DAY, no: 4, lure: 'UV' };
  assert.deepStrictEqual(plain(M.visitors(night, [])), plain(M.visitors(night, [])));
  for (const other of [{ day: DAY + 1 }, { no: 5 }, { lure: 'WARM' }])
    assert.notDeepStrictEqual(plain(M.visitors({ ...night, ...other }, [])), plain(M.visitors(night, [])));
});

test('more flame never removes a visitor', () => {
  const loads = [[], [byName('EMBER')], [byName('EMBER'), byName('BEACON')], [byName('ACTIAS'), byName('BEACON'), byName('COMET')]];
  for (let no = 1; no <= 200; no++) {
    let last = [];
    for (const hung of loads) {
      const seen = M.visitors({ day: DAY + no, no, lure: M.LURES[no % 3] }, hung).map(v => v.number);
      assert.ok(last.every(n => seen.includes(n)), 'night ' + no);
      last = seen;
    }
  }
});

test('visitors come in order, five to ten of them, and the last stays until dawn', () => {
  const heavy = ['ACTIAS', 'BEACON', 'COMET'].map(byName);
  for (let no = 1; no <= 300; no++) for (const hung of [[], heavy]) {
    const list = M.visitors({ day: DAY + no, no, lure: M.LURES[no % 3] }, hung);
    assert.ok(list.length >= 5 && list.length <= 10);
    list.forEach((v, i) => {
      assert.ok(v.leave > v.arrive && v.leave <= M.NIGHT);
      if (i) assert.ok(v.arrive > list[i - 1].arrive);
    });
    assert.strictEqual(list[list.length - 1].leave, M.NIGHT);
  }
});

test('each stat does its job: bold moths come earlier, stay is time on the sheet, lure and moon raise the odds', () => {
  const at = { bold: [], shy: [] };
  const seen = {};
  for (let no = 1; no <= 3000; no++) {
    const list = M.visitors({ day: DAY, no, lure: 'UV' }, []);
    list.forEach((v, i) => {
      const s = M.SPECIES[v.s];
      seen[s.name] = (seen[s.name] || 0) + 1;
      if (s.flame >= 6) at.bold.push(v.arrive);
      if (s.flame <= 3) at.shy.push(v.arrive);
      if (i < list.length - 1 && v.arrive + s.stay < M.NIGHT) assert.ok(Math.abs(v.leave - v.arrive - s.stay) < 1e-9);
    });
  }
  const mean = a => a.reduce((x, y) => x + y) / a.length;
  assert.ok(mean(at.bold) + 8 < mean(at.shy), 'bold ' + mean(at.bold) + ' shy ' + mean(at.shy));
  assert.ok(seen.ASH > seen.EMBER * 2.5, 'ASH prefers UV');
  const [actias] = M.SPECIES.filter(s => s.name === 'ACTIAS');
  assert.strictEqual(Math.round(M.odds(actias, 'UV', 'FULL') / M.odds(actias, 'UV', 'NEW')), 20);
});

test('hung moths: seven flame is one more visitor, stay calms, and a matching moon doubles both', () => {
  assert.strictEqual(M.lantern([], 'NEW').visitors, 5);
  assert.strictEqual(M.lantern([byName('ACTIAS')], 'NEW').visitors, 6);
  assert.strictEqual(M.lantern([byName('ACTIAS')], 'FULL').visitors, 7);
  assert.strictEqual(M.lantern([byName('ACTIAS')], 'FULL').stay, 32);
  assert.ok(M.lantern([byName('DUSK')], 'NEW').calm > M.lantern([byName('COMET')], 'NEW').calm);
});

test('the moon matches known dates', () => {
  const day = (y, m, d) => M.dayOf(new Date(y, m - 1, d, 21));
  for (const [y, m, d, phase] of [
    [2024, 4, 8, 'NEW'], [2017, 8, 21, 'NEW'], [2026, 8, 12, 'NEW'],       // solar eclipses
    [2025, 3, 14, 'FULL'], [2022, 11, 8, 'FULL'], [2026, 3, 3, 'FULL'],    // lunar eclipses
    [2025, 1, 6, 'HALF'], [2025, 1, 21, 'HALF']                            // quarters
  ]) assert.strictEqual(M.moonOn(day(y, m, d)).phase, phase, [y, m, d].join('-'));
  const next = M.nextMoon(DAY);
  assert.strictEqual(M.moonOn(DAY + next.nights).phase, next.phase);
  assert.strictEqual(M.moonOn(DAY + next.nights - 1).phase, M.moonOn(DAY).phase);
});

test('one night a night: a missed one is gone, and a clock put back grants nothing', () => {
  const g = game();
  assert.strictEqual(g.nights, 1);
  assert.strictEqual(M.newDay(g, DAY + 1), 0, 'an unused night is not added to');
  assert.strictEqual(g.nights, 1);
  g.nights = 0;
  assert.strictEqual(M.newDay(g, DAY + 1), 0);
  assert.strictEqual(M.newDay(g, DAY + 40), 1, 'a month away is still one night');
  g.nights = 0;
  assert.strictEqual(M.newDay(g, DAY + 39), 0);
  assert.strictEqual(M.newDay(g, DAY + 2), 0, 'corrected clock');
  assert.strictEqual(M.newDay(g, DAY + 3), 1, 'play goes on from the corrected date');
});

test('a night runs from noon to noon, so 1am belongs to the evening before', () => {
  const at = (d, h) => M.dayOf(new Date(2026, 11, d, h));
  assert.strictEqual(at(26, 12), DAY - 1);
  assert.strictEqual(at(26, 23), DAY - 1);
  assert.strictEqual(at(27, 1), DAY - 1);
  assert.strictEqual(at(27, 11), DAY - 1);
  assert.strictEqual(at(27, 12), DAY);
});

test('lighting spends a night, and nothing can be lit, hung or rerolled while one is burning', () => {
  const g = game({ cards: [card(0)] });
  assert.ok(M.light(g, 'WARM', DAY, NOW));
  assert.strictEqual(g.nights, 0);
  assert.ok(!M.light(g, 'UV', DAY, NOW));
  assert.ok(!M.hang(g, 0));
  const back = M.parse(JSON.stringify(g));           // a reload
  assert.strictEqual(M.clock(back, NOW + 20000), 20);
  assert.deepStrictEqual(plain(M.visitors(back.night, back.hung)), plain(M.visitors(g.night, g.hung)));
  assert.ok(!M.light(game({ nights: 0 }), 'UV', DAY, NOW));
  assert.ok(!M.light(game(), 'NEON', DAY, NOW));
});

test('only a moth that is on the sheet can be kept', () => {
  const g = game();
  M.light(g, 'UV', DAY, NOW);
  const list = M.visitors(g.night, g.hung), v = list[0];
  assert.strictEqual(M.keep(g, 0, NOW + (v.arrive - 1) * 1000), null, 'not here yet');
  assert.strictEqual(M.keep(g, 0, NOW + (v.leave + 0.1) * 1000), null, 'gone');
  assert.strictEqual(M.keep(g, 99, NOW + 5000), null);
  const got = M.keep(g, 0, NOW + (v.arrive + 1) * 1000);
  assert.deepStrictEqual(plain(got.card), { s: v.s, number: v.number, finish: v.finish, day: DAY });
  assert.ok(got.first);
  assert.strictEqual(g.night, null);
  assert.strictEqual(M.keep(g, 1, NOW + 9000), null, 'one a night');
});

test('doing nothing keeps the last visitor, even if the page was closed for days', () => {
  const g = game();
  M.light(g, 'SUGAR', DAY, NOW);
  const list = M.visitors(g.night, g.hung);
  assert.strictEqual(M.dawn(g, NOW + 59000), null);
  const got = M.dawn(g, NOW + 9 * 864e5);
  assert.strictEqual(got.card.number, list[list.length - 1].number);
  assert.strictEqual(got.card.day, DAY);
});

test('the slow option stretches the clock and changes nothing else', () => {
  const g = game({ slow: true }), h = game();
  M.light(g, 'UV', DAY, NOW); M.light(h, 'UV', DAY, NOW);
  assert.strictEqual(M.clock(g, NOW + 60000), 30);
  assert.deepStrictEqual(plain(M.visitors(g.night, [])), plain(M.visitors(h.night, [])));
});

test('a clock put back during a night cannot leave it stuck', () => {
  const g = game();
  M.light(g, 'UV', DAY, NOW);
  assert.strictEqual(M.clock(g, NOW - 400 * 864e5), 0);
  assert.strictEqual(M.clock(g, NOW - 400 * 864e5 + 60000), 60);
});

test('finishes rise at 2, 4 and 7 copies, and a lucky catch counts straight away', () => {
  const g = game();
  const seen = [];
  for (let i = 0; i < 8; i++) { g.cards.push(card(3)); seen.push(M.finishOf(g, 3)); }
  assert.deepStrictEqual(seen, [0, 1, 1, 2, 2, 2, 3, 3]);
  g.cards.push(card(5, { finish: 2 }));
  assert.strictEqual(M.finishOf(g, 5), 2);
  const rolls = M.FINISHES.map(() => 0);
  for (let no = 0; no < 20000; no++) for (const v of M.visitors({ day: DAY, no, lure: 'UV' }, [])) rolls[v.finish]++;
  rolls.slice(1).forEach((n, i) => { const f = i + 1; assert.ok(Math.abs(rolls[f] / 100000 / M.FINISH_ODDS[f] - 1) < 0.12, 'finish ' + f + ': ' + rolls[f]); });
});

test('a finish that only comes by luck stays on its own card, and the guide counts every one seen', () => {
  const g = game({ cards: [card(3), card(3, { finish: 6 })] });
  assert.deepStrictEqual(plain(M.finishes(g, 3)), [0, 1, 6]);
  assert.strictEqual(M.finishOf(g, 3), 6, 'the rarest is the one on show');
  assert.strictEqual(M.finishOfCard(g, g.cards[0]), 1, 'its neighbour only climbs the ladder');
  assert.strictEqual(M.finishOfCard(g, g.cards[1]), 6);
  assert.deepStrictEqual(plain(M.finishes(g, 4)), []);
  for (let i = 0; i < 40; i++) g.cards.push(card(4));
  assert.ok(M.finishOf(g, 4) < M.LUCKY, 'no number of copies earns one');
});

test('hanging: three hooks, only moths you own, and hanging again takes one down', () => {
  const g = game({ cards: [0, 1, 2, 3].map(s => card(s)) });
  assert.ok(!M.hang(g, 9));
  assert.ok(M.hang(g, 0) && M.hang(g, 1) && M.hang(g, 2));
  assert.ok(!M.hang(g, 3));
  assert.ok(M.hang(g, 1));
  assert.deepStrictEqual(plain(g.hung), [0, 2]);
});

test('bad saves are refused', () => {
  const good = game({ cards: [card(0)], hung: [0], night: { day: DAY, no: 1, lure: 'UV', lit: NOW, pace: 1 } });
  assert.deepStrictEqual(plain(M.clean(good)), plain(good));
  const broken = [
    null, 7, [], {}, { ...good, v: 2 }, { ...good, nights: 99 }, { ...good, nights: 1.5 }, { ...good, day: 'x' }, { ...good, cards: {} },
    { ...good, cards: [card(20)] }, { ...good, cards: [card(0, { finish: 8 })] }, { ...good, cards: [card(-1)] }, { ...good, cards: [card(0, { number: '<img>' })] },
    { ...good, cards: [null] }, { ...good, hung: [4] }, { ...good, hung: [0, 0] }, { ...good, hung: [0, 0, 0, 0] },
    { ...good, night: undefined }, { ...good, night: { ...good.night, lure: 'constructor' } }, { ...good, night: { ...good.night, lit: NaN } }
  ];
  broken.forEach((b, i) => assert.strictEqual(M.clean(b), null, 'case ' + i));
  assert.strictEqual(M.parse('{oops'), null);
  assert.deepStrictEqual(Object.keys(M.clean({ ...good, extra: '<script>' })), Object.keys(good), 'nothing unknown is carried through');
});

test('backup codes survive a round trip and a messy paste, and refuse a damaged one', () => {
  const g = game({ cards: [card(0), card(11, { finish: 3 })], hung: [11] });
  const code = M.toCode(g);
  assert.deepStrictEqual(plain(M.fromCode(code)), plain(g));
  assert.deepStrictEqual(plain(M.fromCode('  ' + code.slice(0, 20) + '\n' + code.slice(20) + ' ')), plain(g));
  for (const bad of ['', 'hello', code.slice(0, -9), code.slice(0, 30) + code.slice(34), null]) assert.strictEqual(M.fromCode(bad), null);
});

test('a link rebuilds the exact card, and refuses anything else', () => {
  const c = card(byName('ACTIAS'), { finish: 2 });
  assert.strictEqual(M.toLink(c), 'actias-2-E5E225-' + DAY);
  assert.deepStrictEqual(plain(M.fromLink(M.toLink(c))), c);
  for (const bad of ['', 'actias', 'nope-1-E5E225-20814', 'actias-8-E5E225-20814', 'actias-1-E5E22-20814', 'actias-1-E5E225-99999', 'actias-1-E5E225-20814<b>'])
    assert.strictEqual(M.fromLink(bad), null, bad);
});

// The pacing check. This player knows every species' stats from the first night and never misses, so a real one is slower.
test('a skilled player fills the guide in 28 to 45 nights', () => {
  const r = M.rng(7);
  function play(hangBy) {
    const g = M.fresh(DAY + Math.floor(r() * 3000));
    g.no = Math.floor(r() * 1e5);
    for (let n = 1; n < 400; n++) {
      const today = g.day + 1, { phase } = M.moonOn(today);
      M.newDay(g, today);
      const missing = M.SPECIES.filter(s => !M.copies(g, s.id));
      const hope = l => missing.reduce((a, s) => a + M.odds(s, l, phase) / s.stars, 0);
      const lure = [...M.LURES].sort((a, b) => hope(b) - hope(a))[0];
      const value = s => M.SPECIES[s][hangBy] * (M.SPECIES[s].moon === phase ? 2 : 1);
      g.hung = hangBy ? [...new Set(g.cards.map(c => c.s))].sort((a, b) => value(b) - value(a)).slice(0, 3) : [];
      M.light(g, lure, today, today * 864e5);
      const list = M.visitors(g.night, g.hung), worth = v => (M.copies(g, v.s) ? 0 : 10) + M.SPECIES[v.s].stars;
      let pick = list.length - 1, when = 60;         // hold out until the best one here is about to go, then take it if it is new
      for (const v of [...list].sort((a, b) => a.leave - b.leave)) {
        const t = v.leave - 0.1, here = list.filter(x => x.arrive <= t && x.leave > t).sort((a, b) => worth(b) - worth(a));
        if (here[0] === v && !M.copies(g, v.s)) { pick = list.indexOf(v); when = t; break; }
      }
      assert.ok(M.keep(g, pick, (today * 864e5) + when * 1000));
      if (M.species(g) === M.SPECIES.length) return n;
    }
    return 400;
  }
  const median = by => Array.from({ length: 400 }, () => play(by)).sort((a, b) => a - b)[200];
  const nights = { bare: median(null), flame: median('flame'), stay: median('stay') };
  for (const [k, n] of Object.entries(nights)) assert.ok(n >= 28 && n <= 45, k + ': ' + n + ' nights');
  assert.ok(nights.flame < nights.bare && nights.stay < nights.bare, 'hanging moths should help: ' + JSON.stringify(nights));
  assert.ok(Math.abs(nights.flame - nights.stay) <= 4, 'flame and stay should be a real choice: ' + JSON.stringify(nights));
  if (process.env.MOTHING_PACING) console.log(nights);
});
