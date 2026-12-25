// ===== the umbrella, open over you: a real one, a shallow dome of eight panels on ribs, up its shaft from your fist. Each
// cell of the screen looks for it along its own line of sight, so from under it you see the front of the rim across the
// top of the picture, and all of the inside if you look up.
// Metres from your eye, ahead, to the right and up: the shaft's ahead of you by at; the hub's up at hub; r: how far out
// the ribs reach; drop: how far below the hub the rim hangs; scallop: how much shorter it is between two ribs.
const UMBRELLA = { at: .36, hub: .7, r: .66, drop: .27, ribs: 8, scallop: .07, spreader: .5 };
const umbrellaSway = () => calmFx() ? 0 : Math.sin(T * 1.7) * .012;
function drawOpenUmbrella(handX, handY, u) {
  const U = UMBRELLA, W = cv.width, H = cv.height, w = W / cols, h = H / rows, tilt = umbrellaSway();
  const side = (handX / w - cols / 2) / projX * U.at, hub = [U.at, side + tilt]; // (the shaft goes straight up from your hand, wherever it's got to)
  const light = 2.6 + day * 4.2, turn = .2; // (turn: a rib doesn't point straight ahead, but nearly)
  const screen = (f, s, z) => [(cols / 2 + s / f * projX) * w, (hor - z / f * projY) * h];
  // the fabric, in runs of one colour along each row
  for (let r = 0; r < Math.min(rows, hor); r++) {
    const up = (hor - r - .5) / projY; let run = 0, from = 0;
    for (let c = 0; c <= cols; c++) {
      let col = 0;
      if (c < cols) {
        const across = (c + .5 - cols / 2) / projX;
        // along (1, across, up) * t: the dome's under side is z = hub - drop * (distance from the shaft / r)^2
        const k = U.drop / (U.r * U.r), A = k * (1 + across * across), B = up - 2 * k * (hub[0] + across * hub[1]), D = k * (hub[0] ** 2 + hub[1] ** 2) - U.hub;
        const q = B * B - 4 * A * D, t = q < 0 ? -1 : (-B + Math.sqrt(q)) / (2 * A);
        if (t > 0) {
          const f = t - hub[0], s = across * t - hub[1], d = Math.hypot(f, s) / U.r, slot = (Math.atan2(s, f) / TAU + 1) * U.ribs + turn;
          const m = Math.abs(fract(slot) - .5) * 2, edge = 1 - U.scallop * (1 - m * m); // m: 1 at a rib, 0 midway
          if (d <= edge) {
            const cell = t / projX / U.r, rib = (1 - m) * Math.PI / U.ribs * d < Math.max(.011, cell * .6);
            // light through the cloth: brighter out toward the rim and in the belly of a panel, and on the side the sky's open
            col = rib ? C(GRAY, 3 + light * .75) : d > edge - Math.max(.035, cell * .8) ? C(BLUE, light + 4.5)
              : C(BLUE, light * (.62 + .5 * d) + (1 - m) * 1.3 + (Math.floor(slot) & 1 ? .9 : 0));
          }
        }
      }
      if (col === run) continue;
      if (run) { g.fillStyle = PAL[run]; g.fillRect(Math.floor(from * w), Math.floor(r * h), Math.ceil(c * w) - Math.floor(from * w), Math.ceil((r + 1) * h) - Math.floor(r * h)); }
      run = col; from = c;
    }
  }
  // the stretchers from the runner on the shaft to the ribs, then the shaft
  const stick = (a, b, wide, col) => { // (between two points in space, whichever part of it is in front of you)
    const near = .08; if (a[0] < near && b[0] < near) return;
    const cut = (p, q) => p[0] >= near ? p : p.map((v, i) => v + (q[i] - v) * (near - p[0]) / (q[0] - p[0]));
    const [x0, y0] = screen(...cut(a, b)), [x1, y1] = screen(...cut(b, a));
    activityPixelSegment({ x: x0, y: y0 }, { x: x1, y: y1 }, wide, wide, col);
  };
  const runner = [hub[0], hub[1], U.hub - U.drop * 1.05], tips = [];
  for (let k = 0; k < U.ribs; k++) {
    const an = (k - turn) / U.ribs * TAU, at = d => [hub[0] + Math.cos(an) * d * U.r, hub[1] + Math.sin(an) * d * U.r, U.hub - U.drop * d * d];
    stick(runner, at(U.spreader), h * .3, C(GRAY, 3 + light * .6)); tips.push(at(1));
  }
  const top = screen(hub[0], hub[1], U.hub);
  activityPixelSegment({ x: handX, y: handY }, { x: top[0], y: Math.max(top[1], -u) }, u * .17, u * .15, C(GRAY, 6 + light));
  // drips off the ends of the ribs
  g.fillStyle = PAL[C(CYAN, 5 + light)];
  tips.forEach((p, k) => {
    const fall = fract(T * .9 + k * .37); if (p[0] < .1) return;
    const [x, y] = screen(p[0], p[1], p[2] - fall * fall * .5); g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w * .25)), Math.max(2, Math.round(h * .5)));
  });
}
