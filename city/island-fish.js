// ===== the islands' own fish: three round each of the five out in the bay and the lighthouse's. One's common, one's
// worth the trip, and one's rare and only comes at the right moment. The bay's fish (fishing.js) are there as well: about
// half of what bites off an island is its own. Everything you've ever landed goes in the catch log at the bait hut.
Object.assign(ITEMS, {
  // Fern Island
  seatrout: { name: 'sea trout', price: 13, kind: 'fish', kg: [0.6, 5], col: CYAN, spots: true },
  salmon: { name: 'salmon', price: 26, kind: 'fish', kg: [2, 12], col: ORANGE, spots: true },
  mosssturgeon: { name: 'moss sturgeon', price: 120, kind: 'fish', kg: [15, 60], col: GREEN },
  // Cabin Cove
  pollock: { name: 'pollock', price: 9, kind: 'fish', kg: [0.6, 5], col: BRICK },
  johndory: { name: 'John Dory', price: 28, kind: 'fish', kg: [0.5, 3], col: YEL, flat: true, spot: true },
  lanternfish: { name: 'lantern fish', price: 60, kind: 'fish', kg: [0.2, 0.9], col: BLUE },
  // Cormorant Rock
  wrasse: { name: 'wrasse', price: 8, kind: 'fish', kg: [0.3, 2.5], col: GREEN, spots: true },
  lobster: { name: 'lobster', price: 32, kind: 'fish', kg: [0.5, 3], col: BLUE },
  wolffish: { name: 'wolffish', price: 85, kind: 'fish', kg: [3, 18], col: GRAY },
  // Crescent Sands
  garfish: { name: 'garfish', price: 6, kind: 'fish', kg: [0.2, 1.2], col: GREEN, long: true },
  stingray: { name: 'stingray', price: 22, kind: 'fish', kg: [3, 20], col: BRICK },
  glassflounder: { name: 'glass flounder', price: 75, kind: 'fish', kg: [0.4, 2], col: WHITE },
  // Juniper Isle
  gurnard: { name: 'gurnard', price: 9, kind: 'fish', kg: [0.3, 2], col: RED, whiskers: true },
  redmullet: { name: 'red mullet', price: 24, kind: 'fish', kg: [0.3, 1.8], col: RED, stripes: true },
  tenant: { name: 'tenant', price: 90, kind: 'fish', kg: [2, 6], col: WARM, inedible: true },
  // the lighthouse
  whiting: { name: 'whiting', price: 6, kind: 'fish', kg: [0.2, 1.5], col: WHITE },
  octopus: { name: 'octopus', price: 20, kind: 'fish', kg: [0.8, 6], col: RED },
  moonfish: { name: 'moonfish', price: 100, kind: 'fish', kg: [4, 30], col: WHITE },
});
const ISLAND_RARE = 1 / 30, ISLAND_SHARE = .5, ISLAND_WATER = 14; // how often the rare one comes (when it's about at all); how much of what bites is the island's; how far out its water goes (cells)
const fishNight = () => tod < 6 || tod >= 20;
// own: [common, better]; rare, and when it bites
const ISLAND_FISH = {
  fern: { name: 'Fern Island', own: ['seatrout', 'salmon'], rare: 'mosssturgeon', when: () => rain > .3 },
  cabin: { name: 'Cabin Cove', own: ['pollock', 'johndory'], rare: 'lanternfish', when: fishNight },
  rock: { name: 'Cormorant Rock', own: ['wrasse', 'lobster'], rare: 'wolffish', when: () => storm > .3 },
  sand: { name: 'Crescent Sands', own: ['garfish', 'stingray'], rare: 'glassflounder', when: () => tod >= 11 && tod < 14 },
  wood: { name: 'Juniper Isle', own: ['gurnard', 'redmullet'], rare: 'tenant', when: () => fishLog.knocked === true }, // (once you've knocked at the house: islands-content.js)
  light: { name: 'The lighthouse', own: ['whiting', 'octopus'], rare: 'moonfish', when: () => fishNight() && weather === 'clear' && rain < .1 },
};
for (const k in ISLAND_FISH) for (const id of [...ISLAND_FISH[k].own, ISLAND_FISH[k].rare]) if (!ITEMS[id].inedible) ITEMS[id].salt = true; // (the sushi bars take them)
// the pool under Fern's waterfall: fresh water, and where its salmon are
WATERS.falls = { name: 'the waterfall pool', fish: [['trout', 45], ['perch', 20], ['seatrout', 35]], junk: [['oldboot', 2], ['soggybook', 2]], treasure: [['wishcoins', 5], ['compass', 1]] };
// which island's water (x, y) is, if any
function islandWaters(x, y) {
  if (!worldReady) return null;
  if (x >= 465) {
    for (const o of WILD_ISLANDS) if ((Math.hypot((x - o.x) / o.rx, (y - o.y) / o.ry) - 1) * Math.min(o.rx, o.ry) < ISLAND_WATER) return o.id;
    return null;
  }
  const out = isleEdge(x, y);
  return out > -4 && !CITY_ISLANDS.some(o => cityIslandEdge(x, y, o) > out) ? 'light' : null; // (never nearer the city than the lighthouse)
}
// one of the island's own for the hook, or null: one of the bay's, then
function rollIslandFish(isle, water, rnd = Math.random) {
  const F = ISLAND_FISH[isle]; if (!F) return null;
  const r = rnd();
  if (r < ISLAND_RARE && F.when()) return F.rare;
  if (r > ISLAND_SHARE) return null;
  if (isle === 'fern') return water === 'falls' ? 'salmon' : 'seatrout'; // (the salmon have all gone up to the falls)
  return F.own[rnd() < .7 ? 0 : 1];
}

// ---- the catch log. fishLog.seen: { id: { n: how many, kg: the biggest } }
function logCatch(c) { // true: the first of its kind
  const was = fishLog.seen[c.id];
  fishLog.seen[c.id] = { n: (was?.n || 0) + 1, kg: Math.max(was?.kg || 0, c.kg || 0) };
  return !was;
}
function loadFishLog(d) {
  fishLog.seen = {}; fishLog.knocked = d?.knocked === true;
  for (const [id, e] of Object.entries(d?.seen && typeof d.seen === 'object' ? d.seen : {})) if (CATCH_IDS.has(id) && e?.n > 0 && Number.isFinite(e.kg)) fishLog.seen[id] = { n: e.n | 0, kg: e.kg };
  const b = fishLog.best; if (b && !fishLog.seen[b.id] && CATCH_IDS.has(b.id)) fishLog.seen[b.id] = { n: 1, kg: b.kg }; // (a save from before there was a log: your best is in it, at least)
}
// where each is found, for the log's pages: every fish once, on the first page it belongs to
const CATCH_PAGES = (() => {
  const seen = new Set(), page = (name, ids, rare = null) => ({ name, rare, ids: ids.filter(id => !seen.has(id) && seen.add(id)) });
  const own = Object.values(ISLAND_FISH).map(F => page(F.name, [...F.own, F.rare], F.rare)), of = (...ws) => ws.flatMap(w => WATERS[w].fish.map(e => e[0]));
  return [page('The bay', of('sea', 'marina')), page('Open water', of('deep')), page('Park ponds', of('pond')), page('The Gardens\' lake', of('lake')), ...own];
})();
const CATCH_IDS = new Set(CATCH_PAGES.flatMap(p => p.ids));
const catchCount = () => [...CATCH_IDS].filter(id => fishLog.seen[id]).length;

ANGLER_TIPS.push('"Every one of those islands has its own fish. Nobody goes. It\'s the boat."', '"Fern Island, up at the waterfall. Salmon. Bring a big bag."',
  '"Lobster off Cormorant Rock. In a storm, something else. I don\'t go in a storm."', '"There\'s a flounder at Crescent Sands you can read a paper through. Middle of the day."',
  '"Clear night, off the lighthouse. Big round thing. I thought it was the reflection."', '"Juniper Isle\'s fine. Don\'t knock."');
