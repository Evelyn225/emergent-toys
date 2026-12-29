'use strict';
// Bottomless (bottomless.html): every fractal draws, and you can fly in and back out without ending up in rock.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser, page; const errors = [];
test.before(async () => {
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 240, height: 160 } });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../bottomless.html')).href, { waitUntil: 'domcontentloaded' });
});
test.after(async () => browser?.close());

test('every fractal builds and draws something', async () => {
  const seen = await page.evaluate(() => WORLDS.map(w => {
    enter(w); setFar(24); show = 1; quality = .02; shots = 0; draw();
    const ok = gl.getProgramParameter(mainFor(w).p, gl.LINK_STATUS), px = new Uint8Array(cv.width * cv.height * 4);
    gl.readPixels(0, 0, cv.width, cv.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return [w.name, ok, new Set(px).size];
  }));
  assert.equal(seen.length, 9);
  for (const [name, ok, colours] of seen) { assert.ok(ok, name); assert.ok(colours > 40, `${name} drew ${colours} levels`); }
  assert.deepEqual(errors, []);
});
test('holding W at a wall goes deeper, S comes back, and the camera stays out of the rock', async () => {
  const runs = await page.evaluate(() => WORLDS.map(w => {
    enter(w); let rock = 0;
    F = mul(gradient([0, 0, 0]), -1); U = norm(cross(F, [.3, .5, .8])); // face the nearest rock
    const hold = (k, s) => { keys[k] = true; for (let i = 0; i < s * 60; i++) { advance(1 / 60); if (dist([0, 0, 0]) <= 0) rock++; } keys[k] = false; };
    hold('w', 12); const deep = z - z0; hold('s', 8); return [w.name, deep, z - z0, rock];
  }));
  for (const [name, deep, back, rock] of runs) { assert.ok(deep > 2, `${name} went ${deep}`); assert.ok(back < deep, `${name} came back to ${back}`); assert.equal(rock, 0, name); }
  assert.deepEqual(errors, []);
});
