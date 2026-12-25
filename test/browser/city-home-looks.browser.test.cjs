'use strict';
// The homes you can buy (city/home-looks.js): everything in them can still be walked to, what you've put there comes
// before what's been added, the lamps light the walls, and a studio furnished before its kitchen moved loses nothing.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser; test.before(async () => browser = await chromium.launch()); test.after(async () => browser?.close());
async function open(run) {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
  try {
    await p.addInitScript(() => { requestAnimationFrame = () => 0; HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); });
    await p.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
    await p.evaluate(() => {
      paused = false; T = 26; tod = 12; weather = 'clear'; env(0);
      window.goHome = id => { mode = 'walk'; room = me = freecam = null; owned.homes.length = 0; money = 1e6; const r = buyProperty(id, ...(id === 'home_island' ? FERN_HOUSE.door : citySourcePoint(41, 73))); if (!r[0]) throw Error(r[1]); enterOwnHome(owned.homes[0]); env(0); render(0); return owned.homes[0]; };
      window.again = h => { leaveRoom(); enterOwnHome(h); env(0); render(0); };
    });
    await run(p); assert.deepEqual(errors, []);
  } finally { await p.close(); }
}
const HOMES = ['home_studio', 'home_loft', 'home_belle', 'home_island'];
test('everything in each home can be walked to from the door, and nothing stands in anything else', () => open(async p => {
  const r = await p.evaluate(HOMES => HOMES.map(id => {
    goHome(id); for (const d of room.bathroomDoors) bathroomDoorUse(d); for (let k = 0; k < 40; k++) stepBathroomDoors(.1); if (room.bathroomDoors[0].bathroomDoor.open < 1) { for (const d of room.bathroomDoors) bathroomDoorUse(d); for (let k = 0; k < 40; k++) stepBathroomDoors(.1); }
    const seen = new Set(), step = .2, q = [[Math.round(px / step), Math.round(py / step)]], bad = [];
    while (q.length) { const [x, y] = q.pop(), key = x + ',' + y; if (seen.has(key) || !roomOpen(x * step, y * step)) continue; seen.add(key); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
    const near_ = ([x, y], r) => [...seen].some(k => { const [a, b] = k.split(',').map(v => v * step); return Math.hypot(a - x, b - y) < r; });
    for (const [name, at] of Object.entries(room.def.spots)) if (!near_(at, 1.2)) bad.push(name);
    const wc = room.def.wc; if (!near_([(wc.x0 + wc.x1) / 2, (wc.y0 + wc.y1) / 2], .6)) bad.push('wc');
    const added = homeLookProps(room), solid = p => p.box && !p.walk, all = room.props.filter(p => solid(p) && !p.fig);
    for (const a of added.filter(solid)) {
      const clash = all.filter(o => !(Math.hypot(o.x - a.x, o.y - a.y) < .01) && !o.seat && o.box.z0 < a.box.z1 && o.box.z1 > a.box.z0 && furnishingOverlap(a.box, o.box, -.02)); if (clash.length) bad.push([a.x, a.y, clash.map(o => [o.x, o.y])]);
      if (!['x', 'y'].every(k => a.box[k] > 1 && a.box[k] < (k === 'x' ? room.W : room.H) - 1)) bad.push(['outside', a.x, a.y]);
    }
    return [id, added.length > 10, bad];
  }), HOMES);
  assert.deepEqual(r, HOMES.map(id => [id, true, []]));
}));
test('your own things come first: what would be in their way isn\'t there, and is back when they go', () => open(async p => {
  const r = await p.evaluate(() => {
    const h = goHome('home_loft'), F = homeFurnishings(h), palm = () => room.props.some(q => q.x === 18.4 && q.y === 9 && q.box), picture = () => room.props.some(q => q.hung && q.x === 5 && q.y === 21), board = () => room.props.filter(q => q.x === 9.6 && q.y === 8.27).length, out = [[palm(), picture(), board()]];
    F.parts.push({ key: 1, id: 'f_chair', x: 18.3, y: 9.1, a: 0, z: 0, on: true, track: 0, photo: 0 }, { key: 2, id: 'f_frame', x: 5.4, y: 20.965, a: Math.PI, z: 1.6, on: true, track: 0, photo: 0 }, { key: 3, id: 'f_table', x: 9.6, y: 8.6, a: 0, z: 0, on: true, track: 0, photo: 0 });
    again(h); out.push([palm(), picture(), board()], F.parts.length); F.parts.length = 0; refreshFurnishedRoom(); out.push([palm(), picture(), board()]); return out;
  });
  assert.deepEqual(r, [[true, true, 2], [false, false, 0], 3, [true, true, 2]]);
}));
test('a studio furnished before the kitchen moved: what is in the way goes to the closet, the rest stays, and only once', () => open(async p => {
  const r = await p.evaluate(() => {
    const h = goHome('home_studio'), F = homeFurnishings(h), part = (key, id, x, y) => ({ key, id, x, y, a: 0, z: 0, on: true, track: 0, photo: 0 }); closet.length = 0;
    F.parts.push(part(1, 'f_table', 12, 7.2), part(2, 'f_lamp', 12.5, 4.5), part(3, 'f_chair', 4, 9.5), part(4, 'f_rug', 11.4, 7)); again(h);
    const one = [homeFurnishings(h).parts.map(p => p.id), closet.map(p => p.id).sort(), /in your closet/.test(msgText)]; msgText = ''; again(h);
    return [one, homeFurnishings(h).parts.length, closet.length, /in your closet/.test(msgText)];
  });
  assert.deepEqual(r, [[['f_chair', 'f_rug'], ['f_lamp', 'f_table'], true], 2, 2, false]);
}));
test('lamps light the walls: brighter by one, dark with them all off, day and night', () => open(async p => {
  const r = await p.evaluate(HOMES => HOMES.map(id => {
    const h = goHome(id), [x, y] = room.def.lamps[0], mean = () => { T += .1; for (const l of room.def.lamps) homeGlow(...l, 1); return homeGlow(x + 1, y, 1); }, out = [];
    for (const hour of [12, 23]) { tod = hour; env(0); h.lights = {}; updateHomeLights(); const on = mean(); room.def.lamps.forEach((_, k) => h.lights['fixed' + k] = false); updateHomeLights(); render(0); out.push(on > mean() + .5); }
    return out;
  }), HOMES);
  assert.deepEqual(r, HOMES.map(() => [true, true]));
}));
