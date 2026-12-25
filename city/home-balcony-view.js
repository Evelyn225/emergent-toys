// ===== the balcony doorway, seen through. Indoors is a room of its own and the balcony is out in the real city, but
// they meet exactly: the room's metres are the city's tenths of a cell, from the wall the French doors are in. So
// whichever side you're on, what shows through the doorway is the real place, drawn from where you'd be standing in it,
// and stepping over changes nothing on the screen (home-balcony.js; the lift does the same: lift-view.js).
let homeBalconyBuf = null;
const homeBalconyInside = { from: null, n: 0, list: null }; // (the furniture that's indoors: what's on the balcony is in the way of looking in)
function homeBalconyIndoorProps(props) {
  const c = homeBalconyInside;
  if (c.from !== props || c.n !== props.length || c.list.some((p, k) => props[c.at[k]] !== p)) {
    c.from = props; c.n = props.length; c.at = [];
    c.list = props.filter((p, k) => { const inside = !((p.box || p).x >= HOME_FRENCH_DOOR.wall) && !p.homeBalconyRail; if (inside) c.at.push(k); return inside; });
  }
  return c.list;
}
// the cells the doorway's in, with nothing nearer in front of it
function homeBalconyDoorCells(out, b) {
  const p = HOME_FRENCH_DOOR, k = out ? 1 : 10, cells = []; // (k: metres in what's being drawn)
  const off = out ? p.wall - px : (px - b.x0) * k, y0 = out ? py : 10 + (py - b.y) * k, up = out ? eye : (eye - b.z) * k;
  if (!(off > 0)) return cells;
  for (let x = 0; x < cols; x++) {
    const cx = 2 * (x + .5) / cols - 1, rx = (dx - dy * tf * cx) * (out ? 1 : -1), ry = dy + dx * tf * cx; if (rx < 1e-6) continue;
    const d = off / rx, y = y0 + ry * d; if (y <= p.start || y >= p.end) continue;
    const top = Math.max(0, Math.ceil(hor - (p.top - up) * projY / d - .5)), bot = Math.min(rows, Math.floor(hor + up * projY / d + .5)), near = d / k * .999 - 1e-4;
    for (let r = top; r < bot; r++) { const i = r * cols + x; if (ZB[i] >= near) cells.push([i]); }
  }
  return cells;
}
function homeBalconyViewThrough() {
  if (dream || freecam || room?.kind !== 'bellehome') return;
  const out = mode === 'room'; if (!out && !homeBalconyActive()) return;
  const b = out ? homeBalconyBounds(homeRecord()) : room.balconyWorld; if (!b || Math.abs(out ? px - 10 : rel(px - b.x0)) > 40) return;
  const cells = homeBalconyDoorCells(out, b); if (!cells.length) return;
  if (homeBalconyBuf?.CH.length !== cols * rows) homeBalconyBuf = coveViewBuffers();
  const B = homeBalconyBuf, was = { CH, COL, BG, ZB, ZBG, FL, FOGS, FOGB, BASE, LAMPL }, R = room, props = R.props, W = out ? CITY : ROOMW, cell = W.cell;
  const kept = [mode, px, py, roofH, amb, vis, eye, dx, dy, tf, projX, projY, hor, lookHit, figFineT, figFineN], wh = { ...WH }, hit = { ...HIT };
  try {
    ({ CH, COL, BG, ZB, ZBG, FL, FOGS, FOGB, BASE, LAMPL } = B);
    const mask = coveWindowMask(cells);
    ZB.fill(0); FL.fill(0); FOGS.fill(0); FOGB.fill(0);
    if (out) { // from indoors you're inside the building: it isn't there on this side of the doorway
      px = b.x0 + (px - HOME_FRENCH_DOOR.wall) / 10; py = b.y + (py - 10) / 10; mode = 'roof'; roofH = b.z;
      W.cell = (x, y) => x < b.x0 ? 0 : cell(x, y);
    } else {
      px = HOME_FRENCH_DOOR.wall + (px - b.x0) * 10; py = 10 + (py - b.y) * 10; mode = 'room';
      W.cell = (x, y) => x >= HOME_FRENCH_DOOR.wall ? 0 : cell(x, y); R.props = homeBalconyIndoorProps(props);
    }
    viewLight(); render(0, true, mask);
  } finally {
    W.cell = cell; R.props = props;
    [mode, px, py, roofH, amb, vis, eye, dx, dy, tf, projX, projY, hor, lookHit, figFineT, figFineN] = kept;
    ({ CH, COL, BG, ZB, ZBG, FL, FOGS, FOGB, BASE, LAMPL } = was);
    Object.assign(WH, wh); Object.assign(HIT, hit);
  }
  const k = out ? 10 : .1;
  for (const [i] of cells) { CH[i] = B.CH[i]; COL[i] = B.COL[i]; BG[i] = B.BG[i]; FOGS[i] = B.FOGS[i]; FOGB[i] = B.FOGB[i]; ZB[i] = B.ZB[i] * k; }
}
