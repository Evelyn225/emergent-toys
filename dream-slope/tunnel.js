// The railway's tunnels, from inside, and what shows you the way over to them. path.js says where they go and how wide they are, ride.js keeps you in
// them, and the light in there is worked out in shaders.js (bored, boreLight), out of the two curves that are put in a small texture here
import * as THREE from './three.module.min.js';
import { clamp, smooth } from './util.js';
import { tram, centre, hill, height, trail, siding, aside, WIDE, SPRING, BORE, FORK, HOOD, seed } from './path.js';
import { Tramway, SET } from './tramway.js';
import { Glow, SLICE, ROUND } from './haze.js';
import { PARTS, parts, GLOWS, LEFT, leftovers } from './underground.js';
import { Loose } from './loose.js';
import { U, boreMaterial, solidMaterial } from './shaders.js';
import { depths, lamps2, post_, board, arrow } from './coaches.js';

const PI = Math.PI, BAY = 8, N = BORE / BAY, SEE = 190, OUT = 24; // how far off you can be and still see into one; how far outside it the curves are given
const mesh = (P, NN, UV, K, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('kind', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return g; };
// 8 m of it, z running back up the hill from 0 to -8: a wall, two ribs that stand out from it, and a floor. uv: along, and how far round or across
export function bay() {
  const P = [], NN = [], UV = [], K = [], I = [], add = (p, n, u, k) => { P.push(...p); NN.push(...n); UV.push(...u); K.push(k); return K.length - 1; }, n = 18, tall = SPRING + .5;
  const round = r => { const l = [[-r, -.5, 1, 0, 0], [-r, SPRING * .5, 1, 0, .5 + SPRING * .5]]; for (let i = 0; i <= n; i++) { const a = PI - i / n * PI; l.push([Math.cos(a) * r, SPRING + Math.sin(a) * r, -Math.cos(a), -Math.sin(a), tall + i / n * PI * r]); } l.push([r, SPRING * .5, -1, 0, tall + PI * r + SPRING * .5], [r, -.5, -1, 0, tall * 2 + PI * r]); return l; };
  const skin = (r, z0, z1, k) => { const l = round(r); let was = null; for (const [x, y, nx, ny, u] of l) { const a = add([x, y, z0], [nx, ny, 0], [-z0, u], k), b = add([x, y, z1], [nx, ny, 0], [-z1, u], k); if (was) I.push(was[0], was[1], a, a, was[1], b); was = [a, b]; } };
  const edge = (r0, r1, z, s) => { const A = round(r0), B = round(r1); let was = null; for (let i = 0; i < A.length; i++) { const a = add([A[i][0], A[i][1], z], [0, 0, s], [-z, A[i][4]], 1), b = add([B[i][0], B[i][1], z], [0, 0, s], [-z, B[i][4]], 1); if (was) I.push(was[0], was[1], a, a, was[1], b); was = [a, b]; } };
  skin(WIDE + .24, 0, -BAY, 0); for (const [z, d] of [[0, .62], [-4, .46]]) { skin(WIDE - .06, z, z - d, 1); edge(WIDE - .06, WIDE + .26, z, 1); edge(WIDE - .06, WIDE + .26, z - d, -1); }
  for (const s of [-1, 1]) { const x = s * (WIDE + .24), a = add([x, -.05, 0], [0, 1, 0], [0, x], 2), b = add([x, -.05, -BAY], [0, 1, 0], [BAY, x], 2), c = add([0, -.05, 0], [0, 1, 0], [0, 0], 2), d = add([0, -.05, -BAY], [0, 1, 0], [BAY, 0], 2); I.push(a, b, c, c, b, d); }
  return mesh(P, NN, UV, K, I);
}
// the glass in the top of the way in: half of the cathedral's rose
export function fan() { const P = [0, SPRING, 0], NN = [0, 0, 1], UV = [.5, .5], K = [3], I = [], n = 24; for (let i = 0; i <= n; i++) { const a = i / n * PI, x = Math.cos(a), y = Math.sin(a); P.push(x * (WIDE + .05), SPRING + y * (WIDE + .05), 0); NN.push(0, 0, 1); UV.push(.5 + x * .5, .5 + y * .5); K.push(3); if (i) I.push(0, i, i + 1); } return mesh(P, NN, UV, K, I); }

// where everything that shows you the way there stands: [which, x, t, which way it is turned]
export function signs(n) {
  const l = [], side = (t, d) => [centre(t) - trail(t) + d, t]; for (const [a, b, half] of [[n.up - 112, n.up - 6, 3.9], [n.to - 118, n.to - 6, 4.3]]) for (let i = 0; i <= 8; i++) { const t = a + (b - a) * i / 8, w = half + .5 * (i === 8); for (const s of [-1, 1]) if (trail(t) - s * w > 8.4) l.push(['post', ...side(t, s * w), s > 0 ? 0 : PI]); }
  for (const t of [n.up - 122, n.far - 8]) l.push(['board', centre(t) - (t < n.near ? 8.6 : 14.5), t, .18]);
  for (const [a, b, m] of [[n.up - 104, n.up - 20, 6], [n.to - 96, n.to - 16, 6]]) for (let i = 0; i < m; i++) { const t = a + (b - a) * i / (m - 1), x = centre(t) - trail(t), s = Math.atan(centre(t + 1) - trail(t + 1) - x); l.push(['arrow', x + (a > n.near ? 3.2 : 0), t, -s]); } return l; // and arrows, in dye, on the snow
}

export class Tunnels {
  constructor(scene) {
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); this.m = new THREE.Matrix4(); this.e = new THREE.Euler(); this.way = new Tramway(); this.now = null; this.within = 0;
    const own = boreMaterial(), solid = solidMaterial({ cap: .9 }), bare = solidMaterial({ cap: .45 }), inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; };
    this.bays = inst(bay(), own, N + 16); this.glass = inst(fan(), own, 2); this.lamps = inst(lamps2(), bare, 20); this.dark = inst(depths(), bare, 4); this.posts = inst(post_(), solid, 40); this.boards = inst(board(), solid, 2); this.arrows = inst(arrow(), bare, 14); this.glow = new Glow(this.group, 150);
    this.parts = {}; for (const [k, f] of Object.entries(PARTS)) this.parts[k] = inst(f(), bare, k === 'services' ? N * 2 : k === 'mouth' ? 1 : 24); this.loose = new Loose(scene, bare, LEFT, 24);
    this.all = [this.bays, this.glass, this.lamps, this.dark, this.posts, this.boards, this.arrows, this.glow.mesh, ...Object.values(this.parts)]; this.data = new Float32Array(80 * 4); const x = U.uBoreMap.value = this.map = new THREE.DataTexture(this.data, 80, 1, THREE.RGBAFormat, THREE.FloatType); x.minFilter = x.magFilter = THREE.NearestFilter; x.needsUpdate = true;
  }
  put(o, x, y, z, turn = 0, lo = 0, hi = 0) { if (o.count >= o.instanceMatrix.count) return; this.m.makeRotationY(turn).setPosition(x, y, z); this.m.elements[3] = lo; this.m.elements[7] = hi; o.setMatrixAt(o.count++, this.m); }
  // how much light and how many slices the picture can afford: level is the Detail setting
  update(S, off, level = 2) {
    const n = tram(S.t) || tram(S.t + 1000), B = U.uBore.value; for (const o of this.all) o.count = 0; this.group.visible = !!n; this.within = 0; if (!n) { B.z = 0; return; }
    const night = U.uNight.value, low = S.t > n.from + SEE, a0 = low ? n.to : n.up, a1 = a0 + BORE, open = S.t > a0 - SEE && S.t < a1 + SEE, l = this.way.lay(n), at = this.at ||= {}; this.now = n;
    for (const [t, turn, own] of [[n.up, 0, 1], [n.from, PI, 0], [n.to, 0, 0], [n.down, PI, 1]]) { const x = centre(t) - aside(n, t), y = hill(x, t); if (!open || t < a0 || t > a1) this.put(this.dark, x - off.x, y - off.y, -t - off.z, turn); if (own) this.put(this.glass, x - off.x, y - off.y, -t - off.z, turn); }
    if (S.t < n.to) { const key = `${seed} ${n.n}`; if (this.sown !== key) { this.sown = key; this.list = signs(n).map(([k, x, t, r]) => [k, x, height(x, t), t, r]); } const c = [1, .56, .22]; for (const [k, x, y, t, r] of this.list) { if (t < S.t - 30 || t > S.t + 700) continue; const X = x - off.x, Y = y - off.y - .1, Z = -t - off.z; if (k === 'arrow') { this.put(this.arrows, X, Y + .1, Z, r, 0, 420); const e = this.m.elements, g = Math.atan((height(x, t - 1.5) - height(x, t + 1.5)) / 3); this.m.makeRotationFromEuler(this.e.set(g, r, 0, 'YXZ')).setPosition(X, Y + .20, Z); e[3] = 0; e[7] = 420; this.arrows.setMatrixAt(this.arrows.count - 1, this.m); continue; } this.put(k === 'post' ? this.posts : this.boards, X, Y, Z, r, 0, 690); if (night > .02 && t < S.t + 260) k === 'post' ? this.glow.add(ROUND, X + Math.cos(r) * .42, Y + 1.98, Z, 2.3, 2.1, 260, c, .34 * night) : this.glow.add(ROUND, X, Y + 3.6, Z, 5.5, 4.2, 260, c, .20 * night); } }
    if (!open) { B.z = 0; for (const o of this.all) o.visible = o.count > 0; for (const o of this.all) o.instanceMatrix.needsUpdate = true; return; }
    const key = `${seed} ${a0} ${off.x} ${off.y}`; if (this.key !== key) { this.key = key; for (let i = 0; i < 80; i++) { const t = a0 - OUT + i * 4, x = centre(t) - aside(n, t), e = low ? t - n.to : n.from - t, q = this.way.at(t, at, l), one = e < FORK + 2; this.data.set([x - off.x, hill(x, t) - off.y, (one ? x : q.x) - off.x, (one ? hill(x, t) : q.y - SET) - off.y], i * 4); } this.map.needsUpdate = true; }
    B.set(-a0 - off.z, BORE, 1, low ? 1 : -1); const d = this.data, k = a => (a + OUT) / 4 * 4, e = this.m.elements;
    const length = (a, way) => { const o = this.bays, i = k(a) + way * 2, j = k(a + BAY) + way * 2; if (o.count >= o.instanceMatrix.count) return; e.fill(0); e[0] = e[5] = e[10] = e[15] = 1; e[8] = -(d[j] - d[i]) / BAY; e[9] = -(d[j + 1] - d[i + 1]) / BAY; e[11] = way; e[12] = d[i]; e[13] = d[i + 1]; e[14] = B.x - a; o.setMatrixAt(o.count++, this.m); };
    const seen = a => a0 + a > S.t - BORE; for (let a = 0; a < BORE; a += BAY) { if (!seen(a + BAY)) continue; length(a, 0); const f = low ? a + BAY : BORE - a; if (f > FORK + 2) length(a, 1); }
    // what has been put up in there, and what has grown. On the left only where there is a wall on the left
    const fit = (o, a, left) => { if (o.count >= o.instanceMatrix.count) return; const i = k(a), j = k(a + BAY), h = -(d[j] - d[i]) / BAY, g = -(d[j + 1] - d[i + 1]) / BAY, q = left ? -1 : 1, z = left ? -BAY : 0; e.fill(0); e[0] = e[10] = q; e[5] = e[15] = 1; e[7] = 210; e[8] = h * q; e[9] = g * q; e[12] = d[i] + h * z; e[13] = d[i + 1] + g * z; e[14] = B.x - a + z; o.setMatrixAt(o.count++, this.m); }, P = this.parts, gap = a => { const i = k(a), q = d[i] - d[i + 2]; return q > .25 && q < WIDE * 2 + .8; };
    for (let a = 0; a < BORE; a += BAY) if (seen(a + BAY)) { if (!a) fit(P.mouth, a); for (const left of gap(a) || gap(a + BAY) ? [false] : [false, true]) { fit(P.services, a, left); const what = parts(a, left); if (!what) continue; fit(P[what], a, left); const c = GLOWS[what], i = k(a) + 4; if (c) this.glow.add(ROUND, d[i] + (left ? -3.2 : 3.2), d[i + 1] + (what[0] === 'g' ? 1.1 : 2.4), B.x - a - 4, 2.1, 1.8, 130, c, what[0] === 'g' ? .19 : .09); } }
    for (let a = 8; a < BORE; a += 16) if (seen(a)) { const i = k(a), f = low ? a : BORE - a, apart = d[i] - d[i + 2]; if (apart < .5 || apart > WIDE + 4.6) this.put(this.lamps, d[i], d[i + 1], B.x - a, 0); if (apart > WIDE + 4.6 && f < 190) this.put(this.lamps, d[i + 2], d[i + 3], B.x - a, 0); if (apart < .5 || apart > 9) for (const s of [-1, 1]) this.glow.add(ROUND, d[i] + s * 3.9, d[i + 1] + 3.8, B.x - a, 1.7, 1.5, 150, [1, .52, .20], .20); }
    // what comes in: more slices nearer the end, where there is more of it to see
    const many = [6, 8, 11, 14][level], sum = 7.2 / many; for (const far of [0, 1]) if (!far && !seen(26)) continue; else for (let i = 0; i < many; i++) { const q = 1 + 25 * ((i + .5) / many) ** 1.5, a = far ? BORE - q : q, j = Math.floor((a + OUT) / 4), u = (a + OUT) / 4 - j, x = d[j * 4] + (d[j * 4 + 4] - d[j * 4]) * u, y = d[j * 4 + 1] + (d[j * 4 + 5] - d[j * 4 + 1]) * u; this.glow.add(SLICE, x, y + 5.4, B.x - a, 4.7, 5.6, 0, [1, .95, .86], .34 * sum * (1 + q * .05)); }
    if (night > .02) for (const a of [0, BORE]) if (seen(a)) this.glow.add(ROUND, d[k(a)], d[k(a) + 1] + 4.5, B.x - a - (a ? 1.5 : -1.5), 8.5, 7, 420, [1, .50, .18], .16 * night); // and at night it is the other way about: it is lighter in there
    { const a = S.t - a0, in_ = S.under ? clamp(Math.min(a, BORE - a) / 26) : 0; this.within = in_ * in_ * (3 - 2 * in_); } for (const o of this.all) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; }
  }
  // what is standing about in there. Called as you move, not as it is drawn
  move(dt, S, off) { const n = tram(S.t) || tram(S.t + 260), low = n && S.t > n.from + 60, a0 = n && (low ? n.to : n.up), on = n && S.t > a0 - 150 && S.t < a0 + BORE + 30, key = on && `${seed} ${a0}`; if (on && this.site?.key !== key) { const own = t => centre(t) - aside(n, t), open = t => { const q = siding(n, t) - aside(n, t); return q > .1 && q < WIDE * 2 + 1; }; this.site = { key, list: leftovers(n, low, seed, own, hill, open), floor: hill, walls: (c, v, r) => { const q = c[0] - own(c[2]), lim = WIDE - r; if (Math.abs(q) > lim && c[2] > a0 && c[2] < a0 + BORE) { c[0] -= q - Math.sign(q) * lim; if (v[0] * q > 0) v[0] *= -.4; } } }; } this.loose.set(on ? this.site : null); this.loose.update(dt, S, off); }
  shade(on) { this.loose.group.visible = !on && !!this.loose.site; if (on) { this.was = this.group.visible; this.group.visible = false; } else this.group.visible = this.was; } // they hang in the air, or are under the ground: no shadows
  warm(on) { this.loose.warm(on); this.group.visible = on; for (const o of this.all) { o.count = on ? 1 : 0; o.visible = on; } }
}
