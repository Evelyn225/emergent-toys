// ===== the one-off, told: word of today's once, where it was last seen on the map, and what's said when you find it, get in it, or
// hand it over (rare-car.js has the rules, rare-car-draw.js the looks)
const RARE_WORD = 60; // (seconds into a visit before anybody mentions it: not at the door)
let rareWordT = 0, rareSat = '';
const rareWhere = () => rareAt ? streetBy(rareAt[0], rareAt[1]) : '';
function stepRare(dt) {
  if (dream || sleep || mode === 'room') return; // (a night's sleep, or a bad one, leaves the traffic as it was)
  if ((rareT -= dt) < 0) { rareT = 1; rareCheck(); }
  const mine = me && mode === 'drive' ? rareCarOf(me) : null; if (!mine) rareSat = '';
  if (mine && !rare.had.includes(me.look.rare)) { rare.had.push(me.look.rare); if (!rare.seen.includes(me.look.rare)) rare.seen.push(me.look.rare); saveGame(); }
  if (game || wanted.stars || msgT > 0 || panelOpen()) return;
  if (mine && rareSat !== me.look.rare) { rareSat = me.look.rare; return say(`${mine.name}. ${mine.inside}`, 5); }
  const c = rareOut(), id = c?.look.rare, today = rareNow(); rareWordT += dt;
  if (c && !playerCar(c) && !rare.seen.includes(id) && near(c.x, c.y, px, py) < RARE_SEE) { rare.seen.push(id); rare.told = today; saveGame(); return say(`${RARE[id].name}. There's only the one.`, 5); }
  if (c && c.rareDay === today && !c.mine && rare.told !== today && rareWordT > RARE_WORD) { rare.told = today; saveGame(); say(`Everybody's seen it but you: ${RARE[id].name}, ${RARE[id].tip}. Last on ${rareWhere()}. It's on your map, today only.`, 8); }
}
function rarePlaces(add) { // (map-directory.js)
  const c = rareOut(); if (!c || playerCar(c) || rare.told !== rareNow() && !rare.seen.includes(c.look.rare) || !rareAt) return; const R = RARE[c.look.rare];
  add({ id: 'rare-car', name: `${R.name} · today's one-off`, x: rareAt[0], y: rareAt[1], category: 'activities', kind: 'sight', description: `${R.tip[0].toUpperCase() + R.tip.slice(1)}. ${tieGone('dee') ? '' : `Dee would pay about ${bizMoney(R.worth)}. `}Another one tomorrow.`, status: `Last seen on ${rareWhere()} · ${rareCount()}` });
}
function rareMarks(mark) { // (hud.js, the minimap)
  const c = rareOut(); if (!c || playerCar(c) || rare.told !== rareNow() && !rare.seen.includes(c.look.rare) || near(c.x, c.y, px, py) > RARE_MAP) return;
  mark(c.x, c.y, '*', fract(T * 1.5) < .6 ? '#ff8ae0' : '#a04a88');
}
const rareDev = act => `<div class="grp">one-off cars (today's: ${RARE[rareOf(rareNow())].name})</div><div class="bar">${RARE_IDS.map(id => act(RARE[id].name, () => { // (dev.js)
  const l = laneNear(px, py), c = rareMake(id, l, rareNow()); parkCar(c); c.mine = true; rare.last = -1; closeDev(); say(`${RARE[id].name}, parked at the curb.`, 3); })).join('')}${act('Send for today\'s again', () => { rare.last = rare.told = -1; rareLost = null; rareWordT = 99; say('It\'s out there somewhere.', 3); })}</div>`;
