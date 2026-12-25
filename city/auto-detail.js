// ===== picking the Detail setting for you, once: the first time anybody plays on this browser (state.js loadSettings), or
// whenever the pause menu's Auto is pressed. It lets things settle, times a few seconds of you being out in the city,
// and climbs a size at a time while each one fits in a frame at 60 fps, Ultra at most (Extreme's only ever your own
// choice), or goes down if it doesn't. Every size is timed, never guessed from another: half a frame and more is the city
// itself, the same at any size, so a sharper one costs far less than its characters say, and Low saves far less.
// After that it's left alone. A machine that can't manage Low gets dynamic resolution (dynamic-resolution.js) as well.
// settings.detailAuto: still to be done. Pick a size yourself and it's off.
const AUTO_DETAIL = { ms: [], gaps: [], secs: 0, wait: 4, loading: 0, seen: {}, again: false, from: null, asked: false, line: '', test: false }; // (seen: what each size it's tried came to; test: do it under automated tests too)
const AUTO_SIZES = ['extreme', 'ultra', 'high', 'medium', 'low'];
const AUTO_FIT = { extreme: 0, ultra: 13.5, high: 14.5, medium: 15, low: 15 }; // the ms of work a frame it has to come in under (a busier street than this one costs more)
const AUTO_LATE = 25; // ms between frames that's a missed one, at 60 fps; one in five may be
const autoDetailOn = () => settings.detailAuto === true && (AUTO_DETAIL.test || !navigator.webdriver);
const autoMid = list => list.slice().sort((p, q) => p - q)[list.length >> 1]; // (the usual frame: hitches don't count, a street full of them shows in the late ones)
// what a size not tried yet should come to, from two that have been: so much whatever the size, and so much a character
function autoDetailGuess(d) {
  const at = Object.keys(AUTO_DETAIL.seen); if (at.length < 2) return 0;
  const [p, q] = at.slice(-2), n = k => 1 / DETAIL[k] ** 2, each = Math.max(0, (AUTO_DETAIL.seen[q].ms - AUTO_DETAIL.seen[p].ms) / (n(q) - n(p)));
  return AUTO_DETAIL.seen[q].ms + each * (n(d) - n(q));
}
// where to go from here, having timed this size: the next one to try, or null when this is the one
function autoDetailNext(d) {
  const seen = AUTO_DETAIL.seen, k = AUTO_SIZES.indexOf(d), up = AUTO_SIZES[k - 1], down = AUTO_SIZES[k + 1], { ms, late } = seen[d];
  if (ms <= AUTO_FIT[d] && !late) return !up || up === 'extreme' || seen[up] || autoDetailGuess(up) > AUTO_FIT[up] * 1.15 ? null : up;
  if (!down || k >= 3 && ms <= AUTO_FIT[d]) return null; // (late, though this thread's hardly busy: something else is holding the frames up, and Low won't help)
  return down;
}
function autoDetailWait(secs) { Object.assign(AUTO_DETAIL, { ms: [], gaps: [], secs: 0, wait: secs }); }
function autoDetailAgain() { // the pause menu's Auto
  settings.detailAuto = true; DYN_RES.step = 0; dynResSettle(1);
  Object.assign(AUTO_DETAIL, { seen: {}, again: false, loading: 0, from: null, asked: true, line: '' }); autoDetailWait(1.5);
}
function autoDetailDone(slow) {
  const s = AUTO_DETAIL, name = settings.detail[0].toUpperCase() + settings.detail.slice(1);
  if (slow) settings.autoRes = true;
  settings.detailAuto = false; saveSettings();
  if (s.asked || slow || settings.detail !== s.from) s.line = `Detail set to ${name}. You can change it in the pause menu.`;
}
// one frame, as dynResSample has it
function stepAutoDetail(ms, dt) {
  const s = AUTO_DETAIL;
  if (s.line && msgT <= 0) { say(s.line, 5); s.line = ''; }
  if (!autoDetailOn() || !(dt > 0) || document.hidden || mode === 'room' || dream || sleep) return; // (indoors is less to draw)
  s.from ??= settings.detail;
  if (GRID.list.some(w => !w.ready) && (s.loading += dt) < 20) return autoDetailWait(1.5); // (the other cores are still being got ready: render-workers.js)
  if (s.wait > 0) { s.wait -= dt; return; }
  if (s.fs !== FS || s.cells !== cols * rows) { s.fs = FS; s.cells = cols * rows; return autoDetailWait(1.5); } // (the window's changed size)
  s.ms.push(ms); s.gaps.push(dt * 1000); s.secs += dt;
  if (s.secs < 4 || s.ms.length < 60) return;
  const d = settings.detail, cost = autoMid(s.ms), late = s.gaps.filter(gap => gap > AUTO_LATE).length > s.gaps.length / 5, fits = cost <= AUTO_FIT[d] && !late;
  if (!fits && !s.again && !Object.keys(s.seen).length && d !== 'extreme') { s.again = true; return autoDetailWait(3); } // (just started, everything's slower: time it once more before believing it)
  s.seen[d] = { ms: cost, late };
  const next = autoDetailNext(d);
  if (next && !s.seen[next]) { settings.detail = next; return autoDetailWait(1.5); } // (main.js changes to the new size next frame)
  if (next) { settings.detail = next; return autoDetailDone(false); } // (back to the one that did fit)
  const low = d === 'low' && cost > AUTO_FIT.low;
  if (low && s.seen.medium && cost > s.seen.medium.ms * .85) { settings.detail = 'medium'; return autoDetailDone(false); } // (Low hardly saves anything here: not worth the look of it)
  autoDetailDone(low);
}
