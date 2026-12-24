// ===== the stock exchange: downtown, next door to the casino, facing the plaza. Grey stone and big columns, EXCHANGE
// on the frieze, a running ticker of prices across the front. Inside, the trading floor: a big board of prices on the
// back wall, tickers running round the walls, traders milling about, and a broker at the desk who takes your orders
// (the trading screen: GAMES.market in stocks.js).
let tickerCache = '', tickerT = -9;
const liveTicker = () => { if (T - tickerT > 1) { tickerT = T; tickerCache = tickerLine() + '   *   '; } return tickerCache; }; // (rebuilt once a second)
function exchangeFacade(i, u, uStep, z, h, d, side, mx, my, fog, wc) {
  const L = fog * amb * (side ? 10 : 15), glow = Math.max(night, overcast * 0.5), sgn = Math.sign(u * wc) || 1;
  const c = EXCHANGE, y0 = c.by * 8 + 2, a0 = side ? c.bx * 8 + 2 : y0, along = wc - a0, len = side ? 6 : 4;
  const front = side && Math.abs(rel((my + (rel(py - my) < 0 ? 0 : 1)) - y0)) < 0.01;
  BG[i] = bgAt(GRAY, day * 3 * (0.45 + 0.55 * fog) * (side ? 0.7 : 1), d);
  if (front && z > 1.3 && z < 1.45) { // the price ticker, running across the front
    const tk = liveTicker(), q = (u + T * 0.9) / 0.06, p = mod(Math.floor(q), tk.length);
    BG[i] = C(GRAY, 0.6);
    const col = /[+]/.test(tk.slice(Math.max(0, p - 7), p + 1)) ? GREEN : /-/.test(tk.slice(Math.max(0, p - 7), p + 1)) ? RED : YEL;
    return set(i, tickerGlyph(tk, q, z, 1.375, 0.06, 0.1, uStep, d), C(col, 15));
  }
  if (front && z > 0.88 && z < 1.25) { // the pediment: a stone triangle, EXCHANGE on its frieze
    const peak = 1.25 - Math.abs(along - len / 2) / (len / 2) * 0.3;
    if (z > peak) return set(i, ' ', 0);
    if (z > peak - 0.03) { BG[i] = C(STONE, 2.2 + L * .3 + (z > peak - .012 ? .8 : 0)); return set(i, ' ', 0); } // the raking cornice, lit along its top
    if (Math.abs(z - 0.95) < 0.04 && wallText(i, u, uStep, z, d, 'STOCK EXCHANGE', sgn * (a0 + len / 2), 0.95, 0.07, 0.06, C(GRAY, 3), C(WHITE, Math.max(L * 0.4, 3)))) return;
    BG[i] = C(STONE, 1.6 + L * .25 - (fract(z * 30) < 0.15 ? .5 : 0)); return set(i, ' ', 0); // the tympanum in courses
  }
  if (z < 0.88) { // the colonnade: fat fluted columns, steps at the foot, bronze doors in the middle
    if (z < 0.08) { BG[i] = C(STONE, 1.9 + L * .3 + (fract(z / .02) > .75 ? .8 : -.2)); return set(i, ' ', 0); } // the steps, each nosing lit
    if (z > 0.8) { BG[i] = C(STONE, 2.1 + L * .3 + (z > .86 ? .7 : 0)); return set(i, ' ', 0); } // the architrave
    const fc = fract(along * 1.2);
    if (Math.abs(fc - 0.5) < 0.16) { const r = (fc - .5) / .16; BG[i] = C(STONE, (1.4 + L * .32) * (1 - r * .45) - (Math.abs(fract(r * 3.5) - .5) < .12 ? .4 : 0)); return set(i, ' ', 0); } // a fat fluted column, round: lit on one side, its flutes in shadow
    if (front && Math.abs(along - len / 2) < 0.3 && z < 0.5) { BG[i] = Math.abs(along - len / 2) < 0.02 ? C(ORANGE, 2) : C(ORANGE, 1.6 + glow * 2 + L * .15 - (Math.abs(fract(z * 12) - .5) < .1 ? .5 : 0)); return set(i, ' ', 0); } // the bronze doors, panelled
    BG[i] = C(GRAY, 0.5 + glow * 1.5); return set(i, ' ', 0); // shadow behind the columns
  }
  // the upper floors: stone in courses, tall windows, lit late (somebody's always trading)
  const fu = fract(along * 2), fz = fract(z * 3);
  if (fu > 0.3 && fu < 0.7 && fz > 0.2 && fz < 0.85) { BG[i] = hash(Math.floor(along * 2), Math.floor(z * 3), 1501) > 0.5 - glow * 0.3 ? C(YEL, Math.max(2.5, glow * 9)) : C(CYAN, 1 + L * .12 + (fz > .6 ? .5 + day * .6 : 0)); return set(i, ' ', 0); } // tall windows, lit late
  BG[i] = C(STONE, 1.8 + L * .3 - (fract(z * 9) < 0.12 ? .6 : 0) + (fu > .25 && fu < .75 && fz > .15 && fz <= .2 ? .7 : 0)); return set(i, ' ', 0); // stone in courses; the sills
}
// ---- inside: the trading floor
const EXCH_W = 20, EXCH_H = 14;
function exchangeWall(i, su, uStep, z, d, mx, my, L) {
  const u = Math.abs(su);
  if (z > 2.55 && z < 2.75) { // a ticker running all the way round the room
    const tk = liveTicker(), q = (u * (my === 0 || my === EXCH_H - 1 ? 1 : -1) + T * 1.4) / 0.25;
    BG[i] = C(GRAY, 0.5);
    return set(i, tickerGlyph(tk, q, z, 2.65, 0.25, 0.18, uStep, d), C(YEL, 14)), true;
  }
  const fp = Math.max(uStep, d / projY);
  if (my === 0 && z > 1.05 && z < 2.5 && u > 1.95 && u < EXCH_W - 1.95) { // the big board: two columns, a company to a row, price and change
    if (z < 1.1 || z > 2.45 || u < 2 || u > EXCH_W - 2) return solidCell(i, YEL, 3 + L * .3);
    BG[i] = C(GRAY, 0.4);
    const rows = Math.ceil(STOCKS.length / 2), H = 1.35 / rows, right = u > EXCH_W / 2 ? 1 : 0, k = Math.floor((2.45 - z) / H), s = STOCKS[k + right * rows], zr = 2.45 - (k + 0.5) * H;
    if (!s) return set(i, ' ', 0), true;
    const ch = pctChange(s), up = ch >= 0, row = `${s.sym} ${s.price.toFixed(2).padStart(6)} ${up ? '+' : ''}${ch.toFixed(1)}%`;
    if (wallText(i, su, uStep, z, d, row, (right ? 14 : 6) * (Math.sign(su) || 1), zr, .38, H * .78, C(up ? GREEN : RED, 15), C(GRAY, 0.4))) return true;
    return set(i, ' ', 0), true;
  }
  if (z < 1) return solidCell(i, BRICK, z > .93 ? 3 + L * .3 : 1.8 + L * .22 - Math.max(coveGroove(u, .67, .03, fp), z < .1 ? 1 : 0)); // wood panelling
  // marble slabs, a grey vein wandering through each
  const slab = Math.floor(u / 2), vein = Math.abs(noise(u * 1.3 + slab * 9, z * 1.7, 1502) - .5), pilaster = Math.abs(fract(u / 4) - .5) > .44;
  return solidCell(i, pilaster ? STONE : WHITE, (pilaster ? 4 : 3.2) + L * .3 - (fp < .1 && !pilaster && vein < .022 ? 1.6 : vein < .05 && !pilaster ? .7 : 0) - coveGroove(u, 2, .025, fp) - (z > 2.75 && z < 2.82 ? 1 : 0));
}
// a trading desk's two screens, back to back with another two: a price chart ticking along on each
const exchangeScreens = (x, y) => ROOM_MODEL(x, y, (vx, vy) => {
  for (const e of [-1, 1]) {
    BXD(vx + e * .38, vy, .05, .05, .75, .9, solid(GRAY));
    BXD(vx + e * .38, vy, .33, .04, .86, 1.28, (i, t, L) => {
      const f = HIT.face, q = HIT.u / .3, w = (HIT.w - 1.07) / .18; if (f !== 3 && f !== 4 || Math.abs(q) > 1 || Math.abs(w) > 1) return solidCell(i, GRAY, 1.6 + L * .2);
      const col = Math.floor((q * (f === 3 ? -1 : 1) + 1) * 6), at = col + Math.floor(T * .8) + e * 40 + Math.floor(x * 9), a = hash(at, 1, 1504) * 1.2 - .6, b = hash(at + 1, 1, 1504) * 1.2 - .6;
      return w > Math.min(a, b) - .1 && w < Math.max(a, b) + .1 ? solidCell(i, b > a ? GREEN : RED, 11) : solidCell(i, BLUE, 1); // up a green bar, down a red one
    });
  }
});
ROOM_DEFS.exchange = { grid: boxRoom(EXCH_W, EXCH_H), light: 0.9, height: 3.2, floor: 'marble', ceil: 'strip', wall: exchangeWall, keeper: [10, 4.4],
  props: r => {
    const p = [...counterBox(10, 5, 1.8, 1.05), standing(10, 4.4, BLUE)];
    for (const [x, y] of [[4, 8], [16, 8], [6, 11], [14, 11]]) { // trading desks: screens glowing green and red
      p.push(BX(x, y, 0.9, 0.4, 0, 0.75, solid(BRICK, { top: '=' })));
      p.push(exchangeScreens(x, y));
    }
    for (let k = 0; k < 8; k++) { // traders, pacing about, phones to their ears
      const x0 = 3 + (k * 2.1) % 14, y0 = 7 + (k % 3) * 2, sp = 0.2 + (k % 3) * 0.1;
      p.push({ ...standing(x0, y0, [WHITE, BLUE, GRAY][k % 3]), tick: s => { s.x = x0 + Math.sin(T * sp + k) * 1.5; s.y = y0 + Math.cos(T * sp * 0.7 + k) * 0.6; } });
    }
    return p;
  } };
ROOM_FOR.EXCHANGE = 'exchange';
const atBroker = () => mode === 'room' && room.kind === 'exchange' && nearKeeper();
// news on the wire: tell you if it's about something you own, or if you're on the floor
let newsSeen = 0;
function stepExchange() {
  stepMarket();
  const n = MARKET.news[0];
  if (n && n.tick !== newsSeen) {
    newsSeen = n.tick;
    if (shares[n.sym] || mode === 'room' && room.kind === 'exchange') say(`NEWS: ${n.line}. ${n.sym} ${n.up ? 'jumps' : 'drops'} to ${fmt$(stockBy(n.sym).price)}.`, 5);
  }
}
