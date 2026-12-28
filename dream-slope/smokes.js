// A hard pack of twenty with a flip top. Five brands, none of them real, and nobody ever lights one.
import * as THREE from './three.module.min.js';
import { paint, clamp, rng, smooth, merge } from './util.js';
import { solidMaterial } from './shaders.js';

export const SMOKES = [
  { en: 'last train', jp: '終電', c: ['#16264e', '#f3ead2', '#d8402c'], say: ['this one does not', 'stop at your station'] },
  { en: 'night sparrow', jp: '夜雀', c: ['#8e2a2c', '#f6e6cf', '#241a22'], say: ['something small is', 'following you home'] },
  { en: 'moonlight', jp: '月夜', c: ['#3f7d86', '#f2f1e2', '#123840'], say: ['the moon has been', 'asking about you'] },
  { en: 'small hours', jp: '真夜中', c: ['#2b2a33', '#e9e2f2', '#c9a24a'], say: ['it is 2:48 and it', 'has been for a while'] },
  { en: 'dream', jp: '夢', c: ['#e58fb0', '#fff3ea', '#6a4cc0'], say: ['you may wake up', 'or you may not'] },
];
const F = 'DreamDot, sans-serif', W = .052, D = .0225, B = -.042, T = .042, CUT = .0165, BACK = .0265, K = 7000, w = W * K, d = D * K, WIDE = 2 * (w + d), HIGH = (T - B) * K, TAU = Math.PI * 2;
const disc = (x, a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
const ART = [ // drawn in 364 by 330, the sky above the name
  (x, [a, p, c]) => { disc(x, 182, 128, 92, c); for (let i = 0; i < 7; i++) { x.fillStyle = a; x.fillRect(80, 150 + i * 13, 204, 2 + i * 1.3); } x.fillStyle = p; x.beginPath(); x.roundRect(-20, 214, 330, 62, [0, 34, 8, 0]); x.fill(); x.fillStyle = a; for (let i = 0; i < 6; i++) x.fillRect(4 + i * 44, 226, 32, 22); x.beginPath(); x.roundRect(266, 226, 30, 24, [0, 16, 2, 2]); x.fill(); x.fillStyle = c; x.fillRect(-20, 258, 326, 6); x.fillStyle = p; x.fillRect(0, 284, 364, 3); },
  (x, [a, p, c]) => { disc(x, 182, 150, 104, p); for (let i = 0; i < 9; i++) { const t = -2.5 + i * .24; x.strokeStyle = a; x.lineWidth = 3; x.beginPath(); x.moveTo(182 + Math.cos(t) * 104, 150 + Math.sin(t) * 104); x.lineTo(182 + Math.cos(t) * 82, 150 + Math.sin(t) * 82); x.stroke(); } x.fillStyle = c; x.beginPath(); x.ellipse(190, 172, 54, 36, .25, 0, TAU); x.fill(); disc(x, 146, 138, 30, c); x.beginPath(); x.moveTo(120, 132); x.lineTo(98, 142); x.lineTo(121, 148); x.fill(); x.beginPath(); x.moveTo(228, 176); x.lineTo(290, 214); x.lineTo(276, 226); x.lineTo(214, 200); x.fill(); disc(x, 138, 133, 7, p); disc(x, 137, 133, 3.4, c); x.fillStyle = a; x.beginPath(); x.ellipse(200, 168, 36, 18, .4, 0, TAU); x.fill(); x.strokeStyle = c; x.lineWidth = 5; for (const u of [176, 196]) { x.beginPath(); x.moveTo(u, 204); x.lineTo(u - 4, 232); x.stroke(); } x.lineWidth = 6; x.beginPath(); x.moveTo(70, 234); x.lineTo(300, 234); x.stroke(); },
  (x, [a, p, c]) => { disc(x, 182, 134, 96, '#f7e9a6'); for (const [u, v, r] of [[132, 100, 14], [228, 166, 18], [222, 86, 9], [150, 186, 11]]) disc(x, u, v, r, '#e8d27e'); x.fillStyle = c; for (const u of [152, 212]) { x.beginPath(); x.ellipse(u, 122, 9, 13, 0, 0, TAU); x.fill(); } x.strokeStyle = c; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.arc(182, 134, 42, .5, 2.64); x.stroke(); for (let k = 0; k < 4; k++) { x.strokeStyle = k & 1 ? c : p; x.lineWidth = 8; x.beginPath(); for (let i = 0; i <= 364; i += 6) x.lineTo(i, 232 + k * 15 + 8 * Math.sin(i / 364 * TAU * 2 + k * 1.4)); x.stroke(); } },
  (x, [a, p, c]) => { x.strokeStyle = c; for (let k = 0; k < 6; k++) { x.lineWidth = 7 - k; x.beginPath(); x.arc(182, 146, 116 - k * 15, 0, TAU); x.stroke(); } disc(x, 182, 146, 46, c); x.strokeStyle = a; x.lineCap = 'round'; x.lineWidth = 7; const h = (t, l) => { x.beginPath(); x.moveTo(182, 146); x.lineTo(182 + Math.sin(t) * l, 146 - Math.cos(t) * l); x.stroke(); }; h(2.8 / 12 * TAU, 24); h(48 / 60 * TAU, 36); for (let i = 0; i < 12; i++) disc(x, 182 + Math.sin(i / 12 * TAU) * 128, 146 - Math.cos(i / 12 * TAU) * 128, i % 3 ? 3 : 6, p); },
  (x, [a, p, c]) => { for (let i = 0; i < 28; i++) { x.fillStyle = i & 1 ? '#ffd9a0' : p; x.beginPath(); x.moveTo(182, 160); x.arc(182, 160, 330, i / 28 * TAU, (i + 1) / 28 * TAU); x.fill(); } disc(x, 182, 160, 84, c); disc(x, 182, 160, 74, p); x.strokeStyle = c; x.lineWidth = 7; x.lineCap = 'round'; for (const u of [150, 214]) { x.beginPath(); x.arc(u, 150, 15, .3, 2.84); x.stroke(); } x.beginPath(); x.arc(182, 176, 12, .2, 2.94); x.stroke(); for (const u of [132, 232]) disc(x, u, 178, 10, '#ff9db4'); },
];
function label(k) { // four sides in a row: front, right, back, left
  const o = SMOKES[k], [main, pale, mark] = o.c, c = document.createElement('canvas'); c.width = Math.ceil(WIDE); c.height = Math.ceil(HIGH); const x = c.getContext('2d'), r = rng(k * 7 + 3); x.fillStyle = main; x.fillRect(0, 0, c.width, c.height);
  const say = (t, a, y, s, col, room, font = F) => { x.font = `${s}px ${font}`; x.fillStyle = col; x.textAlign = 'center'; x.fillText(t, a, y, room); }, side = (at, f) => { x.save(); x.translate(at, 0); x.beginPath(); x.rect(0, 0, f[0], c.height); x.clip(); f[1](); x.restore(); };
  const face = back => () => { x.save(); x.translate(0, 22); x.beginPath(); x.rect(0, -22, w, 324); x.clip(); ART[k](x, o.c); x.restore(); x.fillStyle = pale; x.fillRect(0, 300, w, 120); x.fillStyle = mark; x.fillRect(0, 300, w, 6); x.fillRect(0, 414, w, 6); if (back) { say(o.en, w / 2, 356, 40, main, w - 40); say('twenty, more or less', w / 2, 394, 24, main, w - 40); } else { say(o.jp, w / 2, 388, 76, main, w - 60, `DreamSign, ${F}`); }
    x.fillStyle = '#fffdf6'; x.fillRect(18, 438, w - 36, HIGH - 456); x.lineWidth = 6; x.strokeStyle = '#16131a'; x.strokeRect(18, 438, w - 36, HIGH - 456); say(back ? '注意' : 'WARNING', w / 2, back ? 486 : 476, back ? 40 : 28, '#16131a', w - 60); if (back) say('not for the awake', w / 2, 534, 28, '#16131a', w - 60); else o.say.forEach((t, i) => say(t, w / 2, 508 + i * 30, 26, '#16131a', w - 60)); };
  const edge = bar => () => { x.fillStyle = pale; x.fillRect(0, 300, d, 120); x.fillStyle = mark; x.fillRect(0, 300, d, 6); x.fillRect(0, 414, d, 6); if (bar) { x.fillStyle = '#fffdf6'; x.fillRect(14, 440, d - 28, 120); x.fillStyle = '#16131a'; for (let y = 450; y < 550;) { const h = 2 + Math.floor(r() * 4) * 2; x.fillRect(22, y, d - 44, h); y += h + 3 + Math.floor(r() * 3) * 2; } } else { say('20', d / 2, 512, 58, pale, d - 30); } say(o.jp[0], d / 2, 388, 62, main, d - 30, `DreamSign, ${F}`); };
  side(0, [w, face(false)]); side(w, [d, edge(true)]); side(w + d, [w, face(true)]); side(2 * w + d, [d, edge(false)]);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// a sleeve of card: the four walls between two heights (front and back may differ, the sides slope), and a flat end. n is how far in it sits
const sleeve = (lo, hi, end, n = 0, y0 = 0, z0 = 0) => {
  const P = [], U = [], a = W / 2 - n, b = D / 2 - n, q = [[-a, b], [a, b], [a, -b], [-a, -b]], U4 = [0, w, w + d, 2 * w + d, WIDE].map(v => v / WIDE), v = y => (y - B) / (T - B), put = (...l) => { for (const i of [0, 1, 2, 0, 2, 3]) { const [p, u] = l[i]; P.push(p[0], p[1] - y0, p[2] - z0); U.push(...u); } };
  for (let i = 0; i < 4; i++) { const [x, z] = q[i], [X, Z] = q[(i + 1) % 4], h = s => s > 0 ? hi[0] : hi[1], l = s => s > 0 ? lo[0] : lo[1]; put([[x, l(z), z], [U4[i], v(l(z))]], [[X, l(Z), Z], [U4[i + 1], v(l(Z))]], [[X, h(Z), Z], [U4[i + 1], v(h(Z))]], [[x, h(z), z], [U4[i], v(h(z))]]); }
  if (end !== null) { const up = end > 0, m = [.004, up ? .995 : .30], l = (up ? q : [...q].reverse()).map(([x, z]) => [[x, end, z], m]); put(...l); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
};
const LONG = .0745, R = .00345, TOPS = .0345, CARD = [.93, .92, .88, .7], place = (g, y) => { g.translate(0, y, 0); return g.toNonIndexed(); };
// paper, filter, band. White paper is lost against snow, so none of them are quite white
const PAPER = [[[.80, .70, .52], [.74, .34, .10], [.80, .58, .22]], [[.36, .07, .08], [.80, .60, .26], [.12, .08, .10]], [[.16, .42, .47], [.86, .72, .34], [.90, .88, .78]], [[.045, .042, .055], [.78, .56, .20], [.90, .72, .34]], [[.86, .32, .52], [.36, .22, .70], [.95, .80, .62]]];
const stick = ([paper, tip, band]) => merge([ // filter up, the middle of it at 0
  paint(place(new THREE.CylinderGeometry(R, R, LONG - .0205, 16, 1, true), -.01025), paper, .8), paint(place(new THREE.CylinderGeometry(R * 1.012, R * 1.012, .0205, 16, 1, true), LONG / 2 - .01025), tip, .7), paint(place(new THREE.CylinderGeometry(R * 1.03, R * 1.03, .0007, 16, 1, true), LONG / 2 - .0198), band, .3), paint(place(new THREE.CylinderGeometry(R * 1.03, R * 1.03, .0004, 16, 1, true), LONG / 2 - .0182), band, .3),
  paint(place(new THREE.CircleGeometry(R, 16).rotateX(-Math.PI / 2), LONG / 2), [.90, .87, .80], .9), paint(place(new THREE.CircleGeometry(R, 16).rotateX(Math.PI / 2), -LONG / 2), [.34, .19, .08], .95)]);

export function pack(add) {
  const maps = [], mat = solidMaterial({ hands: true, map: null, caps: add.caps, double: true }); mat.defines.MAP = 1; const skin = g => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => i % 4 === 3 ? .42 : 1), 4)); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m; };
  const root = new THREE.Group(), body = new THREE.Group(), lid = new THREE.Group(), card = g => { g.deleteAttribute('uv'); return add(paint(g, CARD, .7)); };
  const shell = skin(sleeve([B, B], [CUT, BACK], B)), top = skin(sleeve([CUT, BACK], [T, T], T, 0, BACK, -D / 2)); lid.position.set(0, BACK, -D / 2); body.add(shell, card(sleeve([B, B], [.0265, .0275], null, .0009)), lid); lid.add(top, card(sleeve([CUT + .0004, BACK + .0002], [T - .0006, T - .0006], T - .0006, .0005, BACK, -D / 2))); root.add(body);
  // seven, six, seven. The first is the one in the middle at the front, and it does the tricks
  const kinds = [], seat = []; for (const [z, n] of [[.0068, 7], [0, 6], [-.0068, 7]]) for (let i = 0; i < n; i++) seat.push([(i - (n - 1) / 2) * .00705, z]); const mid = seat.findIndex(s => s[0] === 0 && s[1] > 0); seat.unshift(...seat.splice(mid, 1)); const all = seat.map(([x, z], i) => { const m = add(kinds[0] ??= stick(PAPER[0])); body.add(m); return { m, x, z, i, late: ((i * 7) % 20) / 20 }; });
  const V = new THREE.Vector3(), Q = new THREE.Quaternion(), Y0 = TOPS - LONG / 2, RING = .062, HUB = .128;
  return { node: root, hits: [{ o: body, c: [0, (B + CUT) / 2, 0], h: [W / 2, (CUT - B) / 2, D / 2], m: new THREE.Matrix4() }, { o: lid, c: [0, (T + CUT) / 2 - BACK, D / 2], h: [W / 2, (T - CUT) / 2, D / 2], m: new THREE.Matrix4() }], centre: [0, 0, 0], sticks: all, lid,
    points: { grip: [.012, -.030, D / 2 + .0100], away: [.006, -.010, D / 2 + .028], lip: [.004, .0125, D / 2 + .0105], open: [.004, .040, D / 2 + .020], press: [.004, .058, D / 2 + .012] },
    wear(i) { mat.uniforms.uMap.value = maps[i] ??= label(i); const g = kinds[i] ??= stick(PAPER[i]); for (const s of all) s.m.geometry = g; },
    // a: the lid. c: how far the first one is out, in metres; s: turns it has made. m: 0 to 1, all of them out and round
    move(q, time) {
      lid.rotation.x = -q.a; const seen = q.a > .02 || q.m > 0 || q.c > 0;
      for (const { m, x, z, i, late } of all) {
        m.visible = seen; if (!seen) continue; const u = clamp((q.m - late * .55) / .45), rise = smooth(0, .42, u), go = smooth(.34, 1, u), jig = .0009 * Math.sin(i * 2.4) + (i ? 0 : q.c);
        if (!go) { m.position.set(x, Y0 + jig + rise * .070, z); m.rotation.set(0, 0, i ? 0 : q.s * TAU); m.scale.setScalar(1); if (!i && q.fly) { V.set(x, Y0, z).applyMatrix4(q.fly); Q.setFromRotationMatrix(q.fly).multiply(m.quaternion); m.position.lerp(V, q.loose); m.quaternion.slerp(Q, q.loose); } continue; }
        const t = i / 20 * TAU + time * .55, turn = ((t + Math.PI) % TAU + TAU) % TAU - Math.PI, a = turn * go, b = 1 - go, h = .070 + Y0 - HUB; // up out of the pack, then round to its own hour
        m.position.set(x * b + Math.sin(a) * RING * go, HUB + h * b + Math.cos(a) * RING * go, z * b + .012 * Math.sin(Math.PI * go)); m.rotation.set(0, 0, -a); m.scale.setScalar(1 - .22 * go);
      }
    } };
}
