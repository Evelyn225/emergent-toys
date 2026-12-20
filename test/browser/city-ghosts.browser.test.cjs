'use strict';
// Ghost replays (city/ghosts.js, ghost-ui.js; DRIVING_PLAN.md tier 5) drawn in the built city: the ghost car on a
// sprint's grid and the ghost courier on foot, see-through (pale cyan, a mesh) and hiding nothing; the race HUD's gap
// line; kept in their own storage entry, not the save.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('ghosts: drawn pale cyan and see-through over the frame, hiding nothing; a car on the grid, a courier on foot; kept apart from the save', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 700 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; money = 1000; loadRaces(null); tod = 23; RACE.cops.chance = 0; RACE.cops.seenV = Infinity; // (no police turning up: the city-street-races node test has them)
      // what the ghost changed in a finished frame: the cells, and whether every one is cyan and kept the depth behind it
      const ghostCells = (on = true) => {
        settings.ghosts = false; render(0); settings.ghosts = on; // (the frame without it: render draws it too, after the people)
        const ch = CH.slice(), col = COL.slice(), bg = BG.slice(), zb = ZB.slice();
        drawGhosts(); settings.ghosts = true;
        let n = 0, cyan = 0, depth = 0, holes = 0;
        for (let i = 0; i < CH.length; i++) {
          if (ZB[i] !== zb[i]) depth++;
          if (CH[i] === ch[i] && COL[i] === col[i] && BG[i] === bg[i]) continue;
          n++; if (COL[i] >> 4 === CYAN) cyan++;
          if (((i % cols) + Math.floor(i / cols)) & 1) holes++;
        }
        return { n, cyan, depth, holes };
      };
      // a sprint: on the grid, a ghost car a car length ahead (where a best run's first sample would be, moved up to be seen)
      const s = raceSpots()[0];
      cars.length = 0;
      const c = spawnOwnedCar('car_sedan', s.x, s.y, s.hx, s.hy, true);
      me = c; c.player = true; mode = 'drive'; px = c.x; py = c.y; a = Math.atan2(s.hy, s.hx); c.travelA = a; c.v = 0;
      raceJoin();
      for (const v of race.rivals) v.car.x = v.car.ex = worldCoord(v.car.x + 40);
      const gx = worldCoord(me.x + s.hx * 1.2), gy = worldCoord(me.y + s.hy * 1.2), ga = Math.atan2(s.hy, s.hx);
      stepGhosts(); // (read from storage: nothing there)
      ghosts.sprint0 = ghosts[s.id] = { secs: 0.4, kind: 'car', sig: ghostSig(s.x, s.y), car: { type: 'sports', body: RED, look: { glow: MAG } }, pts: [gx, gy, 0, ga, 0, gx, gy, 0, ga, 0, gx, gy, 0, ga, 0], end: 0.2 };
      const car = ghostCells();
      const off = ghostCells(false);
      // in the race: the gap line on the HUD
      race.phase = 'go'; race.goT = T - 0.3; race.s = 2;
      const gapLine = ghostGapLine();
      raceEnd('left'); T += 7; stepRace(0);
      // a courier run: the ghost walking a little way ahead of you
      mode = 'walk'; me = null; cars.length = 0;
      const route = COURIER_ROUTES[0];
      courierJob = { id: route.id, took: 1 };
      const fx = Math.cos(a), fy = Math.sin(a), wx = worldCoord(px + fx * 0.5), wy = worldCoord(py + fy * 0.5), z = walkGround(wx, wy);
      ghosts['courier:' + route.id] = { secs: 4, kind: 'foot', sig: ghostSig(route.recipient.x, route.recipient.y), pts: Array.from({ length: 22 }, () => [wx, wy, z, a, 1]).flat(), end: 0.2 };
      const foot = ghostCells();
      // kept in their own entry
      ghostStore();
      const kept = JSON.parse(localStorage.getItem(GHOST_KEY));
      saveGame();
      const save = localStorage.getItem('ascii-city-save') || '';
      courierJob = null;
      return { car, off, gapLine, foot, keptIds: Object.keys(kept.ghosts).sort(), inSave: save.includes('"ghosts"') || save.includes('pts') };
    });
    assert.ok(r.car.n > 20, `the ghost car drawn: ${r.car.n} cells`);
    assert.equal(r.car.cyan, r.car.n, 'every cell it shows is cyan');
    assert.equal(r.car.holes, 0, 'every other cell shows what was behind it');
    assert.equal(r.car.depth, 0, 'it hides nothing drawn after it');
    assert.equal(r.off.n, 0, 'off in the pause menu: not drawn');
    assert.match(r.gapLine[0], /^GHOST [+-]\d+\.\d\d$/);
    assert.ok(r.foot.n > 8, `the ghost courier drawn: ${r.foot.n} cells`);
    assert.equal(r.foot.cyan, r.foot.n);
    assert.equal(r.foot.depth, 0);
    assert.ok(r.keptIds.includes('sprint0') && r.keptIds.some(k => k.startsWith('courier:')));
    assert.equal(r.inSave, false, 'not in the save');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
