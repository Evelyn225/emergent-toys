// ===== the one-off. Every day (a real one, the same for everybody) one car nobody sells is out in the traffic somewhere: its own
// paint, something on its roof you can't have fitted, and quicker than the garage could make it. Take it to Dee and it's the
// best thing she'll see all day; put it in your name and it's yours for good, at a price. One a day, and twelve of them.
// Kept easy: it doesn't run away or run out. Lose it or wreck it and it's about again the next morning. Tomorrow's is another car.
// look.rare is all another player's game needs to draw one (car-tuning.js loadLook; rare-car-draw.js).
const RARE = {
  koi: { name: 'The Koi', type: 'hatch', body: WHITE, coat: 'koi', parts: ['fins'], look: { rims: 'chrome', tint: 1, glow: ORANGE }, tune: { engine: 'race', tyres: 'sport', springs: 'lowered' }, go: 1.08, worth: 1700, tip: 'white and orange, with fins', inside: 'It smells faintly of pond.' },
  melon: { name: 'The Watermelon', type: 'hatch', body: GREEN, coat: 'melon', parts: ['stalk'], look: { rims: 'alloy', glow: RED }, tune: { engine: 'remap', tyres: 'sport', diff: 'lsd' }, go: 1.1, worth: 1500, tip: 'striped green, and red where it opens', inside: 'There are seeds in the ashtray. There\'s an ashtray.' },
  windup: { name: 'The Wind-Up', type: 'car', body: RED, coat: 'tin', parts: ['key'], look: { rims: 'steel', stripe: -1 }, tune: { engine: 'race', gears: 'short' }, go: 1.08, worth: 2000, tip: 'like a tin toy, with the key still turning', inside: 'Something under the seat goes tick, tick, tick.' },
  mirror: { name: 'The Mirror', type: 'car', body: GRAY, coat: 'mirror', parts: [], look: { rims: 'chrome', tint: 1, kit: 'street' }, tune: { engine: 'race', turbo: 'kit', springs: 'sport' }, go: 1.1, worth: 2400, tip: 'chrome all over. You\'ll see yourself first', inside: 'Everybody you pass fixes their hair.' },
  dentist: { name: 'The Dentist', type: 'sports', body: ORANGE, coat: 'gold', parts: [], look: { rims: 'chrome', stripe: WHITE, tint: 1 }, tune: { engine: 'race', turbo: 'kit', tyres: 'slick' }, go: 1.12, worth: 3000, tip: 'low, and gold. All of it, gold', inside: 'There\'s a toothbrush in the glovebox. It\'s gold too.' },
  supper: { name: 'Hot Supper', type: 'pickup', body: GRAY, coat: 'flames', parts: ['blower', 'pipes'], look: { rims: 'chrome', glow: RED }, tune: { engine: 'race', turbo: 'kit', diff: 'lsd' }, go: 1.18, worth: 2300, tip: 'a black pickup, on fire on purpose', inside: 'The engine\'s outside, mostly. You can feel it thinking.' },
  stars: { name: 'The Planetarium', type: 'van', body: BLUE, coat: 'stars', parts: ['dome'], look: { rims: 'dark', tint: 1, glow: BLUE }, tune: { engine: 'race', turbo: 'kit', springs: 'sport' }, go: 1.2, worth: 1900, tip: 'a van with the night painted on it', inside: 'There\'s a chair in the back that only looks up.' },
  weekend: { name: 'The Long Weekend', type: 'suv', body: CYAN, coat: 'wood', parts: ['boards'], look: { rims: 'steel' }, tune: { engine: 'race', springs: 'soft', tyres: 'sport' }, go: 1.12, worth: 1800, tip: 'wooden sides, two surfboards, no hurry', inside: 'There\'s sand in everything. It\'s warm.' },
  bath: { name: 'Bath Time', type: 'van', body: CYAN, coat: 'bubbles', parts: ['duck'], look: { rims: 'chrome', glow: CYAN }, tune: { engine: 'race', turbo: 'kit' }, go: 1.2, worth: 2100, tip: 'you\'ll know it by the duck', inside: 'It squeaks when you turn left.' },
  dance: { name: 'The Last Dance', type: 'car', body: MAG, coat: 'sequins', parts: ['ball'], look: { rims: 'chrome', tint: 1, glow: MAG }, rainbow: true, tune: { engine: 'race', springs: 'lowered', tyres: 'sport' }, go: 1.1, worth: 2500, tip: 'sequins, and a mirror ball where the roof was plain', inside: 'The back seat\'s a dance floor. A small one.' },
  gravel: { name: 'Gravel Annie', type: 'hatch', body: BLUE, coat: 'rally', parts: ['lamps', 'bigwing'], look: { rims: 'sport', kit: 'race' }, tune: { engine: 'race', turbo: 'kit', diff: 'lsd', tyres: 'sport', gears: 'short' }, go: 1.12, worth: 2600, tip: 'four lamps, a wing like a shelf, mud', inside: 'Somebody\'s written LEFT on the left and RIGHT on the right.' },
  argument: { name: 'The Argument', type: 'suv', body: GRAY, coat: 'bull', parts: ['horns', 'stacks'], look: { rims: 'dark', tint: 1, glow: RED, kit: 'race' }, tune: { engine: 'race', turbo: 'kit', brakes: 'front' }, go: 1.18, worth: 2200, tip: 'black and red. It has horns, and it means them', inside: 'The horn isn\'t a horn. It\'s an opinion.' },
};
const RARE_IDS = Object.keys(RARE), RARE_PAPERS = 2.5, RARE_FAR = 60, RARE_SEE = 3.5, RARE_MAP = 45; // (PAPERS: times what Dee pays, to register it; FAR: how far off it turns up; SEE: near enough to say that's it; MAP: on the minimap from here)
let rareNow = () => Math.floor(Date.now() / 864e5); // the real day's number, midnight to midnight UTC, so it's the same car everywhere
// which one it is: all twelve in turn, shuffled afresh each time round, never the same two days running
const rareTurn = n => { const l = [...RARE_IDS]; for (let k = l.length - 1; k > 0; k--) { const j = Math.floor(hash(n, k, 7717) * (k + 1)); [l[k], l[j]] = [l[j], l[k]]; } return l; };
function rareOf(day) { const L = RARE_IDS.length, n = Math.floor(day / L), l = rareTurn(n); if (l[0] === rareTurn(n - 1)[L - 1]) [l[0], l[1]] = [l[1], l[0]]; return l[mod(day, L)]; }
const rare = { last: -1, told: -1, seen: [], had: [] }; // last: the day you last had one off her hands or into your name; seen, had: which you've come across, and driven
let rareLost = null, rareAt = null, rareT = 0; // (the game's day it was last lost on; where it was last seen)
const rareCarOf = c => c?.look && Object.hasOwn(RARE, c.look.rare) ? RARE[c.look.rare] : null;
const rareOut = () => cars.find(c => c.rareDay != null && !c.owned) || cars.find(c => c.street && rareCarOf(c)) || null;
// is this one worth what they say? (the first today; a friend's second-hand one after that is only a car)
const rarePays = c => !!rareCarOf(c) && rare.last !== (c.rareDay ?? rareNow());
const rareFee = c => Math.round(rareCarOf(c).worth * RARE_PAPERS / 50) * 50;
function rareTaken(c) { rareLost = null; rare.last = Math.max(rare.last, c.rareDay ?? rareNow()); delete c.rareDay; if (!rare.had.includes(c.look.rare)) rare.had.push(c.look.rare); if (!rare.seen.includes(c.look.rare)) rare.seen.push(c.look.rare); }
// one, made: in the traffic at `at`, a lane
function rareMake(id, at, day) { const R = RARE[id]; return addCar({ ...at, body: R.body, type: R.type, look: { ...R.look, rare: id }, tune: { ...R.tune }, rareDay: day, cruise: 1.1 }); }
// is it anybody's business but the traffic's? (not in your hands, or in front of you)
const rareIdle = c => !playerCar(c) && !c.mine && !c.netId && near(c.x, c.y, px, py) > 20;
function rareCheck() { // every second or so
  const today = rareNow(), id = rareOf(today);
  for (let k = cars.length - 1; k >= 0; k--) { const c = cars[k]; // yesterday's goes home, once nobody's looking; and yours makes way for the one on a street you're sharing
    if (c.rareDay == null || c.owned || !rareIdle(c)) continue;
    if (c.rareDay !== today || rare.last === today || cars.some(o => o !== c && o.street && o.look?.rare === c.look.rare)) { if (c.street) continue; cars.splice(k, 1); rareLost = null; } } // (gone home isn't lost: the next can come at once)
  for (const c of cars) if (c.look?.rare && c.rareDay == null && !c.street && !c.owned && !c.remote && !c.player && rareIdle(c)) { delete c.look; delete c.tune; c.tuneSpec = null; } // (one from a street you were sharing, back to being anybody's)
  const c = rareOut(); if (c) { rareLost = -1; rareAt = [c.x, c.y]; return; }
  if (rareLost === -1) { rareLost = dayNum; rareAt = null; }
  if (rare.last === today || rareLost === dayNum) return;
  for (let k = 0; k < 40; k++) { const at = randomLane(); if (near(at.x, at.y, px, py) < RARE_FAR || cars.some(o => near(o.x, o.y, at.x, at.y) < 1)) continue; const c = rareMake(id, at, today); rareLost = -1; rareAt = [c.x, c.y]; return; }
}
const rareCount = () => `${rare.had.length} of ${RARE_IDS.length} driven, ${rare.seen.length} seen`;
const rareSave = () => rare.last >= 0 || rare.told >= 0 || rare.seen.length ? { last: rare.last, told: rare.told, seen: [...rare.seen], had: [...rare.had] } : undefined;
function rareLoad(d) {
  const day = v => Number.isInteger(v) && v >= 0 && v <= rareNow() ? v : -1, ids = l => Array.isArray(l) ? RARE_IDS.filter(id => l.includes(id)) : [];
  Object.assign(rare, { last: day(d?.last), told: day(d?.told), seen: ids(d?.seen), had: ids(d?.had) }); rareLost = null; rareAt = null;
}
