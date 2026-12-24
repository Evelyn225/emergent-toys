// Roads and pavements as surfaces (pass 16). City units: 1 = 10 m. The street
// used to be a '.' dither on every other cell with ',' pavements, '=' crossings
// and dashes; now it is colour. Asphalt has a faint, filtered grain; pavements
// are 60 cm slabs whose joints thin out with distance; a kerb line runs along
// the pavement edge; the centre dashes and zebra stripes are paint that settles
// to a tint once a cell is wider than a stripe, so they don't break up far off.
// Returns [base, level] for the cell's background, or null to leave the cell to
// the old painter (bridges: pass 17).
const ROAD_SURFACE = { kerb: .3, kerbW: .016, slab: .06, joint: .0035, centreW: .06, dash: .5, stripe: .25 };
// a stripe or line's coverage of a cell: dist from its middle, w its width, fp the cell's footprint
const roadLine = (dist, w, fp) => clamp((w / 2 - dist) / Math.max(fp, 1e-4) + .5, 0, 1) * Math.min(1, w / Math.max(fp, w));
// the share of a repeating band (period p, filled for `fill` of it) a cell covers, filtered to its average far off
function roadBands(u, p, fill, fp) {
  const f = fract(u / p), cov = clamp((fill * p / 2 - Math.min(f, 1 - f) * p) / Math.max(fp, 1e-4) + .5, 0, 1), far = clamp(fp / (p * .5), 0, 1);
  return cov * (1 - far) + fill * far;
}
const roadDark = () => .4 + .6 * day;
// ---- the Texture distance setting. A brick or a blade of grass is soon smaller than a cell, and drawn anyway it breaks
// up into stripes that crawl as you walk. So past there the pattern grows: drawn at twice its size, then four times, so
// it's never finer than the cells, and its joints never thinner than one
// how many times its size a pattern `size` across is drawn to stay `cells` cells wide; 0 past `most`, its biggest size
function texScale(size, fp, most, cells = 3) {
  let s = 1;
  while (size * s < fp * cells) if (size * (s *= 2) > most * 1.001) return 0;
  return s;
}
// a groove kept a cell wide for as long as the pattern itself can be made out
const farGroove = (u, period, width, fp) => coveGroove(u, period, texReach() > 1 && period >= fp * 3 ? Math.max(width, fp) : width, fp);
// how much of the ground a cell takes in at (wx, wy), east-west and north-south. (Looking along it, a row covers far
// more than a column does, so a line running away from you stays fine where one running across has long blurred)
const FOOT = { x: 0, y: 0 };
function groundFoot(wx, wy) {
  const ex = Math.abs(rel(wx - px)), ey = Math.abs(rel(wy - py)), len = Math.max(Math.hypot(ex, ey), 1e-4), d = Math.max(len, groundFootprintNear);
  const col = d / projX, row = Math.max(col, d * d / (Math.max(.001, Math.abs(eye)) * projY));
  FOOT.x = Math.max(ex / len * row, col); FOOT.y = Math.max(ey / len * row, col);
}
// the joints of paving `period` square, as the greater of the two ways across it; far off, each a cell wide its own way
function pavingJoints(wx, wy, u, v, period, width, fp) {
  if (texReach() < 2) return Math.max(coveGroove(u, period, width, fp), coveGroove(v, period, width, fp));
  groundFoot(wx, wy);
  return Math.max(farGroove(u, period, width, FOOT.x), farGroove(v, period, width, FOOT.y));
}
// the fine grain of the ground, 0 to 1: flecks nx and ny to the unit, each way grown by itself to cover a cell or two
const GRAIN = { near: .7, cells: 1.5 };
function groundGrain(wx, wy, nx, ny, seed) {
  groundFoot(wx, wy);
  while (nx * FOOT.x * GRAIN.cells > 1) nx *= .5;
  while (ny * FOOT.y * GRAIN.cells > 1) ny *= .5;
  return hash(Math.floor(wx * nx), Math.floor(wy * ny), seed);
}
// how strongly it shows there: all of it, then away to nothing at the end of the setting's reach
function groundFine(wx, wy) {
  const far = GRAIN.near * texReach();
  return clamp((far - Math.hypot(rel(wx - px), rel(wy - py))) / (far * .4), 0, 1);
}
function roadSurface(wx, wy, road, lx, ly, bx, by, d, L) {
  const S = ROAD_SURFACE, fp = homeBalconyPavingFootprint(d, eye);
  L *= roadDark(); // (darker at night, so the lamps' pools show)
  // repairs: now and then a newer, darker patch cut into the lane, or a utility trench filled across it; their edges
  // show up close, the patch settles toward the road's own tone far off
  const pu = Math.floor(wx / .4), pv = Math.floor(wy / .4), ph = hash(pu, pv, 1901), fineP = clamp(1 - fp / .03, 0, 1);
  const pfx = fract(wx / .4), pfy = fract(wy / .4), inPatch = ph > .82 && pfx > .2 && pfx < .2 + .3 * hash(pu, pv, 1902) + .2 && pfy > .3 && pfy < .55;
  const trench = ph < .06 && Math.abs(fract(wx / .4 + wy / .4 * .02) - .5) < .025;
  const asphalt = (shade = 0) => [GRAY, L * (.3 + shade - (inPatch || trench ? .045 * (.4 + .6 * fineP) : 0))];
  const pavement = () => { // slabs in a running bond, joints filtered
    const s = texReach() > 1 ? texScale(S.slab, fp, S.slab * texReach()) || 1 : 1, slab = S.slab * s;
    const j = pavingJoints(wx, wy, wx, wy + (Math.floor(wx / slab) & 1) * slab / 2, slab, S.joint * s, fp);
    return [GRAY, L * (.44 - j * .18)];
  };
  if (road === 3) { // intersection: crosswalks across the streets that come in, plain pavement at the corners where none does
    const n = ly < 0.3 ? vseg(bx, by - 1) : ly > 1.7 ? vseg(bx, by) : -1, w = lx < 0.3 ? hseg(bx - 1, by) : lx > 1.7 ? hseg(bx, by) : -1;
    if (n === 0 || w === 0) return pavement();
    if (n === 1 || w === 1) { const z = roadBands(n === 1 ? lx : ly, S.stripe, .5, fp); return z > .5 ? [WHITE, L * (.25 + .4 * z)] : asphalt(z * .25); }
    return asphalt();
  }
  if (road === 1 && onBridge(bx, by)) return null;
  const e = road === 1 ? lx : ly, along = road === 1 ? wy : wx, edge = Math.min(e, 2 - e);
  if (edge < S.kerb - S.kerbW / 2) return pavement();
  if (roadLine(Math.abs(edge - S.kerb + S.kerbW / 2), S.kerbW, fp) > .5 || edge < S.kerb) return [GRAY, L * .62]; // the kerbstones
  // the centre line: dashes up close, a faint continuous tint where a cell spans several of them
  const centre = roadLine(Math.abs(e - 1), S.centreW, fp) * roadBands(along + S.dash / 4, S.dash, .5, fp);
  if (centre > .5) return [YEL, L * .55];
  return asphalt(centre * .2);
}
// plazas and the waterfront: 5 m flagged paving, its joints filtered
function plazaSurface(wx, wy, lx, ly, d, L) {
  L *= roadDark();
  const fp = homeBalconyPavingFootprint(d, eye), j = pavingJoints(wx, wy, lx, ly, .5, .03, fp);
  return [GRAY, L * (.4 - j * .15)];
}
