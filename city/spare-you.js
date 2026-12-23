// ===== the spare you, from the shop in the backrooms (backroom-shop.js). It comes on a hanger. While it's in your bag, the
// next time you'd have come round in the hospital you get up where you are instead: no bill, nothing taken off you, and
// the police have the one they were after. The other one stays where it fell till an ambulance comes for it.
const spareSlot = () => inv.findIndex(it => it.id === 'spareyou');
const spareReady = () => !dream && spareSlot() >= 0;
const spareDown = () => ({ t: 0.2, dur: Infinity, fx: Math.cos(a), fy: Math.sin(a) });
const spares = []; // the ones out in the street: figures of nobody (gun.js bodies has them too, for the ambulance)
// passing out (actions.js passOut): true if there was one to use
function spareUse() {
  if (!spareReady()) return false;
  removeInventoryAt(spareSlot());
  const look = skaterLook(), step = [0.5, -0.5, 0.9, -0.9]; // (to one side of it, not on top of it)
  if (me) outOfCar();
  chute = climbing = plat = ride = null; if (pilot) { pilot.state = 'parked'; pilot.throttle = 0; pilot = null; } if (sea) { sea.v = 0; sea = null; }
  body.seat = null; body.down = null; body.z = body.vz = body.peak = 0; fx.skating = false; if (game) game = null;
  clearWanted();
  if (mode === 'room') {
    const it = figProp(px, py, look); Object.assign(it, { dead: true, down: spareDown(), spare: true, looted: true, h: 1.8 }); room.props.push(it);
    for (const s of step) { const x = px - Math.sin(a) * s, y = py + Math.cos(a) * s; if (roomOpen(x, y)) { px = x; py = y; break; } }
  } else {
    if (mode !== 'roof') { mode = 'walk'; roofH = 0; roofLot = null; [px, py] = overWater(px, py) ? nearestShore(px, py) : spotNear(px, py); }
    const up = mode === 'roof', it = { x: px, y: py, z: up ? roofH : walkGround(px, py), look, dead: true, down: spareDown(), spare: true, looted: true };
    spares.push(it); if (spares.length > 6) spares.shift();
    if (!up) bodies.push({ who: it, cop: false, x: it.x, y: it.y, t: T, amb: null, atT: 0 });
    for (const s of step) { const x = worldCoord(px - Math.sin(a) * s / 10), y = worldCoord(py + Math.cos(a) * s / 10); if (up ? roofLot?.has(idx(Math.floor(x), Math.floor(y))) : free(x, y) && !overWater(x, y)) { px = x; py = y; break; } }
  }
  needs.health = maxHealth(); needs.warned = ''; wrongAdd('spare');
  wakeT = 3; fade = 1; saveGame(); say('You get up. The other one doesn\'t.', 6);
  return true;
}
function drawSpares(R) { // (city-sprites.js, with the people)
  for (let k = spares.length - 1; k >= 0; k--) {
    const s = spares[k]; if (s.hidden || !bodies.some(b => b.who === s) && near(s.x, s.y, px, py) > 8) { spares.splice(k, 1); continue; }
    if (near(s.x, s.y, px, py) > vis) continue;
    if (sheeted(s)) drawSheet(s, ...R(s.x, s.y)); else drawFigure(...R(s.x, s.y), s.z, 0.175, -s.down.fx, -s.down.fy, s.look, 'dead');
  }
}
DENSE.spareyou = () => sculptSurface(34, 26, (x, y) => { // you, in the plastic, from the dry cleaner's
  if (y < -8) return Math.abs(Math.hypot(x, y + 9.6) - 1.3) < .45 && !(x < 0 && y > -9.6) || Math.abs(x) < .4 && y > -8.6 ? ['?', C(GRAY, 12)] : null;
  const wide = Math.min(5.6, 1 + (y + 8) * 1.7); if (Math.abs(x) > wide || y > 10.5) return null;
  if (Math.abs(x) > wide - .5 || y > 10) return ['|', C(WHITE, 10)];
  const tone = (k, l) => { const v = skaterLook().col?.[k]; return v ? C(v[0], v[1]) : l; };
  if (Math.hypot(x / 1.7, (y + 4) / 2.1) < 1) return y < -4.9 ? ['#', tone('hair', C(BRICK, 5))] : Math.abs(Math.abs(x) - .7) < .4 && Math.abs(y + 3.9) < .3 ? ['-', C(GRAY, 2)] : ['#', tone('skin', C(SKIN, 11))]; // (eyes shut)
  if (y > -2 && y < 4 && Math.abs(x) < 3.4) return ['#', tone('top', C(GREEN, 7))];
  if (y >= 4 && y < 9 && Math.abs(x) < 2.6 && Math.abs(x) > .3) return ['#', tone('bot', C(BLUE, 5))];
  return fract((x + y) * .16) < .16 ? ['/', C(WHITE, 9)] : [':', C(CYAN, 3)];
});
