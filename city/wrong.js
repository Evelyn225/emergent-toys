// ===== wrongness: how far things have gone wrong round you, 0 to 100. Nobody in the city will ever admit to it, and
// nothing in the game says it's there (dev tools aside). It's dormant till something wakes it (the backrooms, being
// revived on a policy, or a bad night), goes up with what you do, and falls 4 a day, but never below `base`, which climbs a
// quarter as fast: so it fades, and never quite goes.
// What it does is small and rare. A day has one oddity in it, or none (two, past 50): wrongPlan says which, the same
// all day, and each thing that could go odd asks wrongMay first and says wrongSpend once it has. Pure: wrong-ui.js has
// the two you see in the street.
const wrong = { level: 0, base: 0, woke: false, day: 0, seed: 1, visit: null, spent: { day: -1, kinds: [] }, paper: null };
const WRONG_FADE = 4, WRONG_BASE_MAX = 30, WRONG_WATCH_HOURS = 6;
const WRONG_UP = { backrooms: 10, backroomsAgain: 3, watch: 2, revivedBasic: 12, revivedPlus: 6, revivedPremium: 9, shop: 5, extra: 10, sleep: 8, kidney: 6, spare: 8, tenant: 8 }; // (revived: policy.js; shop: backroom-shop-ui.js. extra: extra-floor-ui.js. sleep: bad-sleep.js. kidney: kidney.js. spare: spare-you.js)
const WRONG_WAKES = new Set(['backrooms', 'revivedBasic', 'revivedPlus', 'revivedPremium', 'sleep', 'tenant']);
// each oddity, and the level it starts at
const WRONG_ODD = { talk: 10, paper: 20, figure: 35, echo: 50, order: 50, stare: 70 };
let wrongForce = null, wrongEchoed = null, wrongHours = 0; // (wrongForce: dev tools asked for this one, now, whatever the level)

function wrongSettle() { // the days since it was last looked at
  const days = dayNum - wrong.day; wrong.day = dayNum;
  if (days > 0) wrong.level = Math.max(wrong.base, wrong.level - WRONG_FADE * days);
}
function wrongAdd(kind) {
  const up = WRONG_UP[kind]; if (!up || !wrong.woke && !WRONG_WAKES.has(kind)) return false;
  wrongWake(); wrongSettle();
  wrong.level = Math.min(100, wrong.level + up); wrong.base = Math.min(WRONG_BASE_MAX, wrong.base + up / 4);
  return true;
}
function wrongWake() { if (!wrong.woke) { wrong.woke = true; wrong.day = dayNum; wrong.seed = 1 + Math.floor(Math.random() * 1e6); } }
function wrongReset() { Object.assign(wrong, { level: 0, base: 0, woke: false, day: dayNum, visit: null, spent: { day: -1, kinds: [] }, paper: null }); wrongForce = wrongEchoed = null; wrongHours = 0; }
// into the backrooms: the first time, and once a day after that
function wrongBackrooms() {
  if (wrong.visit === dayNum) return;
  wrongAdd(wrong.visit == null ? 'backrooms' : 'backroomsAgain'); wrong.visit = dayNum;
}
// leaning on the cursed watch (hours: what it's just skipped)
function wrongWatch(hours) {
  if (!wrong.woke) return;
  for (wrongHours += hours; wrongHours >= WRONG_WATCH_HOURS; wrongHours -= WRONG_WATCH_HOURS) wrongAdd('watch');
}
// what today has in it: up to two kinds, or (most days, while it's low) nothing
function wrongPlan(day = dayNum) {
  if (!wrong.woke) return [];
  const at = wrong.level, s = wrong.seed;
  if (hash(day, s, 401) > 0.25 + at / 125) return [];
  const kinds = Object.keys(WRONG_ODD).filter(k => at >= WRONG_ODD[k] && k !== 'stare').map((k, i) => [hash(day * 13 + i, s, 403), k]).sort((p, q) => p[0] - q[0]).map(e => e[1]);
  if (at >= WRONG_ODD.stare && hash(day, s, 402) < 0.2) kinds.unshift('stare'); // (a day in five)
  return kinds.slice(0, at > 50 ? 2 : 1);
}
const wrongSpentToday = () => wrong.spent.day === dayNum ? wrong.spent.kinds : [];
// not while you've something on: a chase, a race, a delivery, a game
const wrongBusy = () => !!(wanted.stars || courierJob || typeof race !== 'undefined' && race || typeof game !== 'undefined' && game);
function wrongMay(kind) {
  if (wrongForce === kind) return true;
  if (!wrong.woke || wrongBusy()) return false;
  wrongSettle();
  return !wrongSpentToday().includes(kind) && wrongPlan().includes(kind);
}
function wrongSpend(kind) {
  if (wrongForce === kind) { wrongForce = null; return; } // (dev tools' don't count)
  wrong.spent = { day: dayNum, kinds: [...wrongSpentToday(), kind] };
}

// ---- what people say. who: the one saying it; line: what they were going to say
const WRONG_TALK = [
  'You were taller on Tuesday.', 'Did you get the letter? No. Not yet, then.', 'You left your door open. I closed it.',
  'You said that yesterday. Sorry. Go on.', 'That\'s not the coat you had on this morning.', 'We don\'t have to do this every day, you know.',
  'My mother says hello. She\'s met you.', 'I was told you\'d be shorter.', 'Oh good, you\'re back. How was it?',
  'They finished your building, then. The other one.', 'You\'re early. It\'s fine. Sit down.', 'I thought it was your turn to say something.',
];
function wrongTalk(line, who = null) {
  if (wrongMay('talk') && (wrongForce === 'talk' || Math.random() < 0.35)) { wrongSpend('talk'); return WRONG_TALK[Math.floor(Math.random() * WRONG_TALK.length)]; }
  if (who && wrongMay('echo')) { // the next person you talk to says just what this one did
    if (wrongEchoed && wrongEchoed.who !== who && T - wrongEchoed.at < 180) { const said = wrongEchoed.line; wrongEchoed = null; wrongSpend('echo'); return said; }
    wrongEchoed = { line, who, at: T };
  }
  return line;
}
// the small notices: one that's about you, and true. The same paper all day; null: nothing in it
function wrongNotices() {
  const out = [`A person with ${fmt$(money)} on them is asked to carry on as normal.`, `Correction: it was ${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][mod(dayNum - 1, 7)]} for everybody yesterday, including you.`];
  if (inv.length) out.push(`Found: one ${ITEMS[inv[inv.length - 1].id].name}. The owner has it.`);
  if (inv.length > 2) out.push(`Anyone carrying exactly ${inv.length} things need not come forward.`);
  if (owned.homes.length) out.push('To the owner of the flat with the light on: it is off now.');
  if (needs.food < 45) out.push('Somebody reading this has not eaten. It has been noticed.');
  if (needs.health < 60) out.push(`Health of local person put at ${Math.round(needs.health)}. No further details.`);
  if (wrong.visit != null) out.push('The wall has been repainted. Please stop using it.');
  if (noto.level < 5) out.push('Nothing was reported about you yesterday. We did ask.');
  return out;
}
function wrongPaper() {
  if (wrong.paper?.day === dayNum && wrongForce !== 'paper') return Math.random() < 0.5 ? wrong.paper.line : null; // (you find it again, or you don't)
  if (!wrongMay('paper')) return null;
  const list = wrongNotices(); wrong.paper = { day: dayNum, line: list[Math.floor(Math.random() * list.length)] }; wrongSpend('paper');
  return wrong.paper.line;
}
// over the counter, as you pay
const WRONG_ORDER = ['"I put it aside for you this morning."', '"Same as tomorrow, then."', '"I\'d already rung it up."', '"You usually get two."'];
function wrongOrder() {
  if (!wrongMay('order')) return null;
  wrongSpend('order'); return WRONG_ORDER[Math.floor(Math.random() * WRONG_ORDER.length)];
}

// ---- the save: nothing at all while it's dormant
const wrongSave = () => wrong.woke ? { level: wrong.level, base: wrong.base, day: wrong.day, seed: wrong.seed, visit: wrong.visit, spent: wrong.spent, paper: wrong.paper } : undefined;
function wrongLoad(d) {
  wrongReset();
  if (!d || typeof d !== 'object') return;
  const num = (v, lo, hi, or) => Number.isFinite(v) ? clamp(v, lo, hi) : or;
  wrong.woke = true; wrong.base = num(d.base, 0, WRONG_BASE_MAX, 0); wrong.level = num(d.level, wrong.base, 100, wrong.base);
  wrong.day = Number.isInteger(d.day) ? d.day : dayNum; wrong.seed = num(d.seed, 1, 1e7, 1); wrong.visit = Number.isInteger(d.visit) ? d.visit : null;
  if (Number.isInteger(d.spent?.day) && Array.isArray(d.spent.kinds)) wrong.spent = { day: d.spent.day, kinds: d.spent.kinds.filter(k => k in WRONG_ODD) };
  if (Number.isInteger(d.paper?.day) && typeof d.paper.line === 'string') wrong.paper = { day: d.paper.day, line: d.paper.line.slice(0, 160) };
}
