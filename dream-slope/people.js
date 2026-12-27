// Soft shapes, grown from distance fields: the rider in front, the people who just stand there, your own gloves.
import * as THREE from './three.module.min.js';
import { sd, mesh, merge, paint, clamp, rng } from './util.js';
import { solidMaterial } from './shaders.js';

const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

// Travel is -z, and a regular rider faces +x with the left foot in front
export function riderGeometry(c) {
  const parts = p => {
    const fold = Math.sin(p[1] * 46 + p[0] * 13 + p[2] * 17) * .004 + Math.sin(p[1] * 83 - p[2] * 31) * .002;
    let legs = sd.mix(sd.cap(p, [-.10, .74, -.10], [.17, .47, -.25], .118, .092), sd.cap(p, [.17, .47, -.25], [.03, .20, -.29], .092, .088), .03);
    legs = sd.mix(legs, sd.mix(sd.cap(p, [-.10, .74, .10], [.17, .47, .25], .118, .092), sd.cap(p, [.17, .47, .25], [.03, .20, .29], .092, .088), .03), .05) - fold * 1.4;
    let coat = sd.mix(sd.ell(p, [-.08, .82, 0], [.18, .17, .20]), sd.cap(p, [-.05, .95, 0], [.07, 1.25, -.03], .165, .185), .08);
    coat = sd.mix(coat, sd.mix(sd.cap(p, [.05, 1.31, -.17], [.04, 1.13, -.42], .078, .066), sd.cap(p, [.04, 1.13, -.42], [.14, 1.08, -.64], .064, .054), .02), .05);
    coat = sd.mix(coat, sd.mix(sd.cap(p, [.05, 1.31, .15], [-.05, 1.12, .38], .078, .066), sd.cap(p, [-.05, 1.12, .38], [.09, 1.04, .58], .064, .054), .02), .05) - fold;
    coat = Math.min(coat, sd.ell(p, [.03, 1.42, -.03], [.10, .07, .10])); // a hood, down
    const pack = sd.box(p, [-.17, 1.13, 0], [.10, .22, .15], .07) + Math.abs(Math.sin(p[1] * 14)) * .004;
    const gloves = Math.min(sd.mix(sd.ell(p, [.17, 1.08, -.70], [.055, .045, .085]), sd.cap(p, [.15, 1.11, -.66], [.20, 1.15, -.69], .02), .02), sd.mix(sd.ell(p, [.12, 1.02, .64], [.05, .045, .08]), sd.cap(p, [.12, 1.05, .6], [.17, 1.09, .62], .02), .02));
    const helmet = Math.max(sd.ell(p, [.10, 1.59, -.07], [.122, .124, .134]), -(sd.box(p, [.16, 1.50, -.20], [.10, .08, .12], .03))), face = sd.ell(p, [.11, 1.555, -.09], [.095, .115, .105]), gog = Math.max(sd.ell(p, [.13, 1.585, -.12], [.115, .05, .115]), -.0 - p[2] * .0);
    const boots = Math.min(sd.mix(sd.cap(p, [-.05, .10, -.29], [.13, .09, -.29], .062, .055), sd.cap(p, [.0, .12, -.29], [.03, .27, -.29], .075, .082), .04), sd.mix(sd.cap(p, [-.05, .10, .29], [.13, .09, .29], .062, .055), sd.cap(p, [.0, .12, .29], [.03, .27, .29], .075, .082), .04));
    return [legs, coat, pack, gloves, helmet, face, gog, boots];
  };
  const cols = [c.legs, c.coat, c.pack, c.gloves, c.helmet, [.80, .56, .44], [.95, .45, .12, .06], [.09, .09, .11]];
  const g = mesh(p => Math.min(...parts(p)), [-.36, .02, -.86], [.38, 1.80, .80], .021, p => { const d = parts(p); let k = 0; for (let i = 1; i < d.length; i++) if (d[i] < d[k]) k = i; const q = cols[k], v = k === 1 && Math.abs(p[1] - 1.12) < .035 ? 1.5 : 1; return [Math.min(q[0] * v, 1), Math.min(q[1] * v, 1), Math.min(q[2] * v, 1), q[3] ?? .82]; });
  const deck = new THREE.CapsuleGeometry(.14, 1.28, 6, 16); deck.applyMatrix4(M(0, 0, 0, Math.PI / 2)); const pos = deck.attributes.position; for (let i = 0; i < pos.count; i++) { const z = pos.getZ(i), a = Math.max(0, Math.abs(z) - .56); pos.setY(i, pos.getY(i) * .05 + .03 + a * a * 1.6); } deck.computeVertexNormals();
  const straps = [-.29, .29].map(z => paint(new THREE.TorusGeometry(.085, .014, 6, 16, Math.PI), [.05, .05, .06], .5, M(.02, .1, z, 0, 0, 0)));
  return merge([g, paint(deck, (x, y, z) => Math.abs(z) > .5 ? c.board[1] : c.board[0], .3), ...straps]);
}
export const RIDER = { legs: [.80, .73, .58], coat: [.70, .07, .06], pack: [.07, .10, .16], gloves: [.05, .05, .06], helmet: [.04, .42, .48, .25], board: [[.95, .75, .2], [.1, .3, .5]] };

// someone in a long coat, looking away
export function standing(seed) {
  const r = rng(seed), coat = r.pick([[.09, .09, .12], [.42, .10, .10], [.62, .56, .44], [.12, .20, .30], [.75, .75, .72]]), hair = r.pick([[.04, .03, .03], [.12, .07, .04], [.5, .5, .5]]), um = r.chance(.45);
  const f = p => { const x = Math.abs(p[0]); const legs = Math.min(sd.cap([x, p[1], p[2]], [.075, .02, 0], [.08, .7, 0], .055, .07), sd.cap([x, p[1], p[2]], [.08, .04, 0], [.085, .035, .1], .05, .042)); let c = sd.cap(p, [0, .62, 0], [0, 1.28, 0], .20, .15) + Math.sin(Math.atan2(p[2], p[0]) * 9) * .008 * clamp(1.1 - p[1]); c = sd.mix(c, sd.cap([x, p[1], p[2]], [.17, 1.32, 0], [.23, .80, .03], .058, .05), .035); const head = sd.ell(p, [0, 1.58, .01], [.088, .115, .10]), h = sd.ell(p, [0, 1.605, -.018], [.105, .12, .112]); return [legs, c, head, h]; };
  const g = mesh(p => Math.min(...f(p)), [-.36, -.04, -.34], [.36, 1.80, .34], .026, p => { const d = f(p); let k = 0; for (let i = 1; i < 4; i++) if (d[i] < d[k]) k = i; return [...[[.05, .05, .07], coat, [.78, .58, .47], hair][k], .9]; });
  if (!um) return g;
  const cup = new THREE.SphereGeometry(.62, 16, 5, 0, 6.2832, 0, 1.05), col = r.pick([[.75, .08, .08], [.9, .9, .86], [.1, .2, .4]]); return merge([g, paint(cup, col, .5, M(.1, 1.66, 0)), paint(new THREE.CylinderGeometry(.008, .008, 1.1, 5), [.1, .1, .1], .4, M(.2, 1.72, .04))]);
}

// how closed in a spot is, from the distance field itself
const shut = (f, p, n) => { let o = 0; for (const [h, w] of [[.004, 1], [.010, .7], [.022, .5]]) o += Math.max(0, h - f([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h])) / h * w; return clamp(1.04 - o * .62, .18, 1); };
// fingers half curled, each three lengths of cloth: [root x, root z, how far it splays, length]
const FINGERS = [[-.0400, -.046, -.13, .90], [-.0135, -.055, -.03, 1.04], [.0135, -.054, .05, 1], [.0385, -.043, .16, .80]].map(([x, z, out, l]) => { const p = [[x, .010, z]]; let a = .16; for (const q of [.043, .031, .025]) { const b = p[p.length - 1], c = Math.cos(a) * q * l; p.push([b[0] + Math.sin(out) * c, b[1] - Math.sin(a) * q * l, b[2] - Math.cos(out) * c]); a += .62; } return p; });
const THUMB = [[.040, -.006, .022], [.066, -.013, -.008], [.074, -.020, -.037], [.069, -.027, -.060]];
function chain(p, pts, r0, r1) { let d = 9; for (let i = 0; i < 3; i++) { const a = r0 + (r1 - r0) * i / 3, s = sd.cap(p, pts[i], pts[i + 1], a * 1.03, a * .95); d = i ? sd.mix(d, s, .0025) : s; } for (let i = 1; i < 3; i++) { const q = pts[i], u = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); d += .0008 * Math.exp(-Math.pow((u - r0) / .0035, 2)); } return d; }

function arm(c) { // the sleeve runs back along +z from a hand at the origin
  const body = p => { let h = sd.mix(sd.ell(p, [0, .002, -.012], [.054, .029, .058]), sd.cap(p, [0, 0, .03], [0, 0, .11], .040, .050), .026); h = sd.mix(h, sd.ell(p, [.030, -.010, .016], [.026, .021, .036]), .012); return h - .0012 * Math.sin(p[2] * 210 + Math.sin(p[0] * 70)) * clamp((p[2] - .035) * 40) * clamp((.07 - p[2]) * 60); };
  const hand = p => {
    const palm = body(p), th = chain(p, THUMB, .0180, .0142); let fin = 9; for (const f of FINGERS) fin = Math.min(fin, chain(p, f, .0142, .0118)); // no blending between fingers, so there is a line between them
    const lea = Math.min(sd.mix(palm, fin, .006), sd.mix(palm, th, .010));
    const rib = Math.max(sd.cap(p, [0, 0, .03], [0, 0, .12], .0445, .053), .060 - p[2]) + Math.cos(p[2] * 900) * .0007; // a knitted wrist
    return [lea, rib];
  };
  const cuffs = p => {
    const a = Math.atan2(p[1], p[0]), w = Math.sin(p[2] * 58 + Math.sin(a * 2) * 1.6) * .0050 + Math.sin(p[2] * 31 + a * 3) * .0060 + Math.abs(Math.sin(p[2] * 23 + a)) * .005;
    return [sd.cap(p, [0, 0, .24], [.02, -.05, .80], .070, .115) - w * clamp((p[2] - .17) * 8), Math.max(sd.cap(p, [0, 0, .09], [0, 0, .20], .064, .078), .098 - p[2]) + Math.cos(p[2] * 260) * .0016];
  };
  const pick = d => { let k = 0; for (let i = 1; i < d.length; i++) if (d[i] < d[k]) k = i; return k; }, fh = p => Math.min(...hand(p)), fs = p => Math.min(...cuffs(p)), both = p => Math.min(fh(p), fs(p));
  const h = mesh(fh, [-.092, -.094, -.168], [.098, .066, .125], .0036, (p, n) => {
    const q = pick(hand(p)) ? c.wrist : c.glove, o = shut(both, p, n); return [q[0] * o, q[1] * o, q[2] * o, .97];
  });
  const s = mesh(fs, [-.13, -.19, .085], [.16, .13, .80], .0085, (p, n) => { const k = pick(cuffs(p)), q = k ? c.cuff : c.sleeve, o = shut(both, p, n), m = !k && Math.abs(p[0] - .02) < .006 ? .6 : 1; return [q[0] * m * o, q[1] * m * o, q[2] * m * o, .9]; });
  return merge([h, s]);
}

function topsheet() { // the board's own picture: a carpet that keeps opening into itself, and one word
  const c = document.createElement('canvas'); c.width = 512; c.height = 2048; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 2048);
  gr.addColorStop(0, '#10182b'); gr.addColorStop(.45, '#1c2d4c'); gr.addColorStop(.75, '#6b3a55'); gr.addColorStop(1, '#d8745a'); x.fillStyle = gr; x.fillRect(0, 0, 512, 2048);
  const tree = (X, Y, a, l, n) => { if (!n) return; const u = X + Math.cos(a) * l, v = Y + Math.sin(a) * l; x.lineWidth = n * .9; x.strokeStyle = `rgba(236,226,205,${.10 + n * .075})`; x.beginPath(); x.moveTo(X, Y); x.lineTo(u, v); x.stroke(); tree(u, v, a - .46, l * .76, n - 1); tree(u, v, a + .46, l * .76, n - 1); }; // a tree of trees
  tree(256, 1180, -Math.PI / 2, 190, 10); tree(256, 1180, Math.PI / 2, 190, 10); x.strokeStyle = 'rgba(236,226,205,.75)'; x.lineWidth = 5; x.strokeRect(56, -40, 400, 2200);
  x.fillStyle = '#d8372f'; x.beginPath(); x.arc(256, 350, 140, 0, 7); x.fill(); x.fillStyle = '#fffaf0'; x.font = '200px DreamDot'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('夢', 256, 356);
  for (let i = 0; i < 240; i++) { x.strokeStyle = `rgba(255,255,255,${Math.random() * .3})`; x.lineWidth = Math.random() * 1.6; x.beginPath(); const a = Math.random() * 512, b = Math.random() * 2048; x.moveTo(a, b); x.lineTo(a + Math.random() * 80 - 40, b + Math.random() * 70); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Everything you can see of yourself, in camera space (-z is ahead)
export function viewmodel() {
  const root = new THREE.Group(), body = solidMaterial({ hands: true }), c = { sleeve: [.075, .17, .27], cuff: [.92, .50, .12], glove: [.115, .125, .155], wrist: [.080, .088, .110] };
  const g = arm(c), left = new THREE.Group(), right = new THREE.Group(), l = new THREE.Mesh(g, body), r = new THREE.Mesh(g, body); r.scale.x = -1; left.add(l); right.add(r);
  const deck = new THREE.Group(), n = 60, m = 14, P = [], UV = [], I = [], len = 1.62, at = s => { // s 0 at the back, 1 at the nose
    const z = -s * len, a = Math.max(0, s - .80) / .20, w = (.128 + .022 * Math.pow(Math.abs(s - .42) / .4, 2)) * Math.sqrt(Math.max(0, 1 - Math.pow(a, 2.5))); return [w, a * a * .115, z]; };
  for (let i = 0; i <= n; i++) { const s = 1 - Math.pow(1 - i / n, 1.5), [w, y, z] = at(s); for (let j = 0; j <= m; j++) { const q = j / m * 2 - 1; P.push(q * w, y, z); UV.push(.5 + q * w / .31, s * .999); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const top = new THREE.BufferGeometry(); top.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); top.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); top.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 4).fill(.42), 4)); top.setIndex(I); top.computeVertexNormals();
  deck.add(new THREE.Mesh(top, solidMaterial({ hands: true, map: topsheet(), double: true })));
  const E = [], EC = [], EI = []; for (const q of [-1, 1]) for (let i = 0; i <= n; i++) { const s = 1 - Math.pow(1 - i / n, 1.5), [w, y, z] = at(s), o = E.length / 3; E.push(q * w, y + .001, z, q * (w + .003), y - .008, z, q * (w + .003), y - .008, z, q * (w + .005), y - .016, z); EC.push(.10, .12, .16, .5, .10, .12, .16, .5, .82, .85, .9, .08, .82, .85, .9, .08); if (i) for (const k of [0, 2]) EI.push(o + k, o + k + 1, o + k - 4, o + k + 1, o + k - 3, o + k - 4); }
  const rim = new THREE.BufferGeometry(); rim.setAttribute('position', new THREE.Float32BufferAttribute(E, 3)); rim.setAttribute('color', new THREE.Float32BufferAttribute(EC, 4)); rim.setIndex(EI); rim.computeVertexNormals(); deck.add(new THREE.Mesh(rim, solidMaterial({ hands: true, double: true })));
  // the front boot, across the board in its binding
  const bf = p => { const lace = Math.sin(p[0] * 150) * .0018; let b = sd.mix(sd.cap(p, [-.09, .052, 0], [.10, .045, 0], .052, .046), sd.cap(p, [-.06, .06, 0], [-.05, .17, 0], .056, .058), .05) + lace * (p[1] > .08 ? 1 : 0); const sole = sd.box(p, [.005, .014, 0], [.155, .016, .056], .014), pants = sd.cap(p, [-.055, .155, 0], [-.06, .20, 0], .056, .060) - Math.sin(p[1] * 110 + p[0] * 30) * .004; const st = (x, w) => Math.max(Math.abs(b) - .010, Math.abs(p[0] + p[1] * .55 - x) - w) - .003, toe = st(.12, .020), ank = st(.045, .026), base = sd.box(p, [.0, -.006, 0], [.14, .010, .075], .008), hb = 9, side = Math.max(Math.abs(Math.abs(p[2]) - .068) - .006, Math.max(Math.abs(p[0] + .01) - .10, Math.abs(p[1] - .03) - .03 + p[0] * .1)); const buckle = sd.box(p, [.03, .125, .055], [.022, .012, .014], .005); return [b, sole, pants, toe, ank, base, hb, side, buckle]; };
  const bc = [[.16, .145, .13, .75], [.05, .05, .05], [.075, .10, .15], [.05, .05, .06, .4], [.05, .05, .06, .4], [.06, .06, .07, .4], [.75, .22, .16, .3], [.06, .06, .07, .35], [.7, .7, .72, .15]];
  const boot = new THREE.Mesh(mesh(p => Math.min(...bf(p)), [-.21, -.03, -.14], [.19, .42, .18], .0088, p => { const d = bf(p); let k = 0; for (let i = 1; i < d.length; i++) if (d[i] < d[k]) k = i; const q = bc[k]; return [q[0], q[1], q[2], q[3] ?? .85]; }), body); boot.position.set(.0, .014, -.53); boot.rotation.y = -.30; deck.add(boot);
  root.add(left, right, deck); return { root, left, right, deck, material: body };
}
