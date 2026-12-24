// ===== interiors (1 unit = 1m) =====
// Grid: '#' wall 3m, 'S' shelf island 2.2m, 'D' way out, 'E' elevator to the roof, '.' floor.
// Every room type reuses the same renderer; a type supplies its grid, lighting, floor/ceiling style, wall art and props.
function boxRoom(w, h, extra = {}, door = true) { // walls all round, double door in the middle of the near wall
  const rows_ = [];
  for (let y = 0; y < h; y++) {
    let s = '';
    for (let x = 0; x < w; x++) s += extra[x + ',' + y] ||
      (x === 0 || y === 0 || x === w - 1 || y === h - 1 ? (door && y === h - 1 && (x === (w >> 1) - 1 || x === w >> 1) ? 'D' : '#') : '.');
    rows_.push(s);
  }
  return rows_;
}
// A subway station, with 3m of headroom above the upper stair landing. The platform (x 9..36, y 7..11) has the recessed track (y 12..14) running on into a tunnel at
// either end and pillars down the middle. Behind its back wall (row 6) a 3m-wide stairwell (x 10..12) climbs away
// from the platform, set into the rock, up to the street (the 'D' at the top, row 0).
const STATION_W = 46, STATION_STAIRS = { x0: 10, x1: 13, y0: 1, y1: 7, rise: 2.6, steps: 18 };
const STATION_H = STATION_STAIRS.rise + 3;
const STATION_EXIT_H = 0.3, STATION_EXIT_Z = STATION_H - STATION_EXIT_H / 2 - 0.06;
const ST_TRACK = 12; // the first track row; the platform edge is just before it
// Rail heads, wheel contact and the recessed station bed share one vertical datum.
const SUBWAY_TRACK={edge:ST_TRACK-.7,centre:ST_TRACK+.9,gauge:1.435,bed:-1.2,
  sleeperTop:-1.12,railTop:-.98,wheelRadius:.38,bogieCentres:[-2.55,2.55],axleOffset:.54};
const subwayAxleZ=()=>SUBWAY_TRACK.railTop+SUBWAY_TRACK.wheelRadius;
function subwayTrackProps(){
  const S=SUBWAY_TRACK,parts=[];
  const add=(role,x,y,hl,hw,z0,z1,base,level)=>parts.push({...BX(x,y,hl,hw,z0,z1,subwayPaint(base,level)),subwayTrackRole:role});
  // Fascia and tunnel returns close the pit down to the ballast, including the
  // two corners where the wider platform meets the narrow tunnel.
  add('platform-face',23,S.edge-.06,14,.06,S.bed,0,STONE,1.5);
  for(const x of [5,41])add('tunnel-face',x,10.95,4,.05,S.bed,0,GRAY,.8);
  for(const x of [9,37])add('platform-return',x,(11+S.edge)/2,.025,(S.edge-11)/2,S.bed,0,STONE,1.2);
  add('back-face',23,15.025,22,.025,S.bed,0,GRAY,.8);
  for(const x of [.975,45.025])add('end-face',x,13.5,.025,1.5,S.bed,0,GRAY,.8);
  for(let x=1.3;x<45;x+=.6)add('sleeper',x,S.centre,.11,1.15,S.bed,S.sleeperTop,BRICK,1.2);
  for(const side of [-1,1]){
    const y=S.centre+side*S.gauge/2;
    add('rail-foot',23,y,22,.07,S.sleeperTop,-1.10,GRAY,1.2);
    add('rail-web',23,y,22,.012,-1.10,-1.02,GRAY,1.4);
    // A narrow real joint between rail lengths, supported by continuous feet.
    for(let x=1;x<45;x+=6){const end=Math.min(x+6,45);
      add('rail-head',(x+end)/2,y,(end-x)/2-.006,.035,-1.02,S.railTop,GRAY,3.5);
    }
  }
  return parts;
}
const STATION_GRID = Array.from({ length: 16 }, (_, y) => Array.from({ length: STATION_W }, (_, x) => {
  const well = x >= 10 && x <= 12;
  if (x === 0 || x === STATION_W - 1 || y === 15) return '#';
  if (y === 0) return well ? 'D' : '#';
  if (y <= 6) return well ? '.' : '#'; // the stairwell, through the back wall
  if (y >= ST_TRACK-1) return '.'; // the tunnel clears the whole car, including its near side
  return x >= 9 && x <= 36 ? ([13, 18, 23, 28, 33].includes(x) && y === 9 ? '#' : '.') : '#';
}).join(''));
// how high the stairs have lifted you at (x, y)
const stairRise = (x, y) => {
  if (room?.def.rise) return room.def.rise(x, y); // (a stadium's stands: stadium.js)
  const s = room && room.def.stairs;
  if (!s || x < s.x0 || x >= s.x1 || y >= s.y1) return 0;
  const progress = clamp((s.y1 - y) / (s.y1 - s.y0), 0, 1);
  return s === STATION_STAIRS ? Math.ceil(progress * s.steps) * s.rise / s.steps : s.rise * progress;
};
// the steps themselves, as boxes, each a little higher toward the top; walkable (the stairs lift you, see stairRise)
const stairSteps = s => Array.from({ length: s.steps || 10 }, (_, k) => {
  const dy = (s.y1 - s.y0) / (s.steps || 10), top = (k + 1) * s.rise / (s.steps || 10);
  return { ...BX((s.x0 + s.x1) / 2, s.y1 - (k + 0.5) * dy, (s.x1 - s.x0) / 2, dy / 2, 0, top, (i, t, L) => { // wall to wall
    // Station tread materials share the same step tops as the walking height.
    if(s === STATION_STAIRS){
      const topFace=HIT.face===5,fp=t/projY,nosing=topFace&&facadeLine(Math.abs(HIT.v-dy/2+.03),.06,fp)>.5;
      BG[i]=C(nosing?YEL:GRAY,nosing?3.5+L*.4:(1+L*.3)*shadeFace(HIT.face)+(topFace?.7:0));set(i,' ',0);return true;
    }
    // treads (yellow nosing at the front edge) and risers
    BG[i] = C(GRAY, (1 + L * 0.3) * shadeFace(HIT.face));
    if (HIT.face === 5) return set(i, HIT.v > dy / 2 - 0.06 ? '=' : ' ', C(YEL, L * 0.8)), true;
    return set(i, HIT.w > top - 0.03 ? '_' : ' ', C(GRAY, L * 0.6)), true; // a plain riser with a lip
  }, 1, 0), walk: true }; // long axis across the stairwell (x): wall to wall, dy deep
});
const MENUS = { RAMEN: 0, NOODLES: 0, PHO: 6, DUMPLINGS: 0, THAI: 7, SUSHI: 9, TACOS: 1, PIZZA: 2, CAFE: 3, COFFEE: 3, DONUTS: 3, KEBAB: 4, BURGERS: 5, CHICKEN: 8 };
const MENU_ITEMS = [['RAMEN 9', 'GYOZA 5', 'MISO 3', 'TEA 2'], ['TACO 3', 'BURRITO 7', 'NACHOS 5', 'SODA 2'],
                    ['SLICE 3', 'WHOLE 18', 'KNOTS 4', 'SODA 2'], ['LATTE 4', 'DONUT 2', 'BAGEL 3', 'TEA 2'],
                    ['KEBAB 8', 'FALAFEL 6', 'FRIES 3', 'AYRAN 2'], ['BURGER 6', 'FRIES 3', 'SHAKE 4', 'PIE 3'],
                    ['PHO 11', 'BANH MI 7', 'ROLLS 5', 'TEA 2'], ['PAD THAI 11', 'CURRY 12', 'MANGO 6', 'THAI TEA 4'],
                    ['CHICKEN 9', 'WINGS 7', 'FRIES 3', 'SODA 2'], ['NIGIRI 12', 'MAKI 8', 'MISO 3', 'TEA 2']];
const ROOM_FOR = { BAR: 'bar', KARAOKE: 'karaoke', DINER: 'diner', ARCADE: 'arcade', LAUNDRY: 'laundry',
                   CINEMA: 'cinema', HOTEL: 'hotel', GYM: 'gym', BARBER: 'barber',
                   BANK: 'bank', 'PET SHOP': 'petshop', FLORIST: 'florist' };
const LYRICS = ['SWEET CAROLINE', 'BAH BAH BAH', 'SO GOOD SO GOOD SO GOOD', 'SWEET CAROLINE']; // what the karaoke bar's playing (audio/ascii-city/karaoke.mp3)
for (const w in MENUS) ROOM_FOR[w] = 'diner';
ROOM_FOR.CAFE = 'cafe'; // (COFFEE has the roastery: dining.js)
ROOM_FOR.BOOKS = 'books'; // (the record shop has its own: shops.js)
ROOM_FOR.RAMEN = 'noodle'; // (NOODLES has the noodle house: dining.js)
ROOM_FOR['AUTO REPAIR'] = 'garage';
ROOM_FOR['TEA HOUSE'] = 'tea';
ROOM_FOR.HOSPITAL = 'hospital';
ROOM_FOR.CARS = 'showroom'; ROOM_FOR.REALTY = 'realty';
ROOM_FOR.STORAGE = 'storage';

// a room's bathroom (def.wc): its own little room off the floor, 'W' walls round it with a doorway, white tiles inside.
// sign: the wall cell the WC sign goes on (mx, my) and where along it
const inWc = (x, y, w = room && room.def.wc) => !!w && x >= w.x0 && x < w.x1 && y >= w.y0 && y < w.y1;
// is this face of wall cell (mx, my) (side: 0 an x-face, 1 a y-face) one that faces into the bathroom? Then it's tiled,
// from wherever you see it (through the doorway too), and the face on the other side of the same wall isn't
const wcFaceInside = (mx, my, side, w = room.def.wc) => !!w && (side ? inWc(mx + 0.5, my + (py < my ? -0.5 : 1.5), w) : inWc(mx + (px < mx ? -0.5 : 1.5), my + 0.5, w));
// a washbasin on its pedestal, its back to the wall behind (-fx, -fy), a mirror over it
const washbasin = (x,y,fx,fy) => BATHROOM_SINK(x,y,fx,fy);
// A hollow oval enamel bath, with supported shell and a fitted tap.
const BATHTUB = (x,y) => BATHROOM_TUB(x,y);
// a bathroom wall from inside: white tiles to shoulder height (thin grout lines), a trim, painted plaster above
function wcWall(i, u, z, L, uStep = 0, d = 1) {
  set(i, ' ', 0);
  if (z > 1.3) { BG[i] = C(WHITE, 1.7 + L * 0.1); return; }
  if (z > 1.22) { BG[i] = C(BLUE, 2.5 + L * 0.15); return; }
  const footprint = Math.max(uStep, d / projY);
  BG[i] = C(WHITE, 2.6 + L * 0.12 - 2.5 * Math.max(coveGroove(u, 0.25, 0.006, footprint), coveGroove(z, 0.25, 0.006, d / projY)));
}
function roomAt(x, y) {
  x = Math.floor(x); y = Math.floor(y);
  return room?.grid[y]?.[x] ?? '#'; // Cell centres and out-of-bounds search rays are safe.
}
// floors and ceilings beyond the ones roomFloor and roomCeil know, by name: (i, f, wx, wy, r, x, L) and (i, r, x, wx, wy)
// (shops.js has the specialist shops')
const ROOM_FLOORS = {}, ROOM_CEILS = {};
// props
const SP = (x, y, w, h, art, col, z = 0) => ({ x, y, w, h, art, col, z });
// people (figures.js): standing about looking at you, or sitting (back: facing -y, the bar or the stage or the screen)
const standing = (x, y, shirt) => figProp(x, y, figAnyone(shirt));
const sitting = (x, y, shirt, z = 0.45, back = false) => figProp(x, y, figAnyone(shirt), { pose: 'sit', seatZ: z, face: back ? [0, -1] : null });
const wood = (c, row, L) => C(c === '$' ? GREEN : BRICK, L);
const shirt = () => pick([RED, BLUE, GREEN, MAG, ORANGE, WHITE, YEL, CYAN]);
const chance = p => Math.random() < p;
// how full the bars are: near empty in the afternoon, packed late at night
const barCrowd = () => { const h = mod(tod - 16, 24); return h < 12 ? 0.15 + 0.8 * Math.min(1, h / 7) : 0.1; };

// ---- furniture as real boxes (see drawBox), in metres. BX(x, y, half length, half width, z0, z1, shade, cos, sin):
// the long side runs along (cos, sin). Benches are their own kind ({ bench }), drawn by drawBench.
const BX = (x, y, hl, hw, z0, z1, shade, ca = 1, sa = 0) => ({ box: { x, y, c: ca, s: sa, hl, hw, z0, z1 }, shade });
const BENCHP = (x,y,fx,fy) => ({...FURNITURE_BENCH(x,y,.75,fx,fy,BRICK,true),bench:true,fx,fy,h:.45});
// somewhere you can sit (C), on whatever's drawn there: facing (fx, fy) (none: whichever way you were), the seat h high
const SEAT = (x, y, fx, fy, h = 0.45) => ({ seat: true, x, y, fx, fy, h });
// a sofa facing (fx, fy), hl long either side of (x, y): the cushions, the back, an arm at each end, three places on it
const couch = (x, y, hl, fx, fy, col = BRICK) => {
  const ax=-fy,ay=fx,at=(u,v)=>[x+ax*u+fx*v,y+ay*u+fy*v];
  return [ROOM_MODEL(x,y,(vx,vy)=>drawFurnitureSofa(vx,vy,hl,fx,fy,col),[Math.abs(ax)*hl+Math.abs(fx)*.4,Math.abs(ay)*hl+Math.abs(fy)*.4,.94]),
  ...[-.55,0,.55].map(k=>{const [sx,sy]=at(k*hl,.06);return SEAT(sx,sy,fx,fy,.48);})];
};
// a round pouffe, h high, to perch on facing (fx, fy)
const POUF = (x,y,col,fx,fy,h=.4) => FURNITURE_POUF(x,y,col,fx,fy,h);
// people in some of the seats among props p, facing the way each seat does: each one taken with chance odds
const fillSeats = (p, odds) => { for (const s of p.slice()) if (s.seat && s.fx != null && chance(odds)) p.push({ ...sitting(s.x, s.y, shirt(), s.h ?? 0.45), face: [s.fx, s.fy] }); return p; };
// ---- room furniture in 3D (metres). Each is a prop { x, y, draw(vx, vy) } drawn from where you are.
// foot: [half length, half width, height] of what blocks you, as furniture boxes do (none: you walk over or through it).
// far: a plain shade for that box, for when it's seen from outside at the city's scale (a balcony's plant from the street)
const ROOM_MODEL = (x, y, draw, foot, far) => ({ x, y, draw, ...(foot && { box: { x, y, c: 1, s: 0, hl: foot[0], hw: foot[1], z0: 0, z1: foot[2] } }), ...(far && { far }) });
// a prop that draws itself, if any of it is in view. How far it reaches is measured the first time it's drawn (or its
// radius, if that's more): counted too small, a wide one would vanish as its middle left the screen
function drawRoomProp(s) {
  const vx = s.x - px, vy = s.y - py;
  if (s.reach != null) { if (inView(vx, vy, s.reach)) s.draw(vx, vy, s); return; }
  const real = drawBox; let reach = s.radius ?? 1;
  drawBox = (b, ...o) => { const d = Math.hypot(b.x - vx, b.y - vy) + Math.max(b.hl || 0, b.hw || 0); if (d < 12) reach = Math.max(reach, d + .1); return real(b, ...o); };
  try { s.draw(vx, vy, s); } finally { drawBox = real; }
  s.reach = reach;
}
const drum = (vx, vy, r, z0, z1, shade) => drawBox(boxAt(vx, vy, 1, 0, r, r, z0, z1), shade, rayCopperDrum);
const drumLit = r => 0.55 + 0.45 * Math.max(0, (-HIT.u * 0.55 + HIT.v * 0.35) / r); // (lit from over your left shoulder, as everything is)
const CHROME = (i, t, L) => { BG[i] = C(GRAY, 3 + L * 0.5); return set(i, ' ', 0), true; };
// a potted plant: a terracotta pot with a rim, and a palm or a rubber plant in it (h: how tall, seed: which, and its shape; foliage.js)
const POT_PLANT = (x, y, h = 1.3, seed = x * 7 + y, solid = true) => {
  const { blades, stems, palm } = potPlantLeaves(h, seed);
  const shades = blades.map(b => (i, t, L) => { BG[i] = C(GREEN, (1.25 + L * .32) * (.45 + .45 * Math.abs(HIT.nz) + b.tone * .7 + (HIT.w - .3) / h * .25) * (HIT.rib && !palm ? 1.3 : 1)); return set(i, ' ', 0), true; });
  const stem = k => (i, t, L) => { BG[i] = C(palm ? GREEN : BRICK, (1 + L * .22) * (palm ? .55 + .75 * hash(seed, k >> 1, 4412) : 1)); return set(i, ' ', 0), true; }, bark = stems.map((_, k) => stem(k)); // (a palm's canes each a different green, or they'd run together into a trunk)
  return { ...ROOM_MODEL(x, y, (vx, vy) => {
    drum(vx, vy, 0.16, 0, 0.3, (i, t, L) => { set(i, ' ', 0); BG[i] = HIT.face === 5 ? C(BRICK, 0.8) : C(ORANGE, (1.6 + L * 0.3) * drumLit(0.16)); return true; });
    drum(vx, vy, 0.185, 0.27, 0.33, (i, t, L) => { if (HIT.face === 5) return false; BG[i] = C(ORANGE, (2.1 + L * 0.35) * drumLit(0.185)); return set(i, ' ', 0), true; });
    stems.forEach(([a, b], k) => drawRod(vx + a[0], vy + a[1], a[2], vx + b[0], vy + b[1], b[2], palm ? .007 : .01, bark[k]));
    blades.forEach((b, k) => drawBlade(b, vx, vy, 0, shades[k]));
  }, solid && [0.19, 0.19, h], (i, t, L) => { BG[i] = HIT.w < 0.3 ? C(ORANGE, 2 + L * 0.3) : C(GREEN, 1.5 + L * 0.3); return set(i, ' ', 0), true; }), potPlant: { h, palm } };
};
// a bar stool: a padded seat on a chrome post, a ring for your feet, a round base. seatZ: the top of the cushion
const STOOL = (x,y,col=RED,seatZ=.62) => FURNITURE_STOOL(x,y,col,seatZ);
// the jukebox, facing (fx, fy): a rounded top in slices, neon tubes up its front cycling colour, the record turning in
// its lit window, a speaker grille below, wood sides with a chrome edge
const JUKEBOX = (x, y, fx, fy) => ROOM_MODEL(x, y, (vx, vy) => {
  const hw = 0.45, hl = 0.25, top = 1.15, ax = -fy, ay = fx;
  const front = (i, t, L, w, v) => {
    const neon = k => C(NEON[(k + Math.floor(T * 2)) & 3], 13);
    if (w > 0.72) { const d = Math.hypot(v, w - 0.95); BG[i] = C(CYAN, 2 + 2 * (d < 0.15)); return set(i, d < 0.15 ? (Math.abs(fract(Math.atan2(w - 0.95, v) / Math.PI + T) - 0.5) < 0.1 ? '-' : '@') : ':', C(WHITE, 13)), true; } // the record, turning
    if (Math.abs(Math.abs(v) - 0.3) < 0.04) { BG[i] = neon(v > 0 ? 1 : 3); return set(i, '|', C(WHITE, 15)), true; } // the neon tubes
    if (w > 0.4) { BG[i] = C(GRAY, 1.5); return set(i, fract(v * 12) < 0.4 ? 'o' : ' ', C(YEL, 12)), true; } // the buttons
    BG[i] = C(BRICK, 1.2 + L * 0.2); return set(i, '#', C(GRAY, L * 0.7)), true; // the grille
  };
  drawBox(boxAt(vx, vy, fx, fy, hl, hw, 0, top), (i, t, L) => {
    if (HIT.face === 1) return front(i, t, L, HIT.w, HIT.v);
    if (Math.abs(Math.abs(HIT.v) - hw) < 0.03 || HIT.face >= 5) { BG[i] = C(GRAY, 3 + L * 0.3); return set(i, ' ', 0), true; }
    BG[i] = C(BRICK, (1.6 + L * 0.3) * shadeFace(HIT.face)); return set(i, '|', C(BRICK, L * 0.6)), true;
  });
  const ARCH = 24; // the arched top, in enough slices that its outline reads as a curve
  for (let k = 0; k < ARCH; k++) {
    const vm = -hw + (k + 0.5) * 2 * hw / ARCH, zt = top + Math.sqrt(Math.max(0, hw * hw - vm * vm)) * 0.7;
    drawBox(boxAt(vx + ax * vm, vy + ay * vm, fx, fy, hl, hw / ARCH, top, zt), (i, t, L) => {
      if (HIT.face === 1) { BG[i] = C(NEON[(Math.floor(k / 3) + Math.floor(T * 3)) & 3], 9 + L * 0.2); return set(i, '*', C(WHITE, 15)), true; }
      BG[i] = C(BRICK, (1.8 + L * 0.3) * shadeFace(HIT.face)); return set(i, ' ', 0), true;
    });
  }
}, [Math.abs(fx) * 0.25 + Math.abs(fy) * 0.45, Math.abs(fx) * 0.45 + Math.abs(fy) * 0.25, 1.45]);
// a barber's pole: a glass drum with red, white and blue spiralling up it, chrome caps, a bracket to the wall
const BARBER_POLE = (x, y) => ROOM_MODEL(x, y, (vx, vy) => { // (on the west wall, x = 1)
  drum(vx, vy, 0.08, 0.5, 1.45, (i, t, L) => {
    const k = mod(Math.floor((Math.atan2(HIT.v, HIT.u) / (Math.PI * 2) + HIT.w * 3 - T * 0.8) * 3), 3);
    BG[i] = C([RED, WHITE, BLUE][k], (k === 1 ? 6 : 3) * drumLit(0.08) + L * 0.2); return set(i, ' ', 0), true;
  });
  for (const z of [0.44, 1.51]) drum(vx, vy, 0.1, z - 0.06, z, CHROME);
  dot(vx, vy, 1.56, 0.07, CHROME);
  rod(vx, vy, 1.0, vx - (x - 1), vy, 1.0, 0.015, GRAY, 1.2); // its bracket, back to the wall
}, [0.12, 0.12, 1.6]);
// a barber's chair, facing (0, -1): chrome base and column, a red padded seat and back, a headrest, arms, a footrest
const BARBER_CHAIR = (x, y) => ({ ...ROOM_MODEL(x, y, (vx, vy) => {
  const red = (i, t, L) => { BG[i] = C(RED, (2 + L * 0.35) * shadeFace(HIT.face)); return set(i, HIT.face === 5 ? ' ' : fract(HIT.w * 14) < 0.15 ? '-' : ' ', C(RED, L * 0.5)), true; };
  drum(vx, vy, 0.25, 0, 0.05, CHROME);
  drum(vx, vy, 0.07, 0.05, 0.3, CHROME);
  drawBox(boxAt(vx, vy, 1, 0, 0.26, 0.25, 0.3, 0.45), red);
  drawBox(boxAt(vx, vy + 0.27, 1, 0, 0.26, 0.06, 0.4, 1.05), red);
  drawBox(boxAt(vx, vy + 0.28, 1, 0, 0.12, 0.06, 1.1, 1.25), red);
  rod(vx, vy + 0.28, 1.05, vx, vy + 0.28, 1.1, 0.015, GRAY, 1.2);
  for (const e of [-1, 1]) { drawBox(boxAt(vx + e * 0.3, vy - 0.02, 1, 0, 0.04, 0.24, 0.58, 0.63), CHROME); rod(vx + e * 0.3, vy - 0.18, 0.45, vx + e * 0.3, vy - 0.18, 0.58, 0.012, GRAY, 1.2); }
  drawBox(boxAt(vx, vy - 0.42, 1, 0, 0.18, 0.06, 0.13, 0.17), CHROME);
  for (const e of [-1, 1]) rod(vx + e * 0.12, vy - 0.42, 0.15, vx + e * 0.12, vy - 0.2, 0.32, 0.012, GRAY, 1.2);
}, [0.34, 0.3, 1.25]), seat: true, fx: 0, fy: -1, h: 0.45 });
// a bouquet in a glass vase: stems fanning up, a flower head on each in the bloom's colour
const BOUQUET = (x, y, bloom) => ROOM_MODEL(x, y, (vx, vy) => {
  drum(vx, vy, 0.09, 0, 0.32, (i, t, L) => { BG[i] = C(CYAN, (HIT.face === 5 ? 2.4 : 1.6) + L * 0.3 * drumLit(0.09)); return set(i, ' ', 0), true; });
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2 + x, r = 0.05 + (k % 3) * 0.035, z = 0.48 + (k % 3) * 0.06, tx = vx + Math.cos(a) * r, ty = vy + Math.sin(a) * r;
    rod(vx, vy, 0.28, tx, ty, z, 0.004, GREEN, 0.9);
    dot(tx, ty, z + 0.02, 0.035, (i, t, L) => { BG[i] = C(k === 3 ? YEL : bloom, 3 + L * 0.4); return set(i, ' ', 0), true; });
  }
});
// a grab pole, floor to ceiling
const GRAB_POLE = (x, y) => ROOM_MODEL(x, y, (vx, vy) => rod(vx, vy, 0, vx, vy, room.def.height || 3, 0.02, WHITE, 1.1), [0.03, 0.03, 3]); // (floor to ceiling)
// Subway fixtures retain the existing cushion height and seating rows.
const SUBWAY_CABIN_HEIGHT=3;
const SUBWAY_SEAT={half:1.8,depth:.25,top:.45,base:.385,back:.95};
function subwayBench(x,y){
  const S=SUBWAY_SEAT,fy=y<2?1:-1,backY=y-fy*.28;
  const blue=(i,t,L)=>{BG[i]=C(BLUE,(2.3+L*.3)*shadeFace(HIT.face));set(i,' ',0);return true;};
  const part=(vx,vy,u,v,hx,hy,z0,z1,r,shade)=>coveRound(vx+u,vy+v,1,0,hx,hy,z0,z1,r,shade);
  const seat={...ROOM_MODEL(x,y,(vx,vy)=>{
    for(let k=0;k<6;k++)part(vx,vy,-1.5+k*.6,0,.294,S.depth,S.base,S.top,.025,blue);
    part(vx,vy,0,0,S.half-.04,.2,.34,S.base,.012,CHROME);
    for(const u of [-1.45,1.45])for(const v of [-.16,.16])part(vx,vy,u,v,.035,.035,0,.34,.01,CHROME);
  },[S.half,S.depth,S.top]),subwaySeat:true,radius:Math.hypot(S.half,S.depth),seatRow:{x0:x-1.55,x1:x+1.55,y,fx:0,fy,h:S.top}};
  const back={...ROOM_MODEL(x,backY,(vx,vy)=>{
    for(let k=0;k<6;k++)part(vx,vy,-1.5+k*.6,0,.294,.05,S.top,S.back,.025,blue);
    for(const u of [-1.45,1.45])part(vx,vy,u,-fy*.025,.025,.025,0,S.back,.01,CHROME);
  }),box:boxAt(x,backY,1,0,S.half,.05,S.top,S.back),subwaySeatBack:true,radius:Math.hypot(S.half,.05)};
  return [seat,back];
}
function subwayPole(x,y){
  const height=SUBWAY_CABIN_HEIGHT,radius=.025;
  return {...ROOM_MODEL(x,y,(vx,vy)=>{
    drum(vx,vy,radius,0,height,CHROME);
    drum(vx,vy,.065,0,.018,CHROME);drum(vx,vy,.065,height-.018,height,CHROME);
  },[radius,radius,height]),subwayPole:true};
}
function subwayCabinLamp(x,y){
  const ceiling=SUBWAY_CABIN_HEIGHT,glass=(i,t,L)=>{BG[i]=C(WHITE,ceilLit()?13:CEIL_OFF_LAMP);set(i,' ',0);return true;};
  return {...ROOM_MODEL(x,y,(vx,vy)=>{
    coveRound(vx,vy,1,0,.9,.12,ceiling-.065,ceiling,.012,CHROME);
    coveRound(vx,vy,1,0,.86,.085,ceiling-.075,ceiling-.064,.004,glass);
  }),box:boxAt(x,y,1,0,.9,.12,ceiling-.075,ceiling),walk:true,overhead:true,subwayLamp:true};
}
function subwayCabinFloor(i,wx,wy,L,fp){
  const seam=coveGroove(wx,2.5,.012,fp),edge=facadeLine(Math.min(Math.abs(wy-1),Math.abs(wy-4)),.07,fp);
  BG[i]=C(GRAY,1.3+L*.28-seam*.6+edge*.7);set(i,' ',0);
}
// Wall-mounted stair handrails follow the nosing grade; brackets are solid metal.
function stationHandrail(side){
  const S=STATION_STAIRS,x=side<0?S.x0+.12:S.x1-.12,wall=side<0?S.x0:S.x1,y=(S.y0+S.y1)/2;
  const above=.9+S.rise/S.steps,z=yy=>above+S.rise*clamp((S.y1-yy)/(S.y1-S.y0),0,1);
  const points=[[S.y1+.3,z(S.y1)],[S.y1,z(S.y1)],[S.y0,z(S.y0)],[S.y0-.3,z(S.y0)]],parts=[];
  const add=(xx,yy,hl,hw,z0,z1)=>parts.push(boxAt(xx,yy,1,0,hl,hw,z0,z1));
  for(const yy of [S.y0+.4,S.y0+2,S.y1-2,S.y1-.4]){
    const h=z(yy),inward=side<0?1:-1;
    add(wall+inward*.008,yy,.02,.065,h-.18,h-.06);
    add(wall+inward*.065,yy,.075,.018,h-.09,h-.05);
    add(x,yy,.018,.018,h-.09,h-.005);
  }
  return {...ROOM_MODEL(x,y,(vx,vy)=>{
    for(let k=1;k<points.length;k++)rod(vx,vy+points[k-1][0]-y,points[k-1][1],vx,vy+points[k][0]-y,points[k][1],.025,GRAY,1.2);
    for(const b of parts)drawBox({...b,x:vx+b.x-x,y:vy+b.y-y},CHROME);
  }),box:boxAt(x,y,1,0,.025,(S.y1-S.y0)/2+.3,above,above+S.rise+.025),radius:(S.y1-S.y0)/2+.4,stationHandrail:{side,points,parts,x,wall}};
}
function stationFittings(){
  const ceiling=STATION_H,lamps=[];
  for(const x of [11.5,16,21,26,31,35.5])lamps.push(CEILING_BATTEN(x,9.5,4.2,ceiling));
  lamps.push(CEILING_BATTEN((STATION_STAIRS.x0+STATION_STAIRS.x1)/2,4,4.6,ceiling));
  return [stationHandrail(-1),stationHandrail(1),...lamps.map(p=>({...p,stationCeiling:true}))];
}
// a coil of rope lying flat on the floor, a sailor's coil: one rope spiralling in from its outer end, each turn lying
// against the last, its loose end trailing off into the room. One surface from one distance function (the spiral and
// the tail together), traced per cell, so the turns never overlap and it's lit and twisted continuously along its length.
const COIL = { r: 0.026, R0: 0.3, turns: 4.3 }, COIL_B = 2 * COIL.r; // (b: how far in each turn steps: one rope's width)
const COIL_TAIL = [[COIL.R0, 0], [COIL.R0 + 0.1, 0.18], [COIL.R0 + 0.04, 0.34], [COIL.R0 + 0.1, 0.46]];
function coilDist(x, y, z) { // distance to the rope's surface, and where along it: [d, along, round]
  const rho = Math.hypot(x, y), th = mod(Math.atan2(y, x), Math.PI * 2) / (Math.PI * 2), zc = z - COIL.r;
  let best = Infinity, along = 0, round = 0;
  const k0 = Math.round((COIL.R0 - rho) / COIL_B - th);
  for (let k = k0 - 1; k <= k0 + 1; k++) {
    const sp = clamp(th + k, 0, COIL.turns), rs = COIL.R0 - COIL_B * sp, a = sp * Math.PI * 2;
    const d = Math.hypot(x - rs * Math.cos(a), y - rs * Math.sin(a), zc) - COIL.r;
    if (d < best) { best = d; along = sp * Math.PI * 2 * (COIL.R0 - COIL_B * sp / 2); round = Math.atan2(zc, rho - rs); }
  }
  for (let k = 1; k < COIL_TAIL.length; k++) { // the loose end
    const [ax, ay] = COIL_TAIL[k - 1], [bx, by] = COIL_TAIL[k], ex = bx - ax, ey = by - ay, q = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1);
    const cx = ax + ex * q, cy = ay + ey * q, d = Math.hypot(x - cx, y - cy, zc) - COIL.r;
    if (d < best) { best = d; along = -(k - 1 + q) * 0.2; round = Math.atan2(zc, (x - cx) * -ey + (y - cy) * ex); }
  }
  return [best, along, round];
}
function rayCoil(ox, oy, oz, rx, ry, rz, b) { // sphere-traced through its bounding box; HIT.u, v, w: the point, local
  const qx = ox - b.x, qy = oy - b.y, n = Math.hypot(rx, ry, rz);
  let t0 = 0.01, t1 = Infinity;
  for (const [o, d, lo, hi] of [[qx, rx, -b.hl, b.hl], [qy, ry, -b.hw, b.hw], [oz, rz, b.z0, b.z1]]) {
    if (Math.abs(d) < 1e-12) { if (o < lo || o > hi) return -1; continue; }
    const a = (lo - o) / d, c = (hi - o) / d; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
  }
  if (t0 > t1) return -1;
  for (let t = t0, k = 0; k < 64 && t <= t1; k++) {
    const x = qx + rx * t, y = qy + ry * t, z = oz + rz * t, [d] = coilDist(x, y, z);
    if (d < Math.max(0.0008, 0.35 * t / projX)) { HIT.u = x; HIT.v = y; HIT.w = z; HIT.face = 0; return t; } // (half a cell thick at least, far off)
    t += Math.max(d, 0.0005) / n;
  }
  return -1;
}
const ROPE_COIL = (x, y) => ROOM_MODEL(x, y, (vx, vy) => {
  drawBox({ x: vx + 0.03, y: vy + 0.08, c: 1, s: 0, hl: COIL.R0 + COIL.r + 0.12, hw: COIL.R0 + COIL.r + 0.26, z0: 0, z1: 2 * COIL.r + 0.002 }, (i, t, L) => {
    const lx = HIT.u + 0.03, ly = HIT.v + 0.08, z = HIT.w, e = 0.002, [, along, round] = coilDist(lx, ly, z);
    const gx = coilDist(lx + e, ly, z)[0] - coilDist(lx - e, ly, z)[0], gy = coilDist(lx, ly + e, z)[0] - coilDist(lx, ly - e, z)[0], gz = coilDist(lx, ly, z + e)[0] - coilDist(lx, ly, z - e)[0];
    const gn = Math.hypot(gx, gy, gz) || 1, light = 0.18 + 0.82 * Math.max(0, (-gx * 0.35 + gy * 0.25 + gz * 0.9) / gn / 1.0); // (the tops of the turns catch the light, the grooves between them don't)
    const ridge = Math.max(0, Math.sin(round)), strand = fract(along / (COIL.r * 3) + round / Math.PI) < 0.3; // each turn a ridge, dark down its sides; the twist, faint
    BG[i] = C(WARM, (0.6 + 4 * ridge * ridge) * (0.7 + 0.3 * light) * (strand ? 0.88 : 1) + L * 0.08);
    return set(i, ' ', 0), true;
  }, rayCoil);
});
// a pet shop's cage on its stand: wire bars all round you can see through, a tray at the bottom, a little one inside
// (look, pose: its figure and pose key; h: its height, as built at scale 1)
const CAGE_BARS = (i, t, L) => {
  const f = HIT.face, edge = f >= 5 || fract((f <= 2 ? HIT.v : HIT.u) * 22) < 0.18 || HIT.w > 1.17 || HIT.w < 0.76;
  if (!edge) return false;
  BG[i] = C(GRAY, (2.5 + L * 0.35) * shadeFace(f)); return set(i, f >= 5 ? '#' : HIT.w < 0.76 ? '=' : '|', C(WHITE, L * 0.8)), true;
};
const petCage = (x, y, look, pose, h) => [BX(x, y, 0.42, 0.32, 0, 0.7, solid(BRICK, { top: '=', trim: 0.68 })), BX(x, y, 0.38, 0.28, 0.7, 1.2, CAGE_BARS),
  figProp(x, y, look, { z: 0.72, h: h / look.scale(+pose().slice(1)), pose, face: [0, 0], chat: false, light: 8 })];
// a solid shade: base colour, panel lines every `panel` metres on the sides, a trim at the top, `top` char on top
const solid = (base, { panel = 0, top = ' ', trim = 0, bright = 1 } = {}) => (i, t, L) => {
  const f = HIT.face;
  BG[i] = C(base, (1 + L * 0.35 * bright) * shadeFace(f));
  set(i, ' ', 0);
  if (f === 5) { BG[i] = C(base, (1.3 + L * 0.4 * bright)); return true; }
  if (trim && HIT.w > trim) { BG[i] = C(base, (1.5 + L * 0.4 * bright) * shadeFace(f)); return true; }
  const along = f <= 2 ? HIT.v : HIT.u;
  if (panel && t < 12 && Math.abs(fract(along / panel) - 0.5) < 0.06) BG[i] = C(base, Math.max(0.3, (0.6 + L * 0.2 * bright) * shadeFace(f)));
  return true;
};
const counterBox = (x,y,half,z1=1.05) => [FURNITURE_COUNTER(x,y,half,z1),FURNITURE_REGISTER(x-half*.6,y,z1)];
// a wire laundry cart on castors, heaped with somebody's washing (each garment its own colour, and it stays that colour:
// the old sprite picked a new one every frame, so the heap strobed)
const tableBox = (x, y, hl = 0.6, hw = 0.4) => [ROOM_MODEL(x,y,(vx,vy)=>drawFurnitureTable(vx,vy,hl,hw),[hl,hw,.78])];
const inBox = (b, x, y, pad) => { const qx = x - b.x, qy = y - b.y; return Math.abs(qx * b.c + qy * b.s) < b.hl + pad && Math.abs(-qx * b.s + qy * b.c) < b.hw + pad; };


// ---- new interiors' walls
function hotelRoomWall(i, u, uStep, z, d, mx, my, L) { // a window onto the city, its sky following the time of day
  const width = room.suite ? 2.65 : 1.6;
  if (my !== 0 || Math.abs(u - room.W / 2) > width || z < 0.9 || z > 2.3) return false;
  const du = u - room.W / 2;
  if (Math.abs(du) > width - 0.15 || z < 0.97 || z > 2.23 || Math.abs(du) < 0.04) { set(i, Math.abs(du) > width - 0.15 ? '|' : '=', C(GRAY, L)); BG[i] = C(WARM, 2); return true; } // frame
  if(room.exterior)homeView(i,u,z,'north');else viewOut(i,u,z,room.suite?22:14,18);return true; // six floors up, across the avenue
}
// Running-bond courses, shared by the brick and tile walls: both joints filter with distance.
function coursedJoint(u, z, course, stretcher, uStep, d) {
  const footprint = Math.max(uStep, d / projY);
  return Math.max(coveGroove(z, course, 0.02, d / projY), coveGroove(u + (Math.floor(z / course) & 1) * stretcher / 2, stretcher, 0.02, footprint));
}
function cafeWall(i, u, uStep, z, d, mx, my, L) { // a chalkboard menu behind the counter, warm brick elsewhere
  const board = room.def.keeper[0];
  if (my === 0 && Math.abs(u - board) < 2 && z > 1.4 && z < 2.5) {
    BG[i] = C(GRAY, 1);
    for (const [k, item] of ['ESPRESSO 3', 'LATTE 4', 'CROISSANT 3', 'COOKIE 2'].entries())
      if (wallText(i, u, uStep, z, d, item, board, 2.3 - k * 0.25, 0.15, 0.2, C(WHITE, 13), C(GRAY, 1))) return true;
    set(i, ' ', 0); return true;
  }
  if (z < 2.6) { set(i, ' ', 0); BG[i] = C(BRICK, 1.5 + L * 0.15 - 1.5 * coursedJoint(u, z, 0.125, 0.25, uStep, d)); return true; }
  return false;
}
// Tall timber bookcases round the walls; the right-hand run stops short of the till.
const BOOKS_CASE = { kind: 'books', timber: true, height: 2.15, levels: [0.15, 0.55, 0.95, 1.35, 1.75] };
const BOOKS_CASES = [BOOKS_CASE, { ...BOOKS_CASE, wall: 'left', from: 1.2, to: 6 }, { ...BOOKS_CASE, wall: 'right', from: 1.2, to: 4.3 }];
function noodleWall(i, u, uStep, z, d, mx, my, L) { // a steel backsplash behind real pots, red walls hung with signs
  if (my === 0 && mx < 11 && z < 1.4) {
    const seam=coveGroove(u,.6,.003,uStep);
    BG[i]=C(GRAY,2+L*.16-seam*.7);set(i,' ',0);return true;
  }
  if (z > 1.4 && z < 2.2 && fract(u / 2) < 0.3) { // hanging signs
    BG[i] = C(RED, 3); set(i, ' ', 0); return true;
  }
  set(i, ' ', 0); BG[i] = C(RED, 1 + L * 0.08); return true;
}
const GARAGE_DOOR = { half: 3, top: 2.24 };
// one cell of a painted surface: a solid block of colour
const solidCell = (i, base, k) => { BG[i] = C(base, k); set(i, ' ', 0); return true; };
// brickwork, its mortar fading into the brick with distance: k the brick's own level
function brickCell(i, u, z, fp, k, base = BRICK, w = .34, h = .13) {
  const row = Math.floor(z / h), at = u + (row & 1) * w / 2, near = fp < h * .7;
  const mortar = Math.max(coveGroove(z, h, .02, fp), coveGroove(at, w, .02, fp));
  return solidCell(i, base, k + (near ? hash(Math.floor(at / w), row, 61) * .9 : .45) - mortar * 1.3);
}
function garageWall(i, u, uStep, z, d, mx, my, L) { // painted blockwork, boards of tools, the roller door at the back
  const fp = Math.max(uStep, d / projY), at = Math.abs(u) - room.W / 2, light = L * .2;
  set(i, ' ', 0);
  if (my === 0 && Math.abs(at) < GARAGE_DOOR.half + .12 && z < GARAGE_DOOR.top + .36) {
    const edge = Math.abs(at) > GARAGE_DOOR.half;
    if (z > GARAGE_DOOR.top) BG[i] = C(GRAY, 1.5 + light + Math.sin((z - GARAGE_DOOR.top) / .36 * Math.PI) * 1.1); // the drum it rolls up on, in its housing
    else if (edge) BG[i] = fract((z + Math.abs(at)) / .3) < .5 ? C(YEL, 3 + light) : C(GRAY, .5); // striped guides
    else if (z < .07) BG[i] = C(GRAY, .4); // the rubber along its foot
    else if (z > 1.35 && z < 1.65 && Math.abs(fract(at + .5) - .5) < .34) BG[i] = C(day > .3 ? CYAN : BLUE, 1.5 + day * 5); // a row of lights
    else BG[i] = C(GRAY, 3 + light - coveGroove(z, .11, .022, fp) * 1.5);
    return true;
  }
  const back = my === 0, along = Math.abs(u), board = z > 1.02 && z < 2.12 && (back || fract(along / 3.2) > .22) && along > 1.15;
  if (board) {
    const w = .42, cell = Math.floor(along / w), a = (fract(along / w) - .5) * w, zz = z - 1.57, k = hash(cell, mx + my * 3, 77);
    if (z < 1.06 || z > 2.08) { BG[i] = C(BRICK, 2.2 + light); return true; } // the board's battens
    const tool = garageTool(a, zz, Math.floor(k * 6.4));
    BG[i] = tool ? C(tool, tool === GRAY ? 5 + light : 3.4 + light) : C(ORANGE, 1.5 + light * .7 - coveDetail(d, .05) * coveGroove(along, .05, .012, fp) * coveGroove(z, .05, .012, fp) * .9);
    return true;
  }
  const row = Math.floor(z / .2), mortar = Math.max(coveGroove(z, .2, .012, fp), coveGroove(along + (row & 1) * .2, .4, .012, fp));
  if (Math.abs(z - .95) < .03) BG[i] = C(YEL, 3.4 + light);
  else BG[i] = z < .95 ? C(BLUE, 1.7 + light - mortar * .5) : C(WHITE, 2.5 + light - mortar * .6);
  return true;
}
// what hangs at (a, z) from the middle of its place on the board: 0 for bare board, or the colour of that bit of tool
function garageTool(a, z, kind) {
  const x = Math.abs(a);
  if (kind === 0) return Math.abs(Math.hypot(a, z - .2) - .05) < .022 && z < .235 || x < .022 && z < .15 && z > -.2 || Math.hypot(a, z + .22) < .045 ? GRAY : 0; // a spanner
  if (kind === 1) return x < .11 && Math.abs(z - .2) < .04 ? GRAY : x < .02 && z < .16 && z > -.26 ? BRICK : 0; // a hammer
  if (kind === 2) return x < .035 && z > .03 && z < .24 ? RED : x < .012 && z <= .03 && z > -.22 ? GRAY : 0; // a screwdriver
  if (kind === 3) return z > .12 && z < .26 && x < .07 ? RED : z <= .12 && z > -.27 && a > -.07 && a < .07 - (.12 - z) * .2 ? GRAY : 0; // a saw
  if (kind === 4) return Math.abs(Math.hypot(a, z) - .13) < .03 ? BLUE : 0; // a coil of air line
  if (kind === 5) return x < .13 - Math.abs(z) * .1 && Math.abs(z) < .13 ? (Math.abs(z) < .1 && x < .09 ? YEL : GRAY) : 0; // a box of bits
  return 0;
}
function teaWall(i, u, uStep, z, d, mx, my, L) { // red and gold, with long hanging scrolls
  if (z > 0.8 && z < 2.4 && Math.abs(fract(u / 2.5) - 0.5) < 0.12) {
    BG[i] = C(WHITE, 3); set(i, ' ', 0); return true;
  }
  if (Math.abs(z - 2.5) < 0.05) { set(i, ' ', 0); BG[i] = C(YEL, 4 + L * 0.2); return true; }
  set(i, ' ', 0); BG[i] = C(RED, 1 + L * 0.1); return true;
}
// a few more room kinds' worth of props
const cabinet = (x, y, k, body) => ARCADE_CABINET(x, y, 0, 1, k, body); // an arcade machine, its screen to the room (built: leisure-fittings.js)


const homeLayout = r => r.def.home;
// Keep the café's body-width staff aisle and appliances tied to one worktop.
const CAFE_BAR={x:4.6,y:2.15,half:1.4,height:1,keeperY:1.45,espressoX:5.25,caseX:7.2,caseHalf:.7};
// Leave a real aisle between the back wall and cabinet; the clerk's whole
// projected silhouette also needs room behind it in oblique views.
const BACK_COUNTER_STAFF_Y=1.4,BACK_COUNTER_Y=2.05;
const ROOM_DEFS = {
  store: { grid: ['##########', '#........#', '#.SS..SS.#', '#........#', '#.SS..SS.#', '#........#', '#........#', '####DD####'],
    light: 1, floor: 'tile', ceil: 'strip', shelves: { kind: 'grocery', to: 8.64 }, sign: true, posters: true, keeper: [5, BACK_COUNTER_STAFF_Y],
    props: r => [...counterBox(5, BACK_COUNTER_Y, .95), standing(5, BACK_COUNTER_STAFF_Y, r.neon)] }, // fits between the shelf islands at x=4 and x=6 (the wall shelves stop where the right-hand fridges start)
  bar: { grid: boxRoom(12, 8, { '1,4': 'W', '3,4': 'W', '3,5': 'W', '3,6': 'W' }), wc: { x0: 1, y0: 5, x1: 3, y1: 7, sign: [1, 4, 1.5] }, light: 0.6, floor: 'wood', ceil: 'pendant', sign: true, neon: true, keeper: [6, BACK_COUNTER_STAFF_Y],
    props: r => {
      const p = [...counterBox(6, BACK_COUNTER_Y, 4, 1.1), standing(6, BACK_COUNTER_STAFF_Y, r.neon),
                 JUKEBOX(10.55, 5.5, -1, 0), ...toilet(1.6, 6.4, 1, porcelain),washbasin(1.35,5.45,1,0)];
      for (let x = 3; x <= 9; x += 1.5) { p.push(STOOL(x, 2.65, RED)); if (chance(barCrowd())) p.push(sitting(x, 2.7, shirt(), 0.6, true)); }
      p.push(r.neon===CYAN?BAR_MIRRORED_BACK_BAR(6,1,3.7,0,1,r.neon):BAR_BACK_BAR()); // near parts reject hidden shelf pixels first
      return p;
    } },
  diner: { grid: boxRoom(12, 8, { '1,3': 'W', '3,3': 'W', '3,1': 'W', '3,2': 'W' }), wc: { x0: 1, y0: 1, x1: 3, y1: 3, sign: [1, 3, 1.5] /* its door to the tables, not onto the end of the counter */ }, light: 1, floor: 'tile', ceil: 'strip', sign: false, keeper: [6, BACK_COUNTER_STAFF_Y], wall: dinerWall,
    props: r => {
      const p = [...counterBox(6, BACK_COUNTER_Y, 2), standing(6, BACK_COUNTER_STAFF_Y, WHITE), ...toilet(1.6, 1.4, -1, porcelain),washbasin(1.35,2.55,1,0)];
      p.push(KITCHEN_FLATTOP(10,1.4,1,.35,'burger'));
      for (const [x, y] of [[2.6, 5.6], [9.4, 4.2], [9.4, 6.2]]) { // (one table on the left, clear of the way to the washroom door)
        p.push(...tableBox(x, y));
        for (const s of [-0.95, 0.95]) { p.push(STOOL(x + s, y, RED)); if (chance(0.4)) p.push({ ...sitting(x + s, y - 0.02, shirt(), 0.6), face: [-Math.sign(s), 0] },
          KITCHEN_SETTING(x+s*.4,y,.78,{fx:-Math.sign(s),fy:0,meal:'burger'})); } // (on a stool, at the table)
      }
      return p;
    } },
  // the arcade: two rows of cabinets (each plays one of ARCADE_GAMES, see minigame-ui.js), and a prize counter by
  // the door where the clerk swaps tickets for prizes. Somebody's playing some of the machines.
  arcade: { grid: boxRoom(12, 9), light: 0.5, floor: 'carpet', ceil: 'dark', sign: true, wall: arcadeWall, keeper: [10.2, 6.15],
    props: r => {
      const p = [...counterBox(10.2, 6.8, 0.85), standing(10.2, 6.15, MAG)];
      let n = 0;
      for (const [xs, y] of [[[2, 3.5, 5, 6.5, 8, 9.5], 2.2], [[2.2, 3.7, 8.3, 9.8], 5.2]]) for (const x of xs) { // an aisle in from the door
        const k = n % 4, body = [MAG, BLUE, RED, GREEN][(n * 3 + 1) % 4], busy = chance(0.3);
        p.push({ ...cabinet(x, y, k, body), game: ARCADE_GAMES[n++ % ARCADE_GAMES.length], cx: x, cy: y, busy });
        if (busy) p.push(standing(x, y + 0.7, shirt()));
      }
      return p;
    } },
  laundry: { grid: boxRoom(10, 7), light: 1, floor: 'tile', ceil: 'strip',
    props: r => [BENCHP(2.8, 3.6, 0, -1), LAUNDRY_CART(7.6, 4.6),
      KITCHEN_SERVICE_COUNTER(5.7, 3.3, 0.9, 0.35, 0.85, WHITE, STONE), // the folding table
      ...(tod > 7 && tod < 23 || chance(0.3) ? [sitting(2.8, 3.58, shirt(), 0.45)] : [])] }, // (somebody waiting on a load, mostly in the day)
  cinema: { grid: boxRoom(14, 12), light: 0.3, floor: 'carpet', ceil: 'dark', wall: cinemaWall,
    props: r => {
      const p = [];
      for (const y of [5, 6.5, 8, 9.5]) for (const cx of [4.2, 9.8]) { // two blocks of seats, an aisle up the middle from the door
        p.push({ ...CINEMA_ROW(cx, y, 1.75), seatRow: { x0: cx - 1.5, x1: cx + 1.5, y, fx: 0, fy: -1 } });
        if (chance(0.7)) p.push(sitting(cx - 1.4 + Math.random() * 2.8, y + 0.05, shirt(), 0.45, true));
      }
      return p;
    } },
  // the hotel lobby: the desk, the lift up to the roof, the restrooms off to one side
  hotel: { rent: true, grid: ['#####EE#######', '#.........W..#', '#.........W..#', '#.........W..#', '#.........WW.#', '#............#', '#............#', '######DD######'],
    wc: { x0: 11, y0: 1, x1: 13, y1: 4, sign: [11, 4, 11.5] }, light: 0.9, floor: 'wood', ceil: 'pendant', sign: true, signAt: 2.6, wall: hotelWall,
    keeper: [3.2, 2.0], ex: 6,
    props: r => [...HOTEL_RECEPTION_DESK(3.2,2.6,1.3,.35,1.1), standing(3.2, 2.0, r.neon), POT_PLANT(1.4, 1.4),
                 POT_PLANT(9.4, 1.4), POT_PLANT(12.3, 6.2, 1.4), standing(8, 4, shirt()), ...toilet(11.6, 1.4, -1, porcelain), washbasin(12.55, 1.3, 0, 1)] },
  apts: { grid: boxRoom(8, 7, { '3,0': 'E', '4,0': 'E' }), light: 0.7, floor: 'tile', ceil: 'pendant', wall: aptsWall, ex: 4,
    props: r => [POT_PLANT(6.6, 5.4), ...(chance(0.6) ? [standing(2.2, 4.4, shirt())] : [])] },
  // the gym: treadmills along the back, the ring in the far corner (gym.js) with whoever's next on the card warming up
  // in it, the weights by the door, and the trainer at the front desk
  gym: { grid: boxRoom(16, 11), light: 1, floor: 'rubber', ceil: 'strip', sign: true, wall: gymWall, keeper: [3, 7.3],
    props: r => {
      const foe = nextBoxer(), fx = GYM_RING.x + 1.1, fy = GYM_RING.y - 1.1;
      const p = [WEIGHT_RACK(10.6, 9.6), WEIGHT_RACK(12.9, 9.6), BOXING_RING(GYM_RING.x, GYM_RING.y),
        KITCHEN_SERVICE_COUNTER(3, 7.95, 1.1, 0.3, 1.05, GRAY, GRAY), GYM_HEAVY_BAG(13.6, 8, r.def.height || 3), // the front desk, and the bag
        figProp(3, 7.3, figAnyone(RED, { top: 'tee', bot: 'pants' }), { face: [0, 1] }), // the trainer
        figProp(fx, fy, figAnyone(foe.trunks[0], { top: 'tank', bot: 'shorts' }), { z: GYM_RING.top, face: [-1, 1], chat: false, // the next fighter, in their corner
          pose: () => (Math.floor(T * 3) & 1) ? 'run1' : 'run5' })]; // (bouncing on their toes)
      for (const x of [2, 4, 6, 8]) {
        p.push(TREADMILL(x, 2.75));
        if (chance(0.7)) { const k = Math.random() * 2, s = shirt(); // running in place
          p.push(figProp(x, 2.55, figAnyone(s, { top: pick(['tee', 'tank']), bot: 'shorts' }), { z: 0.2, face: [0, -1], chat: false, pose: () => 'run' + (Math.floor(T * 9 + k * 4) & 7) })); }
      }
      return p;
    } },
  barber: { grid: boxRoom(10, 7), light: 1, floor: 'tile', ceil: 'strip', sign: true, wall: barberWall, keeper: [3.6, 1.9],
    props: r => {
      const p = [standing(3.6, 1.9, WHITE),
                 BARBER_POLE(1.3, 5.5)];
      for (const x of [2.5, 5, 7.5]) {
        p.push(BARBER_CHAIR(x, 1.8));
        if (chance(0.6)) p.push(sitting(x, 1.85, shirt(), 0.45, true));
      }
      return p;
    } },
  // the hospital's emergency waiting room: a triage desk with a nurse, rows of seats with people waiting, two
  // curtained bays with beds along the right-hand wall, EMERGENCY over everything. (The nurse is where healing would
  // go, if you could get hurt.)
  hospital: { grid: boxRoom(14, 10), light: 1, floor: 'tile', ceil: 'strip', wall: hospitalWall, keeper: [6, 1.9],
    props: r => {
      const p = [...counterBox(6, 2.6, 2, 1.1), standing(6, 1.9, CYAN), standing(4.7, 1.6, WHITE)]; // the nurse, a doctor behind
      for (const [x, y] of [[3, 5.6], [8.4, 5.6], [3, 7.2], [8.4, 7.2]]) { // the waiting room seats, facing the desk
        p.push(BENCHP(x, y, 0, -1));
        if (chance(0.55)) p.push(sitting(x - 0.4, y + 0.02, shirt(), 0.45, true));
        if (chance(0.4)) p.push(sitting(x + 0.45, y + 0.02, shirt(), 0.45, true));
      }
      for (const y of [2.2, 4.4]) { // the bays: a bed with white sheets and a pillow, a curtain either side
        p.push(BX(11.6, y, 0.95, 0.42, 0.45, 0.62, (i, t, L) => { const f = HIT.face; BG[i] = C(WHITE, (2 + L * 0.3) * shadeFace(f));
          return set(i, f === 5 ? (HIT.u > 0.6 ? '@' : '~') : f === 1 || f === 2 ? '#' : '_', C(f === 5 ? WHITE : GRAY, L)), true; }));
        p.push(BX(11.6, y, 0.85, 0.32, 0, 0.45, solid(GRAY, { panel: 0.4 })));
        for (const cy of [y - 0.95, y + 0.95]) p.push(BX(12.35, cy, 0.5, 0.02, 0.2, 1.95, (i, t, L) => { // a curtain, drawn back to the wall
          BG[i] = C(CYAN, 1.5 + L * 0.12); return set(i, HIT.w > 1.86 ? 'o' : fract(HIT.u * 5) < 0.5 ? '|' : ' ', C(CYAN, L * 0.7)), true; }));
      }
      p.push(SEAT(11.3, 2.2, -1, 0, 0.62), SEAT(11.3, 4.4, -1, 0, 0.62)); // (on the edge of a bed)
      if (chance(0.6)) p.push({ ...sitting(11.3, 4.4, shirt(), 0.62), face: [-1, 0] }); // someone waiting to be seen
      p.push(BX(1.5, 8.4, 0.3, 0.3, 0, 1.4, solid(BLUE, { top: 'o', trim: 1.35 }))); // a water cooler by the door
      return p;
    } },
  bank: { grid: boxRoom(14, 9), light: 1, floor: 'marble', ceil: 'pendant', sign: true, wall: bankWall, keeper: [7, 1.5],
    props: r => [BX(7, 2.4, 4.5, 0.35, 0, 1.1, solid(WHITE, { panel: 1.5, trim: 1.04, top: '=' })),
                 BX(7, 2.3, 4.5, 0.03, 1.1, 1.95, (i, t, L) => { BG[i] = C(CYAN, 1); return set(i, Math.abs(fract(HIT.u / 1.5) - 0.5) > 0.47 ? '|' : ' ', C(GRAY, L)), true; }), // the glass
                 standing(3.5, 1.5, BLUE), standing(7, 1.5, BLUE), standing(10.5, 1.5, BLUE), standing(12.3, 6, GRAY)] },
  // karaoke: the stage and its screen, the crowd on the floor, the toilets in the back corner
  karaoke: { grid: ['##############', '#.........W..#', '#.........W..#', '#.........WW.#', '#............#', '#............#', '#............#', '#............#', '######DD######'],
    wc: { x0: 11, y0: 1, x1: 13, y1: 3, sign: [11, 3, 11.5] }, light: 0.45, floor: 'carpet', ceil: 'disco', wall: karaokeWall,
    props: r => {
      const p = [KARAOKE_STAGE_PLATFORM(r.neon), KARAOKE_MONITOR(6, 2.66, KARAOKE.stage.top), KARAOKE_SCREEN(1), ...toilet(11.6, 1.4, -1, porcelain), washbasin(12.55, 1.3, 0, 1),
                 figProp(6, 2.25, figAnyone(r.neon, { mic: true, top: pick(['dress', 'tee', 'jacket']) }), { z: 0.3, face: [0, 1], pose: 'sing', chat: false, light: 14 }), // giving it everything, to the room
                 KARAOKE_SPEAKER(3.5, 2.3), KARAOKE_SPEAKER(8.5, 2.3)];
      const seats = [...couch(3.2, 6.3, 1.1, 0, -1, MAG), ...couch(10.0, 6.3, 1.1, 0, -1, MAG), ...[3.0, 4.6, 7.4, 9.0].map(x => POUF(x, 4.4, r.neon, 0, -1))];
      p.push(...fillSeats(seats, barCrowd()));
      return p;
    } },
  petshop: { grid: boxRoom(10, 8), light: 0.8, floor: 'tile', ceil: 'strip', sign: true, wall: petWall, keeper: [5, BACK_COUNTER_STAFF_Y],
    props: r => [...counterBox(5, BACK_COUNTER_Y, 1.6), standing(5, BACK_COUNTER_STAFF_Y, r.neon),
                 ...petCage(2.2, 4, KITTEN_LOOK, () => fract(T / 6 + 0.4) < 0.04 ? 'f1' : 'f0', 0.5), ...petCage(7.8, 4, dogLook(WARM), () => 'f' + (5 + ((T * 4) & 1)), 0.5),
                 figProp(4.2, 5.3, dogLook(BRICK), { h: 1.22 / 2, pose: () => 'f' + (5 + ((T * 2) & 1)), face: [0, 0], chat: false, light: 6 })] }, // a kitten, a puppy, and the shop dog
  florist: { grid: boxRoom(10, 7), light: 1, floor: 'tile', ceil: 'strip', shelves: { kind: 'florist', timber: true }, sign: true, glyphs: '*@&%', wall: floristWall, keeper: [5, BACK_COUNTER_STAFF_Y],
    props: r => {
      const p = [...counterBox(5, BACK_COUNTER_Y, 1.6), standing(5, BACK_COUNTER_STAFF_Y, r.neon)];
      for (let k = 0; k < 7; k++) {
        const x = 1.5 + Math.random() * 7, y = 2.8 + Math.random() * 2.6, bloom = ITEM_COL[k & 7];
        p.push(chance(0.5) ? POT_PLANT(x, y, 0.9 + Math.random() * 0.6, x * 7 + y, false) : BOUQUET(x, y, bloom)); // (scattered at random: they don't block, so they can't wall off the counter)
      }
      return p;
    } },
  station: { grid: STATION_GRID, light: 1, floor: 'station', ceil: 'strip', wall: stationWall, block: (x, y) => y > ST_TRACK - 0.8, stairs: STATION_STAIRS, height: STATION_H,
    props: r => {
      const p = [...stairSteps(STATION_STAIRS),...stationFittings(),...subwayTrackProps()];
      for (const x of [15.5, 20.5, 25.5, 30.5]) p.push(BENCHP(x, 7.5, 0, 1)); // against the back wall
      for (let k = 0; k < 4; k++) p.push(standing(14 + Math.random() * 20, 9 + Math.random() * 1.6, shirt()));
      return p;
    } },
  train: { grid: boxRoom(22, 5, {}, false), height: SUBWAY_CABIN_HEIGHT, light: 1, floor: 'train', ceil: 'strip', wall: trainWall,
    props: r => {
      const p = [];
      for (const x of [3, 8, 13, 18]) for (const y of [1.3, 3.7]) {
        p.push(...subwayBench(x,y));
        if (chance(0.35)) p.push({ ...sitting(x - 1 + Math.random() * 2, y + (y < 2 ? 0.03 : -0.03), shirt(), SUBWAY_SEAT.top), face: [0, y < 2 ? 1 : -1] });
      }
      for (const x of [5.5, 10.5, 15.5]) p.push(subwayPole(x, 2.5));
      for(const x of [3,8,13,18])for(const y of [1.8,3.2])p.push(subwayCabinLamp(x,y));
      return p;
    } },
  // the cafe: the counter and its pastry case, five tables, and the toilet through the door in the back corner
  cafe: { grid: ['#############', '#........W..#', '#........W..#', '#........WW.#', '#...........#', '#...........#', '#...........#', '#####DD######'],
    wc: { x0: 10, y0: 1, x1: 12, y1: 3, sign: [10, 3, 10.5] }, light: 0.9, floor: 'wood', ceil: 'pendant', sign: false, wall: cafeWall, keeper: [CAFE_BAR.x, CAFE_BAR.keeperY],
    props: r => {
      const b=CAFE_BAR,p = [...counterBox(b.x,b.y,b.half,b.height), standing(b.x,b.keeperY,r.neon), ...toilet(10.6, 1.4, -1, porcelain), washbasin(11.55, 1.3, 0, 1), POT_PLANT(11.4, 6.2, 1.4),
        KITCHEN_ESPRESSO(b.espressoX,b.y), KITCHEN_FOOD_CASE(b.caseX,b.y,b.caseHalf,.3,1.05,'bakery')];
      for (const [x, y] of [[2.2, 4.4], [5, 3.7], [7.8, 4.4], [2.2, 6.4], [7.8, 6.4]]) { // a clear way in and a full approach in front of the bar
        p.push(...tableBox(x, y, 0.4, 0.4), ...homeChair(x + 0.7, y, -1, 0, BRICK), ...homeChair(x - 0.7, y, 1, 0, BRICK),
          KITCHEN_SETTING(x+.2,y,.78,{fx:-1,fy:0,meal:'coffee'}),KITCHEN_SETTING(x-.2,y,.78,{fx:1,fy:0,meal:'coffee'}));
        if (chance(0.55)) p.push({ ...sitting(x + 0.7, y, shirt(), 0.48), face: [-1, 0] }); // (facing their table)
        if (chance(0.3)) p.push({ ...sitting(x - 0.7, y, shirt(), 0.48), face: [1, 0] });
      }
      return p;
    } },
  books: { grid: ['##########', '#........#', '#.SS..SS.#', '#.SS..SS.#', '#........#', '#........#', '####DD####'],
    light: 0.8, floor: 'wood', ceil: 'pendant', sign: true, glyphs: '|]|[', shelves: BOOKS_CASES, keeper: [7.8, 4.6],
    props: r => [...counterBox(7.8, 5.1, 0.9), standing(7.8, 4.6, r.neon),
      ...armchair(2.2, 5, 0, 1, RED), // a reading chair
      ...(chance(0.5) ? [standing(4.5, 4.3, shirt())] : [])] },
  // the noodle bar: one long counter in front of the open kitchen, stools along it, a narrow WC past its far end
  noodle: { grid: ['###############', '#..........W..#', '#..........W..#', '#..........W..#', '#.............#', '#..........WWW#', '######DD#######'],
    wc: { x0: 12, y0: 1, x1: 14, y1: 5, sign: [11, 3, 3.5] }, light: 0.75, floor: 'tile', ceil: 'lantern', sign: true, signAt: 6, wall: noodleWall, keeper: [6, 1.4],
    props: r => {
      const p = [FURNITURE_COUNTER(6,2,4.6,1), standing(6, 1.4, WHITE), standing(3.5, 1.4, WHITE),
        KITCHEN_POT_STOVE(9.55,1.35),KITCHEN_POT_STOVE(10.4,1.35),
        ...toilet(12.6, 1.4, -1, porcelain), washbasin(13.68, 3.3, -1, 0)];
      for (let x = 2; x <= 10; x += 1.35) { p.push(STOOL(x, 2.65, BRICK)); if (chance(0.5)) p.push(sitting(x, 2.7, shirt(), 0.6, true),KITCHEN_SETTING(x,2.03,1,{meal:'soup'})); }
      return p;
    } },
  garage: { grid: boxRoom(14, 10), light: 0.85, floor: 'concrete', ceil: 'strip', sign: true, wall: garageWall, keeper: [6.5, 6.4],
    props: r => [ // (the lift, the car up on it, the bench and the tyres: workshop-dressing.js)
      GARAGE_LIFT_POST(4.3, 4, 1), GARAGE_LIFT_POST(8.7, 4, -1), GARAGE_LIFTED_CAR(6.5, 4, r.neon === RED ? BLUE : RED),
      GARAGE_TYRES(11.8, 2.2), GARAGE_BENCH(2.2, 8.2), standing(6.5, 6.4, BLUE)] },
  // the tea house: mahjong at four tables, tea from the counter, the toilet in the back corner
  tea: { grid: ['##############', '#.........W..#', '#.........W..#', '#.........WW.#', '#............#', '#............#', '#............#', '#............#', '######DD######'],
    wc: { x0: 11, y0: 1, x1: 13, y1: 3, sign: [11, 3, 11.5] }, light: 0.7, floor: 'wood', ceil: 'lantern', sign: true, signAt: 6, wall: teaWall, keeper: [6, BACK_COUNTER_STAFF_Y],
    props: r => {
      const p = [...counterBox(6, BACK_COUNTER_Y, 1.4), standing(6, BACK_COUNTER_STAFF_Y, RED), ...toilet(11.6, 1.4, -1, porcelain), washbasin(12.55, 1.3, 0, 1), POT_PLANT(12.3, 7.2, 1.5)];
      for (const [x, y] of [[3, 4], [9, 4], [3, 6.8], [9, 6.8]]) {
        p.push(MAHJONG_TABLE(x, y)); // felt, tile walls, hands and discards
        for (const [ox, oy] of [[-0.75, 0], [0.75, 0], [0, 0.75], [0, -0.75]]) { // (round the table)
          p.push(...homeChair(x + ox, y + oy, -ox / 0.75, -oy / 0.75, BRICK));
          if (chance(0.6)) p.push({ ...sitting(x + ox, y + oy, shirt(), 0.48), face: [-ox / 0.75, -oy / 0.75] });
        }
      }
      return p;
    } },
  // self storage: corridors of orange roll-up doors ('L', 2.6m locker blocks), an attendant by the door
  storage: { grid: ['##############', '#............#', '#.LL.LL.LL.L.#', '#.LL.LL.LL.L.#', '#............#', '#.LL.LL.LL.L.#',
                    '#.LL.LL.LL.L.#', '#............#', '#............#', '######DD######'],
    light: 0.85, floor: 'concrete', ceil: 'strip', keeper: [11.5, 7.15],
    props: r => [KITCHEN_SERVICE_COUNTER(11.5, 7.75, 1.1, 0.3, 1.05, GRAY, GRAY), standing(11.5, 7.15, ORANGE)] },
  // the cell block (jail.js): your cell in a row of three, real bars across its front, a corridor with a guard
  // pacing it, three more cells across the way. You only ever stand in yours (the guard lets you out)
  jail: { grid: JAIL_GRID, light: 0.95, floor: 'jail', ceil: 'jail', wall: jailWall, block: jailBlock, props: jailProps },
  // the lighthouse: whitewashed stone, little deep-set windows on the sea, the keeper at his desk, and a spiral
  // staircase winding up through the middle to the lamp room
  lighthouse: { grid: boxRoom(8, 8), light: 0.55, floor: 'concrete', ceil: 'dark', wall: lighthouseWall, keeper: [6.2, 2.2],
    props: r => [
      BX(6.2, 1.5, 0.8, 0.35, 0, 0.8, solid(BRICK, { panel: 0.5, top: '=' })), // the desk, the logbook open on it
      BX(6.0, 1.45, 0.22, 0.15, 0.8, 0.84, (i, t, L) => { BG[i] = C(WHITE, 3 + L * 0.2); return set(i, HIT.face === 5 ? '~' : '-', C(GRAY, L * 0.7)), true; }),
      standing(6.2, 2.2, BLUE),
      BX(4, 3.6, 0.09, 0.09, 0, 2.6, solid(GRAY, { panel: 0.3 })), // the newel post
      ...Array.from({ length: 12 }, (_, k) => { // the steps, a quarter turn every three
        const th = k / 12 * Math.PI * 2, c = Math.cos(th), s_ = Math.sin(th);
        return BX(4 + c * 0.55, 3.6 + s_ * 0.55, 0.45, 0.16, k * 0.2, k * 0.2 + 0.06, solid(GRAY, { top: '=' }), c, s_);
      }),
      ROPE_COIL(1.4, 1.4), // a coil of rope
    ] },
  // the lamp room: glass all round, the sea and the sky outside, the great lens turning in the middle
  // inside a portapotty on a building site: blue plastic, a vent of daylight, a steel bowl, somebody's number
  potty: { grid: boxRoom(4, 4), light: 0.55, floor: 'rubber', ceil: 'dark', wall: pottyWall, height: 2.3,
    props: r => [...toilet(2, 1.45, -1),
ROOM_MODEL(2.88, 1.6, (vx, vy) => { // the paper (one sad roll) on its holder
        BXD(vx + .09, vy, .02, .1, .72, .92, solid(GRAY)); coveTube(vx, vy - .06, .82, vx, vy + .06, .82, .055, WHITE); BXD(vx - .05, vy, .004, .05, .66, .82, solid(WHITE));
      })] },
  lamproom: { grid: boxRoom(6, 6, {}, false), light: 0.45, floor: 'concrete', ceil: 'dark', wall: lampRoomWall,
    props: r => [
      LIGHTHOUSE_LENS(3, 3),
    ] },
  // a car lot's showroom: polished floor, three cars on display, the salesman at his desk
  showroom: { grid: boxRoom(12, 9), light: 1, floor: 'marble', ceil: 'strip', sign: true, signAt: 2.6, keeper: [9.6, 2.2],
    props: r => [SMALL_DESK(9.6, 1.5, 1.0, 0.35, 0.8, 0, -1, GRAY), standing(9.6, 2.2, BLUE),
      ...[[2.5, 3.5, GREEN], [5.6, 5.4, BLUE], [2.6, 7.0, RED]].flatMap(([x, y, col]) => showCar(x, y, col))] },
  // an estate agent's: listings in the window, a desk
  realty: { grid: boxRoom(9, 7), light: 0.9, floor: 'carpet', ceil: 'pendant', sign: true, signAt: 2.6, wall: realtyWall, keeper: [4.5, 2.0],
    props: r => [SMALL_DESK(4.5, 1.4, 1.2, 0.35, 0.8, 0, -1, BRICK), standing(4.5, 2.0, GREEN),
      POT_PLANT(1.3, 1.3, 1.2), BENCHP(7.2, 4.6, -1, 0)] },
  home: homeDef(...HOME_ROOM_SIZE.home_studio, 0), loft: homeDef(...HOME_ROOM_SIZE.home_loft, 1), bellehome: homeDef(...HOME_ROOM_SIZE.home_belle, 2),
  hotelroom: { grid: boxRoom(6, 5), light: 0.65, floor: 'wood', ceil: 'pendant', wall: hotelRoomWall,
    props: r => [
      BX(1.85, 2.15, 1.0, 0.75, 0, 0.55, (i, t, L) => { // the bed: white sheets, a red blanket over the foot
        const f = HIT.face, blanket = HIT.u > -0.1;
        BG[i] = C(blanket ? RED : WHITE, (blanket ? 2 : 3) + L * 0.25 * shadeFace(f));
        return set(i, f === 5 && !blanket ? '~' : f === 5 ? ' ' : '-', C(blanket ? RED : GRAY, L * 0.6)), true;
      }, 0, 1),
      BX(1.85, 1.1, 0.8, 0.05, 0, 1.15, solid(BRICK, { panel: 0.4 })), // headboard
      BX(3.25, 1.3, 0.25, 0.22, 0, 0.55, solid(BRICK, { top: '=' })), // nightstand
      BX(3.25, 1.3, 0.08, 0.08, 0.55, 0.85, (i, t, L) => { BG[i] = C(WARM, 8); return set(i, '#', C(YEL, 15)), true; })] }, // and its lamp
};
const plantCol = (c, row, L) => C(row === 3 ? BRICK : GREEN, L);

function makeRoom(kind, extra = {}, rolls = null) {
  if (rolls === null && gridCan()) rolls = Math.floor(Math.random() * 2 ** 32);
  if (rolls === null) return buildRoom(kind, extra);
  const real = Math.random; Math.random = gridRolls(rolls); // (who's in and what's on the tables can be had again, by another thread: render-furniture.js)
  try { const r = buildRoom(kind, extra); r.rolls = rolls; GRID_MADE.set(r, r.props.slice()); return r; } finally { Math.random = real; }
}
function buildRoom(kind, extra) {
  const def = kind==='hotelroom'?(extra.suite?ROOM_DEFS.hotelSuite:extra.lobby?.word==='MOTEL'?ROOM_DEFS.motelRoom:ROOM_DEFS.hotelroom):ROOM_DEFS[kind], r = { neon: MAG, word: '', ...extra, kind, def, grid: def.grid, W: def.grid[0].length, H: def.grid.length };
  r.menu = MENU_ITEMS[MENUS[r.word] ?? 5];
  r.props = def.props(r);
  dressStaff(r); // (whoever is behind the counter, dressed for the trade: staff-dress.js)
  const authoredProps = r.props.length;
  r.props.push(...shopGondolas(r), ...shopWallShelves(r)); // shelf islands ('S' cells) and back-wall shelves are built: shop-gondolas.js
  if(def.wc){
    const frames=bathroomSurrounds(r);r.props.push(...frames);
    r.bathroomDoors=frames.map((frame,index)=>BATHROOM_POCKET_DOOR(r,frame.bathroomOpening,index));
    r.props.push(...r.bathroomDoors);
  }
  r.props.push(...bathroomAccessories(r), ...shopDoorProps(r)); // (the way out, glazed: shop-doors.js)
  if(kind==='hotelroom')r.props.push(...hotelRoomTrim(r));
  if(kind==='hotel')r.props.push(...hotelLobbyPanelling(r));
  if(def.ceil==='lantern')r.props.push(...restaurantCeilingLanterns(r));
  if (def.home) {
    r.props.push(...homeSkirting(r),...homeCornices(r));
    r.props.push(...homePanelling(r));
    r.homeStructuralProps = r.props.slice(authoredProps);
    r.props.push(...workshopProps(r),...furnishingProps(r));
  }
  if(def.home||['hotelroom','lighthouse','lamproom'].includes(kind)){
    const host=r.lobby||r;r.exterior=homeExterior({...r,cell:host.cell,ret:host.ret});
    if(kind==='lighthouse'||kind==='lamproom')r.exterior={x0:LIGHTHOUSE.x-LIGHTHOUSE.r,x1:LIGHTHOUSE.x+LIGHTHOUSE.r,y0:LIGHTHOUSE.y-LIGHTHOUSE.r,y1:LIGHTHOUSE.y+LIGHTHOUSE.r,up:kind==='lamproom'?2.8:0,faces:{}};
    if(kind==='hotelroom'&&!r.suite&&r.lobby?.word==='MOTEL')r.exterior.up=.02;
  }
  return r;
}

// subway trains: arrive (6s), stand with doors open (12s), leave (6s), then the tunnel is empty until the next one
const TRAIN_CYCLE = 45;
const trainPhase = r => net.on && NET_FEATURES.clock ? mod((dayNum * 24 + tod) * 20, TRAIN_CYCLE) : mod(T - r.t0, TRAIN_CYCLE);
function trainX(r) {
  const p = trainPhase(r);
  if (p < 6) return -22 + 45 * (1 - (1 - p / 6) ** 2);
  if (p < 18) return 23;
  if (p < 24) return 23 + 60 * ((p - 18) / 6) ** 2;
  return null;
}
const trainStopped = r => { const p = trainPhase(r); return p >= 6 && p < 18; };

// The car and its door pockets share one permanent fitted opening at every stop.
const SUBWAY_CAR={hl:4.1,hw:1.4,spacing:8.6,bottom:-.28,roof:3,floor:.02,head:2.4,
  doors:[-2.6,0,2.6],halfDoor:.5,leafHalf:.25,travel:.54,doorTime:.85,windowLo:1.15,windowHi:2.1};
function trainDoorAmount(r){
  const p=trainPhase(r);if(p<6||p>=18)return 0;
  const q=Math.min(clamp((p-6)/SUBWAY_CAR.doorTime,0,1),clamp((18-p)/SUBWAY_CAR.doorTime,0,1));
  return q*q*(3-2*q);
}
const trainShade = (_open,k) => (i,t,L) => {
  const S=SUBWAY_CAR,f=HIT.face,u=HIT.u,w=HIT.w,side=f===3||f===4,fp=t/projY;
  // The aperture exists even while moving. The leaves below close it.
  if(side&&w>S.floor-.04&&w<S.head+.07&&S.doors.some(d=>Math.abs(u-d)<S.halfDoor+.02))return false;
  let base=GRAY,level=(2.5+L*.35)*shadeFace(f);
  if(f===5)level-=coveGroove(u,.5,.012,fp)*.7;
  else if(f<=2){
    if(w>1.65&&w<2.6&&Math.abs(HIT.v)<1){base=CYAN;level=2+L*.16;}
    else if((k===1&&f===1||k===-1&&f===2)&&w>.65&&w<1&&Math.abs(Math.abs(HIT.v)-.9)<.15){base=WHITE;level=14;}
  }else if(w>.85&&w<1.05){base=ORANGE;level=3+L*.4;}
  else if(w>1.2&&w<2.25&&(Math.abs(u)>1.1&&Math.abs(u)<1.5||Math.abs(u)>3.72&&Math.abs(u)<3.98)){
    const frame=Math.abs(w-1.2)<.035||Math.abs(w-2.25)<.035;
    base=frame?GRAY:CYAN;level=frame?2+L*.3:1.6+L*.16+(w-1.2)*.5;
  }
  BG[i]=C(base,level);set(i,' ',0);return true;
};
const subwayPaint=(base,level=2)=>(i,t,L)=>{BG[i]=C(base,(level+L*.28)*shadeFace(HIT.face));set(i,' ',0);return true;};
const SUBWAY_MODELS=new Map();
function subwayTrainModel(k){
  if(SUBWAY_MODELS.has(k))return SUBWAY_MODELS.get(k);
  const S=SUBWAY_CAR,parts=[],metal=subwayPaint(GRAY),dark=subwayPaint(GRAY,.8);
  const add=(role,u,v,hl,hw,z0,z1,shade,extra={},slide=0)=>parts.push({box:{...boxAt(u,v,1,0,hl,hw,z0,z1),subwayRole:role,...extra},shade,slide});
  add('body',0,0,S.hl,S.hw,S.bottom,S.roof,trainShade(false,k));
  add('floor',0,0,S.hl-.05,1.32,S.floor-.12,S.floor,subwayPaint(GRAY,1));
  add('interior-wall',0,1.02,S.hl-.1,.025,S.floor,S.roof-.12,subwayPaint(WARM,2.2));
  add('interior-seat',0,.72,1.65,.22,S.floor+.36,S.floor+.45,subwayPaint(BLUE));
  add('interior-seat-back',0,.94,1.65,.035,S.floor+.45,S.floor+.95,subwayPaint(BLUE));
  for(const u of [-1.2,1.2])add('seat-support',u,.72,.045,.17,S.floor,S.floor+.36,dark);
  for(const side of [-1,1])for(const door of S.doors){
    const meta={subwaySide:side,subwayDoor:door},v=side*(S.hw-.025);
    for(const sign of [-1,1]){
      add('door-jamb',door+sign*(S.halfDoor+.035),v,.045,.045,S.floor-.04,S.head+.11,metal,meta);
      // Lined pockets are between the outer skin and the cabin: the leaves never disappear.
      add('door-pocket',door+sign*.79,side*1.30,.26,.018,S.floor,S.head,metal,meta);
      const shade=(i,t,L)=>{
        const z=HIT.w,f=HIT.face;
        if((f===3||f===4)&&Math.abs(HIT.u)<.14&&z>S.windowLo&&z<S.windowHi)return false;
        const seal=HIT.u*sign<-.232,stripe=z>.85&&z<1.05;
        BG[i]=C(seal?GRAY:stripe?ORANGE:GRAY,seal?1:stripe?2.6+L*.4:(2.1+L*.32)*shadeFace(f));set(i,' ',0);return true;
      };
      const slide=side<0?sign*S.travel:0,leaf={...meta,subwayLeaf:sign};
      add('door-panel',door+sign*S.leafHalf,side*1.35,S.leafHalf,.024,S.floor,S.head,shade,leaf,slide);
      add('door-glass',door+sign*S.leafHalf,side*1.35,.147,.008,S.windowLo-.01,S.windowHi+.01,(i,t,L)=>{
        const seal=Math.abs(HIT.u)>.128||HIT.w<S.windowLo+.015||HIT.w>S.windowHi-.015;
        BG[i]=C(seal?GRAY:CYAN,seal?1.2:2+L*.18);set(i,' ',0);return true;
      },leaf,slide);
    }
    add('door-header',door,v,S.halfDoor+.08,.045,S.head,S.head+.11,metal,meta);
    add('door-sill',door,v,S.halfDoor+.08,.055,S.floor-.06,S.floor,metal,meta);
  }
  const track=SUBWAY_TRACK,R=track.wheelRadius,z=subwayAxleZ();
  // A horizontal lathe gives each wheel a round tread, bevel and separate
  // inner flange; the same ray helper already draws clocks and bed casters.
  const cylinder=(role,u,v,r,half,shade,meta={})=>{
    add(role,u,v,r,half,z-r,z+r,shade,{...meta,centerZ:z,
      clockShape:{x:0,y:0,profile:[[-half,0],[-half,r-.008],[-half+.006,r],[half-.006,r],[half,r-.008],[half,0],[-half,0]]}});
    parts[parts.length-1].ray=homeClockRay;
  };
  for(const centre of track.bogieCentres){
    const meta={subwayBogie:centre};
    add('bogie-pivot',centre,0,.20,.23,-.42,S.bottom+.02,dark,meta);
    add('bogie-bolster',centre,0,.12,.565,-.45,-.35,metal,meta);
    for(const side of [-1,1]){
      add('bogie-frame',centre,side*.52,.78,.045,-.54,-.39,metal,meta);
      for(const offset of [-.4,.4])add('suspension',centre+offset,side*.52,.08,.06,-.4,S.bottom,dark,meta);
    }
    for(const offset of [-track.axleOffset,track.axleOffset]){
      const u=centre+offset,axle={...meta,subwayAxle:u};
      cylinder('axle',u,0,.055,track.gauge/2,dark,axle);
      add('bogie-crossmember',u,0,.055,.58,-.54,-.45,metal,axle);
      for(const side of [-1,1]){
        const v=side*track.gauge/2,m={...axle,subwaySide:side};
        cylinder('wheel',u,v,R,.05,(i,t,L)=>{
          const radius=Math.hypot(HIT.u,HIT.w-z),rim=radius>R*.82,hub=radius<R*.24;
          BG[i]=C(GRAY,(rim?3.3:hub?2:1)+L*(rim?.4:.2));set(i,' ',0);return true;
        },m);
        cylinder('wheel-flange',u,side*(track.gauge/2-.057),R+.025,.008,metal,m);
        add('axle-bearing',u,side*.52,.09,.085,z-.07,-.42,dark,m);
      }
    }
  }
  add('underfloor-equipment',0,0,.75,.36,-.46,S.bottom,dark);
  for(const side of [-1,1])add('coupler',side*4.2,0,.10,.12,-.25,-.13,dark);
  SUBWAY_MODELS.set(k,parts);return parts;
}
function drawSubwayTrainCar(vx,vy,k,r=room){
  const open=trainDoorAmount(r);
  for(const p of subwayTrainModel(k))drawBox({...p.box,x:vx+p.box.x+p.slide*open,y:vy+p.box.y},p.shade,p.ray||rayBox);
}

function dinerWall(i, u, uStep, z, d, mx, my, L) {
  if (my !== 0) return false;
  if (wallText(i, u, uStep, z, d, room.word, room.W / 2, 2.5, 0.438, 0.375, C(room.neon, 15))) return true;
  for (const [u0, s] of [[2.6, 0], [room.W - 2.6, 1]]) if (Math.abs(u - u0) < 1.3 && z > 1.45 && z < 2.35) { // menu boards
    BG[i] = C(GRAY, 1);
    if (wallText(i, u, uStep, z, d, room.menu[s * 2], u0, 2.1, 0.17, 0.25, C(WHITE, 14), C(GRAY, 1))) return true;
    if (wallText(i, u, uStep, z, d, room.menu[s * 2 + 1], u0, 1.7, 0.17, 0.25, C(WHITE, 14), C(GRAY, 1))) return true;
    set(i, ' ', 0); return true;
  }
  return false;
}
// a thin line's coverage of a cell, kept at least a cell wide when keep is set (a neon tube should never vanish)
const wallLine = (dist, w, fp, keep = false) => { const f = keep ? Math.min(fp, w) : fp; return clamp((w / 2 - dist) / Math.max(f, .002) + .5, 0, 1) * Math.min(1, w / Math.max(f, w)); };
function arcadeWall(i, u, uStep, z, d, mx, my, L) { // dark walls with a neon zigzag
  const fp = Math.max(uStep, d / projY), zig = Math.abs(fract(u * 0.8) - 0.5) * 0.6 + 1.5;
  set(i, ' ', 0);
  BG[i] = wallLine(Math.abs(z - zig), .1, fp, true) > .4 ? C(NEON[Math.floor(u) & 3], 11) : C(MAG, .5 + L * .03);
  return true;
}
function cinemaWall(i, u, uStep, z, d, mx, my, L) {
  set(i, ' ', 0);
  if (my === 0 && z > 0.7 && z < 2.7 && Math.abs(u - room.W / 2) < 5.2) { // the movie
    const v = noise(u * 0.9 + T * 0.6, z * 2.2 - T * 0.3, 101) * 0.7 + noise(u * 3 - T, z * 6, 102) * 0.3, hue = [CYAN, ORANGE, MAG, GREEN][Math.floor(T / 8) & 3];
    BG[i] = C(hue, 1.5 + v * 7); return true;
  }
  // curtains: soft folds every third of a metre, settling to a plain red far off
  const fp = Math.max(uStep, d / projY), fold = Math.cos(u * 3 * Math.PI * 2) * clamp(1 - fp / .15, 0, 1);
  BG[i] = C(RED, 1.2 + L * .05 + fold * .6); return true;
}
function hotelWall(i, u, uStep, z, d, mx, my, L) {
  if (z < 1.1) { set(i, fract(u * 2) < 0.06 ? '|' : '=', C(BRICK, L)); return true; }
  if (z < 1.15) { set(i, '-', C(YEL, L)); return true; }
  set(i, (Math.floor(u * 4) + Math.floor(z * 4)) & 1 ? '%' : ' ', C(WARM, L * 0.35)); return true;
}
function aptsWall(i, u, uStep, z, d, mx, my, L) { // mailboxes on the left wall
  if (mx !== 0 || z < 0.9 || z > 1.8) return false;
  set(i, fract(u / 0.3) < 0.12 || fract(z / 0.25) < 0.15 ? '+' : '#', C(GRAY, L * (fract(u / 0.3) < 0.12 ? 1 : 0.6))); return true;
}
function gymWall(i, u, uStep, z, d, mx, my, L) {
  if (my === 0) return wallText(i, u, uStep, z, d, 'NO PAIN NO GAIN', room.W / 2, 1.6, 0.3, 0.3, C(ORANGE, 15));
  if (z > 0.3 && z < 2.2) { // mirrors down the side walls
    if (fract(u / 1.5) < 0.04) { set(i, '|', C(GRAY, L)); return true; }
    set(i, (Math.floor(u * 6) + Math.floor(z * 6)) % 5 ? ' ' : '/', C(CYAN, L * 0.5)); BG[i] = C(CYAN, 1); return true;
  }
  return false;
}
function barberWall(i, u, uStep, z, d, mx, my, L) {
  if (my === 0 && z > 0.9 && z < 2.0) { // a mirror behind each chair
    set(i, ' ', 0);
    BG[i] = fract(u / 2.5) < 0.05 || z < 0.95 || z > 1.95 ? C(GRAY, 2.4 + L * 0.2) : C(CYAN, 1.6 + (z - 0.9) * 0.5); return true;
  }
  return false;
}
// hospital walls: pale green tile with a handrail and a green guide stripe, EMERGENCY in red over the desk, a big
// red cross beside it, and STAFF ONLY swing doors (round windows) in the back corner
function hospitalWall(i, u, uStep, z, d, mx, my, L) {
  if (my === 0) {
    if (wallText(i, u, uStep, z, d, 'EMERGENCY', 6, 2.55, 0.28, 0.32, C(RED, 15))) return true;
    const cu = u - 12.55, cz = z - 2.45;
    if (Math.abs(cu) < 0.35 && Math.abs(cz) < 0.35 && (Math.abs(cu) < 0.11 || Math.abs(cz) < 0.11)) { BG[i] = C(RED, 9); return set(i, ' ', 0), true; }
    if (u > 1.1 && u < 3.1 && z > 2.05 && z < 2.35) { // STAFF ONLY over the swing doors
      BG[i] = C(BLUE, 4); return wallText(i, u, uStep, z, d, 'STAFF ONLY', 2.1, 2.2, 0.17, 0.2, C(WHITE, 15)) || (set(i, ' ', 0), true);
    }
    if (u > 1.2 && u < 3 && z < 2.02) { // the swing doors, a round window in each
      const fu = (u - 1.2) / 1.8, win = Math.hypot((fract(fu * 2) - 0.5) * 1.8, (z - 1.5) / 0.22) < 0.5;
      if (Math.abs(fu - 0.5) < 0.02) return set(i, '|', C(GRAY, L)), true;
      if (win) { BG[i] = C(CYAN, 3); return set(i, ' ', 0), true; }
      BG[i] = C(GRAY, 4); return set(i, fract(u * 4) < 0.1 ? '|' : ' ', C(GRAY, L * 0.7)), true;
    }
  }
  BG[i] = C(GREEN, 2 + L * 0.08);
  if (Math.abs(z - 0.95) < 0.04) return set(i, '=', C(GRAY, L * 1.1)), true; // the handrail
  if (Math.abs(z - 0.55) < 0.05) { BG[i] = C(GREEN, 5); return set(i, ' ', 0), true; } // the guide stripe
  return set(i, fract(u * 3.3) < 0.06 || fract(z * 3.3) < 0.06 ? '+' : ' ', C(GREEN, L * 0.35)), true; // tiles
}
function lighthouseWall(i, u, uStep, z, d, mx, my, L) {
  if (my !== room.H - 1 && Math.abs(fract(u / 3) - 0.5) < 0.1 && z > 1.3 && z < 1.9) { // a deep-set window: sea below, sky above
    if(room.exterior){homeView(i,u,z,mx===0?'west':mx===room.W-1?'east':'north');return true;}
    const [su, sz] = glassSlopes(u, z); // the horizon's at your eye, wherever you stand; the sea, 30m down
    if (sz < 0) { const q = (-30 - z) / sz, n = noise((u + su * q) * 0.2 + T * 0.3, q * 0.2, 887); BG[i] = C(BLUE, 2 + day * 3); return set(i, n > 0.6 ? '~' : n > 0.45 ? '-' : ' ', C(CYAN, 6 + day * 6)), true; }
    BG[i] = day > 0.3 ? C(day > 0.6 ? CYAN : BLUE, 2 + day * 6) : dusk > 0.3 ? C(ORANGE, 4) : C(BLUE, 1);
    return set(i, night > 0.5 && hash(Math.floor(Math.atan(su) * 120), Math.floor(sz * 120), 888) > 0.95 ? '.' : ' ', C(WHITE, 12)), true;
  }
  BG[i] = C(WHITE, 2 + L * 0.15); // whitewashed stone in courses
  const row = Math.floor(z * 3), joint = fract(z * 3) < 0.08 || fract(u * 1.5 + (row & 1) * 0.5) < 0.04;
  return set(i, joint ? (fract(z * 3) < 0.08 ? '_' : '|') : ' ', C(GRAY, L * 0.6)), true;
}
// the lighthouse's lens: a straight-sided drum of clear glass, stepped prisms above and below a plain band you can see the
// lamp through, in an iron frame on an iron pedestal; it blazes on the sides the beams leave by
const LENS = { r: .4, z0: .92, lo: 1.24, hi: 1.52, z1: 1.86, step: .085 };
const lensTier = (z0, z1, up) => { // one stack of prisms: each juts out at its foot (up) or its head, the stack drawing in a little away from the band
  const n = Math.round((z1 - z0) / LENS.step), h = (z1 - z0) / n, out = [];
  for (let k = 0; k < n; k++) { const far = (up ? k + 1 : n - k) / n, r = LENS.r - far * .05, z = z0 + k * h; out.push([z, up ? r : r - .035], [z + h * .98, up ? r - .035 : r]); }
  return out;
};
const LENS_TIERS = [lensTier(LENS.z0 + .03, LENS.lo, false), lensTier(LENS.hi, LENS.z1, true)];
const lensIron = (i, t, L) => solidCell(i, GRAY, 1.3 + L * .55 * coveLight(HIT.nx ?? 0, HIT.ny ?? 0, HIT.nz ?? 1));
const LIGHTHOUSE_LENS = (x, y) => ROOM_MODEL(x, y, (vx, vy) => {
  const lit = beamLit(), beam = () => lit * clamp(1 - beamOff(Math.atan2(HIT.ny, HIT.nx)) / .75, 0, 1);
  coveLathe(vx, vy, 0, [[0, 0], [0, .4], [.07, .4], [.1, .2], [.74, .2], [.8, .42], [.92, .42], [.92, 0]], (i, t, L) => HIT.w > .77 ? lensIron(i, t, L) : solidCell(i, GREEN, 1.4 + L * .5 * coveLight(HIT.nx, HIT.ny, HIT.nz))); // the pedestal, painted green, and the iron table it turns on
  coveLathe(vx, vy, 1.86, [[0, 0], [0, .33], [.05, .33], [.09, .12], [.16, .12], [.16, 0]], lensIron); // a flat cap, its vent
  drum(vx, vy, .05, .92, 1.27, (i, t, L) => solidCell(i, GRAY, 2 + L * .4)); // the lamp inside, on its stand
  dot(vx, vy, 1.38, .1, i => solidCell(i, WHITE, lit > .2 ? 15 : HIT.nz > .3 ? 9 : 6));
  LENS_TIERS.forEach((tier, up) => coveLathe(vx, vy, 0, tier, (i, t, L) => { // each prism bright along the edge that juts out, dark in the step under it
    const on = beam(), z0 = tier[0][0], h = tier[2][0] - z0, q = fract((HIT.w - z0) / h), out = up ? 1 - q : q, fine = clamp(h * projY / t / 3 - .6, 0, 1);
    const side = .75 + .25 * coveLight(HIT.nx, HIT.ny, 0), step = (out > .72 ? 2.6 : out < .22 ? -2.2 : 0) * fine;
    return solidCell(i, out < .22 && fine > .5 && on < .3 ? GRAY : WHITE, Math.min(15, (3.4 + L * .3) * side + step + lit * 1.5 + on * 9));
  }));
  coveLathe(vx, vy, 0, [[LENS.lo, LENS.r], [LENS.hi, LENS.r]], (i, t, L) => { // the plain band: clear, but for a streak of light down it
    const on = beam(), g = fract(Math.atan2(HIT.ny, HIT.nx) / TAU * 6 + .35);
    if (on > .12) return solidCell(i, WHITE, 5 + on * 10);
    return g < .07 || g > .12 && g < .15 ? solidCell(i, WHITE, 5 + L * .5) : false;
  });
  for (const z of [LENS.lo, LENS.hi]) coveLathe(vx, vy, 0, [[z - .014, LENS.r + .012], [z + .014, LENS.r + .012]], lensIron);
  for (let k = 0; k < 6; k++) { const c = Math.cos(k * TAU / 6 + .2) * (LENS.r + .012), e = Math.sin(k * TAU / 6 + .2) * (LENS.r + .012); coveTube(vx + c, vy + e, LENS.z0, vx + c, vy + e, LENS.z1, .014, GRAY); }
}, [.5, .5, 1.9]);
function lampRoomWall(i, u, uStep, z, d, mx, my, L) {
  if(room.exterior&&z>.95&&z<2.45&&fract(u*1.2)>.05){homeView(i,u,z,mx===0?'west':mx===room.W-1?'east':my===0?'north':'south');return true;}
  const fp = Math.max(uStep, d / projY);
  if (z < 0.9 || z > 2.5) { // ironwork below and above the glass: riveted plates, a plain rail along the sill
    if (z < 0.9 && z > 0.83) return solidCell(i, GRAY, 4 + L * .4);
    return solidCell(i, GRAY, 2.2 + L * .25 - coveGroove(u, .83, .03, fp) * 1.2 - (Math.abs(z - .12) < .03 ? 1 : 0));
  }
  if (fract(u * 1.2) < 0.05) return solidCell(i, GRAY, 2.4 + L * .2); // the mullions
  if (z < 1.45) { return solidCell(i, BLUE, 1 + day * 3 + (hash(Math.floor(u * 6 + T * 0.5), Math.floor(z * 20), 3) > 0.8 ? 1 : 0)); } // the sea, far below
  BG[i] = C(day > 0.5 ? CYAN : BLUE, day > 0.5 ? 3 + day * 3 : 1);
  return set(i, night > 0.5 && hash(Math.floor(u * 9), Math.floor(z * 15), 4) > 0.93 ? '.' : ' ', C(WHITE, 12)), true; // the sky, stars at night
}
// a car on display: body, glass, wheels (metres)
function showCar(x, y, col) {
  return [BX(x, y, 1.0, 0.45, 0.15, 0.75, (i, t, L) => { BG[i] = C(col, (3 + L * 0.5) * shadeFace(HIT.face)); return set(i, HIT.face >= 5 ? ' ' : HIT.w < 0.3 ? '_' : ' ', C(GRAY, L * 0.6)), true; }),
    BX(x - 0.1, y, 0.55, 0.4, 0.75, 1.15, (i, t, L) => { BG[i] = HIT.face >= 5 ? C(col, 3 + L * 0.4) : C(CYAN, 1 + L * 0.15); return set(i, ' ', 0), true; }),
    ...[-0.65, 0.65].map(u => BX(x + u, y, 0.18, 0.47, 0, 0.32, (i, t, L) => { BG[i] = C(GRAY, 1); return set(i, '@', C(GRAY, L * 0.7)), true; }))];
}
function realtyWall(i, u, uStep, z, d, mx, my, L) {
  if (my === 0 && z > 1.0 && z < 1.9 && fract(u / 1.6) < 0.7) { // listings pinned up: a little house, a price
    const fu = fract(u / 1.6) / 0.7, fz = (z - 1.0) / 0.9;
    set(i, ' ', 0); BG[i] = C(WHITE, 4 + L * 0.2);
    if (fz > 0.45 && fz < 0.85 && Math.abs(fu - 0.5) < 0.3 - (fz - 0.45)) BG[i] = C(BRICK, 4); // the roof
    else if (fz > 0.15 && fz <= 0.45 && Math.abs(fu - 0.5) < 0.22) BG[i] = Math.abs(fu - 0.5) < 0.05 ? C(BRICK, 2) : C(GRAY, 3); // the walls, a door
    else if (fz < 0.12 && Math.abs(fu - 0.5) < 0.3) BG[i] = C(GREEN, 3.5); // the price
    return true;
  }
  set(i, ' ', 0); BG[i] = C(WARM, 2.2 + L * 0.15 - 1.5 * coveGroove(u, 0.5, 0.012, Math.max(uStep, d / projY))); return true;
}
const HOME_SHELF_CAPACITY = 48;
function homeRecord(r = room) {
  if (r && r.guestHome) return r.guestHome; // (a friend's place you're visiting: their copy, net.js)
  if (!r || !r.cell || !['home', 'loft', 'bellehome', 'islandhome'].includes(r.kind)) return null;
  const cell = idx(Math.floor(r.cell[0]), Math.floor(r.cell[1]));
  return owned.homes.find(h => h.cell === cell || SHOP[cell] && SHOP[h.cell] === SHOP[cell]) || null;
}
function homePlan(w, h, tier) {
  const extra = {}, inside = tier === 2 ? 19 : w - 1, passages = [];
  const wall = (x0, y0, x1, y1, c = '#') => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) extra[x + ',' + y] = c;
  };
  const home = tier === 0
    ? { bed: [2.6, 2.3], closet: [5.1, 2], sofa: [2.9, 6.2], tv: [2.9, 4.4], shelf: [1.18, 4.4], fridge: [8.45, 5.6], pet: [1.4, 7.2], dining: [5.5, 5.8] }
    : { bed: [3.4, 3.4], closet: [7.4, 2], sofa: [2.7, tier === 2 ? 13.6 : 11.8], tv: [2.7, tier === 2 ? 9.63 : 8.63], shelf: [10.18, tier === 2 ? 5.3 : 4.8], fridge: [inside - .38, h - 3.3], pet: [2, h - 2.3], dining: [13, tier === 2 ? 13 : 10.7] };
  const wc = tier === 0 ? { x0: 7, y0: 1, x1: 9, y1: 4, sign: [6, 3, 3.5] }
    : { x0: 15, y0: 1, x1: inside, y1: 5, sign: [14, 4, 4.5] };
  wall(wc.x0 - 1, 1, wc.x0 - 1, wc.y1, 'W');
  if (wc.x1 < inside) wall(wc.x1, 1, wc.x1, wc.y1, 'W');
  wall(wc.x0 - 1, wc.y1, wc.x1 - 1, wc.y1, 'W');
  wall(wc.x0, wc.y1, tier ? wc.x0 + 1 : wc.x0, wc.y1, '.');
  if (tier) { // bedroom and study/library, with wide doorways into the living room
    const divideY = tier === 2 ? 8 : 7;
    wall(9, 1, 9, divideY);
    wall(1, divideY, inside - 1, divideY);
    for(const [start,end]of [[5,7],[12,14]]){
      wall(start,divideY,end-1,divideY,'.');passages.push({start,end,cross:divideY});
    }
  }
  let balcony = null, frenchDoor = null;
  if (tier === 2) {
    balcony = { x0: 20, x1: 25, y0: 3, y1: 17 };
    wall(19, 1, 25, h - 2); // solid end wings round a recessed, open balcony
    wall(20, 3, 24, 16, '.');
    wall(25, 3, 25, 16, 'B');
    wall(20, 2, 25, 2, 'B'); wall(20, 17, 25, 17, 'B');
    frenchDoor = HOME_FRENCH_DOOR;
    wall(frenchDoor.wall, frenchDoor.start, frenchDoor.wall, frenchDoor.end-1, '.');
  }
  const entryX = tier === 2 ? 9 : w / 2;
  wall(entryX - 1, h - 1, entryX, h - 1, 'D');
  // The studio's second sill clears the full-width native bookcase.
  const windows = [{ face: 'west', center: 2.5, half: 1 }, { face: 'west', center: tier ? 5.4 : 6.47, half: tier ? 1 : 1.25 }];
  if (tier) windows.push({ face: 'west', center: tier === 2 ? 12.7 : 11, half: 2.3 }, { face: 'north', center: 4.2, half: 2 }, { face: 'north', center: 11.8, half: 1.8 });
  const lamps = tier ? [[4.5, 4], [11.6, 3.8], [5, tier === 2 ? 12 : 11], [13, tier === 2 ? 13 : 10.7], [17, 2.8], [entryX, h - 2.6], [3.5, h - 4], [inside - 3, h - 4]]
    : [[3.2, 2.2], [3.2, 6.3], home.dining, [8, 2.3], [3.5, h - 4], [w - 3, h - 4]];
  return { home, wc, balcony, frenchDoor, windows, lamps, tier, homePassages:passages, shelfAxis: [0,1], bedBounds: [home.bed[0],home.bed[1]+.2,tier?1.25:1,.85], grid: boxRoom(w, h, extra, false), entry: [entryX, h - 1.6, -Math.PI / 2] };
}
// Upholstered seating and separate dining chairs, with real legs and backs.
function homeChair(x, y, fx, fy, col = BRICK) {
  return [{...ROOM_MODEL(x,y,(vx,vy)=>drawFurnitureChair(vx,vy,fx,fy,col),[.31,.31,1.12]),seat:true,fx,fy,h:.5}];
}
// the kitchen counter with the hob set in it: four rings on top (red while something's on: cooking-ui.js), the knobs
// along the front edge and the oven door under them with its window; worktop either side
const stoveShade = (tier, half) => { const counter = solid(tier === 2 ? WHITE : BRICK, { panel: 0.6, top: '=' }); return (i, t, L) => {
  const f = HIT.face, u = HIT.u, w = HIT.w, hob = Math.abs(u) < half, on = typeof cookingOn !== 'undefined' && cookingOn() === 'stove';
  if (!hob || f !== 5 && f !== 3) return counter(i, t, L);
  if (f === 5) {
    BG[i] = C(GRAY, 0.7 + L * 0.08);
    const ring = Math.min(...[-1, 1].flatMap(a => [-1, 1].map(b => Math.hypot(u - a * half / 2, HIT.v - b * 0.15))));
    if (Math.abs(ring - 0.08) < 0.03) return set(i, 'O', on ? C(RED, 11 + Math.sin(T * 6) * 3) : C(GRAY, L * 0.8)), true;
    return set(i, ' ', 0), true;
  }
  BG[i] = C(tier === 2 ? WHITE : GRAY, (1.1 + L * 0.22)); // the front
  if (w > 0.84) return set(i, Math.abs(fract(u / half * 2 + 0.5) - 0.5) < 0.12 ? 'o' : ' ', C(GRAY, L)), true; // the knobs
  if (w > 0.72) return set(i, '-', C(GRAY, Math.max(L, 8))), true; // the door's handle
  if (Math.abs(u) < half - 0.08 && w > 0.22 && w < 0.62) { BG[i] = on ? C(ORANGE, 2 + Math.sin(T * 3)) : C(GRAY, 0.5); return set(i, ' ', 0), true; } // its window
  return set(i, Math.abs(Math.abs(u) - half + 0.02) < 0.02 ? '|' : ' ', C(GRAY, L * 0.7)), true;
}; };
function homeDef(w, h, tier) {
  const plan = homePlan(w, h, tier), { bed, closet, sofa, tv, shelf, fridge, pet, dining } = plan.home;
  return { ...plan, builtWindows:true, builtSkirting:true, builtCornices:true, builtPanelling:tier===2, doorWall:true, builtBalconyRails:tier===2, light: tier === 2 ? 0.9 : 0.8, height: tier ? 3.6 : 3, floor: 'home', ceil: 'home', wall: homeWall,
    spots: { bed, closet, tv, shelf: [shelf[0] + 1.1, shelf[1]], fridge: [fridge[0] - 1.1, fridge[1]], pet, stove: [fridge[0] - 1.1, fridge[1] + (tier ? -2.5 : 1.7)], workshop: [2.7, h - 2.6] },
    props: r => [
      ...homeWindowCasings(r),
      HOME_ENTRY_DOOR(r),
      ...homePassageSurrounds(r),
      ...homeBalconyRails(r),
      ...homeFrenchDoors(r),
      ...FURNITURE_BED(bed[0],bed[1]+.2,.85,tier?1.25:1,tier===2?GREEN:BLUE,-Math.PI/2),
      FURNITURE_STORAGE(closet[0],closet[1]-.6,.8,.3,2.1),
      FURNITURE_STORAGE(1.45,h-2.6,.5,.4,1.1,-Math.PI/2),
      TELEVISION(tv[0],tv[1]-.3,r),
      FURNITURE_STORAGE(tv[0],tv[1]-.3,.8,.25,.61),
      FURNITURE_STORAGE(shelf[0],shelf[1],.75,.18,1.05,-Math.PI/2,true),
      HOME_FRIDGE(fridge[0],fridge[1],{angle:Math.PI/2,height:1.65,halfWidth:.4,halfDepth:.38}),
      ...toilet(plan.wc.x1 - (tier ? 1.4 : .8), 1.42, -1, porcelain),
      washbasin(plan.wc.x0 + 0.4, 1.35, 0, 1),
      ...(tier ? [BATHTUB(plan.wc.x1 - .43, 3.4)] : []),
      ...couch(sofa[0],sofa[1],tier?1.55:.95,0,-1,tier===2?GREEN:BLUE),
      ...tableBox(dining[0], dining[1], tier ? 1.25 : 0.6, 0.5),
      KITCHEN_SETTING(dining[0]-(tier?.55:.2),dining[1]+.23,.78,{meal:'coffee'}),
      ...[-1, 1].flatMap(s => homeChair(dining[0], dining[1] + s * 1.05, 0, -s, tier === 2 ? GREEN : BRICK)),
      ...(tier ? [-1, 1].flatMap(s => homeChair(dining[0] + s * 0.75, dining[1] + 1.05, 0, -1, tier === 2 ? GREEN : BRICK)) : []),
      FITTED_KITCHEN(fridge[0]+(tier?.05:0),fridge[1]+(tier?-2.5:1.7),tier?1.55:.55,.33,Math.PI/2,tier===2?WHITE:BRICK),
      ...(tier ? [...tableBox(12.6, 2.9, 1.1, 0.45), ...homeChair(12.6, 4, 0, -1), FURNITURE_STORAGE(10.9,1.4,.7,.18,2.4,0,true),
        ...tableBox(sofa[0], sofa[1] - 1.6, 0.85, 0.4), HOME_PALM(1.6, 8.9, 1.5)] : []),
      ...homeBalconyDining(r),
      ...(plan.balcony ? [
        HOME_PALM(23.6, 14.8, 1.6), HOME_PALM(21, 9, 1.5)] : []),
      ...plan.lamps.map(([x,y],k)=>HOME_PENDANT(x,y,tier?3.6:3,r,k)),
    ] };
}
const POTTY_SCRAWL = ['FOR A GOOD', 'TIME CALL', '555-0142', '', 'DAVE WAS', 'HERE'];
function pottyWall(i, u, uStep, z, d, mx, my, L) {
  const fp = Math.max(uStep, d / projY), au = Math.abs(u);
  if (z > 2.05) return fract((z - 2.05) / .085) < .45 && Math.abs(fract(au) - .5) < .44 ? solidCell(i, WHITE, 3 + day * 9) : solidCell(i, BLUE, 1.4 + L * .2); // the vent: daylight through the slats
  if (mx === 0 && z > 0.95 && z < 1.75) { // the scrawl on the left wall, in marker (the sign font, small)
    const LH = 0.13, CWID = 0.08, dz = (1.75 - z) / LH, row = Math.floor(dz), pos = (2.75 - au) / CWID, ci = Math.floor(pos);
    const ch = (POTTY_SCRAWL[row] || '')[ci];
    if (ch && ch !== ' ' && glyphOn(ch, Math.floor((pos - ci) * 4), Math.floor((dz - row) * 6))) return solidCell(i, WHITE, 6 + L * .4);
  }
  if (z < .14 || Math.abs(z - 2.02) < .03) return solidCell(i, GRAY, 2 + L * .3); // the skirting, the rail under the vent
  const rib = fract(au / .17); // moulded plastic: each rib catches the light on one side
  return solidCell(i, BLUE, 2.6 + L * .4 + (fp < .06 ? rib < .18 ? 1.3 : rib > .82 ? -1.1 : 0 : 0));
}
function homeExterior(r) {
  const [cx, cy] = r.cell || r.ret || [px, py], sh = SHOP[idx(Math.floor(cx), Math.floor(cy))];
  let x0 = Math.floor(cx), x1 = x0 + 1, y0 = Math.floor(cy), y1 = y0 + 1;
  if (sh) for (let y = Math.floor(cy) - 7; y <= Math.floor(cy) + 7; y++) for (let x = Math.floor(cx) - 7; x <= Math.floor(cx) + 7; x++) {
    if (SHOP[idx(x, y)] !== sh) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
  }
  const up = Math.min(Math.max(0.3, map[idx(Math.floor(cx), Math.floor(cy))] - 0.4), r.def.tier === 2 ? 2 : r.def.tier ? 1.2 : 0.5);
  const open = { west: 0, east: 0, north: 0, south: 0 };
  for (let y = y0; y < y1; y++) { open.west += map[idx(x0 - 1, y)] < up; open.east += map[idx(x1, y)] < up; }
  for (let x = x0; x < x1; x++) { open.north += map[idx(x, y0 - 1)] < up; open.south += map[idx(x, y1)] < up; }
  return { x0, x1, y0, y1, up, faces: { west: open.west >= open.east ? 'west' : 'east', north: open.north >= open.south ? 'north' : 'south' } };
}
// Carry each window ray into the actual neighbourhood. Geometry, horizon and parallax stay fixed as you move.
function homeView(i, u, z, face) {
  const e = room.exterior, outside = e.faces[face] || face, flip = outside === face ? 1 : -1;
  const along = Math.abs(u), slope = WH.sl * flip, vz = (z - eye) / WH.dn;
  face = outside;
  const west = face === 'west', north = face === 'north', east = face === 'east';
  const x = west ? e.x0 - 0.01 : east ? e.x1 + 0.01 : (e.x0 + e.x1) / 2 + (along - room.W / 2) * flip / 10;
  const y = north ? e.y0 - 0.01 : face === 'south' ? e.y1 + 0.01 : (e.y0 + e.y1) / 2 + (along - room.H / 2) * flip / 10;
  homeCityView(i, x, y, e.up + z / 10, west ? -1 : east ? 1 : slope, north ? -1 : face === 'south' ? 1 : slope, vz);
}
function homeOutdoorRay(i, rx, ry) {
  if (rx === undefined) { const q = 2 * (i % cols + 0.5) / cols - 1; rx = dx - dy * tf * q; ry = dy + dx * tf * q; }
  const vz = (hor - Math.floor(i / cols) - 0.5) / projY, b = room.def.balcony, e = room.exterior;
  const at = px < b.x0 - 1 && rx > 0 ? (b.x0 - 1 - px) / rx : 0;
  return homeCityView(i, e.x1 + (px + rx * at - b.x0 + 1) / 10, (e.y0 + e.y1) / 2 + (py + ry * at - room.H / 2) / 10, e.up + (eye + vz * at) / 10, rx, ry, vz);
}
// The buildings along one such ray, nearest first: [how far it goes in, how far it comes out, cell, through a north or south
// side]. Everything in a column of the screen looks out along the same one, so it's only followed the once.
const CITY_RAY = { key: [], hits: [], n: 0, end: 0 };
function cityRay(x, y, vx, vy) {
  const R = CITY_RAY, k = R.key;
  if (k[0] === x && k[1] === y && k[2] === vx && k[3] === vy && k[4] === T) return R;
  k[0] = x; k[1] = y; k[2] = vx; k[3] = vy; k[4] = T; R.n = 0;
  let mx = Math.floor(x), my = Math.floor(y), t = 0, side = false;
  const sx = vx < 0 ? -1 : 1, sy = vy < 0 ? -1 : 1, stepx = Math.abs(1 / vx), stepy = Math.abs(1 / vy);
  let tx = (vx < 0 ? x - mx : mx + 1 - x) * stepx, ty = (vy < 0 ? y - my : my + 1 - y) * stepy;
  for (let j = 0; j < 80 && t < 32; j++) {
    const next = Math.min(tx, ty), cell = idx(mx, my);
    if (map[cell]) { const h = R.hits[R.n] ||= [0, 0, 0, false]; h[0] = t; h[1] = next; h[2] = cell; h[3] = side; R.n++; }
    R.end = next;
    if (tx < ty) { t = tx; tx += stepx; mx += sx; side = false; } else { t = ty; ty += stepy; my += sy; side = true; }
  }
  return R;
}
function homeCityView(i, x, y, z, vx, vy, vz) {
  const ray = cityRay(x, y, vx, vy), ground = vz < -1e-6 ? -z / vz : Infinity;
  for (let k = 0; k <= ray.n; k++) {
    const last = k === ray.n, t = last ? ray.end : ray.hits[k][0];
    if (ground < t) {
      const wx = x + vx * ground, wy = y + vy * ground, road = ROAD[idx(Math.floor(wx), Math.floor(wy))];
      if(seaAt(wx,wy)&&!onPier(wx,wy)) {
        BG[i]=C(BLUE,1+day*6);
        return set(i,noise(wx*2+T*.2,wy*2,91)>.6?'~':' ',C(CYAN,3+day*6));
      }
      BG[i] = C(road ? GRAY : GREEN, 1 + day * 4);
      return set(i, road && Math.abs(fract(road === 1 ? wx : wy) - 0.5) < 0.04 ? '-' : ' ', C(YEL, day * 8));
    }
    if (last) break;
    const next = ray.hits[k][1], cell = ray.hits[k][2], side = ray.hits[k][3], height = map[cell], hz = z + vz * t;
    const roof = vz < 0 ? (height - z) / vz : Infinity;
    if (hz > 0 && hz < height || roof >= t && roof < next) {
      const top = hz >= height, depth = top ? roof : t, wx = x + vx * depth, wy = y + vy * depth;
      const stone = STY[cell] === 24 || STY[cell] === 25, base = stone ? STONE : FACADE_BG[STY[cell]] ?? BRICK;
      const light = (0.25 + day * 0.75) * (side ? 0.8 : 1) * Math.max(0.35, 1 - depth / 40), along = side ? wx : wy;
      const bay = fract(along * 2), floor = fract((z + vz * depth) * 2.5);
      BG[i] = C(top && stone ? GREEN : base, 1 + light * 6);
      if (!top && bay > 0.27 && bay < 0.73 && floor > 0.22 && floor < 0.8) {
        const lit = hash(Math.floor(along * 2), Math.floor((z + vz * depth) * 2.5), sk0(SEED[cell])) > 0.4 + day * 0.5;
        BG[i] = lit ? C(WARM, 3 + night * 4) : C(CYAN, 1 + day * 2);
        return set(i, lit ? ' ' : ':', C(CYAN, light * 7));
      }
      return set(i, top ? fract(wx * 6 + wy * 4) < 0.08 ? '/' : ' ' : floor < 0.1 ? '=' : ' ', C(stone ? WHITE : base, light * 9));
    }
  }
  // the sky, as outdoors (city-render.js skyCell): cyan to blue by day, grey in rain or fog, gold low down at dusk, navy
  // at night with the city's glow along the horizon
  BG[i] = rain > 0.5 ? C(GRAY, 1 + day * 6) : fogAmt > 0.5 ? bgAt(GRAY, day * 4)
        : dusk > 0.35 && vz < 0.25 && day < 0.7 ? C(vz < 0.1 ? ORANGE : MAG, 2 + dusk * 5)
        : day > 0.15 ? bgAt(vz < 0.08 ? CYAN : BLUE, day * (9 - Math.min(4, Math.max(0, vz) * 8)), 0)
        : vz < 0.05 ? C(ORANGE, 1) : C(BLUE, vz < 0.35 ? 1 : 0);
  return set(i, day < 0.2 && hash(Math.floor(Math.atan2(vy, vx) * 100), Math.floor(vz * 100), 889) > 0.985 ? '.' : ' ', C(WHITE, 12));
}
function homeWall(i, u, uStep, z, d, mx, my, L) {
  const def = room.def, face = mx === 0 ? 'west' : my === 0 ? 'north' : mx === room.W - 1 ? 'east' : my===room.H-1?'south':null, along = Math.abs(u);
  if (roomAt(mx, my) === 'B') { // the balcony's iron rail: open air between slim, curved balusters
    if(def.builtBalconyRails){homeOutdoorRay(i);return true;}
    if (z > 1.03 || z < 0.14 || Math.abs(fract(along * 4) - 0.5) < 0.06 || Math.abs(fract(along * 2) - 0.5) < 0.025 + Math.sin(z * Math.PI) * 0.09) {
      BG[i] = C(GRAY, 1); return set(i, z > 1.03 ? '=' : '|', C(GRAY, L)), true;
    }
    homeOutdoorRay(i); return true;
  }
  for (const win of def.windows) if (face === win.face && Math.abs(along - win.center) < win.half && z > (win.bottom??.85) && z < (win.top??(def.tier ? 2.95 : 2.5))) {
    const du = Math.abs(along - win.center), bottom=win.bottom??.85,top=win.top??(def.tier ? 2.95 : 2.5);
    if (!def.builtWindows && (du > win.half - 0.09 || z < bottom+.1 || z > top - 0.1 || du < 0.035 || Math.abs(z - 2.12) < 0.035)) {
      BG[i] = C(def.tier === 2 ? WHITE : BRICK, 2 + L * 0.25); return set(i, du < 0.035 || du > win.half - 0.09 ? '|' : '=', C(WHITE, L)), true;
    }
    if(room.kind==='islandhome'){const marks=COVE_VIEW.marks.get(face)||[];if(!COVE_VIEW.marks.has(face))COVE_VIEW.marks.set(face,marks);marks.push([i,d]);BG[i]=C(CYAN,4);set(i,' ',0);}
    else homeView(i, u, z, face); return true;
  }
  BG[i] = C(def.tier === 2 ? STONE : WHITE, 3 + L * 0.38);
  if (!def.builtSkirting && z < 0.12 || !def.builtCornices && z > (def.height || 3) - 0.16 || def.tier === 2 && !def.builtPanelling && Math.abs(z - 0.9) < 0.045) return set(i, '=', C(def.tier === 2 ? YEL : WHITE, L)), true;
  return set(i, def.tier === 2 && !def.builtPanelling && z < 0.9 && Math.abs(fract(along / 0.8) - 0.5) > 0.46 ? '|' : ' ', C(BRICK, L * 0.6)), true;
}
function bankWall(i, u, uStep, z, d, mx, my, L) {
  if (mx === room.W - 1 && z < 2.6) { // the vault door on the right-hand wall
    const du = u - room.H / 2, dz = z - 1.3, rr = Math.hypot(du, dz);
    if (rr < 1.1) {
      BG[i] = C(GRAY, 3);
      if (rr > 1.0) { set(i, 'O', C(GRAY, 15)); return true; }
      if (rr < 0.2) { set(i, '@', C(YEL, 14)); return true; }
      const spoke = Math.abs(fract(Math.atan2(dz, du) / (Math.PI / 4)) - 0.5) > 0.42 && rr < 0.85;
      set(i, spoke ? '=' : '#', C(GRAY, spoke ? 14 : L * 0.7)); return true;
    }
  }
  if (my === 0) return false; // back wall: the sign
  set(i, noise(u * 2, z * 2, 7) > 0.62 ? '~' : ' ', C(GRAY, L * 0.6)); BG[i] = C(WHITE, 3); return true; // marble
}
function karaokeWall(i, u, uStep, z, d, mx, my, L) { // the lyrics are on the mounted screen (karaoke-stage.js)
  set(i, ' ', 0); BG[i] = C(MAG, 0.7 + L * 0.05); return true; // a dark plum, the screen and the disco ceiling do the rest
}
function petWall(i, u, uStep, z, d, mx, my, L) { // walls of fish tanks
  set(i, ' ', 0);
  if (z < 0.78) { BG[i] = C(BRICK, 1.5 + L * 0.12); return true; }
  if (z > 1.92) return false;
  if (z < 0.82 || z > 1.88 || fract(u / 1.6) < 0.03) { BG[i] = C(GRAY, 1.6 + L * 0.2); return true; }
  BG[i] = C(BLUE, 3);
  const lane = Math.floor(z * 7), dir = lane & 1 ? 1 : -1, s = fract(u * 0.7 - T * 0.25 * dir + hash(lane, mx + my, 3));
  if (s < 0.14) { // one of the aquarium's little species, 20 cm long (s runs 0.7 to the metre), swimming along its lane
    const f = FISH[['tiny', 'clown', 'tang', 'tiny'][lane & 3]], q = s / 0.14;
    const fish = f.shape(dir > 0 ? q : 1 - q, (fract(z * 7) - 0.5) / 7 / (0.2 * f.h / f.len), T + lane, lane >> 2);
    if (fish) { BG[i] = C(fish[0], clamp(L * fish[1] * 0.9, 1, 15)); set(i, ' ', 0); return true; }
  }
  const bx = fract(u * 10) - 0.5, bz = fract(z * 10 - T * 2) - 0.5; // bubbles: a little disc in one 10 cm square in thirty
  if (bx * bx + bz * bz < 0.05 && hash(Math.floor(u * 10), Math.floor(z * 10 - T * 2), 5) > 0.97) BG[i] = C(WHITE, 9);
  set(i, ' ', 0); return true;
}
function floristWall(i, u, uStep, z, d, mx, my, L) { // vines and blooms on the side walls
  if (my === 0 || z > 2.3) return false;
  const h = hash(Math.floor(u * 5), Math.floor(z * 5), 17);
  set(i, ' ', 0);
  // Leaf patches and flowers settle to a plain green wall further off, so they never shimmer.
  if (Math.max(uStep, d / projY) > 0.07) { BG[i] = C(GREEN, 1.7 + L * 0.12); return true; }
  BG[i] = h > 0.85 ? C(ITEM_COL[h * 100 & 7], 3.5 + L * 0.15) : h > 0.5 ? C(GREEN, 2.2 + L * 0.15) : C(GREEN, 1.2 + L * 0.1); return true;
}
function stationWall(i, u, uStep, z, d, mx, my, L) {
  const fp=Math.max(uStep,d/projY);
  set(i,' ',0);
  if (mx < 9 || mx > 36) {
    const end=mx===0||mx===room.W-1;
    const lamp=end?Math.abs(z-1.5)<.12&&Math.abs(fract(u)-.5)<.12:Math.abs(fract(u/5)-.5)<.04&&Math.abs(z-2.3)<.08;
    const course=coveGroove(z,.3,.012,fp);
    BG[i]=lamp?C(end?RED:WARM,13):C(GRAY,.7+L*.08-course*.5);return true;
  }
  const far = my === room.H - 1, u0 = Math.floor((u - 2) / 8) * 8 + 6;
  if (z > 1.55 && z < 1.95 && (my === ST_TRACK - 6 || far)) {
    if (wallText(i, u, uStep, z, d, room.word, u0, 1.75, .312, .438, C(WHITE, 15), C(GREEN, 4))) return true;
    BG[i]=C(GREEN,4);return true;
  }
  if (far) {
    const lamp=z>2.25&&z<2.4&&fract(u/4)<.05;
    BG[i]=lamp?C(WARM,13):C(GRAY,1+L*.08-coveGroove(z,.3,.015,fp)*.5);return true;
  }
  BG[i]=C(WHITE,2+L*.25-coursedJoint(u,z,.3,.3,uStep,d)*1.5);return true;
}
function trainWall(i, u, uStep, z, d, mx, my, L) {
  const side=my===0||my===room.H-1,fp=Math.abs(uStep);
  let base=GRAY,level=2.6+L*.3;
  if(side&&z>1.05&&z<1.95){
    const frame=coveGroove(u,1.8,.04,fp)>.5||z<1.09||z>1.91;
    const near=fract(u*1.2+room.track*4)<.06,far=fract(u*.5+room.track*1.5+.3)<.04;
    base=frame?GRAY:near||far?YEL:GRAY;level=frame?1.7+L*.2:near?12:far?6:1;
  }else if(side&&z>2.05&&z<2.4){
    BG[i]=C(WHITE,2+L*.22);
    const k=Math.floor(u/6),ad=ADS[mod(k,ADS.length)];
    if(wallText(i,u,uStep,z,d,ad,k*6+3,2.22,.15,.3,C(NEON[mod(k,4)],14),BG[i]))return true;
    set(i,' ',0);return true;
  }else{
    level-=coveGroove(u,2.5,.015,fp)*.7;
    if(z<.13)level=1+L*.18;
    else if(z>.85&&z<1.02){base=ORANGE;level=2.4+L*.3;}
  }
  BG[i]=C(base,level);set(i,' ',0);return true;
}

function roomWall(i, u, uStep, z, h, d, side, mx, my, fog, wc) {
  const R = room, D = R.def, c = roomAt(mx, my), L = fog * (side ? 10 : 14) * D.light;
  BG[i] = NONE;
  if (c === 'D' && R.kind !== 'cathedral' && !D.doorWall) { // the way out: glass doors, or stairs up from the subway
    if (R.kind === 'station') {
      // The doorway reaches the sign's lower edge; keep the complete sign 6cm below the ceiling.
      if (z > STATION_EXIT_Z - STATION_EXIT_H / 2 - 0.04) return wallText(i, u, uStep, z, d, 'EXIT', 11.5, STATION_EXIT_Z, 0.25, STATION_EXIT_H, C(GREEN, 15)) || set(i, '=', C(GRAY, L));
      set(i, ' ', 0); BG[i] = C(day > 0.3 ? WHITE : WARM, 3 + day * 7); return; // daylight (or streetlight) from the top
    }
    if (!R.shopDoors?.length) return sharedGlassDoor(i, u, z, L);
    if (z < SHOP_DOOR.head && R.kind !== 'terminal') return shopDoorGlass(i, u, z, mx, my) || sharedGlassDoor(i, u, z, L); // (its frame and handles are built: shop-doors.js. The airport's walls are glass already)
  } // (over the door's head the wall carries on)
  if (c === 'E') { // elevator (or whatever this building has instead: lobbies.js)
    if (D.liftWall) return D.liftWall(i, u, uStep, z, d, mx, my, L);
    if (z > 2.25) return z < 2.72 && wallText(i, u, uStep, z, d, 'ROOF ^', D.ex, 2.5, 0.2, 0.34, C(GREEN, 15), C(GRAY, 1)) || solidCell(i, GRAY, z < 2.31 ? 4 + L * .2 : z < 2.72 ? 1 : 2.6 + L * .15);
    const e = Math.abs(u - D.ex); // two brushed steel leaves, meeting in the middle
    return solidCell(i, GRAY, e < Math.max(.018, uStep * .5) ? .8 : z < .12 ? 1.6 + L * .1 : 2.8 + L * .22 + (e < .06 ? 1 : 0) - (Math.abs(z - 1.1) < .02 ? 1 : 0));
  }
  if (TANKS[c]) return tankCell(i, u, uStep, z, d, side, mx, my, L, c, wc);
  if (wcFaceInside(mx, my, side)) return wcWall(i, u, z, L, uStep, d); // in the bathroom
  if (c === 'W' && D.wc) { // the bathroom's wall seen from outside: the room's own walls (or a plain one), the WC sign by the doorway
    const [sx, sy, su] = D.wc.sign; // (u runs whichever way reads left to right, so it's negative from some sides)
    if (mx === sx && my === sy && wallText(i, u, uStep, z, d, 'WC', Math.sign(u) * su, 1.95, 0.22, 0.3, C(CYAN, 15), C(BLUE, 3))) return;
    if (D.home) {
      BG[i] = C(WHITE, 3 + L * 0.3);
      return set(i, wcFaceInside(mx, my, side) && (fract(u * 3) < 0.08 || fract(z * 3) < 0.08) ? '+' : !D.builtSkirting && z < 0.12 ? '=' : ' ', C(GRAY, L * 0.6));
    }
    if (D.wall && D.wall(i, u, uStep, z, d, mx, my, L)) return;
    return sharedWallFinish(i, u, uStep, z, d, mx, my, L);
  }
  if (D.sign && my === 0 && wallText(i, u, uStep, z, d, R.word, D.signAt ?? R.W / 2, 2.45, 0.5, 0.375, C(R.neon, 15))) return;
  if (D.wall && D.wall(i, u, uStep, z, d, mx, my, L)) return;
  sharedWallFinish(i, u, uStep, z, d, mx, my, L, D.posters, D.neon ? R.neon : undefined);
}
function roomFloor(i, r, x, rx, ry) {
  const d = eye * projY / (r - hor + 0.5), wx = px + rx * d, wy = py + ry * d, f = Math.max(0, 1 - d / 30), L = f * 7 * room.def.light;
  ZB[i] = d; FL[i] = 1;
  if(room.def.floor==='station'&&wy>(wx>=9&&wx<=37?SUBWAY_TRACK.edge:ST_TRACK-1)){
    // Reproject onto the lower bed before recording depth. A zero-height
    // floor here would invisibly occlude the wheels, rails and platform face.
    const bedD=(eye-SUBWAY_TRACK.bed)*projY/(r-hor+.5),bx=px+rx*bedD,by=py+ry*bedD;
    const light=Math.max(0,1-bedD/30)*7*room.def.light,fp=homeBalconyPavingFootprint(bedD,eye-SUBWAY_TRACK.bed);
    ZB[i]=bedD;BG[i]=C(GRAY,.6+light*.13-.3*coveGroove(bx+by*.3,.23,.05,fp));return set(i,' ',0);
  }
  const balcony=room.def.balcony;
  if (balcony && (wx < 0 || wy < 0 || wx >= room.W || wy >= room.H || wx>=balcony.x1&&wy>=balcony.y0&&wy<balcony.y1)) { FL[i] = 0; return homeOutdoorRay(i, rx, ry); }
  if (room.def.wc && inWc(wx, wy)) { if(ROOM_FLOORS[room.def.bathFloor])return ROOM_FLOORS[room.def.bathFloor](i,f,wx,wy,r,x,L);const k = (Math.floor(wx * 5) + Math.floor(wy * 5)) & 1; BG[i] = k ? C(WHITE, 1.3 + L * 0.2) : C(GRAY, 0.5 + L * 0.06); return set(i, ' ', 0); }
  if (ROOM_FLOORS[room.def.floor]) return ROOM_FLOORS[room.def.floor](i, f, wx, wy, r, x, L);
  switch (room.def.floor) {
    case 'home': {
      const b = room.def.balcony;
      const door=room.def.frenchDoor;
      // The existing floor owns both the flush threshold and the paving;
      // there is no second slab or raised lip over it.
      if (b && (wx>=b.x0&&wy>=b.y0&&wy<b.y1 || door&&wx>=door.wall&&wx<door.wall+door.thickness&&wy>=door.start&&wy<door.end)) {
        return homeBalconyPaving(i,wx-door.wall,wy-b.y0,L*15/7,homeBalconyPavingFootprint(d,eye));
      }
      return homeFloorFinish(i,wx,wy,L,homeBalconyPavingFootprint(d,eye));
    }
    case 'royal': {
      const ex = Math.min(wx - 1, room.W - 1 - wx), ey = Math.min(wy - 1, room.H - 1 - wy), edge = Math.min(ex, ey), fp = homeBalconyPavingFootprint(d, eye);
      if (edge < .3) return solidCell(i, BRICK, 1.5 + f * 2 - coveGroove(wx + wy, .4, .03, fp)); // boards round the carpet
      if (edge > .4 && edge < .5) return solidCell(i, YEL, 2.4 + f * 3.5); // its gold border
      const motif = Math.abs(fract(wx / .7) - .5) + Math.abs(fract(wy / .7) - .5);
      return motif < .13 && fp < .12 ? solidCell(i, YEL, 2 + f * 3) : solidCell(i, RED, 1.7 + f * 2.6 - (motif > .32 && motif < .4 && fp < .1 ? .8 : 0));
    }
    case 'train': return subwayCabinFloor(i,wx,wy,L,homeBalconyPavingFootprint(d,eye));
    case 'rubber': return solidCell(i, GRAY, 1.1 + f * 1.6 + (d < 5 && hash(Math.floor(wx * 14), Math.floor(wy * 14), 71) > .86 ? 1 : 0)); // black rubber, flecked
    case 'aqua': return aquaFloor(i, f, wx, wy);
    case 'cathedral': return cathedralFloor(i, f, wx, wy);
    case 'conservatory': return conservatoryFloor(i, f, wx, wy);
    case 'jade': return jadeFloor(i, f, wx, wy);
    case 'casino': return casinoFloor(i, f, wx, wy);
    case 'aviary': return aviaryFloor(i, f, wx, wy);
    case 'marble': BG[i] = (Math.floor(wx) + Math.floor(wy)) & 1 ? C(WHITE, 2 + f * 3) : C(GRAY, 1); return set(i, ' ', 0);
    case 'station': {
      const fp=homeBalconyPavingFootprint(d,eye);set(i,' ',0);
      if(wy>ST_TRACK-1){BG[i]=C(YEL,2+L*.5-coveGroove(wx,.15,.025,fp));return;}
      const grout=Math.max(coveGroove(wx,1,.035,fp),coveGroove(wy,1,.035,fp));
      BG[i]=C(STONE,1.5+L*.4-grout);return;
    }
    default: {
      const edge = fract(wx) < 0.06 || fract(wy) < 0.06;
      set(i, edge ? '+' : (Math.floor(wx) + Math.floor(wy)) & 1 ? '.' : ' ', C(edge ? GRAY : WHITE, L));
    }
  }
}
// ---- ceiling lights, laid out to fit the room: each fitting hangs whole over the floor (or a shelf, or anything else
// the ceiling shows over), a hand's width clear of the walls, never over a doorway, and they're spread evenly over each
// part of the room its walls divide it into (the shop, the back room, the toilet), not a pattern tiled from the corner
// that the walls cut through. spec: { s: spacing, r: radius } round fittings; { s, w, strip: true } tubes running along
// y; { s, r, track: true } tracks along x every s with a spot every r. Cached on the room as a mask, CEIL_RES a metre:
// 1 a fitting (lit), 2 a track
const CEIL_RES = 20, CEIL_GAP = 0.2;
function ceilMask(key, spec) {
  const R = room;
  if (R.ceilMasks?.[key]) return R.ceilMasks[key];
  const W = R.W, H = R.H, top = (R.def.height || 3) - 0.05, RW = W * CEIL_RES, mask = new Uint8Array(RW * H * CEIL_RES);
  const under = (x, y) => x >= 0 && y >= 0 && x < W && y < H && ROOMW.cell(x, y) < top;
  // doorways: a run of one to three cells through a wall a cell thick (the far side of the wall's ends open)
  const door = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!under(x, y)) continue;
    let a = x, b = x;
    while (under(a - 1, y)) a--; while (under(b + 1, y)) b++;
    if (b - a < 3 && (under(a - 1, y - 1) || under(b + 1, y - 1)) && (under(a - 1, y + 1) || under(b + 1, y + 1))) door[y * W + x] = 1;
    a = y; b = y;
    while (under(x, a - 1)) a--; while (under(x, b + 1)) b++;
    if (b - a < 3 && (under(x - 1, a - 1) || under(x - 1, b + 1)) && (under(x + 1, a - 1) || under(x + 1, b + 1))) door[y * W + x] = 1;
  }
  // the parts of the room: what's left joined up once the doorways are taken out
  const part = new Int16Array(W * H).fill(-1), parts = [];
  for (let k = 0; k < W * H; k++) {
    if (part[k] >= 0 || door[k] || !under(k % W, k / W | 0)) continue;
    const box = [W, H, 0, 0], q = [k]; part[k] = parts.length;
    while (q.length) {
      const c = q.pop(), x = c % W, y = c / W | 0;
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x + 1); box[3] = Math.max(box[3], y + 1);
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const n = ny * W + nx;
        if (nx >= 0 && ny >= 0 && nx < W && ny < H && part[n] < 0 && !door[n] && under(nx, ny)) { part[n] = parts.length; q.push(n); }
      }
    }
    parts.push(box);
  }
  const tall = R.props.filter(p => p.box && !p.walk && p.box.z1 >= top).map(p => p.box); // (lintels and the like, up to the ceiling)
  const fits = (id, x0, y0, x1, y1) => { // is all of [x0, x1] x [y0, y1], and a gap round it, over this part of the room?
    for (let y = Math.floor(y0 - CEIL_GAP); y <= Math.floor(y1 + CEIL_GAP); y++) for (let x = Math.floor(x0 - CEIL_GAP); x <= Math.floor(x1 + CEIL_GAP); x++)
      if (x < 0 || y < 0 || x >= W || y >= H || part[y * W + x] !== id) return false;
    return !tall.some(b => inBox(b, (x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) / 2 + 0.1));
  };
  const paint = (x0, y0, x1, y1, v, round) => {
    if(spec.onFitting)spec.onFitting(x0,y0,x1,y1,v,round);
    for (let py = Math.max(0, Math.floor(y0 * CEIL_RES)); py < Math.min(H * CEIL_RES, Math.ceil(y1 * CEIL_RES)); py++)
      for (let qx = Math.max(0, Math.floor(x0 * CEIL_RES)); qx < Math.min(RW, Math.ceil(x1 * CEIL_RES)); qx++) {
        const u = (qx + 0.5) / CEIL_RES, w = (py + 0.5) / CEIL_RES;
        if (!round || Math.hypot(u - (x0 + x1) / 2, w - (y0 + y1) / 2) < (x1 - x0) / 2) mask[py * RW + qx] = v; // (a spot over its track)
      }
  };
  const even = (a, b, s) => { const n = Math.max(1, Math.round((b - a) / s)), d = (b - a) / n; return Array.from({ length: n }, (_, k) => a + (k + 0.5) * d); };
  parts.forEach(([x0, y0, x1, y1], id) => {
    if (spec.strip) for (const cx of even(x0, x1, spec.s)) { // tubes along y, broken where they'd run into a wall
      if (spec.keep && !spec.keep(cx)) continue;
      let ya = -1;
      for (let y = y0; y <= y1; y++) {
        const ok = y < y1 && fits(id, cx - spec.w / 2, y + 0.5, cx + spec.w / 2, y + 0.5);
        if (ok && ya < 0) ya = y;
        if (!ok && ya >= 0) { if (y - ya >= 1) paint(cx - spec.w / 2, ya + 0.3, cx + spec.w / 2, y - 0.3, 1); ya = -1; }
      }
    } else if (spec.track) for (const cy of even(y0, y1, spec.s)) { // a track along x, spots spaced along it
      let xa = -1;
      for (let x = x0; x <= x1; x++) {
        const ok = x < x1 && fits(id, x + 0.5, cy - 0.04, x + 0.5, cy + 0.04);
        if (ok && xa < 0) xa = x;
        if (!ok && xa >= 0) {
          if (x - xa >= 1) { paint(xa + 0.3, cy - 0.04, x - 0.3, cy + 0.04, 2); for (const sx of even(xa + 0.3, x - 0.3, spec.r)) paint(sx - 0.1, cy - 0.1, sx + 0.1, cy + 0.1, 1, true); }
          xa = -1;
        }
      }
    } else for (const cy of even(y0, y1, spec.s)) for (const cx of even(x0, x1, spec.s)) // round fittings on an even grid
      if (fits(id, cx - spec.r, cy - spec.r, cx + spec.r, cy + spec.r)) paint(cx - spec.r, cy - spec.r, cx + spec.r, cy + spec.r, 1, true);
  });
  (R.ceilMasks ||= {})[key] = mask;
  return mask;
}
const ceilAt = (key, spec, wx, wy) => {
  if (wx < 0 || wy < 0 || wx >= room.W || wy >= room.H) return 0;
  return ceilMask(key, spec)[Math.floor(wy * CEIL_RES) * room.W * CEIL_RES + Math.floor(wx * CEIL_RES)];
};
const CEIL_PENDANT = { s: 2, r: 0.14 }, CEIL_STRIP = { s: 2.5, w: 0.4, strip: true },
  CEIL_STATION = { s: 2.5, w: 0.4, strip: true, keep: x => x > 9 && x < 37 }; // (not down the tunnels)
function roomCeil(i, r, x, rx, ry) {
  const d = ((room.def.height || 3) - eye) * projY / (hor - r - 0.5), wx = px + rx * d, wy = py + ry * d;
  ZB[i] = d; FL[i] = 0;
  const st = room.def.ceil;
  if (ROOM_CEILS[st]) return ROOM_CEILS[st](i, r, x, wx, wy);
  if(st==='strip'&&prepareInteriorBattens()){BG[i]=C(GRAY,2.3);set(i,' ',0);return;}
  if (st === 'home') {
    const b = room.def.balcony;
    if (b && (wx < 0 || wy < 0 || wx >= room.W || wy >= room.H || wx >= b.x0 - 1 && wy >= b.y0 && wy < b.y1)) return homeOutdoorRay(i, rx, ry);
    BG[i] = C(WHITE,2+3*room.def.light/(room.homeBaseLight||room.def.light));
    return set(i,' ',0); // Light comes from the fitted pendant model below.
  }
  if (st === 'pendant') { // warm hanging lamps, about 2m apart
    if(prepareInteriorHanging()){BG[i]=C(BRICK,2);return set(i,' ',0);}
    return sharedPendantCeil(i, ceilAt('pendant', CEIL_PENDANT, wx, wy) === 1);
  }
  if (st === 'lantern') { // Light comes from the fitted paper shells below.
    BG[i]=C(BRICK,2);return set(i,' ',0);
  }
  if (st === 'disco') { // spots of coloured light sweeping across the ceiling
    return sharedDiscoCeil(i, wx, wy);
  }
  if (st === 'aqua') return aquaCeil(i, r, x, wx, wy);
  if (st === 'cathedral') return cathedralCeil(i, wx, wy);
  if (st === 'glass') return glassCeil(i, wx, wy);
  if (st === 'chandelier') return casinoCeil(i, wx, wy);
  if (st === 'dark') return sharedDarkCeil(i);
  if(room.kind==='train'){BG[i]=C(WHITE,2.5);set(i,' ',0);return;}
  if(room.kind==='station'){BG[i]=C(GRAY,2.4-coveGroove(wx,2.5,.015,d/projY)*.5);set(i,' ',0);return;}
  const strip = room.kind === 'station' ? ceilAt('station', CEIL_STATION, wx, wy) === 1 : ceilAt('strip', CEIL_STRIP, wx, wy) === 1; // fluorescent tubes
  if (strip && !tubeLit(Math.round(wx / 2.5) * 97 + Math.floor(wy / 2.5))) { BG[i] = C(GRAY, CEIL_OFF_LAMP); return set(i, ' ', 0); } // (a tube switched off, or failing: room-light.js)
  set(i, strip ? '=' : (r + x) % 3 ? ' ' : '.', strip ? C(WHITE, 15) : C(GRAY, 3));
}
// (through: it's been seen to leave what's behind it showing)
const roomSolid = s => !s.fig && !s.tick && !s.through && !!(s.draw || s.box);
function roomSprites() {
  prepareInteriorBattens();prepareInteriorHanging();
  const moving = furnishingPlacement?.part?.key; // (the piece you're moving shows only as its preview: home-furnishing-ui.js)
  const drawn = GRID.drawn; // (what the render workers have drawn already: render-furniture.js)
  // the solid furniture first, then in their order the people, whatever moves and what you can see through, for the rest to show behind it
  gridNoWall();
  for (const s of room.props) if (roomSolid(s) && !(drawn && drawn.has(s)) && !s.hidden && !(moving != null && s.furnishingKey === moving)) {
    drawnThrough = false;
    if (s.draw) drawRoomProp(s); else drawBox({ ...s.box, x: s.box.x - px, y: s.box.y - py }, s.shade);
    if (drawnThrough) s.through = true;
  }
  for (const s of room.props) {
    if(s.hidden||roomSolid(s))continue;
    if(s.videoCustomer&&s.dead)continue;
    if (s.tick && !s.dead) s.tick(s); // (someone walking about)
    if (moving != null && s.furnishingKey === moving) continue;
    if (s.draw) { drawRoomProp(s); continue; } // a piece of furniture that draws itself (room models; its box, if any, only blocks)
    if (s.box) { drawBox({ ...s.box, x: s.box.x - px, y: s.box.y - py }, s.shade); continue; }
    if (s.bench) { drawBench(s.x - px, s.y - py, s.fx, s.fy, 0.1); continue; }
    if (s.vm) { drawVending(s.vm, s.x - px, s.y - py, 10); continue; } // a vending machine, life size
    if (s.fig) { drawFigProp(s, s.x - px, s.y - py); continue; } // somebody
    if (s.art) drawArt(s.x - px, s.y - py, s.z, s.w, s.h, typeof s.art === 'function' ? s.art() : s.art, s.col); // (a seat marker draws nothing: what it's on does)
  }
  const at = placeKey();
  for (const d of dropped) if (d.at === at) drawDropped(d, d.x - px, d.y - py, 1); // things you put down in here
  const home = homeRecord(room);
  if (home) {
    drawWorkshopPreview();
    const { pet } = homeLayout(room);
    for(const p of homeShelfLayout())if(!drawHomeKeepsake(p))drawDropped({...p.it,displayZ:p.z,displaySize:{w:p.size.radius*2,h:p.size.height}},p.x-px,p.y-py,1);
    const pets = home.pets || (home.pet ? [home.pet] : []);
    // the pets: sat by their spot, turning to watch you when you're close, else gazing out into the room
    const watch = (x, y) => Math.hypot(x - px, y - py) < 2.5 ? [0, 0] : [1, 0.4];
    if (pets.includes('petcat')) { const x = pet[0] - 0.12, y = pet[1]; drawAnimal(x - px, y - py, 0, 0.75, ...watch(x, y), CAT_LOOK, fract(T / 5) < 0.05 ? 1 : 0, { light: 6 }); }
    if (pets.includes('petdog')) { const x = pet[0] + 0.5, y = pet[1]; drawAnimal(x - px, y - py, 0, 1.22, ...watch(x, y), dogLook(BRICK), 5 + ((T * (Math.hypot(x - px, y - py) < 2.5 ? 6 : 1.5)) & 1), { light: 6 }); }
  }
  if (room.kind === 'station') {
    const tx = trainX(room);
    if (tx !== null) for (const k of [-1, 0, 1]) drawSubwayTrainCar(tx + k * SUBWAY_CAR.spacing - px, ST_TRACK + .9 - py, k);
  }
  drawRoomPolice();
}
const ROOMW = { cell: (x, y) => {
                  if (room.def.balcony && (x < 0 || y < 0 || x >= room.W || y >= room.H)) return 0;
                  const c = roomAt(x, y); return c === '.' ? 0 : c === 'B' ? 1.1 : c === 'S' ? 2.2 : c === 'L' ? 2.6 : c === 'G' ? 4 : room.def.height || 3;
                },
                wall: roomWall, floor: roomFloor, sky: roomCeil, sprites: roomSprites };
