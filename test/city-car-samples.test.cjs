'use strict';
// The recorded engines (car-samples.js): which loops are heard at what revs, and how fast.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..'), ctx = vm.createContext({ clamp: (v, a, b) => Math.max(a, Math.min(b, v)) });
vm.runInContext(fs.readFileSync(path.join(root, 'city/car-samples.js'), 'utf8'), ctx);
const ev = s => JSON.parse(vm.runInContext(`JSON.stringify(${s})`, ctx)), near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

test('every engine in the game has a recording, and none of the bought files is in the repository', () => {
  const tracked = require('node:child_process').execFileSync('git', ['ls-files', 'audio/ascii-city/vehicles'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
  assert.deepEqual(tracked, ['audio/ascii-city/vehicles/README.txt']);
  for (const s of ['four', 'v6', 'v8', 'diesel', 'sport', 'unheard of']) assert.ok(ev(`!!CAR_PACKS[carPackOf({ kind: 'car' }, '${s}')[0]]`), s);
  assert.equal(ev(`carPackOf({ kind: 'fire' }, 'diesel')[0]`), 'truck'); assert.equal(ev(`carPackOf({ kind: 'car', type: 'van' }, 'diesel')[0]`), 'van');
});
test('the revs: the note climbs without a step, the loudness holds, and lifting off brings in the loop for that', () => {
  for (const p of ev('Object.keys(CAR_PACKS)')) {
    const P = ev(`CAR_PACKS.${p}`); let last = null;
    for (let x = 0; x <= 1; x += .01) {
      const m = ev(`carLoopMix(CAR_PACKS.${p}, ${x}, 1)`), rpm = P.idle + x * (P.red - P.idle), on = m.gains.map((g, k) => k ? g : g / 1.5);
      near(on.reduce((s, g) => s + g * g, 0), 1); assert.ok(m.gains.filter(g => g > 1e-9).length <= 2);
      [...P.at, P.off].forEach((r, k) => near(m.rates[k] * r, rpm, 1e-6));
      m.gains.forEach((g, k) => { if (g > .05) assert.ok(m.rates[k] > .38 && m.rates[k] < 2.7, `${p}: loop ${k} played at ${m.rates[k]}`); });
      if (last) m.gains.forEach((g, k) => assert.ok(Math.abs(g - last[k]) < .2, `${p}: loop ${k} jumps at ${x}`)); last = m.gains;
    }
    near(ev(`carLoopMix(CAR_PACKS.${p}, .6, 0)`).gains[5], 1); assert.ok(ev(`carLoopMix(CAR_PACKS.${p}, 0, 0)`).gains[0] > 1.4, 'idling it ticks over, foot up or not');
  }
});
test('the tyres: silent with grip, a squeal as they let go, a roar in a full slide', () => {
  assert.deepEqual(ev('tyreLoopMix(0)'), [0, 0]); const [a, b] = ev('tyreLoopMix(.3)'), [c, d] = ev('tyreLoopMix(1)');
  assert.ok(a > .05 && b < 1e-9); assert.ok(d > .15 && c < 1e-9);
});
