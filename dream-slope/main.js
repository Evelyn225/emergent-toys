import { support, clearBoard } from './contact.js';
import { stoop } from './stoop.js';
import * as THREE from './three.module.min.js';
import { clamp, lerp, smooth, damp, noise, hash2 } from './util.js';
import { CELL, ZONE, nave, centre, heading, ground as height, base, halfWidth, grade, railTop, flume, GAP, reseed, zoneOf, becoming } from './path.js';
import { buildFacades, buildNoise } from './textures.js';
import { Tilt } from './tilt.js';
import { U, INDOORS, cityMaterial, solidMaterial, trackMaterial, sprayMaterial, wakeMaterial, depthMaterial } from './shaders.js';
import { MOODS, DAY, DUSK, NIGHT, DAYLONG, EMBER, sky, Skies, carveMoon, backdrop } from './sky.js';
import { Lattice } from './lattice.js';
import { TURN } from './halls.js';
import { bareness, Terrain } from './terrain.js';
import { Snow } from './snow.js';
import { Nave } from './nave.js';
import { Alley, Halls } from './alley.js';
import { Tram } from './tram.js';
import { Tunnels } from './tunnel.js';
import { Gorge } from './gorge.js';
import { Ledge } from './ledge.js';
import { gorgeAt, ledgeAt, wayAt, wayX, within, LEDGE } from './byways.js';
import { Crossing } from './crossing.js';
import { Barrier } from './barrier.js';
import { Haze } from './haze.js';
import { Floods } from './flood.js';
import { Lifts } from './lift.js';
import { Plaza } from './plaza.js';
import { Annex } from './annex.js';
import * as TIDE from './tide.js';
import * as SUGAR from './sugar.js';
import { Yarn } from './yarn.js';
import * as HILL from './path.js';
import { viewmodel } from './people.js';
import { below, cloth, SIT } from './legs.js';
import { Glide, glance, Beat, even, spring } from './glide.js';
import { Rider, OUTFITS, stance, lie as lying } from './rider.js';
import { Comfy, COMFY } from './comfy.js';
import { Dress } from './dress.js';
import { bakeTowns, loadTowns } from './bake.js';
import { Ready } from './ready.js';
import { Held, ITEMS, FINISHES, labelOf, starter, nextFind as pick } from './items.js';
import { Ride } from './ride.js';
import { rest } from './tumble.js';
import { Post, focus } from './post.js';
import { passage, behind } from './follow.js';
import { gobos, Beams } from './beams.js';
import { Sound } from './audio.js';
import { Dream } from './dream.js';
import { Deck } from './player.js';
import { footing, KINDS } from './footing.js';

const CRASH = { glass: 'glass', pot: 'rock', wood: 'plank', metal: 'lamp', plastic: 'chair', car: 'vending' }; // what the things in the mall sound like when they go
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), canvas = $('view');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, comfy = new Comfy();
const tick = () => new Promise(r => setTimeout(r));

const LEVELS = [ // the picture is scaled to what the machine can do
  { px: .7, aa: 0, reach: 2200, lods: [40, 140, 400], sm: 1024 }, { px: .85, aa: 0, reach: 3000, lods: [50, 225, 580], sm: 2048 },
  { px: 1, aa: 2, reach: 3600, lods: [66, 320, 780], sm: 2048 }, { px: 1.5, aa: 4, reach: 4300, lods: [95, 460, 1050], sm: 2048 },
];
let level = Q.has('q') ? clamp(+Q.get('q') | 0, 0, 3) : 2, auto = !Q.has('q');

async function start() {
  reseed(Q.has('seed') ? +Q.get('seed') || 0 : 1 + Math.floor(Math.random() * 9000)); 
  const say = (s, p) => { $('load-bar').style.setProperty('--p', p); $('load-text').textContent = s; };
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch { $('load-text').textContent = 'This one needs WebGL 2, which this browser has switched off.'; return; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false; INDOORS.all = Q.has('t') || Q.has('show') || !renderer.extensions.has('KHR_parallel_shader_compile'); // see shaders.js
  canvas.addEventListener('webglcontextlost', () => location.reload());
  const towns = Q.has('ss') ? null : loadTowns();
  await Promise.allSettled([document.fonts.load('40px DreamSign', '夢'), document.fonts.load('40px DreamDot', '夢')]);
  say('painting windows', .02); await tick(); const ready = new Ready(renderer), cities = [cityMaterial(), cityMaterial(false, true)], moon = carveMoon(renderer); cities.forEach(m => ready.soon(m, true)); moon.mats.forEach(m => ready.soon(m)); /* the slowest first */
  U.uNoise.value = buildNoise(); const tex = await buildFacades(p => say('painting windows', .02 + p * .08)); for (const _ of gobos()) await tick(); U.uFacade.value = tex.facade; U.uRelief.value = tex.relief;
  const lattice = new Lattice(...cities); for (const p of lattice.build()) { say('building towns', .10 + p * .22); await tick(); }
  const views = await towns;
  if (views) [U.uPicA.value, U.uPicB.value] = views;
  else {
    const mat = cityMaterial(true);
    ready.soon(mat);
    while (!ready.has([mat])) { say('photographing them', .32); await tick(); }
    for (const p of bakeTowns(renderer, lattice.geo, +Q.get('ss') || (level < 2 || matchMedia('(pointer: coarse)').matches ? 2 : 4), mat)) { say('photographing them', .32 + p * .06); await tick(); }
  }
  while (!ready.has(moon.mats)) await tick();
  say('putting up the sky', .38); await tick(); const skies = new Skies(renderer, +Q.get('sky') || (level < 2 ? 1024 : 2048));
  ready.soon(skies.mat); const face = moon.draw(); let laid = 0, breath = performance.now(); const snowing = async () => { laid++; if (performance.now() - breath < 12) return; say('waiting for snow', .40 + .28 * (1 - Math.exp(-laid / 40))); await tick(); breath = performance.now(); }; await snowing();

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(80, 1, .3, 17000), bd = backdrop(face); cam.matrixAutoUpdate = true; scene.add(bd.group, lattice.scene.group, lattice.shadow.group); lattice.shadow.group.visible = false;
  const terrain = new Terrain(scene, true); for (const _ of terrain.make_()) await snowing(); ready.ask(scene); await snowing(); const other = new Rider(OUTFITS.ahead), rider = other.mesh; scene.add(rider);
  await snowing(); let lastSpin = 0; const self = new Rider(OUTFITS.you), ghost = self.mesh; ghost.visible = false; scene.add(ghost); // you, for your shadow
  terrain.lattice = lattice; // so that no tree stands in a street
  await snowing(); const vm = viewmodel(); for (const m of [self.material, other.material, vm.legs.material]) m.uniforms.uWear.value = cloth(OUTFITS.ahead); vm.root.traverse(o => { o.frustumCulled = false; }); vm.deck.traverse(o => { o.frustumCulled = false; }); vm.legs.traverse(o => { o.frustumCulled = false; }); scene.add(vm.root, vm.deck, vm.legs); const held = new Held(vm.root, (k, v) => sound.touch(k, v)), dress = new Dress(self, vm, held); { const was = dress.recall(); for (const k of ['outfit', 'board', 'charm']) if (Q.has(k)) was[k] = Q.get(k); dress.wear(was); }
  await snowing(); const post = new Post(renderer), sound = new Sound(), off = new THREE.Vector3(); for (const m of Object.values(post)) if (m?.isMaterial) ready.soon(m); const deck = new Deck(held, sound, { say: out => showing(out) }); sound.nap = on => deck.tape_?.nap(on);

  // ---- shadows: three nested squares, the far ones redrawn only when you have moved
  const depth = depthMaterial(), casc = [38, 210, 1050].map((r, i) => ({ r, c: new THREE.OrthographicCamera(-r, r, r, -r, 0, r * 2 + 2600), m: [U.uSM0, U.uSM1, U.uSM2][i].value, u: [U.uShadow0, U.uShadow1, U.uShadow2][i], step: [0, 14, 60][i], at: new THREE.Vector3(1e9, 0, 0), sun: new THREE.Vector3() }));
  let spare = null, half = null; const target = () => { const n = LEVELS[level].sm, d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; const t = new THREE.WebGLRenderTarget(n, n, { depthTexture: d }); renderer.initRenderTarget(t); return t; }, bin = t => { t?.depthTexture.dispose(); t?.dispose(); };
  const setShadows = () => { half = null; bin(spare); spare = target(); for (const s of casc) { bin(s.t); s.t = target(); s.u.value = s.t.depthTexture; s.at.x = 1e9; } };
  const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), tmp = new THREE.Vector3(), rgt = new THREE.Vector3(), up = new THREE.Vector3();
  // The big ones are drawn into a spare in two goes, buildings one frame and ground the next, and swapped in when finished
  function shadows(eye) {
    if (hall.inside < 1 || Math.min(S.t - hall.now.from, hall.now.to - S.t) < 45) cast(0, eye, 3); /* further in than that there is no sun to block */ if (half) { const i = half; half = null; cast(i, eye, 2); flip(i); return; }
    let busy = false; for (const i of [1, 2]) { const s = casc[i], cold = s.at.x > 1e8, f = tmp.copy(eye); f.z -= s.r * .55; if (cold) { cast(i, eye, 3); flip(i); } else if (!busy && (s.at.distanceTo(f) >= s.step || s.sun.distanceTo(U.uSun.value) >= .012 * i)) { busy = true; cast(i, eye, 1); half = i; } }
  }
  function flip(i) { const s = casc[i], t = s.t; s.t = spare; spare = t; s.u.value = s.t.depthTexture; s.m.copy(s.next); }
  cast.sun = new THREE.Vector3();
  function cast(i, eye, part) { wool.shade(true); plaza.shade(true); gorge.shade(true); ledge.shade(true); annex.shade(true); hall.shade(true); bores.shade(true); haze.group.visible = false; const lit_ = lamps_.group.visible; lamps_.group.visible = false; lifts.shade(true); const ray_ = beams.mesh.visible; beams.mesh.visible = false; cast_(i, eye, part); lifts.shade(false); beams.mesh.visible = ray_; lamps_.group.visible = lit_; haze.group.visible = true; bores.shade(false); hall.shade(false); annex.shade(false); ledge.shade(false); gorge.shade(false); plaza.shade(false); wool.shade(false); }
  function cast_(i, eye, part) { // part 1: aim, and the buildings. part 2: everything else
    const s = casc[i];
    if (part & 1) {
      const f = tmp.copy(eye); f.z -= s.r * .55; s.at.copy(f); if (cast.sun.distanceTo(U.uSun.value) > .006) cast.sun.copy(U.uSun.value); /* in small steps, or the edges would crawl */ s.sun.copy(U.uSun.value); s.c.position.copy(f).addScaledVector(cast.sun, s.r + 1300); s.c.lookAt(f); s.c.updateMatrixWorld();
      const px = 2 * s.r / LEVELS[level].sm; rgt.setFromMatrixColumn(s.c.matrixWorld, 0); up.setFromMatrixColumn(s.c.matrixWorld, 1); // whole texels, so edges don't crawl
      const a = s.c.position.dot(rgt), b = s.c.position.dot(up); s.c.position.addScaledVector(rgt, Math.round(a / px) * px - a).addScaledVector(up, Math.round(b / px) * px - b); s.c.updateMatrixWorld(); s.c.updateProjectionMatrix();
      (s.next ??= new THREE.Matrix4()).copy(bias).multiply(s.c.projectionMatrix).multiply(s.c.matrixWorldInverse.copy(s.c.matrixWorld).invert()); if (!i) s.m.copy(s.next);
      if (i) lattice.fill(lattice.shadow, f, off, null, i === 1 ? 700 : 1500, i === 1 ? [-1, 200, 700] : [-1, -1, -1]);
    }
    const hide = [bd.group, dream.giants, lattice.scene.group, vm.root, vm.deck, vm.legs, tracks.mesh, spray.mesh, flakes.mesh, wake_, ...(snow.patch ? [snow.patch] : [])], ground = !!(part & 2), wasRider = rider.visible, kumo = dream.spider.group.visible; dream.spider.group.visible = kumo && ground; for (const o of hide) o.visible = false; if (!i && !chase) { vm.deck.visible = true; vm.under.visible = false; } lattice.shadow.group.visible = i > 0 && !!(part & 1); terrain.group.visible = ground; rider.visible = ghost.visible = false;
    for (const q of terrain.all) q.visible = q.count > 0 && (i < 2 ? true : !q.near);
    const limp = terrain.debris.dolls.filter(d => d.mesh.visible); for (const d of limp) d.mesh.visible = false;
    scene.overrideMaterial = depth; renderer.setRenderTarget(i ? spare : s.t); if (part & 1) renderer.clear(); renderer.render(scene, s.c); scene.overrideMaterial = null; renderer.autoClear = false; /* or each of these would wipe out all that is in it already */ if (ground && i < 2) for (const q of [other, self, ...limp]) if (q !== other || wasRider) { const m = q.mesh; m.visible = true; m.material = q.depth; renderer.render(m, s.c); m.material = q.material; }
    renderer.autoClear = true; for (const d of limp) d.mesh.visible = true; dream.spider.group.visible = kumo; for (const o of hide) o.visible = true; wake_.visible = !!wake_.on; terrain.group.visible = true; rider.visible = wasRider; vm.under.visible = true; lattice.shadow.group.visible = false; ghost.visible = chase; vm.root.visible = !window.dreamSlope?.view; vm.deck.visible = vm.legs.visible = vm.root.visible && !chase; for (const q of terrain.all) q.visible = q.count > 0;
  }

  // how much the ground there gives: snow does, and nothing else. And under you, who may be up on the rails, or in a tunnel, where it has only blown in at the ends
  const gives = (x, t) => 1 - smooth(.15, .6, bareness(x, t));
  const soft = () => { const n = S.under, e = n && (S.t > n.to ? S.t - n.to : n.from - S.t), up = support(S); return n ? 1 - smooth(4, 14, Math.min(e, HILL.BORE - e)) : up && up(S.x, S.t) > S.y + .04 ? 0 : gives(S.x, S.t); };
  // and what it is, for the sound of it. ?on=wood, and so on, and it is that wherever you go. down: you have just landed, and caught: you have just got on to something to grind. What that is is only known once the step is over
  const under = { of: 'snow', bare: 0, wet: 0, down: null, caught: false }, only = KINDS.includes(Q.get('on')) && Q.get('on'), hear = () => { footing(S, soft(), under); if (only && !S.grind) { under.of = only; under.bare = only === 'snow' ? 0 : 1; under.wet = 0; } const o = under.down; under.down = null; if (o) sound.land(o.hit, o.bad, under); if (under.caught) { under.caught = false; if (under.of !== 'steel' && sound.grounds?.has(under.of)) sound.land(5, false, under); else sound.clank(); }
    sound.tick({ on: under, grind: S.grind, chute: S.way && S.way.kind !== 'fair' ? S.air || S.grind ? .4 : 1 : 0, boost: S.boosting, speed: S.v, powder: S.roof || S.way ? 0 : S.soft, lean: S.lean, slip: Math.abs(S.th - S.dir), skid: Math.max(S.skid, (S.spill?.down || 0) * .8), air: S.air, zone: S.zone, hall: Math.max(hall.inside, bores.within * .8, plaza.inside || 0, annex.inside * .7), plaza: plaza.inside || 0, mill: dream.mills, fair: dream.fairs }); };
  // ---- the cut a board leaves: one for you, one for whoever is in front
  const tracks = (() => {
    const N = 420, g = new THREE.BufferGeometry(), P = new Float32Array(N * 2 * 2 * 3), I3 = new Float32Array(N * 2 * 2 * 3), idx = [], lines = [0, 1].map(k => ({ k, head: 0, n: 0, last: null, len: 0 }));
    for (const k of [0, 1]) for (let i = 0; i < N; i++) { const a = (k * N + i) * 2, b = (k * N + (i + 1) % N) * 2; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('info', new THREE.BufferAttribute(I3, 3)); g.setIndex(idx); const mesh = new THREE.Mesh(g, trackMaterial()); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh);
    const drop = (k, x, t, w, a) => { const l = lines[k]; if (l.last && Math.hypot(x - l.last[0], t - l.last[1]) < .45) return; const dx = l.last ? x - l.last[0] : 0, dt = l.last ? t - l.last[1] : 1, q = Math.hypot(dx, dt) || 1, nx = dt / q, nt = -dx / q; l.len += q; if (q > 8) a = 0; else if (a) a *= gives(x, t); l.last = [x, t]; const o = (k * N + l.head) * 2; for (const s of [0, 1]) { const m = s ? w : -w, X = x + nx * m, T = t + nt * m, i = (o + s) * 3; P[i] = X - off.x; P[i + 1] = height(X, T) + .025 - off.y; P[i + 2] = -T - off.z; I3[i] = s * 2 - 1; I3[i + 1] = a; I3[i + 2] = l.len % 1000; } const nx2 = (k * N + (l.head + 1) % N) * 2; I3[nx2 * 3 + 1] = I3[nx2 * 3 + 4] = 0; l.head = (l.head + 1) % N; g.attributes.position.needsUpdate = g.attributes.info.needsUpdate = true; };
    // keep the join between newest and oldest from being drawn right across the hill
    return { mesh, drop, shift(d) { for (let i = 0; i < P.length; i += 3) { P[i] -= d.x; P[i + 1] -= d.y; P[i + 2] -= d.z; } g.attributes.position.needsUpdate = true; }, seam() { for (const k of [0, 1]) { const h = lines[k].head, a = (k * N + h) * 6, b = (k * N + (h + N - 1) % N) * 6; for (let i = 0; i < 6; i++) P[a + i] = P[b + i]; } } };
  })();

  // snow that gives: how a board sits in it, and what it leaves
  const snow = new Snow(renderer, scene), loose = (x, t) => HILL.powder?.(x, t) ?? 0; let struck = 0; snow.cut0 = snow.felt = 0; const stamps = (snow.draws || []).flatMap(d => ready.ask(d.s));
  const carve = () => {
    const fall = S.spill?.down || 0, e = clamp(S.edge ?? S.lean, -1, 1), K = Math.max(fall * .5, Math.min(1, S.skid)), a = fall > .5 ? Math.PI / 2 : S.dir - S.th + S.skew, on = !S.air && !S.grind && !S.way && !S.roof && S.v > .2, hold = on ? soft() : 0, sink = S.sink ?? loose(S.x, S.t) * .5, deep = (.022 + sink + .055 * Math.abs(e) * (1 - K) + .075 * K) * hold, heap = q => deep * (.30 + .95 * Math.max(0, q) + .35 * K);
    snow.cut0 = on ? deep : 0; snow.sweep(0, S.x, S.t, on && deep > .008, (.135 * Math.abs(Math.cos(a)) + .72 * Math.abs(Math.sin(a))) * (1 - .4 * Math.abs(e) * (1 - K)), deep, heap(-e), heap(e), .62 * Math.abs(Math.cos(a)) + .1);
    if (S.hit > struck + .12 && !S.air && !S.way && !S.roof) snow.crater(S.x + Math.sin(S.dir) * .2, S.t + Math.cos(S.dir) * .2, .42 + .35 * S.hit, (.04 + .15 * S.hit + sink) * hold); struck = S.hit;
    const up = R.y > height(R.x, R.t) + .05, d2 = up ? 0 : (.03 + loose(R.x, R.t) * .45 + .06 * Math.abs(R.lean)) * gives(R.x, R.t); snow.sweep(1, R.x, R.t, d2 > .008, .14 + .10 * Math.abs(R.lean), d2, d2 * (.3 + Math.max(0, -R.lean)), d2 * (.3 + Math.max(0, R.lean)), .4);
  };

  const points = (n, kind) => { const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), D = new Float32Array(n * 4); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('dat', new THREE.BufferAttribute(D, 4)); const m = new THREE.Points(g, sprayMaterial()); m.frustumCulled = false; m.renderOrder = 2 + kind; scene.add(m); return { mesh: m, P, D, n, g }; };
  const spray = Object.assign(points(3000, 0), { v: new Float32Array(9000), life: new Float32Array(3000), kind: new Uint8Array(3000), max: new Float32Array(3000).fill(1), a: new Float32Array(3000).fill(1), i: 0 }), flakes = points(1500, 1);
  const wake_ = (() => { const g = new THREE.BufferGeometry(), P = [], L = [], I = [], nx = 36, ny = 12; for (let l = 0; l < 3; l++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const o = P.length / 3; P.push(i / nx * 2 - 1, j / ny, 0); L.push(l); if (i < nx && j < ny) I.push(o, o + 1, o + nx + 1, o + 1, o + nx + 2, o + nx + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('layer', new THREE.Float32BufferAttribute(L, 1)); g.setIndex(I); const m = new THREE.Mesh(g, wakeMaterial()); m.frustumCulled = false; m.renderOrder = 2; m.run = 0; scene.add(m); return m; })();
  // three sorts of thrown snow: grains (1) that fly like stones, clumps (0) that tumble and break up, and mist (2) that hangs and goes with the wind. And sparks (3), which fly like the grains
  const puff = (x, y, z, vx, vy, vz, size, life, alpha = 1, kind = 0) => { const s = spray, i = s.i = (s.i + 1) % s.n; kind = +kind; const hot = kind === 3; if (hot) kind = 1; s.kind[i] = kind; s.P[i * 3] = x; s.P[i * 3 + 1] = y; s.P[i * 3 + 2] = z; s.v[i * 3] = vx; s.v[i * 3 + 1] = vy; s.v[i * 3 + 2] = vz; s.life[i] = s.max[i] = life; s.D[i * 4 + 1] = size; s.a[i] = alpha; s.D[i * 4 + 2] = hot ? 1.5 : kind === 1 ? .75 : Math.random() * .45; s.D[i * 4 + 3] = size; };
  const bed = { x: 0, y: 0, z: 0, gx: 0, gz: 0 }; // the ground near you as a flat sheet: near enough for snow to land on
  function drift(dt, eye, vel) {
    snow.update(S.x, S.t, off);
    { const h = (annex.wave?.wet ? HILL.height : height)(S.x, S.t); bed.x = S.x - off.x; bed.y = h - off.y; bed.z = -S.t - off.z; bed.gx = clamp((height(S.x + 1.2, S.t) - height(S.x - 1.2, S.t)) / 2.4, -1, 1); bed.gz = clamp((height(S.x, S.t - 1.5) - height(S.x, S.t + 1.5)) / 3, -1, 1); }
    const s = spray, WX = .9 + .5 * Math.sin(clock * .7), WZ = .5; for (let i = 0; i < s.n; i++) {
      const p = i * 3, q = i * 4; if (s.life[i] <= 0) { s.D[q] = 0; continue; } s.life[i] -= dt; const kind = s.kind[i], g = Math.exp(-[2.4, .5, 3.4][kind] * dt), w = [.35, .05, 1][kind];
      s.v[p] = WX * w + (s.v[p] - WX * w) * g; s.v[p + 2] = WZ * w + (s.v[p + 2] - WZ * w) * g; s.v[p + 1] = s.v[p + 1] * g - [6.2, 9.8, .9][kind] * dt; for (let a = 0; a < 3; a++) s.P[p + a] += s.v[p + a] * dt;
      const floor = bed.y + bed.gx * (s.P[p] - bed.x) + bed.gz * (s.P[p + 2] - bed.z) + .01; if (s.P[p + 1] < floor) { s.P[p + 1] = floor; s.v[p] *= .3; s.v[p + 2] *= .3; s.v[p + 1] = 0; if (kind !== 2) s.life[i] = Math.min(s.life[i], .12); } // it settles, and is part of the hill again
      const left = Math.max(0, s.life[i]), u = 1 - left / s.max[i]; s.D[q] = Math.min(1, u * 16) * (kind === 1 ? Math.min(1, left * 9) : kind ? (1 - u) * (1 - u) * .34 : (1 - u) * .80) * s.a[i]; s.D[q + 1] = s.D[q + 3] * (1 + [1.9, 0, 4.2][kind] * Math.sqrt(u));
    }
    s.g.attributes.position.needsUpdate = s.g.attributes.dat.needsUpdate = true;
    const f = flakes, B = 26, dust = 1 - .55 * Math.max(hall.roof, bores.within, plaza.inside, annex.inside) /* no snow falls indoors, only dust */, w = x => ((x % B) + B) % B; for (let i = 0; i < f.n; i++) { const a = hash2(i, 1) * B, b = hash2(i, 2) * B, c = hash2(i, 3) * B, h = hash2(i, 4), T = U.uTime.value; f.P[i * 3] = eye.x - B / 2 + w(a + T * .7 + Math.sin(T * .8 + i) * .4 - eye.x); f.P[i * 3 + 1] = eye.y - B / 2 + w(b - T * (.8 + h * .7) - eye.y); f.P[i * 3 + 2] = eye.z - B * .8 + w(c + T * .3 - eye.z); f.D[i * 4] = (.35 + .6 * h) * dust; f.D[i * 4 + 1] = (.018 + .028 * h) * (.4 + .6 * dust); f.D[i * 4 + 2] = 1; } f.g.attributes.position.needsUpdate = f.g.attributes.dat.needsUpdate = true;
  }

  const hall = new Halls(new Nave(scene), new Alley(scene)); await hall.build(snowing); const places = INDOORS.all ? [] : [hall.nave.group, hall.alley.group]; scene.remove(...places); /* they come in once they are ready: see Ready.indoors */ for (const k of ['uPane', 'uSigns']) renderer.initTexture(U[k].value); ready.ask(scene);
  const dream = new Dream(scene, (what, p) => { if (what === 'met') { S.white = calm ? .3 : .8; S.shake = .5; } else if (what === 'shift') { sound.shift(true); rumble(.5, .3, 400); } else if (what === 'train') sound.whistle(-p); else if (what === 'stomp') { const far = Math.hypot(p.x - S.x, p.y - S.y, p.t - S.t), k = clamp(1.15 - far / 190); sound.stomp(k * k); if (k > .55 && !calm) S.shake = Math.max(S.shake || 0, (k - .5) * .35); if (k > .6) rumble(k * .4, .1, 160); if (far < 260) for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, q = 3 + Math.random() * 8; puff(p.x - off.x + Math.cos(a), p.y - off.y + .3, -p.t - off.z + Math.sin(a), Math.cos(a) * q, 2 + Math.random() * 6, Math.sin(a) * q, .5 + Math.random() * 1.1, .8 + Math.random() * 1.1, .7); } } else { sound.shift(false); } }, lattice, true); for (const _ of dream.make(scene, lattice)) await snowing(); ready.ask(scene); ready.soon(dream.chutes.mat); ready.soon(dream.chutes.water); /* there may be no slide yet for a long way */

  for (const k of ['library', 'store', 'room']) { dream.solid.add(terrain.sets[k], { made: k === 'room' ? 'tile' : 'wood' }); for (const i of [0, 1]) dream.solid.add(terrain.sets[`cog${i}${k}`], { made: 'metal', spin: () => U.uTime.value * TURN[i] }); }
  // ---- riding. x is across, t along, th the angle off straight down
  const plaza = new Plaza(scene, dream.solid), annex = new Annex(scene, { tide: TIDE, sugar: SUGAR }); if (!INDOORS.all) { places.push(annex.group, plaza.group); scene.remove(annex.group, plaza.group); }
  const t0 = Math.max(60, +Q.get('t') || 96), S = new Ride(t0); Object.assign(S, { roll: 0, pitch: -.1, yaw: heading(t0), zone: -1 }); await snowing(); const tram = new Tram(scene, () => sound.toot()); S.tram = tram.way; await snowing(); const bores = new Tunnels(scene), haze = new Haze(scene); await snowing(); const gorge = new Gorge(scene); await snowing(); const ledge = new Ledge(scene); await snowing(); const beams = new Beams(scene), lamps_ = new Floods(scene), lifts = new Lifts(scene, dream, k => terrain.chunks.get(k)?.things || terrain.things(k)); dream.lifts = lifts.lines; await snowing(); const wool = new Yarn(scene); await wool.build(snowing); const cross = S.gate = tram.over = new Crossing((what, v) => { if (what === 'ding') sound.ding(v, cross.beat & 1); else sound.toot(); }), barrier = new Barrier(scene, cross, tram, haze.group); ready.ask(scene);
  const R = { t: t0 + 15, x: centre(t0 + 15), lean: 0, y: 0, vy: 0, crouch: .5, th: 0 }; R.y = height(R.x, R.t);
  { const go = t => { S.t = t; S.x = centre(S.t); S.y = height(S.x, S.t); S.th = S.dir = S.yaw = heading(S.t); R.t = S.t + 15; R.x = centre(R.t); R.y = height(R.x, R.t); }, now = (Q.get('show') || '').split(','); if (now.includes('plaza')) {
      go(HILL.plazaStart() - 250); // on the run, with the whole of it ahead of you
    }
    if (now.includes('train')) dream.train.next = 1; if (now.includes('rainbow')) dream.nextBow = 1; if (now.includes('spider')) { dream.nextBig = 1; dream.show = true; } if (now.includes('park')) { const o = dream.park.first(); if (o) go(o.t - 560); } if (now.includes('moss')) { const o = dream.crescents.first(); if (o) go(o.t - 420); } if (now.includes('peak')) { const o = dream.peak.first(); if (o) go(o.t - 850); } if (now.includes('mill')) { const o = dream.mills.first(); if (o) go(o.t - 330); } if (now.includes('fair')) { const o = dream.fairs.first(); if (o) go(o.t - 330); } if (now.includes('lift')) { const o = lifts.lines.first(); if (o) go(o.t0 - 150); } if (now.includes('flood')) { let k = 3; while (!terrain.things(k).some(o => o.kind === 'flood')) k++; go(k * 48 - 130); } if (now.includes('hall')) { let k = 1; while (!HILL.rooms(k)) k++; go(k * CELL + 400 - 460); } for (const kind of ['yarn', 'sugar', 'tide']) if (now.includes(kind)) { let n; for (let t = 2100; (n = HILL.streetAt(t))?.kind !== kind; t += HILL.ZONE); go(n.from - 80); } if (now.includes('tram') || now.includes('tunnel')) { let n; for (let t = 100; !(n = HILL.tram(t)) || t > n.up; t += 100); go(n.up - 170); } if (now.includes('gorge')) { let n = 0; while (!gorgeAt(n * HILL.ZONE + 900)) n++; go(gorgeAt(n * HILL.ZONE + 900).from - 90); } if (now.includes('ledge')) { let g, t = 0; while (!(g = ledgeAt(t))) t += 300; go(g.from - 90); } if (now.includes('barrier')) { let c; for (let t = HILL.ZONE + HILL.OVER; !(c = HILL.crossing(t)); t += HILL.ZONE); go(c.t - 190); } for (const [q, al] of [['cathedral', false], ['alley', true]]) if (now.includes(q)) { let n; for (let t = 100; !(n = nave(t)) || n.alley !== al; t += 500); go(n.from - 190); } for (const [q, kind] of [['slide', ''], ['chute', 'mill'], ['coaster', 'fair']]) if (now.includes(q)) { const w = dream.ways.first(kind); if (w) go(w.c - 110); } } // ?show=train,rainbow,mill, for anyone who doesn't want to wait
  const input = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, pitch: 0, boost: 0, at: -99 }; let clock = 0, started = false, chase = false, arch = 0;
  S.solid = dream.solid; // what there is to land on out over the drop

  let opening = false; S.other = () => terrain.door(S.t, dream.sights(S.t));
  S.on = (what, o) => {
    if (what === 'fall') { sound.note(-2, .07); sound.note(-4, .06, .16); }
    else if (what === 'door') { sound.note(0, .08); sound.note(4, .05, .07); }
    else if (what === 'exit') { opening = o || 'door'; S.yaw = S.camYaw = S.dir; S.camY = S.y; S.slope = 0; R.t = S.t + 13; R.x = centre(R.t); R.y = height(R.x, R.t); R.vy = 0; fresh = true; }
    else if (what === 'free') { S.yaw = S.th; S.slope = 0; S.camY = S.y; R.t = Math.max(R.t, S.t + 13); fresh = true; sound.note(3, .06); }
    else if (what === 'wake') { S.yaw = S.th; S.slope = 0; R.t = S.t + 13; input.at = Math.min(input.at, clock - 5); fresh = true; }
    else if (what === 'smash' && o.o.kind === 'mall') { (o.o.home || plaza).smash(o.o, S, o.v); rumble(o.light ? .3 : .6, .3 + .5 * o.k, o.light ? 120 : 260); sound.smash(CRASH[o.o.sound], .35 + .5 * o.k + (o.light ? 0 : .2)); if (o.o.water) burst(60, 6); }
    else if (what === 'smash' && o.o.kind === 'loose') { o.o.by.knock(o.o, S, o.v); rumble(.25, .2 + .3 * o.k, 110); if (o.o.sound === 'wool') { sound.swish(); sound.note(5, .05); } else if (o.o.sound === 'folk') sound.smash('who', .4 + .5 * o.k); else sound.smash(CRASH[o.o.sound], .3 + .4 * o.k); }
    else if (what === 'smash') { terrain.debris.smash(o.o, S, o.v); terrain.laid = -1e9; rumble(o.light ? .3 : .6, .35 + .5 * o.k, o.light ? 140 : 260); sound.smash(o.kind, .4 + .6 * o.k); burst(o.light ? 12 : 30, 4); }
    else if (what === 'chips') { terrain.debris.chips(S.x, S.y, -S.t, o.nx, -o.nt, S, o.nx || o.nt ? 7 : 16); sound.smash('house', o.nx || o.nt ? .35 : .7); }
    else if (what === 'hop') { rumble(.4, .4, 160); burst(20, 4); }
    else if (what === 'bump') { rumble(.6, .5 + .5 * o.k, 260); sound.thump(.5 + .4 * o.k); burst(24 + 40 * o.k, 4.5); }
    else if (what === 'scrape') { sound.thump(.15 + .4 * o.k); burst(12, 3); if (o.soft && o.kind.startsWith('who')) dream.touch(S.x, S.y + 1, S.t); }
    else if (what === 'revert') { sound.swish(); burst(16, 2.6); }
    else if (what === 'leave') { if (o > 0) { sound.pop?.(Math.min(1, o / 8)); burst(14, 2); } }
    else if (what === 'deck') { rumble(.35, .4, 130); if (o) { sound.swish(); burst(40, 5); } else sound.thump(.3); }
    else if (what === 'chute') sound.note(6, .05); else if (what === 'ledge') { burst(26, 3.4); sound.swish(); }
    else if (what === 'roof') { sound.clank(); sound.note(5, .05); rumble(.3, .3, 120); } else if (what === 'alight') { sound.note(2, .06); sound.toot(); }
    else if (what === 'fifty') { words.trick([['50-50']], 0, 0); rumble(.2, .12, 70); }
    else if (what === 'grind') { under.caught = true; sound.note(4, .05); if (S.rim && S.grind < .01) { words.trick([['edge'], ['grind']], 0, 0); sound.note(6, .05, .07); rumble(.45, .3, 160); } }
    else if (what === 'grab') self.hold = o;
    else if (what === 'under' || what === 'near') { sound.note(3, .06); if (!S.air) words.trick([[what === 'under' ? 'limbo' : 'close'], ...(what === 'near' ? [['call']] : [])], what === 'near' ? o.pts : 150, 0); }
    else if (what === 'clip') { sound.smash('stake', .3); rumble(.3, .3, 140); }
    else if (what === 'arch') sound.note([0, 1, 2, 3, 4, 5, 4, 2][arch++ % 8], .07);
    else if (what === 'yarn') { sound.note(4, .05); sound.note(7, .035, .09); }
    else if (what === 'wipe') { rumble(.8, 1, 320); under.down = { hit: 11, bad: true }; sound.thump(.8); sound.sour(); burst(36, 5.5); words.trick([['いたっ'], ['wipeout']], 0, '', true); if (!chase) S.white = Math.max(S.white, calm ? .15 : .4); /* a face full of snow */ }
    else if (what === 'knock') { rumble(.3 * o, .7 * o, 130); sound.thump(.2 + .6 * o); burst(5 + 14 * o, 4.5); }
    else if (what === 'up') sound.swish();
    else if (what === 'land') { rumble(.3, o.bad ? .9 : Math.min(.7, .15 + o.air * .3), o.bad ? 280 : 140);
      if (o.hit > 1.5) { under.down = o; burst(24 + o.hit * 7, 3.4); }
      if (o.bad) { words.trick([['あぶない'], ['sketchy']], 0, '', true); sound.sour(); } else if (o.trick) { const n = o.words;
        const q = o.pts * (o.hit < 6 ? 1 : .6), mark = q >= 2200 ? 2 : q >= 900 ? 1 : 0; words.trick(n.map(w => [w]), o.pts, mark); sound.trick(S.combo, mark, n.length * .09 + .34); found(); }
    }
  };
  // finishes turn up as you score; what you have found is kept for next time
  const KEEP = 'dream-slope-finds'; try { const k = JSON.parse(localStorage.getItem(KEEP)); if (k?.finds?.length === 5) { k.finds.splice(3, 1); k.finish?.splice(3, 1); if (k.i > 2) k.i--; } // there used to be a snow globe
    if (Q.has('new')) throw 0; // ?new, to start again with nothing
    if (Array.isArray(k?.finds)) { const f = ITEMS.map((_, i) => [...new Set((k.finds[i] || []).filter(q => FINISHES[q]))].sort()); if (f.some(l => l.length)) { held.finds = f; held.finish = f.map((l, i) => l.includes(k.finish?.[i]) ? k.finish[i] : l[0] ?? 0); held.take(f[k.i]?.length ? k.i : held.following(0)); } else throw 0; } else throw 0; } catch { fresh_(); }
  function fresh_() { held.finds = starter(); held.finish = ITEMS.map(() => 0); held.take(held.following(0)); }
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify({ finds: held.finds, finish: held.finish, i: held.i })); } catch { /* it just won't be remembered */ } $('item').textContent = held.label; const n = held.finds.filter(f => f.length).length; $('toys').lastElementChild.textContent = `${n} of ${ITEMS.length}`; };
  if (Q.get('toy')) { const i = ITEMS.findIndex(d => d.name.includes(Q.get('toy').toLowerCase())); if (i >= 0) { held.finds[i] = FINISHES.map((_, q) => q).filter(q => !ITEMS[i].names || ITEMS[i].names[q]); held.take(i); } } // ?toy=cigarettes, to have one in hand, in every finish
  { let sure = 0; $('toys').onclick = () => { if (!sure) { sure = setTimeout(() => { sure = 0; keep(); }, 3500); $('toys').lastElementChild.textContent = 'start over?'; return; } clearTimeout(sure); sure = 0; fresh_(); finds = 0; nextFind = S.score + FIRST; keep(); }; } // twice, because it can't be undone
  const FIRST = 1500; let nextFind = FIRST, finds = 0; const found = () => { if (S.score < nextFind) return; nextFind = S.score + 1500 + ++finds * 1500; const got = pick(held.finds); if (!got) return; const [i, q] = got, made = !held.finds[i].length; held.finds[i].push(q); held.finds[i].sort(); held.take(i); held.wear(q); keep(); setTimeout(() => { held.inspect(); for (let b = 0; b <= q; b++) sound.note(b + 1, .07, b * .11); }, 2600); };
  // the tide (wave.js): what you hear of it, and what it throws up
  annex.hear = what => {
    if (what === 'strain') { sound.tide('creak'); rumble(.2, .2, 300); return; } if (what === 'burst') { sound.smash('glass', 1); sound.gum(1, 9); rumble(.7, .6, 500); if (!calm) S.shake = .3; return; } if (what === 'among') { words.trick([['gumball'], ['run']], 0, 1); sound.note(5, .06); sound.note(9, .05, .09); return; }
    if (what === 'creak' || what === 'groan') { sound.tide(what); rumble(.2, .2, 500); } else if (what === 'break') { sound.tide(what); rumble(.5, .6, 500); if (!calm) S.shake = .25; }
    else if (what === 'crash') { sound.tide(what); rumble(1, 1, 700); if (!calm) S.shake = .6; } else if (what === 'caught') { words.trick([['tide'], ['ride']], 0, 1); sound.note(4, .06); sound.note(7, .06, .09); } else if (what === 'out') { sound.tide(what); rumble(.6, .7, 400); burst(50, 6); }
  };
  annex.roll = g => { if (g.hops) { sound.gum(.5, 3); if (!S.air) S.boost = Math.min(1, S.boost + .012 * g.hops); rumble(.15, .1, 50); } if (g.knocks) sound.gum(Math.min(1, g.knocks / 14), Math.min(4, g.knocks)); };
  annex.spray = (w, from, dt) => {
    const rnd = (a, b) => a + (b - a) * Math.random(), some = n => Math.floor(n + Math.random()), at = (q, x, y, vx, vy, vt, ...o) => { const t = from + q; puff(centre(t) + x - off.x, base(t) + y - off.y, -t - off.z, vx, vy, -vt, ...o); };
    if (w.state < 2 && w.sag > .2) for (let i = some((20 + 90 * w.sag) * dt); i > 0; i--) at(w.at_ + rnd(-16, 10), rnd(-7, 7), w.top - 3.5 * w.sag, rnd(-.3, .3), -2, 0, rnd(.012, .04), 1.3, .9, 1);
    if (w.state === 1 && w.age > .3) for (let i = some(260 * dt); i > 0; i--) { const a = rnd(0, 6.28); at(w.at_ + Math.cos(a) * 5.5, Math.sin(a) * 7, rnd(2, 11), Math.sin(a) * 2.5, -6, Math.cos(a) * 2.5, rnd(.05, .24), .7, .8, i % 2 ? 1 : 0); }
    if (w.state !== 2) return; const near = Math.abs(w.w - S.t + from) < 60, first = w.run < .9;
    if (first) for (let i = some(900 * dt); i > 0; i--) { const a = rnd(0, 6.28), v = rnd(3, 13); at(w.at_ + Math.cos(a) * 4, Math.sin(a) * 5, rnd(.3, 2.4), Math.sin(a) * v, rnd(3, 11), Math.cos(a) * v, rnd(.06, .34), rnd(.5, 1.3), .9, i % 3); }
    if (near && w.big > .2) { const v = w.v; for (let i = some(150 * w.big * dt); i > 0; i--) at(w.w + rnd(6.5, 9), rnd(-6, 6), rnd(.1, .6), rnd(-1.5, 1.5), rnd(1, 4.5), v * rnd(.8, 1.15), rnd(.03, .16), rnd(.3, .6), .9, i % 2); // along the foot of it
      for (let i = some(190 * w.big * dt); i > 0; i--) { const sd = Math.random() < .5 ? -1 : 1; at(w.w + rnd(0, 15), sd * rnd(5.2, 7.2), rnd(5.4, 6.8) * w.big, -sd * rnd(.5, 3), rnd(-1, 2.2), v * rnd(.75, 1), rnd(.02, .13), rnd(.35, .8), .9, i % 2); } } // and off the lips
    if ((w.hiss = (w.hiss || 0) - dt) < 0) { w.hiss = .22; sound.tide('run', w.big * Math.max(0, 1 - Math.abs(w.w - S.t + from) / 70), w.tube); }
  };
  const look_at = () => { held.inspect(); wake(); }, swap = () => { const have = held.finds[held.i], n = have.indexOf(held.finish[held.i]); if (n < have.length - 1) held.wear(have[n + 1]); else { held.take(held.following()); held.wear(held.finds[held.i][0]); } keep(); held.inspect(0); wake(); }; $('item').onclick = swap; $('inspect').onclick = look_at;
  const burst = (n, q0) => { const dx = Math.sin(S.dir), dz = Math.cos(S.dir); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = 1 + Math.random() * q0; puff(S.x - off.x + dx * .7, S.y - off.y + .06, -S.t - off.z - dz * .7, Math.cos(a) * q + dx * S.v * .8, .6 + Math.random() * 2.6, Math.sin(a) * q - dz * S.v * .8, ...(i % 3 ? [.008 + Math.random() * .022, .4 + Math.random() * .5, .9, true] : [.10 + Math.random() * .18, .3 + Math.random() * .4, .4])); } };
  const near = () => { const a = near.at; if (!a || (a[0] - S.x) ** 2 + (a[1] - S.y) ** 2 + (a[2] - S.t) ** 2 > 400) { near.at = [S.x, S.y, S.t]; near.list = lattice.around(S.x, S.y, S.t); } return near.list; };
  let tip = 0;
  function ride(dt) {
    if (input.l || input.r || input.u || input.d || input.jump || input.boost || Math.abs(input.axis) > .05) { input.at = clock; input.mine = 1; } tram.way.update(dt, S); cross.update(dt, S, R); annex.tick(dt, S); const auto_ = clock - input.at > (input.mine ? 60 : 9); S.step(dt, input, { auto: auto_, clock, hits: dream.spider.hits.length || plaza.hits.length || annex.hits.length || wool.loose.hits.length || bores.loose.hits.length || dream.fairs.loose.hits.length ? terrain.hit.concat(dream.spider.hits, plaza.hits, annex.hits, wool.loose.hits, bores.loose.hits, dream.fairs.loose.hits) : terrain.hit, arches: cross.on_ ? [...terrain.arches, cross.bar] : terrain.arches, solids: near(), mirror: !chase }); const dir = [Math.sin(S.dir), Math.cos(S.dir)];

    // the one ahead keeps ahead, whatever you do. On the pipe with you behind them, they go down the slide too
    const on = R.way, gap_ = 8.2 + 2.2 * Math.sin(clock * .23) + (chase ? 5 : 0); if (!on && R.up && S.grind && S.tube) { const f = flume(R.t); if (f?.way && R.t > f.to - 2) { R.way = f.way; R.along = 0; R.tip = 0; } } if (on && !S.way && !(S.grind && S.tube) || on && R.along >= on.len) { R.way = null; if (R.along >= on?.len) { const q = on.at(on.len); R.t = q.t; R.x = q.x; R.y = q.y; } }
    if (R.way) { const w = R.way, to = S.way === w ? S.along + gap_ : R.along + S.v * dt; R.along += clamp(S.v + (to - R.along) * 1.4, 4, 50) * dt; const q = w.at(R.along, R.q ||= {}); R.tip = damp(R.tip, clamp(-q.k * S.v * S.v * .045 + .22 * Math.sin(clock * 1.3), -.6, .6), 3, dt); const l = Math.sin(R.tip) * 3.6; R.x = q.x + Math.cos(q.a) * l; R.t = q.t - Math.sin(q.a) * l; R.y = q.y + 3.6 * (1 - Math.cos(R.tip)); R.th = q.a; R.lean = damp(R.lean, -R.tip, 6, dt); R.vy = 0; R.up = true; R.crouch = damp(R.crouch, .45, 5, dt); }
    else { const gap = 8.2 + 2.2 * Math.sin(clock * .23) + Math.max(0, S.v - 24) * .35 + (chase ? 5 : 0), rv = S.v * Math.cos(S.dir) + (S.t + gap - R.t) * .9; R.t += Math.max(rv, 3) * dt; if (R.t - S.t > 60 || R.t < S.t + 4) R.t = damp(R.t, S.t + gap, 2, dt); { // where there are two ways down they take one, and sometimes that is how you find the other. If you take a different one they are waiting for you further down it
        const g = wayAt(R.t) || wayAt(S.t); if (!g) R.by = 0; else if (R.t < g.from + 16 || R.by === undefined) R.by = hash2(g.n + HILL.seed * 101, 340) < .4 ? 1 : 0; else if (S.t > g.from + 150 && S.t < g.to - 130 && !S.dream) { const mine = within(S.x, S.t) ? 1 : 0; if (mine !== R.by) { R.by = mine; R.t = S.t + 44; R.x = (mine ? wayX : centre)(R.t); R.y = height(R.x, R.t); R.vy = 0; } } }
      const lane = flume(R.t) || flume(R.t + 14) || flume(R.t + 28), pipe = flume(R.t), w = (R.lane = damp(R.lane ?? 1, lane ? 0 : 1, 3, dt)) * (1.9 * Math.sin(R.t * .061) + .7 * Math.sin(R.t * .137)), nx = (R.by ? wayX : centre)(R.t) + w, vx = (nx - R.x) / dt; R.x = nx; const th = Math.atan(clamp(vx / Math.max(rv, 3), -1.2, 1.2)); R.lean = damp(R.lean, clamp((th - R.th) / dt * 1.5, -1, 1), 6, dt); R.th = th; const rt = pipe ? railTop(R.t, pipe) : 0, rh = pipe && R.y > rt - 1.4 ? rt : height(R.x, R.t); R.up = pipe && R.y < rt + .1; const rf = R.vy - 9.8 * dt; if (R.y + rf * dt > rh + .06) { R.vy = rf; R.y += rf * dt; R.crouch = damp(R.crouch, .95, 7, dt); } else { if (R.vy < -4 && R.y - rh > .02) for (let i = 14 * gives(R.x, R.t); i >= 1; i--) puff(R.x - off.x, rh - off.y + .04, -R.t - off.z, Math.random() * 5 - 2.5, .2 + Math.random() * .7, -S.v * .85, .01 + Math.random() * .03, .4, .9, true); R.vy = clamp((rh - R.y) / dt, -20, 3); R.y = rh; { const under = stoop({ x: R.x, t: R.t, dir: R.th, v: S.v }), low = cross.low(R.t, S.v) || under > 0; R.stoop = damp(R.stoop || 0, under, under ? 18 : 9, dt); R.crouch = damp(R.crouch, low ? 1 : .35 + Math.abs(R.lean) * .5, low ? 14 : 5, dt); } } }

    // snow off the edges: as much as the board pushes out of its way
    const some = q => Math.floor(q) + (Math.random() < q % 1 ? 1 : 0), rnd = (a, b) => a + Math.random() * (b - a);
    if (!S.air && !S.grind && !S.way && !S.roof && S.v > .8) {
      const e = clamp(S.edge ?? S.lean, -1, 1), K = Math.max(S.spill?.down || 0, Math.min(1, S.skid)), sg = -Math.sign(e), v = Math.min(S.v, 34), sink = S.sink ?? loose(S.x, S.t) * .5, out = snow.cut0 * v * (.25 + 1.3 * Math.abs(e) + 1.5 * K) * (S.spill ? .2 : 1) /* not so much that you can't see yourself go over */, yaw = S.dir - S.skew, bx = Math.sin(yaw), bt = Math.cos(yaw), y0 = S.y - off.y, rx = dir[1], rt = -dir[0]; // out: roughly litres a hundredth of a second
      const throw_ = (n, kind) => { for (let i = some(n); i > 0; i--) {
        const q = rnd(-.72, .66), r = Math.random(), brake = Math.random() < K * 1.2, x = S.x + bx * q + (brake ? dir[0] * rnd(.12, .4) : rx * sg * .12), t = S.t + bt * q + (brake ? dir[1] * rnd(.12, .4) : rt * sg * .12);
        // on an edge it peels off to the outside of the turn and is left behind; on the brakes it is ploughed on ahead, low
        const f = brake ? v * rnd(.78, 1.04) : v * rnd(.35, .62) * (chase ? .7 : 1), side = brake ? -q * 2 + rnd(-1.2, 1.2) : sg * (.5 + v * .13 * Math.abs(e)) * rnd(.35, 1.2), up = brake ? .6 + r * r * (1.8 + v * .15) : (.4 + r * (.9 + v * .13)) * (.35 + .75 * Math.abs(e)) * (chase ? .75 : 1), k = kind === 2 ? .75 : 1;
        puff(x - off.x, y0 + (height(x, t) - S.y) + .03, -t - off.z, (dir[0] * f + rx * side) * k, up * k, -(dir[1] * f + rt * side) * k, ...(kind === 1 ? [rnd(.006, .020), .35 + r * .5, .9] : kind ? [rnd(.18, .40), .5 + r * .9, 1.5] : [rnd(.05, .20), .32 + r * .5, 1.5]), kind); } };
      throw_(Math.min(out * 260, 480) * dt, 1); throw_(Math.min(out * 300, 620) * dt, 0); throw_(Math.min(out * 80, 150) * dt, 2);
    }
    if (S.roof?.it?.o.wet) for (const sd of [-1, 1]) for (let i = some((50 + 120 * Math.abs(S.lean)) * dt * S.v / 20); i > 0; i--) { const q = rnd(-.6, .5), r = Math.random(), c = Math.cos(S.dir), n = Math.sin(S.dir); puff(S.x - off.x + n * q + c * sd * .14, S.y - off.y + .05, -S.t - off.z - c * q + n * sd * .14, n * S.v * .62 + c * sd * rnd(.4, 2.6), .7 + r * r * 3.2, -c * S.v * .62 + n * sd * rnd(.4, 2.6), rnd(.008, .10), .3 + r * .4, .9, r < .7 ? 1 : 0); } // across a pool
    if (S.hit > snow.felt + .12 && !S.air && !S.way && !S.roof) { const n = Math.round((24 + 70 * S.hit) * soft()); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, p = rnd(.8, 3.4) * (.5 + S.hit), kind = i % 5 === 0 ? 2 : i % 2; puff(S.x - off.x + Math.cos(a) * .3, S.y - off.y + .04, -S.t - off.z + Math.sin(a) * .3, dir[0] * S.v * .72 + Math.cos(a) * p, rnd(.3, 1.6) * (.4 + S.hit), -dir[1] * S.v * .72 + Math.sin(a) * p, kind === 1 ? rnd(.007, .02) : kind ? rnd(.14, .28) : rnd(.05, .12), rnd(.4, 1), 1, kind); } } snow.felt = S.hit; // a ring of it, out along the ground
    if (S.way && S.grind) {} else if (S.way?.kind === 'fair' && !S.air) for (let i = some(80 * dt); i > 0; i--) puff(S.x - off.x, S.y - off.y + .05, -S.t - off.z, rnd(-1.5, 1.5), rnd(.2, 1.8), -S.v * .6, .04, .3); else if (S.way && !S.air) for (const sd of [-1, 1]) for (let i = some((50 + 170 * Math.abs(S.lean) * (S.lean * sd < 0 ? 1 : .2)) * dt * S.v / 20); i > 0; i--) { const q = rnd(-.6, .5), r = Math.random(), c = Math.cos(S.dir), n = Math.sin(S.dir); puff(S.x - off.x + n * q + c * sd * .14, S.y - off.y + .05, -S.t - off.z - c * q + n * sd * .14, n * S.v * .62 + c * sd * rnd(.4, 2.6), .7 + r * r * 3.2, -c * S.v * .62 + n * sd * rnd(.4, 2.6), r < .7 ? rnd(.008, .022) : rnd(.04, .12), .3 + r * .4, .9, r < .7 ? 1 : 0); } // water off both edges
    if (S.rim) { const c = Math.cos(S.dir), n = Math.sin(S.dir), g = S.climb || 0; for (let i = some(520 * dt); i > 0; i--) { const q = rnd(-.45, .1), w = rnd(-1.6, 2.8) * S.rim, v = S.v * rnd(.70, 1.02); puff(S.x - off.x + n * q, S.y - off.y + .03, -S.t - off.z - c * q, n * v + c * w, g * .7 + rnd(.4, 3.4), -c * v + n * w, rnd(.022, .020 + .075 * Math.random()), rnd(.2, .7), 1, 3); } } // sparks off the lip, thrown to the outside
    else if (S.grind) for (let i = 0; i < 3; i++) puff(S.x - off.x, S.y - off.y, -S.t - off.z, Math.random() * 3 - 1.5, Math.random() * 2, -S.v * .5, .05, .35);
    if (R.y <= height(R.x, R.t) + .1) { const L = Math.abs(R.lean), sg = -Math.sign(R.lean), out = (.10 + 1.1 * L * L) * (.5 + 2 * loose(R.x, R.t)) * gives(R.x, R.t) * Math.min(S.v, 28) / 20; for (const [kind, n] of [[1, 90], [0, 80], [2, 14]]) for (let i = some(n * out * dt); i > 0; i--) { const q = Math.random(); puff(R.x - off.x + sg * .12, R.y - off.y + .03, -R.t - off.z + (q - .2) * 1.1, sg * rnd(.4, 2.6) * L, .15 + q * q * (.3 + 1.1 * L), -S.v * rnd(.72, .90), kind === 1 ? rnd(.007, .02) : kind ? rnd(.10, .2) : rnd(.03, .09), kind === 2 ? .8 : .25 + q * .3, 1, kind); } } // off the edge that is dug in, low, and only a dusting when it isn't
    if (!S.air && !S.grind && !S.way && !S.roof) tracks.drop(0, S.x, S.t, .15 + .13 * Math.abs(S.lean) + .55 * Math.max(S.skid, S.spill?.down || 0), .9 * soft()); tracks.drop(1, R.x, R.t, .16 + .14 * Math.abs(R.lean), R.y > height(R.x, R.t) + .05 ? 0 : .9); tracks.seam(); carve();
  }

  // sticker lettering is a word three times over: a dark edge, a white one, and the colour. The last two are drawn from data-t (see style.css), so that is kept the same as the text
  { const copy = e => { if (!e.children.length && e.textContent) e.dataset.t = e.textContent; }, all = () => { copy($('score')); copy($('chain-n')); $('trick').querySelectorAll('b, .pts span, .pts em').forEach(copy); }, seen = new MutationObserver(all); for (const id of ['score', 'chain-n', 'trick']) seen.observe($(id), { childList: true, characterData: true, subtree: true }); }
  // ---- words
  // two places for them: a small plate for where you are, and a line for what you just did
  const STOPS = ['#2f74e0', '#35803f', '#e58aa8', '#7d53a8', '#f0b32c', '#157f86'], MARKS = [['良', 'good'], ['優', 'great'], ['秀', 'superb']];
  let hello = 0; const words = (() => {
    const until = {}, el = (tag, cls, text, ja) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (ja) e.lang = 'ja'; return e; };
    const put = (id, sec, ...kids) => { const w = $(id); w.classList.remove('on', 'off'); w.replaceChildren(...kids); void w.offsetWidth; w.classList.add('on'); until[id] = clock + sec; }, drop = id => { if (!until[id]) return; until[id] = 0; $(id).classList.replace('on', 'off'); };
    const roll = (e, from, to, ms, pre = '') => { const t0 = performance.now(), go = () => { const u = calm ? 1 : clamp((performance.now() - t0) / ms), v = Math.round(lerp(from, to, 1 - (1 - u) ** 3)); e.textContent = pre + v.toLocaleString('en'); if (u < 1 && e.isConnected && e.to === to) requestAnimationFrame(go); }; e.to = to; go(); };
    return { roll, drop,
      trick(parts, pts, mark, bad) { const box = el('div'), p = el('p'); parts.forEach(([w], i) => { const b = el('b', '', w); b.style.setProperty('--n', i); p.append(b, ' '); }); box.append(p); $('trick').style.setProperty('--n', parts.length); $('trick').classList.toggle('bad', !!bad); const kids = [box]; if (!bad && pts) { const l = el('div', 'pts'), v = el('span', '', '0'); l.append(v); if (S.combo > 1) l.append(el('em', '', `×${S.combo}`)); box.append(l); const s_ = el('div', 'seal', MARKS[mark][0], true); s_.append(el('small', '', MARKS[mark][1])); kids.push(s_); setTimeout(() => roll(v, 0, pts, 420), calm ? 0 : parts.length * 90 + 60); } put('trick', bad ? 1.6 : 2.5 + Math.max(0, parts.length - 4) * .2, ...kids); },
      place(z) { const m = MOODS[z]; document.documentElement.style.setProperty('--line', STOPS[z]); put('card', 2.6, el('i', 'no', z + 1), el('strong', '', m.name, true), el('span', 'en', m.en)); sound.arrive(); },
      tick() { if (hello && clock > hello) { hello = 0; this.place(S.zone); } for (const id in until) if (until[id] && clock > until[id]) drop(id); } };
  })();
  let hour0 = Q.has('hour') ? +Q.get('hour') || 0 : 9.6; const now = { fogA: new THREE.Color(), fogB: new THREE.Color(), zen: new THREE.Color(), tmp: new THREE.Color(), t: -1e9, gaze: new THREE.Vector3(.7, -.2, 0) };
  function mood() { // the time of day, in the colours of wherever you are; each place fades into the next over the last stretch before its border
    const p = S.t / ZONE, z = Math.floor(p), f = becoming(S.t), za = zoneOf(z), zb = zoneOf(z + 1), a = MOODS[za], b = MOODS[zb], h = S.hour = (hour0 + clock * 24 / DAYLONG) % 24, K = sky(h); S.night = K.night;
    const T = now.tmp, by = (to, i) => { to.setRGB(0, 0, 0); for (const [w, m] of [[1 - f, a], [f, b]]) for (const k of ['day', 'dusk', 'night']) if (K[k] * w) to.add(T.copy(m[k][i]).multiplyScalar(K[k] * w * (k === 'night' ? .55 : 1))); return to; }, all = (to, i, tint) => { to.setRGB(0, 0, 0).add(T.copy(DAY[i]).multiplyScalar(K.day)).add(T.copy(DUSK[i]).multiplyScalar(K.dusk)).add(T.copy(NIGHT[i]).multiplyScalar(K.night)); if (tint) to.multiply(T.copy(a.tint).lerp(b.tint, f)); return to; };
    by(now.fogA, 0); by(now.fogB, 1); by(now.zen, 2); { const g = K.day * K.dusk * 4; now.fogA.r += .15 * g; now.fogA.g += .03 * g; now.fogA.b -= .10 * g; [now.fogA, now.fogB, now.zen].forEach((c, i) => c.multiply(T.setRGB(1, 1, 1).lerp(EMBER[i], K.ember))); } U.uFogA.value.copy(now.fogA); U.uFogB.value.copy(now.fogB); all(U.uSkyCol.value, 1); all(U.uBounce.value, 2, 1); U.uSnowCol.value.copy(a.snow).lerp(b.snow, f); U.uFogD.value = lerp(a.fog, b.fog, f); U.uNight.value = K.night;
    if (K.sunny > 0) { U.uSun.value.copy(K.sun); U.uSunCol.value.copy(DUSK[0]).lerp(DAY[0], K.day).multiply(T.copy(a.tint).lerp(b.tint, f)).multiply(T.setRGB(1, 1, 1).lerp(EMBER[3], K.ember)).multiplyScalar(K.sunny); } else { U.uSun.value.copy(K.glow); U.uSunCol.value.copy(NIGHT[0]).multiplyScalar(K.moony); }
    skies.step(u => { u.uSun.value.copy(K.sunny > 0 ? K.sunAt : K.moon); u.uSkyH.value.copy(now.fogA); u.uSkyZ.value.copy(now.zen); u.uLow.value.copy(now.fogB); all(u.uCl.value, 3, 1); all(u.uCs.value, 4); u.uHow.value.set(lerp(a.mist, b.mist, f), lerp(a.whirl, b.whirl, f), lerp(a.aurora, b.aurora, f), K.night); }, Math.abs(S.t - now.t) > 700); now.t = S.t;
    { const u = bd.sky.material.uniforms, away = clamp((S.yaw + head.x) * .5, -1, 1), g = now.gaze; u.uSkyH.value.copy(now.fogA); u.uSkyZ.value.copy(now.zen); u.uSunAt.value.copy(K.sunAt); u.uSunny.value = K.sunny; u.uMoon.value.copy(K.moon); u.uMoonR.value = K.size;
      if (K.night < .02) g.set(.75, .1, 0); const k = 1 - Math.exp(-.35 * (clock - (now.c ?? clock))); now.c = clock; g.x += (lerp(.75, .20 + away * .5, K.open) - g.x) * k; g.y += (lerp(.1, -.42, K.open) - g.y) * k; g.z += (lerp(.08, 1, K.open) - g.z) * k; if (g.fresh !== 1) { g.fresh = 1; g.set(lerp(.75, .20, K.open), lerp(.1, -.42, K.open), lerp(.08, 1, K.open)); } u.uGaze.value.copy(g); } // it finds you, slowly, and then doesn't look away
    { const u = post.final.uniforms; u.low.value.copy(a.low).lerp(b.low, f); u.high.value.copy(a.high).lerp(b.high, f); } post.cut = lerp(2.6, 1.0, K.night);
    const zone = f > .5 ? zb : za; if (zone !== S.zone) { S.zone = zone; if (started) words.place(zone); } return lerp(lerp(a.exposure, b.exposure, f) * lerp(1.12, 1, K.day), 1.0, K.night);
  }

  // ---- camera, and the bits of you it can see
  const MID = .85, DOWN = .17, YUP = new THREE.Vector3(0, 1, 0), XAX = new THREE.Vector3(1, 0, 0), ZAX = new THREE.Vector3(0, 0, 1), MV = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), HIP = new THREE.Vector3(), inv2 = new THREE.Matrix4(), V1 = new THREE.Vector3(), eye = new THREE.Vector3(), fr = new THREE.Frustum(), vp = new THREE.Matrix4(), prev = new THREE.Matrix4(), inv = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'); const AT_ = {}, glide = new Glide(), beat = new Beat(); let fresh = true, sway = 0, showT = 4; const WH = { x: 0, y: 0, z: 0, wide: 1, zoom: 1, hide: false }, point = { x: 0, y: 0 }; addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !document.pointerLockElement) { point.x = e.clientX / innerWidth * 2 - 1; point.y = e.clientY / innerHeight * 2 - 1; } });
  // your head turns on its own: the mouse moves it, the board keeps going where it was going. Leave it alone and it comes back
  const head = { x: 0, y: 0, tx: 0, ty: 0, at: -9 }, turn = (dx, dy) => { head.tx = clamp(head.tx + dx, -2.8, 2.8); head.ty = clamp(head.ty + dy, -.50, 1.15); head.at = clock; point.x = clamp(point.x + dx * 1.5, -1, 1); point.y = clamp(point.y - dy * 1.5, -1, 1); };
  const digging = () => Math.sin(S.skew) * Math.cos(S.face) * 1.032; // how hard the uphill edge is held in the snow: the heels more than nothing, the toes less
  function look(dt) {
    if (clock - head.at > 2) { head.tx = damp(head.tx, 0, 2, dt); head.ty = damp(head.ty, 0, 2, dt); } if (P.on) { const k = Math.abs(head.tx) > 2 ? 11 : 5; head.vx = damp(head.vx || 0, (head.tx - head.x) * k, 14, dt); head.vy = damp(head.vy || 0, (head.ty - head.y) * k, 14, dt); head.x += head.vx * dt; head.y += head.vy * dt; } else { head.vx = head.vy = 0; head.x = damp(head.x, head.tx, 55, dt); head.y = damp(head.y, head.ty, 55, dt); } if (document.pointerLockElement) { point.x = damp(point.x, 0, 5, dt); point.y = damp(point.y, 0, 5, dt); }
    const ox = 0, oy = Math.floor(S.y / CELL) * CELL, oz = -Math.floor(S.t / ZONE) * ZONE; if (off.z !== oz || Math.abs(S.y - off.y - CELL / 2) > CELL * 1.2) { const d = new THREE.Vector3(ox, oy, oz).sub(off); off.set(ox, oy, oz); tracks.shift(d); for (let i = 0; i < spray.n; i++) { spray.P[i * 3] -= d.x; spray.P[i * 3 + 1] -= d.y; spray.P[i * 3 + 2] -= d.z; } const T = MV.makeTranslation(d.x, d.y, d.z); prev.multiply(T); for (const s of casc) { s.m.multiply(T); s.next?.multiply(T); s.at.sub(d); s.c.position.sub(d); s.c.updateMatrixWorld(); } }
    const dir = S.dir - S.jolt, ahead = 6 + S.v * .22, way = S.way && S.way.at(S.along + 5 + S.v * .30), dh = way ? way.g : S.roof ? S.roof.g : (even(S.x + Math.sin(dir) * ahead, S.t + Math.cos(dir) * ahead, dir, 2.5) - even(S.x, S.t, dir, 2.5)) / ahead, k = calm ? .4 : 1;
    /* you look through the turn, and lean into it */ glide.yaw.x = S.yaw; glide.update(dt, S, { pitch: clamp(Math.atan(dh) * .62 + (S.air ? clamp(S.vy * .012, -.16, .1) - .05 : 0), -.75, .3), yaw: way ? lerp(S.dir, way.a, .7) : started ? lerp(S.dir, S.th, .6) - S.jolt + S.lean * .05 * (S.air ? 0 : 1) : lerp(lerp(S.dir, S.th, .55), Math.atan2(R.x - S.x, R.t - S.t), .22), lean: (S.way ? -S.tip * .48 + S.lean * .05 : (S.grind || S.air ? .35 : 1) * S.lean * (.20 + .14 * smooth(8, 34, S.v))) * k, tall: 1.44 - S.crouch * .40 - S.duck * .34 - S.stoop * .50, side: S.lean * .24 * (S.air ? .3 : 1), fov: calm ? 0 : lerp(smooth(12, 48, S.v) * 15 + S.boosting * 7, glide.fov.x, comfy.still) }); S.pitch = glide.pitch.x; S.yaw = glide.yaw.x; S.roll = glide.lean.x; const floor = support(S), eyeY = glide.y, deckY = S.air || S.grind || S.way || S.roof ? S.y : even(S.x, S.t, dir, .42) - S.sink * soft();
    const up = glide.loft = damp(glide.loft || 0, S.air ? 1 : 0, S.air ? 9 : 14, dt), buzz = k * Math.min(S.v / 26, 1) * (1 - .9 * up), T = clock; { // you turn about your middle; your head sits a little behind the board so you can see it
      const all = S.spin + S.spun, over_ = S.flip + S.flipped, c = Math.cos(all), tall = glide.tall.x - glide.jar * .06, lie = S.way ? Math.atan(S.q.g) : S.roof ? Math.atan(S.roof.g) : grade(S.x, S.t, dir);
      S.slope = damp(S.slope ?? lie, S.way || S.roof ? lie : S.grind ? Math.atan2(S.vy, S.v) : S.air ? clamp(Math.atan2(S.vy, S.v) * .45, -.45, .14) : lie, S.air ? 3 : 13, dt); S.slid = damp(S.slid || 0, S.grind && !S.fifty ? 1.15 : 0, 8, dt);
      const room = eyeY + tall - deckY - S.grab * .12, over = glide.over = damp(glide.over || 0, S.air && !S.grab ? smooth(.95, 1.20, room) : 0, 8, dt); // with your legs stretched out you are right over the board; tucked up you sit back a little, or your knees would be in your face
      eye.set(0, tall - MID, lerp(SIT.eye, SIT.air, over)).applyAxisAngle(YUP, S.eyeTurn).applyAxisAngle(XAX, over_).applyAxisAngle(YUP, -S.yaw); eye.x += S.x - off.x; eye.y += eyeY - off.y + MID; eye.z += -S.t - off.z;
      const D = vm.deck, K = S.skid, dig = digging(), away = Math.max(0, -Math.sin(S.twist)) * K, edge = (S.way ? S.tip * .95 * (1 - up) * c : 0) - S.lean * lerp(.40, .12, up) * c * (1 - K) * (S.way ? .3 : 1) + .60 * Math.min(dig, dig * (1 - .8 * away)) /* looking back up the hill with your heels dug in, the full tilt would put your own chest in the way */ + noise(T * 34, 6) * .05 * K * Math.min(1, S.v / 14); D.quaternion.setFromEuler(E.set(S.slope + over_, -dir, 0)).multiply(Q1.setFromAxisAngle(YUP, S.dir - S.th + all - S.slid + S.twist + noise(T * 27, 2) * .035 * K * Math.min(1, S.v / 14))).multiply(Q1.setFromAxisAngle(ZAX, edge)); V1.set(0, -MID, 0).applyAxisAngle(XAX, over_).applyAxisAngle(YUP, -dir); D.position.set(S.x - off.x + V1.x, deckY - off.y + MID + V1.y + .035 + Math.abs(Math.sin(edge)) * .13 + S.grab * .12, -S.t - off.z + V1.z);
      if (K > .001) { const w = K * .22 + away * .26, cs = Math.cos(dir - all), sn = Math.sin(dir - all); D.position.x += sn * w; D.position.z -= cs * w; D.position.y += Math.sin(S.slope) * w * c; V1.set(0, 0, .16 * K).applyQuaternion(D.quaternion); D.position.add(V1); } // on the brakes you sit back over the uphill edge, with your feet only just ahead of you, and a bit further when it is your heels that you see
      { const w = wake_, k = Math.min(1, K) * smooth(.6, 8, S.v) * (S.air || K < .02 ? 0 : soft()), a = S.dir - S.th + S.skew - Math.PI / 2 * Math.sign(S.skew); w.on = k > .02; w.run += S.v * dt; const u = w.material.uniforms; u.uK.value = k; u.uRun.value = w.run % 1000; u.uHigh.value = (.16 + .46 * smooth(3, 30, S.v)) * (chase ? 1.9 : 1); w.position.set(S.x - off.x + Math.sin(S.dir) * .34, S.y - off.y + .01, -S.t - off.z - Math.cos(S.dir) * .34); w.quaternion.setFromEuler(E.set(lie, -S.dir, 0)).multiply(Q1.setFromAxisAngle(YUP, a * .8)); w.visible = w.on; }
      vm.under.material.uniforms.uDark.value = damp(vm.under.material.uniforms.uDark.value, S.air || S.grind || S.way || S.roof ? 0 : 1, S.air ? 14 : 30, dt);
    }
    comfy.update(dt, S, !chase); const still = 1 - comfy.still, nod = 1 - comfy.round; // nod: riding backwards you look down a little. Going round and round that would rock you
    eye.x += Math.cos(S.yaw) * glide.side.x; eye.z += Math.sin(S.yaw) * glide.side.x; eye.x += glide.px_.x; eye.z -= glide.pt_.x; if (S.spill) eye.y -= .40 * S.spill.down; cam.position.copy(eye);
    clearBoard(vm.deck, off, floor);
    { const D = vm.deck; D.updateMatrixWorld(true); inv2.copy(D.matrixWorld).invert(); V1.set(0, 0, -1).applyAxisAngle(YUP, S.spin + S.spun).applyAxisAngle(XAX, S.flip + S.flipped).applyAxisAngle(YUP, -S.yaw).transformDirection(inv2); vm.stand(below(HIP.copy(eye).applyMatrix4(inv2), V1), D); } // your legs, from wherever your head is down to the straps
    { const all = S.eyeTurn - head.x, c = Math.cos(all); cam.quaternion.setFromEuler(E.set(S.pitch + S.flip + S.flipped, -S.yaw, 0)).multiply(Q1.setFromAxisAngle(YUP, all)).multiply(Q1.setFromEuler(E.set(head.y - DOWN - S.skid * .20 * (1 + Math.min(0, head.y) * 2) + noise(T * 13, 4) * .006 * S.skid * k - .12 * nod * Math.min(1, 1 - c) * Math.max(0, 1 - Math.abs(head.x) * 2) - (glide.dip * .10 + S.duck * .16 - S.stoop * .07 - noise(T * 1.7, 5) * .006 * buzz - glide.jar * noise(T * 11, 8) * .045 * k) * still, noise(T * 1.3, 9) * .005 * buzz * still, (-S.roll * c + S.duck * .10 + S.stoop * .07 + noise(T * 1.5, 13) * .007 * buzz) * still + (S.spill ? S.spill.roll * (calm || comfy.level === 'strong' ? .25 : .8) : 0)))); }
    const turning = (S.eyeTurn - lastSpin) / Math.max(dt, .001); lastSpin = S.eyeTurn;
    const feet = S.roof ? S.y : height(S.x, S.t), g3 = S.grind && !S.roof ? railTop(S.t, HILL.sideRail(S.t, S.x, S.y) || HILL.railAt(S.t, S.x) || { off: 0, from: 0 }) : feet; ghost.position.set(S.x - off.x, S.y - off.y, -S.t - off.z); ghost.rotation.set(0, 0, 0); { // your own body: turned by its middle, not its feet
      const mid = .85, high = S.air && !S.way ? smooth(.7, 3, S.y - feet) : 0, to = S.way ? Math.atan(S.q.g) : S.roof ? Math.atan(S.roof.g) : S.grind ? S.slope : lying(S.x, S.t, dir, high, S.vy, S.v);
      const tilt = S.lie = damp(S.lie ?? to, to, S.air ? 6 : 16, dt); /* skimming over a bump the board stays with the snow: level it out and it looks like leaning on the tail */ const turn = S.dir - S.th - S.slid + S.spin + S.spun + S.twist, dig = digging(), c = Math.cos(S.spin + S.spun); /* riding backwards, your toes are on the other side */ stance(ghost.quaternion, { dir, tilt: tilt + S.flip + (S.spill ? S.spill.angle : S.flipped), turn, edge: (S.way ? S.tip * .8 - S.lean * .15 : -S.lean * .62 * (1 - S.skid)) * c + dig * (S.spill ? .2 : .42) + (S.spill?.roll || 0) }); if (S.air || S.spill || Math.abs(S.flipped) > .02) { V1.set(0, mid, 0).applyQuaternion(ghost.quaternion); ghost.position.y += mid - V1.y; ghost.position.x -= V1.x; ghost.position.z -= V1.z; } if (!S.spill) clearBoard(ghost, off, floor); self.pose(dt, { grind: S.grind, flipRate: S.flipV, load: S.load, crouch: S.crouch, lean: S.lean * (S.air ? .4 : 1) * c, skid: dig, air: S.air || S.grind ? 1 : 0, grab: S.grab, turn: S.air ? turning : S.skid * S.sideV * 1.5, way: turn, speed: S.v, tuck: input.u && !S.air ? 1 : 0, hit: S.hit, stoop: S.stoop, limp: S.spill?.limp, sat: S.spill?.sat });
      if (S.spill) { // down in the snow: whatever of you is lowest lies on it
        ghost.updateMatrix(); const g = S.roof?.g || 0, lift = rest(self.body(), ghost.matrix.elements, (X, Z) => { const x = X + off.x, t = -Z - off.z; return (floor ? floor(x, t) : S.way || S.grind ? S.y : S.roof ? S.y + g * ((t - S.t) * Math.cos(S.dir) + (x - S.x) * Math.sin(S.dir)) : height(x, t) - S.sink) - off.y; }); ghost.position.y += S.air ? Math.max(0, lift) : lift * S.spill.down; }
      ghost.visible = chase; }
    if (chase) { // behind and above, swinging a little wide in the turns
      const back = 3.9 + S.v * .035, yaw = S.camYaw = damp(S.camYaw ?? dir, dir, 4.5, dt), y = S.camY = clamp(damp(S.camY ?? eyeY, eyeY, S.air ? 7 : 12, dt), eyeY - 3, eyeY + 3), round = yaw + head.x, X = S.x - Math.sin(round) * back, T_ = S.t - Math.cos(round) * back; const at = behind(S, look.in = passage(S, look.in), X, T_, Math.max(y + 2.2 - head.y * back * .8, base(T_) - 60), { near: near(), hits: terrain.hit, tram: tram.way, solid: S.roof?.it || S.air && S.bail != null || plaza.inside ? dream.solid : null }, AT_, dt); eye.set(at.x - off.x, at.y - off.y, -at.t - off.z); cam.position.copy(eye); E.set((S.pitch - .075) * .8 * Math.cos(head.x) - .13 - .95 * at.over + head.y * .8 * (1 - .7 * at.over) + glide.jar * noise(T * 15, 8) * .045 * k, -round - S.lean * .05, -S.roll * .45); cam.quaternion.setFromEuler(E);
    }
    tram.update(dt, S, off, cam.position); barrier.update(dt, S, off, cam.position); bores.update(S, off, level); haze.update(S, off, level, terrain, lattice); lamps_.update(terrain.floods, S, off, level); lifts.update(dt, S, off); gorge.update(S, off, level); ledge.update(S, off, clock, level); beams.update(S, off, clock, hall.eye || 0, level, wayAt(S.t, 200)?.high ? ledge.shafts : gorge.shafts, annex.beams); wool.update(S, off, cam.position); vm.root.visible = true; vm.deck.visible = vm.legs.visible = !chase; U.uClear.value = chase ? 8 : 0;
    if (window.dreamSlope?.view) { const q = dreamSlope.view; eye.set(q[0] - off.x, q[1] - off.y, -q[2] - off.z); cam.position.copy(eye); cam.lookAt(q[3] - off.x, q[4] - off.y, -q[5] - off.z); vm.root.visible = vm.deck.visible = vm.legs.visible = false; }
    const asp = canvas.width / canvas.height, fov = (asp < 1 ? 80 : 72) + glide.fov.x; cam.fov = fov; cam.aspect = asp; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    vm.root.position.copy(cam.position); vm.root.quaternion.copy(cam.quaternion); sway = damp(sway, S.lean, 7, dt); const T_ = clock, c = (noise(T_ * 1.6, 33) * .010) * Math.min(S.v / 26, 1) * k; /* the hand has weight: it trails a turn and dips when you land */ glide.hx ??= { x: 0, v: 0 }; glide.hy ??= { x: 0, v: 0 }; spring(glide.hx, clamp(-glide.yaw.v * .030, -.035, .035), 9, dt); spring(glide.hy, clamp(glide.off.x * .07 - (S.air ? -.014 : 0) - glide.pitch.v * .02, -.045, .035), 11, dt); const wide = asp < 1 ? lerp(.62, 1, clamp((asp - .45) / .55)) : 1;
    // the hand: always there through your own eyes, only when it has something to show from behind
    { const fov = Math.tan(cam.fov * Math.PI / 360), small = .601 / fov; WH.wide = wide; WH.zoom = small * 1.6 * (asp < 1 ? 1.15 : 1); WH.x = (asp < 1 ? .13 : .235) * wide - sway * .012 + glide.hx.x; WH.y = (asp < 1 ? -.02 : -.062) + c * .6 - sway * .008 + glide.hy.x; WH.z = 0; WH.hide = chase;
      held.look[0] = damp(held.look[0], point.x * .55, 7, dt); held.look[1] = damp(held.look[1], point.y * .35, 7, dt); held.update(dt, WH, cam.position); dress.update(dt, S, cam); { const busy = (deck.open || held.t >= 0 && held.clip && held.clip.d - held.t > .35) && !S.down; pull = clamp(pull + clamp((busy ? 1 : 0) - pull, -dt / .55, dt / .40)); low = damp(low, S.air || S.v < 3 ? 0 : 1, 5, dt); } /* your eyes go to what's in your hand, and back to the hill just before it's done */ if (clock - input.at > 9 && clock > showT && started) { showT = clock + 8 + Math.random() * 7; held.inspect(); } if (deck.open && clock - input.at > 1) input.at = Math.min(input.at, clock - 61); /* with the player out you ride on by yourself, unless you steer */ deck.swing = -sway * .9 - glide.yaw.v * .5; deck.update(dt, cam, S.white); } // left alone, you fidget
    rider.position.set(R.x - off.x, R.y - off.y, -R.t - off.z); const over = R.y - height(R.x, R.t), pipe = R.up && !R.way && flume(R.t), high = R.up ? 0 : smooth(.7, 3, over), to = R.way ? Math.atan(R.q.g) : pipe ? Math.atan((railTop(R.t + .8, pipe) - railTop(R.t - .8, pipe)) / 1.6) : lying(R.x, R.t, R.th, high, R.vy, S.v); R.lie = damp(R.lie ?? to, clamp(to, -.6, .6), high ? 6 : 16, dt); stance(rider.quaternion, { dir: R.th, tilt: R.lie, turn: -R.lean * .25, edge: -R.lean * .62 }); other.pose(dt, { crouch: R.crouch, lean: R.lean, air: !R.up && over > .15 ? 1 : 0, way: 0, speed: S.v, stoop: R.way || over > .15 ? 0 : R.stoop });
  }

  // what you ride down in. The board and the charm that were made to go with it come along. Most times it is ready and waiting (see closet.js), and when it isn't the word for that is up first
  { const put = $('outfit').lastElementChild, show = () => { put.textContent = dress.names.outfit; }, on = (names, way) => { dress.wear(names); dress.remember(); show(); fresh = true; settle = 20; if (menu.open) dress.stock(way); }; show(); let busy = false;
    $('outfit').onclick = async e => { if (busy) return; const way = e?.detail < 0 ? -1 : 1, to = dress.along(way); if (!dress.ready(to)) { busy = true; put.textContent = 'changing'; await dress.fetch(to); busy = false; } on(to, way); };
    dress.closet.send = (part, o) => { if (!document.body.classList.contains('ready')) return; if (part === 'cloth') renderer.initTexture(o); else ready.send(new THREE.Mesh(o, { rider: self, legs: vm.legs, arm: dress.arm }[part].material), cam, post.scene); }; }
  const HELP = 'dream-slope-assist', setHelp = v => { S.assist = v; if (!v) S.keep = 0; $('assist').lastElementChild.textContent = v ? 'on' : 'off'; }; try { setHelp(localStorage.getItem(HELP) === '1'); } catch { setHelp(false); } /* off, unless you have asked for it */ $('assist').onclick = () => { setHelp(!S.assist); try { localStorage.setItem(HELP, S.assist ? '1' : '0'); } catch { /* until the page closes */ } };
  const LAND = 'dream-slope-landing', setLand = v => { S.landing = v; $('landing').lastElementChild.textContent = v ? 'on' : 'off'; }; try { setLand(localStorage.getItem(LAND) === '1'); } catch { setLand(false); } $('landing').onclick = () => { setLand(!S.landing); try { localStorage.setItem(LAND, S.landing ? '1' : '0'); } catch { /* until the page closes */ } };
  const COMFY_ = 'dream-slope-comfy', LEVEL_ = Object.keys(COMFY), setComfy = v => { comfy.level = LEVEL_.includes(v) ? v : 'light'; $('comfy').lastElementChild.textContent = comfy.level; }; try { setComfy(localStorage.getItem(COMFY_)); } catch { setComfy(); } $('comfy').onclick = e => { setComfy(LEVEL_[(LEVEL_.indexOf(comfy.level) + (e?.detail < 0 ? -1 : 1) + LEVEL_.length) % LEVEL_.length]); try { localStorage.setItem(COMFY_, comfy.level); } catch { /* until the page closes */ } };
  const BLUR = 'dream-slope-focus'; let deep = true, pull = 0, low = 1; const setDeep = v => { deep = v; $('focus').lastElementChild.textContent = v ? 'on' : 'off'; }; try { setDeep(localStorage.getItem(BLUR) !== '0'); } catch { setDeep(true); } $('focus').onclick = () => { setDeep(!deep); settle = Math.max(settle, 2); try { localStorage.setItem(BLUR, deep ? '1' : '0'); } catch { /* until the page closes */ } };
  function resize() { const L_ = LEVELS[level], pr = Math.min(devicePixelRatio || 1, L_.px > 1 ? L_.px : 1) * Math.min(1, L_.px), w = Math.max(2, Math.round(innerWidth * pr)), h = Math.max(2, Math.round(innerHeight * pr)); renderer.setPixelRatio(1); renderer.setSize(w, h, false); post.size(w, h, L_.aa); for (const p of [spray, flakes]) p.mesh.material.uniforms.uPix.value = post.h * .62; fresh = true; settle = 20; }
  function draw() {
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); hall.update(S, off, eye, vp); { const k = S.t < 0 ? 0 : Math.max(hall.dim, bores.within * .8, (plaza.inside || 0) * .5, annex.inside * .32); hall.eye = fresh ? k : damp(hall.eye ?? k, k, k > (hall.eye ?? k) ? 1.1 : 3.2, draw.dt ?? 1 / 60); } const exposure = mood() * lerp(1, lerp(2.3, 1.7, U.uNight.value), hall.eye); /* your eyes take a moment to get used to it, both ways */ annex.mood(); dream.tint(); U.uTime.value = clock % 3600; shadows(eye);
    inv.copy(vp).invert(); { const w = plaza.sealed ? plaza.outside(vp, off) : hall.outside(vp, off); fr.setFromProjectionMatrix(w || vp); if (!w) fr.planes[0].constant = -1e9; } const L_ = LEVELS[level]; const veil = annex.veil(vp, inv, eye, off); lattice.fill(lattice.scene, eye, off, veil.on ? { intersectsSphere: b => fr.intersectsSphere(b) && veil.shows(b) } : fr, L_.reach, L_.lods, 74 / cam.fov); lattice.ahead(eye, off, L_.reach);
    bd.sky.material.uniforms.uInv.value.copy(inv); { const e = new THREE.Matrix4().extractRotation(cam.matrixWorld).multiply(cam.projectionMatrixInverse); bd.sky.material.uniforms.uInv.value.copy(e); }
    bd.land.position.set(eye.x, eye.y - 1350, eye.z); bd.land.material.uniforms.uLand.value.set(off.x, ((off.z % 36e4) + 36e4) % 36e4);
    const j = post.frame = (post.frame + 1) % 16, hal = (i, b) => { let f = 1, r = 0; for (i++; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r - .5; }, jx = hal(j, 2) * 2 / post.w, jy = hal(j, 3) * 2 / post.h; cam.projectionMatrix.elements[8] += jx; cam.projectionMatrix.elements[9] += jy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    renderer.setRenderTarget(post.scene); renderer.clear(); renderer.render(scene, cam);
    post.goggles = comfy; post.render({ proj: cam.projectionMatrixInverse, fresh, haze: U.uFogD.value, inv, prev: fresh ? vp : prev, blur: calm ? 0 : draw.shutter ?? 1, seed: (clock * 61) % 97, clock, dt: draw.dt, exposure, cut: lerp(1.5, .62, U.uNight.value), white: S.white, focus: focus({ fidget: pull * pull * (3 - 2 * pull), ground: low, on: deep }), taps: level ? 34 : 18, prime: !started && !document.body.classList.contains('ready') }); prev.copy(vp); fresh = false;
  }

  // ---- keys, touch, a pad if there is one
  const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ShiftLeft: 'boost', ShiftRight: 'boost' };
  const wake = () => { input.at = clock; if (!started) begin(); sound.start(); }, letGo = () => { if (input.jump) input.pop = 1; input.jump = 0; };
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (menu.open) { const d = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 }[e.code], q = { ArrowRight: 1, KeyD: 1, ArrowLeft: -1, KeyA: -1 }[e.code]; if (d) move(d); else if (q) nudge(q); else if (e.code === 'KeyP' && !e.repeat) menu.close(); else return; e.preventDefault(); return; } if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) { pause(); e.preventDefault(); } return; } if (KEY[e.code]) { input[KEY[e.code]] = 1; wake(); e.preventDefault(); } else if (e.code === 'Space') { if (e.target.closest?.('button')) return; if (!e.repeat) input.jump = 1; wake(); e.preventDefault(); } else if (e.code === 'KeyM') mute(); else if (e.code === 'KeyC') look_(); else if (e.code === 'KeyF') { if (!e.repeat) look_at(); } else if (e.code === 'KeyQ' || e.code === 'KeyE') swap(); else if (e.code === 'KeyI') { if (meter.isConnected) meter.remove(); else document.body.append(meter); } else if (e.code === 'KeyH') document.body.classList.toggle('bare'); else if (!started && !/^(Tab|Shift|Alt|Control|Meta|F\d)/.test(e.code) && !e.target.closest?.('button')) wake(); });
  addEventListener('keyup', e => { if (menu.open) return; if (KEY[e.code]) { input[KEY[e.code]] = 0; input.at = clock; } else if (e.code === 'Space') letGo(); }); addEventListener('blur', () => { input.l = input.r = input.u = input.d = input.jump = input.axis = input.boost = 0; });
  // one finger: sideways carves and spins, a flick up jumps, pulled down it brakes, and in the air up or down flips. A second finger boosts, or grabs in the air
  const lock = () => { try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here: holding the button down and dragging does the same */ } }; let locked = false, drag = false;
  document.addEventListener('pointerlockchange', () => { const had = locked; locked = document.pointerLockElement === canvas; document.body.classList.toggle('looking', locked); if (had && !locked) pause(); });
  canvas.addEventListener('mousedown', e => { drag = e.button === 0; }); addEventListener('mouseup', () => { drag = false; }); addEventListener('mousemove', e => { if ((locked || drag) && !menu.open && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) turn(e.movementX * .0024, -e.movementY * .0024); });
  const fingers = new Map(); canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { if (e.button === 0) { wake(); lock(); } return; } canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, trail: [[e.timeStamp, e.clientX, e.clientY]], now: e.clientY, rest: e.clientY, lead: !fingers.size, at: clock, popped: 0 }); wake(); if (fingers.size > 1 && !tilt.on) { if (S.air) input.jump = 1; input.boost = 1; } });
  canvas.addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (f) f.now = e.clientY; if (!f || !f.lead) return; const w = Math.min(150, innerWidth * .22); if (!tilt.on) input.axis = clamp((e.clientX - f.x) / w, -1, 1); input.at = clock; if (S.air) { if (f.popped && S.air < .3) { f.air = Math.min(f.air || 1e9, e.clientY); input.pitch = 0; } /* the rest of the flick that made you jump isn't a flip */ else if (f.air) { const q = (f.air - e.clientY) / w; input.pitch = Math.abs(q) > .45 ? clamp(q, -1, 1) : 0; } else f.air = e.clientY; } else {
      input.pitch = 0;
      if (f.air) { f.air = 0; f.trail.length = 0; f.popped = 0; }
      if (f.popped) return;
      // Measure a short flick independently of the steering origin. Returning
      // from a brake to neutral shouldn't count toward the jump distance.
      const trail = f.trail;
      while (trail.length && e.timeStamp - trail[0][0] > 180) trail.shift();
      trail.push([e.timeStamp, e.clientX, Math.min(f.rest, e.clientY)]);
      for (const [, x, y] of trail) {
        const rise = y - e.clientY;
        if (rise >= 72 && rise > 1.5 * Math.abs(e.clientX - x)) {
          f.popped = 1; S.load = Math.max(S.load, .7); input.pop = 1;
          break;
        }
      }
    }
  });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { fingers.delete(e.pointerId); if (!fingers.size) input.axis = input.pitch = input.d = 0; else fingers.values().next().value.lead = true; if (fingers.size < 2) { input.boost = 0; input.jump = 0; } input.at = clock; });
  // or the phone itself is the steering: then a thumb held on the right boosts (or grabs, in the air), and one on the left brakes
  const tilt = new Tilt(), TILT = 'dream-slope-tilt', recall = () => { try { return localStorage.getItem(TILT) === '1'; } catch { return false; } }; let asking = false;
  const tilted = async on => { if (asking) return; asking = true; $('tilt').lastElementChild.textContent = on ? 'waiting' : 'drag'; let ok = false; if (on) ok = await tilt.start(); else tilt.stop(); asking = false; clear(); document.body.classList.toggle('tilts', ok); $('tilt').lastElementChild.textContent = ok ? 'tilt' : on ? 'no tilt here' : 'drag'; if (ok || !on) try { localStorage.setItem(TILT, ok ? '1' : '0'); } catch { /* it just won't be remembered */ } };
  $('tilt').onclick = () => tilted(!tilt.on); if (recall()) addEventListener('click', e => { if (!e.target.closest?.('#tilt')) tilted(true); }, { once: true }); addEventListener('orientationchange', () => tilt.settle()); screen.orientation?.addEventListener?.('change', () => tilt.settle());
  function pull_() { if (tilt.on || P.on) return; for (const f of fingers.values()) if (f.lead) { if (S.air || f.popped && f.now < f.rest) f.rest = f.now; const far = f.now - f.rest; input.d = !S.air && far > (input.d ? 35 : 60) ? 1 : 0; } } // measured from where the finger was when you last had the snow under you
  function tip_(dt) { pull_(); if (!tilt.on || !started || P.on) return; input.axis = tilt.read(dt); let l = 0, r = 0; for (const f of fingers.values()) if (clock - f.at > .16 && !f.popped) { if (f.x < innerWidth / 2) l = 1; else r = 1; } input.d = l && !S.air ? 1 : 0; input.boost = r; input.jump = r && S.air ? 1 : 0; }
  // ---- a controller. Left stick carves and spins, right stick looks, triggers brake and boost
  let settle = 0; const P = { was: [], on: false, rest: 0, step: 0, hum: 0, x: 0 }; // the d-pad is the music player's, all of it
  const bend = (v, dead = .14) => { const a = Math.abs(v); return a < dead ? 0 : Math.sign(v) * Math.pow(Math.min(1, (a - dead) / (.96 - dead)), 1.35); }; // fine near the middle, all of it at the edge
  const find = () => { try { const all = [...(navigator.getGamepads?.() || [])].filter(p => p?.connected); return all.find(p => p.mapping === 'standard') || all[0]; } catch { return null; } }; // some pages aren't allowed to ask
  const rumble = (weak, strong, ms) => { if (!P.on || calm) return; try { find()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, weakMagnitude: clamp(weak), strongMagnitude: clamp(strong) })?.catch?.(() => {}); } catch { /* no motors */ } };
  const padded = on => { if (P.on !== on) { P.on = on; document.body.classList.toggle('padded', on); } };
  function pad() {
    const p = find(); if (!p) { if (P.was.length) { P.was = []; clear(); padded(false); if (started) pause(); } return; } // it came unplugged
    const now = Array.from({ length: 17 }, (_, i) => { const b = p.buttons[i]; return !!b && (b.pressed || b.value > .3); }), hit = i => now[i] && !P.was[i], up = i => !now[i] && P.was[i], [ax = 0, ay = 0, bx = 0, by = 0] = p.axes, any = now.some(Boolean) || Math.hypot(ax, ay) > .3 || Math.hypot(bx, by) > .3; if (any) padded(true);
    if (menu.open) {
      deck.padWas = [...now]; const dir = now[13] || ay > .5 ? 1 : now[12] || ay < -.5 ? -1 : 0, way = dir ? 0 : now[15] || ax > .5 ? 1 : now[14] || ax < -.5 ? -1 : 0; if (!dir && !way) P.step = 0; else if (!P.step || performance.now() > P.rest) { P.rest = performance.now() + (P.step ? 160 : 380); P.step = 1; if (dir) move(dir); else nudge(way); }
      const go = hit(0), back = hit(1) || hit(9); P.was = now; if (go) (menu.contains(document.activeElement) && document.activeElement.matches('button, input') ? document.activeElement : $('resume')).click(); else if (back) menu.close(); return;
    }
    if (hit(9)) { P.was = now; pause(); return; } deck.pad(now);
    { const g = glance(bx, by, now[11]); if (g.x || g.y || P.look) { head.tx = g.x; head.ty = g.y; head.at = clock; } P.look = g.x || g.y; } // press it in to look behind you
    const x = bend(ax); if (x || P.x) input.axis = x; P.x = x; input.pitch = S.air ? Math.abs(ay) > .45 ? clamp(-ay * 1.15, -1, 1) : 0 : 0;
    const some = l => l.some(i => now[i]), did = l => l.some(i => P.was[i]); if (some([6, 1]) !== did([6, 1])) input.d = +some([6, 1]); if (now[7] !== !!P.was[7]) input.boost = +now[7];
    if (hit(0)) { input.jump = 1; wake(); } else if (up(0)) letGo(); if (hit(2)) look_at(); if (hit(4) || hit(5)) swap(); if (hit(3)) look_();
    if (now.some(Boolean) || Math.hypot(ax, ay) > .3 || Math.hypot(bx, by) > .3) { /* what the player took for itself isn't riding */ input.at = clock; if (!started && (x || now.some(Boolean))) wake(); }
    if (clock > P.hum) { P.hum = clock + .1; if (S.grind) rumble(.35, .12, 130); else if (S.skid > .3 && !S.air) rumble(.22 * S.skid, .16 * S.skid * Math.min(1, S.v / 20), 130); else if (S.boosting > .5 && !S.air) rumble(.12, .05, 130); } P.was = now;
  }
  const look_ = () => { chase = !chase; fresh = true; settle = 20; $('view-mode').lastElementChild.textContent = chase ? 'third person' : 'first person'; }; $('view-mode').onclick = look_; if (Q.get('view') !== 'first') look_(); // third person by default; ?view=first opts into first person
  // ---- stopping the clock
  const move = d => { const l = [...menu.querySelectorAll('button, input')].filter(b => b.offsetParent), q = l.indexOf(document.activeElement); l[q < 0 ? 0 : (q + d + l.length) % l.length].focus({ focusVisible: true }); sound.tap(0); }, nudge = d => { const b = document.activeElement; if (b?.matches('input')) { const was = b.value; if (d > 0) b.stepUp(); else b.stepDown(); if (b.value !== was) for (const e of ['input', 'change']) b.dispatchEvent(new Event(e)); } else if (b?.matches('.set')) { b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: d })); sound.tap(1); } };
  const menu = $('pause'), clear = () => { input.l = input.r = input.u = input.d = input.jump = input.axis = input.pitch = input.boost = input.pop = 0; fingers.clear(); };
  function pause() { if (menu.open) return; clear(); drag = false; if (locked) { locked = false; document.exitPointerLock(); } menu.showModal(); $('resume').focus({ focusVisible: true }); document.body.classList.add('paused'); sound.rest(true); if (document.body.classList.contains('ready')) dress.stock(); }
  menu.addEventListener('close', () => { dress.closet.rest(); document.body.classList.remove('paused'); clear(); sound.rest(false); if (started) input.at = clock; fresh = true; tilt.settle(); });
  $('open-pause').onclick = pause; $('resume').onclick = () => { menu.close(); if (!P.on && matchMedia('(hover: hover)').matches) lock(); }; $('again').onclick = () => location.reload(); let pressed = null; menu.addEventListener('pointerdown', e => { pressed = e.target; }); menu.addEventListener('click', e => { if (e.target === menu && pressed === menu) menu.close(); }); // (letting go of a slider out here isn't a click out here)
  $('to-run').onclick = () => { S.wake(); menu.close(); }; document.addEventListener('visibilitychange', () => { if (document.hidden && started) pause(); }); addEventListener('blur', () => { if (started && clock - input.at < 9) pause(); });
  let muted = false; function mute() { muted = !muted; sound.start(); sound.mute(muted); $('sound').lastElementChild.textContent = muted ? 'off' : 'on'; }
  // how loud the ride is, and how loud the music is. The square of where the slider stands, which is nearer to how loud it seems
  for (const which of ['effects', 'music']) {
    const s = $(which), LOUD = `dream-slope-${which}`, set = () => { s.style.setProperty('--at', s.value / 100); s.nextElementSibling.textContent = s.value; sound.level(which, (s.value / 100) ** 2); };
    try { const v = parseFloat(localStorage.getItem(LOUD)); if (v >= 0 && v <= 100) s.value = v; } catch { /* as it comes */ } set();
    let from = s.value; s.oninput = () => { sound.start(); set(); if (which === 'effects') sound.tap(1); };
    s.onchange = () => { if (s.value === from) return; from = s.value; if (muted && +from) mute(); try { localStorage.setItem(LOUD, from); } catch { /* it just won't be remembered */ } };
    s.onpointercancel = () => { s.value = from; set(); }; // the finger was only scrolling the menu
  }
  $('sound').onclick = mute; $('detail').onclick = e => { auto = false; level = (level + (e.detail === -1 ? 3 : 1)) % 4; setShadows(); resize(); label(); }; const label = () => { $('detail').lastElementChild.textContent = ['low', 'medium', 'high', 'highest'][level]; settle = 20; }; label();
  $('skip').onclick = e => { document.body.classList.add('skipped'); e.currentTarget.blur(); wake(); hello = 0; words.drop('card'); }; // straight to the riding: no keys, no name board
  // the little music player. While it is out the arrow keys, the wheel and a click are its own
  function showing(out) { clear(); document.body.classList.toggle('decked', out); document.body.classList.toggle('hinted', out); clearTimeout(showing.hint); if (out) showing.hint = setTimeout(() => document.body.classList.remove('hinted'), 6000); /* its keys, long enough to read */ $('open-deck').textContent = out ? 'put it away' : 'music'; if (out) { input.at = Math.min(input.at, clock - .6); } else { if (input.mine) input.at = clock; } }
  for (const k of ['focus', 'blur']) addEventListener(k, () => { if (menu.open && started) sound.rest(true); }); document.addEventListener('visibilitychange', () => { if (menu.open && started) sound.rest(true); }); // the song waits while you are looking at something else
  deck.listen({ canvas, live: () => started && !menu.open }); $('open-deck').onclick = () => deck.toggle(); $('to-deck').onclick = () => { if (!started) begin(); menu.close(); deck.take(); if (!P.on && matchMedia('(hover: hover)').matches) lock(); };
  function begin() { started = true; deck.begin(); document.body.classList.add('riding'); hello = clock + 4.2; } // the first name waits for the keys to clear off the bottom

  keep(); setShadows(); resize(); addEventListener('resize', resize);
  const n = terrain.update(S.t, off, 0, 1700); for (let i = n; i > 0; i -= 3) { terrain.update(S.t, off, 3, 1700); say('waiting for snow', .68 + .04 * (1 - i / n)); await tick(); }

  terrain.debris.puff = puff; const there = new THREE.Vector3();
  function step(dt) { draw.dt = dt; tip_(dt); terrain.eyeX = S.x; terrain.eyeY = S.y; terrain.fade(dt); const sub = Math.max(1, Math.ceil(dt / (1 / 90))); for (let i = 0; i < sub; i++) { clock += dt / sub; if (!opening) ride(dt / sub); } look(dt); if (!terrain.update(S.t, off, opening ? 3 : 1, 1700) && opening) { { const cloud = opening === 'cloud'; opening = false; fresh = true; sound.note(3, .06); if (!cloud && Math.random() < .5) dream.touch(S.x, S.y + 1, S.t); } } /* behind the white, while the snow there is laid */ drift(dt, eye); words.tick(); if (ready.rest && S.t > 2100) ready.finish(); dream.rush = !!opening || !document.body.classList.contains('ready'); /* slides are built a length a frame, except while nobody can see */ dream.update(dt, S, off, clock - input.at < 9 && !opening); plaza.update(S, off, dt); annex.update(S, off, dt); wool.move(dt, S, off); bores.move(dt, S, off); dream.solid.update(dt, S, off); { const q = dream.chutes.unsent.shift(); if (q) ready.send(q, cam, post.scene); } /* a slide is built out of sight: without this, all of it went to the card in the one frame it came into view */ if (!opening) terrain.debris.update(dt, off, there.set(S.x, S.y, -S.t)); }
  const bar = $('boost-bar'), lag = $('boost-lag'), box = $('boost'), pts = $('score'), chain = $('chain'); let shown = 0, trail = 0, combo = 0;
  function hud(dt = 1 / 60) {
    trail = S.boost > trail ? S.boost : damp(trail, S.boost, 2.2, dt); bar.style.transform = `scaleX(${S.boost.toFixed(3)})`; lag.style.transform = `scaleX(${trail.toFixed(3)})`; box.classList.toggle('on', S.boosting > .3); box.classList.toggle('full', S.boost > .995);
    const sc = Math.round(S.score); if (sc !== shown) { words.roll(pts, shown, sc, 700); shown = sc; pts.classList.remove('up'); void pts.offsetWidth; pts.classList.add('up'); }
    const on = S.combo > 1; if (on) { if (S.combo !== combo) $('chain-n').textContent = `×${combo = S.combo}`; $('chain-bar').style.transform = `scaleX(${clamp(S.chain / 4.5).toFixed(3)})`; } else combo = 0; chain.classList.toggle('on', on);
  }
  // how long the graphics card itself takes, where the browser will say
  const gpu = (() => { const gl = renderer.getContext(), x = gl.getExtension('EXT_disjoint_timer_query_webgl2'), g = { ms: null, n: 0, q: null, on: false }; g.start = () => { if (!x || g.q || ++g.n % 6) return; g.q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, g.q); g.on = true; }; g.end = () => { if (g.on) { gl.endQuery(x.TIME_ELAPSED_EXT); g.on = false; } else if (g.q && gl.getQueryParameter(g.q, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(x.GPU_DISJOINT_EXT)) { const v = gl.getQueryParameter(g.q, gl.QUERY_RESULT) / 1e6; g.ms = g.ms === null ? v : g.ms * .8 + v * .2; } gl.deleteQuery(g.q); g.q = null; } }; return g; })();
  const meter = document.createElement('output'); meter.id = 'meter'; let worst = 0, seen = 0, seenN = 0;
  let last = 0, acc = 0, cnt = 0, bad = 0, good = 0, manual = false;
  function frame(now) {
    if (manual) return; requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const raw = (now - last) / 1000 || 1 / 60, dt = beat.next(raw); last = now; if (menu.open) { pad(); if (settle > 0 || fresh) { settle--; draw(); } return; } draw.shutter = clamp(.5 / 60 / dt * .9, .1, .55); pad(); renderer.info.reset(); step(dt); gpu.start(); draw(); gpu.end(); hud(dt); hear();
    worst = Math.max(worst, raw); seen += raw; if (++seenN && seen > 1) { if (meter.isConnected) meter.textContent = `${Math.round(seenN / seen)} fps, longest frame ${Math.round(worst * 1000)} ms, graphics ${gpu.ms === null ? 'unknown' : gpu.ms.toFixed(1) + ' ms'}, ${['low', 'medium', 'high', 'highest'][level]}`; worst = seen = seenN = 0; }
    // detail drops when it can't keep up, and only rises when the graphics card is measured to have plenty to spare
    if (auto && raw < .5) { acc += raw; if (++cnt === 50) { const f = cnt / acc; cnt = acc = 0; bad = f < 50 ? bad + 1 : 0; good = f > 57 && gpu.ms !== null && gpu.ms < 5 ? good + 1 : 0; const top = frame.cap ?? 3, go = d => { level += d; bad = good = 0; gpu.ms = null; setShadows(); resize(); label(); }; if (bad >= 2 && level > 0) { frame.cap = level - 1; go(-1); } else if (good >= 5 && level < top && (level < 2 || devicePixelRatio > 1)) go(1); } }
  }
  // draw one of everything now, so nothing has to be compiled or sent to the graphics card halfway down
  say('warming up', .72); do await tick(); while (!ready.has(stamps)); dream.giants.traverse(m => { if (m.isMesh && !m.material.transparent && !m.renderOrder) m.renderOrder = .9; }); /* they are the furthest off, so last */ step(1 / 60); held.warm(true); terrain.debris.warm(true); lattice.warm(true); hall.warm(true); for (const a of terrain.all) { a.count = Math.max(1, a.count); a.visible = true; } dream.park.warm(true); dream.crescents.warm(true); dream.mills.warm(true); dream.peak.warm(true); dream.fairs.warm(true); tram.warm(true); wool.warm(true); bores.warm(true); gorge.warm(true); ledge.warm(true); barrier.warm(true); haze.warm(true); lamps_.warm(true); lifts.warm(true); beams.warm(true); const giants = dream.kinds.flatMap(k => k.o || []); for (const o of giants) o.visible = true; lattice.shadow.group.visible = dream.train.group.visible = dream.spider.group.visible = true;
  ready.ask(scene); ready.ask(scene, depth); for (const q of [other, self, ...terrain.debris.dolls]) ready.ask(q.mesh, q.depth); await ready.shaders(p => say('warming up', .72 + .16 * p)); await ready.draw(scene, cam, () => post.scene, p => say('warming up', .88 + .10 * p));
  dream.train.group.visible = false; dream.park.warm(false); dream.crescents.warm(false); dream.mills.warm(false); dream.peak.warm(false); dream.fairs.warm(false); tram.warm(false); wool.warm(false); bores.warm(false); gorge.warm(false); ledge.warm(false); barrier.warm(false); haze.warm(false); lamps_.warm(false); lifts.warm(false); beams.warm(false); scene.overrideMaterial = depth; renderer.setRenderTarget(spare);
  const casters = [];
  scene.traverseVisible(m => { if (m.isMesh || m.isPoints) casters.push(m); });
  ready.prime(casters, () => renderer.render(scene, casc[2].c));
  scene.overrideMaterial = null; dream.spider.group.visible = false; for (const o of giants) o.visible = false; held.warm(false); terrain.debris.warm(false); lattice.warm(false); hall.warm(false); lattice.shadow.group.visible = false; terrain.lay(S.t, off); await ready.caught();
  step(1 / 60); draw(); await ready.caught(); document.body.classList.add('ready'); const indoors = INDOORS.all ? null : ready.indoors(scene, places, cam, () => post.scene, () => S.t); // while you ride
  // for the tests and for taking pictures: stop the clock and turn it by hand
  window.dreamSlope = { plaza, annex, indoors, dress, self, off, tram, near, lifts, beams, floods: lamps_, hall, dream, post, held, hud, words, sound, under, hear, frame(dt) { manual = true; step(dt); draw(); }, S, R, input, cam, vm, look, step, draw_: draw, info: renderer.info, terrain, lattice, hold() { manual = true; }, at(h) { hour0 = ((h - clock * 24 / DAYLONG) % 24 + 24) % 24; now.t = -1e9; }, tip(y) { head.ty = head.y = y; head.at = clock; }, run(sec, dt = 1 / 30) { manual = true; for (let i = 0; i < Math.round(sec / dt); i++) step(dt); while (terrain.update(S.t, off, 4, 1700) > 0); }, shot(dt = 1 / 60) { manual = true; for (const s of casc) s.at.x = 1e9; renderer.info.reset(); shadows(eye); shadows(eye); draw.shutter = .45; for (let i = 0; i < 6; i++) { draw(); step(dt); } renderer.info.reset(); draw(); return { ...renderer.info.render }; }, begin };
  requestAnimationFrame(t => { last = t; frame(t); });
  window.dreamSlope.deck = deck;
}
start();
