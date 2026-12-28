'use strict';
// Which pull requests may skip ASCII City's browser tests (test/helpers/browser-scope.cjs).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { affectsCity, rest } = require('./helpers/browser-scope.cjs');

const ROOT = path.join(__dirname, '..');

test('other toys can skip them', () => {
  assert.equal(affectsCity(['tree-swing.html', 'images/previews/tree-swing.jpg']), false);
  assert.equal(affectsCity(['fireworks.html', 'server.cjs', 'api/radar.js', 'test/syntax-check.test.cjs']), false);
});

test('ASCII City, anything shared and anything unknown cannot, whatever else changed', () => {
  for (const f of ['ascii-city.html', 'ascii-city.bundle.js', 'city/traffic.js', 'audio/ascii-city/rain.mp3', 'index.html', 'sleep-os.html', 'os/wm.js', 'package.json', 'package-lock.json',
    'vendor/trystero.js', 'test/helpers/load-city.cjs', 'test/helpers/browser-scope.cjs', 'test/browser/paint.browser.test.cjs', '.github/workflows/test.yml', 'something-new.js', 'city/notes.md'])
    assert.equal(affectsCity(['tree-swing.html', f]), true, f);
  assert.equal(affectsCity([]), true, 'nothing to go by');
});

test('no page they skip for is one that ASCII City uses', () => {
  const dir = path.join(ROOT, 'test/browser'), pages = fs.readdirSync(ROOT).filter(f => f.endsWith('.html') && !affectsCity([f]));
  assert.ok(pages.includes('tree-swing.html'));
  const others = new Set(rest().map(f => path.basename(f)));
  const sources = [...fs.readdirSync(dir).filter(f => f.endsWith('.test.cjs') && !others.has(f)).map(f => path.join(dir, f)), path.join(ROOT, 'ascii-city.html')];
  for (const file of sources) {
    const source = fs.readFileSync(file, 'utf8');
    for (const page of pages) assert.ok(!new RegExp(`(^|[^\\w-])${page.replace('.', '\\.')}`).test(source), `${path.basename(file)} uses ${page}`);
  }
});

test('the rest of the suite is found, and none of ASCII City\'s', () => {
  const files = rest();
  assert.ok(files.includes('test/browser/paint.browser.test.cjs') && files.includes('test/browser/window-management.browser.test.cjs'));
  assert.ok(!files.some(f => /city/.test(f)), files.join());
});
