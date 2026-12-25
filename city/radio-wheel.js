// ===== the radio wheel: hold B in a car (or a cab) for every station at once. The mouse points, letting go tunes, and
// scrolling turns the car radio up and down (settings.radioVolume; the pause menu's Sound page has it too). A quick tap of
// B still goes to the next one. On a controller: hold D-pad down, right stick points, LB/RB for the volume.
// With the boombox in your hand it's the same wheel, with its tapes on it as well as the radio.
const RADIO_WHEEL_HOLD = 220; // ms: longer than this and it's a hold
const RADIO_WHEEL_Y = .4; // how far down the screen its middle is (clear of the prompt under it)
const RADIO_WHEEL = { owner: null, down: false, open: false, t0: 0, x: 0, y: 0, scrolled: -1e9, left: 0 }; // (x, y): where you're pointing, 1 at the ring. (scrolled, left): when you last scrolled, and what's over from it
const RADIO_WHEEL_SLOTS = [-1, ...RADIO_GENRES.map((_, k) => k)]; // clockwise from the top: off, then each genre
const radioVolume = () => clamp(Number(settings.radioVolume ?? 1), 0, 1);

// whose wheel it is just now: the car's radio, your boombox's, or neither
const radioWheelOwner = () => inRadioCar() ? 'car' : handheldMode() && !sleep && heldItem()?.id === 'boombox' ? 'box' : null;
const BOOMBOX_WHEEL_SLOTS = [-1, ...BOOMBOX_RADIO_GENRES.map(([tag]) => BOOMBOX_RADIO + tag), ...BOOMBOX_TAPES.slice().reverse()]; // (the radio down the right, the tapes up the left)
const TAPE_LABEL = { bossa: 'Bossa', coffee: 'Cafe', karaoke: 'Karaoke', arcade: 'Arcade', aquarium: 'Aquarium' };
const radioWheelSlots = () => RADIO_WHEEL.owner === 'box' ? BOOMBOX_WHEEL_SLOTS : RADIO_WHEEL_SLOTS;
const radioWheelOn = () => RADIO_WHEEL.owner === 'box' ? fx.boombox ? fx.song : -1 : radio.genre; // the slot that's playing
const radioWheelLabel = slot => slot === -1 ? 'Off' : typeof slot === 'number' ? RADIO_GENRES[slot][0] : TAPE_LABEL[slot] || BOOMBOX_RADIO_GENRES.find(([tag]) => BOOMBOX_RADIO + tag === slot)[1];
function boomboxTune(slot, quiet = false) {
  fx.boombox = slot !== -1; if (fx.boombox) fx.song = slot;
  if (actx) sfxUse(fx.boombox ? 'tape' : 'click');
  if (!quiet) say(fx.boombox ? `${SONG_NAMES[slot]}.` : 'You stop the boombox.', 2);
}
// (at: when the key itself went down or up, so a stutter between the two doesn't turn a tap into a hold)
function radioWheelPress(at) { Object.assign(RADIO_WHEEL, { owner: radioWheelOwner(), down: true, open: false, t0: at || performance.now(), x: 0, y: 0, scrolled: -1e9, left: 0 }); }
function radioWheelClose() { RADIO_WHEEL.down = RADIO_WHEEL.open = false; }
// is it up? (and it opens itself, once B's been held long enough; out of the car or paused, it goes, changing nothing)
function radioWheelOpen() {
  const R = RADIO_WHEEL;
  if (!R.down) return false;
  if (!R.owner || radioWheelOwner() !== R.owner || paused || sleep || freecam || game) { radioWheelClose(); return false; }
  return R.open ||= performance.now() - R.t0 >= RADIO_WHEEL_HOLD;
}
function radioWheelRelease(at) {
  if (!RADIO_WHEEL.down) return;
  const held = RADIO_WHEEL.open || (at || performance.now()) - RADIO_WHEEL.t0 >= RADIO_WHEEL_HOLD, open = radioWheelOpen() && held, still = RADIO_WHEEL.down, pick = radioWheelPick();
  radioWheelClose();
  if (!still) return;
  if (RADIO_WHEEL.owner === 'box') {
    if (!open) { if (fx.boombox) nextSong(); boomboxTune(fx.song || BOOMBOX_TAPES[0]); }
    else if (pick !== null && pick !== radioWheelOn()) boomboxTune(pick);
  } else if (!open) radioNext();
  else if (pick !== null && pick !== radio.genre) radioTune(pick);
}
// the station you're pointing at (null: none yet, the middle)
function radioWheelPick() {
  if (Math.hypot(RADIO_WHEEL.x, RADIO_WHEEL.y) < .35) return null;
  const slots = radioWheelSlots(), n = slots.length, turn = Math.atan2(RADIO_WHEEL.x, -RADIO_WHEEL.y) / TAU;
  return slots[(Math.round(turn * n) + n) % n];
}
function radioWheelPoint(x, y) { const d = Math.max(1, Math.hypot(x, y)); RADIO_WHEEL.x = x / d; RADIO_WHEEL.y = y / d; }
// the mouse moved by so many pixels: true if the wheel took it (so your head stays still)
function radioWheelMove(mx, my) {
  if (!radioWheelOpen()) return false;
  radioWheelPoint(RADIO_WHEEL.x + mx / 90, RADIO_WHEEL.y + my / 90);
  return true;
}
// so many notches up (or down, below 0): true if it was the radio's. Scrolling with B down opens the wheel at once
function radioWheelScroll(dir) {
  if (!RADIO_WHEEL.down || !dir) return false;
  if (!radioWheelOpen()) { if (!RADIO_WHEEL.down) return false; RADIO_WHEEL.open = true; }
  settings.radioVolume = Math.round(clamp(radioVolume() + dir * .05, 0, 1) * 100) / 100;
  saveSettings();
  return true;
}
// the mouse's wheel or a trackpad: by how far it went, 100 px a notch. (A browser runs quick notches together into one
// event, and a trackpad sends dozens of tiny ones.) The first move of a scroll always counts as one
function radioWheelScrolled(e, now = performance.now()) {
  if (!RADIO_WHEEL.down || !e.deltaY) return false;
  const R = RADIO_WHEEL, by = -e.deltaY * (e.deltaMode ? 100 / 3 : 1), fresh = now - R.scrolled > 250 || by * R.left < 0; // (in lines, three a notch, in some browsers)
  R.left = fresh ? Math.sign(by) * Math.max(100, Math.abs(by)) : R.left + by; R.scrolled = now;
  const notches = Math.trunc(R.left / 100); R.left -= notches * 100;
  return notches ? radioWheelScroll(notches) : true;
}
addEventListener('blur', radioWheelClose);

// what's under the genre in the middle: the station that's on, or the one it would start with
function radioWheelStation(genre) {
  if (genre === -1) return '';
  if (typeof genre === 'string') {
    if (!radioSong(genre)) return SONG_NAMES[genre] === TAPE_LABEL[genre] ? 'Tape' : SONG_NAMES[genre];
    if (genre === radioWheelOn() && radio.cur?.who === 'box' && radio.playing) return radio.playing.name;
    const tag = genre.slice(BOOMBOX_RADIO.length); return (radio.stations.get(tag)?.[0] || { name: RADIO_CURATED[tag]?.[0]?.[0] || '' }).name;
  }
  if (genre === radio.genre && radio.cur?.who === 'car' && radio.playing) return radio.playing.name;
  const tag = RADIO_GENRES[genre][1];
  return (radio.stations.get(tag)?.[0] || { name: RADIO_CURATED[tag]?.[0]?.[0] || '' }).name;
}
function drawRadioWheel() { // lettered like the rest of the HUD (hud.js): one size, its colours, bars typed out
  if (!radioWheelOpen()) return;
  const w = cv.width, h = cv.height, R = Math.min(w * .42, h * .27), r = R * .55, x = w / 2, y = h * RADIO_WHEEL_Y, slots = radioWheelSlots(), n = slots.length, playing = radioWheelOn(), box = RADIO_WHEEL.owner === 'box';
  const pick = radioWheelPick(), shown = pick ?? playing, size = Math.max(HUD_MIN_FS, Math.min(FS, Math.floor(R * (box ? .07 : .08)))); // (no bigger than its slots can hold)
  const text = (s, tx, ty, col) => { g.fillStyle = col; g.fillText(s, tx, ty); };
  g.save(); g.font = size + 'px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const letters = Math.floor(r * 1.75 / g.measureText('0').width), fit = s => s.length > letters ? s.slice(0, letters - 2) + '..' : s;
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.beginPath(); g.arc(x, y, r - 4, 0, TAU); g.fill();
  slots.forEach((genre, k) => {
    const mid = k / n * TAU - Math.PI / 2, half = Math.PI / n - .018, on = genre === playing, at = genre === pick, col = at ? '#ff8' : on ? '#4ff' : TAPE_LABEL[genre] ? '#fb8' : '#bbb'; // (the tapes in orange)
    g.beginPath(); g.arc(x, y, R, mid - half, mid + half); g.arc(x, y, r, mid + half, mid - half, true); g.closePath();
    g.fillStyle = at ? 'rgba(0,0,0,0.85)' : 'rgba(0,0,0,0.7)'; g.fill();
    if (at || on) { g.strokeStyle = col; g.lineWidth = 2; g.stroke(); } // (yellow: what you're pointing at; blue: what's on)
    const m = (R + r) / 2;
    text(radioWheelLabel(genre), x + Math.cos(mid) * m, y + Math.sin(mid) * m, col);
  });
  const under = radioWheelStation(shown);
  text(shown === -1 ? box ? 'Boombox off' : 'Radio off' : TAPE_LABEL[shown] ? 'Tape' : radioWheelLabel(shown), x, y - (under ? size * .6 : 0), pick === null ? '#4ff' : '#ff8');
  if (under) text(fit(under), x, y + size * .6, '#bbb');
  // the volume, under it, and what changes it
  const v = Math.round(radioVolume() * 20), line = `${box ? 'boombox' : 'radio'} volume [${'#'.repeat(v)}${'-'.repeat(20 - v)}] ${v * 5}% ${CONTROLLER.active ? '(LB/RB)' : '(scroll)'}`, wide = g.measureText(line).width, vy = y + R + size * 2;
  g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(x - wide / 2 - 6, vy - size / 2 - 3, wide + 12, size + 6);
  text(line, x, vy, '#4ff');
  g.restore();
}
