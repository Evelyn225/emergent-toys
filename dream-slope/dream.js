// The parts of this that only make sense while you are asleep: somebody who comes up the hill to meet you, things far too big
// going by, and the wave that goes out over everything when you touch what you shouldn't and leaves the sky papered with something else (only the sky: the towns, the snow and the rocks stay as they are).
import * as THREE from './three.module.min.js';
import { sd, mesh, merge, paint, clamp, damp, smooth, noise } from './util.js';
import { centre, height, base, halfWidth } from './path.js';
import { solidMaterial, U } from './shaders.js';
import { standing } from './people.js';
import { Train } from './train.js';

// papers: what the shader draws (see `print_` in shaders.js), and the colour of the air while it lasts
export const PAPERS = [['目', 'eyes', [1.0, .42, .52]], ['市松', 'checks', [.98, .74, .16]], ['波', 'contours', [.12, .62, .52]], ['赤', 'red', [.72, .05, .06]]];
const BOW = 52; // seconds a rainbow stays
const LASTS = 25, SPREAD = 34; // seconds, and how fast the wave starts out

function visitor() { // a long grey coat with a hat and nobody's face. Looks along +z, and has no feet
  const w = p => noise(p[0] * 9 + p[2] * 8, p[1] * 4) * .010, GREY = [.27, .275, .29], DARK = [.10, .10, .115], PALE = [.80, .79, .76];
  const f = p => { const [x, y, z] = p, ax = Math.abs(x), a = Math.atan2(z, x), hem = clamp((1.2 - y) / 1.2);
    const coat = Math.max(sd.mix(sd.cap([x, y, z * 1.25], [0, .16, 0], [0, 1.30, 0], .235, .150), sd.cap([ax, y, z], [0, 1.52, 0], [.165, 1.49, 0], .080, .066), .07) - w(p) - Math.sin(a * 9 + y * 2) * .014 * hem, .10 + .035 * Math.sin(a * 5) - y);
    const arm = sd.mix(sd.cap([ax, y, z], [.205, 1.46, 0], [.240, 1.02, .015], .062, .056), sd.cap([ax, y, z], [.240, 1.02, .015], [.225, .62, .045], .056, .050), .02) - w(p) * .5, hand = sd.ell([ax, y, z], [.224, .535, .050], [.026, .085, .034]);
    const neck = sd.cap(p, [0, 1.52, 0], [0, 1.70, .01], .046, .044), head = sd.mix(sd.ell(p, [0, 1.83, .008], [.082, .128, .094]), sd.ell(p, [0, 1.755, .030], [.056, .062, .058]), .03), collar = Math.max(Math.abs(sd.cap(p, [0, 1.50, -.004], [0, 1.66, -.012], .098, .086)) - .012, Math.abs(y - 1.60) - .070 - z * .25);
    const brim = Math.max(sd.ell(p, [0, 1.925, .004], [.190, .030, .205]), -9), crown = Math.max(sd.cap([x, y, z * .92], [0, 1.94, 0], [0, 2.055, 0], .100, .090), 1.925 - y) , band = Math.max(sd.cap([x, y, z * .92], [0, 1.94, 0], [0, 2.055, 0], .104, .094), Math.abs(y - 1.962) - .019);
    return [[coat, GREY], [arm, GREY], [hand, PALE], [neck, PALE], [head, PALE], [collar, GREY], [brim, DARK], [crown, DARK], [band, [.42, .06, .07]]]; };
  const d = p => Math.min(...f(p).map(e => e[0]));
  return mesh(d, [-.32, .02, -.30], [.32, 2.18, .30], .017, (p, n) => { let m = 9, k; for (const e of f(p)) if (e[0] < m) [m, k] = e; const o = Math.max(0, .03 - d(p.map((v, i) => v + n[i] * .03))) / .03, v = 1.05 - .5 * o; return [k[0] * v, k[1] * v, k[2] * v, .9]; }, true);
}

const BLUE = [.085, .12, .19], BELLY = [.62, .64, .64], LIT = [1, .70, .34, 2.3];
function whale() { // head along -z, 2.5 long. People live in it: the lights are on
  const f = p => { const [x, y, z] = p, ax = Math.abs(x), body = sd.mix(sd.mix(sd.ell(p, [0, 0, -.42], [.285, .255, .62]), sd.cap([x, y, z], [0, .02, .05], [0, .065, .98], .205, .034), .12), sd.ell(p, [0, -.06, -.80], [.200, .150, .30]), .10), fin = sd.cap([ax, y * 2.6 + .30, z], [.20, 0, -.42], [.62, -.12, -.10], .085, .022), fluke = Math.min(sd.cap([ax, (y - .070) * 3.4, z], [.0, 0, .98], [.33, .03, 1.16], .070, .016), 9), dorsal = sd.cap([x * 2.4, y, z], [0, .10, .34], [0, .215, .47], .06, .018);
    const groove = y < -.02 && z < .1 ? .0055 * Math.max(0, Math.sin(ax * 95)) * smooth(-.02, -.10, y) * smooth(.1, -.1, z) : 0; return Math.min(sd.mix(sd.mix(body + groove, fin * .55, .03), dorsal * .6, .03), sd.mix(body, fluke * .5, .03)); };
  const g = mesh(f, [-.68, -.34, -1.12], [.68, .30, 1.26], .021, (p, n) => { const [x, y, z] = p, ax = Math.abs(x), mouth = Math.abs(y + .045 - .05 * smooth(-.5, -1, z)) < .010 && z < -.52, m = smooth(-.03, -.10, y + noise(x * 9, z * 7) * .03), q = 1 + .22 * noise(x * 7 + y * 5, z * 6); if (Math.hypot(y - .012, z + .60) < .024 && ax > .15) return [.01, .01, .012, .1]; return BLUE.map((v, i) => (v + (BELLY[i] - v) * m) * q * (mouth ? .4 : 1)).concat(.45); }, true), l = [g];
  for (const s of [-1, 1]) for (let r = 0; r < 2; r++) for (let i = 0; i < 11; i++) { if ((i * 7 + r * 5 + (s > 0 ? 3 : 0)) % 6 === 0) continue; const y = .055 + r * .052, z = -.40 + i * .062; let x = .35; while (x > .02 && f([x, y, z]) > .001) x -= .002; l.push(paint(new THREE.BoxGeometry(.012, .024, .018), LIT, 2.3, new THREE.Matrix4().makeRotationZ(s * -.25 * (r + .4)).setPosition(s * x, y, z))); } // windows
  return merge(l);
}
function elephant() { // the body, 0 where the legs go in, about 1.5 long, looking along -z
  const f = p => { const [x, y, z] = p, ax = Math.abs(x), body = sd.mix(sd.ell(p, [0, .16, .08], [.30, .32, .50]), sd.ell(p, [0, .26, -.52], [.200, .235, .215]), .14); let trunk = 9; const T = [[0, .20, -.70], [0, -.02, -.84], [0, -.30, -.86], [0, -.52, -.80], [0, -.62, -.90]]; for (let i = 0; i < 4; i++) trunk = Math.min(trunk, sd.cap(p, T[i], T[i + 1], .088 - i * .017, .071 - i * .015)); const ear = sd.ell([ax + (z + .42) * .55, y, z], [.255, .235, -.40], [.030, .250, .175]), tusk = Math.min(sd.cap([ax, y, z], [.085, .115, -.66], [.120, -.03, -.86], .024, .020), sd.cap([ax, y, z], [.120, -.03, -.86], [.115, .01, -1.02], .020, .006)), hip = sd.cap([ax, y, Math.abs(z - .06)], [.165, .06, .30], [.165, -.10, .30], .115, .070), tail = sd.cap(p, [0, .24, .56], [0, -.10, .66], .018, .010);
    return [sd.mix(sd.mix(sd.mix(body, trunk, .05), hip, .08), ear * .8, .015), tusk, tail]; };
  const cloth = p => Math.abs(p[2] - .08) < .22 && p[1] > .10, skin = [.36, .33, .37];
  return mesh(p => Math.min(...f(p)), [-.48, -.68, -1.08], [.48, .56, .72], .021, (p, n) => { const e = f(p), q = 1 + .25 * noise(p[0] * 14 + p[2] * 9, p[1] * 16); if (e[1] < e[0]) return [.86, .82, .70, .4]; if (cloth(p)) { const edge = Math.abs(Math.abs(p[2] - .08) - .19) < .016 || p[1] < .135, dot = Math.hypot(((p[2] + 9.02) % .12) - .06, ((p[1] + 9) % .12) - .06) < .028; return edge ? [.88, .62, .20, .5] : dot ? [.92, .84, .70, .7] : [.62, .06, .08, .8]; } return [...skin.map(v => v * q), .9]; }, true);
}
const shank = (() => { let g; return () => g ??= merge([paint(new THREE.CylinderGeometry(.050, .030, 2.4, 9), [.34, .31, .35], .9, new THREE.Matrix4().makeTranslation(0, -1.2, 0)), paint(new THREE.SphereGeometry(.052, 10, 8), [.31, .28, .32], .9)]); })();

// something very tall made of light, on six legs. It is looking for a room to be in
const SILK = [.80, .86, .96], limb = (() => { let g; return () => { if (g) return g; const P = [[.12, .10], [.62, .78], [1.12, .52], [1.42, -3.2]], W = [.075, .070, .052, .022], l = []; for (let i = 0; i < 3; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1], n = Math.hypot(x1 - x0, y1 - y0), c = new THREE.CylinderGeometry(W[i + 1], W[i], n, 5); l.push(paint(c, i === 1 ? [.94, .80, .86] : SILK, .55, new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2)))); } return g = merge(l); }; })();
function lantern() { const l = [paint(new THREE.CylinderGeometry(.30, .17, .62, 12, 1, true), [1, .95, .84], 3.4, new THREE.Matrix4().makeTranslation(0, .22, 0)), paint(new THREE.SphereGeometry(.15, 14, 10), [1, .97, .9], 5, new THREE.Matrix4().makeTranslation(0, .05, 0)), paint(new THREE.CylinderGeometry(.19, .10, .16, 12), SILK, .5, new THREE.Matrix4().makeTranslation(0, -.12, 0))]; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, m = new THREE.ConeGeometry(.075, .22, 4); l.push(paint(m, [1, .95, .84], 3, new THREE.Matrix4().makeTranslation(Math.cos(a) * .30, .62, Math.sin(a) * .30))); } return merge(l); }

export class Dream {
  constructor(scene, on = () => {}) {
    this.on = on; const add = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; }, plain = solidMaterial({ cap: .25 });
    this.who = add(visitor(), solidMaterial({})); this.who.visible = false; this.giants = new THREE.Group(); scene.add(this.who, this.giants);
    const w = add(whale(), solidMaterial({ swim: true })); w.scale.setScalar(26); const e = new THREE.Group(), hide = solidMaterial({}); e.add(add(elephant(), hide)); this.legs = [-1, 1].flatMap(x => [-.24, .36].map(z => { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(x * .165, -.10, z); b.position.y = -2.4; a.add(add(shank(), hide), b); b.add(add(shank(), hide)); e.add(a); return { a, b, at: (x > 0 ? .5 : 0) + (z > 0 ? .25 : 0) }; })); e.scale.setScalar(24);
    const r = add(standing(4), plain); r.scale.setScalar(44);
    const lamp = new THREE.Group(), pale = solidMaterial({}); lamp.add(add(lantern(), pale)); this.limbs = Array.from({ length: 6 }, (_, i) => { const a = new THREE.Group(), m = add(limb(), pale); a.rotation.y = (i + .5) / 6 * Math.PI * 2; a.add(m); lamp.add(a); return { m, at: i % 2 * .5 + i * .06 }; }); lamp.scale.setScalar(46);
    this.kinds = [{ o: lamp, up: 74, low: -170, side: 118, v: 6, r: 40, limbs: 1 }, { o: w, up: 34, low: -170, side: 66, v: 11, r: 34 }, { o: e, up: 26, low: -190, side: 92, v: 8, r: 24 }, { o: r, up: -46, low: -210, side: 104, v: 0, r: 40 }]; for (const k of this.kinds) { k.o.visible = false; this.giants.add(k.o); }
    this.train = new Train(this.giants, on); this.bow = 0; this.nextBow = 110 + Math.random() * 70;
    this.big = null; this.nextBig = 14; this.n = 0; this.see = null; this.next = 32; this.wave = null; this.time = 0; this.k = 0;
  }
  // the wave starts at x, y, t. After a while another one, from wherever you are by then, puts everything back
  touch(x, y, t, kind) { if (this.wave) return false; this.wave = { x, y, t, age: 0, kind: kind ?? (this.last = ((this.last ?? Math.floor(Math.random() * 4)) + 1 + Math.floor(Math.random() * 3)) % 4), end: null }; this.on('shift', PAPERS[this.wave.kind]); return true; }
  meet(S) { const t = S.t + 135; this.see = { t, x: centre(t) + (Math.random() - .5) * 2 * halfWidth(t), up: 0, met: false }; }
  update(dt, S, off, playing) {
    this.time += dt; const T = this.time, W = this.wave;
    if (W) { W.age += dt; const far = a => a < 0 ? 0 : SPREAD * a + 26 * a * a + 14 * a * a * a; if (W.age > LASTS && !W.end) { W.end = { x: S.x, y: S.y, t: S.t }; this.on('back'); } U.uWarp.value.set(W.x - off.x, W.y - off.y, -W.t - off.z, far(W.age)); U.uBack.value.set((W.end || W).x - off.x, (W.end || W).y - off.y, -(W.end || W).t - off.z, W.end ? far(W.age - LASTS) : -1e3); U.uPaper.value = W.kind; if (W.age > LASTS + 11) this.wave = null; } if (!this.wave) U.uWarp.value.w = 0;
    this.k = W ? smooth(.4, 5, W.age) * (1 - smooth(LASTS + .4, LASTS + 5, W.age)) : 0;
    // they come up the hill at a walk without walking, and turn to face you as you pass
    if (playing && !this.see && !W && (this.next -= dt) < 0) this.meet(S); const V = this.see;
    if (V) { const near = V.t - S.t, dx = S.x - V.x; if (near > 0 && !V.met) { V.t -= 3.2 * dt; V.x += clamp(dx, -1, 1) * (near < 45 ? 1.1 : .3) * dt; } V.up = damp(V.up, V.met ? 0 : 1, V.met ? 5 : 1.5, dt); const y = height(V.x, V.t); this.who.visible = V.up > .01; this.who.position.set(V.x - off.x, y - off.y + .05 + .05 * Math.sin(T * 1.3) - (1 - V.up) * 2.3, -V.t - off.z); this.who.rotation.set(0, Math.atan2(S.x - V.x, V.t - S.t), .025 * Math.sin(T * .9));
      if (playing && !V.met && Math.abs(near) < .6 + S.v * dt && Math.abs(dx) < .95 && S.y - y < 1.9 && !S.dream) { V.met = true; this.on('met'); this.touch(V.x, y + 1, V.t); } if (near < -22 || near > 400 || V.met && V.up < .02) { this.see = null; this.who.visible = false; this.next = 55 + Math.random() * 50; } }
    this.train.update(dt, S, off, playing);
    // a rainbow, ahead of you, by day. It keeps its distance
    if (!this.bow && playing && U.uNight.value < .05 && !W && (this.nextBow -= dt) < 0) { this.bow = 1e-3; const a = (Math.random() - .5) * .7; U.uBow.value.set(Math.sin(a), -.47, -Math.cos(a), 0).normalize(); }
    if (this.bow) { this.bow += dt; U.uBow.value.w = smooth(0, 9, this.bow) * (1 - smooth(BOW - 12, BOW, this.bow)) * (1 - smooth(.05, .4, U.uNight.value)) * (1 - this.k); if (this.bow > BOW) { this.bow = 0; U.uBow.value.w = 0; this.nextBow = 230 + Math.random() * 200; } }
    // one at a time, out of the mist below, alongside for a while, and behind you
    if (!this.big && (this.nextBig -= dt) < 0) { const k = this.kinds[this.n++ % 4]; this.big = { k, t: S.t + 620, age: 0 }; k.o.visible = true; } const B = this.big;
    if (B) { const { k } = B, o = k.o; B.age += dt; B.t += k.v * dt; const y = base(B.t) + k.low + (k.up - k.low) * smooth(0, 13, B.age), swim = Math.sin(T * .35), x = centre(B.t) + k.side; o.position.set(x - off.x, y - off.y + (k.v > 9 ? 5 * swim : 0), -B.t - off.z);
      if (k.limbs) { o.rotation.set(.03 * Math.sin(T * .5), .12 * Math.sin(T * .13), .03 * Math.sin(T * .37)); for (const l of this.limbs) { const p = T * .16 + l.at, s = Math.sin(p * 6.283), c = Math.cos(p * 6.283); l.m.rotation.set(0, .10 * s, .16 * Math.max(0, c)); } } else if (k.v > 9) o.rotation.set((1 - smooth(4, 14, B.age)) * .55 - .10 + .07 * Math.cos(T * .35), .10 * Math.sin(T * .21), .10 * swim, 'YXZ'); else if (k.v) { o.rotation.set(-.03, .06 * Math.sin(T * .2), .025 * Math.sin(T * 1.05)); for (const l of this.legs) { const p = T * .17 + l.at, s = Math.sin(p * 6.283), c = Math.cos(p * 6.283); l.a.rotation.x = .20 * s + .04; l.b.rotation.x = -.42 * Math.max(0, c); } } else o.rotation.set(0, Math.atan2(S.x - x, B.t - S.t), 0);
      if (S.t - B.t > 150 || Math.abs(S.t - B.t) > 1200) { o.visible = false; this.big = null; this.nextBig = 28 + Math.random() * 30; } }
  }
  tint() { if (this.k > 0) { const c = PAPERS[this.wave?.kind ?? 0][2], l = Math.max(.05, U.uFogA.value.r * .3 + U.uFogA.value.g * .6 + U.uFogA.value.b * .1); FOG.setRGB(...c).multiplyScalar(l * 1.5); U.uFogA.value.lerp(FOG, .30 * this.k); U.uFogB.value.lerp(FOG, .25 * this.k); } }
}
const FOG = new THREE.Color();
