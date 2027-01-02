// Outfits, boards and charms for Dream Slope: whatever you put on, it holds together, and what you always had on is still there.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), { pathToFileURL } = require('url');
const DIR = path.join(__dirname, '..', 'dream-slope'), load = f => import(pathToFileURL(path.join(DIR, f)).href);

test('everything you can put on is made of numbers, hangs on bones that exist, and is no heavier than it has to be', async () => {
  const { riderGeometry } = await load('rider.js'), { OUTFITS, BOARDS, CHARMS } = await load('wardrobe.js'), MOST = 238e3; // triangles
  assert.equal(OUTFITS[0].name, 'classic'); assert.equal(BOARDS[0].draw, undefined); assert.equal(CHARMS[0].what, undefined);
  for (const [n, o] of OUTFITS.entries()) {
    const c = CHARMS[1 + n % (CHARMS.length - 1)], g = riderGeometry(o, { board: BOARDS[1], charm: c }), A = g.attributes, count = A.position.count, what = `${o.name} with ${c.name}`;
    for (const k of ['position', 'normal', 'color', 'uv', 'skin']) { assert.equal(A[k].count, count, `${what}: ${k}`); assert.ok(A[k].array.every(Number.isFinite), `${what}: ${k} has holes in it`); }
    for (let i = 0; i < count; i++) assert.ok(A.skin.getX(i) >= 0 && A.skin.getY(i) < 26 && A.skin.getZ(i) >= 0 && A.skin.getZ(i) <= 1, what); assert.ok(g.index.array.every(i => i < count), what);
    assert.ok(g.index.count / 3 < MOST, /* sewn clothes have fur and separate locks of hair, and that is what they may cost */ `${what} has ${g.index.count / 3} triangles`);
  }
});

test('until you choose you have on the classic, and only what you have on is sewn', async () => {
  const { riderGeometry } = await load('rider.js'), { OUTFITS, BOARDS, CHARMS } = await load('wardrobe.js'), { Dress } = await load('dress.js'), THREE = await load('three.module.min.js'), a = riderGeometry(OUTFITS[0], { board: BOARDS[0], charm: CHARMS[0] }).attributes, had = OUTFITS.map(o => o.cloth);
  const put = [], uniforms = { uMap: {}, uWear: {} }; OUTFITS.forEach(o => { o.cloth = o.name; }); // the pictures need a page to be painted on
  const wardrobe = () => new Dress({ wear: o => put.push(o.outfit.name), material: { uniforms } }, { wear: (o, b) => put.push(o.name, b.name) }, { mat: null, root: new THREE.Group(), hand: { wear: m => put.push(m === OUTFITS[0].mitt) } });
  try {
    const d = wardrobe(); assert.deepEqual(put, []); d.wear({}); assert.deepEqual(d.names, { outfit: 'classic', board: 'classic', charm: 'none' }); assert.deepEqual(put, ['classic', 'classic', 'classic', true], 'seen from behind, through your own eyes, and the glove'); assert.ok(d.arm.geometry.index.count > 0, 'and its sleeve');
    d.wear({}); assert.equal(put.length, 4, 'nothing new, nothing to do'); d.wear({ charm: 'star' }); assert.deepEqual(d.names, { outfit: 'classic', board: 'classic', charm: 'star' }, 'what is not said stays on'); put.length = 0; wardrobe().wear({ outfit: 'silver' }); assert.ok(!put.includes(true), 'somebody who chose does not wait for the classic');
  } finally { OUTFITS.forEach((o, i) => { o.cloth = had[i]; }); }
  assert.ok(a.uv.array.every((v, i) => i & 1 || v < .001 || v > 1.5), 'its board has no picture to look for');
});

test('what you have had on is kept, and what the tailor sends over is what would have been made here', async () => {
  const { Closet, CUT, pack } = await load('closet.js'), { OUTFITS, BOARDS, CHARMS } = await load('wardrobe.js'), had = OUTFITS.map(o => o.cloth), was = globalThis.Worker, sent = []; let home = 0;
  OUTFITS.forEach(o => { o.cloth = o.name; }); // the pictures need a page to be painted on
  globalThis.Worker = class { postMessage({ part, names }) { if (!names) return; const w = [OUTFITS, BOARDS, CHARMS].map((l, i) => l.findIndex(q => q.name === names[i])); sent.push([part, ...w].join()); setTimeout(() => home || this.onmessage({ data: { shape: pack(CUT[part](...w)) } })); } terminate() { home++; } };
  try {
    const c = new Closet(), put = []; c.send = k => put.push(k); c.want([[1, 1, 2], [2, 2, 1]]); await c.fetch([2, 2, 1]); assert.deepEqual(sent.slice(0, 4), ['rider,1,1,2', 'rider,2,2,1', 'legs,2,2,1', 'arm,2,2,1'], 'what somebody is waiting for goes first'); assert.deepEqual(put, ['rider', 'rider', 'legs', 'arm']);
    const m = c.get([2, 2, 1]), here = CUT.rider(2, 2, 1); for (const k in here.attributes) assert.deepEqual(m.rider.attributes[k].array, here.attributes[k].array, k); assert.deepEqual([...m.rider.index.array], [...here.index.array]); assert.equal(c.get([2, 2, 1]).rider, m.rider, 'kept');
    c.rest(); assert.equal(home, 1, 'nobody sews while you ride'); let gone = 0; const old = m.rider; old.addEventListener('dispose', () => gone++); assert.notEqual(c.get([2, 0, 0]).rider, old, 'another board on the same outfit'); assert.equal(gone, 0, 'not while you may still have it on'); c.sweep(); assert.equal(gone, 1);
    assert.equal(c.get([0, 0, 0]).rider, CUT.rider(0, 0, 0), 'the one the rider ahead shares'); c.get([0, 0, 1]); c.sweep(); let lost = 0; CUT.rider(0, 0, 0).addEventListener('dispose', () => lost++); c.get([0, 0, 0]); c.sweep(); assert.equal(lost, 0, 'is never thrown away');
  } finally { globalThis.Worker = was; OUTFITS.forEach((o, i) => { o.cloth = had[i]; }); }
});

test('whoever rides ahead has the same clothes on, dyed, and they are only cut once', async () => {
  const { riderGeometry, Rider, OUTFITS } = await load('rider.js'), { BOARDS, CHARMS, OUTFITS: ALL } = await load('wardrobe.js'), other = new Rider(OUTFITS.ahead), self = new Rider(OUTFITS.you), a = other.mesh.geometry.attributes, b = self.mesh.geometry.attributes;
  for (const k of ['position', 'normal', 'uv', 'skin']) assert.equal(a[k], b[k], k); assert.equal(other.mesh.geometry.index, self.mesh.geometry.index); assert.notEqual(a.color, b.color);
  let same = 0, n = a.color.count; for (let i = 0; i < n; i++) { let d = 0; for (let j = 0; j < 4; j++) { const v = a.color.array[i * 4 + j]; assert.ok(Number.isFinite(v)); d += Math.abs(v - b.color.array[i * 4 + j]); } if (d < 1e-6) same++; } assert.ok(same < n * .9 && same > n * .2, `${(same / n * 100).toFixed()}% of it is the same colour`); // the rest of the colour is in the picture on the cloth
  let gone = 0; self.mesh.geometry.addEventListener('dispose', () => gone++); self.wear({ outfit: ALL[1], board: BOARDS[1], charm: CHARMS[1] }); assert.equal(gone, 0, 'you change, and they keep theirs on'); self.wear({ outfit: ALL[0], board: BOARDS[0], charm: CHARMS[0] }); assert.equal(self.mesh.geometry, riderGeometry(OUTFITS.you));
});

test('a charm swings on its string and never flies off it', async () => {
  const { Rider } = await load('rider.js'), { OUTFITS, BOARDS, CHARMS, Swing } = await load('wardrobe.js'), THREE = await load('three.module.min.js'), r = new Rider(OUTFITS[1]), p = new THREE.Vector3(), q = new THREE.Vector3(); r.wear({ board: BOARDS[2], charm: CHARMS[2] });
  let moved = 0; for (const fps of [30, 60, 144]) for (let n = 0; n < fps * 4; n++) { const t = n / fps; r.pose(1 / fps, { crouch: .4 + .3 * Math.sin(t * 5), lean: Math.sin(t * 3), speed: 30, air: t % 2 > 1.5, turn: t % 2 > 1.5 ? 8 : 0, way: t > 3 ? Math.PI : 0 });
    for (const [i, s] of r.swing.entries()) { p.setFromMatrixPosition(r.bones[19 + i]); assert.ok(Math.abs(p.distanceTo(s.p) - s.l) < .002, 'the string stretched'); assert.ok(r.bones[19 + i].elements.every(Number.isFinite)); assert.ok(p.length() < 2.4, 'it is somewhere on you'); if (!i) { moved += q.distanceTo(s.p); q.copy(s.p); } } }
  assert.ok(moved > 2, 'and it does swing'); const s = new Swing(.1), at = new THREE.Vector3(), down = new THREE.Vector3(0, -9.8, 0); s.p.set(.1, 0, 0); s.from.copy(at); for (let n = 0; n < 600; n++) s.step(1 / 60, at, down); assert.ok(s.p.y < -.099, 'left alone it hangs straight down');
});

test('the hair hangs from the head, and the scarf from the neck', async () => {
  const { Rider } = await load('rider.js'), { OUTFITS } = await load('wardrobe.js'), THREE = await load('three.module.min.js');
  for (const o of OUTFITS) { const r = new Rider(o); for (let n = 0; n < 120; n++) { r.pose(1 / 60, { crouch: .4, lean: Math.sin(n / 9), speed: 22 }); const root = r.tail[0].p, head = new THREE.Vector3(0, .2, 0).applyMatrix4(r.bones[2]); assert.ok(root.distanceTo(head) < .30, `${o.name}: ${root.distanceTo(head).toFixed(2)} m off`); for (let i = 1; i < r.tail.length; i++) assert.ok(Math.abs(r.tail[i].p.distanceTo(r.tail[i - 1].p) - .175) < .002, o.name); } }
});

test('two bunches of hair stay on their own sides of the head', async () => {
  const { Rider } = await load('rider.js'), { OUTFITS } = await load('wardrobe.js'), THREE = await load('three.module.min.js'), r = new Rider(OUTFITS.find(o => o.tail?.two && !o.tail.cloth)) /* the two ends of a scarf may cross */, side = new THREE.Vector3(), l = new THREE.Vector3(), q = new THREE.Vector3();
  for (const way of [0, 1.3, Math.PI]) for (let n = 0; n < 150; n++) { r.pose(1 / 60, { crouch: .4, lean: Math.sin(n / 11), speed: 8 + n / 6, way, air: n % 60 > 40 }); if (n < 60) continue; /* time to turn round */ side.set(0, 0, 1).transformDirection(r.bones[2]);
    for (let i = 0; i < 5; i++) { l.set(0, -.175 * i, -.1).applyMatrix4(r.bones[14 + i]); q.set(0, -.175 * i, .1).applyMatrix4(r.bones[14 + i]).sub(l); assert.ok(q.dot(side) > .01, `crossed over at ${way}, link ${i}: ${q.dot(side).toFixed(3)}`); } }
});

test('rider balances on the rail, absorbs a landing and returns to neutral at different frame rates', async () => {
  const { Rider, OUTFITS } = await load('rider.js');
  for (const fps of [30, 120]) {
    const r = new Rider(OUTFITS.you);
    const run = (seconds, options) => {
      for (let i = 0; i < Math.round(fps * seconds); i++) {
        r.pose(1 / fps, { crouch: .2, lean: 0, speed: 20, ...options });
        for (const bone of r.bones) assert.ok(bone.elements.every(Number.isFinite));
      }
    };
    run(.5, { air: 1, grind: 1, way: 0 });
    assert.ok(r.s.rail > .95 && r.s.flight === 0);
    run(.5, { air: 1, flipRate: 5 });
    assert.ok(r.s.flip > .6 && r.s.rail < .01);
    run(.07, { hit: .65 });
    assert.ok(r.s.land > .3);
    run(1, {});
    assert.ok(r.s.land < .01 && r.s.flip < .01);
  }
});

test('one number that goes wrong never leaves you invisible', async () => {
  const { Rider } = await load('rider.js'), { OUTFITS, CHARMS } = await load('wardrobe.js'), { damp } = await load('util.js'), o = { crouch: .4, lean: .3, speed: 24, way: .2 };
  for (const outfit of OUTFITS) { const r = new Rider(outfit), good = why => assert.ok(r.bones.every(b => b.elements.every(Number.isFinite)), `${outfit.name}: ${why}`); r.charm = CHARMS[1]; for (let i = 0; i < 30; i++) r.pose(1 / 60, o); good('to begin with');
    const wrong = { 'the hips': () => { r.s.crouch = NaN; }, 'a turn': () => { r.s.yaw = Infinity; }, 'a landing': () => { r.s.impact = NaN; }, 'a grab': () => { r.bow = r.square = NaN; }, 'the clock': () => { r.t = NaN; }, 'a hand': () => { r.h[1].p.y = NaN; }, 'how fast it was going': () => { r.h[0].v.z = NaN; }, 'the scarf or the hair': () => { r.tail[3].p.x = NaN; }, 'the end of it': () => { r.tail[5].v.y = NaN; }, 'a charm': () => { r.swing[1].p.z = NaN; } };
    for (const k in wrong) { wrong[k](); r.pose(1 / 60, o); good(k); }
    for (const k of Object.keys(o)) { r.pose(1 / 60, { ...o, [k]: NaN }); r.pose(1 / 60, o); good(`${k}, a moment after it was not a number`); } }
  assert.equal(damp(NaN, 2, 9, .1), 2, 'starts again from where it should be'); assert.equal(damp(1, NaN, 9, .1), 1, 'and takes no notice of nonsense'); assert.ok(Math.abs(damp(1, 2, 9, .1) - (2 - Math.exp(-.9))) < 1e-12);
});

test('through your own eyes the glove has a sleeve behind it, whatever you have on and whatever you hold', async () => {
  const { sleeve, hang } = await load('sleeve.js'), { OUTFITS } = await load('wardrobe.js'), { ITEMS } = await load('items.js'), THREE = await load('three.module.min.js');
  for (const o of OUTFITS) { const g = sleeve(o), A = g.attributes; for (const k of ['position', 'normal', 'color', 'uv']) assert.ok(A[k].array.every(Number.isFinite), `${o.name}: ${k}`); g.computeBoundingBox(); assert.ok(g.boundingBox.min.y < -.45 && g.boundingBox.max.y < .05, `${o.name}: it runs back from the wrist`); }
  const m = new THREE.Matrix4(), from = new THREE.Vector3(), end = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const it of ITEMS) { const [p, r] = it.idle; q.setFromEuler(new THREE.Euler(...r, 'XYZ')); const hand = { position: new THREE.Vector3(...p), quaternion: q }; hang(m, hand); from.setFromMatrixPosition(m); end.set(0, -.5, 0).applyMatrix4(m);
    assert.ok(Math.abs(from.distanceTo(hand.position) - .086) < 1e-6, `${it.name}: it starts at the wrist`); assert.ok(end.z > from.z + .1 && end.y < from.y - .1, `${it.name}: and goes down and back to you`); }
});
