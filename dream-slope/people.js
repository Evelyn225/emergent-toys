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
    const helmet = Math.max(sd.ell(p, [.10, 1.60, -.07], [.135, .135, .145]), -(sd.box(p, [.16, 1.50, -.20], [.10, .08, .12], .03))), face = sd.ell(p, [.11, 1.555, -.09], [.095, .115, .105]), gog = Math.max(sd.ell(p, [.13, 1.585, -.12], [.115, .05, .115]), -.0 - p[2] * .0);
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

function arm(c) { // the sleeve runs back along +z from a fist at the origin
  const parts = p => {
    const rad = Math.hypot(p[0], p[1]), w = Math.sin(p[2] * 62 + Math.sin(p[0] * 30) * 1.3 + p[1] * 16) * .0052 + Math.sin(p[2] * 27 + p[1] * 40) * .006;
    const sleeve = sd.cap(p, [0, 0, .20], [.02, -.05, .78], .069, .115) - w * clamp((p[2] - .12) * 7);
    const cuff = sd.cap(p, [0, 0, .105], [0, 0, .15], .074, .079) + Math.cos(p[2] * 150) * .0022, strap = 9;
    let hand = sd.mix(sd.ell(p, [0, .004, -.01], [.052, .037, .066]), sd.cap(p, [0, 0, .03], [0, 0, .13], .042, .052), .03);
    for (let i = 0; i < 4; i++) { const x = -.036 + i * .024, l = [.93, 1.04, 1, .82][i]; hand = sd.mix(hand, sd.mix(sd.cap(p, [x, .012, -.055], [x * 1.12, .004, -.055 - .050 * l], .0165, .0155), sd.cap(p, [x * 1.12, .004, -.055 - .050 * l], [x * 1.1, -.030, -.06 - .060 * l], .0155, .0135), .006), .008); }
    hand = sd.mix(hand, sd.mix(sd.cap(p, [.038, -.004, .012], [.066, -.010, -.030], .019, .0175), sd.cap(p, [.066, -.010, -.030], [.058, -.022, -.068], .0175, .0145), .006), .012);
    const pad = sd.box(p, [0, .036, .012], [.032, .009, .028], .008);
    return [sleeve, cuff, strap, hand, pad];
  };
  const cols = [c.sleeve, c.cuff, c.strap, c.glove, c.pad];
  return mesh(p => Math.min(...parts(p)), [-.13, -.19, -.15], [.16, .13, .80], .0085, p => { const d = parts(p); let k = 0; for (let i = 1; i < 5; i++) if (d[i] < d[k]) k = i; if (k !== 2 && Math.abs(p[2] - .125) < .16 && p[2] > .02 && k !== 4) { const o = k === 1 ? (d[0] < d[3] ? 0 : 3) : 1, u = clamp(.5 + (d[o] - d[k]) / .012, .5, 1); return [0, 1, 2].map(i => cols[k][i] * u + cols[o][i] * (1 - u)).concat(.8); } const seam = k === 3 && Math.abs(Math.sin((p[0] + .048) * 131)) < .12 ? .6 : k === 0 && Math.abs(p[0] - .02) < .006 ? .55 : 1; return [cols[k][0] * seam, cols[k][1] * seam, cols[k][2] * seam, cols[k][3] ?? .8]; });
}

function topsheet() { // the board's own picture: a carpet that keeps opening into itself, and one word
  const c = document.createElement('canvas'); c.width = 512; c.height = 2048; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 2048);
  gr.addColorStop(0, '#f6f1e4'); gr.addColorStop(.38, '#f3c9a4'); gr.addColorStop(.62, '#e0605a'); gr.addColorStop(1, '#27385f'); x.fillStyle = gr; x.fillRect(0, 0, 512, 2048);
  const rec = (a, b, s, n) => { if (!n) return; x.fillStyle = ['#17233f', '#2d5f7a', '#17233f', '#f7efe0', '#17233f'][n % 5]; x.fillRect(a + s / 3, b + s / 3, s / 3, s / 3); for (let i = 0; i < 9; i++) if (i !== 4) rec(a + (i % 3) * s / 3, b + Math.floor(i / 3) * s / 3, s / 3, n - 1); };
  for (let i = 0; i < 4; i++) { x.globalAlpha = [.16, .5, .85, .6][i]; rec(0, i * 512, 512, 5); } x.globalAlpha = 1;
  x.strokeStyle = '#17233f'; x.lineWidth = 5; x.fillStyle = '#d8372f'; x.beginPath(); x.arc(256, 400, 150, 0, 7); x.fill(); x.fillStyle = '#fffaf0'; x.font = '200px DreamSign'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('夢', 256, 408);
  x.font = '30px DreamDot'; x.fillStyle = '#17233f'; x.fillText('待ってますね', 256, 610); for (let i = 0; i < 240; i++) { x.strokeStyle = `rgba(255,255,255,${Math.random() * .3})`; x.lineWidth = Math.random() * 1.6; x.beginPath(); const a = Math.random() * 512, b = Math.random() * 2048; x.moveTo(a, b); x.lineTo(a + Math.random() * 80 - 40, b + Math.random() * 70); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Everything you can see of yourself, in camera space (-z is ahead)
export function viewmodel() {
  const root = new THREE.Group(), body = solidMaterial({ hands: true }), c = { sleeve: [.075, .17, .27], cuff: [.92, .50, .12], strap: [.62, .30, .06], glove: [.105, .095, .10], pad: [.17, .155, .15, .5] };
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
