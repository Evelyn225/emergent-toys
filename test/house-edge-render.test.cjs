'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({ SRC: {}, document: { createElement: () => ({ getContext: () => ({}) }) }, addEventListener() {} });
vm.runInContext(fs.readFileSync(path.join(__dirname, '../house-edge-den.js'), 'utf8'), context);
const { shelfStock, keepHeadSilhouette } = context;

test('decorative stock sits on the shelf lip in either room scale', () => {
  for (const [W, HH] of [[393, 852], [1280, 720]]) {
    Object.assign(context, { W, HH });
    const u = vm.runInContext('grid()', context), y = Math.round(HH * 0.7 / u);
    const calls = [], c = { drawImage: (...args) => calls.push(args.slice(1)) };
    shelfStock(c, 'stocka', 150, y);
    shelfStock(c, 'stockb', 300, y);
    assert.deepStrictEqual(calls.map(([sx, sy, sw, sh]) => [sx, sy, sw, sh]), [[346, 582, 150, 62], [195, 582, 65, 66], [260, 582, 85, 69]]);
    for (const [, , sw, sh, , dy, dw, dh] of calls) {
      assert.equal(dy + dh, y + 2, 'art touches and is occluded by the front lip');
      assert.equal(sw, dw);
      assert.equal(sh, dh);
    }
  }
});

test('head projection keeps diagonal attached details but removes detached whisker fragments', () => {
  const pixels = new Uint32Array(8 * 7), opaque = 0xffaabbcc;
  const attached = [19, 20, 21, 27, 28, 29, 35, 36, 37, 46, 55];
  const detached = [0, 1, 8, 23];
  for (const i of [...attached, ...detached]) pixels[i] = opaque;
  keepHeadSilhouette(pixels, 8, 7);
  for (const i of attached) assert.equal(pixels[i], opaque);
  for (const i of detached) assert.equal(pixels[i], 0);
});

test('every upgrade has a drawing that paints', () => {
  const read = (file, name) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').match(new RegExp(`^(?:const )?[^\\n]*\\b${name} = \\{[\\s\\S]*?\\n\\};`, 'm'))[0];
  const tree = fs.readFileSync(path.join(__dirname, '../house-edge-tree.js'), 'utf8');
  const helpers = tree.match(/^(?:function cut|const QUICKLY|const CLOVER).*$/gm).join('\n');
  const art = vm.runInNewContext(`${read('house-edge-draw.js', 'ICON')}\n${helpers}\n${read('house-edge-tree.js', 'PERK_ART')}\nPERK_ART`);
  const perks = fs.readFileSync(path.join(__dirname, '../house-edge.js'), 'utf8').match(/\bPERKS = \[[\s\S]*?\n\s*\]/)[0].match(/\bid: '\w+'/g).map(s => s.slice(5, -1));
  assert.ok(perks.length > 10);
  for (const id of perks) {
    let marks = 0;
    const c = new Proxy({}, { get: (o, k) => k in o ? o[k] : () => { if (/^(fill|stroke)/.test(k)) marks++; }, set: (o, k, v) => { o[k] = v; return true; } });
    assert.doesNotThrow(() => art[id](c), `${id} paints`);
    assert.ok(marks, `${id} leaves a mark`);
  }
});
