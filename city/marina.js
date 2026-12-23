// ===== boats, drawn as real 3D boxes (drawBox) so they look right from any side and you can sail right up to them:
// a hull with a stepped bow and a waterline, and on top whatever that kind of boat carries (a windscreen and an
// outboard, a cabin and a mast with two sails, a wheelhouse and funnel, two decks of windows). Used for the boats going
// round the bay, the ones in the marina, and the one you're at the helm of. Also: the marina office and its board.
const BOW_SLICES = 6;
// ---- wakes: where each moving boat's stern has been lately, laid on the water (floorBaseCell asks wakeAt): two arms of
// foam spreading out behind it at the angle wakes make, churned white water close behind, all of it fading. A trail
// follows the boat's actual path, round its turns. { b, pts: [{ x, y, t, v, hw }], bb: [x0, y0, x1, y1] }
const WAKE_LIFE = 4.5, WAKE_STEP = 0.14, wakes = [];
function trailWake(b, x, y, hw, moving) {
  let w = wakes.find(o => o.b === b);
  if (!w) { if (moving < 0.05) return; wakes.push(w = { b, pts: [] }); }
  const last = w.pts[w.pts.length - 1];
  if (moving >= 0.05 && (!last || T - last.t > WAKE_STEP)) {
    if (last) { x = last.x + rel(x - last.x); y = last.y + rel(y - last.y); } // (unwrapped, so a trail across the world's edge stays in one piece)
    const v = last ? Math.min(1.5, Math.hypot(x - last.x, y - last.y) / Math.max(0.01, T - last.t)) : 0.3;
    w.pts.push({ x, y, t: T, v, hw, s: moving });
  }
  while (w.pts.length && T - w.pts[0].t > WAKE_LIFE) w.pts.shift();
  if (!w.pts.length) { wakes.splice(wakes.indexOf(w), 1); return; }
  const pad = 0.6;
  w.bb = [Math.min(...w.pts.map(p => p.x)) - pad, Math.min(...w.pts.map(p => p.y)) - pad, Math.max(...w.pts.map(p => p.x)) + pad, Math.max(...w.pts.map(p => p.y)) + pad];
}
// every frame, seen or not (a trail laid only while she's drawn dies whenever you look away): the bay boats going
// round, and the one you're driving
function stepWakes() {
  if(oceanFrozen()){wakes.length=0;return;}
  const stern = (b, x, y, hx, hy, moving) => { const { hl, hw } = BOAT_KINDS[b.kind]; trailWake(b, worldCoord(x - hx * hl * 0.9), worldCoord(y - hy * hl * 0.9), hw, moving); };
  for (const b of boats) {
    const p = boatAt(b, T);
    if (Math.hypot(rel(p.x - px), rel(p.y - py)) > vis + 4) continue; // (out past sight: and so slow her trail's under a cell)
    const q = boatAt(b, T + 0.3), hx = rel(q.x - p.x), hy = rel(q.y - p.y), n = Math.hypot(hx, hy) || 1;
    stern(b, p.x, p.y, hx / n, hy / n, 0.6);
  }
  for (const b of fleet) stern(b, b.x, b.y, b.hx, b.hy, b === sea ? clamp(Math.abs(b.v) / 0.8, 0, 1) : 0);
  if(FERRY.cycle)for(let id=0;id<FERRY.count;id++) {
    const ship=ferryShip(id);if(Math.hypot(ship.x-px,ship.y-py)>vis+4)continue;
    trailWake('island-ferry:'+id,ship.x-ship.c*FERRY.hl,ship.y-ship.s*FERRY.hl,FERRY.hw,ship.stopped?0:.85);
  }
}
// how much foam at (wx, wy): 0 none; and whether it's one of the arms (else the churn down the middle). foot: how much
// water the screen cell covers there, so a far arm still lands on a whole cell instead of flickering between them
const WAKE_HIT = { k: 0, arm: false };
function wakeAt(wx, wy, foot = 0) {
  WAKE_HIT.k = 0;
  for (const w of wakes) {
    const [x0, y0, x1, y1] = w.bb, qx = x0 + rel(wx - x0), qy = y0 + rel(wy - y0);
    if (qx < x0 || qx > x1 || qy < y0 || qy > y1) continue;
    for (let n = w.pts.length - 1; n > 0; n--) {
      const p = w.pts[n], q = w.pts[n - 1], ex = q.x - p.x, ey = q.y - p.y, l2 = ex * ex + ey * ey || 1e-6;
      const f = clamp(((qx - p.x) * ex + (qy - p.y) * ey) / l2, 0, 1), d = Math.hypot(qx - p.x - ex * f, qy - p.y - ey * f);
      const age = T - (p.t + (q.t - p.t) * f), v = p.v + (q.v - p.v) * f, life = 1 - age / WAKE_LIFE;
      if (life <= 0) break;
      const spread = p.hw * 0.7 + age * v * 0.36, band = Math.max(0.03 + age * 0.014, foot * 0.6); // (the arms open at about 20 degrees off its track)
      const arm = Math.max(0, 1 - Math.abs(d - spread) / band) * life * p.s;
      const cw = Math.max(p.hw * 0.6, foot * 0.6), churn = d < cw && age < 1.2 ? (1 - d / cw) * (1 - age / 1.2) * p.s : 0;
      if (arm > WAKE_HIT.k) { WAKE_HIT.k = arm; WAKE_HIT.arm = true; }
      if (churn > WAKE_HIT.k) { WAKE_HIT.k = churn; WAKE_HIT.arm = false; }
    }
  }
  return WAKE_HIT.k;
}
// ---- rotor wash: a helicopter hovering low over open water pushes the sea flat under it, rings of ripples run out
// from there and spray kicks up where they start. Fades out by WASH.H up (25 m) and as the rotor spins down; the
// higher it hovers the wider the patch. Built every frame (stepWash), read cell by cell (rotorWashAt, from washCell).
const WASH = { H: 2.5, speed: 0.55 }, washers = [], WASH_HIT = { flat: 0, ring: 0, trough: 0, spray: 0, calm: 0 };
function stepWash() {
  washers.length = 0;
  if (oceanFrozen()) return;
  for (const a of aircraft) {
    if (!PLANE_TYPES[a.type]?.heli || a.ditched || !(a.rotor > 0.05)) continue;
    const s = a.rotor * clamp(1 - a.z / WASH.H, 0, 1);
    if (s > 0.04 && seaAt(a.x, a.y)) washers.push({ x: a.x, y: a.y, s, R: 1.3 + a.z * 0.6, lam: 0.2 + a.z * 0.04 });
  }
}
// (wx, wy) on open water; foot: how much water the screen cell covers. Fills WASH_HIT: flat (the beaten-down disc
// under the rotor), ring / trough (on a ripple's crest / in the dip after it), spray (thrown white), calm (how much of
// the sea's own chop it beats down), each 0..1; returns the strongest
function rotorWashAt(wx, wy, foot = 0) {
  WASH_HIT.flat = WASH_HIT.ring = WASH_HIT.trough = WASH_HIT.spray = WASH_HIT.calm = 0;
  for (const w of washers) {
    const dx = rel(wx - w.x), dy = rel(wy - w.y), r = Math.hypot(dx, dy);
    if (r >= w.R) continue;
    const q = r / w.R, s = w.s, ang = Math.atan2(dy, dx);
    const flat = s * clamp(1 - q / 0.3, 0, 1);
    // rings: crests running outward, a little out of round, strongest just past the flat disc and dying at the rim
    const wob = (noise(Math.cos(ang) * 3 + T * 0.4, Math.sin(ang) * 3, 141) - 0.5) * w.lam * 0.8;
    const ph = (r + wob - T * WASH.speed) / w.lam * TAU, c = Math.cos(ph), crest = Math.max(0, c) ** 2;
    const env = smooth(clamp((q - 0.12) / 0.18, 0, 1)) * (1 - q) ** 1.2 * 1.5, sharp = clamp(1 - foot / (w.lam * 0.45), 0, 1);
    const ring = s * crest * env * sharp, trough = s * Math.max(0, -c) * env * sharp; // (too far to make out a ripple: no ripple)
    // spray: white flecks flung off the edge of the disc, flickering
    const fleck = noise(wx * 34 + T * 5, wy * 34 - T * 4, 142), band = Math.max(0, 1 - Math.abs(q - 0.2) / 0.12);
    const spray = fleck > 1 - 0.4 * s * band ? s * band : 0;
    if (flat > WASH_HIT.flat) WASH_HIT.flat = flat;
    if (ring > WASH_HIT.ring) WASH_HIT.ring = ring;
    if (trough > WASH_HIT.trough) WASH_HIT.trough = trough;
    const calm = s * smooth(clamp((1 - q) / 0.45, 0, 1)); // (how much of the sea's own chop is beaten down: all of it in the middle, fading out to the rim)
    if (calm > WASH_HIT.calm) WASH_HIT.calm = calm;
    if (spray > WASH_HIT.spray) WASH_HIT.spray = spray;
  }
  return Math.max(WASH_HIT.calm, WASH_HIT.ring, WASH_HIT.spray);
}
const boatBob = (x, y) => oceanFrozen() ? 0 : Math.sin(T * 1.3 + x * 3 + y * 2) * 0.0035;
// b: { kind, col }. (vx, vy) relative to you, (hx, hy) the way the bow points. moving: 0..1 how hard it's going (a wake)
function drawBoat3D(b, vx, vy, hx, hy, moving = 0) {
  const k = BOAT_KINDS[b.kind], { hl, hw, fb } = k, z = boatBob(vx + px, vy + py), lit = Math.max(night, overcast * 0.5);
  if (Math.hypot(vx, vy) > vis + hl) return;
  const part = (u, phl, phw, z0, z1, shade, v = 0) => drawBox(boxAt(vx + hx * u - hy * v, vy + hy * u + hx * v, hx, hy, phl, phw, z0 + z, z1 + z), shade);
  const hullCol = b.col ?? WHITE, deck = b.kind === 'tug' || b.kind === 'ferry' ? GRAY : b.kind === 'sail' || b.kind === 'sailboat' ? BRICK : WHITE;
  // the hull: sides in its colour, a white rail along the top, a dark band at the waterline with a little wash
  const hull = (top, stern) => (i, t, L) => {
    const f = HIT.face, w = HIT.w - z;
    if (f === 6) return false;
    if (stern && f === 2 && b.name && w > 0.012 && w < top - 0.007) { // her name across the transom
      BG[i] = C(hullCol, (1.4 + L * 0.45) * shadeFace(f));
      const word=b.name.toUpperCase();
      const ch=worldText(word,HIT.v,HIT.w,t,i,vx-hx*hl,vy-hy*hl,z+top*.5,-hy,hx,2*hw/(word.length+2),Math.min(.025,top*.4));
      return set(i, ch, C(hullCol === WHITE || hullCol === YEL ? BLUE : WHITE, Math.max(L, 9))), true;
    }
    if (f === 5) { BG[i] = C(deck, 1.5 + L * 0.35 - (deck === BRICK ? roadBands(HIT.u, .025, .15, t / projY) * .6 : 0)); return set(i, ' ', 0), true; } // the deck (teak in planks, the seams filtered)
    BG[i] = C(hullCol, (1.4 + L * 0.45) * (f <= 2 ? 0.75 : shadeFace(f)) * (w < top * 0.4 ? 0.7 : 1)); // (darker low down, where she curves under)
    if (w < 0.01) { BG[i] = moving && hash(Math.floor(HIT.u * 60 - T * 9), 1, 1501) > 0.5 ? C(WHITE, 5 + L * .3) : C(b.kind === 'ferry' ? BLUE : GRAY, 1 + L * 0.15); return set(i, ' ', 0), true; } // the boot-top, the water breaking white along it underway
    if (w > top - 0.007) { BG[i] = C(hullCol === WHITE ? GRAY : WHITE, 2.4 + L * .35 + (w > top - .003 ? .6 : 0)); return set(i, ' ', 0), true; } // the rubbing strake along the gunwale, lit on top
    if (b.kind === 'tug' && w > 0.015 && w < 0.03) { const fu = fract(HIT.u * 9) - 0.5, dr = Math.hypot(fu / 9, w - .0225); if (dr < .0085) { BG[i] = C(dr < .004 ? GRAY : BLACK, dr < .004 ? 1.2 : 0); return set(i, ' ', 0), true; } } // old tyres for fenders, round, a hole in each
    if ((b.kind === 'cruiser' || b.kind === 'speedboat') && Math.abs(w - top * 0.55) < 0.005) { BG[i] = C(hullCol === BLUE ? WHITE : BLUE, 3 + L * .35); return set(i, ' ', 0), true; } // a go-faster stripe
    return set(i, ' ', 0), true;
  };
  // the hull, in slices so it curves: a transom at the stern (her name on it), the body, then the bow narrowing to a
  // point and rising a little (the sheer) in BOW_SLICES steps along a curve
  part(-hl * 0.95, hl * 0.05, hw * 0.93, 0, fb, hull(fb, true));
  part(-hl * 0.35, hl * 0.55, hw, 0, fb, hull(fb));
  for (let k = 0; k < BOW_SLICES; k++) {
    const t0 = k / BOW_SLICES, t1 = (k + 1) / BOW_SLICES, tm = (t0 + t1) / 2, u0 = hl * (0.2 + 0.8 * t0), u1 = hl * (0.2 + 0.8 * t1);
    const top = fb * (1 + 0.28 * tm * tm);
    part((u0 + u1) / 2, (u1 - u0) / 2 + 0.002, hw * Math.max(0.12, Math.sqrt(1 - tm ** 1.7)), 0, top, hull(top));
  }
  const glass = (frame) => (i, t, L) => { // windows: dark by day with a glint, lit up warm after dark
    const f = HIT.face;
    if (f === 5 || f === 6) { BG[i] = C(WHITE, 1.5 + L * 0.35); return set(i, ' ', 0), true; }
    if (frame(f)) { BG[i] = C(WHITE, (1.5 + L * 0.4) * shadeFace(f) - .4); return set(i, ' ', 0), true; } // its frame
    BG[i] = lit > 0.3 ? C(WARM, 2 + lit * 5) : C(CYAN, 1 + L * 0.12 + (hash(Math.floor(HIT.u * 30), Math.floor(HIT.w * 40), 1503) > 0.85 ? 1.5 : 0)); // a glint of sky
    return set(i, ' ', 0), true;
  };
  const cabin = (wy0, wy1, ports) => (i, t, L) => { // white sides, a band of windows (or round portholes)
    const f = HIT.face, w = HIT.w - z;
    BG[i] = C(WHITE, (1.5 + L * 0.42) * shadeFace(f));
    if (f === 5) { BG[i] = C(WHITE, 1.5 + L * .42 - roadBands(HIT.u, .05, .1, t / projY) * .5); return set(i, ' ', 0), true; } // the cabin top, its seams
    if (w > wy0 && w < wy1 && f !== 6) {
      if (ports) { const pu = fract(HIT.u * ports + (f <= 2 ? HIT.v * ports : 0)) - 0.5, pw = (w - (wy0 + wy1) / 2) / (wy1 - wy0), pr = Math.hypot(pu, pw); if (pr < .3) BG[i] = pr > .22 ? C(GRAY, 3 + L * .3) : lit > 0.3 ? C(YEL, 6 + lit * 6) : C(CYAN, 1.2 + L * .15 + (pw > 0 ? .6 : 0)); return set(i, ' ', 0), true; } // round portholes in brass rings
      BG[i] = Math.abs(fract(HIT.u * 12) - 0.5) < 0.06 ? C(WHITE, (1.5 + L * .4) * shadeFace(f) - .4) : lit > 0.3 ? C(WARM, 2 + lit * 5) : C(CYAN, 1 + L * 0.12 + (w > (wy0 + wy1) / 2 ? .5 : 0)); // the window band, its mullions
      return set(i, ' ', 0), true;
    }
    return set(i, ' ', 0), true;
  };
  const solidCol = (col, top) => (i, t, L) => { BG[i] = C(col, (1.3 + L * 0.4) * shadeFace(HIT.face) + (top && HIT.w - z > top ? .6 : 0)); return set(i, ' ', 0), true; }; // (top: its cowling's lid, lit)
  if (b.kind === 'speedboat') {
    part(hl * 0.12, 0.012, hw * 0.85, fb, fb + 0.035, glass(f => f <= 2 ? false : true)); // the windscreen
    part(-hl * 0.25, hl * 0.25, hw * 0.65, fb, fb + 0.018, (i, t, L) => { BG[i] = C(hullCol === RED ? WHITE : RED, (1.4 + L * 0.4) * shadeFace(HIT.face)); if (HIT.face === 5 && fract(HIT.u * 25) < 0.2) BG[i] = C(WHITE, 3 + L * .3); return set(i, ' ', 0), true; }); // the seats, their piping
    part(-hl - 0.012, 0.014, 0.025, 0.005, fb + 0.035, solidCol(GRAY, fb + 0.025)); // the outboard
  } else if (b.kind === 'sail' || b.kind === 'sailboat') {
    const mastU = hl * 0.18, mastTop = fb + 0.95;
    part(-hl * 0.05, hl * 0.32, hw * 0.65, fb, fb + 0.04, cabin(fb + 0.012, fb + 0.03, 10));
    part(mastU, 0.006, 0.006, fb + 0.04, mastTop, (i, t, L) => (BG[i] = HIT.w - z > mastTop - 0.02 && lit > 0.3 ? C(WHITE, 15) : C(GRAY, (1.6 + L * .35) * shadeFace(HIT.face)), set(i, ' ', 0), true)); // the mast, a white light on top at night
    const sail = (u0, u1, z0, z1, aft) => { // a triangle: the mainsail tapers back from the mast, the jib forward to the bow
      const half = (u1 - u0) / 2;
      part((u0 + u1) / 2, half, 0.004, z0, z1, (i, t, L) => { // (HIT.u is from the box's middle)
        const h = (HIT.w - z - z0) / (z1 - z0), q = aft ? (half - HIT.u) / (2 * half) : (HIT.u + half) / (2 * half);
        if (q > 1 - h) return false; // outside the triangle: see-through
        BG[i] = C(WHITE, (2 + L * 0.5) * (HIT.face === 3 ? 1 : 0.85));
        if (Math.abs(fract(h * 7) - 0.5) < 0.06) BG[i] = C(WHITE, (1.6 + L * 0.4) * (HIT.face === 3 ? 1 : 0.85)); // the panel seams across the sail
        return set(i, ' ', 0), true;
      });
    };
    sail(mastU - hl * 0.85, mastU - 0.008, fb + 0.07, mastTop - 0.04, true);
    sail(mastU + 0.008, hl * 0.97, fb + 0.03, mastTop - 0.1, false);
    part(mastU - hl * 0.42, hl * 0.43, 0.006, fb + 0.055, fb + 0.065, solidCol(GRAY)); // the boom
  } else if (b.kind === 'cruiser') {
    part(-hl * 0.05, hl * 0.5, hw * 0.82, fb, fb + 0.07, cabin(fb + 0.03, fb + 0.058, 0));
    part(hl * 0.42, 0.015, hw * 0.8, fb + 0.01, fb + 0.065, glass(f => f >= 3)); // the windscreen at the front of the cabin
    part(-hl * 0.18, hl * 0.22, hw * 0.65, fb + 0.07, fb + 0.1, glass(f => f >= 3 && Math.abs(fract(HIT.u * 8) - 0.5) < 0.1)); // the flybridge
  } else if (b.kind === 'tug') {
    part(hl * 0.1, 0.09, hw * 0.7, fb, fb + 0.1, cabin(fb + 0.06, fb + 0.09, 0)); // the wheelhouse
    part(-hl * 0.3, 0.028, 0.028, fb, fb + 0.17, (i, t, L) => { BG[i] = HIT.w - z > fb + 0.15 ? C(GRAY, 0.6) : C(YEL, (1.6 + L * 0.4) * shadeFace(HIT.face)); return set(i, ' ', 0), true; }); // the funnel
  } else if (b.kind === 'ferry') {
    part(-hl * 0.05, hl * 0.8, hw * 0.92, fb, fb + 0.07, cabin(fb + 0.025, fb + 0.05, 14));
    part(-hl * 0.1, hl * 0.55, hw * 0.8, fb + 0.07, fb + 0.13, cabin(fb + 0.09, fb + 0.115, 14));
    part(hl * 0.38, 0.07, hw * 0.85, fb + 0.13, fb + 0.17, cabin(fb + 0.14, fb + 0.165, 0)); // the bridge
    part(-hl * 0.4, 0.045, 0.045, fb + 0.13, fb + 0.26, (i, t, L) => { BG[i] = HIT.w - z > fb + 0.23 ? C(GRAY, 0.6) : C(RED, (1.6 + L * 0.4) * shadeFace(HIT.face)); return set(i, ' ', 0), true; });
  }
  if (lit > 0.3) { // navigation lights: red to port, green to starboard
    for (const [s, col] of [[-1, RED], [1, GREEN]]) {
      const lx = vx + hx * hl * 0.45 - hy * hw * s, ly = vy + hy * hl * 0.45 + hx * hw * s;
      dot(lx, ly, fb + z + 0.012, 0.01, i => { BG[i] = C(col, 14); return set(i, ' ', 0), true; });
    }
  }
}
// the boats going round the bay: heading from where they'll be a moment from now
function bayBoats() {
  if(oceanFrozen()||dream)return; // laid up for winter
  for (const b of boats) {
    const p = boatAt(b, T), [vx, vy] = R(p.x, p.y);
    if (Math.abs(vx) > vis + 1 || Math.abs(vy) > vis + 1) continue;
    const q = boatAt(b, T + 0.3), hx = rel(q.x - p.x), hy = rel(q.y - p.y), n = Math.hypot(hx, hy) || 1;
    if (!b.col) b.col = b.kind === 'tug' ? RED : b.kind === 'ferry' ? WHITE : [WHITE, BLUE, WHITE, GREEN][hash(b.a, b.y, 1504) * 4 | 0];
    drawBoat3D(b, vx, vy, hx / n, hy / n, 0.6);
  }
}
// a little board propped on a boat's deck, along her side so you read it from the jetty either way: FOR SALE or RENTAL
function drawDealBoard(b, vx, vy, bob) { // bob: the boat's, so the board rides with her deck
  const k = BOAT_KINDS[b.kind], z = bob + k.fb, sale = b.deal === 'sale', word = sale ? 'FOR SALE' : 'RENTAL';
  const hl = 0.07, z0 = z + 0.04, z1 = z + 0.085, n = word.length + 2, far = farDepth(vx, vy, hl), tc = midDepth(vx, vy);
  rod(vx, vy, z, vx, vy, z0, 0.003, GRAY, 0.7); // the stick it's propped on
  drawBox(boxAt(vx, vy, b.hx, b.hy, hl, 0.003, z0, z1), (i, t, L) => {
    const f = HIT.face, edge = Math.min(hl - Math.abs(HIT.u), z1 - HIT.w, HIT.w - z0) < 0.006;
    BG[i] = C(edge ? (sale ? RED : BLUE) : WHITE, (edge ? 3 : 2) + L * 0.3);
    if (f !== 3 && f !== 4 || edge) return set(i, ' ', 0), true;
    const ch = signLine(word, faceQ(HIT.u, hl) * n - 1, (z1 - 0.008 - HIT.w) / 0.029, i, z1 - 0.0225, tc, t, 2 * hl / n, 0.029, far, ...faceDir(b.hx, b.hy));
    return set(i, ch ?? ' ', C(sale ? RED : BLUE, 15)), true;
  });
}
// the board at the foot of the jetty: the day's rates on a blue panel, on two posts, readable from either side
const MARINA_ROWS = [['BOATS FOR HIRE', 0.04], ...[['SPEED', 'speedboat'], ['SAIL', 'sailboat'], ['CRUISER', 'cruiser']]
  .map(([name, kind]) => [name.padEnd(9) + ('$' + BOAT_KINDS[kind].rent).padStart(5), 0.03])];
const BOARD = { hl: 0.25, z0: 0.2, z1: 0.42 };
function drawMarinaBoard(vx, vy) {
  const { hl, z0, z1 } = BOARD, n = 16, far = farDepth(vx, vy, hl), tc = midDepth(vx, vy), glow = Math.max(night, overcast * 0.6);
  for (const e of [-1, 1]) rod(vx + e * hl * 0.7, vy, 0, vx + e * hl * 0.7, vy, z1 - 0.01, 0.007, BRICK, 0.8);
  drawBox(boxAt(vx, vy, 1, 0, hl, 0.006, z0, z1), (i, t, L) => {
    const f = HIT.face, edge = Math.min(hl - Math.abs(HIT.u), z1 - HIT.w, HIT.w - z0) < 0.01;
    BG[i] = edge ? C(WHITE, 2 + L * 0.3) : C(BLUE, 1.6 + L * 0.3 + glow);
    if (f !== 3 && f !== 4 || edge) return set(i, ' ', 0), true;
    const lq = faceQ(HIT.u, hl) * n - 1;
    let top = z1 - 0.015;
    for (const [text, h] of MARINA_ROWS) { // each row in its band, the title a little taller
      const big = signIsBig(2 * hl / n, h, far); // (block letters fill their band; small ones go in the cell they project into)
      if (big ? HIT.w <= top && HIT.w > top - h : true) {
        const ch = signLine(text, lq, (top - HIT.w) / h, i, top - h / 2, tc, t, 2 * hl / n, h, far, ...faceDir(1, 0));
        if (ch && (big || ch !== ' ')) return set(i, ch, C(/[$0-9]/.test(ch) ? YEL : WHITE, Math.max(L, 11))), true;
      }
      top -= h + 0.012;
    }
    return set(i, ' ', 0), true;
  });
}
function marinaSprites() {
  drawWinterSkateShops();
  for (const b of fleet) {
    const [vx, vy] = R(b.x, b.y);
    if (Math.hypot(vx, vy) > vis + 1 || !inView(vx, vy, 1)) continue;
    drawBoat3D(b, vx, vy, b.hx, b.hy, b === sea ? clamp(Math.abs(b.v) / 0.8, 0, 1) : 0);
    if (b !== sea && (b.deal === 'sale' || b.deal === 'rent') && Math.hypot(vx, vy) < 6) { // a little board propped up on the deck
      const k = BOAT_KINDS[b.kind];
      drawDealBoard(b, vx - b.hx * k.hl * 0.5, vy - b.hy * k.hl * 0.5, boatBob(vx + px, vy + py));
    }
  }
  const [vx, vy] = R(MARINA.x + 0.7, MARINA.office.y - 0.2); // the board at the foot of the jetty
  if (Math.hypot(vx, vy) < 8) drawMarinaBoard(vx, vy);
}
// the marina office: white clapboard, a blue roof, MARINA over the door on the side facing the road, windows looking
// down the jetty
SOLID_SHADE.marina = o => (i, t, L) => {
  const f = HIT.face, w = HIT.w, u = HIT.u, glow = Math.max(night, overcast * 0.6);
  if (f === 5) { BG[i] = C(BLUE, 1.5 + L * 0.3 + (fract(u * 10) < 0.15 ? .6 : 0)); return set(i, ' ', 0), true; } // the roof's standing seams
  BG[i] = C(WHITE, (1.4 + L * 0.4) * shadeFace(f));
  if (w > 0.27) { BG[i] = C(BLUE, 1.5 + L * 0.3 - (w < .275 ? .6 : 0)); return set(i, ' ', 0), true; } // the eaves, their shadow under them
  if (f === 4 && w > 0.2) { // MARINA over the door
    BG[i] = C(BLUE, 2 + glow * 5);
    return set(i, signLine('MARINA', (1 - u / o.hl) / 2 * 8 - 1, (0.265 - w) / 0.06, i, 0.235, midDepth(rel(o.x - px), rel(o.y - py)), t, 2 * o.hl / 8, 0.06, farDepth(rel(o.x - px), rel(o.y - py), o.hl), -o.c, -o.s) || ' ', C(WHITE, 15)), true;
  }
  if (f === 4 && Math.abs(u) < 0.07 && w < 0.19) { BG[i] = Math.abs(u) > 0.06 || w > 0.18 ? C(WHITE, 2.4 + L * .35) : C(BLUE, 1 + L * 0.1 + (Math.abs(u) < .002 ? -.4 : 0)); return set(i, ' ', 0), true; } // the door in its white frame
  if ((f === 3 || f === 4) && Math.abs(Math.abs(u) - 0.3) < 0.08 && Math.abs(w - 0.13) < 0.045) { // windows
    BG[i] = Math.abs(Math.abs(u) - 0.3) < 0.006 ? C(WHITE, 2.4 + L * .35) : glow > 0.3 ? C(WARM, 2 + glow * 5) : C(CYAN, 1 + L * 0.12 + (w > .14 ? .5 : 0)); // the glass, its glazing bar
    return set(i, ' ', 0), true;
  }
  BG[i] = C(WHITE, (1.4 + L * 0.4) * shadeFace(f) - (fract(w * 30) < 0.18 ? .6 : 0)); return set(i, ' ', 0), true; // the clapboard, each board's lap in shadow
};
SOLID_SHADE.bollard = () => (i, t, L) => { BG[i] = C(GRAY, (1 + L * 0.25) * shadeFace(HIT.face) + (HIT.face === 5 ? .7 : 0)); return set(i, ' ', 0), true; }; // cast iron, its cap catching the light
// where the camera goes out on the water: behind and above the boat (easing round), or at the helm
function seaCam(dt, chase) {
  const b = sea, k = BOAT_KINDS[b.kind];
  if (!chase) { const back = k.hl * (b.kind === 'sailboat' ? 0.8 : 0.45); camYaw = a+look; return [worldCoord(b.x - b.hx * back), worldCoord(b.y - b.hy * back), a+look]; }
  camYaw += (mod(a+look - camYaw + Math.PI, 2 * Math.PI) - Math.PI) * Math.min(1, dt * 4);
  const bx = Math.cos(camYaw), by = Math.sin(camYaw);
  let back = 0.7 + k.hl * 1.6;
  while (back > 0.3 && map[idx(Math.floor(b.x - bx * back), Math.floor(b.y - by * back))]) back -= 0.05;
  return [worldCoord(b.x - bx * back), worldCoord(b.y - by * back), camYaw];
}
const seaEye = () => { const k = BOAT_KINDS[sea.kind]; return chaseOn ? 0.22 + k.hl * 0.25 : k.fb + (sea.kind === 'cruiser' ? 0.25 : 0.16); }; // (the cruiser: up on the flybridge)
