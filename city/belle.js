// Belle stone cornices, balconies and copper roofs use the shared geometry from belle-geometry.js.
function belleDetailShade(o, i, t, L) {
  const base = [STONE, WHITE, GRAY, BRICK, STONE][o.material || 0], z = HIT.w, fp = t / projY;
  if (o.kind === 'iron') { // wrought iron: a lit top rail, a bottom rail, bars and a scroll between, see-through between them
    const rail = z > o.z1 - 0.012, foot = z < o.z0 + 0.009;
    const bars = roadBands(HIT.u + .5 / 13, 1 / 13, .12, fp), scroll = Math.abs(fract(HIT.u * 7) - 0.5) < Math.sin((z - o.z0) / 0.11 * Math.PI) * 0.15;
    if (HIT.face >= 5 || rail || foot || bars > .5 || scroll) {
      BG[i] = C(GRAY, Math.max(.6, HIT.face >= 5 || rail ? 1.6 + L * .16 : .8 + L * .1 + (fract(HIT.u * 13) < .5 ? .3 : 0)));
      return set(i, ' ', 0), true;
    }
    return false;
  }
  let lv = (1 + L * 0.32) * shadeFace(HIT.face);
  if (o.kind === 'cornice' && HIT.face < 5) { // a crown lit along its top, a shadow under its projection, dentils along the bed
    const h = (z - o.z0) / (o.z1 - o.z0);
    if (h > .82) lv += .9; else if (h > .68) lv -= .9;
    else if (h < .3 && roadBands(HIT.u * o.c + HIT.v * o.s, .02, .5, fp) > .5) lv -= .6;
  } else if (o.kind === 'slab' && HIT.face < 5) lv += z > o.z1 - .008 ? .6 : -.2; // a balcony slab's nosing catching the light
  else if (o.kind === 'bracket' && HIT.face < 5) lv *= .7 + .5 * (z - o.z0) / (o.z1 - o.z0); // a console, shaded as it curls in under the slab
  BG[i] = C(base, lv);
  return set(i, ' ', 0), true;
}
// Clip the ray against the ten planes of a mansard: four walls, floor, ridge and four inclined faces.
function rayMansard(ox, oy, oz, rx, ry, rz, b, limit = Infinity) {
  let entry = 0, exit = Infinity, face = 5;
  const x = ox - b.x, y = oy - b.y, planes = b.planeData || roofPlaneData(b.planes);
  for (let j = 0; j < planes.length; j += 4) {
    const nx = planes[j], ny = planes[j + 1], nz = planes[j + 2];
    const dist = planes[j + 3] - nx * x - ny * y - nz * oz, vel = nx * rx + ny * ry + nz * rz;
    if (Math.abs(vel) < 1e-8) { if (dist < 0) return -1; continue; }
    const t = dist / vel;
    if (vel < 0 && t > entry) { entry = t; face = j / 4; } else if (vel > 0) exit = Math.min(exit, t);
    if (entry > exit || entry >= limit) return -1; // (misses it, or what's in front of it is already drawn)
  }
  if (entry < 0.02 || exit < 0) return -1;
  HIT.u = x + rx * entry; HIT.v = y + ry * entry; HIT.w = oz + rz * entry; HIT.face = face;
  return entry;
}
function drawBelleBuildings() {
  forNear(belleBuildingsB, b => {
    const [vx, vy] = R(b.x, b.y);
    if (b.access || Math.hypot(vx, vy) > vis + 8) return;
    for (const part of b.roofParts) if (mayShow(vx + part.x - b.x, vy + part.y - b.y, part.hl, part.hw, b.h, b.h + 0.45)) drawBox({ ...boxAt(vx + part.x - b.x, vy + part.y - b.y, 1, 0, part.hl, part.hw, b.h, b.h + 0.45), planeData: part.planeData }, (i, t, L) => {
      const across = HIT.face < 8 ? part.y + HIT.v : part.x + HIT.u;
      // standing seams catching the light, filtered so they fade to a sheen far off; the hips and ridge capped brighter
      const seam = roadLine((.5 - Math.abs(fract(across * 5) - 0.5)) / 5, .016, t / projY);
      const insetX = part.hl - Math.abs(HIT.u), insetY = part.hw - Math.abs(HIT.v);
      const hip = HIT.face >= 6 && Math.abs(insetX - insetY) < .02;
      const ridge = HIT.face >= 6 && Math.min(insetX, insetY) > .63;
      BG[i] = C(GREEN, 1 + L * BELLE_ROOF_LIGHT[HIT.face] + seam * .9 + (hip || ridge ? 1 : 0));
      set(i, ' ', 0);
      if (HIT.face === 4 || HIT.face >= 6)
        paintSettledSnow(i, part.x + HIT.u, part.y + HIT.v, L * 0.6, HIT.face === 4 ? 1 : 0.55,0,HIT.w);
      return true;
    }, rayMansard);
    if (fract(b.seed * 19) < 0.35) {
      const tx = b.x1 - 0.65, ty = b.y0 + 0.65;
      if (SHOP[idx(tx, ty)] === b.sh) drawCopperDome(...R(tx, ty), b.h + 0.38, 0.46, 0.48, b.h + 0.08);
    }
  });
  forNear(belleDetailsB, o => {
    if (!boxMayShow(o, rel(o.x - px), rel(o.y - py))) return;
    // The inhabited balcony replaces decorative ironwork across its French doors.
    if (owned.homes.some(home => {
      const b = homeBalconyBounds(home);
      return b && Math.abs(o.x - b.x0) < .25 && Math.abs(o.y - b.y) < .9 && o.z1 > b.z - .14 && o.z0 < b.z + .35;
    })) return;
    drawBox({ ...o, x: rel(o.x - px), y: rel(o.y - py) }, (i, t, L) => belleDetailShade(o, i, t, L));
  });
}
// Intersect the rounded opal glass itself, not its bounding box or a camera-facing disc.
function rayBelleGlobe(ox, oy, oz, rx, ry, rz, b) {
  const z = (b.z0 + b.z1) / 2, h = (b.z1 - b.z0) / 2;
  const x = (ox - b.x) / b.hl, y = (oy - b.y) / b.hw, w = (oz - z) / h;
  const ux = rx / b.hl, uy = ry / b.hw, uz = rz / h;
  const aa = ux * ux + uy * uy + uz * uz, bb = x * ux + y * uy + w * uz;
  const disc = bb * bb - aa * (x * x + y * y + w * w - 1);
  if (disc < 0) return -1;
  const t = (-bb - Math.sqrt(disc)) / aa;
  if (t < 0.01) return -1;
  const qx = ox + rx * t - b.x, qy = oy + ry * t - b.y;
  HIT.u = qx * b.c + qy * b.s; HIT.v = -qx * b.s + qy * b.c; HIT.w = oz + rz * t; HIT.face = 0;
  return t;
}
function belleLampShade(o, i, t, L) {
  if (o.kind === 'globe') {
    const normalZ = (HIT.w - (o.z0 + o.z1) / 2) / ((o.z1 - o.z0) / 2);
    const light = 0.65 + 0.35 * Math.max(0, normalZ);
    BG[i] = C(WHITE, lampsOn > .3 ? 7 + lampsOn * 7 * light : 2 + L * 0.35 * light + (normalZ > .65 ? .8 : 0)); // the opal globe: glowing white after dark, its crown catching the sky by day
    return set(i, ' ', 0), true;
  }
  const fluted = o.kind === 'pole' || o.kind === 'finial', gilt = !fluted && o.kind !== 'base'; // (the iron's bands and scrolls picked out in gold)
  BG[i] = C(gilt ? YEL : GRAY, (gilt ? 1.6 + L * .25 : 1 + L * 0.18) * shadeFace(HIT.face) + (HIT.face === 5 ? .5 : 0));
  return set(i, ' ', 0), true;
}
// Paired globes and ornamental ironwork remain solid and correctly foreshortened at every viewing distance.
function drawBelleLamp(vx, vy, ax, ay) {
  for (const o of belleLampParts(vx, vy, ax, ay)) {
    drawBox(o, (i, t, L) => belleLampShade(o, i, t, L), o.kind === 'globe' ? rayBelleGlobe : rayBox);
  }
}
