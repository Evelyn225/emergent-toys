// ===== the garage: pull up at any AUTO REPAIR's door in a car you own and E opens it (a stolen one only gets the quick
// respray: damage-fx.js). The first page lists what's fitted: the respray, the tuning (tyres, suspension, brakes,
// the diff; the turbo, engine and gearbox together on one page), the stripes, the wheels, the windows, a spoiler and a body kit,
// the neon (car-tuning.js); a number opens one, then a number fits a choice (Esc, Backspace or the Back button: back up a level,
// E out, or Esc from the first page). Under the car's name, and at the top of every page while you choose, its figures off the rolling
// road as four bars (they move as you fit things), and beside each part what it would change (car-dyno.js). Taking something back to how it came is free. The respray still takes its ten minutes, in your colour.
let garageEl = null, garagePage = null;
const GARAGE_COL_NAMES = new Map([[RED, 'red'], [BLUE, 'blue'], [GREEN, 'green'], [WHITE, 'white'], [YEL, 'yellow'], [ORANGE, 'orange'], [MAG, 'magenta'], [CYAN, 'cyan'], [GRAY, 'grey'], [BRICK, 'brick red']]);
const garageCol = k => GARAGE_COL_NAMES.get(k) || 'colour';
const NEON_COLS = [RED, BLUE, GREEN, MAG, CYAN, YEL, ORANGE, WHITE];
// the pages: what each lists, what's fitted, and what choosing one does
const GARAGE_PAGES = [
  { id: 'paint', name: 'Respray and fix it up', now: c => garageCol(c.body),
    opts: c => LOOK_COLS.map(k => ({ name: garageCol(k), price: SPRAY_FEE, on: c.body === k, col: k, note: 'dents out, new paint, nobody looking for it' })), pick: (c, o) => garageRespray(c, o.col) },
  ...['tyres', 'springs', 'brakes', 'diff'].map(slot => ({ id: slot, name: { tyres: 'Tyres', springs: 'Suspension', brakes: 'Brake balance', diff: 'Differential' }[slot], now: c => TUNING[slot][tuneOf(c, slot)].name,
    opts: c => garageSlotOpts(c, slot), pick: (c, o) => fitTune(c, o.slot, o.key) })),
  { id: 'engine', name: 'Engine and gearbox', now: c => GARAGE_ENGINE.filter(s => tuneOf(c, s) !== TUNE_STOCK[s]).map(s => TUNING[s][tuneOf(c, s)].name.toLowerCase()).join(', ') || 'as it came',
    opts: c => GARAGE_ENGINE.flatMap(s => garageSlotOpts(c, s)), pick: (c, o) => fitTune(c, o.slot, o.key) },
  { id: 'stripe', name: 'Stripes', now: c => { const s = stripeCol(c, garageSporty(c)); return s == null ? 'none' : garageCol(s); },
    opts: c => [{ name: 'none', price: 0, on: stripeCol(c, garageSporty(c)) == null, col: -1 }, ...LOOK_COLS.slice(0, 9).map(k => ({ name: garageCol(k), price: LOOK_PRICE.stripe, on: stripeCol(c, garageSporty(c)) === k, col: k }))],
    pick: (c, o) => garageLook(c, 'stripe', o.col === (garageSporty(c) ? WHITE : -1) ? undefined : o.col), note: 'twin stripes nose to tail' },
  { id: 'rims', name: 'Wheels', now: c => LOOK_RIMS[c.look?.rims || 'factory'],
    opts: c => Object.entries(LOOK_RIMS).map(([k, n]) => ({ key: k, name: n, price: k === 'factory' ? 0 : LOOK_PRICE.rims, on: (c.look?.rims || 'factory') === k })),
    pick: (c, o) => garageLook(c, 'rims', o.key === 'factory' ? undefined : o.key) },
  { id: 'tint', name: 'Windows, spoiler and kit', now: c => `${c.look?.tint ? 'tinted' : 'clear'}${c.look?.wing ? ', ' + WINGS[c.look.wing].name.toLowerCase() : ''}${c.look?.kit ? ', ' + KITS[c.look.kit].name.toLowerCase() : ''}`,
    opts: c => [{ k: 'tint', name: 'clear', price: 0, on: !c.look?.tint, v: undefined }, { k: 'tint', name: 'tinted', price: LOOK_PRICE.tint, on: !!c.look?.tint, v: 1, note: 'nobody sees in' },
      { k: 'wing', name: 'no spoiler', price: 0, on: !c.look?.wing, v: undefined }, ...Object.entries(WINGS).map(([k, w]) => ({ k: 'wing', name: w.name, price: w.price, on: c.look?.wing === k, v: k, note: w.note })),
      { k: 'kit', name: 'no body kit', price: 0, on: !c.look?.kit, v: undefined }, ...Object.entries(KITS).map(([k, w]) => ({ k: 'kit', name: w.name, price: w.price, on: c.look?.kit === k, v: k, note: w.note }))],
    pick: (c, o) => garageLook(c, o.k, o.v), group: o => GARAGE_GROUPS[o.k] },
  { id: 'glow', name: 'Neon underglow', now: c => c.look?.glow != null ? garageCol(c.look.glow) : 'none',
    opts: c => [{ name: 'none', price: 0, on: c.look?.glow == null, v: undefined }, ...NEON_COLS.map(k => ({ name: garageCol(k), price: LOOK_PRICE.glow, on: c.look?.glow === k, v: k, note: 'lights the road under it at night' }))],
    pick: (c, o) => garageLook(c, 'glow', o.v) },
];
const garageSporty = c => c.model === 'car_sports' || c.type === 'sports';
const GARAGE_ENGINE = ['turbo', 'engine', 'gears']; // (one page: the turbo first, then the engine itself, then the gears)
// a page with more than one part on it: each part's choices under its own heading, so fitting one plainly doesn't
// swap out another (the turbo, the engine and the gears all stay fitted together)
const GARAGE_GROUPS = { turbo: 'Turbo', engine: 'Engine', gears: 'Gearbox', tint: 'Windows', wing: 'Spoiler', kit: 'Body kit' };
function garageSlotOpts(c, slot) {
  return Object.entries(TUNING[slot]).map(([k, t]) => ({ slot, group: GARAGE_GROUPS[slot], key: k, name: t.name, price: k === TUNE_STOCK[slot] ? 0 : t.price, on: tuneOf(c, slot) === k, note: t.note }));
}
const garageCar = () => mode === 'drive' && me && me.owned && !me.wrecked && Math.abs(me.v) <= 0.3 && sprayShopAt(me.x, me.y) ? me : null;
function garageLook(c, k, v) {
  if ((c.look?.[k]) === v) return false;
  c.look = { ...(c.look || {}) };
  if (v === undefined) delete c.look[k]; else c.look[k] = v;
  if (!Object.keys(c.look).length) delete c.look;
  return true;
}
// the respray, in the colour you chose: the shutter, ten minutes (damage-fx.js stepSpray)
function garageRespray(c, col) {
  c.sprayCol = col; closeGarage(); startRespray(); // (applyRespray takes the colour: crime.js)
  return 'spray';
}
function openGarage(page = null) {
  const c = garageCar(); if (!c) return closeGarage();
  if (!garageEl) { garageEl = panel('garage'); garageStyle(); }
  garagePage = page; shopReady();
  // a row a choice: its name with what it does under it, what it'd change on the rolling road to the right, the price
  const name = ITEMS[c.model]?.name || 'car', list = (rows, k0 = 1) => rows.map((r, k) => (r.group && r.group !== rows[k - 1]?.group && new Set(rows.map(o => o.group)).size > 1 ? `<div class="ggroup">${r.group}<small>one of these</small></div>` : '') + `<button class="item" data-g="${k}" ${r.dis ? 'disabled' : ''}><span class="k">${(k + k0) % 10}</span><span class="gname">${r.name}${r.on ? ' &middot; fitted' : ''}${r.note ? `<small>${r.note}</small>` : ''}</span><span class="lead"></span>${r.dyno ? `<span class="gdyno">${r.dyno}</span>` : ''}<span class="v">${r.v}</span></button>`).join('');
  let body;
  if (page == null) body = `<h2>your ${name}</h2>${garageDynoHtml(c)}${list(GARAGE_PAGES.map(p => ({ name: p.name, v: p.now(c) })))}<p class="hint">${fmt$(money)} on you &middot; 1-9, 0 choose &middot; E / Esc close</p>`;
  else {
    const P = GARAGE_PAGES[page], opts = P.opts(c).map(o => P.group ? { ...o, group: P.group(o) } : o);
    body = `<h2>${P.name.toLowerCase()}</h2>${garageDynoHtml(c)}${list(opts.map(o => ({ name: o.name, group: o.group, on: o.on, v: o.on ? '' : o.price ? fmt$(o.price) : 'free', dis: !o.on && o.price > money, note: o.note || P.note, dyno: garageDynoDiff(c, o) })))}
      <button class="item gback" data-back><span class="k">&larr;</span><span class="gname">Back to the garage</span></button>
      <p class="hint">${fmt$(money)} on you &middot; 1-9, 0 fit &middot; Esc / Backspace back &middot; E close</p>`;
  }
  showPanel(garageEl, `<h1>Auto repair</h1>${body}`); // (the money on you in the hint at the bottom: a line less)
  garageEl.onclick = e => { if (e.target.closest('[data-back]')) return openGarage(null); const b = e.target.closest('[data-g]'); if (b) garageChoose(+b.dataset.g); };
}
// laid out to fit on the screen without scrolling (the longest page, the engine's, has eight choices): wider than
// the other panels, a choice's note in small type under its name, the rolling road's word on the same row
function garageStyle() {
  const st = document.createElement('style');
  st.textContent = `#garage .panel { width: min(700px, calc(100vw - 32px)); padding: 18px 26px; }
    #garage h1 { font-size: 26px; } #garage .sub { margin: 0 0 6px; } #garage h2 { margin: 8px 0 4px; } #garage .hint { margin: 8px 0 0; }
    #garage .item { padding: 2px 6px 2px 22px; min-height: 0; line-height: 1.25; }
    #garage .gname small { display: block; font-size: .78em; line-height: 1.1; color: #a1ada8; }
    #garage .gdyno { font-size: .78em; text-align: right; max-width: 45%; }
    #garage .ggroup { margin: 8px 0 2px; padding-top: 6px; border-top: 1px solid #4a5753; color: #d9e2de; font-size: .85em; letter-spacing: .04em; text-transform: uppercase; display: flex; justify-content: space-between; }
    #garage .ggroup:first-of-type { border-top: 0; padding-top: 0; }
    #garage .ggroup small { text-transform: none; letter-spacing: 0; color: #8f9b97; }
    #garage .gbars { display: grid; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); column-gap: 18px; font-family: monospace; font-size: .82em; line-height: 1.35; white-space: pre; margin: 2px 0 6px; color: #a1ada8; }`;
  document.head.appendChild(st);
}
// the rolling road (car-dyno.js): the car's four bars at the top of every page (two a line where there's room), and
// what a part would change on its row
function garageDynoHtml(c) {
  if (typeof carDyno !== 'function') return '';
  const rows = dynoBars(carDyno(c)).map(([k, n, t]) => `<span>${k.padEnd(13)}<span style="color:#ff4">${'\u2588'.repeat(n)}</span><span style="opacity:.35">${'\u2591'.repeat(10 - n)}</span>  ${t}</span>`);
  return `<div class="gbars">${rows.join('')}</div>`;
}
function garageDynoDiff(c, o) {
  if (typeof carDyno !== 'function' || o.on) return '';
  const then = o.slot ? carDyno(c, { ...(c.tune || {}), [o.slot]: o.key }, c.look) : o.k === 'wing' || o.k === 'kit' ? carDyno(c, c.tune, { ...(c.look || {}), [o.k]: o.v }) : null;
  if (!then) return '';
  const d = dynoDiff(carDyno(c), then);
  return d.length ? d.map(x => `<span style="color:${x.better ? '#4f4' : '#f86'}">${x.k} ${x.text}</span>`).join(' &middot; ') : '';
}
function garageChoose(k) {
  const c = garageCar(); if (!c) return closeGarage();
  if (garagePage == null) { if (GARAGE_PAGES[k]) openGarage(k); return; }
  const P = GARAGE_PAGES[garagePage], o = P.opts(c)[k];
  if (!o) return;
  if (o.on) return say('That\'s what it has.', 2);
  if (sprayRefusal(c) === 'seen') return say('"Not with the cops watching!"', 3);
  if (o.price > money) return say(`You can't afford that (${fmt$(o.price)}).`, 3);
  if (P.id === 'paint') { if (P.pick(c, o)) shopSound('paint'); return; } // (paid for in startRespray)
  if (!P.pick(c, o)) return;
  shopSound(o.slot || o.k || P.id); // (travel-sounds.js)
  if (o.price) pay(o.price);
  say(o.price ? `Fitted: ${o.name.toLowerCase()} (${fmt$(o.price)}).` : `Back to how it came: ${o.name.toLowerCase()}.`, 3);
  openGarage(garagePage);
}
function closeGarage() { hidePanel(garageEl); garagePage = null; }
// keys while it's up (goods-ui.js panelKey asks); true if handled
function garagePanelKey(e) {
  if (garageEl?.style.display !== 'flex') return false;
  const n = /^Digit([0-9])$/.exec(e.code);
  if ((e.code === 'Escape' || e.code === 'Backspace') && garagePage != null) openGarage(null); // (a page: back up to the list of them)
  else if (e.code === 'Escape' || e.code === 'KeyE') closeGarage();
  else if (n) garageChoose((+n[1] + 9) % 10);
  return true;
}
