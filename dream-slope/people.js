// Soft shapes, grown from distance fields: the rider in front, the people who just stand there, your own board.
import * as THREE from './three.module.min.js';
import { sd, mesh, merge, paint, clamp, rng, noise, smooth } from './util.js';
import { solidMaterial, contactMaterial } from './shaders.js';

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

function topsheet() { // the board's own picture: a carpet that keeps opening into itself, and one word
  const c = document.createElement('canvas'); c.width = 512; c.height = 2048; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 2048);
  gr.addColorStop(0, '#10182b'); gr.addColorStop(.45, '#1c2d4c'); gr.addColorStop(.75, '#6b3a55'); gr.addColorStop(1, '#d8745a'); x.fillStyle = gr; x.fillRect(0, 0, 512, 2048);
  const tree = (X, Y, a, l, n) => { if (!n) return; const u = X + Math.cos(a) * l, v = Y + Math.sin(a) * l; x.lineWidth = n * .9; x.strokeStyle = `rgba(236,226,205,${.10 + n * .075})`; x.beginPath(); x.moveTo(X, Y); x.lineTo(u, v); x.stroke(); tree(u, v, a - .46, l * .76, n - 1); tree(u, v, a + .46, l * .76, n - 1); }; // a tree of trees
  tree(256, 1180, -Math.PI / 2, 190, 10); tree(256, 1180, Math.PI / 2, 190, 10); x.strokeStyle = 'rgba(236,226,205,.75)'; x.lineWidth = 5; x.strokeRect(56, -40, 400, 2200);
  x.fillStyle = '#d8372f'; x.beginPath(); x.arc(256, 350, 140, 0, 7); x.fill(); x.fillStyle = '#fffaf0'; x.font = '200px DreamDot'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('夢', 256, 356);
  for (let i = 0; i < 240; i++) { x.strokeStyle = `rgba(255,255,255,${Math.random() * .3})`; x.lineWidth = Math.random() * 1.6; x.beginPath(); const a = Math.random() * 512, b = Math.random() * 2048; x.moveTo(a, b); x.lineTo(a + Math.random() * 80 - 40, b + Math.random() * 70); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// What you can see of yourself: root is held in front of the camera, for the hand; deck is the board and your front leg, and
// lives in the world under your feet (-z is ahead, 0 is where you stand)
export function viewmodel() {
  const root = new THREE.Group(), body = solidMaterial({ keep: true, board: true }), AT = .62, FEET = [-.42, .10];
  const deck = new THREE.Group(), n = 60, m = 14, P = [], UV = [], I = [], len = 1.92, at = s => { // s 0 at the back, 1 at the nose
    const z = -s * len, a = Math.max(Math.max(0, s - .82) / .18, Math.max(0, .15 - s) / .15), w = (.128 + .022 * Math.pow(Math.abs(s - .42) / .4, 2)) * Math.sqrt(Math.max(0, 1 - Math.pow(a, 2.5))); return [w, a * a * .115, z]; };
  for (let i = 0; i <= n; i++) { const s = .5 - .5 * Math.cos(i / n * Math.PI), [w, y, z] = at(s); for (let j = 0; j <= m; j++) { const q = j / m * 2 - 1; P.push(q * w, y, z); UV.push(.5 + q * w / .31, s * .999); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const top = new THREE.BufferGeometry(); top.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); top.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); top.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 4).fill(.42), 4)); top.setIndex(I); top.computeVertexNormals();
  deck.add(new THREE.Mesh(top, solidMaterial({ keep: true, board: true, map: topsheet(), double: true })));
  const E = [], EC = [], EI = []; for (const q of [-1, 1]) for (let i = 0; i <= n; i++) { const s = .5 - .5 * Math.cos(i / n * Math.PI), [w, y, z] = at(s), o = E.length / 3; E.push(q * w, y + .001, z, q * (w + .003), y - .008, z, q * (w + .003), y - .008, z, q * (w + .005), y - .016, z); EC.push(.10, .12, .16, .5, .10, .12, .16, .5, .82, .85, .9, .08, .82, .85, .9, .08); if (i) for (const k of [0, 2]) EI.push(o + k, o + k + 1, o + k - 4, o + k + 1, o + k - 3, o + k - 4); }
  const rim = new THREE.BufferGeometry(); rim.setAttribute('position', new THREE.Float32BufferAttribute(E, 3)); rim.setAttribute('color', new THREE.Float32BufferAttribute(EC, 4)); rim.setIndex(EI); rim.computeVertexNormals(); deck.add(new THREE.Mesh(rim, solidMaterial({ keep: true, board: true, double: true })));
  // boots, toes to the right of the board, each strapped into a binding
  const bf = p => {
    const x = p[0], y = p[1], z = p[2], lean = x + .035 - (y - .10) * .16, shaft = sd.cap([lean * .86, y, z], [0, .10, 0], [0, .25, 0], .052, .056), foot = sd.mix(sd.cap(p, [-.075, .062, 0], [.045, .058, 0], .046, .044), sd.cap(p, [.045, .058, 0], [.115, .050, 0], .044, .040), .02);
    const boot = Math.max(sd.mix(foot, shaft, .045), y - .262) - .0022 * smooth(.010, .0, Math.abs(((y * 22 + x * 6) % 1 + 1) % 1 - .5) - .38) * smooth(.02, .05, x + .06 - (y - .1) * .1), sole = sd.box([x, y, z / (1 - .16 * smooth(.06, .15, x))], [.018, .020, 0], [.150, .013, .049], .010), cuff = Math.max(Math.abs(shaft) - .006, Math.abs(y - .252) - .012) - .002;
    const strap = (c, k, w) => Math.max(Math.abs(Math.min(boot, sole)) - .008, Math.abs(x + y * k - c) - w, .030 - y) - .0025, ankle = strap(.085, .62, .021), toe = strap(.128, .10, .015), buckle = Math.min(sd.box(p, [.012, .118, .056], [.024, .011, .010], .004), sd.box(p, [.122, .066, .046], [.017, .009, .009], .004));
    const plate = sd.box(p, [.012, .002, 0], [.128, .008, .070], .006), rail = Math.max(Math.abs(Math.abs(z) - .064) - .005, Math.abs(x + .012) - .088, Math.abs(y - .028) - .026 + Math.max(0, x) * .16), hx = x + .108 - (y - .05) * .10, back = Math.max(Math.abs(Math.hypot(hx - .052, z) - .062) - .0045, hx - .020, Math.abs(y - .135) - .112 + Math.abs(z) * .5) - .002;
    return [boot, sole, cuff, ankle, toe, buckle, Math.min(plate, rail), back]; };
  const bc = [[.56, .50, .40, .8], [.05, .05, .055, .8], [.20, .17, .14, .9], [.06, .06, .07, .55], [.06, .06, .07, .55], [.86, .56, .10, .5], [.07, .07, .08, .5], [.62, .10, .07, .5]];
  const boot = new THREE.Mesh(mesh(p => Math.min(...bf(p)), [-.16, -.016, -.092], [.19, .28, .092], .0062, p => { const d = bf(p); let k = 0; for (let i = 1; i < d.length; i++) if (d[i] < d[k]) k = i; return bc[k]; }), body); FEET.forEach((z, i) => { const b = i ? boot.clone() : boot; b.position.set(-.012, .014, z - AT); b.rotation.y = i ? .10 : -.24; deck.add(b); });
  // each leg is two bones: shin and thigh, from the joint at 0 to the joint at L (up y). Loose trousers, creased most at the knee
  const L = .46, crease = (p, k) => noise(p[0] * 13 + p[2] * 8, p[1] * 15 - p[2] * 7 + k) * .0075 + noise(p[0] * 24 - p[2] * 15, p[1] * 40 + p[0] * 12 + k) * .0034, cloth = (f, k) => new THREE.Mesh(mesh(p => f(p) + crease(p, k), [-.15, -.13, -.15], [.15, L + .15, .15], .0115, p => { const v = 1 - 26 * Math.max(0, crease(p, k)), s = Math.abs(p[2]) < .006 ? .8 : 1; return [.185 * v * s, .162 * v * s, .128 * v * s, .94]; }), body);
  const shin = p => Math.max(sd.mix(sd.cap(p, [0, 0, 0], [-.012, L * .6, 0], .078, .082), sd.cap(p, [-.012, L * .6, 0], [0, L, 0], .082, .076), .03), -.045 - p[1] + .006 * Math.sin(p[0] * 40)), thigh = p => sd.mix(sd.cap(p, [0, 0, 0], [.006, L * .5, 0], .078, .094), sd.cap(p, [.006, L * .5, 0], [0, L, 0], .094, .118), .03), legs = FEET.map((_, i) => [cloth(shin, i * 5), cloth(thigh, 9 + i * 5)]);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), K = new THREE.Vector3(), B = new THREE.Matrix4(), lay = (m, a, b, side) => { Y.subVectors(b, a); const l = Y.length() || 1; Y.divideScalar(l); X.copy(side).addScaledVector(Y, -side.dot(Y)).normalize(); Z.crossVectors(X, Y); m.quaternion.setFromRotationMatrix(B.makeBasis(X, Y, Z)); m.position.copy(a); m.scale.set(1, l / L, 1); };
  const stand = (i, foot, hip, knee) => { Y.subVectors(hip, foot); const d = Y.length(), R = Math.max(.335, d * .507), up = Math.sqrt(Math.max(0, R * R - d * d / 4)); // long enough to reach, never so long that the knees fold up in front of you
     Y.normalize(); X.copy(knee).addScaledVector(Y, -knee.dot(Y)).normalize(); K.copy(foot).addScaledVector(Y, d / 2).addScaledVector(X, up); lay(legs[i][0], foot, K, knee); lay(legs[i][1], K, hip, knee); };
  for (const o of deck.children) o.position.z += AT; const world = new THREE.Group(); world.add(deck);
  // the dark the board keeps under itself, which is what sits it on the snow
  const under = new THREE.Mesh(new THREE.PlaneGeometry(.62, 2.3).rotateX(-Math.PI / 2), contactMaterial()); under.position.set(-.03, -.028, AT - .96); under.renderOrder = 1; world.add(under); const all = new THREE.Group(); for (const l of legs) all.add(...l); return { root, deck: world, legs: all, feet: FEET.map(z => new THREE.Vector3(-.040, .262, z)), stand, under, material: body };
}
