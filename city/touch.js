// ===== touch: on a phone or tablet. A floating stick under the left thumb walks (or drives: push it to the rim to
// run), dragging anywhere on the right looks round. Buttons are words, not keys, and only the ones that do something
// right here show: the big one is whatever E would do (Talk, Enter, Get in...), smaller ones pop up beside it when
// they apply (Hail taxi, Pick pocket, a taxi's destinations), and everything else lives in the More sheet up top.
// At the controls of an aircraft the left stick is its control stick, and Power + / Power - work the throttle.
// Everything goes through the same key handlers as the keyboard (synthetic keydown / keyup), so nothing in the game
// knows the difference. Menus are plain HTML: tap their rows.
const TOUCH_CSS = `
  #touch { position: fixed; inset: 0; z-index: 900; pointer-events: none; font: 15px/1.1 'W95', monospace; }
  #touch button { pointer-events: auto; border: 1px solid rgba(255,255,255,0.3); background: rgba(0,0,0,0.55);
    color: rgba(255,255,255,0.9); font: inherit; touch-action: none; user-select: none; -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent; padding: 0 12px; height: 44px; border-radius: 22px; white-space: nowrap; }
  #touch button.down { background: rgba(255,255,255,0.25); color: #fff; }
  #touch .bar { position: absolute; top: calc(8px + env(safe-area-inset-top)); right: calc(8px + env(safe-area-inset-right)); display: flex; gap: 8px; }
  #touch .bar button { height: 50px; min-width: 64px; border-radius: 8px; padding: 0 16px; font-size: 19px; } /* (big enough for a thumb) */
  #touch .bar button.on { background: rgba(255,255,255,0.2); }
  #touch .sheet { position: absolute; top: calc(66px + env(safe-area-inset-top)); right: calc(8px + env(safe-area-inset-right)); display: none;
    grid-template-columns: 1fr 1fr; gap: 6px; padding: 8px; background: rgba(6,6,8,0.9); border: 1px solid rgba(255,255,255,0.15); border-radius: 8px; pointer-events: auto; }
  #touch .sheet.open { display: grid; }
  #touch .sheet button { border-radius: 6px; min-width: 110px; }
  #touch .pad { position: absolute; right: calc(14px + env(safe-area-inset-right)); bottom: calc(16px + env(safe-area-inset-bottom));
    display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
  #touch .pops { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
  #touch .row { display: flex; align-items: flex-end; gap: 10px; }
  #touch .main { min-width: 92px; height: 64px; border-radius: 32px; font-size: 17px; background: rgba(255,240,140,0.18); border-color: rgba(255,240,140,0.6); color: #ffe98a; }
  #touch .jump { width: 56px; height: 56px; border-radius: 50%; padding: 0; }
  #touch .jump.ollie { width: 84px; height: 84px; font-size: 18px; } /* (bigger on the board: you swipe off it for tricks) */
  #touch .stick { position: absolute; width: 110px; height: 110px; margin: -55px 0 0 -55px; border: 1px solid rgba(255,255,255,0.25);
    border-radius: 50%; display: none; }
  #touch .nub { position: absolute; width: 44px; height: 44px; margin: -22px 0 0 -22px; background: rgba(255,255,255,0.25); border-radius: 50%; display: none; }
  #touch .dpad { position: absolute; left: calc(14px + env(safe-area-inset-left)); bottom: calc(16px + env(safe-area-inset-bottom)); width: 156px; height: 156px; display: none; pointer-events: auto; touch-action: none; -webkit-tap-highlight-color: transparent; }
  #touch .dpad.show { display: block; }
  #touch .dpad i { position: absolute; width: 52px; height: 52px; box-sizing: border-box; border: 1px solid #64756e; background: #1d2925; color: #e6eae0; display: flex; align-items: center; justify-content: center; font: 22px/1 monospace; }
  #touch .dpad i.down { background: #b8d9ca; color: #14231c; }
  #touch .dpad [data-dir=up] { left: 52px; top: 0; } #touch .dpad [data-dir=left] { left: 0; top: 52px; } #touch .dpad [data-dir=right] { left: 104px; top: 52px; } #touch .dpad [data-dir=down] { left: 52px; top: 104px; }
  #touch .dpad.lr { height: 72px; } #touch .dpad.lr i { width: 74px; height: 72px; top: 0; } #touch .dpad.lr [data-dir=right] { left: 82px; }
  #touch .dpad.ud, #touch .dpad.u { width: 84px; } #touch .dpad.ud i, #touch .dpad.u i { left: 0; width: 84px; height: 74px; } #touch .dpad.ud [data-dir=down] { top: 82px; } #touch .dpad.u { height: 74px; }
  canvas { touch-action: none; }
  body { overscroll-behavior: none; -webkit-user-select: none; user-select: none; }`;
// how much of the screen the buttons take, for the HUD and the minigames to keep clear of (px)
const TOUCH_PAD_W = 180, TOUCH_PAD_H = 190;
let touchEl = null, sheetOpen = false;
// where the button bar up top is, in canvas pixels (null: no bar showing)
function touchBarBox() {
  const b = touchEl && touchEl.querySelector('.bar');
  if (!b || b.style.visibility === 'hidden') return null;
  const r = b.getBoundingClientRect(), k = cv.width / innerWidth;
  return { left: r.left * k, bottom: r.bottom * k };
}
function keyDown(code) { onkeydown({ code, repeat: false }); }
function keyUp(code) { onkeyup({ code }); }

// the big button's label: what E does here, as a word or two (from the prompt line, so it always agrees with it)
const E_WORDS = [[/^friday fish-off/, 'Fish-off'], [/^press the window railway/, 'Run train'], [/^look at the chalk/, 'Look'], [/^take the free lamp/, 'Take lamp'], [/^knock/, 'Knock'], [/^read/, 'Read'], [/^talk/, 'Talk'], [/^hand it over/, 'Give'], [/^(get in|take this car|get back in|take the (ambulance|fire engine|police car))/, 'Get in'], [/^get out/, 'Get out'],
  [/^get off/, 'Get off'], [/^board/, 'Board'], [/^pick up/, 'Pick up'], [/^buy/, 'Buy'], [/^(shop|bait)/, 'Shop'], [/^cook/, 'Cook'], [/^play/, 'Play'],
  [/^(enter|go into|go in)/, 'Enter'], [/^go down|stairs down|take the stairs down|back down/, 'Go down'], [/^up/, 'Go up'],
  [/^call the (elevator|lift|freight lift)/, 'Call'], [/^choose a floor/, 'Floors'], [/^take the .* down/, 'Go down'], [/^leave|the guard lets you out/, 'Exit'], [/^sleep/, 'Sleep'], [/^your closet/, 'Closet'],
  [/^telly/, 'TV'], [/^book/, 'Book room'], [/^try to break out/, 'Break out'], [/^prize counter/, 'Prizes'],
  [/^your storage/, 'Storage'], [/^call the dog/, 'Call dog'], [/^pet the dog/, 'Pet dog'], [/^the till/, 'Till'], [/machine$/, 'Buy'], [/^ride/, 'Ride'], [/^prize stall/, 'Prizes'], [/^run a wash/, 'Wash'], [/^take out/, 'Take out'], [/^touch the touch pool/, 'Touch'], [/^light a candle/, 'Candle'], [/^train for/, 'Train'], [/^release your/, 'Release'], [/^rooftop delivery/, 'Delivery'], [/^ask about/, 'Ask'], [/^climb/, 'Climb'], [/^crack the vault/, 'Vault'], [/^trade/, 'Trade'], [/^a private dance/, 'VIP dance'], [/^tip the dancer/, 'Tip'], [/^go into/, 'Enter'], [/^back down/, 'Go down'], [/^rent a swan/, 'Rent boat'], [/^rent the/, 'Rent'], [/^buy the/, 'Buy'], [/^take the/, 'Take out'], [/^tie up/, 'Tie up'], [/^back to the jetty/, 'Jetty'], [/^feed the ducks/, 'Feed ducks'], [/^work a shift/, 'Work'], [/^a cup of seed/, 'Buy seed'], [/^bail out/, 'Bail out'], [/^steal/, 'Steal']];
function eLabel(p) {
  const m = /(?:^|\s)E(?: \([^)]*\))?: ([^"]+?)(?:\s{3}|$)/.exec(p);
  if (!m) return '';
  const s = m[1].toLowerCase();
  for (const [re, w] of E_WORDS) if (re.test(s)) return w;
  return m[1].split(' ').slice(0, 2).join(' ');
}
const TAXI_STOPS = ['Park', 'Across town', 'Anywhere', 'Waterfront', 'Subway'];
const ITEM_VERB = { drink: 'Drink', food: 'Eat', smoke: 'Smoke', toy: 'Play', gear: 'Use', gun: 'Fire' };
// The same held-item verbs apply while walking or riding as a passenger.
function touchHeldActions(out) {
  if(emergencyHoseReady()){out.push(['Spray hose','KeyQ','pop']);return;}
  const it = heldItem();
  if (it) { out.push([it.id === 'spraypaint' ? 'Spray' : ITEMS[it.id].rod ? (fishing && fishing.st === 'bite' ? 'Strike!' : fishing && fishing.st !== 'wind' ? 'Reel in' : 'Cast') : it.id === 'goldkoi' ? 'Wish' : ITEM_VERB[ITEMS[it.id].kind] || 'Use', 'KeyQ', 'pop']); if (it.id === 'boombox') out.push(['Tapes', 'KeyB', 'pop']); if (it.id === 'spraypaint') out.push(['Color', 'KeyR', 'pop']); if (ITEMS[it.id].kind === 'gun') out.push(['Reload', 'KeyR', 'pop']); }
  else if(fx.smoke>0)out.push(['Drag','KeyQ','pop']);
}
// [label, key, kind] for what's worth a button right now. kind: main (the big one) | jump | pop (pops up beside it)
function touchActions() {
  if(furnishingPlacement)return [['Cancel','Escape','pop'],['Rotate','KeyQ','pop'],['Place','KeyE','main']];
  if (freecam) return [['Up', 'KeyE', 'main'], ['Down', 'KeyQ', 'pop']];
  if (workshopPlacement) return [['Cancel','KeyX','pop'],['Rotate','KeyQ','pop'],['Place','KeyE','main']];
  if (sleep || bustedEl && bustedEl.style.display === 'flex') return []; // (busted: tap a row)
  if (panelOpen() || prizeEl && prizeEl.style.display === 'flex') return [['Close', 'KeyE', 'main']];
  if (game) {
    if (game.card) return [[game.card === 'pause' && game.kind === 'shift' ? 'Clock off' : 'Leave', 'KeyE', 'pop'], [game.card === 'pause' ? 'Keep playing' : 'Start', 'Space', 'main']];
    if (game.g.over) return game.kind === 'arcade' ? [['Leave', 'KeyE', 'pop'], [`Again ${fmt$(gameFee('arcade', game.g.id))}`, 'Space', 'main']] : game.kind === 'table' ? [['Leave', 'KeyE', 'pop'], [`Again ${fmt$(MJ_BUYIN)}`, 'Space', 'main']] : [['Done', 'KeyE', 'main']];
    if (game.kind === 'show') return [['Leave', 'KeyE', 'pop'], ['Tip $1', 'Space', 'main']];
    if (game.kind === 'workshop') return [['Stop','KeyE','pop'],['Vent','ArrowUp','pop'],['Seal','ArrowDown','pop'],['Power (hold)','Space','main']];
    if (game.kind === 'cook') return [['Off heat', 'KeyE', 'pop'], ['Add', 'ArrowDown', 'pop'], [cookVerb(game.g), 'ArrowUp', 'pop'], ['Heat (hold)', 'Space', 'main']];
    if (game.kind === 'market') return [['Leave', 'KeyE', 'pop'], ['Up', 'ArrowUp', 'pop'], ['Down', 'ArrowDown', 'pop'], ['Sell', 'ArrowLeft', 'pop'], ['Buy', 'ArrowRight', 'pop'], [`Lot ${game.g.lot()}`, 'Space', 'main']];
    if (game.kind === 'casino') { // the casino: what the buttons do depends on where the hand's at
      const st = game.g.state(), id = game.g.id;
      if (id === 'blackjack' && st === 'play') return [['Leave', 'KeyE', 'pop'], ['Double', 'ArrowDown', 'pop'], ['Hit', 'ArrowUp', 'pop'], ['Stand', 'Space', 'main']];
      if (st === 'spin' || st === 'dealer') return [['Leave', 'KeyE', 'pop']];
      return [['Leave', 'KeyE', 'pop'], ...id === 'roulette' ? [['Bet <', 'ArrowLeft', 'pop'], ['Bet >', 'ArrowRight', 'pop']] : [], ['Stake -', 'ArrowDown', 'pop'], ['Stake +', 'ArrowUp', 'pop'], [id === 'slots' ? 'Pull' : id === 'roulette' ? 'Spin' : 'Deal', 'Space', 'main']];
    }
    if (game.kind === 'bout') return [['Towel', 'KeyE', 'pop'], ['Block', 'ArrowDown', 'pop'], ['Head', 'ArrowUp', 'pop'], ['Body', 'Space', 'main']]; // (the stick slips)
    if (game.g.id === 'mahjong') return [['Leave', 'KeyE', 'pop'], ['Mahjong!', 'ArrowUp', 'pop'], [game.g.state() === 'claim' ? 'Pass' : 'Throw', 'Space', 'main']];
    const guide = GAME_GUIDE[game.g.id]; // (the big button says what it does in this one; a game that's all steering hasn't one)
    return [[game.kind === 'shift' ? 'Clock off' : game.kind === 'crime' ? 'Back off' : 'Leave', 'KeyE', 'pop'], ...game.kind === 'crime' ? [] : [['Pause', 'Escape', 'pop']], ...guide && !guide.act ? [] : [[guide?.act || 'Go', 'Space', 'main']]];
  }
  const out = [], p = promptText(), e = eLabel(p);
  if (mode === 'taxi') {
    if (!me.dest) { TAXI_STOPS.forEach((s, k) => out.push([s, 'Digit' + (k + 1), 'pop'])); if (owned.homes.length) out.push(['Home', 'Digit6', 'pop']); }
    else if (!me.rush) out.push([`Tip ${fmt$(TIP)}`, 'KeyG', 'pop']);
    out.push(['Camera', 'KeyV', 'pop'], ['Radio', 'KeyB', 'pop'], ['Get out', 'KeyE', 'main']);
    return out;
  }
  if (mode === 'drive') return [...(/\bX: /.test(p) ? [[/X: register it/.test(p) ? 'Register' : 'Bet', 'KeyX', 'pop']] : []), ['Camera', 'KeyV', 'pop'], ['Radio', 'KeyB', 'pop'], ['Get out', 'KeyE', 'main']];
  if (mode === 'air') {
    const heli = PLANE_TYPES[pilot.type].heli; // (Power - shut: the brakes, then backing up)
    return [['Camera', 'KeyV', 'pop'], [heli ? 'Back' : 'Power -', 'KeyS', 'pop'], [heli ? 'Forward' : 'Power +', 'KeyW', 'pop'], ...e ? [[e, 'KeyE', 'main']] : []];
  }
  if (mode === 'sea') return [['Camera', 'KeyV', 'pop'], ...e ? [[e, 'KeyE', 'main']] : []];
  if(mode==='ferry'||mode==='el') {
    out.push(['Sit / stand','KeyC','pop'],['Inventory','KeyI','pop']);
    if(mode==='ferry'&&ferryRide?.seat!=null)out.push(['Next island','Space','pop']);
    touchHeldActions(out);
    if(e)out.push([e,'KeyE','main']);
    return out;
  }
  if (mode === 'room' && room.kind === 'train' && room.dest == null) room.opts.forEach((s, k) => out.push([stations[s].name, 'Digit' + (k + 1), 'pop']));
  if (onFootMode()) {
    if(mode==='room'&&homeRecord(room)&&!room.guestHome)out.push(['Furnish','KeyF','pop']);
    if (/\bJ: work/.test(p)) out.push(['Work a shift', 'KeyJ', 'pop']); else if (/\bJ: /.test(p)) out.push([emergencyJob?.kind==='fire'?'Drive engine':/ the hose/.test(p)?(looseHose?'Stow hose':'Take hose'):'Drive taxi', 'KeyJ', 'pop']);
    if (/\bH: /.test(p)) out.push(['Hail taxi', 'KeyH', 'pop']);
    if (/\bG: pick/.test(p)) out.push(['Pick pocket', 'KeyG', 'pop']);
    if (/\bG: take/.test(p)) out.push(['Grab', 'KeyG', 'pop']);
    if (/\bL: hotwire/.test(p)) out.push(['Hotwire', 'KeyL', 'pop']); else if (/\bL: /.test(p)) out.push(['Pick lock', 'KeyL', 'pop']);
    touchHeldActions(out);
    if (body.seat) out.push(['Stand', 'KeyC', 'pop']); else if (nearSeat()) out.push(['Sit', 'KeyC', 'pop']);
    out.push([skatingNow() ? 'Ollie' : 'Jump', 'Space', 'jump']);if(skatingNow())out.push(['Air out','KeyC','hold']); // (on the board: swipe off it for a trick, see bindFlick)
  }
  if (e) out.push([e, 'KeyE', 'main']);
  return out;
}
// the More sheet: [label, key, when]. Held buttons (Crouch) work while held, the rest close the sheet
const SHEET = [
  ['Crouch', 'KeyC', () => onFootMode() && !body.seat, true], ['Drop item', 'KeyX', () => onFootMode() && !!heldItem()],
  ['Empty hands', 'Digit0', () => handheldMode() && held >= 0], ['Shoplift', 'KeyG', () => onFootMode() && canShoplift()], ['Take parcel', 'KeyG', () => !!parcelNear()],
  ['Hail taxi', 'KeyH', () => mode === 'walk'], ['Lights & siren', 'KeyH', () => mode === 'drive' && !!me?.ev], ['Horn', 'KeyH', () => mode === 'drive' && !me?.ev, true], ['Sound on/off', 'KeyN'],
  ['Pee', 'KeyP', () => onFootMode()], ['Kiss', 'KeyK', () => onFootMode() && !body.seat && !!kissTarget()],
  ['Chat', 'KeyT', () => net.on && NET_FEATURES.chat], // (in a multiplayer room: net.js; a controller gets it in its Actions too)
  ['Players', 'Tab', () => net.on], // (the players menu: whisper, give, invite)
];

function bindHold(b, k, after) { // a button holds its key down for as long as it's touched
  b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('down'); keyDown(k); }, { passive: false });
  const up = e => { e.preventDefault(); b.classList.remove('down'); keyUp(k); if (after) after(); };
  b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up, { passive: false });
}
// the Jump button on a skateboard: a tap is an ollie, a swipe off it a trick (the way you swipe picks it, as a mouse
// flick does), popped as you let go. Off the board it's an ordinary held key
function bindFlick(b) {
  let start = null;
  b.addEventListener('touchstart', e => {
    e.preventDefault(); e.stopPropagation(); b.classList.add('down');
    const t = e.changedTouches[0];
    if (skatingNow()) start = [t.clientX, t.clientY, t.identifier]; else keyDown('Space');
  }, { passive: false });
  b.addEventListener('touchmove', e => {
    if (!start) return; e.preventDefault();
    const t = [...e.changedTouches].find(q => q.identifier === start[2]); if (!t) return;
    const k = flickTrick(t.clientX - start[0], t.clientY - start[1], 24);
    say(`let go: ${trickName(k).toUpperCase()}`, 0.6);
  }, { passive: false });
  const up = e => {
    e.preventDefault(); b.classList.remove('down');
    if (!start) return keyUp('Space');
    const t = [...e.changedTouches].find(q => q.identifier === start[2]) || e.changedTouches[0], s = start; start = null;
    if (e.type === 'touchend' && skatingNow() && !paused) { msgT = 0; jump(flickTrick(t.clientX - s[0], t.clientY - s[1], 24)); }
  };
  b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up, { passive: false });
}
// the minigames' direction pad: one patch of glass, so a thumb can slide from one arrow to the next. Only the arrows
// the game uses are there (GAME_GUIDE's pad)
const DPAD_KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
let dpadDir = null, dpadId = null;
function setDpad(dir) {
  if (dir === dpadDir) return;
  if (dpadDir) keyUp(DPAD_KEYS[dpadDir]);
  dpadDir = dir; if (dir) keyDown(DPAD_KEYS[dir]);
  for (const el of touchEl.querySelectorAll('.dpad i')) el.classList.toggle('down', el.dataset.dir === dir);
}
function bindDpad(el) {
  const aim = t => {
    const kind = el.dataset.kind, r = el.getBoundingClientRect(), dx_ = t.clientX - (r.left + r.width / 2), dy_ = t.clientY - (r.top + r.height / 2);
    if (kind === 'u') return 'up';
    return kind === 'lr' || kind !== 'ud' && Math.abs(dx_) > Math.abs(dy_) ? dx_ < 0 ? 'left' : 'right' : dy_ < 0 ? 'up' : 'down';
  };
  el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); const t = e.changedTouches[0]; dpadId = t.identifier; setDpad(null); setDpad(aim(t)); }, { passive: false });
  el.addEventListener('touchmove', e => { e.preventDefault(); const t = [...e.changedTouches].find(q => q.identifier === dpadId); if (t) setDpad(aim(t)); }, { passive: false });
  for (const ev of ['touchend', 'touchcancel']) el.addEventListener(ev, e => { e.preventDefault(); if ([...e.changedTouches].some(q => q.identifier === dpadId)) { dpadId = null; setDpad(null); } }, { passive: false });
}
function showDpad() {
  const el = touchEl.querySelector('.dpad'), kind = game && !game.g.over && !game.card && GAME_GUIDE[game.g.id]?.pad || '';
  if (el.dataset.kind === kind) return;
  if (!kind) { dpadId = null; setDpad(null); }
  el.dataset.kind = kind; el.className = `dpad ${kind ? 'show ' + kind : ''}`; touchEl.classList.toggle('has-dpad', !!kind);
  for (const i of el.children) i.style.display = kind === 'all' || (kind === 'lr' ? /left|right/ : kind === 'u' ? /up/ : /up|down/).test(i.dataset.dir) ? '' : 'none';
}
function buildTouch() {
  const s = document.createElement('style'); s.textContent = TOUCH_CSS; document.head.appendChild(s);
  menuStyle(); // (the W95 font comes in with the menu stylesheet)
  touchEl = document.createElement('div'); touchEl.id = 'touch';
  touchEl.innerHTML = '<div class="stick"></div><div class="nub"></div>'
    + '<div class="bar"><button data-key="KeyI">Bag</button><button data-key="KeyM">Map</button><button data-more>More</button><button data-key="Escape">II</button></div>'
    + `<div class="sheet">${SHEET.map(([l, k]) => `<button data-sheet="${l}">${l}</button>`).join('')}</div>`
    + '<div class="dpad"><i data-dir="up">&#9650;</i><i data-dir="left">&#9664;</i><i data-dir="right">&#9654;</i><i data-dir="down">&#9660;</i></div>'
    + '<div class="pad"><div class="pops"></div><div class="row"></div></div>';
  document.body.appendChild(touchEl);
  bindDpad(touchEl.querySelector('.dpad'));
  for (const b of touchEl.querySelectorAll('.bar [data-key]')) bindHold(b, b.dataset.key, () => setSheet(false));
  const more = touchEl.querySelector('[data-more]');
  more.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); setSheet(!sheetOpen); }, { passive: false });
  SHEET.forEach(([l, k, , holdIt]) => bindHold(touchEl.querySelector(`[data-sheet="${l}"]`), k, holdIt ? null : () => setSheet(false)));
  setInterval(showTouch, 120);
}
function setSheet(on) { sheetOpen = on; touchEl.querySelector('.sheet').classList.toggle('open', on); touchEl.querySelector('[data-more]').classList.toggle('on', on); }
let padSig = '';
function showTouch() {
  touchEl.classList.toggle('minigame',!!game);showDpad();
  touchEl.style.display=paused?'none':'block'; // Paused panels provide their own close/back actions.
  const busy = !!game || sleep || panelOpen();
  touchEl.querySelector('.bar').style.visibility = busy ? 'hidden' : 'visible';
  if (busy && sheetOpen) setSheet(false);
  touchEl.querySelector('[data-key="KeyM"]').classList.toggle('on', bigMapOpen());
  for (const [l, , when] of SHEET) touchEl.querySelector(`[data-sheet="${l}"]`).style.display = !when || when() ? '' : 'none';
  // the pad: rebuilt only when what's on it changes (a button being held keeps its key down until it's let go)
  const acts = touchActions(), sig = acts.map(x => x.join(':')).join('|');
  if (sig === padSig || touchEl.querySelector('.pad button.down')) return;
  padSig = sig;
  const btn = ([l, k, kind]) => { const b = document.createElement('button'); b.textContent = l; b.dataset.key = k; if (kind !== 'pop') b.className = kind; if (l === 'Ollie') b.classList.add('ollie'); if (kind === 'jump') bindFlick(b); else bindHold(b, k); return b; };
  const pops = touchEl.querySelector('.pops'), row = touchEl.querySelector('.row');
  pops.replaceChildren(...acts.filter(x => x[2] === 'pop').map(btn));
  row.replaceChildren(...acts.filter(x => x[2] !== 'pop').map(btn));
}

// the stick: wherever the left thumb lands, it measures from there. Its direction holds W / A / S / D down, and
// pushed right out to the rim, Shift too. Flying, it's the control stick instead (flight.js), as far as it's pushed
const STICK_R = 50, stickKeys = new Set();
let stickId = null, stickX = 0, stickY = 0, lookId = null, lookX = 0, lookY = 0;
function setStick(dx, dy) {
  const m = Math.hypot(dx, dy) / STICK_R, want = new Set(), fly = mode === 'air' && !freecam;
  const dead = q => Math.sign(q) * clamp((Math.abs(q) / STICK_R - 0.12) / 0.88, 0, 1); // (a little slack in the middle)
  airStick[0] = fly ? dead(dx) : 0; airStick[1] = fly ? dead(dy) * (settings.invertY ? -1 : 1) : 0;
  if (m > 0.3 && !fly) {
    if (dy < -0.38 * STICK_R) want.add('KeyW'); if (dy > 0.38 * STICK_R) want.add('KeyS');
    if (dx < -0.38 * STICK_R) want.add('KeyA'); if (dx > 0.38 * STICK_R) want.add('KeyD');
    if (m > 0.95 && !game) want.add('ShiftLeft');
  }
  for (const k of stickKeys) if (!want.has(k)) { keyUp(k); stickKeys.delete(k); }
  for (const k of want) if (!stickKeys.has(k)) { keyDown(k); stickKeys.add(k); }
  const c = Math.min(1, m) / (m || 1), nub = touchEl.querySelector('.nub');
  nub.style.left = stickX + dx * c + 'px'; nub.style.top = stickY + dy * c + 'px';
}
function onTouch(e) {
  if (paused) return;
  if (e.type === 'touchstart' && sheetOpen) setSheet(false); // a tap on the world puts the sheet away
  for (const t of e.changedTouches) {
    if (e.type === 'touchstart') {
      audioStart();
      if (t.clientX < innerWidth * 0.45 && stickId === null) {
        stickId = t.identifier; stickX = t.clientX; stickY = t.clientY;
        for (const el of touchEl.querySelectorAll('.stick, .nub')) { el.style.display = 'block'; el.style.left = stickX + 'px'; el.style.top = stickY + 'px'; }
      } else if (lookId === null) { lookId = t.identifier; lookX = t.clientX; lookY = t.clientY; }
    } else if (e.type === 'touchmove') {
      if (t.identifier === stickId) setStick(t.clientX - stickX, t.clientY - stickY);
      if (t.identifier === lookId) { turnBy((t.clientX - lookX) * 1.6, (t.clientY - lookY) * 1.6); lookX = t.clientX; lookY = t.clientY; }
    } else { // let go
      if (t.identifier === stickId) { stickId = null; setStick(0, 0); for (const el of touchEl.querySelectorAll('.stick, .nub')) el.style.display = 'none'; }
      if (t.identifier === lookId) lookId = null;
    }
  }
  e.preventDefault();
}
if (TOUCH) {
  buildTouch();
  for (const ev of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) cv.addEventListener(ev, onTouch, { passive: false });
}
