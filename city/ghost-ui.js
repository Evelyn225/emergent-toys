// ===== the ghosts (ghosts.js) drawn, and kept. A ghost is drawn as anything else is, then made see-through: every
// cell it changed turns pale cyan, and every other one of them (a fine mesh) shows what was behind it. It hides
// nothing (the depth behind it is put back), so anything drawn after it draws over it.
const GHOST_KEY = 'ascii-city-ghosts';
function ghostStore() { try { localStorage.setItem(GHOST_KEY, JSON.stringify(ghostsData())); } catch (e) { /* not kept: still shown this visit */ } }
function ghostLoadStore() { try { loadGhosts(JSON.parse(localStorage.getItem(GHOST_KEY))); } catch (e) { loadGhosts(null); } }

let ghostBuf = null;
function ghostPaint(draw) {
  const n = CH.length;
  if (!ghostBuf || ghostBuf.n !== n) ghostBuf = { n, ch: new Array(n), col: new Uint8Array(n), bg: new Uint8Array(n), zb: new Float32Array(n) };
  const b = ghostBuf;
  for (let i = 0; i < n; i++) b.ch[i] = CH[i];
  b.col.set(COL); b.bg.set(BG); b.zb.set(ZB);
  try { draw(); }
  finally {
    for (let i = 0; i < n; i++) {
      const bgNew = BG[i] !== b.bg[i];
      if (CH[i] === b.ch[i] && COL[i] === b.col[i] && !bgNew) continue;
      const x = i % cols, y = (i - x) / cols;
      if ((x + y) & 1) { CH[i] = b.ch[i]; COL[i] = b.col[i]; BG[i] = b.bg[i]; continue; } // (a hole in the mesh)
      COL[i] = C(CYAN, 8 + (COL[i] & 15) * 0.45);
      if (bgNew) BG[i] = BG[i] === NONE ? b.bg[i] : C(CYAN, 5 + (BG[i] & 15) * 0.5);
    }
    ZB.set(b.zb);
  }
}
const GHOST_LOOK = () => GHOST_LOOK.l ||= figLook({ hair: 'short', top: 'jacket', bot: 'pants', pack: true });
let ghostCarObj = null;
function drawGhosts() {
  const g = ghostView(); if (!g) return;
  const vx = rel(g.x - px), vy = rel(g.y - py), d = Math.hypot(vx, vy);
  if (d > vis || d < (g.kind === 'car' ? 0.02 : 0.06)) return; // (too far off, or right where you are: you'd be inside it)
  const fx = Math.cos(g.a), fy = Math.sin(g.a);
  if (g.kind === 'car') {
    const c = ghostCarObj = Object.assign(ghostCarObj || { id: 987654321, ghost: true }, { type: g.car.type, body: g.car.body, look: g.car.look, x: g.x, y: g.y, hx: fx, hy: fy, v: 0, parked: false });
    ghostPaint(() => drawVehicle(c, vx, vy, fx, fy));
    return;
  }
  const pose = GHOST_POSE[g.p | 0] || 'stand';
  const gait = pose === 'walk' || pose === 'run' ? pose + (Math.floor(g.t * (pose === 'run' ? 12 : 8)) & 7) : pose;
  ghostPaint(() => drawFigure(vx, vy, g.z, 0.175, fx, fy, GHOST_LOOK(), gait, { light: 8 }));
}
// in a sprint or a drag: the gap to the ghost (your best, or another player's quicker one), for the race HUD (race-ui.js)
function ghostGapLine() {
  const gap = ghostGap(); if (gap == null) return null;
  const who = ghostFor(ghostRun())?.name; // (another player's best: ghosts.js)
  return [`${who ? who.toUpperCase().slice(0, 12) + "'S " : ''}GHOST ${gap > 0 ? '+' : '-'}${Math.abs(gap).toFixed(2)}`, gap > 0 ? '#f86' : '#4f4'];
}
