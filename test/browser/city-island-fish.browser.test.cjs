'use strict';
// The islands' fish (island-fish.js, island-fish-ui.js) in the real page: a cast into the pool under the falls, knocking at
// Juniper House, every picture drawn both ways round, and the catch log at the bait hut with the real keys, kept in the save.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser; test.before(async () => browser = await chromium.launch()); test.after(async () => browser?.close());
async function fixture(run) {
  const p = await browser.newPage({ viewport: { width: 1000, height: 700 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
  try { await p.addInitScript(() => requestAnimationFrame = () => 0); await p.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
    await p.evaluate(() => { paused = false; tod = 12; weather = 'clear'; rain = storm = 0; env(0); render(0); clearWanted(); clearInventory(); mode = 'walk'; room = null; });
    await run(p); assert.deepEqual(errors, []); } finally { await p.close(); }
}
test('a cast from the bank into the pool under Fern\'s falls lands on the water, and a salmon comes up out of it', () => fixture(async p => {
  const r = await p.evaluate(() => {
    let x = FERN_FALLS.x - .5; while (waterKind(x, FERN_FALLS.poolY) || !free(x, FERN_FALLS.poolY)) x -= .02;
    [px, py, a] = [x - .05, FERN_FALLS.poolY, 0]; carryItem({ id: 'rod', uses: 0 }); render(0);
    fishing = { st: 'wind', t: 0, power: .15, rod: 'rod' }; castLine();
    const go = s => { for (let k = 0; k < 20; k++) { T += s / 20; stepFishing(s / 20); } };
    go(fishing.dur + .05); const out = { st: fishing.st, water: fishing.water, off: Math.abs(fishing.z - terrainHeight(fishing.x, fishing.y)) };
    render(0); fishing.st = 'bite'; fishing.t = 0;
    const real = Math.random; let n = 0; Math.random = () => [.9, .3][n++] ?? .5; try { rodUse({ indoors: false }); } finally { Math.random = real; }
    go(fishing.dur + .05); render(0); return { ...out, got: inv[1]?.id, seen: fishLog.seen.salmon?.n, line: msgText };
  });
  assert.deepEqual([r.st, r.water, r.got, r.seen], ['wait', 'falls', 'salmon', 1], JSON.stringify(r)); assert.ok(r.off < 1e-6);
}));
test('whose water it is: right round every island and off its jetty, not the city\'s shore, and the pool under the falls', () => fixture(async p => {
  const r = await p.evaluate(() => { const bad = [];
    for (const o of WILD_ISLANDS) {
      for (let A = 0; A < 6.2; A += .2) { let r = 1.35; while (r > .5 && !wildIslandAt(o.x + Math.cos(A) * o.rx * r, o.y + Math.sin(A) * o.ry * r)) r -= .01;
        const x = o.x + Math.cos(A) * (o.rx * r + 1.5), y = o.y + Math.sin(A) * (o.ry * r + 1.5); if (islandWaters(x, y) !== o.id || !waterKind(x, y) && !onPier(x, y)) bad.push([o.id, A]); }
      if (islandWaters(o.dock[0] - 1, o.dock[1]) !== o.id) bad.push([o.id, 'jetty']); }
    if (islandWaters(ISLE.x, ISLE.y + ISLE.r * 1.3 + 1) !== 'light') bad.push('lighthouse');
    if (islandWaters(FISH_HUT.x - 3, shoreS(FISH_HUT.x - 3) + 1.5)) bad.push('the city');
    if (islandWaters(640, 420)) bad.push('open sea');
    return { bad, pool: waterKind(FERN_FALLS.x, FERN_FALLS.poolY), bank: waterKind(FERN_FALLS.x - 1.2, FERN_FALLS.poolY) }; });
  assert.deepEqual(r, { bad: [], pool: 'falls', bank: null });
}));
test('knocking at Juniper House is what does it, and it\'s kept', () => fixture(async p => {
  const r = await p.evaluate(() => { const c = ISLAND_CABINS.find(c => c.id === 'juniper-house'), was = ISLAND_FISH.wood.when(); [px, py] = c.door; islandBuildingUse(); saveGame(); const said = msgText, now = ISLAND_FISH.wood.when(); fishLog.knocked = false; loadGame(); return { was, now, said, kept: fishLog.knocked }; });
  assert.deepEqual([r.was, r.now, r.kept, r.said], [false, true, true, 'You knock. No answer.']);
}));
test('every island fish has a picture, in the hand, off the hook and on the ground', () => fixture(async p => {
  const bad = await p.evaluate(() => { const bad = [];
    for (const F of Object.values(ISLAND_FISH)) for (const id of [...F.own, F.rare]) { const it = { id, uses: 0, kg: 2 };
      for (const hang of [false, true]) for (const t of [.3, 2.1]) { T = t; const [art, col] = DENSE[id]({ ...it, hang }, 1); let n = 0; const cols = new Set(); art.forEach((l, r) => [...l].forEach((ch, k) => { if (ch !== ' ') { n++; const c = col(ch, r, k); if (!PAL[c]) bad.push([id, 'colour', c]); cols.add(c); } })); if (n < 40 || cols.size < 4) bad.push([id, hang, n, cols.size]);
        if (art[0].trim().length > 12 || [...art].some(l => l[0] !== ' ' && l.at(-1) !== ' ')) bad.push([id, hang, 'cut off']); }
      if (!droppedArt(it)[0].length) bad.push([id, 'ground']); }
    return bad; });
  assert.deepEqual(bad, []);
}));
test('the catch log: L at the hut\'s counter, the rare ones unnamed till landed, back to the counter, Esc out', () => fixture(async p => {
  await p.evaluate(() => { fishLog.seen = { lobster: { n: 2, kg: 2.4 } }; px = FISH_HUT.x + FISH_HUT.hatch; py = FISH_HUT.y - FISH_HUT.hw - .2; a = Math.PI / 2; interact(); });
  assert.match(await p.textContent('#shop [data-catch-log]'), /1 of 41 kinds/);
  await p.keyboard.press('KeyL');
  const row = id => p.textContent(`#fishing-competition [data-catch=${id}]`);
  assert.match(await row('lobster'), /lobster.*2.*2\.4kg/); assert.match(await row('wrasse'), /wrasse.*not yet/); assert.match(await row('tenant'), /^\?not yet/);
  await p.click('[data-log-back]'); assert.equal(await p.evaluate(() => shopEl.style.display === 'flex' && fishingCompetitionEl.style.display === 'none'), true);
  await p.keyboard.press('KeyL'); await p.keyboard.press('Escape'); assert.equal(!!await p.evaluate(() => panelOpen()), false);
}));
