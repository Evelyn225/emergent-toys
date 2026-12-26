'use strict';
// Mothing's rules: no DOM, no storage, no clock of its own. mothing.html draws what this decides,
// and test/mothing-rules.test.cjs loads the same file into a node vm.
//
// A run is one night of six hours. Eight spaces run clockwise round the lantern, so every moth has two neighbours:
//   0 1 2
//   7 * 3      odd spaces are by the lantern, even ones are corners
//   6 5 4
// Each hour you add a moth, then the sheet is counted. Too little light burns oil; no oil left and the lantern goes out.
const Mothing = (() => {
  const HOURS = 6, SPACES = 8;
  const MAX_NIGHTS = 1;             // one night a night: they do not save up
  const HOOKS = 3;                  // cards you can hang on the wall: they start every run with you
  const WALL_STARS = 6;             // and how many stars they may add up to
  const DARKEST = 10, DARKER = 0.07;     // each dawn you reach makes later nights need more light, up to this many times
  const OIL = 10, REROLL = 3;
  const NEED = [15, 28, 45, 66, 92, 130];
  const STAR_WEIGHT = [[0, 10, 4, 1, 0.2], [0, 9, 5, 1.6, 0.4], [0, 8, 6, 2.4, 0.7], [0, 6, 6, 3.4, 1.1], [0, 5, 6, 4, 1.6], [0, 4, 6, 5, 2.2]];   // by hour
  const LURES = ['WARM', 'UV', 'SUGAR'];
  const PHASES = ['NEW', 'HALF', 'FULL'];
  const FINISHES = ['Plain', 'Foil frame', 'Foil sky', 'Cosmos', 'Cracked ice', 'Gilt', 'Blacklight', 'Full art'];
  const FINISH_ODDS = [0, 1 / 14, 1 / 30, 1 / 90, 1 / 60, 1 / 60, 1 / 90, 1 / 160];
  const FINISH_DOES = ['', '+2 light.', '+4 light.', '+6 light.', '+3 light, and bats cannot take it.', '+3 oil every hour.', 'Counts double in a corner.', 'Counts double.'];
  const FINISH_LIGHT = [0, 2, 4, 6, 3, 0, 0, 0];
  const LUCKY = 4;                  // the first of the ones that lasting longer cannot earn
  const WORTH = [0, 1, 2, 5, 3, 4, 6, 7];      // which one a species shows off, lowest first
  const MOON_LIGHT = 2;             // extra light for a moth on its own phase

  // The order is the saved format: add new species at the end, never reorder or remove.
  // name, stars, lure, moon, light, what the card says (11 letters at most), what it does
  const SPECIES = [
    ['EMBER',   1, 'WARM',  'ANY',  4, 'LAMP +4',   '+4 light by the lantern.'],
    ['DUSK',    1, 'SUGAR', 'ANY',  4, 'CORNER +4',    '+4 light in a corner.'],
    ['ASH',     1, 'UV',    'ANY',  4, 'GAPS +3',   '+3 light for each empty space beside it.'],
    ['PINE',    1, 'WARM',  'NEW',  3, 'HOURLY +2',    'Gains 2 light for good every hour.'],
    ['ACTIAS',  2, 'UV',    'FULL', 4, 'PER UV +3',       '+3 light for every other UV moth.'],
    ['HONEY',   2, 'SUGAR', 'HALF', 4, '+3 OIL',          'Brings 3 oil every hour.'],
    ['BEACON',  2, 'WARM',  'HALF', 3, 'SIDES +4',        'Moths beside it get +4 light.'],
    ['FROST',   2, 'UV',    'NEW',  7, 'NO TROUBLE',   'No wind, rain, cold or bats while it is here.'],
    ['SILK',    3, 'SUGAR', 'FULL', 0, 'COPIES',    'As bright as the brighter moth beside it.'],
    ['COMET',   3, 'UV',    'HALF', 20, '2 HOURS',  'Leaves after two hours.'],
    ['VEIL',    3, 'WARM',  'NEW',  2, 'NEXT X2',     'The next moth clockwise counts double.'],
    ['ECLIPSE', 4, 'SUGAR', 'NEW',  4, 'DAWN +50',   '+50 light in the last hour.'],
    ['TWIG',    1, 'WARM',  'ANY',  7, 'A TWIG',     'Does nothing. It is only bright.'],
    ['LACE',    1, 'UV',    'ANY',  3, 'EACH +1',     '+1 light for every moth on the sheet.'],
    ['BURNET',  1, 'SUGAR', 'ANY',  5, 'BAT BAIT',    'Bats take it first, and leave 12 oil.'],
    ['SORBET',  2, 'WARM',  'FULL', 5, 'PAIRED +6',   '+6 light with a moth on both sides.'],
    ['SEXTON',  3, 'SUGAR', 'HALF', 9, 'EATS NEXT',   'After the hour it eats the next moth clockwise and keeps its light for good.'],
    ['MAZE',    3, 'WARM',  'FULL', 6, '3 LURES X3',  'Counts three times if Warm, UV and Sugar moths are all here.'],
    ['WITCH',   3, 'UV',    'NEW',  4, 'CORNERS +4',      'Every moth in a corner gets +4 light, itself too.'],
    ['SUNSET',  4, 'UV',    'FULL', 5, 'SIDES X2',        'Moths beside it count double.']
  ].map(([name, stars, lure, moon, light, short, does], id) => Object.freeze({ id, name, stars, lure, moon, light, short, does }));
  const ID = Object.fromEntries(SPECIES.map(s => [s.name, s.id]));

  // Where the moths come from each hour. good and bad are shown before you choose.
  const PLACES = {
    clearing: { good: '', bad: '' },
    heath:    { good: 'You find 8 oil.', bad: '', oil: 8 },
    birch:    { good: 'You find 20 oil.', bad: 'Wind moves every moth one space clockwise.', oil: 20, wind: true },
    lake:     { good: 'The bottom space counts double.', bad: 'Rain halves the corners.', bottom: true, rain: true },
    graves:   { good: 'Take two moths this hour.', bad: 'A bat takes your brightest moth afterwards.', picks: 2, bat: true },
    coast:    { good: 'Every moth wears a rare finish.', bad: 'Needs 20% more light.', rare: true, need: 1.2 },
    meadow:   { good: 'Five moths to choose from.', bad: '', offers: 5 },
    peaks:    { good: 'Only moths with 3 stars or more.', bad: 'Cold: corners make no light.', stars: 3, cold: true },
    firs:     { good: 'Needs 20% less light.', bad: 'Only two moths to choose from.', offers: 2, need: 0.8 },
    hollow:   { good: 'Sugar moths get +4 light.', bad: 'Wind moves every moth one space clockwise.', sugar: true, wind: true }
  };
  const PLACE_NAMES = Object.keys(PLACES);
  const MOON_RULE = {
    NEW:  'Corners get +1 light.',
    HALF: 'The first new choice each hour is free.',
    FULL: 'One more moth to choose from, but needs 10% more light.'
  };

  // ---------- chance ----------
  function rng(seed) {              // mulberry32
    let s = seed | 0;
    return () => {
      s = s + 0x6D2B79F5 | 0;
      let t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hash(text) {             // FNV-1a
    let h = 0x811C9DC5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    return h >>> 0;
  }

  // ---------- days and the moon ----------
  // A night is a whole number: the local date of its evening, counted from 1970. It runs from noon to noon, so playing at
  // 11pm and again at 1am is still the same night.
  const dayOf = date => Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5) - (date.getHours() < 12 ? 1 : 0);
  const SYNODIC = 29.530588853, NEW_MOON = Date.UTC(2000, 0, 6, 18, 14) / 864e5;
  function moonOn(day) {            // turn: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter
    const turns = (day + 0.875 - NEW_MOON) / SYNODIC, turn = turns - Math.floor(turns);
    const phase = turn < 0.125 || turn >= 0.875 ? 'NEW' : turn >= 0.375 && turn < 0.625 ? 'FULL' : 'HALF';
    return { turn, phase };
  }
  function nextMoon(day) {          // the next change of phase, and how many nights off it is
    const now = moonOn(day).phase;
    for (let n = 1; n < 20; n++) { const p = moonOn(day + n).phase; if (p !== now) return { phase: p, nights: n }; }
  }

  // ---------- a run ----------
  // moth: { s, number, finish, up: light gained for good, age: hours counted }.
  // run: { seed, day, dark, practice, lure, hour, oil, place, rolls, picks, offers, sheet, phase, paths, won, light }.
  // phase: 'sheet' while you arrange, 'path' while you choose where to look next, 'over' at the end.
  // Every random thing comes from the seed, the hour and what it is for, so a reload can never change it.
  const chance = (run, what) => rng(hash(run.seed + '/' + run.hour + '/' + what));
  const moonOf = run => moonOn(run.day).phase;

  function finishRoll(f) {
    for (let i = FINISHES.length - 1; i > 0; i--) if ((f -= FINISH_ODDS[i]) < 0) return i;
    return 0;
  }
  function someone(r, weights, finish) {
    let roll = r() * weights.reduce((a, b) => a + b), k = 0;
    while (k < weights.length - 1 && (roll -= weights[k]) > 0) k++;
    while (!weights[k]) k--;
    const f = r(), number = Math.floor(r() * 0x1000000);
    return { s: k, number, finish: finish ? LUCKY + Math.floor(f * 4) : finishRoll(f), up: 0, age: 0 };
  }
  // The first night is a lesson, marked by an l in its seed: its first two hours always bring moths that show one idea each.
  // Hour one is about which space (by the lantern, or a corner), hour two about who sits beside whom.
  const LESSON = [['EMBER', 'DUSK', 'TWIG'], ['BEACON', 'VEIL', 'ASH']];
  const lesson = run => run.seed[0] === 'l' && run.hour <= LESSON.length;
  function deal(run) {              // who turns up to choose from
    const place = PLACES[run.place], r = chance(run, 'offers' + run.rolls), out = [], stars = STAR_WEIGHT[run.hour - 1];
    const n = Math.min(5, (place.offers || 3) + (moonOf(run) === 'FULL' && !lesson(run) ? 1 : 0));
    if (lesson(run) && !run.rolls) for (const name of LESSON[run.hour - 1]) out.push({ s: ID[name], number: Math.floor(r() * 0x1000000), finish: 0, up: 0, age: 0 });
    while (out.length < n) {
      const weights = SPECIES.map(s => out.some(o => o.s === s.id) || s.stars < (place.stars || 0) ? 0 : stars[s.stars] * (s.lure === run.lure ? 2 : 1));
      out.push(someone(r, weights, place.rare));
    }
    run.offers = out; run.picks = place.picks || 1;
  }
  function begin(state, lure, { day, seed, practice = false, teach = false }) {
    if (state.run || !LURES.includes(lure) || !practice && state.nights < 1) return false;
    if (!practice) { state.nights--; state.no++; }
    const run = { seed: (teach ? 'l' : '') + (practice ? 'p' + (seed >>> 0) : day + '-' + state.no), day, dark: Math.min(DARKEST, state.dawns), practice, lure, hour: 1, oil: OIL, place: 'clearing', rolls: 0, picks: 1, offers: [], sheet: Array(SPACES).fill(null), phase: 'sheet', paths: [], won: false, light: 0 };
    const own = state.hung.map(s => { const c = shown(state, s); return { s, number: c.number, finish: c.finish, up: 0, age: 0 }; }), r = chance(run, 'guests');
    if (teach) for (const n of ['TWIG', 'PINE']) if (own.length < 2 && !own.some(o => o.s === ID[n])) own.push({ s: ID[n], number: Math.floor(r() * 0x1000000), finish: 0, up: 0, age: 0 });
    while (own.length < 2) own.push({ ...someone(r, SPECIES.map(s => s.stars === 1 && !own.some(o => o.s === s.id) ? 1 : 0)), finish: 0 });
    own.forEach((m, i) => { run.sheet[[1, 3, 5][i]] = m; });
    deal(run); state.run = run;
    return true;
  }

  const need = run => Math.round(NEED[run.hour - 1] * (PLACES[run.place].need || 1) * (1 + DARKER * run.dark) * (moonOf(run) === 'FULL' ? 1.1 : 1));
  const calm = sheet => sheet.some(m => m && m.s === ID.FROST);
  const blown = (run, sheet) => PLACES[run.place].wind && !calm(sheet) ? sheet.map((_, i) => sheet[(i + 7) % 8]) : sheet.slice();

  // What every space makes this hour. Additions first, then doubling, then Silk, which looks at the finished numbers.
  function count(run, sheet = run.sheet) {
    const at = blown(run, sheet), place = PLACES[run.place], safe = calm(at), phase = moonOf(run), n = at.filter(Boolean).length;
    const is = (i, name) => { const m = at[(i + 8) % 8]; return !!m && m.s === ID[name]; };
    const witches = at.filter(m => m && m.s === ID.WITCH).length, lures = new Set(at.filter(Boolean).map(m => SPECIES[m.s].lure)).size, uv = at.filter(m => m && SPECIES[m.s].lure === 'UV').length;
    const add = at.map((m, i) => {
      if (!m) return 0;
      const s = SPECIES[m.s], corner = i % 2 === 0, left = at[(i + 7) % 8], right = at[(i + 1) % 8];
      let v = s.light + m.up + FINISH_LIGHT[m.finish] + (s.moon === phase ? MOON_LIGHT : 0);
      if (s.name === 'EMBER' && !corner || s.name === 'DUSK' && corner) v += 4;
      if (s.name === 'ASH') v += (left ? 0 : 3) + (right ? 0 : 3);
      if (s.name === 'ACTIAS') v += (uv - 1) * 3;
      if (s.name === 'LACE') v += n;
      if (s.name === 'SORBET' && left && right) v += 6;
      if (s.name === 'ECLIPSE' && run.hour === HOURS) v += 50;
      v += (is(i - 1, 'BEACON') ? 4 : 0) + (is(i + 1, 'BEACON') ? 4 : 0);
      if (corner) v += witches * 4 + (phase === 'NEW' ? 1 : 0);
      if (place.sugar && s.lure === 'SUGAR') v += 4;
      return v;
    });
    const times = at.map((m, i) => {
      if (!m) return 0;
      const corner = i % 2 === 0;
      return (m.s === ID.MAZE && lures === 3 ? 3 : 1) * (is(i - 1, 'VEIL') ? 2 : 1) * (is(i - 1, 'SUNSET') ? 2 : 1) * (is(i + 1, 'SUNSET') ? 2 : 1)
        * (m.finish === 7 || m.finish === 6 && corner ? 2 : 1) * (place.bottom && i === 5 ? 2 : 1) * (corner && place.rain && !safe ? 0.5 : 1) * (corner && place.cold && !safe ? 0 : 1);
    });
    const made = at.map((m, i) => m && m.s !== ID.SILK ? Math.floor(add[i] * times[i]) : 0);
    const each = at.map((m, i) => m && m.s === ID.SILK ? Math.floor((add[i] + Math.max(made[(i + 7) % 8], made[(i + 1) % 8])) * times[i]) : made[i]);
    return { at, each, total: each.reduce((a, b) => a + b), need: need(run) };
  }
  // Who the bat will take: a Burnet if there is one, else the brightest it can carry off. -1 for nobody.
  function batAt(run, { at, each }) {
    if (!PLACES[run.place].bat || calm(at)) return -1;
    const bait = at.findIndex(m => m && m.s === ID.BURNET && m.finish !== 4);
    if (bait >= 0) return bait;
    return at.reduce((b, m, i) => m && m.finish !== 4 && (b < 0 || each[i] > each[b]) ? i : b, -1);
  }

  // ---- what you can do while the hour waits
  const arranging = state => !!state.run && state.run.phase === 'sheet';
  function take(state, offer, space) {       // put an offered moth in a space; whoever was there leaves
    const run = state.run;
    if (!arranging(state) || run.picks < 1 || !run.offers[offer] || !(space >= 0 && space < SPACES)) return false;
    run.sheet[space] = run.offers[offer]; run.offers[offer] = null; run.picks--;
    if (!run.picks) run.offers = [];
    return true;
  }
  function move(state, from, to) {           // swapping is free
    if (!arranging(state) || from === to || !state.run.sheet[from] || !(to >= 0 && to < SPACES)) return false;
    const s = state.run.sheet; [s[from], s[to]] = [s[to], s[from]];
    return true;
  }
  const rerollCost = run => moonOf(run) === 'HALF' && run.rolls === 0 ? 0 : REROLL;
  function reroll(state) {
    const run = state.run;
    if (!arranging(state) || !run.offers.length || run.offers.includes(null) || run.oil < rerollCost(run)) return false;
    run.oil -= rerollCost(run); run.rolls++; deal(run);
    return true;
  }
  // The hour passes. Returns what happened, in order, for the page to act out.
  function pass(state) {
    const run = state.run;
    if (!arranging(state) || !run.sheet.some(Boolean)) return null;
    const got = count(run), { at, each, total } = got, bat = batAt(run, got), gone = [], before = run.oil;
    const brought = at.reduce((n, m) => n + (m && m.s === ID.HONEY ? 3 : 0) + (m && m.finish === 5 ? 3 : 0), 0), short = Math.max(0, got.need - total);
    const log = { ...got, before, brought, short, gone, hour: run.hour, out: short > before + brought };
    run.light = total; run.sheet = at.slice(); run.offers = []; run.picks = 0;
    run.oil = Math.max(0, before + brought - short);
    if (log.out || run.hour === HOURS) { run.phase = 'over'; run.won = !log.out; return log; }
    if (bat >= 0) { gone.push({ i: bat, why: 'bat' }); if (at[bat].s === ID.BURNET) { run.oil += 12; log.poison = true; } run.sheet[bat] = null; }
    at.forEach((m, i) => {
      if (!m || run.sheet[i] !== m) return;
      m.age++;
      if (m.s === ID.PINE) m.up += 2;
      if (m.s === ID.SEXTON) { const j = (i + 1) % 8, food = run.sheet[j]; if (food && food.s !== ID.SEXTON) { m.up += each[j]; run.sheet[j] = null; gone.push({ i: j, why: 'eaten' }); } }
    });
    run.sheet.forEach((m, i) => { if (m && m.s === ID.COMET && m.age >= 2) { run.sheet[i] = null; gone.push({ i, why: 'left' }); } });
    const r = chance(run, 'paths'), names = PLACE_NAMES.slice(1).filter(p => p !== run.place && !(PLACES[p].bat && run.hour === HOURS - 1)), one = names.splice(Math.floor(r() * names.length), 1)[0];
    run.paths = [one, names[Math.floor(r() * names.length)]]; run.phase = 'path';
    if (lesson(run) && run.hour === 1) run.paths = ['heath', 'meadow'];      // two with no catch
    return log;
  }
  function go(state, i) {
    const run = state.run;
    if (!run || run.phase !== 'path' || !run.paths[i]) return false;
    run.place = run.paths[i]; run.paths = []; run.hour++; run.rolls = 0; run.oil += PLACES[run.place].oil || 0; run.phase = 'sheet';
    deal(run);
    return true;
  }

  // ---- the end: one moth becomes a card, in the finish it wore or the one the night earned, whichever is better
  const earned = run => run.won ? (run.light >= need(run) * 1.5 ? 3 : 2) : run.hour >= 4 ? 1 : 0;
  const keepFinish = (run, m) => m.finish >= LUCKY ? m.finish : Math.max(m.finish, earned(run));
  function keep(state, i) {
    const run = state.run, m = run && run.phase === 'over' && !run.practice && run.sheet[i];
    if (!m) return null;
    const card = { s: m.s, number: m.number, finish: keepFinish(run, m), day: run.day }, seen = finishes(state, m.s);
    state.cards.push(card); finish(state);
    return { card, first: !seen.length, fresh: !seen.includes(card.finish), copies: copies(state, m.s) };
  }
  function finish(state) {
    const run = state.run;
    if (!run.practice) { state.best = Math.max(state.best, run.won ? HOURS + 1 : run.hour); if (run.won) state.dawns++; }
    state.run = null;
  }
  const quit = state => { if (!state.run || !state.run.practice) return false; state.run = null; return true; };   // only practice can be dropped

  // ---------- a player's game ----------
  // cards: { s: species, number, finish, day }. hung: species ids on the wall. run: null, or the one in progress.
  // best: the furthest hour reached, 7 for dawn. dawns: how many nights were won.
  const fresh = day => ({ v: 2, day, nights: MAX_NIGHTS, no: 0, cards: [], hung: [], run: null, best: 0, dawns: 0, fast: false });

  function newDay(state, today) {   // returns how many nights were added
    if (today <= state.day) {
      // A clock put back never grants a night. If it was badly wrong before, count from the corrected date.
      if (today < state.day - 2) state.day = today;
      return 0;
    }
    const before = state.nights;
    state.nights = Math.min(MAX_NIGHTS, before + today - state.day);
    state.day = today;
    return state.nights - before;
  }
  const copies = (state, s) => state.cards.reduce((n, c) => n + (c.s === s), 0);
  const species = state => new Set(state.cards.map(c => c.s)).size;
  const finishes = (state, s) => [...new Set(state.cards.filter(c => c.s === s).map(c => c.finish))].sort((a, b) => a - b);
  const shown = (state, s) => state.cards.filter(c => c.s === s).reduce((a, b) => WORTH[b.finish] > WORTH[a.finish] ? b : a);     // the card a species shows off

  const wallStars = state => state.hung.reduce((n, s) => n + SPECIES[s].stars, 0);
  function hang(state, s) {         // on if there is a free case, off if it is already up
    if (state.run) return false;
    const at = state.hung.indexOf(s);
    if (at >= 0) { state.hung.splice(at, 1); return true; }
    if (state.hung.length >= HOOKS || !copies(state, s) || wallStars(state) + SPECIES[s].stars > WALL_STARS) return false;
    state.hung.push(s);
    return true;
  }

  // ---------- saves, backup codes and links: none of it is trusted ----------
  const whole = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi, yes = v => v === true || v === false, plain = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const LAST_DAY = 60000;      // the year 2134
  function cleanCard(c) {
    if (!plain(c) || !whole(c.s, 0, SPECIES.length - 1) || !whole(c.number, 0, 0xFFFFFF) || !whole(c.finish, 0, FINISHES.length - 1) || !whole(c.day, 0, LAST_DAY)) return null;
    return { s: c.s, number: c.number, finish: c.finish, day: c.day };
  }
  const goodMoth = m => plain(m) && whole(m.s, 0, SPECIES.length - 1) && whole(m.number, 0, 0xFFFFFF) && whole(m.finish, 0, FINISHES.length - 1) && whole(m.up, 0, 1e6) && whole(m.age, 0, HOURS);
  const moth = m => ({ s: m.s, number: m.number, finish: m.finish, up: m.up, age: m.age });
  function cleanRun(r) {
    const list = (a, n) => Array.isArray(a) && a.length <= n && Array.from(a).every(m => m === null || goodMoth(m));
    if (!plain(r) || typeof r.seed !== 'string' || !/^l?p?\d{1,10}(-\d{1,7})?$/.test(r.seed) || !whole(r.day, 0, LAST_DAY) || !whole(r.dark, 0, DARKEST) || !yes(r.practice) || !LURES.includes(r.lure) || !whole(r.hour, 1, HOURS) || !whole(r.oil, 0, 1e5)) return null;
    if (!PLACE_NAMES.includes(r.place) || !whole(r.rolls, 0, 1e5) || !whole(r.picks, 0, 2) || !list(r.offers, 5) || !list(r.sheet, SPACES) || r.sheet.length !== SPACES || !['sheet', 'path', 'over'].includes(r.phase) || !yes(r.won) || !whole(r.light, 0, 1e9)) return null;
    if (!Array.isArray(r.paths) || r.paths.length !== (r.phase === 'path' ? 2 : 0) || !r.paths.every(p => PLACE_NAMES.includes(p)) || r.phase === 'over' && !r.sheet.some(Boolean)) return null;
    const copy = a => Array.from(a, m => m && moth(m));
    return { seed: r.seed, day: r.day, dark: r.dark, practice: r.practice, lure: r.lure, hour: r.hour, oil: r.oil, place: r.place, rolls: r.rolls, picks: r.picks, offers: copy(r.offers), sheet: copy(r.sheet), phase: r.phase, paths: r.paths.slice(), won: r.won, light: r.light };
  }
  function clean(d) {               // a checked copy with only known fields, or null
    if (!plain(d) || d.v !== 1 && d.v !== 2 || !whole(d.day, 0, LAST_DAY) || !whole(d.nights, 0, 3) || !whole(d.no, 0, 1e6)) return null;
    if (!Array.isArray(d.cards) || d.cards.length > 1e5 || !Array.isArray(d.hung) || d.hung.length > HOOKS) return null;
    const cards = Array.from(d.cards, cleanCard);
    if (cards.includes(null)) return null;
    if (new Set(d.hung).size !== d.hung.length || !d.hung.every(s => d.cards.some(c => c.s === s))) return null;
    const out = { ...fresh(d.day), nights: Math.min(MAX_NIGHTS, d.nights), no: d.no, cards, hung: d.hung.slice() };
    while (wallStars(out) > WALL_STARS) out.hung.pop();       // from before there was a limit
    if (d.v === 1) { if (d.night) out.nights = 1; return out; }      // from before runs: the cards carry over, a night half played does not
    if (!whole(d.best, 0, HOURS + 1) || !whole(d.dawns, 0, 1e6) || !yes(d.fast) || d.run === undefined) return null;
    out.run = d.run === null ? null : cleanRun(d.run);
    if (d.run !== null && !out.run) return null;
    return Object.assign(out, { best: d.best, dawns: d.dawns, fast: d.fast });
  }

  function parse(json) {
    try { return clean(JSON.parse(json)); } catch (e) { return null; }
  }

  // A backup code is the save as text, with a checksum so a half-copied one is refused instead of half-loaded.
  function toCode(state) {
    const body = btoa(JSON.stringify(state)).replace(/=+$/, '');
    return 'MOTH1.' + body + '.' + hash(body).toString(36);
  }
  function fromCode(text) {
    const m = /^MOTH1\.([A-Za-z0-9+/]+)\.([a-z0-9]+)$/.exec(String(text).replace(/\s+/g, ''));
    if (!m || hash(m[1]).toString(36) !== m[2]) return null;
    try { return parse(atob(m[1])); } catch (e) { return null; }
  }

  // A link carries one card: species, finish, number, day.
  const hex6 = n => n.toString(16).toUpperCase().padStart(6, '0');
  const toLink = c => [SPECIES[c.s].name.toLowerCase(), c.finish, hex6(c.number), c.day].join('-');
  function fromLink(text) {
    const m = /^([a-z]{1,12})-([0-7])-([0-9A-F]{6})-(\d{1,5})$/i.exec(text);
    if (!m) return null;
    return cleanCard({ s: SPECIES.findIndex(s => s.name === m[1].toUpperCase()), finish: +m[2], number: parseInt(m[3], 16), day: +m[4] });
  }

  return {
    HOURS, SPACES, HOOKS, WALL_STARS, DARKEST, DARKER, OIL, REROLL, NEED, LURES, PHASES, FINISHES, FINISH_ODDS, FINISH_DOES, LUCKY, WORTH, SPECIES, ID, PLACES, MOON_RULE, MOON_LIGHT,
    lesson, rng, hash, dayOf, moonOn, nextMoon, moonOf, begin, need, count, batAt, take, move, reroll, rerollCost, pass, go, earned, keepFinish, keep, finish, quit,
    fresh, newDay, copies, species, finishes, shown, hang, wallStars, clean, parse, toCode, fromCode, toLink, fromLink
  };
})();
