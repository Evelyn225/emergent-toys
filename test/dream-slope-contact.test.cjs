const test = require('node:test');
const assert = require('node:assert/strict');

test('both decks clear rails, including when the train is gone, without lifting a roof rider', async () => {
  const { support, clearBoard } = await import('../dream-slope/contact.js');
  const { Object3D } = await import('../dream-slope/three.module.min.js');
  const { Tramway } = await import('../dream-slope/tramway.js');
  const P = await import('../dream-slope/path.js');
  P.reseed(7);
  let t = 1200;
  while (!P.tram(t)) t += P.ZONE;
  const tram = new Tramway(), n = P.tram(t);
  t = n.near + 72;
  const line = tram.lay(n), q = tram.at(t, {}, line), x = q.x + .72, y = P.ground(x, t);
  const S = { tram, t, x, y }, off = { x: 0, y: -720, z: -2880 };
  for (tram.line of [line, null]) for (const bias of [0, .035]) {
    const board = new Object3D();
    board.position.set(x, y - off.y + bias, -t - off.z);
    board.rotation.x = Math.atan(q.g);
    clearBoard(board, off, support(S));
    assert.ok(board.position.y + off.y >= q.y + .72 * Math.sin(q.a) * q.g * Math.cos(q.a) - .001);
    assert.equal(S.y, y);
  }
  assert.equal(support({ ...S, roof: {} }), null);
  assert.equal(support({ ...S, x: q.x + 6 }), null);
  let at = P.ZONE + P.OVER;
  while (!P.crossing(at)) at += P.ZONE;
  assert.ok(support({ t: at, x: P.centre(at) })(0, at) > P.base(at));
});

test('slide support follows the water and bank, leaving jumps and lip grinds alone', async () => {
  const { support } = await import('../dream-slope/contact.js');
  const { WATER } = await import('../dream-slope/ways.js');
  const S = { way: { kind: 'park' }, q: { a: 0, x: 0, y: 0, t: 0, g: -.3 } };
  const h = support(S);
  assert.ok(h(0, 0) >= WATER);
  assert.ok(h(1, 0) > h(0, 0));
  assert.ok(Math.abs(h(0, 1) - h(0, 0) + .3) < 1e-6);
  assert.equal(support({ ...S, air: 1 }), null);
  assert.equal(support({ ...S, rim: 1 }), null);
  assert.equal(support({ ...S, way: { kind: 'fair' } })(0, 0), 0);
});

test('yarn stays inside each block and long strands terminate inside both walls', async () => {
  const { tangle, LEN, KINDS } = await import('../dream-slope/yarn.js');
  const { FRONT } = await import('../dream-slope/path.js');
  for (let k = 0; k < KINDS; k++) for (const lod of [0, 1]) {
    const g = tangle(k, lod), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) assert.ok(p.getZ(i) < 0 && p.getZ(i) > -LEN);
    // Each tube is a separate connected component of the merged mesh.
    const index = g.index.array;
    let end = -1, start = 0, spans = 0;
    for (let i = 0; i < index.length; i += 3) {
      if (index[i] > end && i) {
        if (p.getX(start) < -FRONT) {
          assert.ok(p.getX(end) > FRONT && p.getY(end) < 9.5 && p.getY(start) < 9.5);
          spans++;
        }
        start = index[i];
      }
      end = Math.max(end, index[i], index[i + 1], index[i + 2]);
    }
    assert.ok(spans > 50);
  }
});

test('the crossing stays visible under the rider in chase view', async () => {
  const { Barrier } = await import('../dream-slope/barrier.js');
  const { Scene } = await import('../dream-slope/three.module.min.js');
  const { U } = await import('../dream-slope/shaders.js');
  const barrier = new Barrier(new Scene(), null, null, new Scene());
  for (const m of [barrier.deck, barrier.rails]) {
    assert.notEqual(m.material.uniforms.uClear, U.uClear);
    assert.equal(m.material.uniforms.uClear.value, 0);
  }
});
