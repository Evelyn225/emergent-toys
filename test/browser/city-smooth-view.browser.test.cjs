'use strict';
// The picture slides to the pixel as you look about, instead of a whole character cell at a time (smooth-view.js): up and
// down, round, and tilting; what's drawn over the scene (the dash, what you're holding) stays put while it does.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser, page, gl; const errors = [];
test.before(async () => {
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 960, height: 600 } }); page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { requestAnimationFrame = () => 0; });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
  gl = await page.evaluate(() => {
    GLP_SOFT = true; GLP_OFF = false; GLP = null; tod = 13; weather = 'clear'; env(0); wet = rain = snow = fogAmt = 0; clearWanted(); inv.length = 0; msgT = 0;
    Object.assign(settings, { bloom: 0, colorGrade: false, rainStreaks: false, vignette: false, grain: false, eyeAdapt: false, fogRays: false, help: false });
    cars.length = 0; people.length = 0; gotoShop('ARCADE'); msgT = 0; a += Math.PI / 2; render(0); render(0);
    // the frame's brightness, and how far (px) one picture has to move to match another best, over a box in the middle
    window.grabGL = () => { render(0); const d = GLP.glc.getContext('webgl'), w = cv.width, h = cv.height, b = new Uint8Array(w * h * 4); d.readPixels(0, 0, w, h, d.RGBA, d.UNSIGNED_BYTE, b);
      const o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = ((h - 1 - y) * w + x) * 4; o[y * w + x] = b[k] + b[k + 1] + b[k + 2]; } return o; };
    window.moved = (A, B, up, x0 = 0.3, x1 = 0.7, y0 = 0.2, y1 = 0.6) => { const w = cv.width, h = cv.height; let best = 1e18, at = 0;
      for (let s = -16; s <= 16; s++) { let e = 0; for (let y = h * y0 | 0; y < h * y1; y += up ? 1 : 3) for (let x = w * x0 | 0; x < w * x1; x += up ? 3 : 1) e += Math.abs(B[(up ? y + s : y) * w + (up ? x : x + s)] - A[y * w + x]); if (e < best) { best = e; at = s; } } return at; };
    return !!GLP && SMOOTH.live;
  });
});
test.after(async () => { await browser?.close(); assert.deepEqual(errors, []); });

test('looking up a pixel at a time moves the picture a pixel at a time', async t => {
  if (!gl) return t.skip('no WebGL here');
  const r = await page.evaluate(() => { const out = []; pitch = 0.001; const A = grabGL(); for (let k = 1; k <= 12; k++) { pitch = 0.001 + k / (rows * FS); out.push(moved(A, grabGL(), true)); } pitch = 0; return out; });
  r.forEach((m, k) => assert.ok(Math.abs(m - (k + 1)) <= 1, `after ${k + 1} px of looking up it's moved ${m} (${r})`));
});
test('turning slides it too, and by as much as turning should', async t => {
  if (!gl) return t.skip('no WebGL here');
  const r = await page.evaluate(() => { const out = [], a0 = a; const A = grabGL(); for (let k = 1; k <= 12; k++) { a = a0 + Math.atan(k / (projX * cw)); out.push(-moved(A, grabGL(), false, 0.42, 0.58)); } a = a0; return out; });
  r.forEach((m, k) => assert.ok(Math.abs(m - (k + 1)) <= 1.01, `after ${k + 1} px of turning it's moved ${m} (${r})`));
});
test('the scene is put back exactly: the way you face is untouched, and names land on the people under them', async t => {
  if (!gl) return t.skip('no WebGL here');
  const r = await page.evaluate(() => {
    const a0 = a; a += 0.0031; pitch = 0.0207; const was = a; render(0); const kept = a === was && Math.abs(dx - Math.cos(was)) < 1e-12;
    // a spot of the scene projected with the exact view (names do this) against the grid cell it was drawn in, through smoothCell
    const s = SMOOTH, worst = [0, 0];
    for (const [f, l, z] of [[3, 0, 0.2], [4, 2.5, 0.6], [4, -3, 0.05], [2, 1.5, 0.3]]) {
      const at = yaw => { const cx = Math.cos(yaw), cy = Math.sin(yaw), vx = f * Math.cos(was) - l * Math.sin(was), vy = f * Math.sin(was) + l * Math.cos(was), d = cx * vx + cy * vy; return [cols / 2 + (-cy * vx + cx * vy) * projX / d, hor - (z - eye) * projY / d]; };
      const [ec, er] = at(was), [gc, gr] = at(was - s.yaw), i = Math.floor(gr) * cols + Math.floor(gc); s.fixed[i] = 0;
      const [c, r0] = smoothCell(i); worst[0] = Math.max(worst[0], Math.abs(c + 0.5 - ec)); worst[1] = Math.max(worst[1], Math.abs(r0 + 0.5 - smoothRow(ec, er)));
    }
    a = a0; pitch = 0; return { kept, worst };
  });
  assert.ok(r.kept); assert.ok(r.worst[0] < 0.55 && r.worst[1] < 0.55, `within the half cell it was drawn in: ${r.worst}`);
});
test('the dash stays put, the road slides behind it, and a tilt is smooth across the columns', async t => {
  if (!gl) return t.skip('no WebGL here');
  const r = await page.evaluate(() => {
    const d = doors[5], l = laneNear(d.x, d.y), c = spawnOwnedCar('car_sedan', l.x, l.y, l.hx, l.hy, true);
    me = c; c.player = true; mode = 'drive'; third = chaseOn = false; px = c.x; py = c.y; a = Math.atan2(c.hy, c.hx); settings.mirror = false;
    const lean = r => { c.susp = { h: 0, hv: 0, p: 0, pv: 0, r, rv: 0, zh: 0, t: T }; };
    lean(0); pitch = 0.001; const A = grabGL(), F = SMOOTH.fixed.slice(); pitch = 0.001 + (carCam.tip = 6 / (rows * FS)); const B = grabGL(), G = SMOOTH.fixed; carCam.tip = 0; // (a bump, not you looking up: that moves the dash too)
   
    let dash = 0, n = 0; for (let i = (rows - 6) * cols; i < rows * cols; i++) if (F[i] && G[i]) { n++; const x = Math.floor((i % cols + 0.5) * cw), y = Math.floor((Math.floor(i / cols) + 0.5) * FS); if (A[y * cv.width + x] !== B[y * cv.width + x]) dash++; }
    // a lean too small for the whole-cell tilt to move anything: the sides still move, opposite ways
    pitch = 0.001; lean(0.004); const K = grabGL(), roll = viewRoll();
    return { n, dash, road: moved(A, B, true, 0.35, 0.65, 0.2, 0.45), left: moved(A, K, true, 0.02, 0.12, 0.1, 0.45), right: moved(A, K, true, 0.88, 0.98, 0.1, 0.45), want: Math.tan(roll) * cv.width * 0.43 };
  });
  assert.ok(r.n > 200 && r.dash < r.n * 0.02, `the dash is still: ${r.dash} of ${r.n} cells changed`);
  assert.ok(Math.abs(r.road - 6) <= 1, `the road moved ${r.road} px of 6`);
  assert.ok(Math.abs(r.left - r.want) <= 1.1 && Math.abs(r.right + r.want) <= 1.1, `the tilt: ${r.left} and ${r.right}, for ${r.want.toFixed(1)}`);
});
