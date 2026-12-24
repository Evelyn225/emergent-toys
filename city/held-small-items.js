// ===== the small things: a picture for each that you'd know at a glance (pocket knife, telescope, firecrackers, the
// gift shop's star, red string, the two snow globes, car keys). Drawn as in held-dense-items.js: flat, in solid cells.

// --- pocket knife: held part open; Q swings it out and back
DENSE.pocketknife = it => {
  const phase = heldUsePhase(it), open = .62 + (phase >= 0 ? Math.sin(phase * Math.PI) * .38 : 0);
  const angle = -Math.PI / 2 - (1 - open) * Math.PI, ca = Math.cos(angle), sa = Math.sin(angle);
  return sculptSurface(46, 34, (x, y) => {
    const Y = y - 4, hw = 1.9 + .35 * Math.cos(Y * .75); // (the handle swells into your palm)
    if (Math.abs(x) < hw && y > -2.8 && y < 10.8) {
      if (y < -1) return Math.hypot(x, y + 2) < .6 ? ['#', C(GRAY, 7)] : dLit(.9 - x * .15, GRAY, 9); // the bolster, its pivot
      if (y > 9.4) return dLit(.8 - x * .15, GRAY, 8);
      if (Math.abs(x) < .75 && Math.abs(y - 3.2) < 1.3 || Math.abs(x) < 1.3 && Math.abs(y - 3) < .5) return ['#', C(YEL, 15)]; // the gardens' crest
      return x > hw - .5 ? ['#', C(GRAY, 13)] : dLit(.85 - x * .2, RED, 7); // (a steel liner down the open side)
    }
    const dy = y + 2, along = x * ca + dy * sa, across = -x * sa + dy * ca;
    const tip = clamp((along - 7.5) / 5, 0, 1), spine = -1.5 * (1 - tip * tip), edge = 1.8 * (1 - tip); // straight spine, rounded belly
    if (along > .5 && along < 12.5 && across > spine && across < edge) {
      if (along > 3 && along < 7 && Math.abs(across + .5) < .4) return ['#', C(GRAY, 6)]; // the nail nick
      return ['#', C(across > edge - 1 ? WHITE : GRAY, across > edge - 1 ? 15 : 11)];
    }
    return null;
  });
};

// --- brass telescope: three draws, pulled out, the barrel wrapped in leather, light in the big lens
DENSE.telescope = () => sculptSurface(46, 21, (x, y) => {
  const u = x * .94 - y * .34, v = x * .34 + y * .94; // (tilted up to the right)
  const ring = (at, r, w = .55) => Math.abs(u - at) < w && Math.abs(v) < r ? dLit(.95 - (v + r) / r * .4, YEL, 8) : null;
  const tube = (from, to, r, col, lo = 5, hi = 14) => u > from && u < to && Math.abs(v) < r ? [dFill(.5), C(col, lo + (hi - lo) * dCyl(v, r))] : null;
  if (dEll(u, v, 10.6, 0, 1.1, 3.9) < 1) return dEll(u, v, 10.7, 0, .75, 3) < 1 ? ['#', v < -1 ? C(WHITE, 15) : C(CYAN, 12 - v)] : ['#', C(YEL, 14)];
  return ring(-11, 2.3, .8) || ring(-6, 2.3) || ring(-1.2, 2.9) || ring(9.4, 3.9, .7)
    || tube(-11, -6, 1.5, YEL) || tube(-6, -1.2, 2.1, YEL) || tube(-1.2, 7.4, 2.8, BRICK, 4, 11) || tube(7.4, 10, 3.3, YEL);
});

// --- firecrackers: red paper tubes in pairs down a plaited fuse, gold at both ends; two pairs go with each use
DENSE.firecrackers = it => sculptSurface(26, 21, (x, y) => {
  const n = Math.max(1, it.uses) * 2, top = 8.5 - n * 2;
  if (Math.hypot(x - .5, (y - top + 3.4) * 1.1) < .9) return ['#', C(T % .4 < .2 ? YEL : ORANGE, 15)]; // the lit end
  if (y > top - 3 && y < top && Math.abs(x - Math.sin((y - top) * 1.4) * .5) < .4) return ['#', C(WARM, 12)];
  if (Math.abs(x) < .5 && y >= top && y < 9.2) return ['#', C(WARM, fract(y * .5) < .5 ? 13 : 8)];
  const k = Math.floor((y - top) / 2); if (y < top || k >= n) return null;
  const s = x < 0 ? -1 : 1, u = Math.abs(x), v = y - top - k * 2;
  if (u > (k & 1 ? 5 : 5.7)) return null; // (one a little shorter than the next)
  if (u > (k & 1 ? 4.2 : 4.9)) return ['#', C(YEL, v < .9 ? 15 : 11)];
  if (u < 1.3) return ['#', C(YEL, 10)];
  return ['#', C(RED, (v < .9 ? 14 : 7) - (s > 0 ? 1 : 0))];
});

// --- the gift shop's ASCII City Star: a cut stone like the real one, only glass, on its little stand
DENSE.replicastar = () => sculptSurface(28, 17, (x, y) => {
  if (y > 5.2) return y < 7.6 && Math.abs(x) < 3 + (y - 5.2) * .7 ? dText(x, y, 0, 6.2, 'STAR') ? [dText(x, y, 0, 6.2, 'STAR'), C(WHITE, 15), true] : ['#', C(BRICK, 9 - (y > 6.6 ? 3 : 0))] : null;
  const w = y < -2.6 ? 4.6 + (y + 6) * .9 : 7.7 * (1 - (y + 2.6) / 8.6); if (y < -6 || Math.abs(x) > w) return null;
  if (y < -5) return ['#', C(WHITE, x < 1 ? 15 : 12)]; // the table, on top
  if (y < -2.6) return ['#', C(CYAN, [15, 10, 13, 8, 12, 7][Math.floor((x / w + 1) * 2.99)])]; // the crown's facets
  if (y < -1.6) return ['#', C(CYAN, 15)]; // the girdle
  const q = x / w; // and the long ones, down to the point
  return ['#', C(q > -.75 && q < -.35 && y < 1 && Math.sin(T * 2.3) > .5 ? WHITE : CYAN, q < -.6 ? 13 : q < -.1 ? 9 : q < .35 ? 12 : q < .7 ? 7 : 5)];
});

// --- red string: a plaited band, a gold bead, two knotted tails
DENSE.redstring = () => sculptSurface(28, 14, (x, y) => {
  if (dEll(x, y, 0, 3.2, 1.7, 1.4) < 1) return dEll(x, y, -.4, 2.8, .6, .5) < 1 ? ['#', C(WHITE, 15)] : ['#', C(YEL, 14 - (y - 2) * 1.2)];
  for (const s of [-1, 1]) if (y > 4.2 && y < 6.6 && Math.abs(x - s * (.7 + (y - 4.2) * .5)) < .45) return ['#', C(RED, y > 5.8 ? 15 : 10)];
  const d = dEll(x, y, 0, -1, 7, 4.6); if (d > 1 || dEll(x, y, 0, -1, 5.5, 3.3) < 1) return null;
  return ['#', C(RED, fract(Math.atan2(y + 1, x) * 3.2 + d * 2) < .4 ? 15 : y < -1 ? 8 : 11)];
});

// --- snow globes: a rim of glass, water or sky in it, snow lying in the bottom, on a wooden base
function heldGlobe(x, y, base, inside) {
  if (y > 4.2) return y < 7.4 && Math.abs(x) < 4.7 + (y > 6.2 ? .8 : 0) ? base(x, y) || dLit(.75 - (y - 4.2) * .13, BRICK, 5, 11) : null;
  const d = dEll(x, y, 0, -1.4, 6.3, 6.4);
  if (d > 1) return null;
  if (d > .87) return ['#', C(x < 0 && y < 0 ? WHITE : CYAN, 13 - Math.max(0, x + y) * .4)];
  if (dEll(x, y, -3, -4.2, 1, .8) < 1) return ['#', C(WHITE, 15)]; // the shine on it
  return inside(x, y);
}
const globeSnow = (x, y, speed, much) => hash(Math.floor(x / 1.2), Math.floor(y - T * speed), 986) < much;
DENSE.snowglobe = () => sculptSurface(28, 17, (x, y) => heldGlobe(x, y, () => null, (x, y) => { // a clownfish, weed, coral
  if (dEll(x, y, -.4, -1, 3, 2.1) < 1) return x < -1.8 && x > -2.5 && y < -1 && y > -2.3 ? ['#', C(GRAY, 1)] : Math.abs(x + .4) < .6 ? ['#', C(WHITE, 15)] : ['#', C(ORANGE, 14 - (y + 1))]; // (one white band)
  if (x > 2.1 && x < 4 && Math.abs(y + 1) < (x - 1.5) * .9) return ['#', C(ORANGE, 11)];
  if (y > 2.6) return ['#', C(WHITE, 14)];
  if (Math.abs(x + 4 - Math.sin(y * 1.5) * .4) < .5 && y > .4) return ['#', C(GREEN, 12)];
  if (Math.abs(x - 3.4) < .9 && y > 1.4) return ['#', C(MAG, 13)];
  return globeSnow(x, y, 1.5, .06) ? ['#', C(WHITE, 15)] : ['#', C(BLUE, 8 - y * .5)];
}));
DENSE.cityglobe = () => sculptSurface(28, 17, (x, y) => heldGlobe(x, y, (x, y) => { // the city: its towers, and the weather outside
  const t = dText(x, y, 0, 5.8, 'ASCII CITY'); return t ? [t, C(YEL, 14), true] : null;
}, (x, y) => {
  const shaken = T - globeT < GLOBE_SETTLE, dark = night > .3, dim = weather !== 'clear';
  if (y > 3.4) return ['#', C(WHITE, 14)];
  if (globeSnow(x, y, shaken ? 4 : .6, shaken ? .3 : .05)) return ['#', C(WHITE, 15)];
  for (const [cx, w, top, col] of [[-3.6, 1, .2, BRICK], [-1.4, 1, -2.2, GRAY], [.9, .95, -4, CYAN], [3, .95, -1, WARM]]) {
    if (Math.abs(x - cx) > w || y < top) continue;
    const pane = Math.floor((x - cx + w) / D_ASPECT) & 1 && Math.floor(y - top) & 1;
    return pane ? ['#', C(dark || dim ? YEL : WHITE, 14)] : ['#', C(col, (dark ? 5 : 8) - (x > cx + .3 ? 2 : 0))];
  }
  if ((weather === 'rain' || weather === 'storm') && fract(x * .45 + y * .25 - T * 3) < .16) return ['#', C(CYAN, 11)];
  if (weather === 'storm' && fract(T * .7) < .05) return ['#', C(WHITE, 12)];
  if (weather === 'fog' && fract(y * .22 + Math.sin(x * .3 + T * .4) * .1) < .4) return ['#', C(GRAY, 11)];
  return ['#', dim ? C(GRAY, dark ? 4 : 8) : C(BLUE, dark ? 4 : 11 - y * .3)];
}));

// --- car keys: the car they're for on the fob, in enamel, and each make's own fob and key
// roof: [x, height] points of its outline, over wheels at `wheels`
const CAR_KEYS = {
  key_car_hatch: { fob: YEL, car: BLUE, metal: GRAY, round: 1, roof: [[-3.2, 1], [-2.4, 1.2], [-1.2, 2.9], [2.4, 2.9], [3.1, 1.4], [3.2, 1]], wheels: [-1.9, 2] },
  key_car_sedan: { fob: BLUE, car: WHITE, metal: GRAY, round: .5, roof: [[-4, 1], [-2.4, 1.2], [-1.4, 3.1], [1.4, 3.1], [2.4, 1.3], [4, 1.2]], wheels: [-2.5, 2.5] },
  key_car_sports: { fob: RED, car: YEL, metal: YEL, shield: true, round: 0, roof: [[-4, .8], [-1.2, 1.1], [0, 1.9], [1.2, 1.9], [2.8, 1.3], [4, 1.8]], wheels: [-2.6, 2.6] },
  key_car_suv: { fob: GREEN, car: WHITE, metal: GRAY, round: 0, roof: [[-3.8, 1.5], [-2.4, 1.7], [-1.8, 3.4], [3.6, 3.4], [3.8, 1.5]], wheels: [-2.3, 2.3] },
  key_car_pickup: { fob: BRICK, car: ORANGE, metal: YEL, round: .25, roof: [[-4, 1.3], [-2.6, 1.5], [-2, 3.1], [.2, 3.1], [.3, 1.4], [4, 1.4]], wheels: [-2.5, 2.6] },
  key_car_van: { fob: WHITE, car: RED, metal: GRAY, round: 0, roof: [[-4, 1.3], [-3, 2], [-2.2, 3.5], [4, 3.5], [4, 1]], wheels: [-2.5, 2.7] },
};
function heldCarKeys(it) {
  const K = CAR_KEYS[it.id];
  return sculptSurface(28, 21, (x, y) => {
    const v = y + 5, narrow = K.shield ? Math.max(0, v) * 1.25 : 0, w = 6.2 - narrow - K.round * Math.max(0, Math.abs(v) - 1.6) * 1.1;
    if (Math.abs(v) < 3.8 && Math.abs(x) < w) { // the fob
      if (Math.abs(v) > 2.9 || Math.abs(x) > w - .75) return ['#', C(K.fob, v < -2.9 || x < 0 && v < 2.9 ? 14 : 9)];
      const cy = v - (K.shield ? .2 : 1.2), pts = K.roof;
      for (const wx of K.wheels) if (Math.hypot(x - wx, cy - .3) < .85) return ['#', C(GRAY, 1)];
      for (let k = 1; k < pts.length; k++) if (x >= pts[k - 1][0] && x < pts[k][0]) {
        const h = pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * (x - pts[k - 1][0]) / (pts[k][0] - pts[k - 1][0]);
        if (cy < .3 && cy > -h) return cy < -1.4 && cy > -h + .5 && fract(x * .42) > .22 ? ['#', C(CYAN, 14)] : ['#', C(K.car, 13)]; // (its windows)
      }
      return ['#', C(K.fob, K.fob === WHITE ? 9 : 5)];
    }
    const ring = dEll(x, y, 0, -.4, 2, 1.5); if (ring < 1 && ring > .5) return ['#', C(GRAY, 14)];
    if (dEll(x, y, 0, 2.2, 2.6, 1.9) < 1) return dEll(x, y, 0, 1.6, .7, .5) < 1 ? ['#', C(GRAY, 3)] : ['#', C(K.metal, 13 - x)]; // the key: its bow
    if (y > 3.6 && y < 9.2 && Math.abs(x) < .9) return ['#', C(K.metal, x < -.2 ? 14 : 9)];
    return x >= .9 && x < 2.2 && (y > 5.2 && y < 6.4 || y > 7.2 && y < 8.6) ? ['#', C(K.metal, 11)] : null; // and its teeth
  });
}
for (const id in CAR_KEYS) DENSE[id] = heldCarKeys;
