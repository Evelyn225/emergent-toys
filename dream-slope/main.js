import * as THREE from './three.module.min.js';
import { clamp, lerp, smooth, damp, noise, hash2 } from './util.js';
import { CELL, ZONE, centre, heading, height, base, halfWidth, normal } from './path.js';
import { buildFacades, buildNoise } from './textures.js';
import { U, cityMaterial, solidMaterial, trackMaterial, sprayMaterial, depthMaterial } from './shaders.js';
import { MOODS, bakeSkies, backdrop } from './sky.js';
import { Lattice, zoneOfCell } from './lattice.js';
import { Terrain } from './terrain.js';
import { riderGeometry, RIDER, viewmodel } from './people.js';
import { bakeTowns } from './bake.js';
import { Post } from './post.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), canvas = $('view');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tick = () => new Promise(r => setTimeout(r));

const LEVELS = [ // the picture is scaled to what the machine can do
  { px: .7, aa: 0, reach: 2200, lods: [45, 140, 400], sm: 1024 }, { px: .85, aa: 0, reach: 3000, lods: [65, 190, 520], sm: 2048 },
  { px: 1, aa: 2, reach: 3600, lods: [90, 260, 700], sm: 2048 }, { px: 1.5, aa: 4, reach: 4300, lods: [130, 360, 950], sm: 2048 },
];
let level = Q.has('q') ? clamp(+Q.get('q') | 0, 0, 3) : 2, auto = !Q.has('q');

async function start() {
  const say = (s, p) => { $('load-bar').style.width = `${p * 100}%`; $('load-text').textContent = s; };
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch { $('load-text').textContent = 'This one needs WebGL 2, which this browser has switched off.'; return; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
  canvas.addEventListener('webglcontextlost', () => location.reload());
  await Promise.allSettled([document.fonts.load('40px DreamSign', '夢'), document.fonts.load('40px DreamDot', '夢')]);
  say('painting windows', .02); await tick();
  U.uNoise.value = buildNoise(); const tex = await buildFacades(p => say('painting windows', .02 + p * .4)); U.uFacade.value = tex.facade; U.uRelief.value = tex.relief;
  const lattice = new Lattice(cityMaterial()); for (const p of lattice.build()) { say('building towns', .42 + p * .3); await tick(); }
  for (const p of bakeTowns(renderer, lattice.geo, +Q.get('ss') || (level < 2 || matchMedia('(pointer: coarse)').matches ? 2 : 4))) { say('photographing them', .72 + p * .1); await tick(); }
  say('putting up the sky', .84); await tick(); const skies = bakeSkies(renderer, +Q.get('sky') || 2048);
  say('waiting for snow', .92); await tick();

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(80, 1, .3, 17000), bd = backdrop(); cam.matrixAutoUpdate = true; scene.add(bd.group, lattice.scene.group, lattice.shadow.group); lattice.shadow.group.visible = false;
  const terrain = new Terrain(scene), riderMat = solidMaterial({ pose: true, keep: true }), rider = new THREE.Mesh(riderGeometry(RIDER), riderMat); scene.add(rider);
  const ghost = new THREE.Mesh(rider.geometry, riderMat); ghost.visible = false; scene.add(ghost); // you, for your shadow
  const vm = viewmodel(); vm.root.traverse(o => { o.frustumCulled = false; }); scene.add(vm.root);
  const post = new Post(renderer), sound = new Sound(), off = new THREE.Vector3();

  // ---- shadows: three nested squares, the far ones redrawn only when you have moved
  const depth = depthMaterial(), casc = [38, 210, 1050].map((r, i) => ({ r, c: new THREE.OrthographicCamera(-r, r, r, -r, 0, r * 2 + 2600), m: [U.uSM0, U.uSM1, U.uSM2][i].value, u: [U.uShadow0, U.uShadow1, U.uShadow2][i], step: [0, 14, 60][i], at: new THREE.Vector3(1e9, 0, 0), sun: new THREE.Vector3() }));
  const setShadows = () => { for (const s of casc) { s.t?.depthTexture.dispose(); s.t?.dispose(); const n = LEVELS[level].sm, d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; s.t = new THREE.WebGLRenderTarget(n, n, { depthTexture: d }); s.u.value = d; s.at.x = 1e9; } };
  const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), tmp = new THREE.Vector3(), rgt = new THREE.Vector3(), up = new THREE.Vector3();
  function shadows(eye) {
    let done = false;
    for (let i = 0; i < 3; i++) {
      const s = casc[i], f = tmp.copy(eye); f.z -= s.r * .55; if (i && (s.at.distanceTo(f) < s.step && s.sun.distanceTo(U.uSun.value) < .02 || done && s.at.x < 1e8)) continue; if (i) done = true;
      s.at.copy(f); s.sun.copy(U.uSun.value); s.c.position.copy(f).addScaledVector(U.uSun.value, s.r + 1300); s.c.lookAt(f); s.c.updateMatrixWorld();
      const px = 2 * s.r / LEVELS[level].sm; rgt.setFromMatrixColumn(s.c.matrixWorld, 0); up.setFromMatrixColumn(s.c.matrixWorld, 1); // whole texels, so edges don't crawl
      const a = s.c.position.dot(rgt), b = s.c.position.dot(up); s.c.position.addScaledVector(rgt, Math.round(a / px) * px - a).addScaledVector(up, Math.round(b / px) * px - b); s.c.updateMatrixWorld(); s.c.updateProjectionMatrix();
      s.m.copy(bias).multiply(s.c.projectionMatrix).multiply(s.c.matrixWorldInverse.copy(s.c.matrixWorld).invert());
      if (i) lattice.fill(lattice.shadow, f, off, null, i === 1 ? 700 : 1500, i === 1 ? [-1, 200, 700] : [-1, -1, -1]);
      const hide = [bd.group, lattice.scene.group, vm.root, tracks.mesh, spray.mesh, flakes.mesh]; for (const o of hide) o.visible = false; lattice.shadow.group.visible = i > 0; ghost.visible = true;
      for (const q of Object.values(terrain.sets)) q.visible = q.count > 0 && (i < 2 ? true : !q.near);
      scene.overrideMaterial = depth; renderer.setRenderTarget(s.t); renderer.clear(); renderer.render(scene, s.c); scene.overrideMaterial = null;
      for (const o of hide) o.visible = true; lattice.shadow.group.visible = false; ghost.visible = false; for (const q of Object.values(terrain.sets)) q.visible = q.count > 0;
    }
  }

  // ---- the cut a board leaves: one for you, one for whoever is in front
  const tracks = (() => {
    const N = 420, g = new THREE.BufferGeometry(), P = new Float32Array(N * 2 * 2 * 3), I3 = new Float32Array(N * 2 * 2 * 3), idx = [], lines = [0, 1].map(k => ({ k, head: 0, n: 0, last: null, len: 0 }));
    for (const k of [0, 1]) for (let i = 0; i < N; i++) { const a = (k * N + i) * 2, b = (k * N + (i + 1) % N) * 2; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('info', new THREE.BufferAttribute(I3, 3)); g.setIndex(idx); const mesh = new THREE.Mesh(g, trackMaterial()); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh);
    const drop = (k, x, t, w, a) => { const l = lines[k]; if (l.last && Math.hypot(x - l.last[0], t - l.last[1]) < .45) return; const dx = l.last ? x - l.last[0] : 0, dt = l.last ? t - l.last[1] : 1, q = Math.hypot(dx, dt) || 1, nx = dt / q, nt = -dx / q; l.len += q; if (q > 8) a = 0; l.last = [x, t]; const o = (k * N + l.head) * 2; for (const s of [0, 1]) { const m = s ? w : -w, X = x + nx * m, T = t + nt * m, i = (o + s) * 3; P[i] = X - off.x; P[i + 1] = height(X, T) + .025 - off.y; P[i + 2] = -T - off.z; I3[i] = s * 2 - 1; I3[i + 1] = a; I3[i + 2] = l.len % 1000; } const nx2 = (k * N + (l.head + 1) % N) * 2; I3[nx2 * 3 + 1] = I3[nx2 * 3 + 4] = 0; l.head = (l.head + 1) % N; g.attributes.position.needsUpdate = g.attributes.info.needsUpdate = true; };
    // keep the join between newest and oldest from being drawn right across the hill
    return { mesh, drop, shift(d) { for (let i = 0; i < P.length; i += 3) { P[i] -= d.x; P[i + 1] -= d.y; P[i + 2] -= d.z; } g.attributes.position.needsUpdate = true; }, seam() { for (const k of [0, 1]) { const h = lines[k].head, a = (k * N + h) * 6, b = (k * N + (h + N - 1) % N) * 6; for (let i = 0; i < 6; i++) P[a + i] = P[b + i]; } } };
  })();

  const points = (n, kind) => { const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), D = new Float32Array(n * 4); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('dat', new THREE.BufferAttribute(D, 4)); const m = new THREE.Points(g, sprayMaterial()); m.frustumCulled = false; m.renderOrder = 2 + kind; scene.add(m); return { mesh: m, P, D, n, g }; };
  const spray = Object.assign(points(1400, 0), { v: new Float32Array(1400 * 3), life: new Float32Array(1400), max: new Float32Array(1400).fill(1), i: 0 }), flakes = points(1500, 1);
  const puff = (x, y, z, vx, vy, vz, size, life) => { const s = spray, i = s.i = (s.i + 1) % s.n; s.P[i * 3] = x; s.P[i * 3 + 1] = y; s.P[i * 3 + 2] = z; s.v[i * 3] = vx; s.v[i * 3 + 1] = vy; s.v[i * 3 + 2] = vz; s.life[i] = s.max[i] = life; s.D[i * 4 + 1] = size; s.D[i * 4 + 2] = Math.random() * .45; s.D[i * 4 + 3] = size; };
  function drift(dt, eye, vel) {
    const s = spray; for (let i = 0; i < s.n; i++) { if (s.life[i] <= 0) { s.D[i * 4] = 0; continue; } s.life[i] -= dt; const k = Math.exp(-1.7 * dt); for (let a = 0; a < 3; a++) { s.v[i * 3 + a] *= k; s.P[i * 3 + a] += s.v[i * 3 + a] * dt; } s.v[i * 3 + 1] -= 3.6 * dt; const u = 1 - s.life[i] / s.max[i]; s.D[i * 4] = Math.min(1, u * 14) * (1 - u) * .40; s.D[i * 4 + 1] = s.D[i * 4 + 3] * (1 + u * 2.6); }
    s.g.attributes.position.needsUpdate = s.g.attributes.dat.needsUpdate = true;
    const f = flakes, B = 26, w = x => ((x % B) + B) % B; for (let i = 0; i < f.n; i++) { const a = hash2(i, 1) * B, b = hash2(i, 2) * B, c = hash2(i, 3) * B, h = hash2(i, 4), T = U.uTime.value; f.P[i * 3] = eye.x - B / 2 + w(a + T * .7 + Math.sin(T * .8 + i) * .4 - eye.x); f.P[i * 3 + 1] = eye.y - B / 2 + w(b - T * (.8 + h * .7) - eye.y); f.P[i * 3 + 2] = eye.z - B * .8 + w(c + T * .3 - eye.z); f.D[i * 4] = .35 + .6 * h; f.D[i * 4 + 1] = .018 + .028 * h; f.D[i * 4 + 2] = 1; } f.g.attributes.position.needsUpdate = f.g.attributes.dat.needsUpdate = true;
  }

  // ---- riding. x is across, t along, th the angle off straight down
  const t0 = Math.max(60, +Q.get('t') || 96), S = { x: centre(t0), t: t0, y: 0, v: 13, vy: 0, th: heading(t0), lean: 0, air: 0, spin: 0, spun: 0, crouch: 0, hit: 0, roll: 0, pitch: -.1, yaw: heading(t0), white: 1, dream: 0, shake: 0, zone: -1, load: 0 };
  S.y = height(S.x, S.t); const R = { t: t0 + 15, x: centre(t0 + 15), lean: 0, y: 0, vy: 0, crouch: .5, th: 0 }; R.y = height(R.x, R.t);
  const input = { l: 0, r: 0, u: 0, d: 0, jump: 0, axis: 0, at: -99 }; let clock = 0, started = false;

  function dream() { if (S.dream) return; S.dream = .001; sound.thump(.5); sound.bell(659.25, .1); show('起きてください', 'please wake up'); }
  function ride(dt) {
    const auto_ = clock - input.at > 9; let s = clamp(input.r - input.l + input.axis, -1, 1);
    if (auto_ && !S.air) { const w = centre(S.t + 13) + 1.7 * Math.sin(S.t * .052) * smooth(0, 60, S.t); s = clamp((heading(S.t + 7) + Math.atan((w - S.x - (centre(S.t + 13) - centre(S.t))) / 15) - S.th) * 2.6, -1, 1); }
    S.lean = damp(S.lean, s, 5.5, dt);
    const dir = [Math.sin(S.th), Math.cos(S.th)];
    if (!S.air) {
      S.th = clamp(S.th + S.lean * 1.35 * dt * (.55 + 9 / (S.v + 9)), -1.35, 1.35); if (!auto_ && Math.abs(s) < .1) S.th = damp(S.th, heading(S.t + 5), .8, dt);
      const g = (height(S.x + dir[0], S.t + dir[1]) - height(S.x - dir[0], S.t - dir[1])) / 2, a = Math.abs(S.x - centre(S.t)), deep = smooth(halfWidth(S.t), halfWidth(S.t) + 3, a);
      S.v += (-9.8 * g / Math.hypot(1, g) - .3 - .0031 * S.v * S.v - Math.abs(S.lean) * 1.1 - deep * .055 * S.v - (input.d ? 8 : 0) + (input.u ? 1.5 : 0)) * dt; S.v = Math.max(S.v, input.d ? .6 : 4);
      if (g > 1.5 && S.v > 3) { S.v *= .35; S.shake = .5; S.th = heading(S.t) + (S.x > centre(S.t) ? -.6 : .6); sound.thump(.35); }
    } else { S.spin += -s * 4.6 * dt; S.air += dt; }
    S.x += dir[0] * S.v * dt; S.t += dir[1] * S.v * dt; const h = height(S.x, S.t);
    if (!S.air) {
      const rate = (h - S.y) / dt, fall = S.vy - 9.8 * dt; S.load = damp(S.load, input.jump ? 1 : 0, 9, dt);
      if (input.pop) { S.vy = Math.max(S.vy, S.v * -.1) + 3.6 + S.load * 2.2; S.air = .001; S.y += .05; S.spin = 0; input.pop = 0; } else if (S.y + fall * dt > h + .035 + S.v * .0012 && S.v > 7) { S.vy = fall; S.y += fall * dt; S.air = .001; S.spin = 0; } else { S.vy = damp(S.vy, rate, 24, dt); S.y = h; }
    } else {
      S.vy -= 9.8 * dt; S.y += S.vy * dt; input.pop = 0;
      if (S.y <= h) { const slope = (height(S.x + dir[0] * .5, S.t + dir[1] * .5) - height(S.x - dir[0] * .5, S.t - dir[1] * .5)) * S.v, hit = Math.max(0, slope - S.vy); S.y = h; S.vy = slope; const turns = Math.round(Math.abs(S.spin) / 6.2832), air = S.air; S.spun = S.spin - Math.sign(S.spin) * turns * 6.2832; S.spin = 0; S.air = 0; S.hit = Math.min(1, hit / 9); if (hit > 1.5) { sound.thump(Math.min(.6, hit * .06)); for (let i = 0; i < 26 + hit * 7; i++) { const a = Math.random() * 6.28, q = 1 + Math.random() * 3.4; puff(S.x - off.x + dir[0] * .7, S.y - off.y + .06, -S.t - off.z - dir[1] * .7, Math.cos(a) * q + dir[0] * S.v * .8, .6 + Math.random() * 2.6, Math.sin(a) * q - dir[1] * S.v * .8, .22 + Math.random() * .3, .5 + Math.random() * .8); } } if (turns) { show(`${turns * 360}`, '回転'); sound.bell(987.77, .09); sound.bell(1318.5, .06); } else if (air > 1.15) show(`${air.toFixed(1)}s`, '空'); }
    }
    S.hit = damp(S.hit, 0, 4, dt); S.spun = damp(S.spun, 0, 6, dt); S.shake = damp(S.shake, 0, 5, dt); S.crouch = damp(S.crouch, clamp(.25 + S.load * .6 + S.hit + (S.air ? .25 : 0)), 10, dt);
    if (!auto_) for (const o of terrain.hit) if (Math.abs(o.t - S.t) < 4 && Math.hypot(o.x - S.x, o.t - S.t) < o.rad * o.s + .28 && S.y < o.y + (o.kind === 'rock' ? o.s * .7 : 2.2)) { dream(); break; }
    if (S.y < base(S.t) - 120 || Math.abs(S.x - centre(S.t)) > 330) dream();
    if (S.dream) { S.dream += dt * 1.25; S.white = smooth(0, 1, S.dream); if (S.dream > 1.15) { S.t = Math.max(60, S.t - 25); S.x = centre(S.t); S.th = heading(S.t); S.yaw = S.th; S.y = height(S.x, S.t); S.v = 9; S.vy = 0; S.air = S.spin = S.spun = S.lean = S.dream = 0; S.white = 1; R.t = S.t + 13; input.at = Math.min(input.at, clock - 7); } } else S.white = damp(S.white, 0, 1.5, dt);

    // the one ahead keeps ahead, whatever you do
    const gap = 8.2 + 2.2 * Math.sin(clock * .23), rv = S.v * Math.cos(S.th) + (S.t + gap - R.t) * .9; R.t += Math.max(rv, 3) * dt; if (R.t - S.t > 60 || R.t < S.t + 4) R.t = damp(R.t, S.t + gap, 2, dt); const w = 1.9 * Math.sin(R.t * .061) + .7 * Math.sin(R.t * .137), nx = centre(R.t) + w, vx = (nx - R.x) / dt; R.x = nx; const th = Math.atan(clamp(vx / Math.max(rv, 3), -1.2, 1.2)); R.lean = damp(R.lean, clamp((th - R.th) / dt * 1.5, -1, 1), 6, dt); R.th = th; const rh = height(R.x, R.t), rf = R.vy - 9.8 * dt; if (R.y + rf * dt > rh + .06) { R.vy = rf; R.y += rf * dt; R.crouch = damp(R.crouch, .95, 7, dt); } else { if (R.vy < -4 && R.y - rh > .02) for (let i = 0; i < 20; i++) puff(R.x - off.x, rh - off.y, -R.t - off.z, Math.random() * 4 - 2, Math.random() * 2, -S.v * .7, .3, .8); R.vy = clamp((rh - R.y) / dt, -20, 3); R.y = rh; R.crouch = damp(R.crouch, .35 + Math.abs(R.lean) * .5, 5, dt); }

    // snow off the edges
    if (!S.air) { const p = Math.abs(S.lean), n = S.v * (p * p * 5 + .12) * dt * 6; for (let i = 0; i < n || Math.random() < n - i; i++) { const sg = -Math.sign(S.lean), q = Math.random(); puff(S.x - off.x + dir[0] * (.3 + q * .9) + dir[1] * .12 * sg, S.y - off.y + .05, -S.t - off.z - dir[1] * (.3 + q * .9), dir[0] * S.v * .72 + sg * (1.2 + Math.random() * 3) * p, .5 + Math.random() * 2.6 * p, -dir[1] * S.v * .72, .09 + Math.random() * .16, .4 + Math.random() * .6); } }
    if (R.y <= height(R.x, R.t) + .1) for (let i = 0; i < S.v * dt * (1.5 + 13 * Math.abs(R.lean)); i++) { const sg = -Math.sign(R.lean), q = Math.random(); puff(R.x - off.x + sg * .1, R.y - off.y + .06, -R.t - off.z + (q - .2) * .8, sg * (.6 + Math.random() * 3.2) * Math.abs(R.lean) + Math.random() * .8 - .4, .3 + Math.random() * 1.7, -S.v * .62, .10 + Math.random() * .2, .35 + Math.random() * .6); }
    if (!S.air) tracks.drop(0, S.x, S.t, .15 + .13 * Math.abs(S.lean), .9); tracks.drop(1, R.x, R.t, .16 + .14 * Math.abs(R.lean), R.y > height(R.x, R.t) + .05 ? 0 : .9); tracks.seam();
  }

  // ---- words
  let wordT = 0; function show(a, b, long) { $('word').innerHTML = ''; const x = document.createElement('b'), y = document.createElement('span'); x.textContent = a; y.textContent = b; $('word').append(x, y); $('word').classList.add('on'); wordT = clock + (long ? 5 : 2.2); }
  function mood() { // each place fades into the next over the last stretch before its border
    const p = S.t / ZONE, z = Math.floor(p), f = smooth(.955, 1.0, p - z), a = MOODS[z % 3], b = MOODS[(z + 1) % 3], mix = (k, u) => U[u].value.copy(a[k]).lerp(b[k], f); mix('sun', 'uSunCol'); mix('sky', 'uSkyCol'); mix('bounce', 'uBounce'); mix('fogA', 'uFogA'); mix('fogB', 'uFogB'); mix('snow', 'uSnowCol'); U.uFogD.value = lerp(a.fog, b.fog, f); U.uNight.value = lerp(a.night, b.night, f); U.uSkyA.value = skies[z % 3]; U.uSkyB.value = skies[(z + 1) % 3]; U.uSkyMix.value = f;
    const zone = z % 3; if (zone !== S.zone) { S.zone = zone; if (started) show(MOODS[zone].name, MOODS[zone].en, true); } return lerp(a.exposure, b.exposure, f);
  }

  // ---- camera, and the bits of you it can see
  const eye = new THREE.Vector3(), fr = new THREE.Frustum(), vp = new THREE.Matrix4(), prev = new THREE.Matrix4(), inv = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'); let fresh = true, sway = 0;
  function look(dt) {
    const ox = 0, oy = Math.floor(S.y / CELL) * CELL, oz = -Math.floor(S.t / ZONE) * ZONE; if (off.z !== oz || Math.abs(S.y - off.y - CELL / 2) > CELL * 1.2) { const d = new THREE.Vector3(ox, oy, oz).sub(off); off.set(ox, oy, oz); tracks.shift(d); for (let i = 0; i < spray.n; i++) { spray.P[i * 3] -= d.x; spray.P[i * 3 + 1] -= d.y; spray.P[i * 3 + 2] -= d.z; } fresh = true; for (const s of casc) s.at.x = 1e9; }
    const dir = S.th, ahead = 9, dh = (height(S.x + Math.sin(dir) * ahead, S.t + Math.cos(dir) * ahead) - height(S.x, S.t)) / ahead, k = calm ? .4 : 1;
    S.pitch = damp(S.pitch, clamp(Math.atan(dh) * .62 - .075 + (S.air ? -.05 : 0), -.75, .3), 4.5, dt); S.yaw = damp(S.yaw, lerp(S.th, Math.atan2(R.x - S.x, R.t - S.t), .22), 7, dt); S.roll = damp(S.roll, S.lean * .30 * k, 5, dt);
    const buzz = k * Math.min(S.v / 26, 1) * (S.air ? .1 : 1), T = clock; eye.set(S.x - off.x, S.y - off.y + 1.62 - S.crouch * .42 + noise(T * 9, 1) * .018 * buzz, -S.t - off.z);
    eye.x += Math.cos(S.yaw) * S.lean * .28; cam.position.copy(eye); E.set(S.pitch + noise(T * 7, 5) * .009 * buzz + S.shake * noise(T * 22, 8) * .1 * k - S.hit * .07, -S.yaw + (S.spin + S.spun) + noise(T * 5, 9) * .006 * buzz, -S.roll + noise(T * 6, 13) * .010 * buzz); cam.quaternion.setFromEuler(E);
    const asp = canvas.width / canvas.height, fov = (asp < 1 ? 80 : 72) + (calm ? 0 : smooth(12, 30, S.v) * 9); cam.fov = fov; cam.aspect = asp; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    vm.root.position.copy(cam.position); vm.root.quaternion.copy(cam.quaternion); sway = damp(sway, S.lean, 7, dt); const b = noise(T * 4.2, 21) * .013 * buzz, c = noise(T * 3.7, 33) * .013 * buzz, up_ = S.air ? .10 : 0, wide = asp < 1 ? lerp(.62, 1, clamp((asp - .45) / .55)) : 1;
    vm.left.position.set(-.40 * wide - sway * .05, -.36 + b + sway * .13 + up_ - S.hit * .1, -.84); vm.left.rotation.set(.34 + sway * .12, -.86 + sway * .16, .10 + sway * .3); vm.right.position.set(.46 * wide - sway * .05, -.40 + c - sway * .13 + up_ - S.hit * .1, -.76); vm.right.rotation.set(.32 - sway * .12, .98 + sway * .16, -.10 + sway * .3);
    vm.deck.position.set(.015 - sway * .13, -.80 + S.crouch * .10 + b * .5 + (S.air ? .05 : 0), .10); vm.deck.rotation.set(.12 - S.pitch * .25 + (S.air ? .10 : 0), -sway * .24, -sway * .36);
    rider.position.set(R.x - off.x, R.y - off.y, -R.t - off.z); const n = normal(R.x, R.t); E.set(0, -R.th - R.lean * .25, 0); rider.quaternion.setFromEuler(E); const tilt = Math.atan(n[2] / n[1]); rider.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.min(.6, Math.max(-.6, tilt)) , 0, -R.lean * .62, 'XYZ'))); riderMat.uniforms.uPose.value.set(R.crouch, R.lean * .5 + .25, 0, 0);
    ghost.position.set(S.x - off.x, S.y - off.y, -S.t - off.z); ghost.rotation.set(-.24, -S.th, -S.lean * .5);
  }

  function resize() { const L_ = LEVELS[level], pr = Math.min(devicePixelRatio || 1, L_.px > 1 ? L_.px : 1) * Math.min(1, L_.px), w = Math.max(2, Math.round(innerWidth * pr)), h = Math.max(2, Math.round(innerHeight * pr)); renderer.setPixelRatio(1); renderer.setSize(w, h, false); post.size(w, h, L_.aa); for (const p of [spray, flakes]) p.mesh.material.uniforms.uPix.value = h * .62; fresh = true; }
  function draw() {
    const exposure = mood(); U.uTime.value = clock % 3600; shadows(eye);
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); inv.copy(vp).invert(); fr.setFromProjectionMatrix(vp); const L_ = LEVELS[level]; lattice.fill(lattice.scene, eye, off, fr, L_.reach, L_.lods, 74 / cam.fov);
    bd.sky.material.uniforms.uInv.value.copy(inv); { const e = new THREE.Matrix4().extractRotation(cam.matrixWorld).multiply(cam.projectionMatrixInverse); bd.sky.material.uniforms.uInv.value.copy(e); }
    bd.land.position.set(eye.x, eye.y - 1350, eye.z); bd.land.material.uniforms.uLand.value.set(off.x, ((off.z % 36e4) + 36e4) % 36e4);
    const j = post.frame = (post.frame + 1) % 16, hal = (i, b) => { let f = 1, r = 0; for (i++; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r - .5; }, jx = hal(j, 2) * 2 / post.w, jy = hal(j, 3) * 2 / post.h; cam.projectionMatrix.elements[8] += jx; cam.projectionMatrix.elements[9] += jy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    renderer.setRenderTarget(post.scene); renderer.clear(); renderer.render(scene, cam);
    post.render({ proj: cam.projectionMatrixInverse, fresh, haze: U.uFogD.value, inv, prev: fresh ? vp : prev, blur: calm ? 0 : draw.shutter ?? 1, seed: (clock * 61) % 97, exposure, cut: lerp(1.5, .62, U.uNight.value), white: S.white }); prev.copy(vp); fresh = false;
  }

  // ---- keys, touch, a pad if there is one
  const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
  const wake = () => { input.at = clock; if (!started) begin(); sound.start(); }, letGo = () => { if (input.jump) input.pop = 1; input.jump = 0; };
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (KEY[e.code]) { input[KEY[e.code]] = 1; wake(); e.preventDefault(); } else if (e.code === 'Space') { if (e.target.closest?.('button')) return; if (!e.repeat) input.jump = 1; wake(); e.preventDefault(); } else if (e.code === 'KeyM') mute(); else if (e.code === 'KeyH') document.body.classList.toggle('bare'); });
  addEventListener('keyup', e => { if (KEY[e.code]) { input[KEY[e.code]] = 0; input.at = clock; } else if (e.code === 'Space') letGo(); }); addEventListener('blur', () => { input.l = input.r = input.u = input.d = input.jump = input.axis = 0; });
  const fingers = new Map(); canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, popped: 0 }); if (fingers.size > 1) input.jump = 1; wake(); }); canvas.addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (!f) return; input.axis = clamp((e.clientX - f.x) / Math.min(150, innerWidth * .22), -1, 1); input.at = clock; if (!f.popped && f.y - e.clientY > 70) { f.popped = 1; input.pop = 1; } }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { fingers.delete(e.pointerId); if (!fingers.size) input.axis = 0; if (fingers.size < 2) letGo(); });
  let padJump = 0; function pad() { const p = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!p) return; const x = Math.abs(p.axes[0]) > .14 ? p.axes[0] : 0; if (x || input.padX) { input.axis = x; input.at = clock; if (!started) begin(); } input.padX = x; const a = p.buttons[0]?.pressed; if (a && !padJump) { input.jump = 1; wake(); } if (!a && padJump) letGo(); padJump = a; }
  let muted = false; function mute() { muted = !muted; sound.start(); sound.mute(muted); $('sound').textContent = muted ? 'sound off' : 'sound on'; $('sound').setAttribute('aria-pressed', String(!muted)); }
  $('sound').onclick = mute; $('detail').onclick = () => { auto = false; level = (level + 1) % 4; setShadows(); resize(); label(); }; const label = () => { $('detail').textContent = `detail ${level + 1}/4`; }; label();
  function begin() { started = true; document.body.classList.add('riding'); show(MOODS[S.zone].name, MOODS[S.zone].en, true); }

  setShadows(); resize(); addEventListener('resize', resize);
  const n = terrain.update(S.t, off, 0, 1700); for (let i = n; i > 0; i -= 3) { terrain.update(S.t, off, 3, 1700); say('waiting for snow', .8 + .2 * (1 - i / n)); await tick(); }

  function step(dt) { const sub = Math.max(1, Math.ceil(dt / (1 / 90))); for (let i = 0; i < sub; i++) { clock += dt / sub; ride(dt / sub); } look(dt); terrain.update(S.t, off, 1, 1700); drift(dt, eye); if (wordT && clock > wordT) { wordT = 0; $('word').classList.remove('on'); } }
  let last = 0, acc = 0, cnt = 0, bad = 0, good = 0, manual = false;
  function frame(now) {
    if (manual) return; requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const raw = (now - last) / 1000 || 1 / 60, dt = Math.min(raw, .05); last = now; draw.shutter = clamp(.5 / 60 / dt * 1.5, .15, .9); pad(); renderer.info.reset(); step(dt); draw(); sound.tick({ speed: S.v, lean: S.lean, air: S.air, zone: S.zone });
    if (auto && raw < .5) { acc += raw; if (++cnt === 50) { const f = cnt / acc; cnt = acc = 0; bad = f < 38 ? bad + 1 : 0; good = f > 57 ? good + 1 : 0; const top = frame.cap ?? 3; if (bad >= 2 && level > 0) { frame.cap = level - 1; level--; bad = 0; setShadows(); resize(); label(); } else if (good >= 5 && level < top && (level < 2 || devicePixelRatio > 1)) { level++; good = 0; setShadows(); resize(); label(); } } }
  }
  step(1 / 60); draw(); document.body.classList.add('ready');
  // for the tests and for taking pictures: stop the clock and turn it by hand
  window.dreamSlope = { post, frame(dt) { manual = true; step(dt); draw(); }, S, R, input, info: renderer.info, terrain, lattice, hold() { manual = true; }, run(sec, dt = 1 / 30) { manual = true; for (let i = 0; i < Math.round(sec / dt); i++) step(dt); while (terrain.update(S.t, off, 4, 1700) > 0); }, shot(dt = 1 / 60) { manual = true; for (const s of casc) s.at.x = 1e9; renderer.info.reset(); shadows(eye); shadows(eye); draw.shutter = .75; for (let i = 0; i < 6; i++) { draw(); step(dt); } renderer.info.reset(); draw(); return { ...renderer.info.render }; }, begin };
  requestAnimationFrame(t => { last = t; frame(t); });
}
start();
