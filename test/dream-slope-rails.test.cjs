// Dream Slope: rails and boxes have no gaps in them, and coming at a rail from the side you lie back and go under it.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), { pathToFileURL } = require('url');
const load = f => import(pathToFileURL(path.join(__dirname, '..', 'dream-slope', f)).href), idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
const plain = (P, n, from = 300) => { const l = []; for (let t = from; l.length < n; t += 5) { const r = P.rail(t); if (r && !r.tube && !r.wide && !r.box && !r.step) { l.push(r); t = r.to + 5; } } return l; };

test('every length of a rail or a box starts where the last one stopped, and none of it is missing', async () => {
  const P = await load('path.js'), { Terrain } = await load('terrain.js'); await load('ways.js'); const seen = { rail: 0, box: 0, both: 0 };
  for (const seed of [1, 3]) { P.reseed(seed); const T = { extra: null }, l = []; for (let k = 0; k < 190; k++) for (const o of Terrain.prototype.settle.call(T, k)) if (/^(rail|box)$/.test(o.kind)) l.push(o);
    const from = 48 * 2, to = 48 * 188, done = new Set(); for (let t = from; t < to; t += 4) { const all = P.rails(t); if (all.length > 1) seen.both++;
      for (const q of all) { const kind = q.box ? 'box' : 'rail', id = kind + q.from; if (q.tube || q.from < from || q.to > to || done.has(id)) continue; done.add(id); const n = P.nave(q.from + 1); if (n?.alley) continue; // that one is drawn with the alley
        const own = l.filter(o => o.kind === kind && o.t > q.from && o.t < q.to && Math.abs(o.x - P.centre(o.t) - q.off) < .5).sort((a, b) => a.t - b.t); assert.ok(own.length, `${seed}: the ${kind} at ${q.from} isn't there`); seen[kind]++;
        let at = [P.centre(q.from) + q.off, P.railTop(q.from, q), q.from]; for (const o of own) { const near = [o.x - o.to[0] / 2, o.y - o.to[1] / 2, o.t - o.to[2] / 2]; assert.ok(Math.hypot(...near.map((v, i) => v - at[i])) < .002, `${seed}: a gap in the ${kind} at ${o.t}`); at = near.map((v, i) => v + o.to[i]); assert.ok(Math.abs(o.y - P.railTop(o.t, q)) < .02 && Math.abs(o.x - P.centre(o.t) - q.off) < .025, 'it is where you ride'); }
        assert.ok(Math.abs(at[2] - q.to) < .01, `${seed}: the ${kind} at ${q.from} stops short`); } } }
  assert.ok(seen.rail > 8 && seen.box > 1 && seen.both > 0, JSON.stringify(seen));
});

test('a box with a rail further in beside it can be ridden, and so can the rail', async () => {
  const P = await load('path.js'); await load('ways.js'); const { Ride } = await load('ride.js'); let two; for (let seed = 1; seed < 9 && !two; seed++) { P.reseed(seed); for (let t = 300; t < 9000 && !two; t += 6) if (P.rails(t).length > 1) two = [t, P.rails(t)]; }
  for (const r of two[1]) { const S = new Ride(two[0]); S.x = P.centre(S.t) + r.off; S.y = P.railTop(S.t, r) + .1; S.v = 18; S.air = 1; S.vy = (P.railTop(S.t + 1, r) - P.railTop(S.t, r)) * 18 - 5; for (let i = 0; i < 6; i++) S.step(1 / 90, { ...idle }); assert.ok(S.grind, r.box ? 'the box' : 'the rail'); assert.ok(Math.abs(S.y - P.railTop(S.t, r)) < .02); }
});

const cross = (P, Ride, r, at, angle, v, hands = {}) => { const t = r.from + at, h = P.heading(t), S = new Ride(t), dir = h + angle, back = v * 1.1; S.t = t - Math.cos(dir) * back; S.x = P.centre(t) + r.off - Math.sin(dir) * back; S.y = P.height(S.x, S.t); S.th = S.dir = dir; S.v = v; S.safe = 0; S.hold = () => { S.step(1 / 60, { ...idle, ...hands }); S.v = v; S.th = S.dir = dir; }; return S; };

test('from the side you are down in time, under the bar, head, hair and hands, and up again straight after', async () => {
  const P = await load('path.js'); await load('ways.js'); const { Ride } = await load('ride.js'), { Rider, stance, lie } = await load('rider.js'), { OUTFITS } = await load('wardrobe.js'), { BAR } = await load('stoop.js'), THREE = await load('three.module.min.js'), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(); P.reseed(1);
  const rails = plain(P, 4); let n = 0; for (const [i, o] of OUTFITS.entries()) for (const [v, angle] of [[9, .5], [20, -.45], [32, .8]]) { const r = rails[(i + n++) % rails.length], S = cross(P, Ride, r, 26, angle, v), R = new Rider(o), g = R.mesh.geometry.attributes, name = `${o.name} at ${v}`; let worst = 9, most = 0, tilt, after = 0, over = 0;
    for (let f = 0; f < 130; f++) { S.hold(); const to = lie(S.x, S.t, S.dir); tilt = tilt === undefined ? to : tilt + (to - tilt) * .24; R.pose(1 / 60, { crouch: S.crouch, lean: S.lean, air: S.air ? 1 : 0, speed: v, stoop: S.stoop }); const l = S.x - P.centre(S.t) - r.off; if (l * angle > 0 && Math.abs(l) > 1.4) { if (!over) over = f; after = Math.max(after, f - over > 24 ? S.stoop : 0); continue; } if (Math.abs(l) > 1.2) continue; most = Math.max(most, S.stoop);
      stance(q, { dir: S.dir, tilt, edge: -S.lean * .62 }); for (let j = 0; j < g.position.count; j += 61) { a.fromBufferAttribute(g.position, j); b.copy(a).applyMatrix4(R.bones[g.skin.getX(j)]).lerp(a.applyMatrix4(R.bones[g.skin.getY(j)]), g.skin.getZ(j)).applyQuaternion(q); const T = S.t - b.z, dx = (b.x + S.x - P.centre(T) - r.off) * Math.cos(P.heading(T)), dy = b.y + S.y - P.railTop(T, r) + BAR / 2; worst = Math.min(worst, Math.hypot(dx, dy) - .075); } }
    assert.ok(!S.grind && most > .4, `${name}: down ${most.toFixed(2)}`); assert.ok(worst > -.08, `${name}: ${(-worst * 100).toFixed()} cm into the bar`); assert.ok(over && after < .12, `${name}: still down ${after.toFixed(2)}`); }
});

test('only under rails, only on the snow, and it never changes where you go', async () => {
  const P = await load('path.js'); await load('ways.js'); const { Ride } = await load('ride.js'); P.reseed(1); const [r, r2] = plain(P, 2); let box; for (let t = 300; !box; t += 5) if (P.rail(t)?.box) box = P.rail(t);
  const most = (S, n = 130) => { let m = 0; for (let i = 0; i < n; i++) { S.hold(); if (!S.grind) m = Math.max(m, S.stoop); } return m; };
  assert.equal(most(cross(P, Ride, box, 14, .5, 16)), 0, 'a box is solid');
  { const S = cross(P, Ride, r, 40, 0, 20); let m = 0; for (let i = 0; i < 60; i++) { S.x = P.centre(S.t) + r.off + 1.2; S.y = P.height(S.x, S.t); S.th = S.dir = P.heading(S.t); S.step(1 / 60, { ...idle }); m = Math.max(m, S.stoop); } assert.equal(m, 0, 'alongside it'); }
  { const S = new Ride(r.from - 18); let m = 0; S.x = P.centre(S.t) + r.off; S.y = P.height(S.x, S.t); S.v = 15; S.safe = 0; for (let i = 0; i < 120 && !S.grind; i++) { const w = P.centre(S.t + 9) + r.off; S.step(1 / 60, { ...idle, axis: Math.max(-1, Math.min(1, (Math.atan((w - S.x) / 9) - S.th) * 3)) }); m = Math.max(m, S.stoop); } assert.ok(S.grind && m === 0, `on to the near end of it: ${m}`); }
  { const S = cross(P, Ride, r2, 30, .4, 18); S.y += 3; S.air = .1; S.vy = 4; assert.equal(most(S, 50), 0, 'over it'); }
  const a = cross(P, Ride, r, 30, .5, 18), b = cross(P, Ride, r, 30, .5, 18); let down = 0; for (let i = 0; i < 110; i++) { a.hold(); b.stoop = 0; b.hold(); assert.deepEqual([b.x, b.y, b.t, b.score], [a.x, a.y, a.t, a.score]); down = Math.max(down, a.stoop); } assert.ok(down > .4);
});
