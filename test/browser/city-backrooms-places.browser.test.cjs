'use strict';
// The places in the backrooms and the one looking at you, in the real page (city/backrooms-places.js, backrooms-peek.js).
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser, page; const errors = [];
test.before(async () => {
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { requestAnimationFrame = () => 0; HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
  await page.evaluate(() => {
    env(0); render(0);
    window.inside = (x, y, an = 0) => { devFree(); paused = false; mode = 'walk'; room = null; dayNum = 7; tod = 11; clearWanted(); wrongReset(); [px, py] = [BACKROOMS_SEAM.x - .1, BACKROOMS_SEAM.y]; enterBackrooms(); if (x) [px, py, a] = [x, y, an]; pitch = 0; };
    window.steps = s => { for (let t = 0; t < s; t += .03) { T += .03; stepPlaces(.03); } };
    window.peeker = () => room.props.find(p => p.peeker);
    window.meet = () => { inside(26, 50, .3); room.peek = peekNew(); room.peek.seen = 2; for (let k = 0; k < 3000 && !(room.peek.at?.looked > 1); k++) { room.peek.wait = Math.min(room.peek.wait, 0); T += .03; stepPlaces(.03); } return room.peek.at; };
  });
});
test.after(async () => browser?.close());

test('nothing is in the way: every room can still be reached, and each place walked up to', async () => {
  const r = await page.evaluate(() => {
    inside(); const W = room.W, seen = new Set(), key = (x, y) => y * W + x, queue = [[2, 71]]; seen.add(key(2, 71)); let open = 0;
    for (let y = 1; y < 72; y++) for (let x = 1; x < 72; x++) if (roomOpen(x + .5, y + .5) || backshopWalk(x + .5, y + .5) < Infinity) open++;
    while (queue.length) { const [x, y] = queue.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + i, v = y + j; if (!seen.has(key(u, v)) && roomAt(u, v) === '.' && [.3, .5, .7].some(q => free(j ? u + q : u + .5, i ? v + q : v + .5))) { seen.add(key(u, v)); queue.push([u, v]); } } }
    return { open, reached: seen.size, places: Object.values(PLACES).map(([x, y]) => [free(x, y), seen.has(key(Math.floor(x), Math.floor(y)))]), shop: seen.has(key(2, 40)) };
  });
  assert.ok(r.reached > r.open * .97, JSON.stringify(r)); assert.deepEqual(r.places, [[true, true], [true, true], [true, true]]); assert.equal(r.shop, true); assert.deepEqual(errors, []);
});
test('the showroom sinks as you go in, every tag can be read, and the chairs stay put', async () => {
  const r = await page.evaluate(() => {
    inside(...PLACES.showroom); render(0); const out = { bad: [], tops: [] };
    for (const s of room.props.filter(p => p.tag)) {
      out.tops.push(+(s.box?.z1 ?? 0).toFixed(2)); let ok = false;
      for (let k = 0; k < 24 && !ok; k++) { const an = k / 24 * Math.PI * 2; for (const d of [1, 1.4]) { px = s.x + Math.cos(an) * d; py = s.y + Math.sin(an) * d; a = an + Math.PI; if (free(px, py) && placeNear() === s) { msgText = ''; if (promptText() !== 'E: read the tag') continue; interact(); ok = msgText === s.tag; if (ok) break; } } }
      if (!ok) out.bad.push(s.tag);
    }
    [px, py, a] = [62.5, 14.6, Math.PI / 2]; render(0); out.chairs = [promptText()]; interact(); out.chairs.push(msgText); interact(); out.chairs.push(msgText); return out;
  });
  assert.deepEqual(r.bad, []); assert.ok(r.tops[0] > .8 && Math.min(...r.tops) < .15, JSON.stringify(r.tops)); assert.deepEqual(r.chairs, ['E: take a chair', 'You pull one. The ceiling moves.', 'You leave the chairs where they are.']); assert.deepEqual(errors, []);
});
test('the dummies only turn while you are not looking, and then they are all facing you', async () => {
  const r = await page.evaluate(() => {
    inside(...PLACES.dummies); const D = room.props.filter(p => p.dummy), faces = () => JSON.stringify(D.map(s => s.face)); const s = D[0];
    a = Math.atan2(s.y - py, s.x - px); steps(.1); const kept = [...s.face]; steps(2); const still = String(s.face) === String(kept); a += Math.PI; steps(.1);
    const to = [px - s.x, py - s.y], d = Math.hypot(...to); return [still, Math.abs(s.face[0] - to[0] / d) < 1e-6 && Math.abs(s.face[1] - to[1] / d) < 1e-6, faces().length > 10];
  });
  assert.deepEqual(r, [true, true, true]);
});
test('it looks round a wall at you, drawn on the open side of it; the lights stop humming; you look away and it has gone', async () => {
  const r = await page.evaluate(() => {
    const f = meet(); if (!f) return 'never came'; const out = { d: Math.hypot(f.x - px, f.y - py), hush: peekHushed }; render(0); const was = BG.slice(); peeker().hidden = true; render(0); out.drawn = was.filter((b, i) => b !== BG[i]).length; peeker().hidden = false;
    steps(6); out.stays = room.peek.at === f; const at = a; a += Math.PI; steps(.2); out.gone = room.peek.at === null && peeker().hidden; a = at; steps(3); render(0); out.back = room.peek.at; out.hum = peekHushed; return out;
  });
  assert.ok(r.d > 7.9 && r.drawn >= 5 && r.hush > .8, JSON.stringify(r)); assert.deepEqual([r.stays, r.gone, r.back], [true, true, null]); assert.ok(r.hum < .05); assert.deepEqual(errors, []);
});
test('looking at the ceiling is looking away too; and with nowhere to back into, the lights go out and it has gone', async () => {
  const r = await page.evaluate(() => {
    const out = []; meet(); pitch = 1.6; render(0); steps(.2); out.push(room.peek.at === null); pitch = 0; render(0);
    meet(); room.peek.dark = PEEK.dark; room.light = .16; env(0); render(0); out.push(amb < .3); steps(.6); out.push(room.peek.at === null, room.light === undefined); return out;
  });
  assert.deepEqual(r, [true, true, true, true]);
});
