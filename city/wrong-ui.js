// ===== wrongness in the street (wrong.js has the value and whose turn it is): a figure in a long coat, a little way behind
// you, who isn't there once you've lost sight of them; and everyone near you stopped and facing you, till you move.
let wrongFigure = null, wrongFigureTry = 0, wrongStare = null, wrongStill = 0, wrongLast = null;
const WRONG_FIG = { near: 0.8, far: 1.3, shy: 0.6, lost: 4, looks: 3 }; // (in tens of metres: how far back it keeps, any further and it's too small to see; how close it lets you; how far off you lose it; how many looks you get)
const wrongFigureLook = () => figLook({ hair: 'short', top: 'coat', bot: 'pants',
  col: { hair: [GRAY, 1], skin: FIG_SKINS[1], top: [GRAY, 2], inner: [GRAY, 4], bot: [GRAY, 1], belt: [GRAY, 1], shoe: [GRAY, 1] } });
const wrongInView = (x, y, d) => d < 0.01 || (rel(x - px) * Math.cos(a) + rel(y - py) * Math.sin(a)) / d > 0.62;
const wrongClear = (x, y) => !isWater(x, y) && free(x, y);
// no wall in any cell on the way: lineOfSight looks every third of a cell, and can step over the corner of a building that hides it
function wrongOpen(x, y) {
  const ex = rel(x - px), ey = rel(y - py), sx = Math.sign(ex), sy = Math.sign(ey);
  let cx = Math.floor(px), cy = Math.floor(py), tx = ex ? (cx + (sx > 0) - px) / ex : Infinity, ty = ey ? (cy + (sy > 0) - py) / ey : Infinity;
  while (Math.min(tx, ty) < 1) {
    if (tx < ty) { cx += sx; tx += 1 / Math.abs(ex); } else { cy += sy; ty += 1 / Math.abs(ey); }
    if (map[idx(cx, cy)] > 0.15) return false;
  }
  return true;
}
function wrongFigureSpot() {
  for (let k = 0; k < 24; k++) {
    const an = a + Math.PI + (Math.random() - 0.5) * 1.6, d = WRONG_FIG.near + Math.random() * (WRONG_FIG.far - WRONG_FIG.near), x = px + Math.cos(an) * d, y = py + Math.sin(an) * d;
    if (wrongClear(x, y) && (!ROAD[idx(Math.floor(x), Math.floor(y))] || pedOnPavement({ x, y })) && wrongOpen(x, y)) return [worldCoord(x), worldCoord(y)];
  }
  return null;
}
function stepWrongFigure(dt) {
  if (mode !== 'walk' || freecam || wrongBusy() && wrongForce !== 'figure') { wrongFigure = null; return; }
  const f = wrongFigure;
  if (!f) {
    if (T < wrongFigureTry || !wrongMay('figure')) return;
    wrongFigureTry = T + 1;
    if (wrongForce !== 'figure' && Math.random() > 0.02) return; // (some time in the day, not first thing)
    const at = wrongFigureSpot(); if (at) wrongFigure = { x: at[0], y: at[1], ph: 0, looks: 0, seen: 0, inView: false, look: wrongFigureLook() };
    return;
  }
  const ex = rel(px - f.x), ey = rel(py - f.y), d = Math.hypot(ex, ey), see = lineOfSight(px, py, f.x, f.y), inView = see && wrongInView(f.x, f.y, d);
  if (inView) { if ((f.seen += dt) > 0.25 && !f.spent) { f.spent = true; wrongSpend('figure'); } }
  else if (f.inView && f.seen > 0.25) f.looks++;
  f.inView = inView;
  if (!see || d > WRONG_FIG.lost || d < 0.35 || f.looks >= WRONG_FIG.looks) { wrongFigure = null; return; } // (round a corner from you, and that's that)
  f.facing = [ex / d, ey / d];
  const go = !inView && d > WRONG_FIG.far ? 0.8 : inView && d < WRONG_FIG.shy ? -0.95 : 0; // (it only comes on while you're not looking)
  if (go) { const x = f.x + ex / d * go * dt, y = f.y + ey / d * go * dt; if (wrongClear(x, y)) { f.x = worldCoord(x); f.y = worldCoord(y); f.ph += dt * 5; if (go < 0) f.facing = [-ex / d, -ey / d]; } }
}
function stepWrongStare(dt) {
  const moved = !wrongLast || Math.hypot(rel(px - wrongLast[0]), rel(py - wrongLast[1])) > 0.002; wrongLast = [px, py];
  wrongStill = moved || mode !== 'walk' ? 0 : wrongStill + dt;
  if (wrongStare) {
    if (moved || mode !== 'walk' || (wrongStare.t += dt) > 25) { wrongStare = null; return; } // (and they carry on: their stop runs out)
    for (const p of wrongStare.who) if (!p.dead && !p.down && !p.flee) { const ex = rel(px - p.x), ey = rel(py - p.y), d = Math.hypot(ex, ey) || 1; p.talk = Math.max(p.talk || 0, 0.3); p.facing = [ex / d, ey / d]; }
    return;
  }
  if (wrongStill < 2 || net.on || !wrongMay('stare')) return; // (in multiplayer the crowd's everybody's)
  const who = people.filter(p => !p.hidden && !p.dead && !p.down && !p.flee && !p.follow && !p.hooked && !p.help && near(p.x, p.y, px, py) < 4 && lineOfSight(px, py, p.x, p.y));
  if (who.length < (wrongForce ? 1 : 3)) return;
  wrongStare = { who, t: 0 }; wrongSpend('stare');
}
let wrongTod = null;
function stepWrong(dt) {
  if (hurrying() && wrongTod != null) { const h = mod(tod - wrongTod, 24); if (h < 12) wrongWatch(h); }
  wrongTod = tod;
  stepWrongFigure(dt); stepWrongStare(dt);
}
function drawWrong(R) { // (city-sprites.js, with the people)
  const f = wrongFigure; if (!f) return;
  drawFigure(...R(f.x, f.y), walkGround(f.x, f.y), 0.175, f.facing?.[0] || 0, f.facing?.[1] || 1, f.look, walkPose(f), { hold: f });
}
// dev tools (dev.js, Other)
const WRONG_NAMES = { talk: 'Odd line (talk to someone)', paper: 'Notice (read a newspaper)', figure: 'Figure behind you', echo: 'Same line twice (talk to two people)', order: 'Shop knows your order (buy something)', stare: 'Everyone stares (stand still near people)' };
function wrongDev(act) {
  wrongSettle();
  const plan = wrongPlan();
  return `<div class="grp">wrongness</div><p class="note">${wrong.woke ? `awake, never below ${wrong.base.toFixed(1)}; today: ${plan.join(', ') || 'nothing'}${wrongSpentToday().length ? `; done: ${wrongSpentToday().join(', ')}` : ''}` : 'dormant'}${wrongForce ? `; waiting for: ${wrongForce}` : ''}</p>
    <label class="note">level <input type="range" min="0" max="100" step="1" value="${Math.round(wrong.level)}" data-set="wrong" aria-label="Wrongness level"> <output>${Math.round(wrong.level)}</output></label>
    <div class="bar">${act('Wake it', () => { wrongWake(); wrong.level = Math.max(wrong.level, 10); })}${act('Back to dormant', wrongReset)}${act('New day (falls 4)', () => { dayNum++; })}</div>
    <p class="note">make one happen, at any level, not counting against today</p><div class="bar">${Object.keys(WRONG_ODD).map(k => act(WRONG_NAMES[k], () => { wrongForce = k; wrongFigure = wrongEchoed = wrongStare = null; closeDev(); })).join('')}</div>`;
}
