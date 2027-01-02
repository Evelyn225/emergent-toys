// The gumball machine. A globe of them hangs from the roof of Sugar Station (sugar.js), as big as a house, and it has been full for years. It goes as you come
// up to it, and what was in it comes down, bounces, and runs away down the platform with you in the middle of it. Nothing here can stop you: they jump out of the way
import * as THREE from './three.module.min.js';
import { base, centre, height } from './path.js';
import { clamp, damp, rng, smooth } from './util.js';
import { Kit } from './plaza-kit.js';
import { K } from './plaza-light.js';

const WALL = 9.25, BODY = .5;
export class Gum {
  // at: how far in it hangs, high: how high the middle of it is, size: how big it is, n: how many are in it, long: how long the building is, colours: of the gum
  constructor(group, material, o) { Object.assign(this, o); this.ready = false; this.making = this.make(group, material, o); this.cells = new Map(); this.reset(); }
  // a bit at a time, while you are still a long way off
  *make(group, material, { size, n, colours }) {
    const r = rng(31), B = this.balls = []; for (let i = 0; i < n; i++) B.push({ r: .36 + .36 * r() ** 2, home: [0, 0, 0], x: 0, y: 0, q: 0, vx: 0, vy: 0, vq: 0, slot: -7 + 36 * r() ** 1.25, k: r() });
    // settled in there: pushed apart and let sink until they lie still
    for (const b of B) { const a = r() * 6.283, u = r() ** .5 * (size - .6); b.home = [Math.sin(a) * u, (r() * 1.5 - 1) * Math.sqrt(size * size - u * u) * .8, Math.cos(a) * u]; }
    for (let go = 0; go < 46; go++) { for (let i = 0; i < n; i++) { const a = B[i].home; a[1] -= .05; for (let j = 0; j < i; j++) { const b = B[j].home, dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2], R = B[i].r + B[j].r, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= R * R) continue; const d = Math.sqrt(d2) || .01, k = (R - d) / d * .5; a[0] += dx * k; a[1] += dy * k; a[2] += dz * k; b[0] -= dx * k; b[1] -= dy * k; b[2] -= dz * k; } const l = Math.hypot(...a), m = size - .12 - B[i].r; if (l > m) for (let c = 0; c < 3; c++) a[c] *= m / l; } if (go % 3 === 2) yield; }
    const D = new Kit(0, () => 0); D.lamps = [{ x: 3, y: 6, q: -3, c: [1, .82, .66], k: 16, far: 20 }]; for (const [i, b] of B.entries()) { const o = D.count; b.v0 = o; D.id = 900 + i % 60; D.ball(0, 0, 0, b.r, b.r, b.r, colours[Math.floor(b.k * 97) % colours.length], K.plastic, 12); b.v1 = D.count; if (i % 30 === 29) yield; } yield; const g = this.g = D.geometry(); g.attributes.position.setUsage(THREE.DynamicDrawUsage); this.own = g.attributes.position.array.slice();
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = -1; group.add(this.mesh); this.ready = true;
  }
  reset() { this.state = 0; this.age = 0; this.from = null; this.ticks = 0; this.met = false; this.still = null; this.knocks = this.hops = 0; if (this.mesh) this.mesh.visible = false; }
  tick(dt, S, from, hear, annex) {
    if (!this.ready) { const end = performance.now() + (S.t - from > -200 ? 6 : 1.5); while (!this.making.next().done && performance.now() < end); return; } if (this.from !== from) { this.reset(); this.from = from; } this.S = S; const e = S.t - from, within = Math.abs(S.x - centre(S.t)) < 10.5 && S.y - base(S.t) < 20; if (e < -90 && this.state) { this.reset(); this.from = from; }
    if (this.state === 0 && within && e > this.at - 12 - S.v * .95 && e < this.at + 30) { this.state = 1; this.age = 0; hear('strain'); }
    else if (this.state === 1) { this.age += dt; if (this.age > .42) { this.state = 2; this.age = 0; hear('burst'); annex.smashUp('globe', this.at); for (const b of this.balls) { const [x, y, z] = b.home; Object.assign(b, { x, y: base(from + this.at) + this.high + y, q: this.at + z, vx: x * (.5 + b.k), vy: -1 + b.k * 2, vq: z * .7 + S.v * (.35 + .5 * b.k), rest: 0 }); } } }
    else if (this.state === 2) { this.age += dt; if (!this.met && e > this.at - 8 && this.age > 1) { this.met = true; hear('among'); } }
  }
  draw(time, dt) {
    const { balls: B, from, state, S } = this; this.mesh.visible = true; const P = this.g.attributes.position, p = P.array, c0 = centre(from), y0 = base(from);
    if (state < 2) { const sh = state === 1 ? .05 : 0, yb = base(from + this.at) - y0 + this.high, t = from + this.at; if (state === 0 && this.still === from) return; this.still = state ? null : from; for (const b of B) { const X = centre(t + b.home[2]) - c0 + b.home[0] + sh * Math.sin(time * 90 + b.k * 9), Y = yb + b.home[1] + sh * Math.sin(time * 110 + b.k * 20), Z = -(this.at + b.home[2]); for (let i = b.v0 * 3; i < b.v1 * 3; i += 3) { p[i] = this.own[i] + X; p[i + 1] = this.own[i + 1] + Y; p[i + 2] = this.own[i + 2] + Z; } } P.needsUpdate = true; return; }
    this.still = null; dt = Math.min(dt, .05); const e = S.t - from, sx = S.x - centre(S.t), v = S.v * Math.cos(S.dir), near = Math.abs(sx) < 11, out = e > this.long + 6; let knocks = 0, hops = 0; const cells = this.cells; cells.clear();
    for (const b of B) {
      const on = b.rest > 0, grip = Math.exp(-dt * 1.4); let go = 9; if (b.q < this.long + 8 && near) { const want = clamp(v + clamp((e + b.slot - b.q) * .9, -13, 15), 3, 46); go = clamp((want - b.vq) * 4, -16, 26); } else go = b.q > this.long + 8 ? -b.vq * .55 : clamp(14 - b.vq, -8, 8); // they keep you company, as far as the door
      if (on) { b.vq += go * dt; b.vx = b.vx * grip + Math.sin(time * (.5 + b.k) + b.k * 40) * 2.2 * dt; } else b.vq += go * .35 * dt; b.vy -= 13 * dt; b.x += b.vx * dt; b.q += b.vq * dt; b.y += b.vy * dt;
      const inside = b.q > 0 && b.q < this.long; if (inside && Math.abs(b.x) > WALL - b.r) { b.x = Math.sign(b.x) * (WALL - b.r); b.vx *= -.6; }
      const t = from + b.q, f = height(centre(t) + b.x, t) + b.r; if (b.y <= f) { const into = (f - b.y) / dt; const was = b.vy; b.y = f; const slope = b.f === undefined ? 0 : (f - b.f) / dt; if (was - slope < -2.2) { b.vy = slope - (was - slope) * (.42 + .22 * b.k); if (was - slope < -5) knocks++; } else b.vy = slope; b.rest = .12; } else b.rest -= dt; b.f = f;
      // you
      const dx = b.x - sx, dq = b.q - e, d = Math.hypot(dx, dq), R = b.r + BODY; if (d < R && b.y + b.r > S.y && b.y - b.r < S.y + 1.7) { const s = Math.sign(dx) || (b.k < .5 ? -1 : 1); b.vx = s * (3 + 5 * b.k); b.vq = v * (1.02 + .25 * b.k); b.vy = Math.max(b.vy, 2.5 + 4 * b.k); b.x = sx + s * Math.sqrt(Math.max(0, R * R - dq * dq)); hops++; }
      const k = Math.floor(b.x / 1.5) + 50 + Math.floor(b.q / 1.5) * 100, l = cells.get(k); if (l) l.push(b); else cells.set(k, [b]);
    }
    for (const [k, l] of cells) for (const o of [0, 1, 99, 100, 101]) { const m = o ? cells.get(k + o) : l; if (!m) continue; for (let i = 0; i < l.length; i++) for (let j = o ? 0 : i + 1; j < m.length; j++) { const a = l[i], b = m[j], dx = b.x - a.x, dy = b.y - a.y, dq = b.q - a.q, R = a.r + b.r, d2 = dx * dx + dy * dy + dq * dq; if (d2 >= R * R || d2 < 1e-6) continue; const d = Math.sqrt(d2), g = (R - d) / d * .5; a.x -= dx * g; a.q -= dq * g; b.x += dx * g; b.q += dq * g; a.y -= dy * g * .6; b.y += dy * g * .6; const s = ((b.vx - a.vx) * dx + (b.vy - a.vy) * dy + (b.vq - a.vq) * dq) / d2 * .55; if (s < 0) { a.vx += dx * s; a.vy += dy * s; a.vq += dq * s; b.vx -= dx * s; b.vy -= dy * s; b.vq -= dq * s; } } }
    for (const b of B) { const t = from + b.q, X = centre(t) - c0 + b.x, Y = b.y - y0, Z = -b.q; for (let i = b.v0 * 3; i < b.v1 * 3; i += 3) { p[i] = this.own[i] + X; p[i + 1] = this.own[i + 1] + Y; p[i + 2] = this.own[i + 2] + Z; } } P.needsUpdate = true;
    this.knocks = knocks; this.hops = hops;
  }
}
