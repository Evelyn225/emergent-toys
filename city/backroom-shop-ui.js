// ===== the shop in the backrooms, in the place itself (backroom-shop.js has what it sells). It's at the bottom of a
// blind corridor on the west side, 53m of walking from the seam: the counter right across it, a clerk behind, and a
// shelf of lost property on the wall. You find it by ear: the till, and the sort of music shops have.
const BACKSHOP = { x: 2.5, y: 41.6, clerk: [2.5, 42.6], shelf: [1.17, 39.3], from: [2.5, 38.4] }; // (from: where dev tools put you)
const BACKSHOP_HEARD = 58; // metres of walking: just about nothing at the seam, and a room or two in, something
// how far it is on foot from each cell of the maze to the counter (steps; -1: nowhere you can stand)
const BACKSHOP_WALK = (() => {
  const W = BACKROOMS[0].length, H = BACKROOMS.length, d = new Int16Array(W * H).fill(-1), start = Math.floor(BACKSHOP.y - 1) * W + Math.floor(BACKSHOP.x), queue = [start];
  d[start] = 0;
  for (let q = 0; q < queue.length; q++) for (const step of [1, -1, W, -W]) {
    const c = queue[q] + step, y = Math.floor(c / W);
    if (d[c] < 0 && BACKROOMS[y]?.[c - y * W] === '.') { d[c] = d[queue[q]] + 1; queue.push(c); }
  }
  return d;
})();
const inBackrooms = () => mode === 'room' && room.kind === 'backrooms';
const backshopWalk = (x = px, y = py) => { const d = BACKSHOP_WALK[Math.floor(y) * BACKROOMS[0].length + Math.floor(x)]; return d >= 0 ? d : Infinity; };

// ---- the counter and what's on it
// words on a face that looks east (hotelFittingText is for the ones that look north or south)
function backshopSideText(i, u, z, t, text, u0, z0, w, h, col, bg) {
  const q = (2 * (i % cols + .5) / cols - 1) * tf, rx = dx - dy * q, ry = dy + dx * q, { dn, sl, wc } = WH;
  WH.dn = Math.max(1e-6, Math.abs(rx * t)); WH.sl = -ry / (Math.abs(rx) || 1e-6); WH.wc = u;
  try { return wallText(i, u, t / (projX * Math.max(1e-6, Math.abs(rx - dy / projX))), z, t, text, u0, z0, w, h, col, bg); }
  finally { WH.dn = dn; WH.sl = sl; WH.wc = wc; }
}
function BACKSHOP_CARD(x, y, z) { // a card stood on the counter: OPEN, or CLOSED
  const parts = [];
  hotelLobbyRound(parts, 'card', .2, .012, z, z + .15, .004, (i, t, L) => {
    const bg = C(WHITE, 4 + L * .5), text = backshopOpen() ? 'OPEN' : 'CLOSED'; BG[i] = bg;
    if (HIT.face === 4 && hotelFittingText(i, -HIT.u, HIT.w, t, text, 0, z + .072, .052, .085, C(GRAY, 1), bg)) return true;
    set(i, ' ', 0); return true;
  });
  return ROOM_MODEL(x, y, hotelLobbyDraw(parts));
}
const BACKSHOP_THING = (x, y, it, z) => ({ ...ROOM_MODEL(x, y, (vx, vy) => { const d = typeof it === 'function' ? it() : it; if (d) drawDropped({ ...d, z }, vx, vy, 1); }), backshopThing: true });
function BACKSHOP_SHELF(x, y) { // two boards on the wall, and a box under them nobody's been through
  const parts = [], wood = (i, t, L) => { BG[i] = C(BRICK, 2 + L * .3 * coveLight(HIT.nx, HIT.ny, HIT.nz)); set(i, ' ', 0); return true; };
  hotelLobbyRound(parts, 'board', .15, .8, .9, .935, .006, wood);
  hotelLobbyRound(parts, 'rail', .02, .8, 1.32, 1.5, .006, (i, t, L) => {
    const bg = C(STONE, 4 + L * .3); BG[i] = bg;
    if (HIT.face === 1 && backshopSideText(i, -HIT.v, HIT.w, t, 'LOST PROPERTY', 0, 1.41, .1, .12, C(GRAY, 1), bg)) return true;
    set(i, ' ', 0); return true;
  });
  for (const part of parts) if (part.role === 'rail') part.box.x = -.15;
  for (const v of [-.7, .7]) { const p = hotelLobbyRound(parts, 'bracket', .12, .015, .74, .9, .005, wood); p.box.x = -.03; p.box.y = v; }
  return { ...ROOM_MODEL(x, y, hotelLobbyDraw(parts)), box: boxAt(x, y, 1, 0, .15, .8, 0, 1.5), radius: .8, backshopShelf: true };
}
ROOM_DEFS.backrooms.keeper = BACKSHOP.clerk;
ROOM_DEFS.backrooms.props = r => {
  const { x, y, clerk, shelf } = BACKSHOP, top = 1.05;
  return [FURNITURE_COUNTER(x, y, 1.49, top), GAS_TILL(x + .85, y + .02, top, 0, 1), BACKSHOP_CARD(x + .25, y - .12, top),
    ...[-1.25, -1.1, -.95].map(u => BACKSHOP_THING(x + u, y, { id: 'plaintin', uses: 1 }, top)), BACKSHOP_THING(x - .6, y, { id: 'quietjar', uses: 1 }, top),
    ...[-.32, -.06].map((u, k) => BACKSHOP_THING(x + u, y, () => ({ id: backshopMarket()[k], uses: ITEMS[backshopMarket()[k]].uses || 0 }), top)), // (two of what's in from the market)
    { ...standing(...clerk, YEL), backshopClerk: true }, BACKSHOP_SHELF(...shelf),
    ...[-.5, 0, .5].map((v, k) => BACKSHOP_THING(shelf[0], shelf[1] + v, () => seized[k], .935))];
};

// ---- at the counter
const backshopPrompt = () => backshopOpen() ? 'E: shop' : '"We\'re closed."';
function backshopUseCounter() {
  if (!backshopOpen()) return say('"We\'re closed."', 3);
  openShop('SHOP', backshopStock());
}
// the line over a part of the list: what's in from the market
const backshopHeading = id => inBackrooms() && id === backshopMarket()[0] ? '<h2>from the market</h2>' : '';
// the lost property, under the stock on the shop's own screen (goods-ui.js openShop); the keys carry on from it
const backshopRows = stock => !inBackrooms() || !seized.length ? '' : `<h2>lost property</h2>${seized.map((it, k) =>
  `<button class="item" data-lost="${k}" ${money < lostPrice(it) ? 'disabled' : ''}><span class="k">${stock.length + k < 9 ? stock.length + k + 1 : ''}</span><span data-preview-id="${it.id}"></span><span>${itemName(it)}</span><span class="lead"></span><span class="v">${fmt$(lostPrice(it))}</span></button>`).join('')}`;
function backshopLost(k) {
  const [ok, line] = lostBuy(k); say(line, 3);
  if (ok) backshopSold();
  openShop(shopCtx.title, shopCtx.stock);
}
// anything sold. It counts (wrong.js) once a visit; and if it was Tuesday, it's Tuesday
function backshopSold(id = null) {
  if (!inBackrooms()) return;
  if (!room.backshopBought) { room.backshopBought = true; wrongAdd('shop'); }
  if (id === 'tuesday') { closeShop(); for (const p of people) if (!p.follow) settle(p); }
  if (actx) sfxTill();
  saveGame();
}

// ---- every frame: which way the clerk's facing (closed: the wall), and the till, now and then, from wherever it is
let backshopTillT = 4;
function stepBackshop(dt) {
  if (!inBackrooms()) return;
  const open = backshopOpen(), clerk = room.props.find(p => p.backshopClerk);
  if (clerk) clerk.face = open ? null : [0, 1];
  if (!open || (backshopTillT -= dt) > 0) return;
  backshopTillT = 9 + Math.random() * 14;
  const { gain, pan } = backshopHeard();
  if (gain > 0.01 && actx && actx.state === 'running') { const at = actx.currentTime; tone(at, 2093, 0.7, 0.12 * gain, 'sine', pan); tone(at, 2637, 0.7, 0.1 * gain, 'sine', pan); tone(at + 0.03, 3136, 0.5, 0.06 * gain, 'sine', pan); }
}
// how loud it is from here, by how far you'd have to walk, and which side it's on (audio.js)
function backshopHeard() {
  if (!inBackrooms() || !backshopOpen()) return { gain: 0, pan: 0 };
  const near = clamp(1 - backshopWalk() / BACKSHOP_HEARD, 0, 1), x = BACKSHOP.x - px, y = BACKSHOP.y - py;
  return { gain: near ** 1.6, pan: clamp((-Math.sin(a) * x + Math.cos(a) * y) / Math.max(1, Math.hypot(x, y)), -0.9, 0.9) };
}

// ---- in your hand
DENSE.ownumbrella = DENSE.umbrella;
DENSE.plaintin = () => sculptSurface(32, 19, (x, y) => { // a tin. That's all there is to go on
  if (Math.abs(x) > 5.4 - Math.max(0, 1 - Math.abs(y)) || Math.abs(y) > 6.7) return null;
  if (Math.abs(y) > 5.8) return ['=', C(GRAY, 13)];
  return ['#', C(GRAY, (Math.abs(fract(y * .55) - .5) < .14 ? 5 : 7) + dCyl(x, 5.4) * 5)];
});
DENSE.quietjar = () => sculptSurface(28, 19, (x, y) => { // a jam jar, empty, the lid on tight
  if (y > -7.2 && y < -4.8) return Math.abs(x) < 4 ? ['=', C(BRICK, 8 + dCyl(x, 4) * 5)] : null;
  if (y < -4.8 || y > 7.4 || Math.abs(x) > (y < -3.6 ? 3.6 : 4.8)) return null;
  if (y > 0 && y < 3.6 && Math.abs(x) < 3.4) { const word = dText(x, y, 0, 1.8, 'QUIET'); return word ? [word, C(WHITE, 14), true] : ['#', C(WHITE, 12)]; }
  return Math.abs(x) > 4.1 || y > 6.7 || Math.abs(x + 2.8) < .35 ? ['|', C(WHITE, 11)] : [':', C(CYAN, 3)];
});
DENSE.liftbutton = () => sculptSurface(26, 17, (x, y) => { // a round steel button with nothing on it, and its two wires
  const d = Math.hypot(x, y + 1.5);
  if (d < 3.4) return ['#', C(WHITE, 8 + (3.4 - d) * 1.2)];
  if (d < 5) return ['=', C(GRAY, 7 - y * .5)];
  if (y > 3 && y < 8 && Math.min(Math.abs(x - 1.2 - Math.sin(y) * .5), Math.abs(x + 1.2 + Math.sin(y * 1.2) * .5)) < .4) return ['|', x > 0 ? C(RED, 11) : C(BLUE, 11)];
  return null;
});
DENSE.tuesday = () => sculptSurface(26, 17, (x, y) => { // a page off a calendar
  if (Math.abs(x) > 5.6 || Math.abs(y) > 6.6) return null;
  if (y < -3.6) return ['#', C(RED, 9)];
  const word = dText(x, y, 0, 1.4, 'TUE');
  return word ? [word, C(WHITE, 15), true] : ['#', C(WHITE, 13)];
});
DENSE.kidney = DENSE.kidneysell = () => sculptSurface(28, 17, (x, y) => { // on ice, in a sandwich bag
  const d = Math.hypot(x / 5.4, y / 5.8), dent = Math.hypot((x - 4.6) / 2.6, y / 2.2);
  if (d < 1 && dent > 1) return ['#', C(BRICK, 6 + (1 - d) * 7 - Math.max(0, x) * .4)];
  if (Math.abs(x) > 8.4 || Math.abs(y) > 7.2) return null;
  if (y < -6.2) return ['=', C(CYAN, 11)];
  return Math.abs(x) > 7.8 || y > 6.7 ? ['|', C(WHITE, 9)] : hash(Math.floor(x), Math.floor(y), 5) < .25 ? ['*', C(WHITE, 12)] : [':', C(CYAN, 5)];
});
