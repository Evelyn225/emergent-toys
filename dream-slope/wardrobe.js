// What you ride down in: outfits, boards and charms. Any of one goes with any of the others. The first of each is what you always had on.
// They are sewn in looks.js and pieces.js. Whoever rides ahead of you still has on what is cut in rider.js, in CLASSIC's kind of colours.
import * as THREE from './three.module.min.js';
import { rng } from './util.js';
import { bubblegum } from './looks.js';
import { silver } from './silver.js';
import { lilac } from './lilac.js';
import { cherry } from './cherry.js';
import { midnight } from './midnight.js';
import { classic } from './classic.js';

const PI = Math.PI, hex = h => new THREE.Color(h).toArray();
const own = o => { const q = {}; for (const [k, v] of Object.entries(o)) q[k] = Array.isArray(v) ? v.map(hex) : typeof v === 'string' && v[0] === '#' ? hex(v) : v; return q; };

export const CLASSIC = { coat: [.62, .335, .045], yoke: [.055, .085, .13], legs: [.185, .162, .128], pack: [.36, .09, .06], strap: [.05, .05, .055], glove: [.150, .095, .22], helmet: [.60, .575, .52], buff: [.60, .085, .07], lens: [.25, .12, .60], frame: [.05, .05, .06], boot: [.56, .50, .40], trim: [.85, .84, .78], board: ['#10182b', '#d8745a', '#d8372f'], scarf: [.66, .075, .06] };
export const OUTFITS = [{ name: 'classic', ...CLASSIC, ...classic }, { name: 'bubblegum', ...bubblegum }, { name: 'silver', ...silver }, { name: 'lilac', ...lilac }, { name: 'cherry', ...cherry }, { name: 'midnight', ...midnight }];

// ---- boards: the picture on the top of one, which is the same picture from first person and from behind. Where it is see-through (half and no more)
// it is foil, and catches the light. 0 is the nose. W and H are the canvas; half of W is the middle
const W = 1024, H = 6144, CX = W / 2;
const heart = (x, X, Y, r, a = 0) => { x.save(); x.translate(X, Y); x.rotate(a); x.scale(r, r); x.beginPath(); x.moveTo(0, .92); x.bezierCurveTo(-.40, .56, -1.06, .20, -1.02, -.36); x.bezierCurveTo(-.98, -.86, -.30, -1.02, 0, -.46); x.bezierCurveTo(.30, -1.02, .98, -.86, 1.02, -.36); x.bezierCurveTo(1.06, .20, .40, .56, 0, .92); x.closePath(); x.restore(); };
const star = (x, X, Y, r, n = 5, k = .46, a = 0) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const q = a - PI / 2 + i * PI / n, l = i & 1 ? r * k : r; x[i ? 'lineTo' : 'moveTo'](X + Math.cos(q) * l, Y + Math.sin(q) * l); } x.closePath(); };
const glint = (x, X, Y, r) => { x.beginPath(); for (let i = 0; i < 4; i++) { const a = i * PI / 2 - PI / 2, b = a + PI / 2; if (!i) x.moveTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); x.quadraticCurveTo(X, Y, X + Math.cos(b) * r, Y + Math.sin(b) * r); } x.closePath(); }; // a four-pointed twinkle
const wings = (x, X, Y, r, a = 0) => { x.save(); x.translate(X, Y); x.rotate(a); x.scale(r, r); x.beginPath(); for (const s of [-1, 1]) { x.moveTo(0, -.10); x.bezierCurveTo(s * .28, -.92, s * 1.10, -.98, s * 1.02, -.40); x.bezierCurveTo(s * .98, -.02, s * .50, .08, 0, .06); x.moveTo(0, .02); x.bezierCurveTo(s * .55, .06, s * .92, .36, s * .66, .74); x.bezierCurveTo(s * .44, 1.02, s * .14, .60, 0, .30); } x.closePath(); x.restore(); };
const wash = (x, ...c) => { const g = x.createLinearGradient(0, 0, 0, H); c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v)); x.globalCompositeOperation = 'source-over'; x.fillStyle = g; x.fillRect(0, 0, W, H); };
const foil = (x, k, f) => { x.save(); x.globalCompositeOperation = 'destination-out'; x.fillStyle = x.strokeStyle = `rgba(0,0,0,${k * .5})`; f(); x.restore(); };
const gloss = (x, X, Y, r) => { x.fillStyle = 'rgba(255,255,255,.72)'; x.beginPath(); x.ellipse(X - r * .46, Y - r * .44, r * .23, r * .13, -.7, 0, 7); x.fill(); x.beginPath(); x.arc(X - r * .70, Y - r * .16, r * .06, 0, 7); x.fill(); };
// one word down the length of the board, a letter at a time so that it reads from where you stand. Chrome: sky above, a hard horizon, ground below
const chrome = (x, word, top, size, step, edge, lo) => { x.save(); x.font = `400 ${size}px DreamSign, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; [...word].forEach((l, i) => { const Y = top + i * step, g = x.createLinearGradient(0, Y - size * .42, 0, Y + size * .42); [[0, '#ffffff'], [.30, '#dfe9ff'], [.49, '#9fb4e6'], [.51, lo], [.72, '#f3b8dc'], [1, '#ffffff']].forEach(q => g.addColorStop(...q)); x.strokeStyle = edge; x.lineWidth = size * .20; x.strokeText(l, CX, Y); x.strokeStyle = '#ffffff'; x.lineWidth = size * .075; x.strokeText(l, CX, Y); x.fillStyle = g; x.fillText(l, CX, Y); }); x.restore(); foil(x, .55, () => { x.font = `400 ${size}px DreamSign, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; [...word].forEach((l, i) => x.fillText(l, CX, top + i * step)); }); };
export const BOARDS = [
  { name: 'classic' },
  { name: 'sweetheart', side: '#ffffff', draw(x) { // hearts, falling, and one that shines
    const r = rng(5); wash(x, '#ffd3e4', '#ff9cc6', '#ff7ab4', '#ffb0d2', '#ffe3ee'); x.fillStyle = 'rgba(255,255,255,.26)'; for (let i = -8; i < 40; i++) { x.save(); x.translate(0, i * 190); x.rotate(-.6); x.fillRect(-900, 0, 3200, 62); x.restore(); }
    for (let i = 0; i < 46; i++) { const X = 90 + r() * (W - 180), Y = 1650 + i * 98 + r() * 50, q = 44 + r() * 74, a = (r() - .5) * .9; heart(x, X, Y, q, a); x.fillStyle = r.pick(['#ffffff', '#f0408c', '#ff5f9f', '#ffd0e2', '#e02f7c']); x.fill(); if (q > 80) gloss(x, X, Y, q); }
    heart(x, CX, 830, 372); x.fillStyle = '#ffffff'; x.fill(); heart(x, CX, 830, 322); const g = x.createLinearGradient(0, 520, 0, 1130); g.addColorStop(0, '#ff86bb'); g.addColorStop(1, '#e8297a'); x.fillStyle = g; x.fill(); heart(x, CX, 838, 200); x.lineWidth = 14; x.strokeStyle = 'rgba(255,255,255,.85)'; x.stroke(); gloss(x, CX, 830, 330); foil(x, .8, () => { heart(x, CX, 830, 372); x.fill(); }); } },
  { name: 'starlight', side: '#dfe9ff', draw(x) { // a sky that has come out silver
    const r = rng(9); wash(x, '#cfe6ff', '#a9c6ff', '#b9a6ff', '#e6b4f4', '#ffd6ee'); foil(x, .62, () => x.fillRect(0, 0, W, H)); x.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 40; i++) { const X = 70 + r() * (W - 140), Y = 1500 + i * 116 + r() * 60, q = 40 + r() * 92; star(x, X, Y, q, 5, .5, r() * 6); x.lineJoin = 'round'; x.lineWidth = q * .30; const c = r.pick(['#ffffff', '#ff8fc8', '#7fb6ff', '#ffe58a', '#ffffff']); x.strokeStyle = x.fillStyle = c; x.stroke(); x.fill(); } for (let i = 0; i < 60; i++) { glint(x, r() * W, r() * H, 20 + r() * 60); x.fillStyle = 'rgba(255,255,255,.95)'; x.fill(); }
    x.lineJoin = 'round'; for (const [q, c] of [[330, '#ffffff'], [262, '#6f8dff'], [206, '#ffffff'], [150, '#ff86c4']]) { star(x, CX, 840, q, 5, .52); x.lineWidth = 60; x.strokeStyle = x.fillStyle = c; x.stroke(); x.fill(); } gloss(x, CX - 20, 860, 170); } },
  { name: 'chrome', side: '#f4d9ee', draw(x) { // the name of it in metal
    const r = rng(3); wash(x, '#fbe0f2', '#f3b0dc', '#b79af0', '#7fa8f6', '#bfe6ff'); for (let i = 0; i < 90; i++) { const q = 10 + r() * 60, X = r() * W, Y = r() * H, g = x.createRadialGradient(X, Y, 0, X, Y, q * 2); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(X - q * 2, Y - q * 2, q * 4, q * 4); }
    chrome(x, 'DREAM', 640, 560, 520, '#6a4fc0', '#6a5bb8'); chrome(x, 'SLOPE', 3500, 560, 520, '#c0508f', '#8a4a9c'); for (const [X, Y, q] of [[300, 460, 170], [760, 1420, 150], [240, 2300, 190], [800, 3080, 150], [230, 4060, 170], [780, 5200, 190]]) { glint(x, X, Y, q); x.fillStyle = '#ffffff'; x.fill(); } } },
  { name: 'butterfly', side: '#ffffff', draw(x) { // foil from end to end, like the inside of a shell
    const r = rng(12); wash(x, '#ecd6fb', '#c9e2ff', '#ffcfe8', '#c8f5e4', '#e4ccff'); foil(x, .90, () => x.fillRect(0, 0, W, H)); x.globalCompositeOperation = 'source-over'; const fly = (X, Y, q, a, c, d) => { wings(x, X, Y, q * 1.10, a); x.fillStyle = '#ffffff'; x.fill(); wings(x, X, Y, q, a); const g = x.createRadialGradient(X, Y, q * .05, X, Y, q * 1.2); g.addColorStop(0, '#ffffff'); g.addColorStop(.42, c); g.addColorStop(1, d); x.fillStyle = g; x.fill(); x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = '#4a3a6a'; x.beginPath(); x.ellipse(0, 0, q * .055, q * .34, 0, 0, 7); x.fill(); x.lineWidth = q * .03; x.strokeStyle = '#4a3a6a'; x.beginPath(); for (const s of [-1, 1]) { x.moveTo(0, -q * .3); x.quadraticCurveTo(s * q * .06, -q * .62, s * q * .26, -q * .70); } x.stroke(); x.restore(); };
    for (let i = 0; i < 17; i++) fly(180 + r() * (W - 360), 1750 + i * 250 + r() * 60, 90 + r() * 110, (r() - .5) * 1.6, ...r.pick([['#8fc8ff', '#5a7bf0'], ['#ff9ccf', '#e85aa8'], ['#cdaaff', '#8a5be0']])); fly(CX, 850, 400, 0, '#ff9ccf', '#7a6bf0'); foil(x, .45, () => { wings(x, CX, 850, 440); x.fill(); }); } },
];
let sheet = null; // one canvas, painted over when you change boards
export function boardMap(k) {
  if (!sheet) { const c = document.createElement('canvas'); c.width = W; c.height = H; sheet = new THREE.CanvasTexture(c); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 16; }
  if (sheet.at !== k) { const x = sheet.image.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); BOARDS[k].draw(x); x.globalCompositeOperation = 'source-over'; sheet.at = k; sheet.needsUpdate = true; } return sheet;
}

// ---- charms: beads on a cord, and something on the end. beads: from the top down
export const CHARMS = [
  { name: 'none' },
  { name: 'star', what: 'star', beads: ['#ffffff', '#9fd0ff', '#ffffff', '#c9a2ff', '#ffe58a'], main: '#ffe27a', two: '#ffffff' },
  { name: 'heart', what: 'heart', beads: ['#ffffff', '#ff9ccd', '#ffffff', '#ff6fae', '#ffffff'], main: '#ff5a9e', two: '#ffd0e4' },
  { name: 'butterfly', what: 'butterfly', beads: ['#c9a2ff', '#ffffff', '#9fd0ff', '#ffffff', '#ff9ccd'], main: '#a58aff', two: '#ff9ccd' },
  { name: 'cherries', what: 'cherry', beads: ['#7fcf8a', '#ffffff', '#ff5a72', '#ffffff', '#7fcf8a'], main: '#e0203f', two: '#4fa862' },
].map(o => o.what ? { ...o, beads: o.beads.map(hex), main: hex(o.main), two: hex(o.two) } : o);
const HEART = s => { s.moveTo(0, -.92); s.bezierCurveTo(-.40, -.56, -1.06, -.20, -1.02, .36); s.bezierCurveTo(-.98, .86, -.30, 1.02, 0, .46); s.bezierCurveTo(.30, 1.02, .98, .86, 1.02, .36); s.bezierCurveTo(1.06, -.20, .40, -.56, 0, -.92); }, STAR = s => { for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, l = i & 1 ? .54 : 1.02; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * l, Math.sin(a) * l); } s.closePath(); };
const WING = q => s => { s.moveTo(0, .10); s.bezierCurveTo(q * .28, .92, q * 1.10, .98, q * 1.02, .40); s.bezierCurveTo(q * .98, .08, q * .60, .04, q * .30, .02); s.bezierCurveTo(q * .80, -.10, q * .92, -.44, q * .66, -.74); s.bezierCurveTo(q * .44, -1.00, q * .14, -.60, 0, -.26); s.closePath(); };
// something flat with soft edges, r across, facing along x
const flat = (draw, r, thick) => { const s = new THREE.Shape(); draw(s); const g = new THREE.ExtrudeGeometry(s, { depth: thick / r, bevelEnabled: true, bevelThickness: thick / r * .8, bevelSize: .12, bevelOffset: -.06, bevelSegments: 3, curveSegments: 7 }); g.translate(0, 0, -thick / r / 2); g.scale(r, r, r); g.rotateY(PI / 2); return g; };
// pieces of one, hung from 0 down -y: [geometry, which colour: a number is a bead, or main, two or cord]
export function charmParts(what, size = 1) {
  const at = (g, x, y, z) => (g.translate(x, y, z), g), S = size, out = [[at(new THREE.CylinderGeometry(.0022 * S, .0022 * S, .115 * S, 5), 0, -.0575 * S, 0), 'cord']]; for (let i = 0; i < 5; i++) out.push([at(new THREE.SphereGeometry([.0078, .0102, .0078, .0102, .0084][i] * S, 12, 9), 0, (-.022 - i * .0208) * S, 0), i]);
  const y = -.150 * S; if (what === 'heart') out.push([at(flat(HEART, .034 * S, .012 * S), 0, y, 0), 'main']); if (what === 'star') out.push([at(flat(STAR, .038 * S, .011 * S), 0, y, 0), 'main']);
  if (what === 'butterfly') out.push(...[-1, 1].map(q => { const g = flat(WING(q), .040 * S, .004 * S); g.rotateY(q * .42); return [at(g, 0, y, 0), 'main']; }), [at(new THREE.CapsuleGeometry(.0042 * S, .034 * S, 3, 8), 0, y, 0), 'two']);
  if (what === 'cherry') out.push(...[[-.020, -.044], [.021, -.052]].flatMap(([z, d]) => [[at(new THREE.SphereGeometry(.0205 * S, 16, 12), 0, y + d * S + .020 * S, z * S), 'main'], [at(new THREE.CylinderGeometry(.0024 * S, .0024 * S, .052 * S, 5).rotateX(z > 0 ? -.42 : .42), 0, y + (d * .5 + .037) * S, z * S * .5), 'two']]), [at(flat(WING(1), .020 * S, .003 * S).rotateX(-.5), 0, y + .030 * S, .004 * S), 'two']);
  return out;
}
// a butterfly for the hair, wings half up
export const clipParts = r => [-1, 1].map(q => flat(WING(q), r, r * .09).rotateY(q * .55));

// ---- hung from one point and swinging: a weight on a string. push: what shoves it, in whatever space it hangs in, gravity and all
// push p out of anything solid it has got into, r is how thick it is itself. head: leave the head out, it is hanging from there
const ab = new THREE.Vector3(), ap = new THREE.Vector3();
export function clear(p, solid, r, head) { for (const { a, b, r: R, soft } of solid) { if (head && soft) continue; ab.subVectors(b, a); const t = Math.min(1, Math.max(0, ap.subVectors(p, a).dot(ab) / (ab.dot(ab) || 1))); ap.copy(a).addScaledVector(ab, t); ab.subVectors(p, ap); const l = ab.length() || 1e-6; if (l < R + r) p.copy(ap).addScaledVector(ab, (R + r) / l); } return p; }
export class Swing {
  constructor(l = .15) { this.l = l; this.p = new THREE.Vector3(0, -l, 0); this.v = new THREE.Vector3(); this.from = new THREE.Vector3(1e9, 0, 0); this.d = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.x = new THREE.Vector3(); this.z = new THREE.Vector3(); }
  step(dt, at, push, solid) {
    const { p, v, d, l } = this; if (this.from.distanceToSquared(at) > .25) { p.copy(at).addScaledVector(push, l / (push.length() || 1)); v.set(0, 0, 0); } this.from.copy(at); const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n;
    for (let i = 0; i < n && h > 0; i++) { v.addScaledVector(push, h).multiplyScalar(Math.exp(-1.9 * h)); d.copy(p); p.addScaledVector(v, h).sub(at).setLength(l).add(at); if (solid) for (let k = 0; k < 4; k++) clear(p, solid, .050).sub(at).setLength(l).add(at); v.subVectors(p, d).divideScalar(h).clampLength(0, 3.2); }
  }
  // where the thing on the end of it is drawn: hung from at, turned to face front
  pose(at, front) { const { d, x, z, m, p } = this; d.subVectors(at, p).normalize(); x.copy(front).addScaledVector(d, -front.dot(d)); if (x.lengthSq() < 1e-6) x.set(d.y, -d.x, 0); x.normalize(); z.crossVectors(x, d); return m.makeBasis(x, d, z).setPosition(at); }
}
