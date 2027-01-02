const test = require('node:test');
const assert = require('node:assert/strict');

test('what stands about in the yarn street is at the sides, on the snow, and none of it in the run\'s way', async () => {
  const P = await import('../dream-slope/path.js'), { wares, WOOL } = await import('../dream-slope/woolwork.js');
  for (let seed = 0; seed < 6; seed++) {
    P.reseed(seed); let n; for (let t = 2100; (n = P.streetAt(t))?.kind !== 'yarn';) t += P.ZONE;
    const l = wares(n, seed, P.centre, P.height); assert.ok(l.length > 100);
    for (const o of l) {
      const { shape: [hx, hz, r] } = WOOL[o.kind], across = Math.abs(o.x - P.centre(o.t)), wide = (r + Math.hypot(hx, hz)) * o.s;
      assert.ok(across - wide > 5.2, `${o.kind} reaches in to ${(across - wide).toFixed(2)}`); assert.ok(o.t > n.from && o.t < n.to); assert.ok(Math.abs(o.y - P.height(o.x, o.t)) < .1);
    }
  }
});

test('ridden into, a thing goes off ahead and comes to rest on the ground, and a basket spills', async () => {
  const THREE = await import('../dream-slope/three.module.min.js'), { Loose } = await import('../dream-slope/loose.js'), { WOOL } = await import('../dream-slope/woolwork.js');
  const loose = new Loose(new THREE.Scene(), new THREE.MeshBasicMaterial(), WOOL), S = { x: 0, y: 0, t: 0, dir: 0 }, off = new THREE.Vector3();
  loose.set({ key: 1, list: [{ kind: 'basket', x: .2, y: 0, t: 2 }, { kind: 'ball1', x: 9, y: 0, t: 3, s: .5 }], floor: () => 0 }); loose.update(1 / 60, S, off);
  assert.equal(loose.hits.length, 2); const o = loose.hits[0]; loose.knock(o, S, 20); loose.update(1 / 60, S, off);
  assert.ok(!loose.hits.includes(o)); assert.ok(loose.list.length > 5);
  for (let i = 0; i < 240; i++) { loose.update(1 / 60, S, off); for (const q of loose.list) if (q.v) assert.ok(Number.isFinite(q.c[0]) && q.c[1] > -.05 && q.c[1] < 12); }
  assert.ok(o.t > 8, 'it went ahead of you'); assert.ok(loose.list.every(q => !q.v || q.c[1] < 1.5), 'and is down again');
  for (let i = 0; i < 2400; i++) loose.update(1 / 60, S, off); assert.equal(loose.list.length, 1, 'and it is all gone in the end but what was never touched');
  loose.set(null); loose.update(1 / 60, S, off); assert.equal(loose.group.visible, false);
});
