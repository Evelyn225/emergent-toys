// ===== the folded door, from the shop in the backrooms (backroom-shop.js). Hold it up to any wall and press Q: which of your
// homes, if you've more than one, and then it goes on the wall in a square no bigger than a tray, and unfolds: up, up
// again, and across. It opens by itself, and behind it's your hall. E goes in, and that's the door used.
// Till then it's yours: Q takes it down again, and it's back in your bag if you wander off. Only you see it.
const HOUSE_DOOR = { w: 1.04, h: 2.06, leaf: 0.44, top: 1.98, reach: 2.6, near: 2.9, gone: 30, // (metres, all of it; leaf: half the width of the part that opens)
  fly: 0.35, fold: 0.34, wait: 0.3, swing: 0.75 }; // (seconds: out of your hands, each of three folds, a pause, opening)
const HOUSE_DOOR_T = HOUSE_DOOR.fly + HOUSE_DOOR.fold * 3 + HOUSE_DOOR.wait + HOUSE_DOOR.swing;
const HOUSE_DOOR_NOT = new Set(['train', 'lift', 'jail', 'stadium', 'grandhotelheist']);
let houseDoor = null, houseDoorEl = null; // { home, room, at: [x, y] at the foot of it, f: [x, y] out of the wall, z, k: world units to a metre, t, back }
const houseDoorColour = home => ({ home_loft: GREEN, home_belle: BLUE, home_island: CYAN })[home.kind] ?? RED;

// ---- where it'd go: the wall in front of you, slid along a little if there's something in the way. Null: nowhere
function houseDoorSpot() {
  const inside = mode === 'room', k = inside ? 1 : 0.1;
  if (!inside && mode !== 'walk' || !lookHit || lookHit.d > HOUSE_DOOR.reach * k) return null;
  const { mx, my, d } = lookHit, hx = px + Math.cos(a) * d, hy = py + Math.sin(a) * d, ex = Math.abs(rel(hx - Math.round(hx))), ey = Math.abs(rel(hy - Math.round(hy)));
  const flat = ey < ex, f = flat ? [0, rel(py - my - 0.5) < 0 ? -1 : 1] : [rel(px - mx - 0.5) < 0 ? -1 : 1, 0];
  const ground = inside ? 0 : walkGround(worldCoord(hx + f[0] * 0.03), worldCoord(hy + f[1] * 0.03));
  const wall = (x, y) => { const cx = Math.floor(x), cy = Math.floor(y); if (inside) return ROOMW.cell(cx, cy) >= HOUSE_DOOR.h; const c = idx(worldCoord(cx), worldCoord(cy)); return map[c] > ground + HOUSE_DOOR.h * k && !(STY[c] >= 3 && STY[c] <= 6); }; // (not the landmarks)
  const clear = (x, y) => inside ? roomOpen(x, y) : map[idx(worldCoord(Math.floor(x)), worldCoord(Math.floor(y)))] <= ground + 0.02;
  const along = [-f[1], f[0]], face = flat ? Math.round(hy) : Math.round(hx);
  for (const s of [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45, 0.6, -0.6]) {
    const x = (flat ? hx : face) + along[0] * s * k, y = (flat ? face : hy) + along[1] * s * k;
    if ([-0.5, 0, 0.5].every(u => { const qx = x + along[0] * u * k, qy = y + along[1] * u * k; return wall(qx - f[0] * 0.05 * k, qy - f[1] * 0.05 * k) && clear(qx + f[0] * 0.35 * k, qy + f[1] * 0.35 * k); }))
      return { at: inside ? [x, y] : [worldCoord(x), worldCoord(y)], f, z: ground, k };
  }
  return null;
}
// the ones it could be: not the one you're stood in, the nearest first
function houseDoorHomes() {
  const here = mode === 'room' && !room.guestHome ? homeRecord(room) : null;
  return homesNearest().filter(o => o.h !== here).map(o => o.h);
}
// Q, holding it (backroom-shop.js backshopUse)
function houseDoorPress() {
  if (houseDoor) { houseDoor.back = true; houseDoor.t = Math.min(houseDoor.t, HOUSE_DOOR_T); return ['You take the door down.', null]; }
  if (!owned.homes.length) return ['It says to buy a home first.', null];
  const homes = houseDoorHomes(); if (!homes.length) return ['You\'re home.', null];
  if (mode === 'room' && (HOUSE_DOOR_NOT.has(room.kind) || room.extra) || sleep || wanted.busted) return ['Not in here.', null];
  const spot = houseDoorSpot(); if (!spot) return ['It needs a bit of bare wall.', null];
  if (homes.length === 1) { houseDoorPut(homes[0], spot); return ['', null]; }
  houseDoorMenu(homes, spot); return ['', null];
}
function houseDoorPut(home, spot) { houseDoor = { home, room, ...spot, t: 0, back: false, said: 0 }; }

// ---- which home
const houseDoorPlace = h => { const [x, y] = h.door || [h.cell % N + 0.5, Math.floor(h.cell / N) + 0.5]; return h.kind === 'home_island' ? 'Fern Island' : placeTitle(x, y); };
function houseDoorMenu(homes, spot) {
  houseDoorEl ||= panel('housedoor'); houseDoorEl.homes = homes; houseDoorEl.spot = spot;
  showPanel(houseDoorEl, `<h1>Which home?</h1><p class="sub">The door opens once.</p>
    ${homes.map((h, k) => `<button class="item" data-home="${k}"><span class="k">${k < 9 ? k + 1 : ''}</span><span>${ITEMS[h.kind].name}</span><span class="lead"></span><span class="v">${houseDoorPlace(h)}</span></button>`).join('')}
    <p class="hint">${homes.length > 1 ? `1-${Math.min(9, homes.length)}` : '1'} choose &middot; E / Esc cancel</p>`);
  houseDoorEl.onclick = e => { const b = e.target.closest('[data-home]'); if (b) houseDoorChoose(+b.dataset.home); };
}
function houseDoorChoose(k) {
  const { homes, spot } = houseDoorEl; if (!homes[k]) return;
  hidePanel(houseDoorEl); houseDoorPut(homes[k], spot);
}
function houseDoorPanelKey(e) { // (goods-ui.js panelKey asks); true if handled
  if (houseDoorEl?.style.display !== 'flex') return false;
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (e.code === 'Escape' || e.code === 'KeyE') hidePanel(houseDoorEl); else if (n) houseDoorChoose(n[1] - 1);
  return true;
}

// ---- going in
const houseDoorHeld = () => !!houseDoor && heldItem()?.id === 'housedoor'; // (it's on the wall, so it isn't in your hand)
const houseDoorOpen = () => !!houseDoor && !houseDoor.back && houseDoor.t >= HOUSE_DOOR_T;
const houseDoorBusy = () => !!houseDoor && !houseDoorOpen(); // (on its way up or down: E's not for the shop behind it)
function houseDoorNear() {
  const D = houseDoor; if (!houseDoorOpen() || D.room !== room || mode !== (room ? 'room' : 'walk')) return false;
  const x = rel(D.at[0] - px) / D.k, y = rel(D.at[1] - py) / D.k, d = Math.hypot(x, y);
  return d < HOUSE_DOOR.near && (x * Math.cos(a) + y * Math.sin(a)) / (d || 1) > 0.5;
}
const houseDoorPrompt = () => houseDoorNear() ? 'E: go home' : '';
function houseDoorUse() {
  if (houseDoorBusy()) return true;
  if (!houseDoorNear()) return false;
  const home = houseDoor.home, slot = inv.findIndex(it => it.id === 'housedoor'); houseDoor = null;
  if (slot < 0) return false;
  removeInventoryAt(slot);
  hotelAlarm = null; enterOwnHome(home); // (policy-ui.js)
  wakeT = 1; fade = 0.5; saveGame(); say('Home.', 3);
  return true;
}
function stepHouseDoor(dt) {
  const D = houseDoor; if (!D) return;
  if (D.room !== room || mode !== (room ? 'room' : 'walk') || !inv.some(it => it.id === 'housedoor') || !owned.homes.includes(D.home)) { houseDoor = null; return; }
  if (Math.hypot(rel(D.at[0] - px), rel(D.at[1] - py)) > HOUSE_DOOR.gone * D.k) { houseDoor = null; return say('The door\'s back in your bag.', 3); }
  D.t = D.back ? D.t - dt * 1.8 : D.t + dt;
  if (D.t <= 0) { houseDoor = null; return; }
  const { fly, fold, wait } = HOUSE_DOOR, beats = [fly, fly + fold, fly + fold * 2, fly + fold * 3, fly + fold * 3 + wait], n = beats.filter(b => D.t >= b).length; // (each time a panel lands: a bigger one, a deeper knock)
  if (n !== D.said && actx) {
    const at = actx.currentTime, k = Math.min(n, 4);
    if (n > 4 && !D.back) { tone(at, 1450, 0.03, 0.06, 'square'); burst(at + 0.05, 0.5, [filt('bandpass', 420, 5)], 0.09); } // (the latch, and the hinge)
    else { burst(at, 0.05 + k * 0.02, [filt('lowpass', 1500 - k * 260)], 0.14 + k * 0.04); tone(at, 150 - k * 18, 0.1 + k * 0.02, 0.12 + k * 0.02); }
  }
  D.said = n;
}

// ---- drawing it. All of it in the door's own metres: u to your right as you face the wall, n out of the wall, z up
// a flat panel: from p, along A and along B; paint(s, t, front) is its colour at that much of each, or -1 for a hole
function houseDoorPanel(cam, p, A, B, paint) {
  const n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]];
  let c0 = 0, c1 = cols, r0 = 0, r1 = rows; const xs = [], ys = [];
  for (const [s, t] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const q = [0, 1, 2].map(k => p[k] + A[k] * s + B[k] * t - cam.o[k]), depth = q[0] * cam.f[0] + q[1] * cam.f[1]; if (depth < 0.05) { xs.length = 0; break; }
    xs.push(cols / 2 + (q[0] * cam.r[0] + q[1] * cam.r[1]) / depth * projX); ys.push(hor - q[2] / depth * projY);
  }
  if (xs.length === 4) { c0 = Math.max(0, Math.floor(Math.min(...xs))); c1 = Math.min(cols, Math.ceil(Math.max(...xs))); r0 = Math.max(0, Math.floor(Math.min(...ys))); r1 = Math.min(rows, Math.ceil(Math.max(...ys))); }
  const w = [0, 1, 2].map(k => p[k] - cam.o[k]), top = n[0] * w[0] + n[1] * w[1] + n[2] * w[2], AA = A[0] ** 2 + A[1] ** 2 + A[2] ** 2, BB = B[0] ** 2 + B[1] ** 2 + B[2] ** 2;
  for (let c = c0; c < c1; c++) {
    const q = (2 * (c + 0.5) / cols - 1) * tf, u = cam.f[0] + cam.r[0] * q, v = cam.f[1] + cam.r[1] * q;
    for (let r = r0; r < r1; r++) {
      const z = (hor - r - 0.5) / projY, down = n[0] * u + n[1] * v + n[2] * z; if (Math.abs(down) < 1e-6) continue;
      const t = top / down, i = r * cols + c; if (t < 0.05 || t * cam.k >= ZB[i]) continue;
      const x = u * t - w[0], y = v * t - w[1], h = z * t - w[2], S = (x * A[0] + y * A[1] + h * A[2]) / AA, V = (x * B[0] + y * B[1] + h * B[2]) / BB;
      if (S < 0 || S >= 1 || V < 0 || V >= 1) continue;
      const col = paint(S, V, down < 0, [u, v, z], t); if (col < 0) continue;
      BG[i] = col; set(i, ' ', 0); ZB[i] = t * cam.k; FL[i] = 0; NOGLOW[i] = 0;
    }
  }
}
// the outside of it at (u, z): a white frame, four panels, a brass knob, and the creases where it folds
function houseDoorFace(u, z, base, lit, fp, creased) {
  const e = Math.abs(u), H = HOUSE_DOOR, near = (v, w) => Math.abs(v) < Math.max(w, fp * 0.5);
  if (e > H.leaf || z > H.top) return C(WHITE, (e < H.leaf + 0.02 && z < H.top + 0.02 ? 6 : 10) * lit);
  if (Math.hypot(u - 0.34, z - 1.02) < Math.max(0.035, fp * 0.6)) return C(YEL, 13 * lit);
  if (creased && (near(u, 0.006) || near(z - H.h / 4, 0.006) || near(z - H.h / 2, 0.006))) return C(base, 3 * lit);
  const pu = Math.abs(e - 0.2), low = z < 0.98, pz = Math.abs(z - (low ? 0.54 : 1.5)), hz = low ? 0.32 : 0.36;
  if (pu < 0.13 && pz < hz) return C(base, (pu > 0.105 || pz > hz - 0.025 ? 4 : 7.5) * lit);
  return C(base, 6.3 * lit);
}
// through it: your hall, lamp on. The ray carries on past the wall into a room that isn't there
function houseDoorHall(o, d, open, base, fp) {
  const H = HOUSE_DOOR; let best = Infinity, col = C(BLACK, 0);
  const hit = (t, fn) => { if (t > 1e-4 && t < best) { const u = o[0] + d[0] * t, n = -(o[1] + d[1] * t), z = o[2] + d[2] * t, c = fn(u, n, z); if (c !== null) { best = t; col = c; } } };
  const W = 0.8, deep = 2.6, high = 2.4, glow = (u, n, z) => 0.55 + 0.6 * Math.max(0, 1 - Math.hypot(u - 0.45, n - 2.2, z - 1.25) / 2.6);
  const wall = (u, n, z) => Math.abs(u) > W + 0.01 || n > deep + 0.01 || n < 0 || z < 0 || z > high ? null : z < 0.12 ? C(WHITE, 8 * glow(u, n, z)) : C(WARM, 7 * glow(u, n, z));
  if (d[0]) { hit((W - o[0]) / d[0], wall); hit((-W - o[0]) / d[0], wall); }
  if (d[1]) hit((-deep - o[1]) / d[1], (u, n, z) => { // the far end: a picture, a table, a lamp
    if (Math.abs(u) > W) return null;
    if (Math.hypot(u - 0.45, (z - 1.22) * 1.2) < 0.17) return C(WARM, 15);
    if (Math.abs(u - 0.45) < 0.025 && z > 0.8 && z < 1.1) return C(YEL, 8);
    if (Math.abs(u - 0.45) < 0.32 && z < 0.8) return z > 0.75 || Math.abs(Math.abs(u - 0.45) - 0.28) < 0.03 ? C(BRICK, 6) : C(WARM, 5);
    if (Math.abs(u + 0.32) < 0.26 && Math.abs(z - 1.45) < 0.2) return Math.abs(u + 0.32) > 0.22 || Math.abs(z - 1.45) > 0.16 ? C(BRICK, 5) : z < 1.42 + Math.sin(u * 14) * 0.03 ? C(GREEN, 7) : C(CYAN, 9);
    return wall(u, deep, z);
  });
  if (d[2]) {
    hit(-o[2] / d[2], (u, n, z) => Math.abs(u) > W || n < 0 || n > deep ? null : Math.abs(u) < 0.42 && n > 0.35 && n < 2.2 ? C(base, (Math.abs(u) > 0.36 || n < 0.43 || n > 2.12 ? 9 : 5) * glow(u, n, 0)) : C(BRICK, (fract(u * 7) < 0.08 + fp * 3 ? 4 : 5.6) * glow(u, n, 0)));
    hit((high - o[2]) / d[2], (u, n) => Math.abs(u) > W || n < 0 || n > deep ? null : C(WHITE, 7 * glow(u, n, high)));
  }
  const c = Math.cos(open), s = Math.sin(open), under = d[0] * s + d[1] * c; // the door itself, swung in on its left-hand hinges
  if (Math.abs(under) > 1e-6) hit(-((o[0] + H.leaf) * s + o[1] * c) / under, (u, n, z) => {
    const w = (u + H.leaf) * c + n * s; if (w < 0 || w > H.leaf * 2 || z < 0 || z > H.top) return null;
    return houseDoorFace(w - H.leaf, z, base, 0.75, fp, false);
  });
  return col;
}
function drawHouseDoor() {
  const D = houseDoor; if (!D || D.room !== room || (mode === 'room') !== !!D.room) return;
  const H = HOUSE_DOOR, { f, k } = D, right = [-f[1], f[0]].map(v => -v), x = rel(px - D.at[0]) / k, y = rel(py - D.at[1]) / k;
  const own = (vx, vy) => [vx * right[0] + vy * right[1], vx * f[0] + vy * f[1]];
  const cam = { o: [...own(x, y), (eye - D.z) / k], f: own(dx, dy), r: own(-dy, dx), k };
  const base = houseDoorColour(D.home), lit = D.room ? 0.95 : 0.4 + 0.6 * clamp(amb, 0, 1), dist = Math.hypot(x, y), fp = dist / projY, off = 0.02, half = H.w / 2, q = H.h / 4;
  const face = (u, z) => houseDoorFace(u, z, base, lit, fp, D.t < H.fly + H.fold * 3 + H.wait), back = (s, t) => C(BRICK, (Math.min(s, 1 - s) < 0.05 || Math.min(t, 1 - t) < 0.04 ? 3 : 5) * lit);
  const go = b => { const v = clamp((D.t - b) / H.fold, 0, 1); return v * v * Math.PI; }; // (each fold slow off the wall, then slaps down)
  if (D.t < H.fly) { // out of your hands, square, turning flat to the wall
    const v = clamp(D.t / H.fly, 0, 1), e = v * v * (3 - 2 * v), from = [cam.o[0] + cam.f[0] * 0.6, cam.o[1] + cam.f[1] * 0.6, cam.o[2] - 0.3], to = [-half / 2, off, q / 2], size = 0.55 + 0.45 * e;
    const mid = from.map((p, n) => p + (to[n] - p) * e);
    return houseDoorPanel(cam, [mid[0] - half / 2 * size, mid[1], mid[2] - q / 2 * size], [half * size, 0, 0], [0, 0, q * size], (s, t) => back(s, t));
  }
  const one = go(H.fly), two = go(H.fly + H.fold), three = go(H.fly + H.fold * 2), up = one < Math.PI ? 1 : two < Math.PI ? 2 : 4; // (quarters of it that are up)
  const flap = (z, tall, an) => houseDoorPanel(cam, [-half, off + 0.004, z], [half, 0, 0], [0, Math.sin(an) * tall, -Math.cos(an) * tall], (s, t, away) => an > Math.PI / 2 ? face(-half + s * half, z + t * tall) : back(s, t));
  if (three < Math.PI) {
    houseDoorPanel(cam, [-half, off, 0], [half, 0, 0], [0, 0, q * up], (s, t) => face(-half + s * half, t * q * up));
    if (up === 1) flap(q, q, one); else if (up === 2) flap(q * 2, q * 2, two);
    else houseDoorPanel(cam, [0, off + 0.004, 0], [-Math.cos(three) * half, Math.sin(three) * half, 0], [0, 0, H.h], (s, t) => three > Math.PI / 2 ? face(s * half, t * H.h) : back(s, t));
    return;
  }
  const v = clamp((D.t - H.fly - H.fold * 3 - H.wait) / H.swing, 0, 1), open = v * v * (3 - 2 * v) * 1.75;
  houseDoorPanel(cam, [-half, off, 0], [H.w, 0, 0], [0, 0, H.h], (s, t, _, d, along) => {
    const u = -half + s * H.w, z = t * H.h; if (!open || Math.abs(u) > H.leaf || z > H.top) return face(u, z);
    return houseDoorHall([cam.o[0] + d[0] * along, 0, cam.o[2] + d[2] * along], d, open, base, fp);
  });
}
DENSE.housedoor = () => sculptSurface(30, 18, (x, y) => { // folded up, the knob on the outside, string round it
  if (Math.abs(x) > 6.2 || Math.abs(y) > 6.8) return null;
  if (Math.abs(x) < .35 || Math.abs(y) < .35) return ['+', C(WARM, 11)];
  if (Math.hypot(x - 3.6, y - 3) < 1.1) return ['o', C(YEL, 13)];
  if (Math.abs(x) > 5.4 || Math.abs(y) > 6) return ['#', C(WHITE, 11)];
  return ['#', C(RED, Math.abs(Math.abs(x) - 3) < 1.6 && Math.abs(Math.abs(y) - 3.2) < 1.8 ? 8 : 6)];
});
