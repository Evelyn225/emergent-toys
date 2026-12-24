// What's outside a window (homeCityView, rooms.js): the ground, the sea and the sky along one ray from indoors, in the
// same solid colours as the streets have them. Homes, hotel rooms, shop doors and the lighthouse's lamp room share it.
const VIEW_FAR = 220; // cells: how far off the ground is still told apart (past that, and past the buildings cityRay finds, it's all haze)
// The ground at (wx, wy), d cells off along (vx, vy)
function viewGround(i, wx, wy, vx, vy, d) {
  d *= Math.hypot(vx, vy);
  const x = i % cols, r = (i - x) / cols, haze = clamp((d - 12) / 60, 0, 1);
  if (seaAt(wx, wy) && !onPier(wx, wy)) {
    if (oceanFrozen()) { iceOceanCell(i, wx, wy, d, .55); return true; }
    seaCell(i, r, x, vx, vy, wx, wy, d, 1);
    const shore = d < 14 ? seaShoreBand(wx, wy) : null, foam = shore ? shoreWaveFoam(wx, wy, shore.edge, shore.limit) : 0;
    if (foam > .15) BG[i] = C(foam > .55 ? WHITE : CYAN, day * (5 + foam * 5) + (1 - day) * (2 + foam * 3));
    return set(i, ' ', 0), true;
  }
  const cell = idx(Math.floor(wx), Math.floor(wy)), road = ROAD[cell], fp = d / projY, fine = clamp(1 - fp / .12, 0, 1);
  if (road) {
    const line = coveGroove(road === 1 ? wx + .5 : wy + .5, 1, .05, fp);
    BG[i] = line > .4 ? C(YEL, 1 + day * 6 * line) : C(GRAY, 1 + day * 3.4);
    return set(i, ' ', 0), true;
  }
  if (onPier(wx, wy)) { BG[i] = C(BRICK, 1 + day * 4 - coveGroove(wy * 6, 1, .12, fp * 6)); return set(i, ' ', 0), true; }
  const shore = seaShoreBand(wx, wy); // sand, rocks, then grass
  const s = shore && shore.edge < 5 ? islandShoreSurface(wx, wy, shore.edge, shore.beach) : null, grass = !s || s.background === GREEN;
  const mottle = (noise(wx * 2.2, wy * 2.2, 1911) - .5) * 1.4 * fine + (noise(wx * .5, wy * .5, 1912) - .5) * .9;
  BG[i] = C(s && !s.water ? s.background : s ? BLUE : GREEN, Math.max(.6, 1 + day * (grass ? 3.4 : s.background === WARM ? 2 : 4.6) * (s ? s.tone : 1) + mottle * (.4 + day * .6) + haze * day));
  return set(i, ' ', 0), true;
}
// The sky along (vx, vy), up = its slope: the outdoor sky's own colours, sunset, clouds and stars. (Clouds thin
// out above the horizon sooner than outdoors: through a window they'd only be specks)
function viewSky(i, vx, vy, up) {
  const x = i % cols, r = (i - x) / cols, az = Math.atan2(vy, vx);
  if (skyFill(i, r, x, vx, vy, Math.max(up, 0), az, smooth(clamp((up - .05) / .15, 0, 1)))) return true;
  return set(i, night > .5 && overcast < .4 && hash(Math.floor(az * 100), Math.floor(up * 100), 889) > .985 ? '.' : ' ', C(WHITE, 12)), true;
}
