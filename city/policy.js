// ===== Continuance: cover for when you die. A kiosk in every hospital sells it by the week, and passOut (actions.js) is
// the only thing that asks. With no plan it's the $80 bill and a hospital bed, as ever. With one there's no bill, and:
// - Basic: you come to the next day as whoever was available. Another face (a layer over your own look, which is never
//   written to: player-appearance.js), 12cm up or down, nobody's looking for you, and for a day people know you as them.
// - Plus: as yourself, but for one thing: they get your name a letter wrong, or your footsteps come half a beat late.
// - Premium: in your own bed, as yourself. Tomorrow's paper has a notice for somebody else, at the minute you woke.
// What it left you with lasts till the next time. Each one is also wrongness (wrong.js). Pure: policy-ui.js has the
// kiosk, waking up at home, and what's said.
const POLICY_PLANS = { basic: { name: 'Basic', price: 5, wrong: 'revivedBasic' }, plus: { name: 'Plus', price: 40, wrong: 'revivedPlus' }, premium: { name: 'Premium', price: 150, wrong: 'revivedPremium' } };
const POLICY_WEEK = 7, POLICY_HEIGHT = 0.12;
// due: the day it's next charged; face: { look, tall, name } while you're somebody else; known: the day they take you for
// them; off: Plus's one thing, 'name' or 'steps'; notice: { day, line } for the paper; letter: from the company, unread
const policy = { plan: null, due: 0, face: null, known: -1, off: null, seed: 0, notice: null, letter: null };
const policyReset = () => Object.assign(policy, { plan: null, due: 0, face: null, known: -1, off: null, seed: 0, notice: null, letter: null });
const policyPick = (list, rnd = Math.random) => list[Math.floor(rnd() * list.length)];

function policySign(plan) { // a week up front, whatever you had before
  const p = POLICY_PLANS[plan];
  if (!p || policy.plan === plan) return [false, 'You already have that one.'];
  if (!pay(p.price)) return [false, `You can't afford ${p.name} (${fmt$(p.price)}).`];
  policy.plan = plan; policy.due = dayNum + POLICY_WEEK;
  return [true, `Continuance ${p.name}. You're covered.`];
}
function policyCancel() {
  if (!policy.plan) return false;
  policy.plan = null; return true;
}
function policySettle() { // the weekly charge; can't pay, it lapses
  while (policy.plan && dayNum >= policy.due) {
    const p = POLICY_PLANS[policy.plan];
    if (!pay(p.price)) { policy.plan = null; policy.letter = 'A letter from Continuance: your plan has lapsed. They say take all the time you have.'; return; }
    policy.due += POLICY_WEEK; policy.letter = `Continuance: ${fmt$(p.price)} for another week of ${p.name}.`;
  }
}

// ---- dying. name: what people call you, if anybody knows it; shared: the clock's everybody's, so no day can go by.
// Whatever last time left wears off. Returns { plan, skip } or, uncovered, null
const POLICY_FIRST = ['Martin', 'Denise', 'Colin', 'Yolanda', 'Graham', 'Beatriz', 'Leonard', 'Priya', 'Stefan', 'Maureen', 'Tomas', 'Ingrid'];
const POLICY_LAST = ['Halloran', 'Pruitt', 'Okafor', 'Lindqvist', 'Marsh', 'Delgado', 'Weller', 'Tanaka', 'Boyle', 'Szabo', 'Crane', 'Iqbal'];
function policyRevive({ name = '', shared = false, rnd = Math.random } = {}) {
  policySettle();
  Object.assign(policy, { face: null, known: -1, off: null });
  const plan = policy.plan; if (!plan) return null;
  wrongAdd(POLICY_PLANS[plan].wrong);
  if (plan === 'basic') {
    policy.face = { look: policyFace(rnd), tall: rnd() < 0.5 ? -POLICY_HEIGHT : POLICY_HEIGHT, name: policyPick(POLICY_FIRST, rnd) };
    policy.known = dayNum + (shared ? 0 : 1);
    noto.level = 0; noto.lookDay = policy.known;
  } else if (plan === 'plus') { policy.seed = Math.floor(rnd() * 1e6); policy.off = policyMisname(name) && rnd() < 0.5 ? 'name' : 'steps'; }
  else policy.notice = { day: dayNum + 1, line: policyNotice(rnd) };
  return { plan, skip: plan === 'basic' && !shared };
}
// somebody else entirely: never your own skin and hair both
function policyFace(rnd) {
  const n = k => Math.floor(rnd() * k), look = { custom: 1, hat: n(NET_COLOURS.length), top: n(NET_COLOURS.length), bot: n(3) };
  for (const k in PLAYER_STYLE_CHOICES) look[k] = n(PLAYER_STYLE_CHOICES[k].length);
  const own = typeof playerAppearance !== 'undefined' && playerAppearance || { skin: 2 };
  if (look.skin === own.skin) look.skin = (look.skin + 1 + n(PLAYER_STYLE_CHOICES.skin.length - 1)) % PLAYER_STYLE_CHOICES.skin.length;
  return netCheckLook(look);
}
function policyNotice(rnd) {
  const m = Math.floor(tod * 60), h = Math.floor(m / 60) % 24, at = `${h % 12 || 12}:${String(m % 60).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
  return `${policyPick(POLICY_LAST, rnd).toUpperCase()}, ${policyPick(POLICY_FIRST, rnd)}, ${24 + Math.floor(rnd() * 60)}. Suddenly, at ${at} yesterday. ${policyPick(['Had been well.', 'No flowers.', 'The family would like to know why.', 'Was only on the way to the shops.'], rnd)}`;
}
// a name with one letter gone to the next of its kind (Evelyn: Evilyn); '' if there's no name to get wrong
function policyMisname(name, seed = policy.seed) {
  const at = [...name].map((c, k) => k && /[a-z]/i.test(c) ? k : -1).filter(k => k > 0); if (at.length < 2) return '';
  const k = at[seed % at.length], c = name[k].toLowerCase(), set = 'aeiou'.includes(c) ? 'aeiou' : 'bcdfghjklmnpqrstvwxyz', to = set[(set.indexOf(c) + 1) % set.length];
  return name.slice(0, k) + (name[k] === c ? to : to.toUpperCase()) + name.slice(k + 1);
}

// ---- what it's left you with
const policyLook = () => policy.face?.look || null;
const policyTall = () => policy.face?.tall || 0;
const policyLateSteps = () => policy.off === 'steps';
const POLICY_KNOWN = [n => `${n}! You said you'd moved.`, n => `${n}? You look well. Better than well.`, n => `Morning, ${n}. How's the leg?`, n => `${n}, I still have your ladder.`,
  n => `Hello, ${n}. Does your sister know you're out?`, n => `${n}! We were just talking about you. It was nothing.`];
const POLICY_CALLED = [n => `Morning, ${n}.`, n => `It's ${n}, isn't it?`, n => `Take care, ${n}.`, n => `All right, ${n}?`];
function policyTalk(line, name = null) { // (talk.js: what somebody was going to say)
  if (policy.face && policy.known === dayNum && Math.random() < 0.6) return policyPick(POLICY_KNOWN)(policy.face.name);
  if (policy.off === 'name' && Math.random() < 0.4) { const n = policyMisname(name ?? (typeof policyYourName === 'function' ? policyYourName() : '')); if (n) return policyPick(POLICY_CALLED)(n); }
  return line;
}
// the notice, in the paper you're reading: the first time you open it, and now and then after that
function policyPaper() {
  const n = policy.notice; if (!n || n.day !== dayNum || n.read && Math.random() < 0.6) return null;
  n.read = true; return n.line;
}

// ---- the save: nothing at all if you've never dealt with them
const policySave = () => policy.plan || policy.face || policy.off || policy.notice ? { plan: policy.plan, due: policy.due, face: policy.face, known: policy.known, off: policy.off, seed: policy.seed, notice: policy.notice } : undefined;
function policyLoad(d) {
  policyReset(); if (!d || typeof d !== 'object') return;
  if (Object.hasOwn(POLICY_PLANS, d.plan)) { policy.plan = d.plan; policy.due = Number.isInteger(d.due) ? Math.min(d.due, dayNum + POLICY_WEEK) : dayNum + POLICY_WEEK; }
  if (d.face && typeof d.face === 'object') policy.face = { look: netCheckLook(d.face.look), tall: d.face.tall < 0 ? -POLICY_HEIGHT : POLICY_HEIGHT, name: POLICY_FIRST.includes(d.face.name) ? d.face.name : POLICY_FIRST[0] };
  if (Number.isInteger(d.known)) policy.known = d.known;
  if (d.off === 'name' || d.off === 'steps') policy.off = d.off;
  if (Number.isInteger(d.seed) && d.seed >= 0) policy.seed = d.seed;
  if (Number.isInteger(d.notice?.day) && typeof d.notice.line === 'string') policy.notice = { day: d.notice.day, line: d.notice.line.slice(0, 200), read: !!d.notice.read };
}
