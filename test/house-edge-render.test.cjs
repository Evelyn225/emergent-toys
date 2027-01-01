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
