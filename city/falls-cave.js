// ===== behind the waterfall on Fern Island. The stream comes over a rock face (FERN_CRAG, islands.js), and there's a gap
// in it behind the water. Walk in: a short wet cave, and at the end of it a lift. Nobody's said what it's for. It goes
// one place, down, and the doors open on the far wall of the backrooms, 68m from the seam. It works from down there too,
// so it's a way between the island and the city for anybody who doesn't mind the walk.
// The lift's like any other (lift-render.js, lift-view.js) but for having two stops and one button: def.lift.two.
const FALLS_LIFT = { style: 'cage', half: .8, top: 2.15, show: 2.38, wall: [GRAY, 2], floor: [GRAY, 1.4], name: 'lift', two: true };
const FALLS_STOREYS = 12, FALLS_DOWN = 28; // (how deep it is, for the ride; where the doors are along the backrooms' north wall)

// ---- the rock face, built with the rest of the island (islands-render.js buildIslandScenery)
let fernLip = null; // (the water over the top: it lies on the rock, where the rest of the cascade lies on the ground)
function buildFernCrag() {
  const { x, y0, y1, hl, z1 } = FERN_CRAG, y = (y0 + y1) / 2, hw = (y1 - y0) / 2, z0 = terrainHeight(x, y1) - .12, k = .35, foot = hl + k * z0;
  const crag = Object.assign(islandDetail(x, y, hl, hw, z0, z1, 'rock'), { seed: .3, crag: true, planes: [[0, 1, 0, hw], [0, -1, 0, hw], [1, 0, k, foot], [-1, 0, k, foot], [0, 0, 1, z1], [0, 0, -1, -z0]] });
  ISLAND_OBSTACLES.push(crag);
  for (const [u, v, size] of [[-.52, .12, .13], [.5, .1, .16], [-.36, .16, .07], [.36, .2, .06]]) islandStone(x + u, y1 + v, size, hash(u * 9, v * 9, 2010));
  const top = z1 + .008; // the water across the top of it, which the cascade above runs into
  fernLip = { x, y, c: 1, s: 0, hl: .16, hw: hw + .012, z0: z1, z1: top, planes: [[1, 0, 0, .16], [-1, 0, 0, .16], [0, 1, 0, hw + .012], [0, -1, 0, hw + .012], [0, 0, 1, top], [0, 0, -1, -z1]] };
}
const fallsFoot = () => terrainHeight(FERN_CRAG.x, FERN_CRAG.y1 + .02);
// the gap, and the water in front of it (you can see there's something: it's darker there, and it isn't all covered)
function drawFernCrag() {
  if (fernLip) drawWaterCascadeSheet(fernLip);
  const { x, y1, z1, gap } = FERN_CRAG; if (py < y1 || near(px, py, x, y1) > vis) return;
  const z0 = fallsFoot() - .01, h = z0 + .215;
  drawBox(boxAt(gap - px, y1 + .002 - py, 1, 0, FALLS_GAP + .012, .002, z0, h), (i, t, L) => {
    const e = Math.abs(HIT.u) / FALLS_GAP, up = (HIT.w - z0) / .215, ragged = 1 + (noise(HIT.w * 60, HIT.u > 0 ? 1 : 5, 2011) - .5) * .25;
    if (e > ragged * Math.sqrt(Math.max(0, 1 - Math.max(0, up - .55) ** 2 / .21))) return false;
    BG[i] = C(GRAY, .25 + Math.max(0, .25 - up) * L * .1); set(i, ' ', 0); return true;
  });
  drawBox(boxAt(x - px, y1 + .02 - py, 1, 0, .15, .004, z0, z1 + .008), (i, t, L) => {
    const fall = HIT.w * 26 + T * 7, streak = noise((HIT.u + .15) * 70, fall * .5, 2012) * .6 + noise((HIT.u + .15) * 34 + 9, fall * .22, 2021) * .4, edge = Math.abs(HIT.u) > .13;
    if (streak < (edge ? .5 : .3)) return false; // (gaps in it, thinner at the sides)
    const foam = streak > .62 || HIT.w < z0 + .02;
    BG[i] = C(foam ? WHITE : streak > .5 ? CYAN : BLUE, 1.6 + day * 2 + L * .16 + (foam ? 2 + day * 2.5 : 0)); set(i, ' ', 0); return true;
  });
  for (let k = 0; k < 10; k++) { // spray at the foot of it
    const p = fract(T * .8 + k * .113), u = (hash(k, 2, 1917) - .5) * .4;
    drawArt(x + u - px, y1 + .04 + p * .09 - py, z0 + .01 + Math.sin(p * Math.PI) * .05, .022, .022, [p < .4 ? '.' : '\''], () => C(WHITE, 8 + day * 3));
  }
}
const FALLS_GAP = .058; // (half its width, in cells)
const fallsGapAt = (x, y) => worldReady && Math.abs(x - FERN_CRAG.gap) < FALLS_GAP + .012 && y < FERN_CRAG.y1 + .03 && y > FERN_CRAG.y1 - .12 && py > FERN_CRAG.y1;
const fallsOut = () => [FERN_CRAG.gap, FERN_CRAG.y1 + .2, -Math.PI / 2];
function enterFallsCave() {
  enterRoom('fallscave', { word: '', neon: CYAN, line: '', ret: fallsOut() }, [3.5, ROOM_DEFS.fallscave.grid.length - 1.7, -Math.PI / 2]);
  say('You step through the water.', 3);
}

// ---- the cave
const FALLS_CAVE = ['##EEE##', '#.....#', '#.....#', '##....#', '##...##', '#....##', '#...###', '##...##', '##...##', '##..###', '###D###'];
function fallsRock(i, u, z, L, fp, mx, my) {
  const fine = 1 - smooth(clamp(fp / .12, 0, 1)), bed = z * 2.2 + Math.sin(u * 1.7) * .4, seam = coveGroove(bed, 1, .06, fp * 2.2), lump = noise(u * 1.6, z * 1.9, 2013), wet = noise(u * 5, z * .4, 2014) > .72, run = wet && noise(u * 9, z * 1.5 + T * .5, 2020) > .7;
  BG[i] = C(run ? CYAN : lump > .72 && z < .7 ? GREEN : GRAY, (1.1 + L * .17 + (lump - .5) * 1.5 * fine) * (1 - seam * .5) * (wet && !run ? .6 : 1)); set(i, ' ', 0); return true;
}
function fallsGate(i, u, z, d, uStep, L, back) { // the lift, shut: a folding gate over a dark shaft, in an iron frame
  const S = FALLS_LIFT, ax = Math.abs(u), fp = Math.max(uStep, d / projY); set(i, ' ', 0);
  if (ax > S.half + .09 || z > S.top + .09) return back();
  if (ax > S.half || z > S.top) { BG[i] = C(BRICK, 2 + L * .2); return true; }
  const bars = Math.max(coveGroove(u + z * .5, .3, .03, fp), coveGroove(u - z * .5, .3, .03, fp));
  BG[i] = C(GRAY, .5 + (z < .08 || Math.abs(z - 1.15) < .03 ? 2.6 : bars * 2.6) + L * .1); return true;
}
ROOM_FLOORS.fallscave = (i, f, wx, wy, r, x, L) => { // wet stone, and the water running in as far as it can
  const n = noise(wx * 1.7, wy * 1.7, 2015), pool = noise(wx * .8, wy * .6, 2016) + Math.max(0, wy - 7) * .09 > .72;
  BG[i] = pool ? C(BLUE, .8 + f * 1.4 + (noise(wx * 5 + T * .7, wy * 5, 2017) > .72 ? 1.2 : 0)) : C(GRAY, (.6 + n * 1.1) * (.5 + f)); return set(i, ' ', 0);
};
ROOM_CEILS.fallscave = (i, r, x, wx, wy) => { BG[i] = C(GRAY, .5 + noise(wx * 1.5, wy * 1.5, 2018) * 1.1); return set(i, ' ', 0); };
ROOM_DEFS.fallscave = { grid: FALLS_CAVE, light: .6, height: 2.6, floor: 'fallscave', ceil: 'fallscave', sign: false, doorWall: true, ex: 3.5, lift: FALLS_LIFT,
  liftWall: (i, u, uStep, z, d, mx, my, L) => fallsGate(i, u - 3.5, z, d, uStep, L, () => fallsRock(i, u, z, L, Math.max(uStep, d / projY), mx, my)),
  wall: (i, u, uStep, z, d, mx, my, L) => {
    if (roomAt(mx, my) !== 'D') return fallsRock(i, u, z, L, Math.max(uStep, d / projY), mx, my);
    const s = noise(Math.floor(u * 14), z * 1.6 + T * 3.2, 2019), light = .15 + .85 * day; // daylight, through the back of the water
    if (z > 2.1 - Math.abs(fract(u) - .5) * .7) return fallsRock(i, u, z, L, Math.max(uStep, d / projY), mx, my);
    BG[i] = C(s > .62 ? WHITE : CYAN, (3 + s * 8) * light + .6); set(i, ' ', 0); return true;
  },
  props: r => [ // one bulb over the lift, on a wire; somebody's left a crate
    ROOM_MODEL(3.5, 1.5, (vx, vy) => { rod(vx, vy, 2.6, vx, vy, 2.42, .008, GRAY, 2); drawBox(boxAt(vx, vy, 1, 0, .05, .05, 2.3, 2.42), i => { BG[i] = C(YEL, 14); set(i, ' ', 0); return true; }); }),
    BX(1.35, 1.5, .25, .2, 0, .32, solid(BRICK, { panel: .25, top: '=' }))] };
LOBBY_KINDS.add('fallscave'); // (no bell on the way in)
// and its doors down there, in the north wall
BACKROOMS[0] = BACKROOMS[0].slice(0, FALLS_DOWN - 1) + 'EE' + BACKROOMS[0].slice(FALLS_DOWN + 1);
Object.assign(ROOM_DEFS.backrooms, { ex: FALLS_DOWN, lift: FALLS_LIFT,
  liftWall: (i, u, uStep, z, d, mx, my, L) => fallsGate(i, u - FALLS_DOWN, z, d, uStep, L, () => backroomsWall(i, u, uStep, z, d, mx, my, L)) });
for (const kind of ['fallscave', 'backrooms']) liftDoorway(kind);

// ---- the car: the cave's, however you came to it (lift-render.js lobbyLift)
function fallsCar(r) {
  const top = r.kind === 'fallscave' ? r : (r.lobby ??= makeRoom('fallscave', { word: '', neon: CYAN, line: '', ret: fallsOut() }));
  top.liftCar ??= Object.assign(liftNew(FALLS_STOREYS, r === top ? FALLS_STOREYS : 0), { two: true });
  return (r.liftCar = top.liftCar);
}
// what's outside its doors: the cave, or the backrooms (the ones you were just in, or it's your first look). lift-view.js liftPlace
function fallsPlace({ lobby, car: c }) {
  const out = c.pos ? lobby : c.deep ??= makeRoom('backrooms', { word: '', neon: YEL, line: '', lobby, liftCar: c, new: true, ret: BACKROOMS_SEAM ? [BACKROOMS_SEAM.x - .2, BACKROOMS_SEAM.y, 0] : fallsOut(), cell: BACKROOMS_SEAM ? [BACKROOMS_SEAM.x, BACKROOMS_SEAM.cy] : undefined }), X = out.def.ex - LIFT_MID;
  return { mode: 'room', room: out, turn: 0, scale: 1, at: (x, y) => [x + X, y - LIFT_SILL + 1] };
}
function fallsArrive() { if (room?.kind === 'backrooms' && room.new) { room.new = false; backroomsIn(); } } // (over the sill down there)
function fallsPress() { const c = room.car; if (c.st !== 'open' && c.st !== 'opening' && c.st !== 'idle') return; liftPress(c, c.pos ? 0 : c.n); if (actx) sfxLift('press'); }
