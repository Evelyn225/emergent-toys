// ===== what the regulars (regulars.js) make of each other, with you in the middle. Three questions, none before you know
// everybody in it, none with a clock on it, and "ask me another day" is always an answer. What you do say stays said:
//   Ruiz asks about Dee       cover for her, warn her, or give her up: then she's gone, for good
//   Marlow wants Priya's key  take it, don't, or tell her. Take it and she's blamed, and asks you: own up, or lie. A lie holds
//                             for as long as nobody she knows hears otherwise, and Dee's her cousin
//   Ruiz asks about Marlow    say it isn't him, send Ruiz to ask him, or name him: then he's gone, for good
// Each one's told what it'll cost before you say it. Pure: regulars-ui.js puts the questions on screen.
const TIE_GAP = 2, TIE_CARS = 4, TIE_ERRANDS = 3, TIE_JOBS = 3; // (days between one question and the next; what you've done for them before anybody asks)
const TIE_REWARD = { dee: 400, marlow: 1000 }, TIE_CUT = { key: .15, covered: .2 }, TIE_THANKS = 1.1, TIE_ERRAND = 1.15; // (Marlow's share with her key, or when he owes you; what Dee and Priya add to the money)
const TIE_STATES = { dee: ['', 'asked', 'covered', 'slipped', 'warned', 'told'], priya: ['', 'asked', 'key', 'refused', 'warned', 'robbed', 'owned', 'lied', 'found'], marlow: ['', 'asked', 'covered', 'slipped', 'warned', 'sent', 'told'] };
const tieNew = () => ({ at: { dee: '', priya: '', marlow: '' }, day: { dee: -1, priya: -1, marlow: -1 }, last: -99, off: { dee: -1, priya: -1, marlow: -1, ruiz: -1 }, seen: [] }); // (off: the day they're themselves again)
let ties = tieNew(); // (ties.later: the day you last put Ruiz off. He drops it till the next)
const tieIs = (id, ...at) => at.includes(ties.at[id]), tieSet = (id, at) => { ties.at[id] = at; ties.day[id] = ties.last = dayNum; };
const tieGone = id => (id === 'dee' || id === 'marlow') && ties.at[id] === 'told'; // (arrested: they won't be at that door again)
const tieDone = id => id === 'priya' ? tieIs('priya', 'found') : id === 'ruiz' ? tieIs('marlow', 'slipped') : tieGone(id); // (nothing you do will make it up to them)
const tieAway = id => tieGone(id) || (id === 'dee' || id === 'marlow') && dayNum < ties.off[id]; // (keeping their head down)
const tieCold = id => tieDone(id) || (id === 'priya' || id === 'ruiz') && dayNum < ties.off[id]; // (there, but not for you)
const scoreCut = (plan = heist?.plan || score.plan) => plan?.key ? TIE_CUT.key : tieIs('marlow', 'covered') ? TIE_CUT.covered : SCORE_CUT;

// ---- is there something to ask? Only ever in a word you've started yourself
function tieRaise(id) {
  tieDay(); if (dayNum - ties.last < TIE_GAP || !regulars[id].met) return;
  if (id === 'ruiz' && !tieCold('ruiz') && regulars.dee.met && !ties.at.dee && fence.total >= TIE_CARS && regulars.ruiz.warmth >= 3) tieSet('dee', 'asked');
  else if (id === 'marlow' && regulars.priya.met && !ties.at.priya && !tieCold('priya') && score.done >= 1 && careerOf('odd').n >= TIE_ERRANDS && !score.plan && !heist && scoreOffer()) tieSet('priya', 'asked');
  else if (id === 'ruiz' && !tieCold('ruiz') && regulars.marlow.met && !ties.at.marlow && !tieIs('dee', '', 'asked') && !tieAway('marlow') && score.done >= TIE_JOBS && regularFriend('ruiz')) tieSet('marlow', 'asked');
}
// time passing: a lie gets found out if there's somebody to hear about it
function tieDay() {
  if (tieIs('priya', 'lied') && dayNum - ties.day.priya >= 4 && regulars.dee.met && !tieGone('dee')) { ties.at.priya = 'found'; regulars.priya.warmth = 0; oddDay.share = null; }
}
const tieOnce = key => !ties.seen.includes(key) && (ties.seen.push(key), true);

// what they open with, when it isn't the usual ('' for the usual)
function tieLine(id) {
  tieRaise(id); const r = regulars[id]; if (!r.met || r.shot != null) return '';
  if (id === 'ruiz') {
    if (tieDone('ruiz')) return tieOnce('ruiz-done') ? '"An alarm. After you stood there and told me it wasn\'t him. I wrote down what you said. I\'d never done that with a friend. We\'re finished, you and me."' : 'Ruiz looks at the donut, and not at you.';
    if (tieCold('ruiz')) return '"You said she fixes brakes. Then they pull you out of a stolen car. Give it a couple of weeks. I need to be annoyed for a bit."';
    if (ties.later === dayNum) return '';
    if (tieIs('dee', 'asked')) return '"Can I ask you something, not as a policeman? Yes, as a policeman. Cars go missing round here and they all go missing the same way. You\'re over at Dee\'s a lot. Is she buying them?"';
    if (tieIs('marlow', 'asked')) return '"The jeweler. The bank. The casino. It\'s the same hand, and I sat next to that hand in fourth grade. I don\'t want it to be Marlow. Tell me it isn\'t."';
  }
  if (id === 'marlow' && tieIs('priya', 'asked') && !score.plan) { const o = scoreOffer(); if (o) return `"This one's a ${SCORES[o.k].word.toLowerCase()} Priya delivers to. She's got their key, on a ring, with a plastic pineapple. You see her every day. Borrow it for a night and the place opens itself."`; }
  if (id === 'priya') {
    if (tieDone('priya')) return tieOnce('priya-done') ? '"Dee told me whose hand my key was in. You stood there and said how awful it was. You said AWFUL. Don\'t come to me for work. Don\'t come to me."' : 'Priya sees you, and takes a call that isn\'t ringing.';
    if (tieIs('priya', 'owned') && tieCold('priya')) return '"Not today. I\'m not angry. I\'m very angry. Come back when I\'ve finished."';
    if (tieCold('priya')) return '"They took my cousin. I\'m not doing errands this week. I\'m doing forms."';
    if (tieIs('priya', 'robbed') && dayNum > ties.day.priya) return '"Somebody robbed one of my clients. With MY key. No broken lock, nothing. Eleven years, and they\'ve dropped me by text. I keep going over who was near my bag. ...You were near my bag."';
  }
  return '';
}
// what you can say to it: [{ name, note, say: () => their answer, swap: instead of what they'd usually offer }]
function tieChoices(id) {
  const later = (say, note, name = '"Ask me another day."') => ({ name, note, say: () => { if (id === 'ruiz') ties.later = dayNum; return say; }, later: true });
  if (id === 'ruiz' && !tieCold('ruiz')) {
    if (tieIs('dee', 'asked')) return [
      { name: '"She fixes brakes."', note: 'he\'ll take your word, so don\'t get caught in a stolen car', say: () => { tieSet('dee', 'covered'); regularWarm('dee', 4); return '"Brakes. All right. You\'d tell me." He writes nothing down, which is worse.'; } },
      { name: '"Try the shutter, any evening."', note: `she'll be arrested, and she won't be back. ${fmt$(TIE_REWARD.dee)} reward`, say: () => tieTell('dee', '"Thank you." He puts the donut back in the box. "She did my brakes, you know. They were good brakes."') },
      later('"Sure. I\'ve got nineteen years of other days."', 'time enough to tell Dee first, if you wanted to')];
    if (tieIs('marlow', 'asked')) return [
      { name: '"It isn\'t Marlow."', note: 'Marlow will owe you. If an alarm goes on a job of his after this, Ruiz is done with you', say: () => { tieSet('marlow', 'covered'); regularWarm('marlow', 4); return '"Good. Good. I\'d have had to do the paperwork on my own childhood."'; } },
      { name: '"Ask him yourself. You know him."', note: 'Marlow will lie low a few days', say: () => { tieSet('marlow', 'sent'); ties.off.marlow = dayNum + 4; regularWarm('ruiz', 2); return '"I do know him." He thinks about it for the length of a coffee. "I\'ll bring cards."'; } },
      { name: '"It\'s Marlow."', note: `he'll be arrested, and he won't be back. ${fmt$(TIE_REWARD.marlow)} reward`, say: () => tieTell('marlow', '"I know. I knew. I wanted somebody else to have said it." He leaves the coffee.') },
      later('"I\'ll ask. I won\'t enjoy it, but I\'ll ask."', 'time enough to tell Marlow first, if you wanted to')];
  }
  if (id === 'dee' && tieIs('dee', 'asked')) return [{ name: '"Ruiz is asking about you."', note: 'she\'ll shut for three days, and there\'ll be nothing to find', say: () => { tieSet('dee', 'warned'); ties.off.dee = dayNum + 3; regularWarm('dee', 3); return '"Is he." She looks at the shutter, then at the cars. "I\'m going to be on holiday until I\'m not. Thank you. I mean that. Go away."'; } }];
  if (id === 'marlow') {
    const out = tieIs('marlow', 'asked') ? [{ name: '"Ruiz is asking about you."', note: 'he\'ll lie low a few days', say: () => { tieSet('marlow', 'warned'); ties.off.marlow = dayNum + 4; regularWarm('marlow', 3); return '"Fourth grade, he said? He STILL says I copied." He buttons the coat. "Thursday or so. If anybody asks, I was never this tall."'; } }] : [];
    if (tieIs('priya', 'asked') && !score.plan && scoreOffer()) out.push(
      { swap: true, name: '"I\'ll get the key."', note: `the camera's seen to, you get the inside word, and he only takes ${Math.round(TIE_CUT.key * 100)}%. Priya will get the blame`, say: () => { takeScore(); Object.assign(score.plan, { key: true }); score.plan.help.plan = score.plan.help.camera = true; tieSet('priya', 'key'); return 'She never looks at the bag. The pineapple is lighter than you\'d think. "There," says Marlow. "Doors that open. It\'s almost honest."'; } },
      { swap: true, name: '"I\'ll do it. Without her key."', note: 'the usual way, at the usual price', say: () => { takeScore(); tieSet('priya', 'refused'); return '"Principles. Expensive, but they keep." He doesn\'t bring it up again.'; } },
      { swap: true, ...later('"Take your time. It\'s been there since 1931."', 'time enough to tell Priya first, if you wanted to', '"Let me think about it."') });
    return out;
  }
  if (id === 'priya' && !tieCold('priya')) {
    if (tieIs('priya', 'asked')) return [{ name: '"Marlow\'s after your keys."', note: 'she\'ll change the locks. He\'ll be off for a few days, sulking', say: () => { tieSet('priya', 'warned'); ties.off.marlow = dayNum + 4; regularWarm('priya', 4); return '"The man in the COAT?" She\'s already on the phone to a locksmith. "You didn\'t have to tell me that. I\'m putting your rate up. Don\'t argue, I haven\'t got time."'; } }];
    if (tieIs('priya', 'robbed') && dayNum > ties.day.priya) return [
      { name: '"It was me."', note: 'she won\'t want to see you for five days', say: () => { tieSet('priya', 'owned'); ties.off.priya = dayNum + 5; regulars.priya.warmth = 1; return 'She doesn\'t shout. It would have been better if she\'d shouted. "Give me the pineapple," she says. "And go away for a while."'; } },
      { name: '"That\'s awful. Who\'d do that?"', note: tieGone('dee') ? 'she\'ll believe you' : 'she\'ll believe you, unless somebody tells her otherwise', say: () => { tieSet('priya', 'lied'); regularWarm('priya', 1); return '"I know. I KNOW. Thank you." She squeezes your arm. "At least I\'ve got you."'; } }];
  }
  return [];
}
function tieTell(id, line) {
  tieSet(id, 'told'); const s = regularSpot(id); newsEvent(id === 'dee' ? 'garageraid' : 'planner', s?.x, s?.y, { anon: true });
  regulars.ruiz.warmth = Math.max(regulars.ruiz.warmth, REGULAR_FRIEND) + 2; earn(TIE_REWARD[id]);
  if (id === 'dee' && regulars.priya.met && !tieDone('priya')) ties.off.priya = Math.max(ties.off.priya, dayNum + 3);
  if (id === 'marlow' && !heist && score.plan) { if (typeof netScoreCallOff === 'function') netScoreCallOff(); score.plan = null; scorePin(); }
  if (id === 'marlow' && tieIs('priya', 'asked', 'key')) ties.at.priya = 'refused'; // (nobody's asking any more)
  return `${line} ${fmt$(TIE_REWARD[id])}, in an envelope.`;
}
// ---- what you do afterwards
function tieRobbed() { if (tieIs('priya', 'key')) tieSet('priya', 'robbed'); } // (scores.js: the job her key opened)
function tieAlarm() { if (!tieIs('marlow', 'covered')) return; ties.at.marlow = 'slipped'; ties.day.marlow = dayNum; regulars.ruiz.warmth = 0; } // (scores.js: and you'd told Ruiz it wasn't him)
function tieKeyBack() { if (tieIs('priya', 'key')) ties.at.priya = 'refused'; } // (called off: it's back in her bag)
function tieCaught(stolen) { if (!stolen || !tieIs('dee', 'covered')) return; ties.at.dee = 'slipped'; ties.off.ruiz = dayNum + 14; } // (crime-ui.js: arrested in somebody's car)
// something that turns up in a quiet moment, days later ('' for nothing)
function tieNews(x, y) {
  if (tieGone('dee') && dayNum - ties.day.dee >= 3 && tieOnce('card')) { regulars.priya.warmth = Math.min(regulars.priya.warmth, 1); return 'A card in your pocket that wasn\'t there this morning. "NOBODY ELSE KNEW MY HOURS. - D."'; }
  for (const id of ['dee', 'marlow']) { const s = tieGone(id) && regularSpot(id); if (s && near(s.x, s.y, x, y) < .6 && regularIn(id) && tieOnce('shut-' + id)) return id === 'dee' ? 'The shutter\'s down. Somebody\'s written BACK SOON on it, and somebody else has crossed it out.' : 'Nobody outside the bar. The wall\'s cleaner where he used to lean.'; }
  return '';
}

// ---- and what the others say about it: once each, before anything else they had to say
const TIE_NOTICES = {
  dee: [['t-covered', () => tieIs('dee', 'covered', 'slipped'), '"Ruiz came by. Looked at the cars. Looked at me. Said you\'d told him I fix brakes. I put your rate up. Don\'t make it a thing."'],
    ['t-back', () => tieIs('dee', 'warned'), '"He came. He had a torch and everything. Cleanest garage he\'s ever seen, he said. He said it like a question."'],
    ['t-key', () => tieIs('priya', 'owned'), '"Priya told me about the key. She told me you told her. That\'s the only reason you\'re stood there."'],
    ['t-found', () => tieIs('priya', 'found'), '"Marlow told me whose hand it was. I told my cousin. I\'ll buy your cars. That\'s all this is now."'],
    ['t-marlow', () => tieGone('marlow'), '"They got Marlow. He never did give me that gearbox. I\'d have let him off it."']],
  priya: [['t-warned', () => tieIs('priya', 'warned'), '"New locks. New ring. I\'ve kept the pineapple."'],
    ['t-refused', () => tieIs('priya', 'refused') && score.took > 0, '"That Marlow told me somebody wouldn\'t take my keys. He was quite put out. I don\'t suppose you know who that was."'],
    ['t-owned', () => tieIs('priya', 'owned'), '"I\'ve counted the keys. Then I counted them again. ...You did tell me. Nobody ever tells me. All right. There\'s a list."'],
    ['t-dee', () => tieGone('dee') && ties.seen.includes('card'), '"Dee sent me a card. She\'s fine, she says. She says to ask you how you are. She underlined it."']],
  marlow: [['t-warned', () => tieIs('priya', 'warned'), '"She changed the locks. All of them. The same week I ask you about a key. I\'m not saying anything. I\'m saying it out loud, but I\'m not saying anything."'],
    ['t-covered', () => tieIs('marlow', 'covered', 'slipped'), '"You told Ruiz it wasn\'t me. To his face. He told me. He was so relieved he bought me a donut. I\'m taking less from now on. I couldn\'t look at myself."'],
    ['t-sent', () => tieIs('marlow', 'sent'), '"Ruiz came. He brought cards. We played till two and he never asked. Then at the door he said, \'Be careful.\' That\'s a terrible thing to do to a man."'],
    ['t-low', () => tieIs('marlow', 'warned'), '"I went to my sister\'s. She has a boat. It\'s a very small boat. Never again."'],
    ['t-dee', () => tieGone('dee'), '"About the gearbox. I suppose it\'s mine now. I don\'t want it."']],
  ruiz: [['t-warned', () => tieIs('dee', 'warned'), '"I went to Dee\'s. Swept. SWEPT. Nobody sweeps a garage. Somebody told her, and I\'m not asking who, because then I\'d know."'],
    ['t-dee', () => tieGone('dee'), '"New place does the brakes on the patrol car now. They squeak. I\'ve decided I like it."'],
    ['t-marlow', () => tieGone('marlow'), '"I drove him in myself. He asked if I wanted his homework. We laughed the whole way there. Say my name when you need it. I owe you one more often than I\'d like."'],
    ['t-sorry', () => tieIs('dee', 'slipped') && !tieCold('ruiz'), '"I\'m done being annoyed. It\'s a lot of work. Don\'t tell me about brakes again."']],
};
for (const id in TIE_NOTICES) REGULAR_NOTICES[id].unshift(...TIE_NOTICES[id]);
BERNIE_NOTICES.unshift(
  ['t-deegone', () => tieGone('dee'), '"They shut that garage. I keep wondering who knew her hours. I never wonder for long."'],
  ['t-deesafe', () => tieIs('dee', 'covered', 'warned'), '"Dee says somebody did her a good turn. She said it to a wall, but I was next to the wall."'],
  ['t-lied', () => tieIs('priya', 'lied'), '"Priya keeps telling people how good you were about that key. I thought you should hear it."'],
  ['t-owned', () => tieIs('priya', 'owned'), '"It\'s hard, owning up. I had thirty-one years of people with no ticket. Four of them said so."'],
  ['t-marlowgone', () => tieGone('marlow'), '"It\'s quiet outside that bar. He always asked me how the trains were. I\'ve been retired six years."']);
Object.assign(NEWS, {
  garageraid: w => `Police searched a repair garage in ${w} after a tip. They found nine cars and no customers. The owner is helping with enquiries.`,
  planner: w => `A man was arrested outside a bar in ${w} in connection with several robberies. Police say he had a plan with him. It was described as quite good.`,
});

// ---- the save (inside the regulars')
const tiesSave = () => Object.values(ties.at).some(Boolean) ? { at: { ...ties.at }, day: { ...ties.day }, last: ties.last, off: { ...ties.off }, seen: [...ties.seen] } : undefined;
function tiesLoad(d) {
  ties = tieNew(); if (!d || typeof d !== 'object') return;
  for (const id in TIE_STATES) { if (TIE_STATES[id].includes(d.at?.[id])) ties.at[id] = d.at[id]; ties.day[id] = savedInt(d.day?.[id], -1, dayNum, dayNum); }
  for (const id in ties.off) ties.off[id] = savedInt(d.off?.[id], -1, dayNum + 14, -1);
  ties.last = savedInt(d.last, -99, dayNum, -99); ties.seen = (Array.isArray(d.seen) ? d.seen : []).filter(k => typeof k === 'string' && k.length < 20).slice(0, 20);
}
