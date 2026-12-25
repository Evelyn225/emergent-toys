// ===== city world =====
const sk0 = seed => seed * 1e4 | 0;
// background tint per facade style (0 office, 1 glass, 2 brick, 7 tenement, 8 warehouse, 9 brownstone, 10 shophouse,
// 14 art deco, 15 parking garage, 16 balcony apartments)
const FACADE_BG = [GRAY, BLUE, BRICK, GRAY, GRAY, GRAY, GRAY, WARM, GRAY, BRICK, RED, GRAY, BRICK, WHITE, WARM, GRAY, WHITE, GRAY];
const ARCADE_SIGN = new Set(['ARCADE']);
// a 3x5 pixel font for signs seen up close: 15 bits a glyph, top row first, left to right
const GLYPH5 = { 'A': 11245, 'B': 27566, 'C': 14627, 'D': 27502, 'E': 31143, 'F': 31140, 'G': 14699, 'H': 23533, 'I': 29847, 'J': 4714, 'K': 23469, 'L': 18727, 'M': 24557, 'N': 27501, 'O': 11114, 'P': 27556, 'Q': 11123, 'R': 27565, 'S': 14478, 'T': 29842, 'U': 23407, 'V': 23402, 'W': 23549, 'X': 23213, 'Y': 23186, 'Z': 29351, '0': 31599, '1': 11415, '2': 25255, '3': 25230, '4': 23497, '5': 31118, '6': 14831, '7': 29330, '8': 31727, '9': 31694, '/': 4772, '.': 2, '-': 448, '$': 15518, ':': 1040, '&': 10923, '!': 9346, "'": 9216, '*': 2728, '+': 1488, '%': 21157 };
const glyphOn = (ch, gx, gy) => gx >= 0 && gx < 3 && gy >= 0 && gy < 5 && (GLYPH5[ch] >> (14 - gy * 3 - gx) & 1) === 1;
// Block lettering shows four font pixels in each screen cell: index 1 top left, 2 top right, 4 bottom left, 8 bottom
// right. A letter stays whole down to 2 cells by 2.5 rows (4 columns with its gap, 5 rows), and only then goes small.
const BLOCK_CELLS = ' \u2598\u259D\u2580\u2596\u258C\u259E\u259B\u2597\u259A\u2590\u259C\u2584\u2599\u259F\u2588';
const LETTER_MIN_COLS = 2, LETTER_MIN_ROWS = 2.5;
// q: how far across in letters; hz: 0 at the top of the band to 1 at the bottom; du, dv: one screen cell in those units
function blockGlyph(text, q, hz, du, dv) {
  let bits = 0;
  for (let b = 0; b < 4; b++) {
    const qq = q + (b & 1 ? du : -du) / 4, hh = hz + (b & 2 ? dv : -dv) / 4, k = Math.floor(qq), c0 = text[k], ch = GLYPH5[c0] !== undefined ? c0 : c0?.toUpperCase(); // (no small letters in the block font: No. as NO.)
    if (GLYPH5[ch] !== undefined && glyphOn(ch, Math.floor((qq - k) * 4), Math.floor(hh * 5))) bits |= 1 << b;
  }
  return BLOCK_CELLS[bits];
}
// a sign's letters: big enough on screen (judged once for the whole sign, from tFar, the depth of its far end) and each
// letter is drawn large in blocks; smaller, one character per letter in the middle of its span. lq: how far across in
// letters (letter k is [k, k+1)); hz: 0 at the top of the lettering's band to 1 at the bottom. null: not on a letter
const signIsBig = (letterW, bandH, tFar) => letterW * projX / tFar >= LETTER_MIN_COLS && bandH * projY / tFar >= LETTER_MIN_ROWS;
function signGlyph(word, lq, hz, t, letterW, bandH, tFar) {
  const k = Math.floor(lq);
  if (k < 0 || k >= word.length || hz < 0 || hz >= 1) return null;
  if (signIsBig(letterW, bandH, tFar)) return blockGlyph(word, lq, hz, t / projX / letterW, t / projY / bandH);
  const cellU = t / projX / letterW, cellV = t / projY / bandH;
  return Math.abs(hz - 0.5) < Math.max(cellV, 1e-4) / 2 && (cellU > 0.6 || Math.abs(fract(lq) - 0.5) < cellU / 2) ? word[k] : ' ';
}
// a scrolling ticker's letters: the same blocks as a sign's wherever they fit (judged letter by letter, a ticker being
// as long as the wall), one character each where they don't. q: how far along the text, in letters; z0: the middle of
// the line; letterW, tall: a letter's width and height
function tickerGlyph(text, q, z, z0, letterW, tall, uStep, d) {
  const at = mod(q, text.length), cellU = uStep / letterW, cellV = d / projY / tall;
  if (cellU * LETTER_MIN_COLS <= 1 && cellV * LETTER_MIN_ROWS <= 1) return blockGlyph(text, at, (z0 + tall / 2 - z) / tall, cellU, cellV);
  return (cellU >= 1 || oneCell(fract(q) - 0.5, cellU)) && oneCell(z - z0, d / projY) ? text[Math.floor(at)] : ' ';
}
const farDepth = (vx, vy, half) => Math.max(0.05, dx * vx + dy * vy + half); // (a box sign's far end, near enough)
// is a shop sign close enough for its letters to be drawn big? Decided for the whole sign at once (from its far end,
// where the letters are smallest), so it never shows some letters big and the rest small. p = this letter's index.
function signBig(u, uStep, d, side, mx, my, wc, p, len) {
  if (0.1 / uStep < 1.2) return false; // (nowhere near)
  const sgn = Math.sign(u * wc) || 1, line = side ? my + (rel(py - my) < 0 ? 0 : 1) : mx + (rel(px - mx) < 0 ? 0 : 1);
  const qx = side ? rel(wc - px) : rel(line - px), qy = side ? rel(line - py) : rel(wc - py);
  let small = Infinity;
  for (const k of [0, len - 1]) { // the first and last letters: one of them is the furthest
    const at = sgn * (Math.floor(u * 10) - p + k) / 10 - wc; // from here along the wall to the letter's left edge
    const col = off => { const X = qx + (side ? at + off : 0), Y = qy + (side ? 0 : at + off), dep = dx * X + dy * Y; return dep > 0.05 ? [(-dy * X + dx * Y) / dep * projX, dep] : null; };
    const a0 = col(0), a1 = col(0.1 * sgn);
    if (!a0 || !a1) continue;
    // Keep the block glyphs until they're close to their smallest readable size.
    small = Math.min(small, Math.abs(a1[0] - a0[0]) / 1.6, 0.08 * projY / Math.max(a0[1], a1[1]) / 2);
  }
  return small >= 1 && small !== Infinity;
}
function belleFacade(i, u, uStep, z, h, d, side, mx, my, wc, L, glowL) {
  const k = idx(mx, my), b = SHOP[k].belle, sk = sk0(b.seed);
  let dir;
  if (side) dir = rel(py - my) < 0 ? 0 : 1;
  else dir = rel(px - mx) < 0 ? 2 : 3;
  const f = belleFaceAt(mx, my, dir);
  const start = f.start, end = f.end;
  const wallAlong = worldCoord(wc), along = wallAlong - start, width = end - start, bays = Math.max(1, Math.floor(width / 0.85)), spacing = width / bays;
  const bay = Math.floor(along / spacing), du = along - (bay + 0.5) * spacing, half = Math.min(0.23, spacing * 0.29);
  const base = [STONE, WHITE, GRAY, BRICK, STONE][b.material], grain = hash(Math.floor(wc * 7), Math.floor(z * 10), sk);
  const course = fract(z * 8), joint = fract(wc * 2 + (Math.floor(z * 8) & 1) * 0.5);
  BG[i] = C(base, 2 + L * (0.25 + grain * 0.12));
  const fpB = Math.max(uStep, d / projY);
  if (homeBalconyDoorFacade(i,z,side,mx,my,wc,L,SHOP[k])) return;
  if (f.sign) {
    const { center, letterW, bandH } = f.sign, half = (signWord(SHOP[k]).length / 2 + 1) * letterW;
    if (Math.abs(wallAlong - center) < half && Math.abs(z - 0.36) < bandH / 2 + 0.007) {
      BG[i] = C(GRAY, 1);
      const gold = C(YEL, Math.max(L, night * 12));
      if (Math.abs(wallAlong - center) > half - 0.006 || Math.abs(z - 0.36) > bandH / 2 + 0.002) { BG[i] = C(YEL, 3 + Math.max(L * .2, night * 3)); return set(i, ' ', 0); } // its gilt border
      const textCenter = (Math.sign(u * wc) || 1) * (wc + rel(center - wc));
      if (wallText(i, u, uStep, z, d, signWord(SHOP[k]), textCenter, 0.36, letterW, bandH, gold, C(GRAY, 1))) return;
      return set(i, ' ', 0);
    }
  }
  if (b.ivy && z < Math.min(h - 0.25, 2.5) && belleIvy(i, along, z, h, b, L, fpB)) return; // ivy: stems, leaves, the season's colour (belle-ivy.js)
  if (h - z < 0.12 || Math.abs(z - 0.43) < 0.035) { BG[i] = C(WHITE, 2.4 + L * .3); return set(i, ' ', 0); } // cornice and string course
  if (along < 0.13 || width - along < 0.13) { BG[i] = C(WHITE, 2.4 + L * .28 - coveGroove(z, 1 / 8, .012, fpB) * 1.2); return set(i, ' ', 0); } // dressed corner quoins; no half windows
  if (z < 0.4) {
    if (z > 0.32) {
      return set(i, ' ', 0);
    }
    const archTop = 0.31 - (du / (spacing * 0.36)) ** 2 * 0.065;
    const doorway = f.sign && SHOP[k].kind !== SHOP_APTS && Math.abs(start + (bay + 0.5) * spacing - f.sign.center) < spacing / 2; // (the arch under the sign: the shop's door, to the pavement)
    if (Math.abs(du) < spacing * 0.35 && (z > 0.045 || doorway) && z < archTop) {
      if (Math.abs(du) > spacing * 0.32 || z > archTop - 0.02) { BG[i] = C(WHITE, 2.2 + L * .28); return set(i, ' ', 0); } // the arch's moulding
      if (doorway && architectureShutter(i, z, SHOP[k], L, d, du, -spacing * 0.32, spacing * 0.32, 0, 0.245)) return; // (the shutter's housing fills the arch's head)
      if (doorway) return void doorGlass(i, du, z, shopLit(SHOP[k]), L, WHITE, fpB);
      const bar = facadeLine(Math.abs(du), .03, fpB);
      if (bar <= .5 && SHOP[k].kind !== SHOP_APTS && d < SHOP_WINDOW.near * (shopSceneFor(SHOP[k]) ? 1.6 : 1)) { // up close, the shop's display behind the arch (shop-windows.js)
        const sg = Math.sign(u * wc) || 1, mid = start + (bay + .5) * spacing, ua = sg * (mid - spacing * .32), ub = sg * (mid + spacing * .32);
        if (shopWindow(i, u, z, Math.min(ua, ub), Math.max(ua, ub), .045, .3, SHOP[k], shopLit(SHOP[k]), L, sk + bay)) return;
      }
      BG[i] = bar > .5 ? C(WHITE, 1.8 + L * .25) : C(SHOP[k].kind === SHOP_APTS ? BRICK : CYAN, (1 + night * 2 + day * .5) * (1 - bar * .5));
      return set(i, ' ', 0);
    }
  } else {
    const floors = Math.max(1, Math.floor((h - 0.55) / 0.42)), fh = (h - 0.55) / floors, fl = Math.floor((z - 0.45) / fh), fz = fract((z - 0.45) / fh);
    if (fz < 0.08) { BG[i] = C(WHITE, 2.2 + L * .26); return set(i, ' ', 0); } // the floor's band
    const archTop = 0.86 - (du / half) ** 2 * 0.12;
    if (fl < floors && Math.abs(du) < half + 0.035 && fz > 0.22 && fz < archTop + 0.045) {
      if (Math.abs(du) > half || fz > archTop || fz < 0.26) { BG[i] = C(WHITE, 2.2 + L * .28); return set(i, ' ', 0); } // the window's surround
      const lit = hash(bay, fl, sk) > litT - 0.15, bar = Math.max(facadeLine(Math.abs(du), .036, fpB), facadeLine(Math.abs(fz - .695) * fh, .03 * fh, fpB));
      BG[i] = bar > .5 ? C(WHITE, 1.8 + L * .25) : C(lit ? WARM : CYAN, (lit ? 2 + night * 4 : 1 + day * 1.5) * (1 - bar * .5));
      return set(i, ' ', 0);
    }
    if (fz > 0.88 && Math.abs(du) < half + 0.08) { BG[i] = C(YEL, (Math.abs(du) < 0.05 ? 3.2 : 2.4) + L * .2); return set(i, ' ', 0); } // a carved keystone, its swags gilded
  }
  BG[i] = C(base, (BG[i] & 15) - Math.max(coveGroove(z, 1 / 8, .007, fpB), coveGroove(wc * 2 + (Math.floor(z * 8) & 1) * .5, 1, .09, fpB * 2)) * 1.1); // ashlar, joints filtered
  return set(i, ' ', 0);
}
function grandHotelFacade(i, u, uStep, z, h, d, side, mx, my, fog, wc) {
  const c = GRAND_HOTEL, L = fog * amb * (side ? 10 : 15), yFront = c.by * 8 + 8, xStart = c.bx * 8 + 2;
  const line = my + (rel(py - my) < 0 ? 0 : 1), front = side && line === yFront, along = wc - xStart;
  const glow = Math.max(night, overcast * 0.5), fp = Math.max(uStep, d / projY), sk = side ? .8 : 1;
  const stone = lift => (BG[i] = C(STONE, (1.9 + L * .3) * sk + lift), set(i, ' ', 0)); // pale stone
  const gilt = lift => (BG[i] = C(YEL, (2 + L * .3) * sk + lift), set(i, ' ', 0));
  if (h > 3.5 && z > 2.9) { // the lantern drum below the copper dome: gold pilasters, windows between, a green cornice
    if (z > h - 0.06) { BG[i] = C(GREEN, 1.8 + L * .3 + (z > h - .02 ? .6 : 0)); return set(i, ' ', 0); }
    if (fract(u * 3) < 0.12) return gilt(fract(u * 3) < .06 ? .5 : -.2);
    if (fract(z * 4) < 0.12) return gilt(fract(z * 4) > .08 ? .5 : 0);
    if (z > 3.45) { BG[i] = glow > .3 ? C(WARM, 4 + glow * 5) : C(CYAN, 1.2 + day * 1.5 + (fract(z * 4) > .7 ? .6 : 0)); return set(i, ' ', 0); }
    return stone(0);
  }
  if (front && z > 2.18 && z < 2.62) { // the pediment: its raking cornice, the name in the tympanum
    const peak = 2.62 - Math.abs(along - 3) * 0.15;
    if (z > peak) { BG[i] = bgAt(WHITE, day * 2.8 * (0.45 + 0.55 * fog) * sk, d); return set(i, ' ', 0); } // (sky above it)
    if (z > peak - 0.04) return stone(z > peak - .015 ? 1 : .3); // the raking cornice, lit along its top
    if (wallText(i, u, uStep, z, d, 'GRAND HOTEL', Math.sign(u) * (xStart + 3), 2.37, 0.16, 0.2, C(YEL, 12), C(STONE, 1.6 + L * .25))) return;
    return stone(-.3); // the tympanum, set back in shadow
  }
  if (front && z < 0.55) { // the entrance: stone steps, a colonnade, gilded doors
    const du = along - 3, door = Math.abs(du) < 0.48;
    if (z < 0.08) return stone(fract(z / .02) > .75 ? .8 : -.2); // broad steps, each nosing lit
    if (door && z < 0.48) { BG[i] = Math.abs(du) < 0.06 || z > .44 ? C(YEL, 3 + glow * 4) : C(BRICK, 1.2 + glow * 2 + (z > .3 ? .5 : 0)); return set(i, ' ', 0); } // revolving doors in a gilt frame, lit inside
    const col = fract(along * 0.42); if (col < 0.08) return stone((col < .04 ? .7 : -.3) + roadBands(z, .03, .15, fp) * -.3); // a fluted column, lit down one side
    if (z > 0.46) return gilt(z > .5 ? .5 : 0); // the entablature over the colonnade
    BG[i] = glow > .3 ? C(WARM, 2 + glow * 3) : C(STONE, 1.1 + L * .15); return set(i, ' ', 0); // the loggia behind, lit up after dark
  }
  if (z > h - 0.06) return stone(z > h - .02 ? 1 : -.5); // the main cornice: its crown lit, its soffit in shadow
  const bay = fract(u * 3), fz = fract(z * 2.5), arch = fz > 0.64 && fz < 0.86 && Math.abs(bay - 0.5) < 0.2 - (fz - 0.64) * 0.9;
  if (bay > 0.28 && bay < 0.72 && (fz > 0.18 && fz < 0.64 || arch)) { // round-headed windows in gilt frames, the rooms lit after dark
    if (arch && fz > 0.78) return stone(.8); // the keystone
    if (Math.abs(bay - 0.28) < 0.04 || Math.abs(bay - 0.72) < 0.04) return gilt(Math.abs(bay - .28) < .04 ? .4 : -.2);
    if (fz < 0.22) return stone(.6); // the sill
    const litW = hash(Math.floor(u * 3), Math.floor(z * 2.5), 2501) > litT - 0.16;
    BG[i] = litW ? C(WARM, Math.max(2.5 + L * .1, glow * 7)) : C(CYAN, 1 + L * .12 + (fz > .5 ? .5 + day * .6 : 0)); return set(i, ' ', 0); // (the sky in an unlit pane's top)
  }
  if (Math.abs(fz - .1) < .02) return gilt(0); // a gilt string course under each floor's sills
  return stone(-coveGroove(z, 1 / 15, .003, fp) * .7 - (z < .8 ? coveGroove(u, 1 / 6, .003, fp) * .5 : 0)); // the stone's courses, rusticated low down
}
// uStep = how far u moves between this screen column and the next
function facade(i, u, uStep, z, h, d, side, mx, my, fog, wc) {
  const ah = arcadeRoofHit(z,side,mx,my,WH.wc); // the Shotengai canopy occludes the painted wall behind it (where the ray really is: WH.wc, not wc, which far off is snapped to a grid for the wall's texture, render.js)
  if (ah) { arcadeRoofCell(i,worldCoord(ah[0]),worldCoord(ah[1]),ah[2]); return ah[2]; }
  if (backroomsSeamFace(i, uStep, z, d, side, mx, my, fog, wc)) return; // (a stretch of blank wall down a lane: backrooms.js)
  if (windowRailwayCell(i,u,uStep,z,h,d,side,mx,my,fog,wc)) return;
  baseFacade(i,u,uStep,z,h,d,side,mx,my,fog,wc);
  graffitiCell(i,u,uStep,z,h,d,side,mx,my,fog,wc);
}
function baseFacade(i, u, uStep, z, h, d, side, mx, my, fog, wc) {
  const k = idx(mx, my), sty = STY[k], sh = SHOP[k], sk = sk0(SEED[k]);
  if(sh?.wilderness)return islandCabinFacade(i,u,uStep,z,h,d,side,mx,my,fog,wc);
  if(sh?.courier)return courierFacade(i,u,uStep,z,h,d,side,mx,my,fog,wc);
  if (sh?.gas) return gasFacade(i, u, uStep, z, h, d, side, mx, my, fog, wc); // (gas-render.js)
  if (sty === 23) return museumFacade(i, u, uStep, z, h, d, side, mx, my, fog, wc);
  if (sty === 25) return grandHotelFacade(i, u, uStep, z, h, d, side, mx, my, fog, wc);
  if (sty === 26) return stadiumFacade(i, u, uStep, z, h, d, side, mx, my, fog, wc); // (the Yards ground: stadium.js)
  if (sty === 22) return clubFacade(i, u, uStep, z, h, d, side, mx, my, fog, wc);
  if (sty === 21) return exchangeFacade(i, u, uStep, z, h, d, side, mx, my, fog, wc);
  if (sty === 20) return casinoFacade(i, u, uStep, z, h, d, side, mx, my, fog, wc);
  if (sty === 18 || sty === 19) return glassFacade(i, u, uStep, z, h, d, side, mx, my, fog, wc, sty);
  if (sty >= 3 && sty <= 6) return landmarkFacade(i, u, uStep, z, h, d, side, sty, fog, wc, mx, my);
  if (architectureFacade(i, u, uStep, z, h, d, side, mx, my, fog, wc)) return;
  if (merchantFacade(i, u, uStep, z, h, d, side, mx, my, fog, wc)) return;
  const L = fog * amb * (side ? 10 : 15), glowL = night * fog * 14, drop = shutterDrop(sh), open = drop < 1 || openAt(sh, tod); // (lit behind a shutter on its way down or up)
  if (sty === 24) return belleFacade(i, u, uStep, z, h, d, side, mx, my, wc, L, glowL);
  if (sty === 8 && !(z < .4 && z > .28 && shopfrontFace(side, mx, my, h)?.fascia) && industrialFacade(i, u, uStep, z, h, d, side, mx, my, wc, sh, sk, L, glowL, open)) return; // the docks and yards: shed, mill, cold store or works (industrial-facades.js)
  BG[i] = bgAt(sty === 1 && day < 0.6 ? GRAY : (FACADE_BG[sty] ?? WHITE), day * 3 * (0.45 + 0.55 * fog) * (side ? 0.7 : 1), d); // (a glass tower's blue was the night sky's exact navy: it vanished)
  if (z > h - 0.04) return set(i, '=', C(GRAY, L)); // cornice
  if (z < 0.4) { // ground floor shop
    // a shop with fascia boards (shopfronts.js): its name once on each street face, on the board up close and painted
    // there further off (where a row can be taller than the band, so wallText decides which row carries it)
    const sf = z > 0.28 ? shopfrontFace(side, mx, my, h) : null, g = sf?.fascia;
    if (g && archFasciaPainted(g, d) && wallText(i, u, uStep, z, d, signWord(sh), (Math.sign(u * wc) || 1) * (sf.start + g.width / 2), g.zc, g.cwid, g.band,
      C(sh.neon, open ? Math.max(L, night * 15 * Math.max(fog, 0.5)) : L * 0.5), C(GRAY, 1))) return;
    const fpG = Math.max(uStep, d / projY); // (a cell's footprint on the wall, for filtering the ground floor's detail)
    if (z > 0.32 && (sf || sh.kind === SHOP_SHUT)) { set(i, ' ', 0); shopWall(i, u, z, sty, L, fpG, sk); return; } // the wall beside the board (or where a shut-down shop's sign came down)
    if (z > 0.32) {
      const w = signWord(sh), m = w.length + 3, p = mod(Math.floor(u * 10), m);
      // up close a letter spans many cells: draw it once, in the middle cell of its span
      const centered = (uStep >= 0.1 || oneCell((fract(u * 10) - 0.5) * 0.1, uStep)) && oneCell(z - 0.36, d / projY);
      const lvl = !open ? L * 0.5 : sh.kind === SHOP_APTS ? L : Math.max(L, night * 15 * Math.max(fog, 0.5)); // closed: sign off
      // closer still, big enough for it: the letter drawn large in blocks, so the sign grows as you walk up to it
      if (signBig(u, uStep, d, side, mx, my, wc, p, w.length)) {
        const ch = blockGlyph(w, mod(u * 10, m), (0.4 - z) / 0.08, uStep * 10, d / projY / 0.08);
        if (p < w.length && GLYPH5[w[p]] !== undefined || ch !== ' ') {
          const col = ARCADE_SIGN.has(w) && open ? NEON[(p + Math.floor(T * 6)) & 3] : sh.neon;
          return set(i, ch, C(col, ARCADE_SIGN.has(w) && open ? Math.max(lvl, 13) : lvl));
        }
      }
      if (ARCADE_SIGN.has(w) && open) { // flashier than the rest: a chasing rainbow, bulbs between
        const lit = Math.max(lvl, 13), chase = Math.floor(T * (calmFx() ? 1.5 : 6));
        if (p < w.length) return set(i, centered ? w[p] : ' ', C(NEON[(p + chase) & 3], lit));
        if (centered && (p + chase) & 1) BG[i] = C(YEL, 6 + lit * .3); // a bulb
        return set(i, ' ', 0);
      }
      if (p < w.length) return set(i, centered ? w[p] : ' ', C(sh.neon, lvl));
      BG[i] = C(GRAY, 1.4 + L * .2); return set(i, ' ', 0); // the sign band between the names
    }
    if (sh.aqua) return aquaFront(i, u, uStep, z, d, side, L);
    if (sty === 17 && sh.kind !== SHOP_APTS) return shotengaiFront(i, u, z, sh, sk, open, L, night * fog * 14, fpG);
    if (sh.base) { const lit = Math.max(L, night * fog * 14); if (civicFront(i, u, uStep, z, d, side, mx, my, wc, sh, L, lit)) return; return serviceFront(i, u, z, sh.base, L, lit); } // (civic-fronts.js)
    if (sty === 8) { // warehouse: big roll-up doors
      const fd = fract(u * 0.8);
      if (fd > 0.12 && fd < 0.88 && z < 0.3) {
        if (drop > 0) { const w0 = Math.floor(u * 0.8) / 0.8; if (shopShutter(i, u, z, w0 + 0.15, w0 + 1.1, 0, 0.3, sh, L, d, glassSlopes(u, z)[0])) return; }
        if (shopSceneFor(sh) && z < .265) { // a restaurant or bar in a converted warehouse: the door rolled up, glazed in, the room behind
          const w0 = Math.floor(u * 0.8) / 0.8;
          if (z < .03) { set(i, ' ', 0); BG[i] = C(GRAY, 1.4 + L * .2); return; } // the threshold kerb
          if (d < SHOP_WINDOW.near * 1.6) return void shopWindow(i, u, z, w0 + 0.15, w0 + 1.1, 0.03, 0.265, sh, open, L, sk + Math.floor(u * 0.8));
          set(i, ' ', 0); BG[i] = C(WARM, 1.6 + L * .15 + Math.max(night, overcast * .6) * 3); return; // (far off: the glass warm with its light)
        }
        if (z > .27) { set(i, ' ', 0); BG[i] = C(ORANGE, 1.4 + L * .2 - coveGroove(z, 1 / 40, .008, fpG) * .9); return; } // the roll-up door, rolled up into its head
        if (d < SHOP_WINDOW.near * 1.6) return void warehouseInside(i, u, z, sh, open, L, sk, fd); // the door up: the racking inside (industrial-facades.js)
        set(i, ' ', 0); BG[i] = C(GRAY, .8 + L * .08 + Math.max(night, overcast * .6) * 1.5); return; // (far off: the dark of the shed, its lights after dark)
      }
      BG[i] = C(GRAY, 1.6 + L * .25); return set(i, ' ', 0); // the piers between the doors
    }
    if (sh.kind === SHOP_APTS && sty === 9) { // brownstone stoop: steps up to a raised front door, railings either side
      const fd = fract(u * 1.2), step = 0.13 - (fd - 0.42) * 0.55;
      set(i, ' ', 0);
      if (fd > 0.24 && fd < 0.4 && z > 0.13 && z < 0.34) { BG[i] = fd < 0.26 || fd > 0.38 || z > 0.3 ? C(STONE, 1.8 + L * .25) : C(BRICK, 1 + L * .12); return; } // the front door in its surround
      if (fd > 0.29 && fd < 0.35 && z > 0.34 && z < 0.38) { BG[i] = C(WARM, 4 + Math.max(L * .2, night * 6)); return; } // the lamp over it
      if (fd >= 0.4 && fd < 0.66) { if (z < step) { BG[i] = C(GRAY, 1.8 + L * .25 - coveGroove(z, .02, .003, fpG)); return; } if (z < step + 0.06) { BG[i] = C(GRAY, 1.1 + L * .12); return; } } // the stoop's steps and its railing
      if (fd > 0.75 && fd < 0.95 && z > 0.14 && z < 0.3) { BG[i] = hash(Math.floor(u * 1.2), 9, sk) > 0.4 ? C(WARM, 1.5 + Math.max(L * .1, glowL * .25)) : C(CYAN, .8 + day); return; } // the parlour window
      BG[i] = C(BRICK, 1.4 + L * .14 - Math.max(farGroove(z, 1 / 24, .004, fpG), farGroove(u + (Math.floor(z * 24) & 1) / 24, 1 / 12, .004, fpG))); return; // brick
    }
    if (sh.kind === SHOP_APTS) { // brick front with a lit doorway every 5m
      const fd = fract(u * 2);
      set(i, ' ', 0);
      if (fd > 0.4 && fd < 0.6 && z < 0.26) { BG[i] = fd < 0.42 || fd > 0.58 ? C(GRAY, 1.8 + L * .25) : z > 0.2 ? C(WARM, 1.4 + Math.max(L * .1, night * 3)) : C(BRICK, 1 + L * .12); return; } // a doorway: its frame, fanlight and door
      if (fd > 0.47 && fd < 0.53 && z > 0.27 && z < 0.31) { BG[i] = C(WARM, 4 + Math.max(L * .2, night * 6)); return; } // the lamp over it
      BG[i] = C(BRICK, 1.4 + L * .14 - Math.max(farGroove(z, 1 / 24, .004, fpG), farGroove(u + (Math.floor(z * 24) & 1) / 24, 1 / 12, .004, fpG))); return; // brick
    }
    const fs = fract(u * 2);
    if (fs < 0.08) { set(i, ' ', 0); shopWall(i, u, z, sty, L, fpG, sk); return; } // the piers between the bays, in the building's own wall
    const face = shopfrontFace(side, mx, my, h);
    if (face) { // the shop's door, in the bay under its board (shopfronts.js)
      const sg = Math.sign(u * wc) || 1, bay = Math.round((sg * (face.start + face.end) / 2 - 0.27) * 2); // (the bay nearest its middle)
      if (Math.floor(u * 2) === bay && shopDoor(i, sg * (u - bay / 2 - 0.27), z, sh, L, GRAY, d)) return;
    }
    if (drop > 0) { const w0 = Math.floor(u * 2) / 2; if (shopShutter(i, u, z, w0 + 0.04, w0 + 0.5, 0, 0.3, sh, L, d, glassSlopes(u, z)[0])) return; } // roll-down shutter: vacant, or shut for the night
    if (sh.kind === SHOP_PRODUCE && z < 0.08) { // crates of fruit out front: a crate's slatted front, the fruit heaped in it
      const crate = Math.floor(u * 20), rim = z > .06 || coveGroove(u, .05, .004, fpG) > .5;
      BG[i] = rim ? C(BRICK, 1.5 + L * .15) : C(ITEM_COL[hash(crate, 2, sk) * 4 | 0], 2 + L * .3); return set(i, ' ', 0);
    }
    const on = hash(Math.floor(u * 2), 3, sk) > 0.25, scene = !!shopSceneFor(sh);
    if ((on || scene) && d < SHOP_WINDOW.near * (scene ? 1.6 : 1) && z > .07 && z < .25 && sh.kind !== SHOP_APTS && (sty !== 8 || scene)) // up close, the display behind the glass (shop-windows.js), or a restaurant's room (shop-scenes.js)
      if (shopWindow(i, u, z, Math.floor(u * 2) / 2 + 0.06, Math.floor(u * 2) / 2 + 0.48, 0.07, 0.25, sh, open, L, sk + Math.floor(u * 2))) return;
    // the shopfront itself: this shop's style of joinery, glass, sill and stallriser (shopfront-kit.js)
    return shopfrontBay(i, (fs - 0.08) * 0.5, 0.46, z, 0, 0.32, sh, L, fpG, on && (night > 0.3 || overcast > 0.6), d);
  }
  if (sh.aqua) return aquaUpper(i, u, uStep, z, d, L);
  const zz = z - 0.4, fl = Math.floor(zz * 3);
  let fz = fract(zz * 3);
  // the top floor: when the roof cuts it short its windows are squeezed to fit below the cornice, and a sliver too
  // thin for windows is a plain parapet (not windows jammed right up under the roof)
  if (sty !== 1 && sty !== 14 && sty !== 8 && sty !== 17 && !(sty >= 11 && sty <= 13)) {
    const base = 0.4 + fl / 3, room_ = h - 0.07 - base;
    if (room_ < 1 / 3) {
      if (room_ < 0.22) { set(i, ' ', 0); shopWall(i, u, z, sty === 2 || sty === 9 ? 2 : 0, L, Math.max(uStep, d / projY), sk); if (z > h - .07) BG[i] = C(BG[i] >> 4, (BG[i] & 15) + .5); return; } // a plain parapet, its coping lit
      fz = Math.min(1, (z - base) / room_);
    }
  }
  // a lit window up close: the room behind it, in depth (k windows a cell, so the room is the bay's width)
  const inside = (k, col) => d < 3.5 * lodScale() ? (litRoom(i, u, z, Math.floor(u * k) / k, (Math.floor(u * k) + 1) / k, 0.4 + fl / 3, 0.4 + (fl + 1) / 3, col, Math.max(L, glowL), Math.floor(u * k) * 7 + fl * 131 + sk), true) : false;
  if (sty === 17) return shotengaiUpper(i, u, z, zz, fl, fz, h, d, uStep, sh, sk, open, L, glowL);
  if (sty >= 11 && sty <= 13) return serviceUpper(i, u, z, zz, fl, fz, h, d, sty, sk, L, glowL);
  const fpU = Math.max(uStep, d / projY), floorH = 1 / 3, litNow = k => hash(k, fl, sk) > litT - 0.1;
  if (sty === 8) { // warehouse: corrugated sheet metal, a band of high windows under the roof
    const top = h - z < 0.3, fw = fract(u * 2);
    if (top && fw > 0.08 && fw < 0.92 && z < h - 0.08) { set(i, ' ', 0); const lit = hash(Math.floor(u * 2), 7, sk) > 0.7; if (facadeWindow(i, (fw - .08) * .5, .42, z - (h - .3), .22, lit, YEL, L, fpU, GRAY, sk, 3)) return; }
    set(i, ' ', 0); return corrugated(i, u, sk & 1 ? ORANGE : GRAY, L, fpU, sk & 1 ? -.3 : 0); // rusty or grey
  }
  if (sty === 9) { // brownstone: tall narrow windows with stone lintels, in brick
    const fu = fract(u * 4), bay = Math.floor(u * 4);
    set(i, ' ', 0);
    if (fu >= .25 && fu <= .75 && fz >= .8 && fz < .9) { BG[i] = C(STONE, (2.4 + L * .3) * (fz > .885 ? 1.15 : fz < .81 ? .85 : 1)); return; } // the stone lintel
    if (fu > .27 && fu < .73 && fz > .17 && fz < .8) { const lit = litNow(bay); if (lit && inside(4, WARM)) return; if (facadeWindow(i, (fu - .3) * .25, .1, (fz - .2) * floorH, .6 * floorH, lit, WARM, L, fpU, STONE, sk + bay)) return; }
    return brickFace(i, u, zz, BRICK, L, fpU, sk);
  }
  if (sty === 10) { // chinatown shophouse: balconies, red lanterns under the eaves, a tall vertical sign
    const fu = fract(u * 1.25), w = signWord(sh), vs = Math.abs(fu - 0.5) < 0.06 && zz < 1.2 && sh.kind !== SHOP_APTS && sh.kind !== SHOP_SHUT;
    if (vs) { // vertical sign: the shop's name top to bottom, one cell per letter
      BG[i] = C(sh.neon, open ? 2 : 1);
      const q = (1.15 - zz) / 0.11, p = Math.floor(q);
      const on = oneCell((fract(q) - 0.5) * 0.11, d / projY) && (uStep >= 0.096 || oneCell((fu - 0.5) * 0.8, uStep));
      return set(i, on && p >= 0 && p < w.length ? w[p] : ' ', C(sh.neon, open ? Math.max(L, night * 15) : L * 0.6));
    }
    set(i, ' ', 0);
    if (fz < 0.1) { BG[i] = C(GREEN, (1.7 + L * .25) * (coveGroove(u, .1, .02, fpU) > .5 ? 1.25 : fz > .085 ? 1.1 : .85)); return; } // the balcony rail and its balusters
    if (fz > 0.86 && Math.abs(fract(u * 3) - 0.5) < 0.08) { const r = Math.abs(fract(u * 3) - .5) / .08; BG[i] = C(RED, (2.4 + Math.max(L * .2, night * 9)) * (1 - r * .45)); return; } // a lantern under the eaves
    const wu = fract(u * 3), bay = Math.floor(u * 3);
    if (wu > 0.18 && wu < 0.82 && fz > 0.23 && fz < 0.82) { const lit = litNow(bay); if (lit && inside(3, RED)) return; if (facadeWindow(i, (wu - .2) / 3, .6 / 3, (fz - .25) * floorH, .55 * floorH, lit, WARM, L, fpU, RED, sk + bay)) return; }
    BG[i] = C(WARM, 1.6 + L * .22 + (noise(u * 30, zz * 30, 1810 + sk) - .5) * .5 * clamp(1 - fpU / .02, 0, 1)); return; // rendered wall
  }
  if (sty === 14) { // art deco: limestone piers running the full height, gold chevrons round the crown, spandrels between floors
    const fu = fract(u * 4), crown = h - z < 0.32, bay = Math.floor(u * 4);
    set(i, ' ', 0);
    if (fu < 0.16) { BG[i] = C(WHITE, (2.2 + L * .3) * sfBevel(fu < .03 ? .7 : fu > .13 ? -.7 : 0, clamp(1 - fpU / .02, 0, 1))); return; } // the piers, rounded
    if (crown) { const zig = Math.abs(fract(u * 8) - .5) * 2, band = fract((h - z) * 12 - zig * .5); BG[i] = C(YEL, Math.max(2.2 + L * .25, night * fog * 6) * (band < .5 ? 1.25 : .8)); return; } // gilt chevrons
    if (fz < 0.2) { BG[i] = C(WARM, (1.6 + L * .22) * (Math.abs(fract(u * 16) - .5) < .1 ? .8 : 1.05)); return; } // a spandrel panel, its ribs
    const lit = hash(bay, fl, sk) > litT;
    if (facadeWindow(i, (fu - .19) * .25, .62 * .25, (fz - .24) * floorH, .7 * floorH, lit, YEL, L, fpU, WHITE, sk + bay, 2)) return;
    BG[i] = C(WHITE, 2 + L * .26); return;
  }
  if (sty === 15) { // parking garage: open concrete decks, cars nose-out behind the parapet, sodium lamps at night
    const fu = fract(u * 2);
    set(i, ' ', 0);
    if (fu < 0.06) { BG[i] = C(GRAY, (1.9 + L * .28) * (fu < .015 ? 1.15 : fu > .045 ? .85 : 1)); return; } // columns
    if (fz < 0.22) { BG[i] = C(GRAY, (2.1 + L * .3) * (fz > .205 ? 1.15 : 1) - coveGroove(u, .3, .004, fpU) * .5); return; } // the deck edge and parapet, its joints
    if (fz > 0.85 && Math.abs(fract(u * 4) - 0.5) < 0.08) { BG[i] = C(ORANGE, Math.max(2 + L * .2, night * fog * 9)); return; } // sodium lamps
    const bay = Math.floor(u * 3), car = hash(bay, fl, sk + 9), cu = Math.abs(fract(u * 3) - 0.5);
    if (car > 0.4 && fz < 0.55 && cu < 0.32) { // a car nosed out: its roof, glass, body and wheels
      if (fz > 0.45) { BG[i] = C(ITEM_COL[car * 97 & 7], 1.8 + L * .2); return; }
      if (fz > .36 && cu < .25) { BG[i] = C(CYAN, 1 + day * .8); return; }
      if (cu > 0.24 && fz < 0.33) { BG[i] = C(GRAY, .6); return; }
      BG[i] = C(ITEM_COL[car * 97 & 7], (2 + L * .25) * (fz > .33 ? 1.1 : .9)); return;
    }
    BG[i] = C(GRAY, 1); return; // dark inside
  }
  if (sty === 16) { // modern apartments: a balcony a bay, glass rails, sliding doors, the odd plant
    const fu = fract(u * 2), bay = Math.floor(u * 2);
    set(i, ' ', 0);
    if (fu < 0.05) { BG[i] = C(WHITE, 2.2 + L * .28); return; }
    if (fz < 0.08) { BG[i] = C(WHITE, (2.4 + L * .3) * (fz > .065 ? 1.15 : .9)); return; } // the balcony slab, its lit edge
    if (fz < 0.36) { // the glass rail, a plant behind it now and then
      if (hash(bay, fl, sk + 4) > 0.75 && Math.abs(fu - 0.75) < 0.1) { BG[i] = C(GREEN, 1.8 + L * .25 + (noise(u * 60, z * 60, 1811) - .5) * .8); return; }
      BG[i] = fz > 0.32 ? C(GRAY, 2.4 + L * .25) : C(CYAN, .9 + day * 1.1); return;
    }
    if (fu > 0.15 && fu < 0.85 && fz < 0.88) { const lit = hash(bay, fl, sk) > litT - 0.05; if (lit && inside(2, WARM)) return; if (facadeWindow(i, (fu - .15) * .5, .35, (fz - .36) * floorH, .52 * floorH, lit, WARM, L, fpU, WHITE, sk + bay)) return; }
    BG[i] = C(WHITE, 2 + L * .26); return;
  }
  if (sty === 0) { // office: punched windows in a concrete frame
    const fu = fract(u * 4), bay = Math.floor(u * 4);
    set(i, ' ', 0);
    if (fu > 0.13 && fu < 0.87 && fz > 0.23 && fz < 0.87) { const lit = hash(bay, fl, sk) > litT; if (lit && inside(4, WHITE)) return; if (facadeWindow(i, (fu - .15) * .25, .7 * .25, (fz - .25) * floorH, .6 * floorH, lit, YEL, L, fpU, GRAY, sk + bay)) return; }
    BG[i] = C(GRAY, 2 + L * .26 - Math.max(coveGroove(u, .25, .003, fpU), coveGroove(zz, floorH, .003, fpU)) * .6); return; // precast panels, their joints
  }
  if (sty === 1) { // glass tower: a curtain wall of mullions and spandrels, the sky in it
    const fu = fract(u * 8), bay = Math.floor(u * 8);
    set(i, ' ', 0);
    if (fu < 0.1) { BG[i] = C(GRAY, (1.8 + L * .26) * (fu < .03 ? 1.15 : .9)); return; } // mullions
    if (fz < 0.12) { BG[i] = C(GRAY, 1.4 + L * .2); return; } // spandrel
    if (hash(bay, fl, sk) > litT + 0.15) { BG[i] = C(CYAN, Math.max(2 + L * .2, glowL * .5)); return; }
    sfGlass(i, fu * .125, fz * floorH, .12 * floorH, floorH, .1, false, L, clamp(1 - fpU / .02, 0, 1), sk + bay);
    if (BG[i] === NONE) BG[i] = C(GRAY, 1); return; // (dark glass at night, a shade off the sky)
  }
  if (sty === 7) { // tenement: cream plaster, two windows a bay, black fire escapes zig-zagging up the front
    set(i, ' ', 0);
    const fe = fract(u / 3);
    if (fe > 0.35 && fe < 0.65) {
      if (fz < 0.06) { BG[i] = C(GRAY, 1.3 + L * .15); return; } // landing
      if (fz < 0.3 && (fe < 0.37 || fe > 0.63)) { BG[i] = C(GRAY, 1.1 + L * .12); return; } // railing posts
      const t = (fe - 0.35) / 0.3, up = fl & 1 ? t : 1 - t; // the ladder runs the other way on each floor
      if (Math.abs(fz - up) < 0.07) { BG[i] = C(GRAY, 1.2 + L * .14); return; }
    }
    const wu = fract(u * 4), bay = Math.floor(u * 4);
    if (wu > 0.18 && wu < 0.82 && fz > 0.28 && fz < 0.87) { const lit = hash(bay, fl, sk) > litT - 0.05; if (lit && inside(4, WARM)) return; if (facadeWindow(i, (wu - .2) * .25, .6 * .25, (fz - .3) * floorH, .55 * floorH, lit, WARM, L, fpU, WHITE, sk + bay)) return; }
    BG[i] = C(WARM, 2 + L * .24 + (noise(u * 30, zz * 30, 1812 + sk) - .5) * .5 * clamp(1 - fpU / .02, 0, 1) - (fz < .08 ? .5 : 0)); return; // plaster, the floor line in shadow
  }
  // brick
  const fu = fract(u * 3), bay = Math.floor(u * 3);
  set(i, ' ', 0);
  if (fu > 0.25 && fu < 0.75 && fz > 0.18 && fz <= 0.25) { BG[i] = C(STONE, (2.3 + L * .28) * (fz > .24 ? 1.15 : .9)); return; } // the sill course
  if (fu > 0.28 && fu < 0.72 && fz > 0.25 && fz < 0.77) { const lit = litNow(bay); if (lit && inside(3, ORANGE)) return; if (facadeWindow(i, (fu - .3) / 3, .4 / 3, (fz - .25) * floorH, .5 * floorH, lit, ORANGE, L, fpU, STONE, sk + bay)) return; }
  return brickFace(i, u, zz, BRICK, L, fpU, sk);
}

// the ground floor of a police station (lit windows, a blue lamp either side of the door), a fire station (tall red
// engine-bay doors) or a hospital (wide lit glass doors between two red crosses)
function serviceFront(i, u, z, base, L, lit) {
  if (base === 'fire') {
    const fd = fract(u * 0.7);
    if (fd < 0.08 || z > 0.3) return set(i, fd < 0.08 ? '|' : '-', C(GRAY, L));
    if (z > 0.2 && z < 0.25 && fract(fd * 5) > 0.25) return set(i, '#', C(WARM, lit * 0.8)); // a row of windows in each door
    BG[i] = C(RED, 1 + L * 0.12);
    return set(i, fract(z * 30) < 0.5 ? '=' : '-', C(RED, L * 1.1));
  }
  if (base === 'police') {
    const fd = fract(u * 1.5);
    if ((Math.abs(fd - 0.3) < 0.035 || Math.abs(fd - 0.7) < 0.035) && z > 0.24 && z < 0.29) { // the blue lamps
      BG[i] = C(BLUE, 3 + night * 6); return set(i, '*', C(WHITE, Math.max(L, night * 15)));
    }
    if (fd > 0.36 && fd < 0.64 && z < 0.24) return set(i, fd < 0.38 || fd > 0.62 ? '|' : z > 0.2 ? '=' : '#', C(GRAY, L * 0.8)); // the doors
    if (z > 0.08 && z < 0.22 && (fd < 0.26 || fd > 0.74)) return set(i, ':', C(CYAN, lit * 0.75));
    return set(i, '_', C(GRAY, L));
  }
  const fd = fract(u * 1.2); // hospital
  if (z > 0.2 && z < 0.3 && (Math.abs(fd - 0.15) < 0.05 || Math.abs(fd - 0.85) < 0.05)) {
    const arm = Math.abs(z - 0.25) < 0.018 || Math.abs(fd - (fd < 0.5 ? 0.15 : 0.85)) < 0.017;
    BG[i] = arm ? C(RED, 6 + night * 8) : bgAt(WHITE, 3 + night * 3); return set(i, ' ', 0);
  }
  if (fd > 0.3 && fd < 0.7 && z < 0.26) { BG[i] = C(CYAN, 1 + night * 3); return set(i, Math.abs(fd - 0.5) < 0.012 ? '|' : z > 0.24 ? '=' : ':', C(WHITE, lit)); }
  return set(i, fract(u * 12) < 0.12 ? '|' : '.', C(WHITE, L * 0.55));
}

// the floors above: police (dressed grey stone, a blue band over the entrance, square windows lit a cool white),
// fire station (red brick, tall round-headed windows, the hose tower's slit windows), hospital (white panels, long
// ribbon windows, a big red cross up by the roof on every face)
function serviceUpper(i, u, z, zz, fl, fz, h, d, sty, sk, L, glowL) {
  if (sty === 11) {
    if (zz < 0.06) { BG[i] = C(BLUE, 2 + L * 0.2); return set(i, '=', C(BLUE, Math.max(L, night * 10))); }
    const fu = fract(u * 3);
    if (fu > 0.3 && fu < 0.7 && fz > 0.3 && fz < 0.8)
      return hash(Math.floor(u * 3), fl, sk) > litT - 0.2 ? set(i, '#', C(CYAN, Math.max(L * 0.6, glowL * 0.8))) : set(i, '.', C(GRAY, L * 0.3));
    return set(i, (Math.floor(u * 6) + Math.floor(zz * 9)) % 3 ? ' ' : '_', C(GRAY, L * 0.7)); // stone courses
  }
  if (sty === 12) {
    if (h > 1.5) { // the hose tower: a slit window each floor, louvres at the top
      if (z > h - 0.25) return set(i, fract(z * 25) < 0.5 ? '=' : '-', C(GRAY, L * 0.8));
      if (Math.abs(fract(u) - 0.5) < 0.05 && fz > 0.3 && fz < 0.8) return set(i, '#', C(WARM, Math.max(L * 0.4, glowL * 0.6)));
      return set(i, fract(u * 12 + (Math.floor(zz * 24) & 1) * 0.5) < 0.15 ? '|' : '_', C(BRICK, L));
    }
    const fu = fract(u * 2.5), arch = fz > 0.72 && fz < 0.82 && Math.abs(fu - 0.5) < 0.2 - (fz - 0.72) * 1.4;
    if (fu > 0.3 && fu < 0.7 && fz > 0.2 && fz < 0.75 || arch)
      return hash(Math.floor(u * 2.5), fl, sk) > litT - 0.15 ? set(i, arch ? '^' : '#', C(WARM, Math.max(L, glowL))) : set(i, arch ? '^' : '.', C(GRAY, L * 0.35));
    if (fz < 0.06) return set(i, '=', C(WHITE, L * 0.7)); // a stone string course each floor
    return set(i, fract(u * 12 + (Math.floor(zz * 24) & 1) * 0.5) < 0.15 ? '|' : '_', C(BRICK, L));
  }
  // hospital
  const cu = fract(u) - 0.5, cz = z - (h - 0.32);
  if (Math.abs(cz) < 0.2 && Math.abs(cu) < 0.2) { // the cross
    const arm = Math.abs(cz) < 0.065 || Math.abs(cu) < 0.065;
    BG[i] = arm ? C(RED, 7 + night * 7) : bgAt(WHITE, 4 + night * 2); return set(i, ' ', 0);
  }
  if (fz > 0.3 && fz < 0.75) { // ribbon windows, mullions every few metres
    if (fract(u * 5) < 0.06) return set(i, '|', C(WHITE, L * 0.8));
    if (hash(Math.floor(u * 5), fl, sk) > litT - 0.35) { BG[i] = C(CYAN, 1 + night * 2.5); return set(i, '-', C(WHITE, Math.max(L * 0.8, glowL))); } // wards lit all night
    return set(i, ' ', 0);
  }
  BG[i] = bgAt(WHITE, day * 4 + 1 + night * 1.5);
  return set(i, fz < 0.08 ? '_' : ' ', C(GRAY, L * 0.6));
}

// wc = world coordinate along the wall; lu = position across the face from the block's middle, left-to-right on screen
const TICKER = ADS.join('   *   ') + '   *   ';
function landmarkFacade(i, u, uStep, z, h, d, side, sty, fog, wc, mx, my) {
  if (composedLandmarkFacade(i,z,h,side,sty,fog,wc,mx,my)) return;
  const L = fog * amb * (side ? 10 : 15);
  if (sty === 5) { // tower wrapped in giant video screens, with a scrolling news ticker
    if (z < 0.5 || z > h - 0.3) { BG[i] = C(GRAY, 1.4 + L * .3 - (fract(z * 6) < .1 ? .6 : 0)); return set(i, ' ', 0); } // the plinth and the crown, in steel panels
    if (z > 1.1 && z < 1.5) { // ticker, scrolling left
      BG[i] = C(GRAY, 1);
      return set(i, tickerGlyph(TICKER + liveTicker(), (u + T * 1.2) / 0.3, z, 1.3, 0.3, 0.32, uStep, d), C(YEL, 15)); // (the news, and the market)
    }
    const k = (Math.floor(T / 7) + (side ? 1 : 0)) & 3, v = noise(u * 0.5 + T * 0.4, z * 0.7 - T * 0.25, 111 + k);
    BG[i] = v > 0.7 ? C(WHITE, 14) : C(NEON[(k + (v * 3 | 0)) & 3], 3 + v * 9); // screens glow regardless of daylight, their highlights white
    return set(i, ' ', 0);
  }
  // 6: construction: a steel skeleton with open floors, the unlit interior in shadow behind the frame
  BG[i] = bgAt(GRAY, (0.6 + day * 1.4) * fog);
  const fl = fract(z * 3), fu = fract(u * 2);
  set(i, ' ', 0);
  if (fl < 0.1) { BG[i] = C(ORANGE, 1.6 + L * .32 + (fl > .07 ? .6 : 0)); return; } // the floor beams, primed steel, lit along their tops
  if (fu < 0.08) { BG[i] = C(ORANGE, 1.4 + L * .3 + (fu < .04 ? .4 : -.2)); return; } // the columns, lit on one side
  if (Math.abs(fract(u * 2 + z * 3) - 0.5) < 0.05 && (Math.floor(z * 3) & 1)) { BG[i] = C(ORANGE, 1.2 + L * .22); return; } // a cross brace
  BG[i] = fl < 0.16 ? C(GRAY, 1 + L * .1) : fract(u * 2 + 0.5) < 0.05 ? C(ORANGE, .9 + L * .12) : bgAt(GRAY, (0.6 + day * 1.4) * fog); // the slab soffit and the next row of columns, deeper in
}

// the top of a building, seen from above (you're on a roof): gravel with a parapet where the roof ends
function roofTop(i, wx, wy, h, d) {
  const spill = courierNeonSpill(wx, wy); // (the night route's signs, glowing on the roofs round them)
  const L = Math.max(Math.max(0, 1 - d / vis) * amb * 10, spill ? spill[0] * 11 : 0), mx = Math.floor(wx), my = Math.floor(wy), lx = wx - mx, ly = wy - my;
  if (STY[idx(mx, my)] === 26) return stadiumRoof(i, wx, wy, h, d, L); // (the Yards ground: its stand roofs, the pitch inside: stadium.js)
  if (STY[idx(mx,my)] === 19) { // simple flat mesh pavilion: widely spaced structural rails, quiet netting
    const gh = GLASSHOUSES[1], u = rel(wx - GARDEN.x0 - gh.gx0), v = rel(wy - GARDEN.y0 - gh.gy0);
    const rail = fract(u * 2) < .035 || fract(v * 2) < .035;
    BG[i] = C(GREEN,1 + day * 1.5);
    set(i,rail ? '+' : ' ',C(rail ? GRAY : GREEN,L * .7)); paintSettledSnow(i,wx,wy,L,.6,0,h); return;
  }
  const edge = lx < 0.05 && map[idx(mx - 1, my)] !== h || lx > 0.95 && map[idx(mx + 1, my)] !== h ||
               ly < 0.05 && map[idx(mx, my - 1)] !== h || ly > 0.95 && map[idx(mx, my + 1)] !== h;
  const fp = d / projY, fine = clamp(1 - fp / .02, 0, 1), lit = 1.2 + day * 2.2 + L * .08;
  BG[i] = bgAt(GRAY, day * 2.5);
  // the parapet: a coping stone along the top, lit, its inner face in shadow toward the roof
  const inset = Math.min(lx < .5 && map[idx(mx - 1, my)] !== h ? lx : 1, lx >= .5 && map[idx(mx + 1, my)] !== h ? 1 - lx : 1, ly < .5 && map[idx(mx, my - 1)] !== h ? ly : 1, ly >= .5 && map[idx(mx, my + 1)] !== h ? 1 - ly : 1);
  if (edge) { BG[i] = C(STONE, lit * (inset < .02 ? 1.25 : .8)); set(i, ' ', 0); paintSettledSnow(i, wx, wy, L, 0.35,0,h); return; }
  const sh = SHOP[idx(mx, my)];
  if (sh && sh.pad && STY[idx(mx, my)] === 13) { // the hospital's helipad: a yellow ring round a big H
    const ex = wx - sh.pad[0], ey = wy - sh.pad[1], rr = Math.hypot(ex, ey);
    if (Math.abs(rr - 1.05) < 0.07) { BG[i] = C(YEL, Math.max(3 + L * .2, night * 6)); set(i, ' ', 0); paintSettledSnow(i, wx, wy, L, 0.55,0,h); return; }
    const H = Math.abs(ey) < 0.55 && (Math.abs(Math.abs(ex) - 0.38) < 0.08 || Math.abs(ex) < 0.38 && Math.abs(ey) < 0.07);
    if (rr < 1.12) { BG[i] = H ? C(WHITE, 5 + L * .2) : C(GREEN, 1 + day * 1.5); set(i, ' ', 0); paintSettledSnow(i, wx, wy, L, 0.55,0,h); return; }
  }
  if (STY[idx(mx, my)] === 6) { // a frame's top deck: ribbed steel decking, rebar laid out for the next pour
    const bar = Math.max(coveGroove(wx, .2, .012, fp), coveGroove(wy, .2, .012, fp));
    BG[i] = bar > .5 ? C(BRICK, lit * .9) : C(GRAY, lit * (1 - coveGroove(wy, 1 / 14, .015, fp) * .25)); set(i, ' ', 0); // ribbed decking, the rebar laid out
  } else if (STY[idx(mx, my)] === 24) { BG[i] = C(hash(mx, my, 884) > 0.45 ? GREEN : BRICK, lit * (1 + (hash(Math.floor(wx * 60), Math.floor(wy * 60), 883) - .5) * .4 * fine)); set(i, ' ', 0); } // a mansard's slates or a green roof
  else { // each building its own roof: gravel, a tar membrane with welded seams, pavers, or now and then a green roof
    const kind = hash(mx >> 1, my >> 1, 885), grain = (hash(Math.floor(wx * 160), Math.floor(wy * 160), 61) - .5) * fine;
    if (kind < .45) BG[i] = C(GRAY, lit * (1.05 + grain * .35)); // gravel
    else if (kind < .75) BG[i] = C(GRAY, lit * (.7 - coveGroove(wx + (kind > .6 ? wy : 0) * 0, .1, .004, fp) * .2) + grain * .15); // tar membrane, its seams
    else if (kind < .93) BG[i] = C(STONE, lit * (.95 - Math.max(coveGroove(wx, .06, .004, fp), coveGroove(wy, .06, .004, fp)) * .3 + (hash(Math.floor(wx / .06), Math.floor(wy / .06), 886) - .5) * .2 * fine)); // pavers
    else BG[i] = C(GREEN, lit * (.9 + grain * .5)); // a green roof
    set(i, ' ', 0);
  }
  if (spill) BG[i] = C(spill[1], 1 + spill[0] * 2);
  paintSettledSnow(i, wx, wy, L,1,0,h);
}

function snowRoadWear(e) {
  const lane = Math.exp(-Math.pow((e - 0.65) / 0.34, 4)) + Math.exp(-Math.pow((e - 1.35) / 0.34, 4));
  const distance = Math.min(Math.abs(e - 0.5), Math.abs(e - 0.8), Math.abs(e - 1.2), Math.abs(e - 1.5));
  const track = Math.exp(-Math.pow(distance / 0.06, 2));
  return Math.min(0.85, lane * 0.35 + track * 0.5);
}

function paintSettledSnow(i, wx, wy, L, exposure = 1, wear = 0, surfaceZ = 0) {
  if (snowCover <= 0 || !snowExposed(wx,wy,surfaceZ)) return;
  const amount = settledSnow(wx, wy, wear) * exposure;
  if (amount < 0.02) return;
  const had = BG[i] !== NONE && BG[i] !== BG_UNSET; // (a background under it: not when the surface painted none)
  const grain = snowNoise(wx, wy, 3), old = had ? BG[i] & 15 : 0;
  const fleck = hash(Math.floor(wx * 32), Math.floor(wy * 32), 44);
  const lampLight = lampsOn > 0 ? lampsOn * glow(wx, wy) * 4 : 0;
  const light = (2.4 + day * 6.5 + lampLight) * (0.85 + grain * 0.25);
  let base = WHITE;
  if (amount < 0.15 && had) base = BG[i] >> 4;
  else if (amount < 0.55) base = GRAY;
  BG[i] = C(base, old + (light - old) * amount + fleck); // world-anchored dither softens palette banding
  if (FL[i] === 2) FL[i] = 1; // settled snow is matte, even when it covers a puddle
  LAMPL[i] = 0;
  if (amount < 0.4) { COL[i] = C(GRAY, L * (1 - amount * 0.6)); return; }
  let ch = ' ', col = C(GRAY, L * 0.65);
  if (amount < 0.7 && fleck > 0.5) ch = '.';
  else if (grain < 0.25 && fleck > 0.65) ch = ',';
  else if (fleck > 0.985) { ch = '.'; col = C(WHITE, light + 3); }
  set(i, ch, col);
}

// ---- park and garden ground (pass 18), shared by the park blocks and the Botanical Gardens (gardens.js). Each
// returns [base, level] for the cell's background; fineP (parkFine) fades the up-close detail out with distance
const parkFine = d => clamp(1 - homeBalconyPavingFootprint(d, eye) / .015, 0, 1);
const grassSeason = () => { const sn = seasonIdx(); return sn === 0 ? .04 : sn === 3 ? -.06 : 0; };
// grass: mown in long stripes, a slow lift and fall across the lawn, blades only up close (with the Texture distance
// up, further off too, and enough to show whatever the season: at .06 most of them round to the same shade)
function lawnSurface(wx, wy, fineP, LP, lift = 0) {
  const col = seasonIdx() === 2 && noise(wx * .6, wy * .6, 939) > .55 ? YEL : GREEN;
  const stripe = Math.floor(wy / .35) & 1 ? .07 : -.05, swell = (noise(wx * .5, wy * .5, 941) - .5) * .2, blade = texReach() > 1 ? (groundGrain(wx, wy, 120, 40, 942) - .5) * .12 * groundFine(wx, wy) : fineP > .2 ? (hash(Math.floor(wx * 120), Math.floor(wy * 40), 942) - .5) * .06 * fineP : 0;
  return [col, LP * (.44 + lift + grassSeason() + stripe + swell + blade)];
}
// a path: compacted gravel, worn darker down its middle, the grass giving way at its edges (e: 0 middle, 1 edge)
function gravelSurface(wx, wy, e, fineP, LP) {
  const far = texReach() > 1, stone = far ? groundGrain(wx, wy, 70, 70, 940) : hash(Math.floor(wx * 70), Math.floor(wy * 70), 940);
  return e > .85 ? [GREEN, LP * (.36 + grassSeason())] : [STONE, LP * (.34 - (1 - e) * .05 + (stone - .5) * (far ? .1 * groundFine(wx, wy) : .05 * fineP))];
}
// reeds: tall blades lit and shaded, the odd cattail's brown head
function reedSurface(wx, wy, fineP, LP) {
  const far = texReach() > 1, h = far ? groundGrain(wx, wy, 26, 26, 935) : hash(Math.floor(wx * 26), Math.floor(wy * 26), 935);
  if (far) fineP = groundFine(wx, wy);
  return h > .88 && fineP > .2 ? [BRICK, LP * .4] : [GREEN, LP * (.42 + grassSeason() + (h > .5 ? .06 : -.05) * fineP)];
}
// a park pond, sd in from its edge (below 0): shallow and green-brown at the margin, deepening to a dark middle, slow
// ripples with the sky in them (reflect()), raindrops ringing it in the wet; lily pads in patches near the edge, round,
// the odd one flowering. Frozen in winter
function pondCell(i, r, x, wx, wy, sd, L, freeze = true) {
  if (freeze && seasonIdx() === 3) { // pale ice, cracks, snow drifted on it
    const cr = Math.abs(noise(wx * 2, wy * 2, 95) - 0.5) < 0.03;
    BG[i] = C(cr ? WHITE : CYAN, cr ? 3 + day * 4 : 1.4 + day * 3.5 + (noise(wx * 1.5, wy * 1.5, 96) - .5) * .8); return set(i, ' ', 0); // the cracks white in the ice
  }
  const depth = clamp(-sd / 0.55, 0, 1), lamp = lampsOn * glow(wx, wy) * 2;
  if (sd > -0.45 && sd < -0.03 && noise(wx * 1.6, wy * 1.6, 932) > 0.52) { // a patch of lily pads
    const gx = Math.floor(wx / 0.13), gy = Math.floor(wy / 0.13), h = hash(gx, gy, 931);
    if (h > 0.3) {
      const cx = (gx + 0.25 + 0.5 * hash(gx, gy, 936)) * 0.13, cy = (gy + 0.25 + 0.5 * hash(gx, gy, 937)) * 0.13, d = Math.hypot(wx - cx, wy - cy), rad = 0.035 + 0.02 * h;
      if (d < rad && Math.atan2(wy - cy, wx - cx) + Math.PI > 0.5) { // (the notch cut out of each pad)
        const flower = h > 0.88 && d < 0.014;
        BG[i] = flower ? C(h > 0.94 ? WHITE : MAG, Math.max(5, 3 + day * 4)) : C(GREEN, (1.1 + day * 2 + lamp * 0.5) * (d > rad * .7 ? .85 : 1.08)); FL[i] = 0; // a pad, its rim darker; a flower on the odd one
        return set(i, ' ', 0);
      }
    }
  }
  const n = noise(wx * 3 + T * 0.18, wy * 3 - T * 0.11, 92), drop = rain > 0.15 && hash(Math.floor(wx * 14), Math.floor(wy * 14), Math.floor(T * 3)) > 1 - rain * 0.06;
  // (in bands, not a smooth ramp, and the ripples one colour: on the canvas path every change of colour along a row is
  // another draw call, and a pond full of them is what made looking at one slow)
  const shallow = depth < 0.07, deep = depth > 0.55;
  BG[i] = shallow ? C(GREEN, 1 + day * 1.4 + lamp) : C(BLUE, (deep ? 0.8 + day * 2 : 1 + day * 2.6) + lamp);
  FL[i] = 4; // (still water: reflect() mirrors what's round it, in one tint)
  if (drop) BG[i] = C(WHITE, 4 + day * 5); // a raindrop's ring
  else if (!shallow && n > 0.6) BG[i] = C(BG[i] >> 4, (BG[i] & 15) + (n > .68 ? 1.2 : .6)); // a ripple catching the light
  return set(i, ' ', 0);
}
function floorCell(i, r, x, rx, ry) {
  const water=floorBaseCell(i, r, x, rx, ry);
  if (!water && FL[i] < 3 && slickWeather()) slickFloor(i, px + rx * ZB[i], py + ry * ZB[i], ZB[i]); // (oil, black ice: damage-fx.js)
  if (snowCover <= 0 || water || FL[i] >= 3) return; // open water remains open water
  const d = ZB[i], wx = px + rx * d, wy = py + ry * d, road = ROAD[idx(Math.floor(wx), Math.floor(wy))];
  if (road === 2 && subwayHole(wx, wy, Math.floor(wx / 8), Math.floor(wy / 8)) >= 0) return;
  const mh = (road === 1 || road === 2) && manholeAt(wx, wy); // (warm from the pipes under it: snow melts off a manhole cover)
  if (mh && Math.hypot(rel(wx - mh[0]), rel(wy - mh[1])) <= 0.031) return;
  const lx = mod(wx, 8), ly = mod(wy, 8);
  let wear = 0;
  if (road === 1) wear = snowRoadWear(lx);
  else if (road === 2) wear = snowRoadWear(ly);
  else if (road === 3) wear = Math.max(snowRoadWear(lx), snowRoadWear(ly));
  if (snowMarks.length && d < 6) wear = Math.max(wear, snowMarkAt(wx, wy, homeBalconyPavingFootprint(d, eye)) * 0.75); // prints and tyre tracks (ground-marks.js)
  paintSettledSnow(i, wx, wy, Math.max(0, 1 - d / vis * 1.5) * 6 * (0.6 + amb), 1, wear);
  if(iceTracks.length&&oceanIceAt(wx,wy))paintSnowIceTracks(i,wx,wy,d);
}

// how far down a subway entrance's stairs (wx, wy) is (0 at the top step, 1 at the bottom), or -1 if it isn't in one
function subwayHole(wx, wy, bx, by) {
  const s = STATION_AT.get(bi(bx, by));
  if (!s) return -1;
  const u = rel(wx - s.x), v = rel(wy - s.y);
  return Math.abs(u) < SUBWAY_HOLE[0] && Math.abs(v) < SUBWAY_HOLE[1] ? (u + SUBWAY_HOLE[0]) / (2 * SUBWAY_HOLE[0]) : -1;
}
let stHole = -1;
// Open water, as the sea reads from the shore: many thin swell bands crowding together towards the horizon, from two
// crossing swells (~6 m and ~4.5 m) and a little chop, each fading out once a row of the screen is wider than a third
// of its wavelength, so the far water goes calm instead of striping; the surface lightening towards the horizon, where
// it mirrors more sky; faint broken marks of a lighter blue along the near crests; and a glitter path on the swells
// under the sun by day or the moon by night, long and broad when it's low
function seaCell(i, r, x, rx, ry, wx, wy, d, f) {
  const fp = d / projY, keep = w => clamp(1 - fp / (w * .33), 0, 1);
  const s1 = Math.sin(wx * 9.5 + wy * 4.2 - T * 1.6), s2 = Math.sin(wy * 12.5 - wx * 5.5 - T * 1.3 + 1.3), chop = noise(wx * 22 + T * .7, wy * 22 - T * .5, 97) * 2 - 1;
  const k1 = keep(.6), k2 = keep(.46), h = s1 * k1 * .55 + s2 * k2 * .35 + chop * keep(.25) * .25;
  const far = smooth(clamp(d / (vis * .55), 0, 1)), night = 1 - day;
  const level = day * (3.3 + far * 2.4) + night * (1.8 + far * .9) + h * (.4 + day * .5); // (at night dark, but a trough never goes all the way to black)
  BG[i] = C(BLUE, Math.max(0, level));
  const crest = s1 * k1 > .86 && chop > .2 && k1 > .3; // (broken: only where the chop lifts the crest)
  if(crest)BG[i]=C(day>.3?CYAN:BLUE,level+1+day);
  set(i,' ',0);
  const sunEl = Math.sin((tod - 6) / 12 * Math.PI), up = Math.abs(sunEl), body = sunEl > 0 ? sunAz() : sunAz() + Math.PI;
  const align = Math.cos(Math.atan2(ry, rx) - body), width = .992 - (1 - up) * .03; // (a low sun or moon lays a wider path)
  if (up > .03 && align > width && h > 0) {
    const glint = noise(wx * 14 + T * 1.7, wy * 14 - T * .9, 98) * (align - width) / (1 - width);
    if (glint > .22) { // mostly the water brightening, a fleck of light now and then
      const moon = sunEl <= 0;
      BG[i] = C(moon ? BLUE : CYAN, moon ? 2 + glint * 6 : 5 + glint * 8);
      if(glint>.55)BG[i]=C(moon?WHITE:YEL,moon?4+glint*5:7+glint*5);
      set(i,' ',0);
    }
  }
}
// rotor wash over a sea cell seaCell already shaded (WASH_HIT from rotorWashAt): the disc under the rotor beaten flat
// and dull with streaks blown out from the middle, bright ripple crests, white spray. Rough water mirrors nothing,
// so no reflection across it.
function washCell(i, r, x, wx, wy) {
  const { flat, ring, trough, spray, calm } = WASH_HIT, lvl = day * 3.3 + (1 - day) * 1.8;
  if (BAYER[(r & 3) * 4 + (x & 3)] < calm * 1.1) BG[i] = C(BLUE, Math.max(0.5, lvl - trough * (1 + day))); // (the sea's own chop pushed down: dithered out to the rim)
  else if (ring < 0.1 && spray < 0.1) return;
  if (flat > 0.05) {
    const streak = noise(wx * 40 + T * 3, wy * 40 - T * 3, 143) * flat;
    BG[i] = C(BLUE, Math.max(0.6, lvl * (1 - flat * 0.25) + streak * (0.6 + day)));
    if (streak > 0.5) BG[i] = C(day > 0.3 ? CYAN : BLUE, lvl + streak * 2);
  }
  if (ring > 0.1) BG[i] = C(ring > 0.35 && day > 0.3 ? CYAN : BLUE, lvl + 0.8 + ring * (2 + day * 3));
  if (spray > 0.1) BG[i] = C(WHITE, 2 + day * 4 + spray * 3);
  set(i, ' ', 0); if (calm > 0.3 || ring > 0.1 || spray > 0.1) FL[i] = 0;
}
// Shared ordered light falloff: retain material variation as the source tint
// becomes sparser towards a pool's edge.
function lightPoolColour(base,level,intensity,row,column,tint=WARM){
  const threshold=BAYER[(row&3)*4+(column&3)],lit=threshold<intensity*1.15-.08;
  return C(lit?tint:base,Math.min(15,level*(lit?.8:1)+intensity*(lit?6:3.5)));
}
function floorBaseCell(i, r, x, rx, ry) {
  const d = eye * projY / (r - hor + 0.5), f = Math.max(0, 1 - d / vis * 1.5);
  ZB[i] = d; FL[i] = 1;
  const wx = px + rx * d, wy = py + ry * d, lx = mod(wx, 8), ly = mod(wy, 8), mx = Math.floor(wx), my = Math.floor(wy);
  const bx = Math.floor(wx / 8), by = Math.floor(wy / 8), shade = underEl(wy,wx);
  const bridge=worldReady&&(roadBridgeAt(wx,wy)||airportBridgeAt(wx,wy));
  const road = bridge ? 0 : ROAD[idx(mx,my)];
  // under the el the street is in the deck's shadow, striped with light between the ties
  const L = f * 6 * (0.6 + amb) * (1 - wet * 0.25) * (shade ? (fract(wx * 2) < 0.35 ? 0.35 : 0.6) : 1);
  if(oceanFrozen()&&seaAt(wx,wy)&&(!onPier(wx,wy)||bridge)){iceOceanCell(i,wx,wy,d,f);return false;}
  if(bridge&&seaAt(wx,wy)){seaCell(i,r,x,rx,ry,wx,wy,d,f);FL[i]=3;return true;}
  let ch = (r + x) & 1 ? '.' : ' ', base = GRAY, k = 1, soft = false, islandTexture=null, surf = null; // surf: [base, level] for a built surface (road-surface.js)
  if (!road) { // not a street: parks, plazas, the waterfront, the sea...
    const kind = blockKind(bx, by);
    if (GAS_CELL[idx(mx, my)] === 1) return gasFloor(i, r, x, wx, wy, f, L, d); // a gas station's forecourt (gas-render.js)
    if (kind === 'gardens' && inGardens(wx, wy)) {
      const gf = gardenFloor(i, r, x, wx, wy, L, d);
      if (gf === true) return;
      surf = gf; soft = true;
    } else if (!worldReady&&onCauseway(wx, wy)) { // legacy flat causeway; built bridges own their road surface
      soft = true; surf = causewayFloor(wx, wy, L, d);
    } else if (onAirport(wx, wy)) { // the airport: runway, taxiway, apron, grass (airport-render.js)
      const af = airportFloor(i, r, x, wx, wy, L, d);
      if (!af) return; // (a light, painted already)
      soft = true; surf = af;
    } else if (onFootbridge(wx, wy)) { // the footbridge: boards across it, lamplight pooling under each lamp after dark
      soft = true; base = BRICK; k = 1.3;
      const e = Math.abs(rel(wx - FOOTBRIDGE.x)) / FOOTBRIDGE.hw, fpF = homeBalconyPavingFootprint(d, eye), LF = L * roadDark();
      const pool = lampsOn * Math.max(0, 1 - Math.abs(fract((worldCoord(wy) - FOOTBRIDGE.y0 - 1.5) / FB_LAMP + 0.5) - 0.5) * FB_LAMP / 0.5);
      // boards across it, each its own tone, a dark gap between; the edge boards under the rails; lamplight pooling on them
      const gap = coveGroove(wy * 40, 1, .12, fpF * 40), board = hash(Math.floor(wy * 40), 7, 36) - .5;
      surf = pool > 0 ? [WARM, Math.max(LF * .45, pool * 6) - gap * 1.5] : [BRICK, LF * (e > .88 ? .4 : .55 + board * .22 * clamp(1 - fpF / .03, 0, 1) - gap * .3)];
    } else if (onIsland(wx, wy)) { // the island: rocks round the shore, a gravel path out to the lighthouse, rough grass
      soft = true;
      islandTexture=islandSurface(wx,wy);base=islandTexture.base;ch=islandTexture.ch;k=islandTexture.tone;
    } else if (onPier(wx, wy)) { // planks running out to sea
      soft = true; base = BRICK; k = 1.3;
      { const fpP = homeBalconyPavingFootprint(d, eye), LP = L * roadDark(), gap = coveGroove(wy * 6, 1, .12, fpP * 6), board = hash(mx, Math.floor(wy * 6), 33) - .5; // boards across it, each its own age, the gaps filtered
        surf = [BRICK, LP * (.5 + board * .2 * clamp(1 - fpP / .03, 0, 1) - gap * .3)]; }
    } else if (seaAt(wx, wy)) { // open water: drifting waves; reflect() mirrors the skyline into it
      const shore=seaShoreBand(wx,wy);
      if(shore?.beach) {
        const surface=islandShoreSurface(wx,wy,shore.edge,true);
        // The whole intertidal surface changes ownership. Backwash exposes
        // wet sand outside the resting coastline instead of drawing a stripe
        // over water that never retreats.
        if(!surface.water||surface.foam||surface.film) { // (sand, foam and the thin wash: the sea's own shading starts where it's deep enough)
          BG[i]=C(surface.background,(day*(surface.foam?11+surface.tone:3*surface.tone+(surface.lift||0)*.4)+(1-day)*(surface.night||0))*f);
          set(i,surface.ch,C(surface.base,Math.max(surface.foam?8:0,L*surface.tone)));FL[i]=surface.foam?0:1;return surface.water;
        }
      }
      seaCell(i, r, x, rx, ry, wx, wy, d, f); FL[i] = 3;
      const foam=shore?shoreWaveFoam(wx,wy,shore.edge,shore.limit):0;
      if(foam>.15) { // the breaker rolling in (and at rocks and walls, the surge): white, moonlit by night
        set(i,' ',0);
        BG[i]=C(foam>.55?WHITE:CYAN,day*(7+foam*6)+(1-day)*(3+foam*4));
        FL[i]=0; // breaking foam stays visible over the skyline reflection
      }
      if (wakes.length && wakeAt(wx, wy, Math.max(d * d / (eye * projY), d / projX)) > 0.08) { // a boat's wake: foam on the arms, broken up; churned water behind her
        const froth = noise(wx * 7, wy * 7 + T * 0.8, 95), k = WAKE_HIT.k * (WAKE_HIT.arm ? 0.6 + 0.4 * froth : froth); // (churn: broken white water)
        if(k>.18){BG[i]=C(k>.5?WHITE:CYAN,(2+day*3)+k*(3+day*4));set(i,' ',0);FL[i]=0;}
      }
      if (washers.length && rotorWashAt(wx, wy, Math.max(d * d / (eye * projY), d / projX)) > 0.05) washCell(i, r, x, wx, wy); // a helicopter low overhead
      const lb = beamOnWater(wx, wy); // the lighthouse beam sweeping over it
      if(lb>.05){BG[i]=C(WARM,1+lb*7);set(i,' ',0);FL[i]=0;}
      return true;
    } else if (wildIslandAt(wx,wy)) {
      islandTexture=islandSurface(wx,wy);soft=true;base=islandTexture.base;ch=islandTexture.ch;k=islandTexture.tone;
    } else if (worldReady&&naturalCoastAt(wx,wy)) {
      const coast=coastalGround(wx,wy);soft=true;
      islandTexture=islandShoreSurface(wx,wy,coast.depth,coast.beach);
      base=islandTexture.base;ch=islandTexture.ch;k=islandTexture.tone;
    } else if (kind === 'waterfront') {
      soft = true;
      const south = (by & (NB - 1)) === SHORE_S;
      const coast = worldReady ? coastalGround(wx,wy) : null;
      const toWater = coast ? coast.depth : south ? shoreS(wx) - worldCoord(wy) : worldCoord(wy) - shoreN(wx);
      const beach = coast ? coast.beach : hash(bx & (NB - 1), south ? 1 : 2, 47) < 0.35;
      const fpG = homeBalconyPavingFootprint(d, eye), fineG = clamp(1 - fpG / .02, 0, 1), LG = L * roadDark();
      if (toWater < 0.2 && !beach) surf = [STONE, LG * (toWater < .03 ? .7 : .55) - coveGroove(wx + wy, .12, .006, fpG) * LG * .1]; // the sea wall's coping, its blocks
      else if (beach && toWater < 1.6) { // sand, and surf where it meets the water
        const wave = toWater < 0.25; ch = wave ? '~' : ' '; base = wave ? WHITE : YEL; k = wave ? 1.2 : 0.8;
        if (!wave) surf = [YEL, LG * (.42 + (hash(Math.floor(wx * 80), Math.floor(wy * 80), 47) - .5) * .12 * fineG + Math.sin(wx * 9 + wy * 4) * .03 * fineG)]; // dry sand, rippled
      } else { // the promenade: big flagstones, each its own tone, joints filtered
        const j = pavingJoints(wx, wy, wx, wy, 1 / 1.5, .012, fpG);
        surf = [WARM, LG * (.36 + (hash(Math.floor(wx * 1.5), Math.floor(wy * 1.5), 48) - .5) * .06 - j * .1)];
      }
    } else if (kind === 'construction') { // churned-up dirt with tyre ruts
      soft = true; const fpG = homeBalconyPavingFootprint(d, eye), LG = L * roadDark();
      const rut = coveGroove(lx * 3 + ly * 0.4, 1, .12, fpG * 3), clod = (noise(wx * 14, wy * 14, 97) - .5) * clamp(1 - fpG / .02, 0, 1);
      surf = [BRICK, LG * (.34 - rut * .1 + clod * .08)];
    } else if (kind === 'yard') { // cracked concrete, oil stains, painted bay lines
      const fpG = homeBalconyPavingFootprint(d, eye), LG = L * roadDark(), line = coveGroove(lx, 1 / 1.5, .03, fpG);
      const stain = noise(wx * 3, wy * 3, 98) > .7 ? .1 : 0, crack = clamp(1 - fpG / .01, 0, 1) * (Math.abs(noise(wx * 6, wy * 6, 99) - .5) < .015 ? .08 : 0);
      surf = line > .5 ? [YEL, LG * .45] : [GRAY, LG * (.36 - stain - crack)];
    } else if (kind === 'park' && (inSkatepark(wx, wy) || typeof inSkateSpotPatch === 'function' && inSkateSpotPatch(wx,wy))) { // the skatepark's concrete (skatepark-render.js)
      soft = true; const [, sb, sk] = skateparkFloor(wx, wy, r, x, d); surf = [sb, L * roadDark() * sk * .19]; // (a built surface: its joints, cure and wear in the colour, as the pavement's)
    } else if (kind === 'park') {
      soft = true;
      const pbx = bx & (NB - 1), pby = by & (NB - 1);
      const sd = pondSD(lx, ly, pbx, pby); // (how far out of the pond: below 0, how far in)
      if (sd < 0) return pondCell(i, r, x, wx, wy, sd, L);
      const fineP = parkFine(d), LP = L * roadDark();
      if (sd < 0.025) surf = [BRICK, LP * (.26 + (hash(Math.floor(wx * 30), Math.floor(wy * 30), 934) - .5) * .06 * fineP)]; // a thin muddy edge
      else if (sd < 0.2 && noise(wx * 2.2, wy * 2.2, 933) > 0.52) surf = reedSurface(wx, wy, fineP, LP); // reeds in clumps
      else if (Math.abs(lx - 5) < 0.2 || Math.abs(ly - 5) < 0.2) surf = gravelSurface(wx, wy, Math.min(Math.abs(lx - 5), Math.abs(ly - 5)) / .2, fineP, LP);
      else surf = lawnSurface(wx, wy, fineP, LP);
    } else surf = plazaSurface(wx, wy, lx, ly, d, L); // paving
  } else if (road === 2 && (stHole = subwayHole(wx, wy, bx, by)) >= 0) { // a subway entrance's stairs, going down
    const deep = stHole;
    set(i, fract(deep * 8) < 0.3 ? '=' : ' ', C(deep > 0.5 ? YEL : GRAY, deep > 0.5 ? 8 + night * 5 : L * (1 - deep * 0.85) * 1.5)); // the station's light, coming up the stairs
    BG[i] = deep > 0.5 ? C(YEL, 2 + (deep - 0.5) * 6 + night * 3) : C(GRAY, 1 + (1 - deep) * 2);
    return;
  } else if (road === 3) { // intersection: crosswalks across the streets that come in, plain pavement where none does
    surf = roadSurface(wx, wy, road, lx, ly, bx, by, d, L);
  } else {
    const e = road === 1 ? lx : ly, along = road === 1 ? wy : wx, bridge = road === 1 && onBridge(bx, by);
    const mh = manholeCell(wx, wy, L); // a manhole cover
    if (mh) { set(i, mh[0], mh[1]); BG[i] = mh[2]; return; }
    const gr = streetGrateCell(wx, wy, L, d, road, bx, by); // a gully, tree or vent grate (street-drains.js)
    if (gr) { set(i, gr[0], gr[1]); BG[i] = gr[2]; return; }
    surf = civicApron(wx, wy, L, d) || roadSurface(wx, wy, road, lx, ly, bx, by, d, L); // (null on a bridge: its plates and railings below; a service's kept-clear bay: civic-fronts.js)
    if (surf) ;
    else if (bridge && (e < 0.06 || e > 1.94)) { ch = '|'; k = 1.6; } // railings
    else if (e < 0.3 || e > 1.7) { ch = bridge ? '=' : ','; k = 1.3; } // sidewalk (on a bridge, a walkway of plates)
    else if (Math.abs(e - 1) < 0.04 && fract(along * 2) < 0.5) { ch = '='; base = YEL; k = 1.5; }
  }
  let col = C(base, L * k);
  BG[i] = bgAt(base === GREEN || base === BLUE ? base : GRAY, day * 2.2 * f * (shade ? 0.4 : 1));
  if (surf) { ch = ' '; BG[i] = C(surf[0], clamp(surf[1], .6, 15)); } // a built surface: no dither, lit by itself (so it stays visible at night)
  if(islandTexture)BG[i]=C(islandTexture.background,(day*(2.6*islandTexture.tone+(islandTexture.lift||0))+(1-day)*(islandTexture.night||0))*f); // (the surf on the sand catches the moon, as on raised ground)
  if (!soft && wet > 0.05 && snowCover < 0.2 && noise(wx * 3, wy * 3, 41) < wet * 0.5) FL[i] = 2; // puddle, filled in by reflect()
  LAMPL[i] = 0;
  if (lampsOn > 0) {
    const gl = glow(wx, wy) * lampsOn;
    if (gl > 0) {
      col = C(WARM, Math.max(L * k, gl * 13)); LAMPL[i] = gl * 13;
      if (surf) { // a lamp's pool: light over the ground, not a disc painted on it. Its texture stays (the level is added to, not
        // replaced), the warm comes in through an ordered dither (thick under the lamp, thinning out to nothing at
        // its edge, so it falls off instead of ending in a ring), and where it dies away a few warm glints of '.' and ',' (those anchored to the ground)
        const th = BAYER[(r & 3) * 4 + (x & 3)]; // (ordered on the screen: an even fine pattern near and far)
        BG[i] = lightPoolColour(surf[0],surf[1],gl,r,x);
        if (gl > .06 && gl < .4 && th > .82 + gl * .3 && hash(Math.floor(wx * 34), Math.floor(wy * 34), 771) > .45) { ch = th > .92 ? ',' : '.'; col = C(WARM, 5 + gl * 12); }
      } else if (ch === ' ') ch = '.';
    }
  }
  {const fg=FIRES.length?fireGlow(wx,wy):0;if(fg>.01){BG[i]=campfireLightColour(BG[i],fg);col=campfireLightColour(col,fg);}}
  if (gunLit()) { const mf = muzzleGlow(wx, wy); if (mf > 0.02) { col = C(mf > 0.4 ? WHITE : YEL, Math.max(L * k, 5 + mf * 10)); BG[i] = C(ORANGE, 1 + mf * 6); if (ch === ' ') ch = '.'; } } // a shot's flash (gun-ui.js)
  if (carGlow.length) { const g = carGlowAt(wx, wy, FL[i] === 2), lies = g && g[2] && FL[i] === 2 && g[0] > .08; if (lies) FL[i] = 1; if (g) BG[i] = g[3] && !lies ? carGlowFaint(BG[i], g, r, x) : surf ? carGlowColour(surf[0], surf[1], g, r, x) : g[0] > .15 ? C(g[1], 1 + g[0] * 4) : BG[i]; } // a car's lamps on the road (vehicle-parts.js; in a puddle, the glow is its reflection)
  if (sirenGlow.length) { const g = sirenAt(wx, wy); if (g) { if (g[2] && FL[i] === 2) FL[i] = 1; BG[i] = carGlowColour(BG[i] >> 4, BG[i] & 15, g, r, x); } } // emergency lights, over whatever else lights it (vehicle-parts.js)
  set(i, ch, col);
  streetChalkCell(i,wx,wy,L);
  return islandTexture?.water===true;
}

// the lighthouse: its lamp turns once every BEAM_P seconds, two beams back to back, lit from dusk to dawn (and in fog)
const BEAM_P = 9, LH_H = 2.45, BEAM_LEN = 28;
const beamLit = () => clamp((night - 0.25) * 2.5 + fogAmt * 0.8 + storm * 0.5, 0, 1);
const beamAng = () => T / BEAM_P * Math.PI * 2;
const beamOff = ang => Math.abs(mod(ang - beamAng() + Math.PI / 2, Math.PI) - Math.PI / 2); // angle to the nearer beam
function beamOnWater(wx, wy) { // how brightly the beam lights the sea at (wx, wy), 0..1
  const lit = beamLit();
  if (!lit) return 0;
  const ex = rel(wx - LIGHTHOUSE.x), ey = rel(wy - LIGHTHOUSE.y), D = Math.hypot(ex, ey);
  if (D > BEAM_LEN || D < 1) return 0;
  return clamp(1 - beamOff(Math.atan2(ey, ex)) / 0.06, 0, 1) * (1 - D / BEAM_LEN) * lit;
}

// the el deck: its underside (girders and cross ties) seen from the street, and its top (two tracks, and the
// platforms at stations) seen from up there. ly = across the deck, 0..2*EL_HALF
function slabFace(i, wx, wy, below, d) {
  const L = Math.max(0, 1 - d / vis) * amb * 9, ly = worldCoord(wy) - EL_Y0, W = EL_HALF * 2, fp = homeBalconyPavingFootprint(d, eye);
  set(i, ' ', 0);
  if (below) { // girders along it, lit along their flanges; cross ties between them in shadow
    const g = Math.min(Math.abs(ly - W / 2), ly, W - ly);
    if (g < 0.07) { BG[i] = C(GRAY, .9 + L * .14 + (g > .05 ? .5 : 0)); return; }
    BG[i] = C(roadBands(wx, .5, .25, fp) > .5 ? BRICK : GRAY, roadBands(wx, .5, .25, fp) > .5 ? .9 + L * .08 : .7); return;
  }
  const Ld = L * roadDark();
  if (elStationAt(wx) && (ly < 0.17 || ly > W - 0.17)) { // platforms: concrete, a yellow tactile edge, a kerb at the back
    const edge = Math.abs(ly - 0.15) < 0.025 || Math.abs(ly - (W - 0.15)) < 0.025;
    BG[i] = ly < 0.03 || ly > W - 0.03 ? C(GRAY, Ld * .62) : edge ? C(YEL, Math.max(3, Ld * .6)) : C(GRAY, Ld * (.44 - Math.max(coveGroove(wx, .1, .004, fp), coveGroove(ly, .1, .004, fp)) * .15));
    return;
  }
  if (ly < 0.04 || ly > W - 0.04) { BG[i] = C(GRAY, Ld * .55); return; } // the edge
  for (const t of EL_TRACK) { const r = Math.abs(Math.abs(worldCoord(wy) - t) - 0.1); if (r < 0.025) { BG[i] = C(GRAY, Ld * (.5 + (r < .01 ? .25 : 0))); return; } } // the rails, their heads polished
  BG[i] = roadBands(wx, .25, .35, fp) > .5 ? C(BRICK, Ld * .36) : C(GRAY, Ld * .22); // sleepers on ballast
}
// the deck's side, seen from the street: a riveted steel girder, its lattice and rivets in light and shade
function slabEdge(i, u, z, d, side) {
  const L = Math.max(0, 1 - d / vis) * amb * (side ? 10 : 13), fp = d / projY;
  set(i, ' ', 0);
  if (z > EL_TOP - 0.025 || z < EL_BOT + 0.02) { BG[i] = C(GRAY, 1.2 + L * .22 + (z > EL_TOP - .012 ? .6 : 0)); return; } // the chords, the top lit
  const lat = roadLine(Math.abs(fract(u * 3 + (z - EL_BOT) * 12) - 0.5) / 3, .03, fp), rivet = roadLine(fract(u * 6) / 6, .02, fp) * .5;
  BG[i] = C(GRAY, .9 + L * .16 + lat * .7 + rivet * .4);
}
// sunrise and sunset: one ramp of the colours the sky goes through from the horizon up, looking toward the sun (gold,
// orange, red, a dusky pink, then blue going dark); looking away from it the sky starts further along (pink over blue)
const DUSK_RAMP = [C(YEL, 13), C(ORANGE, 13), C(ORANGE, 11), C(ORANGE, 9), C(RED, 8), C(RED, 6), C(MAG, 5), C(MAG, 4), C(BLUE, 4), C(BLUE, 3)]; // (and above that, the ordinary sky)
const sunAz = () => (tod - 6) / 12 * Math.PI; // (rising in +x, setting in -x: as sunMoon draws it)
// how much a direction faces the low sun: 1 straight at it, 0 straight away
const towardSun = az => (1 + Math.cos(az - sunAz())) / 2;
// the sky's colour at (up, az), or -1 for the ordinary sky above it: a point along the ramp, ordered-dithered (d)
// between neighbouring colours only. As the sun climbs or sinks (k falls) the band sinks into the horizon
function duskSky(up, az, d, k) {
  const to = towardSun(az), t = (Math.max(0, up) / (0.28 + 0.3 * to) * 7 + (1 - to) * 4.5) / Math.max(k, 0.01), n = Math.floor(t);
  const at = n + (d < t - n ? 1 : 0);
  return at < DUSK_RAMP.length ? DUSK_RAMP[at] : -1;
}
// Fixed world directions projected once per frame. Hashing screen pixels made
// stars reshuffle whenever the chase camera changed pitch or speed widened FOV.
const SKY_STARS=Array.from({length:768},(_,id)=>{
  const az=hash(id,74,1)*Math.PI*2,z=.03+hash(id,74,2)*.96,r=Math.sqrt(1-z*z);
  return {x:Math.cos(az)*r,y:Math.sin(az)*r,z,seed:hash(id,74,3)};
});
let skyStarIndex=new Int16Array(0);
function prepareSkyStars(){
  if(skyStarIndex.length!==cols*rows)skyStarIndex=new Int16Array(cols*rows);
  skyStarIndex.fill(-1);
  if(night<=.5||overcast>=.4)return;
  for(let id=0;id<SKY_STARS.length;id++){
    const star=SKY_STARS[id],d=dx*star.x+dy*star.y;if(d<=0)continue;
    const x=Math.floor(cols/2+(-dy*star.x+dx*star.y)*projX/d),y=Math.floor(hor-star.z*projY/d);
    if(x>=0&&x<cols&&y>=0&&y<rows)skyStarIndex[y*cols+x]=id;
  }
}
// The sky's own colour toward (rx, ry), up = tan(elevation), and the clouds over it. True where there's a cloud (no star
// shows through). A window looks out on the same one (viewSky, window-view.js)
function skyFill(i, r, x, rx, ry, up, az, thin = 1) {
  const dk = clamp((dusk - 0.1) / 0.6, 0, 1) * (1 - overcast), glow = dk > 0 ? duskSky(up, az, BAYER[(r & 3) * 4 + (x & 3)], dk * dk * (3 - 2 * dk)) : -1; // (the sunset rising out of the horizon over the hour, and sinking back)
  BG[i] = rain > 0.5 ? C(GRAY, 1 + day * 6) : fogAmt > 0.5 ? bgAt(GRAY, day * 4)
        : glow >= 0 ? glow
        : day > 0.15 ? bgAt(up < 0.08 ? CYAN : BLUE, day * (9 - Math.min(4, up * 8)), 0)
        : up < 0.05 ? C(ORANGE, 1) : up < 0.35 ? C(BLUE, 1) : C(BLUE, 0); // night: navy, city glow at the horizon
  // clouds: a flat layer CLOUD_H up, so they flatten into the horizon in perspective (and look the same from a roof).
  // Soft background fills, lit white by day, faintly grey by moonlight; thinning out with distance.
  // Far off they lose fine detail (which would only alias into speckle) and thin out just above the horizon.
  const cd = CLOUD_H / Math.max(up, 1e-4), fade = clamp(1.3 - cd / 1800, 0, 1) * thin;
  if (up > 0 && thin > 0) {
    const wx = rx * cd / 30 + cloudT * 0.02, wy = ry * cd / 30, fine = fade * fade;
    const n = noise(wx, wy, 31) * (1 - 0.3 * fine) + noise(wx * 2.6, wy * 2.6, 32) * 0.3 * fine, cover = 0.62 - overcast * 0.3;
    if (n > cover) {
      const k = (n - cover) / (1 - cover) * fade;
      if (k > 0.08) {
        const glow = dusk * (1 - overcast), to = towardSun(az); // low sun: lit from underneath, gold toward it, pink away
        BG[i] = glow > 0.35 ? (to > 0.55 ? C(k > 0.55 && to > 0.8 ? YEL : ORANGE, 4 + (k * 4 + to * 6) * glow) : C(to > 0.3 ? RED : MAG, 3 + (k * 3 + to * 4) * glow))
              : day > 0.3 ? C(WHITE, (6 + k * 8) * day) : C(GRAY, 1 + k * 2);
        return set(i, ' ', 0), true;
      }
    }
  }
  return false;
}
function skyCell(i, r, x, rx, ry) {
  ZB[i] = Infinity; FL[i] = 0;
  const up = (hor - r - 0.5) / projY, az = Math.atan2(ry, rx); // up = tan(elevation)
  if (arcadeSky(i, rx, ry, up)) return; // the Shotengai's roof overhead
  if (skyFill(i, r, x, rx, ry, up, az)) return;
  const starId=skyStarIndex[i];
  if(night>.5&&overcast<.4&&starId>=0){
    const s=SKY_STARS[starId].seed,tw=.6+.4*Math.sin(T*3+s*1e4);
    return set(i,s>.84?'*':s>.5?'+':'.',C([WHITE,WHITE,CYAN,YEL][s*1e5&3],(s>.5?13:7)*night*tw));
  }
  set(i, ' ', 0);
}

// filled disc with a soft halo, drawn only on open sky
function disc(az, el, body, halo, rad, craters) {
  if (el < -0.05 || el > 1.4 || overcast > 0.6) return;
  const ra = mod(az - a + Math.PI, 2 * Math.PI) - Math.PI;
  if (Math.abs(ra) > FOV) return;
  const c0 = cols / 2 + Math.tan(ra) * projX, r0 = hor - Math.tan(el) * projY, R = rad * 2.2;
  // Near a side-on sun tan(ra) can exceed integer precision: c++ would never
  // advance. Clip to the screen before iterating, including at sunset/sunrise.
  const left=Math.max(0,Math.floor(c0-R*2)),right=Math.min(cols-1,Math.ceil(c0+R*2));
  const top=Math.max(0,Math.floor(r0-R)),bottom=Math.min(rows-1,Math.ceil(r0+R));
  for (let r = top; r <= bottom; r++) for (let c = left; c <= right; c++) {
    const i = r * cols + c, q = Math.hypot((c - c0) * cw / FS, r - r0);
    if (ZB[i] !== Infinity || q > R) continue;
    if (q <= rad) { BG[i] = body; set(i, craters && hash(c - (c0 | 0), r - (r0 | 0), 8) > 0.75 ? 'o' : ' ', C(GRAY, 9)); }
    else if (BG[i] === NONE || (BG[i] & 15) < (halo & 15)) BG[i] = halo;
  }
}
// lightning: while a strike flickers the whole sky lights up (clouds most) and the bolt itself forks down to the
// horizon in its direction, in front of anything further off than the strike
function lightning() {
  const fl = flash();
  if (fl < 0.03) return;
  for (let i = 0; i < rows * cols; i++) if (ZB[i] === Infinity) {
    const cloud = BG[i] !== NONE && (BG[i] >> 4 === WHITE || BG[i] >> 4 === GRAY) && (BG[i] & 15) > 1;
    BG[i] = C(cloud ? WHITE : GRAY, (cloud ? 5 : 2) + fl * (cloud ? 10 : 6));
  }
  const s = T - bolt.t, ra = mod(bolt.az - a + Math.PI, Math.PI * 2) - Math.PI;
  if (s > 0.22 || s > 0.07 && s < 0.13 || Math.abs(ra) > FOV * 0.7) return; // only while it's flickering, and in view
  const top = Math.max(0, Math.floor(hor - Math.min(3, 30 / bolt.d) * projY)), bot = Math.min(rows - 1, Math.ceil(hor + eye * projY / bolt.d));
  const fork = top + Math.floor((bot - top) * (0.3 + hash(bolt.seed, 2, 7) * 0.3));
  const branch = (c0, r0, r1, k) => {
    let c = c0;
    for (let r = r0; r <= r1; r++) {
      const step = Math.round((hash(r, bolt.seed + k, 5) - 0.5 + (k ? 0.35 * Math.sign(k) : 0)) * 2.4);
      c += step;
      const x = Math.round(c);
      if (x < 0 || x >= cols) return;
      const i = r * cols + x;
      if (ZB[i] < bolt.d) continue; // behind something nearer than the strike
      set(i, step > 0 ? '\\' : step < 0 ? '/' : '|', C(WHITE, 15)); BG[i] = C(CYAN, 5 + fl * 6); FOGS[i] = 0;
      if (r === fork && !k) branch(c, r + 1, Math.min(bot, r + (bot - top) * 0.35), hash(bolt.seed, 3, 7) < 0.5 ? -1 : 1);
    }
  };
  branch(cols / 2 + Math.tan(ra) * projX, top, bot, 0);
}
function sunMoon() { // sun rises in +x, sets in -x
  const sunEl = Math.sin((tod - 6) / 12 * Math.PI), az = (tod - 6) / 12 * Math.PI, low = sunEl < 0.2; // (low, it goes orange and swells)
  disc(az, Math.asin(sunEl), low ? C(sunEl < 0.08 ? ORANGE : YEL, 15) : C(YEL, 15), low ? C(ORANGE, 12) : C(YEL, 11), low ? 2.2 : 1.8, false);
  disc(az + Math.PI, Math.asin(-sunEl), C(WHITE, 13), C(BLUE, 2), 1.4, true);
}

// A puddle with nothing to mirror: the ground under it, darker and a little blue (WET, a blue-grey), as bright as
// the ground would be a couple of shades down. Under a streetlamp (lamp: its light there, 0-13) it shades into the
// lamp's warm pool rather than stopping at an edge: a little light brightens the wet, where the two are about even
// every other cell is warm, and where the lamp is strong it's all warm.
const WET_LUM = (() => { const [r, g, b] = BASES[WET]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; })();
function wetGround(g, lamp = 0, i = 0) {
  let lw;
  if (g === NONE) lw = 1 + day * 2;
  else { const [r, gg, b] = PALRGB[g], f = (0.2126 * r + 0.7152 * gg + 0.0722 * b) * 0.72 / WET_LUM; lw = Math.round((f - 0.1) / 0.9 * 15); } // (0.72: about two shades darker)
  if (!lamp) return C(WET, Math.min(14, lw));
  const warm = Math.max(3 + day * 3, lamp), t = lamp / (lamp + lw + 1);
  if (t > 0.62) return C(WARM, warm);
  if (t > 0.38 && ((i % cols) + (i / cols | 0)) & 1) return C(WARM, warm * 0.85);
  return C(WET, Math.min(14, lw + lamp * 0.35));
}
// puddles (FL 2) and open water (FL 3) mirror whatever is above them, about the base of the nearest wall in that column
const REFLECT_FADE=.3; // of the screen's height
function reflect() {
  for (let x = 0; x < cols; x++) {
    const b = BASE[x];
    for (let r = Math.max(b, hor + 1); r < rows; r++) {
      const i = r * cols + x, f = FL[i];
      if (f < 2) continue;
      const s = 2 * b - r - 1 + (f >= 3 ? Math.round(Math.sin(r * 1.7 + T * 3) * 0.6) : 0), j = s * cols + x; // water ripples
      const lamp = f === 2 ? LAMPL[i] : 0; // a puddle under a streetlamp holds its light as well as the reflection
      const source=s>=0&&s<rows&&FL[j]===0,depth=ZB[i];
      // what a puddle mirrors runs off the top of the picture as you look down at it or walk up to it: the reflection
      // fades out over the last of it, rather than stopping at a line
      const q=clamp((s+.5)/(rows*REFLECT_FADE),0,1),shown=q*q*(3-2*q);
      if(f===2){
        // Modern facades and figures use solid background cells. Reflect those
        // colours too; text-only reflections made fresh hose puddles look matte.
        const reflectsBackground=source&&BG[j]!==NONE&&ZBG[j]>=depth;
        const reflectsGlyph=source&&CH[j]&&CH[j]!==' '&&ZB[j]>=depth;
        const slope=Math.max(0,(r-hor+.5)/projY),grazing=1-slope/Math.sqrt(1+slope*slope);
        if(reflectsBackground){
          const wet_=wetGround(BG[i],lamp*.4+lamp*.6*(1-shown),i),strength=(.24+.32*grazing)*shown;
          BG[i]=strength>.02?hazeTint(wet_,BG[j],strength):wet_;
        }else BG[i]=wetGround(BG[i],lamp,i);
        if(depth<2.2&&(rain>.05||puddleRings.length)){ // rings spreading on it: the rain's, and from a foot or a wheel (ground-marks.js)
          const c=2*(x+.5)/cols-1,rip=puddleRipple(px+(dx-dy*tf*c)*depth,py+(dy+dx*tf*c)*depth,depth/projY);
          if(rip>.2)BG[i]=hazeTint(BG[i],C(WHITE,Math.min(15,5+day*5+lamp*.3)),.15+.3*rip); // (the sky caught faintly on the crest: see-through, the reflection still there under it)
        }
        if(reflectsGlyph&&shown>.12){
          const lv=(COL[j]&15)*.55*shown;CH[i]=CH[j];COL[i]=lamp*.8>lv?C(WARM,lamp*.8):C(COL[j]>>4,lv);
        }else set(i,' ',0);
      }else if(source&&CH[j]!==' '&&ZB[j]>=ZB[i]&&shown>.12){
        const lv=(COL[j]&15)*.55*shown;
        CH[i]=CH[j];COL[i]=f===4?C(CYAN,lv>4?6:3):C(COL[j]>>4,lv);
      }
    }
  }
}

const drops = Array.from({ length: 700 }, () => [Math.random(), Math.random(), 0.7 + Math.random() * 0.6]);
function rainFx(dt) {
  const under = isUmbrella(heldItem()); // the umbrella keeps most of it off
  const cabin=!freecam&&!chaseOn&&!bumperOn&&((me&&(mode==='drive'||mode==='taxi'))||(pilot&&mode==='air'));
  const roofed = quietPlaceCover(px,py,eye) || cabin || mode==='ferry'&&ferryRide&&ferryRide.u>-.98&&ferryRide.u<1.63&&Math.abs(ferryRide.v)<.46 || eye < ARCADE_Z && arcadeAt(px, py) || airportIndoors(px, py, eye) || mode === 'walk' && (shelterRoofAt(px, py, eye)||waterWeatherCoverAt(px,py,eye)); // covered ferry lounge, Shotengai, airport or a street shelter (kerb-fixtures.js)
  const n = roofed ? 0 : drops.length * rain * (under ? 0.3 : 1) | 0;
  for (let k = 0; k < n; k++) {
    const d = drops[k];
    if ((d[1] += d[2] * dt * 1.8) > 1) { d[1] -= 1; d[0] = Math.random(); }
    const i = (d[1] * rows | 0) * cols + (d[0] * cols | 0);
    set(i, k & 1 ? '|' : '!', C(k % 3 ? BLUE : WHITE, 5 + day * 5)); FOGS[i] = 0; // drops are right in front of you
  }
  // snow: flakes drifting down slowly, swaying, the near ones bigger
  const ns = roofed ? 0 : drops.length * snow * (under ? 0.5 : 1) | 0;
  for (let k = 0; k < ns; k++) {
    const d = drops[drops.length - 1 - k];
    if ((d[1] += d[2] * dt * 0.16) > 1) { d[1] -= 1; d[0] = Math.random(); }
    const x = mod(d[0] + Math.sin(T * 0.8 + k) * 0.012 + a * 0.15, 1), i = (d[1] * rows | 0) * cols + (x * cols | 0);
    set(i, d[2] > 1.15 ? '*' : '.', C(WHITE, 8 + day * 6)); FOGS[i] = 0;
  }
}

// tower crane measures (see drawCrane): the mast's half width, the jib's depth, the jib and counter-jib's reach
const MW = 0.12, PANEL = 0.24, JH = 0.18, JIB = 4.5, CJIB = 1.4;
// within half a cell of a line through the cell? `slope` = how far the line moves in u per unit of z
const onLine = (off, du, dz, slope) => Math.abs(off) < Math.max(du, dz * Math.abs(slope)) / 2;

const CITY = { cell: (x, y) => map[idx(x, y)], wall: facade, floor: floorCell, sky: skyCell, roof: roofTop, sprites: citySprites,
               deck: true, slabFace, slabEdge };
