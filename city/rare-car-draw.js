// ===== what the one-off cars look like (rare-car.js has who's who): a coat of paint worked out cell by cell in place of the plain
// body colour (city-sprites.js drawVehicleBody asks rareCoat for it), and what's fixed on top. u: along the car from its middle,
// v: across, w: up, as everywhere a car's drawn. Sizes are chunky on purpose: anything finer is lost from across a street.
// coat(p): p = { u, v, w, f, lv, L, hl, hw, top, m, x } -> a cell's colour. lv: what a plain body would be lit there; x: along whichever
// face it is (across the nose and the tail, along the rest)
const rareTop = f => f === 5, rareSide = f => f === 3 || f === 4;
const RARE_COATS = {
  koi: p => { // white, with orange patches wandering over it and a few black flecks in them
    const a_ = p.x * 17, b_ = (rareTop(p.f) ? p.v : Math.sign(p.v) * (p.hw + p.top - p.w)) * 17, n = noise(a_ + 40, b_ + 40, 7703);
    return n > .56 ? n > .72 ? C(GRAY, .8 + p.L * .1) : C(ORANGE, p.lv * 1.25 + .6) : C(WHITE, p.lv * 1.1 + .8);
  },
  melon: p => { // striped green outside; front and back it's been cut, and it's ripe
    if (p.f === 1 || p.f === 2) { const e = Math.max(Math.abs(p.v) / p.hw, 1 - p.w / p.top * 2); return e > .86 ? C(GREEN, p.lv) : e > .72 ? C(WHITE, p.lv + 2) : hash(Math.floor(p.v * 60), Math.floor(p.w * 60), 7705) < .16 ? C(GRAY, .3) : C(RED, p.lv * 1.2 + .8); }
    const across = rareTop(p.f) ? p.v : p.w * .9, s = fract((rareTop(p.f) ? across * 17 : p.w * 21) + Math.sin(p.u * 34) * .1 + .25); return C(GREEN, s < .4 ? Math.max(.7, p.lv * .42) : p.lv * 1.35 + .4);
  },
  tin: p => { // printed tin: red below, cream above, a gold line of rivets between them, blue scrollwork on the bonnet
    const belt = .05; if (rareSide(p.f) && Math.abs(p.w - belt) < .006) return fract(p.u * 28) < .5 ? C(YEL, p.lv + 3) : C(YEL, p.lv * .7);
    if (rareTop(p.f)) return Math.hypot(Math.abs(p.u) - p.hl * .66, p.v) < .034 ? Math.hypot(Math.abs(p.u) - p.hl * .66, p.v) < .017 ? C(YEL, p.lv + 2.5) : C(BLUE, p.lv) : C(STONE, p.lv * 1.2 + 2);
    return p.w > belt ? C(STONE, p.lv * 1.2 + 2) : C(RED, p.lv * 1.2 + .5);
  },
  mirror: p => { // chrome: the sky in the top half of it, a dark horizon, the road below, all of it sliding as you go by
    const slide = p.u * 14 + (px + py) * 2.2 + p.v * 9, n = noise(slide + 60, 3, 7707); if (rareTop(p.f)) return C(n > .42 ? WHITE : CYAN, 3 + p.L * .25 + n * 5 * (.4 + day * .6));
    const q = p.w / Math.max(p.top, .13) + (n - .5) * .16; return q > .5 ? C(q > .58 ? WHITE : CYAN, 2.5 + p.L * .2 + q * 6 * (.35 + day * .65)) : q > .38 ? C(GRAY, .5) : C(STONE, 1.6 + p.L * .2 + n * 2.5);
  },
  gold: p => { const g_ = Math.sin(p.u * 24 + p.v * 14 + (px - py) * 3); return C(YEL, p.lv * 1.15 + (g_ > .82 ? 5 : g_ * .7) + (rareTop(p.f) ? 1 : 0)); },
  flames: p => { // black, and alight from the front: yellow at the nose, licking back orange then red
    const q = rareTop(p.f) ? p.v / p.hw : p.f < 3 ? p.v / p.hw : p.w / p.top * 1.6, tongue = Math.max(0, Math.sin(q * 11 + 1)), reach = p.hl * (.2 + tongue * (.7 + .25 * Math.sin(q * 5))), back = p.f === 1 ? p.w * 1.6 : p.hl - p.u;
    if (back > reach) return C(GRAY, Math.max(.35, p.lv * .22)); const k = back / reach; return k > .78 ? C(RED, p.lv * 1.4 + 1.5) : k > .4 ? C(ORANGE, p.lv * 1.35 + 2.5) : C(YEL, p.lv * 1.2 + 3.5);
  },
  stars: p => { // the night, early on: stars that come and go, a moon on each side, a brighter streak along the middle of it
    const b_ = rareTop(p.f) ? p.v : p.w + .3, s = hash(Math.floor(p.x * 58), Math.floor(b_ * 58), 7709);
    if (rareSide(p.f)) { const d = Math.hypot(p.u + .1, p.w - .108); if (d < .036) return Math.hypot(p.u + .082, p.w - .118) < .03 ? C(BLUE, .9) : C(YEL, 9 + p.L * .3); }
    if (s > .9) return C(s > .97 ? YEL : WHITE, 6 + 6 * (.5 + .5 * Math.sin(T * 2 + s * 900))); const m_ = noise(p.x * 11 + b_ * 9 + 30, b_ * 14 + 30, 7711); return C(m_ > .74 ? MAG : BLUE, 1.6 + p.L * .12 + m_ * 1.4);
  },
  wood: p => { // the sides: planks in a pale frame, all along between the wheels' tops and the windows. The rest, sea green
    if ((rareSide(p.f) || p.f === 2) && p.w > .038 && p.w < p.top - .006) { const along = p.f === 2 ? p.v : p.u, post = Math.abs(fract(along * 9) - .5) > .43, rail = p.w < .046 || p.w > p.top - .014; return post || rail ? C(YEL, p.lv * .8 + 1.2) : C(BRICK, p.lv * 1.1 + .5 - (fract(p.w * 70) < .25 ? .9 : 0)); }
    return C(CYAN, p.lv * 1.05);
  },
  bubbles: p => { // bathwater up to the windows, suds over the rest
    const b_ = rareTop(p.f) ? p.v + .4 : p.w, cu = Math.floor(p.x * 26), cw = Math.floor(b_ * 26), r = .18 + hash(cu, cw, 7713) * .3, d = Math.hypot(fract(p.x * 26) - .5, fract(b_ * 26) - .5);
    if (hash(cu, cw, 7715) < .4 && d < r) return C(WHITE, d < r * .55 ? p.lv + 3 : p.lv + 5.5); return p.w > .1 || rareTop(p.f) ? C(WHITE, p.lv * 1.1 + 1.2) : C(CYAN, p.lv * 1.1 + (Math.sin(p.u * 40 + T * 1.5) > .6 && p.w > .085 ? 2.5 : 0));
  },
  sequins: p => { const b_ = rareTop(p.f) ? p.v : p.w + .3, s = hash(Math.floor(p.x * 55), Math.floor(b_ * 55), 7717), t_ = fract(s * 7 + T * .35 + (px + py) * .6); return t_ > .9 ? C(WHITE, 11) : C(s < .3 ? BLUE : MAG, p.lv * (.7 + s * .7) + (t_ > .75 ? 2.5 : 0)); },
  rally: p => { // blue, a white sash with a red edge, a checkered roof, mud up to the doors
    if (p.w < .034 + noise(p.u * 22 + 50, 2, 7719) * .026 && p.f !== 5) return C(BRICK, p.lv * .7 + .3);
    if (rareTop(p.f) && p.w > .1) return (Math.floor(p.u * 26 + 50) + Math.floor(p.v * 26 + 50)) & 1 ? C(WHITE, p.lv + 3) : C(GRAY, .6);
    const d = p.u + (rareTop(p.f) ? 0 : p.w * 1.6); return Math.abs(d - .07) < .034 ? C(WHITE, p.lv + 2.5) : Math.abs(d - .07) < .05 ? C(RED, p.lv * 1.2 + .8) : C(BLUE, p.lv * 1.2);
  },
  bull: p => p.w < .04 && p.f !== 5 || rareTop(p.f) && Math.abs(p.v) < p.hw * .34 * (.35 + .65 * clamp((p.u + p.hl) / (2 * p.hl), 0, 1)) ? C(RED, p.lv * 1.25 + .8) : C(GRAY, Math.max(.35, p.lv * .24)),
};
function rareCoat(m, hl, hw, top) {
  const R = m.wrecked ? null : rareCarOf(m), coat = R && RARE_COATS[R.coat]; if (!coat) return null;
  const p = { m, hl, hw, top }; return (u, v, w, f, lv, L) => { p.u = u; p.x = f < 3 ? v + .7 : u; p.v = v; p.w = w; p.f = f; p.lv = Math.max(.6, lv); p.L = L; return coat(p); };
}
// neon that won't settle on a colour (vehicle-parts.js carGlowAdd)
const carNeon = m => rareCarOf(m)?.rainbow ? [MAG, BLUE, CYAN, GREEN, YEL, ORANGE, RED][Math.floor(T * 1.2) % 7] : m.look?.glow;

// something round, for drawBox: an ellipsoid filling the box b. HIT.face is whichever side it's mostly turned to
function rayEgg(ox, oy, oz, rx, ry, rz, b) {
  const h = (b.z1 - b.z0) / 2, qx = ox - b.x, qy = oy - b.y, au = (qx * b.c + qy * b.s) / b.hl, av = (-qx * b.s + qy * b.c) / b.hw, aw = (oz - (b.z0 + b.z1) / 2) / h;
  const du = (rx * b.c + ry * b.s) / b.hl, dv = (-rx * b.s + ry * b.c) / b.hw, dw = rz / h, A = du * du + dv * dv + dw * dw, B = au * du + av * dv + aw * dw, D = B * B - A * (au * au + av * av + aw * aw - 1);
  if (D < 0 || !A) return -1; const t = (-B - Math.sqrt(D)) / A; if (t < .01) return -1;
  const nu = au + du * t, nv = av + dv * t, nw = aw + dw * t, m = Math.max(Math.abs(nu), Math.abs(nv), Math.abs(nw));
  HIT.face = m === Math.abs(nw) ? nw > 0 ? 5 : 6 : m === Math.abs(nu) ? nu > 0 ? 1 : 2 : nv > 0 ? 3 : 4; HIT.u = nu * b.hl; HIT.v = nv * b.hw; HIT.w = (b.z0 + b.z1) / 2 + nw * h; HIT.slope = false; return t;
}
// ---- what's on top. at(u, v): a point on the car; box, egg: one piece of it, `col(f, L)` its colour (or null: not there)
function drawRareParts(m, vx, vy, hx, hy, hl, hw, top, cab, chl, cof) {
  const R = m.wrecked ? null : rareCarOf(m); if (!R || !R.parts.length || vx * vx + vy * vy > 900) return;
  const roof = cab || top, at = (u, v) => [vx + hx * u - hy * v, vy + hy * u + hx * v], dark = night > .4 || overcast > .5;
  const lit = (c, k = 1) => (f, L) => C(c, Math.max(.5, (1.8 + L * .45) * shadeFace(f) * k + (f === 5 ? .7 : 0)));
  const fill = col => (i, t, L) => { const c = col(HIT.face, L); if (c == null) return false; BG[i] = c; return set(i, ' ', 0), true; };
  const box = (u, v, du, dv, z0, z1, col, ca = hx, sa = hy, isect) => { const [x, y] = at(u, v); vehicleDrawBox(boxAt(x, y, ca, sa, du, dv, z0, z1), fill(col), isect); };
  const egg = (u, v, du, dv, z0, z1, col, ca, sa) => box(u, v, du, dv, z0, z1, col, ca, sa, rayEgg), P = {
    fins: () => { for (const s of [-1, 1]) { const [x, y] = at(-hl + .05, s * hw * .72); vehicleDrawBox({ ...boxAt(x, y, -hx, -hy, .062, .007, roof - .004, roof + .06), back: .04 }, fill((f, L) => HIT.u > .05 && HIT.w > roof + .014 && HIT.w < roof + .038 ? C(RED, brakeLit(m) ? 15 : 7) : lit(ORANGE, 1.2)(f, L)), rayWedge); } },
    stalk: () => { box(-.02, 0, .008, .008, roof, roof + .03, lit(BRICK)); box(-.034, 0, .02, .007, roof + .026, roof + .037, lit(GREEN, .8)); egg(.03, .02, .034, .018, roof + .001, roof + .012, lit(GREEN, 1.3)); },
    key: () => { // on a post through the roof, round and round: faster the faster it's going, and it never quite stops
      const turn_ = m.rareTurn = (m.rareTurn ?? 0) + clamp(T - (m.rareAt ?? T), 0, .1) * (.8 + Math.abs(m.v || 0) * 2.6); m.rareAt = T; const ca = Math.cos(turn_), sa = Math.sin(turn_), z = roof + .024, brass = lit(YEL, 1.3);
      egg(-.02, 0, .022, .022, roof - .004, roof + .008, brass); box(-.02, 0, .007, .007, roof, z + .012, brass);
      box(-.02, 0, .075, .008, z, z + .066, (f, L) => { const d = Math.hypot(Math.abs(HIT.u) - .041, (HIT.w - z - .033) * 1.02), neck = Math.abs(HIT.u) < .014 && HIT.w < z + .045; return d > .033 && !neck || d < .015 ? null : brass(f, L); }, ca, sa); },
    blower: () => { const u = hl * .62; box(u, 0, .036, .03, top - .002, top + .018, lit(GRAY, 1.4)); box(u, 0, .03, .034, top + .018, top + .044, (f, L) => f === 1 ? fract(HIT.v * 45) < .3 ? C(GRAY, 3 + L * .3) : C(RED, 3 + (m.rpm ? 1.5 : 0) + Math.sin(T * 20)) : lit(WHITE, 1.1)(f, L)); for (const s of [-1, 1]) box(u - .03, s * .032, .01, .006, top + .006, top + .036, lit(GRAY, 1.6)); },
    pipes: () => { for (const s of [-1, 1]) for (const z of [.02, .034]) box(-.03, s * (hw + .009), hl * .42, .006, z, z + .009, lit(WHITE, 1.05)); },
    stacks: () => { for (const s of [-1, 1]) { box(cof - chl - .012, s * hw * .8, .011, .011, top - .01, roof + .06, lit(WHITE, .95)); box(cof - chl - .012, s * hw * .8, .008, .008, roof + .06, roof + .066, () => C(BLACK, 0)); } },
    dome: () => { egg(-.07, 0, .072, .072, roof - .05, roof + .055, (f, L) => { const s = hash(Math.floor(HIT.u * 90), Math.floor(HIT.v * 90), 7721); return Math.abs(HIT.v) < .012 && HIT.u > 0 ? C(GRAY, .4) : s > .93 ? C(YEL, 7 + 4 * Math.sin(T * 2 + s * 99)) : lit(STONE, 1.05)(f, L); }); box(.005, 0, .035, .008, roof + .024, roof + .04, lit(GRAY, 1.2)); },
    boards: () => { for (const u of [cof + chl * .55, cof - chl * .55]) box(u, 0, .006, hw * .8, roof, roof + .016, lit(GRAY, .7)); for (const [v, c, c2, z] of [[-.04, ORANGE, WHITE, .016], [.034, WHITE, RED, .04]]) box(cof + .02, v, .2, .042, roof + z, roof + z + .02, (f, L) => { const q = HIT.u / .2, w_ = .042 * Math.sqrt(Math.max(0, 1 - Math.abs(q) ** 2.4)); return f < 5 && Math.abs(q) > .8 && HIT.w < roof + z + (Math.abs(q) - .8) * .08 || Math.abs(HIT.v) > w_ + .002 && f > 4 ? null : lit(Math.abs(HIT.v) < .006 || Math.abs(q - .45) < .06 ? c2 : c, 1.15)(f, L); }); },
    duck: () => { const y_ = (f, L) => C(YEL, (4 + L * .55) * (f === 6 ? .5 : shadeFace(f)) + (HIT.w > roof + .06 ? 1 : 0)), z = roof + .002; // facing the way it's going, which is more than can be said for most
      egg(-.03, 0, .1, .072, z, z + .082, y_); egg(-.115, 0, .03, .03, z + .045, z + .085, y_); for (const s of [-1, 1]) egg(-.035, s * .066, .05, .018, z + .026, z + .066, (f, L) => C(YEL, 2.8 + L * .45));
      egg(.035, 0, .05, .048, z + .062, z + .156, (f, L) => HIT.u > .012 && Math.abs(Math.abs(HIT.v) - .027) < .01 && HIT.w > z + .115 && HIT.w < z + .134 ? C(GRAY, 0) : y_(f, L)); egg(.09, 0, .026, .026, z + .092, z + .112, lit(ORANGE, 1.4)); },
    ball: () => { const z = roof + .012, turn_ = T * .9; box(cof, 0, .006, .006, roof, z + .01, lit(GRAY)); egg(cof, 0, .056, .056, z, z + .112, (f, L) => { const ph = Math.atan2(HIT.v, HIT.u) + turn_, c = Math.floor(ph * 4.5), r = Math.floor(HIT.w * 65), s = hash(mod(c, 28), r, 7723), fl = fract(s * 5 + T * .8); return fl > .86 ? C(WHITE, 15) : C([GRAY, CYAN, MAG, WHITE][Math.floor(s * 4)], 2.5 + L * .3 + s * 4); }); },
    lamps: () => { box(hl * .8, 0, .006, hw * .8, top, top + .01, lit(GRAY, .6)); for (const k of [-1.5, -.5, .5, 1.5]) egg(hl * .82, k * .04, .014, .018, top + .006, top + .042, (f, L) => HIT.u > .002 ? C(dark ? WHITE : YEL, dark ? 15 : 8 + L * .3) : C(GRAY, 1 + L * .1)); },
    bigwing: () => { const u = -hl + .012; for (const s of [-1, 1]) box(u, s * hw * .8, .012, .005, top, roof + .05, lit(GRAY, .5)); for (const [z, d] of [[roof + .046, .034], [roof + .018, .024]]) box(u, 0, d, hw * 1.06, z, z + .008, (f, L) => f === 5 || f === 6 ? lit(RED, 1.3)(f, L) : lit(WHITE)(f, L)); for (const s of [-1, 1]) box(u, s * hw * 1.06, .036, .004, roof + .01, roof + .064, lit(RED, 1.2)); },
    horns: () => { const u = cof + chl * .7, bone = lit(STONE, 1.7), tip = lit(GRAY, .8); egg(u, 0, .02, .04, roof - .006, roof + .034, lit(BRICK, 1.1)); for (const s of [-1, 1]) { egg(u, s * .072, .019, .052, roof + .006, roof + .044, bone); egg(u + .004, s * .122, .017, .02, roof + .016, roof + .085, bone); egg(u + .012, s * .124, .012, .013, roof + .066, roof + .124, tip); } },
  };
  for (const k of R.parts) P[k]?.();
}
