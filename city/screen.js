const cv = document.getElementById('c'), g = cv.getContext('2d');
// ---- screen
let cols, rows, cw, CH, COL, BG, ZB, ZBG, FL, FOGS, FOGB, BASE, LAMPL, NOGLOW; // ZBG / FOGB: depth and fog of the background colour; LAMPL: streetlamp light on a puddle
// NOGLOW: the cell shows a person or an animal, which however brightly lit isn't a light: the bloom leaves it out (post-fx.js)
let gridAsking = false, gridShared = null; // gridAsking: this thread is sharing the picture with others right now; gridShared: the grid the render workers share, if there can be any (render-workers.js)
function resize() {
  cv.width = innerWidth; cv.height = innerHeight;
  g.font = FS + 'px monospace'; g.textBaseline = 'top';
  cw = g.measureText('M').width;
  cols = Math.floor(innerWidth / cw); rows = Math.floor(innerHeight / FS);
  const n = cols * rows, shared = typeof crossOriginIsolated !== 'undefined' && crossOriginIsolated && typeof SharedArrayBuffer === 'function';
  const grid = (Type, n) => shared ? new Type(new SharedArrayBuffer(n * Type.BYTES_PER_ELEMENT)) : new Type(n); // (memory the render workers can paint into too: render-workers.js)
  CH = new Array(n); COL = grid(Uint8Array, n); BG = grid(Uint8Array, n); ZB = grid(Float32Array, n); ZBG = grid(Float32Array, n); FL = grid(Uint8Array, n);
  FOGS = new Uint8Array(n); FOGB = new Uint8Array(n); LAMPL = grid(Uint8Array, n); NOGLOW = grid(Uint8Array, n);
  BASE = grid(Int32Array, cols);
  gridShared = shared ? { COL, BG, ZB, ZBG, FL, LAMPL, NOGLOW, BASE, chars: grid(Uint16Array, n), look: grid(Float64Array, 4), ctl: grid(Int32Array, 1024) } : null;
}
addEventListener('resize', resize); resize();

let tf, projX, projY, hor, dx, dy, eye, lookHit;
const set = (i, c, col) => { CH[i] = c; COL[i] = col; };
const putText = (r, c, s, col) => { for (let k = 0; k < s.length; k++) if (r >= 0 && r < rows && c + k >= 0 && c + k < cols) set(r * cols + c + k, s[k], col); };
const bgAt = (base, lvl) => lvl < 1 ? NONE : C(base, lvl);
// Is this cell the one that gets the letter? `off` = distance from the letter's centre, `step` = size of one cell there.
// Half-open [-0.5, 0.5) so exactly one row/column wins. The small offset breaks exact ties: text at eye height sits precisely
// between two rows, and float rounding could otherwise let both rows through and duplicate the line.
const oneCell = (off, step) => { const k = off / step + 0.0137; return k >= -0.5 && k < 0.5; };
// text painted on a wall: centered on wall coordinate u0 at height z0, one cell per letter however close you are.
// Returns false when (u, z) is outside the text, so the caller draws the wall there instead.
function wallText(i, u, uStep, z, d, text, u0, z0, cwid, bandH, col, bgc = NONE) {
  // Even a sub-cell band must reach the row containing its centre. Otherwise
  // narrow storefront lettering can vanish entirely as the player walks away.
  if (Math.abs(z - z0) > bandH / 2 && !oneCell(z - z0, d / projY)) return false;
  const q = (u - u0) / cwid + text.length / 2, p = Math.floor(q);
  if (p < 0 || p >= text.length) return false;
  if (!WH.live) drawnWords = true; // (its size and place go by the first of its cells drawn, so it can't be drawn in strips: render-furniture.js)
  BG[i] = bgc;
  if (wallTextIsBig(u, uStep, d, text, u0, z0, cwid, bandH)) { // every letter drawn large in blocks, for as long as it fits
    return set(i, blockGlyph(text, q, (z0 + bandH / 2 - z) / bandH, uStep / cwid, d / projY / bandH), col), true;
  }
  // Too small for blocks: the word set solid along its middle row, not spread out over the width it would fill.
  const k = uStep >= cwid ? p : wallTextLetter(i % cols, u, uStep, text, u0);
  set(i, oneCell(z - z0, d / projY) && k >= 0 && k < text.length ? text[k] : ' ', col);
  return true;
}

// is a wall text big enough on screen for block letters? Judged from its smallest (furthest) letter, so the whole text
// switches together. From the ray that hit this wall (WH): how a step along the wall grows with distance along it
// Which letter a column shows when the word is set tight. Worked out once per view and then counted off in whole
// columns, so that however the wall is angled each letter gets exactly one column and none is skipped or repeated.
function wallTextLetter(column, u, uStep, text, u0) {
  const m = wallTextSizes.get(text);
  if (WH.live) { const at = m.centre ??= wallColumn(wallAlong(u, u0)); return Math.floor(text.length / 2 + column + 0.5 - at + 0.0137); }
  if (m.column === undefined) { m.column = column; m.u = u; m.letter = text.length / 2 - columnsToCentre(u, uStep, u0) + 0.0137; m.dir = 0; }
  if (column === m.column) return Math.floor(m.letter);
  if (!m.dir) m.dir = Math.sign(u - m.u) * Math.sign(column - m.column) || 1;
  return Math.floor(m.letter + m.dir * (column - m.column));
}
// How many screen columns from u to u0 along this wall. A column covers more wall the more obliquely the ray meets it,
// so an even step would lose letters off the far end of an angled word: this is that step's exact integral.
function columnsToCentre(u, uStep, u0) {
  const D = WH.dn, s0 = WH.sl * D, sgn = Math.sign(u * WH.wc) || 1;
  return (D * D + s0 * s0) / (uStep * D) * sgn * (Math.atan((s0 + sgn * (u0 - u)) / D) - Math.atan(s0 / D));
}
// While the world's grid is being drawn (WH.live) the ray's column is known, and that places every point of the wall on the
// screen exactly. So a sign's size and its letters' columns come out the same whichever of its cells is asked about first,
// and columns drawn on different threads agree (render-workers.js).
// u is how far along the wall (left to right on screen) and wallAlong how far that is from the point nearest the eye
const wallAlong = (u, at) => WH.uw * WH.sl * WH.dn + at - (u - WH.off);
const wallTurn = s => Math.atan((WH.col + 0.5 - cols / 2) / projX) + Math.atan(s / WH.dn) - Math.atan(WH.uw * WH.sl); // the angle off the middle of the view
const wallColumn = s => cols / 2 + projX * Math.tan(clamp(wallTurn(s), -1.5, 1.5));
// (Decided once per view for each sign: judged column by column, an oblique sign could go half large, half small.)
const wallTextSizes = new Map();
function wallTextIsBig(u, uStep, d, text, u0, z0, cwid, bandH) {
  let m = wallTextSizes.get(text);
  if (m && m.u0 === u0 && m.z0 === z0 && Math.abs(m.dn - WH.dn) < 0.01 && m.px === px && m.py === py && m.dx === dx && m.dy === dy && m.hor === hor && m.projX === projX) return m.big;
  m = { u0, z0, dn: WH.dn, px, py, dx, dy, hor, projX, big: wallTextBig(u, uStep, d, u0, cwid, bandH, text.length) };
  wallTextSizes.set(text, m);
  return m.big;
}
function wallTextBig(u, uStep, d, u0, cwid, bandH, len) {
  if (WH.live) { // how big its two end letters come out, wherever along it this cell is
    for (const e of [-1, 1]) {
      const s = wallAlong(u, u0 + e * (len / 2 - 0.5) * cwid), near = Math.cos(wallTurn(s)), r2 = WH.dn * WH.dn + s * s;
      if (cwid * projX * WH.dn / (r2 * near * near) < LETTER_MIN_COLS || bandH * projY / (Math.sqrt(r2) * Math.abs(near)) < LETTER_MIN_ROWS) return false;
    }
    return true;
  }
  if (cwid / uStep < LETTER_MIN_COLS * 0.75) return false;
  const D = WH.dn, s0 = WH.sl * D, sgn = Math.sign(u * WH.wc) || 1, r0 = D * D + s0 * s0;
  for (const e of [-1, 1]) {
    const s = s0 + sgn * (u0 + e * (len / 2 - 0.5) * cwid - u), r = (D * D + s * s) / r0;
    if (cwid / (uStep * r) < LETTER_MIN_COLS || bandH * projY / (d * Math.sqrt(r)) < LETTER_MIN_ROWS) return false;
  }
  return true;
}

// ---- seeing through glass. Before each wall the renderer leaves in WH the ray that hit it: dn, how far the eye is
// from the wall's plane; sl, how far the ray goes along the wall (world units) for each unit it goes in; wc, the
// hit's world coordinate along the wall. Carry the ray on past the glass and whatever is behind it moves as it would
// if it were really there: rooms behind lit windows, plants deep in a glasshouse, the skyline out of a window.
const WH = { dn: 1, sl: 0, wc: 0, uw: 1, off: 0, col: 0, live: false }; // (uw: 1 if u runs the same way as wc, -1 if the other; off: how far u was moved to a fixed sample; col: the column)
const glassSlopes = (u, z) => [(Math.sign(u * WH.wc) || 1) * WH.sl, (z - eye) / WH.dn]; // per unit of depth: along u, up
// a box behind the glass: u0..u1 across (in the wall's u), floor z0, ceiling z1, back wall `dep` in. Which face the
// ray meets first, how deep (q), and where on it (u, z)
function boxBehind(u, z, u0, u1, z0, z1, dep) {
  const [su, sz] = glassSlopes(u, z);
  let q = dep, s = 'back';
  if (su > 1e-6 && (u1 - u) / su < q) { q = (u1 - u) / su; s = 'side'; }
  if (su < -1e-6 && (u0 - u) / su < q) { q = (u0 - u) / su; s = 'side'; }
  if (sz > 1e-6 && (z1 - z) / sz < q) { q = (z1 - z) / sz; s = 'ceil'; }
  if (sz < -1e-6 && (z0 - z) / sz < q) { q = (z0 - z) / sz; s = 'floor'; }
  return { s, q, u: u + su * q, z: z + sz * q };
}
// a room behind a lit window, for the street's buildings: wallpaper in the window's colour, a lamp in the ceiling, a
// floor, and something against the back wall (a shelf, a bed, the telly's glow, somebody home). u0..u1 the bay, z0..z1
// the storey, all in cells; `seed` picks the room
function litRoom(i, u, z, u0, u1, z0, z1, col, lit, seed) {
  const b = boxBehind(u, z, u0, u1, z0, z1, (u1 - u0) * 0.9), w = u1 - u0, hh = z1 - z0;
  const fu = (b.u - u0) / w, fz = (b.z - z0) / hh, edge = b.s === 'back' && (fu < 0.03 || fu > 0.97 || fz < 0.03 || fz > 0.97);
  const k = hash(seed, 1, 881), lamp = Math.hypot(fu - 0.5, (b.s === 'ceil' ? b.q / (w * 0.9) : 9) - 0.45) < 0.11;
  if (b.s === 'ceil') { BG[i] = lamp ? C(YEL, 12) : C(col, 2.5); return set(i, ' ', 0); } // a lampshade's glow
  if (b.s === 'floor') { BG[i] = C(BRICK, 1.5 + (1 - b.q / (w * 0.9)) * 1.5 - (fract(b.u * 40) < 0.2 ? .4 : 0)); return set(i, ' ', 0); } // floorboards
  if (b.s === 'side') { BG[i] = C(col, 2.2 - b.q / (w * .9) * .4); return set(i, ' ', 0); } // the side wall, darker toward the back
  if (edge) { BG[i] = C(col, 2.6); return set(i, ' ', 0); } // the back wall's corners and skirting
  BG[i] = C(col, 4);
  set(i, ' ', 0);
  if (k < 0.25 && fz < 0.75 && Math.abs(fu - 0.3) < 0.18) { BG[i] = fract(fz * 5) < 0.2 ? C(BRICK, 2.4) : C(ITEM_COL[(fu * 20 | 0) & 7], 3 + lit * .1); return; } // a bookshelf: its boards, the books' spines
  if (k < 0.45 && fz < 0.3 && Math.abs(fu - 0.55) < 0.3) { BG[i] = C(WHITE, fz > 0.24 ? 5 : 3.6); return; } // a bed, its cover lit along the top
  if (k < 0.65 && fz > 0.2 && fz < 0.5 && Math.abs(fu - 0.6) < 0.15) { BG[i] = C(BLUE, 6 + Math.sin(T * 7 + seed) * 2); return set(i, ' ', 0); } // the telly
  if (k < 0.8 && fz < 0.62 && Math.abs(fu - 0.4 - 0.15 * Math.sin(T * 0.3 + seed)) < 0.06) { BG[i] = C(GRAY, fz > 0.5 ? 2.4 : 1.4); return; } // somebody home, a silhouette
  BG[i] = C(col, 4 - fz * .6); // the back wall, the lamp's light falling off toward the ceiling
}
// out of a window: a building across the street `near` away (its lit windows), the skyline at the horizon (fixed to
// the direction you look, so it stays put as you walk past), and the sky. `up`: how high the window is above the
// street, in the same units
function viewOut(i, u, z, near, up) {
  const [su, sz] = glassSlopes(u, z), nu = u + su * near, nz = z + sz * near + up;
  if (nz > 0 && nz < up + near * 0.25 && Math.abs(fract(nu / (near * 1.5)) - 0.5) < 0.42) { // the building across the street
    const wl = fract(nu / 3), fl = fract(nz / 3), lit = hash(Math.floor(nu / 3), Math.floor(nz / 3), 882) > 0.45 + day * 0.4;
    BG[i] = C(BRICK, 1 + day * 2.5);
    if (wl > 0.25 && wl < 0.75 && fl > 0.3 && fl < 0.8) { if (lit) BG[i] = C(WARM, 6); return set(i, lit ? ' ' : ':', C(GRAY, 5)); }
    return set(i, ' ', 0);
  }
  if (nz < 0) { // the street below: the centre line, cars' lights going by
    const qs = (-up - z) / sz, su_ = u + su * qs;
    BG[i] = C(GRAY, 1 + day);
    if (Math.abs(qs - near * 0.5) < near * 0.03) return set(i, fract(su_ * 0.25) < 0.5 ? '-' : ' ', C(YEL, 9));
    const car = fract(su_ * 0.03 + T * (qs < near * 0.5 ? 0.04 : -0.04) + (qs < near * 0.5 ? 0 : 0.5)) < 0.06 && Math.abs(qs - near * (qs < near * 0.5 ? 0.3 : 0.7)) < near * 0.08;
    return set(i, car ? 'o' : ' ', car ? C(night > 0.3 ? YEL : RED, 13) : 0);
  }
  const ang = Math.atan(su), col = Math.floor(ang * 18), top = hash(col, 4, 883) * 0.3 + (hash(col >> 2, 5, 884) > 0.8 ? 0.25 : 0);
  if (sz < top) { // the skyline, far off
    const lit = night > 0.2 && hash(Math.floor(ang * 90), Math.floor(sz * 90), 885) > 0.8;
    BG[i] = C(GRAY, 1.5 + day * 3); return set(i, lit ? '.' : ' ', C(YEL, 12));
  }
  BG[i] = day > 0.3 ? C(day > 0.6 ? CYAN : BLUE, 3 + day * 8) : dusk > 0.3 ? C(ORANGE, 4) : C(BLUE, 1);
  return set(i, night > 0.5 && hash(Math.floor(ang * 120), Math.floor(sz * 120), 886) > 0.96 ? '.' : ' ', C(WHITE, 12));
}

// Fifteen fog levels fit the packed grid's two nibbles. Wisps live in world
// space, so turning the camera does not drag a noise pattern across the view.
const FOG_LEVELS=15;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const fogCache = new Map();
let fogRGB = [0, 0, 0], fogKey = '';
function fogSteps() {
  const amount=clamp(fogAmt,0,1),duskGlow=dusk*(1-overcast)*(1-amount),key=[Math.round(day*32),Math.round(amount*32),Math.round(duskGlow*16)].join(':');
  if(key!==fogKey){
    fogKey=key;fogCache.clear();const v=22+day*150,w=duskGlow*.55;
    const clear=[v*.7*(1-w)+190*w,v*.85*(1-w)+105*w,Math.min(255,v*1.15)*(1-w)+95*w],mist=[v*.92,v*.97,v+4];
    fogRGB=clear.map((c,i)=>c+(mist[i]-c)*amount);
  }
  // noise(x, y, 51), with the four corners it blends kept from the last cell: the next is nearly always between the same ones
  let ci=NaN,cj=NaN,c00=0,c10=0,c01=0,c11=0;
  const wisps=(x,y)=>{
    const xi=Math.floor(x),yi=Math.floor(y),u=x-xi,v=y-yi,su=u*u*(3-2*u),sv=v*v*(3-2*v);
    if(xi!==ci||yi!==cj){ci=xi;cj=yi;c00=hash(xi,yi,51);c10=hash(xi+1,yi,51);c01=hash(xi,yi+1,51);c11=hash(xi+1,yi+1,51);}
    return (c00*(1-su)+c10*su)*(1-sv)+(c01*(1-su)+c11*su)*sv;
  };
  const level=(z,row,rx,ry)=>{
    if(z===Infinity){const horizon=clamp(1-Math.abs(row-hor)/rows*1.5,.25,1);return clamp(Math.floor(amount*(.75+.25*horizon)*FOG_LEVELS+.5),0,FOG_LEVELS);}
    const edge=clamp((z/vis-.6)/.4,0,1),haze=edge*edge*(3-2*edge);
    let mist=0;
    if(amount>.01){
      const wx=px+rx*z,wy=py+ry*z,height=eye+(hor-row-.5)*z/projY;
      const wisp=.94+.12*wisps(wx*.075+T*.012,wy*.075),density=clamp(1.08-height*.12,.65,1.05);
      mist=1-Math.exp(-Math.max(0,z-.18)*amount*1.9/vis*wisp*density);
    }
    return clamp(Math.floor(Math.max(haze,mist)*FOG_LEVELS+.5),0,FOG_LEVELS);
  };
  const dry=amount<=.01,clear=dry?vis*.599:-1; // (no fog about: nothing nearer than this has any haze on it, nor has the sky)
  for(let r=0,i=0;r<rows;r++){ // (a row at a time, the way they're kept: down the columns takes several times as long)
    for(let x=0;x<cols;x++,i++){
      const z=ZB[i],zb=ZBG[i];
      if((z<clear||dry&&z===Infinity)&&(zb<clear||dry&&zb===Infinity)){FOGS[i]=FOGB[i]=0;continue;}
      const q=(2*(x+.5)/cols-1)*tf,rx=dx-dy*q,ry=dy+dx*q;
      FOGS[i]=level(z,r,rx,ry);FOGB[i]=zb===z?FOGS[i]:level(zb,r,rx,ry);
    }
  }
}
function fogged(idx, s) { // palette color (or black for NONE) mixed s/15 of the way to the fog color
  const key = idx * 16 + s;
  let v = fogCache.get(key);
  if (v === undefined) {
    const [r, gg, b] = idx === NONE ? [0, 0, 0] : PALRGB[idx], k = s / FOG_LEVELS;
    v = `rgb(${r + (fogRGB[0] - r) * k | 0},${gg + (fogRGB[1] - gg) * k | 0},${b + (fogRGB[2] - b) * k | 0})`;
    fogCache.set(key, v);
  }
  return v;
}


// Interpolate atmospheric attenuation between nearby cells, without blurring
// their colours or bleeding dense sky fog across a close silhouette.
const FOG_SAMPLE_GLSL=`
vec2 fogCell(vec2 c){float a=floor(texture2D(cells,(clamp(c,vec2(0.0),grid-1.0)+0.5)/grid).a*255.0+0.5);return vec2(floor(a/16.0),mod(a,16.0))/15.0;}
vec2 fogNeighbour(vec2 c,vec2 center){vec2 v=fogCell(c);return mix(v,center,step(vec2(0.14),abs(v-center)));}
vec2 sampleGridFog(vec2 position,vec2 center){
 if(max(center.x,center.y)<0.001||min(center.x,center.y)>0.999)return center;
 vec2 at=position-0.5,c=floor(at),f=fract(at);
 return mix(mix(fogNeighbour(c,center),fogNeighbour(c+vec2(1.0,0.0),center),f.x),mix(fogNeighbour(c+vec2(0.0,1.0),center),fogNeighbour(c+vec2(1.0),center),f.x),f.y);
}
`;

// a phone or tablet: no mouse to lock, touch controls instead (touch.js)
const TOUCH = matchMedia('(pointer: coarse)').matches; // (primary pointer a finger: not a touchscreen laptop with a mouse)
const NATIVE_MOUSE_APP = Boolean(window.__ASCII_CITY_DESKTOP__ && window.__TAURI__?.core?.invoke);
let desktopMouseCaptured = false;
let desktopMouseFallback = false;
let desktopMouseReady = Promise.resolve();
let desktopMouseCommands = Promise.resolve();
let desktopMouseRequest = 0;
let desktopMouseWanted = false;
function nativeMouseCapture(active) {
  // Serialize commands as well as checking replies: a slow capture must finish before its release.
  const command = desktopMouseCommands.catch(() => {}).then(() =>
    window.__TAURI__.core.invoke('set_game_mouse_capture', { active }));
  desktopMouseCommands = command;
  return command;
}
// on a touch screen the buttons say what they do, so "E: talk" reads "talk" and "1: Canal St" just "Canal St"
const keyless = s => TOUCH ? s.replace(/(^|\s)[A-Z0-9](?: \(([^)]*)\))?: /g, (m, sp, note) => sp + (note ? note + ': ' : '')) : s;
function lockMouse() { // take the mouse (refused or impossible: a click will do it, or there's no mouse at all)
  if (TOUCH || game) return; // (a minigame is all keys: its buttons want the pointer loose)
  if (NATIVE_MOUSE_APP) {
    const request = ++desktopMouseRequest;
    desktopMouseWanted = true;
    desktopMouseReady.then(() => {
      if (request !== desktopMouseRequest) return false;
      return nativeMouseCapture(true);
    }).then(ok => {
      if (request !== desktopMouseRequest) return;
      desktopMouseCaptured = Boolean(ok);
      desktopMouseFallback = false;
      if (ok) cv.style.cursor = 'none';
      else browserMouseCapture();
    }).catch(() => { if (request === desktopMouseRequest) browserMouseCapture(); });
    return;
  }
  browserMouseCapture();
}
let browserMouseReleasePending=false,browserMouseRelockPending=false,browserMouseObservedLocked=false;
function browserMouseCapture() {
  // An exit event can arrive after a menu has already closed. Let that exit
  // settle before requesting the next capture, keeping the events in order.
  if(browserMouseReleasePending){browserMouseRelockPending=true;return;}
  desktopMouseCaptured = false;
  const limited = () => {
    if (NATIVE_MOUSE_APP && desktopMouseWanted) {
      desktopMouseFallback = true;
      say('Mouse capture unavailable. Click the game to retry.', 4);
    }
  };
  if (!cv.requestPointerLock) return limited();
  try {
    const p = cv.requestPointerLock();
    if (p && p.catch) p.catch(limited);
  } catch (error) { limited(); }
}
function releaseMouse() {
  browserMouseRelockPending=false;
  K.MouseUse = 0; gun.aimHeld = false;
  cv.style.cursor = '';
  if (NATIVE_MOUSE_APP) {
    ++desktopMouseRequest;
    desktopMouseWanted = false;
    desktopMouseCaptured = false;
    desktopMouseFallback = false;
    nativeMouseCapture(false).catch(() => {});
  }
  if (document.pointerLockElement&&!browserMouseReleasePending) {
    browserMouseReleasePending=true;document.exitPointerLock();
  }
}
function consumeMouseRelease() {
  if(document.pointerLockElement||!browserMouseReleasePending)return false;
  browserMouseReleasePending=false;
  const relock=browserMouseRelockPending;browserMouseRelockPending=false;
  if(relock&&!paused)browserMouseCapture();
  return true;
}
const mouseCaptured = () => desktopMouseCaptured || Boolean(document.pointerLockElement);
