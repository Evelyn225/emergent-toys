// The way out of a shop: two glazed leaves in a frame, with the real street through the glass (homeCityView, as the
// hotel's front entrance has). Every room with an ordinary pair of 'D' cells in its front or back wall gets one, in
// makeRoom; the ones with an entrance of their own (doorWall) don't. Nothing here is solid: the 'D' cells already are the exit.
const SHOP_DOOR = { top: 2.2, head: 2.32 };
const SHOP_DOOR_OWN = new Set(['lift', 'train', 'station', 'cathedral', 'potty', 'stadium', 'backrooms']);
// what the frame's made of: painted timber (a deeper kick panel, a rail across the middle), brass, or plain aluminium
const SHOP_DOOR_LOOK = {};
for (const [col, timber, kinds] of [
  [BRICK, 1, 'bar books tea kissaten cafe bakery tobacco herbs tailor izakaya realty barber thrift roastery antiques pawn records icecream'],
  [GREEN, 1, 'florist grocer bagelshop juicebar fruitshop delicatessen deli taqueria markethall'],
  [RED, 1, 'diner pizzeria burgerjoint dumplings dimsum noodle noodlehouse jade chickenshop takoyaki yakitori sushibar'],
  [BLUE, 1, 'bento kebabshop thai pho toys petshop'],
  [YEL, 0, 'casino cinema jeweler exchange bellelobby stripclub tower grandhotelheist'],
]) for (const kind of kinds.split(' ')) SHOP_DOOR_LOOK[kind] = { col, timber: !!timber };

function shopDoorRuns(r) { // each pair of door cells: its middle, and which wall (1: the front, the last row; -1: the back)
  const out = [];
  if (r.def.doorWall || SHOP_DOOR_OWN.has(r.kind) || r.def.liftWall && r.def.home) return out;
  for (const [y, out1] of [[r.H - 1, 1], [0, -1]]) for (const m of String(r.grid[y]).matchAll(/D+/g)) if (m[0].length === 2) out.push({ x: m.index + 1, y: out1 > 0 ? y : 1, wall: out1 });
  return out;
}
function SHOP_DOORS(r, run) {
  const { col, timber } = SHOP_DOOR_LOOK[r.kind] || { col: GRAY, timber: false }, parts = [], w = run.wall;
  const metal = (i, t, L) => coveMetal(i, L, HIT.nx, HIT.ny, HIT.nz, timber ? YEL : col);
  const frame = timber ? (i, t, L) => { BG[i] = C(col, 2.1 + L * .3 * coveLight(HIT.nx, HIT.ny, HIT.nz)); set(i, ' ', 0); return true; } : metal;
  const dark = (i, t, L) => { BG[i] = C(GRAY, .4 + L * .05); set(i, ' ', 0); return true; };
  const card = (i, t, L) => { // the opening hours, seen from behind: a white card with the lines showing through
    BG[i] = C(WHITE, 5 + L * .25 - coveGroove(HIT.w, .045, .014, t / projY) * 2.2); set(i, ' ', 0); return true; };
  const box = (role, u, v, a, b, z0, z1, round, shade) => { const p = hotelLobbyRound(parts, role, a, b, z0, z1, round, shade); p.box.x = u; p.box.y = -v * w; };
  const kick = timber ? .5 : .14, stile = timber ? .05 : .034;
  box('threshold', 0, .055, 1, .055, 0, .025, .006, metal);
  for (const e of [-1, 1]) box('jamb', e * .93, .055, .07, .055, .025, SHOP_DOOR.top, .008, frame);
  box('head', 0, .055, 1, .055, SHOP_DOOR.top, SHOP_DOOR.head, .008, frame);
  box('gasket', 0, .026, .006, .012, .025, SHOP_DOOR.top, 0, dark);
  for (const e of [-1, 1]) {
    box('kick', e * .4305, .042, .4245, .018, .025, kick, .004, frame);
    box('rail', e * .4305, .042, .4245, .018, 2.1, SHOP_DOOR.top, .004, frame);
    if (timber) box('panel', e * .4305, .064, .29, .006, .12, kick - .08, .003, frame); // (a raised panel on the kick board)
    for (const u of [e * (stile + .008), e * (.854 - stile)]) box('stile', u, .042, stile, .018, kick, 2.1, .004, frame);
    for (const u of [.1, .78]) hotelLobbyTube(parts, 'bar-post', e * u, -.060 * w, 1.05, e * u, -.125 * w, 1.05, .009, metal);
    hotelLobbyTube(parts, 'push-bar', e * .1, -.125 * w, 1.05, e * .78, -.125 * w, 1.05, .014, metal);
  }
  box('card', -.62, .03, .1, .004, 1.42, 1.72, 0, card);
  return { ...ROOM_MODEL(run.x, run.y, hotelLobbyDraw(parts)), walk: true, radius: 1.16, shopDoor: { parts, wall: w } };
}
function shopDoorMat(r, run) { // a coir mat inside the front door
  return { ...ROOM_MODEL(run.x, run.y - run.wall * .62, (vx, vy) => drawBox(boxAt(vx, vy, 1, 0, .78, .4, 0, .012), (i, t, L) => {
    const edge = Math.abs(HIT.u) > .72 || Math.abs(HIT.v) > .34;
    BG[i] = C(edge ? GRAY : BRICK, edge ? .7 : 1.1 + L * .1); set(i, ' ', 0); return true; })), walk: true, radius: .9, shopMat: true };
}
const shopDoorProps = r => { r.shopDoors = shopDoorRuns(r); return r.shopDoors.flatMap(run => run.wall > 0 ? [SHOP_DOORS(r, run), shopDoorMat(r, run)] : [SHOP_DOORS(r, run)]); };

// Where that door is in the city: just outside the building at `ret`, looking away from it. The back wall's is found by
// going through the building to its far side. null: there's nothing open out there to see.
function shopDoorOutside(r, wall) {
  const seen = r.shopDoorOutside ||= {};
  if (wall in seen) return seen[wall];
  const e = homeExterior(r), ret = r.ret || [e.x0 - .1, (e.y0 + e.y1) / 2], open = (x, y) => !map[idx(Math.floor(x), Math.floor(y))];
  const at = [[e.x0 - .01, clamp(ret[1], e.y0, e.y1 - .001), -1, 0], [e.x1 + .01, clamp(ret[1], e.y0, e.y1 - .001), 1, 0], [clamp(ret[0], e.x0, e.x1 - .001), e.y0 - .01, 0, -1], [clamp(ret[0], e.x0, e.x1 - .001), e.y1 + .01, 0, 1]]
    .map(([x, y, nx, ny]) => ({ x, y, nx, ny, d: Math.hypot(x - ret[0], y - ret[1]) + (open(x, y) ? 0 : 100) })).sort((p, q) => p.d - q.d)[0];
  let v = at.d < 100 ? at : null;
  if (v && wall < 0) { let k = 1; while (k < 16 && !open(v.x - v.nx * k, v.y - v.ny * k)) k++; v = k < 16 ? { ...v, x: v.x - v.nx * k, y: v.y - v.ny * k } : null; }
  if (v) v.up = outdoorGroundHeight(v.x, v.y);
  return seen[wall] = v;
}
// the street through the glass at u along the wall, z up it. False where there's no glass
function shopDoorGlass(i, u, z, mx, my) {
  if (z <= .025 || z >= SHOP_DOOR.top) return false;
  const wall = my === 0 ? -1 : 1, v = shopDoorOutside(room, wall);
  if (!v) return false;
  // room +x is (ny,-nx) out there and room +y is (nx,ny): the room turned to face its street, a tenth the size
  const along = Math.abs(u), off = (along - room.W / 2) / 10, lean = (along - px) / WH.dn, vz = (z - eye) / WH.dn, up = z / 10;
  const wx = v.nx * wall + v.ny * lean, wy = v.ny * wall - v.nx * lean;
  homeCityView(i, v.x + v.ny * off, v.y - v.nx * off, v.up + up, wx, wy, vz);
  if (BG[i] >> 4 === GREEN && vz < 0) { // the ground beside the road is paving, unless it's a park's
    const t = (v.up + up) / -vz, gx = v.x + v.ny * off + wx * t, gy = v.y - v.nx * off + wy * t;
    if (!blockKind(Math.floor(gx / 8), Math.floor(gy / 8))) BG[i] = C(GRAY, 1.6 + day * 4.6 - coveGroove(gx, .15, .008, t / projX) * .6);
  }
  set(i, ' ', 0); // (no typed windows or road marks this close to the glass)
  return true;
}
