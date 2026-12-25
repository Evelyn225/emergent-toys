'use strict';
// The Detail setting picked for you the first time you play, and by the pause menu's Auto (city/auto-detail.js).
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser; test.before(async () => browser = await chromium.launch()); test.after(async () => browser?.close());
async function fixture(run, stored = {}) {
  const p = await browser.newPage({ viewport: { width: 900, height: 600 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
  try { await p.addInitScript(stored => { requestAnimationFrame = () => 0; for (const k in stored) if (localStorage.getItem(k) == null) localStorage.setItem(k, stored[k]); }, stored);
    await p.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
    await p.evaluate(() => { paused = false; mode = 'walk'; room = null; AUTO_DETAIL.test = true;
      // a machine where a frame at 12px takes `at12` ms, played on for so many seconds: every size it went to
      window.play = (at12, secs = 60, extra = {}) => { const sizes = [settings.detail]; for (let t = 0; t < secs && settings.detailAuto; t += 1 / 60) { FS = worldFontSize(); stepAutoDetail(extra[settings.detail] ?? at12 * (12 / FS) ** 2, 1 / 60); if (sizes.at(-1) !== settings.detail) sizes.push(settings.detail); } return [sizes, settings.detailAuto, settings.autoRes]; }; });
    await run(p); assert.deepEqual(errors, []); } finally { await p.close(); }
}
test('a first visit: as sharp as the machine can manage, Ultra at most; too slow for Low, and dynamic resolution goes on', () => fixture(async p => {
  const r = await p.evaluate(() => [settings.detailAuto, ...[1, 5, 9, 17, 40].map(ms => { settings.detail = 'medium'; settings.autoRes = false; autoDetailAgain(); return play(ms); })]);
  assert.deepEqual(r, [true, [['medium', 'high', 'ultra'], false, false], [['medium', 'high', 'ultra', 'high'], false, false], [['medium', 'high'], false, false], [['medium', 'low'], false, false], [['medium', 'low'], false, true]]);
}));
test('it tries a size before it settles on it, and comes back if that was too much; frames that are late anyway don\'t get sharper', () => fixture(async p => {
  const r = await p.evaluate(() => { const back = play(2, 60, { ultra: 19 }), saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)).detail, line = (msgT = 0, stepAutoDetail(5, 1 / 60), msgText); settings.detail = 'medium'; autoDetailAgain(); for (let t = 0; t < 60 && settings.detailAuto; t += 1 / 30) { FS = worldFontSize(); stepAutoDetail(2, 1 / 30); } return { back, late: settings.detail, saved, line }; });
  assert.deepEqual(r, { back: [['medium', 'high', 'ultra', 'high'], false, false], late: 'medium', saved: 'high', line: 'Detail set to High. You can change it in the pause menu.' });
}));
test('only once, and not indoors; it waits for the other cores', () => fixture(async p => {
  const r = await p.evaluate(() => { mode = 'room'; const inside = play(1, 30); mode = 'walk'; GRID.list.push({ ready: false }); const early = play(1, 15); GRID.list.length = 0; const then = play(1); settings.detail = 'low'; return { inside, early, then, after: play(1) }; });
  assert.deepEqual(r, { inside: [['medium'], true, false], early: [['medium'], true, false], then: [['medium', 'high', 'ultra'], false, false], after: [['low'], false, false] });
  await p.reload(); assert.equal(await p.evaluate(() => settings.detail + settings.detailAuto), 'ultrafalse');
}));
test('whoever\'s played before keeps what they had, with settings saved or only a game', async () => {
  for (const stored of [{ 'asciiCity.settings': '{"v":6,"detail":"extreme"}' }, { 'ascii-city-save': '{}' }]) await fixture(async p => assert.equal(await p.evaluate(() => settings.detail + settings.detailAuto), stored['ascii-city-save'] ? 'mediumfalse' : 'extremefalse'), stored);
});
test('the pause menu: Auto is lit until it\'s done, and picking a size yourself calls it off', () => fixture(async p => {
  const r = await p.evaluate(() => {
    openPause(); const press = d => pauseEl.querySelector(`[data-detail="${d}"]`).click(), lit = () => [...pauseEl.querySelectorAll('[data-detail].on')].map(b => b.dataset.detail).join();
    const out = [lit()]; press('extreme'); out.push(lit(), settings.detailAuto); press('auto'); out.push(lit(), settings.detail); play(1); pauseEl.show(); out.push(lit()); return out;
  });
  assert.deepEqual(r, ['auto', 'extreme', false, 'auto', 'extreme', 'ultra']);
}));
test('most of a frame costs the same at any size, as it really does: still sharp, and Low only where it helps; a slow start is timed again', () => fixture(async p => {
  const r = await p.evaluate(() => { const at = (fixed, each) => Object.fromEntries(Object.entries(DETAIL).map(([d, fs]) => [d, fixed + each * (12 / fs) ** 2])), go = extra => { settings.detail = 'medium'; settings.autoRes = false; autoDetailAgain(); return play(0, 90, extra); };
    const fast = go(at(8, 1.5)), some = go(at(11, 2)), none = go(at(20, 1)), warm = at(4, 2); settings.detail = 'medium'; autoDetailAgain(); let t = 0; for (; t < 90 && settings.detailAuto; t += 1 / 60) { FS = worldFontSize(); stepAutoDetail(warm[settings.detail] + (t < 6 ? 25 : 0), 1 / 60); }
    return { fast, some, none, warm: settings.detail }; });
  assert.deepEqual(r, { fast: [['medium', 'high', 'ultra'], false, false], some: [['medium', 'high'], false, false], none: [['medium', 'low', 'medium'], false, false], warm: 'ultra' });
}));
