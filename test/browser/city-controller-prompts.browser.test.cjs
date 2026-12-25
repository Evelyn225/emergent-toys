'use strict';
// The prompts in the buttons of the controller you're holding (controller-prompts.js); doors you open rather than walk
// through; and the field of view and mouse speed a new game starts with, and what an old save's become.
const { test } = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
const page0 = pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href + '?dev=1';
async function fixture(run) {
  const b = await chromium.launch({ headless: true });
  try { const p = await b.newPage({ viewport: { width: 900, height: 520 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(page0); await p.evaluate(() => { requestAnimationFrame = () => 0; paused = false; tod = 13; env(0); render(0); }); await run(p); assert.deepEqual(errors, []); } finally { await b.close(); }
}
test('which make of controller it is, and an Xbox one when there\'s no telling', () => fixture(async p => {
  const r = await p.evaluate(() => ['Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
    'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', '054c-0ce6-DualSense Wireless Controller', 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', 'Joy-Con L+R (STANDARD GAMEPAD Vendor: 057e Product: 200e)', 'Generic USB Joystick', '', undefined].map(controllerBrand));
  assert.deepEqual(r, ['xbox', 'xbox', 'playstation', 'playstation', 'playstation', 'nintendo', 'nintendo', 'xbox', 'xbox', 'xbox']);
}));
test('the prompt is in buttons while a controller is in use, and keys again as soon as you touch one', () => fixture(async p => {
  const r = await p.evaluate(() => {
    const out = {}, M = padMark, real = g.fillText, drawn = () => { const t = []; g.fillText = function (s, ...x) { t.push(String(s)); return real.call(this, s, ...x); }; try { render(0); } finally { g.fillText = real; } return t; };
    enterRoom('bellehome', { ret: [50, 73, 0] }, ROOM_DEFS.bellehome.entry); px = room.def.entry[0]; py = room.H - 1.3; a = Math.PI / 2; settings.help = true; msgT = 0;
    out.raw = promptText(); CONTROLLER.active = false; out.keys = drawn().includes('E: leave');
    CONTROLLER.active = true; CONTROLLER.brand = 'xbox'; const t = drawn(); out.pad = [t.includes('E: leave'), t.includes('X'), t.some(s => PAD_MARK.test(s))];
    CONTROLLER.brand = 'nintendo'; out.nin = drawn().includes('Y'); CONTROLLER.brand = 'xbox';
    const same = (s, want) => padPrompt(s) === want || [s, padPrompt(s), want]; mode = 'walk'; room = null;
    out.lines = [same('E: talk   J: work a shift ($12)', `${M(2)} talk   ${M(3)} work a shift ($12)`), same('Q (hold): spray | R: color (red) | Shift: fat cap', `${M(7)} (hold) spray | ${M(3)} color (red) | ${M(10)} fat cap`),
      same('"Mind the gap."', '"Mind the gap."'), same('Next stop: East Side', 'Next stop: East Side'), same('SPACE: pull the cord', `${M(0)} pull the cord`)];
    mode = 'drive'; out.drive = [padPrompt('W/S gas & brake | A/D steer | V: camera | B: radio (hold: stations) | H: lights | E: get out (when slow)'), `${M(7)} gas   ${M(6)} brake | Left stick steer | ${M(11)} camera | ${M(13)} radio (hold: stations) | ${M(4)} lights | ${M(2)} get out (when slow)`];
    mode = 'walk'; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true })); out.after = [CONTROLLER.active, padPrompt('E: talk')];
    return out;
  });
  assert.equal(r.raw, 'E: leave'); assert.equal(r.keys, true, 'keyboard: its key'); assert.deepEqual(r.pad, [false, true, false], 'controller: its button, drawn, and never the raw mark');
  assert.equal(r.nin, true, 'the same button by its Nintendo name'); assert.deepEqual(r.lines, [true, true, true, true, true]); assert.equal(r.drive[0], r.drive[1]); assert.deepEqual(r.after, [false, 'E: talk']);
}));
test('a shop\'s door waits for E; the subway stairs still take you up', () => fixture(async p => {
  const r = await p.evaluate(() => {
    const out = {}, at = (kind, x, y, dy, n) => { enterRoom(kind, { word: 'SHOP', st: 0, ret: [50, 73, 0], cell: [20, 33] }, [x, y, Math.PI / 2 * Math.sign(dy)]); for (let k = 0; k < n && mode === 'room'; k++) move(0, dy); return [mode, mode === 'room' && free(px, py), mode === 'room' && promptText()]; };
    for (const k of ['store', 'diner', 'bank', 'cathedral', 'rentroom']) { const g0 = ROOM_DEFS[k].grid, y = g0.length - 1, x = [...g0[y]].indexOf('D'); out[k] = at(k, x + 1, y - .8, .03, 60); }
    out.station = at('station', 11.5, 7.4, -.015, 430)[0]; return out;
  });
  for (const k of ['store', 'diner', 'bank', 'cathedral', 'rentroom']) { assert.deepEqual(r[k].slice(0, 2), ['room', true], k); assert.match(r[k][2], /E: leave/, k); }
  assert.equal(r.station, 'walk');
}));
test('field of view 100 and a calmer mouse to start with: old defaults move up, anything you chose feels the same', () => fixture(async p => {
  await p.route(/^https?:/, r => r.abort());
  await p.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false })); // (as a player has it: tests get 90, state.js)
  const load = async s => { await p.evaluate(s => localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)), s); await p.reload(); return p.evaluate(() => [settings.fov, settings.sensitivity, +mouseSens().toFixed(2)]); };
  assert.deepEqual(await load({ v: 6, fov: 90, sensitivity: 1 }), [100, 1, .65], 'the old defaults');
  const own = await load({ v: 6, fov: 80, sensitivity: 2 }); assert.deepEqual(own.slice(0, 2), [80, 3.1]); assert.ok(Math.abs(own[2] - 2) < .03, 'the same speed');
  assert.deepEqual(await load({ v: 7, fov: 90, sensitivity: 2 }), [90, 2, 1.3], 'chosen since');
}));
