// ---- actions
function curbOf(c) { // sidewalk spot on the car's right, next to its lane
  const vert = Math.abs(c.hy) > Math.abs(c.hx), dir = Math.sign(vert ? c.hy : c.hx) || 1;
  return vert ? [worldCoord(Math.round((c.x - 1) / 8) * 8 + 1 + 0.88 * dir), c.y] : [c.x, worldCoord(Math.round((c.y - 1) / 8) * 8 + 1 - 0.88 * dir)];
}
// in a taxi: slip the driver a twenty to step on it (faster, and through the red lights)
const TIP = 20;
function tipDriver() {
  if (me.rush) return say('"I\'m going as fast as I can, pal!"');
  if (!me.dest) return say('"Where to first?"');
  if (!pay(TIP)) return say(`You don't have ${fmt$(TIP)} to spare.`);
  me.rush = true;
  say(pick(['"Hold on to something."', '"You got it, boss."', '"Lights? What lights?"']), 3);
}
// the driver of a car you've just taken: out onto the sidewalk beside it, shouting, and anyone riding with them (someone
// from far off stands in for each, dressed as they were in the seat: vehicle-parts.js carSeats)
function ejectDriver(c) {
  const seats = carSeats({ ...c, player: false, remote: false, mine: false, owned: false }) || []; c.emptied = true;
  // A manned cruiser ejects its officer into the real foot-pursuit system.
  // A unit which already deployed its officer must not create another one.
  if(c.kind==='police'){
    if(c.dropped)return;
    const at=cruiserOfficerExit(c);if(!at)return;
    c.dropped=true;
    const officer={x:at[0],y:at[1],car:null,returnCar:null,corner:null,dir:0,goal:null,chase:true,ph:0,extra:true,burst:T+5,seed:seats[0]?.seed}; // (the one you saw at the wheel)
    footCops.push(officer);return officer;
  }
  const [x, y] = curbOf(c), out = [];
  for (const [k, seat] of seats.entries()) {
    const p = people.find(q => !q.follow && !q.hailing && !out.includes(q) && Math.hypot(rel(q.x - px), rel(q.y - py)) > 40);
    if (!p) break;
    Object.assign(p, { x: x - c.hx * k * 0.06, y: y - c.hy * k * 0.06, hidden: false, inside: null, path: [], wait: 0, talk: 3, goal: null,
      seed: seat.seed, shirt: seat.shirt, pants: seat.pants, look: null }); // (who was in that seat)
    snapToCorner(p); out.push(p);
  }
  return out[0];
}
// A stolen cruiser is now a player's vehicle, not a dispatched police unit.
// In particular, ending a chase must not send it home or take it out of cars.
function takePoliceCar(c) {
  if (!c.patrol && !c.pursuit && !c.returning) return;
  if (c.base) c.base.out = false;
  Object.assign(c, { patrol:false, pursuit:false, returning:false, waitingCrew:false,
    merging:null, dest:null, route:null, state:null, home:false, extra:false, base:null });
  for (const p of footCops) {
    if (p.car === c) p.car = null;
    if (p.returnCar === c) { p.returnCar = null; if (!p.chase) backToBeat(p); }
  }
  for (const p of [...roomCops,...roofCops]) if (p.returnCar === c) p.returnCar = null;
}
// where you step out: right beside the car, whichever side (or end) has room; the kerb only if nowhere near does
function exitSpot(c, rolling = false) {
  const lx = c.hy, ly = -c.hx; // (the car's left)
  const cx = c.rider ? c.ex : c.x, cy = c.rider ? c.ey : c.y, sg = Math.sign(c.v) || 1;
  const sides = [[lx, ly], [-lx, -ly], [-c.hx * 1.3 * sg, -c.hy * 1.3 * sg], [c.hx * 1.3 * sg, c.hy * 1.3 * sg]];
  if (rolling) sides.pop(); // (not out in front of it, as it rolls on)
  for (const d of [0.22, 0.32, 0.45]) for (const [ox, oy] of sides) {
    const x = worldCoord(cx + ox * d), y = worldCoord(cy + oy * d);
    if (free(x, y) && !cars.some(o => o !== c && Math.hypot(rel(o.ex - x), rel(o.ey - y)) < 0.2)) return [x, y];
  }
  return curbOf(c);
}
function leaveCar() {
  const c = me;
  endTaxiShift(); if (tow && c === tow.truck) towEnd(); // (tow-job.js)
  const rolling = mode === 'drive' && Math.abs(c.v) > 0.05 && !c.wrecked;
  [px, py] = exitSpot(c, rolling);
  if (mode === 'drive') { // stopped, the car stays just where you left it (traffic goes round it); moving, it rolls on
    // empty, nobody on the brakes, till it stops or hits something (stepLooseCar, traffic.js)
    c.player = false; c.off = 0; c.ex = c.x; c.ey = c.y; c.parked = true;
    c.bailedAt = T; if (rolling) { c.loose = true; c.rolling = true; } else { c.v = 0; c.yawV = 0; }
    a = Math.atan2(rel(py - c.y), rel(px - c.x));
  }
  else if (cabUnmanned(c)) { // nobody up front to pay: you just get out
    say(c.wrecked || c.fireT != null ? 'You scramble out of the cab.' : 'You climb out. No fare to pay.', 3);
    c.rider = c.dest = c.arrived = c.rush = false;
  }
  else { // settle up: all of it if you can, everything you've got if you can't
    const fare = Math.round(taxiFare(c.fare) * 100) / 100;
    if (pay(fare)) say(`Fare: ${fmt$(fare)}. Thanks!`);
    else { const all = money; pay(all); say(`Fare ${fmt$(fare)}. You pay the ${fmt$(all)} you have.`, 4); }
    c.rider = c.dest = c.arrived = c.rush = false; plan(c);
  }
  me = null; mode = 'walk'; look = 0;
}
// a cab with nobody driving it: on fire or burnt out, its driver bailed, or pulled over and cuffed (stopT)
const cabUnmanned = c => !!(c.wrecked || c.fireT != null || c.bail || c.stopT > T);
// taxi destinations: always a point in the middle of a street that exists
const homeDist = (h, c) => Math.hypot(rel(h.cell % N - c.x), rel(Math.floor(h.cell / N) - c.y));
function homeKerb(x, y) { // the middle of the street nearest a building's cell (x, y): one of its block's four sides
  const bx = x >> 3, by = y >> 3, opts = [];
  if (vseg(worldBlock(bx), worldBlock(by))) opts.push([bx * 8 + 1, y + 0.5]);
  if (vseg(worldBlock(bx + 1), worldBlock(by))) opts.push([(bx + 1) * 8 + 1, y + 0.5]);
  if (hseg(worldBlock(bx), worldBlock(by))) opts.push([x + 0.5, by * 8 + 1]);
  if (hseg(worldBlock(bx), worldBlock(by + 1))) opts.push([x + 0.5, (by + 1) * 8 + 1]);
  return opts.reduce((b, p) => Math.hypot(p[0] - x, p[1] - y) < Math.hypot(b[0] - x, b[1] - y) ? p : b).map(v => worldCoord(v));
}
function setDest(n) {
  const c = me, far = p => Math.hypot(rel(p[0] - c.x), rel(p[1] - c.y));
  const nearest = pts => pts.reduce((b, p) => far(p) < far(b) ? p : b);
  // the middle of a street beside block (bx, by): its west street if there is one, else its north street
  const beside = (bx, by) => vseg(bx, by) ? [bx * 8 + 1, by * 8 + 5] : hseg(bx, by) ? [bx * 8 + 5, by * 8 + 1] : null;
  if (n === 1) { c.dest = nearest(parks.map(([bx, by]) => beside(bx, by)).filter(Boolean)); c.destName = 'the park'; }
  else if (n === 4) { // the shore road, south or north, level with you
    const bx = Math.floor(c.x / 8);
    c.dest = nearest([[bx * 8 + 5, SHORE_S * 8 + 1], [bx * 8 + 5, (SHORE_N + 1) * 8 + 1]]); c.destName = 'the waterfront';
  } else if (n === 6 && owned.homes.length) { // home: the street in front of whichever of your places is nearest
    const h = owned.homes.reduce((b, h) => homeDist(h, c) < homeDist(b, c) ? h : b), x = h.cell % N, y = Math.floor(h.cell / N);
    c.dest = homeKerb(x, y); c.destName = `home (${SHOP[h.cell].word})`;
  } else if (n === 5) { // the street in front of the nearest station entrance
    const s = stations.reduce((b, s) => far([s.x, s.y]) < far([b.x, b.y]) ? s : b);
    c.dest = [s.x, s.y - mod(s.y, 8) + 1]; c.destName = `${s.name} station`;
  } else {
    let p; do p = beside(Math.random() * NB | 0, 1 + Math.random() * (SHORE_S - 1) | 0); while (!p || n === 2 && far(p) < 60);
    c.dest = p; c.destName = n === 2 ? 'across town' : 'somewhere';
  }
  plan(c);
}

// ---- the el: stairs up from the sidewalk, a platform per direction, trains you ride standing at the window
let plat = null, ride = null; // plat: {s: station, tr: which side}; ride: {tr, k, off: where you stand along the train}
const nearElStairs = () => {
  if (mode !== 'walk') return null;
  for (const s of EL_STATIONS) for (const tr of [0, 1])
    if (Math.hypot(rel(s.stairs[tr].x - px), rel(s.stairs[tr].y - py)) < 0.4) return { s, tr };
  return null;
};
function elUp({ s, tr }) {
  elStairOn=null;
  body.z=body.vz=body.peak=0;roofH=EL_TOP;
  mode = 'elplat'; plat = { s, tr }; px = s.x; py = EL_PLAT[tr]; a = tr ? 0 : Math.PI; pitch = 0; // facing the way the trains go
  transitSync();
  say(`${s.name} el platform`);
}
function elDown() { // (E on the platform: a shortcut to the foot of the stairs)
  elStairOn=null;
  const stairs=plat.s.stairs[plat.tr];
  mode = 'walk'; px = stairs.x; py = stairs.y; a = Math.atan2(-stairs.s, -stairs.c); plat = null;
  body.z=body.vz=body.peak=0;roofH=0;
  transitSync();
}
// the train standing at your platform, if there is one
const elHere = () => plat && elTrains(T).find(t => t.tr === plat.tr && t.stopped && EL_STATIONS[t.station] === plat.s);
function elBoard() {
  const t = elHere();
  if (!t) return false;
  const car=clamp(Math.round(rel(px-t.x)/EL_CAR_LEN),-1,1);
  ride = { tr: t.tr, k: t.k, off: car*EL_CAR_LEN+.1, car, side:0 };
  mode = 'el';px=worldCoord(t.x+ride.off);py=EL_TRACK[t.tr]; // stand in the aisle, inside the selected carriage
  a=(t.tr?1:-1)*Math.PI/3;pitch=0;
  transitBoarded();
  say(`Next stop: ${EL_STATIONS[t.next].name}`);
  return true;
}
const elRiding = () => ride && elTrain(ride.tr, ride.k, T);
function elGetOff() {
  const t = elRiding();
  if (!t.stopped) return say('Wait for the next stop.');
  const s = EL_STATIONS[t.station];
  mode = 'elplat'; plat = { s, tr: ride.tr }; ride = null; py = EL_PLAT[plat.tr];
  px = clamp(px, s.x0+.09, s.x1-.09);
  body.z=body.vz=body.peak=0;roofH=EL_TOP;
  say(`${s.name}`);
  transitSync();
}
const roomLine = r => { r.line ??= pick(r.word ? LINES : LINES.slice(1)).replace('{}', r.word); }; // (whoever's behind the counter always has something to say)
function enterRoom(kind, extra, spawn) {
  fx.skating = false; body.seat = null; // the board comes up under your arm at the door (and you're on your feet)
  room = makeRoom(kind, extra); mode = 'room'; [px, py, a] = spawn; pitch = 0;
  const residence = homeRecord(room);
  if(net.on&&residence)netHomeEntered(residence);
  if(residence)updateHomeLights();
  homeLookSettle(); // (home-looks.js)
  bizDress(); // (your own people behind your own counter: business-ui.js)
  extraDress(); // (extra-floor-ui.js: whatever's turned up here since)
  if (residence && room.ret) residence.door = room.ret.slice(0, 2);
  roomLine(room);
  if (actx && kind !== 'station' && kind !== 'train' && kind !== 'backrooms' && !dream && !LOBBY_KINDS.has(kind)) sfxDoor(); // the bell over the shop door
  transitSync();
}
// out onto the roof of the building whose lobby `room` is. chased: the police were in there after you
function roofFromLobby(chased = false) {
  const [mx, my] = room.cell, [cx, cy] = buildingMiddle(mx, my);
  roofH = map[idx(cx, cy)]; mode = 'roof'; px = cx + 0.5; py = cy + 0.5; pitch = 0; roofLot = roofCells(cx, cy);
  notePoliceRoofEntry(px, py, room.ret, chased);
  say(`${room.def.upSay ? room.def.upSay + ' ' : ''}Roof, ${Math.round(roofH * 10)}m up.`, room.def.upSay ? 3 : 2);
}
function interact() {
  gridPiecesAgain(); // (whatever it does, the furniture may look different after: render-furniture.js)
  if (mode === 'ride') return netGetOut(); // (in another player's car: net.js)
  if (dream) return dreamUse(); // (bad-sleep-ui.js)
  if (mode === 'room' && room.extra) return extraUse(); // (extra-floor-ui.js: none of it's yours)
  if (houseDoorUse()) return; // (house-door.js)
  if(emergencyUse())return;
  if (scoreUse()) return; // (on one of Marlow's jobs: scores.js)
  if (bernieUse(BERNIE_FACING)) return; // (lodgings-ui.js)
  if (regularUse(BERNIE_FACING)) return; // (regulars-ui.js)
  if(useFocusedInteraction())return;
  if (islandBuildingUse()) return;
  if (streetSceneUse()) return;
  if (bernieUse()) return; // (lodgings-ui.js)
  if (regularUse()) return; // (regulars-ui.js)
  if (startScore()) return; // (scores.js)
  if (mode === 'walk' && elWalkGround(px, py) > EL_TREAD) return; // (up the el stairs: the street's out of reach)
  if(courierUse())return;
  if (towUse()) return; // (a garage's tow truck, and its calls: tow-job.js)
  if (workshopUse()) return;
  if (mode === 'room') {
    if (room.kind === 'stadium' && nearKiosk()) return openShop('PIES & PINTS', KIOSK_STOCK); // (the kiosk inside the gate: stadium-extras.js)
    if (room.kind === 'stadium') { body.seat = null; say('You head for the exit.', 2); return leaveRoom(); } // (out early, whenever you like)
    if(hotelAmenityUse())return;
    if (room.kind === 'train') return;
    if (liftUse() || landingUse()) return;
    if (grandHotelUse()) return;
    if (homeRecord(room)) { // your place: sleep whenever you like, your closet, the telly
      const hs = homeSpot();
      const home = homeRecord(room);
      if (!home) return say('This apartment is not yours.', 2);
      if (hs === 'bed') { sleep = { t: 0, home: true }; return say('You crawl into your own bed.', 3); }
      if (hs === 'closet') return openStorage(closet, 'your closet', 'Your closet', '120 spaces. Shared between your apartments; equipment and batches fit too.', null, HOME_STORE_SIZE);
      if (hs === 'workshop') return openWorkshop();
      if (hs === 'rent') return openRentBook(); // (lodgings-ui.js)
      if (hs === 'terrace') { room.ret = [...FERN_HOUSE.terrace, 0];return leaveRoom(); }
      if(hs==='shelf')return say('Look at a shelf to place an item.',3);
      if (hs === 'stove') { home.fridge ||= []; return openCooking('stove', room.guestHome ? null : home.fridge); }
      if (hs === 'fridge') { home.fridge ||= []; return openStorage(home.fridge, 'the fridge', 'Fridge', 'Food and drinks stay here. Click one to take it out.', isFridgeItem); }
      if (hs === 'pet') {
        home.pets ||= home.pet ? [home.pet] : [];
        if (heldItem() && ['petcat', 'petdog'].includes(heldItem().id) && !home.pets.includes(heldItem().id)) {
          const pet = heldItem().id; takeSlot(held); home.pets.push(pet); saveGame();
          if (actx) sfxUse(pet === 'petcat' ? 'meow' : 'bark');
          return say(pet === 'petcat' ? 'Your cat settles in.' : 'Your dog settles in.', 3);
        }
        if (home.pets.length) {
          if (actx) sfxUse(pick(home.pets) === 'petcat' ? 'meow' : 'bark');
          return say('Your pets are happy to see you.', 2);
        }
        return say('Adopt a pet at the pet shop first.', 2);
      }
      if (hs === 'tv' && netHomeTVToggle()) return;
      if (hs === 'tv') { room.tv = !room.tv; const news = room.tv ? tellyNews() : ''; return say(room.tv ? 'The TV flickers on.' + news : 'You switch the TV off.', news ? 6 : 2); }
    }
    if (room.kind === 'lighthouse' && Math.hypot(px - 4, py - 3.6) < 1.8) { // up the spiral
      enterRoom('lamproom', { word: 'LAMP ROOM', below: { word: room.word, ret: room.ret, line: room.line } }, [1.6, 4.4, -Math.PI / 4]);
      return say('The lamp room.', 3);
    }
    if (room.kind === 'lamproom') return Math.hypot(px - 1.4, py - 4.6) < 1.4 ? enterRoom('lighthouse', room.below, [4, 5.6, -Math.PI / 2]) : say('The hatch down is in the corner.', 2);
    if (room.kind === 'jail' && nearCabbie()) return talkToCabbie();
    if (room.kind === 'jail') {
      if (T >= room.until) return say('The guard unlocks the door. "Stay out of trouble."', 3), leaveRoom();
      if (room.tried) return say(`Locked in. ${Math.ceil(room.until - T)}s to go.`);
      room.tried = true; // one shot at it
      return startCrime('jailbreak', ok => {
        if (ok === 'abort') return say('You lose your nerve. No second chances.', 3);
        const got = game && game.g.hasItems;
        if (!ok) { room.until += 30; return say('"Nice try." 30 more seconds.', 4); }
        room.until = T; leaveRoom();
        if (got && seized.length) { for (const it of seized.splice(0, INV_SIZE - inv.length)) carryItem(it, false); held = inv.length ? 0 : -1; seized.length = 0; return say('You slip out with your things.', 4); }
        say('You slip out unseen.', 4);
      });
    }
    if (room.kind === 'museum' && museumUse()) return;
    if (room.burgled && nearVault()) return crackVault();
    if (room.burgled && nearKeeper()) return emptyTill();
    if (room.kind === 'laundry' && useLaundry()) return;
    if (nearTouchPool()) return say(pick(TOUCH_LINES), 3);
    if (room.kind === 'cathedral' && useCathedral()) return;
    if (atBroker()) return startGame('market', 'market');
    if (nearVip()) { if (!pay(LAPDANCE)) return say(`"Private dances are ${fmt$(LAPDANCE)}, sweetie."`, 3); startGame('lapdance', 'show'); return say('You take a seat behind the curtain.', 3); }
    if (nearStage()) return tipDancer();
    if (nearClubCigs()) return openShop(VENDING.CIGARETTES.title, VENDING.CIGARETTES.stock);
    const cs = casinoSpot(); // a seat at a table, or a slot machine
    if (cs) return startGame(cs, 'casino');
    if (aviaryKeeper()) { if (T - seedT < 12) return say('You\'ve still got seed. Hold still.', 2); if (!pay(1)) return say('"A dollar a cup."'); seedT = T; return say('Birds land all over your arms.', 4); }
    if (useShotengai()) return;
    if (nearElevator()) { // up to the roof, standing in the middle of the building you walked into (not the next one's)
      return room.def.lift ? callLift() : roofFromLobby(); // (a lift, or the stairs: lift-render.js)
    }
    if (canBoard()) {
      const from = room.st;
      const platformTime = room.t0;
      enterRoom('train', { st: from, t0: platformTime, opts: [1, 2, 3, 4, 5].map(k => (from + k) % stations.length), dest: null, track: 0 }, [2, 2.5, 0.25]);
      transitBoarded();
      return;
    }
    const dr = droppedHere(); // something you put down here earlier
    if (dr) return say(pickUpDropped(dr)[1]);
    if (gymAct()) return; // the ring, or the trainer (gym.js)
    if (room.kind === 'arcade') {
      const cab = nearCabinet();
      if (cab) return cab.busy ? say('Somebody\'s on this one.') : playCabinet(cab);
      if (nearKeeper()) return openPrizes();
    }
    if (roomPerson()) return talkInRoom();
    if (room.kind === 'storage' && nearKeeper()) return openStorage(stored, 'your unit', 'Storage unit', 'The same unit at every storage place in town');
    if (room.def.rent && nearKeeper()) return bookRoom();
    if (room.kind === 'hospital' && nearKeeper()) {
      if (needs.health >= maxHealth() - 5) return say(`"${pick(kidneyGone() ? [...NURSE_LINES, 'You know you\'re one short?'] : NURSE_LINES)}"`, 3);
      if (!pay(NURSE_FEE)) return say(`You can't afford treatment (${fmt$(NURSE_FEE)}).`, 3);
      needs.health = maxHealth(); return say('Patched up. Full health, and a lollipop.', 4);
    }
    if (room.street && paintedUse()) return; // (backrooms-street.js)
    if (room.kind === 'backrooms' && nearKeeper()) return backshopUseCounter(); // (backroom-shop-ui.js)
    if (placeUse()) return; // (backrooms-places.js)
    if (nearKeeper() && bizUse()) return; // (business-ui.js)
    if (nearKeeper()) { const stock = stockFor(room.kind, room.word); return stock.length ? openShop(room.word, stock) : room.line && say(`"${room.line}"`); }
    if (nearExit()) return leaveRoom();
    return say('The way out is over by the door.', 2);
  }
  if (mode === 'roof' && droppedHere()) return say(pickUpDropped(droppedHere())[1]);
  if (homeBalconyActive()) {
    if (atHomeBalconyDoor()) { leaveHomeBalcony(); return say('Back through the French doors.',2); }
    return say('Your balcony.',2);
  }
  if (mode === 'roof' && room && room.kind === 'cathedral') { mode = 'room'; [px, py] = CATH_TOWER; a = -Math.PI / 2; roofLot = null; roofH = 0; return say('Down and down and round and round.', 2); }
  if(mode==='roof'&&roofH===EL_TOP&&underEl(py))return say('Trains and stairs are at the stations.',3);
  if (mode === 'roof' && liftRoofUse()) return; // (lift-view.js)
  if (mode === 'roof' && !onRoofLot()) return fireEscape() ? say('Down the fire escape.', 3) : say('No way down here. Jump, or try another roof.', 3);
  if (mode === 'roof' && room.def.lift) return say(`The ${room.def.lift.name} is over there.`, 2);
  if (mode === 'roof') { mode = 'room'; px = room.def.ex; py = 1.7; a = Math.PI / 2; roofLot = null; return; }
  if (mode === 'el') return elGetOff();
  if (mode === 'ferry') return useFerry();
  if (mode === 'boat') return useGardens();
  if (mode === 'sea') return useMarina();
  if (mode === 'fair') return say(fairRide.kind === 'wheel' ? 'Wait until you\'re at the bottom.' : 'Not while it\'s going round.', 2);
  if (mode === 'elplat') return elBoard() || elDown();
  if (mode === 'drive' && towUse()) return; // (hook up or drop off: tow-job.js)
  if (mode === 'drive' && raceSpotNear()) return netRaceUse() || raceJoin() || say(racePromptText(), 3); // (a street race's meet: street-races.js; another player there: net-race.js)
  if (deeUse()) return; // (at Dee's, in a stolen car: fence.js)
  if (mode === 'drive' && sprayPrompt()) return garageCar() ? openGarage() : startRespray(); // pulled up at a garage's door (or told why not)
  if (mode === 'drive') return leaveCar(); // (at any speed: the car rolls on without you)
  if (mode === 'taxi') return leaveCar();
  if (mode === 'air') { if (wreckCam) return; if (pilot.ground && pilot.v < 0.3) leaveAircraft(); else if (pilot.ground) say('Slow down first.', 2); else bailOut(); return; }
  if (netDropUse()) return; // (something another player put down: net.js)
  const dr = droppedHere();
  if (dr) return say(pickUpDropped(dr)[1]);
  const vm = nearMachine(); // before the cars: you're looking right at it
  if (vm) return openShop(VENDING[vm.kind].title, VENDING[vm.kind].stock);
  const iceShop = nearWinterSkateShop();
  if (iceShop) return openShop(iceShop.name, ['iceskates','coffee','tea']);
  if (useFerry() || useGardens() || useMarina()) return;
  const ac = nearAircraft();
  if (ac) return enterAircraft(ac);
  if (takeEmergencyVehicle()) return; // (an ambulance, fire engine or police car: emergency-theft.js)
  if (netCarUse() || netCraftUse()) return; // (another player's car, boat or aircraft, in multiplayer: net.js)
  const c = nearestCar(0.5);
  if (c?.impound) return impoundUse(c); // (clamped outside the police station: impound.js)
  if (c && c.v < 0.6) {
    me = c;
    if (c.body === TAXI) {
      if (cabUnmanned(c)) { me = null; return say(c.wrecked || c.fireT != null ? 'It\'s wrecked.' : 'The cab\'s empty. No driver, no ride.', 3); }
      if (money < 3) { me = null; return say(`"Cash first, pal."`); }
      mode = 'taxi'; c.rider = true; c.hail = false; c.fare = 0; c.dest = null; look = 0;
      a = camYaw = carYaw(c);
    }
    else { // a stolen car: if anyone saw, the police hear about it
      takePoliceCar(c);
      mode = 'drive'; c.player = true; c.v = 0; c.yawV = 0; c.loose = c.rolling = false; a = Math.atan2(c.hy, c.hx); c.travelA = a; look = 0; delete c.alarmT; // (the alarm: off with the key)
      const pump = gasFilling(c); c.pit = null; c.gas = null; // (filling up at a gas station: gas.js)
      if (pump && !c.owned && !c.mine) {
        c.mine = true; ejectDriver(c);
        const w = crime('steal', c.x, c.y);
        say(w === 'cop' ? 'A cop saw that.' : 'You take the car while they\'re at the pump.', 3);
      } else if (c.owned) { c.parked = false; say(`You get into your ${ITEMS[c.model].name}.`, 2); } // yours, bought and paid for
      else if (c.mine) { c.parked = false; } // your own (stolen) car, where you left it
      else {
        c.mine = true; ejectDriver(c);
        const w = crime('steal', c.x, c.y);
        say(c.kind==='police'?'The officer calls it in and comes after you.':w === 'cop' ? 'A cop saw that.' : 'You drag the driver out.', 3);
      }
    }
    px = c.ex; py = c.ey;
    return;
  }
  if (pickUpBall()) return say('You pick up the ball.');
  if (nearWalkedDog()) { const p = nearWalkedDog(); p.talk = 3; return say(pick(['The dog leans into your hand.', 'A wet nose, a wag, a happy little snort.', '"He\'s friendly!" He is. Very.', 'The dog rolls over for a belly rub.']), 3); }
  if (nearAngler()) return say(pick(ANGLER_TIPS), 4);
  const who = nearPerson();
  if (who) return talkTo(who);
  if (nearDog()) { task.dog.follow = true; return say('The dog wags and trots after you.'); }
  const el = nearElStairs();
  if (el && elPass && elPass.st === el.s.stairs[el.tr]) return say('The turnstile\'s open. Up you go.', 2);
  if (el && !pay(SUBWAY_FARE)) return say(`You can't afford the fare (${fmt$(SUBWAY_FARE)}).`);
  if (el) { elPass = { st: el.s.stairs[el.tr] }; if (actx) sfxUse('click'); return say(`Paid ${fmt$(SUBWAY_FARE)}. ${el.s.name}, ${el.tr ? 'south' : 'north'}bound platform.`, 3); }
  const fsp = fairSpot();
  if (fsp) return useFair(fsp);
  const mk = marketSpot();
  if (mk) return useMarket(mk);
  if (nearHut()) return useHut();
  { const gr = nearGrill(); if (gr) return openCooking(gr.on, null, gr); }
  const pot = pottyNear();
  if (pot) return enterPotty(pot), say(pick(['You hold your breath and step in.', 'The smell hits you before the door shuts.', 'It\'s exactly as nice as you\'d think.']), 2.5);
  const ven = nearVendor();
  if (ven) return openShop(ven.type.name, VENDOR_STOCK[ven.type.name], ven);
  const st = nearStation();
  if (st && !pay(SUBWAY_FARE)) return say(`You can't afford the fare (${fmt$(SUBWAY_FARE)}).`);
  if (st) say(`Swipe: -${fmt$(SUBWAY_FARE)}`);
  if (st) return enterRoom('station', { st: stations.indexOf(st), word: st.name, t0: T - 30, ret: [px, py, a] }, [11.5, 7.6, Math.PI / 2]); // at the foot of the stairs, facing the platform
  if (nearLighthouse()) return enterRoom('lighthouse', { word: 'LIGHTHOUSE', ret: [px, py, a], line: 'Mind the stairs.' }, [4, 6.2, -Math.PI / 2]);
  const cd = churchDoor();
  if (cd) return enterCathedral(cd);
  const td = terminalDoor(px, py);
  if (td >= 0) return enterTerminal(td); // (the airport: terminal.js)
  if (towDoorUse()) return; // (at an AUTO REPAIR's door with nothing else to hand, not facing it: tow-job.js)
  if (lookHit && lookHit.d < 0.35 && SHOP[idx(lookHit.mx, lookHit.my)] && SHOP[idx(lookHit.mx, lookHit.my)].kind !== SHOP_SHUT && !seamWall(lookHit)) {
    const sh = SHOP[idx(lookHit.mx, lookHit.my)];
    if (sh.islandCabin) return say('The door is around the front.',2);
    if (sh.stadium) return openStadiumTickets(); // (the Yards ground's turnstiles: stadium.js)
    if (sh.base && sh.base !== 'amb' && sh.base !== 'fire') return say(pick([`${BASE_KINDS[sh.base].title}. Staff only.`, 'Staff only.', 'Nobody here needs you right now. Good.']));
    if (!bizOpen(sh)) return cutCamera() || say(`Closed. Opens at ${sh.hours[0]}:00.`);
    const home = homeAt(sh), guest = netInviteAt(sh); // (a friend's place you've been invited to: net.js)
    if (guest && (!home || mapWaypoint?.id === 'invite:' + guest.from)) return netEnterAsGuest(guest);
    if (home) {
      const kind = homeRoomKind(home.kind), def = ROOM_DEFS[kind];
      enterRoom(kind, { word: 'HOME', ret: [px, py, a], cell: [home.cell % N, Math.floor(home.cell / N)] }, def.entry);
      return say('Home. The workshop cupboard is by the door.', 5);
    }
    if (sh.club && !CLUB_BOUNCER.dead && !CLUB_BOUNCER.hidden && wanted.stars) return say('"Not with the cops on your tail, pal."', 3);
    if (sh.fee && !(sh.club && (CLUB_BOUNCER.dead || CLUB_BOUNCER.hidden)) && !pay(sh.fee)) return say(`Admission's ${fmt$(sh.fee)}. You're short.`);
    if (sh.fee && !(sh.club && (CLUB_BOUNCER.dead || CLUB_BOUNCER.hidden))) say(sh.club ? `${fmt$(sh.fee)} cover. "Look, don't touch."` : `Admission: ${fmt$(sh.fee)}. "${sh.aqua ? 'Enjoy the fishes!' : sh.museum ? 'No flash photography.' : 'Mind the butterflies.'}"`, 3);
    const kind = sh.kind === SHOP_APTS ? lobbyKind(lookHit.mx, lookHit.my) : ROOM_FOR[sh.word] || 'store'; // (an apartment building: the way up suits the building, lobbies.js)
    const r = { ...sh, cell: [lookHit.mx, lookHit.my], district: districtAt(lookHit.mx + 0.5, lookHit.my + 0.5), ret: [px, py, a], line: pick(LINES).replace('{}', sh.word) };
    enterRoom(kind, r, [0, 0, -Math.PI / 2]);
    [px, py] = room.def.spawn || [room.W / 2, room.H - 1.6];
  }
}
// out cold (a bad fall, a shot): you come to in a bed at the nearest hospital, and they've billed you
let wakeT = 0;
function passOut(why) {
  if (dream) return dreamWake(); // (bad-sleep-ui.js: no bill)
  if (spareUse()) return; // (spare-you.js: you get up where you are)
  if(emergencyJob)endEmergencyShift('Shift interrupted');
  if(failCourier()){why+=' Your courier delivery failed.';saveGame();}
  if (failOdd()) why += ' Priya\'s errand didn\'t get there.'; if (failScore()) why += ' The bag\'s gone.'; // (odd-jobs.js, scores.js)
  climbing=null;
  chute = null;
  if (me) outOfCar(); else if (mode === 'sea') { sea.v = 0; sea = null; } else if (pilot) { pilot.state = 'parked'; pilot.throttle = 0; pilot = null; }
  body.seat = null; body.z = body.vz = 0; fx.skating = false; if (game) game = null;
  const s = SERVICES.filter(b => b.kind === 'amb').map(b => [b, Math.hypot(rel(b.x - px), rel(b.y - py))]).reduce((m, b) => b[1] < m[1] ? b : m, [null, Infinity])[0];
  const cover = policyRevive({ name: policyYourName(), shared: netClockShared() }), bill = hospitalised(cover ? 0 : MEDICAL_BILL); // (Continuance, if you've a plan: policy.js)
  policyLookChanged();
  clearWanted(); // (they lost you in the ambulance)
  if (cover?.skip) { dayNum++; tod = 9; for (const p of people) if (!p.follow) settle(p); }
  const home = cover?.plan === 'premium' && wakeAtHome();
  if (!home) enterRoom('hospital', { word: 'HOSPITAL', ret: [...s.door, Math.PI / 2] }, [10.5, 3.3, Math.PI]);
  wakeT = 3; fade = 1;
  say(cover ? `${home || 'Hospital.'} ${why} You're covered.${cover.skip ? ` It's ${weekday()}.` : ''}` : `Hospital. ${why} Bill: ${fmt$(bill)}.`, 8);
}
// (to nothing exactly: while there is any of it left, other players can't hurt you)
function stepWake(dt) { if (wakeT > 0 && !sleep) { wakeT = Math.max(0, wakeT - dt); fade = clamp(wakeT / 2, 0, 1); } }
// the hotel: a night's sleep, from 6pm. Fade out, wake at 7:00 in a room upstairs to a clear morning,
// with everyone outside already where their morning routine puts them
const NURSE_LINES = ['Take a seat, someone will call your name.', 'Fill this in and bring it back up.', 'Are you hurt? No? Then you\'re in luck.',
  'The doctor will see you when she can.', 'Busy night. Busy every night.'];
function bookRoom() {
  const rate = ROOM_RATE(room.word);
  if (!checkInOpen(tod)) return say('"Sorry, check-in begins at 6pm."', 4);
  if (!pay(rate)) return say(`You can't afford a room (${fmt$(rate)}).`, 4);
  say(`"Room ${400 + (Math.random() * 60 | 0)}. Sleep well."`, 3);
  sleep = { t: 0, lobby: { word: room.word, neon: room.neon, ret: room.ret, cell: room.cell, line: room.line } };
}
function stepSleep(dt) {
  if (sleep.workout) return stepWorkout(dt); // (an hour at the gym: gym.js)
  if (sleep.spray) return stepSpray(dt); // (a respray: damage-fx.js)
  if (sleep.fence) return stepFence(dt); // (sold to Dee: fence.js)
  sleep.t += dt;
  fade = sleep.t < 1.5 ? sleep.t / 1.5 : sleep.t < 3 ? 1 : clamp(1 - (sleep.t - 3) / 2, 0, 1);
  if (sleep.t >= 1.5 && !sleep.done && sleep.waking) { sleep.done = true; dreamOver(); } // (out of a bad dream: bad-sleep-ui.js)
  if (sleep.t >= 1.5 && !sleep.done) {
    sleep.done = true;
    const bad = sleep.bad || badSleepRoll(); // (bad-sleep.js)
    clearDrugEffects();
    if(fx.smokeKind==='joint')fx.smoke=0;
    if (!netClockShared()) { // (in multiplayer the clock is everyone's: you sleep, but the night doesn't skip: net.js)
      if (tod > 7) dayNum++; // slept through midnight
      tod = 7; weather = 'clear'; wTimer = 150; rain = 0; fogAmt = 0; wet = Math.min(wet, 0.3);
    }
    for (const p of people) if (!p.follow && !(p.talk > 0)) settle(p);
    if (!sleep.home) {
      const lobby=sleep.lobby,def=lobby.suite?ROOM_DEFS.hotelSuite:lobby.word==='MOTEL'?ROOM_DEFS.motelRoom:ROOM_DEFS.hotelroom;
      enterRoom('hotelroom',{lobby,suite:!!lobby.suite},def.entry);
    } // (at home you wake where you are)
    if (bad) dreamBegin();
  }
  if (sleep.t > 3.2 && !sleep.said) { sleep.said = true; say(netClockShared() ? 'You wake up rested.' : '7:00. Rested, and the sky has cleared.', 4); }
  if (sleep.t > 5) { sleep = null; fade = 0; }
}
function leaveRoom() {
  if (dream) return dreamLeave();
  if (room.kind === 'lift') return liftOut(); // (lift-view.js)
  if (room.extra) { body.seat = null; return leaveExtra(); }
  if (room.kind === 'islandhome') room.ret = [...FERN_HOUSE.door,Math.PI];
  body.seat = null;
  if (hotelAlarm) stepGrandHotel(); // A late exit still triggers the alarm while you're inside.
  if (room.kind === 'grandhotelheist') return enterRoom('grandhotel', room.lobby, [10.7, 2.65, Math.PI / 2]);
  if (room.kind === 'hotelroom' && room.lobby.grandHotel) return enterRoom('grandhotel', room.lobby, [7, 6.5, -Math.PI / 2]);
  if (room.kind === 'hotelroom') { const k = ROOM_FOR[room.lobby.word] || 'hotel'; return enterRoom(k, room.lobby, ROOM_DEFS[k].rentBack || [7.5, 3, Math.PI / 2]); } // back down to the lobby (or the motel office)
  if (room.kind === 'station') { const s = stations[room.st]; px = s.x - 0.22; py = s.y; a = Math.PI; } // up out of the entrance, onto the sidewalk
  else if (room.kind === 'terminal') leaveTerminal(); // (by whichever door: terminal.js)
  else if (room.kind === 'hospital') {
    // Use the front door for visits and recovery, including saved rooms with the old ambulance return point.
    const [rx, ry] = room.ret;
    const hospital = SERVICES.filter(b => b.kind === 'amb').reduce((best, b) =>
      near(...b.door, rx, ry) < near(...best.door, rx, ry) ? b : best);
    [px, py] = hospital.door; a = -Math.PI / 2;
  }
  else { [px, py, a] = room.ret; a += Math.PI; if (room.kind === 'rentroom' && !room.guestHome) bernieGlance(); } // (lodgings-ui.js)
  room = null; mode = 'walk';
  transitSync();
  hotelAlarm = null; // Leaving the building before the deadline cancels its untriggered alarm.
}
function arriveAt(n) { // off the train onto the destination platform; the train pulls out a few seconds later
  enterRoom('station', { st: n, word: stations[n].name, t0: T - 13 }, [23, ST_TRACK - 2.4, -Math.PI / 2]); // back from the edge, facing the stairs
  say(`${stations[n].name}`);
  transitSubwayArrived();
}
function hail() {
  if (mode !== 'walk') return;
  let best = null, bd = 3;
  for (const c of cars) if (c.body === TAXI && !c.rider && !playerCar(c) && !cabUnmanned(c)) { const d = Math.hypot(rel(c.x - px), rel(c.y - py)); if (d < bd) { bd = d; best = c; } }
  if (best) { best.hail = true; say('TAXI!'); } else say('No taxi nearby.');
}
