// ===== the Shotengai: a few blocks of covered shopping streets south of downtown (world.js picks the neighbourhood).
// Narrow buildings hung all over with vertical neon signs, air-conditioners and lit upstairs signboards; shops with
// noren curtains and paper lanterns at the door; a roof of ribbed translucent panels over every street, lamps along
// it, banners hanging from it; vending machines on every corner. Inside: a pachinko parlour, crane game shops, a
// capsule hotel, and izakayas, yakitori, takoyaki and bento counters.

// ---- facades (STY 17)
const NOREN = [RED, BLUE, GRAY, BRICK];
function shotengaiFront(i, u, z, sh, sk, open, L, glowL, fp = 0) {
  const fs = fract(u * 2), lit = Math.max(L, glowL);
  set(i, ' ', 0);
  if (fs < 0.06) { BG[i] = C(BRICK, 1.5 + L * .2); return; } // the piers
  if (!open) { BG[i] = C(GRAY, 1.6 + L * .15 - coveGroove(z, 1 / 60, .004, fp) * .8); return; } // shutters down, their slats filtered
  if ((Math.abs(fs - 0.14) < 0.05 || Math.abs(fs - 0.86) < 0.05) && z > 0.17 && z < 0.28) { // paper lanterns either side of the door: ribbed, capped top and bottom
    const cap = z > 0.265 || z < 0.18;
    BG[i] = cap ? C(GRAY, 1.4 + L * .15) : C(RED, 3 + night * 5 - coveGroove(z, 1 / 40, .005, fp) * 1.2); return;
  }
  if (z > 0.24 && fs > 0.22 && fs < 0.78) { // the noren: cloth panels hanging in the doorway, split, the shop's mark on them
    if (fract(fs * 8) < 0.12) return;
    const mark = Math.hypot((fs - 0.5) * .5, z - .285) < Math.max(.012, fp * .6);
    BG[i] = mark ? C(WHITE, 5 + L * .3) : C(NOREN[sk & 3], 2 + L * 0.15); return;
  }
  if (z < 0.24 && fs > 0.22 && fs < 0.78) { BG[i] = C(WARM, 2 + glowL * 0.15); return; } // the warm doorway
  if (shopSceneFor(sh) && fs > 0.22 && fs < 0.78 && z > .06) { const c0 = Math.floor(u * 2) / 2; shopWindow(i, u, z, c0 + .11, c0 + .39, .06, .24, sh, open, L, sk); return; } // a restaurant or bar: its room behind the glass under the noren
  // display windows: plastic food, capsule toys, magazines, whatever they sell, on glass shelves
  if (coveGroove(z, 1 / 16, .012, fp) > .5) { BG[i] = C(GRAY, 1.5 + L * .2); return; }
  const fine = clamp(1 - fp / .05, 0, 1), item = hash(Math.floor(u * 20), Math.floor(z * 16), sk + 1);
  BG[i] = fine > .3 ? C(ITEM_COL[item * 8 | 0], 1.6 + lit * .15) : C(GRAY, 1.4 + glowL * .15); // (far off the goods blur into the lit window)
}
function shotengaiUpper(i, u, z, zz, fl, fz, h, d, uStep, sh, sk, open, L, glowL) {
  const bays = 1.5, fu = fract(u * bays), bay = Math.floor(u * bays), fp = Math.max(uStep, d / projY), fine = clamp(1 - fp / .02, 0, 1);
  // a vertical neon sign down the edge of every bay: the shop's name, top to bottom, chasing lights along its edges
  if (fu > 0.04 && fu < 0.16 && zz < h - 0.55 && zz > 0.05) {
    const w = sh.kind === SHOP_APTS ? ['HOTEL', 'BAR', 'KARAOKE', 'MAHJONG', 'CLINIC', 'DANCE'][(bay + sk) % 6] : sh.word, col = NEON[(bay + sk) & 3];
    BG[i] = C(col, 2 + night * 2);
    if (fu < 0.05 || fu > 0.15) { BG[i] = fract(zz * 12 - T * 2) < 0.4 ? C(YEL, 5 + night * 8) : C(YEL, 2 + night * 2); return set(i, ' ', 0); } // its edges: bulbs chasing up
    const q = (h - 0.65 - zz) / 0.09, p = Math.floor(q);
    const on = oneCell((fract(q) - 0.5) * 0.09, d / projY) && (uStep >= 0.06 || oneCell((fu - 0.1) * 0.66, uStep));
    return set(i, on && p >= 0 && p < w.length ? w[p] : ' ', C(WHITE, Math.max(L, night * 15)));
  }
  set(i, ' ', 0);
  if (fz > 0.8) { // a lit signboard across each floor: somebody's bar, clinic, mahjong parlour; its frame and a lighter face
    const lit_ = hash(bay, fl, sk + 3) > 0.3, rim = fz > .97 || fz < .82;
    BG[i] = lit_ ? C(NEON[(bay * 3 + fl) & 3], (rim ? 1.5 : 2.2) + night * (rim ? 2 : 4.5)) : C(GRAY, rim ? 1.4 : 1); return;
  }
  if (fz > 0.12 && fz < 0.32 && fu > 0.7 && fu < 0.82 && hash(bay, fl, sk + 5) > 0.4) { // an air-conditioner: its casing, the grille in its face
    const edge = fz > 0.29 || fz < 0.15 || fu < .71 || fu > .81;
    BG[i] = C(GRAY, edge ? 2.4 + L * .2 : 1.8 + L * .15 - coveGroove(z, .006, .0015, fp) * .8); return;
  }
  const wu = fract(u * bays * 2);
  if (fu > 0.2 && wu > 0.2 && wu < 0.8 && fz > 0.25 && fz < 0.72) { // small windows: lamp-lit, TV-blue, or dark, each in its frame
    const k = hash(Math.floor(u * bays * 2), fl, sk), frame = wu < .24 || wu > .76 || fz < .28 || fz > .69;
    if (frame) { BG[i] = C(GRAY, 2.2 + L * .22); return; }
    const bar = facadeLine(Math.abs(wu - .5) * .67 / bays / 2, .006, fp) > .5;
    if (k > litT - 0.1) { BG[i] = bar ? C(GRAY, 1.6) : C(k > 0.93 ? CYAN : WARM, 1.6 + Math.max(L * .12, glowL * .3)); return; }
    BG[i] = bar ? C(GRAY, 1.6) : C(CYAN, .7 + day * 1.2 + (fz - .28) * 1.2); return;
  }
  // tiled render: small square tiles, each its own faint tone, the grout filtered
  const tu = Math.floor(u * 60), tz = Math.floor(zz * 60), grout = Math.max(coveGroove(u, 1 / 60, .002, fp), coveGroove(zz, 1 / 60, .002, fp));
  BG[i] = C(STONE, 1.9 + L * .2 + (hash(tu, tz, sk + 1801) - .5) * .7 * fine - grout * .6);
}
// ---- the arcade roof over the streets, seen from underneath
// Ribbed translucent panels on a steel frame: beams down the sides, a rib every 5m, a bar down the middle and across
// between the ribs. The panels are milky: they glow with the daylight (brighter where the sun's on them) and catch
// the lamps' light after dark, so the busy upper floors above the roofline are hidden, as they are under a real
// covered street. Steel is bevelled, lit along its lower face; the panels' corrugations show up close only.
function arcadeRoofPart(wx, wy) {
  const span=arcadeSpanAt(wx,wy);if(!span)return null;
  const across=((span.ns?wx:wy)-span.lo)/(span.hi-span.lo),along=span.ns?wy:wx;
  if (across < 0.02 || across > 0.98) return 'beam';
  const lane=Math.round(((span.ns?wx:wy)-1)/8)*8;
  if(fract(along)<.035 && !arcadeSpanFor(span.ns,lane,Math.floor(along)-1) || fract(along)>.965 && !arcadeSpanFor(span.ns,lane,Math.floor(along)+1))return 'rib';
  if (fract(along * 2) < 0.035) return 'rib';
  if (Math.abs(across - 0.5) < 0.015 || Math.abs(fract(along * 2) - 0.5) < 0.025) return 'bar';
  return 'panel';
}
function arcadeRoofCell(i, wx, wy, t = 2) {
  const part = arcadeRoofPart(wx, wy), fp = t / projY, fine = clamp(1 - fp / .02, 0, 1);
  set(i, ' ', 0);
  const steel = 2.2 + day * 2.4 + lampsOn * 1.2;
  if (part === 'beam') { BG[i] = C(GRAY, steel * 1.05); return true; }
  if (part === 'rib') { const span = arcadeSpanAt(wx, wy), along = span && span.ns ? wy : wx, f = fract(along * 2); BG[i] = C(GRAY, steel * (f < .012 || f > .988 ? 1.2 : .85)); return true; } // its lit edge and its shadowed web
  if (part === 'bar') { BG[i] = C(GRAY, steel * .8); return true; }
  // a translucent panel: daylight through it, warmer where the lamps below light it at night; corrugations up close
  const span = arcadeSpanAt(wx, wy), across = span ? ((span.ns ? wx : wy) - span.lo) / (span.hi - span.lo) : .5;
  const rib = fine > .1 ? (Math.abs(fract(across * 40) - .5) < .15 ? -.5 : .2) * fine : 0;
  const glow = day * (4.2 + overcast * -1) + dusk * 2.5, lamp = lampsOn * (1.5 + glow * 0);
  BG[i] = lampsOn > .3 && day < .3 ? C(WARM, 1.6 + lamp + rib) : C(WHITE, Math.max(1.2, glow + 1.4 + rib + (1 - Math.abs(across - .5) * 2) * .6)); // (brighter down the middle, away from the eaves)
  return true;
}
// does the ray to this wall cell pass under the arcade roof first? (wall points above it are hidden by it)
function arcadeRoofHit(z, side, mx, my, wc) {
  if (eye >= ARCADE_Z || z <= ARCADE_Z) return null;
  const f = (ARCADE_Z - eye) / (z - eye), wx = side ? wc : mx + (rel(px - mx) < 0 ? 0 : 1), wy = side ? my + (rel(py - my) < 0 ? 0 : 1) : wc;
  const hx = px + rel(wx - px) * f, hy = py + rel(wy - py) * f;
  return arcadeAt(hx, hy) && arcadeRoofPart(worldCoord(hx), worldCoord(hy)) ? [hx, hy, dx * rel(hx - px) + dy * rel(hy - py)] : null;
}
// and the sky: where the roof is over you, that's what you see looking up
function arcadeSky(i, rx, ry, up) {
  if (eye >= ARCADE_Z || up <= 0) return false;
  const t = (ARCADE_Z - eye) / up;
  if (t > 40) return false;
  const hx = px + rx * t, hy = py + ry * t;
  if (!arcadeAt(hx, hy) || !arcadeRoofPart(worldCoord(hx), worldCoord(hy))) return false;
  ZB[i] = t; arcadeRoofCell(i, worldCoord(hx), worldCoord(hy), t);
  return true;
}
// ---- inside: the pachinko parlour, the crane game shop, the capsule hotel
// a pachinko machine, facing fy along y: a chrome cabinet, the board behind its glass (pins, balls coming down, the reels
// turning in the middle, the red pocket), a lit crown, the tray of balls and the handle. Built like the arcade's cabinets.
function pachinkoBoard(a, w, k, t) { // the colour of the board at a across it and w up it (metres, from its middle)
  const theme = [MAG, BLUE, RED, GREEN][k & 3], r = Math.hypot(a / .2, w / .3), fine = coveDetail(t, .12);
  if (r > 1.02) return C(theme, 4.5 + 1.5 * Math.sin(T * 2 + k + w * 9)); // the lit surround
  if (r > .94) return C(YEL, 8); // the rail the balls run round
  if (Math.abs(a) < .1 && Math.abs(w - .04) < .075) { // the screen: three reels, still for a while and then turning
    if (Math.abs(a) > .092 || Math.abs(w - .04) > .067) return C(YEL, 10);
    const n = Math.floor((a + .092) / .0614), x = fract((a + .092) / .0614) - .5, spin = fract(T * .13 + k * .37) > .6 - n * .08;
    const face = Math.floor(hash(spin ? Math.floor(T * 9) : Math.floor(T * .13 + k * .37), n, k) * 4);
    return Math.hypot(x * 1.1, (w - .04) / .075) < .62 ? C([RED, YEL, CYAN, WHITE][face], 12) : C(BLUE, 1.5);
  }
  if (Math.abs(a) < .035 && w > -.2 && w < -.165) return C(RED, 11); // the pocket that starts them
  for (const e of [-1, 1]) if (Math.hypot(a - e * .11, w + .1) < .022) return C(YEL, 10); // the tulips
  for (let j = 0; j < 5; j++) { // the balls, each down a wandering line of its own
    const q = fract(T * .45 + hash(j, k, 5)), bz = .27 - q * .53, bx = (hash(j, k, 6) - .5) * .24 + Math.sin(q * 21 + j * 2) * .02;
    if (Math.hypot(a - bx, w - bz) < .011 + (1 - fine) * .006) return C(WHITE, 14);
  }
  const row = Math.floor(w / .036), pin = Math.hypot((fract(a / .042 + (row & 1) * .5) - .5) * .042, (fract(w / .036) - .5) * .036);
  return pin < .006 && fine > .35 ? C(YEL, 9) : C(theme, 1.3 + (w + .3) * 1.4);
}
const pachinkoMachine = (x, y, k, fy) => {
  const chrome = (i, t, L) => coveMetal(i, L, HIT.nx, HIT.ny, HIT.nz), trim = NEON[k & 3];
  const face = (i, t, L) => { BG[i] = pachinkoBoard(HIT.u, HIT.w - 1.3, k, t); return set(i, ' ', 0), true; };
  const crown = (i, t, L) => { const on = fract(HIT.u * 5 + T * 1.2 + k * .3) < .5; BG[i] = HIT.face === 3 ? C(on ? YEL : trim, on ? 9 : 5) : C(trim, 3); return set(i, ' ', 0), true; };
  const balls = (i, t, L) => { const n = Math.hypot(fract(HIT.u / .03) - .5, fract(HIT.v / .03) - .5); BG[i] = C(GRAY, 4 + L * .3 + (n < .3 ? 3 : -1) * coveDetail(t, .1)); return set(i, ' ', 0), true; };
  return { ...ROOM_MODEL(x, y, (vx, vy) => {
    const part = leisurePart(vx, vy, fy, 0);
    part(0, -.06, .25, .24, 0, 1.9, chrome); // the cabinet (it stops short of the front, which the panels fill)
    part(0, .19, .22, .01, .98, 1.62, face);
    part(0, .2, .254, .06, 1.66, 1.88, crown); // (a hair wider than the cabinet, or their sides flicker)
    if (Math.hypot(vx, vy) > 7) return;
    for (const e of [-1, 1]) part(e * .235, .2, .015, .035, .98, 1.66, chrome, .008); // the door's frame
    part(0, .2, .25, .035, .94, .98, chrome, .008);
    part(0, .22, .24, .08, .74, .8, chrome, .02); part(0, .22, .2, .06, .8, .806, balls); // the tray, heaped
    part(0, .19, .25, .015, .1, .72, leisurePaint([RED, BLUE, GREEN, MAG][k & 3], 1.4, .25)); // the panel below
    coveTube(vx + fy * .17, vy + fy * .2, .62, vx + fy * .17, vy + fy * .27, .62, .035, GRAY); // the handle
  }), box: boxAt(x, y, 0, fy, .3, .25, 0, 1.9), radius: .5, pachi: true, cx: x, cy: y, fy };
};
// a crane game: a lit base with its coin door and chute, a glass case you can see through, a heap of plush in it, and the
// claw on its cable, wandering
const CRANE_TOYS = [[-.24, -.24], [0, -.26], [.25, -.22], [-.27, 0], [-.05, -.03], [.2, .02], [-.12, .22], [.1, .24], [.28, .25], [.04, .1], [-.16, -.12]];
const crane = (x, y, k) => {
  const col = [MAG, CYAN, YEL, GREEN][k & 3], body = leisurePaint(col, 2, .3), chrome = (i, t, L) => coveMetal(i, L, HIT.nx, HIT.ny, HIT.nz);
  const crown = (i, t, L) => { const a = HIT.face <= 2 ? HIT.v : HIT.u, bulb = Math.hypot(fract(a / .12) - .5, (HIT.w - 1.85) / .12) < .3, on = Math.floor(a / .12) + Math.floor(T * 3) & 1;
    BG[i] = bulb && HIT.face < 5 ? C(WHITE, on ? 14 : 6) : C(col, HIT.face === 5 ? 3 : 4.5); return set(i, ' ', 0), true; };
  const front = (i, t, L) => { const u = HIT.u, w = HIT.w; // the coin plate, and the flap your prize drops behind
    BG[i] = Math.abs(u - .22) < .15 && w > .14 && w < .42 ? C(GRAY, w > .39 || Math.abs(u - .22) > .13 ? 4 : .5) : Math.abs(u + .2) < .07 && w > .26 && w < .44 ? C(GRAY, Math.abs(u + .2) < .012 && w > .34 ? .3 : 4) : C(col, 2.4 + L * .3); return set(i, ' ', 0), true; };
  const toys = CRANE_TOYS.map(([u, v], j) => { const h = hash(j, k, 31), c = [RED, YEL, WHITE, ORANGE, MAG, CYAN, BRICK, GREEN][h * 8 | 0], r = .095 + hash(j, k, 32) * .035;
    return { u, v, r, z: .74 + r * .8 + (j > 8 ? .09 : 0), ear: h > .4, turn: h * 40, shade: (i, t, L) => { BG[i] = C(c, 3 + L * .5 * coveLight(HIT.nx ?? 0, HIT.ny ?? 0, HIT.nz ?? 1) + (HIT.w - .8) * 6); return set(i, ' ', 0), true; } }; });
  const eye1 = (i, t, L) => { BG[i] = C(GRAY, .3); return set(i, ' ', 0), true; };
  return { ...ROOM_MODEL(x, y, (vx, vy) => {
    const near = Math.hypot(vx, vy) < 5, cx = vx + .24 * Math.sin(T * .7 + k), cy = vy + .16 * Math.sin(T * .43 + k * 2);
    drawBox(boxAt(vx, vy, 1, 0, .45, .44, 0, .7), body); drawBox(boxAt(vx, vy + .445, 1, 0, .45, .005, 0, .7), front);
    drawBox(boxAt(vx, vy, 1, 0, .45, .45, .7, .74), chrome); // the sill
    drawBox(boxAt(vx, vy, 1, 0, .45, .45, 1.75, 1.95), crown);
    for (const e of [-1, 1]) for (const g of [-1, 1]) drawBox(boxAt(vx + e * .435, vy + g * .435, 1, 0, .015, .015, .74, 1.75), chrome); // the case's corners; its glass is clear
    for (const o of toys) {
      dot(vx + o.u, vy + o.v, o.z, o.r, o.shade);
      if (!near) continue;
      dot(vx + o.u, vy + o.v + .03, o.z + o.r * 1.15, o.r * .68, o.shade); // its head, its ears, its eyes to the front
      if (o.ear) for (const e of [-1, 1]) dot(vx + o.u + e * o.r * .5, vy + o.v + .03, o.z + o.r * 1.75, o.r * .26, o.shade);
      for (const e of [-1, 1]) dot(vx + o.u + e * o.r * .26, vy + o.v + .03 + o.r * .62, o.z + o.r * 1.25, o.r * .11, eye1);
    }
    cord(vx - .43, cy, 1.71, vx + .43, cy, 1.71, .014, GRAY, 2); // the gantry, the cable, the claw
    cord(cx, cy, 1.71, cx, cy, 1.4, .007, GRAY, 2);
    drum(cx, cy, .045, 1.34, 1.42, chrome);
    for (let j = 0; j < 3; j++) { const q = j * TAU / 3 + .5, ux = Math.cos(q), uy = Math.sin(q);
      cord(cx + ux * .03, cy + uy * .03, 1.35, cx + ux * .1, cy + uy * .1, 1.27, .009, GRAY, 2.4);
      cord(cx + ux * .1, cy + uy * .1, 1.27, cx + ux * .05, cy + uy * .05, 1.18, .009, GRAY, 2.4); }
    if (near) { drawBox(boxAt(vx - .05, vy + .47, 1, 0, .2, .05, .7, .75), body); cord(vx - .12, vy + .48, .75, vx - .12, vy + .48, .83, .008, GRAY, 2); // the shelf with the stick and the button
      dot(vx - .12, vy + .48, .85, .022, leisurePaint(RED, 4)); drum(vx + .05, vy + .48, .022, .75, .765, leisurePaint(YEL, 6)); }
  }), box: boxAt(x, y, 1, 0, .45, .45, 0, 1.95), radius: .8, crane: true, cx: x, cy: y };
};
const nearPachinko = () => mode === 'room' && room.props.find(s => s.pachi && Math.abs(px - s.cx) < 0.4 && Math.abs(py - (s.cy + s.fy * 0.75)) < 0.4) || null;
const nearCrane = () => mode === 'room' && room.props.find(s => s.crane && Math.abs(px - s.cx) < 0.6 && py > s.cy + 0.4 && py < s.cy + 1.4) || null;
const nearMahjong = () => mode === 'room' && room.props.find(s => s.mj && Math.hypot(px - s.cx, py - s.cy) < 1.3) || null;
function shotengaiPrompt() {
  if (nearMahjong()) return `E: play mahjong (${fmt$(MJ_BUYIN)} buy-in)`;
  const pm = nearPachinko();
  if (pm) return pm.busy ? 'Somebody\'s on this one' : `E: play pachinko (${fmt$(CREDIT)} for 40 balls)`;
  if (room.kind === 'pachinko' && nearKeeper()) return `E: swap tickets for prizes (${tickets} tickets)`;
  if (nearCrane()) return `E: try the crane (${fmt$(CREDIT)})`;
  if (nearGacha()) return `E: turn the handle (${fmt$(GACHA_PRICE)})`;
  if (room.kind === 'capsule' && nearKeeper()) return `E: a pod for the night (${fmt$(CAPSULE_RATE)})`;
  return '';
}
const CAPSULE_RATE = 15;
function useShotengai() { // true if E did something (and the mahjong tables in the tea houses)
  if (nearMahjong()) { if (!pay(MJ_BUYIN)) say(`The buy-in's ${fmt$(MJ_BUYIN)}.`); else { startGame('mahjong', 'table'); say('"Sit, sit. Four sets and a pair, yes?"', 4); } return true; }
  const pm = nearPachinko();
  if (pm) { if (pm.busy) say('Somebody\'s on this one. He doesn\'t look up.'); else if (!pay(CREDIT)) say(`It's ${fmt$(CREDIT)} for a tray of balls.`); else startGame('pachinko', 'arcade'); return true; }
  if (room.kind === 'pachinko' && nearKeeper()) { openPrizes(); return true; }
  if (nearCrane()) { if (!pay(CREDIT)) say(`It's ${fmt$(CREDIT)} a go.`); else startGame('crane', 'arcade'); return true; }
  if (nearGacha()) { turnGacha(); return true; }
  if (room.kind === 'capsule' && nearKeeper()) {
    if (!pay(CAPSULE_RATE)) { say(`A pod's ${fmt$(CAPSULE_RATE)}.`); return true; }
    sleep = { t: 0, home: true };
    say(`Pod ${100 + (Math.random() * 300 | 0)}. You're asleep in a minute.`, 4);
    return true;
  }
  return false;
}
function pachinkoWall(i, u, uStep, z, d, mx, my, L) { // mirrored panels, a neon band, the prize list over the counter
  const fp = Math.max(uStep, d / projY), au = Math.abs(u);
  set(i, ' ', 0);
  if (wallLine(Math.abs(z - 2.5), .1, fp, true) > .4) return BG[i] = C(NEON[Math.floor(au / 2 + T * .5) & 3], 10), true;
  if (mx === room.W - 1 && z > 1.6 && z < 2.3 && wallText(i, u, uStep, z, d, 'PRIZES', 8.5 * Math.sign(u), 1.95, 0.2, 0.3, C(YEL, 15), C(RED, 3))) return true;
  if (z < 1) { BG[i] = C(BRICK, 1.5 + L * .1 - coveGroove(au, .5, .02, fp) * .6 + (z > .94 ? 1 : 0)); return true; } // a timber dado
  const seam = Math.max(coveGroove(au, 1, .03, fp), coveGroove(z - 1, 1.4, .03, fp)), sheen = Math.abs(fract(au * .5 + z * .4) - .5) < .07;
  BG[i] = C(MAG, 1.3 + L * .08 + (sheen ? 1 : 0) - seam * .7); return true; // mirrored panels, brass between them
}
const POD = { w: 1.1, h: 1.2, deep: 1.5 };
function capsuleWall(i, u, uStep, z, d, mx, my, L) { // the side walls are pods, two high: round-cornered holes you can see into
  const fp = Math.max(uStep, d / projY), au = Math.abs(u);
  if (mx !== 0 && mx !== room.W - 1) return solidCell(i, z < .12 ? GRAY : WHITE, z < .12 ? 2 : 3 + L * .3 - Math.max(coveGroove(au, 1, .02, fp), coveGroove(z, 1.2, .02, fp)) * .9);
  if (z > 2.4) return solidCell(i, WHITE, 3 + L * .25 - coveGroove(au, POD.w, .03, fp));
  const up = z >= POD.h, n = Math.floor(au / POD.w), a = (au / POD.w - n - .5) * POD.w, b = z - (up ? POD.h : 0) - POD.h / 2, no = n * 2 + (up ? 1 : 0);
  const hw = .41, hh = .43, r = .13, qx = Math.max(0, Math.abs(a) - hw + r), qz = Math.max(0, Math.abs(b) - hh + r), out = Math.hypot(qx, qz) - r;
  if (out > 0) {
    if (out < .035) return solidCell(i, GRAY, 3.2 + L * .3 + (b > 0 ? .8 : -.8)); // the moulded lip
    if (Math.abs(Math.abs(a) - .5) < .05 && !up && Math.abs(fract(z / .3) - .5) < .14) return solidCell(i, GRAY, 2); // the rungs up to the top one
    if (Math.abs(a) < .07 && b > .48 && b < .56) return solidCell(i, YEL, 9); // its number, lit
    return solidCell(i, WHITE, 3.6 + L * .35 - (Math.abs(b) > .585 ? 1.4 : 0));
  }
  if (hash(no, mx, 7) > .55) return solidCell(i, WARM, 4 + L * .3 - coveGroove(b, .075, .02, fp) * 2 - (b < -.38 ? 1 : 0)); // blind down: somebody's in
  // an open one: follow the line of sight in through the hole, to its floor, a side, the ceiling or the far end
  const wx = mx ? room.W - 1 : 1, vx = Math.max(1e-3, Math.abs(wx - px)), vy = (au - py) / vx, vz = (z - eye) / vx;
  const side = vy ? ((vy > 0 ? hw : -hw) - a) / vy : 99, lid = vz ? ((vz > 0 ? hh : -hh) - b) / vz : 99, t = Math.min(POD.deep, side, lid);
  const pa = a + vy * t, pb = b + vz * t, dim = 1 - t / POD.deep * .35;
  if (t === lid && vz < 0) return t > 1.08 ? solidCell(i, WHITE, 8 * dim) : solidCell(i, BLUE, (3.4 + (Math.abs(pa) > .34 ? 1.4 : 0) + (t > .98 ? 2.5 : 0)) * dim); // the futon: a pillow, the quilt with its sheet turned back
  if (t === lid) return solidCell(i, Math.abs(pa) < .12 && t > .7 && t < 1.2 ? YEL : WARM, Math.abs(pa) < .12 && t > .7 && t < 1.2 ? 14 : 5 * dim); // the lamp
  if (pb < -hh + .16) return solidCell(i, BLUE, 3 * dim);
  if (t === side) return solidCell(i, WARM, 5.2 * dim - (Math.abs(pb) < .015 ? 1.5 : 0));
  return Math.abs(pa) < .2 && pb > .02 && pb < .27 ? solidCell(i, CYAN, 5 + hash(Math.floor(T * 1.5 + no), no, 9) * 4) : solidCell(i, WARM, 4.5 * dim); // the little television on the end wall
}
const SHOTENGAI_ROOMS = {
  pachinko: { grid: boxRoom(14, 11), light: 1, floor: 'carpet', ceil: 'disco', wall: pachinkoWall, keeper: [12.3, 8.6],
    props: r => {
      const p = [];
      for (let x = 2; x <= 12; x += 0.85) p.push({ ...pachinkoMachine(x, 1.5, Math.round(x * 3), 1), busy: chance(0.55) });
      for (let x = 2.4; x <= 10.4; x += 0.85) { // (back to back: each is .6 deep, so .6 apart, or their sides flicker)
        p.push({ ...pachinkoMachine(x, 4.9, Math.round(x * 5), -1), busy: chance(0.5) }, { ...pachinkoMachine(x, 5.5, Math.round(x * 7), 1), busy: chance(0.5) }); }
      for (const s of p.slice()) { // a stool at every machine (you walk past them; sit, and you're at the machine), somebody on some
        p.push({ ...STOOL(s.cx, s.cy + s.fy * 0.6, RED, 0.45), walk: true, fx: 0, fy: -s.fy });
        if (s.busy) p.push({ ...sitting(s.cx, s.cy + s.fy * 0.6, shirt(), 0.45), face: [0, -s.fy] });
      }
      p.push(...counterBox(12.3, 9.2, 0.9), standing(12.3, 8.6, RED));
      return p;
    } },
  cranes: { grid: boxRoom(11, 8), light: 1, floor: 'carpet', ceil: 'disco', wall: arcadeWall,
    props: r => {
      const p = [];
      for (const [x, y] of [[2, 1.5], [3.4, 1.5], [4.8, 1.5], [6.2, 1.5], [7.6, 1.5], [9, 1.5], [3, 4.4], [4.4, 4.4], [6.6, 4.4], [8, 4.4]]) p.push(crane(x, y, Math.round(x * 3 + y)));
      if (chance(0.6)) p.push(standing(3.4, 2.6, shirt())); if (chance(0.6)) p.push(figProp(8, 5.5, figAnyone(MAG, { kid: true, bot: 'shorts' }), { h: 1.2 }));
      return p;
    } },
  capsule: { grid: boxRoom(7, 12), light: 0.9, floor: 'wood', ceil: 'strip', wall: capsuleWall, keeper: [5.2, 9.1], // (the desk off to one side: it used to stand right across the door)
    props: r => [...counterBox(5.2, 9.7, 0.65), standing(5.2, 9.1, BLUE), POT_PLANT(1.4, 10.6)] },
};
Object.assign(ROOM_DEFS, SHOTENGAI_ROOMS);
Object.assign(ROOM_FOR, { PACHINKO: 'pachinko', 'CRANE GAME': 'cranes', CAPSULE: 'capsule', MANGA: 'books' }); // (the food: counters.js, dining.js; GACHA, DRUGSTORE: storefronts.js)
MENU_ITEMS.push(['YAKITORI 6', 'EDAMAME 3', 'SAKE 7', 'BEER 6'], ['TAKOYAKI 5', 'RAMUNE 2', 'ONIGIRI 3', 'TEA 2'], ['BENTO 9', 'ONIGIRI 3', 'MISO 3', 'TEA 2']);
Object.assign(MENUS, { YAKITORI: MENU_ITEMS.length - 3, TAKOYAKI: MENU_ITEMS.length - 2, BENTO: MENU_ITEMS.length - 1 });
