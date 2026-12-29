// Chair lifts, a long way off to the side: a line of masts, a rope going down on one side of them and up on the other, and chairs on it, always moving,
// nearly all of them empty. There is a wheel in a house at each end. Nobody gets on or off. Where one goes is worked out here in plain numbers,
// well before you can see it, out of what is there already: it is always the last to choose
import * as THREE from './three.module.min.js';
import { merge, paint, hash2, clamp } from './util.js';
import { box, pipe } from './train.js';
import { beam } from './coaches.js';
import { base, centre, height, seed, ZONE, CELL } from './path.js';
import { within } from './room.js';
import { solidMaterial, U } from './shaders.js';
import { Glow, ROUND } from './haze.js';

export const SHARE = .8, AWAY = 84, LONG = 660, HALF = 2.9, SPAN = 60, HANG = 3.4, DEEP = 165; // the share of stretches that would like one; no nearer to the run than this; how long; half the way across from rope to rope; between masts; how far under the rope you sit; the tallest mast
const GAP = 15, SPEED = 2.7, SEE = 1560, PI = Math.PI;
const flip = (n, q) => hash2(n * 11 + seed * 101, 877 + q);
// one of them: x, t and y at each end, and its masts, [how far along, x, t, how high the rope is, where the snow is]
export const along = (o, u) => { const k = u / o.long; return { x: o.x0 + (o.x1 - o.x0) * k, t: o.t0 + (o.t1 - o.t0) * k, y: o.y0 + (o.y1 - o.y0) * k }; };
const sag = (o, u) => { const m = o.masts; let i = 0; while (i < m.length - 2 && m[i + 1].u < u) i++; const a = m[i].u, b = m[i + 1].u, q = clamp((u - a) / (b - a)); return 6 * q * (1 - q) * ((b - a) / SPAN) ** 2; };
export const rope = (o, u) => { const p = along(o, u); p.y -= sag(o, u); return p; };
export class Lines {
  constructor(dream, things) { this.dream = dream; this.things = things; this.known = new Map(); this.was = seed; }
  // everything that was here first, on the rows it could meet, has to have chosen
  *others(k) { const { park, crescents, mills, fairs, ways } = this.dream; for (const q of [k - 1, k, k + 1, k + 2]) { yield* park.ask(q); yield* crescents.ask(q); for (const l of [mills, fairs]) if (!l.known.has(q)) { const v = yield* l.tries(q); if (!l.known.has(q)) l.known.set(q, v); } } for (const q of [k - 3, k - 2, k - 1, k, k + 1]) if (!ways.known.has(q)) { ways.look(q); yield; } }
  *tries(n) {
    if (n < 0 || flip(n, 0) >= SHARE) return null; const k = n * 4 + 1; yield* this.others(k); const first = flip(n, 1) < .5 ? 1 : -1;
    for (const from of [CELL + 60, CELL + 330, CELL + 620]) for (const sg of [first, -first]) for (const out of [118, 142, 100, 168]) for (const up of [48, 62, 36, 78]) { yield; const t0 = n * ZONE + from, t1 = t0 + LONG - 6, mid = (centre(t0) + centre(t1)) / 2, turn = flip(n, 2) * 24 - 12, o = { n, sg, t0, t1, x0: mid + sg * out - turn, x1: mid + sg * out + turn, y0: base(t0) + up, y1: base(t1) + up }; o.long = Math.hypot(o.t1 - o.t0, o.x1 - o.x0); if (yield* this.fits(o)) return o; }
    return null;
  }
  // is a street in the way? The openings on every side are asked, since a street can reach out of its own
  street(points) { const l = this.dream.park.lattice, F = v => Math.floor(v / CELL); for (const [x, y, t, r] of points) for (let i = F(x - 90); i <= F(x + 90) + 1; i++) for (let j = F(y - 90); j <= F(y + 90) + 1; j++) for (let k = F(t - 90); k <= F(t + 90) + 1; k++) for (const b of l.cell(i, j, k).list) if (within(b, x - i * CELL, y - j * CELL, k * CELL - t, r)) return true; return false; }
  *fits(o) {
    const P = u => along(o, u); for (let u = 0; u <= o.long; u += 20) { const p = P(u), c = centre(p.t); if (Math.abs(p.x - c) < AWAY) return false; for (const d of [-5, 0, 5]) if (height(p.x + d, p.t) > p.y - 15) return false; }
    // it is no use where nobody can see it: from the run, a little way before each part of it, the hill has to be out of the way
    let seen = 0, asked = 0; for (let u = 20; u < o.long; u += 60) { const p = P(u), T = p.t - 170, X = centre(T), Y = height(X, T) + 1.7; let ok = true; for (let q = .12; q < 1 && ok; q += .11) if (height(X + (p.x - X) * q, T + (p.t - T) * q) > Y + (p.y - 5 - Y) * q) ok = false; asked++; if (ok) seen++; } if (seen < asked * .75) return false;
    yield; const pts = []; for (let u = -8; u <= o.long + 8; u += 9) { const p = P(u); pts.push([p.x, p.y - 2, p.t, 8.5]); } if (!this.dream.free(pts)) return false; for (const p of pts) { if (this.street([p])) return false; yield; }
    // what stands on the snow under it, and how tall it is
    const near = []; for (let k = Math.floor((o.t0 - 12) / 48); k <= Math.floor((o.t1 + 12) / 48); k++) { for (const q of this.things(k)) { const u = q.t - o.t0, p = P(clamp(u, 0, o.long)); if (Math.abs(q.x - p.x) > 12 + 5 * (q.s || 1)) continue; const tall = { pine: 9, crag: 17, twig: 0, rock: 1.4 }[q.kind.replace(/\d+$/, '')] ?? 6; near.push([q.x, q.t, q.y + tall * (q.sy ?? q.s), q.kind === 'twig' ? 0 : q.kind.startsWith('crag') ? 5 * q.s : 2 * q.s]); } yield; }
    for (const [x, t, top] of near) { const p = P(clamp(t - o.t0, 0, o.long)); if (Math.abs(x - p.x) < 9 && top > p.y - 9) return false; }
    // the masts: each may move a little to miss a tree, or a street under it
    const M = o.masts = [], count = Math.round(o.long / SPAN); for (let i = 0; i <= count; i++) { let put = null; for (const d of i % count ? [0, 5, -5, 9, -9, 13, -13] : [0]) { const u = i * o.long / count + d, p = P(u), foot = height(p.x, p.t), r = i % count ? 1.6 : 4.5; if (p.y - foot > DEEP || Math.abs(height(p.x + 1, p.t) - height(p.x - 1, p.t)) > 5) continue; if (near.some(([x, t, , q]) => q && Math.hypot(x - p.x, t - p.t) < q + r)) continue; const l = []; for (let y = p.y - 8; y > foot; y -= 7) l.push([p.x, y, p.t, i % count ? 3.2 : 5]); if (l.length && (!this.dream.free(l) || this.street(l))) continue; put = { u, x: p.x, t: p.t, y: p.y, foot }; break; } if (!put) return false; M.push(put); yield; }
    return true;
  }
  fresh() { if (this.was !== seed) { this.was = seed; this.known.clear(); this.go = null; } }
  find(n) { this.fresh(); if (!this.known.has(n)) { const g = this.tries(n); let r; while (!(r = g.next()).done); this.known.set(n, r.value); } return this.known.get(n); }
  first(from = 0) { for (let n = from; n < from + 60; n++) { const o = this.find(n); if (o) return o; } return null; }
  // a thousandth of a second at a time, a minute before you could see it
  ahead(t) { this.fresh(); const n = Math.floor((t + 1500) / ZONE); for (const k of [n, n - 1]) if (k >= 0 && !this.known.has(k)) { if (this.at !== k || !this.go) { this.at = k; this.go = this.tries(k); } const end = performance.now() + 1; let r; do r = this.go.next(); while (!r.done && performance.now() < end); if (r.done) { this.known.set(k, r.value); this.go = null; } break; } if (this.known.size > 12) for (const k of this.known.keys()) if (k < n - 3) this.known.delete(k); }
  near(t) { for (const o of this.known.values()) if (o && t > o.t0 - SEE && t < o.t1 + 600) return o; return null; }
  // the room it takes, for whatever comes by later
  room(o) { return o.points ??= [...Array.from({ length: Math.ceil(o.long / 14) + 1 }, (_, i) => { const p = along(o, Math.min(o.long, i * 14)); return [p.x, p.y - 2, p.t, 8]; }), ...o.masts.flatMap(m => { const l = []; for (let y = m.y - 8; y > m.foot; y -= 8) l.push([m.x, y, m.t, 3]); return l; })]; }
}

const STEEL = [.60, .63, .66], GREEN = [.05, .23, .22], DARK = [.06, .065, .075], CREAM = [.84, .80, .68], RED = [.70, .09, .08], GLOW_ = [1, .62, .26], WARM = [1, .60, .26], TONES = [[.80, .10, .12], [.95, .66, .10], [.10, .45, .50]];
export const shaft = () => paint(new THREE.CylinderGeometry(.42, .42, 1, 12, 1, true), GREEN, .6, new THREE.Matrix4().makeTranslation(0, -.5, 0)); // one metre of mast: pulled out to as long as it has to be, so nothing on it may lean
export function head() { // the top of a mast, with 0 at the rope. x is across
  const l = [pipe(.42, .42, 1.6, 0, .1, 0, GREEN, .6, 12), box(HALF * 2 + 1.2, .38, .5, 0, .72, 0, GREEN, .6), box(.5, .12, .12, 0, 1.0, 0, STEEL)]; for (const s of [-1, 1]) { l.push(box(.16, .22, 3.6, s * HALF, .34, 0, DARK, .6)); for (let i = 0; i < 6; i++) l.push(pipe(.21, .21, .14, s * HALF, .20, -1.5 + i * .6, i % 2 ? STEEL : DARK, .4, 10, 0, PI / 2)); beam(l, [0, -.6, 0], [s * 2, .62, 0], .14, .14, GREEN, .6); l.push(box(.9, .06, 2.6, s * (HALF + .9), .62, 0, DARK, .8)); for (const y of [1.1, 1.5]) l.push(box(.04, .04, 2.6, s * (HALF + 1.32), y, 0, CREAM, .6)); } for (const s of [-1, 1]) l.push(box(.34, .26, 1.1, s * (HALF + .9), .44, 0, GLOW_, 4)); return merge(l);
}
export function chair(c) { // with 0 at the rope, facing down -z: an arm, a seat for three with a hood over it, and a bar
  const l = [box(.12, .16, .5, 0, 0, 0, DARK, .5)]; beam(l, [0, 0, 0], [0, -.9, .42], .08, .08, STEEL, .4); beam(l, [0, -.9, .42], [0, -2.1, .42], .08, .08, STEEL, .4); beam(l, [-1.0, -2.1, .42], [1.0, -2.1, .42], .09, .09, STEEL, .4); for (const s of [-1, 1]) { beam(l, [s * 1.0, -2.1, .42], [s * 1.0, -HANG, .34], .07, .07, STEEL, .4); beam(l, [s * 1.0, -HANG, .34], [s * 1.0, -HANG, -.36], .07, .07, STEEL, .4); }
  l.push(box(1.94, .10, .62, 0, -HANG, -.02, c, .55), box(1.94, .62, .10, 0, -HANG + .42, .34, c, .55), box(1.7, .05, .05, 0, -HANG + .42, -.48, STEEL, .4), box(1.3, .05, .05, 0, -HANG - .62, -.62, STEEL, .4)); for (const s of [-.5, .5]) beam(l, [s, -HANG + .42, -.48], [s, -HANG - .62, -.62], .04, .04, STEEL, .4);
  for (const back of [0, 1]) { const g = new THREE.CylinderGeometry(.92 - back * .03, .92 - back * .03, 1.98, 10, 1, true, PI * .52, PI * .62); if (back) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; const N = g.attributes.normal.array; for (let i = 0; i < N.length; i++) N[i] = -N[i]; } l.push(paint(g, c.map(v => Math.min(1, v * .7 + .22)), .2, new THREE.Matrix4().makeRotationZ(PI / 2).premultiply(new THREE.Matrix4().makeTranslation(0, -HANG + .62, -.02)))); } /* the hood, seen from both sides */ l.push(box(.12, .10, .06, 0, -HANG + .16, .42, GLOW_, 2.4)); return merge(l);
}
export function guest() { // somebody, going up, with a board on
  const l = [], C = [.18, .20, .30], J = [.86, .52, .70]; l.push(box(.40, .56, .26, -.45, -HANG + .38, .12, J, .8), paint(new THREE.SphereGeometry(.16, 10, 8), CREAM, .5, new THREE.Matrix4().makeTranslation(-.45, -HANG + .86, .08)), box(1.5, .04, .27, -.45, -HANG - .62, -.52, RED, .3)); for (const s of [-1, 1]) { l.push(box(.16, .16, .52, -.45 + s * .12, -HANG + .12, -.18, C, .8), box(.15, .56, .16, -.45 + s * .16, -HANG - .22, -.46, C, .8)); beam(l, [-.45 + s * .24, -HANG + .58, .1], [-.45 + s * .30, -HANG + .36, -.34], .11, .11, J, .8); } return merge(l);
}
export function house() { // over the wheel at each end, open where the chairs come in, which is towards +z
  const l = []; for (const s of [-1, 1]) { for (const z of [-3.6, 1.2]) beam(l, [s * 4.9, -5.2, z], [s * 4.9, 2.0, z], .34, .34, GREEN, .6); l.push(box(.16, 2.4, 4.8, s * 4.9, -3.8, -1.2, CREAM, .9)); for (const z of [-2.6, -1.2, .2]) l.push(box(.06, .9, .8, s * 5.0, -3.4, z, GLOW_, 2.0)); }
  l.push(box(9.9, 2.4, .16, 0, -3.8, -3.7, CREAM, .9), box(11.2, .30, 7.4, 0, -5.2, -1.2, DARK, .9), box(3, .8, .06, 0, -3.5, -3.82, RED, .6)); for (const s of [-1, 1]) l.push(box(6.3, .26, 7.6, s * 2.9, 2.75, -1.2, RED, .7, -s * .22)); for (let i = -2; i <= 2; i++) l.push(box(1.0, .9, .06, i * 1.7, -3.5, -3.82, i ? GLOW_ : RED, i ? 2.0 : .6)); return merge(l);
}
export const wheel = () => { const l = [paint(new THREE.TorusGeometry(HALF, .16, 8, 28), STEEL, .4, new THREE.Matrix4().makeRotationX(PI / 2)), pipe(.4, .4, .9, 0, .2, 0, DARK, .5, 10)]; for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; beam(l, [0, 0, 0], [Math.cos(a) * HALF, 0, Math.sin(a) * HALF], .16, .16, i ? GREEN : RED, .6); } return merge(l); };
function ropes(o) { // both of them, from house to house, from the middle of the upper end
  const P = [], N = [], C = [], I = [], sides = 5, R = .055, a = Math.atan2(o.x1 - o.x0, o.t1 - o.t0), cs = Math.cos(a), sn = Math.sin(a), steps = Math.ceil(o.long / 7); for (const s of [-1, 1]) for (let i = 0; i <= steps; i++) { const p = rope(o, i / steps * o.long), x = p.x - o.x0 + cs * s * HALF, z = -(p.t - o.t0) + sn * s * HALF; for (let j = 0; j < sides; j++) { const b = j / sides * PI * 2, c = Math.cos(b), h = Math.sin(b); P.push(x + cs * c * R, p.y - o.y0 + h * R, z + sn * c * R); N.push(cs * c, h, sn * c); C.push(...DARK, .5); const q = ((s > 0 ? steps + 1 : 0) + i) * sides; if (i < steps) { const e = (j + 1) % sides; I.push(q + j, q + e, q + j + sides, q + e, q + e + sides, q + j + sides); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); return g;
}
// where the ith chair is now: down on the right-hand rope, round the wheel, and up on the other. turn: which way it faces
export function seat(o, i, time, out = {}) {
  const L = o.long, round = PI * HALF, all = 2 * (L + round), n = Math.floor(all / GAP); let s = ((i / n * all + time * SPEED) % all + all) % all; const a = Math.atan2(o.x1 - o.x0, o.t1 - o.t0); let u, d, w; if (s < L) { u = s; d = HALF; w = 0; } else if (s < L + round) { const q = (s - L) / HALF; u = L + Math.sin(q) * HALF; d = Math.cos(q) * HALF; w = q; } else if (s < 2 * L + round) { u = 2 * L + round - s; d = -HALF; w = PI; } else { const q = (s - 2 * L - round) / HALF; u = -Math.sin(q) * HALF; d = -Math.cos(q) * HALF; w = PI + q; }
  const p = rope(o, clamp(u, 0, L)), more = u - clamp(u, 0, L); out.x = p.x + Math.sin(a) * more + Math.cos(a) * d; out.t = p.t + Math.cos(a) * more - Math.sin(a) * d; out.y = p.y; out.turn = a + (w > 0 ? -w : 0); out.of = n; return out;
}

export class Lifts {
  constructor(scene, dream, things) {
    this.lines = new Lines(dream, things); this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); const mat = solidMaterial({ cap: .5 }), thin = solidMaterial({}), inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; };
    this.shafts = inst(shaft(), mat, 16); this.heads = inst(head(), mat, 16); this.houses = inst(house(), mat, 2); this.wheels = inst(wheel(), thin, 2); this.chairs = TONES.map(c => inst(chair(c), thin, 40)); this.guests = inst(guest(), thin, 14); this.rope = new THREE.Mesh(new THREE.BufferGeometry(), thin); this.rope.frustumCulled = false; this.rope.matrixAutoUpdate = false; this.group.add(this.rope); this.glow = new Glow(this.group, 30);
    this.all = [this.shafts, this.heads, this.houses, this.wheels, ...this.chairs, this.guests, this.glow.mesh]; this.m = new THREE.Matrix4(); this.q = {}; this.time = 0;
  }
  put(o, x, y, z, turn, sy = 1, wide = 1) { if (o.count >= o.instanceMatrix.count) return; this.m.makeRotationY(turn); const e = this.m.elements; for (const i of [0, 2, 8, 10]) e[i] *= wide; e[4] *= sy; e[5] *= sy; e[6] *= sy; e[12] = x; e[13] = y; e[14] = z; e[7] = 1e5; o.setMatrixAt(o.count++, this.m); }
  update(dt, S, off) {
    this.time += dt; this.lines.ahead(S.t); const o = this.lines.near(S.t); this.group.visible = !!o; if (!o) return; for (const a of this.all) a.count = 0; const night = U.uNight.value, a = Math.atan2(o.x1 - o.x0, o.t1 - o.t0), key = `${seed} ${o.n}`;
    if (this.key !== key) { this.key = key; this.rope.geometry.dispose(); this.rope.geometry = ropes(o); } this.rope.matrix.makeTranslation(o.x0 - off.x, o.y0 - off.y, -o.t0 - off.z); this.rope.matrixWorldNeedsUpdate = true;
    o.masts.forEach((m, i) => { const end = i === 0 || i === o.masts.length - 1, x = m.x - off.x, y = m.y - off.y, z = -m.t - off.z; this.put(this.shafts, x, y - (end ? 5.2 : .6), z, -a, m.y - m.foot + (end ? -4 : .6), 1 + (m.y - m.foot) / 130); if (end) { this.put(this.houses, x, y, z, i ? -a : PI - a); this.put(this.wheels, x, y, z, -a - this.time * SPEED / HALF); } else this.put(this.heads, x, y, z, -a); if (night > .02) for (const s of end ? [0] : [-1, 1]) this.glow.add(ROUND, x + s * Math.cos(a) * (HALF + .9), y + (end ? -2.6 : .3), z + s * Math.sin(a) * (HALF + .9), end ? 13 : 6.5, end ? 9 : 6, 1500, WARM, .5 * night); });
    const n = seat(o, 0, 0, this.q).of; for (let i = 0; i < n; i++) { const q = seat(o, i, this.time, this.q), x = q.x - off.x, y = q.y - off.y, z = -q.t - off.z, k = hash2(i + o.n * 97, 5 + seed); this.put(this.chairs[i % 3], x, y, z, -q.turn); if (k < .13) this.put(this.guests, x, y, z, -q.turn); }
    for (const m of this.all) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
  shade(on) { if (on) { this.wasOn = this.group.visible; this.group.visible = false; } else this.group.visible = this.wasOn; } // too far off for its shadow to matter
  warm(on) { this.group.visible = on; for (const o of this.all) { o.count = on ? 1 : 0; o.visible = on; } if (on) this.rope.geometry = shaft(); }
}
