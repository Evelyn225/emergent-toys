const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..'), load = f => import(`../dream-slope/${f}`);

test('buildings, props and trees wobble; hands, riders, trains, slides and the snow keep still', async () => {
  const m = await load('shaders.js'), { mallMaterial } = await load('plaza-light.js'), { WOB, FIRM } = await load('wobble.js'), on = s => /gl_Position = wob\(vP, vN\)/.test(s.vertexShader) && s.uniforms.uWob === WOB;
  for (const s of [m.cityMaterial(), m.cityMaterial(false, true), m.naveMaterial(), m.alleyMaterial(), mallMaterial(), m.solidMaterial(), m.solidMaterial({ cap: .9 }), m.solidMaterial({ double: true, sway: true }), m.solidMaterial({ rock: true })]) assert.ok(on(s));
  for (const o of ['hands', 'joints', 'board', 'keep', 'far', 'bore', 'kumo', 'swim', 'crag', 'firm']) assert.equal(m.solidMaterial({ [o]: true, ...(o === 'far' ? { far: 900 } : {}) }).uniforms.uWob, FIRM, o);
  for (const s of [m.terrainMaterial(), m.terrainMaterial(true), m.boreMaterial(), m.trackMaterial()]) assert.doesNotMatch(s.vertexShader, /wob\(/);
  assert.deepEqual(m.solidMaterial({ firm: true }).defines, m.solidMaterial().defines, 'it is the same shader either way, so there is no more to wait for');
});

test('the wobble is off unless the picture is being drawn, and can be seen when it is', async () => {
  const { WOB, FIRM, WOBBLE, places, wobble } = await load('wobble.js'); assert.deepEqual(WOB.value.toArray(), [0, 0, 0, 0], 'the towns are baked without it'); assert.deepEqual(FIRM.value.toArray(), [0, 0, 0, 0]); assert.match(wobble, /uWob\.x <= 0\./);
  const [x, y] = places(960, 540, 1.5); assert.ok(Math.abs(1 / y / 2 * (540 / 1.5) - WOBBLE.step) < 1e-9, 'so many dots apart'); assert.ok(Math.abs(x / y - 960 / 540) < 1e-9, 'and square'); assert.ok(WOBBLE.step >= 5, 'less than that is lost in the dots and the motion blur'); assert.ok(WOBBLE.step <= 8, 'never out by more than four');
  assert.ok(Math.abs(720 / WOBBLE.block - Math.round(720 / WOBBLE.block)) < 1e-9, 'moving the world by 720 m moves no block');
  // two walls that meet have to agree which block the corner is in, and walls stand on round numbers
  const sides = wobble.match(/floor\(w \/ z \+ vec3\(([^)]*)\)\)/)[1].split(',').map(Number), mid = wobble.match(/\+ vec3\(([^)]*)\)\) \* z/)[1].split(',').map(Number); sides.forEach((s, i) => { assert.ok(Math.abs(s + mid[i] - .5) < 1e-9); for (const big of [1, 2, 4, 8, 16]) for (let n = 0; n < 4800; n++) { const z = WOBBLE.block * big, q = n * .05 / z + s, gap = Math.abs(q - Math.round(q)) * z; assert.ok(gap > .01, `${n * .05} m in blocks of ${z}`); } });
  const main = fs.readFileSync(path.join(ROOT, 'dream-slope/main.js'), 'utf8'); assert.match(main, /if \(shaky\) \{ hold\(vp, off, clock, fresh\); WOB\.value\.set\(\.\.\.places\([^\n]*renderer\.render\(scene, cam\); WOB\.value\.set\(0, 0, 0, 0\)/, 'only for the picture itself');
  assert.match(fs.readFileSync(path.join(ROOT, 'dream-slope.html'), 'utf8'), /<button id="wobble" class="set"[^>]*><span>PS1 wobble<\/span>/); assert.match(main, /let shaky = !calm/, 'and not for anyone who has asked for less motion');
});

test('the places are picked a few times a second, not every frame, and again at once when the world is shifted', async () => {
  const { WOBM, WOBBLE, pick } = await load('wobble.js'), THREE = await load('three.module.min.js'), m = new THREE.Matrix4(), off = { x: 0, y: 0, z: 0 }; let n = 0, was = null;
  for (let i = 0; i < 120; i++) { m.makeTranslation(i + 1, 0, 0); pick(m, off, i / 60, i === 0); const at = WOBM.value.elements[12]; if (at !== was) n++; was = at; } assert.equal(n, 2 * WOBBLE.rate); assert.ok(WOBBLE.rate >= 10 && WOBBLE.rate <= 20);
  m.makeTranslation(500, 0, 0); pick(m, { x: 0, y: 720, z: 0 }, 119 / 60); assert.equal(WOBM.value.elements[12], 500); m.makeTranslation(600, 0, 0); pick(m, { x: 0, y: 720, z: 0 }, 119 / 60, true); assert.equal(WOBM.value.elements[12], 600, 'or when you are suddenly somewhere else');
});
