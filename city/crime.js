// ---- crime and the police. Pure (no DOM), so the node tests can run it; crime-ui.js draws it and asks what you do
// when they catch you.
//
// A crime only counts if somebody sees it. A cop who sees it (in their line of sight, within COP_SIGHT) puts you
// straight on the wanted list; a passer-by who sees it calls it in a few seconds later, and then only if there's a
// police unit within DISPATCH_R to send. Wanted is 1-5 stars: more stars, more units after you; at 4 they set up
// roadblocks across the street ahead of you, at 5 the helicopter comes out with its searchlight. They chase where
// they last saw you; stay out of every cop's sight for ESCAPE_T seconds and they give up. Caught: a fine, or jail.
//
// Police: patrol cars cruising in the traffic (cars with patrol: true; in pursuit they run lights and siren and steer
// for you), and officers on foot walking beats round the police stations (footCops), who chase you on foot.
const COP_SIGHT = 13, CIV_SIGHT = 8, DISPATCH_R = 45, REPORT_DELAY = 5;
const POLICE_SCENE_R = 6, POLICE_GIVE_UP = 90; // (on the scene: a unit this near where you were last seen; give up after this long regardless)
const MAX_STARS = 5;
const ESCAPE_T = [0, 8, 18, 35, 60, 100];   // seconds out of sight to lose them, by stars: a star's soon shaken off, five aren't
const UNITS = [0, 2, 3, 5, 6, 7];            // patrol cars after you, by stars
const FINE = [0, 50, 150, 300, 600, 1000];   // what they'll take instead of a cell
const CRIMES = { steal: { stars: 1, name: 'car theft' }, hit: { stars: 1, name: 'hitting someone with a car' },
                 crash: { stars: 1, name: 'reckless driving' },
                 pickpocket: { stars: 1, name: 'pickpocketing' }, shoplift: { stars: 1, name: 'shoplifting' },
                 burglary: { stars: 2, name: 'breaking and entering' }, graffiti: { stars: 1, name: 'vandalism' },
                 alarm: { stars: 2, name: 'burglary' }, bankjob: { stars: 3, name: 'robbing a bank' },
                 boattheft: { stars: 1, name: 'boat theft' }, urination: { stars: 1, name: 'public urination' }, heist: { stars: 3, name: 'the museum heist' },
                 ram: { stars: 1, name: 'ramming a police car' }, hitcop: { stars: 2, name: 'running down an officer' },
                 planetheft: { stars: 2, name: 'aircraft theft' }, spotted: { stars: 1, name: 'being recognized' }, // (spotted: notoriety.js)
                 // the revolver (gun.js): these don't add up, they set how bad it is at least (a killing: one more each time)
                 gunfire: { stars: 2, name: 'firing a gun in the street', least: 0 }, murder: { stars: 4, name: 'murder', least: 1, kills: true },
                 copkill: { stars: 5, name: 'killing a police officer', least: 1, kills: true },
                 roadkill: { stars: 3, name: 'killing someone with a car', least: 1, kills: true }, // (short of a shooting's 4: no roadblocks straight off)
                 shotdown: { stars: 3, name: 'gunning someone down', least: 0 }, // (another player, in multiplayer: net.js)
                 parcel: { stars: 1, name: 'stealing a parcel' }, harass: { stars: 1, name: 'kissing strangers' }, // (kiss.js)
                 accomplice: { stars: 1, name: 'riding with a wanted driver' }, racing: { stars: 1, name: 'street racing' }, getaway: { stars: 2, name: 'driving a getaway car' } }; // (their passenger when they're busted: net.js) // (hit too fast to survive: main.js)
const wanted = { stars: 0, lastX: 0, lastY: 0, lastVX: 0, lastVY: 0, observedT: -Infinity, searchX: 0, searchY: 0, searchT: 0, seen: false, hideT: 0, bustT: 0, busted: false, crime: '' };
const reports = []; // a passer-by on the phone: { t (when it comes in), x, y, kind }
const jammed = new Map(); // shop -> T until its lock can be tried again
const roomCops = []; // officers who got a reliable lead that you entered the current building
const ROOM_ENTRY_DELAY = 2.5; // Officers need time to get through the entrance, even when they saw you go in.
// a call nobody saw you on (a burglar alarm, a neighbour phoning it in): seconds until a car's at the door and they come
// in after you. Seen going in, it's ROOM_ENTRY_DELAY; an alarm used to count as seen, and they were in before you'd turned round
const CALL_RESPONSE = { alarm: 22, bankjob: 14, burglary: 22, racing: 10 }, CALL_RESPONSE_ELSE = 15;
let roomLead = null;
const roofCops = [];
let roofLead = null;
let searchedRoom = null;

// can you see (bx, by) from (ax, ay)? Nothing built in the way (cells taller than eye height block it)
// who's in a police car: the same officer every time you see it (vehicle-parts.js draws them; they're who gets out)
const cruiserOfficerSeed = c => hash(c.id ?? 0, 1, 613) * 1e9 | 0;
function lineOfSight(ax, ay, bx, by) {
  const dx = rel(bx - ax), dy = rel(by - ay), n = Math.ceil(Math.hypot(dx, dy) * 3);
  for (let k = 1; k < n; k++) if (map[idx(Math.floor(ax + dx * k / n), Math.floor(ay + dy * k / n))] > 0.15) return false;
  return true;
}
const near = (ax, ay, bx, by) => Math.hypot(rel(ax - bx), rel(ay - by));
// where the police think you are: out on the street, or (indoors) the door you went in by
const crimePos = () => { const ret = mode === 'room' && room && (room.ret || room.lobby?.ret); return ret ? [ret[0], ret[1]] : [px, py]; }; // (a lift or a hotel room: the building's door)

// ---- the police on foot: three on the beat round each police station, corner to corner along the sidewalks. A
// corner is an intersection (ix, iy) and which of its four corners (qx, qy).
const footCops = [];
// A street officer runs a little faster than your straight sprint (0.8 cells a second, 29 km/h): about 34 km/h, so
// they gain on you in a straight line but a coffee, a diagonal sprint or a board will get you clear. Just out of the
// car they come at you harder for a few seconds. Indoors (metres a second) a touch faster than your 2.5.
const COP_FOOT_SPEED = .95, COP_FOOT_BURST = 1.15, COP_ROOM_SPEED = 3.2;
const cornerXY = c => [c.ix * 8 + (c.qx ? 1.88 : 0.12), c.iy * 8 + (c.qy ? 1.88 : 0.12)];
function stepCorner(c, dir) { // the corner one step along the sidewalk in dir (0 E, 1 S, 2 W, 3 N), or null if there's no sidewalk
  let { ix, iy, qx, qy } = c;
  if (dir === 0) { if (!qx) qx = 1; else { if (!hseg(ix, iy)) return null; ix++; qx = 0; } }
  else if (dir === 2) { if (qx) qx = 0; else { if (!hseg(ix - 1, iy)) return null; ix--; qx = 1; } }
  else if (dir === 1) { if (!qy) qy = 1; else { if (!vseg(ix, iy)) return null; iy++; qy = 0; } }
  else { if (qy) qy = 0; else { if (!vseg(ix, iy - 1)) return null; iy--; qy = 1; } }
  return degree(worldBlock(ix), worldBlock(iy)) ? { ix, iy, qx, qy } : null;
}
for (const b of SERVICES) if (b.kind === 'police') for (let k = 0; k < 3; k++) {
  const corner = { ix: b.bx + (k === 1 ? 1 : 0), iy: b.by, qx: k & 1, qy: 1 };
  const [x, y] = cornerXY(corner);
  footCops.push({ x, y, corner, dir: k % 2 ? 2 : 0, goal: null, chase: false, ph: Math.random() * 9, base: b });
}
function patrolStep(c, dt) { // walk to the next corner; there, carry on or turn (never straight back)
  if (c.down) return; // (flat on the street: a car)
  if (!c.goal) {
    const opts = [0, 1, 2, 3].filter(d => d !== (c.dir + 2) % 4).map(d => [d, stepCorner(c.corner, d)]).filter(o => o[1]);
    const [d, next] = opts.length ? pick(opts) : [(c.dir + 2) % 4, stepCorner(c.corner, (c.dir + 2) % 4)];
    if (!next) return;
    c.dir = d; c.goal = next;
  }
  const [gx, gy] = cornerXY(c.goal), dx = rel(gx - c.x), dy = rel(gy - c.y), d = Math.hypot(dx, dy), s = 0.42 * dt;
  if (d <= s) { c.x = worldCoord(gx); c.y = worldCoord(gy); c.corner = c.goal; c.goal = null; }
  else { c.x = worldCoord(c.x + dx / d * s); c.y = worldCoord(c.y + dy / d * s); c.ph += dt * 4; }
}
function copFootClear(c,x,y) {
  if(map[idx(Math.floor(x),Math.floor(y))])return false;
  // (what you can't walk through, they can't either; an officer already in among something may walk out of it. c: the officer, or the cruiser they're getting out of)
  const open=(x,y)=>streetOpen(x,y)&&!machineAt(x,y,.02)&&!(typeof kerbAt==='function'&&kerbAt(x,y,.02))&&!benchAt(x,y,.02);
  return !isWater(x,y)&&(open(x,y)||c.hx===undefined&&!open(c.x,c.y))&&!cars.some(o=>Math.abs(rel((o.ex??o.x)-x))<.6&&Math.abs(rel((o.ey??o.y)-y))<.6&&carPersonOverlap(o,{x,y})>0);
}
// from somebody on foot to the side of a car
function hullGap(c,p){const rx=rel(p.x-c.x),ry=rel(p.y-c.y),[hl,hw]=carFootprint(c);return Math.hypot(Math.max(0,Math.abs(rx*c.hx+ry*c.hy)-hl),Math.max(0,Math.abs(-rx*c.hy+ry*c.hx)-hw));}
function cruiserOfficerExit(c){
  for(const side of [1,-1])for(const along of [0,-.18,.18]){
    const x=worldCoord(c.x-c.hy*side*.23+c.hx*along),y=worldCoord(c.y+c.hx*side*.23+c.hy*along);
    if(copFootClear(c,x,y))return [x,y];
  }
  return null;
}
function chaseStep(c, tx, ty, dt) { // Approach the suspect while avoiding walls and vehicle hulls.
  if (c.down) return;
  // Reach a window rather than trying to occupy the driver's car.
  if(mode==='drive'&&me&&near(c.x,c.y,me.x,me.y)<1.5){
    const side=Math.sign(-rel(c.x-me.x)*me.hy+rel(c.y-me.y)*me.hx)||1;
    tx=me.x-me.hy*side*.2;ty=me.y+me.hx*side*.2;
  }
  const dx=rel(tx-c.x),dy=rel(ty-c.y),d=Math.hypot(dx,dy),step=Math.min(d,(c.burst>T?COP_FOOT_BURST:COP_FOOT_SPEED)*dt);
  if(d<.015)return;
  footStep(c,tx,ty,step);
  c.ph += dt * 7;
}
// a step towards (tx, ty) on foot, feeling a way round whatever's there; getting nowhere for a second, along the streets
// instead (pursuitRoute) until that's got them round it
function footStep(c,tx,ty,step) {
  const far=near(c.x,c.y,tx,ty),W=c.walkRound||(c.walkRound={best:Infinity,t:T,path:null});
  if(far<W.best-.05||far>W.best+2){W.best=far;W.t=T;}
  if(W.path&&(!W.path.length||T>W.until)){W.path=null;W.best=far;W.t=T;}
  if(!W.path&&T-W.t>1&&far>.3){W.path=pursuitRoute(c,tx,ty);W.until=T+6;}
  if(W.path?.length){if(near(c.x,c.y,...W.path[0])<.15)W.path.shift();if(W.path.length)[tx,ty]=W.path[0];}
  const heading=Math.atan2(rel(ty-c.y),rel(tx-c.x)),angles=[0,...[.65,1.25,1.8].flatMap(v=>[v*(c.detourSide||1),-v*(c.detourSide||1)])];
  for(const offset of angles){
    const nx=c.x+Math.cos(heading+offset)*step,ny=c.y+Math.sin(heading+offset)*step;
    if(copFootClear(c,nx,ny)){c.x=worldCoord(nx);c.y=worldCoord(ny);if(offset)c.detourSide=Math.sign(offset);return true;}
  }
  return false;
}
const roomOpen = (x, y) => x >= 0 && y >= 0 && x < room.W && y < room.H && ROOMW.cell(Math.floor(x), Math.floor(y)) === 0 && !(room.def.block && room.def.block(x, y)) &&
  !room.props.some(p => p.box && !p.walk && p.box.z0 < 1.2 && p.box.z1 > 0.05 && inBox(p.box, x, y, 0.2) || p.bench && Math.hypot(x - p.x, y - p.y) < 0.5);
function nearestRoomCell(x, y) {
  let best = null, bd = Infinity;
  for (let cy = 0; cy < room.H; cy++) for (let cx = 0; cx < room.W; cx++) if (roomOpen(cx + 0.5, cy + 0.5)) {
    const d = Math.hypot(cx + 0.5 - x, cy + 0.5 - y);
    if (d < bd) { best = [cx, cy]; bd = d; }
  }
  return best;
}
// from a spot to the squares routes are worked out on: { cell, via }. Usually just the nearest; but between two rows of
// seats the nearest is over the back of one, so it's along the row (or out of it, sideways) as far as via, and on from there
function roomWay(x, y) {
  const cell = nearestRoomCell(x, y);
  if (!cell || roomWalkLine(x, y, cell[0] + 0.5, cell[1] + 0.5)) return { cell, via: null };
  let best = { cell, via: null }, bd = 8;
  for (let cy = 0; cy < room.H; cy++) for (let cx = 0; cx < room.W; cx++) {
    const mx = cx + 0.5, my = cy + 0.5, d = Math.abs(mx - x) + Math.abs(my - y);
    if (d >= bd || !roomOpen(mx, my)) continue;
    const via = [[mx, y], [x, my]].find(v => roomWalkLine(x, y, ...v) && roomWalkLine(...v, mx, my));
    if (via) { best = { cell: [cx, cy], via }; bd = d; }
  }
  return best;
}
function roomPath(fromX, fromY, toX, toY, planDoors=true) {
  if (roomWalkLine(fromX, fromY, toX, toY)) return [[toX, toY]]; // (straight there)
  const { cell: start, via: out } = roomWay(fromX, fromY), { cell: end, via: into } = roomWay(toX, toY);
  if (!start || !end) return [];
  const key = (x, y) => y * room.W + x, first = key(...start), last = key(...end), prev = new Int32Array(room.W * room.H).fill(-1), queue = [first];
  prev[first] = first;
  for (let h = 0; h < queue.length && prev[last] < 0; h++) {
    const id = queue[h], x = id % room.W, y = id / room.W | 0;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + ox, ny = y + oy, nk = key(nx, ny);
      if (nx < 0 || ny < 0 || nx >= room.W || ny >= room.H || prev[nk] >= 0 || !roomOpen(nx + 0.5, ny + 0.5)) continue;
      prev[nk] = id; queue.push(nk);
    }
  }
  if (prev[last] < 0) {
    // Route through operable doors, then open them on approach. A shut bathroom
    // must not strand a pursuing officer at the building's entrance.
    const doors=planDoors?(room.bathroomDoors||[]).filter(p=>p.box):[];
    if(!doors.length)return [];
    const walk=doors.map(p=>p.walk);doors.forEach(p=>p.walk=true);
    try{return roomPath(fromX,fromY,toX,toY,false);}finally{doors.forEach((p,k)=>p.walk=walk[k]);}
  }
  const path = [];
  for (let id = last; id !== first; id = prev[id]) path.push([id % room.W + 0.5, (id / room.W | 0) + 0.5]);
  path.reverse(); if (out) path.unshift(out, [start[0] + 0.5, start[1] + 0.5]); if (into) path.push(into);
  return path;
}
function roomWalkLine(x0, y0, x1, y1) {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 6);
  for (let k = 1; k <= steps; k++) if (!roomOpen(x0 + (x1 - x0) * k / steps, y0 + (y1 - y0) * k / steps)) return false;
  return true;
}
function roomDoorCell() {
  if (!room.grid) return null;
  let best = null, bd = Infinity;
  const door = room.grid.some(row => row.includes('D')) ? 'D' : 'E';
  for (let y = 0; y < room.H; y++) for (let x = 0; x < room.W; x++) if (room.grid[y][x] === door) {
    for (const [ox, oy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if (roomOpen(x + ox + 0.5, y + oy + 0.5)) {
      const d = Math.hypot(x + ox + 0.5 - px, y + oy + 0.5 - py);
      if (d < bd) { bd = d; best = [x + ox + 0.5, y + oy + 0.5]; }
    }
  }
  if (best) return best;
  return nearestRoomCell(px, py)?.map(v => v + 0.5) || null;
}
const ROOM_SEAT_APPROACH=new WeakMap();
function roomPursuitTarget(){
  if(!body.seat)return [px,py];
  const cached=ROOM_SEAT_APPROACH.get(body.seat);
  if(cached?.room===room&&roomOpen(...cached.point))return cached.point;
  const from=body.seat.from,point=from&&Math.hypot(from[0]-px,from[1]-py)<1.2&&roomOpen(...from)
    ? from : nearestRoomCell(px,py)||[px,py];
  ROOM_SEAT_APPROACH.set(body.seat,{room,point});return point;
}
function roomPoliceSees(c) {
  const tx = px, ty = py, targetZ = body.seat ? (body.seat.h??.45)+.7 : Math.max(0.42, 1.55 - (body.crouch || 0) * 1.12);
  const vx = tx - c.x, vy = ty - c.y, n = Math.ceil(Math.hypot(vx, vy) * 8);
  if (n > 80) return false;
  for (let k = 1; k < n; k++) {
    const t = k / n, x = c.x + vx * t, y = c.y + vy * t, z = 1.55 + (targetZ - 1.55) * t;
    const cell = room.grid[Math.floor(y)]?.[Math.floor(x)];
    if (ROOMW.cell(Math.floor(x), Math.floor(y)) > 0 && cell !== 'D' && cell !== 'E') return false;
    for (const p of room.props) if (p.box) {
      const b = p.box, qx = x - b.x, qy = y - b.y, along = qx * b.c + qy * b.s, across = -qx * b.s + qy * b.c;
      if (Math.abs(along) < b.hl && Math.abs(across) < b.hw && z > b.z0 && z < b.z1) return false;
    }
  }
  return true;
}
// seconds until the police come in through the door after you (0: not coming, or already in)
const policeDueIn = () => roomLead ? Math.max(0, roomLead.arriveAt - T) : wanted.stars && wanted.responseAt > T ? wanted.responseAt - T : !wanted.stars && mode === 'room' && storeCallFor(room) ? Math.max(0, storeCallFor(room).due - T) : 0; // (rung in, with nobody's name on it: store-cameras.js)
function roomSearchLead(dt) {
  if (mode !== 'room') { roomCops.length = 0; searchedRoom = null; roomLead = null; return false; }
  if (!wanted.stars) { roomCops.length = 0; searchedRoom = null; roomLead = null; return false; }
  if (searchedRoom !== room) {
    searchedRoom = room; roomCops.length = 0; roomLead = null;
    const ret = room.ret;
    if (!ret) return false;
    // the call came from in here (an alarm): nobody saw you go in, and a unit sent to it doesn't count as having. Only an
    // officer already at the door hears it and comes straight in
    const policeSawDoor = wanted.calledRoom === room ? footCops.some(c => !c.down && !c.dead && near(c.x, c.y, ret[0], ret[1]) < 1.5) : copSees(ret[0], ret[1]);
    const witnessSawDoor = people.some(p => !p.hidden && near(p.x, p.y, ret[0], ret[1]) < 4 && lineOfSight(p.x, p.y, ret[0], ret[1]));
    const lastSeenAtDoor = near(wanted.lastX, wanted.lastY, ret[0], ret[1]) < 0.9;
    if (wanted.seen || policeSawDoor || witnessSawDoor || lastSeenAtDoor) {
      if (witnessSawDoor || policeSawDoor) { wanted.lastX = ret[0]; wanted.lastY = ret[1]; callUnits(); }
      const door = roomDoorCell();
      if (door) {
        wanted.roomX = px; wanted.roomY = py;
        roomLead = { door, arriveAt: Math.max(T + ROOM_ENTRY_DELAY, policeSawDoor ? 0 : wanted.responseAt || 0), count: Math.min(2, Math.max(1, wanted.stars)) };
      }
    }
  }
  if (roomLead && !roomLead.warned && roomLead.arriveAt - T < 6 && roomLead.arriveAt - T > ROOM_ENTRY_DELAY) { roomLead.warned = true; say('Police outside. They\'re coming in.', 3); }
  if (roomLead && T >= roomLead.arriveAt) {
    for (let i = 0; i < roomLead.count; i++)
      roomCops.push({ x: roomLead.door[0], y: roomLead.door[1], targetX: wanted.roomX, targetY: wanted.roomY, path: [], pathT: 0, searchT: 0, searchI: 0, sees: false });
    roomLead = null;
  }
  let anySees = false;
  for (const c of roomCops) {
    if(c.dead){c.sees=false;continue;}
    { const d = Math.hypot(c.x - px, c.y - py); c.sees = notice(c, d < 9 && roomPoliceSees(c), d / 9, dt, (c.x - px) / 10, (c.y - py) / 10, NOTICE.room); } // (a room's in metres)
    if (c.sees) { anySees = true; wanted.roomX = px; wanted.roomY = py; [c.targetX,c.targetY]=roomPursuitTarget(); c.searchI = 0; }
    else if (Math.hypot(c.x - c.targetX, c.y - c.targetY) < 0.28) {
      c.searchT += dt;
      if (c.searchT > 0.8) {
        c.searchT = 0;
        const cells = [];
        for (let y = 0; y < room.H; y++) for (let x = 0; x < room.W; x++) if (roomOpen(x + 0.5, y + 0.5) && Math.hypot(x + 0.5 - wanted.roomX, y + 0.5 - wanted.roomY) < 5)
          cells.push([x + 0.5, y + 0.5]);
        cells.sort((a, b) => Math.hypot(a[0] - c.x, a[1] - c.y) - Math.hypot(b[0] - c.x, b[1] - c.y));
        if (cells.length) { const g = cells[c.searchI++ % cells.length]; c.targetX = g[0]; c.targetY = g[1]; }
      }
    }
    if ((c.pathT -= dt) <= 0) {
      c.pathT = c.sees ? 0.18 : 0.45;
      c.direct = c.sees && roomWalkLine(c.x, c.y, c.targetX, c.targetY);
      c.path = c.direct ? [] : roomPath(c.x, c.y, c.targetX, c.targetY);
    }
    let [gx, gy] = c.direct ? [c.targetX, c.targetY] : c.path[0] || [c.targetX, c.targetY], vx = gx - c.x, vy = gy - c.y, d = Math.hypot(vx, vy), step = (c.sees ? COP_ROOM_SPEED : 2.1) * dt;
    if (d < step + 0.04) { c.x = gx; c.y = gy; if (c.path.length) c.path.shift(); }
    else if (d > 1e-5) {
      const nx = c.x + vx / d * step, ny = c.y + vy / d * step;
      if (roomOpen(nx, c.y)) c.x = nx;
      if (roomOpen(c.x, ny)) c.y = ny;
    }
  }
  return anySees;
}
const policeRoofHeight = (x, y) => typeof roofHeightAt === 'function' ? roofHeightAt(x, y) : Math.max(map[idx(Math.floor(x), Math.floor(y))], elDeckHeight(x,y), courierRoofHeight(x,y), belleRoofHeight(x, y), architectureRoofHeight(x, y), landmarkRoofHeight(x, y), pavilionRoofHeight(x, y), homeBalconyHeight(x, y));
function notePoliceRoofEntry(x, y, ret = null, chased = false) { // (chased: they were in the lobby with you when you got in the lift)
  if (!wanted.stars || !(wanted.seen || chased || roomCops.length || ret && near(wanted.lastX, wanted.lastY, ret[0], ret[1]) < 1)) return;
  roofLead = { x, y, ret, targetX: x, targetY: y, arriveAt: T + (chased || roomCops.length ? 1.2 : 3), count: Math.min(2, Math.max(1, wanted.stars)), arrived: false };
}
function roofPoliceSees(c) {
  const vx = rel(px - c.x), vy = rel(py - c.y), d = Math.hypot(vx, vy);
  if (d > copSight()) return false;
  const z0 = policeRoofHeight(c.x, c.y) + 0.16, z1 = policeRoofHeight(px, py) + 0.15 + body.z / 10, n = Math.ceil(d * 8);
  for (let k = 1; k < n; k++) {
    const t = k / n;
    if (policeRoofHeight(c.x + vx * t, c.y + vy * t) > z0 + (z1 - z0) * t) return false;
  }
  return true;
}
function policeRoofPath(x0, y0, x1, y1) {
  const first = idx(Math.floor(x0), Math.floor(y0)), last = idx(Math.floor(x1), Math.floor(y1)), prev = new Map([[first, first]]), queue = [first];
  for (let k = 0; k < queue.length && k < 1600 && !prev.has(last); k++) {
    const cell = queue[k], x = cell % N, y = Math.floor(cell / N), height = policeRoofHeight(x + 0.5, y + 0.5);
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = idx(x + ox, y + oy), nx = next % N + 0.5, ny = Math.floor(next / N) + 0.5, nh = policeRoofHeight(nx, ny);
      if (prev.has(next) || !nh || Math.abs(nh - height) > 0.35 || near(nx, ny, x0, y0) > 24) continue;
      prev.set(next, cell); queue.push(next);
    }
  }
  if (!prev.has(last)) return [];
  const path = [[x1, y1]];
  for (let cell = last; cell !== first; cell = prev.get(cell)) path.push([cell % N + 0.5, Math.floor(cell / N) + 0.5]);
  return path.reverse();
}
function roofSearchLead(dt) {
  if (mode !== 'roof' || !wanted.stars) { roofCops.length = 0; roofLead = null; return false; }
  if (!roofLead) return false;
  if (!roofLead.arrived && T >= roofLead.arriveAt) {
    roofLead.arrived = true;
    for (let k = 0; k < roofLead.count; k++) roofCops.push({ x: roofLead.x, y: roofLead.y, targetX: roofLead.targetX, targetY: roofLead.targetY, path: [], pathT: 0, ph: k });
  }
  let seen = false;
  for (const c of roofCops) {
    if(c.dead){c.sees=false;continue;}
    { const dx = rel(c.x - px), dy = rel(c.y - py); c.sees = notice(c, roofPoliceSees(c), Math.hypot(dx, dy) / copSight(), dt, dx, dy); }
    if (c.sees) { seen = true; c.targetX = px; c.targetY = py; }
    if ((c.pathT -= dt) <= 0) { c.pathT = 0.25; c.path = policeRoofPath(c.x, c.y, c.targetX, c.targetY); }
    const target = c.path[0];
    if (!target) continue;
    const vx = rel(target[0] - c.x), vy = rel(target[1] - c.y), d = Math.hypot(vx, vy), step = Math.min(d, (c.sees ? COP_FOOT_SPEED : 0.7) * dt);
    if (d < 0.025) { c.path.shift(); continue; }
    const nx = worldCoord(c.x + vx / d * step), ny = worldCoord(c.y + vy / d * step), height = policeRoofHeight(c.x, c.y), nh = policeRoofHeight(nx, ny);
    if (nh > 0 && Math.abs(nh - height) <= 0.35) { c.x = nx; c.y = ny; c.ph += dt * 7; }
    if (d <= step) c.path.shift();
  }
  return seen;
}
function drawRoofPolice() {
  for (const c of roofCops) {
    const z = policeRoofHeight(c.x, c.y);
    if(c.dead){drawFigure(...R(c.x,c.y),z,.18,-c.down.fx,-c.down.fy,copLook(c),'dead');continue;}
    figMotion(c); const aim = c.aimT > T, [ax, ay] = aimAt(rel(px - c.x), rel(py - c.y)); // (shooting at you: gun.js)
    drawFigure(...R(c.x, c.y), z, 0.18, aim ? ax : c._fx || 0, aim ? ay : c._fy || 0, copLook(c), aim ? 'aim' : walkPose(c, 'run'), { light: 7, hold: c });
    if (c.sees && fract(T * 3) < 0.5) drawArt(...R(c.x, c.y), z + 0.2, 0.03, 0.05, ['!'], () => C(RED, 15));
  }
}
function drawRoomPolice() {
  for (const c of roomCops) {
    if(c.dead){drawFigure(c.x-px,c.y-py,0,1.8,-c.down.fx,-c.down.fy,copLook(c),'dead');continue;}
    figMotion(c);
    const aim = c.aimT > T, [ax, ay] = aimAt(px - c.x, py - c.y); // (shooting at you: gun.js)
    drawFigure(c.x - px, c.y - py, 0, 1.8, aim ? ax : c._fx || 0, aim ? ay : c._fy || 0, copLook(c), aim ? 'aim' : c._moving ? 'run' + (Math.floor(c._dist / 1.3 * 8) & 7) : 'stand', { light: 9, hold: c });
    if (c.sees && fract(T * 3) < 0.55) drawArt(c.x - px, c.y - py, 1.65, 0.1, 0.12, ['!'], () => C(RED, 15));
  }
}
function backToBeat(c) { // the chase is off: pick up the beat from the nearest corner
  const ix = Math.round((c.x - 1) / 8), iy = Math.round((c.y - 1) / 8);
  c.corner = { ix, iy, qx: mod(c.x, 8) > 1 ? 1 : 0, qy: mod(c.y, 8) > 1 ? 1 : 0 }; c.goal = c.corner; c.chase = false;c.netAfterChase=true;
}

// ---- the patrol cars: a couple of dozen of the city's cars are police, cruising like the rest
const PATROLS = 24;
for (let n = 0; n < PATROLS; n++) {
  const c = cars.find(o => !o.patrol && !o.ev && o.body !== TAXI && Math.random() < 0.1);
  if (c) Object.assign(c, { kind: 'police', body: BLUE, patrol: true });
}

// ---- a crime, here and now: who saw it, and what follows
// returns 'cop' (wanted now), 'reported' (somebody will call it in), or '' (nobody saw)
// can any cop, in a car or on foot, see (x, y)?
const copSees = (x, y) => cars.some(c => c.patrol && !playerCar(c) && near(c.x, c.y, x, y) < copSight() && lineOfSight(c.x, c.y, x, y))
  || footCops.some(c => !c.dead && near(c.x, c.y, x, y) < copSight() && lineOfSight(c.x, c.y, x, y)) // (not one lying shot: gun.js)
  || mode !== 'room' && typeof netCopFigures === 'function' && netCopFigures().some(({ x: cx, y: cy }) => near(cx, cy, x, y) < copSight() && lineOfSight(cx, cy, x, y)); // (another player's: net-core.js)
function crime(kind, x = crimePos()[0], y = crimePos()[1]) {
  const copSees_ = copSees(x, y);
  if (copSees_) { addWanted(kind, x, y, true); return 'cop'; }
  const civSees = people.some(p => !p.hidden && near(p.x, p.y, x, y) < CIV_SIGHT && lineOfSight(p.x, p.y, x, y)) || kind === 'steal' || kind === 'shoplift' || kind === 'boattheft';
  if (civSees) { reports.push({ t: T + reportDelay(), x, y, kind }); return 'reported'; } // (a carjacked driver, a clerk, or a boat's owner always calls it in)
  return '';
}
// crashing into somebody's car: a cop who sees it pulls you over, but bystanders shrug off a fender-bender. Only a
// hard one (CRASH_REPORT_V and up: 65 km/h), or a run of them (CRASH_SPREE in CRASH_SPREE_T seconds: you're driving
// like a maniac), gets called in, and even then not always. Returns what crime() would. (roll: for the tests)
const CRASH_REPORT_V = 1.8, CRASH_REPORT_CHANCE = 0.5, CRASH_SPREE = 3, CRASH_SPREE_T = 30;
const crashLog = [];
function crashCrime(x, y, impact, roll = Math.random()) {
  crashLog.push(T);
  while (crashLog.length && crashLog[0] < T - CRASH_SPREE_T) crashLog.shift();
  if (copSees(x, y)) { addWanted('crash', x, y, true); return 'cop'; }
  const spree = crashLog.length >= CRASH_SPREE;
  if (!spree && (impact < CRASH_REPORT_V || roll >= CRASH_REPORT_CHANCE)) return '';
  return crime('crash', x, y);
}
// (running a red light isn't a crime: nobody's pulled over for it, play-testing)
function addWanted(kind, x, y, seen) {
  if (kind !== 'spotted') newsEvent(kind, x, y); // (it's in the papers, and it's yours: notoriety.js)
  const c = CRIMES[kind], was = Math.max(wanted.stars, 0);
  wanted.stars = Math.min(MAX_STARS, c.least === undefined ? was + c.stars : Math.max(c.stars, was && was + c.least));
  if (c.kills || !wanted.killed) wanted.crime = c.name; // (a shot fired doesn't make a murder sound any better)
  if (c.kills) wanted.killed = true;
  if (!was) { wanted.onScene = false; wanted.calledT = T; wanted.responseAt = seen ? 0 : T + (CALL_RESPONSE[kind] ?? CALL_RESPONSE_ELSE); wanted.calledRoom = mode === 'room' ? room : null; } // (a fresh call: nobody's there yet, and nobody's lost you until they are)
  if (seen) { wanted.onScene = true; wanted.responseAt = 0; } // (seen doing it: they're already there)
  wanted.lastX = x; wanted.lastY = y; wanted.hideT = 0; wanted.seen = seen;
  wanted.lastVX = 0; wanted.lastVY = 0; wanted.observedT = -Infinity; wanted.searchT = 0;
  if (seen) { observeSuspect(x, y); for (const c of [...footCops, ...cars]) if (!c.dead && !c.down && (c.patrol || !c.kind) && !playerCar(c) && near(c.x, c.y, x, y) < copSight() && lineOfSight(c.x, c.y, x, y)) c.spot = 1; } // (they watched you do it)
  wanted.searchX = x; wanted.searchY = y;
  callUnits();
}
function observeSuspect(x, y) {
  let vx = 0, vy = 0;
  if (mode === 'drive' && me) {
    const heading = me.travelA ?? Math.atan2(me.hy, me.hx);
    vx = Math.cos(heading) * me.v; vy = Math.sin(heading) * me.v;
  } else if (mode === 'walk') {
    const elapsed = T - wanted.observedT;
    if (elapsed > 0 && elapsed < 0.25) { vx = rel(x - wanted.lastX) / elapsed; vy = rel(y - wanted.lastY) / elapsed; }
    else { vx = body.mx || 0; vy = body.my || 0; }
  }
  const scale = Math.min(1, 3.2 / (Math.hypot(vx, vy) || 1));
  wanted.lastVX = vx * scale; wanted.lastVY = vy * scale;
  wanted.lastX = x; wanted.lastY = y; wanted.observedT = T; wanted.searchT = 0;
}
// Search ahead along the last observed motion, following an open corner when the street bends.
// No unseen player coordinates enter this prediction; the sighting remains separate from the search goal.
function policeSearchTarget() {
  let x = wanted.lastX, y = wanted.lastY;
  const speed = Math.hypot(wanted.lastVX, wanted.lastVY);
  if (speed < 0.05 || mode === 'room' || mode === 'roof') return [x, y];
  let hx = wanted.lastVX / speed, hy = wanted.lastVY / speed;
  const distance = Math.min(12, speed * Math.min(6, wanted.hideT + 1.5)), steps = Math.ceil(distance / 0.2), stride = distance / steps;
  const open = (nx, ny) => !map[idx(Math.floor(nx), Math.floor(ny))] && !isWater(nx, ny);
  for (let k = 0; k < steps; k++) {
    if (!open(x + hx * stride, y + hy * stride)) {
      const turns = [[-hy, hx], [hy, -hx]].filter(([tx, ty]) => open(x + tx * stride, y + ty * stride));
      if (!turns.length) break;
      // Prefer the road over an adjacent pavement or courtyard, using only the known street map.
      turns.sort((a_, b) => !!ROAD[idx(Math.floor(x + b[0]), Math.floor(y + b[1]))] - !!ROAD[idx(Math.floor(x + a_[0]), Math.floor(y + a_[1]))]);
      [hx, hy] = turns[0];
    }
    x = worldCoord(x + hx * stride); y = worldCoord(y + hy * stride);
  }
  return [x, y];
}
// a lane for a unit coming in: 8 to 16 cells from the scene, somewhere you can't see it appear; further if need be
const POLICE_NEAR_SPAWN = 20;
function policeSpawnLane(x, y) {
  for (let k = 0; k < 40; k++) {
    const p = randomLane(16, x, y); if (!p) break;
    const d = near(p.x, p.y, x, y);
    if (d >= 8 && d <= 18 && !lineOfSight(px, py, p.x, p.y)) return p;
  }
  return randomLane(30, x, y);
}
// enough patrol cars on the case for the stars: the nearest free ones first, then more from a few blocks off. Not a
// roadblock's: those are parked across the street with nobody in them, and one put on the chase could neither drive off
// nor be shoved aside (a cruiser on a chase isn't knocked loose), so ramming it was hitting a wall
function callUnits() {
  const on = cars.filter(c => c.pursuit).length, need = UNITS[wanted.stars] - on;
  const free = cars.filter(c => c.patrol && !c.pursuit && !c.roadblock && !playerCar(c) && !c.returning).sort((a_, b) => near(a_.x, a_.y, wanted.lastX, wanted.lastY) - near(b.x, b.y, wanted.lastX, wanted.lastY));
  for (let k = 0; k < need; k++) {
    let c = free[k];
    if (!c || near(c.x, c.y, wanted.lastX, wanted.lastY) > POLICE_NEAR_SPAWN) { // nobody close: one drives in, from a block or two off and out of your sight
      const p = policeSpawnLane(wanted.lastX, wanted.lastY);
      if (!p) continue; // (no streets for miles: out over the bay)
      c = addCar({ ...p, kind: 'police', body: BLUE, patrol: true, extra: true });
    }
    sendUnit(c);
  }
}
const sendUnit = c => Object.assign(c, { pursuit: true, returning: false, state: 'out', home: false, born: T, waitingCrew: false, merging: null, route: null, routeT: 0, pursuitDrive: false, lineT:0, backout:0, stuckT:0, detourGoal:null, contactRecoveryT:0, cruise: COP_CAR_SPEED, dest: [wanted.lastX, wanted.lastY] });
function clearWanted() {
  forgetYou();
  wanted.stars = 0; wanted.seen = false; wanted.hideT = 0; wanted.responseAt = 0; wanted.calledRoom = null; wanted.bustT = 0; wanted.busted = false;
  wanted.lastVX = wanted.lastVY = 0; wanted.observedT = -Infinity; wanted.searchT = 0;
  wanted.toldT = 0; wanted.pitPending = false; wanted.fired = false; wanted.killed = false; wanted.onScene = false;
  const units = cars.filter(c => c.pursuit);
  const closestCar = (x, y) => units.reduce((best, c) => !best || near(c.x, c.y, x, y) < near(best.x, best.y, x, y) ? c : best, null);
  const exit = searchedRoom?.ret || room?.ret;
  for (const c of roomCops) {
    c.netRk=typeof netRoomKey==='function'?netRoomKey():'';
    c.returning = true; c.returnCar = closestCar(...(exit || crimePos())); c.exitWorld = exit;
    c.returnDoor = mode === 'room' && room.grid ? roomDoorCell() : null; c.sees = false; c.pathT = 0;
  }
  for (const c of roofCops) {
    c.returning = true; c.returnCar = closestCar(c.x, c.y); c.exitWorld = roofLead?.ret;
    c.returnDoor = roofLead ? [roofLead.x, roofLead.y] : [c.x, c.y]; c.sees = false; c.pathT = 0;
  }
  searchedRoom = null; roomLead = null; roofLead = null;
  for (const c of units) {
    c.pursuit = false; c.returning = true; c.waitingCrew = true; c.v = 0; c.cruise = 1.3; c.state = 'back'; c.arrived = false;
    c.merging = null; c.route = null; c.routeT = 0; c.travelA = null; c.pursuitDrive = false;c.backout=c.stuckT=c.contactRecoveryT=0;c.detourGoal=null;
    c.base ||= SERVICES.filter(b => b.kind === 'police').reduce((best, b) => !best || near(b.x, b.y, c.x, c.y) < near(best.x, best.y, c.x, c.y) ? b : best, null);
    c.dest = c.base ? [c.base.x, c.base.lane] : null; c.dropped = false; c.drops = 0;
    if (c.base) { if (bayReady(c.base)) bayTake(c.base); c.base.out = true; }
  }
  for (const c of footCops) if (c.chase) {
    if (c.car && cars.includes(c.car)) { c.chase = false; c.returnCar = c.car; c.returnPathT = 0; }
    else backToBeat(c);
  }
  reports.length = 0;
}
function policeExitToStreet(c) {
  const car = c.returnCar;
  if (!car) return;
  const at = c.exitWorld || [car.x, car.y];
  footCops.push({ x: at[0], y: at[1], car, returnCar: car, chase: false, extra: true, ph: 0, returnPathT: 0 });
}
function policeReturnLane(c) {
  const lane = laneNear(c.x, c.y);
  const available = l => ROAD[idx(Math.floor(l.x), Math.floor(l.y))] && carBodyClear(l.x, l.y, l.hx, l.hy)
    && !cars.some(o => o !== c && o.parked && carContact(c, o, l.x, l.y, l.hx, l.hy));
  // Rotating back into the lane can need more room than the sideways cruiser currently occupies.
  for (const offset of [0, -0.6, 0.6, -1.2, 1.2]) {
    const candidate = { ...lane, x: worldCoord(lane.x + lane.hx * offset), y: worldCoord(lane.y + lane.hy * offset) };
    if (available(candidate)) return candidate;
  }
  let best = lane, distance = Infinity;
  // A cruiser can have followed you into the Gardens, where the usual block lanes do not exist.
  for (let y = -24; y <= 24; y++) for (let x = -24; x <= 24; x++) {
    const cell = idx(Math.floor(c.x) + x, Math.floor(c.y) + y);
    if (ROAD[cell] !== 1 && ROAD[cell] !== 2 || map[cell]) continue;
    const candidate = laneNear(cell % N + 0.5, Math.floor(cell / N) + 0.5), d = near(c.x, c.y, candidate.x, candidate.y);
    if (d < distance && available(candidate)) { distance = d; best = candidate; }
  }
  return best;
}
function stepReturningPolice(dt) {
  for (const [agents, indoors] of [[roomCops, true], [roofCops, false]]) for (let k = agents.length - 1; k >= 0; k--) {
    const c = agents[k];
    if (!c.returning || c.dead) continue;
    const inPlace = indoors ? mode === 'room' : mode === 'roof', door = c.returnDoor;
    if (!inPlace || !door) { policeExitToStreet(c); agents.splice(k, 1); continue; }
    if ((c.pathT -= dt) <= 0) { c.pathT = 0.5; c.path = indoors ? roomPath(c.x, c.y, ...door) : policeRoofPath(c.x, c.y, ...door); }
    const goal = c.path[0] || door, vx = indoors ? goal[0] - c.x : rel(goal[0] - c.x), vy = indoors ? goal[1] - c.y : rel(goal[1] - c.y), d = Math.hypot(vx, vy), step = Math.min(d, (indoors ? 1.6 : 0.5) * dt);
    if (d > 1e-5) {
      const nx = worldCoord(c.x + vx / d * step), ny = worldCoord(c.y + vy / d * step);
      const open = indoors ? roomOpen(nx, ny) : policeRoofHeight(nx, ny) > 0 && Math.abs(policeRoofHeight(nx, ny) - policeRoofHeight(c.x, c.y)) <= 0.35;
      if (open) { c.x = nx; c.y = ny; }
    }
    if (d <= step) c.path.shift();
    if (Math.hypot(c.x - door[0], c.y - door[1]) < (indoors ? 0.18 : 0.06)) { policeExitToStreet(c); agents.splice(k, 1); }
  }
  for (let k = footCops.length - 1; k >= 0; k--) {
    const c = footCops[k], car = c.returnCar;
    if (!car || c.down) continue;
    if (!cars.includes(car)) { c.returnCar = null; backToBeat(c); continue; }
    if (near(c.x, c.y, car.x, car.y) < 0.2 || hullGap(car, c) < 0.07) { footCops.splice(k, 1); continue; }
    if ((c.returnPathT -= dt) <= 0) { c.returnPathT = 0.7; c.returnPath = pursuitRoute(c, car.x, car.y); }
    const goal = c.returnPath?.[0] || [car.x, car.y], d = near(c.x, c.y, ...goal), step = Math.min(d, 0.5 * dt);
    if (d > 1e-5 && footStep(c, ...goal, step)) c.ph += dt * 4;
    if (near(c.x, c.y, ...goal) < 0.05 && c.returnPath?.length) c.returnPath.shift();
  }
  const [wx, wy] = crimePos();
  for (const c of cars.slice()) if (c.returning && !c.pursuit) {
    const crew = [...footCops, ...roomCops, ...roofCops].some(p => p.returnCar === c);
    if (c.waitingCrew && !crew) {
      c.waitingCrew = false; c.merging = policeReturnLane(c); c.pursuitDrive = false; c.routeT = 0;
    }
    if (!c.waitingCrew && (c.arrived || c.home || near(c.x, c.y, wx, wy) > simR() * 0.9&&!(typeof netPoliceObserved==='function'&&netPoliceObserved(c)))) {
      c.returning = false;
      if (c.base) c.base.out = false;
      endCall(c);
    }
  }
}
// is a cop near enough a police unit to be sent to (x, y)?
// ---- roadblocks, from 4 stars, while you're at the wheel: three cruisers parked nose to tail across the street a
// block or two ahead of you, lights going, with an officer out of two of them. The gaps between them are a car's width
// and a little: thread one, ram one, or turn off before you get there. One at a time: the next goes up once you're
// past the last one or well away from it, and they're packed up (out of your sight) once the heat's off.
const roadblocks = []; // { x, y, cars, cops, strips, t, stale }
// and a spike strip laid in front of a gap (both of them at 5 stars): thread that one and your tyres go down
// (vehicle-physics.js puncture). { x, y, ax, ay (along the strip), half }; damage-fx.js draws them
const SPIKES = [], SPIKE_HALF = 0.3, SPIKE_W = 0.02, SPIKE_OUT = 0.5;
const ROADBLOCK_STARS = 4, ROADBLOCK_AHEAD = [10, 20], ROADBLOCK_SPACING = 0.74, ROADBLOCK_EVERY = 10;
let roadblockT = -Infinity;
function placeRoadblock() {
  if (!me || mode !== 'drive') return null;
  const head = me.travelA ?? Math.atan2(me.hy, me.hx), vert = Math.abs(Math.sin(head)) > Math.abs(Math.cos(head));
  const dir = Math.sign(vert ? Math.sin(head) : Math.cos(head)) || 1, street = vert ? 1 : 2;
  const mid = Math.floor((vert ? me.x : me.y) / 8) * 8 + 1; // the middle of the street you're on
  if (Math.abs(rel((vert ? me.x : me.y) - mid)) > 1.1) return null; // (not on a street)
  for (let d = 2; d <= ROADBLOCK_AHEAD[1]; d++) { // the street ahead, as far as it goes
    const along = (vert ? me.y : me.x) + dir * d, x = vert ? mid : worldCoord(along), y = vert ? worldCoord(along) : mid, r = ROAD[idx(Math.floor(x), Math.floor(y))];
    if (r !== street && r !== 3) return null; // it ends (or bends) before then
    if (d < ROADBLOCK_AHEAD[0] || r !== street || mod(along, 8) < 3.5 || mod(along, 8) > 6.5) continue; // mid-block, far enough off
    const spots = [-1, 0, 1].map(k => vert ? [worldCoord(x + k * ROADBLOCK_SPACING), y] : [x, worldCoord(y + k * ROADBLOCK_SPACING)]);
    const hx = vert ? 1 : 0, hy = vert ? 0 : 1; // (lying across the street)
    if (!spots.every(([sx, sy]) => carBodyClear(sx, sy, hx, hy) && !cars.some(o => near(o.x, o.y, sx, sy) < 0.5))) continue;
    const block = { x, y, cars: [], cops: [], strips: [], t: T, stale: false };
    const gaps = wanted.stars >= 5 ? [0, 1] : [Math.random() < 0.5 ? 0 : 1];
    for (const g of gaps) { // (a strip across the gap, on your side of the line: SPIKE_OUT short of it)
      const [ax_, ay_] = spots[g], [bx_, by_] = spots[g + 1], mx = ax_ + rel(bx_ - ax_) / 2, my = ay_ + rel(by_ - ay_) / 2;
      const s = { x: vert ? mx : worldCoord(mx - dir * SPIKE_OUT), y: vert ? worldCoord(my - dir * SPIKE_OUT) : my, ax: hx, ay: hy, half: SPIKE_HALF, block };
      SPIKES.push(s); block.strips.push(s);
    }
    spots.forEach(([sx, sy], k) => {
      const c = { id: carId++, v: 0, brake: true, off: 0, cruise: 0, kind: 'police', body: BLUE, patrol: true, extra: true, parked: true, roadblock: true,
        state: 'scene', x: sx, y: sy, ex: sx, ey: sy, hx: k === 1 ? -hx : hx, hy: k === 1 ? -hy : hy };
      cars.push(c); block.cars.push(c);
      if (k !== 1) { // an officer behind each end car, on your side of it
        const cop = { x: vert ? sx : worldCoord(sx - dir * 0.35), y: vert ? worldCoord(sy - dir * 0.35) : sy, car: c, corner: null, dir: 0, goal: null, chase: false, ph: 0, extra: true, post: true };
        footCops.push(cop); block.cops.push(cop);
      }
    });
    roadblocks.push(block); roadblockT = T;
    return block;
  }
  return null;
}
function removeRoadblock(b) {
  for (const c of b.cars) { const k = cars.indexOf(c); if (k >= 0 && c !== me) cars.splice(k, 1); }
  for (const c of b.cops) { const k = footCops.indexOf(c); if (k >= 0) footCops.splice(k, 1); }
  for (const s of b.strips || []) { const k = SPIKES.indexOf(s); if (k >= 0) SPIKES.splice(k, 1); }
  roadblocks.splice(roadblocks.indexOf(b), 1);
}
// every frame: any wheel that crosses a strip, punctured (the cars on the tyre model and the lane traffic alike)
function stepSpikes(dt) {
  if (!SPIKES.length) return;
  for (const c of cars) {
    if (c.parked && !c.loose || c.wrecked || c.remote || Math.abs(c.v || 0) < 0.05) continue;
    const yaw = carYaw(c), hx = Math.cos(yaw), hy = Math.sin(yaw), [hl, hw] = carFootprint(c), [vx, vy] = carVelocity(c);
    for (const s of SPIKES) {
      if (Math.abs(rel(s.x - c.x)) > 1 || Math.abs(rel(s.y - c.y)) > 1) continue;
      const nx = -s.ay, ny = s.ax;
      for (let i = 0; i < 4; i++) {
        const u = (i < 2 ? 1 : -1) * hl * 0.62, v = (i & 1 ? 1 : -1) * hw * 0.88, rx = rel(c.x + hx * u - hy * v - s.x), ry = rel(c.y + hy * u + hx * v - s.y);
        const now = rx * nx + ry * ny, was = now - (vx * nx + vy * ny) * dt; // (this frame's path across it)
        if (Math.abs(rx * s.ax + ry * s.ay) < s.half && (Math.abs(now) < SPIKE_W || Math.sign(now) !== Math.sign(was))) puncture(c, i, TYRE.spikes);
      }
    }
  }
}
function stepRoadblocks(dt = 0) {
  const [wx, wy] = crimePos(), hot = wanted.stars >= ROADBLOCK_STARS;
  for (const b of [...roadblocks]) {
    const d = near(b.x, b.y, wx, wy);
    if (!hot || d > 35) b.stale = true;
    if (me && mode === 'drive') { // gone past it
      const head = me.travelA ?? Math.atan2(me.hy, me.hx);
      if (rel(b.x - me.x) * Math.cos(head) + rel(b.y - me.y) * Math.sin(head) < -6) b.stale = true;
    }
    if (b.stale && d > goneAt(25) && !b.cars.includes(me)) removeRoadblock(b);
  }
  if (hot && mode === 'drive' && !roadblocks.some(b => !b.stale) && T - roadblockT > ROADBLOCK_EVERY) placeRoadblock();
  stepSpikes(dt);
}

// ---- the helicopter, at 5 stars: it flies out to where you were last seen and sweeps its searchlight over the
// streets round there. Caught in the light, you're seen: from up there the buildings don't hide you, only a roof over
// your head does (indoors, under the el's deck, under the Shotengai's glass). The light swings slower than the
// helicopter flies, so a fast car can get out from under it. Once the heat's off it flies away.
const HELI_STARS = 5, HELI_Z = 4, HELI_ORBIT = 3, HELI_SPEED = 4.8, SPOT_SPEED = 5.5, SPOT_R = 0.7, SPOT_REACH = 4, HELI_GONE = 70, heliGone = () => HELI_GONE + viewFar() - MAXD; // (with a longer view, that much further off)
// called off: light out, straight away from you, climbing over the skyline so you can watch it go (chopper.js draws
// its lights as a point once it's too small to make out)
const HELI_LEAVE_Z = 10, HELI_LEAVE_SPEED = 3.4;
let heli = null; // { x, y, z, h (heading), sx, sy (where the light's on the ground), leaving, away (the heading it leaves on) }
const underCover = (x, y) => mode === 'room' || (mode === 'walk' || mode === 'drive' || mode === 'taxi') && (arcadeAt(x, y) || underEl(y,x));
function heliLineOfSight(x,y){
  const dx=rel(x-heli.x),dy=rel(y-heli.y),steps=Math.ceil(Math.hypot(dx,dy)*3),targetZ=roadGroundHeight(x,y)+.15;
  for(let k=1;k<steps;k++){
    const f=k/steps,wx=heli.x+dx*f,wy=heli.y+dy*f,z=heli.z+(targetZ-heli.z)*f;
    if(map[idx(Math.floor(wx),Math.floor(wy))]>z)return false;
  }
  return true;
}
function stepHeli(dt) {
  const hot = wanted.stars >= HELI_STARS, [wx, wy] = crimePos();
  if (!heli) {
    if (!hot) return false;
    const k = Math.random() * TAU; // in from somewhere off over the rooftops
    heli = { x: worldCoord(wanted.lastX + Math.cos(k) * 30), y: worldCoord(wanted.lastY + Math.sin(k) * 30), z: HELI_Z, h: k + Math.PI, sx: 0, sy: 0, leaving: false, sweep: Math.random() * TAU };
    heli.sx = heli.x; heli.sy = heli.y;
  }
  if (!hot && !heli.leaving) { heli.leaving = true; heli.away = Math.atan2(rel(heli.y - wy), rel(heli.x - wx)); }
  if (hot && heli.leaving) heli.leaving = false; // (wanted again before it got away: back it comes)
  const visual=!underCover(wx,wy)&&near(heli.x,heli.y,wx,wy)<18&&heliLineOfSight(wx,wy);
  const tracking=visual&&heli.spot>=1||wanted.seen&&T-(wanted.observedT??-Infinity)<2;
  const lit = !heli.leaving && near(heli.sx, heli.sy, wx, wy) < SPOT_R && !underCover(wx, wy);
  // the helicopter: circling you while it has you (off to one side, its beam leaning in, where you can see it), circling
  // the search otherwise; away over the rooftops once it's called off. High enough to clear the towers it passes over.
  heli.orbit = (heli.orbit ?? heli.h + Math.PI) + dt * 0.22;
  const ox = Math.cos(heli.orbit) * HELI_ORBIT, oy = Math.sin(heli.orbit) * HELI_ORBIT;
  let tx = heli.leaving ? heli.x + Math.cos(heli.away) * 50 : (tracking ? wx : wanted.searchX) + ox, ty = heli.leaving ? heli.y + Math.sin(heli.away) * 50 : (tracking ? wy : wanted.searchY) + oy;
  const clear = Math.max(heli.leaving ? HELI_LEAVE_Z : HELI_Z, (map[idx(Math.floor(heli.x), Math.floor(heli.y))] || 0) + 1.5, builtHeight(heli.x, heli.y) + 1.5);
  heli.z += clamp(clear - heli.z, -0.8 * dt, 1.5 * dt);
  const vx = rel(tx - heli.x), vy = rel(ty - heli.y), d = Math.hypot(vx, vy);
  if (d > 0.3) {
    const want = Math.atan2(vy, vx), turn = mod(want - heli.h + Math.PI, TAU) - Math.PI;
    heli.h += clamp(turn, -1.2 * dt, 1.2 * dt);
    const sp = Math.min(heli.leaving ? HELI_LEAVE_SPEED : HELI_SPEED, d * 0.8) * Math.max(0.3, Math.cos(turn));
    heli.x = worldCoord(heli.x + Math.cos(heli.h) * sp * dt); heli.y = worldCoord(heli.y + Math.sin(heli.h) * sp * dt);
  }
  // the light: on you, or sweeping round the search
  heli.sweep += dt * 0.9;
  const lx = tracking ? wx : wanted.searchX + Math.cos(heli.sweep) * 1.6, ly = tracking ? wy : wanted.searchY + Math.sin(heli.sweep * 1.3) * 1.6;
  let sx = rel(lx - heli.sx), sy = rel(ly - heli.sy), sd = Math.hypot(sx, sy);
  if (sd > 0.001) { const step = Math.min(sd, SPOT_SPEED * dt); heli.sx = worldCoord(heli.sx + sx / sd * step); heli.sy = worldCoord(heli.sy + sy / sd * step); }
  sx = rel(heli.sx - heli.x); sy = rel(heli.sy - heli.y); sd = Math.hypot(sx, sy);
  if (sd > SPOT_REACH) { heli.sx = worldCoord(heli.x + sx / sd * SPOT_REACH); heli.sy = worldCoord(heli.y + sy / sd * SPOT_REACH); } // (as far as the beam can lean)
  heli.lit = lit;
  if (heli.leaving && near(heli.x, heli.y, wx, wy) > heliGone()) heli = null;
  return !!heli&&!heli.leaving&&(visual||lit);
}

// ---- the spray shop: any AUTO REPAIR will respray a car you pull up at its door in and knock the dents out (put a
// fire out, too) in ten minutes, for SPRAY_FEE. A new colour, and nobody's looking for this car any more: the stars
// go. Not with a cop watching, though: they won't open the shutter.
const SPRAY_FEE = 100, SPRAY_COLS = [RED, BLUE, GREEN, WHITE, YEL, ORANGE, MAG, CYAN, GRAY, BRICK];
function sprayShopAt(x, y) {
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++)
    for (const d of doorsB[bi(Math.floor(x / 8) + i, Math.floor(y / 8) + j)]) if (d.sh.word === 'AUTO REPAIR' && near(d.x, d.y, x, y) < 0.9) return d;
  return null;
}
// why not ('wreck', 'seen', 'money'), or '' to go ahead
const sprayRefusal = c => c.wrecked ? 'wreck' : wanted.stars && copSees(c.x, c.y) ? 'seen' : money < SPRAY_FEE ? 'money' : '';
function applyRespray(c) {
  const was = c.body;
  c.body = c.sprayCol ?? pick(SPRAY_COLS.filter(k => k !== was)); delete c.sprayCol; // (your own car: the colour you chose, garage-ui.js)
  repairCar(c);
  const lost = wanted.stars > 0;
  if (lost) clearWanted();
  return lost;
}

const policeNear = (x, y) => cars.some(c => c.patrol && !playerCar(c) && near(c.x, c.y, x, y) < DISPATCH_R) || footCops.some(c => near(c.x, c.y, x, y) < DISPATCH_R);

// ---- pulled out of the car: how far they've got with it (0..1; at 1 you're out). An officer at your door has you out in
// half a second, even with the car creeping; boxed in by a cruiser alone it takes longer, and you have to be stopped.
// Rocking to and fro only holds them up: they lose ground while you're moving, but don't start again from nothing
const CAR_ARREST = { near: 1.6, exit: .9, door: .5, creep: .7, pull: .5, stopped: .3, box: 1.2, shake: 1.2 }; // (cells and cells/s; pull, box, shake: seconds)
function carArrest(k, dt) {
  const v = Math.abs(me.v), by = (c, r) => near(c.x, c.y, me.x, me.y) < r;
  if (v < CAR_ARREST.creep && footCops.some(c => c.chase && !c.down && by(c, CAR_ARREST.door))) return k + dt / CAR_ARREST.pull;
  if (v < CAR_ARREST.stopped && cars.some(c => c.pursuit && c !== me && by(c, CAR_ARREST.near))) return k + dt / CAR_ARREST.box;
  return Math.max(0, k - dt / CAR_ARREST.shake);
}

// ---- every frame
function stepCrime(dt) {
  if (typeof stepStoreCalls === 'function') stepStoreCalls(); // (a break-in nobody's on camera for: store-cameras.js)
  for (const c of footCops) stepDown(c, dt); // (an officer a car's knocked down: up again in a few seconds)
  for (let k = reports.length - 1; k >= 0; k--) { // calls coming in
    const r = reports[k];
    if (T < r.t) continue;
    reports.splice(k, 1);
    if (policeNear(r.x, r.y) || randomLane(30, r.x, r.y)) addWanted(r.kind, r.x, r.y, false); // they come to where it happened (from further off if nobody's near: a car drives in)
    else if (r.kind !== 'spotted') newsEvent(r.kind, r.x, r.y); // (nobody to send, but it's still in the papers)
  }
  stepReturningPolice(dt);
  stepRoadblocks(dt);
  const heliLooks = stepHeli(dt); policeEyes = [];
  for (const c of footCops) if (!c.chase && !c.returnCar && !c.post) patrolStep(c, dt);
  // a cab you've paid to step on it, seen by a cop: pulled over, and the driver's arrested
  if (mode === 'taxi' && me && me.rush && Math.abs(me.v) > 1.5 && copSees(me.x, me.y)) return 'cab';
  if (!wanted.stars) { sightArrows.length = 0; return; }
  const roomSeen = roomSearchLead(dt);
  const roofSeen = roofSearchLead(dt);
  const [wx, wy] = crimePos(), inside = mode === 'room', onRoof = mode === 'roof';
  // whoever's looking has to be sure it's you first (police-sight.js)
  const heliSees = !!heli && notice(heli, heliLooks, heli.lit ? 0 : near(heli.x, heli.y, wx, wy) / 18, dt, rel(heli.x - wx), rel(heli.y - wy), NOTICE.heli);
  wanted.seen = (inside ? roomSeen : onRoof ? roofSeen : streetPoliceSee(wx, wy, dt)) || heliSees;
  wanted.eyed = !wanted.seen && policeEyes.length > 0; // (you're in plain view: the clock doesn't run while they make up their minds)
  stepSightArrows(dt);
  // they can only lose you once they've got there: until a unit reaches the scene (or sees you) the clock doesn't run,
  // so a call from across town isn't over before the car turns up. They don't wait forever, though
  // (a unit near the scene counts once the call's response time is up: a car that happens to be sent from round the
  // corner hasn't got there before the dispatcher's said it would, so the clock can't run out before anyone came in)
  const due = T >= (wanted.responseAt || 0);
  if (!wanted.onScene && (wanted.seen || due && cars.some(c => c.pursuit && near(c.x, c.y, wanted.lastX, wanted.lastY) < POLICE_SCENE_R) || due && footCops.some(c => c.chase && near(c.x, c.y, wanted.lastX, wanted.lastY) < POLICE_SCENE_R) || T - (wanted.calledT ?? -Infinity) > POLICE_GIVE_UP)) wanted.onScene = true;
  if (wanted.seen) { if (!inside) observeSuspect(wx, wy); wanted.hideT = 0; wanted.searchX = wanted.lastX; wanted.searchY = wanted.lastY; }
  else if (wanted.onScene && !wanted.eyed && (wanted.hideT += dt) > ESCAPE_T[wanted.stars]) { if (wanted.stars >= 2) newsEvent('escape', wanted.lastX, wanted.lastY); clearWanted(); return 'lost'; }
  else if ((wanted.searchT -= dt) <= 0) {
    wanted.searchT = 0.35; [wanted.searchX, wanted.searchY] = policeSearchTarget();
  }
  for (const c of cars) if (c.pursuit) c.dest = [wanted.searchX, wanted.searchY];
  const onFoot = mode === 'walk';
  for (const c of footCops) { // officers within a few blocks join the chase on foot
    if (!c.chase && near(c.x,c.y,wanted.lastX,wanted.lastY)<(c.post?12:25)) { c.chase = true; c.returnCar = null; } // Roadblock officers leave their posts to intercept nearby drivers too.
    if (c.chase) chaseStep(c, wanted.searchX, wanted.searchY, dt);
  }
  // pulls up, an officer jumps out and sprints for you; outrun him and the car comes round again for another go
  if (onFoot || inside || mode==='drive'&&me&&Math.abs(me.v)<CAR_ARREST.exit) for (const c of cars) if (c.pursuit && (!c.dropped || T - c.dropT > 8 && (c.drops || 0) < 3) && near(c.x, c.y, wx, wy) < CAR_ARREST.near) {
    const exit=cruiserOfficerExit(c);if(!exit)continue;
    c.dropped = true; c.dropT = T; c.drops = (c.drops || 0) + 1;
    footCops.push({ x: exit[0], y: exit[1], car: c, corner: null, dir: 0, goal: null, chase: true, ph: 0, extra: true, burst: T + 5, seed: cruiserOfficerSeed(c), spot: c.spot }); // (the officer you saw in it: vehicle-parts.js carSeats)
  }
  // A nearby cruiser tells you to pull over. Only an actual rear-quarter impact can perform a PIT.
  let told = false;
  if (mode === 'drive' && me) {
    const tail = cars.some(c => c.pursuit && c !== me && near(c.x, c.y, me.x, me.y) < 1.3);
    if (tail && T > (wanted.toldT || 0)) { wanted.toldT = T + 8; told = true; }
    if (wanted.pitPending) { wanted.pitPending = false; return 'pit'; }
  }
  // A seated suspect is reached from the walkable approach to their chair.
  // The chair itself is solid, so officers cannot occupy its centre.
  const roomTarget=inside?roomPursuitTarget():null;
  // caught: a hand on your shoulder, or boxed in and stopped
  const grabbed = onFoot && footCops.some(c => c.chase && !c.down && near(c.x, c.y, px, py) < 0.22)
    || inside && roomCops.some(c => !c.dead && c.sees && Math.hypot(c.x-roomTarget[0],c.y-roomTarget[1])<.32 && (!body.seat || Math.hypot(px-roomTarget[0],py-roomTarget[1])<1.5&&roomWalkLine(c.x,c.y,...roomTarget)))
    || onRoof && body.z < 1 && roofCops.some(c => !c.dead && c.sees && near(c.x, c.y, px, py) < 0.22);
  wanted.bustT = me ? carArrest(wanted.bustT, dt) : 0;
  if (grabbed || wanted.bustT >= 1) { if (wanted.stars >= 2) newsEvent('arrest', px, py, { crime: wanted.crime }); wanted.busted = true; return 'busted'; }
  return told ? 'pullover' : wanted.seen ? 'seen' : 'hiding';
}
// after the chase, extra units go home (out of sight) and officers who jumped out of cars walk off
function tidyPolice() {
  const [wx, wy] = crimePos();
  for (let k = cars.length - 1; k >= 0; k--) { const c = cars[k]; if (c.extra && !c.pursuit && !c.returning && near(c.x, c.y, wx, wy) > goneAt(30)&&!(typeof netPoliceObserved==='function'&&netPoliceObserved(c))) cars.splice(k, 1); }
  for (let k = footCops.length - 1; k >= 0; k--) { const c = footCops[k]; if (c.extra && !c.chase && !c.returnCar && near(c.x, c.y, wx, wy) > goneAt(25)&&!(typeof netPoliceObserved==='function'&&netPoliceObserved(c))) footCops.splice(k, 1); }
}
// what being caught costs. Paying it settles everything, and the car goes back
const HEIST_LOOT=new Set(['diamond','orrery','hotelmasterpiece','hotelharbour','hotelstilllife']);
const stolenGoods=it=>!!it.stolen||HEIST_LOOT.has(it.id);
function confiscateStolenGoods(){
 let count=0;
 for(let k=inv.length-1;k>=0;k--)if(stolenGoods(inv[k])){removeInventoryAt(k);count++;}
 return count;
}
const fineFor = stars => FINE[stars];
function payFine() {
  const f = fineFor(wanted.stars);
  if (wanted.killed || !pay(f)) return false; // (there's no fine for a killing)
  confiscateGun(); // (they keep the gun: gun.js)
  confiscateStolenGoods();
  clearWanted(); return true;
}
// jail: everything you're carrying is taken (not your money) and locked in evidence, and you do your time. Break out
// via the evidence locker and you get it back (see the jailbreak game); serve your time and it's gone
const JAIL_T = 30; // seconds
const seized = [];
function goToJail() {
  for (const it of seized) beachLose(it); // (whatever they still had from last time: island-gifts.js)
  seized.length = 0; seized.push(...inv);
  clearInventory(); fx.skating = false; fx.boombox = false;
  clearWanted();
}
