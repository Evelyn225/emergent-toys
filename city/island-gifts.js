// ===== what the islands give you. Crescent Sands: every morning at six the tide leaves a few things along the cove. Most
// of it's junk, some of it's worth having, and some of it's yours: whatever the police or the backrooms never gave back,
// and anything you left too near the water. With enough wrongness (wrong.js), something you haven't lost yet.
// Cormorant Rock: the birds like fish. Put one down near the roost and it's taken, and the next morning there's something
// by the sign for it, better for a better fish. Leave them a tenant and they all go, for a week.
// Pure: island-gifts-ui.js puts the things on the ground, and has the birds.
Object.assign(ITEMS, {
  seashell: { name: 'seashell', price: 3, kind: 'gear', fished: true },
  seaglass: { name: 'piece of sea glass', price: 8, kind: 'gear', fished: true },
  goldtooth: { name: 'gold tooth', price: 220, kind: 'gear' },
  earring: { name: 'diamond earring', price: 350, kind: 'gear' }, // (one)
});
const TIDE_HOUR = 6, BEACH_SPOTS = 13, BEACH_LOST_MAX = 12, BEACH_SAME = 35; // (BEACH_SAME: the wrongness it takes)
const tideDay = () => tod >= TIDE_HOUR ? dayNum : dayNum - 1; // (which morning's things are out)
// day: whose morning this is; here: what's on the sand, [{ it, spot, why: 'find' | 'lost' | 'same' }]; lost: what's still out
// there; owed: what you picked up before you'd lost it; rough: the worst of the weather since the last tide
const beach = { day: null, here: [], lost: [], owed: [], rough: 0 };
// [id, weight, how much likelier after a storm]
const BEACH_FINDS = [['seaweed', 10, 1], ['seashell', 16, 1], ['seaglass', 10, 1.5], ['flipflop', 7, 1], ['plasticbag', 5, 1], ['tincan', 5, 1], ['oldboot', 4, 1], ['soggybook', 4, 1], ['trafficcone', 2, 2], ['tyre', 2, 1],
  ['bottlemsg', 5, 2], ['duck', 2, 1], ['luckycoin', 3, 2], ['pocketknife', 2, 2], ['compass', 1.5, 3], ['oldcoin', 1.5, 3], ['divewatch', .8, 3], ['pearl', .6, 3], ['goldring', .4, 3]];
const beachKeeps = it => { const d = it && ITEMS[it.id]; return !!d && d.price > 0 && !['car', 'home', 'tattoo', 'look', 'day', 'organ', 'cash', 'pet'].includes(d.kind); };
function beachLose(it) { // gone from everywhere else: it's in the sea
  if (!beachKeeps(it)) return false;
  beach.lost.push(JSON.parse(JSON.stringify(it))); if (beach.lost.length > BEACH_LOST_MAX) beach.lost.shift();
  return true;
}
const beachPick = (list, r) => { let k = r * list.reduce((t, e) => t + e[1], 0); for (const e of list) if ((k -= e[1]) < 0) return e[0]; return list[0][0]; };
// something in your bag that could turn up out here as well (nothing dear, nothing there's only ever one of)
const beachTwin = (rnd = Math.random) => { const list = inv.filter(it => ['gear', 'toy', 'junk', 'food', 'drink'].includes(ITEMS[it.id].kind) && ITEMS[it.id].price <= 160 && !BACKSHOP_STOCK.includes(it.id)); return list[Math.floor(rnd() * list.length)] || null; };
// the tide's been. Returns what it's taken back out of your bag (ids)
function beachTide(day = tideDay(), rnd = Math.random) {
  const took = [];
  for (const id of beach.owed.splice(0)) { const k = inv.findLastIndex(it => it.id === id); if (k >= 0) { removeInventoryAt(k); took.push(id); } }
  for (const e of beach.here) if (e.why === 'lost') beachLose(e.it); // (you didn't come for it)
  const wild = beach.rough > .5, spots = Array.from({ length: BEACH_SPOTS }, (_, k) => k), here = [], out = (it, why) => { if (spots.length) here.push({ it, spot: spots.splice(Math.floor(rnd() * spots.length), 1)[0], why }); };
  const finds = BEACH_FINDS.map(([id, w, s]) => [id, wild ? w * s : w]);
  for (let n = wild ? 8 : 5; n > 0; n--) { const id = beachPick(finds, rnd()); out({ id, uses: ITEMS[id].uses || 0 }, 'find'); }
  for (let n = 0; n < 2 && beach.lost.length; n++) out(beach.lost.splice(Math.floor(rnd() * beach.lost.length), 1)[0], 'lost');
  if (wrong.woke && wrong.level >= BEACH_SAME && rnd() < .5) { const twin = beachTwin(rnd); if (twin) out(JSON.parse(JSON.stringify(twin)), 'same'); }
  Object.assign(beach, { day, here, rough: 0 });
  return took;
}
// you've picked one up: what's said about it, or null for the usual
function beachTake(e) {
  const at = beach.here.indexOf(e); if (at < 0) return null;
  beach.here.splice(at, 1);
  const name = itemName(e.it);
  if (e.why === 'same') { beach.owed.push(e.it.id); return `Your ${name}. It's in your bag as well.`; }
  return e.why === 'lost' ? `Your ${name}. It's wet.` : null;
}

// ---- the birds. offered: what the fish since this morning were worth; gifts: what's by the sign, [{ it }]; gone: the day they're back
const ROOST = { x: 698.7, y: 353.2, r: 8, sign: [698, 353.9], week: 7, most: 120 }; // (most: what they'll notice in a day)
const roost = { day: null, offered: 0, gifts: [], gone: null, leftT: null };
const ROOST_GIFTS = ['seashell', 'seaglass', 'redstring', 'luckycoin', 'pocketknife', 'compass', 'oldcoin', 'divewatch', 'pearl', 'goldring', 'goldtooth', 'earring']; // (cheapest first)
const roostNear = (x, y) => near(x, y, ROOST.x, ROOST.y) < ROOST.r;
const roostAway = () => roost.gone != null;
// a fish you've put down there. 'taken', 'gone' (that's the last of them), or null: they're not here to take it
function roostOffer(it) {
  if (roostAway() || ITEMS[it.id]?.kind !== 'fish') return null;
  if (it.id === 'tenant') { roost.gone = tideDay() + ROOST.week; roost.offered = 0; return 'gone'; }
  roost.offered = Math.min(ROOST.most, roost.offered + catchPrice(it)); return 'taken';
}
// what they'd bring for that much fish: a bit more than it was worth, at what a pawn shop gives you
function roostPay(worth, rnd = Math.random) {
  let left = worth * 1.25; const out = [], sells = id => ITEMS[id].price * .4;
  while (out.length < 3) {
    const can = ROOST_GIFTS.filter(id => sells(id) <= left && !out.includes(id)).slice(-3); if (!can.length) break;
    const id = can[Math.floor(rnd() * can.length)]; out.push(id); left -= sells(id);
  }
  return out.length ? out : ['seashell'];
}
function roostMorning(day = tideDay(), rnd = Math.random) {
  if (roost.gone != null && day >= roost.gone) { roost.gone = null; roost.leftT = null; }
  if (roost.offered > 0 && !roostAway()) for (const id of roostPay(roost.offered, rnd)) if (roost.gifts.length < 6) roost.gifts.push({ it: { id, uses: 0 } });
  roost.offered = 0; roost.day = day;
}
function roostTake(e) { const at = roost.gifts.indexOf(e); if (at >= 0) roost.gifts.splice(at, 1); return null; }

// ---- the save
const giftsSave = () => ({ day: beach.day, here: beach.here, lost: beach.lost, owed: beach.owed, rough: beach.rough, roost: { day: roost.day, offered: roost.offered, gifts: roost.gifts, gone: roost.gone } });
function giftsLoad(d) {
  const day = v => Number.isInteger(v) ? v : null, list = v => Array.isArray(v) ? v : [], num = (v, hi) => Number.isFinite(v) ? clamp(v, 0, hi) : 0;
  const item = it => it && typeof it === 'object' && Object.hasOwn(ITEMS, it.id) ? { id: it.id, uses: num(it.uses, 1e4), ...(Number.isFinite(it.kg) ? { kg: it.kg } : {}), ...(typeof it.q === 'string' ? { q: it.q } : {}), ...(typeof it.of === 'string' ? { of: it.of } : {}) } : null;
  const used = new Set();
  Object.assign(beach, { day: day(d?.day), rough: num(d?.rough, 1), lost: list(d?.lost).map(item).filter(beachKeeps).slice(-BEACH_LOST_MAX), owed: list(d?.owed).filter(id => Object.hasOwn(ITEMS, id)).slice(0, 8),
    here: list(d?.here).map(e => ({ it: item(e?.it), spot: e?.spot, why: e?.why })).filter(e => e.it && Number.isInteger(e.spot) && e.spot >= 0 && e.spot < BEACH_SPOTS && !used.has(e.spot) && used.add(e.spot) && ['find', 'lost', 'same'].includes(e.why)) });
  const r = d?.roost;
  Object.assign(roost, { day: day(r?.day), offered: num(r?.offered, ROOST.most), gifts: list(r?.gifts).map(e => ({ it: item(e?.it) })).filter(e => e.it).slice(0, 6), gone: day(r?.gone), leftT: null });
}

ANGLER_TIPS.push('"Crescent Sands, first thing. You\'d be surprised what comes in. I found my own hat."', '"Cormorants pay. Leave them a good fish and go back in the morning."');
