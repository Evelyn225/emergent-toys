// ===== owning a business: a cafe, any one of them, or the garage Dee works out of. Somewhere to put real money, and something
// to look in on. You choose who works there, what it charges and what it's called; it takes money while you're elsewhere,
// and now and then something goes wrong and waits for you.
// Kept from being a nuisance, like the rest of the city's regular things: a day never loses you money, trouble never comes in
// twos and has no clock on it (it only halves what comes in), and nobody rings you more than once about it.
// Pure: business-ui.js has the books, the people behind the counter and the sign over the door.
const BIZ = {
  cafe: { word: 'CAFE', name: 'cafe', price: 9000, base: 280, days: [1.2, .9, .9, 1, 1, 1.1, 1.3], // (what a middling day brings in; Sunday first)
    better: { machine: { name: 'A better coffee machine', cost: 1400, more: .15, note: 'it has a name. The name is Italian' }, tables: { name: 'New tables and chairs', cost: 2200, more: .2, note: 'people stay longer if it doesn\'t wobble' } } },
  garage: { word: 'AUTO REPAIR', name: 'garage', price: 14000, cheap: 8000, base: 340, days: [.7, 1.3, 1, 1, 1, 1.1, .9],
    better: { booth: { name: 'A paint booth', cost: 1800, more: .15, note: 'any color, as long as it dries' }, lift: { name: 'A second lift', cost: 2600, more: .2, note: 'two cars in the air at once' } } },
};
const BIZ_KINDS = Object.keys(BIZ), BIZ_SIGN = 450, BIZ_SELL = .6, BIZ_SAFE = 5, BIZ_STAFF = 2, BIZ_ALONE = .35, BIZ_DEE = .5, BIZ_CATCH = 7; // (BIZ_SAFE: days' takings the safe holds; ALONE: what it does with nobody in it; CATCH: the most days ever added up at once)
const BIZ_PRICES = [{ name: 'Cheap', more: .8, rep: 1.5 }, { name: 'Fair', more: 1, rep: 0 }, { name: 'Dear', more: 1.25, rep: -1.5 }];
// who's looking for work. work: how much of the place they carry; wage: a day; say: all you're told; known: what you've learned after three days
const BIZ_PEOPLE = {
  quick: { work: .55, wage: 70, say: ['"I carry six plates. I talk the whole time."', '"I\'m fast. I\'ve been told it\'s a lot."'], known: 'fast, and worth it' },
  steady: { work: .42, wage: 45, say: ['"I\'m never late. I\'m never early either."', '"I like a list."'], known: 'steady' },
  charm: { work: .4, wage: 65, rep: 1.2, say: ['"People tell me things. I don\'t know why."', '"I remember everybody\'s dog."'], known: 'customers come back for them' },
  clumsy: { work: .3, wage: 25, trouble: .14, say: ['"I left the last place after the shelf thing."', '"I\'m cheap. There\'s a reason. It\'s fine."'], known: 'things break near them' },
  fingers: { work: .5, wage: 40, takes: .18, say: ['"I\'m very good with money. Very good."', '"I don\'t need much. I manage."'], known: 'good at it. The till never quite adds up' },
  green: { work: .22, wage: 20, grows: .03, say: ['"It\'s my first job. Is this the form?"', '"I\'ve read about it. I\'ve read a lot about it."'], known: 'learning, and quickly' },
};
const BIZ_NAMES = ['Ines', 'Tomas', 'Wren', 'Oscar', 'Mei', 'Dov', 'Halima', 'Pete', 'Yuki', 'Anton', 'Rosa', 'Kit', 'Femi', 'Greta', 'Sol', 'Nadia'];
const biz = { cafe: null, garage: null }; // { x, y (its door), day, since, till, days (in the safe), rep, price, staff, better, trouble, last, name, book, worked, tried }
const bizReset = () => { for (const k of BIZ_KINDS) biz[k] = null; bizMemo.clear(); bizSigns = []; };
const bizMemo = new Map(); // kind -> { b, door }
const bizHash = (kind, d, s) => hash(d * 31 + BIZ_KINDS.indexOf(kind) * 7, s, 8419);
const bizRound = v => Math.round(v / 5) * 5;

// ---- where it is. (By its door's place, so a save outlives a street being redrawn)
function bizDoor(kind) {
  const b = biz[kind]; if (!b) return null;
  const m = bizMemo.get(kind); if (m && m.b === b) return m.door;
  let door = null, bd = Infinity; for (const d of doors) if (d.sh.word === BIZ[kind].word) { const q = near(d.x, d.y, b.x, b.y); if (q < bd) { bd = q; door = d; } }
  bizMemo.set(kind, { b, door }); return door;
}
const bizOf = sh => { for (const k of BIZ_KINDS) if (biz[k] && bizDoor(k)?.sh === sh) return k; return ''; };
let bizSigns = []; // [{ cell, name }]: what you've had painted over a door, by a cell of its building (bad-sleep.js signWord; the drawing threads are sent it: render-workers.js)
const bizSignsRead = () => { bizSigns = BIZ_KINDS.filter(k => biz[k]?.name && bizDoor(k)).map(k => ({ cell: SHOP.indexOf(bizDoor(k).sh), name: biz[k].name })); };
const bizTitle = kind => biz[kind]?.name || `your ${BIZ[kind].name}`;
const bizCleanName = v => String(v ?? '').toUpperCase().replace(/[^A-Z0-9 '&!.-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim();
// Dee's still at the garage: she runs half of it, for the use of it
const bizDee = kind => kind === 'garage' && regulars.dee.met && !tieAway('dee');

// ---- buying one. What's for sale at a shop, and for how much ({ kind, cost, no: why not })
function bizOffer(sh) {
  const kind = BIZ_KINDS.find(k => BIZ[k].word === sh?.word); if (!kind || biz[kind]) return null;
  if (kind === 'cafe') return { kind, cost: BIZ.cafe.price, no: '' };
  if (regularSpot('dee')?.door.sh !== sh) return null;
  return tieGone('dee') ? { kind, cost: BIZ.garage.cheap, no: '' } : { kind, cost: BIZ.garage.price, no: tieAway('dee') || regulars.dee.shot != null && dayNum <= regulars.dee.shot ? 'Dee isn\'t about, and nobody else here can sell you anything. A few days, they say.' : regularFriend('dee') ? '' : '"It\'s Dee\'s place. She\'d have to like you a lot more than this."' };
}
function buyBiz(sh) { // -> [done, what to say]
  const o = bizOffer(sh); if (!o) return [false, 'It isn\'t for sale.']; if (o.no) return [false, o.no];
  const d = doors.find(d => d.sh === sh); if (!d) return [false, 'It isn\'t for sale.'];
  if (!pay(o.cost)) return [false, `They want ${fmt$(o.cost)}. You haven't got it.`];
  biz[o.kind] = { x: d.x, y: d.y, day: dayNum, since: dayNum, till: 0, days: 0, rep: 50, price: 1, staff: [], better: [], trouble: null, last: dayNum, name: '', book: [], worked: -1, tried: -1, told: false };
  return [true, o.kind === 'cafe' ? 'You sign four times. They hand you a key, a mop and a list of people who owe them for muffins. It\'s yours. Now it needs somebody behind the counter.'
    : tieGone('dee') ? 'The bank gives you the keys in an envelope. There\'s a baseball cap on the hook by the door. It\'s yours.' : '"Halves," says Dee. "I do the cars. You do the everything else. If anybody asks, it\'s all brakes." It\'s yours.'];
}
const bizSellFor = kind => { const b = biz[kind]; return bizRound((BIZ[kind].price * (kind === 'garage' && tieGone('dee') ? BIZ.garage.cheap / BIZ.garage.price : 1) + b.better.reduce((n, id) => n + BIZ[kind].better[id].cost, 0)) * BIZ_SELL) + b.till; };
function sellBiz(kind) { if (!biz[kind]) return 0; const got = bizSellFor(kind); biz[kind] = null; bizMemo.delete(kind); bizSignsRead(); earn(got); return got; }

// ---- the people. Three looking for work each week, whoever's already with you aside
function bizApplicants(kind) {
  const b = biz[kind], week = Math.floor(dayNum / 7), out = [], ids = Object.keys(BIZ_PEOPLE), used = new Set(b.staff.map(s => s.name));
  for (let k = 0; out.length < 3 && k < 30; k++) {
    const name = BIZ_NAMES[Math.floor(bizHash(kind, week, 40 + k) * BIZ_NAMES.length)], id = ids[Math.floor(bizHash(kind, week, 80 + k) * ids.length)];
    if (used.has(name) || out.some(o => o.id === id) || BIZ_KINDS.some(o => biz[o]?.staff.some(s => s.name === name))) continue;
    used.add(name); out.push({ name, id, wage: BIZ_PEOPLE[id].wage, say: BIZ_PEOPLE[id].say[Math.floor(bizHash(kind, week, 120 + k) * 2)] });
  }
  return out;
}
function bizHire(kind, name) { const b = biz[kind], who = bizApplicants(kind).find(o => o.name === name); if (!who || b.staff.length >= BIZ_STAFF) return false; b.staff.push({ name, id: who.id, since: dayNum }); return true; }
function bizLetGo(kind, name) { const b = biz[kind], n = b.staff.findIndex(s => s.name === name); if (n < 0) return false; b.staff.splice(n, 1); if (b.trouble?.k === 'short') b.trouble = null; return true; }
const bizWork = s => { const p = BIZ_PEOPLE[s.id]; return p.work + (p.grows ? Math.min(.2, p.grows * Math.max(0, dayNum - s.since)) : 0); };
const bizKnown = s => dayNum - s.since >= 3 ? BIZ_PEOPLE[s.id].known : 'too soon to say';
const bizWages = b => b.staff.reduce((n, s) => n + BIZ_PEOPLE[s.id].wage, 0);

// ---- a day's trade
function bizTakings(kind, day) {
  const b = biz[kind], K_ = BIZ[kind], crew = BIZ_ALONE + b.staff.reduce((n, s) => n + bizWork(s), 0) * (1 - BIZ_ALONE / 2) + (bizDee(kind) ? BIZ_DEE : 0);
  return K_.base * (.4 + b.rep / 100 * 1.2) * K_.days[mod(day + 1, 7)] * (.85 + .3 * bizHash(kind, day, 1)) * BIZ_PRICES[b.price].more * (1 + b.better.reduce((n, id) => n + K_.better[id].more, 0)) * Math.min(1.7, crew) * (b.trouble ? .5 : 1);
}
function bizDayDone(kind, day) {
  const b = biz[kind], took = bizTakings(kind, day), wages = bizWages(b), gone = b.staff.reduce((n, s) => n + (BIZ_PEOPLE[s.id].takes || 0), 0) * took, net = Math.max(0, bizRound(took - wages - gone));
  if (b.days < BIZ_SAFE) { b.till += net; b.days++; b.book.unshift({ day, took: bizRound(took - gone), wages: Math.min(wages, bizRound(took - gone)), net }); b.book.length = Math.min(b.book.length, 7); }
  b.rep = clamp(b.rep + BIZ_PRICES[b.price].rep + b.staff.reduce((n, s) => n + (BIZ_PEOPLE[s.id].rep || 0), 0) - (b.trouble ? 2 : 0) - (b.staff.length || bizDee(kind) ? 0 : 1.5) + (50 - b.rep) * .05, 5, 100);
  if (!b.trouble && day - b.last >= 3 && bizHash(kind, day, 2) < .3 + b.staff.reduce((n, s) => n + (BIZ_PEOPLE[s.id].trouble || 0), 0)) bizTrouble(kind, day);
}
// the days since you last thought about it, a week of them at most. (Another player's clock can be weeks off your own: you're
// not paid for days you didn't live)
function settleBiz() {
  for (const kind of BIZ_KINDS) {
    const b = biz[kind]; if (!b) continue;
    if (b.day > dayNum || dayNum - b.day > 1 && netFollowsClock()) b.day = dayNum; if (dayNum - b.day > BIZ_CATCH) b.day = dayNum - BIZ_CATCH;
    if (b.last > dayNum) b.last = dayNum; for (const s of b.staff) if (s.since > dayNum) s.since = dayNum;
    while (b.day < dayNum) bizDayDone(kind, b.day++);
  }
}
function bizCollect(kind) { const b = biz[kind], got = b.till; b.till = 0; b.days = 0; if (got) earn(got); return got; }
function bizImprove(kind, id) { const b = biz[kind], u = BIZ[kind].better[id]; if (!u || b.better.includes(id) || !pay(u.cost)) return false; b.better.push(id); b.rep = Math.min(100, b.rep + 3); return true; }
function bizRename(kind, name) { const b = biz[kind], n = bizCleanName(name); if (!n || n === b.name || !pay(BIZ_SIGN)) return false; b.name = n; bizSignsRead(); return true; }
// you've done a shift in your own place
function bizWorked(kind) { const b = biz[kind]; if (!b || b.worked === dayNum) return ''; b.worked = dayNum; b.rep = Math.min(100, b.rep + 4); if (b.trouble?.k === 'inspector') { b.trouble = null; b.last = dayNum; return ' And it\'s clean enough for anybody\'s inspector.'; } return ' They like seeing the owner carry plates.'; }

// ---- when it goes wrong. text: what's happened; ways: what you can do ({ name, note, cost, can, run: b => what's said }). Whatever's
// run, that's the end of it, unless it sets b.trouble again
const bizRep = (b, n) => { b.rep = clamp(b.rep + n, 5, 100); };
const bizHalf = (kind, b) => bizHash(kind, dayNum, 60 + b.trouble.day % 9) < .5;
const bizByHand = { name: 'Fix it yourself', note: 'works about half the time, and one go a day', can: (b) => b.tried !== dayNum };
const BIZ_TROUBLE = {
  machine: { at: ['cafe'], text: 'The coffee machine is making a noise like a seagull. The coffee tastes like it too.', ways: kind => [
    { name: 'Buy the part', cost: 160, run: () => 'It hums. It\'s never hummed before.' },
    { ...bizByHand, run: b => bizHalf(kind, b) ? 'You hit it where it looked guilty. It stops.' : (b.tried = dayNum, b.keep = true, 'Now it\'s two seagulls.') },
    ...(regularFriend('dee') && !tieAway('dee') ? [{ name: 'Ask Dee to look at it', note: 'she owes you a favor or two', run: () => '"It\'s a small engine that makes soup," says Dee. Ten minutes. She won\'t take anything.' }] : [])] },
  inspector: { at: ['cafe'], text: 'An inspector came. She ran one finger along one shelf and wrote for a long time. She\'s coming back.', ways: () => [
    { name: 'Get cleaners in', cost: 90, run: b => (bizRep(b, 2), 'She comes back, runs the finger along the shelf, and looks disappointed.') },
    { name: 'Leave it', note: 'or work a shift here (J), and clean it yourself', run: b => (bizRep(b, -9), 'There\'s a certificate in the window now. It\'s not a good letter.') }] },
  review: { at: ['cafe', 'garage'], text: kind => kind === 'cafe' ? 'Somebody\'s written about the place. One star. "The croissant looked at me."' : 'Somebody\'s written about the place. One star. "They fixed it. I just didn\'t like how."', ways: () => [
    { name: 'Something free for everybody, all day', cost: 70, run: b => (bizRep(b, 7), 'By four there\'s a queue. By six there are eleven new reviews. One of them\'s about the queue.') },
    { name: 'Write back', note: 'could go either way', run: b => { const ok = hash(dayNum, 77, 8419) < .5; bizRep(b, ok ? 4 : -4); return ok ? 'You were funny about it. People like that.' : 'You were funny about it. They didn\'t think so.'; } },
    { name: 'Frame it', note: '', run: b => (bizRep(b, -2), 'It hangs by the door. Everybody reads it. Some of them laugh.') }] },
  insurance: { at: ['cafe', 'garage'], text: 'Two men came in, bought nothing, and said what a shame it would be if anything happened to the window.', ways: () => [
    { name: 'Pay them', cost: 150, run: () => 'They count it twice and compliment the window.' },
    ...(regularFriend('ruiz') && !tieCold('ruiz') ? [{ name: 'Ask Ruiz to have his break here', note: 'uniform and all', run: () => 'He sits by the window for a morning. The two men walk past it, and keep walking.' }] : []),
    ...(regularFriend('marlow') && !tieAway('marlow') ? [{ name: 'Mention it to Marlow', note: 'he knows them. He knows everybody', run: () => '"Those two? They were in my year." You don\'t see them again. A fruit basket comes.' }] : []),
    { name: 'Say no', note: 'it\'s probably talk', run: b => hash(dayNum, 78, 8419) < .5 ? 'It was talk.' : (b.trouble = { k: 'window', day: dayNum }, b.keep = true, 'It wasn\'t talk. There\'s glass everywhere.') }] },
  window: { at: [], text: 'The front window\'s in pieces. There\'s a brick with a bow on it.', ways: () => [{ name: 'New glass', cost: 140, run: () => 'You can see out again. It was nicer before you could see out.' }, { name: 'Cardboard', note: '', run: b => (bizRep(b, -8), 'It says THIS WAY UP on it. It isn\'t.') }] },
  short: { at: ['cafe', 'garage'], if: b => b.staff.some(s => s.id === 'fingers'), who: b => b.staff.find(s => s.id === 'fingers').name, text: (kind, b) => `The till's short. Not by a lot. By about the same every day, and only when ${BIZ_TROUBLE.short.who(b)}'s on.`, ways: (kind, b) => { const who = BIZ_TROUBLE.short.who(b); return [
    { name: `Ask ${who} about it`, note: 'just the two of you', run: b => { const s = b.staff.find(s => s.name === who); if (hash(dayNum, 79, 8419) < .6) { s.id = 'steady'; s.since = Math.min(s.since, dayNum - 3); b.till += 80; return `${who} doesn't say anything for a while. The next morning there's $80 in the till and a note: "I'll do better. I'd like to stay."`; } b.staff.splice(b.staff.indexOf(s), 1); return `${who} laughs, takes off the apron, and is gone by lunch.`; } },
    { name: `Let ${who} go`, note: 'today', run: b => { b.staff = b.staff.filter(s => s.name !== who); return `${who} shrugs. "Worth a try," and takes a muffin.`; } },
    { name: 'Leave it', note: 'good help\'s hard to find', run: () => 'You move the decimal point in your head, and get on with your day.' }]; } },
  scratch: { at: ['garage'], text: 'A customer\'s car has a dent it didn\'t come in with. The customer has a photograph.', ways: () => [
    { name: 'Pay for it', cost: 120, run: b => (bizRep(b, 4), 'They shake your hand. They tell people.') }, { name: '"It was like that."', note: 'there\'s a photograph', run: b => (bizRep(b, -8), 'They tell people. They bring the photograph.') }] },
  jammed: { at: ['garage'], text: 'The lift\'s stuck, all the way up, with somebody\'s hatchback on it.', ways: kind => [
    { name: 'A new motor', cost: 220, run: () => 'Down it comes. The owner thanks you for the wash. Nobody washed it.' }, { ...bizByHand, run: b => bizHalf(kind, b) ? 'It drops eight inches, thinks about it, and comes down like a lift.' : (b.tried = dayNum, b.keep = true, 'It goes up another inch. You didn\'t know there was another inch.') }] },
  patrol: { at: ['garage'], if: () => regulars.ruiz.met && !tieCold('ruiz'), text: 'Ruiz has brought the patrol car in. It squeaks. He says he can wait.', ways: () => [
    { name: 'On the house', cost: 40, run: () => (regularWarm('ruiz', 3), '"You didn\'t have to do that." He listens to it not squeak. "Huh."') }, { name: 'Full price', note: 'it goes in the till', run: b => (b.till += 180, 'The city pays. The city takes ninety days and a form, but it pays.') }] },
  hot: { at: ['garage'], text: 'The blue one in the second bay was reported stolen on Tuesday. It was brought in on Wednesday, for a new color.', ways: () => [
    { name: 'Ring it in', note: '', run: b => (bizRep(b, 5), 'The owner comes for it in person. They cry on the hood a bit.') },
    ...(regulars.dee.met && !tieAway('dee') ? [{ name: 'Say nothing. Tell Dee', note: 'she\'ll see you right for it', run: () => { earn(350); noto.level = clamp(noto.level + 3, 0, 100); return `"What blue one?" says Dee. ${fmt$(350)}, folded very small.`; } }] : [])] },
};
function bizTrouble(kind, day) {
  const b = biz[kind], list = Object.keys(BIZ_TROUBLE).filter(k => BIZ_TROUBLE[k].at.includes(kind) && k !== b.was && (!BIZ_TROUBLE[k].if || BIZ_TROUBLE[k].if(b)));
  b.trouble = { k: list[Math.floor(bizHash(kind, day, 3) * list.length)], day }; b.told = false;
}
const bizTroubleText = kind => { const b = biz[kind], t = b?.trouble && BIZ_TROUBLE[b.trouble.k]; return !t ? '' : typeof t.text === 'function' ? t.text(kind, b) : t.text; };
const bizWays = kind => { const b = biz[kind]; return b?.trouble ? BIZ_TROUBLE[b.trouble.k].ways(kind, b) : []; };
function bizSettle(kind, n) { // -> what's said, or '' if you can't
  const b = biz[kind], w = bizWays(kind)[n]; if (!w || w.can && !w.can(b) || w.cost && !pay(w.cost)) return '';
  const was = b.trouble.k; b.keep = false; const line = w.run(b); if (!b.keep) { b.trouble = null; b.was = was; b.last = dayNum; } delete b.keep; return line;
}

// ---- what the others make of it
REGULAR_NOTICES.dee.push(['b-sale', () => !biz.garage && regularFriend('dee') && money >= BIZ.garage.price, '"You\'ve got the look of somebody with money and no plan. I could use a partner. Go in and ask at the counter, by day."'], ['b-garage', () => !!biz.garage, '"Partners. My cousin had cards printed when she got one. I\'m not having cards printed."']);
REGULAR_NOTICES.priya.push(['b-sale', () => !biz.cafe && money >= BIZ.cafe.price, '"They\'d all sell, you know. The cafes. Nine thousand, any of them. You just ask at the counter. I\'ve asked. I just haven\'t got nine thousand."'], ['b-cafe', () => !!biz.cafe, '"You bought a CAFE? I\'ve been trying to leave one all day. I\'ll send people. I\'ll send so many people."']);
REGULAR_NOTICES.marlow.push(['b-lot', () => !biz.garage && tieGone('dee'), '"Dee\'s garage is up for sale. The bank has it. Eight thousand, and nobody\'s asked. I wouldn\'t either."'], ['b-any', () => BIZ_KINDS.some(k => biz[k]), '"A legitimate business. I always wanted one. You can do anything behind one of those."']);
REGULAR_NOTICES.ruiz.push(['b-cafe', () => !!biz.cafe, '"I hear you own a place that does coffee. I\'m a loyal man. But I\'m listening."']);
BERNIE_NOTICES.push(['b-any', () => BIZ_KINDS.some(k => biz[k]), '"A business owner, in 2A. Pell stood up straighter when I told him."']);

// ---- the save
const bizSave = () => BIZ_KINDS.some(k => biz[k]) ? Object.fromEntries(BIZ_KINDS.filter(k => biz[k]).map(k => [k, { ...biz[k], staff: biz[k].staff.map(s => ({ ...s })), better: [...biz[k].better], book: biz[k].book.map(e => ({ ...e })) }])) : undefined;
function bizLoad(d) {
  bizReset(); if (!d || typeof d !== 'object') return;
  const num = (v, lo, hi, or) => Number.isFinite(v) ? clamp(v, lo, hi) : or;
  for (const kind of BIZ_KINDS) {
    const r = d[kind]; if (!r || typeof r !== 'object' || !Number.isFinite(r.x) || !Number.isFinite(r.y)) continue;
    const t = r.trouble && Object.hasOwn(BIZ_TROUBLE, r.trouble.k) && BIZ_TROUBLE[r.trouble.k], staff = (Array.isArray(r.staff) ? r.staff : []).filter(s => s && Object.hasOwn(BIZ_PEOPLE, s.id) && BIZ_NAMES.includes(s.name)).slice(0, BIZ_STAFF).map(s => ({ name: s.name, id: s.id, since: savedInt(s.since, -9, dayNum, dayNum) }));
    const b = biz[kind] = { x: r.x, y: r.y, day: savedInt(r.day, 0, dayNum, dayNum), since: savedInt(r.since, 0, dayNum, dayNum), till: num(r.till, 0, 1e5, 0), days: savedInt(r.days, 0, BIZ_SAFE, 0), rep: num(r.rep, 5, 100, 50), price: savedInt(r.price, 0, 2, 1), staff,
      better: Object.keys(BIZ[kind].better).filter(id => Array.isArray(r.better) && r.better.includes(id)), trouble: null, last: savedInt(r.last, 0, dayNum, dayNum), name: bizCleanName(typeof r.name === 'string' ? r.name : ''), worked: savedInt(r.worked, -1, dayNum, -1), tried: savedInt(r.tried, -1, dayNum, -1), told: r.told === true, was: typeof r.was === 'string' ? r.was.slice(0, 20) : undefined,
      book: (Array.isArray(r.book) ? r.book : []).filter(e => e && [e.day, e.took, e.wages, e.net].every(Number.isFinite)).slice(0, 7).map(({ day, took, wages, net }) => ({ day, took, wages, net })) };
    if (t && (!t.if || t.if(b))) b.trouble = { k: r.trouble.k, day: savedInt(r.trouble.day, 0, dayNum, dayNum) };
  }
  bizSignsRead();
}
