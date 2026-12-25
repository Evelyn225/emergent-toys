const isWordChar = ch => ch !== undefined && /[A-WYZ0-9$%]/.test(ch); // capitals & digits; not X (lattice/crane art)
// billboard: rx_,ry_ = position relative to player; z = base height; w,h = world size
// solid: each character is a cell of colour (colFn's colour as the background), the way the animals and fish are drawn;
// too small to fill half a row or a column, it isn't drawn at all rather than as a speck bigger than itself
// LOD fades: rather than a model popping to its cheaper stand-in (or a detail popping out) at a set distance, the two
// hand over through a band either side of it, a cell at a time by a 4x4 ordered dither (screen.js BAYER), so the near
// one thins out as the far one fills in. While lodDither isn't 0 the draw functions below skip cells by it: > 0 keeps
// the cells under that fraction, < 0 keeps the rest (the other model, the exact complement).
let lodDither = 0;
const lodSkip = (c, r) => { const b = BAYER[(r & 3) * 4 + (c & 3)]; return lodDither > 0 ? b >= lodDither : b < -lodDither; };
function lodDraw(keep, fn) { // draw fn's cells for this much of the dither (1 all, 0 none)
  if (keep <= 0) return; if (keep >= 1) return fn();
  const was = lodDither; lodDither = keep; try { fn(); } finally { lodDither = was; }
}
function lodDrawRest(keep, fn) { // the complement of lodDraw(keep, ...): the cells it leaves
  if (keep >= 1) return; if (keep <= 0) return fn();
  const was = lodDither; lodDither = -keep; try { fn(); } finally { lodDither = was; }
}
// how much of the near model shows at distance d, for a switch at D: all of it short of the band, none past it
const lodNear = (d, D, band = 0.18) => clamp((D * (1 + band / 2) - d) / (D * band), 0, 1);
let drawnThrough = false; // set when something's drawn that leaves the background behind it showing: glass, or lettering on it
let drawnWords = false; // set when something that isn't a wall of the world has lettering put on it (wallText)
let CLIP0 = 0, CLIP1 = Infinity; // the columns things may be drawn in just now: all of them, but for a room's furniture shared out in strips (render-furniture.js)
function drawArt(rx_, ry_, z, w, h, art, colFn, solid = false) {
  const depth = dx * rx_ + dy * ry_;
  if (depth < 0.05 || depth > vis) return;
  const sc = projX / depth, cx = cols / 2 + (-dy * rx_ + dx * ry_) * sc;
  const left = cx - w * sc / 2, right = cx + w * sc / 2;
  const top = hor - (z + h - eye) * projY / depth, bot = hor - (z - eye) * projY / depth;
  if (solid && bot - top < 0.5 && right - left < 1) return;
  const c0 = Math.max(CLIP0, Math.floor(left)), c1 = Math.min(CLIP1, cols, Math.ceil(right));
  const r0 = Math.max(0, Math.floor(top)), r1 = Math.min(rows, Math.ceil(bot));
  const L = (1 - depth / vis) * 15 * amb, AR = art.length, AC = art[0].length;
  const cellW = (right - left) / AC, cellH = (bot - top) / AR, stretched = cellW > 1 || cellH > 1;
  for (let r = r0; r < r1; r++) {
    const ay = Math.min(AR - 1, Math.max(0, (r + 0.5 - top) / (bot - top) * AR | 0)), line = art[ay];
    for (let c = c0; c < c1; c++) {
      const i = r * cols + c;
      if (lodDither && lodSkip(c, r)) continue;
      if (depth * (solid && FL[i] === 1 ? 0.97 : 1) >= ZB[i]) continue; // only the ground gets a subpixel contact allowance; walls and props always occlude
      const ax = Math.min(AC - 1, Math.max(0, (c + 0.5 - left) / (right - left) * AC | 0)), ch = line[ax];
      if (ch === ' ') continue;
      if (solid) { BG[i] = colFn(ch, ay, L, ax); set(i, ' ', 0); ZB[i] = depth; FL[i] = 0; NOGLOW[i] = 0; continue; }
      // up close, a letter that's part of a word (signs on carts, stations, billboards, taxis) gets just the middle
      // cell of its stretched span instead of smearing into "HHHOOOTTT"
      const word = stretched && isWordChar(ch) && (isWordChar(line[ax - 1]) || isWordChar(line[ax + 1]));
      if (word && cellW >= LETTER_MIN_COLS && cellH >= LETTER_MIN_ROWS && GLYPH5[ch] !== undefined) { // big enough: the letter drawn large in blocks (every letter of the art at once)
        const fx = (c + 0.5 - left) / cellW - ax, fy = (r + 0.5 - top) / cellH - ay;
        set(i, blockGlyph(ch, fx, fy, 1 / cellW, 1 / cellH), colFn(ch, ay, L)); ZB[i] = depth; FL[i] = 0; NOGLOW[i] = 0; continue;
      }
      if (word && (Math.floor(left + (ax + 0.5) * cellW) !== c || Math.floor(top + (ay + 0.5) * cellH) !== r)) {
        set(i, ' ', 0); ZB[i] = depth; FL[i] = 0; NOGLOW[i] = 0; continue;
      }
      set(i, ch, colFn(ch, ay, L)); ZB[i] = depth; FL[i] = 0; NOGLOW[i] = 0;
    }
  }
}

// a billboard painted by a function of world position instead of ascii art, for things too big for art to scale well.
// hw = half width. fn(i, u, z, du, dz, L): u across (0 = centre, + right), z = height, du/dz = one cell's size there;
// it paints the cell and returns true, or false to leave it see-through.
// behindGlyphs lets solid figure backgrounds show through thin foreground strokes while retaining those strokes.
// depthOffset supplies a seated sprite's surface depth relative to its hip plane.
let drawNoGlow = 0; // (1 while drawFigure paints: what drawShape draws then is marked NOGLOW)
function drawShape(rx_, ry_, z0, hw, h, fn, behindGlyphs = false, depthOffset = null) {
  const depth = dx * rx_ + dy * ry_;
  if (depth < 0.05 || depth > vis) return;
  const sc = projX / depth, cx = cols / 2 + (-dy * rx_ + dx * ry_) * sc, du = 1 / sc, dz = depth / projY;
  const c0 = Math.max(CLIP0, Math.floor(cx - hw * sc)), c1 = Math.min(CLIP1, cols, Math.ceil(cx + hw * sc));
  const r0 = Math.max(0, Math.floor(hor - (z0 + h - eye) / dz)), r1 = Math.min(rows, Math.ceil(hor - (z0 - eye) / dz));
  if (c0 >= c1 || r0 >= r1 || !behindGlyphs && farHidden(depth - (depthOffset ? hw * 2 : 0), c0, c1, r0, r1)) return; // (all of it behind a building)
  const L = (1 - depth / vis) * 15 * amb;
  for (let r = r0; r < r1; r++) {
    const z = eye + (hor - r - 0.5) * dz - z0;
    for (let c = c0; c < c1; c++) {
      const i = r * cols + c;
      if (lodDither && lodSkip(c, r)) continue;
      // Reject a wholly occluded body before requesting a depth-bearing sprite.
      if (depthOffset && depth - hw * 2 >= ZB[i] && (!behindGlyphs || depth - hw * 2 >= ZBG[i])) continue;
      const u = (c + 0.5 - cx) * du;
      const surfaceDepth = depth + (depthOffset ? depthOffset(u, z, du, dz) : 0);
      const behind = surfaceDepth >= ZB[i];
      if (behind && (!behindGlyphs || surfaceDepth >= ZBG[i])) continue;
      const foreground = behind ? CH[i] : null, foregroundCol = behind ? COL[i] : 0;
      const bg = BG[i]; BG[i] = BG_UNSET;
      const drew = fn(i, u, z, du, dz, L);
      if (BG[i] === BG_UNSET) { BG[i] = bg; if (drew) drawnThrough = true; } else if (drew) ZBG[i] = surfaceDepth; // (a background it paints is its own, for the fog)
      if (behind) { CH[i] = foreground; COL[i] = foregroundCol; }
      else if (drew) { ZB[i] = surfaceDepth; FL[i] = 0; NOGLOW[i] = drawNoGlow; }
    }
  }
}

// How far you can see in each 8 by 8 block of the screen, from the city's own walls and ground. Most things about you are
// behind a building, and this says so without looking at all their cells. Good while the sprites are drawn: that only
// brings cells nearer (but for drawArt, which can put one 3% further off where it meets the ground).
const FAR = { at: new Float32Array(0), wide: 0, on: null };
function farBlocks() {
  FAR.wide = cols + 7 >> 3; const n = FAR.wide * (rows + 7 >> 3), at = FAR.at.length === n ? FAR.at.fill(0) : FAR.at = new Float32Array(n);
  for (let r = 0, i = 0; r < rows; r++) for (let c = 0, row = (r >> 3) * FAR.wide; c < cols; c++, i++) if (ZB[i] > at[row + (c >> 3)]) at[row + (c >> 3)] = ZB[i];
  FAR.on = ZB;
}
// the same from columns x0 to x1 alone, for drawing in just those (CLIP0, CLIP1)
function farColumns(x0, x1) {
  FAR.wide = cols + 7 >> 3; const n = FAR.wide * (rows + 7 >> 3), at = FAR.at.length === n ? FAR.at : FAR.at = new Float32Array(n);
  for (let r = 0; r < rows; r++) {
    const row = (r >> 3) * FAR.wide; if (!(r & 7)) for (let q = x0 >> 3; q <= x1 - 1 >> 3; q++) at[row + q] = 0;
    for (let c = x0, i = r * cols + x0; c < x1; c++, i++) if (ZB[i] > at[row + (c >> 3)]) at[row + (c >> 3)] = ZB[i];
  }
  FAR.on = ZB;
}
// is everything at `depth` or further hidden, in columns c0 up to c1 and rows r0 up to r1?
function farHidden(depth, c0, c1, r0, r1) {
  if (FAR.on !== ZB) return false;
  depth /= 1.04;
  for (let r = r0 >> 3; r <= r1 - 1 >> 3; r++) for (let c = c0 >> 3; c <= c1 - 1 >> 3; c++) if (FAR.at[r * FAR.wide + c] > depth) return false;
  return true;
}
// Could any of a thing be seen? It's somewhere in an upright box: (vx, vy) its middle, camera-relative, hx, hy half its size
// along x and y, z0 to z1. No if that's off the screen or all behind the city's walls. Asked before a thing made of a lot of
// parts is drawn, as each part would ask the same (drawBox). Only for things drawn in the city's sprites.
function mayShow(vx, vy, hx, hy, z0, z1) {
  const f = dx * vx + dy * vy, l = -dy * vx + dx * vy, deep = Math.abs(dx) * hx + Math.abs(dy) * hy, wide = Math.abs(dy) * hx + Math.abs(dx) * hy;
  const near = f - deep, far = f + deep, lo = l - wide, hi = l + wide;
  if (far < .02 || Math.abs(l) - wide > far * tf || near > vis) return false;
  if (near < .05) return true;
  const up = z1 - eye, down = z0 - eye; // (its outline, and a cell all round for what's drawn at least a cell wide)
  const c0 = Math.max(CLIP0, Math.floor(cols / 2 + lo * projX / (lo < 0 ? near : far)) - 1), c1 = Math.min(CLIP1, cols, Math.ceil(cols / 2 + hi * projX / (hi > 0 ? near : far)) + 2);
  const r0 = Math.max(0, Math.floor(hor - up * projY / (up > 0 ? near : far)) - 1), r1 = Math.min(rows, Math.ceil(hor - down * projY / (down > 0 ? far : near)) + 2);
  return c0 < c1 && r0 < r1 && !farHidden(near, c0, c1, r0, r1);
}
// the same for one box, turned whichever way: for a list of them that's mostly out of sight, before copying each
const boxMayShow = (o, vx, vy) => mayShow(vx, vy, Math.abs(o.c) * o.hl + Math.abs(o.s) * o.hw, Math.abs(o.s) * o.hl + Math.abs(o.c) * o.hw, o.z0, o.z1);
// the upright box round a list of boxes: {x, y, hx, hy, z0, z1}
function boundsOf(boxes) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const [bx, by] = [boxes[0].x, boxes[0].y]; // (everything from the first of them: the world wraps round)
  for (const b of boxes) {
    const x = rel(b.x - bx), y = rel(b.y - by), ex = Math.abs(b.c) * b.hl + Math.abs(b.s) * b.hw, ey = Math.abs(b.s) * b.hl + Math.abs(b.c) * b.hw;
    x0 = Math.min(x0, x - ex); x1 = Math.max(x1, x + ex); y0 = Math.min(y0, y - ey); y1 = Math.max(y1, y + ey); z0 = Math.min(z0, b.z0); z1 = Math.max(z1, b.z1);
  }
  return { x: bx + (x0 + x1) / 2, y: by + (y0 + y1) / 2, hx: (x1 - x0) / 2, hy: (y1 - y0) / 2, z0, z1 };
}
const mayShowAt = (b, x, y, z = 0) => mayShow(x + b.x, y + b.y, b.hx, b.hy, z + b.z0, z + b.z1); // (a model's own, with the model stood at x, y, z)

// A real 3D box: every screen cell its outline could cover casts its ray at it (rayBox), so it looks right from any
// side. b: {x, y relative to you, c, s heading, hl, hw, z0, z1}. shade(i, t, L) paints the cell from HIT (which face,
// where on it) and returns true if it drew. Backgrounds get the box's depth too, so fog treats it as solid.
// (intersect: another shape inside the box. With .inBox set it never pokes out, so rays that miss the box can be left out)
// (intersect is also told how far off what's in the cell already is: a shape that takes some working out can give up past it)
function drawBox(b, shade, intersect = rayBox) {
  const homeLight=mode==='room'&&room?.homeBaseLight?room.def.light/room.homeBaseLight:1;
  // A box crossing the camera's near plane otherwise tests every screen cell, even when entirely off to one side.
  // Conservative bounds also cover sloped custom shapes contained by this box.
  const along = dx * b.c + dy * b.s, across = -dx * b.s + dy * b.c;
  const far = dx * b.x + dy * b.y + Math.abs(along) * b.hl + Math.abs(across) * b.hw;
  const edge = Math.abs(-dy * b.x + dx * b.y) - Math.abs(across) * b.hl - Math.abs(along) * b.hw;
  if (far < .02 || edge > far * tf) return;
  const above = b.z0 > eye, below = b.z1 < eye;
  const bottom = hor - (b.z0 - eye) * projY / far, top = hor - (b.z1 - eye) * projY / far;
  if (above && bottom < -1 || below && top > rows + 1) return;
  let c0 = cols, c1 = -1, r0 = rows, r1 = -1, behind = 0, near = Infinity;
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    const X = b.x + su * b.hl * b.c - sv * b.hw * b.s, Y = b.y + su * b.hl * b.s + sv * b.hw * b.c, depth = dx * X + dy * Y;
    near = Math.min(near, depth);
    if (depth < 0.02) { behind++; continue; }
    const sc = projX / depth, col = cols / 2 + (-dy * X + dx * Y) * sc;
    c0 = Math.min(c0, col); c1 = Math.max(c1, col);
    r0 = Math.min(r0, hor - (b.z1 - eye) * projY / depth); r1 = Math.max(r1, hor - (b.z0 - eye) * projY / depth);
  }
  if (behind === 4 || near > vis) return;
  if (behind) {
    c0 = 0; c1 = cols;
    // Balconies immediately beside the camera can cross the near plane while lying far above the view.
    r0 = below ? Math.max(0, top - 1) : 0;
    r1 = above ? Math.min(rows, bottom + 1) : rows;
  }
  c0 = Math.max(CLIP0, Math.floor(c0)); c1 = Math.min(CLIP1, cols, Math.ceil(c1) + 1);
  r0 = Math.max(0, Math.floor(r0)); r1 = Math.min(rows, Math.ceil(r1) + 1);
  if (c0 >= c1 || r0 >= r1 || farHidden(near, c0, c1, r0, r1)) return;
  const clipColumn = intersect.inBox ? r1 - r0 >= 3 : (intersect === rayBox || typeof rayBowlProfile === 'function' && intersect === rayBowlProfile) && r1 - r0 >= 6 && (near <= 0 || far > near * 1.25);
  const clip = intersect.inBox ? { ...b, hl: b.hl + 1e-6, hw: b.hw + 1e-6 } : b; // (a hair wider: a ray that just grazes a round one still counts)
  // a plain box: a column's ray meets its sides at the same place on every row, so that's worked out once here (exactly
  // as rayBox would) and each row has only the top and bottom to do
  const plain = intersect === rayBox, lu = plain ? (0 - b.x) * b.c + (0 - b.y) * b.s : 0, lv = plain ? -(0 - b.x) * b.s + (0 - b.y) * b.c : 0;
  const Z = ZB, B = BG, wide = cols, mid = hor, high0 = eye, down = projY, seen = vis; // (held here, as in gridColumns)
  for (let c = c0; c < c1; c++) {
    const cx = 2 * (c + 0.5) / cols - 1, rx = dx - dy * tf * cx, ry = dy + dx * tf * cx;
    let low = r0, high = r1, columnNear = near, du = 0, dv = 0, sideMin = -Infinity, sideMax = Infinity, sideFace = 0;
    if (plain) {
      du = rx * b.c + ry * b.s; dv = -rx * b.s + ry * b.c;
      if (Math.abs(du) < 1e-12) { if (!(lu >= -b.hl && lu <= b.hl)) continue; }
      else { const t1 = (-b.hl - lu) / du, t2 = (b.hl - lu) / du; if (t1 > t2) { sideMin = t2; sideMax = t1; sideFace = 1; } else { sideMin = t1; sideMax = t2; sideFace = 2; } }
      if (Math.abs(dv) < 1e-12) { if (!(lv >= -b.hw && lv <= b.hw)) continue; }
      else {
        let t1 = (-b.hw - lv) / dv, t2 = (b.hw - lv) / dv, f1 = 4; if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; f1 = 3; }
        if (t1 > sideMin) { sideMin = t1; sideFace = f1; } if (t2 < sideMax) sideMax = t2;
      }
      if (!(sideMin <= sideMax)) continue;
      if (sideMin > columnNear) columnNear = sideMin;
    }
    if (clipColumn) {
      // Clip the vertical silhouette at this column's actual horizontal entry
      // and exit, rather than casting through the whole projected rectangle.
      const span = rayBoxColumn(rx, ry, clip);
      if (!span) continue;
      const t0 = Math.max(.01, span.tmin), t1 = Math.min(vis, span.tmax);
      if (t1 < t0) continue;
      low = Math.max(low, Math.floor(Math.min(hor - (b.z1 - eye) * projY / t0, hor - (b.z1 - eye) * projY / t1)));
      high = Math.min(high, Math.ceil(Math.max(hor - (b.z0 - eye) * projY / t0, hor - (b.z0 - eye) * projY / t1)) + 1);
      columnNear = Math.max(columnNear, span.tmin);
    }
    for (let r = low; r < high; r++) {
      const i = r * wide + c;
      if (lodDither && lodSkip(c, r)) continue;
      // Even the nearest corner is behind this cell: skip the expensive shape intersection.
      if (Z[i] <= columnNear) continue;
      let t;
      if (plain) {
        const rz = (mid - r - 0.5) / down; let tmax = sideMax, face = sideFace; t = sideMin;
        if (Math.abs(rz) < 1e-12) { if (!(high0 >= b.z0 && high0 <= b.z1)) continue; }
        else {
          let t1 = (b.z0 - high0) / rz, t2 = (b.z1 - high0) / rz, f1 = 6; if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; f1 = 5; }
          if (t1 > t) { t = t1; face = f1; } if (t2 < tmax) tmax = t2;
          if (!(t <= tmax)) continue;
        }
        if (t < 0.01 || t >= Z[i] || t > seen) continue;
        HIT.face = face; HIT.u = lu + du * t; HIT.v = lv + dv * t; HIT.w = high0 + rz * t;
        const nu = face === 1 ? 1 : face === 2 ? -1 : 0, nv = face === 3 ? 1 : face === 4 ? -1 : 0; HIT.nx = b.c * nu - b.s * nv; HIT.ny = b.s * nu + b.c * nv; HIT.nz = face === 5 ? 1 : face === 6 ? -1 : 0;
      } else t = intersect(0, 0, high0, rx, ry, (mid - r - 0.5) / down, b, Z[i]);
      if (t < 0 || t >= Z[i] || t > seen) continue;
      const bg = B[i]; B[i] = BG_UNSET;
      const drew = shade(i, t, (1 - t / seen) * 15 * amb * homeLight);
      if (B[i] === BG_UNSET) { B[i] = bg; if (drew) drawnThrough = true; } else if (drew) ZBG[i] = t; // (as drawShape: only a background it paints is its own, for the fog)
      if (drew) { Z[i] = t; FL[i] = 0; NOGLOW[i] = drawNoGlow; }
    }
  }
  if (Math.min(b.hl, b.hw) * 2 * Math.min(projX, projY) < far) drawThinAxis(b, shade, far, homeLight, intersect);
}
// Thin parts. A ray finds a part only if it crosses the cell's one ray, so a cord, pole, rail or leg thinner than a cell
// comes out dashed or not at all. For a long thin box (its two short sides under a third of its long one) that's thinner
// than a cell at its far end, drawBox then fills in the gaps along its middle, one cell wide, painted by its own shade.
// Only where you'd see something well behind it: trim lying on a wall or a hull needn't be whole, and would come out
// far too heavy. Not for rods (rayRod: already never thinner than a
// cell), shapes given by planes, or capsules carrying their own ends. (noAxisLine on a box: leave it be)
function drawThinAxis(b, shade, far, homeLight, intersect) {
  if (b.planes || b.ax != null || b.noAxisLine || typeof rayRod === 'function' && intersect === rayRod) return;
  const hz = (b.z1 - b.z0) / 2, L = Math.max(b.hl, b.hw, hz), thick = b.hl + b.hw + hz - L - Math.min(b.hl, b.hw, hz), up = L === hz;
  if (!(thick > 0) || thick > L * 0.34 || thick * 2 * (up ? projX : Math.min(projX, projY)) >= far) return;
  const ux = L === b.hl ? b.c : -b.s, uy = L === b.hl ? b.s : b.c, k = up ? 0 : L, zc = (b.z0 + b.z1) / 2, near = 0.03;
  let x0 = b.x - ux * k, y0 = b.y - uy * k, z0 = up ? b.z0 : zc, x1 = b.x + ux * k, y1 = b.y + uy * k, z1 = up ? b.z1 : zc;
  let d0 = dx * x0 + dy * y0, d1 = dx * x1 + dy * y1;
  if (d0 < near && d1 < near) return;
  if (d0 < near) { const f = (near - d0) / (d1 - d0); x0 += (x1 - x0) * f; y0 += (y1 - y0) * f; z0 += (z1 - z0) * f; d0 = near; }
  if (d1 < near) { const f = (near - d1) / (d0 - d1); x1 += (x0 - x1) * f; y1 += (y0 - y1) * f; z1 += (z0 - z1) * f; d1 = near; }
  const c0 = cols / 2 + (-dy * x0 + dx * y0) * projX / d0, r0 = hor - (z0 - eye) * projY / d0;
  const dc = cols / 2 + (-dy * x1 + dx * y1) * projX / d1 - c0, dr = hor - (z1 - eye) * projY / d1 - r0, steps = Math.ceil(Math.max(Math.abs(dc), Math.abs(dr)));
  if (steps > 4 * (cols + rows)) return;
  // the side of it facing you, as rayBox would say it
  const vu = -(dx * b.c + dy * b.s), vv = dx * b.s - dy * b.c, onU = up ? Math.abs(vu) > Math.abs(vv) : L !== b.hl;
  const nu = onU ? Math.sign(vu) || 1 : 0, nv = onU ? 0 : Math.sign(vv) || 1, face = nu > 0 ? 1 : nu < 0 ? 2 : nv > 0 ? 3 : 4;
  for (let n = 0; n <= steps; n++) {
    const f = steps ? n / steps : 0, d = 1 / ((1 - f) / d0 + f / d1); // (1/depth runs straight across the screen)
    if (d > vis) continue;
    const c = Math.floor(c0 + dc * f), r = Math.floor(r0 + dr * f);
    if (c < CLIP0 || c >= CLIP1 || c < 0 || c >= cols || r < 0 || r >= rows || lodDither && lodSkip(c, r)) continue;
    const i = r * cols + c; if (ZB[i] <= d + Math.max(thick * 3, d * 0.03)) continue;
    const g = d1 === d0 ? f : (d - d0) / (d1 - d0), X = x0 + (x1 - x0) * g - b.x, Y = y0 + (y1 - y0) * g - b.y;
    HIT.face = face; HIT.u = X * b.c + Y * b.s + nu * b.hl; HIT.v = -X * b.s + Y * b.c + nv * b.hw; HIT.w = z0 + (z1 - z0) * g;
    HIT.nx = b.c * nu - b.s * nv; HIT.ny = b.s * nu + b.c * nv; HIT.nz = 0;
    const bg = BG[i]; BG[i] = BG_UNSET;
    const drew = shade(i, d, (1 - d / vis) * 15 * amb * homeLight);
    if (BG[i] === BG_UNSET) { BG[i] = bg; if (drew) drawnThrough = true; } else if (drew) ZBG[i] = d;
    if (drew) { ZB[i] = d; FL[i] = 0; NOGLOW[i] = drawNoGlow; }
  }
}
// a box at world position (x, y) heading angle a (or cos/sin), for drawBox
const boxAt = (x, y, ca, sa, hl, hw, z0, z1) => ({ x, y, c: ca, s: sa, hl, hw, z0, z1 });

// the el deck in one screen column, for the stretch of ray [t0, t1] that's inside it: its underside (from below) or
// top (from above), and the girder along its side where the ray comes in. Only fills cells nothing nearer covered.
const WALL_SNAP_FROM = 0.03; // a column 30 cm of wall wide (render: wall samples snapped to a grid beyond it)
function drawDeck(x, rx, ry, t0, t1) {
  const below = eye < EL_BOT, above = eye > EL_TOP;
  if (below || above) {
    const k = (below ? EL_BOT - eye : eye - EL_TOP) * projY;
    const r0 = below ? (t0 > 0 ? Math.ceil(hor - k / t0) : 0) : Math.ceil(hor + k / t1);
    const r1 = below ? Math.ceil(hor - k / t1) : t0 > 0 ? Math.ceil(hor + k / t0) : rows;
    for (let r = Math.max(0, r0); r < Math.min(rows, r1); r++) {
      const i = r * cols + x;
      if (ZB[i] >= 0) continue;
      const dr = below ? k / (hor - r - 0.5) : k / (r - hor + 0.5);
      CITY.slabFace(i, px + rx * dr, py + ry * dr, below, dr); ZB[i] = dr; FL[i] = 0;
    }
  }
  if (t0 > 0) { // the side girder, where the ray meets the deck
    const r0 = Math.max(0, Math.ceil(hor - (EL_TOP - eye) * projY / t0)), r1 = Math.min(rows, Math.ceil(hor - (EL_BOT - eye) * projY / t0));
    const u = (ry > 0 ? -1 : 1) * (px + rx * t0);
    for (let r = r0; r < r1; r++) {
      const i = r * cols + x;
      if (ZB[i] >= 0) continue;
      CITY.slabEdge(i, u, eye + (hor - r - 0.5) * t0 / projY, t0, 1); ZB[i] = t0; FL[i] = 0;
    }
  }
}

// The world's grid, columns x0 to x1: the walls, roofs, ground, sky and el deck. Nothing in one column depends on another, and
// none of it on what's drawn later, so they can be done in any order and on any thread (render-workers.js).
function gridColumns(W, city, x0, x1, mask) {
  if (city && FIRES.length) fireGlowPrepare();
  WH.live = true;
  const Z = ZB, B = BG, flat = FL, wide = cols, tall = rows, mid = hor, whole = !mask && x0 === 0 && x1 === cols; // (held here: they're read for every cell, and globals are slower)
  if (whole) { B.fill(NONE); NOGLOW.fill(0); Z.fill(-1); }
  for (let x = x0; x < x1; x++) {
    if(mask&&!mask.columns[x])continue;
    const cx = 2 * (x + 0.5) / cols - 1, rx = dx - dy * tf * cx, ry = dy + dx * tf * cx;
    const cx2 = cx + 2 / cols, rx2 = dx - dy * tf * cx2, ry2 = dy + dx * tf * cx2; // next column's ray
    if (!whole) for (let r = 0; r < tall; r++) { const i = r * wide + x; B[i] = NONE; NOGLOW[i] = 0; Z[i] = mask&&!mask.cells[i]?0:-1; } // masked pixels are already occluded at the camera
    // DDA through the grid, front to back; `clip` = lowest row not yet covered
    // Grid surfaces and later 3D props share the same cell-centre rays and row bounds.
    // The el deck is a box over the middle of its street (y in EL_Y0..EL_Y1, z in EL_BOT..EL_TOP), narrower than a cell
    // pair, so it isn't part of the grid: work out where this ray is inside it ([te, tx]) and draw it when the DDA
    // gets that far. It leaves gaps in the column, so once it's drawn every later write checks ZB first.
    let mx = Math.floor(px), my = Math.floor(py), clip = rows, first = true, dPrev = 0, hCur = W.cell(mx, my), holes = !!mask;
    let te = Infinity, tx = -Infinity;
    if (W.deck) {
      const yc = py + rel(EL_Y + 1 - py), y0 = yc - EL_HALF, y1 = yc + EL_HALF;
      if (Math.abs(ry) < 1e-9) { if (py > y0 && py < y1) { te = 0; tx = Infinity; } }
      else { const a0 = (y0 - py) / ry, a1 = (y1 - py) / ry; tx = Math.max(a0, a1); te = tx > 0 ? Math.max(0, Math.min(a0, a1)) : Infinity; }
      if(worldReady) {
        if(Math.abs(rx)<1e-9) {if(px<140||px>352)te=Infinity;}
        else {const a0=(140-px)/rx,a1=(352-px)/rx;te=Math.max(te,Math.min(a0,a1),0);tx=Math.min(tx,Math.max(a0,a1));if(tx<=te)te=Infinity;}
      }
    }
    let deckDue = te < vis;
    BASE[x] = clamp(hor, 0, rows);
    const ddx = Math.abs(1 / rx), ddy = Math.abs(1 / ry), sx = rx < 0 ? -1 : 1, sy = ry < 0 ? -1 : 1;
    let sdx = (rx < 0 ? px - mx : mx + 1 - px) * ddx, sdy = (ry < 0 ? py - my : my + 1 - py) * ddy;
    while (clip > 0) {
      let d, side;
      if (sdx < sdy) { d = sdx; sdx += ddx; mx += sx; side = 0; } else { d = sdy; sdy += ddy; my += sy; side = 1; }
      if (city && drawTerrainColumn(x, rx, ry, mx - (side === 0 ? sx : 0), my - (side === 1 ? sy : 0), dPrev, d)) holes = true;
      // the cell we just crossed spans dPrev..d; when we're above it (on a roof), draw its top
      if (hCur > 0 && hCur < eye && W.roof) {
        const k = (eye - hCur) * projY, rIn = dPrev > 0 ? Math.ceil(hor + k / dPrev - 0.5) : rows, rOut = Math.max(0, Math.ceil(hor + k / Math.min(d, vis) - 0.5));
        for (let r = rOut; r < Math.min(clip, rIn); r++) {
          const i = r * cols + x, dr = k / (r - hor + 0.5);
          if (holes && ZB[i] >= 0) continue;
          W.roof(i, px + rx * dr, py + ry * dr, hCur, dr); ZB[i] = dr; FL[i] = 0;
        }
        clip = Math.min(clip, rOut);
      }
      // everything nearer than the deck is drawn: now the deck, before anything behind it
      if (deckDue && d > te) { drawDeck(x, rx, ry, te, Math.min(tx, vis)); deckDue = false; holes = true; }
      if (d > vis) break;
      const h = W.cell(mx, my); hCur = h; dPrev = d;
      if (!h) continue;
      // Wall samples use row centres (r + .5). Stop at the last sample at
      // or above floor level; ceil without that half-cell paints below it.
      const floorEnd = Math.min(rows, Math.floor(hor + eye * projY / d + .5));
      if (first) { first = false; BASE[x] = floorEnd; if (x === cols >> 1) lookHit = { d, mx, my }; }
      const top = Math.max(0, Math.ceil(hor - (h - eye) * projY / d - 0.5));
      const bot = Math.min(clip, floorEnd);
      // u runs left-to-right on screen for whichever face we see, so signs read correctly
      const u = side ? (ry > 0 ? -1 : 1) * (px + rx * d) : (rx > 0 ? 1 : -1) * (py + ry * d);
      const uStep = side ? Math.abs(rx2 * (ry * d / ry2) - rx * d) : Math.abs(ry2 * (rx * d / rx2) - ry * d);
      // far off, where a column spans more wall than a window's width, sample it at a fixed point of a world-anchored grid
      // (a power of two at least a column wide): the same spot of wall then shows the same thing frame to frame as you
      // turn, instead of a window one frame and the brick beside it the next (the far end of a street crawled with it)
      const snapQ = uStep > WALL_SNAP_FROM ? 2 ** Math.ceil(Math.log2(uStep)) : 0, uS = snapQ ? (Math.floor(u / snapQ) + 0.5) * snapQ : u;
      const wcS = (side ? px + rx * d : py + ry * d) + (uS - u) * (side ? (ry > 0 ? -1 : 1) : (rx > 0 ? 1 : -1));
      WH.wc = side ? px + rx * d : py + ry * d; WH.dn = Math.abs(side ? ry * d : rx * d) || 1e-4; WH.sl = (side ? rx * d : ry * d) / WH.dn; WH.off = uS - u; WH.col = x; WH.uw = side ? (ry > 0 ? -1 : 1) : rx > 0 ? 1 : -1; // (for things seen through glass, and signs: screen.js)
      for (let r = top; r < bot; r++) {
        const i = r * wide + x;
        if (holes && Z[i] >= 0) continue;
        const surfaceDepth = W.wall(i, uS, uStep, eye + (mid - r - 0.5) * d / projY, h, d, side, mx, my, 1 - d / vis, wcS);
        // A canopy can replace a farther wall sample: keep the surface's forward ray depth.
        Z[i] = typeof surfaceDepth === 'number' && surfaceDepth > 0 ? surfaceDepth : d; flat[i] = 0;
      }
      clip = Math.min(clip, top);
    }
    if (deckDue) { drawDeck(x, rx, ry, te, Math.min(tx, vis)); holes = true; } // nothing at all was in front of it
    // sky / floor only where no wall or roof landed: shading them first and painting over was most of the cell work
    for (let r = 0, i = x; r < tall; r++, i += wide) if (Z[i] < 0) (r < mid ? W.sky : W.floor)(i, r, x, rx, ry);
  }
  WH.live = false;
}

// set for the one render a screenshot takes (screenshots.js): just the world, no HUD and nothing in your hand
let cleanShot = false;
function render(dt,sceneOnly=false,mask=null) {
  if(!sceneOnly)hudReadouts.length=0;
  videoBackroomTick();
  if(!sceneOnly&&mode==='room'&&['islandshelter','islandhome'].includes(room.kind))coveWindowBegin();
  if (!sceneOnly) liftViewBegin();
  // Freecam renders while simulation time is frozen, but still gets a new sprite-generation allowance each frame.
  figFineT = T; figFineN = 0;
  const W = mode === 'room' ? ROOMW : CITY, city = W === CITY;
  eye = mode === 'room' ? 1.7 + stairRise(px, py) : mode === 'roof' ? roofH + 0.17 : mode === 'el' ? EL_TOP+(ride?.seat ? .135 : .19) : mode === 'elplat' ? EL_TOP + 0.17 : mode === 'fair' ? fairEye
      : mode === 'walk' ? 0.17 : mode === 'boat' ? (chaseOn ? 0.2 : 0.11) : mode === 'sea' ? seaEye() : chaseOn ? 0.28 : bumperOn ? CARCAM.bumperEye : 0.12; // (the bumper cam: car-camera.js)
  if (freecam) eye = freecam.z;
  else if(mode==='ferry')eye=ferryGround()+(ferryRide?.seat!=null ? .115 : .17);
  else if (mode === 'air') eye = airEye;
  else if (mode === 'ride' && netRideEye() !== null) eye = netRideEye(); // (in another player's boat or aircraft: net.js)
  else if (skateView) eye = skateView.eye; // (behind you on the board: skate.js)
  else if (stadiumView) eye = stadiumView.eye; // (the football on TV: stadium.js)
  else if(mode==='ladder'&&climbing)eye=climbing.z+.17;
  else {
    eye += eyeLift() * (mode === 'room' ? 1 : 0.1); // jumping, crouching, sitting (metres; a cell outdoors is 10)
    if (mode === 'walk') eye += walkGround(px, py);
    if (mode === 'drive' || mode === 'taxi' || mode === 'ride') eye += carEyeZ(mode !== 'ride' && me, Math.max(roadGroundHeight(px, py), me ? roadGroundHeight(me.x, me.y) : 0)); // (in the air, its height: vehicle-physics.js)
  }
  tf = Math.tan((telescopeActive()?FOV/6:FOV) / 2) * (1 - gunAim() * 0.12); projX = cols / 2 / tf; projY = projX * cw / FS;
  const bob = city && !freecam ? carRide(projY) : [0, 0]; eye += bob[0]; // (in a car, on its springs: vehicle-physics.js)
  const horRow = (rows >> 1) + pitch * rows + bob[1];
  if (!sceneOnly) smoothAim(horRow); // (the scene's drawn whole cells round and up; the shader slides it the rest: smooth-view.js)
  hor = (horRow | 0) + (city ? blastShake() : 0); // (your car going up with you in it: damage-fx.js)
  dx = Math.cos(a); dy = Math.sin(a);
  if(city)prepareSkyStars();
  lookHit = null;
  GRID.drawn = null;
  if (city) carLightsGather(); // (the cars' lights where they are now, before the road they fall on is painted: vehicle-parts.js)
  if (!mask && !sceneOnly) gridCity(); else gridColumns(W, city, 0, cols, mask); // (shared out between CPU cores if it can be: render-workers.js)
  if (city) { sunMoon(); lightning(); }
  if (!GRID.drawn) ZBG.set(ZB); // (with some of a room's furniture in already, that's been done: render-furniture.js) sprites draw characters over whatever background was there, so backgrounds keep this depth for fog
  if (city) drawTireMarks();
  drawBlood(); // (and blood: gun-ui.js)
  drawPuddles(); // (under whoever's standing in one)
  drawAirShadows(); // (under a car in the air: stunt-ui.js)
  farBlocks();
  try { W.sprites(); } finally { FAR.on = null; }
  drawHoseWetness(); // Water stays attached to the actual wall or ground surface.
  drawHouseDoor(); // (house-door.js)
  drawPeers(); // other players, in a multiplayer room (net.js)
  if (city) drawGhosts(); // your best run, run again (ghost-ui.js)
  drawPeeMarks(); // stains on walls and solid static objects
  if (city) drawBulletHoles(); // (gun-ui.js)
  if (!city && room.def.fx) room.def.fx(); // a room's own lighting over the top (the museum's torches)
  drawStream();
  if (!city) { roomPools(); tvGlow(); } // pools of light under a room's lamps, dim between; a TV's glow (room-light.js)
  if (!city && liftInCells.length) liftLitBack(); // (lift-view.js)
  // (particles.js: after the puddles' reflections, before the fog)
  if (city) { reflect(); drawParticles(dt); fogSteps(); } else { FOGS.fill(0); FOGB.fill(0); }
  drawHaze(); // Composite the cloud after atmospheric attenuation, keeping both depth layers.
  if(city){drawFireworks();rainFx(dt);}
  if(!sceneOnly&&!city&&['islandshelter','islandhome'].includes(room.kind))coveWindowComposite();
  if (!sceneOnly && !city && room.kind === 'lift') liftViewDone(); // (what's really outside its doors: lift-view.js)
  if (!sceneOnly) homeBalconyViewThrough(); // (and the balcony, or indoors from it: home-balcony-view.js)
  if (city) { drawAnglerLines(); netDrawLines(); } // (the regulars' lines too; and other players', net.js)
  if (!sceneOnly) smoothSceneDone(); // (what's drawn from here on stays put on the screen)
  if(!sceneOnly)drawFishing(); // the player's line and rod view belong to the main camera; window passes retain ambient anglers above
  drawShots(); // a shot's streak, the police's flashes (gun-ui.js)
  if(sceneOnly)return;
  if (city) { const roll = viewRoll(); rollView(roll); smoothTilt(roll); } // (tilted with the car's body or the aircraft's bank: view-roll.js)
  if (!cleanShot) drawFurnishingPreview();
  if (!freecam) {
    if (mode === 'drive' || mode === 'taxi') dash();
    if (mode === 'air') airDash();
    chuteFrame();
    if (mode === 'el') elFrame();
    if (mode === 'fair') fairFrame();
    if (!stadiumTVOn() && !cleanShot) drawHeld(dt); // what's in your hand (or mouth, or under your feet); not on the TV
  }
  drawTelescope(); // (the eyepiece, in the grid: held-curios.js)
  smoothMark();
  present();
  drawDrugVision();
  if (freecam) { if (!cleanShot) freecamHud(); }
  else {
    if (fade > 0) { g.fillStyle = `rgba(0,0,0,${fade})`; g.fillRect(0, 0, cv.width, cv.height); }
    wreckOverlay(); // (going in, in an aircraft: flight.js)
    blastOverlay(); // (a car going up: damage-fx.js)
    if (!cleanShot) {
      hud();
      kissOverlay(); // (kiss.js)
      scoreOverlay(); // (scores.js)
      netOverlay(); // their names, speech bubbles and the chat (net.js)
    }
  }
  gridLagDone(); // (back from where this picture's city was painted from: render-workers.js)
}
// paint the character grid (CH / COL / BG, with fog): the world's frame, or a minigame's. With WebGL the whole grid goes
// in one shader pass (glPresent) onto a canvas of its own, just under the game's canvas, which is then left clear for
// the HUD and whatever else draws over the frame (world: false for a minigame's screen, which gets less post-fx); without it, the canvas calls of present2D. (Whatever needs the
// picture as you see it, both layers together, takes frameCanvas().)
function present(world = true) {
  if (!glPresent(world)) present2D();
  // Soften contrast without WebGL (the GPU pass does it there): the same, near enough, as a filter on the canvas
  const soft = GLP_OFF ? clamp(+settings.softness || 0, 0, 1) : 0, f = soft ? `saturate(${1 - 0.3 * soft}) contrast(${1 - 0.2 * soft}) brightness(${1 - 0.07 * soft})` : '';
  if (cv.style.filter !== f) cv.style.filter = f;
}
// One pass of a fragment shader over the WebGL canvas: per cell, its character (from an atlas of the ASCII
// glyphs drawn in the game's own font), its text and background colours (palette indices) and their fog. The rare
// non-ASCII character is drawn on the game's canvas over it with fillText, as present2D would. Gives up (returns false)
// for good if WebGL isn't there or the context is lost, and the canvas calls take over.)
let GLP = null, GLP_OFF = false, GLP_SOFT = false; // (GLP_SOFT: allow a software GL, which is slower than the 2D path; tests only)
const GLP_VS = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
const GLP_FS = `precision highp float;
uniform sampler2D cells, pal, atlas; uniform vec2 grid, cell, atlasSize; uniform float slotW, canvasW, canvasH; uniform vec3 fog;
vec3 palette(float k) { return k > 254.5 ? vec3(0.0) : texture2D(pal, vec2((k + 0.5) / 256.0, 0.5)).rgb; }
${FOG_SAMPLE_GLSL}${SMOOTH_GLSL}
#ifdef PF
// the per-pixel post effects (post-fx.js postFxGrid sets these). Only in the program built with PF defined, so with
// them all off the frame is drawn by the plain program, exactly as before (a GPU without real branches would
// otherwise work them out for every pixel anyway).
uniform float exposure, grade, sat, soft, vignette, grain, seed; uniform vec3 shadowTint, lightTint;
float pfHash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
vec3 postFx(vec3 s) {
  if (abs(exposure - 1.0) > 0.001) s = 1.0 - pow(1.0 - clamp(s, 0.0, 1.0), vec3(exposure)); // (eye adjustment; no hard clip either way)
  if (grade > 0.0) {
    float l = dot(s, vec3(0.299, 0.587, 0.114));
    s = clamp(mix(vec3(l), s, sat) * mix(shadowTint, lightTint, smoothstep(0.05, 0.6, l)), 0.0, 1.0);
  }
  if (soft > 0.0) { // (Soften contrast: a little less colour, blacks lifted a touch, the brightest lights brought down)
    float l = dot(s, vec3(0.299, 0.587, 0.114));
    s = mix(vec3(l), s, 1.0 - 0.3 * soft);
    s = mix(s, 0.035 + 0.8 * s, soft);
  }
  if (vignette > 0.0) s *= 1.0 - vignette * smoothstep(0.35, 1.0, length((gl_FragCoord.xy / vec2(canvasW, canvasH) - 0.5) * vec2(canvasW / canvasH, 1.0)));
  if (grain > 0.0) {
    float l = max(s.r, max(s.g, s.b)), n = pfHash(gl_FragCoord.xy + seed) + pfHash(gl_FragCoord.xy * 1.37 + seed * 0.71) - 1.0; // (triangular: no visible bias)
    s += n * grain * (0.0125 * (1.0 - l) + 0.003);
  }
  return s;
}
#endif
void main() {
  vec2 p = vec2(gl_FragCoord.x, canvasH - gl_FragCoord.y), c = floor(p / cell);
  if (c.x >= grid.x || c.y >= grid.y) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec2 q = viewCell(p / cell); c = floor(q);
  vec4 d = floor(texture2D(cells, (c + 0.5) / grid) * 255.0 + 0.5); d.r = mod(d.r, 128.0); // (127: nothing written there; 128 more: it stays put)
  float fs = floor(d.a / 16.0), fb = d.a - fs * 16.0;
  vec2 mist=sampleGridFog(q,vec2(fs,fb)/15.0);
  vec3 col = mix(palette(d.b), fog, mist.y);
  if (d.r < 126.5 && fs < 14.5) {
    vec2 l = (q - c) * cell;
    float a = texture2D(atlas, vec2((d.r * slotW + l.x) / atlasSize.x, l.y / atlasSize.y)).a;
    col = mix(col, mix(palette(d.g), fog, mist.x), a);
  }
#ifdef PF
  col = postFx(col);
#endif
  gl_FragColor = vec4(col, 1.0);
}`;
function glPresentInit() {
  const glc = document.createElement('canvas'), gl = glc.getContext('webgl', { alpha: false, antialias: false, depth: false, premultipliedAlpha: false, preserveDrawingBuffer: true, failIfMajorPerformanceCaveat: !GLP_SOFT }); // (kept: screenshots and double vision read it later)
  if (!gl) return null;
  // a GPU only: shading every pixel on the CPU (SwiftShader, llvmpipe) halves the frame rate the 2D canvas gets
  const dbg = gl.getExtension('WEBGL_debug_renderer_info'), who = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  if (!GLP_SOFT && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(who)) return null;
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
  const vs = sh(gl.VERTEX_SHADER, GLP_VS);
  if (!vs) return null;
  // the grid shader twice: plain, and with the per-pixel post effects (PF) for when any of them is on
  const build = defs => {
    const fs = sh(gl.FRAGMENT_SHADER, defs + GLP_FS); if (!fs) return null;
    const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    const locs = {}; return { prog, U: n => locs[n] ??= gl.getUniformLocation(prog, n) };
  };
  const plain = build(''), pf = build('#define PF 1\n');
  if (!plain || !pf) return null;
  const prog = plain.prog;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one triangle over the screen
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t; };
  const U = plain.U, st = { glc, gl, prog, U, pf, cells: tex(0), pal: tex(1), atlas: tex(2), key: '' };
  for (const { prog: p, U: u } of [plain, pf]) { gl.useProgram(p); gl.uniform1i(u('cells'), 0); gl.uniform1i(u('pal'), 1); gl.uniform1i(u('atlas'), 2); }
  gl.useProgram(prog);
  const P = new Uint8Array(256 * 4); PALRGB.forEach((c, k) => P.set([c[0], c[1], c[2], 255], k * 4));
  gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, P);
  glc.addEventListener('webglcontextlost', () => { GLP_OFF = true; GLP = null; glc.remove(); });
  glc.style.zIndex = '0'; glc.style.pointerEvents = 'none'; cv.before(glc); // (under the game's canvas, which keeps the input)
  return st;
}
// (re)build what depends on the screen's size: the glyph atlas, the cell texture, the canvas
function drawBlockCell(x, bits, left, top) {
  const w = Math.ceil(cw / 2), h = Math.ceil(FS / 2);
  for (let b = 0; b < 4; b++) if (bits >> b & 1) x.fillRect(left + (b & 1 ? Math.floor(cw / 2) : 0), top + (b & 2 ? Math.floor(FS / 2) : 0), b & 1 ? Math.ceil(cw) - Math.floor(cw / 2) : w, h);
}
function glPresentSize(st) {
  const { gl, U } = st, slotW = Math.ceil(cw) + 1, at = document.createElement('canvas'), x = at.getContext('2d');
  at.width = 111 * slotW; at.height = FS;
  x.font = FS + 'px monospace'; x.textBaseline = 'top'; x.fillStyle = '#fff';
  for (let k = 1; k < 95; k++) x.fillText(String.fromCharCode(32 + k), k * slotW, 0); // ('!'..'~'; 0 is the space)
  for (let b = 1; b < 16; b++) drawBlockCell(x, b, (95 + b) * slotW, 0); // (exact rectangles: no font to depend on)
  gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, at);
  st.data = new Uint8Array(cols * rows * 4); st.words = new Uint32Array(st.data.buffer); // (the same bytes, a cell at a time)
  gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, st.data);
  st.glc.width = cv.width; st.glc.height = cv.height; gl.viewport(0, 0, cv.width, cv.height);
  for (const [p, u] of [[st.prog, U], [st.pf.prog, st.pf.U]]) {
    gl.useProgram(p);
    gl.uniform2f(u('grid'), cols, rows); gl.uniform2f(u('cell'), cw, FS); gl.uniform2f(u('atlasSize'), at.width, at.height);
    gl.uniform1f(u('slotW'), slotW); gl.uniform1f(u('canvasW'), cv.width); gl.uniform1f(u('canvasH'), cv.height);
  }
  gl.useProgram(st.prog);
  st.atlas2d = { canvas: at, slotW }; // (post-fx.js reads each glyph's average cover from it)
  st.key = [cols, rows, cw, FS, cv.width, cv.height].join();
}
function glPresent(world = true) {
  if (GLP_OFF) return false;
  if (!GLP) { try { GLP = glPresentInit(); } catch (e) { GLP = null; } if (!GLP) { GLP_OFF = true; return false; } }
  const st = GLP, { gl, U } = st;
  if (st.key !== [cols, rows, cw, FS, cv.width, cv.height].join()) glPresentSize(st);
  const D = st.data, W = st.words, odd = [], fixed = world && SMOOTH.live ? SMOOTH.fixed : null; // (cells whose character isn't plain ASCII: drawn over the top after)
  for (let i = 0, n = cols * rows; i < n; i++) {
    const ch = CH[i], fog = FOGS[i];
    let glyph = 127;
    if (ch !== ' ' && ch && fog < FOG_LEVELS) { // (most cells are a colour and no character)
      const code = ch.length === 1 ? ch.charCodeAt(0) : 0, block = code >= 0x2580 ? BLOCK_CELLS.indexOf(ch) : -1;
      if (code > 32 && code < 127) glyph = code - 32; else if (block > 0) glyph = 95 + block; else odd.push(i);
    }
    if (fixed && fixed[i]) glyph += 128;
    W[i] = glyph | COL[i] << 8 | BG[i] << 16 | (fog << 4 | FOGB[i]) << 24; // (lowest byte first, as every machine with WebGL has it)
  }
  gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, D);
  const grid = postFxGrid(st, world) ? st.pf : st; // (exposure, grade, vignette, grain: in this same pass, post-fx.js)
  gl.useProgram(grid.prog); gl.uniform3f(grid.U('fog'), fogRGB[0] / 255, fogRGB[1] / 255, fogRGB[2] / 255); smoothUniforms(gl, grid.U, world);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  postFxGlow(st, world); // (bloom, rain streaks, fog rays: from the cells at 1/4 size, blended over it)
  g.clearRect(0, 0, cv.width, cv.height); // (the game's canvas, clear over the frame for what's drawn on top)
  for (const i of odd) { const [c, r] = fixed ? smoothCell(i) : [i % cols, Math.floor(i / cols)]; g.fillStyle = FOGS[i] ? fogged(COL[i], FOGS[i]) : PAL[COL[i]]; g.fillText(CH[i], c * cw, r * FS, cw); }
  return true;
}
// the picture as you see it: the WebGL frame under the game's canvas, flattened into one canvas
function frameCanvas() {
  if (!GLP) return cv;
  const c = GLP.flat ||= document.createElement('canvas'), x = c.getContext('2d'); // (one, reused: double vision wants it every frame)
  if (c.width !== cv.width || c.height !== cv.height) { c.width = cv.width; c.height = cv.height; }
  x.drawImage(GLP.glc, 0, 0); x.drawImage(cv, 0, 0); // (the GL frame is opaque, so it covers whatever was there)
  return c;
}
// the same, in canvas calls: backgrounds run-length, then text a run of one colour at a time
function present2D() {
  g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  for (let r = 0; r < rows; r++) for (let x0 = 0; x0 < cols;) { // backgrounds, run-length
    const j = r * cols + x0, b = BG[j], s = FOGB[j]; let x1 = x0 + 1;
    while (x1 < cols && BG[r * cols + x1] === b && FOGB[r * cols + x1] === s) x1++;
    if (s || b !== NONE) { g.fillStyle = s ? fogged(b, s) : PAL[b]; g.fillRect(x0 * cw, r * FS, (x1 - x0) * cw + 0.5, FS); }
    x0 = x1;
  }
  // text: one fillText per run of same-coloured characters on a row (gaps of spaces are allowed inside a run);
  // the font is monospace so a run lines up with the grid, and it's far fewer canvas calls than one per cell
  const blank = j => CH[j] === ' ' || FOGS[j] === FOG_LEVELS; // fully fogged text is invisible
  const singleWidth = ch => ch.length === 1 && ch.charCodeAt(0) < 128;
  for (let r = 0; r < rows; r++) for (let x = 0; x < cols;) {
    const i = r * cols + x;
    if (blank(i)) { x++; continue; }
    // Unicode fallback fonts and combining sequences can have a different advance. Give each its own cell,
    // preserving both the complete grapheme and the position of the ordinary text that follows it.
    if (!singleWidth(CH[i])) {
      g.fillStyle = FOGS[i] ? fogged(COL[i],FOGS[i]) : PAL[COL[i]];
      const block = BLOCK_CELLS.indexOf(CH[i]);
      if (block > 0) drawBlockCell(g, block, x * cw, r * FS); else g.fillText(CH[i],x * cw,r * FS,cw);
      x++; continue;
    }
    const key = COL[i] * 16 + FOGS[i];
    let s = CH[i], x1 = x + 1, end = x1;
    for (; x1 < cols; x1++) {
      const j = r * cols + x1;
      if (blank(j)) { s += ' '; continue; }
      if (COL[j] * 16 + FOGS[j] !== key) break;
      if (!singleWidth(CH[j])) break;
      s += CH[j]; end = x1 + 1;
    }
    g.fillStyle = FOGS[i] ? fogged(COL[i], FOGS[i]) : PAL[COL[i]];
    g.fillText(s.slice(0, end - x), x * cw, r * FS);
    x = x1; // trailing blank cells were already scanned while finding this run
  }
}
