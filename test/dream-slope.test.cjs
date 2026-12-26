'use strict';
// Dream Slope: the run has to thread the lattice, stay rideable for ever, and be deployed with everything it loads.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'dream-slope');
const load = f => import(pathToFileURL(path.join(DIR, f)).href);

test('the run never goes through a beam', async () => {
  const { height, centre, CELL, BEAM } = await load('path.js');
  for (let t = 0; t < 60000; t += 4) {
    const near = Math.abs(t - Math.round(t / CELL) * CELL); if (near > BEAM / 2 + 25) continue; // only under or over a crossing beam
    const y = height(centre(t), t), up = Math.ceil(y / CELL) * CELL - BEAM / 2 - y;
    assert.ok(up > 42, `at ${t} m the beam overhead is only ${up.toFixed(1)} m up, and the roofs over the run hang about 35 m`);
  }
});

test('the run is always downhill enough to ride, and never too steep', async () => {
  const { height, centre } = await load('path.js');
  for (let t = 60; t < 60000; t += 30) { const drop = height(centre(t), t) - height(centre(t + 60), t + 60); assert.ok(drop > 2 && drop < 32, `${drop.toFixed(1)} m over 60 m at ${t}`); }
});

test('every length of beam has a cheaper version for each step further away', async () => {
  const { segment } = await load('city.js');
  for (const w of [0, 1, 2]) for (const kind of ['h', 'v']) {
    const n = [0, 1, 2, 3, 4].map(l => { const g = segment(w, kind, 1, l); assert.ok(!g.attributes.position.array.some(Number.isNaN)); return g.index.count; });
    for (let i = 1; i < n.length; i++) assert.ok(n[i] < n[i - 1], `town ${w}${kind}: ${n}`);
  }
});

test('its files are deployed', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  assert.ok(vercel.builds.some(b => b.src === 'dream-slope/**'));
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.js'))) for (const [, dep] of fs.readFileSync(path.join(DIR, f), 'utf8').matchAll(/from\s*["']\.\/([\w.-]+)["']/g)) assert.ok(fs.existsSync(path.join(DIR, dep)), `${f} imports ${dep}`);
  const page = fs.readFileSync(path.join(ROOT, 'dream-slope.html'), 'utf8');
  for (const [, u] of page.matchAll(/(?:href|src)="(dream-slope\/[^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, u)), u);
});
