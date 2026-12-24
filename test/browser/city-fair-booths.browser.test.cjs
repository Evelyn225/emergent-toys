'use strict';
// The booths on the Sunset Pier and the bait hut's hatch, looked into (city/fair-booths.js), and the fish in the
// aquarium's front, worked out once a frame and not once a cell (city/aquarium.js).
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser; test.before(async () => browser = await chromium.launch()); test.after(async () => browser?.close());
async function fixture(run) {
  const p = await browser.newPage({ viewport: { width: 900, height: 620 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
  try { await p.addInitScript(() => requestAnimationFrame = () => 0); await p.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
    await p.evaluate(() => { settings.detail = 'high'; FS = worldFontSize(); resize(); paused = false; mode = 'walk'; room = me = null; tod = 13; weather = 'clear'; T = 30; people.length = 0; env(0); render(0); pitch = 0;
      window.facing = (k, back = .15) => { const o = BOOTHS[k]; px = o.at[0] - o.side * back; py = o.at[1]; a = o.side < 0 ? Math.PI : 0; env(0); render(0); return o; };
      window.colours = () => { const s = new Set(); for (let r = Math.floor(rows * .3); r < rows * .6; r++) for (let c = Math.floor(cols * .15); c < cols * .85; c++) s.add(BG[r * cols + c]); return s.size; }; });
    await run(p); assert.deepEqual(errors, []); } finally { await p.close(); }
}
test('every booth has its own things in it by day and night, somebody serving, and is shut up after hours', () => fixture(async p => {
  const r = await p.evaluate(() => BOOTHS.map((o, k) => {
    const out = { word: o.word }; tod = 13; facing(k); out.day = colours(); tod = 21; facing(k); out.night = colours(); tod = 5; facing(k); out.shut = colours();
    const who = extras.filter(e => e.person != null && near(e.x, e.y, o.x, o.y) < .55); out.who = who.length; out.off = who.some(e => e.when()); tod = 13; out.on = who.every(e => e.when()); return out;
  }));
  for (const b of r) { assert.ok(b.day > 25 && b.night > 25 && b.shut < b.day * .7, JSON.stringify(b)); assert.ok(b.who === 1 && b.on && !b.off, JSON.stringify(b)); }
}));
test('you can still stand at every counter, and be served', () => fixture(async p => {
  const r = await p.evaluate(() => BOOTHS.map(o => { [px, py] = o.at; return !solidAt(px, py, .03) && fairSpot()?.b === o; }));
  assert.deepEqual(r, [true, true, true, true, true, true]);
}));
test('the hut: nothing outside shows through the hatch, he\'s behind what\'s on the sill and in front of the shelves', () => fixture(async p => {
  const r = await p.evaluate(() => {
    const hatch = SOLID_SHADE.fishhut, seen = { through: 0, him: 0, sill: 0, back: 0 }, him = extras.find(e => e.person != null && near(e.x, e.y, FISH_HUT.x, FISH_HUT.y) < .5);
    const draw = drawHutHatch; drawHutHatch = (o, i, t, L, glow) => { const was = ZB[i], drew = draw(o, i, t, L, glow), deep = t + LOOK.at; // (what the old one took for him was anything at all)
      if (!drew) { const d = near(px, py, him.x, him.y); if (Math.abs(was - d) < .12) seen.him++; else seen.through++; } else if (LOOK.at * LOOK.ds < .05) seen.sill++; else seen.back++; return drew; };
    for (const [x, y, an] of [[0, .35, 1.57], [0, .18, 1.57], [-.25, .25, 1], [.25, .25, 2.1], [0, .9, 1.57]]) { px = FISH_HUT.x + FISH_HUT.hatch + x; py = FISH_HUT.y - FISH_HUT.hw - y; a = an; render(0); }
    drawHutHatch = draw; return seen;
  });
  assert.equal(r.through, 0, JSON.stringify(r)); assert.ok(r.him > 50 && r.sill > 50 && r.back > 200, JSON.stringify(r));
}));
test('the aquarium\'s front: a column only looks at the fish in it, and has all of them', () => fixture(async p => {
  const r = await p.evaluate(() => { let most = 0, total = 0, wrong = 0, n = 0;
    for (const t of [1, 33.3, 500]) { T = t; for (let u = AQUARIUM.x0; u < AQUARIUM.x1; u += .01) { const here = aquaFacadeFish(u).slice(), all = AQUA_NOW.fish.filter(o => u >= o.u - o.len / 2 && u < o.u + o.len / 2); n++; total += here.length; most = Math.max(most, here.length); if (all.some(o => !here.includes(o))) wrong++; } }
    return { wrong, mean: total / n, all: AQUA_NOW.fish.length, moved: (T = 1, aquaFacadeFish(0), AQUA_NOW.fish[0].u) !== (T = 4, aquaFacadeFish(0), AQUA_NOW.fish[0].u) }; });
  assert.equal(r.wrong, 0); assert.ok(r.all === 30 && r.mean < 4 && r.moved, JSON.stringify(r));
}));
