// ===== playing a minigame (minigames.js): an arcade cabinet or a work shift takes over the screen. The game's grid is
// drawn into the same character grid as the world, scaled up into blocks, inside a cabinet-style frame, with its
// score below. The world keeps ticking along behind. Arcade games cost a credit and pay tickets; shifts pay money.
let game = null; // { g, kind: 'arcade' | 'shift' | 'bout' | ..., paid, pressed: {} }

const GAME_KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up',
                    ArrowDown: 'down', KeyS: 'down', Space: 'act', Enter: 'act' };
// The how-to-play card before a game. Test automation starts straight in, the way a fresh game always spawns on the
// same corner for it (spawn-points.js); ?cards shows them there too.
const GAME_CARDS = !navigator.webdriver || new URLSearchParams(location.search).has('cards');
const RESULT_HOLD = 700; // ms a result ignores SPACE for: you were probably still hammering it
const newGameFx = () => ({ flash: 0, col: 0, pops: [], combo: 0, comboT: 0 });
let gameMouse = false; // the mouse was let go for a game, to take back after
// which card a game opens with: the full one the first time you play it; after that a short one for the games against
// a clock, so nothing's started till you're ready. The tables and the rest get on with it
function gameCard(id, kind) {
  if (!GAME_CARDS || !GAME_GUIDE[id] || typeof net !== 'undefined' && net.picking) return null; // (another player's pocket won't wait)
  return !gameRecords.seen[id] ? 'intro' : ['arcade', 'shift', 'bout'].includes(kind) ? 'ready' : null;
}
function startGame(id, kind, word = '', opts, again = false) { // word: the shop's sign, for what's on its shelves; opts: the game's own (the ring's fighter)
  for (const k in K) K[k] = 0;
  const o = { ...(TOUCH && innerWidth < innerHeight ? { tall: true } : {}), ...(id === 'pong' ? { level: gameRecords.pong } : {}), ...opts };
  game = { g: GAMES[id](Math.random, word, o), kind, paid: false, pressed: {}, card: again ? null : gameCard(id, kind), startedAt: msgText, fx: newGameFx(), mute: new Set() };
  gameMouse = true; releaseMouse(); // the games are all keys: with the mouse loose, their buttons can be clicked
}
// what walking away right now would cost, or '' if nothing (then there's no need to ask)
function gameLeaveCost(g = game.g) {
  if (g.over || game.card === 'intro' && game.kind !== 'table') return '';
  if (game.kind === 'casino') return g.inRound() ? `Leave now and you lose your ${fmt$(g.bet)} bet.` : '';
  if (game.kind === 'table') return `Leave now and you lose your ${fmt$(MJ_BUYIN)} stake.`;
  if (game.kind === 'bout') return 'Leave now and your corner throws in the towel. That\'s a loss.';
  if (game.kind === 'show') return 'Leave now and there\'s no refund.';
  if (game.kind === 'shift') return game.card === 'ready' ? '' : `Clock off now and you're paid ${fmt$(g.reward())} for what you've done.`;
  return '';
}
// what a go costs: a credit at most things, more for a paper net or a seat at the tiles
const gameFee = (kind, id) => kind === 'table' ? MJ_BUYIN : kind !== 'arcade' ? 0 : id === 'goldfish' ? GOLDFISH_FEE : CREDIT;
function closeGameCard(code) { // on with it. The key that closed the card isn't a move
  if (game.card === 'intro') { gameRecords.seen[game.g.id] = 1; saveGame(); }
  game.card = null; game.pressed = {};
  for (const c in GAME_KEYS) { if (K[c]) game.mute.add(c); K[c] = 0; }
  if (code) game.mute.add(code);
}
function pauseGame() { if (game && !game.g.over && !game.card) { game.card = 'pause'; for (const c in GAME_KEYS) K[c] = 0; } }
addEventListener('blur', pauseGame); // (looking at something else: nobody serves your tables while you do)
function leaveGame() { // walk away: a shift pays for what you did, a game its tickets; a crime you just don't do
  const g = game.g;
  if (game.kind === 'market') { game = null; return; }
  if (game.kind === 'show') { game = null; say('You leave mid-song. No refunds.', 3); return; }
  if (game.kind === 'casino') { if (g.inRound()) say('You leave mid-hand and lose your bet.', 3); game = null; return; }
  if (game.kind === 'crime') { const cb = game.onDone; game = null; cb('abort'); return; }
  if (game.kind === 'cook') { game = null; say('You take it off the heat. Nothing\'s wasted.', 2); return; } // (cooking.js: nothing's used till it's done)
  if (game.kind === 'workshop') { game = null; workshopRun = null; say('Machine off. You keep your supplies.', 3); return; }
  if (game.kind === 'arcade' && game.card && game.card !== 'pause') { earn(gameFee('arcade', g.id)); game = null; say('You get your money back.', 2); return; } // (never started it)
  if (game.kind === 'table' && game.card === 'intro') { earn(MJ_BUYIN); game = null; say('You get up before the first tile. Your stake comes back.', 3); return; }
  if (game.kind === 'shift' && game.card && game.card !== 'pause') { game = null; if (mode === 'room') room.worked = false; say('Maybe later.', 2); return; }
  finishGame(true); game = null;
}
// keys while a game's up; true if handled (every key is, while playing). button: from a button you clicked on, so it
// means it, whatever's just happened
function gameKey(e, button = false) {
  if (!game || paused && pauseEl?.style.display === 'flex' || controlsOpen()) return false;
  game.mute ||= new Set();
  const k = GAME_KEYS[e.code], leave = e.code === 'KeyE', esc = e.code === 'Escape';
  if (k || esc || leave) e.preventDefault?.(); // Space must not activate the menu button that started the game.
  if (e.repeat && game.mute.has(e.code)) return true; // (still leaning on the key that started it)
  game.mute.delete(e.code);
  if (k && !game.card) K[e.code] = 1; // held, for the paddle (keyup clears it as usual)
  if (e.repeat) return true;
  if (game.g.over) { // the results screen: go again, or walk away
    if (k === 'act' && !button && !(performance.now() - game.doneAt > RESULT_HOLD)) return true; // you can't have read it yet
    if (game.kind === 'cook') { // Heat is still Space/Enter: it must never dismiss the finished dish.
      if (leave || esc) game = null;
      return true;
    }
    const cost = gameFee(game.kind, game.g.id);
    if (k === 'act' && cost) {
      if (pay(cost)) { startGame(game.g.id, game.kind, '', undefined, true); game.mute.add(e.code); }
      else say(`You can't afford ${game.kind === 'table' ? 'the buy-in' : 'another go'} (${fmt$(cost)}). You have ${fmt$(money)}.`, 4);
    } else if (esc || leave || k === 'act') game = null;
    return true;
  }
  if (game.card) { // how to play, ready, or paused: SPACE gets on with it, E walks away
    if (k === 'act' || esc && game.card === 'pause') closeGameCard(e.code);
    else if (leave || esc) leaveGame();
    return true;
  }
  if (esc && game.kind !== 'crime') { pauseGame(); return true; }
  if (leave || esc) { if (gameLeaveCost()) pauseGame(); else leaveGame(); return true; }
  if (k) game.pressed[k + 'P'] = 1;
  return true;
}
function finishGame(quit) {
  payGame(quit);
  if (game) game.lastWord = msgText; // (what it said about it: the result card says it better)
}
function payGame(quit) {
  const g = game.g;
  g.over = true;
  if (game.paid) return;
  game.paid = true; game.doneAt = performance.now();
  if (!quit || game.kind === 'shift' || game.kind === 'arcade') game.record = recordGame(g, game.kind, quit);
  if (game.kind === 'crime') { game.closeT = T + 0.8; game.onDone(g.success); return; } // (and the screen closes a moment later)
  if (game.kind === 'cook') { game.onDone(g.result); return; } // (dished up: cooking-ui.js)
  if (game.kind === 'workshop') {game.onDone(g.result);return;}
  if (game.kind === 'casino' || game.kind === 'market') return; // (its money changes hands round by round, or trade by trade)
  if (game.kind === 'bout') return finishBout(g, quit); // (gym.js)
  if (game.kind === 'show') { say(g.endLine, 5); game.closeT = T + 0.6; return; }
  const r = g.reward();
  if (game.kind === 'table') { // the mahjong table: the pot if you won, your stake back if nobody did
    const res = g.result;
    if (r > 0) earn(r);
    say(quit && !res ? 'You leave the table and lose your stake.' : !res ? '' : res.winner === 0 ? `MAHJONG! You take the pot: ${fmt$(r)}.` : res.winner < 0 ? 'A draw. Stakes returned.' : `${MJ_NAMES[res.winner]} wins. You lose ${fmt$(MJ_BUYIN)}.`, 4);
    return;
  }
  if (game.kind === 'arcade' && g.prize) { // the crane dropped something in the chute
    game.bagFull = inv.length >= INV_SIZE;
    if (g.id === 'goldfish') { tickets += r; const got = inv.length < INV_SIZE; if (got) carryItem({ id: g.prize, uses: 0 }); say(`${r} tickets and a goldfish${got ? '' : ' (bag full: it goes back)'}.`, 4); }
    else if (inv.length < INV_SIZE) { carryItem({ id: g.prize, uses: ITEMS[g.prize].uses || 0 }); say(`You won ${aOrSome(ITEMS[g.prize].name)}!`, 4); }
    else say(`You won ${aOrSome(ITEMS[g.prize].name)}, but your bag is full.`, 4);
  } else if (game.kind === 'arcade') { tickets += r; say(r ? `${r} tickets.` : g.id === 'crane' ? 'The claw comes up empty.' : 'No tickets this time.', 3); }
  else { if (r > 0) earn(r); const rank = careerPaid(g.id, r); game.rank = rank; const own = !quit && r > 0 ? bizWorked(bizHere()) : ''; say(quit ? `Clocked off early. +${fmt$(r)}${rank.note}.` : `Shift's over. You earned ${fmt$(r)}${rank.note}.${own}`, own ? 6 : 4); } // (careers.js)
}
function stepGame(dt) {
  const g = game.g;
  if (game.card) return;
  if (g.over) { if (!game.paid) finishGame(false); if (game && game.closeT && T > game.closeT) game = null; return; }
  const keys = { ...game.pressed };
  for (const code in GAME_KEYS) if (K[code]) keys[GAME_KEYS[code]] = 1;
  game.pressed = {};
  const was = g.score; g.at = g.pop = null;
  const ev = g.step(dt, keys);
  gameFx(ev, g, g.score - was, dt);
  if (game.kind === 'casino') for (const e of ev) { // the casino: your stake on the table, your winnings back
    if ((e === 'stake' || e === 'double') && !pay(g.bet)) g.refused();
    if (e === 'payout') earn(g.win);
  }
  if (game.kind === 'show') for (const e of ev) if (e === 'tip' && !pay(1)) g.noCash();
  if (actx) for (const e of new Set(ev)) sfxGame(e, game.fx.combo);
  if (g.over) finishGame(false);
}
// what a score or a slip looks like: the bezel flashes and a +N floats up from where it
// happened. Several quickly in a row climb in pitch (sfxGame). None of the moving about with calm effects on.
function gameFx(ev, g, won, dt) {
  const fx = game.fx ||= newGameFx(), has = (...l) => l.some(e => ev.includes(e));
  fx.flash = Math.max(0, fx.flash - dt); fx.comboT -= dt;
  for (const p of fx.pops) p.t -= dt;
  if (fx.pops.length) fx.pops = fx.pops.filter(p => p.t > 0);
  if (has('miss', 'die', 'break', 'angry', 'wrong')) { fx.flash = 0.25; fx.col = RED; fx.combo = 0; }
  else if (has('clear', 'score')) { fx.flash = 0.35; fx.col = YEL; }
  if (has('eat', 'brick', 'serve', 'place')) { fx.combo = fx.comboT > 0 ? Math.min(12, fx.combo + 1) : 0; fx.comboT = 1.4; }
  if (g.at) fx.pops.push({ x: g.at[0], y: g.at[1], s: g.pop || `+${won}`, t: 0.8 });
}
// blips and buzzes. combo: how many you've had in quick succession, up a semitone each
function sfxGame(e, combo = 0) {
  if (game && game.kind === 'cook' && sfxCook(e)) return; // (the pan's own noises: cooking-ui.js)
  if (game && game.kind === 'workshop' && sfxWorkshop(e)) return; // (the bench's: workshop-ui.js)
  if (game && game.g.id === 'boxing' && sfxBoxing(e)) return; // (the gloves: gym.js)
  const at = actx.currentTime, sq = (f, len, gain = 0.05) => tone(at, f, len, gain, 'square');
  up = 2 ** (combo / 12);
  if (e === 'eat' || e === 'place' || e === 'serve') { sq(880 * up, 0.06); tone(at + 0.06, 1320 * up, 0.08, 0.05, 'square'); }
  else if (e === 'brick') sq(660 * up, 0.05);
  else if (e === 'paddle' || e === 'wall' || e === 'hop' || e === 'slide' || e === 'launch') sq(e === 'paddle' ? 440 : e === 'hop' ? 520 : 330, 0.03, 0.035);
  else if (e === 'score' || e === 'clear') [523, 659, 784, 1047].forEach((f, k) => tone(at + k * 0.08, f, 0.1, 0.05, 'square'));
  else if (e === 'miss' || e === 'die' || e === 'break' || e === 'angry' || e === 'wrong') { tone(at, 160, 0.25, 0.08, 'sawtooth'); tone(at + 0.12, 110, 0.3, 0.07, 'sawtooth'); }
  else if (e === 'bump') sq(200, 0.04, 0.03);
  else if (e === 'end') [784, 659, 523].forEach((f, k) => tone(at + k * 0.1, f, 0.12, 0.05, 'square'));
}

// on a phone the buttons keep part of the screen (the bottom, held upright; both sides, sideways): px to leave clear
// [right, bottom, left]
function gameClear() {
  if(!TOUCH)return[0,0,0];
  const pad=touchEl?.querySelector('.pad'),r=pad?.getBoundingClientRect(),d=touchEl?.querySelector('.dpad')?.getBoundingClientRect();
  if(innerWidth>innerHeight)return [r&&r.height>0?Math.max(TOUCH_PAD_W-30,innerWidth-r.left+12):TOUCH_PAD_W-30,0,d&&d.height>0?d.right+8:0];
  const top=Math.min(r&&r.height>0?r.top:innerHeight,d&&d.height>0?d.top:innerHeight);
  return [0,top<innerHeight?innerHeight-top+12:TOUCH_PAD_H,0];
}
function gameFrameColor(g){return game.kind==='arcade'?NEON[ARCADE_GAMES.indexOf(g.id)&3]:game.kind==='crime'||game.kind==='bout'?RED:game.kind==='table'?GREEN:g.id==='serve'||g.id==='cook'?ORANGE:g.id==='tapper'?YEL:CYAN;}
const gameBezel = () => TOUCH ? 1 : 3; // characters of frame down each side (a phone hasn't the width to spare)
function gameFS(g,layout=minigamePresentation(g)) {
  const ratio=cw/FS;
  return clamp(Math.floor(Math.min(TOUCH?40:Math.max(HUD_MIN_FS,DETAIL[settings.detail]),layout.width/((2*g.W+2*gameBezel())*ratio),(innerHeight-layout.bottom-layout.top-layout.foot)/(g.H+4))),5,40);
}
// what the screen says to press: on a phone, the buttons' names
// (on a phone: what the buttons are called. UP is the Mahjong! button only at the mahjong table; lockpicking's HOLD UP
// is the stick held up)
const cookVerb = g => ({ pot: 'Stir', oven: 'Turn', grill: 'Turn' }[g.how] || 'Flip');
function gameText(s, g) {
  if (!TOUCH) return s;
  if (g?.id === 'workshop') return s.replace('HOLD SPACE power','HOLD POWER').replace('UP vent','VENT').replace('DOWN seal','SEAL').replace(/\[UP\]/g,'[VENT]').replace(/\[DOWN\]/g,'[SEAL]');
  if (g && g.id === 'cook') {
    const verb = cookVerb(g).toUpperCase();
    return s.replace('HOLD SPACE heat', 'HOLD HEAT').replace('UP flip / stir', verb).replace('DOWN add', 'ADD')
      .replace(/\[UP\]/g, `[${verb}]`).replace(/\[DOWN\]/g, '[ADD]');
  }
  if (g && g.id === 'mahjong') s = s.replace(/\bUP\b/g, 'MAHJONG');
  if (g && g.id === 'boxing') s = s.replace(/\bDOWN\b/, 'BLOCK').replace(/\bUP\b/, 'HEAD');
  const act = (GAME_GUIDE[g?.id]?.act || 'Go').replace(/ \(hold\)/, '').toUpperCase();
  return s.replace(/UP\/DOWN/g, '\u2191 \u2193').replace(/LEFT\/RIGHT/g, '\u2190 \u2192').replace(/HOLD UP/g, 'HOLD \u2191').replace(/SPACE/g, act);
}
// the screen: a dark room, the cabinet bezel in the game's colour, the game blown up into blocks of characters
function drawGame() {
  const g=game.g,layout=minigamePresentation(g),fs=gameFS(g,layout);
  if (fs !== FS) { FS = fs; resize(); } // (put back when the game's done: see loop)
  const n = rows * cols;
  for (let i = 0; i < n; i++) { CH[i] = ' '; COL[i] = 0; BG[i] = C(GRAY, 0); }
  FOGS.fill(0); FOGB.fill(0);
  const bz=gameBezel(),fx=game.fx||=newGameFx(),calm=calmFx();
  const ac=Math.min(cols-Math.ceil(layout.right/cw),Math.floor(layout.width/cw)),ar=rows-Math.ceil(layout.bottom/FS),top=Math.ceil(layout.top/FS),availableRows=ar-top-Math.ceil(layout.foot/FS);
  const s=clamp(Math.floor(Math.min((availableRows-4)/g.H,(ac-2*bz)/(2*g.W))),1,3),bw=2*s,bh=s;
  const gw=g.W*bw,gh=g.H*bh,x0=clamp(Math.round((layout.left+layout.width/2)/cw-gw/2),bz,Math.max(bz,cols-gw-bz)),y0=top+2+Math.max(0,(availableRows-gh-4)>>1),frame=fx.flash>0?fx.col:gameFrameColor(g),glow=fx.flash>0&&!calm?14:7;
  for (let y = y0 - 2; y <= y0 + gh + 1; y++) for (let x = x0 - bz; x < x0 + gw + bz; x++) { // the bezel
    if (y < 0 || y >= rows || x < 0 || x >= cols) continue;
    const i = y * cols + x, edgeY = y === y0 - 2 || y === y0 + gh + 1, edgeX = x === x0 - bz || x === x0 + gw + bz - 1;
    if (edgeY || edgeX) { set(i,' ',0);BG[i]=C(frame,glow); }
    else if (y < y0 || y >= y0 + gh || x < x0 || x >= x0 + gw) BG[i] = C(frame, 1);
    else BG[i] = C(GRAY, 0);
  }
  g.draw((x, y, ch, col, bg) => { // one game cell: a block of characters
    if (x < 0 || y < 0 || x >= g.W || y >= g.H) return;
    for (let r = 0; r < bh; r++) for (let c = 0; c < bw; c++) {
      const i = (y0 + y * bh + r) * cols + x0 + x * bw + c;
      set(i, ch, col); if (bg !== undefined && bg !== NONE) BG[i] = bg;
    }
  }, (x, y, s_, col, align) => {
       if (g.id === 'cook' || g.id === 'workshop') s_ = gameText(s_, g);
       putText(y0 + y * bh + (bh >> 1), Math.round(x0 + x * bw - (align === 'center' ? s_.length / 2 : 0)), s_, col);
     }, // a label, at normal size
     (c, y, s_, col) => putText(y0 + y * bh + (bh >> 1), x0 + c, s_, col), // one placed by character (a column in a table): c counts characters from the left
     (x, y, w, h, fill, col) => { // lines of characters filling a w x h patch of cells, centred: fill(chars wide, chars high) gives them
       const W_ = w * bw, H_ = h * bh, lines = fill(W_, H_).slice(0, H_), top = y0 + y * bh + ((H_ - lines.length) >> 1);
       lines.forEach((l, r) => { const s_ = l.slice(0, W_); putText(top + r, x0 + x * bw + ((W_ - s_.length) >> 1), s_, col); });
     });
  for (const p of fx.pops) { // +N, drifting up from where you won it
    const s_ = p.s, x = clamp(x0 + p.x * bw - ((s_.length - bw) >> 1), x0, Math.max(x0, x0 + gw - s_.length)), y = Math.max(y0, y0 + p.y * bh - Math.round((0.8 - p.t) * 4));
    putText(y, x, s_, C(YEL, p.t > 0.3 ? 15 : 9));
  }
  placeMinigameFooter((y0+gh+2)*FS+10);
  present(false);
}

// ---- in the arcade: the cabinets (each plays one of ARCADE_GAMES), and the prize counter
const nearCabinet = () => mode === 'room' && room.kind === 'arcade' &&
  room.props.find(s => s.game && Math.abs(px - s.cx) < 0.55 && py > s.cy + 0.3 && py < s.cy + 1.5) || null;
function playCabinet(cab) {
  if (!pay(CREDIT)) return say(`You can't afford a credit (${fmt$(CREDIT)}).`);
  startGame(cab.game, 'arcade');
}
let prizeEl = null;
function openPrizes() {
  prizeEl = prizeEl || panel('prizes');
  const next = nextPrize(), rows_ = PRIZES.map(([id, cost], k) => `<button class="item" data-prize="${id}" ${tickets < cost ? 'disabled' : ''}><span class="k">${k + 1}</span><span data-preview-id="${id}"></span><span>${ITEMS[id].name}</span><span class="lead"></span><span class="v">${cost} tickets${tickets < cost ? `<small>${cost - tickets} to go</small>` : ''}</span></button>`).join('');
  showPanel(prizeEl, `<h1>Prize counter</h1><p class="sub">You have ${tickets} tickets &middot; carrying ${inv.length}/${INV_SIZE}</p>${next ? `<div class="prize-next"><span>Saving for: ${ITEMS[next.id].name}</span><span>${tickets}/${next.cost}</span><i style="width:${Math.min(100, tickets / next.cost * 100).toFixed(1)}%"></i></div>` : ''}${rows_}<p class="hint">1-${PRIZES.length} trade &middot; E / Esc close</p>`);
  populateItemMenuPreviews(prizeEl);
  prizeEl.onclick = e => { const b = e.target.closest('[data-prize]'); if (b) { say(claimPrize(b.dataset.prize)[1], 3); openPrizes(); } };
}
function prizeKey(e) {
  if (!prizeEl || prizeEl.style.display !== 'flex') return false;
  const n = /^Digit([1-9])$/.exec(e.code);
  if (e.code === 'Escape' || e.code === 'KeyE') hidePanel(prizeEl);
  else if (n && PRIZES[n[1] - 1]) { say(claimPrize(PRIZES[n[1] - 1][0])[1], 3); openPrizes(); }
  return true;
}
