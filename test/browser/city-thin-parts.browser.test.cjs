'use strict';
// Parts thinner than a cell stay whole (drawThinAxis in city/render.js): a pendant lamp's cord far off is a line, not
// dashes, painted by the part's own shade, behind what's in front of it, and the same drawn in strips by workers.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
test('a part thinner than a cell is a whole line, hidden by what is nearer, and the same drawn in strips', async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 900, height: 600 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href); await p.waitForFunction(() => typeof drawBox === 'function' && Number.isFinite(eye));
    const r = await p.evaluate(() => {
      requestAnimationFrame = () => 0; mode = 'walk'; room = null; a = pitch = 0; render(0); lodDither = 0; FAR.on = null;
      const RED1 = C(RED, 9), red = i => { BG[i] = RED1; return set(i, ' ', 0), true; }, blank = () => { ZB.fill(1e9); BG.fill(0); };
      const seen = () => { const at = []; for (let i = 0; i < cols * rows; i++) if (BG[i] === RED1) at.push(i); return at; };
      const pole = (y, extra = {}) => ({ ...boxAt(dx * 6 - dy * y, dy * 6 + dx * y, 1, 0, .002, .002, eye - 1, eye + 1), ...extra });
      const out = { gaps: 0, wide: 0, off: 0 };
      for (let k = 0; k < 20; k++) { // (wherever it falls across a cell)
        blank(); drawBox(pole(k * .013), red); const by = new Map(); for (const i of seen()) by.set(i / cols | 0, (by.get(i / cols | 0) || 0) + 1);
        const rs = [...by.keys()]; out.gaps += Math.max(...rs) - Math.min(...rs) + 1 - rs.length; out.wide = Math.max(out.wide, ...by.values()); out.tall = rs.length;
        blank(); drawBox(pole(k * .013, { noAxisLine: true }), red); out.off += !seen().length;
      }
      blank(); drawBox(pole(.05), red); const whole = seen().join(); blank(); for (const [u, v] of [[cols >> 1, Infinity], [0, cols >> 1]]) { CLIP0 = u; CLIP1 = v; drawBox(pole(.05), red); } CLIP0 = 0; CLIP1 = Infinity; out.strips = seen().join() === whole;
      blank(); ZB.fill(3); drawBox(pole(.05), red); out.hidden = seen().length === 0;
      return out;
    });
    assert.equal(r.gaps, 0, JSON.stringify(r)); assert.equal(r.wide, 1); assert.ok(r.tall > 10 && r.off > 5, 'without the line it is often missing: ' + JSON.stringify(r));
    assert.ok(r.strips && r.hidden, JSON.stringify(r)); assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
