'use strict';
// Wrongness in the real page (city/wrong-ui.js): the figure, the stare, the backrooms waking it, the save and dev tools.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser, page; const errors = [];
test.before(async () => {
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { requestAnimationFrame = () => 0; HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
  await page.evaluate(() => {
    env(0); render(0);
    window.street = () => { devFree(); paused = false; mode = 'walk'; tod = 13; weather = 'clear'; clearWanted(); wrongReset(); wrongFigure = wrongStare = null; wrongStill = 0; const d = doors.find(d => d.dist === 'midtown'); px = worldCoord(d.x - Math.sign(d.nx) * 0.35); py = worldCoord(d.y - Math.sign(d.ny) * 0.35); a = d.nx ? Math.PI / 2 : 0; env(0); };
    window.tick = (secs, until = () => false) => { for (let t = 0; t < secs && !until(); t += 0.05) { T += 0.05; stepWrong(0.05); } };
  });
});
test.after(async () => browser?.close());
const run = (name, body, check) => test(name, async () => { check(await page.evaluate(body)); assert.deepEqual(errors, []); });

run('the figure stands behind you, watching, draws, and has gone after you have looked away three times', () => {
  street(); const out = {}; wrongForce = 'figure'; tick(20, () => wrongFigure); if (!wrongFigure) return null;
  const f = wrongFigure, d = near(px, py, f.x, f.y), home = a; out.behind = !wrongInView(f.x, f.y, d) && d > 0.75 && d < 1.4; out.unspent = wrongForce === 'figure';
  const face = () => { a = Math.atan2(rel(wrongFigure.y - py), rel(wrongFigure.x - px)); };
  face(); tick(0.5); render(0); const shown = BG.slice(); wrongFigure = null; render(0); wrongFigure = f; out.drawn = BG.some((v, i) => v !== shown[i]); out.spent = wrongForce === null; const to = Math.atan2(rel(py - f.y), rel(px - f.x)); out.watching = Math.abs(Math.atan2(f.facing[1], f.facing[0]) - to) < 0.01;
  out.looks = 1; while (wrongFigure && out.looks < 9) { a = home; tick(0.3); if (wrongFigure) { face(); tick(0.4); out.looks++; } } out.stays = (tick(5), wrongFigure === null); return out;
}, r => assert.deepEqual(r, { behind: true, unspent: true, spent: true, drawn: true, watching: true, looks: 3, stays: true }));
run('the figure is never put behind the corner of a building, where you could not see it', () => {
  street(); let spots = 0, hidden = 0;
  for (let k = 0; k < 600; k++) { const at = wrongFigureSpot(); if (!at) continue; spots++; const ex = rel(at[0] - px), ey = rel(at[1] - py); for (let s = 0; s < 1; s += 0.002) if (map[idx(Math.floor(px + ex * s), Math.floor(py + ey * s))] > 0.15) { hidden++; break; } }
  return [spots > 300, hidden];
}, r => assert.deepEqual(r, [true, 0]));
run('stand still and everyone near faces you; move and they carry on', () => {
  street(); people.slice(0, 5).forEach((p, k) => Object.assign(p, { x: worldCoord(px + (a ? 0 : 0.6 + k * 0.4)), y: worldCoord(py + (a ? 0.6 + k * 0.4 : 0)), hidden: false, dead: false, down: null, flee: null, help: null, follow: false, hooked: null, talk: 0, facing: [0, 1] }));
  wrongForce = 'stare'; tick(1); const early = !!wrongStare; tick(2); const p = people[0], on = !!wrongStare, d = near(px, py, p.x, p.y), faces = (p.facing[0] * rel(px - p.x) + p.facing[1] * rel(py - p.y)) / d, held = p.talk > 0; render(0);
  px += 0.02; tick(0.1); return [early, on, faces > 0.99, held, !!wrongStare, p.talk < 0.4];
}, r => assert.deepEqual(r, [false, true, true, true, false, true]));
run('the backrooms wake it, it is saved, and it comes back', () => {
  street(); const had = JSON.parse((saveGame(), localStorage.getItem(SAVE_KEY))); enterBackrooms(); const level = wrong.level; leaveRoom(); saveGame(); const d = JSON.parse(localStorage.getItem(SAVE_KEY)); wrongReset(); wrongLoad(d.wrong); return ['wrong' in had, level, d.wrong.level, wrong.level];
}, r => assert.deepEqual(r, [false, 10, 10, 10]));
run('a newspaper can carry the notice, and a shop can know your order', () => {
  street(); inv.push({ id: 'newspaper', uses: 9 }); held = inv.length - 1; wrongForce = 'paper'; useHeldItem(); const read = msgText, line = wrong.paper.line; money = 100; openShop('GROCERY', ['water']); wrongForce = 'order'; shopBuy('water'); const said = msgText; closeShop(); return [read === 'Headline: ' + line, WRONG_ORDER.includes(said)];
}, r => assert.deepEqual(r, [true, true]));
run('dev tools: wake it, set the level, make one happen, put it back to sleep', () => {
  street(); devTab = 'other'; openDev(); const press = t => [...devEl.querySelectorAll('button')].find(b => b.textContent === t).click(), out = [];
  press('Wake it'); out.push(wrong.woke, wrong.level); const s = devEl.querySelector('[data-set=wrong]'); s.value = 72; s.dispatchEvent(new Event('input', { bubbles: true })); out.push(wrong.level);
  press('Back to dormant'); out.push(wrong.woke); press(WRONG_NAMES.talk); out.push(devOpen(), wrongForce, WRONG_TALK.includes(talkLine(people[0]))); return out;
}, r => assert.deepEqual(r, [true, 10, 72, false, false, 'talk', true]));
