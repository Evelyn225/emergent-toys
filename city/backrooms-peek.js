// ===== what's in the backrooms with you. A long way off, somebody very tall is looking at you round the end of a wall.
// It never appears: it's always already behind something when it starts, and leans out till its head and a shoulder
// are past the edge and the rest of it isn't. Walk about and it shifts to keep it that way; come closer and it goes back in, and there's nobody
// there when you get to the corner. And you have to keep looking at it. Look away, at anything, and it's gone.
// Every time you've seen it, the next is a bit nearer (never near). It doesn't do anything else.
// Pure: a grid of '#' and not, where you are, and whether a point's on your screen. backrooms-places.js draws it.
const PEEK = {
  first: [14, 30], again: [25, 65], soon: [3, 8], // seconds before the first; after you've seen it; after it's gone unseen
  far: 19, near: [12, 10, 8], shy: 0.6, // how far off it can be; how close, the first time, the second, and from then on; it goes back in at this much of that
  lean: 0.55, back: 1.3, // metres a second: out; and in, or tucking itself back as you move
  head: 0.32, headZ: 2.12, // its head: this far to the side of its feet, this high
  glimpse: 0.12, blink: 0.1, bored: 14, dark: 0.4, // seconds: to count as seen; off your screen before it's gone; out and never looked at; the lights off, if it can't get back behind anything
};
const peekWall = (grid, x, y) => (grid[Math.floor(y)]?.[Math.floor(x)] ?? '#') !== '.';
// is there nothing but air between two points? (cell by cell along the line)
function peekClear(grid, x0, y0, x1, y1) {
  const rx = x1 - x0, ry = y1 - y0, sx = rx < 0 ? -1 : 1, sy = ry < 0 ? -1 : 1, ddx = Math.abs(1 / rx), ddy = Math.abs(1 / ry);
  let x = Math.floor(x0), y = Math.floor(y0), tx = (rx < 0 ? x0 - x : x + 1 - x0) * ddx, ty = (ry < 0 ? y0 - y : y + 1 - y0) * ddy;
  if (Number.isNaN(tx)) tx = Infinity; if (Number.isNaN(ty)) ty = Infinity;
  for (;;) {
    if (peekWall(grid, x, y)) return false;
    if (Math.min(tx, ty) >= 1) return true;
    if (tx < ty) { tx += ddx; x += sx; } else { ty += ddy; y += sy; }
  }
}
// which way is sideways for something at (x, y), as you see it (side: 1 or -1)
function peekAcross(you, x, y, side) { const X = x - you.x, Y = y - you.y, d = Math.hypot(X, Y) || 1; return [-Y / d * side, X / d * side]; }
// what shows of it: head, how much of its head (0..1); any, whether the middle of it does; tail, the side of it that ought to be hidden
function peekShows(grid, you, x, y, side) {
  const [ax, ay] = peekAcross(you, x, y, side), see = u => peekClear(grid, you.x, you.y, x + ax * u, y + ay * u);
  return { head: [-0.16, 0, 0.16].filter(e => see(PEEK.head + e)).length / 3, tail: see(-0.12), any: see(0.05) };
}
const peekHidden = s => !s.head && !s.tail && !s.any;
// somewhere for it: { x, y, side }, out of sight and with a way out to where only its head would be; null if this try has none.
// stand(x, y): can something stand there?
function peekSpot(grid, you, heading, near, stand, rnd = Math.random) {
  const an = heading + (rnd() - 0.5) * (rnd() < 0.7 ? 1.6 : Math.PI * 2), d = near + rnd() * (PEEK.far - near), x = you.x + Math.cos(an) * d, y = you.y + Math.sin(an) * d;
  if (!stand(x, y)) return null;
  for (const side of rnd() < 0.5 ? [1, -1] : [-1, 1]) {
    if (!peekHidden(peekShows(grid, you, x, y, side))) continue;
    const [ax, ay] = peekAcross(you, x, y, side);
    for (let s = 0.1; s < 1.7; s += 0.1) {
      const u = x + ax * s, v = y + ay * s; if (!stand(u, v)) break;
      const shows = peekShows(grid, you, u, v, side);
      if (shows.tail) break;
      if (shows.head === 1 && shows.any) return { x, y, side };
    }
  }
  return null;
}
const peekWait = ([lo, hi], rnd) => lo + rnd() * (hi - lo);
const peekNew = (rnd = Math.random) => ({ at: null, wait: peekWait(PEEK.first, rnd), seen: 0, dark: 0 });
const peekNear = P => PEEK.near[Math.min(P.seen, PEEK.near.length - 1)];
function peekGone(P, rnd) { const seen = P.at.looked >= PEEK.glimpse; P.at = null; P.wait = peekWait(seen ? PEEK.again : PEEK.soon, rnd); return seen ? 'gone' : ''; }
// a step. w: { grid, you: { x, y }, heading, stand, onScreen(x, y, z) }. Returns 'seen', the first moment you've seen it; 'gone'; 'dark'; or ''
function peekStep(P, dt, w, rnd = Math.random) {
  if (P.dark > 0) { P.dark -= dt; if (P.dark <= 0) { P.dark = 0; return P.at ? peekGone(P, rnd) : ''; } return ''; }
  if (!P.at) {
    if ((P.wait -= dt) > 0) return '';
    for (let k = 0; k < 24 && !P.at; k++) { const s = peekSpot(w.grid, w.you, w.heading, peekNear(P), w.stand, rnd); if (s) P.at = { ...s, from: Math.hypot(s.x - w.you.x, s.y - w.you.y), looked: 0, away: 0, idle: 0, stuck: 0, going: false }; }
    return '';
  }
  const f = P.at, d = Math.hypot(f.x - w.you.x, f.y - w.you.y); let shows = peekShows(w.grid, w.you, f.x, f.y, f.side);
  if (d < peekNear({ seen: P.seen - (f.counted ? 1 : 0) }) * PEEK.shy) f.going = true;
  const way = f.going ? -PEEK.back : shows.head < 1 || !shows.any ? PEEK.lean : shows.tail ? -PEEK.back : 0;
  if (way) {
    const [ax, ay] = peekAcross(w.you, f.x, f.y, f.side), x = f.x + ax * way * dt, y = f.y + ay * way * dt;
    if (w.stand(x, y)) { f.x = x; f.y = y; f.stuck = 0; } else f.stuck += dt;
    shows = peekShows(w.grid, w.you, f.x, f.y, f.side);
  }
  if (f.going && peekHidden(shows)) return peekGone(P, rnd);
  const [ax, ay] = peekAcross(w.you, f.x, f.y, f.side);
  const see = (shows.head > 0 || shows.any) && w.onScreen(f.x + ax * PEEK.head, f.y + ay * PEEK.head, PEEK.headZ);
  if (see && f.going && f.stuck > 0.3) { P.dark = PEEK.dark; return 'dark'; } // (nowhere to go back to, and you're nearly on it)
  if (see) { f.away = 0; f.looked += dt; if (!f.counted && f.looked >= PEEK.glimpse) { f.counted = true; P.seen++; return 'seen'; } return ''; }
  if (f.looked > 0) return (f.away += dt) >= PEEK.blink ? peekGone(P, rnd) : '';
  return (f.idle += dt) > PEEK.bored ? peekGone(P, rnd) : '';
}
