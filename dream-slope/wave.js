// The tide coming in. The water that hangs over High Tide (tide.js) lets go in front of you, and runs down the bath as a wave that you end up on top of.
// All of it is one sheet, bent afresh for every picture, and the same few sums say where it is for the board (path.js asks) and for the eye.
// q is metres into the building, x across it, s how far ahead of the crest. In the middle there is a long back to come up, a crest and a slope down the front of it;
// at the sides the water runs on ahead, climbs the walls and folds back in over itself, so that there is a pipe down each side that you can ride inside
import * as THREE from './three.module.min.js';
import { base, centre, heading, height, tide } from './path.js';
import { clamp, damp, rng, smooth } from './util.js';
import { Kit } from './plaza-kit.js';
import { K } from './plaza-light.js';

const TAU = Math.PI * 2, HIGH = 3.3, SIDE = 9.5, FALL = 1.05; // how high it stands, how far out it reaches, and how long the water takes to come down
const ON = 1.7; // where on it you are: this far in front of the crest
const ease = smooth, hump = (u, back, front) => u < 0 ? 1 - .90 * ease(0, back, -u) - .42 * ease(back, back * 2.4, -u) : 1 - 1.34 * ease(0, front, u);
// what it is like at s. h: how high in the middle, b: at the sides, r: how big the pipe is there, c: how far round it has come
export function shape(s, big, o = {}) { const c = ease(-9, 2, s) * (1 - ease(12, 25, s)) * big; o.h = HIGH * big * hump(s, 27, 9) - .2 * (1 - big); o.b = (HIGH * .62) * big * hump(s - 13, 30, 13) + .35 * ease(4, 14, s) * big - .2 * (1 - big); o.r = .5 + 2.25 * c; o.c = c; return o; }
const Z = {}; // one of them, to save making it each time
export const surface = (x, s, big) => { const o = shape(s, big, Z), a = Math.abs(x), e = Math.min(a - (SIDE - o.r), o.r * .98); return o.h + (o.b - o.h) * ease(2.6, SIDE - o.r + .4, a) + (e > 0 ? o.r - Math.sqrt(o.r * o.r - e * e) : 0); };

const ROWS = []; for (let s = -58; s < -20; s += 3.8) ROWS.push(s); for (let s = -20; s < -6; s += 2) ROWS.push(s); for (let s = -6; s < 17; s += .95) ROWS.push(s); for (let s = 17; s <= 27; s += 1.6) ROWS.push(s);
const MID = 9, ARC = 11, LIP = 3, HALF = MID + ARC + LIP, COLS = HALF * 2 - 1; // points across the middle, round the pipe and back over the top of it
const POUR = [22, 10], DRIPS = 9, N = ROWS.length * COLS + (POUR[0] + 1) * POUR[1] + DRIPS * 8;

export class Wave {
  // at: where the water lets go; pool: the first of it, which is what comes down; long: how long the building is
  constructor(group, material, { at, jump, pool, long, top, floats, colour }) {
    Object.assign(this, { at, jump, pool, long, top }); const g = this.g = new THREE.BufferGeometry(), a = (n, T, k, norm) => { const b = new THREE.BufferAttribute(new T(N * k), k, norm); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b.array; };
    this.p = a('position', Float32Array, 3); this.n = a('normal', Int8Array, 4, true); this.m = a('mall', Float32Array, 3); this.x = a('tex', Float32Array, 4); const c = a('color', Uint8Array, 4, true), k = a('info', Float32Array, 2), l = a('lamp', Uint8Array, 3, true);
    for (let i = 0; i < N; i++) { for (let j = 0; j < 3; j++) { c[i * 4 + j] = Math.sqrt(colour[j]) * 255; l[i * 3 + j] = [120, 92, 60][j]; } c[i * 4 + 3] = 255; k[i * 2] = K.wave; }
    const I = []; for (let j = 0; j < ROWS.length - 1; j++) for (let i = 0; i < COLS - 1; i++) { const o = j * COLS + i; I.push(o, o + 1, o + COLS + 1, o, o + COLS + 1, o + COLS); } this.wave = I.length; let o = this.o1 = ROWS.length * COLS; const W = POUR[0] + 1; for (let j = 0; j < POUR[1] - 1; j++) for (let i = 0; i < POUR[0]; i++) { const v = o + j * W + i; I.push(v, v + 1, v + W + 1, v, v + W + 1, v + W); } this.pour = I.length; o = this.o2 = o + W * POUR[1]; for (let i = 0; i < DRIPS * 2; i++) { const v = o + i * 4; I.push(v, v + 1, v + 2, v, v + 2, v + 3); }
    g.setIndex(I); this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = -1.6; group.add(this.mesh);
    // what it picks up on the way: a few of each, and they go round and round
    this.floats = []; for (const [type, make, n] of floats) { const D = new Kit(0, () => 0); D.lamps = [{ x: 0, y: 3, q: -2, c: [1, .62, .30], k: 2.2, far: 9 }]; make(D, rng(7)); const geo = D.geometry(); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, material); m.visible = false; m.frustumCulled = false; m.rotation.order = 'YXZ'; group.add(m); this.floats.push({ type, m, on: false }); } }
    this.reset();
  }
  reset() { this.beds = new Map(); this.state = 0; this.age = 0; this.big = 0; this.w = -1e3; this.v = 0; this.sag = 0; this.hole = -1; this.carried = false; this.tube = 0; this.rode = 0; this.from = null; this.thrown = false; if (this.S) this.S.surf = null; this.at_ = this.at; this.mesh.visible = false; for (const f of this.floats) f.m.visible = f.on = false; tide(null); }
  // the floor of the bath and the slopes at its sides, x across and q in, over the line down the middle. Worked out a row at a time and kept
  bank(x, q) {
    const g = (i, j) => { let l = this.beds.get(j); if (!l) { const t = this.from + j * 2, c = centre(t), y = base(t); this.beds.set(j, l = Array.from({ length: 42 }, (_, k) => height(c + (k - 20.5) * .5, t) - y)); } return l[i]; };
    const u = clamp(x / .5 + 20.5, 0, 40.999), v = q / 2, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
  }
  // behind the crest it runs off down the sides and leaves the whole floor awash for a while, or you would see the tiles sticking out of it there. This is how deep, over the floor: less than nothing where there is none. On the slopes it is there ahead of the crest too, or they would show while the wave is still growing
  wash(s, q, x) { const back = Math.min(44, 8 + 30 * (this.run || 0)); return -.35 + .47 * (1 - ease(0, 3.5, s - 17.5 * ease(5.5, 7, Math.abs(x)))) * ease(-back - 10, -back, s) * ease(0, .3, this.big) * (1 - ease(this.long - 1, this.long + 5, q)); }
  // past the door there are no walls for the pipes to lean on, and they fall flat. Only for the eye: you have been thrown clear of it by then
  slump(y, x, q) { return y - (y + 1.2) * ease(this.long + 1, this.long + 9, q) * ease(4.5, 6.7, x); }
  // how high the water stands at a place on the mountain, or a long way down if there isn't any
  level(x, t) { const s = t - this.from - this.w; if (s < -66 || s > 27) return -1e9; const d = x - centre(t), a = Math.abs(d), out = ease(this.long - 1, this.long + 7, t - this.from); if (a > 10.4) return -1e9; const q = t - this.from, y = surface(d, s, this.big) - 3 * out * ease(5.5, 9.5, a) * this.big, w = this.wash(s, q, d); return base(t) + (w > 0 ? Math.max(y, this.bank(d, q) + w - .03) : y); }
  // a moment of it, before you are moved. hear: what to tell whoever is listening
  tick(dt, S, from, hear) {
    this.S = S; if (this.from !== from) { this.reset(); this.from = from; } const e = S.t - from, within = Math.abs(S.x - centre(S.t)) < 10.5 && S.y - base(S.t) < 20; if (e < -90 && this.sag) { this.reset(); this.from = from; }
    if (this.state === 0) {
      this.at_ = damp(this.at_, clamp(e + 20 + S.v * 1.1, this.at - 8, this.pool[1] - 6), 3, dt); const was = this.sag; this.sag = within ? Math.max(was, .85 * ease(-45, 24, e)) : was; if (was < .12 && this.sag >= .12) hear('creak'); if (was < .5 && this.sag >= .5) hear('groan');
      if (within && e > 24 && e < this.pool[1] - 10) { this.state = 1; this.age = 0; hear('break'); }
    } else if (this.state === 1) { this.age += dt; this.sag = .85 + .5 * ease(0, .5, this.age); this.hole = 26 * Math.max(0, this.age - .25) ** 1.3; if (this.age > FALL) { this.state = 2; this.w = this.at_ - 3; this.v = Math.max(10, S.v * .8); this.run = 0; hear('crash'); } }
    else if (this.state === 2) {
      this.age += dt; this.run += dt; this.hole = 26 * Math.max(0, this.age - .25) ** 1.3; this.big = ease(-.15, 1.25, this.run) * (1 - ease(this.long - 2, this.long + 34, this.w));
      const vt = S.v * Math.cos(S.dir), off = e - ON - this.w, near = within && e < this.long + 4; // it waits for you, and then it goes as fast as you do. Brake hard and it goes on without you
      const want = near && off > -60 ? clamp(vt + clamp(off * 1.5, -11, 16), 12.5, 66) : 19; this.v = damp(this.v, want, this.run < .5 ? 2 : 5, dt); this.w += this.v * dt;
      const wet = !S.air && !S.grind && !S.way && !S.roof && near && this.level(S.x, S.t) > height(S.x, S.t) + .3; this.wet = wet; if (wet && Math.abs(off) < 3.5 && !this.carried) { this.carried = true; hear('caught'); }
      // the side of it brings you round before it throws you: you carve up it and come down off it along the way you were going. And if you do come off it, it isn't by much
      const x = S.x - centre(S.t), sg = Math.sign(x) || 1, h = heading(S.t), turn = h - sg * .10, held = wet || this.carried && near && !S.air && !S.grind && !S.way && this.wash(e - this.w, e, x) > 0; /* where it has run off down the sides behind the crest, too */ if (held && Math.abs(x) > 5.5 && (S.th - turn) * sg > 0) { const k = 1 - Math.exp(-dt * 13 * smooth(5.5, 8.4, Math.abs(x))); S.th += (turn - S.th) * k; S.dir += (S.th - S.dir) * k; }
      if (held && Math.abs(x) > 8) S.vy = Math.min(S.vy, (base(S.t + 1) - base(S.t)) * S.v); // right up against the side it holds on to you, and you don't hop along it
      if (S.air && this.was && S.early > .05 && S.v > 7) { const along = (height(S.x + Math.sin(S.dir), S.t + Math.cos(S.dir)) - height(S.x, S.t)) * S.v; S.vy = Math.min(S.vy, Math.min(along, (base(S.t + 1) - base(S.t)) * S.v) + (S.early < .3 ? 7.5 : 2.2)); } this.was = held;
      if (wet && this.carried) { this.rode += dt; if (S.v < 25) S.v += (25 - S.v) * 1.6 * dt * (1 - S.skid); else if (S.boosting < .1) S.v += (25 - S.v) * 1.1 * dt; } // and it takes you with it
      if (S.grind && this.level(S.x, S.t) > S.y + .1) { S.grind = 0; S.loose = 1.5; S.y = this.level(S.x, S.t); S.vy = 0; } // off the rail, which is under water by now
      if (wet) S.loose = Math.max(S.loose, .3);
      const a = Math.abs(S.x - centre(S.t)), o = shape(e - this.w, this.big); this.tube = damp(this.tube, near && o.c > .55 && a > SIDE - o.r * 1.15 && S.y < base(S.t) + o.b + o.r * 1.4 ? 1 : 0, 8, dt);
      if (this.carried && e > this.long + 2 && !this.thrown) { this.thrown = true; if (wet || this.level(S.x, S.t) > S.y - .3 && !S.air) { S.leave(4.2); S.excused = 1; hear('out'); } } // out through the door, and it throws you clear
      if (this.w > this.long + 34) { this.state = 3; this.big = 0; hear('gone'); }
    }
    if (this.state !== 2) this.wet = false; if (this.wet && this.carried && !S.spill) { S.pending += (this.tube > .5 ? 520 : 200) * dt; S.boost = Math.min(1, S.boost + .10 * dt); S.surf = this.tube > .5 || S.surf === 'pipe' ? 'pipe' : 'wave'; } else if (!S.air || S.spill) S.surf = null;
    if (S.air && within && e > 0 && e < this.long && S.y > base(S.t) + this.top - 2.1) { S.y = base(S.t) + this.top - 2.1; S.vy = Math.min(S.vy, (base(S.t + 1) - base(S.t)) * S.v - 1); } // mind your head: that is water up there
    tide(this.state === 2 ? this.level_ ||= (x, t) => this.level(x, t) : null);
  }
  // the sheet, for this picture
  draw(time, dt) {
    const { p, n, m, x: X, state } = this, c0 = centre(this.from), y0 = base(this.from), put = (i, x, y, q, thin, foam, u, v) => { const t = this.from + q; p[i * 3] = centre(t) - c0 + x; p[i * 3 + 1] = base(t) - y0 + y; p[i * 3 + 2] = -q; m[i * 3] = x; m[i * 3 + 1] = y; m[i * 3 + 2] = q; X[i * 4] = thin; X[i * 4 + 1] = foam; X[i * 4 + 2] = u; X[i * 4 + 3] = v; };
    const parts = []; this.mesh.visible = state === 2 || state === 1 || state === 0 && this.sag > .06; if (!this.mesh.visible) return;
    if (state === 2) { const o = {}, lift = [0, 0, 0], wet_ = [0, 0, 0], w = this.w, B = this.big, spent = ease(this.long + 1, this.long + 26, w); // ---- the wave. spent: outside there is nothing to hold it up, and it goes to foam and sinks into the snow
      for (let j = 0; j < ROWS.length; j++) { const s = ROWS[j], q = w + s; shape(s, B, o); const flat = SIDE - o.r, end = -Math.PI / 2 + (Math.PI / 2 + 2.5 * ease(.12, 1, o.c)) /* how far round */, wob = Math.sin(q * .7 + time * 2.1) * .07 + Math.sin(q * 1.9 - time * 3) * .035, out = 3 * ease(this.long - 1, this.long + 7, q) * B, toe = ease(3.5, 7.6, s) * (1 - ease(8.6, 10.5, s)), crest = Math.exp(-(((s + .6) / 2.2) ** 2)), tail = ease(-3, -14, s) * .42, v = q - w * .45, step = s < 0 ? ROWS[j + 1] - s : 1, rags = s < 0 ? 1 - ease(-56, -40, s) : 0;
        for (let i = 0; i < HALF; i++) { let x, y, thin, foam, u;
          if (i < MID) { x = flat * i / (MID - 1); const k = ease(2.6, flat + .4, x); y = o.h + (o.b - o.h) * k + wob * (1 + Math.sin(x * 1.1 + q * .5)) - .12 * (1 - k) /* never over the top of your board */; thin = .25 + .75 * crest; foam = Math.max(toe * (1 - k * .5), tail, .55 * crest * (.5 + .5 * Math.sin(x * .9 + time * 1.3))); u = x; y -= out * ease(5.5, 9.5, x); }
          else if (i < MID + ARC) { const k = (i - MID + 1) / ARC, a = -Math.PI / 2 + (end + Math.PI / 2) * k, R = o.r * (1 + .05 * Math.sin(q * 1.3 + time * 4) * k); x = flat + Math.cos(a) * R; y = o.b + R + Math.sin(a) * R * (1 + .1 * o.c); thin = .2 + .8 * k * o.c; foam = ease(.80, 1, k) * (.55 + .45 * o.c) + .12 + .3 * ease(14, 20, s); u = flat + R * (a + Math.PI / 2); y -= out; }
          else { const k = (i - MID - ARC + 1) / LIP, a = end - (end - .2) * k, R = o.r + .30 * k ** .5; x = Math.min(SIDE + 1.6, flat + Math.cos(a) * R + .5 * k * k); y = o.b + o.r + Math.sin(a) * R * (1 + .1 * o.c) - .3 * k * k; thin = .8 - .5 * k; foam = .9 - .5 * k; u = flat + R * 5 - R * (end - a); y -= out; } // over the top of it, back to the wall
          y = this.slump(y, i < MID ? x : 9, q); const wash = this.wash(s, q, x); if (s < 24 && q < this.long + 5) for (const side of i ? [1, -1] : [1]) { let f = this.bank(side * x, q); if (step > 1 && x < 7 && Math.abs(q - this.jump) < 20) for (const d of [-1, -.5, .5, 1]) f = Math.max(f, this.bank(side * x, q + d * step) + .05); /* the lip of the jump comes between two rows */ f += wash; const k = Math.max(wash > 0 ? ease(-.05, .25, f - y) : 0, s > 4 ? 1.3 * Math.max(ease(.8, .1, Math.abs(y - f + wash)), ease(14, 20, s) * ease(3, 5, x)) : 0 /* and it froths where it runs up over the floor */); lift[side + 1] = Math.max(y, f); wet_[side + 1] = k; } else { lift[0] = lift[2] = y; wet_[0] = wet_[2] = 0; } if (rags > 0) thin = -(.10 + .6 * rags);
          if (spent > 0) { const d = Math.min(1, spent * 1.3 + .25 * ease(this.long + 1, this.long + 9, q) * (i > MID ? 1 : .4)); foam = Math.max(foam, .35 + .65 * d); thin = -(.12 + .62 * d); }
          put(j * COLS + HALF - 1 + i, x, lift[2], q, thin, Math.max(foam, .5 * wet_[2]), u, v); if (i) put(j * COLS + HALF - 1 - i, -x, lift[0], q, thin, Math.max(foam, .5 * wet_[0]), -u, v); } }
      for (let j = 0; j < ROWS.length; j++) for (let i = 0; i < COLS; i++) { const a = (j * COLS + Math.max(0, i - 1)) * 3, b = (j * COLS + Math.min(COLS - 1, i + 1)) * 3, c = (Math.max(0, j - 1) * COLS + i) * 3, d = (Math.min(ROWS.length - 1, j + 1) * COLS + i) * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[d] - p[c], vy = p[d + 1] - p[c + 1], vz = p[d + 2] - p[c + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = 127 / (Math.hypot(nx, ny, nz) || 1), k = (j * COLS + i) * 4; n[k] = nx * l; n[k + 1] = ny * l; n[k + 2] = nz * l; }
      parts.push([0, this.wave]); }
    if (state === 1 || state === 2 && this.run < 1) { // ---- what comes down: all of it at once, hollow, and torn at the bottom edge
      const t = this.age, W = POUR[0] + 1, fall = a => 11 * Math.max(0, a) ** 2, hi = this.top - 1.2 - fall(t - .75); for (let j = 0; j < POUR[1]; j++) for (let i = 0; i < W; i++) { const k = j / (POUR[1] - 1), a = i / POUR[0] * TAU, torn = .5 * Math.sin(a * 5 + 1) + .5 * Math.sin(a * 11 + 2), lo = this.top - 2 - fall(t - .06 * torn - .05), y = Math.max(-1, hi + (Math.min(lo, hi) - hi) * k), R = .78 + .22 * Math.cos(k * 3) + .10 * torn * k + .5 * ease(3, 0, y); const v = this.o1 + j * W + i; put(v, Math.sin(a) * 7.6 * Math.min(1.25, R), y, this.at_ + Math.cos(a) * 5.2 * R, -clamp(.34 + .18 * k + .30 * (this.run || 0) / 1.3 * (state === 2) + .3 * ease(2.5, 0, y) * (state === 2)), .16 + .44 * k * k, a * 6, y * .6 + fall(t) * .5); n[v * 4] = Math.sin(a) * 120; n[v * 4 + 1] = 20; n[v * 4 + 2] = -Math.cos(a) * 120; }
      if (hi > -1) parts.push([this.wave, this.pour - this.wave]); }
    if (state < 2) { // ---- and before that it drips: threads of it under where it sags, more and more of them
      for (let i = 0; i < DRIPS; i++) { const k = ease(.08 + i * .07, .2 + i * .07, this.sag) * (.75 + .25 * Math.sin(time * 9 + i * 3)), a = i * 2.4, q = this.at_ - 4 + Math.sin(a) * (4 + i * 1.5), x = Math.cos(a) * (1.4 + i * .62), y = this.top - 4.2 * this.sag * Math.exp(-(((q - this.at_) / 13) ** 2)) * (1 - (x / 12.6) ** 2), r = (.03 + .10 * this.sag) * k; for (let c = 0; c < 2; c++) for (let j = 0; j < 4; j++) { const e = j === 0 || j === 3 ? -1 : 1, v = this.o2 + i * 8 + c * 4 + j, top = j < 2; put(v, x + (c ? 0 : e * r * (top ? 2 : 1)), top ? y + .2 : k > .02 ? 0 : y, q + (c ? e * r * (top ? 2 : 1) : 0), .9, .55, e * .2 + i, (top ? 6 : 0) + time * 9); n[v * 4] = c ? 127 : 0; n[v * 4 + 1] = 0; n[v * 4 + 2] = c ? 0 : 127; } }
      parts.push([this.pour, DRIPS * 12]); }
    const g = this.g; for (const k of ['position', 'normal', 'mall', 'tex']) g.attributes[k].needsUpdate = true; const a = Math.min(...parts.map(v => v[0])), b = Math.max(...parts.map(v => v[0] + v[1])); g.setDrawRange(parts.length ? a : 0, parts.length ? b - a : 0);
    // what floats
    for (const f of this.floats) { if (!f.on) continue; if (state !== 2) { f.m.visible = f.on = false; continue; } f.s += (f.to - f.s) * 1.1 * dt; f.x += Math.sin(time * .9 + f.k * 5) * .5 * dt; f.x = clamp(f.x, -6.6, 6.6); const q = this.w + f.s, t = this.from + q, y = Math.max(surface(f.x, f.s, this.big), height(centre(t) + f.x, t) - base(t)), h = .5, g_ = (surface(f.x, f.s + h, this.big) - surface(f.x, f.s - h, this.big)) / (2 * h); f.m.position.set(centre(t) - c0 + f.x, base(t) - y0 + y - .12 + .08 * Math.sin(time * 5 + f.k), -q); f.m.rotation.set(Math.atan(g_) + .14 * Math.sin(time * 4 + f.k), f.k * 2 + time * .5 * (f.k % 2 > 1 ? 1 : -1), .16 * Math.sin(time * 3.1 + f.k * 2)); f.m.visible = true; }
  }
  // it has come to one of the things lying about. Take one along if there is a place for it
  pick(o) { const f = this.floats.find(f => !f.on && f.type === o.type) || this.floats.find(f => !f.on); if (!f || this.state !== 2) return; f.on = true; f.k = this.floats.indexOf(f) + 1.3; f.x = o.x - centre(o.t); f.s = o.t - this.from - this.w; f.to = (f.k * 5.3 % 17) - 7; if (f.to > -1 && f.to < 5 && Math.abs(f.x) < 2.6) f.x = Math.sign(f.x || 1) * (3 + f.k % 2); }
}
