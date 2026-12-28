// ===== crime on screen and at the keys: the wanted stars, getting busted (a fine, or jail), and the crimes you do on
// purpose: G picks a pocket (on the street, from behind) or shoplifts (in a shop with someone behind the counter),
// L picks the lock of a shop that's shut for the night. The rules are in crime.js, the minigames in minigames.js.

// ---- the stars, top middle: red and blue while they can see you, grey while you're hiding (and how long to go)
// On a phone: smaller, down the left under the text block, clear of the buttons and the map, and shrunk to fit
let wantedBottom = 0; // where it ends (px), so the message line goes under it
function wantedHud() {
  wantedBottom = 0;
  const pend = reports.length && !wanted.stars;
  if (!wanted.stars && !pend) return;
  const stars = [1, 2, 3, 4, 5].map(k => k <= wanted.stars ? '*' : '.').join(' ');
  const line = pend ? "someone's calling the police..." : `WANTED  ${stars}`, phone = TOUCH || cv.width < 700;
  const room_ = phone ? cv.width * (showMap && mode !== 'room' && cv.width < cv.height ? 0.5 : 0.9) : cv.width;
  let s = phone ? clamp(Math.round(cv.height / 48), 11, 18) : Math.max(16, Math.round(cv.height / 34));
  g.font = s + 'px monospace';
  const fit = room_ / ((line.length + 2) * g.measureText('M').width);
  if (fit < 1) { s = Math.max(8, Math.floor(s * fit)); g.font = s + 'px monospace'; }
  const w = g.measureText('M').width, nav = typeof navCompassBottom === 'number' ? navCompassBottom : 0, y = phone ? Math.max(52, hudBottom + 6, nav + 6) : Math.max(44, nav + 6 + s * .15), // (under the waypoint tracker if it's up: map-directory.js)
     x = phone ? w + 6 : cv.width / 2 - line.length * w / 2;
  const flash = fract(T * 3) < 0.5, hue = wanted.seen ? (flash ? RED : BLUE) : flash ? WHITE : GRAY;
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x - w, y - s * 0.15, (line.length + 2) * w, s * 1.3);
  artText([line], x, y, s, (c, r, k) => pend ? C(GRAY, 12) : c === '.' ? C(GRAY, 7) : C(hue, 15)); // flashing: you can't miss it
  wantedBottom = y + s * 1.2;
  if (!pend && !wanted.seen) {
    const left = Math.max(0, ESCAPE_T[wanted.stars] - wanted.hideT), sub = wanted.eyed ? "a cop's looking at you" : `out of sight: losing them in ${Math.ceil(left)}s`, fs = phone ? Math.min(FS, Math.max(9, s - 2)) : FS;
    g.font = fs + 'px monospace';
    const sw = g.measureText(sub).width, sx = phone ? x - w + 6 : cv.width / 2 - sw / 2;
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(sx - 6, y + s + 4, sw + 12, fs + 6);
    g.fillStyle = PAL[C(GRAY, 13)]; g.fillText(sub, sx, y + s + 7);
    wantedBottom = y + s + fs + 12;
  }
  g.font = FS + 'px monospace';
}

// ---- who's looking at you: a small arrow each, in a ring round the middle, pointing the way they are (up is straight
// ahead). Blue, filling from its tail as they work out who you are; red once they have (police-sight.js). In squares, like
// everything else, and still: it only jumps the once, as it turns red
const SIGHT_COLS = ['#4aa8ff', '#ff4436', 'rgba(16,44,84,0.75)', 'rgba(0,0,0,0.75)']; // (looking, sure, what's still to fill, the edge)
function sightArrowAt(u, v) { // along it (-1 tail to 1 tip), and out from its middle: 0 outside, 1 the edge, 2 inside
  const inside = (u, v) => { v = Math.abs(v); return u < 1 && v < (1 - u) * .46 && u > -.95 + (.85 - v) * .55; };
  return inside(u, v) ? 2 : [[.2, 0], [-.2, 0], [0, .2], [0, -.2]].some(([p, q]) => inside(u + p, v + q)) ? 1 : 0;
}
function drawSightArrows() {
  if (!sightArrows.length || !wanted.stars || wanted.busted || game || stadiumTVOn() || telescopeActive()) return;
  const q = Math.max(2, Math.round(Math.min(cv.width, cv.height) / 300)), ring = Math.min(cv.width, cv.height) * .27, cx = cv.width / 2, cy = (rows >> 1) * FS;
  g.save();
  for (const s of sightArrows) {
    const an = s.an - a, ux = Math.sin(an), uy = -Math.cos(an), sure = s.spot >= 1, pop = sure ? Math.max(0, 1 - (T - s.hitT) / .3) : 0;
    const size = q * 7 * (1 + pop * .5), n = Math.ceil(size * 1.3 / q), x0 = Math.round(cx + ux * ring), y0 = Math.round(cy + uy * ring), full = -.75 + s.spot * 1.75;
    g.globalAlpha = clamp(s.a, 0, 1);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const u = (i * ux + j * uy) * q / size, k = sightArrowAt(u, (i * uy - j * ux) * q / size);
      if (k) { g.fillStyle = SIGHT_COLS[k === 1 ? 3 : sure ? 1 : u < full ? 0 : 2]; g.fillRect(x0 + i * q, y0 + j * q, q, q); }
    }
  }
  g.restore();
}

// ---- busted: pay the fine, or go to jail
let bustedEl = null, finePaid = 0;
// They've got you: you stop dead, whatever you were carrying on with. (In multiplayer the world runs on behind this
// screen, so a board would roll on and a jump would carry you.)
function stopForArrest() {
  if (skatingNow()) { skateDismount(); fx.skating = false; }
  body.mx = body.my = 0; body.hop = 1;
  net.sendT = 0; // (and the others hear about it straight away)
}
const canPayFine = () => money >= fineFor(wanted.stars) && !wanted.killed; // (there's no fine for a killing)
const bustedHint = () => `${wanted.killed ? 'There\'s no fine for this. ' : canPayFine() ? '' : "You can't cover the fine. "}1 / 2${ruizVouches() ? ' / 3' : ''} choose`;
// money came in or went while the screen's up (another player's gift: net.js)
function refreshBusted() {
  if (!bustedEl || bustedEl.style.display !== 'flex') return;
  bustedEl.querySelector('[data-fine]').disabled = !canPayFine();
  bustedEl.querySelector('.hint').textContent = bustedHint();
}
function openBusted() {
  wanted.busted=true;
  if(body.seat)standUp();
  if(devOpen())closeDev();
  releaseHeldMouse();
  if (bustedEl && bustedEl.style.display === 'flex') return;
  stopForArrest();
  for (const el of openPanels()) hidePanel(el); // (a shop's menu would still be up, and working, once you're in the cell)
  const deliveryFailed=failCourier();
  tieCaught(mode==='drive'&&!!me&&me.mine&&!me.owned&&!me.errand||wanted.crime===CRIMES.steal.name); // (ties.js: if you've told Ruiz there's nothing in it)
  const errandFailed=failOdd(),bagTaken=failScore(); // (odd-jobs.js, scores.js)
  if(climbing)finishCourierClimb('bottom');
  if(deliveryFailed){say('Delivery failed: you were arrested.',5);saveGame();}
  if (actx) tickSirens(mode === 'room'); // the sirens cut out (they'd hang on one note while this is up)
  bustedEl = bustedEl || panel('busted');
  const f = fineFor(wanted.stars);
  showPanel(bustedEl, `<h1>Busted</h1><p class="sub">${wanted.crime || 'trouble'} &middot; ${'*'.repeat(wanted.stars)}</p>
    ${deliveryFailed?'<p>Your courier delivery failed. The parcel has been confiscated.</p>':''}
    ${errandFailed?'<p>Priya\'s errand didn\'t get there.</p>':''}${bagTaken?'<p>They have the bag. All of it.</p>':''}
    <button class="item" data-fine ${canPayFine() ? '' : 'disabled'}><span class="k">1</span><span>Pay the fine</span><span class="lead"></span><span class="v">${fmt$(f)}</span></button>
    <button class="item" data-jail><span class="k">2</span><span>Go to jail</span><span class="lead"></span><span class="v">${JAIL_T}s, lose what you carry</span></button>
    ${ruizVouches()?'<button class="item" data-ruiz><span class="k">3</span><span>"Ask Officer Ruiz about me"</span><span class="lead"></span><span class="v">'+(tieGone('marlow')?'he owes you':'once a week')+'</span></button>':''}
    <p class="hint">${bustedHint()}</p>`);
  bustedEl.onclick = e => { if (e.target.closest('[data-ruiz]')) return bustedChoice('ruiz'); if (e.target.closest('[data-fine]')) bustedChoice('fine'); else if (e.target.closest('[data-jail]')) bustedChoice('jail'); };
}
function bustedKey(e) { // nothing else while they've got you: not even Esc
  if (!bustedEl || bustedEl.style.display !== 'flex') return false;
  if (!e.repeat && e.code === 'Digit1') bustedChoice('fine');
  if (!e.repeat && e.code === 'Digit2') bustedChoice('jail');
  if (!e.repeat && e.code === 'Digit3' && ruizVouches()) bustedChoice('ruiz'); // (regulars.js)
  return true;
}
function outOfCar(keepCar = false) { // paying a fine leaves the car parked where they stopped you
  if (!me) return;
  const c = me;
  if(emergencyJob)endEmergencyShift('Shift interrupted');
  if (mode === 'drive') {
    c.player = false; c.v = 0;
    if (keepCar) { [px, py] = exitSpot(c); c.parked = true; c.off = 0; c.ex = c.x; c.ey = c.y; }
    else toLane(c);
  }
  else { c.rider = c.dest = c.arrived = c.rush = false; plan(c); }
  me = null; mode = 'walk';
}
function bustedChoice(how) {
  const f = fineFor(wanted.stars);
  const armed = inv.some(it => ITEMS[it.id].kind === 'gun'),stolen=inv.some(stolenGoods);
  if (how === 'ruiz') { if (!ruizVouches()) return; sayRuiz(); hidePanel(bustedEl); endTaxiShift(); outOfCar(true); escortOut(); return say('The officer makes a call. A long pause. "Ruiz says you\'re an idiot, and to let you go."', 6); }
  if (how === 'fine' && !payFine()) return;
  const pound = impoundBusted(how); // (to jail from your own car: it's towed, impound.js)
  hidePanel(bustedEl); endTaxiShift(); outOfCar(how === 'fine');
  const escorted = how === 'fine' && escortOut();
  if (how === 'fine') return say(`Paid the ${fmt$(f)} fine.${escorted ? ' They walk you out.' : ''}${armed ? ' They keep the revolver.' : ''}${stolen?' Stolen goods confiscated.':''}`, 4);
  const [st] = SERVICES.filter(b => b.kind === 'police').map(b => [b, Math.hypot(rel(b.x - px), rel(b.y - py))]).reduce((m, b) => b[1] < m[1] ? b : m, [null, Infinity]);
  goToJail();
  enterRoom('jail', { word: 'JAIL', ret: [st.x + 0.6, st.by * 8 + 1.9, Math.PI / 2], until: T + JAIL_T }, [11, 3.2, Math.PI / 2]); // facing the bars
  const towed = impoundTow(pound);
  say('Locked up. Your things are in evidence.' + towed, towed ? 7 : 5);
}

// caught inside a building (a heist, a robbed shop) and let off with a fine: marched out the front door to the
// street, never left standing in the vault. Not from your own home. True if you were walked out
function escortOut() {
  if (mode !== 'room' || homeRecord(room)) return false;
  const ret = room.ret || room.lobby?.ret; if (!ret) return false;
  hotelAlarm = null; body.seat = null;
  [px, py, a] = ret; a += Math.PI; room = null; mode = 'walk';
  transitSync(); return true;
}
// the cab you paid to step on it gets pulled over, and the officer runs your face too: you're both arrested, and you
// share a cell. He has some things to say about that
function jailWithCabbie() {
  const deliveryFailed=failCourier();climbing=null;
  const c = me, ret = [c.x, c.y];
  hidePanel(bustedEl); endTaxiShift(); outOfCar(); c.v = 0; c.stopT = T + 25;
  const [st] = SERVICES.filter(b => b.kind === 'police').map(b => [b, Math.hypot(rel(b.x - ret[0]), rel(b.y - ret[1]))]).reduce((m, b) => b[1] < m[1] ? b : m, [null, Infinity]);
  goToJail();
  enterRoom('jail', { word: 'JAIL', ret: [st.x + 0.6, st.by * 8 + 1.9, Math.PI / 2], until: T + JAIL_T, cabbie: true }, [11, 3.2, Math.PI / 2]);
  saveGame();
  say('They stop the cab. "Well, well." You and your driver share the ride to the station.'+(deliveryFailed?' Your courier delivery failed.':''), 7);
}
const CABBIE_LINES = ['Twenty bucks to step on it, you said. TWENTY BUCKS.', 'Nineteen years I\'ve driven this city. Clean record. Then you get in.', 'Don\'t talk to me.', 'You were WANTED? And you didn\'t think to mention that?', 'My wife\'s gonna kill me. Then she\'s gonna come for you.',
  'When we get out of here, you\'re walking. Everywhere. Forever.', 'I want you to know the meter was still running.', '...', 'Don\'t sit on my bunk.', 'You owe me a cab. And a lawyer.'];
let cabbieLast = -1;
function talkToCabbie() {
  let k = Math.random() * CABBIE_LINES.length | 0; if (k === cabbieLast) k = (k + 1) % CABBIE_LINES.length; cabbieLast = k;
  return say(`Your cab driver: "${CABBIE_LINES[k]}"`, 4);
}
const nearCabbie = () => { const w = roomPerson(); return w && w.cabbie ? w : null; };

// ---- the crime minigames: they take the screen like the arcade, then hand back success, failure or 'abort'
function startCrime(id, done) { startGame(id, 'crime'); game.onDone = done; }

// pickpocketing: someone on the sidewalk, close, and you're behind them
function pickTarget() {
  let best=null,bd=mode==='room'?1.8:.3;
  const check=(p,x=p.x,y=p.y)=>{
    if(p.hidden||p.follow||p.hailing)return;
    const ex=rel(px-x),ey=rel(py-y),d=Math.hypot(ex,ey);if(d>bd)return;
    const [lx,ly]=p.last||[0,0];
    if(p.dead||lx*ex+ly*ey<0||!(lx||ly)){best=p;bd=d;}
  };
  if(mode==='room') {for(const p of room.props)if(p.fig&&p.dead)check(p);for(const p of roomCops)if(p.dead)check(p);}
  else if(mode==='walk') {
    for(const p of people)check(p);
    for(const b of bodies)if(b.who.dead)check(b.who,b.x,b.y);
  }
  return best;
}
const LIFTS = ['cigarettes', 'candy', 'newspaper', 'apple', 'yoyo', 'chips'];
function pickpocket(p) {
  if(p.dead){
    if(p.spare)return say('They\'re your pockets. You\'ve already got what was in them.',3); // (spare-you.js)
    if(p.looted)return say('Their pockets are empty.',2);
    p.looted=true;const cash=Math.round((2+Math.random()*20)*4)/4;earn(cash);
    return say(`You find ${fmt$(cash)} in their pockets.`,3);
  }
  p.talk = 1e9; // they stand there, none the wiser (yet)
  startCrime('pickpocket', ok => {
    p.talk = 0;
    if (ok === 'abort') return;
    if (ok) {
      if (Math.random() < 0.25 && inv.length < INV_SIZE) { const id = pick(LIFTS); carryItem({ id, uses: ITEMS[id].uses || 0 }, false); return say(`You lift ${aOrSome(ITEMS[id].name)}. They walk on.`, 3); }
      const c = Math.round((2 + Math.random() * 20) * 4) / 4; earn(c); return say(`You lift ${fmt$(c)} from their pocket. They walk on.`, 3);
    }
    p.talk = 3; say(pick(['"HEY! THIEF!"', '"Get your hand out of my pocket!"', '"Somebody call the cops!"']), 3);
    crime('pickpocket', p.x, p.y);
  });
}
// shoplifting: in a shop with its clerk at the counter and something on sale
const canShoplift = () => mode === 'room' && !room.burgled && !bizHere() && room.def.keeper && stealable(stockFor(room.kind, room.word)).length && !room.caught;
function shoplift() {
  startCrime('shoplift', ok => {
    if (ok === 'abort') return;
    if (ok) {
      if (inv.length >= INV_SIZE) return say("Your bag is full.");
      const id = pick(stealable(stockFor(room.kind, room.word))); carryItem({ id, uses: ITEMS[id].uses || 0 });
      return say(`You slip ${aOrSome(ITEMS[id].name)} into your coat.`, 3);
    }
    room.caught = true; say('"HEY! Put that back! I\'m calling the police."', 4);
    crime('shoplift');
  });
}
// lockpicking: a shop that's shut, at night (not an apartment door, a vacant unit or a police station)
const nightTime = () => tod >= 21 || tod < 5;
function lockTarget() {
  if (mode !== 'walk' || !lookHit || lookHit.d > 0.35) return null;
  const sh = SHOP[idx(lookHit.mx, lookHit.my)];
  return sh && !sh.base && sh.kind !== SHOP_APTS && sh.kind !== SHOP_SHUT && !bizOpen(sh) ? sh : null;
}
function pickLock(sh) {
  if (!nightTime()) return say('Not in broad daylight.');
  if ((jammed.get(sh) || 0) > T) return say("The lock's jammed. Give it a few hours.");
  const cell = [lookHit.mx, lookHit.my], ret = [px, py, a];
  startCrime('lockpick', ok => {
    if (ok === 'abort') return;
    if (!ok) { jammed.set(sh, T + 120); return say('The pick snaps in the lock. It\'s jammed now.', 3); }
    const camera = shopCameraOn(sh); breakInSeen(camera); // (store-cameras.js)
    const kind = sh.kind === SHOP_APTS ? lobbyKind(cell[0], cell[1]) : ROOM_FOR[sh.word] || 'store';
    enterRoom(kind, { ...sh, cell, district: districtAt(cell[0] + 0.5, cell[1] + 0.5), ret, line: '', burgled: true, camera, light: 0.28, loot: 0 }, [0, 0, -Math.PI / 2]);
    px = room.W / 2; py = room.H - 1.6;
    room.props = room.props.filter(p => !p.fig || p.guard !== undefined || p.still && !p.cutout); // nobody here (but the night guards, and the mannequins and the shop cat; the cardboard film star's put away for the night: in the dark he'd pass for a person)
    const silent = Math.random() < 0.35;
    if (silent && camera) reports.push({ t: T + 12, x: ret[0], y: ret[1], kind: 'burglary' }); else if (silent) ringStore(room, 12 + CALL_RESPONSE.burglary, 'burglary');
    say((silent ? 'The lock gives. A light starts blinking on the alarm.' : 'The lock gives. Inside, it\'s dark and quiet.') + (camera ? ' There\'s a camera on you.' : ' No camera on you: be gone before anybody comes and nobody will know.'), 5);
  });
}
// in a shop you've broken into: E at the counter empties the till (a night's takings: a lot), G takes something off the
// shelves. Touch the money and the alarm goes: the police are on their way at once (a bank: all of them). In a bank
// there's the vault too, on the right-hand wall: crack it (the lockpick game) for a fortune
const nearVault = () => mode === 'room' && room.burgled && (room.kind === 'bank' && px > room.W - 2.4 && Math.abs(py - room.H / 2) < 1.4
  || room.kind === 'casino' && Math.hypot(px - 11, py - 3.2) < 1.6); // (the casino's: the cashier's cage, full of the night's takings)
function raiseAlarm(bank) {
  if (room.alarm) return;
  room.alarm = true;
  if (room.camera === false && !wanted.stars) ringStore(room, CALL_RESPONSE[bank ? 'bankjob' : 'alarm'], bank ? 'bankjob' : 'alarm'); // (all they know is that the alarm's going: store-cameras.js)
  else addWanted(bank ? 'bankjob' : 'alarm', room.ret[0], room.ret[1], false); // (called in, not seen: a car heads for the door you came in by, and they're in after you when it gets there)
  if (actx) { const at = actx.currentTime; for (let k = 0; k < 24; k++) tone(at + k * 0.11, k & 1 ? 1800 : 2400, 0.09, 0.05, 'square'); } // the bell
}
function emptyTill() {
  if (room.tillTaken) return say('The till\'s empty.');
  room.tillTaken = true;
  const bank = room.kind === 'bank', c = Math.round((bank ? 300 + Math.random() * 300 : 120 + Math.random() * 200) * 4) / 4;
  earn(c); raiseAlarm(bank);
  return say(`You take ${fmt$(c)} from the till. Alarm! Get out!`, 4);
}
function crackVault() {
  if (room.vaultTaken) return say('The vault\'s empty. You took it all.');
  startCrime('lockpick', ok => {
    if (ok === 'abort') return;
    raiseAlarm(true);
    if (!ok) return say('You blew it. Alarm! RUN.', 4);
    room.vaultTaken = true;
    const casino = room.kind === 'casino', c = Math.round(((casino ? 1500 : 1000) + Math.random() * (casino ? 2500 : 1500)) / 10) * 10; earn(c);
    if (casino) return say(`You take ${fmt$(c)} from the safe. Alarm! Get out!`, 5);
    say(`You take ${fmt$(c)} from the vault. Alarm! Get out!`, 5);
  });
}
function grabStock() {
  const stock = stealable(stockFor(room.kind, room.word));
  if (!stock.length) return say('Nothing worth taking.');
  if (room.loot >= 4) return say("You've cleaned the place out.");
  if (inv.length >= INV_SIZE) return say('Your bag is full.');
  const id = pick(stock); carryItem({ id, uses: ITEMS[id].uses || 0 }); room.loot++;
  say(`You take ${aOrSome(ITEMS[id].name)}.`, 2);
}
// G and L
function crimeKey(code) {
  if (code === 'KeyG') {
    if (takeParcel()) return; // (packages.js)
    if (mode === 'room' && room.kind === 'grandhotelheist') {
      const painting = hotelHeistPaintingNear();
      return painting ? stealHotelPainting(painting) : say('The paintings are on the far wall.');
    }
    if (scoreIn()) return;
    if (mode === 'room' && room.burgled) return grabStock();
    const corpse=pickTarget();if(corpse?.dead)return pickpocket(corpse);
    if (canShoplift()) return shoplift();
    const np = netPickTarget(); if (np) return netPickpocket(np); // (another player's pocket: net.js)
    const p = pickTarget();
    if (p) return pickpocket(p);
  }
  if (code === 'KeyL') { if (stealBoat()) return; const sh = lockTarget(); if (sh) return pickLock(sh); }
}
// what G / L would do here, for the prompt line
function crimePrompt() {
  if (scoreIn()) return scorePrompt(); // (scores.js)
  if (mode === 'room' && room.kind === 'grandhotelheist') return grandHotelPrompt();
  if (mode === 'room' && room.burgled && room.kind === 'museum') return museumPrompt() + (nearExit() ? '   E: leave' : '');
  if (mode === 'room' && room.burgled) return (room.alarm || storeCallFor(room) ? (policeDueIn() > 0 ? `ALARM! Police in ${Math.ceil(policeDueIn())}s   ` : 'ALARM! Get out!   ') : '') + 'G: take something' + (nearVault() ? '   E: crack the vault' : nearKeeper() ? '   E: the till' : nearExit() ? '   E: leave' : ''); // (E only does something at the counter, the vault or the door)
  const vm = nearMachine(), use = vm ? `E: ${VENDING[vm.kind].title.toLowerCase()}   ` : ''; // (a machine right here still works: say so)
  const np=netPickTarget();if(np)return use+`G: pick ${np.name}'s pocket`; // (another player: net.js)
  const target=pickTarget();if(target)return use+(target.dead?'G: search pockets':'G: pick their pocket');
  const sh = lockTarget();
  if (!sh || !nightTime()) return '';
  return use + ((jammed.get(sh) || 0) > T ? "The lock's jammed." : `${sh.word} (${cameraNote(sh)}): closed   L: pick the lock${!vm && cameraTarget() ? `   E: ${fmt$(cameraPrice(sh))} to have the camera cut` : ''}`);
}
