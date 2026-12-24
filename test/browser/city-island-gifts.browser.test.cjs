'use strict';
// The way in behind Fern Island's waterfall and the lift in there (falls-cave.js), and Crescent Sands' finds and the
// cormorants out on the ground (island-gifts-ui.js), in the real page.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser; test.before(async () => browser = await chromium.launch()); test.after(async () => browser?.close());
async function fixture(run) {
  const p = await browser.newPage({ viewport: { width: 900, height: 600 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
  try { await p.addInitScript(() => requestAnimationFrame = () => 0); await p.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
    await p.evaluate(() => { resize(); paused = false; tod = 12; dayNum = 5; weather = 'clear'; rain = storm = 0; env(0); render(0); clearWanted(); clearInventory(); mode = 'walk'; room = null;
      window.lifts = s => { for (let k = 0; k < s * 20; k++) { T += .05; stepLift(.05); } }; window.walk = (x, y, n = 40) => { const was = room; for (let k = 0; k < n && room === was; k++) move(x, y); };
      window.cave = () => { [px, py, a] = [FERN_CRAG.gap, FERN_CRAG.y1 + .25, -Math.PI / 2]; walk(0, -.02); }; });
    await run(p); assert.deepEqual(errors, []); } finally { await p.close(); }
}
test('in through the water at the gap, not through the rock, and out again where you went in', () => fixture(async p => {
  const r = await p.evaluate(() => {
    [px, py, a] = [FERN_CRAG.x - .35, FERN_CRAG.y1 + .3, -Math.PI / 2]; walk(0, -.02); const rock = [mode, py > FERN_CRAG.y1];
    cave(); const inside = [mode, room?.kind]; render(0); saveGame(); walk(0, .1); render(0);
    return { rock, inside, out: [mode, near(px, py, FERN_CRAG.gap, FERN_CRAG.y1) < .4, free(px, py), Math.sin(a) > .9], reach: (() => { const g = ROOM_DEFS.fallscave.grid, seen = new Set(), q = [[3, 9]]; while (q.length) { const [x, y] = q.pop(), k = x + ',' + y; if (seen.has(k) || g[y]?.[x] !== '.') continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); } return seen.has('3,1'); })() };
  });
  assert.deepEqual(r, { rock: ['walk', true], inside: ['room', 'fallscave'], out: ['walk', true, true, true], reach: true });
}));
test('the water goes over the top of the rock: on it all the way across, and level with the stream it comes from', () => fixture(async p => {
  const r = await p.evaluate(() => { const crag = ISLAND_OBSTACLES.find(o => o.crag), top = crag.planes[4][3], from = terrainHeight(fernLip.x, FERN_CRAG.y0); return { on: Math.abs(fernLip.z0 - top), across: fernLip.hw - (FERN_CRAG.y1 - FERN_CRAG.y0) / 2, step: Math.abs(fernLip.z1 - from), foot: terrainHeight(fernLip.x, FERN_CRAG.y1) < top - .2 }; });
  assert.ok(r.on < .001 && r.across > 0 && r.step < .05 && r.foot, JSON.stringify(r));
}));
test('the lift goes down to the backrooms and back up, and it counts as going in; the seam from there comes out in the city', () => fixture(async p => {
  const r = await p.evaluate(() => {
    wrongReset(); cave(); [px, py, a] = [3.5, 2, -Math.PI / 2]; const say_ = [promptText()]; interact(); lifts(1); render(0); say_.push(promptText());
    walk(0, -.1); const car = room.kind; say_.push(promptText()); interact(); lifts(2); const ride = [room.car.st, promptText()]; render(0); lifts(12); render(0); const open = room.car.open, before = wrong.woke;
    walk(0, .1); const down = [room.kind, wrong.woke, before]; const deep = room; py = 3; render(0); py = 1.6; walk(0, -.1); const back = room.kind; interact(); lifts(14); walk(0, .1); const up = room.kind;
    // down again, and out by the seam
    py = 1.6; walk(0, -.1); interact(); lifts(14); walk(0, .1); const again = [room.kind, room !== deep]; leaveRoom();
    return { say_, car, ride, open, down, back, up, again, city: [mode, near(px, py, BACKROOMS_SEAM.x, BACKROOMS_SEAM.y) < .5, free(px, py)] };
  });
  assert.deepEqual(r, { say_: ['E: call the lift', 'E: get in', 'E: press the button'], car: 'lift', ride: ['moving', 'Going down'], open: 1, down: ['backrooms', true, false], back: 'lift', up: 'fallscave', again: ['backrooms', true], city: ['walk', true, true] });
}));
test('in by the seam, the lift\'s there to be called, and comes out on Fern; nobody else shares it', () => fixture(async p => {
  const r = await p.evaluate(() => {
    [px, py, a] = [BACKROOMS_SEAM.x - .2, BACKROOMS_SEAM.y, 0]; enterBackrooms(); const W = room.W, seen = new Set(), q = [[2, 71]];
    while (q.length) { const [x, y] = q.pop(), k = y * W + x; if (seen.has(k) || roomAt(x, y) !== '.') continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
    [px, py, a] = [FALLS_DOWN, 1.8, -Math.PI / 2]; const prompt = promptText(); interact(); lifts(1); walk(0, -.1); const extra = (extraFloor.due = true, extraRoll(room.car, 0)); interact(); lifts(14); walk(0, .1); const top = room.kind; walk(0, .2, 80);
    net.on = true; const key = netLiftKey(makeRoom('fallscave', {})) + netLiftKey(makeRoom('backrooms', { cell: [1, 1] })); net.on = false;
    return { reached: seen.has(W + FALLS_DOWN), prompt, extra, top, key };
  });
  assert.deepEqual(r, { reached: true, prompt: 'E: call the lift', extra: false, top: 'fallscave', key: '' });
}));
test('the beach: every find somewhere you can walk to and pick up; it\'s yours only, and it\'s kept', () => fixture(async p => {
  const r = await p.evaluate(() => {
    beach.day = 4; beach.rough = 1; stepIslandGifts(.1); const city = dropped.length; [px, py] = [716, 108]; stepIslandGifts(.1); const bad = beachSpots().filter(([x, y]) => !free(x, y) || seaAt(x, y) || onPier(x, y)).length, n = beach.here.length, laid = dropped.filter(d => d.gift).length;
    const d = dropped.find(d => d.gift); [px, py, a] = [d.x - .1, d.y, 0]; render(0); const prompt = promptText(); interact(); render(0);
    const left = [beach.here.length, dropped.filter(d => d.gift).length, inv.length, inv[0].gift]; saveGame(); const was = JSON.stringify(beach.here); giftsLoad(); loadGame(); [px, py] = [716, 108]; mode = 'walk'; stepIslandGifts(.1);
    const kept = JSON.stringify(beach.here) === was && dropped.filter(d => d.gift).length === n - 1; net.selfId = 'me'; return { bad, n, laid, prompt, left, kept, net: netMyDrops().length, city };
  });
  assert.equal(r.city, 0, 'nothing put out while you\'re in the city'); assert.deepEqual([r.bad, r.n, r.laid, r.left, r.kept, r.net], [0, 8, 8, [7, 7, 1, undefined], true, 0]); assert.match(r.prompt, /^E: pick up the /);
}));
test('left by the water, it goes out with the tide and comes in at Crescent Sands; left in the street it doesn\'t', () => fixture(async p => {
  const r = await p.evaluate(() => {
    stepIslandGifts(.1); const I = WILD_ISLANDS.find(o => o.id === 'fern'), z = (x, y) => outdoorGroundHeight(x, y); let x = I.x - I.rx - 4, y = 246; while (wildIslandEdge(x, y, I) < .3) x += .05;
    dropped.push({ id: 'telescope', uses: 0, x, y, at: '', z: z(x, y) }, { id: 'camera', uses: 0, x: 540, y: 250, at: '', z: 0 }); [px, py] = [600, 250]; dayNum = 6; stepIslandGifts(.1);
    return [dropped.some(d => d.id === 'telescope' && !d.gift), dropped.some(d => d.id === 'camera'), beach.here.some(e => e.why === 'lost' && e.it.id === 'telescope')];
  });
  assert.deepEqual(r, [false, true, true]);
}));
test('a cormorant takes the fish, and there\'s something by the sign next morning; a tenant, and they all go', () => fixture(async p => {
  const r = await p.evaluate(() => {
    stepIslandGifts(.1); const run = s => { for (let k = 0; k < s * 10; k++) { T += .1; stepIslandGifts(.1); if (k % 10 === 0) render(0); } };
    [px, py, a] = [698.4, 354.6, -.9]; const put = id => dropped.push({ id, uses: 0, kg: 4, x: 698, y: 353.3, at: '', z: outdoorGroundHeight(698, 353.3) });
    put('bream'); run(12); const taken = [dropped.some(d => d.id === 'bream'), roost.offered > 0]; dayNum = 6; stepIslandGifts(.1); const gifts = roost.gifts.length, g = dropped.find(d => d.gift && !d.gift.why); [px, py, a] = [g.x, g.y + .1, -Math.PI / 2]; interact(); const got = inv.length;
    put('tenant'); run(6); const leaving = [roostAway(), roostLeft() > 0]; run(16); const gone = [roostLeft() === Infinity, dropped.some(d => d.id === 'tenant')];
    [px, py] = [698, 353.9]; for (const d of dropped.splice(0)) roost.gifts.length = 0; islandBuildingUse(); const sign = msgText; saveGame(); giftsLoad(); loadGame(); const kept = roostAway(); dayNum = 13; stepIslandGifts(.1); return { taken, gifts: gifts > 0, got, leaving, gone, sign, kept, home: roostLeft() };
  });
  assert.deepEqual(r, { taken: [false, true], gifts: true, got: 1, leaving: [true, true], gone: [true, true], sign: 'Two weathered stacks. The ledges are empty.', kept: true, home: 0 });
}));
