'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadMothing } = require('./helpers/load-mothing.cjs');

const M = loadMothing();
const plain = v => JSON.parse(JSON.stringify(v));    // out of the vm's realm, so deepStrictEqual compares data alone
const DAY = 20814;                                   // 2026-12-27
const byName = name => M.SPECIES.find(s => s.name === name).id;
const card = (s, more) => ({ s, number: 0xE5E225, finish: 0, day: DAY, ...more });
const game = more => Object.assign(M.fresh(DAY), more);

// A run laid out by hand. on: { space: 'NAME' or { name, finish, up, age } }.
function sheet(on, more = {}) {
  const g = game();
  M.begin(g, 'UV', { day: DAY, seed: 1, practice: true });
  g.run.sheet = Array.from({ length: 8 }, (_, i) => { const m = on[i] && (typeof on[i] === 'string' ? { name: on[i] } : on[i]); return m ? { s: byName(m.name), number: 7, finish: m.finish || 0, up: m.up || 0, age: m.age || 0 } : null; });
  return Object.assign(g, { run: Object.assign(g.run, { day: day('HALF') }, more) });
}
const day = phase => { let d = DAY; while (M.moonOn(d).phase !== phase) d++; return d; };
// each space's light, with the moon chosen so that it adds nothing unless asked for
const lit = (on, more) => plain(M.count(sheet(on, { day: day('HALF'), ...more }).run).each);

test('every moth does what its card says', () => {
  const T = 'TWIG', nil = [0, 0, 0, 0, 0, 0, 0, 0], at = (o) => Object.assign([...nil], o);
  assert.deepStrictEqual(lit({ 1: 'EMBER', 2: 'EMBER' }), at({ 1: 8, 2: 4 }));
  assert.deepStrictEqual(lit({ 1: 'DUSK', 2: 'DUSK' }), at({ 1: 4, 2: 8 }));
  assert.deepStrictEqual(lit({ 0: 'ASH', 1: T, 4: 'ASH' }), at({ 0: 7, 1: 7, 4: 10 }), 'space 7 is beside space 0');
  assert.deepStrictEqual(lit({ 1: 'ACTIAS', 3: 'ASH', 5: 'LACE' })[1], 10);
  assert.deepStrictEqual(lit({ 1: 'BEACON', 0: T, 3: T }), at({ 1: 5, 0: 11, 3: 7 }), 'two of its five are the moon');
  assert.deepStrictEqual(lit({ 0: T, 1: 'SILK', 2: 'ECLIPSE' }), at({ 0: 7, 1: 7, 2: 4 }));
  assert.deepStrictEqual(lit({ 0: 'VEIL', 1: T, 7: T }), at({ 0: 2, 1: 14, 7: 7 }));
  assert.deepStrictEqual(lit({ 1: 'ECLIPSE' }, { hour: 6 })[1], 54);
  assert.deepStrictEqual(lit({ 1: 'LACE', 5: T })[1], 5);
  assert.deepStrictEqual(lit({ 0: T, 1: 'SORBET', 2: T })[1], 11);
  assert.deepStrictEqual(lit({ 0: T, 1: 'SORBET' })[1], 5);
  assert.deepStrictEqual(lit({ 1: 'MAZE', 3: 'LACE', 5: 'DUSK' })[1], 18);
  assert.deepStrictEqual(lit({ 1: 'MAZE', 3: 'LACE' })[1], 6);
  assert.deepStrictEqual(lit({ 1: 'WITCH', 2: T, 3: T }), at({ 1: 4, 2: 11, 3: 7 }));
  assert.deepStrictEqual(lit({ 0: T, 1: 'SUNSET', 2: T }), at({ 0: 14, 1: 5, 2: 14 }));
  assert.deepStrictEqual(lit({ 1: { name: 'PINE', up: 6 } })[1], 9);
  assert.strictEqual(M.count(sheet({ 1: 'ACTIAS' }, { day: day('FULL') }).run).total, 6, 'two more on its own moon');
});

test('finishes make a moth stronger', () => {
  const twig = (finish, i = 1) => lit({ [i]: { name: 'TWIG', finish } })[i];
  assert.deepStrictEqual([0, 1, 2, 3, 4, 5, 6, 7].map(f => twig(f)), [7, 9, 11, 13, 10, 7, 7, 14]);
  assert.strictEqual(twig(6, 2), 14, 'blacklight doubles in a corner');
});

test('places change the count as they say, and Frost stops the trouble', () => {
  const on = { 1: 'TWIG', 2: 'TWIG', 5: 'TWIG' };
  assert.deepStrictEqual(lit(on, { place: 'lake' }), [0, 7, 3, 0, 0, 14, 0, 0]);
  assert.deepStrictEqual(lit(on, { place: 'peaks' }), [0, 7, 0, 0, 0, 7, 0, 0]);
  assert.deepStrictEqual(lit(on, { place: 'birch' }), [0, 0, 7, 7, 0, 0, 7, 0]);
  assert.deepStrictEqual(lit({ ...on, 7: 'FROST' }, { place: 'birch' }), [0, 7, 7, 0, 0, 7, 0, 7]);
  assert.deepStrictEqual(lit({ ...on, 7: 'FROST' }, { place: 'peaks' })[2], 7);
  assert.strictEqual(lit({ 1: 'DUSK' }, { place: 'hollow' })[2], 12, 'blown into a corner, and it likes sugar');
  const need = place => M.need(sheet({}, { place, day: day('HALF') }).run);
  assert.deepStrictEqual([need('clearing'), need('coast'), need('firs')], [15, 18, 12]);
});

test('the count: too little light burns oil, and no oil puts the lantern out', () => {
  let g = sheet({ 1: 'TWIG' }, { day: day('HALF'), oil: 10 }), log = M.pass(g);
  assert.deepStrictEqual([log.total, log.need, log.short, g.run.oil, g.run.phase], [7, 15, 8, 2, 'path']);
  assert.strictEqual(g.run.paths.length, 2);
  g = sheet({ 1: 'TWIG' }, { day: day('HALF'), oil: 7 }); log = M.pass(g);
  assert.deepStrictEqual([log.out, g.run.phase, g.run.won, g.run.oil], [true, 'over', false, 0]);
  g = sheet({ 1: 'TWIG' }, { day: day('HALF'), oil: 8 }); M.pass(g);
  assert.strictEqual(g.run.phase, 'path', 'the last drop is enough');
  g = sheet({ 1: 'HONEY', 3: 'TWIG' }, { day: day('NEW'), oil: 1 }); M.pass(g);
  assert.strictEqual(g.run.phase, 'path', 'oil brought this hour counts');
  g = sheet({ 1: { name: 'TWIG', up: 900 } }, { hour: 6 }); M.pass(g);
  assert.deepStrictEqual([g.run.phase, g.run.won], ['over', true]);
});

test('after the count: Pine grows, Comet leaves, Sexton eats, bats take the brightest', () => {
  const after = (on, more) => { const g = sheet(on, { day: day('NEW'), oil: 900, ...more }); M.pass(g); return g.run; };
  assert.strictEqual(after({ 1: 'PINE' }).sheet[1].up, 2);
  assert.ok(after({ 1: 'COMET', 3: 'TWIG' }).sheet[1]);
  assert.strictEqual(after({ 1: { name: 'COMET', age: 1 }, 3: 'TWIG' }).sheet[1], null);
  const fed = after({ 7: 'SEXTON', 0: { name: 'TWIG', up: 5 } });
  assert.strictEqual(fed.sheet[0], null);
  assert.strictEqual(fed.sheet[7].up, 13, 'all the light its meal was making, moon and all');
  const bat = (on) => after(on, { place: 'graves' }).sheet.map(m => m && M.SPECIES[m.s].name);
  assert.deepStrictEqual(plain(bat({ 1: 'EMBER', 3: 'LACE' })), [null, null, null, 'LACE', null, null, null, null]);
  assert.deepStrictEqual(plain(bat({ 1: 'EMBER', 3: 'BURNET' })), [null, 'EMBER', null, null, null, null, null, null]);
  assert.deepStrictEqual(plain(bat({ 1: 'EMBER', 3: 'FROST' })), [null, 'EMBER', null, 'FROST', null, null, null, null]);
  assert.strictEqual(bat({ 1: { name: 'EMBER', finish: 4 }, 3: 'LACE' })[1], 'EMBER', 'not through cracked ice');
});

test('taking, moving and asking for new moths', () => {
  const g = game(); g.cards.push(card(0)); g.hung = [0];
  assert.ok(!M.begin(g, 'NEON', { day: DAY }));
  assert.ok(M.begin(g, 'UV', { day: DAY }));
  assert.deepStrictEqual([g.nights, g.no], [0, 1]);
  assert.ok(!M.begin(g, 'UV', { day: DAY }), 'one at a time');
  assert.ok(!M.hang(g, 0), 'the wall is fixed for the night');
  assert.strictEqual(g.run.sheet[1].s, 0, 'the wall starts on the sheet');
  assert.strictEqual(g.run.sheet.filter(Boolean).length, 2, 'and there are always at least two');
  const oil = g.run.oil, first = plain(g.run.offers);
  const twin = M.parse(JSON.stringify(g));             // a reload cannot fish for something better
  assert.ok(M.reroll(g) && M.reroll(twin));
  assert.notDeepStrictEqual(plain(g.run.offers), first);
  assert.deepStrictEqual(plain(g.run), plain(twin.run));
  assert.strictEqual(g.run.oil, oil - (M.moonOn(DAY).phase === 'HALF' ? 0 : 3));
  const want = g.run.offers[1];
  assert.ok(!M.take(g, 1, 8) && !M.take(g, 9, 0));
  assert.ok(M.take(g, 1, 0));
  assert.strictEqual(g.run.sheet[0], want);
  assert.ok(!M.take(g, 0, 2), 'one an hour');
  assert.ok(!M.reroll(g));
  assert.ok(M.move(g, 0, 1));
  assert.strictEqual(g.run.sheet[1], want);
  assert.strictEqual(g.run.sheet[0].s, 0);
  assert.ok(!M.move(g, 6, 1) && !M.move(g, 1, 8));
  assert.ok(!M.go(g, 0) && !M.keep(g, 1) && !M.quit(g), 'none of these belong to this moment');
});

test('the first night is a lesson that cannot go wrong if you follow it', () => {
  for (const phase of ['NEW', 'HALF', 'FULL']) for (const path of [0, 1]) {
    const g = game(), names = () => plain(g.run.offers.map(o => M.SPECIES[o.s].name));
    assert.ok(M.begin(g, 'WARM', { day: day(phase), teach: true }));
    assert.deepStrictEqual(names(), ['EMBER', 'DUSK', 'TWIG']);
    assert.ok(M.take(g, 0, 5));
    assert.ok(M.count(g.run).total >= M.need(g.run), phase + ': Ember by the lantern is enough');
    M.pass(g);
    assert.deepStrictEqual(plain(g.run.paths), ['heath', 'meadow']);
    const back = M.parse(JSON.stringify(g));
    M.go(g, path); M.go(back, path);
    assert.deepStrictEqual(plain(back.run), plain(g.run), 'a reload keeps the lesson going');
    assert.deepStrictEqual(names().slice(0, 3), ['BEACON', 'VEIL', 'ASH']);
    assert.strictEqual(g.run.offers.length, path ? 5 : 3, 'the meadow keeps its promise');
    M.take(g, 0, 4);
    assert.ok(M.count(g.run).total >= M.need(g.run), phase + ': so is Beacon between two');
    M.pass(g); M.go(g, 0);
    assert.ok(!M.lesson(g.run));
  }
});

test('the end: one moth is kept, in the finish the night earned or its own', () => {
  const end = (hour, won, light, finish = 0) => { const g = sheet({ 1: { name: 'TWIG', finish } }, { hour, won, light, phase: 'over', practice: false, day: day('HALF') }); return [M.keep(g, 1), g]; };
  assert.strictEqual(M.keep(sheet({ 1: 'TWIG' }, { phase: 'over', practice: false }), 2), null);
  assert.strictEqual(end(3, false, 5)[0].card.finish, 0);
  assert.strictEqual(end(4, false, 5)[0].card.finish, 1);
  assert.strictEqual(end(6, true, 130)[0].card.finish, 2);
  assert.strictEqual(end(6, true, 195)[0].card.finish, 3);
  assert.strictEqual(end(6, true, 195, 5)[0].card.finish, 5, 'gilt stays gilt');
  const [got, g] = end(6, true, 130);
  assert.ok(got.first && got.fresh);
  assert.deepStrictEqual([g.run, g.dawns, g.best, g.cards.length], [null, 1, 7, 1]);
  const p = sheet({ 1: 'TWIG' }, { phase: 'over', won: true });
  assert.strictEqual(M.keep(p, 1), null, 'practice leaves nothing');
  M.finish(p);
  assert.deepStrictEqual([p.dawns, p.best, p.nights], [0, 0, 1]);
});

test('each dawn makes later nights darker, up to a limit', () => {
  const need = dawns => { const g = game({ dawns }); M.begin(g, 'UV', { day: day('HALF') }); return M.need({ ...g.run, hour: 6 }); };
  assert.deepStrictEqual([need(0), need(1), need(10), need(50)], [130, 139, 221, 221]);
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

test('the wall: three cases, six stars, only moths you own', () => {
  const g = game({ cards: M.SPECIES.map(s => card(s.id)) }), up = n => M.hang(g, byName(n));
  assert.ok(up('SUNSET') && up('EMBER'));
  assert.ok(!up('FROST'), 'that would be seven stars');
  assert.ok(up('LACE') && !up('ASH'), 'and three cases');
  assert.ok(up('SUNSET'), 'again takes it down');
  assert.ok(up('FROST'));
  assert.ok(!M.hang(game(), 0));
});

test('bad saves are refused, and old ones keep their cards', () => {
  const good = game({ cards: [card(0)], hung: [0] });
  M.begin(good, 'UV', { day: DAY });
  assert.deepStrictEqual(plain(M.clean(good)), plain(good));
  const run = more => ({ ...good, run: { ...good.run, ...more } }), bad = m => run({ sheet: [m, null, null, null, null, null, null, null] });
  const broken = [
    null, 7, [], {}, { ...good, v: 3 }, { ...good, nights: 99 }, { ...good, nights: 1.5 }, { ...good, day: 'x' }, { ...good, cards: {} },
    { ...good, cards: [card(20)] }, { ...good, cards: [card(0, { finish: 8 })] }, { ...good, cards: [card(0, { number: '<img>' })] }, { ...good, cards: [null] },
    { ...good, hung: [4] }, { ...good, hung: [0, 0] }, { ...good, best: 8 }, { ...good, dawns: -1 }, { ...good, fast: 1 }, { ...good, run: undefined }, { ...good, run: [] },
    run({ lure: 'constructor' }), run({ place: '__proto__' }), run({ hour: 7 }), run({ oil: NaN }), run({ seed: '<img>' }), run({ phase: 'x' }), run({ paths: ['lake', 'firs'] }), run({ phase: 'path' }),
    run({ sheet: [] }), run({ sheet: Array(8) , phase: 'over' }), run({ offers: Array(9).fill(null) }), run({ dark: 11 }), bad({}), bad({ s: 0, number: 1, finish: 0, up: -1, age: 0 }), bad({ s: 20, number: 1, finish: 0, up: 0, age: 0 })
  ];
  broken.forEach((b, i) => assert.strictEqual(M.clean(b), null, 'case ' + i));
  assert.strictEqual(M.parse('{oops'), null);
  assert.deepStrictEqual(Object.keys(M.clean({ ...good, extra: '<script>' })).sort(), Object.keys(good).sort(), 'nothing unknown is carried through');
  const old = { v: 1, day: DAY, nights: 0, no: 4, cards: ['SUNSET', 'COMET', 'EMBER'].map(n => card(byName(n))), hung: ['SUNSET', 'COMET', 'EMBER'].map(byName), night: { day: DAY, no: 4, lure: 'UV', lit: 1, pace: 1 }, slow: true };
  const now = M.clean(old);
  assert.deepStrictEqual([now.v, now.cards.length, now.run, now.nights], [2, 3, null, 1], 'a night cut short is given back');
  assert.ok(M.wallStars(now) <= M.WALL_STARS);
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

// Two players. The plain one takes whatever adds most light now. The careful one also moves everything to fit first.
function night(g, careful) {
  const run = g.run, light = s => M.count(run, s).total;
  const settle = s => { let best = light(s); for (let on = careful; on;) { on = false; for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) { [s[a], s[b]] = [s[b], s[a]]; const v = light(s); if (v > best) { best = v; on = true; } else [s[a], s[b]] = [s[b], s[a]]; } } return best; };
  for (;;) {
    while (run.picks && run.offers.some(Boolean)) {
      let best = [-1];
      run.offers.forEach((o, i) => { if (o) for (let j = 0; j < 8; j++) { const s = run.sheet.slice(); s[j] = o; const v = light(s); if (v > best[0]) best = [v, i, j]; } });
      if (best[0] <= light(run.sheet)) break;
      M.take(g, best[1], best[2]);
    }
    settle(run.sheet); M.pass(g);
    if (run.phase === 'over') return run;
    M.go(g, run.oil % 2);
  }
}
test('nights are neither hopeless nor a walkover, and careful play is worth it', () => {
  const wins = (careful, more) => { let n = 0; for (let i = 0; i < 400; i++) { const g = game({ ...more }); M.begin(g, M.LURES[i % 3], { day: DAY + i, seed: i, practice: true }); n += night(g, careful).won; } return n / 400; };
  const rate = { plain: wins(false), careful: wins(true), late: wins(true, { dawns: 10, cards: ['SUNSET', 'LACE', 'EMBER'].map(n => card(byName(n), { finish: 3 })), hung: ['SUNSET', 'LACE', 'EMBER'].map(byName) }) };
  if (process.env.MOTHING_PACING) console.log(rate);
  assert.ok(rate.plain > 0.08 && rate.plain < 0.5, JSON.stringify(rate));
  assert.ok(rate.careful > rate.plain + 0.06 && rate.careful < 0.9, JSON.stringify(rate));
  assert.ok(rate.late > 0.25 && rate.late < 0.95, 'a full wall against the darkest nights: ' + JSON.stringify(rate));
});

test('filling the guide takes most of a month', () => {
  const fill = seed => {
    const g = M.fresh(DAY + seed * 37);
    for (let n = 1; n < 400; n++) {
      M.newDay(g, g.day + 1); M.begin(g, M.LURES[n % 3], { day: g.day }); night(g, true);
      const all = g.run.sheet.map((m, i) => [m, i]).filter(([m]) => m).sort(([a], [b]) => (M.copies(g, a.s) ? 0 : 10) + M.SPECIES[a.s].stars < (M.copies(g, b.s) ? 0 : 10) + M.SPECIES[b.s].stars ? 1 : -1);
      assert.ok(M.keep(g, all[0][1]));
      if (M.species(g) === M.SPECIES.length) return n;
    }
  };
  const nights = Array.from({ length: 60 }, (_, i) => fill(i + 1)).sort((a, b) => a - b)[30];
  if (process.env.MOTHING_PACING) console.log('nights to fill the guide', nights);
  assert.ok(nights >= 20 && nights <= 40, nights + ' nights');
});
