// The two rare streets that are buildings: High Tide (tide.js) and Sugar Station (sugar.js). A street is built a length at a time while you are
// still some way off, out of what the mall is made of (plaza-kit.js, and its one shader), so it takes no time at the start and nothing new from the driver.
// This is what it takes to be in one: which lengths are there, what gives way in it, and how the light changes when you come in
import * as THREE from './three.module.min.js';
import { smooth } from './util.js';
import { centre, base, floors, height, streetAt, FRONT, YARN, ZONE } from './path.js';
import { U } from './shaders.js';
import { Glow, ROUND, LOW } from './haze.js';
import { Kit } from './plaza-kit.js';
import { K, mallMaterial } from './plaza-light.js';
import { Wreck, fling } from './plaza.js';
import { Wave } from './wave.js';
import { Veil } from './veil.js';
import { Gum } from './gum.js';

const OUT = 17.8, SNOW = [.9, .9, .95]; // how far out the building goes
export const BAY = 16, BAYS = YARN / BAY;
const FAR = 1150, CLOSE = 7, BACK_ = 2; // metres: how far off the first of it is put up. Lengths: how far ahead and behind you can see what is in it
export const drop = from => { const y = base(from); return q => base(from + q) - y; };
// how high the snow is over the middle of the run, x across and q in
export const lift = (from, x, q) => height(centre(from + q) + x, from + q) - base(from + q);

export class Annex {
  // places: what to put up in each kind of street. Each has bay(from, n), a bit at a time; lights, for the glow round them; and mood, for what it does to the light
  constructor(scene, places) {
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); this.material = mallMaterial(true); this.places = places; for (const k in places) if (places[k].drift) floors[k] = places[k].drift; { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); this.group.add(new THREE.Mesh(g, this.material)); } /* nothing at all, so that its shader is asked for before you get here (ready.js) */ this.bays = new Map(); this.hits = []; this.gone = new Set(); this.inside = 0; this.now = null; this.making = null; this.place = null; this.wreck = null; this.glow = new Glow(this.group, 48); this.beams = { k: 0, list: [] }; this.wave = this.gum = null; this.roll = () => {}; this.hear = () => {}; this.spray = () => {};
  }
  get kind() { return this.now?.kind; }
  // what there is to see from in there, for whatever is a long way off
  veil(vp, inv, eye, off) { const V = this.veil_ ??= new Veil(), o = this.now && this.group.visible && this.group.parent && this.inside > 0 && this.place.beyond; if (!o) { V.on = false; return V; } V.look(this.now.from, YARN, o, q => this.bays.has(Math.min(BAYS - 1, Math.floor(q / BAY))), vp, inv, eye, off); return V; }
  drop_(i) { const b = this.bays.get(i); if (!b) return; for (const k of ['shell', 'over', 'detail']) if (b[k]) { this.group.remove(b[k]); b[k].geometry.dispose(); } this.bays.delete(i); }
  clear() { for (const i of [...this.bays.keys()]) this.drop_(i); this.wreck?.clear(); this.wave?.reset(); this.gum?.reset(); U.uTide.value.set(0, 0, -1, 0); this.gone.clear(); this.hits = []; this.making = null; this.now = null; }
  add(i, parts) {
    const mesh = g => { if (!g?.index.count) return null; const m = new THREE.Mesh(g, this.material); m.renderOrder = -1; /* first, because most of the mountain is behind it and then needn't be worked out */ g.computeBoundingSphere(); this.group.add(m); return m; }, b = { shell: mesh(parts.shell), over: mesh(parts.over), detail: mesh(parts.detail) }; this.bays.set(i, b);
    b.things = parts.things.map((o, k) => {
      const t = this.now.from + o.q, d = (centre(t + 1) - centre(t - 1)) / 2, c = Math.cos(o.ry), s = Math.sin(o.ry), [hx, hz, r, h] = o.shape, it = { kind: 'mall', home: this, type: o.type, x: centre(t) + o.x, t, y: base(t) + o.y, ry: Math.atan2(s, c + d * s), s: 1, shape: [hx * o.s, hz * o.s, r * o.s, h * o.s], gives: o.gives, light: !o.heavy, sound: o.sound, key: `${i} ${k}`, bay: b, bits: o.bits, gone: false };
      if (this.gone.has(it.key)) { it.gone = true; this.take(it); } return it; }); return b;
  }
  take(o) { const X = o.bay.detail?.geometry.index; if (!X || !o.bits.length) return; const a = o.bits[0][2], b = o.bits[o.bits.length - 1][3]; X.array.fill(0, a, b); X.addUpdateRange(a, b - a); X.needsUpdate = true; }
  smash(o, S, v, near = true) {
    if (!o.bay.detail || !o.bits.length || o.key === undefined) return; const n = this.now.from, P = { x: S.x - centre(n), y: S.y + .8 - base(n), z: -(S.t - n) };
    this.wreck.take(o.bay.detail.geometry, o.bits, fling(P, Math.sin(S.dir), -Math.cos(S.dir), v, o.light ? 1 : .7, Math.sign(o.x - S.x) || 1)); this.take(o); o.gone = true; this.gone.add(o.key);
    if (near) for (const q of this.hits) if (!q.gone && Math.hypot(q.x - S.x, q.t - S.t - 1) < (q.light ? 1.7 : 0) && Math.abs(q.y - o.y) < 1) this.smash(q, S, v * .6, false); // and whatever stood right behind it
  }
  update(S, off, dt = 1 / 60, eye = S.t) {
    let n = null; for (let z = Math.floor(S.t / ZONE) - 1, i = 0; i < 3 && !n; i++) { const o = streetAt((z + i) * ZONE + 2100); if (o && this.places[o.kind] && S.t < o.to + 160 && o.from - S.t < FAR) n = o; }
    if (this.now && (this.now.from !== n?.from || this.now.kind !== n.kind)) this.clear(); this.now = n; this.group.visible = !!n; this.inside = 0; this.beams.k = 0; if (!n) { this.hits = []; return; }
    const from = n.from, e = S.t - from, side = Math.abs(S.x - centre(S.t)), place = this.place = this.places[n.kind]; this.group.position.set(centre(from) - off.x, base(from) - off.y, -from - off.z);
    this.inside = smooth(-3, 12, Math.min(e, YARN - e)) * (1 - smooth(FRONT - .3, FRONT + 2, side)) * (1 - smooth(20, 26, S.y - base(S.t)));
    if (!this.wreck) { this.wreck = new Wreck(this.material, true); this.group.add(this.wreck.mesh); }
    const here = this.here = Math.floor(e / BAY); 
    for (const end = performance.now() + 2; ;) { let i = Math.max(0, here - 1); while (i < BAYS && this.bays.has(i)) i++; if (i >= BAYS) break; const late = i <= here + 2; if (this.making?.i !== i) this.making = { i, go: place.bay(from, i) }; let r; do r = this.making.go.next(); while (!r.done && (late || performance.now() < end)); if (!r.done) break; this.add(i, r.value); this.making = null; if (!late && performance.now() > end) break; }
    this.hits = []; for (const [i, b] of this.bays) { const d = i - here; for (const k of ['detail', 'shell', 'over']) if (b[k]) b[k].renderOrder = -1.5 + .02 * Math.min(20, Math.abs(d + .3)); /* the nearest first, so that what is behind it isn't coloured in for nothing */ if (b.detail) b.detail.visible = d <= CLOSE && d >= -BACK_ || i === 0 || i === BAYS - 1; if (Math.abs(d) < 2) for (const o of b.things) if (!o.gone && Math.abs(o.t - S.t) < 12) this.hits.push(o); }
    if (this.wreck.lots.length) { const c0 = centre(from), y0 = base(from); this.wreck.update(dt, (x, y, z) => height(x + c0, from - z) - y0 + .04, o => { const s = centre(from - o.p[2]) - c0, m = o.p[0] - s; if (o.p[2] < 0 && o.p[2] > -YARN && Math.abs(m) > FRONT - .5) { o.p[0] = s + Math.sign(m) * (FRONT - .5); o.u[0] *= -.3; } }, S.dream ? null : { x: S.x - c0, y: S.y - y0, z: -e, ux: Math.sin(S.dir), uz: -Math.cos(S.dir), v: S.v }); }
    const g = this.glow, c0 = centre(from), fall = drop(from), night = U.uNight.value; g.mesh.count = 0; for (const l of place.glows) { if (l.q < e - 6 || l.q > e + 150 && l.q > 20) continue; g.add(l.low ? LOW : ROUND, centre(from + l.q) - c0 + l.x, fall(l.q) + l.y, -l.q, l.w, l.h, 260, l.c, l.k * (l.day + (1 - l.day) * night)); } g.done();
    place.beams?.(this.beams, n, S, this.inside, night); this.flood_(S, dt);
  }
  // the tide. Moved on a moment at a time, as you are, so that it is under you when you get there. Drawn once a picture
  tick(dt, S) { const G = this.now && this.place.gum; if (G) (this.gum ||= new Gum(this.group, this.material, G)).tick(dt, S, this.now.from, this.hear, this); else if (this.gum?.from) this.gum.reset(); const w = this.now && this.place.wave; if (!w) { if (this.wave?.from) this.wave.reset(); return; } this.wave ||= new Wave(this.group, this.material, w); this.wave.tick(dt, S, this.now.from, this.hear); }
  // the same sort of thing in Sugar Station: something up there goes, by itself
  smashUp(type, q) { const n = this.now.from; for (const b of this.bays.values()) for (const o of b.things) if (!o.gone && o.type === type && Math.abs(o.t - n - q) < 2) { this.smash(o, { x: o.x, y: o.y, t: o.t - 1, dir: 0 }, 5, false); const l = this.wreck.lots.at(-1)?.list || [], m = o.x - centre(n); for (const p of l) p.u[0] = Math.sign(p.p[0] - m || 1) * (3.5 + 5 * Math.random()); } } // to both sides, so that you aren't looking through it
  flood_(S, dt) {
    const u = this.gum; if (u?.ready && u.from === this.now.from) { u.draw(U.uTime.value, dt); if (u.state === 2) this.roll(u); }
    const w = this.wave; if (!w || w.from !== this.now.from) return; w.draw(U.uTime.value, dt); const flick = w.state === 0 ? .55 * smooth(.35, .6, w.sag) : w.state === 1 ? .8 : .5 * (1 - smooth(0, 1.6, w.run || 0)) * (w.state === 2); U.uTide.value.set(w.sag, w.at_, w.hole, flick);
    if (w.state === 2) { const f = w.w + 6; for (const [i, b] of this.bays) if (Math.abs((i + .5) * BAY - f) < 24) for (const o of b.things) { const q = o.t - this.now.from; if (o.gone || q > f || q < f - 26) continue; this.take(o); o.gone = true; this.gone.add(o.key); w.pick(o); } } // whatever lies in front of it goes along
    this.spray(w, this.now.from, dt);
  }
  // what being in there does to the light outside the lamps: less sky, and of another colour. The sky is set afresh for every picture, so this starts from there each time
  mood() { const m = this.place?.mood, k = this.now ? this.inside : 0; if (k > 0 && m) m(U, k, U.uNight.value, this.wave?.from === this.now.from ? Math.min(1, Math.max(0, this.wave.hole / 60)) : 0); }
  // the walls throw no shadow while you are between them: what comes in overhead is drawn as beams (beams.js), and the sun is turned down to make up for it
  shade(on) { for (const [i, b] of this.bays) { if (b.detail) { if (on) { b.was = b.detail.visible; b.detail.visible = b.was && i - this.here < 3; } else b.detail.visible = b.was; } if (b.over) b.over.visible = !on; if (b.shell) b.shell.visible = !on || this.inside < .02; } this.glow.mesh.visible = !on && this.glow.mesh.count > 0; }
}

// putting a length of street together. shell: walls and floor. over: what is overhead and lets the light through. detail: everything small, and what gives way
export class Street {
  constructor(from, n, lamps) { const fall = drop(from); this.from = from; this.n = n; this.q0 = n * BAY; this.q1 = this.q0 + BAY; this.things = []; for (const k of ['shell', 'over', 'detail']) { this[k] = new Kit(from, fall); this[k].lamps = lamps.filter(l => l.q > this.q0 - l.far && l.q < this.q1 + l.far); } }
  // the floor, lying on the snow: the same corners as the snow's own, or one would come up through the other. more: how much deeper the snow is there than elsewhere, or nothing for no floor
  floor(cols, kind, wide, more, col, id = 0) {
    const D = this.shell, ROW = 1.2, f = this.from, a = Math.ceil((f + this.q0) / ROW - 1e-6), b = Math.ceil((f + this.q1) / ROW - 1e-6), C = cols.filter(x => Math.abs(x) <= wide), y = (x, q) => lift(f, x, q); D.id = id; let was = -1;
    for (let r = a; r <= b; r++) { const q = r * ROW - f; if (q < 0 || q > YARN) continue; const s = D.count; for (const x of C) { const dx = (y(x + .5, q) - y(x - .5, q)), dq = (y(x, q + .5) - y(x, q - .5)), l = Math.hypot(dx, 1, dq); D.vert(x, y(x, q) + .05, q, -dx / l, 1 / l, -dq / l, col, kind, more(x, q), 0); } if (was >= 0) for (let i = 0; i < C.length - 1; i++) { const o = was + i; D.i.push(o, o + 1, s + i, o + 1, s + i + 1, s + i); } was = s; } D.id = 0;
  }
  // one of the things that give way. make: see plaza-things.js
  put(type, d, x, q, r, o = {}) { const D = this.detail, bits = [], y = o.y ?? lift(this.from, x, q), ry = o.ry ?? (r() - .5) * .9, s = o.s || 1, [hx, hz, R, H] = d.box; D.bits = bits; D.id = Math.floor(r() * 90); D.at(x, y, q, ry, () => d.make(D, r, o), o.lean || 0, s); D.bits = null; D.id = 0; this.things.push({ type, x, y, q, ry, s, shape: [d.long ? hx : hx, d.long ? o.len / 2 : hz, R, H], gives: d.gives, heavy: !!d.heavy, sound: d.sound, bits }); }
  free(x, q, r) { return !this.things.some(t => Math.hypot(t.x - x, t.q - q) < Math.max(t.shape[0], t.shape[1]) * t.s + t.shape[2] * t.s + r); }
  // an end wall: a row of strips, from the arch you go through up to the outline. y1: how high it is at each x. spring, rise: where the arch starts and how much higher it goes
  gable(q, d, y1, col, kind, trim, spring = 5.2, rise = 6.1) { const S = this.shell, mouth = x => Math.abs(x) >= 9.75 ? -2.5 : spring + rise * Math.sqrt(1 - (x / 9.76) ** 2), xs = []; for (let x = -OUT; x < -9.8; x += 2) xs.push(x); for (let i = 0; i <= 26; i++) xs.push(-9.76 * Math.cos(Math.PI * i / 26)); for (let x = 9.8; x < OUT; x += 2) xs.push(x + .1); xs.push(OUT); for (let i = 0; i < xs.length - 1; i++) { const u = xs[i], v = xs[i + 1], m = (u + v) / 2, t = y1(m), wide = Math.abs(m) > 9.77, a = wide ? -24 : mouth(u), b = wide ? -24 : mouth(v); for (const e of [q, q + d]) S.quad([u, a, e], [v, b, e], [v, t, e], [u, t, e], col, kind); S.quad([u, t, q], [v, t, q], [v, t, q + d], [u, t, q + d], SNOW, K.snow); if (!wide) { S.quad([u, a, q], [v, b, q], [v, b, q + d], [u, a, q + d], trim, K.glaze); S.rod([u, a + .18, q - .06], [v, b + .18, q - .06], .2, trim, K.glaze, 5); } if (i && Math.abs(y1((xs[i - 1] + u) / 2) - t) > .01) S.quad([u, y1((xs[i - 1] + u) / 2), q], [u, t, q], [u, t, q + d], [u, y1((xs[i - 1] + u) / 2), q + d], col, kind); } for (const a of [-1, 1]) S.quad([a * 9.76, -2.5, q], [a * 9.76, spring, q], [a * 9.76, spring, q + d], [a * 9.76, -2.5, q + d], trim, K.glaze); }
  *done() { const shell = this.shell.geometry(); yield; const over = this.over.geometry(); yield; return { shell, over, detail: this.detail.geometry(), things: this.things }; }
}
