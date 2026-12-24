// ===== the shop in the backrooms: what it sells, when it's open, and what the things do. It's a shop. It keeps office
// hours, the prices are fair, and the clerk would rather be somewhere else. Nobody there has any idea it's strange.
// What it has: your umbrella (you hadn't lost one), a tin with no label, a minute's quiet in a jar, a button for a
// lift, a door that opens into your home (house-door.js), a spare of you (spare-you.js), and next Tuesday.
// A few things off the night market too, different ones every day, at the market's prices, and your kidney if you've sold
// it (kidney.js). And what the police took off you, at half price. (The button's for a floor that isn't there otherwise:
// extra-floor.js.) Pure: backroom-shop-ui.js has the counter, the clerk and the sound of it.
Object.assign(ITEMS, {
  ownumbrella: { name: 'umbrella (yours)', label: 'your umbrella', price: 4, kind: 'gear' },
  plaintin: { name: 'unlabeled tin', label: 'tin, no label', price: 2, kind: 'food', uses: 1, fill: 100 },
  quietjar: { name: 'jar of quiet', label: 'quiet, 1 jar', price: 15, kind: 'toy', uses: 1 },
  liftbutton: { name: 'lift button', label: 'lift button', price: 60, kind: 'toy', uses: 1 }, // (extra-floor.js)
  housedoor: { name: 'folded door', label: 'door, folded', price: 120, kind: 'gear' },
  spareyou: { name: 'spare you', label: 'you, spare', price: 300, kind: 'gear' },
  tuesday: { name: 'Tuesday', price: 200, kind: 'day' }, // (nothing to carry: it's Tuesday)
});
const BACKSHOP_STOCK = ['ownumbrella', 'plaintin', 'quietjar', 'liftbutton', 'tuesday', 'housedoor', 'spareyou'];
const isUmbrella = it => !!it && (it.id === 'umbrella' || it.id === 'ownumbrella');
// 9 to 5, Monday to Friday
const backshopOpen = (day = dayNum, t = tod) => mod(day, 7) < 5 && t >= 9 && t < 17;
// what it has in from the market (STOCK_WORD: the food, the charms, the curios), the same all day
const BACKSHOP_MARKET_N = 3;
const backshopMarket = (day = dayNum) => ['STREET FOOD', 'CHARMS', 'CURIOS'].flatMap(w => STOCK_WORD[w]).map((id, k) => [hash(day, k, 611), id]).sort((p, q) => p[0] - q[0]).slice(0, BACKSHOP_MARKET_N).map(e => e[1]);
// (a day can't be sold when the clock is everybody's)
const backshopStock = (shared = typeof netClockShared === 'function' && netClockShared()) =>
  [...BACKSHOP_STOCK.filter(id => (id !== 'tuesday' || !shared) && (id !== 'spareyou' || !inv.some(it => it.id === id))), // (one spare each)
    ...backshopMarket(), ...(kidneyForSale() ? ['kidney'] : [])];

// ---- Tuesday: the next one, 9:00, and never today's
function backshopTuesday() {
  if (typeof netClockShared === 'function' && netClockShared()) return [false, '"We don\'t have one in."'];
  if (wrongBusy()) return [false, '"Finish what you\'re doing first."'];
  if (!pay(ITEMS.tuesday.price)) return [false, `Tuesday is ${fmt$(ITEMS.tuesday.price)}. You can't afford it.`];
  dayNum += mod(1 - mod(dayNum, 7), 7) || 7; tod = 9;
  return [true, 'It\'s Tuesday.'];
}

// ---- the jar: a minute with no sound in it at all (audio.js and car-radio.js ask)
const QUIET_T = 60;
let quietUntil = -1;
const quietNow = () => T < quietUntil && quietUntil - T <= QUIET_T;
// using what you bought (goods.js useHeld)
function backshopUse(it, near) {
  if (it.id === 'ownumbrella') {
    if (near.rain > 0.3) return ['You hold your umbrella up against the rain.', null];
    const name = typeof policyYourName === 'function' ? policyYourName() : '';
    return [name ? `The tag says ${name}, in your handwriting.` : 'The tag has your name on it, in your handwriting.', null];
  }
  if (it.id === 'quietjar') { quietUntil = T + QUIET_T; removeHeld(); return ['You open the jar.', null]; }
  if (it.id === 'liftbutton') return extraPress();
  if (it.id === 'housedoor') return houseDoorPress();
  if (it.id === 'spareyou') return ['It\'s asleep. It looks well.', null];
  return null;
}

// ---- lost property: the best three things from the last time they emptied your pockets (crime.js: seized). They keep
// no more than that, so it's gone through as you come in
const LOST_MAX = 3;
const lostWorth = it => ITEMS[it.id].price || 0;
const lostPrice = it => Math.max(0.25, Math.round(lostWorth(it) * 2) / 4);
function lostSort() {
  const keep = seized.filter(it => ITEMS[it.id] && lostWorth(it) > 0).sort((p, q) => lostWorth(q) - lostWorth(p)).slice(0, LOST_MAX);
  for (const it of seized) if (!keep.includes(it)) beachLose(it); // (thrown out, and it turns up: island-gifts.js)
  seized.length = 0; seized.push(...keep);
}
function lostBuy(k) {
  const it = seized[k]; if (!it) return [false, 'Nothing there.'];
  const p = lostPrice(it), name = itemName(it);
  if (inv.length >= INV_SIZE) return [false, 'Your bag is full.'];
  if (!pay(p)) return [false, `They want ${fmt$(p)} for it. You can't afford that.`];
  seized.splice(k, 1); carryItem(it);
  return [true, `You buy back ${/^the /.test(name) ? name : `your ${name}`}. (${fmt$(p)})`];
}
