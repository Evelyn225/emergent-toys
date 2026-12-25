'use strict';
// What's worked out the first time it's seen (a wall's bare patches, somebody's face up close) is shared out between
// frames or done ahead, and comes out the same as doing it all at once.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { chromium } = require('playwright');
let browser, page; const errors = [];
test.before(async () => {
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 700, height: 450 } }); page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '../../ascii-city.html')); await page.waitForFunction(() => typeof worldReady !== 'undefined' && worldReady && Number.isFinite(eye));
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; }); await page.waitForTimeout(100);
});
test.after(async () => { await browser?.close(); });

test('a wall is looked over a bit at a time while a frame is drawn, never past its time, and comes out the same', async () => {
  const r = await page.evaluate(() => {
    const D = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }, faces = [];
    for (let k = 0; k < N * N && faces.length < 12; k += 41) if (paintable(k) && map[k]) for (const f in D) if (!map[idx(k % N + D[f][0], (k / N | 0) + D[f][1])] && faces.length < 12) faces.push([k, k % N, k / N | 0, f]);
    const plain = m => JSON.stringify([m.gz, m.wall, [...m.open]]), whole = faces.map(f => { paintMasks.clear(); T += .01; return plain(paintMask(...f)); });
    let now = 0; paintClock = () => now += .1; // (each column a tenth of a millisecond)
    paintMasks.clear(); paintStarted.clear(); const left = new Set(faces.keys()), out = []; let frames = 0, most = 0;
    while (left.size && frames < 400) { T += .01; frames++; const from = now; for (const i of left) { const m = paintMask(...faces[i], true); if (m) { out[i] = plain(m); left.delete(i); } } most = Math.max(most, now - from); }
    paintMasks.clear(); paintStarted.clear(); T += .01; const once = !!paintMask(...faces[0]); // (asked for outright: done there and then)
    paintClock = () => performance.now();
    return { n: faces.length, same: out.every((m, i) => m === whole[i]), left: left.size, frames, most, limit: PAINT_MASK_MS, once, kept: paintStarted.size };
  });
  assert.equal(r.n, 12); assert.equal(r.left, 0); assert.ok(r.same, 'the same as all at once');
  assert.ok(r.frames > r.n, `shared out: ${r.frames} frames`); assert.ok(r.most < r.limit + .5, `${r.most} ms in a frame`); assert.ok(r.once); assert.equal(r.kept, 0);
});

test('a face up close is the same whether or not the figure under it was kept', async () => {
  const r = await page.evaluate(() => {
    const look = figLook({ hair: 'long', top: 'jacket', carry: 'coffee' }), all = [], shot = (b, S, th) => { const near = new Float32Array(FIG_W * FIG_H * S * S), s = figRasterAt(b, th, near, S); return JSON.stringify([[...s], [...near].map(v => Number.isFinite(v) ? v : 'x')]); };
    for (const key of ['stand', 'sit', 'walk2']) { const kept = figBody(look, key); for (const S of [2, 3, 4]) for (const th of [0, .8]) all.push(shot(kept, S, th) === shot(figBody(look, key), S, th)); all.push(kept.bases.size === 2); }
    return all;
  });
  assert.ok(r.length === 21 && r.every(Boolean), JSON.stringify(r)); assert.deepEqual(errors, []);
});
