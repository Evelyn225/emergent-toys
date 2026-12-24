// ===== picking the Detail setting for you, once: the first time anybody plays on this browser (state.js loadSettings), or
// whenever the pause menu's Auto is pressed. It lets things settle, times a few seconds of you being out in the city,
// and goes to the sharpest that should fit in a frame at 60 fps, Ultra at most (Extreme's only ever your own choice).
// Then it times that too, since a guess is a guess, and comes back a size at a time if it was wrong. After that it's
// left alone. A machine that can't manage Low gets dynamic resolution (dynamic-resolution.js) turned on as well.
// settings.detailAuto: still to be done. Pick a size yourself and it's off.
const AUTO_DETAIL = { ms: [], gaps: [], secs: 0, wait: 4, loading: 0, trying: false, gap: 0, from: null, asked: false, line: '', test: false }; // (test: do it under automated tests too)
const AUTO_SIZES = ['ultra', 'high', 'medium', 'low'];
const AUTO_FIT = 11.5, AUTO_FIT_ULTRA = 10; // ms of work a frame it has to be expected to come in under (a busier street than this one costs more)
const AUTO_KEEP = 14.5, AUTO_LATE = 20; // once tried, the ms it has to; and ms between frames that say something else is holding them up
const autoDetailOn = () => settings.detailAuto === true && (AUTO_DETAIL.test || !navigator.webdriver);
// which to go to, when a frame of characters fs px high takes ms, and there are gap ms from one to the next
function autoDetailPick(ms, fs, gap = 16) {
  for (const d of AUTO_SIZES) {
    if (DETAIL[d] < fs && gap > AUTO_LATE) continue; // (frames are late already, whatever this thread's doing: no sharper)
    if (ms * (fs / DETAIL[d]) ** 2 <= (d === 'ultra' ? AUTO_FIT_ULTRA : AUTO_FIT)) return { detail: d, slow: false };
  }
  return { detail: 'low', slow: true };
}
const autoMost = list => list.slice().sort((p, q) => p - q)[Math.floor(list.length * 0.8)]; // (four frames in five are quicker: a hitch doesn't count, a busy corner does)
function autoDetailWait(secs) { Object.assign(AUTO_DETAIL, { ms: [], gaps: [], secs: 0, wait: secs }); }
function autoDetailAgain() { // the pause menu's Auto
  settings.detailAuto = true; DYN_RES.step = 0; dynResSettle(1);
  Object.assign(AUTO_DETAIL, { trying: false, loading: 0, from: null, asked: true, line: '' }); autoDetailWait(1.5);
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
  if (s.secs < (s.trying && settings.detail === 'ultra' ? 10 : 5) || s.ms.length < 60) return;
  const cost = autoMost(s.ms), gap = s.gaps.sort((p, q) => p - q)[s.gaps.length >> 1];
  if (s.trying) {
    if (cost <= AUTO_KEEP && !(gap > AUTO_LATE && s.gap <= AUTO_LATE)) return autoDetailDone(false);
    if (settings.detail === 'low') return autoDetailDone(true);
    settings.detail = AUTO_SIZES[AUTO_SIZES.indexOf(settings.detail) + 1];
  } else {
    const { detail, slow } = autoDetailPick(cost, FS, gap);
    s.gap = gap; s.trying = true;
    if (slow || detail === settings.detail) { settings.detail = detail; return autoDetailDone(slow); }
    settings.detail = detail;
  }
  autoDetailWait(1.5); // (main.js changes to the new size next frame)
}
