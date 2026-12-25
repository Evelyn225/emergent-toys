// ===== your save: money, tickets, what you carry, your storage unit and closet, and what you own (homes, and where
// your cars and boats are), how hungry, thirsty and hurt you are, the city time, and the last spot you stood on the
// street, kept in localStorage every few seconds and when you leave. Not saved: the police (you start each visit clean).
const SAVE_KEY = 'ascii-city-save';
let SAVE_BACKUP_KEY = worldReady ? 'ascii-city-save-backup-v2-coastal-v1' : 'ascii-city-save-backup-v1-coastal-v1';
let citySaveBlocked = false; // protect an unrecognized save or one whose backup could not be written
let citySaveBackupPending = null;
function keepCitySaveBackup(text) {
  try {
    if (localStorage.getItem(SAVE_BACKUP_KEY) == null) localStorage.setItem(SAVE_BACKUP_KEY, text);
    return localStorage.getItem(SAVE_BACKUP_KEY) != null;
  } catch (e) { return false; }
}
let streetSpot = null; // where you last were on foot outdoors (inside a shop or on a train, you come back out where you went in)
function noteStreet() {
  if (mode === 'walk') streetSpot = { x: px, y: py, a };
  else if(mode==='room'&&homeRecord(room)&&room.ret)streetSpot={x:room.ret[0],y:room.ret[1],a:room.ret[2]||0};
  else if ((mode === 'drive' || mode === 'ride') && me) streetSpot = { x: me.x, y: me.y, a: Math.atan2(me.hy, me.hx) }; // (ride: in another player's car, net.js)
}
function saveCityJourney() {
  if(mode==='ferry')return savedFerryJourney();
  if(mode==='sea'&&sea&&(sea.hired||sea.deal==='mine'))return {kind:'boat',id:sea.id};
  if(mode==='air'&&pilot?.owned&&!pilot.wrecked&&!pilot.ditched)return {kind:'aircraft',id:pilot.id};
  return null;
}
function saveGame() {
  if (citySaveBackupPending != null && keepCitySaveBackup(citySaveBackupPending)) {
    citySaveBackupPending = null; citySaveBlocked = false;
  }
  if (citySaveBlocked || startingOver || dream) return false; // (dream: nothing in there's kept, bad-sleep.js)
  noteStreet();
  const items = list => list.map(it => ({ id: it.id, uses: it.uses, ...furnishingItemState(it), ...(it.kg ? { kg: it.kg } : {}), ...(it.q ? { q: it.q } : {}), ...(it.of ? { of: it.of } : {}) })); // (a catch's weight; a dish's quality, and the fish in it)
  const data = { v: CITY_SAVE_VERSION, world: { layout: CITY_LAYOUT_ID }, day: dayNum, tod, tags, paint: paintSave(), money, tickets, fish: fishLog, fishingCompetition:fishCompetition, league: leagueSave(), held, quickSlots: [...quickSlots], iceSkates: !!fx.iceSkating, inv: items(inv), stored: items(stored), closet: items(closet), tattoos: [...tattoos],
    noto: { level: noto.level, day: noto.day, looked: noto.looked, lookDay: noto.lookDay, log: noto.log },
    policy: policySave(), // (policy.js: only once you've had one)
    bernie: bernieSave(), // (lodgings.js: only once you've met her)
    regulars: regularsSave(), fence: fenceSave(), careers: careersSave(), errands: oddSave(), scores: scoresSave(), business: bizSave(), rare: rareSave(), // (regulars.js and what each of them gets you into; how good you are at things: careers.js)
    seized: seized.length ? items(seized) : undefined, // (what the police have of yours: crime.js)
    extraFloor: extraSave(), // (extra-floor.js: only once it's turned up)
    badSleep: badSleepSave(), // (bad-sleep.js: only once you've had one)
    kidney: kidneySave(), // (kidney.js: only while somebody else has it)
    wrong: wrongSave(), // (wrong.js: only once it's woken)
    gifts: giftsSave(), // (island-gifts.js: the beach, and the birds)
    shares, market: { prices: STOCKS.map(s => [s.sym, s.price, s.open, s.hist]), lastMin: MARKET.lastMin },
    courier: { job: courierJob, records: courierRecords },
    races: raceRecords, // (street-races.js: best times, wins, the drag and drift records)
    cameras: camerasSave(), // (store-cameras.js: the ones you've had cut tonight)
    parcels: parcelsSave(), // (packages.js: whose you've had lately)
    speedCams: camFines, // (speed-cameras.js: the fines still in the post)
    stunts: stuntData(), // (stunt-jumps.js: the ones done)
    drugContacts,
    streetScenes: {chalkDay:streetSceneState.chalkDay,wash:streetSceneState.wash,lampWeek:streetSceneState.lampWeek},
    waypoint:mapWaypoint,
    minigames: gameRecords, firstSteps: firstStepsSave(), // (bests and which games you've been shown: minigame-records.js; the opening pointers: first-steps.js)
    journey:saveCityJourney(),
    homes: savedCityHomes(), photos: homePhotos, cars: owned.cars.map(c => ({ model: c.model, x: c.x, y: c.y, hx: c.hx, hy: c.hy, body: c.body, dmg: c.dmg || 0, wrecked: !!c.wrecked, ...c.wounds && !c.wrecked && { wounds: savedWounds(c.wounds) }, ...c.tyres && !c.wrecked && { tyres: savedTyres(c.tyres) } , ...c.tune && { tune: { ...c.tune } }, ...c.look && { look: { ...c.look } }, ...c.impound && { impound: c.impound }})), boats: savedBoats(), at: streetSpot, season: seasonShift, seasonDays: SEASON_DAYS, stolen: museumStolen, hotelStolen: grandHotelStolen, needs: { food: needs.food, drink: needs.drink, health: needs.health, bladder: needs.bladder, fit: needs.fit, trained: needs.trained }, boxRank, planes: savedPlanes() };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
}
function loadGame() {
  hushGameplayAudio();
  cancelTransitAnnouncements();
  let text, prepared;
  citySaveBackupPending = null;
  try {
    text = localStorage.getItem(SAVE_KEY);
    if (text == null) { freshStartPending = true; return; } // a new game: somewhere different each time, once the game's set up (spawn-points.js)
    prepared = prepareCitySave(JSON.parse(text));
    if (prepared && !prepared.upgraded) for (const key of ['ascii-city-save-backup-v3-archipelago-v1','ascii-city-save-backup-v4-archipelago-v2']) {
      if (localStorage.getItem(key) != null) SAVE_BACKUP_KEY = key;
    }
  } catch (e) { citySaveBlocked = true; return; }
  if (!prepared) { citySaveBlocked = true; return; }
  if (prepared.backupKey) SAVE_BACKUP_KEY = prepared.backupKey;
  citySaveBlocked = true;
  // Still load progress if storage is full, but retry the backup before allowing any overwrite.
  if (prepared.upgraded && !keepCitySaveBackup(text)) citySaveBackupPending = text;
  const d = prepared.data;
  const items = (list, into, limit = Infinity) => { into.length = 0; for (const it of list || []) { if (into.length >= limit) break; if (ITEMS[it.id]) into.push({ id: it.id, uses: it.uses, ...furnishingItemState(it), ...(Number.isFinite(it.kg) ? { kg: it.kg } : {}), ...(DISH_EAT[it.q] ? { q: it.q } : {}), ...(ITEMS[it.of] || it.id === 'scarf' && MatchEngine.CLUBS.some(c => c.id === it.of) || it.id === 'programme' && typeof it.of === 'string' && it.of.length < 24 ? { of: it.of } : {}) }); } };
  money = d.money ?? money; tickets = d.tickets || 0; if (d.day !== undefined) dayNum = d.day;
  if (Number.isFinite(d.tod) && d.tod >= 0 && d.tod < 24) tod = d.tod;
  loadStreetScenes(d.streetScenes);
  loadGameRecords(d.minigames); firstStepsLoad(d.firstSteps);
  loadFishingCompetition(d.fishingCompetition);
  leagueLoad(d.league);
  tags.length = 0; for (const t of d.tags || []) tags.push(t); reindexTags();
  paintLoad(d.paint); // (freehand spray paint: spray-paint.js)
  fishLog.caught = d.fish?.caught | 0; fishLog.best = d.fish?.best && ITEMS[d.fish.best.id] && Number.isFinite(d.fish.best.kg) ? { id: d.fish.best.id, kg: d.fish.best.kg } : null; loadFishLog(d.fish);
  items(d.inv, inv, INV_SIZE); items(d.stored, stored); items(d.closet, closet); items(d.seized, seized, INV_SIZE);
  fx.iceSkating = d.iceSkates === true && inv.some(it=>it.id==='iceskates');
  iceShore = null;
  tattoos.length = 0; for (const id of d.tattoos || []) if (ITEMS[id] && ITEMS[id].kind === 'tattoo' && !tattoos.includes(id)) tattoos.push(id);
  if (d.noto) { // how well known you are, and what's in the papers
    noto.level = clamp(+d.noto.level || 0, 0, 100); noto.day = Number.isInteger(d.noto.day) ? d.noto.day : dayNum; noto.lookDay = d.noto.lookDay ?? -9;
    noto.looked = d.noto.looked && typeof d.noto.looked === 'object' ? { ...d.noto.looked } : {};
    noto.log = (Array.isArray(d.noto.log) ? d.noto.log : []).filter(e => e && typeof e.kind === 'string' && Number.isInteger(e.day)).slice(0, 40);
  } else noto.day = dayNum;
  kidneyLoad(d.kidney); wrongLoad(d.wrong); giftsLoad(d.gifts); giftsLaid = false; extraLoad(d.extraFloor); badSleepLoad(d.badSleep);
  policyLoad(d.policy); skaterLookMemo = null; bernieLoad(d.bernie);
  regularsLoad(d.regulars); fenceLoad(d.fence); careersLoad(d.careers); oddLoad(d.errands); scoresLoad(d.scores); bizLoad(d.business); rareLoad(d.rare);
  quickSlots.fill(-1);
  if (Array.isArray(d.quickSlots)) {
    for (let s = 0; s < QUICK_SLOTS; s++) { const k = d.quickSlots[s]; if (Number.isInteger(k) && k >= 0 && k < inv.length && !quickSlots.includes(k)) quickSlots[s] = k; }
  } else for (let s = 0; s < Math.min(QUICK_SLOTS, inv.length); s++) quickSlots[s] = s;
  held = clamp(d.held ?? -1, -1, inv.length - 1);
  for (const sym in d.shares || {}) if (stockBy(sym)) shares[sym] = d.shares[sym];
  if (d.market) { for (const [sym, p, o, h] of d.market.prices || []) { const s = stockBy(sym); if (s) { s.price = p; s.open = o; if (h && h.length) s.hist = h.slice(-48); } } MARKET.lastMin = d.market.lastMin ?? null; }
  homePhotos=restoreHomePhotos(d.photos);
  owned.homes.length = 0; for (const h of d.homes || []) {
    const cell = restoreHomeCell(h.cell, h.placeId);
    if (cell < 0 || ITEMS[h.kind]?.kind !== 'home') continue;
    const { odd, rent, ...rest } = h;
    owned.homes.push({ ...rest, cell, ...(extraOdd(odd).length ? { odd: extraOdd(odd) } : {}),
    decor: (Array.isArray(h.decor) ? h.decor : []).filter(isHomeDecor).slice(0, HOME_SHELF_CAPACITY).map(restoreShelfItem),
    fridge: (Array.isArray(h.fridge) ? h.fridge : []).filter(isFridgeItem).slice(0, STORE_SIZE),
    workshop: restoreWorkshop(h.workshop,h.kind),
    furnishings: restoreHomeFurnishings(h.furnishings,h.kind),
    ...(h.kind === 'home_room' ? { rent: restoreRent(h.rent) } : {}),
    lights: Object.fromEntries(Object.entries(h.lights||{}).filter(([k,v])=>/^fixed[0-9]{1,2}$/.test(k)&&typeof v==='boolean')),
    door: h.kind==='home_island'?[...FERN_HOUSE.door]:Array.isArray(h.door) && h.door.length === 2 && h.door.every(Number.isFinite) ? h.door.map(v => worldCoord(v)) : null,
    ...(h.bathroomDoors!==undefined?{bathroomDoors:Array.isArray(h.bathroomDoors)?h.bathroomDoors.slice(0,8).map(v=>v!==false):[]}:{}),
    pets: (Array.isArray(h.pets) ? h.pets : h.pet ? [h.pet] : []).filter(p => p === 'petcat' || p === 'petdog').filter((p, i, all) => all.indexOf(p) === i) });
  }
  for (const c of d.cars || []) if (CAR_MODELS[c.model]) {
    const o = spawnOwnedCar(c.model, c.x, c.y, c.hx, c.hy, true);
    if (Number.isInteger(c.body)) o.body = c.body; // (resprayed)
    if (c.wrecked) { o.dmg = DMG_FIRE; o.wrecked = true; } else if (c.dmg > 0) o.dmg = clamp(c.dmg, 0, DMG_FIRE - 1); // (a fire's out by the time you're back)
    if (!c.wrecked && c.wounds) o.wounds = loadWounds(c.wounds); // (a bent wheel, a holed radiator, the bits gone: damage.js)
    if (!c.wrecked && c.tyres) o.tyres = loadTyres(c.tyres); // (worn, or flat: vehicle-physics.js)
    const tune = loadTune(c.tune), look = loadLook(c.look); if (tune) o.tune = tune; if (look) o.look = look; // (what the garage fitted: car-tuning.js)
    if (c.impound && typeof c.impound === 'object') o.impound = { fee: clamp(Number(c.impound.fee) || IMPOUND.fee, 0, 5000), side: c.impound.side < 0 ? -1 : 1 }; // (clamped at the pound: impound.js)
  }
  ensureCarKeys();
  loadBoats(d.boats);
  loadPlanes(d.planes);
  loadCourier(d.courier);
  loadRaces(d.races);
  loadSpeedCams(d.speedCams); camerasLoad(d.cameras); parcelsLoad(d.parcels);
  loadStuntJumps(d.stunts);
  loadDrugContacts(d.drugContacts);
  loadMapWaypoint(d.waypoint);
  if (Number.isFinite(d.season)) seasonShift = mod(d.season + Math.floor(dayNum / (d.seasonDays > 0 ? d.seasonDays : 7)) - Math.floor(dayNum / SEASON_DAYS), 4);
  grandHotelStolen = {};
  if (d.hotelStolen === true) grandHotelStolen.hotelmasterpiece = true; // Older saves only had the Duke.
  else if (d.hotelStolen && typeof d.hotelStolen === 'object')
    for (const p of HOTEL_PAINTINGS) if (d.hotelStolen[p.id] === true) grandHotelStolen[p.id] = true;
  if (d.stolen && typeof d.stolen === 'object') museumStolen = { diamond: !!d.stolen.diamond, orrery: !!d.stolen.orrery };
  if (d.needs && isFinite(d.needs.fit)) needs.fit = clamp(d.needs.fit | 0, 0, FIT_MAX); // (before health: it sets the most you can have)
  if (d.needs && isFinite(d.needs.trained)) needs.trained = d.needs.trained;
  if (d.needs) for (const k of ['food', 'drink', 'health', 'bladder']) if (isFinite(d.needs[k])) needs[k] = clamp(d.needs[k], k === 'health' ? 1 : 0, k === 'health' ? maxHealth() : 100);
  if (isFinite(d.boxRank)) boxRank = clamp(d.boxRank | 0, 0, BOXERS.length);
  const at = d.at;
  if (at && isFinite(at.x) && isFinite(at.y) && !map[idx(Math.floor(at.x), Math.floor(at.y))] && (!isWater(at.x, at.y) || oceanIceAt(at.x,at.y))) {
    px = worldCoord(at.x); py = worldCoord(at.y); a = at.a || 0; streetSpot = { x: px, y: py, a };
  }
  if(d.journey?.kind==='ferry')loadFerryJourney(d.journey);
  else if(d.journey?.kind==='boat') {
    const boat=fleet.find(b=>b.id===d.journey.id&&(b.hired||b.deal==='mine'));
    if(boat&&waterClear(boat,boat.x,boat.y,boat.hx,boat.hy))boardBoat(boat);
  } else if(d.journey?.kind==='aircraft') {
    const craft=aircraft.find(c=>c.id===d.journey.id&&c.owned&&!c.wrecked&&!c.ditched);
    if(craft){pilot=craft;mode='air';craft.state='flown';px=craft.x;py=craft.y;airCamYaw=craft.yaw;}
  }
  citySaveBlocked = citySaveBackupPending != null;
}
// Start over: nothing may save again on the way out (the timer, or leaving the page as it reloads, used to write the
// old game straight back, so you kept your money and things), then the save goes and the city starts fresh
function newGame() {
  citySaveBlocked = true; citySaveBackupPending = null; startingOver = true;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* nothing to clear */ }
  location.reload();
}
let startingOver = false, freshStartPending = false;
loadGame();
setInterval(saveGame, 10000);
addEventListener('pagehide', saveGame);
