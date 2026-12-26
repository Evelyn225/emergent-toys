'use strict';
// Mothing's rules: no DOM, no storage, no clock of its own. mothing.html draws what this decides,
// and test/mothing-rules.test.cjs loads the same file into a node vm.
//
// Every number on a card does two jobs. In the wild it says how the moth behaves; on your wall it changes the night:
//   flame  bold moths come early and sit close to the light   -> every 7 flame hung brings one more visitor
//   moon   the phase it flies in                              -> flame and stay count double on a matching night
//   stay   how long it rests before leaving                   -> every visitor rests longer
//   stars  how rare it is                                     -> nothing, on purpose: rarity is for the shelf
//   number the individual: its foil pattern and markings      -> rebuilds that exact card from a link
const Mothing = (() => {
  const NIGHT = 60;                 // seconds from lighting the lantern to dawn
  const MAX_NIGHTS = 1;             // one night a night: they do not save up
  const HOOKS = 3;                  // cards you can hang on the wall
  const MIN_VISITORS = 5, MAX_VISITORS = 10, FLAME_PER_VISITOR = 7;
  const STAR_WEIGHT = [0, 10, 5, 2.2, 0.9];
  const LURES = ['WARM', 'UV', 'SUGAR'];
  const PHASES = ['NEW', 'HALF', 'FULL'];
  // The first four are a ladder: catching more of a species earns them. The rest only ever turn up by luck.
  const FINISHES = ['Plain', 'Foil frame', 'Foil sky', 'Cosmos', 'Cracked ice', 'Gilt', 'Blacklight', 'Full art'];
  const FINISH_ODDS = [0, 1 / 8, 1 / 25, 1 / 100, 1 / 40, 1 / 60, 1 / 80, 1 / 150];
  const FINISH_COPIES = [1, 2, 4, 7];
  const LUCKY = 4;                  // the first of the ones that cannot be earned
  const WORTH = [0, 1, 2, 5, 3, 4, 6, 7];      // which one a species shows off, lowest first

  // The order is the saved format: add new species at the end, never reorder or remove.
  const SPECIES = [
    ['EMBER',   1, 'WARM',  'ANY',  6, 20],
    ['DUSK',    1, 'SUGAR', 'ANY',  2, 30],
    ['ASH',     1, 'UV',    'ANY',  4, 24],
    ['PINE',    1, 'WARM',  'NEW',  4, 26],
    ['ACTIAS',  2, 'UV',    'FULL', 7, 16],
    ['HONEY',   2, 'SUGAR', 'HALF', 3, 24],
    ['BEACON',  2, 'WARM',  'HALF', 8, 14],
    ['FROST',   2, 'UV',    'NEW',  5, 18],
    ['SILK',    3, 'SUGAR', 'FULL', 2, 18],
    ['COMET',   3, 'UV',    'HALF', 9, 8],
    ['VEIL',    3, 'WARM',  'NEW',  6, 10],
    ['ECLIPSE', 4, 'SUGAR', 'NEW',  9, 6],
    ['TWIG',    1, 'WARM',  'ANY',  1, 30],
    ['LACE',    1, 'UV',    'ANY',  3, 26],
    ['BURNET',  1, 'SUGAR', 'ANY',  5, 22],
    ['SORBET',  2, 'WARM',  'FULL', 5, 20],
    ['SEXTON',  3, 'SUGAR', 'HALF', 7, 12],
    ['MAZE',    3, 'WARM',  'FULL', 8, 9],
    ['WITCH',   3, 'UV',    'NEW',  4, 14],
    ['SUNSET',  4, 'UV',    'FULL', 8, 7]
  ].map(([name, stars, lure, moon, flame, stay], id) => Object.freeze({ id, name, stars, lure, moon, flame, stay }));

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

  // ---------- the lantern ----------
  function lantern(hung, phase) {
    let flame = 0, stay = 0;
    for (const id of hung) {
      const s = SPECIES[id], k = s.moon === phase ? 2 : 1;
      flame += s.flame * k; stay += s.stay * k;
    }
    return {
      flame, stay,
      visitors: Math.min(MAX_VISITORS, MIN_VISITORS + Math.floor(flame / FLAME_PER_VISITOR)),
      calm: 1 + Math.min(1, stay / 150)
    };
  }

  const odds = (s, lure, phase) =>
    STAR_WEIGHT[s.stars] * (s.lure === lure ? 3 : 1) * (s.moon === 'ANY' ? 1 : s.moon === phase ? 3 : 0.15);

  function finishRoll(f) {
    for (let i = FINISHES.length - 1; i > 0; i--) if ((f -= FINISH_ODDS[i]) < 0) return i;
    return 0;
  }

  // Everyone who comes tonight, decided the moment the lantern is lit. The first five are the same however much flame is
  // hung: more flame only ever adds to the list.
  function visitors(night, hung) {
    const { phase } = moonOn(night.day), { visitors: count, calm } = lantern(hung, phase);
    const r = rng(hash(night.day + '/' + night.no + '/' + night.lure));
    const weights = SPECIES.map(s => odds(s, night.lure, phase)), total = weights.reduce((a, b) => a + b);
    const all = [];
    for (let i = 0; i < MAX_VISITORS; i++) {
      let roll = r() * total, k = 0;
      while (k < SPECIES.length - 1 && (roll -= weights[k]) > 0) k++;
      const f = r(), number = Math.floor(r() * 0x1000000);
      all.push({
        s: k, number,
        finish: finishRoll(f),
        spot: r(),                                  // where on the sheet it settles
        eager: r() * 9 + SPECIES[k].flame           // bold moths tend to come first
      });
    }
    const list = all.slice(0, count).sort((a, b) => b.eager - a.eager);
    list.forEach((v, i) => {
      v.arrive = 2 + i * 50 / (count - 1);
      v.leave = i === count - 1 ? NIGHT : Math.min(NIGHT, v.arrive + SPECIES[v.s].stay * calm);   // the last one waits for dawn
    });
    return list;
  }

  // ---------- a player's game ----------
  // cards: { s: species, number, finish, day }. hung: species ids. night: null, or the one in progress.
  const fresh = day => ({ v: 1, day, nights: MAX_NIGHTS, no: 0, cards: [], hung: [], night: null, slow: false });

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

  function light(state, lure, today, now) {
    if (state.night || state.nights < 1 || !LURES.includes(lure)) return false;
    state.nights--; state.no++;
    state.night = { day: today, no: state.no, lure, lit: Math.floor(now), pace: state.slow ? 2 : 1 };
    return true;
  }

  function clock(state, now) {      // seconds since the lantern was lit, 0 to 60
    const n = state.night;
    if (now < n.lit - 60000) n.lit = Math.floor(now);      // the clock was put back: start this night's minute again
    return Math.max(0, Math.min(NIGHT, (now - n.lit) / 1000 / n.pace));
  }

  const copies = (state, s) => state.cards.reduce((n, c) => n + (c.s === s), 0);
  const species = state => new Set(state.cards.map(c => c.s)).size;
  const rank = n => n >= 7 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0;
  // One card as it looks now: a lucky one keeps its own finish, any other climbs the ladder with its species.
  const finishOfCard = (state, c) => c.finish >= LUCKY ? c.finish : Math.max(c.finish, rank(copies(state, c.s)));
  // Every finish a species has been seen in, and the one it shows off in the guide.
  function finishes(state, s) {
    const n = copies(state, s), out = new Set();
    if (n) for (let f = 0; f <= rank(n); f++) out.add(f);
    for (const c of state.cards) if (c.s === s) out.add(c.finish);
    return [...out].sort((a, b) => a - b);
  }
  const finishOf = (state, s) => finishes(state, s).reduce((a, b) => WORTH[b] > WORTH[a] ? b : a, 0);

  function keep(state, index, now) {
    if (!state.night) return null;
    const t = clock(state, now), list = visitors(state.night, state.hung), v = list[index];
    if (!v || t < v.arrive || (t >= v.leave && t < NIGHT)) return null;
    const before = rank(copies(state, v.s)), first = copies(state, v.s) === 0;
    const card = { s: v.s, number: v.number, finish: v.finish, day: state.night.day };
    state.cards.push(card); state.night = null;
    return { card, first, copies: copies(state, v.s), before, now: rank(copies(state, v.s)), finish: finishOfCard(state, card) };
  }

  // Dawn: whoever is left is yours. Also settles a night that ran out while the page was closed.
  function dawn(state, now) {
    if (!state.night || clock(state, now) < NIGHT) return null;
    return keep(state, visitors(state.night, state.hung).length - 1, now);
  }

  function hang(state, s) {         // on if there is a free hook, off if it is already up
    if (state.night) return false;
    const at = state.hung.indexOf(s);
    if (at >= 0) { state.hung.splice(at, 1); return true; }
    if (state.hung.length >= HOOKS || !copies(state, s)) return false;
    state.hung.push(s);
    return true;
  }

  // ---------- untrusted input ----------
  // Local storage, pasted codes and links all come through here. Only plain numbers and known words get out, copied into
  // new objects, so nothing else in the input can reach the page.
  const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const MAX_DAY = 60000;            // the year 2134
  function cleanCard(c) {
    if (!c || !whole(c.s, 0, SPECIES.length - 1) || !whole(c.number, 0, 0xFFFFFF) || !whole(c.finish, 0, FINISHES.length - 1) || !whole(c.day, 0, MAX_DAY)) return null;
    return { s: c.s, number: c.number, finish: c.finish, day: c.day };
  }
  function clean(d) {
    if (!d || d.v !== 1 || !whole(d.day, 0, MAX_DAY) || !whole(d.nights, 0, 3) || !whole(d.no, 0, 1e6)) return null;
    if (!Array.isArray(d.cards) || d.cards.length > 20000 || !Array.isArray(d.hung) || d.hung.length > HOOKS) return null;
    const cards = d.cards.map(cleanCard);
    if (cards.includes(null)) return null;
    const hung = d.hung.slice();
    if (new Set(hung).size !== hung.length || !hung.every(s => cards.some(c => c.s === s))) return null;
    let night = null;
    if (d.night !== null) {
      const n = d.night;
      if (!n || !whole(n.day, 0, MAX_DAY) || !whole(n.no, 1, 1e6) || !LURES.includes(n.lure) || !whole(n.lit, 0, MAX_DAY * 864e5) || !whole(n.pace, 1, 2)) return null;
      night = { day: n.day, no: n.no, lure: n.lure, lit: n.lit, pace: n.pace };
    }
    return { v: 1, day: d.day, nights: Math.min(MAX_NIGHTS, d.nights), no: d.no, cards, hung, night, slow: d.slow === true };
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
    NIGHT, MAX_NIGHTS, HOOKS, LURES, PHASES, SPECIES, FINISHES, FINISH_ODDS, FINISH_COPIES, LUCKY, WORTH, FLAME_PER_VISITOR, MAX_VISITORS,
    rng, hash, dayOf, moonOn, nextMoon, lantern, odds, visitors, fresh, newDay, light, clock, copies, species, rank, finishes, finishOf, finishOfCard, keep, dawn, hang,
    cleanCard, clean, parse, toCode, fromCode, hex6, toLink, fromLink
  };
})();
