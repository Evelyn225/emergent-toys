// ===== dev tools: F2 (or Dev tools in the pause menu). Teleport anywhere, spawn things, set your money, the day, the
// time and the weather, without remembering any names: a search box over tabs of buttons. Everything takes effect
// at once and the menu stays open, so you can do several things before closing it (Esc, F2 or the close button).
let devEl = null, devTab = 'places', devFilter = '';
const DEV_CSS = `
  #dev .panel { width: min(680px, calc(100vw - 24px)); padding: 20px 22px; }
  #dev .tabs { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 6px 0 10px; }
  #dev .tab { color: rgba(255,255,255,0.4); } #dev .tab.on { color: #fff; } #dev .tab.on::before { content: '['; } #dev .tab.on::after { content: ']'; }
  #dev input.search { width: 100%; box-sizing: border-box; font: inherit; color: #fff; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.18);
    padding: 6px 10px; margin: 0 0 10px; outline: none; }
  #dev input.search:focus { border-color: rgba(255,255,255,0.5); }
  #dev .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 2px 12px; }
  #dev .grid .item { padding-left: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #dev .note { color: rgba(255,255,255,0.35); margin: 2px 0 6px; }
  #dev .grp { grid-column: 1 / -1; color: rgba(255,255,255,0.3); margin-top: 8px; }
  #dev .bar { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 4px 0 8px; padding-left: 14px; }
  #dev .bar .item { width: auto; padding-left: 0; }
  #dev .bar .item::before { left: -12px; }
  #dev .bar input { width: 9em; font: inherit; color: #fff; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.18); padding: 2px 6px; }`;
const devOpen = () => !!devEl && devEl.style.display === 'flex';

function toggleFreecam() {
  cancelTransitAnnouncements();
  if (freecam) { leaveFreecam(); return; }
  let x = px, y = py, yaw = a;
  if (mode === 'sea') [x, y, yaw] = seaCam(0, chaseOn);
  else if (chaseOn && me) [x, y, yaw] = chaseCam(0);
  let z = mode === 'room' ? 1.7 : 0.17;
  if (Number.isFinite(eye)) z = eye;
  freecam = { x, y, yaw, pitch, z };
}

// Resume at the inspected location. A camera inside solid geometry goes to the nearest
// usable floor/roof, rather than stranding the player in a wall.
function leaveFreecam() {
  const cam = freecam, indoors = mode === 'room';
  if (!cam) return;
  if (indoors) freecam = null; else devFree();
  px = indoors ? cam.x : worldCoord(cam.x); py = indoors ? cam.y : worldCoord(cam.y);
  a = cam.yaw; pitch = cam.pitch; chaseOn = false;
  Object.assign(body, { z: 0, vz: 0, mx: 0, my: 0, peak: 0, hop: 1, crouch: 0, seat: null, trick: null, buf: -9, landedAt: -9, swirl: 0 });
  if (indoors) {
    if (!free(px, py)) {
      let best = Infinity, at = room.def.entry;
      for (let y=.5; y<room.H; y+=.25) for (let x=.5; x<room.W; x+=.25) {
        const d = Math.hypot(x-cam.x,y-cam.y);
        if (d<best && free(x,y)) { best=d; at=[x,y]; }
      }
      [px,py]=at;
    }
    body.z = clamp(cam.z - 1.7 - stairRise(px,py), 0, Math.max(0,(room.def.height||3)-1.8));
  } else if(ferryFromFreecam(cam)) {
    body.z=0;
  } else {
    const h=roofHeightAt(px,py), ground=walkGround(px,py);
    if (h>ground) { mode='roof'; roofH=h; roofLot=new Set(); }
    body.z=Math.max(0,(cam.z-.17-(mode==='roof'?roofH:ground))*10);
    if (!free(px,py)) {
      const x=px,y=py; let found=false;
      for (let r=.1;r<=4&&!found;r+=.1) for(let k=0;k<32;k++) {
        const nx=worldCoord(x+Math.cos(k*Math.PI/16)*r),ny=worldCoord(y+Math.sin(k*Math.PI/16)*r);
        if(free(nx,ny)) {px=nx;py=ny;found=true;break;}
      }
    }
  }
  // The first physics frame must compare against the new terrain, not the
  // ground left behind when freecam started.
  body.ground=mode==='walk'?walkGround(px,py):0;body.groundMode=mode;
  body.lastA=a;body.lx=px;body.ly=py;
}

function stepFreecam(dt) {
  const cam = freecam;
  cam.yaw += ((K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0)) * 2 * dt;
  cam.pitch = clamp(cam.pitch + ((K.KeyR ? 1 : 0) - (K.KeyF ? 1 : 0)) * dt, -1.2, 1.6);
  const forward = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0);
  const side = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0);
  const up = (K.KeyE || K.Space ? 1 : 0) - (K.KeyQ || K.KeyC ? 1 : 0);
  // Pitch is a screen-horizon offset in this renderer, rather than an angle.
  const projection = cols * cw / (2 * Math.tan(FOV / 2) * FS);
  const slope = cam.pitch * rows / projection, horizontal = 1 / Math.hypot(1, slope);
  const cx = Math.cos(cam.yaw), cy = Math.sin(cam.yaw);
  const vx = cx * forward * horizontal - cy * side;
  const vy = cy * forward * horizontal + cx * side;
  const vz = slope * horizontal * forward + up;
  const length = Math.max(1, Math.hypot(vx, vy, vz));
  const speed = (K.ShiftLeft || K.ShiftRight ? 120 : 24) * (mode === 'room' ? 1 : 0.1) * dt / length;
  cam.x += vx * speed; cam.y += vy * speed; cam.z += vz * speed;
  if (mode !== 'room') { cam.x = worldCoord(cam.x); cam.y = worldCoord(cam.y); }
}

function renderFreecam() {
  const saved = [px, py, a, pitch, chaseOn, eye, dx, dy, hor, lookHit];
  try {
    px = freecam.x; py = freecam.y; a = freecam.yaw; pitch = freecam.pitch; chaseOn = true;
    render(0);
  } finally { [px, py, a, pitch, chaseOn, eye, dx, dy, hor, lookHit] = saved; }
}

function freecamHud() {
  const scale = mode === 'room' ? 1 : 10;
  const height = (freecam.z * scale).toFixed(1);
  g.save(); g.font = FS + 'px monospace'; g.fillStyle = 'rgba(0,0,0,0.8)';
  g.fillRect(0, 0, cv.width, FS * 3 + 16);
  g.fillStyle = '#fff';
  g.fillText(`FREECAM  ${height}m high  ·  world frozen`, 10, 6);
  g.fillText('WASD move · E/Q up/down · Shift faster · mouse/arrows look', 10, FS + 8);
  g.fillText('F2: toggle off in Camera · Esc: pause', 10, FS * 2 + 10);
  g.restore();
}

// put you on your feet, out of whatever you're in (a car, a room, a ride, a boat, the el), ready to be moved
function devFree() {
  if (dream) { dreamOver(); sleep = null; fade = 0; }
  climbing=null;
  freecam = null;
  if (game) game = null;
  if (me) leaveCar();
  if (mode === 'room') { room = null; }
  if (mode === 'fair' && fairRide) { fairRide = null; fairEye = 0.17; }
  if (mode === 'sea' && sea) { sea.v = 0; if (sea.hired) { sea.hired = false; const s = SLOTS[sea.slot]; Object.assign(sea, { x: s.x, y: s.y, hx: s.hx, hy: s.hy }); } sea = null; }
  if (mode === 'el') ride = null;
  if(mode==='ferry')ferryRide=null;
  plat = null; body.seat = null; mode = 'walk'; pitch = 0; look = 0;
}
const devAt = (x, y, ang) => { devFree(); px = worldCoord(x); py = worldCoord(y); a = ang; devStandBack(); };
// After a jump on foot: if a wall is right in your face, back away from it (keeping your heading) until it's a
// shopfront's width off, or until something behind you stops you, so you land looking at the place, not into it.
function devStandBack(want = .6) {
  if (mode !== 'walk' || room) return;
  const c = Math.cos(a), s = Math.sin(a), ahead = () => { let d = 0; for (; d < want; d += .02) if (map[idx(Math.floor(px + c * d), Math.floor(py + s * d))] > 0) break; return d; };
  for (let k = 0; k < 30 && ahead() < want; k++) {
    const x = worldCoord(px - c * .02), y = worldCoord(py - s * .02);
    if (!free(x, y) || map[idx(Math.floor(x), Math.floor(y))] > 0) break;
    px = x; py = y;
  }
  if (free(px, py) && (ahead() >= .5 || !parkedCarAt(worldCoord(px - c * .02), worldCoord(py - s * .02), .04))) return;
  const ox = px, oy = py; // a car's on the spot, or stopped you backing off (they're solid to you on foot): the nearest clear place to the side of it
  for (let r = .05; r <= 1.6; r += .05) for (const back of [0, .2, .4]) for (const side of [1, -1]) {
    px = worldCoord(ox - s * r * side - c * back); py = worldCoord(oy + c * r * side - s * back);
    if (free(px, py) && ahead() >= .5 && !map[idx(Math.floor(px), Math.floor(py))]) return;
  }
  px = ox; py = oy;
}
// a street spot in a district: on the street beside the plain block nearest the district's middle (any block of it, if
// it has no plain ones, as on the waterfront), so each district lands somewhere of its own
function districtSpot(d) {
  const blocks = [];
  for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) if (districtName(bx, by) === d && hseg(bx, by)) blocks.push([bx, by]);
  if (!blocks.length) return null;
  const cx = blocks.reduce((t, b) => t + b[0], 0) / blocks.length, cy = blocks.reduce((t, b) => t + b[1], 0) / blocks.length;
  const plain = blocks.filter(([bx, by]) => !blockKind(bx, by)), pool = plain.length ? plain : blocks;
  const [bx, by] = pool.reduce((best, b) => Math.hypot(b[0] - cx, b[1] - cy) < Math.hypot(best[0] - cx, best[1] - cy) ? b : best);
  return [bx * 8 + 4, by * 8 + 1.6, -Math.PI / 2];
}
// every place you can jump to: [group, label, go]
function devPlaces() {
  const out = [];
  const land = [['Casino', () => { gotoShop('CASINO'); devStandBack(); }], ['Stock Exchange', () => { gotoShop('EXCHANGE'); devStandBack(); }], ['The Velvet Rope', () => { gotoShop('VELVET'); devStandBack(); }],
    ['Marina', () => devAt(MARINA.x, MARINA.y0 + 0.6, Math.PI / 2)], ['Sunset Pier', () => devAt(FAIR.cx, FAIR.y0 - 0.5, Math.PI / 2)], ['Bait & tackle hut', () => devAt(FISH_HUT.x + FISH_HUT.hatch, FISH_HUT.y - FISH_HUT.hw - 0.2, Math.PI / 2)],
    ['Airport', () => devAt(TERMINAL.x + TERMINAL_DOORS.find(d=>d.land).u, TERMINAL.y - TERMINAL.hw - .3, Math.PI / 2)],
    ['Ferris wheel', () => devAt(WHEEL_BOARD.x, WHEEL_BOARD.y - 0.3, Math.PI / 2)], ['Carousel', () => devAt(CAROUSEL.x - CAROUSEL.r - 0.3, CAROUSEL.y, 0)],
    ['Lighthouse Island', () => devAt(LIGHTHOUSE.x, LIGHTHOUSE.y - 1, Math.PI / 2)], ['The Lighthouse Walk', () => devAt(FOOTBRIDGE.x, FOOTBRIDGE.y0 + 0.5, Math.PI / 2)],
    ['Botanical Gardens', () => { const [gx, gy] = GARDEN_GATES[0]; devAt(GARDEN.x0 + gx, GARDEN.y0 + gy - 0.6, Math.PI / 2); }],
    ['Grand Hotel', () => devAt(GRAND_HOTEL.doorU, GRAND_HOTEL.by * 8 + 8.4, -Math.PI / 2)],
    ['Aquarium', () => devAt(AQUARIUM.doorU, AQUARIUM.by * 8 + 8.4, -Math.PI / 2)], ['Museum', () => devAt(MUSEUM.bx * 8 + 5, MUSEUM.by * 8 + 1.6, Math.PI / 2)], ['Night market (Chinatown)', () => { const s = STALLS[1]; devAt(s.at[0], s.at[1] - 0.4, Math.PI / 2); }], ['Out on the bay (in a boat)', () => { devFree(); const b = fleet.find(o => o.deal === 'mine') || fleet[0]; boardBoat(b); }]];
  land.push([COURIER_COMPANY,()=>devAt(...COURIER_DEPOT.door,0)]);
  land.push(['Stadium (the gates)', () => { const b = stadiumBounds(); devAt((b.x0 + b.x1) / 2, b.y1 + .6, -Math.PI / 2); }], ['Stadium (inside, in the main stand)', () => { devFree(); enterStadium('main'); }]);
  if (SKATEPARK) land.push(['Skatepark', () => { const S = SKATEPARK, x = S.bx * 8 + (S.x0 + S.x1) / 2; devAt(x, S.by * 8 + S.y0 + 0.15, Math.PI / 2); }]); // (at the park's edge, looking across it)
  if (BACKROOMS_SEAM) land.push(['Backrooms entrance', () => devAt(BACKROOMS_SEAM.x - 0.4, BACKROOMS_SEAM.y, 0)]); // (in the lane, facing the seam: walk forward to go through)
  if (BACKROOMS_SEAM) land.push(['Backrooms shop (9 to 5, Mon to Fri)', () => { devAt(BACKROOMS_SEAM.x - 0.4, BACKROOMS_SEAM.y, 0); enterBackrooms(); [px, py] = BACKSHOP.from; a = Math.PI / 2; }]);
  if(FERRY_STOPS.length) {
    land.push(['Island ferry terminal',()=>devAt(...FERRY_STOPS[0].land,Math.PI/2)]);
    land.push(['Island ferry (aboard)',()=>{
      devFree();const ship=ferryShip(0);
      ferryRide={id:0,u:-1.12,v:0,seat:null,yaw:ship.yaw};mode='ferry';
      body.z=body.vz=body.crouch=0;a=ship.yaw;ferrySync();
    }]);
  }
  for (const [l, go] of land) out.push(['Landmarks', l, go]);
  if(worldReady)for(const island of WILD_ISLANDS)out.push(['Islands',island.name,()=>devAt(...island.landing,0)]);
  const LM = { cathedral: 'Cathedral', clock: 'Clock tower', screens: 'The big screens', radio: 'Radio tower' };
  const nearestLm = {}; // (there are several of each: the nearest one)
  for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) {
    const lm = landmarkOf.get(bi(bx, by)); if (!lm) continue;
    const d = Math.hypot(rel(bx * 8 + 5 - px), rel(by * 8 + 5 - py));
    if (!nearestLm[lm] || d < nearestLm[lm][0]) nearestLm[lm] = [d, bx, by];
  }
  for (const lm in nearestLm) { const [, bx, by] = nearestLm[lm]; out.push(['Landmarks', LM[lm] || lm, () => devAt(bx * 8 + 5, (by + 1) * 8 + 0.6, -Math.PI / 2)]); }
  for (const [kind, label] of [['police', 'Police station'], ['fire', 'Fire station'], ['amb', 'Hospital']]) { // (one of each: the nearest)
    const s = SERVICES.filter(b => b.kind === kind).sort((p, q) => Math.hypot(rel(p.x - px), rel(p.y - py)) - Math.hypot(rel(q.x - px), rel(q.y - py)))[0];
    if (s) out.push(['Landmarks', label, () => devAt(s.x, s.y + 0.15, -Math.PI / 2)]);
  }
  const upstairs = doors.filter(d => d.sh && (d.sh.word === 'HOTEL' || d.sh.kind === SHOP_APTS && !homeAt(d.sh))).map(d => [near(px, py, d.x, d.y), d]).sort((p, q) => p[0] - q[0]);
  for (const kind in LIFT_KINDS) { // (the lobby of the nearest building with each kind of lift, at its doors)
    const cellOf = d => [Math.floor(worldCoord(d.x + Math.sign(d.nx) * 0.5)), Math.floor(worldCoord(d.y + Math.sign(d.ny) * 0.5))];
    const hit = upstairs.find(([, d]) => { const c = cellOf(d); return SHOP[idx(...c)] === d.sh && (d.sh.word === 'HOTEL' ? 'hotel' : lobbyKind(...c)) === kind; });
    if (!hit) continue;
    const d = hit[1], cell = cellOf(d);
    out.push(['Lifts', { apts: 'Apartments', hotel: 'Hotel', tower: 'Tower', freightlobby: 'Freight lift', bellelobby: 'Belle Époque lift' }[kind], () => {
      devFree(); enterRoom(kind, { ...d.sh, cell, district: districtAt(cell[0] + 0.5, cell[1] + 0.5), ret: [d.x, d.y, Math.atan2(rel(cell[1] + 0.5 - d.y), rel(cell[0] + 0.5 - d.x))] }, [ROOM_DEFS[kind].ex, 3.2, -Math.PI / 2]); }]);
    const into = out.at(-1);
    out.push(['Lifts', into[1] + ', a landing', () => { into[2](); const c = lobbyLift(); c.pos = c.dest = Math.max(1, c.n >> 1); c.open = 1; c.st = 'open'; enterLanding(room, c); }]);
  }
  for (const d in DISTRICT_TITLE) { const sp = districtSpot(d); if (sp) out.push(['Districts', DISTRICT_TITLE[d].replace(/^the /, 'The '), () => devAt(...sp)]); }
  stations.forEach(s => out.push(['Subway stations', s.name, () => devAt(s.x - 0.25, s.y, 0)]));
  EL_STATIONS.forEach(s => out.push(['El stations', s.name, () => devAt(s.x, EL_Y + 0.12, Math.PI / 2)]));
  owned.homes.forEach((h, k) => out.push(['Your homes', `${ITEMS[h.kind].name} ${k + 1}`, () => { const [x, y] = homeKerb(h.cell % N, Math.floor(h.cell / N)); devAt(x, y, 0); }]));
  const words = new Map(); // every kind of shop, by its sign: you land outside the nearest one
  for (let k = 0; k < N * N; k++) { const sh = SHOP[k]; if (sh && sh.word && sh.kind !== SHOP_APTS && sh.kind !== SHOP_SHUT) words.set(sh.word, (words.get(sh.word) || new Set()).add(sh)); }
  for (const [w, set] of [...words].sort((p, q) => p[0] < q[0] ? -1 : 1)) out.push(['Shops (nearest)', `${w} (${set.size})`, () => { devFree(); gotoShop(w); devStandBack(); }]);
  return out;
}
function devItems() {
  const out = [], KIND = { food: 'Food & meals', drink: 'Drinks', ingredient: 'Ingredients', fish: 'Fish', smoke: 'Smokes', drug: 'Drugs', gun: 'Guns', ammo: 'Ammunition', gear: 'Gear', toy: 'Toys', keys: 'Keys', junk: 'Fishing finds', wish: 'Fishing finds', cash: 'Fishing finds' };
  for (const id in ITEMS) { const it = ITEMS[id]; if (!['car','home','tattoo','look','day','organ'].includes(it.kind)) out.push([KIND[it.kind]||'Other items', it.name, () => devGive(id)]); }
  const order = Object.values(KIND);
  return out.sort((p, q) => order.indexOf(p[0]) - order.indexOf(q[0]) || (p[1].toLowerCase() < q[1].toLowerCase() ? -1 : 1));
}
function devGive(id) {
  if (inv.length >= INV_SIZE) return say(`Your bag is full (${INV_SIZE}). Drop something first.`, 3);
  const item=ITEMS[id];
  carryItem({ id, uses: item.kind==='gun'?CYLINDER:item.uses||0, ...(item.kg?{kg:Math.round((item.kg[0]+item.kg[1])*5)/10}:{}), ...(item.cooked?{q:'fine'}:{}) }); say(`Spawned ${aOrSome(ITEMS[id].name)}.`, 2);
}
const devCash = n => { money = Math.max(0, Math.round((money + n) * 100) / 100); say(`Money: ${fmt$(money)}`, 2); };

function devBody() {
  const q = devFilter.toLowerCase(), btn = (k, label, extra = '') => `<button class="item" data-dev="${k}" ${extra}>${label}</button>`;
  if (devTab === 'places' || devTab === 'items') {
    const list = devTab === 'places' ? devPlaces() : devItems();
    devEl.acts = [];
    let html = '', grp = null;
    for (const [g, label, go] of list) {
      if (q && !label.toLowerCase().includes(q) && !g.toLowerCase().includes(q)) continue;
      if (g !== grp) { html += `<div class="grp">${g}</div>`; grp = g; }
      html += btn(devEl.acts.length, label, `title="${label}"`); devEl.acts.push(go);
    }
    return `${devTab === 'items' ? `<p class="note">carrying ${inv.length}/${INV_SIZE}: click to add one to your hands</p>` : '<p class="note">click to go there (you\'re put on your feet first)</p>'}<div class="grid">${html || '<p class="note">nothing matches</p>'}</div>`;
  }
  devEl.acts = [];
  const act = (label, fn, extra = '') => { devEl.acts.push(fn); return btn(devEl.acts.length - 1, label, extra); };
  if (devTab === 'speed') return profileDev(act); // (profiler.js)
  if (devTab === 'camera') return `<div class="bar">${act('Freecam: ' + (freecam ? 'on' : 'off'), () => { toggleFreecam(); closeDev(); }, `role="switch" aria-checked="${!!freecam}"`)}</div>
    <p class="note">Fly through walls with the world frozen. Toggle off to continue from the camera’s location.</p>
    <p class="note">WASD move &middot; mouse/arrows look &middot; E/Q up/down &middot; Shift faster</p>`;
  if (devTab === 'money') return `<p class="note">you have ${fmt$(money)} and ${tickets} tickets</p>
    <div class="bar">${[100, 1000, 10000, 100000].map(n => act(`+${fmt$(n)}`, () => devCash(n))).join('')}${act('Broke ($0)', () => devCash(-money))}</div>
    <div class="bar">set money to <input type="number" min="0" step="1" data-set="money" value="${Math.round(money)}"></div>
    <div class="bar">${[100, 1000].map(n => act(`+${n} tickets`, () => { tickets += n; say(`${tickets} tickets.`, 2); })).join('')}</div>`;
  if (devTab === 'time') {
    const hh = Math.floor(tod), mm = Math.floor(fract(tod) * 60);
    return `<p class="note">${weekday()} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}, ${weather}</p>
      <div class="grp">time of day</div><div class="bar">${[['Dawn', 6], ['Morning', 9], ['Noon', 12], ['Afternoon', 15], ['Dusk', 19], ['Night', 22], ['Midnight', 0], ['3am', 3]].map(([l, h]) => act(l, () => { tod = h; })).join('')}</div>
      <div class="bar">hour <input type="number" min="0" max="23.99" step="0.25" data-set="tod" value="${tod.toFixed(2)}"></div>
      <div class="grp">day of the week</div><div class="bar">${WEEKDAYS.map((d, k) => act(d, () => { dayNum += mod(k - mod(dayNum, 7), 7); })).join('')}${act('Next day', () => { dayNum++; })}</div>
      <div class="grp">weather</div><div class="bar">${['clear', 'rain', 'storm', 'fog', 'snow'].map(w => act(w, () => { weather = w; wTimer = 600; })).join('')}${act('snow on the ground', () => { snowCover = 1; })}${act('clear the snow', () => { snowCover = 0; })}</div>
      <div class="grp">season (now ${season()})</div><div class="bar">${SEASONS.map((sn, k) => act(sn, () => { setSeason(k); })).join('')}${act('next season', () => { seasonShift++; })}</div>`;
  }
  return `${rareDev(act)}${wrongDev(act)}${extraDev(act)}${dreamDev(act)}${paintedDev(act)}${placesDev(act)}${giftsDev(act)}${policyDev(act)}<div class="grp">football</div><div class="bar">${act('Watch a simulated match (top-down)', () => { closeDev(); openMatchDebug(); })}</div>
    <div class="grp">police</div><div class="bar">${act('Clear wanted level', () => { clearWanted(); reports.length = 0; say('Wanted level cleared.', 2); })}${act('+1 wanted star', () => addWanted('steal', px, py, true))}</div>
    <div class="grp">you</div><p class="note">food ${needs.food | 0}, drink ${needs.drink | 0}, health ${needs.health | 0}</p><div class="bar">${act('Fill food, drink and health', () => { refillNeeds(); say('Fed, watered and fighting fit.', 2); })}${act('Hungry and thirsty (empty)', () => { needs.food = needs.drink = 0; })}${act('Health to 10', () => { needs.health = 10; })}${act('Bladder full', () => { needs.bladder = 100; })}</div>
    <div class="bar">${act('Sober up / clear effects', () => { for (const k of ['caffeine', 'booze', 'smoke', 'vape', 'cloud', 'fresh', 'spark']) fx[k] = 0; say('Clear-headed.', 2); })}${act('Empty your pockets', () => { clearInventory(); say('Pockets emptied.', 2); })}</div>
    <div class="grp">spawn a car of yours (beside you)</div><div class="bar">${Object.keys(CAR_MODELS).map(m => act(ITEMS[m].name, () => { devFree(); const l = laneNear(px, py); spawnOwnedCar(m, l.x, l.y, l.hx, l.hy); say(`Your ${ITEMS[m].name} is parked beside you.`, 2); })).join('')}</div>`;
}
function renderDev(keepFocus) {
  const tabs = [['places', 'Places'], ['items', 'Items'], ['money', 'Money'], ['time', 'Time & weather'], ['camera', 'Camera'], ['speed', 'Speed'], ['other', 'Other']];
  devEl.querySelector('.panel').innerHTML = `<h1>Dev tools</h1><p class="sub">F2 or Esc to close &middot; type to search</p>
    <div class="tabs">${tabs.map(([k, l]) => `<button class="tab ${devTab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}<span style="flex:1"></span><button class="tab" data-close>close</button></div>
    ${devTab === 'places' || devTab === 'items' ? `<input class="search" type="search" placeholder="search ${devTab}..." value="${devFilter.replace(/"/g, '&quot;')}" autocomplete="off">` : ''}
    <div class="body">${devBody()}</div>`;
  const s = devEl.querySelector('input.search');
  if (s && keepFocus !== false) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
}
function openDev() {
  if(wanted.busted)return;
  if (PROFILER.on) { profileStop(); devTab = 'speed'; } // (recording: this is how you stop it)
  if (!devEl) {
    devEl = menuEl('dev', 1000, '<div class="panel" role="dialog" aria-label="Dev tools"></div>');
    const st = document.createElement('style'); st.textContent = DEV_CSS; document.head.appendChild(st);
    devEl.addEventListener('click', e => {
      if (e.target === devEl) return closeDev(); // (the dark outside)
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.close !== undefined) return closeDev();
      if (b.dataset.tab) { devTab = b.dataset.tab; devFilter = ''; return renderDev(); }
      const fn = devEl.acts[+b.dataset.dev]; if (!fn) return;
      fn();
      if (!devOpen()) return;
      if (devTab === 'places') closeDev(); else renderDev(false); // (a jump closes it, so you can see where you are)
    });
    devEl.addEventListener('input', e => {
      if (e.target.classList.contains('search')) { devFilter = e.target.value; devEl.querySelector('.body').innerHTML = devBody(); return; }
      const k = e.target.dataset.set, v = +e.target.value;
      if (k === 'money' && v >= 0) money = Math.round(v * 100) / 100;
      if (k === 'wrong') { wrongWake(); wrong.level = v; wrong.base = Math.min(wrong.base, v); wrong.day = dayNum; e.target.nextElementSibling.textContent = v; }
      if (k === 'tod' && v >= 0 && v < 24) tod = v;
    });
    devEl.addEventListener('keydown', e => {
      if(!devOpen())return; // A queued key can still target the control that closed this panel.
      if (e.code === 'Escape' || e.code === 'F2') { e.preventDefault(); return closeDev(); }
      if (e.code === 'Enter' && e.target.classList.contains('search')) { // Enter: the first match
        const b = devEl.querySelector('[data-dev]'); if (b) b.click();
      }
      e.stopPropagation(); // (typing here never reaches the game)
    });
  }
  if (pauseEl && pauseEl.style.display === 'flex') closePause(false);
  paused = true; for (const k in K) K[k] = 0;
  releaseMouse();
  devEl.style.display = 'flex'; renderDev();
}
function closeDev() { if (!devOpen()) return; devEl.style.display = 'none'; paused = !!wanted.busted; if(!paused)lockMouse(); }
const devKey = e => { if (e.code !== 'F2' || e.repeat) return false; e.preventDefault(); devOpen() ? closeDev() : openDev(); return true; };
