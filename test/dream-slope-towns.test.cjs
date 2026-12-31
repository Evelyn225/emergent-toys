const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { gzipSync } = require('node:zlib');

test('the town cache has both mipmapped stacks and a complete set of distinct faces', async t => {
  const { loadTowns } = await import('../dream-slope/bake.js');
  const { VARIANTS } = await import('../dream-slope/city.js');
  const bytes = fs.readFileSync(require.resolve('../dream-slope/towns.bin'));
  t.mock.method(global, 'fetch', async () => new Response(bytes));
  const stacks = await loadTowns();
  assert.equal(stacks.length, 2);
  for (const texture of stacks) {
    const { data, width, height, depth } = texture.image;
    assert.equal(depth, 24 * VARIANTS);
    assert.equal(data.length, width * height * depth * 4);
    assert.ok(texture.generateMipmaps);
    const size = width * height * 4;
    for (let i = 0; i < depth; i++) {
      const layer = data.subarray(i * size, (i + 1) * size);
      assert.ok(layer.some(v => v !== layer[0]));
      if (i) assert.notDeepEqual(layer, data.subarray((i - 1) * size, i * size));
    }
  }
});

test('bad or missing town downloads leave the procedural bake available', async t => {
  const { loadTowns } = await import('../dream-slope/bake.js');
  const fetch = t.mock.method(global, 'fetch', async () => { throw Error('offline'); });
  assert.equal(await loadTowns(), null);
  for (const bytes of [Buffer.from('truncated'), gzipSync('wrong length')]) {
    fetch.mock.mockImplementation(async () => new Response(bytes));
    assert.equal(await loadTowns(), null);
  }
});

test('warm-up restores shared draw ranges even when a render fails', async () => {
  const { Ready } = await import('../dream-slope/ready.js');
  const ready = new Ready({}), geometry = { drawRange: { start: 6, count: Infinity } };
  const tiny = { drawRange: { start: 0, count: 1 } };
  assert.throws(() => ready.prime([{ geometry }, { geometry }, { geometry: tiny }], () => {
    assert.deepEqual(geometry.drawRange, { start: 6, count: 3 });
    assert.equal(tiny.drawRange.count, 1);
    throw Error('lost context');
  }), /lost context/);
  assert.deepEqual(geometry.drawRange, { start: 6, count: Infinity });
});
