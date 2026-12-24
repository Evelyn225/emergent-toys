// ===== fishing, drawn (fishing.js has the rules): the bait and tackle hut and what's piled round it, the rod in your
// hand (winding back, whipping forward, bending when something's on, the reel spinning as you wind in), the line out to
// the bobber, the bobber riding the swell, rings spreading round it, the fish coming in under the water, the strike,
// and whatever you've caught swinging off the end of the line.

// ---- the hut and its clutter (solids: props.js)
const hutCell = (i, base, k) => solidCell(i, base, k);
const hutLamp = () => Math.max(night, overcast * 0.6);
// weathered clapboard: each board a little paler or darker than the next, a shadow under its lap
function hutBoards(i, f, along, w, t, L) {
  const fp = t / projX, n = Math.floor(w * 30), k = hash(n, Math.floor(along * 5 + f * 7), 1601);
  return hutCell(i, CYAN, (1.6 + L * .26) * shadeFace(f) * (k > .85 ? 1.25 : .88 + k * .18) - coveGroove(w, 1 / 30, .006, fp) * 1.5);
}
const hutBuoy = (i, a, b, r, L) => hutCell(i, Math.abs(b) < r * .3 ? WHITE : RED, (2.6 + L * .45) * (1 - .35 * (a / r + .4 - b / r) * .6)); // a round float, banded
// what hangs from the rail in the hatch, and what stands on the shelf: 0 where there's nothing
function hutTackle(u, w) {
  const n = Math.floor(u / .026), a = (fract(u / .026) - .5) * .026, k = hash(n, 5, 1608), col = [YEL, RED, GREEN, ORANGE][k * 4 | 0], b = w - .176 + k * .008;
  if (Math.abs(w - .2) < .0022) return [GRAY, 7]; // the rail
  if ((a / .0075) ** 2 + (b / .013) ** 2 < 1) return b > .004 ? [WHITE, 9] : [col, 9]; // a lure, its pale head up
  if (Math.abs(a) < .0018 && w > .176 && w < .2) return [GRAY, 4];
  if (w > .108 && w < .134 && Math.abs(a) < .0095) return w > .129 ? [GRAY, 7] : [k > .5 ? RED : BLUE, 5]; // tins of bait
  return 0;
}
SOLID_SHADE.fishhut = o => (i, t, L) => {
  const f = HIT.face, w = HIT.w, u = HIT.u, v = HIT.v, glow = hutLamp(), open = hutOpen(), fp = t / projX;
  if (f === 5 || f === 6) return hutCell(i, BRICK, 1);
  const along = f >= 3 ? u : v, half = f >= 3 ? o.hl : o.hw, white = (2.2 + L * .4) * shadeFace(f);
  if (half - Math.abs(along) < 0.014) return hutCell(i, WHITE, white); // corner boards
  if(f===4&&w>.232&&w<.264&&Math.abs(u)<.39)return drawHutSign(o,i,t,L,'FRIDAY FISH-OFF',.232,.264,.39,o.y-o.hw);
  if (w < .018) return hutCell(i, GRAY, 1.2 + L * .1); // the footing
  if (f === 4) { // the front, on the promenade: the hatch with him behind it, the door, a life ring, floats on a string
    const hu = u - FISH_HUT.hatch;
    if (Math.abs(hu) < 0.112 && w > 0.086 && w < 0.215) {
      if (Math.abs(hu) > .1 || w > .205 || w < .095) return hutCell(i, WHITE, white); // its frame
      if (!open) return Math.hypot(hu, w - .15) < .008 ? hutCell(i, YEL, 7) : hutCell(i, BRICK, 2 + L * .28 - Math.max(coveGroove(u, .033, .004, fp), Math.abs(hu) < .003 ? 1 : 0) * 1.4); // shuttered
      if (ZB[i] >= 0 && ZB[i] < t + 2 * o.hw) { BG[i] = BG_UNSET; return false; } // him, inside
      const thing = hutTackle(u, w); // behind him: lures hanging off a rail, tins of bait on a shelf
      return thing ? hutCell(i, thing[0], thing[1] * (.55 + L * .03 + glow * .35)) : hutCell(i, glow > .3 ? WARM : BRICK, .9 + glow * 1.6);
    }
    if (u > 0.17 && u < 0.3 && w < 0.21) { // the door: tarred planks on two ledges, a porthole, the latch
      if (u < 0.18 || u > 0.29 || w > 0.2) return hutCell(i, WHITE, white);
      const r = Math.hypot(u - .235, w - .16);
      if (r < .022) return glow > 0.3 && open ? hutCell(i, WARM, 4 + glow * 6) : hutCell(i, CYAN, 2 + L * .2 + (u - w > .078 ? 1.5 : 0));
      if (r < .03) return hutCell(i, YEL, 3 + L * .4);
      if (Math.hypot(u - .192, w - .1) < .007) return hutCell(i, YEL, 5 + L * .4);
      return hutCell(i, BRICK, 1.8 + L * .28 + (Math.abs(w - .05) < .008 || Math.abs(w - .125) < .006 ? .9 : -coveGroove(u, .0165, .0025, fp) * 1.1));
    }
    const a = u + .3, b = w - .15, rd = Math.hypot(a, b); // the life ring, red and white quarters
    if (Math.abs(rd - 0.032) < 0.012) return hutCell(i, Math.floor((Math.atan2(b, a) / TAU + 1.0625) * 8) & 1 ? RED : WHITE, 3 + L * .45 + (rd > .034 ? 0 : .8));
    for (const [cu, cw, r, col] of [[.36, .195, .017, ORANGE], [.367, .158, .015, RED], [.358, .124, .014, YEL]]) { const q = Math.hypot(u - cu, w - cw); if (q < r) return hutCell(i, col, 3.6 + L * .4 - (u - cu + cw - w) / r * .9); }
    if (Math.abs(u - .362) < Math.max(.0025, fp * .4) && w > .11 && w < .228) return hutCell(i, WARM, 3 + L * .3);
    return hutBoards(i, f, u, w, t, L);
  }
  if (f === 3) { // the back, to the sea: a net hung over it in a swag, cork floats along its rope, two big buoys
    const top = 0.24, bottom = 0.075 + 0.1 * (1 - (u / 0.38) ** 2), a = Math.abs(u) - .25, b = w - .08;
    if (Math.hypot(a, b) < .03) return hutBuoy(i, a, b, .03, L);
    if (Math.abs(u) < .38) {
      const cork = Math.hypot((fract(u * 14) - .5) / 14, w - top) < .011; if (cork) return hutCell(i, ORANGE, 4 + L * .4);
      if (Math.abs(w - top) < Math.max(.003, fp * .5)) return hutCell(i, WARM, 4 + L * .3);
      if (w < top && w > bottom && hutMesh(u, w, fp) > .5) return hutCell(i, GREEN, 3 + L * .3);
      if (w < top && w > bottom && fp > .012) return hutCell(i, GREEN, (1 + L * .22) * shadeFace(f)); // (too far off for its strands: a green haze over the boards)
    }
    return hutBoards(i, f, u, w, t, L);
  }
  // the ends: a window each (lit at night when he's in), oars racked on the west end, rods leaning on the east
  if (Math.abs(v) < 0.088 && Math.abs(w - 0.15) < 0.053) {
    const a = Math.abs(v), b = Math.abs(w - .15);
    if (a > .076 || b > .042 || a < .004 || b < .003) return hutCell(i, WHITE, white);
    return glow > 0.3 && open ? hutCell(i, WARM, 4 + glow * 6) : hutCell(i, CYAN, 2 + L * .16 + (Math.abs(fract((v + w) * 9) - .5) < .12 ? 1.6 : 0));
  }
  if (Math.abs(v) < .1 && w > .085 && w < .097) return hutCell(i, WHITE, white * .8); // the sill
  if (f === 2) for (const cw of [.222, .24]) { // two oars on hooks
    const blade = v * (cw > .23 ? 1 : -1) > .15; if (Math.abs(w - cw) < (blade ? .008 : .003) && Math.abs(v) < .24) return hutCell(i, blade ? RED : WARM, 3.6 + L * .4);
    if (Math.abs(Math.abs(v) - .1) < .004 && Math.abs(w - cw + .005) < .006) return hutCell(i, GRAY, 1);
  }
  if (f === 1) for (const [v0, lean, col] of [[0.14, 0.12, YEL], [0.19, 0.08, BLUE]]) {
    const a = v - v0 + w * lean; if (Math.abs(a) < Math.max(.0035, fp * .5) && w < 0.26) return hutCell(i, w < .07 ? BRICK : col, 4 + L * .4);
    if (Math.hypot(a - .011, w - .075) < .011) return hutCell(i, GRAY, 3 + L * .4); // its reel
  }
  return hutBoards(i, f, v, w, t, L);
};
// a net's diamond mesh: 1 on a strand
const hutMesh = (u, w, fp) => Math.max(coveGroove(u + w, .034, .004, fp), coveGroove(u - w, .034, .004, fp));
// the roof: corrugated tin, gone rusty in places; the gables boarded
SOLID_SHADE.hutroof = o => (i, t, L) => {
  const f = HIT.face, u = HIT.u, fp = t / projX, rust = noise(u * 7, o.k * 1.7 + HIT.v * 3, 1605);
  if (f === 1 || f === 2) return hutBoards(i, f, HIT.v, HIT.w, t, L);
  if (f === 6) return hutCell(i, BRICK, .8);
  const rib = fp < .012 ? Math.sin(u * TAU / .032) * .7 : 0; // the corrugations, crest and trough
  return hutCell(i, rust > .62 ? ORANGE : RED, ((f === 5 ? 2.3 : 1.8) + L * .3 + rib) * (rust > .62 ? .75 : 1) - (o.k === 0 && f !== 5 && HIT.w < o.z0 + .005 ? 1 : 0) + (o.k === 4 && f === 5 ? 1 : 0));
};
// the hatch's awning, striped, propped out over the counter (three slices, each lower and further out), and the counter
SOLID_SHADE.hutawning = o => (i, t, L) => hutCell(i, HIT.face === 6 ? GRAY : fract((HIT.u + .12) / .04) < .5 ? RED : WHITE, HIT.face === 6 ? 1 : (2.8 + L * .42) * shadeFace(HIT.face));
SOLID_SHADE.hutcounter = o => (i, t, L) => hutCell(i, WARM, (2.6 + L * .36) * shadeFace(HIT.face));
// the sign along the ridge, readable from the road and the sea: BAIT & TACKLE between two painted fish
const HUT_WORD = 'BAIT & TACKLE';
function drawHutSign(o,i,t,L,word=HUT_WORD,z0=o.z0,z1=o.z1,hl=o.hl,signY=o.y) {
  const f = HIT.face, w = HIT.w, edge = Math.min(hl - Math.abs(HIT.u), z1 - w, w - z0) < (word===HUT_WORD?.009:.002), glow = Math.max(night, overcast * 0.6);
  const competition=word!==HUT_WORD;
  BG[i] = edge ? C(BLUE, 1.5 + L * 0.3) : C(competition?BLUE:WHITE, 1.6 + L * 0.42 + glow * 2);
  if (f !== 3 && f !== 4 || edge) return set(i, ' ', 0), true;
  const vx = rel(o.x - px), vy = rel(signY - py), n = word.length + 2, h = z1 - z0 - 0.02, far = farDepth(vx, vy, hl);
  if (!signIsBig(2 * hl / n, h, far)) { // between far off and up close: the word set solid along the middle row, not spread over the board
    const dep = midDepth(vx, vy), cc = cols / 2 + (-dy * vx + dx * vy) * projX / dep, rc = hor - ((z0 + z1) / 2 - eye) * projY / dep;
    if (2 * hl * Math.abs(dy) * projX / dep >= word.length + 1) { // (if the board's that many columns across, seen from here)
      const k = i % cols - Math.floor(cc - word.length / 2);
      const ch = Math.floor(i / cols) === Math.floor(rc) && k >= 0 && k < word.length ? word[k] : ' ';
      return set(i, ch, C(competition?YEL:ch === '&' ? RED : BLUE, 14)), true;
    }
  }
  const ch = signLine(word, faceQ(HIT.u, hl) * n - 1, (z1 - 0.01 - w) / h, i, (z0 + z1) / 2, midDepth(vx, vy), t, 2 * hl / n, h, farDepth(vx, vy, hl), ...faceDir(1, 0));
  return set(i, ch ?? ' ', C(competition?YEL:ch === '&' ? RED : BLUE, 14)), true;
}
SOLID_SHADE.hutsign = o => (i,t,L) => drawHutSign(o,i,t,L);
// a net hung out to dry between two posts: see-through mesh, sagging in scallops from its rope, cork floats along the top
SOLID_SHADE.netrack = o => (i, t, L) => {
  const f = HIT.face, u = HIT.u, w = HIT.w, fp = t / projX;
  if (Math.abs(u) > o.hl - 0.012 || f === 1 || f === 2) return hutCell(i, BRICK, 2 + L * .3); // the posts
  if (Math.hypot((fract(u * 14) - .5) / 14, w - .238) < .011) return hutCell(i, ORANGE, 4 + L * .4);
  if (Math.abs(w - .238) < Math.max(.003, fp * .5) || f === 5) return hutCell(i, WARM, 4 + L * .3); // the rope
  const s = fract((u + o.hl) / (2 * o.hl) * 3), bottom = 0.03 + 0.07 * (1 - 4 * s * (1 - s)); // (lower in the middle of each span)
  if (w < bottom || w > .238) return false;
  if (hash(Math.floor(u * 40), Math.floor(w * 40), 1607) > 0.985) return hutCell(i, GREEN, 2); // (a strand of weed caught in it)
  return hutMesh(u, w, Math.min(fp, .004)) > .5 ? hutCell(i, GREEN, 4 + L * .35) : false;
};
// lobster pots: wooden slats over a dark netted inside, rope mesh across the ends, a round entrance in the middle of each
SOLID_SHADE.lobsterpot = o => (i, t, L) => {
  const f = HIT.face, u = HIT.u, w = HIT.w - o.base, fp = t / projX;
  if (f === 6) return hutCell(i, GRAY, .6);
  if (f === 1 || f === 2) {
    const r = Math.hypot(HIT.v, w - .034);
    if (r < .012) return hutCell(i, GRAY, .3); if (r < .018) return hutCell(i, WARM, 4 + L * .35); // the way in, its hoop
    return hutMesh(HIT.v, w, fp) > .4 ? hutCell(i, GREEN, 2.6 + L * .25) : hutCell(i, GRAY, .7);
  }
  if (o.k === 0 && w < 0.007 || Math.abs(Math.abs(u) - .092) < .008) return hutCell(i, BRICK, (2.4 + L * .3) * shadeFace(f)); // the base, a hoop at each end
  if (fract(u * 22) < 0.4) return hutCell(i, GRAY, .7); // between the slats, the dark inside
  return hutCell(i, WARM, (f === 5 ? 2.4 : 1.9) + L * .3 * shadeFace(f));
};
SOLID_SHADE.potbuoy = () => (i, t, L) => hutCell(i, fract(HIT.w * 60) < 0.5 ? RED : WHITE, (2.6 + L * .4) * shadeFace(HIT.face));
// a barrel at the corner: staves and three iron hoops, rainwater in the top
SOLID_SHADE.barrel = o => (i, t, L) => {
  const f = HIT.face, w = HIT.w, a = f >= 3 ? HIT.u : HIT.v;
  if (f === 5) return Math.hypot(HIT.u, HIT.v) > .042 ? hutCell(i, BRICK, 2.6 + L * .3) : hutCell(i, BLUE, 2 + L * .2 + (fract(T * .4 + Math.hypot(HIT.u, HIT.v) * 40) < .25 ? 1 : 0));
  const round = 1 - Math.abs(a / 0.048) * .35; // (darker round the sides: it's round)
  if ([0.015, 0.058, 0.1].some(z => Math.abs(w - z) < 0.006)) return hutCell(i, GRAY, (2.4 + L * .35) * shadeFace(f) * round);
  return hutCell(i, BRICK, (2.2 + L * .32) * shadeFace(f) * round - coveGroove(a, .016, .002, t / projX));
};
// a crate of fish on ice: slatted sides, and in the top the fish laid head to tail
SOLID_SHADE.fishcrate = o => (i, t, L) => {
  const f = HIT.face, u = HIT.u, v = HIT.v;
  if (f === 5) {
    if (o.hl - Math.abs(u) < .004 || o.hw - Math.abs(v) < .004) return hutCell(i, WARM, 3 + L * .3);
    // three rows of half-metre fish, 11 cm deep, each row the other way round (in cells: 0.05 is half a metre)
    const across = (v + o.hw) / (2 * o.hw) * 3, row = Math.floor(across), along = fract((u + o.hl) * 20 + row * 0.37);
    const fish = standardFish(row & 1 ? 1 - along : along, (fract(across) - 0.5) * 2.4, 0, row === 1 ? GRAY : BLUE, WHITE);
    return fish ? hutCell(i, fish[0], clamp(Math.max(L, 9) * fish[1] * 0.8, 1, 15)) : hutCell(i, WHITE, 3 + L * .35); // ice
  }
  return fract(HIT.w * 60) < 0.25 ? hutCell(i, GRAY, .7) : hutCell(i, WARM, (2 + L * .32) * shadeFace(f));
};

// ---- the rod in your hand: where it points (radians off upright, toward the middle of the screen) and how much it
// bends, eased toward what you're doing; worked out once a frame, before the world's drawn, so the line in the world and
// the rod over it meet at the tip
const rodView = { ang: 0.62, bend: 0, spin: 0, t: 0, swing: 0, swingV: 0 };
function rodTarget() {
  const f = fishing, sway = Math.sin(T * 1.3) * 0.02;
  if (!f) return [0.62 + sway, 0, 6];
  const windAng = 0.62 - (f.power || 0) * 1.05;
  switch (f.st) {
    case 'wind': return [windAng + (f.power >= 1 ? Math.sin(T * 40) * 0.012 : 0), 0.04, 10];
    case 'fly': return f.t < 0.12 ? [0.98, -0.05, 30] : [0.74, 0.02, 6]; // whipped forward, then back up to watch it go
    case 'wait': case 'land': return [0.74 + sway * 0.5, 0.04, 5];
    case 'lure': return [0.74 + (f.t > f.dur * 0.55 ? Math.sin(T * 28) * 0.018 : 0), 0.07, 12]; // a twitch or two as it noses the bait
    case 'bite': return [0.86 + Math.sin(T * 34) * 0.04, 0.32, 20]; // yanked down
    case 'reel': return f.catch ? [0.45 + Math.sin(T * 17) * 0.03, 0.32 + Math.min(0.3, (f.catch.kg || 0.5) * 0.025), 10] : [0.5, 0.08, 10];
    case 'hooked': return [0.62 + Math.sin(T * 9) * 0.02, 0.2, 10]; // (something heavy on the end, pulling)
    case 'haul': return [0.45 + Math.sin(T * 13) * 0.04, 0.42, 10]; // (bent double, reeling a person in)
    case 'landed': return [0.32, 0.18 + Math.min(0.2, (f.catch.kg || 0.5) * 0.02), 8];
  }
  return [0.62, 0, 6];
}
function stepRodView() {
  const dt = clamp(T - rodView.t, 0, 0.05); rodView.t = T;
  const [ang, bend, rate] = rodTarget(), k = Math.min(1, dt * rate);
  const was = rodView.ang;
  rodView.ang += (ang - rodView.ang) * k; rodView.bend += (bend - rodView.bend) * k;
  if (fishing && (fishing.st === 'reel' || fishing.st === 'haul' || fishing.st === 'wind')) rodView.spin += dt * (fishing.st === 'wind' ? 0 : fishing.st === 'haul' ? 14 : 22);
  // whatever hangs off the tip swings: pushed by the rod moving, pulled back down
  rodView.swingV += (-rodView.swing * 30 - rodView.swingV * 3 + (rodView.ang - was) / Math.max(dt, 1e-3) * 2.5) * dt;
  rodView.swing = clamp(rodView.swing + rodView.swingV * dt, -1.2, 1.2);
}
// the rod on screen, in pixels: grip, length, and the point at s (0 at the grip, 1 the tip; under 0 the butt)
function rodGeom() {
  const { u, hsz, cx, hy } = heldFrame(heldItem() || { id: 'rod' }), grip = hy + 1.1 * hsz;
  const Lr = Math.min(cv.height * 0.62, cv.width * 0.5), sa = Math.sin(rodView.ang), ca = Math.cos(rodView.ang);
  const at = s => ({ x: cx - sa * s * Lr, y: grip - ca * s * Lr + rodView.bend * Lr * 0.42 * s * s });
  return { u, hsz, cx, hy, grip, Lr, at, tip: at(1) };
}
// screen (pixels) at depth D, back into the world: relative to you
function unproject(sx, sy, D) {
  const c = sx / cw, r = sy / FS, lat = (c - cols / 2) * D / projX;
  return { x: dx * D - dy * lat, y: dy * D + dx * lat, z: eye + (hor - r) * D / projY };
}
const fishProj = (X, Y, Z) => { const depth = dx * X + dy * Y; return depth < 0.008 ? null : { c: cols / 2 + (-dy * X + dx * Y) * projX / depth, r: hor - (Z - eye) * projY / depth, depth }; };
function fishPut(c, r, depth, ch, col, bg) {
  c = Math.floor(c); r = Math.floor(r);
  if (c < 0 || c >= cols || r < 0 || r >= rows) return false;
  const i = r * cols + c;
  if (ZB[i] >= 0 && ZB[i] < depth * 0.985) return false; // something's in front of it
  set(i, ch, col); if (bg !== undefined) BG[i] = bg; FL[i] = 0; FOGS[i] = 0;
  return true;
}
const fishSurface=(c,r,depth,col)=>fishPut(c,r,depth,' ',0,col);
// a line through projected points, hidden where something's in front: walked as one path, one cell a step along
// whichever way it runs most (so it's never two thick, and where two pieces meet nothing doubles up); steep, '|' or
// the diagonal by its slope; shallow, '-' along the row and the diagonal where it drops a row
function fishPath(pts,col,surface=false){
  let pc = null, pr = null;
  for (let j = 1; j < pts.length; j++) {
    const p0 = pts[j - 1], p1 = pts[j];
    if (!p0 || !p1) { pc = pr = null; continue; }
    const dc = p1.c - p0.c, dr = p1.r - p0.r, steep = Math.abs(dr) >= Math.abs(dc), n = Math.max(1, Math.min(300, Math.round(Math.max(Math.abs(dc), Math.abs(dr)))));
    const slope = steep ? Math.abs(dc) / (Math.abs(dr) || 1) : Math.abs(dr) / (Math.abs(dc) || 1), diag = (dc > 0) === (dr > 0) ? '\\' : '/';
    for (let k = 0; k <= n; k++) {
      const f = k / n, c = Math.floor(p0.c + dc * f), r = Math.floor(p0.r + dr * f);
      if (c === pc && r === pr) continue;
      const ch = slope < 0.4 ? (steep ? '|' : '-') : steep || pr !== null && r !== pr ? diag : '-';
      const depth=p0.depth+(p1.depth-p0.depth)*f;if(surface)fishSurface(c,r,depth,col);else fishPut(c,r,depth,ch,col);pc=c;pr=r;
    }
  }
}
const fishSeg=(p0,p1,col,surface=false)=>fishPath([p0,p1],col,surface);

// ---- out in the world, after the sprites: the line, the bobber, the rings, the fish coming in, the spray
function drawFishing() {
  if (!fishingFrom()) return;
  for (const p of fishFx) { const q = fishProj(rel(p.x - px), rel(p.y - py), p.z); if(q)fishPut(q.c,q.r,q.depth,p.vz>0?"'":'.',C(WHITE,8+p.life*6+(q.depth>1.5?2:0))); }
  const f = fishing;
  if (!heldRod()) return;
  stepRodView();
  if (!f || f.st === 'wind' || f.st === 'landed') return; // (the line's short, off the tip: drawn with the rod)
  const lit = Math.max(0.5, amb), bx = rel(f.x - px), by = rel(f.y - py);
  const onWater = f.st === 'wait' || f.st === 'lure' || f.st === 'bite';
  let bz = f.z;
  if (f.st === 'wait') bz = 0.003 + Math.sin(T * 2.4) * 0.002;
  if (f.st === 'lure') bz = 0.003 + (f.t > f.dur * 0.6 ? Math.max(-0.002, Math.sin(T * 26)) * 0.003 : Math.sin(T * 2.4) * 0.002);
  if (f.st === 'bite') bz = -0.01;
  // rings spreading over the water: when it lands, when something takes it, and a slow one as it rides the swell
  if (onWater) {
    const rings = [[T - (f.ring ?? -9), 1.4, 1], [fract(T / 2.6) * 2.6, 2.6, 0.45]];
    for (const [age, life, k] of rings) if (age < life) fishRing(bx, by, 0.012 + age * 0.13, (1 - age / life) * k, lit);
  }
  // the fish, coming in: a swirl and a trail of bubbles through the water toward the bobber
  if (f.st === 'lure') {
    for (let j = 0; j < 7; j++) {
      const q = clamp(f.t / f.dur - j * 0.05, 0, 1), dist = 0.55 * (1 - q) ** 1.1;
      const fxp = bx + Math.cos(f.from) * dist, fyp = by + Math.sin(f.from) * dist, p = fishProj(fxp, fyp, 0.001 + j * 0.0015 * (j & 1));
      if (p) fishPut(p.c,p.r,p.depth,j===0?'~':j&1?'o':'.',C(j===0?WHITE:CYAN,(j===0?14:12-j)*lit+(p.depth>1.5?3:0)));
    }
  }
  // the line: off the rod tip, sagging in the slack (lying on the water near the bobber), taut when something's on
  const G = rodGeom(), tip = unproject(G.tip.x, G.tip.y, 0.06);
  const sag = f.st === 'bite' || f.st === 'reel' && f.catch || f.st === 'hooked' || f.st === 'haul' ? 0.004 : f.st === 'fly' ? 0.01 : f.st === 'reel' ? 0.012 : 0.012 + Math.hypot(bx, by) * 0.012;
  const pts = [];
  const lineCol = f.st === 'bite' && fract(T * 7) < 0.5 ? C(YEL, 15) : C(WHITE, (f.st === 'bite' ? 13 : night > 0.5 ? 7 : 10) * lit); // (taut and twanging on a bite)
  for (let k = 0; k <= 36; k++) {
    const s = (k / 36) ** 1.7, z = Math.max(0.0015, tip.z + (bz + 0.008 - tip.z) * s - sag * 4 * s * (1 - s));
    pts.push(fishProj(tip.x + (bx - tip.x) * s, tip.y + (by - tip.y) * s, z));
  }
  fishPath(pts, lineCol);
  // the bobber: red over white, a little stick on top. Pulled under, just a swirl where it went
  const p = fishProj(bx, by, bz + 0.004);
  if (!p) return;
  if (f.st === 'bite') { // under: a swirl of white water where it went, spray over it, and a '!' you can't miss
    fishPut(p.c,p.r,p.depth,'@',C(WHITE,15),C(CYAN,3));
    const spread=p.depth>1.5?2:1;
    for(const s of [-1,1])fishPut(p.c+s*spread,p.r,p.depth,s<0?'(':')',C(WHITE,p.depth>1.5?15:13));
    if (f.t < 0.6) fishPut(p.c, p.r - 2 - (f.t * 4 | 0) % 2, p.depth * 0.99, '!', C(YEL, 15));
    return;
  }
  const rc = 0.007 * projX / p.depth, rr = 0.007 * projY / p.depth;
  if (rc < 0.9) { fishSurface(p.c,p.r,p.depth,C(RED,15));fishSurface(p.c,p.r+1,p.depth,C(WHITE,11)); } // (far off: a red dot and its waterline)
  else {
    for (let r = Math.floor(p.r - rr); r <= p.r + rr; r++) for (let c = Math.floor(p.c - rc); c <= p.c + rc; c++) {
      const ex = (c + 0.5 - p.c) / rc, ey = (r + 0.5 - p.r) / rr;
      if (ex * ex + ey * ey <= 1) { const b = dSphere(ex, ey, 1); fishSurface(c,r,p.depth,C(ey<0?RED:WHITE,6+b*9)); }
    }
    fishSurface(p.c,p.r-rr-.5,p.depth,C(RED,12)); // (its stick)
  }
  if (f.st === 'reel' && f.catch && f.z > 0.004) { // up out of the water on the end of the line, wriggling
    const d = ITEMS[f.catch.id], q = fishProj(bx, by, Math.max(0.001, f.z - 0.02));
    if (q) {
      fishSeg(p, q, lineCol);
      if (d.kind === 'fish' || d.kind === 'wish') drawLineFish(bx, by, Math.max(0.001, f.z - 0.02), d.col ?? YEL, catchLength(f.catch.kg)); // (the fish itself, wriggling)
      else {
        const picture=droppedPicture(f.catch),m=itemSize(f.catch)*.1/Math.max(picture.w,picture.h);
        drawDropped({...f.catch,displayZ:Math.max(0,f.z-picture.h*m)},bx,by,.1);
      }
    }
  }
}
// ---- a fish on the end of a line, built like the other animals but nose-up, hanging: a deep, flat body, a dorsal
// fin, a forked tail flicking (frames 0, 1), an eye each side. Twelve units snout to tail
ANIMAL_BODIES.linefish = frame => {
  const R = AR, flick = frame ? 0.9 : -0.9;
  const parts = [figEll([0, 0, 6.8], AN_I, [1.1, 2.4, 4.6], h => h.l[1] < -0.45 ? R.PALE : R.BODY), // (a pale belly)
    figCap([0, 2, 5.4], [0, 3.1, 8], 0.45, () => R.MARK), // the dorsal fin
    figCap([0, 0, 2.6], [0, 1.9 + flick, -0.2], 0.45, () => R.MARK), figCap([0, 0, 2.6], [0, -1.9 + flick, -0.2], 0.45, () => R.MARK)]; // the tail, forked
  return { parts, decals: animalEyes([0, 0.7, 10.2], 1.05, 0, 0.3, 0.1) };
};
const LINE_FISH_LOOKS = new Map();
const lineFishLook = col => LINE_FISH_LOOKS.get(col) || LINE_FISH_LOOKS.set(col, animalLook('linefish', { body: [col, 11], mark: [col, 7], pale: [WHITE, 13] })).get(col);
// (x, y) from you, its snout at height z on the line, side on to you, so long (metres) and hanging below it
function drawLineFish(x, y, z, col, metres) {
  const L = metres / 10;
  drawAnimal(x, y, Math.max(0, z - L), L * FIG_TALL / 12, -dy, dx, lineFishLook(col), Math.sin(T * 16) > 0 ? 0 : 1);
}
const catchLength = kg => clamp(0.3 * Math.cbrt((kg || 0.5) / 0.5), 0.12, 1.6); // (a half-kilo fish is about 30 cm; length goes as the cube root of weight)
function fishRing(bx, by, R, k, lit) {
  const p = fishProj(bx, by, 0);
  if (!p) return;
  const boost=clamp((p.depth-.8)/1.7,0,1);
  R=Math.max(R,(.45+clamp(k,0,1)*.95)*p.depth/projX);
  const n = clamp(Math.round(R * projX / p.depth * 5), 8, 64);
  for (let j = 0; j < n; j++) {
    const an = j / n * TAU, q = fishProj(bx + Math.cos(an) * R, by + Math.sin(an) * R, 0.0005);
    if (q) fishPut(q.c,q.r,q.depth,Math.abs(Math.sin(an+Math.atan2(dy,dx)))>.7?'-':'~',C(WHITE,(5+k*9)*lit+boost*k*4));
  }
}

// ---- over the frame: the rod itself, the reel on it, and the bobber (or your catch) hanging off the tip
function drawFishingRod(it) {
  const G = rodGeom(), s = Math.round(G.u * 0.85), carbon = it.id === 'carbonrod';
  g.font = s + 'px monospace';
  const w = g.measureText('M').width;
  g.lineJoin = 'round'; g.lineWidth = Math.max(2, s * 0.14); g.strokeStyle = 'rgba(0,0,0,0.8)';
  const put = (ch, x, y, col) => { g.strokeText(ch, x - w / 2, y - s / 2); g.fillStyle = PAL[col]; g.fillText(ch, x - w / 2, y - s / 2); };
  const slopeCh = (a_, b_) => { const dxs = (b_.x - a_.x) / w, dys = (b_.y - a_.y) / s; return Math.abs(dys) > Math.abs(dxs) * 2 ? '|' : Math.abs(dxs) > Math.abs(dys) * 2 ? '-' : dxs * dys < 0 ? '/' : '\\'; };
  const n = Math.ceil(G.Lr * 1.12 / (Math.min(w, s) * 0.8)), guides = [0.34, 0.52, 0.67, 0.8, 0.91];
  g.save(); // the hand's outline covers the butt after the complete rod is drawn
  for (let k = 0; k <= n; k++) { // butt (cork, in your fist), the reel seat, the blank, thinner and lighter toward the tip
    const sv = -0.12 + 1.12 * k / n, p = G.at(sv), q = G.at(sv + 0.02);
    const cork = sv < 0.15, seat = sv >= 0.15 && sv < 0.2, wrap = guides.some(gs => Math.abs(sv - gs) < 0.012);
    const col = cork ? C(WARM, 13) : seat ? C(GRAY, 12) : wrap ? C(carbon ? BLUE : RED, 13) : carbon ? C(GRAY, 9 + sv * 3) : C(WHITE, 12 + sv * 3);
    put(cork ? '#' : seat ? '=' : slopeCh(p, q), p.x, p.y, col);
    if (cork || seat || sv < 0.42) { const o = G.at(sv); if (!cork && !seat) { put(slopeCh(p, q), o.x + w * 0.5 * Math.cos(rodView.ang), o.y + w * 0.5 * Math.sin(rodView.ang), col); continue; } put(cork ? '#' : '=', o.x + w * 0.55 * Math.cos(rodView.ang), o.y + w * 0.55 * Math.sin(rodView.ang), cork ? C(BRICK, 12) : C(GRAY, 9)); } // (thicker down there)
  }
  g.font = Math.round(s * 0.7) + 'px monospace';
  for (const gs of guides) { const p = G.at(gs); put('o', p.x + Math.cos(rodView.ang) * w * 0.45, p.y + Math.sin(rodView.ang) * w * 0.45, C(GRAY, 13)); } // the guides, under the blank
  g.font = s + 'px monospace'; g.restore();
  put('.', G.tip.x, G.tip.y, C(carbon ? BLUE : RED, 15));
  // the reel, hanging under the rod above your fist on its foot: the spool with the line wound on, and the handle going
  // round (a knob on an arm) as you wind in
  const R = G.at(0.24), rx = R.x + w * 0.3, ry = R.y + s * 1.55, ph = rodView.spin, spool = carbon ? BLUE : GREEN;
  put('|', R.x + w * 0.15, R.y + s * 0.6, C(GRAY, 12)); // the foot
  const g1 = G.at(guides[0]); charLine(rx, ry - s * 0.7, g1.x, g1.y, w, Math.round(s * 0.6), PAL[C(WHITE, 7)]); // the line, up to the first guide
  g.font = s + 'px monospace'; g.lineJoin = 'round'; g.lineWidth = Math.max(2, s * 0.14); g.strokeStyle = 'rgba(0,0,0,0.8)';
  put('.', rx - w, ry - s * 0.8, C(GRAY, 12)); put('-', rx, ry - s * 0.8, C(GRAY, 12)); put('.', rx + w, ry - s * 0.8, C(GRAY, 12));
  put('(', rx - w, ry, C(GRAY, 13)); put(fishing && fishing.st === 'reel' && fract(ph) < 0.5 ? '=' : '#', rx, ry, C(spool, 13)); put(')', rx + w, ry, C(GRAY, 13));
  put("'", rx - w, ry + s * 0.75, C(GRAY, 12)); put('-', rx, ry + s * 0.75, C(GRAY, 12)); put("'", rx + w, ry + s * 0.75, C(GRAY, 12));
  const hx = rx + w * 2 + Math.cos(ph) * w * 0.9, hy = ry + Math.sin(ph) * s * 0.7; // the handle, going round as you wind in
  put('-', rx + w * 1.6, ry, C(GRAY, 12));
  put(Math.abs(Math.sin(ph)) > 0.7 ? '|' : Math.cos(ph) * Math.sin(ph) > 0 ? '\\' : '/', (rx + w * 2 + hx) / 2, (ry + hy) / 2, C(GRAY, 12));
  put('o', hx, hy, C(WHITE, 15));
  // what hangs off the tip: the bobber, when the line's in; your catch, when you've just landed it
  const f = fishing, sw = rodView.swing + (f && f.st === 'wind' ? f.power * 0.9 : 0);
  if (!f || f.st === 'wind' || f.st === 'landed') {
    const len = (f && f.st === 'landed' ? 2 : 2.6) * s, ex = G.tip.x + Math.sin(sw) * len, ey = G.tip.y + Math.cos(sw) * len;
    charLine(G.tip.x, G.tip.y, ex, ey, w, s, PAL[C(WHITE, 11)]);
    g.lineJoin = 'round'; g.lineWidth = Math.max(2, s * 0.14); g.strokeStyle = 'rgba(0,0,0,0.8)';
    if (f && f.st === 'landed') drawCatchHanging(f.catch, ex, ey);
    else { put('o', ex, ey, C(RED, 15)); put('o', ex, ey + s * 0.6, C(WHITE, 15)); }
  }
  if (f && f.st === 'wind') { const k = Math.round(f.power * 10); msgText = `Casting [${'#'.repeat(k)}${'-'.repeat(10 - k)}]${k >= 10 ? ' (as far as it goes)' : ''}`; msgT = 0.3; }
  g.font = FS + 'px monospace';
}
// the catch on the end of the line: its picture, top centre at (x, y), flapping if it's a fish
function drawCatchHanging(c, x, y) {
  const u = Math.max(14, cv.height / 36), s = Math.round(u * 0.72);
  g.font = s + 'px monospace';
  const w = g.measureText('M').width, [art, col] = (DENSE[c.id] || droppedArt)({ id: c.id, uses: 0, kg: c.kg, hang: true }, 1), aw = Math.max(...art.map(l => l.length));
  artText(art, x - aw * w / 2, y, s, col);
}

// ---- what you catch, in your hand: fish sculpted side on (head left), the rest as little pictures
// One shape, two ways round: side on, head left, in your hand; and hanging nose-up off the line (fish's x down the
// screen, its y across, the strokes turned to match), the tail swinging. (sculpt's x and y are both in row heights, so
// swapping them keeps it the right shape.)
const FLAPPING = it => it.hang || fishing && fishing.st === 'landed';
const HANG_CH = { '<': '^', ')': '-', '|': '-', '^': '<', '=': '|', '~': '(', '-': '|' };
function denseFish(it) {
  const d = ITEMS[it.id], col = d.col, eel = d.eel || d.long, flap = FLAPPING(it) ? Math.sin(T * 14) : Math.sin(T * 1.3) * 0.2;
  const W = eel ? 36 : 30, H = eel ? 8 : 12, rx = eel ? 9.4 : 6.2, ry = eel ? 1.9 : d.flat ? 3.9 : 3.3, cx0 = eel ? -1 : -1.3, koi = it.id === 'goldkoi';
  const ex = cx0 - rx * 0.64, ey = -ry * 0.25, tol = it.hang ? [0.51, 0.31] : [0.31, 0.51]; // (the eye: one cell, whichever way round)
  const cell = (x, y) => {
    y -= flap * Math.max(0, x - cx0) / (rx + 3) * 1.3; // (the tail end swings)
    const tailX = cx0 + rx * 0.84;
    if (x > tailX) { // the tail, forked
      const tx = x - tailX, spread = Math.min(tx * 1.1 + 0.5, eel ? 1.4 : 3.3), len = eel ? 1.8 : koi ? 4.2 : 3.4;
      if (tx < len && Math.abs(y) < spread && !(!eel && tx > len * 0.5 && Math.abs(y) < (tx - len * 0.5) * 1.2)) return [koi ? '~' : Math.abs(y) > spread - 0.6 ? (y < 0 ? '/' : '\\') : '=', C(col, koi ? 12 + Math.sin(T * 3 + y) * 3 : 9)];
    }
    const e = dEll(x, y, cx0, 0, rx, ry);
    if (e >= 1) {
      const fx = x - cx0 - 0.4, fin = 1 - Math.abs(fx) / 2.6;
      if (!eel && y < 0 && fin > 0 && y > -ry - (koi ? 2 : 1.4) * fin) return [y < -ry - 0.5 ? '^' : '|', C(col, koi ? 13 : 8)]; // the dorsal fin
      if (d.whiskers && y > -0.2 && x < cx0 - rx + 1.2 && x > cx0 - rx - 2.6 && Math.abs(y - (cx0 - rx + 1.2 - x) * 0.7) < 0.45) return ['\\', C(GRAY, 12)];
      if (d.ugly && y > -0.5 && y < ry * 0.6 && x < cx0 - rx + 0.6 && x > cx0 - rx - 0.9) return [fract(y * 2) < 0.5 ? 'v' : '^', C(WHITE, 14)]; // teeth
      return null;
    }
    const nx = (x - cx0) / rx, ny = y / ry, b = dSphere(nx, ny, 1);
    if (Math.abs(x - ex) < tol[0] && Math.abs(y - ey) < tol[1]) return ['o', C(WHITE, 15)]; // the eye
    if (x < cx0 - rx * 0.86 && Math.abs(y - ry * 0.15) < 0.45) return ['<', C(GRAY, 11)]; // the mouth
    if (Math.abs(x - (cx0 - rx * 0.42)) < 0.3 && Math.abs(ny) < 0.7) return [')', C(col, 6)]; // the gill
    if (koi && fract(x * 0.35 - T * 0.9 + y * 0.25) < 0.08) return ['*', C(WHITE, 15)]; // the shimmer, running along it
    if (d.stripes && ny < 0.1 && fract(x * 0.55 + Math.sin(y * 1.8) * 0.4) < 0.28) return ['~', C(col === BLUE ? GRAY : BRICK, 6 + b * 4)];
    if (d.spots && hash(Math.floor(x * 2), Math.floor(y * 2), 1611) > 0.8) return ['.', C(BRICK, 5)];
    if (d.spot && Math.hypot(x - cx0 - 0.6, y) < 1.1) return ['@', C(GRAY, 3)]; // a John Dory's thumbprint
    if (ny > 0.35 && !d.ugly && !koi) return [dFill(b), C(WHITE, 5 + b * 9)]; // the belly, paler
    return [b > 0.9 ? '@' : dFill(b), C(koi ? (fract(x * 0.3 + y * 0.1) < 0.5 ? YEL : ORANGE) : col, 5 + b * 10)];
  };
  if (!it.hang) return sculptSurface(W, H, cell);
  return sculptSurface(Math.round(H / D_ASPECT), Math.round(W * D_ASPECT), (x, y) => { // hooked by the mouth: head up
    const c = cell(y + (W * D_ASPECT) / 2 - (rx - cx0) - 0.5, x);
    return c && [HANG_CH[c[0]] ?? c[0], c[1]];
  });
}
for (const id in ITEMS) if ((ITEMS[id].kind === 'fish' || ITEMS[id].kind === 'wish') && !ITEMS[id].crab && !ITEMS[id].squid) DENSE[id] = denseFish;
// on the ground (and in hand, for the ones without a sculpture)
for (const id in ITEMS) if ((ITEMS[id].kind === 'fish' || ITEMS[id].kind === 'wish') && !DROPPED_ART[id]) {
  const col = ITEMS[id].col; DROPPED_ART[id] = () => [['  <o)))><'], c => c === 'o' ? C(WHITE, 15) : C(col, 13)];
}
Object.assign(DROPPED_ART, {
  rod: () => [['#####======---------------------.'], c => c === '#' ? C(WARM, 13) : c === '.' ? C(RED, 15) : C(WHITE, 13)],
  carbonrod: () => [['#####======---------------------.'], c => c === '#' ? C(WARM, 13) : c === '.' ? C(BLUE, 15) : C(GRAY, 12)],
  crab: () => [[' (\\/)   (\\/)', '  \\_ o o _/', '   (_____)', '   /|/ \\|\\'], c => c === 'o' ? C(WHITE, 15) : C(RED, 14)],
  squid: () => [['    /\\', '   /  \\', '  | oo |', '   \\  /', '   ||||', '   ))(('], (c, r) => c === 'o' ? C(WHITE, 15) : C(MAG, 13 - (r > 3 ? 2 : 0))],
  oldboot: () => [['   ___', '  |   |', '  |   |__', '  |      \\_', '  |________)'], (c, r) => r === 4 ? C(GRAY, 11) : C(BRICK, 13)],
  tincan: () => [[' _____', '|=====|', '|BEANS|', '|=====|', "'-----'"], (c, r) => r === 2 && /[A-Z]/.test(c) ? C(WHITE, 14) : r === 2 ? C(ORANGE, 12) : C(GRAY, 12)],
  seaweed: () => [['  ) ( )', ' ( ) (', '  ) ( )', ' (_)_('], () => C(GREEN, 12)],
  plasticbag: () => [['  /\\ /\\', ' (  V  )', ' |     |', ' |THANK|', '  \\___/'], (c, r) => r === 3 && /[A-Z]/.test(c) ? C(RED, 13) : C(WHITE, 13)],
  tyre: () => [['  .-""-.', ' / .--. \\', '| |    | |', ' \\ `--` /', "  `-..-'"], () => C(GRAY, 9)],
  trafficcone: () => [['   /\\', '  /==\\', ' /    \\', '/======\\', '[______]'], c => c === '=' ? C(WHITE, 14) : C(ORANGE, 14)],
  flipflop: () => [['  .--.', ' / /\\ \\', '| (  ) |', ' \\    /', "  `--'"], c => '()'.includes(c) ? C(MAG, 14) : C(CYAN, 13)],
  trolleywheel: () => [['  _[]_', ' / __ \\', '| (  ) |', ' \\_--_/'], (c, r) => r === 0 ? C(GRAY, 13) : C(GRAY, 9)],
  soggybook: () => [['  _______', ' /~~~~~~/|', '/______/ |', '|SOGGY | /', '|______|/'], (c, r) => c === '~' ? C(CYAN, 11) : /[A-Z]/.test(c) ? C(WHITE, 12) : C(BRICK, 12)],
  bottlemsg: () => [['   [=]', '   | |', '  /   \\', ' | ~~~ |', ' | ~~~ |', ' |_____|'], (c, r) => c === '~' ? C(WHITE, 14) : r === 0 ? C(BRICK, 12) : C(GREEN, 11)],
  oldcoin: () => [['  .---.', ' / (K) \\', '|  ~~~  |', ' \\     /', "  `---'"], (c, r) => c === 'K' ? C(WHITE, 15) : C(GRAY, 12)],
  goldring: () => [['   .<>.', '  /    \\', ' |      |', '  \\    /', "   `--'"], c => c === '<' || c === '>' ? C(CYAN, 15) : C(YEL, 14)],
  pearl: () => [['   .--.', '  ( o  )', "   `--'"], c => c === 'o' ? C(WHITE, 15) : C(WARM, 14)],
  compass: () => [['  .-N-.', ' /  |  \\', '|W  *  E|', ' \\  |  /', "  `-S-'"], c => c === '*' || c === '|' ? C(RED, 14) : /[NSEW]/.test(c) ? C(WHITE, 14) : C(YEL, 12)],
  divewatch: () => [['  [===]', ' .-----.', '| 12:00 |', " `-----'", '  [===]'], (c, r) => r === 2 && /[0-9:]/.test(c) ? C(CYAN, 15) : C(GRAY, 12)],
  wishcoins: () => [['  (o)(o)', ' (o)(o)(o)', '  (o)(o)'], c => c === 'o' ? C(YEL, 15) : C(GRAY, 12)],
  pocketknife: () => [['  ___________', ' (__o___=====>'], (c, r) => r === 1 && c === '=' || c === '>' ? C(GRAY, 13) : c === 'o' ? C(YEL, 14) : C(RED, 13)],
});
// a rod in the hand: the rod, not a picture of one (drawHeldBig asks)
const heldIsRod = it => !!ITEMS[it.id].rod;

// ---- sounds, a prompt, and the hut's counter
// the sounds, made up as they go (there's no recording of a reel in the box): a pitch sweep, and noise through a
// filter that sweeps
function fishSweep(at, f0, f1, len, gain, type = 'sine', pan = 0) {
  const o = actx.createOscillator(), g_ = actx.createGain(), p = actx.createStereoPanner();
  o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + len); p.pan.value = pan;
  g_.gain.setValueAtTime(0, at); g_.gain.linearRampToValueAtTime(gain, at + 0.005); g_.gain.exponentialRampToValueAtTime(0.0005, at + len);
  shot(o, g_, p, sfxBus); o.start(at); o.stop(at + len + 0.05);
}
function fishNoise(at, len, f0, f1, q, gain, attack = 0.3, pan = 0) {
  const s = actx.createBufferSource(), fl = actx.createBiquadFilter(), g_ = actx.createGain(), p = actx.createStereoPanner();
  s.buffer = noiseBuf; fl.type = 'bandpass'; fl.Q.value = q; fl.frequency.setValueAtTime(f0, at); fl.frequency.exponentialRampToValueAtTime(f1, at + len); p.pan.value = pan;
  g_.gain.setValueAtTime(0, at); g_.gain.linearRampToValueAtTime(gain, at + len * attack); g_.gain.exponentialRampToValueAtTime(0.0005, at + len);
  shot(s, fl, g_, p, sfxBus); s.start(at, Math.random() * 1.5, len + 0.05);
}
const reelTick = at => fishNoise(at, 0.018, 3200, 2800, 6, 0.09, 0.1); // one click of the ratchet
function stepFishingUI() {
  while (fishSfx.length) {
    const s = fishSfx.shift();
    if (!actx) continue;
    // what happens out at the bobber is heard from there: a little later, quieter and off to its side
    const out = fishing && ['plop', 'splash', 'skitter', 'ground'].includes(s) ? worldSoundProfile(fishing.x, fishing.y, fishing.z ?? 0, 40, 2) : null;
    const at = actx.currentTime + (out ? out.delay : 0), k = out ? out.gain : 1, pan = out ? out.pan : 0;
    if (s === 'whoosh') { fishNoise(at, 0.32, 500, 2800, 1.4, 0.2); fishNoise(at + 0.12, 0.5, 4000, 6000, 3, 0.03, 0.1); } // the swish, and the line singing off the spool
    if (s === 'plop') { playClip('water-drip', 0.6 * k, at, out); fishSweep(at, 170, 560, 0.08, 0.14 * k, 'sine', pan); }
    if (s === 'skitter') for (let n = 0; n < 5; n++) fishNoise(at + n * 0.07, 0.04, 3600, 3000, 4, 0.06 * k * (1 - n * 0.15), 0.1, pan); // ticking away over the ice
    if (s === 'ground') { fishSweep(at, 140, 70, 0.06, 0.1 * k, 'sine', pan); fishNoise(at, 0.08, 900, 500, 1, 0.08 * k, 0.1, pan); } // a dull tap in the dirt
    if (s === 'splash') { fishNoise(at, 0.55, 2400, 350, 0.7, 0.32 * k, 0.05, pan); fishSweep(at, 320, 80, 0.22, 0.16 * k, 'sine', pan); fishSweep(at + 0.02, 800, 1700, 0.3, 0.03, 'triangle'); playClip('water-drip', 0.5 * k, at + 0.12, out); } // the plunge, and the line twanging
    if (s === 'reel') for (let k = 0; k < 7; k++) reelTick(at + k * 0.04);
    if (s === 'land') { fishSweep(at, 170, 55, 0.14, 0.22); fishNoise(at, 0.18, 900, 500, 1, 0.15, 0.05); for (let k = 1; k < 4; k++) fishNoise(at + k * 0.11, 0.06, 1100, 700, 1.2, 0.08, 0.1); } // a wet slap, then flapping
  }
  if (actx && fishing && fishing.st === 'reel' && T - (stepFishingUI.tick ?? 0) > (fishing.catch ? 0.055 : 0.04)) { stepFishingUI.tick = T; reelTick(actx.currentTime); } // the reel's ratchet, slower with something heavy on
}
function fishPrompt() {
  const f = fishing;
  if (!f) return heldRod() && mode === 'walk' ? 'Q (hold): wind up, let go to cast' : '';
  if (f.st === 'wait' && afloat()) return 'Waiting for a bite...   Q: reel in   (under way and it comes in)';
  return { wind: 'let go of Q to cast', fly: '', wait: 'Waiting for a bite...   Q: reel in', lure: 'Something\'s nosing at it... wait for it', bite: 'Q: STRIKE!', reel: 'Reeling in...', land: 'Q: reel in', landed: '' }[f.st] ?? '';
}
function useHut() {
  if (!hutOpen() && (fishingCompetitionOpen() || fishCompetition.round)) return openFishingCompetition();
  if (!hutOpen()) return say('Shuttered. A card in the hatch: BACK AT 5AM. FISH DON\'T WAIT AND NEITHER DO WE.', 3);
  return openShop('BAIT & TACKLE', ['rod', 'carbonrod']);
}

// ---- the regulars (fishing.js: ANGLERS): stood facing the water, rod held out and up, the line down to a bobber
// riding the swell; now and then the bobber goes under, the rod bends, and a fish comes up flapping on the end. The
// angler goes in with the sprites; the rod and line after the water's reflections (like yours: drawFishing), or the
// water mirrors them into a tangle
function anglerRig(o, vx, vy) {
  const ca = Math.cos(o.a), sa = Math.sin(o.a), ph = anglerPhase(o), catching = ph.st === 'catch';
  const bend = catching ? (ph.k < 0.3 ? 0.06 : 0.04 * (1 - ph.k)) : Math.sin(T * 1.1 + o.seed) * 0.004; // (pulled down on the bite, easing as it comes up)
  const lift = catching && ph.k >= 0.3 ? (ph.k - 0.3) / 0.7 : 0; // the fish coming up the line
  return { ca, sa, under: catching && ph.k < 0.3, lift,
    hx: vx + ca * 0.035 + sa * 0.025, hy: vy + sa * 0.035 - ca * 0.025, hz: 0.1, // their hands
    tx: vx + ca * 0.24 + sa * 0.025, ty: vy + sa * 0.24 - ca * 0.025, tz: 0.27 - bend, // the rod's tip, out over the water and up
    bx: vx + ca * o.cast, by: vy + sa * o.cast };
}
const anglerNear = (o, far) => { const [vx, vy] = R(o.x, o.y); return Math.hypot(vx, vy) < Math.min(vis, far) && inView(vx, vy, 1) ? [vx, vy] : null; };
function drawAnglers() {
  for (const o of ANGLERS) {
    if(o.hidden)continue;
    const v = anglerNear(o, 14);
    if (!v) continue;
    const [vx, vy] = v, r = anglerRig(o, vx, vy);
    if(o.dead){drawFigure(vx,vy,outdoorGroundHeight(o.x,o.y),.175,-o.down.fx,-o.down.fy,o.look||=figStreetLook(hash(o.seed,9,1623)*1e9|0,o.shirt,GRAY),'dead');continue;}
    drawFigure(vx, vy, 0, 0.175, r.ca, r.sa, o.look ||= figStreetLook(hash(o.seed, 9, 1623) * 1e9 | 0, o.shirt, GRAY), 'stand', { light: 6 });
    drawBox(boxAt(vx - r.sa * 0.07 - r.ca * 0.02, vy + r.ca * 0.07 - r.sa * 0.02, 1, 0, 0.014, 0.014, 0, 0.028), (i, t, L) => { BG[i] = C(BLUE, 1 + L * 0.3); return set(i, HIT.face === 5 ? '~' : '|', C(HIT.face === 5 ? CYAN : WHITE, L * 0.7)), true; }); // a bucket at their feet
  }
}
function drawAnglerLines() {
  for (const o of ANGLERS) {
    if(o.dead||o.hidden)continue;
    const v = anglerNear(o, 14);
    if (!v) continue;
    const r = anglerRig(o, ...v), lift = r.lift;
    const h = fishProj(r.hx, r.hy, r.hz), t = fishProj(r.tx, r.ty, r.tz); // the rod, one character thick like the line (drawn here so the water doesn't mirror it)
    if (h && t) fishSeg(h, t, C(o.seed & 1 ? YEL : WHITE, 13));
    const fz = lift * (r.tz - 0.04), fx_ = r.bx + (r.tx - r.bx) * lift * lift, fy_ = r.by + (r.ty - r.by) * lift * lift;
    const top = fishProj(r.tx, r.ty, r.tz), end = fishProj(lift ? fx_ : r.bx, lift ? fy_ : r.by, lift ? fz + 0.015 : (r.under ? 0 : 0.006));
    if (top && end) fishSeg(top, end, C(WHITE, 8 * Math.max(0.5, amb)));
    if (!lift) { const p = fishProj(r.bx, r.by, r.under ? 0 : 0.003 + Math.sin(T * 2.3 + o.seed) * 0.002); if (p) fishSurface(p.c,p.r,p.depth,C(r.under?WHITE:RED,14)); }
    else drawLineFish(fx_, fy_, fz, SILVER_FISH[o.seed % 3], 0.25); // (their catch, coming up the line)
  }
}
const SILVER_FISH = [WHITE, CYAN, YEL];
