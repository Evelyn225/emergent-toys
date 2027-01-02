const test = require('node:test');
const assert = require('node:assert/strict');

const load = n => import(`../dream-slope/${n}`), RATE = 16000;
async function hill() { const P = await load('path.js'), { U } = await load('shaders.js'), { buildNoise } = await load('textures.js'), { bareness } = await load('terrain.js'), { footing } = await load('footing.js'); U.uNoise.value ??= buildNoise(); return { P, bareness, footing }; }
const whole = go => { let r; do r = go.next(); while (!r.done); return r.value; };
// what you are on there, riding along the ground as main.js asks it
const at = ({ P, bareness, footing }, x, t, more = {}) => footing({ x, t, y: P.height(x, t), ...more }, Math.max(0, 1 - Math.min(1, Math.max(0, (bareness(x, t) - .15) / .45))));

test('the sound of the ground goes by what shows: snow on the run, and the right thing wherever there is none', async () => {
  const H = await hill(), { P } = H, seen = {}; const start = P.plazaStart();
  for (let t = 300; t < 9000; t += 7) if (!P.crossing(t, 5) && !P.streetAt(t)) assert.equal(at(H, P.centre(t), t).of, 'snow', `the run at ${t}`);
  for (let t = 300; t < 9000; t += 7) for (let a = -40; a <= 40; a += 4) { const x = P.centre(t) + a; if (P.streetAt(t) || P.crossing(t, 5) || P.plazaAt(t)) continue; const o = at(H, x, t); seen[o.of] = (seen[o.of] || 0) + 1; if (P.normal(x, t, .7)[1] < .4) assert.equal(o.of, 'rock', `${a} at ${t}`); }
  assert.ok(seen.rock > 100 && seen.gravel > 20 && seen.snow > 1000, JSON.stringify(seen)); assert.deepEqual(Object.keys(seen).sort(), ['gravel', 'rock', 'snow']);
  let n = 1; while (!P.crossing(n * P.ZONE + P.OVER)) n++; const c = P.crossing(n * P.ZONE + P.OVER); assert.equal(at(H, P.centre(c.t) + 2, c.t).of, 'wood');
  const most = (q0, q1) => { const l = {}; for (let q = q0; q < q1; q += 3) for (let u = -10; u <= 10; u += 2) { const o = at(H, P.centre(start + q) + P.MALL_X + u, start + q); if (o.bare > .5) l[o.of] = (l[o.of] || 0) + 1; } return Object.keys(l).join(); };
  assert.equal(most(60, 440), 'tile'); assert.equal(most(460, 570), 'stone');
  let y; for (let t = 0; !(y = P.yarn(t)); t += 100); const { onScarf } = await load('woolwork.js'); for (let q = 25; q < 90; q += 5) for (let d = -4; d <= 4; d++) assert.equal(at(H, P.centre(y.from + q) + d, y.from + q).of, onScarf(y, P.seed, d, q) ? 'wool' : 'snow');
});

test('everything else you can be on has a name too', async () => {
  const H = await hill(), { P, footing } = H, { KINDS } = await load('footing.js'), { MADE } = await load('grounds.js'), on = S => ({ ...footing({ x: P.centre(900), t: 900, y: P.height(P.centre(900), 900), ...S }, 1) });
  assert.deepEqual(KINDS.filter(k => !MADE[k]), ['snow', 'steel'], 'one sound for each, but for the two in audio.js');
  const thing = (made, wet, plaza) => ({ it: { o: { made, wet, mesh: { userData: { plaza } } } } });
  assert.equal(on({ roof: { u: 1 } }).of, 'metal'); assert.equal(on({ roof: thing('wood') }).of, 'wood'); assert.equal(on({ roof: thing() }).of, 'stone'); assert.equal(on({ roof: thing('tile', true) }).of, 'water');
  assert.deepEqual([on({ way: { kind: 'mill' } }), on({ way: { kind: '' } }), on({ way: { kind: 'fair' } })].map(o => [o.of, o.wet > 0]), [['wood', true], ['plastic', true], ['plastic', false]]); assert.equal(on({ way: { kind: 'mill' }, rim: 1, grind: 1 }).of, 'steel'); assert.equal(on({ under: {} }).bare, 0, 'the snow at the mouth of a tunnel');
  const start = P.plazaStart(), up = (q, u, y) => on({ t: start + q, x: P.centre(start + q) + P.MALL_X + u, y: P.plazaFloor(start + q) + y, roof: thing(undefined, false, true) }).of;
  assert.equal(up(100, 18, 7), 'tile'); assert.equal(up(192, -9, 3.4), 'metal', 'the escalator'); assert.equal(up(300, 4, 44), 'glass'); assert.equal(up(300, 18, 41), 'stone');
  let r, t = 100; while (!(r = P.rail(t)) || r.tube || r.wide || r.box) t += 5; const grind = (t, off, more) => on({ t, x: P.centre(t) + off, y: P.railTop(t, P.railAt(t, P.centre(t) + off)), grind: 1, ...more }).of; assert.equal(grind(t, r.off), 'steel');
  let a; for (let t = 300; !((a = P.nave(t))?.alley); t += 300); assert.equal(grind(a.from + 100, 0), 'metal', 'a duct');
  const B = await load('byways.js'); let g; for (let n = 0; !(g = B.gorgeAt(n * P.ZONE + 900)); n++); const T = g.from + 630, s = B.slab(T); assert.equal(on({ t: T, x: P.centre(T) + s.off, y: P.railTop(T, s), grind: 1 }).of, 'ice');
  const kept = { of: 'tile', bare: 1, wet: 0 }; assert.equal(footing({ air: .2 }, 1, kept).of, 'tile', 'in the air it is what you left');
});

test('each of them goes round without a tick, is as loud as it should be, and is unlike the rest', async () => {
  const { MADE, bake, loudness } = await load('grounds.js'), voice = {};
  for (const k in MADE) for (const which of ['slow', 'fast', 'edge', 'down']) { const q = whole(bake(k, which, RATE)); assert.ok(q.every(Number.isFinite), `${k} ${which}`); const most = q.reduce((m, v) => Math.max(m, Math.abs(v)), 0); assert.ok(most <= .951, `${k} ${which} ${most}`); if (which === 'down') { assert.ok(Math.abs(q.at(-1)) < .002, 'it dies away'); continue; }
    assert.ok(Math.abs(loudness(q, RATE) - .112 * MADE[k].loud) < .002, `${k} ${which}`); let jump = 0, usual = 0; for (let i = 1; i < q.length; i++) usual = Math.max(usual, Math.abs(q[i] - q[i - 1])); jump = Math.abs(q[0] - q.at(-1)); assert.ok(jump <= usual, `${k} ${which} ticks as it goes round`);
    if (which === 'fast') { // how much of it is in each of these
      const bands = [[80, 250], [250, 600], [600, 1400], [1400, 3000], [3000, 6500]].map(([lo, hi]) => { let e = 0; for (let f = lo; f < hi; f *= 1.06) { let a = 0, b = 0; const w = 2 * Math.PI * f / RATE, c = 2 * Math.cos(w); for (let i = 0; i < 24000; i++) { const s = q[i] + c * a - b; b = a; a = s; } e += a * a + b * b - c * a * b; } return Math.log10(e + 1e-9); }); voice[k] = bands.map(v => v - bands.reduce((a, b) => a + b) / 5); } }
  for (const k of ['water', 'wet']) for (const which of ['all', 'slow', 'fast', 'edge', 'down']) assert.ok(!MADE[k][which].own, 'a grain with a pitch, in water, is a bubble');
  // the most that 5 ms of it stands out of the 150 ms round it, in dB
  const hits = k => Math.max(...['slow', 'fast', 'edge'].map(which => { const q = whole(bake(k, which, RATE)), n = 80, e = Array.from({ length: q.length / n | 0 }, (_, i) => 10 * Math.log10(q.subarray(i * n, i * n + n).reduce((a, v) => a + v * v, 1e-9))); return Math.max(...e.map((v, i) => v - e.slice(Math.max(0, i - 15), i + 15).sort((a, b) => a - b)[7])); }));
  assert.ok(hits('water') < 7, `nothing hits hard in open water: ${hits('water')}`);
  const names = Object.keys(voice); for (const [i, a] of names.entries()) for (const b of names.slice(i + 1)) { const d = Math.hypot(...voice[a].map((v, j) => v - voice[b][j])); assert.ok(d > .18, `${a} and ${b}: ${d.toFixed(2)}`); }
});

// enough of a context to see how loud everything is turned
function desk() { const made = [], param = v => ({ value: v, setTargetAtTime(q) { this.value = q; }, setValueAtTime(q) { this.value = q; }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} }), node = () => { const n = { connect: o => o, disconnect() {}, start() { n.on = true; }, stop() { n.on = false; } }; for (const p of ['gain', 'frequency', 'Q', 'pan', 'playbackRate']) n[p] = param(0); made.push(n); return n; }; return { made, currentTime: 0, sampleRate: 4000, createBuffer: (c, n) => { const d = new Float32Array(n); return { getChannelData: () => d }; }, createGain: node, createBiquadFilter: node, createStereoPanner: node, createBufferSource: node }; }

test('going from one to another is a crossing and not a jump, and nothing is left running', async () => {
  const { Grounds } = await load('grounds.js'), ac = desk(), G = new Grounds(ac, {}); let t = 0; const ride = (of, sec, more = {}) => { const l = []; for (let i = 0; i < sec * 60; i++) { t += 1 / 60; const solid = G.tick(t, { on: { of, bare: of === 'snow' ? 0 : 1, wet: 0 }, v: .6, edge: 0, skid: 0, touch: 1, ...more }); l.push([solid, Object.fromEntries(Object.entries(G.voices).map(([k, q]) => [k, q.sum.gain.value]))]); } return l; };
  assert.equal(ride('wood', .2).at(-1)[0], 0, 'snow until it is made'); G.finish(['wood', 'tile', 'water']); assert.ok(G.has('wood'));
  const on = ride('wood', .5).map(l => l[0]); for (let i = 1; i < on.length; i++) assert.ok(on[i] >= on[i - 1] && on[i] - on[i - 1] < .4); assert.ok(on[0] > 0 && on[0] < .4 && on.at(-1) > .99);
  for (const [, q] of ride('tile', .5)) { const power = Object.values(q).reduce((s, v) => s + v * v, 0); assert.ok(power > .97 && power < 1.03, `together they stay as loud: ${power}`); }
  ride('snow', .5); assert.equal(G.tick(t, { on: null, v: .6, edge: 0, skid: 0, touch: 1 }), 0); ride('snow', 3); assert.deepEqual(Object.keys(G.voices), [], 'and then they stop'); assert.ok(!ac.made.some(n => n.on), 'all of them');
  ride('wood', .3); ride('wood', .2, { touch: 0 }); assert.equal(G.bus.gain.value, 0, 'nothing in the air'); G.tick(t += 1 / 60, { on: { of: 'tile', bare: 1, wet: 0 }, v: .6, edge: 0, skid: 0, touch: 1 }); assert.equal(G.share.tile, 1, 'down on something else, it is that at once');
  const level = v => { for (let i = 0; i < 30; i++) G.tick(t += 1 / 60, { on: { of: 'tile', bare: 1, wet: 0 }, v, edge: 0, skid: 0, touch: 1 }); const q = G.voices.tile; return Math.hypot(q.slow.gain.value, q.fast.gain.value); }; const l = [0, .1, .3, .6, 1, 1.4].map(level); assert.equal(l[0], 0, 'standing still it is quiet'); for (let i = 1; i < l.length; i++) assert.ok(l[i] > l[i - 1], `the faster the louder: ${l}`);
});
