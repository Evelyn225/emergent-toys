// ===== the radio wheel: hold B in a car (or a cab) for every station at once. The mouse points, letting go tunes, and
// scrolling turns the car radio up and down (settings.radioVolume; the pause menu's Sound page has it too). A quick tap of
// B still goes to the next one. On a controller: hold D-pad down, right stick points, LB/RB for the volume.
const RADIO_WHEEL_HOLD = 220; // ms: longer than this and it's a hold
const RADIO_WHEEL_Y = .4; // how far down the screen its middle is (clear of the prompt under it)
const RADIO_WHEEL = { down: false, open: false, t0: 0, x: 0, y: 0 }; // (x, y): where you're pointing, 1 at the ring
const RADIO_WHEEL_SLOTS = [-1, ...RADIO_GENRES.map((_, k) => k)]; // clockwise from the top: off, then each genre
const radioVolume = () => clamp(Number(settings.radioVolume ?? 1), 0, 1);

function radioWheelPress() { Object.assign(RADIO_WHEEL, { down: true, open: false, t0: performance.now(), x: 0, y: 0 }); }
function radioWheelClose() { RADIO_WHEEL.down = RADIO_WHEEL.open = false; }
// is it up? (and it opens itself, once B's been held long enough; out of the car or paused, it goes, changing nothing)
function radioWheelOpen() {
  const R = RADIO_WHEEL;
  if (!R.down) return false;
  if (!inRadioCar() || paused || sleep || freecam || game) { radioWheelClose(); return false; }
  return R.open ||= performance.now() - R.t0 >= RADIO_WHEEL_HOLD;
}
function radioWheelRelease() {
  if (!RADIO_WHEEL.down) return;
  const open = radioWheelOpen(), still = RADIO_WHEEL.down, pick = radioWheelPick();
  radioWheelClose();
  if (!still) return;
  if (!open) radioNext();
  else if (pick !== null && pick !== radio.genre) radioTune(pick);
}
// the station you're pointing at (null: none yet, the middle)
function radioWheelPick() {
  if (Math.hypot(RADIO_WHEEL.x, RADIO_WHEEL.y) < .35) return null;
  const n = RADIO_WHEEL_SLOTS.length, turn = Math.atan2(RADIO_WHEEL.x, -RADIO_WHEEL.y) / TAU;
  return RADIO_WHEEL_SLOTS[(Math.round(turn * n) + n) % n];
}
function radioWheelPoint(x, y) { const d = Math.max(1, Math.hypot(x, y)); RADIO_WHEEL.x = x / d; RADIO_WHEEL.y = y / d; }
// the mouse moved by so many pixels: true if the wheel took it (so your head stays still)
function radioWheelMove(mx, my) {
  if (!radioWheelOpen()) return false;
  radioWheelPoint(RADIO_WHEEL.x + mx / 90, RADIO_WHEEL.y + my / 90);
  return true;
}
// scrolled, one notch up (1) or down (-1): true if it was the radio's. Scrolling with B down opens the wheel at once
function radioWheelScroll(dir) {
  if (!RADIO_WHEEL.down || !dir) return false;
  if (!radioWheelOpen()) { if (!RADIO_WHEEL.down) return false; RADIO_WHEEL.open = true; }
  settings.radioVolume = Math.round(clamp(radioVolume() + dir * .05, 0, 1) * 100) / 100;
  saveSettings();
  return true;
}
addEventListener('blur', radioWheelClose);

// what's under the genre in the middle: the station that's on, or the one it would start with
function radioWheelStation(genre) {
  if (genre < 0) return '';
  if (genre === radio.genre && radio.cur?.who === 'car' && radio.playing) return radio.playing.name;
  const tag = RADIO_GENRES[genre][1];
  return (radio.stations.get(tag)?.[0] || { name: RADIO_CURATED[tag]?.[0]?.[0] || '' }).name;
}
function drawRadioWheel() {
  if (!radioWheelOpen()) return;
  const w = cv.width, h = cv.height, R = Math.min(w * .42, h * .27), r = R * .55, x = w / 2, y = h * RADIO_WHEEL_Y, n = RADIO_WHEEL_SLOTS.length;
  const pick = radioWheelPick(), shown = pick ?? radio.genre, size = Math.max(10, Math.round(R * .078));
  const text = (s, tx, ty, px_, col, bold = false) => {
    g.font = `${bold ? 'bold ' : ''}${px_}px monospace`;
    const wide = g.measureText(s).width, room_ = r * 1.75; if (tx === x && ty < y + r && wide > room_) g.font = `${bold ? 'bold ' : ''}${Math.floor(px_ * room_ / wide)}px monospace`;
    g.fillStyle = col; g.fillText(s, tx, ty);
  };
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(6,9,14,0.62)'; g.beginPath(); g.arc(x, y, r - 4, 0, TAU); g.fill();
  RADIO_WHEEL_SLOTS.forEach((genre, k) => {
    const mid = k / n * TAU - Math.PI / 2, half = Math.PI / n - .018, on = genre === radio.genre, at = genre === pick;
    g.beginPath(); g.arc(x, y, at ? R * 1.05 : R, mid - half, mid + half); g.arc(x, y, r, mid + half, mid - half, true); g.closePath();
    g.fillStyle = at ? 'rgba(255,210,77,0.94)' : 'rgba(6,9,14,0.8)'; g.fill();
    if (on) { g.strokeStyle = PAL[C(CYAN, 15)]; g.lineWidth = Math.max(2, R * .014); g.stroke(); } // (what's on now)
    const m = (R + r) / 2;
    text(genre < 0 ? 'Off' : RADIO_GENRES[genre][0], x + Math.cos(mid) * m, y + Math.sin(mid) * m, size, at ? '#111' : on ? PAL[C(CYAN, 15)] : '#e8edf2', at || on);
  });
  text(shown < 0 ? 'Radio off' : RADIO_GENRES[shown][0], x, y - size * .8, Math.round(size * 1.5), '#fff', true);
  const under = radioWheelStation(shown); if (under) text(under, x, y + size * .9, size, '#aeb9c4');
  // the volume, under it
  const v = radioVolume(), bw = R * 1.3, bh = Math.max(6, R * .05), bx = x - bw / 2, by = y + R * 1.05 + size * 2.6;
  g.fillStyle = 'rgba(6,9,14,0.8)'; g.fillRect(bx - size, by - size * 2, bw + size * 2, bh + size * 3);
  text(`Radio volume ${Math.round(v * 100)}%`, x, by - size, size, '#e8edf2');
  g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(bx, by, bw, bh);
  g.fillStyle = PAL[C(CYAN, 14)]; g.fillRect(bx, by, bw * v, bh);
  g.fillStyle = '#fff'; g.fillRect(bx + bw * v - 2, by - 3, 4, bh + 6);
  g.restore();
}
