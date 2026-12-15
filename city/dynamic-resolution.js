// ===== dynamic resolution (the pause menu's Dynamic resolution toggle, off by default: settings.autoRes). The renderer shades every character cell on the CPU, so a frame costs about as much as there
// are cells. When frames run over budget the characters grow a pixel at a time (fewer, bigger cells), and shrink back
// once there's room again. The Detail setting is the smallest size it goes to; it never grows past half as big again.
// Cost goes with 1/size^2 (a cell is wider and taller), which is how it guesses whether a size smaller would still fit.
const DYN_RES = { step: 0, ms: 0, n: 0, over: 0, under: 0, hold: 1 };
const DYN_RES_HIGH = 14.5; // ms of main-thread work a frame before it grows the cells (60 fps leaves room for the GPU and the browser)
const DYN_RES_FIT = 11.5; // and what a size smaller must be expected to come in under before it shrinks them back
// (off under automated tests: they expect the grid to stay the size they set)
const dynResOn = () => settings.autoRes === true && !navigator.webdriver; // (off unless turned on)
const dynResMax = () => Math.ceil(DETAIL[settings.detail] * 0.5);
// the world's character size: the Detail setting's, plus whatever auto resolution has added
function worldFontSize() { return DETAIL[settings.detail] + (dynResOn() ? Math.min(DYN_RES.step, dynResMax()) : 0); }
function dynResSettle(hold) { const s = DYN_RES; s.ms = 0; s.n = 0; s.over = s.under = 0; s.hold = hold; }
// one frame of the world: ms of work it took, dt seconds since the last. The loop applies a new size next frame.
function dynResSample(ms, dt) {
  const s = DYN_RES;
  if (!dynResOn()) { if (s.step) { s.step = 0; dynResSettle(1); } return; }
  if (s.hold > 0) { s.hold -= dt; return; } // (just changed size, or just started: the first frames after are slow)
  if (!(dt > 0) || dt >= 0.05 || ms > 250) return; // (a hitch: a tab switch, a save, a garbage collection; not the steady cost)
  s.ms = s.n ? s.ms + (ms - s.ms) * 0.08 : ms; s.n++;
  if (s.n < 15) return;
  const fs = worldFontSize(), smaller = (s.ms * fs * fs) / ((fs - 1) * (fs - 1));
  s.over = s.ms > DYN_RES_HIGH ? s.over + dt : 0;
  s.under = s.step > 0 && smaller < DYN_RES_FIT ? s.under + dt : 0;
  if (s.over > 0.6 && s.step < dynResMax()) { s.step++; dynResSettle(1); } // too slow for most of a second: bigger cells
  else if (s.under > 4) { s.step--; dynResSettle(1.5); } // comfortably fast for a while: back toward the Detail setting
}
