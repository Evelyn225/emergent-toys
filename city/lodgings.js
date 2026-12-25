// ===== the rented room a new game starts in, and Bernie from 2B, who sits outside. The point of both is a reason to come
// back, so neither may ever be a nuisance:
// - Rent is taken by itself, once a week, and never your last few dollars. Short, it goes on the book. It stops at two
//   weeks, nobody throws you out, and all that happens is the landlord has the telly until you've paid.
// - Bernie never calls you over, stops you or gives you a deadline. She has something new to say once a day, she remembers
//   what you've done, and now and then she leaves you something for the room.
// Pure: lodgings-ui.js has the room, the rent book, her chair, and how a new game begins.
const RENT = 40, RENT_WEEK = 7, RENT_KEEP = 15, RENT_MOST = 2, RENT_AHEAD = 4; // (RENT_KEEP: what's left in your pocket at the least; RENT_MOST: weeks you can owe; RENT_AHEAD: weeks you can be paid up)
ITEMS.home_room = { name: 'rented room', price: RENT, kind: 'home' };
STOCK_WORD.REALTY.unshift('home_room');
const LANDLORD = 'Mr. Pell';

const rentedRoom = () => owned.homes.find(h => h.kind === 'home_room') || null;
const newRent = () => ({ due: dayNum + RENT_WEEK, owed: 0, telly: false });
// telly: he has it. due: the day the next week's is taken
function restoreRent(raw) {
  const r = newRent(); if (!raw || typeof raw !== 'object') return r;
  if (Number.isInteger(raw.due)) r.due = clamp(raw.due, dayNum - RENT_WEEK, dayNum + RENT_WEEK * (RENT_AHEAD + 1));
  r.owed = clamp(Math.floor(+raw.owed || 0), 0, RENT * RENT_MOST); r.telly = raw.telly === true;
  return r;
}
// what's to be read out, when there's a quiet moment ('' for nothing)
let rentNote = '';
const rentRow = (home, door) => ({ cell: home, kind: 'home_room', decor: [], fridge: [], pets: [], furnishings: { next: 1, parts: [] }, bathroomDoors: [false], door, rent: newRent() });
// the street door of a building, by one of its cells: what a home's told its way in is, and where Bernie sits
const lodgingDoor = cell => doors.find(d => d.sh === SHOP[cell]) || null;
// taking the room (a REALTY office, or a new game): the first week's in the price
function rentRoom(x, y, price = RENT) {
  if (rentedRoom()) return [false, '"You\'ve got one of our rooms already."'];
  const cell = freeHomeNear(x, y); if (cell < 0) return [false, '"Nothing to let round here right now."'];
  if (!pay(price)) return [false, `The first week is ${fmt$(price)}. You can't afford it.`];
  const d = lodgingDoor(cell), home = rentRow(cell, d && [d.x, d.y]); owned.homes.push(home);
  return [true, `You take a room at ${SHOP[cell].word}. ${fmt$(RENT)} a week, and the first one's paid. (H on your map)`];
}
// here: you're stood in the room (he won't walk off with the telly, or bring it back, while you're looking)
function settleRent(here = false) {
  const home = rentedRoom(); if (!home) return;
  const r = home.rent ||= newRent();
  // (another player's clock can be weeks off your own: you're not charged for time you didn't live)
  if (dayNum - r.due >= RENT_WEEK * RENT_MOST) r.due = dayNum;
  if (r.due - dayNum > RENT_WEEK * (RENT_AHEAD + 1)) r.due = dayNum + RENT_WEEK;
  while (dayNum >= r.due) {
    r.due += RENT_WEEK;
    const bill = r.owed + RENT;
    if (money - bill >= RENT_KEEP && pay(bill)) { r.owed = 0; rentNote = `Rent: ${fmt$(bill)}, paid. That's you for another week.`; continue; }
    if (bernie.warmth >= BERNIE_FRIEND && !bernie.covered) { bernie.covered = true; rentNote = `A note from ${LANDLORD}: "Bernie squared this week's rent. Don't make a habit of it."`; continue; }
    r.owed = Math.min(bill, RENT * RENT_MOST);
    if (r.owed < RENT * RENT_MOST) rentNote = `Rent's due, ${fmt$(r.owed)}. ${LANDLORD} has put it on the book. No rush.`;
  }
  if (here) return;
  if (!r.telly && r.owed >= RENT * RENT_MOST) { r.telly = true; rentNote = `A note from ${LANDLORD}: "Two weeks. I have borrowed your telly. Pay at the rent book and it comes back."`; }
  if (r.telly && !r.owed) r.telly = false;
}
function payRent() { // what you owe, or if that's nothing, a week ahead. -> [done, what to say]
  const home = rentedRoom(); if (!home) return [false, 'You don\'t rent a room.'];
  const r = home.rent ||= newRent();
  if (r.owed) {
    const some = Math.min(r.owed, Math.floor(money / RENT) * RENT); // (a week of it, if that's what you've got)
    if (!some || !pay(some)) return [false, `You owe ${fmt$(r.owed)}. You haven't got a week's worth yet.`];
    r.owed -= some; if (r.owed) return [true, `${fmt$(some)} off it. ${fmt$(r.owed)} to go.`];
    return [true, r.telly ? 'All square. The telly will be back next time you come in.' : 'All square.'];
  }
  if (r.due - dayNum > RENT_WEEK * (RENT_AHEAD - 1)) return [false, 'That\'s as far ahead as he\'ll take.'];
  if (!pay(RENT)) return [false, `A week is ${fmt$(RENT)}. You haven't got it yet.`];
  r.due += RENT_WEEK; return [true, 'A week ahead. He almost smiled.'];
}
// moving out, once there's somewhere else to go. What you kept there goes to the closet, which all your homes share
function leaveRentedRoom() {
  const home = rentedRoom(), next = owned.homes.find(h => h !== home);
  if (!home || !next) return [false, 'You\'ve nowhere else to sleep yet.'];
  if (home.rent?.owed) return [false, `Settle the ${fmt$(home.rent.owed)} first.`];
  const things = [...(home.decor || []), ...(home.fridge || [])].map(({ shelfPlacement, ...it }) => it);
  for (const p of homeFurnishings(home).parts) things.push({ id: p.id, uses: 0, furnishing: { on: p.on, track: p.track, photo: p.photo } });
  if (closet.length + things.length > HOME_STORE_SIZE) return [false, `Your closet needs room for ${things.length} more things first.`];
  closet.push(...things);
  next.pets ||= []; for (const p of home.pets || []) if (!next.pets.includes(p)) next.pets.push(p);
  owned.homes.splice(owned.homes.indexOf(home), 1); rentNote = '';
  return [true, things.length ? 'You hand back the key. Your things are in your closet at the new place.' : 'You hand back the key.'];
}

// ---- Bernie: she drove the el for thirty-one years, and now she sits
// met: she knows you. day: the last day you talked. warmth: how well you're getting on. asked, coffee: the coffee she wanted, and the
// last day you brought one. gifts: how many she's left you. told: what she's already brought up. covered: she's done your rent, the once
const BERNIE_NEW = () => ({ met: false, day: -1, warmth: 0, asked: false, coffee: -1, gifts: 0, told: [], covered: false, since: dayNum, shot: null });
const BERNIE_FRIEND = 8, BERNIE_FARE = 5;
const bernie = BERNIE_NEW();
const bernieReset = () => Object.assign(bernie, BERNIE_NEW());
// where she sits: her back to the wall, a step along from the door, clear of whatever else is on the pavement. { x, y, nx, ny }: n is out into the street
let bernieAt = { cell: -1, spot: null };
function bernieSpotBy(d) {
  const nx = -Math.sign(d.nx), ny = -Math.sign(d.ny), tx = -ny, ty = nx;
  for (const o of [.18, -.18, .23, -.23, .3, -.3, .38, -.38]) {
    const x = worldCoord(d.x + tx * o - nx * .062), y = worldCoord(d.y + ty * o - ny * .062), wall = u => map[idx(worldCoord(Math.floor(x - nx * .1 + tx * u)), worldCoord(Math.floor(y - ny * .1 + ty * u)))];
    if (map[idx(Math.floor(x), Math.floor(y))] || !(wall(0) > .3 && wall(-.06) > .3 && wall(.06) > .3)) continue;
    const by = (list, r) => (list[bi(Math.floor(x / 8), Math.floor(y / 8))] || []).some(q => Math.hypot(rel(q.x - x), rel(q.y - y)) < r);
    if (by(doorsB, .12) || by(machinesB, .14) || by(benchesB, .14) || by(treesB, .08) || (solidsB[bi(Math.floor(x / 8), Math.floor(y / 8))] || []).some(q => Math.hypot(rel(q.x - x), rel(q.y - y)) < Math.hypot(q.hl, q.hw) + .06)) continue;
    if (architectureBlocked(x, y) || landmarkBlocked(x, y)) continue;
    const g = (u, v) => outdoorGroundHeight(worldCoord(x + tx * u + nx * v), worldCoord(y + ty * u + ny * v)), z = g(0, 0); // (level: not on somebody's front steps)
    if ([[.05, 0], [-.05, 0], [.05, .04], [-.05, .04], [.05, -.03], [-.05, -.03]].some(([u, v]) => Math.abs(g(u, v) - z) > .002)) continue;
    return { x, y, nx, ny };
  }
  return null;
}
function bernieSpot() {
  const home = rentedRoom(); if (!home) return null;
  if (bernieAt.cell !== home.cell) { const d = lodgingDoor(home.cell); bernieAt = { cell: home.cell, spot: d && bernieSpotBy(d) }; }
  return bernieAt.spot;
}
const bernieBlocks = (x, y, pad = .03, z = 0) => { const s = owned.homes.length && z < .1 ? bernieSpot() : null; return !!s && Math.abs(x - s.x) < .028 + pad && Math.abs(y - s.y) < .028 + pad && bernieOut(); };
// out in the morning and the early evening, and not in the wet
const bernieOut = () => !!rentedRoom() && (tod >= 6.5 && tod < 12 || tod >= 16.5 && tod < 21) && rain < .3 && snow < .3 && !dream && !(bernie.shot != null && dayNum <= bernie.shot);
// for the room, in the order she'd get round to it: how well she has to know you, what, where it goes, and how she puts it
const BERNIE_GIFTS = [
  { warmth: 2, id: 'f_plant', at: [4.7, 1.32, 0], line: '"I left you something in the corner by the telly. It only wants water. We should all be so easy."' },
  { warmth: 5, id: 'f_clock', at: [3.05, 1.04, 0, 1.62], line: '"Hung a clock on that nail in your room. It was in my cab for eleven years. It runs a minute fast, so you won\'t."' },
  { warmth: 9, id: 'f_lamp', at: [1.42, 5.47, 0], line: '"There\'s a lamp by your window now. I like to see a light on up there."' },
];
function bernieGift() { // -> what she says, or '' if there's nothing yet. A place that's taken (you've moved things about) and it's in your closet instead
  const home = rentedRoom(), g = BERNIE_GIFTS[bernie.gifts]; if (!home || !g || bernie.warmth < g.warmth) return '';
  const F = homeFurnishings(home), d = HOME_FURNITURE[g.id], [x, y, a, z = 0] = g.at;
  const taken = F.parts.some(p => !HOME_FURNITURE[p.id].rug && !!HOME_FURNITURE[p.id].wall === !!d.wall && Math.hypot(p.x - x, p.y - y) < .7);
  if (taken && closet.length >= HOME_STORE_SIZE) return '';
  if (taken) closet.push({ id: g.id, uses: 0 }); else F.parts.push({ key: F.next++, id: g.id, x, y, a, z, on: true, track: 0, photo: 0 });
  bernie.gifts++;
  return taken ? `"I've put ${/^[aeiou]/.test(d.name) ? 'an' : 'a'} ${d.name} in your closet. Find a spot for it."` : g.line;
}
// something about you, once each: [key, is it so, what she says]
const BERNIE_NOTICES = [
  ['jail', () => bernie.met && noto.log.some(e => e.day >= bernie.since) && noto.level >= 25, '"I saw the paper. I\'m not asking. I\'m only saying I saw it."'],
  ['owing', () => !!rentedRoom()?.rent?.telly, '"Saw Pell on the stairs with your telly. He\'ll bring it back. He can\'t work the remote."'],
  ['moved', () => owned.homes.length > 1, '"So you bought a place. Good. Come and sit anyway, now and then."'],
  ['car', () => owned.cars.length > 0, '"That your car? Thirty-one years I had a whole train. Never once found parking either."'],
  ['pet', () => owned.homes.some(h => h.pets?.length), '"I heard paws up there. Pell says no pets. Pell says a lot of things."'],
  ['courier', () => courierRecords.trips > 0, '"Somebody was running about on the roofs. Wouldn\'t know anything about that, would you."'],
  ['fish', () => fishLog.caught > 0, '"You smell of the pier. That\'s not a complaint."'],
  ['week', () => dayNum - bernie.since >= 7, '"A week you\'ve been here. The last one in 3C lasted four days."'],
];
const BERNIE_DAYS = {
  Mon: '"Mondays I used to do the first train out. Six people and a dog. Always the same dog."', Tue: '"Nothing happens on a Tuesday. That\'s what they\'re for."',
  Wed: '"If you go down the pier, go before noon. After that it\'s all elbows."', Thu: '"Sit in the front car, if you take the el. You see it all coming."',
  Fri: '"The fish-off\'s on at the bait hut today. I came second once. We don\'t discuss it."', Sat: '"Fireworks tonight, nine o\'clock, off the pier. The roof here does fine, if your knees do."',
  Sun: '"Sunday. The bells go at the cathedral and every dog on the street has an opinion."',
};
const bernieTomorrow = () => { const d = WEEKDAYS[mod(dayNum + 1, 7)], e = EVENTS.find(q => q[0] === d); return e?.[3] === 'fireworks' ? '"Fireworks tomorrow night, nine o\'clock, off the pier. First ones are free. So are the rest."' : e?.[3] === 'fishing-competition' ? '"Fish-off tomorrow at the bait hut. Bring a rod and low expectations."' : ''; };
const BERNIE_AGAIN = ['She nods at the street, as if it had said something.', '"Go on. It won\'t explore itself."', '"Still here. So am I."', 'She tips the thermos at you.'];
const bernieCoffee = () => inv.findIndex(it => (it.id === 'coffee' || it.id === 'latte') && it.uses > 0);
// what E would say it does
const berniePrompt = () => !bernie.met ? 'E: say hello' : bernieCoffee() >= 0 && bernie.coffee !== dayNum ? 'E: give Bernie the coffee' : 'E: talk to Bernie';
// one press: { say, t, cafe } (cafe: show the way to one). where: the nearest one's name, if there is one
function bernieTalk(random = Math.random) {
  const out = (line, more = {}) => ({ say: line, t: clamp(line.length / 16, 3, 8), ...more });
  const today = bernie.day === dayNum, cup = bernieCoffee(); bernie.day = dayNum;
  if (bernie.shot != null) { bernie.shot = null; bernie.warmth = 1; return out('"Continuance. The premium plan, thirty-one years of union dues. Don\'t do that again."'); }
  if (!bernie.met) { bernie.met = true; bernie.warmth = 1; bernie.since = dayNum; return out('"You\'ll be 3C. Bernie, 2B. I drove the el for thirty-one years. Now I sit."'); }
  if (cup >= 0 && bernie.coffee !== dayNum) {
    const first = bernie.coffee < 0; inv[cup].uses = 0; removeInventoryAt(cup); // (hers now, the cup and all)
    bernie.coffee = dayNum; bernie.asked = true; bernie.warmth += 2;
    return out(bernieGift() || (first ? '"Now that\'s a neighbour."' : '"You remembered. Sit, if you like. I don\'t talk much."'));
  }
  if (!bernie.asked) { bernie.asked = true; earn(BERNIE_FARE); return out(`"If you pass a cafe, bring me back a coffee? Here's ${fmt$(BERNIE_FARE)}. No hurry. I'm not going anywhere."`, { cafe: true }); }
  if (today) { // you've had today's
    const next = !bernie.told.includes('next' + dayNum) && bernieTomorrow();
    if (next) { bernie.told = bernie.told.filter(k => !k.startsWith('next')); bernie.told.push('next' + dayNum); return out(next); }
    if (bernie.coffee >= 0 && !bernie.told.includes('work')) { bernie.told.push('work'); return out('"Short of money? Any cafe or diner. Ask at the counter, they\'re always a pair of hands down."'); }
    return out(BERNIE_AGAIN[Math.floor(random() * BERNIE_AGAIN.length)]);
  }
  bernie.warmth++;
  const gift = bernieGift(); if (gift) return out(gift);
  const n = BERNIE_NOTICES.find(([k, so]) => !bernie.told.includes(k) && so()); if (n) { bernie.told.push(n[0]); return out(n[2]); }
  return out(BERNIE_DAYS[weekday()]);
}

// ---- the save: nothing at all if you've never met her
const bernieSave = () => bernie.met ? { ...bernie, told: [...bernie.told] } : undefined;
function bernieLoad(d) {
  bernieReset(); rentNote = ''; if (!d || typeof d !== 'object' || d.met !== true) return;
  const day = (v, or) => Number.isInteger(v) ? v : or;
  Object.assign(bernie, { met: true, asked: d.asked === true, covered: d.covered === true, day: day(d.day, -1), coffee: day(d.coffee, -1), since: day(d.since, dayNum), shot: day(d.shot, null),
    warmth: clamp(Math.floor(+d.warmth || 0), 0, 9999), gifts: clamp(Math.floor(+d.gifts || 0), 0, BERNIE_GIFTS.length), told: (Array.isArray(d.told) ? d.told : []).filter(k => typeof k === 'string' && k.length < 20).slice(0, 40) });
}
