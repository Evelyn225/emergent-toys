// Something the size of a cathedral that comes up over the edge of the ridge, steps across the run while you ride under it, and
// goes down the other side. It is a joro spider, more or less: a paper lantern for a body, a mask for a face, and lamps on its legs.
// Its feet stay where they are put: each leg is worked back from where its foot is to where its hip has got to.
import { floods } from './flood.js';
import * as THREE from './three.module.min.js';
import { sd, mesh, merge, paint, clamp, damp, smooth, noise } from './util.js';
import { centre, height, nave, CELL } from './path.js';
import { solidMaterial } from './shaders.js';

const PI = Math.PI, INK = [.016, .018, .034, .30], GOLD = [.72, .47, .10, .28], YELLOW = [.60, .43, .13, .5], STRAW = [.62, .47, .22, .92], IVORY = [.80, .74, .62, .55], RED = [.62, .035, .03, .4], WHITE = [.86, .86, .82, .8];
export const FEMUR = 36, SHANK = 67, TALL = 42, STRIDE = 27, SWING = .43; // metres, how far it gets in one round of steps, and how much of a round each foot spends in the air
// round from the face: where each leg joins, where its foot would like to be, and how big it is
const LEGS = [[.55, .52, 63, 1.06], [1.10, 1.12, 54, .98], [1.72, 1.92, 47, .84], [2.40, 2.62, 63, 1.05]];
export const HIPS = [-1, 1].flatMap(s => LEGS.map(([a, b, r, k], i) => ({ s, i, k, x: s * Math.sin(a) * 5.4, y: -.6, z: Math.cos(a) * 5.6 - .8, hx: s * Math.sin(b) * r, hz: Math.cos(b) * r, beat: (i + (s > 0 ? 1 : 0)) % 2 * .5 + i * .021 }))); // four step while four stand, the front of them a moment before the back, and never fewer than four down

// a skin round a line: at(u) is the middle, r(u, a) how thick, col(u, a, bump) what colour
function tube(at, r, col, rings, sides) {
  const P = [], C = [], I = [], a = new THREE.Vector3(), b = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= rings; i++) { const u = i / rings; a.set(...at(Math.max(0, u - .004))); b.set(...at(Math.min(1, u + .004))); X.subVectors(b, a).normalize(); Y.crossVectors(Z, X).normalize(); const z = X.clone().cross(Y), m = at(u); for (let j = 0; j <= sides; j++) { const q = j / sides * 2 * PI, c = Math.cos(q), s = Math.sin(q), R = r(u, q); P.push(m[0] + (Y.x * c + z.x * s) * R, m[1] + (Y.y * c + z.y * s) * R, m[2] + (Y.z * c + z.z * s) * R); C.push(...col(u, q)); } }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const q = i * (sides + 1) + j, w = q + sides + 1; I.push(q, q + 1, w, q + 1, w + 1, w); }
  return solid(P, C, I, sides + 1);
}
function solid(P, C, I, seam) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals(); if (seam) { const n = g.attributes.normal; for (let i = 0; i < n.count; i += seam) { const j = i + seam - 1, x = n.getX(i) + n.getX(j), y = n.getY(i) + n.getY(j), z = n.getZ(i) + n.getZ(j), l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); n.setXYZ(j, x / l, y / l, z / l); } } return g; }
const put = (x, y, z, dir, s = 1) => { const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize())); return m.scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z); };
const lathe = (prof, n, col, m) => paint(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), n), col, .5, m), ball = (r, x, y, z, col, n = 18) => paint(new THREE.SphereGeometry(r, n, n * .7 | 0), col, .5, new THREE.Matrix4().makeTranslation(x, y, z));
const band = (u, list) => list.some(([a, b]) => u > a && u < b), near = (u, c, w) => Math.exp(-(((u - c) / w) ** 2));

// stiff hairs, leaning towards the foot
function hairs(at, r, n, len, seed) { const P = [], C = [], I = []; for (let i = 0; i < n; i++) { const h = (k) => (Math.sin(i * 127.1 + k * 311.7 + seed * 74.7) * 43758.5453) % 1, u = .03 + .93 * Math.abs(h(1)), q = Math.abs(h(2)) * 2 * PI, m = at(u), e = at(Math.min(1, u + .02)), R = r(u, q) * .96, L = len * (.5 + .9 * Math.abs(h(3))) * (1 - .45 * u), l = Math.hypot(e[0] - m[0], e[1] - m[1]) || 1, tx = (e[0] - m[0]) / l, ty = (e[1] - m[1]) / l, nx = -ty * Math.cos(q), ny = tx * Math.cos(q), nz = Math.sin(q), w = .035 + .05 * (1 - u), o = P.length / 3;
    for (const [a, b] of [[-1, 0], [1, 0], [0, 1.4]]) P.push(m[0] + nx * R + (-nz * -ty * 0 + tx * b) * w, m[1] + ny * R + ty * b * w, m[2] + nz * R + a * w); P.push(m[0] + nx * (R + L) + tx * L * .8, m[1] + ny * (R + L) + ty * L * .8, m[2] + nz * (R + L)); for (let k = 0; k < 4; k++) C.push(.05, .045, .05, .8); I.push(o, o + 1, o + 3, o + 1, o + 2, o + 3, o + 2, o, o + 3); }
  return solid(P, C, I); }

export function femur() { // from the hip at 0 out along +x, +y is the top of it
  const at = u => [u * FEMUR, 1.9 * Math.sin(PI * u), 0], r = (u, q) => (1.05 + .75 * Math.sin(PI * Math.min(1, u * 1.15)) ** .8 + .42 * near(u, .985, .022) + .30 * near(u, .02, .03)) * (1 + .035 * Math.cos(q * 5)) + .05 * Math.sin(u * 420) * near(u, .5, .5) * .25;
  const col = (u, q) => near(u, .955, .010) > .4 || near(u, .055, .010) > .4 ? GOLD : band(u, [[.30, .43], [.64, .80]]) ? (Math.abs(Math.cos(q * 2.5 + u * 3)) < .16 ? INK : YELLOW) : INK;
  const l = [tube(at, r, col, 120, 22), hairs(at, r, 420, 1.5, 1)];
  for (const u of [.36, .72]) { const [x, y] = at(u); l.push(paint(new THREE.TorusGeometry(r(u, 0) + .10, .16, 8, 26), RED, .5, new THREE.Matrix4().makeRotationY(PI / 2).setPosition(x, y, 0))); } // a cord to hang a lamp from
  return merge(l.map(plain));
}
export function shank() { // from the knee at 0 to the claws at SHANK
  const at = u => [u * SHANK, 5.2 * Math.sin(PI * Math.pow(u, .72)) + 1.1 * near(u, .16, .07), 0], r = (u, q) => (1.24 * Math.pow(1 - u, .75) + .27 + .34 * near(u, .012, .018) + .26 * near(u, .165, .012) + .20 * near(u, .58, .010) + .10 * near(u, .84, .008)) * (1 + .03 * Math.cos(q * 5));
  const col = (u, q) => [.03, .165, .58, .84].some(c => near(u, c, .006) > .35) ? GOLD : band(u, [[.24, .36], [.47, .56], [.63, .72], [.80, .83]]) ? (Math.abs(Math.cos(q * 2.5 + u * 5)) < .14 ? INK : YELLOW) : INK;
  const l = [tube(at, r, col, 170, 18), hairs(at, r, 620, 1.35, 2)];
  for (const a of [-.55, 0, .55]) { const c = v => [SHANK - .7 + 2.3 * v, .1 + .8 * Math.sin(v * 2.4) - .9 * v, 2.0 * Math.sin(a) * v]; l.push(tube(c, u => .26 * (1 - u) + .02, () => INK, 10, 8)); }
  return merge(l.map(plain));
}
const plain = g => { for (const k in g.attributes) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; };

function mask() { // a young woman, asleep, with her teeth blacked and her brows painted on too high. +z is out
  const f = p => { const [x, y, z] = p, ax = Math.abs(x); let d = sd.mix(sd.ell(p, [0, .15, 0], [2.30, 3.05, 1.55]), sd.ell(p, [0, -1.95, .35], [1.15, 1.05, 1.0]), .5);
    d = sd.mix(d, sd.ell([ax, y, z], [1.10, -.55, .75], [.80, .75, .62]), .35); d = sd.mix(d, sd.cap(p, [0, .75, 1.40], [0, -.42, 1.86], .13, .27), .22); d = sd.mix(d, sd.ell([ax, y, z], [.22, -.50, 1.66], [.20, .17, .22]), .10); // cheeks, nose
    d = sd.mix(d, sd.ell([ax, y, z], [.92, .48, 1.10], [.68, .33, .34]), .12); // lids
    const lip = Math.min(sd.ell(p, [0, -1.22, 1.44], [.62, .16, .26]), sd.ell(p, [0, -1.58, 1.42], [.50, .19, .26])); d = sd.mix(d, lip, .06); d = Math.max(d, -sd.ell(p, [0, -1.40, 1.72], [.46, .065, .30]));
    d = Math.max(d, -sd.ell([ax, y + .10 * (ax - .92) ** 2 * 2, z], [.92, .28, 1.50], [.56, .055, .22])); return Math.max(d, -.35 - z); };
  return mesh(f, [-2.5, -3.2, -.45], [2.5, 3.4, 2.35], .075, p => { const [x, y, z] = p, ax = Math.abs(x);
    if (y > 2.25 - .28 * ax * ax * .5 && ax > .035) return [.012, .012, .016, .35]; if (z < -.1) return INK; const slit = y - .28 + .20 * (ax - .92) ** 2; if (Math.abs(ax - .92) < .60 && Math.abs(slit) < .085) return [.008, .008, .01, .3]; if (Math.abs(ax - .92) < .62 && slit > 0 && slit < .16) return [.30, .20, .16, .5];
    if (ax < .44 && Math.abs(y + 1.40) < .06) return [.008, .008, .01, .2]; if (ax < .66 && z > 1.2 && (y < -1.06 - .16 * (ax * 2 - .3) ** 2 && y > -1.36 || y <= -1.44 && y > -1.78 + .3 * ax * ax)) return RED;
    const b = Math.exp(-(((ax - .82) / .40) ** 2) - ((y - 1.62) / .19) ** 2), rouge = .35 * Math.exp(-(((ax - 1.25) / .5) ** 2) - ((y + .5) / .5) ** 2), v = 1 + .10 * noise(x * 3, y * 3); return [IVORY[0] * (1 - b * .85) * v, IVORY[1] * (1 - b * .87) * (1 - rouge * .45) * v, IVORY[2] * (1 - b * .85) * (1 - rouge * .5) * v, 1.10]; }, true);
}
const EYES = [[1.75, 5.55, 7.45, 1.30], [3.75, 4.75, 5.75, .72], [2.85, 6.60, 4.75, .62], [4.45, 3.15, 5.95, .52]]; // the first pair move
export function trunk() { // what the legs go into, with the face
  const f = p => { const [x, y, z] = p, ax = Math.abs(x), a = Math.atan2(ax, z + 1.4); let d = sd.mix(sd.ell(p, [0, .4, -1.5], [6.1, 3.7, 6.4]), sd.ell(p, [0, 2.6, 4.2], [4.4, 3.7, 4.6]), 1.6); d += .28 * Math.exp(-((((a % .62) - .31) / .05) ** 2)) * smooth(.8, 2.5, y) * smooth(2, -1, z); // the seams run in to a dimple
    d += .7 * Math.exp(-(x * x + (z + 1.4) ** 2) / 1.6) * smooth(1, 3, y); for (const h of HIPS) if (h.s > 0) d = sd.mix(d, sd.cap([ax, y, z], [h.x * .55, .1, h.z * .6], [h.x * 1.04, h.y, h.z * 1.04], 2.1, 1.75), .35);
    for (const [ex, ey, ez, er] of EYES) d = sd.mix(d, sd.ell([ax, y, z], [ex, ey - er * .15, ez - er * .55], [er * 1.25, er * 1.2, er]), .25); for (const s of [1]) d = sd.mix(d, sd.cap([ax, y, z], [1.35, -.6, 7.0], [1.5, -5.0, 8.3], 1.55, 1.05), .4); d = sd.mix(d, sd.cap(p, [0, .8, -6.5], [0, 2.0, -9.2], 1.7, 1.5), .8); return d; };
  const l = [mesh(f, [-8.4, -6.6, -10.6], [8.4, 7.9, 10.6], .27, (p, n) => { const [x, y, z] = p, ax = Math.abs(x), a = Math.atan2(ax, z + 1.4), ray = Math.abs((a % .62) - .31); if (y > 1.2 && z < 2.4 && z > -7) { if (ray < .035) return GOLD; return ray > .20 ? INK : [.50, .50, .46, .75]; } for (const [ex, ey, ez, er] of EYES) if (Math.hypot(ax - ex, y - ey, z - ez) < er * 1.22) return GOLD; if (y < -1 && z > 6 && Math.abs(y + 3.6) < .35) return GOLD; return INK; }, true)];
  const m = mask(); m.applyMatrix4(new THREE.Matrix4().makeRotationX(.12).scale(new THREE.Vector3(1.38, 1.38, 1.38)).setPosition(0, -.35, 8.9)); l.push(m);
  for (const s of [-1, 1]) { for (const [x, y, z, r] of EYES.slice(1)) l.push(ball(r, s * x, y, z, [1, .16, .06, 3.2])); // six that only glow
    const c = u => [s * (1.55 - .9 * Math.sin(u * 1.5)), -4.9 - 3.6 * u, 8.4 + .9 * Math.sin(u * 2.6) - 1.4 * u]; l.push(tube(c, u => .62 * (1 - u) ** .7 + .03, u => u < .12 ? GOLD : [.10, .012, .012, .12], 26, 12)); // the fangs
    for (let i = 0; i < 26; i++) { const a = i / 26 * 2.4 - .3, q = [s * (1.6 + 2.6 * Math.sin(a + .5)), 3.2 + 3.6 * Math.cos(a * .9), 5.4 - i % 3 * .8]; l.push(lathe([[.09, 0], [.05, 1.0], [.005, 2.0 + (i % 4) * .35]], 5, [.42, .40, .36, .8], put(...q, [s * Math.sin(a) * .9, .8, .35 - i % 3 * .3]))); } } // hair, silver
  for (let i = 0; i < 7; i++) { const a = (i - 3) * .30; l.push(lathe([[.10, 0], [.13, .1], [.04, .4], [.035, 3.4], [.30, 3.5], [.34, 3.85], [.12, 4.2], [0, 4.25]], 9, i % 2 ? GOLD : RED, put(Math.sin(a) * 2.6, 6.4 - Math.abs(a) * .8, 3.6, [Math.sin(a) * 1.5, 1.1, -.25]))); } // pins in it
  return merge(l.map(plain));
}

const HALF = 15.5, WIDE = 10.6, fat = s => WIDE * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 2.3)), .5) * (1 - .10 * s);
export function lantern() { // the abdomen, joined on at 0 and running back along -z: paper over hoops, lit from inside, painted
  const at = s => [0, 0, -HALF * (s + 1)], N = 26, S = 190, R = 128, P = [], C = [], I = [], S1 = .93;
  for (let i = 0; i <= S; i++) { const s = -S1 + 2 * S1 * i / S, w = Math.abs(Math.sin(s / S1 * N * PI / 2)), r = fat(s) * (.962 + .038 * Math.sqrt(w)); for (let j = 0; j <= R; j++) { const a = j / R * 2 * PI, x = Math.sin(a), y = Math.cos(a); /* a = 0 is the top */ P.push(x * r, y * r * .94, at(s)[2]);
      const hoop = w < .13 ? .45 : 1, top = smooth(-.15, .35, y), bandy = Math.sin((s + .16 * Math.cos(a * 2)) * 11), k = Math.abs(a > PI ? a - 2 * PI : a); let c = [1, .62, .26], g = 1.55; // plain paper, with a lamp behind it
      if (top > .5) { if (bandy > .25) { c = [.10, .16, .28]; g = 1.12; } else if (bandy > .10) { c = [.03, .03, .05]; g = 1; } else c = [.95, .60, .20]; } if (Math.abs(top - .5) < .16) { c = [.05, .02, .03]; g = 1; }
      if (s > .52 && y < .5) { const q = noise(a * 5, s * 9) * .06; if (s + q > .60) { c = [.95, .07, .04]; g = 1.7; } }
      const u = (s + .05) / .46, v = (a - PI) / .95; if (y < -.15) { const lid = .62 * (1 - u * u * .92), e = Math.abs(v), d = Math.hypot(u * .82, v * 1.35); // on the underside, an eye, wide open
        if (Math.abs(u) < 1.05 && e < lid + .11 && e > lid - .035) { c = [.02, .015, .02]; g = 1; } else if (Math.abs(u) < 1 && e < lid) { c = [1, .90, .70]; g = 1.8; if (d < .54) { const ray = .5 + .5 * Math.sin(Math.atan2(v, u) * 22); c = d > .49 ? [.03, .01, .01] : [.95, .16 + .30 * ray, .03]; g = 1.75; } if (d < .23) { c = [.01, .01, .012]; g = 1; } if (Math.hypot(u * .82 - .15, v * 1.35 - .17) < .07) { c = [1, 1, 1]; g = 2.6; } }
        else if (Math.abs(u) < 1.2 && e < .98 && e > lid + .12 && Math.abs(Math.sin((u + v * Math.sign(v) * .25 * Math.sign(u)) * 15)) < .22 && e < lid + .34) { c = [.02, .015, .02]; g = 1; } } // and its lashes
      C.push(c[0] * hoop, c[1] * hoop, c[2] * hoop, g); } }
  for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const q = i * (R + 1) + j, w = q + R + 1; I.push(q, q + 1, w, q + 1, w + 1, w); } const l = [solid(P, C, I, R + 1)];
  const back = new THREE.Matrix4().makeRotationX(-PI / 2), cap = (z, f) => { const m = new THREE.Matrix4().makeRotationX(f * -PI / 2).setPosition(0, 0, z), r = fat(S1); l.push(lathe([[r + .5, -.9], [r + .75, -.55], [r + .55, -.1], [r + .65, .25], [r + .1, .6], [r * .7, .8], [r * .66, 1.5], [r * .3, 1.7], [0, 1.75]], 48, (x, y, z_) => Math.hypot(x, z_) > r + .5 ? GOLD : INK, m)); for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI; l.push(paint(new THREE.SphereGeometry(.20, 8, 6), GOLD, .3, new THREE.Matrix4().makeTranslation(Math.cos(a) * r * .84, .95, Math.sin(a) * r * .84).premultiply(m))); } };
  void back; cap(at(-S1)[2], -1); cap(at(S1)[2], 1);
  for (const [x, y] of [[-.8, .5], [.8, .5], [-.55, -.6], [.55, -.6]]) l.push(lathe([[.62, 0], [.5, 1.2], [.22, 2.4], [0, 2.5]], 14, y > 0 ? INK : GOLD, put(x, y, at(S1)[2] - 1.5, [x * .35, y * .3, -1]))); // where the silk comes from
  // a straw rope round it, as round a tree with somebody living in it, and folded paper hanging from that
  const s0 = -.70, r0 = fat(s0) + .55, z0 = at(s0)[2]; for (let k = 0; k < 3; k++) l.push(tube(u => { const a = u * 2 * PI, h = a * 17 + k * 2 * PI / 3; return [(r0 + .42 * Math.cos(h)) * Math.sin(a), (r0 + .42 * Math.cos(h)) * Math.cos(a) * .95, z0 + .42 * Math.sin(h)]; }, () => .43, u => { const v = .85 + .3 * Math.abs(Math.sin(u * 900)); return [STRAW[0] * v, STRAW[1] * v, STRAW[2] * v, STRAW[3]]; }, 420, 7));
  for (let i = 0; i < 9; i++) { const a = PI + (i - 4) * .36, x = Math.sin(a) * (r0 + .3), y = Math.cos(a) * (r0 + .3) * .95; if (i % 2) { l.push(lathe([[.10, 0], [.42, -.3], [.38, -.7], [.55, -.9], [.75, -3.6], [.05, -3.7]].map(([r, h]) => [r, h]).reverse(), 12, (X, Y) => Y > y - .85 ? RED : STRAW, new THREE.Matrix4().makeTranslation(x, y - .3, z0))); continue; }
    const Q = [], D = [], J = []; let px = 0; for (let n = 0; n < 4; n++) { const o = Q.length / 3, sx = n % 2 ? .55 : -.25, y1 = -.3 - n * 1.35, d = n % 2 ? .10 : -.05; for (const [X, Y] of [[sx - .55, y1], [sx + .55, y1 - .25], [sx + .55, y1 - 1.75], [sx - .55, y1 - 1.5]]) { Q.push(x + X, y + Y, z0 + d); D.push(...WHITE); } J.push(o, o + 2, o + 1, o, o + 3, o + 2, o, o + 1, o + 2, o, o + 2, o + 3); px = sx; } void px; l.push(solid(Q, D, J)); const n = l.at(-1).attributes.normal; for (let q = 0; q < n.count; q++) n.setXYZ(q, 0, 0, 1); }
  return merge(l.map(plain));
}
export function lamp() { // a small red one. It hangs down from 0
  const N = 9, prof = []; for (let i = 0; i <= 54; i++) { const s = -1 + 2 * i / 54; prof.push([(.30 + .85 * Math.sqrt(Math.max(0, 1 - s * s * .92))) * (.95 + .05 * Math.sqrt(Math.abs(Math.sin((s + 1) * N * PI / 2)))), -4.6 + 1.45 * s]); }
  const l = [lathe(prof, 22, (x, y) => { const s = (y + 4.6) / 1.45, a = Math.atan2(x, 1); void a; return Math.abs(Math.sin((s + 1) * N * PI / 2)) < .2 ? [.5, .05, .02, 1.5] : [1, .13, .05, 3.0]; }), paint(new THREE.CylinderGeometry(.045, .045, 3.0, 6), RED, .8, new THREE.Matrix4().makeTranslation(0, -1.5, 0))];
  for (const y of [-3.05, -6.15]) l.push(lathe([[0, -.12], [.50, -.12], [.54, .12], [0, .12]], 18, INK, new THREE.Matrix4().makeTranslation(0, y, 0))); l.push(lathe([[.03, -2.1], [.26, -2.0], [.14, -.5], [.20, -.3], [.03, 0]], 10, [.62, .035, .03, .8], new THREE.Matrix4().makeTranslation(0, -6.2, 0))); return merge(l.map(plain));
}
function palp() { const at = u => [0, 1.6 * Math.sin(u * PI * .9) - 6.2 * u * u, 7.2 * u]; return merge([tube(u => at(u), u => .62 * (1 - u) + .30 + .22 * near(u, .5, .04) + .25 * near(u, .97, .05), u => band(u, [[.25, .42], [.62, .8]]) ? YELLOW : near(u, .5, .03) > .5 ? GOLD : INK, 50, 14)].map(plain)); }
function eyeball() { return plain(paint(new THREE.SphereGeometry(1, 40, 28), (x, y, z) => { const r = Math.acos(clamp(z, -1, 1)); return r < .30 ? [.005, .005, .006, .1] : r < .80 ? [1, .34 + .20 * Math.sin(Math.atan2(y, x) * 26), .03, 1.6 + 2.2 * smooth(.80, .34, r)] : [.035, .012, .010, .12]; }, .5)); }

const swing = u => u * u * (3 - 2 * u), V = () => new THREE.Vector3();
const STRIPS = [-34, 0, 34]; // stadium lights are as tall as its knees
export class Spider {
  constructor(scene, on = () => {}) {
    this.on = on; this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); const mat = this.mat = solidMaterial({ out: true, kumo: true, double: true }), one = g => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m; }, many = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m); return m; };
    this.body = new THREE.Group(); this.body.add(one(trunk())); this.tail = new THREE.Group(); this.tail.position.set(0, 2.1, -9.0); this.tail.add(one(lantern())); this.body.add(this.tail); this.group.add(this.body);
    const p = palp(), e = eyeball(); this.palps = [-1, 1].map(s => { const m = one(p); m.position.set(s * 3.6, -1.6, 6.6); this.body.add(m); return m; }); this.eyes = [-1, 1].map(s => { const m = one(e); m.position.set(s * EYES[0][0], EYES[0][1], EYES[0][2]); m.scale.setScalar(EYES[0][3]); this.body.add(m); return m; });
    this.upper = many(femur(), 8); this.lower = many(shank(), 8); this.lamps = many(lamp(), 16);
    this.feet = HIPS.map(() => ({ p: V(), from: V(), to: V(), u: -1, did: false })); this.knees = HIPS.map(V); this.hang = Array.from({ length: 16 }, () => ({ p: V(), was: V(), top: V() })); this.solid = HIPS.map(() => ({ kind: 'foot', x: 0, y: 0, t: 0, s: 1, sy: 6, rad: .75, ry: 0 })); this.hits = [];
    this.now = false; this.pos = V(); this.v = V(); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.a = V(); this.b = V(); this.c = V(); this.d = V(); this.f = V();
  }
  // a clear stretch ahead for it to cross: in the middle of one of the lattice's openings, nowhere near a cathedral. free: is there room for it to go over there?
  static place(t, free = () => true) { for (let q = t + 470; q < t + 720; q += 10) { const m = q % CELL, n = nave(q); if (m > 170 && m < 545 && !(n && q > n.from - 330 && q < n.to + 200) && !STRIPS.some(d => floods(Math.floor((q + d) / 48)).some(o => Math.abs(o.t - q) < 34)) && free(q)) return q; } return null; }
  // what it takes up on its way over at t: the body, and the legs either side
  static room(t) { const l = []; for (let d = -170; d <= 150; d += 14) { const x = centre(t) + d, y = Math.max(height(x, t), height(x, t - 22), height(x, t + 22)) + TALL; l.push([x, y, t, 8], [x, y + 1, t + 14, 6], [x, y - 1, t - 12, 6]); for (const s of [-1, 1]) l.push([x + s * 26, y + 12, t + s * 20, 3], [x - s * 26, y + 12, t + s * 20, 3], [x + s * 42, y - 18, t + s * 25, 3], [x - s * 42, y - 18, t + s * 25, 3]); } return l; }
  start(t, side = 1) { this.now = true; this.group.visible = true; this.t = t; this.side = side; this.age = 0; this.x = side * 150; this.yaw = -side * 1.15; this.v.set(0, 0, 0); this.duck = 0; this.dip = { x: 0, v: 0 }; this.tilt = [0, 0]; this.beat = .45; this.turn = 0; this.rise = 0; this.round = 3; this.sag = [0, 0, 0, 0];
    const y = this.under() + TALL; this.pos.set(centre(t) + this.x, y, -t); this.feet.forEach((f, i) => { this.home(i, 0, f.p); f.u = -1; f.did = false; }); this.hang.forEach(h => { h.fresh = true; }); }
  stop() { this.now = false; this.group.visible = false; this.hits.length = 0; }
  under() { const x = centre(this.t) + this.x; return Math.max(height(x, this.t), height(x - 15, this.t), height(x + 15, this.t), height(x + this.v.x * 2, this.t), height(x, this.t - 22), height(x, this.t + 22)); }
  // where a foot belongs on the ground. ahead: seconds from now. Never on the run itself
  home(i, ahead, out, way = 0) { let k = 1; do this.spot(i, ahead, out, k, way); while (Math.hypot(out.x - this.pos.x - this.v.x * ahead, out.y - this.pos.y, out.z - this.pos.z) > (FEMUR + SHANK) * HIPS[i].k * .84 && (k -= .12) > .3); return out; } // closer in, where the ground is a long way down
  spot(i, ahead, out, k, way) { const h = HIPS[i], yaw = this.yaw + this.turn * ahead, c = Math.cos(yaw), s = Math.sin(yaw); let x = this.pos.x + (h.hx * c + h.hz * s) * k + this.v.x * ahead; const z = this.pos.z + (h.hz * c - h.hx * s) * k, t = -z, d = x - centre(t), clear = 14; if (way ? d * way < clear : Math.abs(d) < clear) x = centre(t) + (way || Math.sign(d) || h.s) * clear; /* way: which side of the run it has already decided on */ return out.set(x, Math.max(height(x, t), this.pos.y - 78 * h.k), z); }
  update(dt, S, off) {
    if (!this.now) return; if (dt > .05) { const n = Math.ceil(dt / .05); for (let i = 0; i < n && this.now; i++) this.update(dt / n, S, off); return; }
    this.age += dt; const gap = this.t - S.t, sd_ = this.side, P = this.pos;
    // it crosses as you come: over the run about when you are, whatever speed you ride at. It won't wait for ever
    const want = Math.min(150 * (gap - 14) / 400, 150 - 5 * Math.max(0, this.age - 34)), go = clamp((clamp(want, -175, 150) - this.x * sd_) * .9, -13, 13) * sd_, ease = 1 - Math.exp(-1.3 * dt);
    this.v.x += (go - this.v.x) * ease; this.x += this.v.x * dt; P.x = centre(this.t) + this.x; P.z = -this.t; if (gap < -190 || gap > 900 || this.x * sd_ < -170) { this.stop(); return; }
    // it goes along facing where it is going, and turns to look at you as you get near
    const face = clamp(Math.atan2(S.x - P.x, Math.max(20, gap)), -.75, .75), near_ = smooth(330, 170, gap) * smooth(-150, -60, gap), to_ = face * near_ - sd_ * 1.15 * (1 - near_), F = this.feet; this.turn = damp(this.turn, clamp((to_ - this.yaw) * .7, -.26, .26), 1.6, dt); this.yaw += this.turn * dt;
    // one steady round of steps, as quick as it needs to be to keep up with itself and no quicker. Something that size is never in a hurry
    const pace = Math.abs(this.v.x) + Math.abs(this.turn) * 46, all = F.every(f => f.u < 0); let off_ = 0; if (all) F.forEach((f, i) => { const h = this.home(i, 0, this.a); off_ = Math.max(off_, Math.hypot(h.x - f.p.x, h.z - f.p.z)); });
    this.round = damp(this.round || 3.4, clamp(STRIDE / Math.max(pace, .1), 1.9, 3.8), 2, dt); if (pace > 1.2 || !all || off_ > 7) this.beat = (this.beat + dt / this.round) % 1;
    let sum = 0, L = 0, R = 0, A = 0, B = 0; F.forEach((f, i) => {
      const at = (this.beat + 1 - HIPS[i].beat) % 1, u = at / SWING, ahead = (1 - Math.max(0, f.u)) * SWING * this.round + (1 - SWING) * this.round * .5; // it is put down as far ahead of where it belongs as it will be behind when it is picked up
      if (f.u < 0 && u < .8 && !f.did && F.filter(q => q.u >= 0).length < 4) { f.u = 0; f.did = true; f.from.copy(f.p); this.home(i, ahead, f.to); f.way = Math.sign(f.to.x - centre(-f.to.z)); f.for = Math.max(SWING * this.round, f.to.distanceTo(f.from) / 46); } /* a long way down takes longer */ if (at >= SWING) f.did = false;
      if (f.u >= 0) { f.u = Math.min(1, f.u + dt / f.for); if (f.u < .3) { this.home(i, ahead, this.b, f.way); f.to.lerp(this.b, 1 - Math.exp(-4 * dt)); const t = -f.to.z, c = centre(t); if ((f.to.x - c) * f.way < 14) f.to.x = c + 14 * f.way; f.to.y = Math.max(height(f.to.x, t), P.y - 78 * HIPS[i].k); }
        // picked up, carried over, and put down with some care
        const w = f.u, k = swing(clamp((w - .05) / .90)), reach = Math.hypot(f.to.x - f.from.x, f.to.z - f.from.z), rise = 5 + .13 * reach + .10 * Math.abs(f.to.y - f.from.y), up = Math.pow(Math.sin(PI * Math.pow(w, .88)), 1.25); f.p.lerpVectors(f.from, f.to, k); f.p.y = f.from.y + (f.to.y - f.from.y) * swing(clamp(f.to.y > f.from.y ? w * 1.12 : (w - .06) / .94)) + rise * up;
        if (f.u >= 1) { f.u = -1; f.p.copy(f.to); this.dip.v -= .8; this.on('stomp', { x: f.p.x, y: f.p.y, t: -f.p.z }); } }
      const y = f.u >= 0 ? f.from.y + (f.to.y - f.from.y) * f.u : f.p.y, h = HIPS[i]; sum += y; if (h.s > 0) R += y; else L += y; if (h.i < 2) A += y; else B += y; });
    // it stands on what its feet stand on, and stoops for a look at you
    this.duck = damp(this.duck, (gap > 0 ? 1 - smooth(60, 165, gap) : 1 - smooth(20, 80, -gap)) * (1 - smooth(35, 95, Math.abs(this.x))), 1.5, dt); this.dip.v += (-this.dip.x * 22 - this.dip.v * 5.5) * dt; this.dip.x += this.dip.v * dt;
    const stand = Math.max(sum / 8, this.under() - 14) + TALL - 13 * this.duck; this.rise = (this.rise || 0) + ((stand - P.y) * 1.9 - this.rise * 2.7) * dt; P.y += this.rise * dt; this.tilt[0] = damp(this.tilt[0], clamp((R - L) / 4 / 95, -.3, .3), 1.2, dt); this.tilt[1] = damp(this.tilt[1], clamp((B - A) / 4 / 110, -.25, .25) + .30 * this.duck, 1.2, dt);
    this.draw(dt, S, off);
  }
  draw(dt, S, off) {
    const T = this.age, P = this.pos, B = this.body, a = this.a, b = this.b, c = this.c, d = this.d, m = this.m, breath = .35 * Math.sin(T * .9);
    B.position.set(P.x, P.y + this.dip.x + breath, P.z); B.rotation.set(this.tilt[1] + .015 * Math.sin(T * .7), this.yaw, this.tilt[0] - this.v.x * .006, 'YXZ'); B.updateMatrix();
    // the lantern swings a little behind the rest of it
    const w = this.sag, ax = -this.v.x * .018 + this.turn * -.5, ay = this.dip.v * -.02; w[1] += ((ax - w[0]) * 9 - w[1] * 2.4) * dt; w[0] += w[1] * dt; w[3] += ((ay - w[2]) * 14 - w[3] * 3) * dt; w[2] += w[3] * dt; this.tail.rotation.set(-.20 + w[2] + .02 * Math.sin(T * .9 + .6) - this.duck * .22, w[0], .5 * w[0]);
    this.palps.forEach((p, i) => { p.rotation.set(.16 * Math.sin(T * (2.1 + i * .3) + i * 2) + .25 * this.duck * Math.sin(T * 5 + i * PI), (i ? 1 : -1) * (.18 + .08 * Math.sin(T * 1.3 + i)), 0); });
    { a.set(S.x, S.y + 1.4, -S.t).applyMatrix4(m.copy(B.matrix).invert()); for (const e of this.eyes) { b.copy(a).sub(e.position); e.rotation.set(-Math.atan2(b.y, Math.hypot(b.x, b.z)), Math.atan2(b.x, b.z), 0, 'YXZ'); e.rotation.x = clamp(e.rotation.x, -.9, .9); e.rotation.y = clamp(e.rotation.y, -.8, .8); } }
    this.hits.length = 0; HIPS.forEach((h, i) => { const f = this.feet[i], l1 = FEMUR * h.k, l2 = SHANK * h.k, hip = a.set(h.x, h.y, h.z).applyMatrix4(B.matrix), to = b.subVectors(f.p, hip), D = to.length(), n = clamp(D, l2 - l1 + 2, (l1 + l2) * .992); to.divideScalar(D || 1);
      const Yc = Math.cos(this.yaw), Ys = Math.sin(this.yaw), ol = Math.hypot(h.hx, h.hz), u = c.set((h.hx * Yc + h.hz * Ys) / ol * .75, 1, (h.hz * Yc - h.hx * Ys) / ol * .75); u.addScaledVector(to, -to.dot(u)).normalize(); /* up and outwards, so it can't flip over when the leg hangs straight down */ const k = (l1 * l1 + n * n - l2 * l2) / (2 * l1 * n), s = Math.sqrt(Math.max(0, 1 - k * k)), knee = this.knees[i].copy(hip).addScaledVector(to, l1 * k).addScaledVector(u, l1 * s), end = d.copy(hip).addScaledVector(to, n); (f.at ??= V()).copy(end); (f.hip ??= V()).copy(hip);
      this.lay(this.upper, i, hip, knee, h.k, off, h.s); for (const [j, q] of [[0, .36], [1, .72]]) this.hang[i * 2 + j].top.lerpVectors(hip, knee, q).y -= .2; this.lay(this.lower, i, knee, end, h.k, off, h.s);
      if (f.u < 0 || f.u > .97) { const o = this.solid[i]; o.x = f.p.x; o.y = f.p.y - 1; o.t = -f.p.z; if (Math.abs(o.x - S.x) < 60 && Math.abs(o.t - S.t) < 60) this.hits.push(o); } });
    // the lamps are only weights on strings
    this.hang.forEach((h, i) => { const n = 5.4; if (h.fresh) { h.p.copy(h.top).y -= n; h.was.copy(h.p); h.fresh = false; } a.copy(h.p); if (dt > 0) { h.p.addScaledVector(b.subVectors(h.p, h.was), Math.exp(-.55 * dt) * dt / (h.dt || dt)); h.p.y -= 9.8 * dt * dt; h.p.x += .9 * Math.sin(T * .8 + i) * dt * dt; h.was.copy(a); h.dt = dt; } b.subVectors(h.top, h.p).normalize(); h.p.copy(h.top).addScaledVector(b, -n);
      this.q.setFromUnitVectors(c.set(0, 1, 0), b); m.makeRotationFromQuaternion(this.q).setPosition(h.top.x - off.x, h.top.y - off.y, h.top.z - off.z); this.lamps.setMatrixAt(i, m); }); this.upper.instanceMatrix.needsUpdate = this.lower.instanceMatrix.needsUpdate = this.lamps.instanceMatrix.needsUpdate = true;
    B.position.x -= off.x; B.position.y -= off.y; B.position.z -= off.z;
  }
  lay(M, i, from, to, k, off) { // x along the limb, y the outside of the bend
    const X = this.f.subVectors(to, from).normalize(), Y = (this.y_ ??= V()).set(0, 1, 0).addScaledVector(X, -X.y); if (M === this.lower) { const h = this.feet[i]; Y.subVectors(this.knees[i], (this.w_ ??= V()).addVectors(h.hip, h.at).multiplyScalar(.5)); Y.addScaledVector(X, -Y.dot(X)); } if (Y.lengthSq() < 1e-6) Y.set(0, 0, 1); Y.normalize(); const Z = (this.z_ ??= V()).crossVectors(X, Y); this.m.makeBasis(X, Y, Z).scale((this.s_ ??= V()).setScalar(k)).setPosition(from.x - off.x, from.y - off.y, from.z - off.z); M.setMatrixAt(i, this.m); }
}
