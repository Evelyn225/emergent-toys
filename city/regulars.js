// ===== the regulars: people with names who are at the same door every day, remember you, and talk about each other.
// Bernie (lodgings.js) was the first; these four each come with something to do.
//   Dee     buys cars with no papers, evenings, at an AUTO REPAIR (fence.js)
//   Priya   hands out odd jobs, daytimes, outside a cafe (odd-jobs.js)
//   Marlow  plans things, nights, outside a bar (scores.js)
//   Ruiz    walks a beat that starts and ends at the donut shop, mornings. Worth being friends with
// They never call you over. E at one opens a word with them: what they've to say today, and what they're offering.
const REGULARS = {
  dee: { name: 'Dee', word: 'AUTO REPAIR', at: [282.5, 217], hours: [18, 3], h: .172, about: 'Buys cars with no papers. Has a list of what is wanted today.', what: 'buys cars',
    look: { hair: 'pony', hat: 'cap', top: 'jacket', col: { top: [ORANGE, 8], hat: [RED, 8], inner: [WHITE, 9], bot: [BLUE, 3], skin: [BRICK, 9], hair: [GRAY, 1] } } },
  priya: { name: 'Priya', word: 'CAFE', at: [256, 245], hours: [7, 19], h: .166, about: 'Has more errands than hours. Pays the same day.', what: 'odd jobs',
    look: { hair: 'bob', top: 'long', carry: 'phone', scarf: true, col: { top: [YEL, 9], scarf: [MAG, 9], bot: [GRAY, 3], skin: [BRICK, 11], hair: [GRAY, 1], shoe: [WHITE, 12] } } },
  marlow: { name: 'Marlow', word: 'BAR', at: [242, 241], hours: [20, 4.5], h: .178, about: 'Always has a plan. Some of them work.', what: 'jobs after dark',
    look: { hair: 'short', top: 'coat', shades: true, bw: 1.05, col: { top: [STONE, 7], inner: [GRAY, 2], bot: [GRAY, 3], skin: [SKIN, 9], hair: [WHITE, 9] } } },
  ruiz: { name: 'Officer Ruiz', word: 'DONUTS', at: [220, 232], hours: [6, 14], h: .176, about: 'On the beat, and on a break. Nineteen years in.', what: 'on a break',
    look: { hair: 'short', hat: 'copcap', top: 'uniform', bot: 'pants', badge: true, holster: true, carry: 'coffee', bw: 1.08, col: { hair: [GRAY, 4], skin: [BRICK, 10], top: [BLUE, 5], inner: [BLUE, 7], bot: [BLUE, 3], hat: [BLUE, 4], hatD: [GRAY, 1] } } },
};
const REGULAR_IDS = Object.keys(REGULARS), REGULAR_FRIEND = 6;
const regularNew = () => ({ met: false, heard: false, day: -1, warmth: 0, told: [], since: 0, shot: null });
const regulars = {}; // id -> how you stand with them
const regularsReset = () => { for (const id of REGULAR_IDS) regulars[id] = regularNew(); };
regularsReset();
const regularWarm = (id, n = 1) => { if (tieDone(id)) return; const r = regulars[id]; r.warmth = clamp(r.warmth + n, 0, 99); };
const regularFriend = id => regulars[id].warmth >= REGULAR_FRIEND && !tieDone(id); // (ties.js: some things can't be made up for)

// ---- where they stand: beside the door nearest where they've always been, and never two at one
const regularSpots = {};
function regularSpot(id) {
  if (id in regularSpots) return regularSpots[id];
  const w = REGULARS[id]; let best = null, bd = 90;
  for (const d of doors) if (d.sh.word === w.word) { const q = near(d.x, d.y, ...w.at); if (q < bd) { const s = bernieSpotBy(d); if (s) { bd = q; best = { ...s, door: d }; } } }
  return regularSpots[id] = best;
}
const regularIn = (id, h = tod) => { const [from, to] = REGULARS[id].hours; return from < to ? h >= from && h < to : h >= from || h < to; };
const regularOut = id => regularIn(id) && !dream && !tieAway(id) && !(regulars[id].shot != null && dayNum <= regulars[id].shot) && !!regularSpot(id);
const regularsBlock = (x, y, pad = .03, z = 0) => z < .1 && REGULAR_IDS.some(id => { const s = regularSpot(id); return s && Math.abs(x - s.x) < .022 + pad && Math.abs(y - s.y) < .022 + pad && regularOut(id); });
const clock12 = h => `${Math.floor(mod(h, 24))}:${String(Math.round(fract(h) * 60)).padStart(2, '0')}`;
const regularHours = id => `${clock12(REGULARS[id].hours[0])} to ${clock12(REGULARS[id].hours[1])}`;
// the street something's on, for telling somebody where to go. (A good few of the cross streets south of the old city all go by
// COAST ROAD: those are told by the avenue they're nearest)
function streetBy(x, y) {
  const l = laneNear(x, y), name = streetName(l.x, l.y); if (name && name !== 'COAST ROAD' && name !== 'SHORE WAY') return name;
  const ave = AVE_NAMES[worldBlock(Math.round((x - 1) / 8))]; return ave && ave !== 'SHORE WAY' ? ave : name || 'the corner';
}
// you've been told about somebody: they're on the map from now on
function hearOf(id) { const r = regulars[id]; if (r.heard || r.met) return false; r.heard = true; return true; }

// ---- what they say. Something about you or the others once each ([key, is it so, the line]), else the day's line
const inThePapers = kind => noto.log.some(e => e.kind === kind && e.day >= dayNum - 2);
const REGULAR_NOTICES = {
  dee: [
    ['ruiz', () => regulars.ruiz.met, '"You know Ruiz? Ruiz brings that patrol car here. I fix the brakes and we talk about baseball. That\'s all we talk about."'],
    ['marlow', () => regulars.marlow.met, '"Marlow owes me a gearbox. If he says it was a loan, it was a loan of a gearbox."'],
    ['bernie', () => bernie.met, '"Bernie? She drove the el when I was hopping the turnstiles. She always saw. She never once said."'],
    ['owned', () => owned.cars.length > 0, '"That one with the papers, I don\'t want. I respect it. I don\'t want it."'],
    ['paper', () => inThePapers('steal'), '"You made the paper. Page six, no picture. That\'s the best way to be in the paper."'],
    ['taxi', () => careerOf('taxi').n >= 3, '"I hear you drive a cab as well. So people pay you to take the car. That\'s clever."'],
    ['week', () => dayNum - regulars.dee.since >= 7, '"A week and you\'re still turning up. Most people do three cars and buy a motorcycle."'],
  ],
  priya: [
    ['dee', () => regulars.dee.met, '"My cousin Dee does cars. I don\'t ask about the cars and she doesn\'t ask about my filing."'],
    ['ruiz', () => regulars.ruiz.met, '"Officer Ruiz once spent an hour helping me find a parcel. It was under his hat. We don\'t mention it."'],
    ['marlow', () => regulars.marlow.met, '"There\'s a man outside the bar round the corner who always asks if I\'m \'looking for something bigger\'. I\'ve got nine clients and a cat."'],
    ['bernie', () => bernie.met, '"Bernie from the el? She used to hold the train for me. Every day for two years. I never knew her name until I sent her a card."'],
    ['paper', () => noto.level >= 40, '"There\'s a description going round that sounds a lot like you. It also sounds a lot like my dentist."'],
    ['courier', () => courierRecords.trips > 0, '"You did a roof run for the depot? On purpose? I just need things to go in at the front door."'],
    ['cook', () => careerOf('serve').n > 0, '"I saw you behind a counter. You carry four plates like somebody carrying three."'],
    ['week', () => dayNum - regulars.priya.since >= 7, '"A week. My last one lasted a day and a half, and he kept the trolley."'],
  ],
  marlow: [
    ['dee', () => regulars.dee.met, '"Dee thinks I owe a gearbox. It was a misunderstanding about whose gearbox it was."'],
    ['ruiz', () => regulars.ruiz.met, '"Ruiz and I were at school together. One of us copied the other\'s homework. We both say it was the other one."'],
    ['bernie', () => bernie.met, '"Bernie threw me off her train in a storm once. I was nine. I\'d have thrown me off too."'],
    ['priya', () => regulars.priya.met, '"That woman with the phone runs forty deliveries a day and never writes one down. If she ever went crooked we\'d all be out of work."'],
    ['museum', () => inThePapers('heist'), '"The museum? That was you? With the torches and the little red lights? I only read about it. I read about it four times."'],
    ['infamous', () => noto.level >= 60, '"You\'re getting well known. In this line that\'s not a compliment. Buy a hat."'],
    ['house', () => owned.homes.some(h => h.kind === 'home_island'), '"An island house. That\'s where I\'d go, if I were going. I\'m not going. Where is it, exactly?"'],
  ],
  ruiz: [
    ['dee', () => regulars.dee.met, '"Dee at the garage does my brakes. Good hands. Goes through a lot of cars, for somebody who doesn\'t sell any."'],
    ['marlow', () => regulars.marlow.met, '"If a man in a long coat outside a bar tells you he has a plan, he had the same plan at school. It was about candy."'],
    ['bernie', () => bernie.met, '"Give Bernie my best. She told me in \'09 my cap was on backwards. It had been a long parade."'],
    ['priya', () => regulars.priya.met, '"Priya double-parks. Every day, same spot. I walk round the other side of the block. It\'s good exercise."'],
    ['fire', () => careerOf('fire').n + careerOf('amb').n > 0, '"I heard you on the radio on that call. You sounded calm. None of us are calm. Nice touch."'],
    ['fish', () => fishLog.caught > 0, '"Fishing\'s the thing. Nobody\'s ever rung me about a fish."'],
    ['kiss', () => inThePapers('harass'), '"Somebody\'s going round kissing people. The description is \'confident\'. If you hear anything."'],
    ['paper', () => noto.level >= 25, '"I read the descriptions every morning. Medium build. Seen recently. I look up, and there you are. Funny."'],
  ],
};
const REGULAR_DAYS = {
  dee: ['"Sundays people leave cars where they shouldn\'t. I love a Sunday."', '"Monday. Three tow jobs and one of them was my own car."', '"Quiet. That means either nobody\'s driving or everybody\'s driving well. It\'s not the second one."',
    '"Vans are the ones to have. Nobody has ever looked twice at a van."', '"Somebody brought me a cab once. A CAB. It still had a man in it."', '"Friday night. Half this city\'s about to park badly."', '"Bring it in clean and I pay clean. Bring it in on three wheels and I pay for three wheels."'],
  priya: ['"I don\'t work Sundays. This isn\'t work, it\'s only eleven things."', '"Monday\'s list is Friday\'s list with the names changed."', '"If they say \'no rush\', it was due yesterday."', '"Halfway through the week. More than halfway through the coffee."',
    '"People will pay anything not to carry a thing up a stair."', '"Friday. Everybody remembers everything on a Friday."', '"Saturday\'s all cakes. Nobody ever needs a cake on a Tuesday."'],
  marlow: ['"Sunday. Banks shut, safes full. It\'s almost rude."', '"I used to plan for Mondays. Nobody\'s watching a Monday."', '"It\'s never the lock. It\'s never the alarm. It\'s always the man who wants one more bag."', '"Quiet hands, slow feet. That\'s the whole trade. The rest is hats."',
    '"The trick with a guard is that he\'s bored. You\'re the best thing that could happen to him. So don\'t."', '"Friday the casino can\'t count it fast enough."', '"If it goes wrong, walk. Running\'s how they pick you out."'],
  ruiz: ['"Sunday shift. Two lost dogs and a wedding."', '"Monday. Somebody\'s going to report their own car stolen, and then remember."', '"You want to lose a tail? Turn off, get out of sight, and sit still. I\'m telling you that as a driving tip."', '"The glazed ones go by eight. That\'s the real crime."',
    '"Half this job\'s walking. The other half\'s writing down where you walked."', '"Friday. I do Friday from in here, as far as I can."', '"Street racers tonight. They\'re not bad kids. They\'re just loud ones."'],
};
const REGULAR_HELLO = {
  dee: '"You lost? No? Dee. I fix cars. I also buy them, if nobody\'s going to come asking. Evenings are best."',
  priya: '"Are you busy? You don\'t look busy. Priya. I\'ve got six things to be in four places and two hands. I pay the same day."',
  marlow: '"Nice night. Marlow. I\'m between projects. Well. I\'m between people to do them with."',
  ruiz: '"Morning. Ruiz. This is my beat, and this is my corner of it. Don\'t mind the sugar."',
};
const REGULAR_AGAIN = {
  dee: ['"Still here. Still buying."', '"You\'ve got oil on you. Good."', '"Shutter\'s open. Don\'t lean on it."'],
  priya: ['She holds up a finger. She\'s on two calls.', '"Pick something. Any of it. Please."', '"You\'re still here! So\'s the list."'],
  marlow: ['He looks at the street like he\'s pricing it.', '"Patience. That\'s most of it."', '"Have you got the time? I\'ve got a watch. I just like to check it against people."'],
  ruiz: ['"Still on my break."', '"You want half? No. Good."', 'Ruiz nods at a passing car until it slows down.'],
};
// today's words: hello the first time, one thing a day after that. Being talked to daily is how they get to like you
function regularTalk(id, random = Math.random) {
  const r = regulars[id], today = r.day === dayNum; r.day = dayNum;
  if (r.shot != null) { r.shot = null; r.warmth = 0; return id === 'ruiz' ? '"The vest took it. My feelings didn\'t have one."' : '"Continuance. The good plan. You could have just said no."'; }
  if (!r.met) { Object.assign(r, { met: true, heard: true, warmth: 1, since: dayNum }); return REGULAR_HELLO[id]; }
  if (today) return REGULAR_AGAIN[id][Math.floor(random() * REGULAR_AGAIN[id].length)];
  regularWarm(id);
  const n = REGULAR_NOTICES[id].find(([k, so]) => !r.told.includes(k) && so());
  if (n) { r.told.push(n[0]); return n[2]; }
  return REGULAR_DAYS[id][mod(dayNum + 1, 7)]; // (Sunday's line first)
}

// ---- Officer Ruiz: something sugary goes a long way, and once a week a friend gets the benefit of the doubt
const RUIZ_LIKES = ['donut', 'coffee', 'latte', 'croissant', 'bagel'], RUIZ_FAVOUR_DAYS = 7;
const ruiz = { fed: -1, favour: -99 };
const ruizTreat = () => inv.findIndex(it => RUIZ_LIKES.includes(it.id) && (it.uses > 0 || !ITEMS[it.id].uses));
function feedRuiz() {
  const k = ruizTreat(); if (k < 0 || ruiz.fed === dayNum || tieCold('ruiz')) return '';
  const what = ITEMS[inv[k].id].name; removeInventoryAt(k); ruiz.fed = dayNum; regularWarm('ruiz', 2);
  return regularFriend('ruiz') ? `"${what[0].toUpperCase() + what.slice(1)}. You're all right. If one of ours ever has you by the collar over something small, say my name. Once. Don't wear it out."` : `"A ${what}? This isn't a bribe, is it? It's a small one if it is."`;
}
// what he'll tell a friend: a shop near here with no camera, and where the cars are tonight
function ruizTip() {
  const dull = doors.filter(d => !d.sh.base && d.sh.kind !== SHOP_APTS && d.sh.kind !== SHOP_SHUT && d.sh.word && !/^No\./.test(d.sh.word) && !shopHasCamera(d.sh) && near(d.x, d.y, px, py) < 26);
  if (!dull.length) return '"Every shop round here has a camera. I\'ve told them all they\'re wonderful."';
  const d = dull[mod(dayNum * 7, dull.length)];
  return `"The ${d.sh.word.toLowerCase()} ${directions(px, py, d.x, d.y)} never put a camera up. I've written to them twice. I'm only telling you so you'll be shocked, if anything happens."`;
}
// at the arrest (crime-ui.js openBusted): his name gets you off something small, once a week, if he likes you
const ruizVouches = () => regularFriend('ruiz') && regulars.ruiz.shot == null && !wanted.killed && wanted.stars <= 2 && !tieCold('ruiz') && dayNum - ruiz.favour >= (tieGone('marlow') ? 3 : RUIZ_FAVOUR_DAYS);
function sayRuiz() { ruiz.favour = dayNum; regulars.ruiz.warmth = Math.max(REGULAR_FRIEND, regulars.ruiz.warmth - 2); confiscateStolenGoods(); clearWanted(); }

// ---- the save: nothing for anybody you've neither met nor heard of
function regularsSave() {
  const out = {};
  for (const id of REGULAR_IDS) { const r = regulars[id]; if (r.met || r.heard) out[id] = { ...r, told: [...r.told] }; }
  if (!Object.keys(out).length) return undefined;
  return { who: out, ruiz: { ...ruiz }, ties: tiesSave() };
}
const savedInt = (v, lo, hi, or) => Number.isInteger(v) && v >= lo && v <= hi ? v : or;
function regularsLoad(d) {
  regularsReset(); tiesLoad(d?.ties); Object.assign(ruiz, { fed: -1, favour: -99 });
  if (!d || typeof d !== 'object') return;
  for (const id of REGULAR_IDS) {
    const r = d.who?.[id]; if (!r || typeof r !== 'object') continue;
    regulars[id] = { met: r.met === true, heard: r.heard === true || r.met === true, day: savedInt(r.day, -1, dayNum, -1), warmth: savedInt(r.warmth, 0, 99, 0), since: savedInt(r.since, 0, dayNum, dayNum),
      shot: savedInt(r.shot, 0, dayNum, null), told: (Array.isArray(r.told) ? r.told : []).filter(k => typeof k === 'string' && k.length < 20).slice(0, 40) };
  }
  ruiz.fed = savedInt(d.ruiz?.fed, -1, dayNum, -1); ruiz.favour = savedInt(d.ruiz?.favour, -99, dayNum, -99);
}
