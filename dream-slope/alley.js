// The alley: a street through a city that kept being built on top of itself, until there was only a strip of sky left. Eight metres at a
// time, as the cathedral is (nave.js), and sheared the same way to follow the run. Shops along the bottom, cages, balconies and
// washing over them, each storey leaning out a little further than the one below, and signs all the way up.
// In a bay x is out from the middle, y up from the snow and -z along the run.
import * as THREE from './three.module.min.js';
import { clamp, lerp, smooth, rng, hash2 } from './util.js';
import { base, centre, nave, railTop, rail, WALL, LONG, BAY, DUCTS } from './path.js';
import { U, alleyMaterial, auraMaterial } from './shaders.js';
import { Kit } from './nave.js';

const PI = Math.PI, K = { plaster: 0, metal: 1, glass: 2, neon: 3, tubes: 4, cloth: 5, light: 6, sheet: 7, shutter: 8, leaf: 9, shop: 10, wire: 11, box: 12, back: 13, duct: 14, edge: 15, lantern: 16, tile: 17 };
export const KINDS = 8, FLOOR = 2.9, FLOORS = 9, GROUND = 4, DEEP = 13.5, TOPS = GROUND + FLOOR * FLOORS;
const GREY = [.40, .39, .36], STEEL = [.30, .32, .33], GREEN = [.12, .26, .22], BLUE = [.12, .22, .34], RED = [.42, .08, .06], WHITE = [.72, .72, .68], WOOD = [.28, .17, .09], CLOTHS = [[.70, .68, .62], [.55, .12, .12], [.16, .26, .46], [.62, .48, .16], [.20, .40, .34], [.60, .36, .46], [.12, .12, .15], [.44, .56, .66]];
export const HUES = [[1, .08, .30], [.05, .70, 1], [1, .42, .06], [1, .06, .04], [.10, 1, .42], [.62, .18, 1], [1, .20, .75], [.95, .85, .45]];

class Heap extends Kit {
  constructor() { super(); this.t = []; this.tc = null; this.q = 0; }
  vert(...a) { const c = this.tc ? this.tc[this.q++ % 4] : [0, 0, 1, 1]; this.t.push(c[0], c[1], c[2], c[3]); return super.vert(...a); }
  pane(a, b, c, d, col, kind, w, h, ao = 1) { this.tc = [[0, 0, w, h], [1, 0, w, h], [1, 1, w, h], [0, 1, w, h]]; this.q = 0; this.quad(a, b, c, d, col, kind, ao); this.tc = null; }
  brick(x0, x1, y0, y1, z0, z1, col, kind, ao = 1) { // a box in twelve triangles, whichever way round its corners come
    const [a, b] = x0 < x1 ? [x0, x1] : [x1, x0], [c, d] = z0 < z1 ? [z0, z1] : [z1, z0], q = (...p) => this.quad(...p, col, kind, ao);
    q([a, y0, d], [b, y0, d], [b, y1, d], [a, y1, d]); q([b, y0, c], [a, y0, c], [a, y1, c], [b, y1, c]); q([b, y0, d], [b, y0, c], [b, y1, c], [b, y1, d]); q([a, y0, c], [a, y0, d], [a, y1, d], [a, y1, c]); q([a, y1, d], [b, y1, d], [b, y1, c], [a, y1, c]); q([a, y0, c], [b, y0, c], [b, y0, d], [a, y0, d]);
  }
  line(a, b, r, sag, n, col = [.02, .02, .02], kind = K.wire) { // a cable: a thin three-sided tube, hanging
    const P = i => { const u = i / n; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)]; }, dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, X = -dz / l * r, Z = dx / l * r, C = p => [[p[0] + X, p[1] - r * .5, p[2] + Z], [p[0] - X, p[1] - r * .5, p[2] - Z], [p[0], p[1] + r, p[2]]];
    for (let i = 0; i < n; i++) { const p = C(P(i)), q = C(P(i + 1)); for (let j = 0; j < 3; j++) this.quad(p[j], q[j], q[(j + 1) % 3], p[(j + 1) % 3], col, kind); }
  }
  geometry() { const g = super.geometry(); g.setAttribute('tex', new THREE.BufferAttribute(new Float32Array(this.t), 4)); return g; }
}

// one side of one bay. d is metres out from the middle, s metres along
function wall(k, sg, seed, lod) {
  const r = rng(seed), P = (d, y, s) => [sg * d, y, -s], brick = (d0, d1, y0, y1, s0, s1, col, kind, ao) => k.brick(sg * d0, sg * d1, y0, y1, -s0, -s1, col, kind, ao), face = (d, y0, y1, s0, s1, col, kind, ao = 1) => k.pane(P(d, y0, s0), P(d, y0, s1), P(d, y1, s1), P(d, y1, s0), col, kind, s1 - s0, y1 - y0, ao), fine = lod === 0, some = lod < 2;
  const plant = (d, y, s, z) => { for (let i = 0; i < (fine ? 9 : 4); i++) { const a = r() * 6.283, h = z * (.5 + .6 * r()), w = z * .22, x = Math.cos(a) * w, v = Math.sin(a) * w, g = [.10 + .08 * r(), .24 + .14 * r(), .07]; k.quad(P(d - x * .3, y, s - v * .3), P(d + x * .3, y, s + v * .3), P(d + x * 1.6 + v, y + h, s + v * 1.6 - x), P(d + x * .6 - v, y + h * .8, s + v * .6 + x), g, K.leaf); } };
  const wash = (d, y, s, w, h, along) => { const c = r.pick(CLOTHS).map(v => v * r.range(.7, 1.1)), n = fine ? 4 : 1, B = r.range(.04, .14); for (let i = 0; i < n; i++) { const u0 = i / n, u1 = (i + 1) / n, q = (u, v) => along ? P(d + Math.sin(u * 9 + s) * B * v, y - h * v, s + (u - .5) * w * (1 - .1 * v)) : P(d + (u - .5) * w * (1 - .1 * v), y - h * v, s + Math.sin(u * 9 + d) * B * v); k.quad(q(u0, 1), q(u1, 1), q(u1, 0), q(u0, 0), c, K.cloth); } };
  // the ground floor: a front that you could reach into
  const split = r() < .35 ? [0, 8] : [0, r.pick([3.2, 4, 4.8]), 8]; for (let i = 1; i < split.length; i++) {
    const a = split[i - 1] + .16, b = split[i] - .16, q = r(), D = WALL + 1.9; brick(WALL - .04, WALL + .6, -1.5, 3.25, split[i - 1] - .001, a, GREY, K.tile, .9); brick(WALL - .04, WALL + .6, -1.5, 3.25, b, split[i] + .001, GREY, K.tile, .9);
    if (q < .22) { face(WALL + .22, 0, 3.0, a, b, r.pick([STEEL, GREEN, BLUE, [.44, .40, .30]]), K.shutter); brick(WALL + .05, WALL + .3, 2.9, 3.25, a, b, STEEL, K.metal); if (some) brick(WALL + .02, WALL + .24, -.5, .25, a, b, GREY, K.plaster, .7); }
    else if (q < .36) { // a way up: stairs going into the dark, with a bulb over them
      const m = (a + b) / 2, w = Math.min(1.1, (b - a) / 2 - .2); face(WALL + .1, -.5, 3.25, a, m - w, GREY, K.plaster); face(WALL + .1, -.5, 3.25, m + w, b, GREY, K.plaster); face(WALL + .1, 2.7, 3.25, m - w, m + w, GREY, K.plaster); for (let j = 0; j < 8; j++) brick(WALL + .2 + j * .28, WALL + 2.6, j * .2 - .1, .1 + j * .2, m - w, m + w, GREY, K.plaster, 1 - j * .07); for (const e of [m - w, m + w]) k.quad(P(WALL + .1, -.5, e), P(WALL + 2.6, -.5, e), P(WALL + 2.6, 3, e), P(WALL + .1, 3, e), GREY, K.tile, .6); k.quad(P(WALL + 2.6, 0, m - w), P(WALL + 2.6, 0, m + w), P(WALL + 2.6, 3, m + w), P(WALL + 2.6, 3, m - w), [.05, .05, .05], K.plaster, .3); k.ball(sg * (WALL + .5), 2.55, -m, .07, 6, [1, .72, .36], K.light); if (some) for (let j = 0; j < 12; j++) brick(WALL + .02, WALL + .12, 1.2 + (j >> 2) * .36, 1.5 + (j >> 2) * .36, m + w + .12 + (j & 3) * .2, m + w + .27 + (j & 3) * .2, r.pick([STEEL, GREEN, [.5, .44, .3]]), K.metal);
    } else { // a shop, open to the street
      k.quad(P(WALL, .32, a), P(WALL, .32, b), P(D, .32, b), P(D, .32, a), [.30, .28, .25], K.tile, .8); k.quad(P(WALL, 3.1, a), P(WALL, 3.1, b), P(D, 3.1, b), P(D, 3.1, a), WHITE, K.plaster, .8); for (const e of [a, b]) k.quad(P(WALL, 0, e), P(D, 0, e), P(D, 3.1, e), P(WALL, 3.1, e), WHITE, K.tile, .85); face(WALL, -.6, .32, a, b, GREY, K.plaster, .7); face(D, .32, 3.1, a, b, WHITE, K.shop);
      for (let j = 0, n = b - a > 5 ? 3 : 1; j < n; j++) { const m = lerp(a, b, (j + .5) / n); brick(WALL + .7, WALL + .78, 3.0, 3.05, m - .6, m + .6, [.86, 1, .90], K.light); }
      if (q < .6) { brick(WALL + .22, WALL + .7, .32, 1.28, a + .2, b - .9, WOOD, K.metal); if (some) { for (let j = 0; j < (b - a - 1.4) / .34; j++) { const h = .1 + .16 * r(), s = a + .4 + j * .34; brick(WALL + .3, WALL + .56, 1.28, 1.28 + h, s, s + .22, HUES[r.int(0, 7)].map(v => .1 + v * .5), K.cloth); } for (let j = 0; j < 4; j++) { const s = a + .5 + j * .55; k.pole(sg * (WALL + .3), -s, 1.95, 3, .008, .008, 3, STEEL, K.wire); k.ball(sg * (WALL + .3), 1.9, -s, .10, fine ? 8 : 5, [1, .62, .26], K.light, 1, .8); } } } // a counter, and lamps over it
      else { for (let j = 0, n = Math.floor((b - a - .4) / .62); j < n; j++) for (const l of [0, 1]) { const s = a + .25 + j * .62, y = .32 + l * .38, d = WALL + .12 + l * .42, c = r.pick([[.70, .30, .06], [.62, .06, .05], [.30, .44, .08], [.70, .58, .10], [.34, .14, .34]]); brick(d, d + .38, y, y + .34, s, s + .54, WOOD, K.metal); if (fine) for (let u = 0; u < 8; u++) k.ball(sg * (d + .08 + (u & 1) * .2), y + .37, -(s + .1 + (u >> 1) * .115), .075, 5, c.map(v => v * r.range(.7, 1.1)), K.cloth); else k.quad(P(d, y + .4, s), P(d, y + .4, s + .54), P(d + .38, y + .4, s + .54), P(d + .38, y + .4, s), c, K.cloth); } } // crates of fruit
      if (some && r() < .5) for (let j = 0, n = Math.floor((b - a) / .24); j < n; j++) if (r() < .8) wash(WALL + .04, 3.05, a + .15 + j * .24, .2, r.range(.3, .55), true); // a fringe over the door
    }
    const n = r.int(0, 15); k.tc = [[0, 0, n, 0], [1, 0, n, 0], [1, 1, n, 0], [0, 1, n, 0]]; k.q = 0; const w = Math.min(b - a, 3.4) / 2, m = (a + b) / 2, flip = sg > 0 ? -1 : 1; k.quad(P(WALL - .14, 3.28, m - w * flip), P(WALL - .14, 3.28, m + w * flip), P(WALL - .14, 3.95, m + w * flip), P(WALL - .14, 3.95, m - w * flip), WHITE, K.box); k.tc = null; brick(WALL - .13, WALL + .1, 3.25, 3.98, m - w - .05, m + w + .05, STEEL, K.metal);
    if (r() < .55) { const c = r.pick([GREEN, BLUE, RED, STEEL]); k.quad(P(WALL, 3.22, a), P(WALL, 3.22, b), P(WALL - .85, 2.82, b), P(WALL - .85, 2.82, a), c, K.sheet); if (some) for (const s of [a + .1, b - .1]) k.line(P(WALL, 2.6, s), P(WALL - .8, 2.82, s), .015, 0, 1, STEEL, K.metal); }
  }
  face(WALL, 3.2, GROUND, 0, 8, GREY, K.plaster, .8);
  // up. d is where each storey's wall is
  const floors = 7 + r.int(0, 3), T = GROUND + FLOOR * floors; let last = WALL; for (let f = 0; f < floors; f++) {
    const y = GROUND + f * FLOOR, d = WALL - [.0, .25, .75, 1.15, 1.2, 1.7, 1.8, 2.1, 2.1, 2.2][f] - r() * .22, c = [r() * .9 + .05, .4, .4], cut = r() < .5 ? [0, r.range(2.4, 3.2), r.range(5, 5.8), 8] : [0, r.range(3.4, 4.6), 8]; k.quad(P(last, y, 0), P(last, y, 8), P(d, y, 8), P(d, y, 0), GREY, K.plaster, .5); for (const s of [0, 8]) k.quad(P(d, y, s), P(WALL + 1, y, s), P(WALL + 1, y + FLOOR, s), P(d, y + FLOOR, s), GREY, K.plaster, .7); last = d;
    brick(d - .10, d + .1, y - .06, y + .10, 0, 8, GREY, K.plaster, .8);
    for (let i = 1; i < cut.length; i++) {
      const a = cut[i - 1], b = cut[i], q = r(), m = (a + b) / 2, w = b - a; face(d, y, y + FLOOR, a, b, [r() * .9 + .05, .4, .4], r() < .25 ? K.tile : K.plaster, [.62, .62, .95, .95][0] + .3 * clamp(f / 6));
      const window = (dd, s0, s1, y0, y1) => { face(dd - .03, y0, y1, s0, s1, WHITE, K.glass); if (some) { for (const [u0, u1, v0, v1] of [[s0 - .06, s1 + .06, y1, y1 + .07], [s0 - .1, s1 + .1, y0 - .1, y0], [s0 - .06, s0, y0, y1], [s1, s1 + .06, y0, y1]]) brick(dd - .10, dd + .02, v0, v1, u0, u1, GREY, K.metal); } };
      if (q < .34 && lod < 2) { // a cage: a room's worth of balcony with bars round it, and everything that won't fit indoors
        const out = r.range(.65, .95), e = d - out, s0 = a + .12, s1 = b - .12, y0 = y + .18, y1 = y + FLOOR - .35, col = r.pick([STEEL, GREEN, [.45, .45, .42], RED]); window(d, a + .3, b - .3, y + .55, y + 2.3); brick(e, d, y0 - .08, y0, s0, s1, GREY, K.plaster, .7); k.quad(P(d, y1 + .28, s0 - .1), P(d, y1 + .28, s1 + .1), P(e - .14, y1 + .04, s1 + .1), P(e - .14, y1 + .04, s0 - .1), r.pick([STEEL, GREEN, BLUE]), K.sheet);
        const bar = fine ? .15 : .42, t = fine ? .012 : .02; for (let s = s0; s < s1; s += bar) k.quad(P(e, y0, s - t), P(e, y0, s + t), P(e, y1, s + t), P(e, y1, s - t), col, K.metal); for (const s of [s0, s1]) for (let u = 0; u < out; u += bar) k.quad(P(e + u - t, y0, s), P(e + u + t, y0, s), P(e + u + t, y1, s), P(e + u - t, y1, s), col, K.metal); for (const v of [y0 + .02, (y0 + y1) / 2, y1 - .02]) { brick(e - .015, e + .015, v - .02, v + .02, s0, s1, col, K.metal); for (const s of [s0, s1]) brick(e, d, v - .02, v + .02, s - .015, s + .015, col, K.metal); }
        for (let j = 0, n = r.int(3, 6); j < n; j++) { const s = r.range(s0 + .3, s1 - .3), u = r.range(.2, out - .2); if (r() < .4) { brick(e + u - .1, e + u + .1, y0, y0 + .2, s - .12, s + .12, [.42, .16, .09], K.plaster); plant(e + u, y0 + .2, s, r.range(.4, .8)); } else brick(e + u - .15, e + u + .15, y0, y0 + r.range(.2, .7), s - r.range(.1, .3), s + .2, r.pick([BLUE, WOOD, RED, WHITE]), K.metal); } if (r() < .6) for (let s = s0 + .3; s < s1 - .3; s += .5) if (r() < .7) wash(e + .2, y1 - .1, s, .42, r.range(.5, .95), true); if (r() < .35) k.ball(sg * (e + .4), y1 - .1, -m, .06, 6, [1, .8, .5], K.light);
      } else if (q < .56) { // closed in with glass
        const e = d - r.range(.5, .8), s0 = a + .1, s1 = b - .1, y0 = y + .9, y1 = y + 2.5; brick(e, d, y + .12, y0, s0, s1, [r() * .9, .4, .4], K.tile, .9); brick(e, d, y1, y1 + .16, s0, s1, GREY, K.plaster); for (const s of [s0, s1]) k.quad(P(e, y0, s), P(d, y0, s), P(d, y1, s), P(e, y1, s), GREY, K.metal, .7); const n = Math.max(2, Math.round(w / 1.3)); for (let j = 0; j < n; j++) window(e, lerp(s0, s1, j / n) + .05, lerp(s0, s1, (j + 1) / n) - .05, y0 + .08, y1 - .05);
      } else if (q < .84) { // one or two windows, with the machine that keeps it cool, or a flap of tin over it
        const n = w > 3.4 ? 2 : 1; for (let j = 0; j < n; j++) { const s = lerp(a, b, (j + .5) / n), h = Math.min(.85, w / n / 2 - .25); window(d, s - h, s + h, y + .85, y + 2.25); if (r() < .6 && some) { const o = s + r.range(-.2, .2), v = y + .12, D = d - .52; brick(D, d, v, v + .52, o - .42, o + .42, WHITE, K.metal); if (fine) { k.add(new THREE.CircleGeometry(.20, 12), [.05, .05, .05], K.wire, 1, new THREE.Matrix4().makeRotationY(-sg * PI / 2).setPosition(sg * (D - .01), v + .26, -o - .12)); for (let u = -2; u < 3; u++) brick(D - .025, D - .015, v + .25 + u * .07, v + .265 + u * .07, o - .1, o + .36, WHITE, K.metal); } k.line(P(D + .3, v, o), P(d - .06, y - .7, o + .1), .018, 0, 1, STEEL, K.metal); } if (r() < .45) k.quad(P(d, y + 2.55, s - h - .15), P(d, y + 2.55, s + h + .15), P(d - .6, y + 2.3, s + h + .15), P(d - .6, y + 2.3, s - h - .15), r.pick([GREEN, BLUE, STEEL, RED]), K.sheet); }
      } else { // open: a rail, a door, and poles of washing pushed out over the street
        const e = d - .7; brick(e, d, y + .04, y + .14, a + .1, b - .1, GREY, K.plaster); if (r() < .5) brick(e, e + .08, y + .14, y + 1.05, a + .1, b - .1, [r() * .9, .4, .4], K.plaster); else for (let s = a + .1; s < b - .1; s += some ? .16 : .6) k.quad(P(e, y + .1, s), P(e, y + .1, s + .03), P(e, y + 1.05, s + .03), P(e, y + 1.05, s), STEEL, K.metal); brick(e - .03, e + .05, y + 1.05, y + 1.1, a + .1, b - .1, STEEL, K.metal); window(d, m - .8, m + .8, y + .15, y + 2.3); if (f > 1) for (let j = 0; j < 2; j++) { const s = lerp(a + .5, b - .5, j), l = r.range(1.3, 2.1), v = y + 2.45; brick(d - l, d, v, v + .03, s - .015, s + .015, WOOD, K.metal); for (let u = .4; u < l - .2; u += .46) if (r() < .8) wash(d - u, v, s, .4, r.range(.5, 1.0), false); }
      }
    }
    if (some) { for (let j = 0, n = r.int(1, 3); j < n; j++) { const s = r.pick(cut.slice(1, -1).concat([.12])), R = r.range(.035, .06), e = d - .06 - j * .03; k.pole(sg * e, -(s + j * .13), y - .1, y + FLOOR, R, R, fine ? 7 : 4, r.pick([STEEL, WHITE, [.30, .20, .14]]), K.metal); if (fine) k.pole(sg * e, -(s + j * .13), y + 1.2, y + 1.32, R * 1.35, R * 1.35, 7, STEEL, K.metal); } if (f < 7) for (let j = 0; j < 3; j++) k.line(P(d - .10 - j * .03, y - .12 - j * .07, 0), P(d - .10 - j * .03, y - .12 - j * .07, 8), .014 + .01 * (j === 1), .10 + .16 * r(), fine ? 8 : 3); }
  }
  // the roofs, and the backs that face the mountain
  const e = WALL + DEEP; k.quad(P(last, T, 0), P(last, T, 8), P(e, T, 8), P(e, T, 0), GREY, K.plaster); brick(last, last + .15, T, T + .9, 0, 8, GREY, K.plaster); face(e, -40, T + .8, 0, 8, WHITE, K.back); for (const s of [0, 8]) k.quad(P(WALL + .3, GROUND, s), P(e, GROUND, s), P(e, T, s), P(WALL + .3, T, s), WHITE, K.back), k.quad(P(WALL + 2.6, -40, s), P(e, -40, s), P(e, GROUND, s), P(WALL + 2.6, GROUND, s), WHITE, K.back);
  for (let j = 0; j < 3; j++) { const d = r.range(WALL + .5, e - 4), s = r.range(.4, 4), w = r.range(2, 3.6), h = r.range(1.8, 4.5); brick(d, d + w, T, T + h, s, s + w, WHITE, K.back); k.quad(P(d - .2, T + h, s - .2), P(d - .2, T + h, s + w + .2), P(d + w + .2, T + h + .4, s + w + .2), P(d + w + .2, T + h + .4, s - .2), r.pick([GREEN, BLUE, STEEL, RED]), K.sheet); }
  if (some) { for (let j = 0; j < 5; j++) { const d = r.range(last + .3, e - 1), s = r.range(.5, 7.5), h = r.range(2.5, 5); k.pole(sg * d, -s, T, T + h, .025, .02, 4, STEEL, K.wire); for (let u = 0; u < 5; u++) brick(d - .7 + u * .06, d + .7 - u * .06, T + h - u * .22, T + h - u * .22 + .03, s - .012, s + .012, STEEL, K.wire); } const d = r.range(last + 1.6, e - 3), s = r.range(2, 6); k.pole(sg * d, -s, T + 1, T + 2.8, 1, 1, 12, STEEL, K.sheet); k.add(new THREE.ConeGeometry(1.1, .5, 12), STEEL, K.metal, 1, new THREE.Matrix4().makeTranslation(sg * d, T + 3.05, -s)); }
}
// the signs that light the place: one a side, sticking out where you can read it coming. The middle of each is this high
export const signAt = (kind, sg) => 8 + (hash2(kind * 2 + (sg > 0 ? 1 : 0), 41) * 3.4);
function sign(k, sg, kind, lod) {
  const y = signAt(kind, sg), H = 5.6, w = H / 4, d1 = WALL - .4, d0 = d1 - w, n = hash2(kind, 7 + sg) * 16 | 0, strip = (z, e) => { k.tc = [[0, 0, n, 0], [1, 0, n, 0], [1, 1, n, 0], [0, 1, n, 0]]; k.q = 0; const l = e * sg > 0 ? [d0, d1] : [d1, d0]; k.quad([sg * l[0], y - H / 2, z], [sg * l[1], y - H / 2, z], [sg * l[1], y + H / 2, z], [sg * l[0], y + H / 2, z], [1, 1, 1], K.neon); k.tc = null; };
  k.brick(sg * d0, sg * d1, y - H / 2 - .08, y + H / 2 + .08, -3.9, -4.1, [.03, .03, .035], K.metal); strip(-3.88, 1); strip(-4.12, -1); for (const v of [-2.2, 0, 2.2]) k.brick(sg * d1, sg * (WALL + .2), y + v - .04, y + v + .04, -3.96, -4.04, STEEL, K.metal);
  if (hash2(kind, 11 + sg) < .75) { const Y = y + H / 2 + 3.2 + 3 * hash2(kind, 13 + sg), s = 2.6, a = WALL - 4.6, m = hash2(kind, 17 + sg) * 16 | 0, z = -(sg > 0 ? 6.6 : 1.4), q = 1 + (hash2(kind, 19 + sg) * 3 | 0); for (const e of [1, -1]) { k.tc = [[0, 0, m, q], [1, 0, m, q], [1, 1, m, q], [0, 1, m, q]]; k.q = 0; const l = e * sg > 0 ? [a, a + s] : [a + s, a]; k.quad([sg * l[0], Y, z + e * .08], [sg * l[1], Y, z + e * .08], [sg * l[1], Y + s, z + e * .08], [sg * l[0], Y + s, z + e * .08], [1, 1, 1], K.tubes); k.tc = null; } if (lod < 2) for (const v of [.3, s - .3]) k.brick(sg * a, sg * (WALL - .6), Y + v - .03, Y + v + .03, z - .03, z + .03, STEEL, K.metal); }
}
export function bay(kind, lod) {
  const k = new Heap(), r = rng(kind * 57 + 11), fine = lod === 0; for (const sg of [-1, 1]) { wall(k, sg, kind * 131 + (sg > 0 ? 7 : 71), lod); sign(k, sg, kind, lod); }
  // across the top of you: wires, washing, lanterns, and here and there a way over from one side to the other
  const side = y => WALL - [.0, .25, .75, 1.15, 1.2, 1.7, 1.8, 2.1, 2.1][clamp(Math.floor((y - GROUND) / FLOOR), 0, 8)] - .1;
  for (let i = 0, n = [9, 5, 2][lod]; i < n; i++) { const a = r.range(12.2, 28), b = clamp(a + r.range(-3, 3), 12.2, 28); k.line([-side(a), a, -r.range(.3, 7.7)], [side(b), b, -r.range(.3, 7.7)], r.range(.012, .03), r.range(.3, 1.0), fine ? 10 : 4); }
  if (lod < 2) for (let i = 0; i < 2; i++) { const y = r.range(14 + i * 6, 18 + i * 6), s = r.range(1, 7), d = side(y); k.line([-d, y, -s], [d, y, -s], .012, .5, fine ? 10 : 4); for (let u = -d + .8; u < d - .8; u += .62) if (r() < .72) { const q = u / d, Y = y - .5 * (1 - q * q), h = r.range(.5, 1.1), c = r.pick(CLOTHS); k.quad([u - .24, Y - h, -s + .1], [u + .24, Y - h, -s - .08], [u + .24, Y, -s], [u - .24, Y, -s], c, K.cloth); } }
  if (kind % 3 === 1) { const y = kind === 4 ? 15.6 : 12.8, d = WALL - .4, z0 = -2.6, z1 = -4.6; k.brick(-d, d, y - .22, y, z1, z0, GREY, K.plaster, .7); for (const z of [z0, z1]) { for (let u = -d; u < d; u += fine ? .22 : .8) k.quad([u, y, z], [u + .03, y, z], [u + .03, y + 1.15, z], [u, y + 1.15, z], GREEN, K.metal); k.brick(-d, d, y + 1.12, y + 1.2, z - .03, z + .03, GREEN, K.metal); for (const u of [-5, -1.7, 1.7, 5]) k.brick(u - .03, u + .03, y, y + 2.4, z - .03, z + .03, GREEN, K.metal); } k.quad([-d, y + 2.4, z0 + .4], [d, y + 2.4, z0 + .4], [d, y + 2.7, (z0 + z1) / 2], [-d, y + 2.7, (z0 + z1) / 2], RED, K.sheet); k.quad([-d, y + 2.4, z1 - .4], [d, y + 2.4, z1 - .4], [d, y + 2.7, (z0 + z1) / 2], [-d, y + 2.7, (z0 + z1) / 2], RED, K.sheet); for (const u of [-3.4, 0, 3.4]) k.brick(u - .6, u + .6, y - .30, y - .24, (z0 + z1) / 2 - .05, (z0 + z1) / 2 + .05, [.86, 1, .9], K.light); }
  if (kind % 4 === 2) for (const s of [1.6, 5.6]) { const y = 12.6, d = side(y); k.line([-d, y, -s], [d, y, -s], .015, 1.0, fine ? 12 : 5); for (let i = 1; i < 8; i++) { const u = lerp(-d, d, i / 8), q = u / d, Y = y - 1.0 * (1 - q * q) - .42; k.ball(u, Y, -s, .27, fine ? 12 : 7, RED, K.lantern, 1, .85); if (fine) { k.pole(u, -s, Y + .22, Y + .28, .11, .11, 8, [.6, .44, .12], K.metal); k.pole(u, -s, Y - .5, Y - .22, .02, .05, 5, [.6, .1, .06], K.cloth); } } }
  return k.geometry();
}
// what you see of it from outside: the same shops and cages, along the front of it, on both sides of the way in
const OUT = 2.05; // it stands this far forward of the first bay, so there is room for its shops
export function front(lod) {
  const k = new Heap(); for (const x of [-1, 1]) for (const e of [WALL, WALL + DEEP]) k.quad([x * e, -6, 0], [x * e, -6, OUT], [x * e, GROUND + FLOOR * 7, OUT], [x * e, GROUND + FLOOR * 7, 0], [.4, .4, .4], K.plaster, .8); for (const x of [-1, 1]) for (const i of [0, 1]) { const w = new Heap(), S = DEEP / 16; wall(w, 1, 9000 + x * 7 + i * 31, lod); const at = k.k.length; for (let j = 0; j < w.k.length; j++) { const d = w.p[j * 3], s = -w.p[j * 3 + 2]; k.vert([x * (WALL + (s + i * 8) * S), w.p[j * 3 + 1], WALL - d + OUT], [-w.n[j * 3 + 2] * x, w.n[j * 3 + 1], -w.n[j * 3]], w.c.slice(j * 4, j * 4 + 3), w.k[j], w.c[j * 4 + 3]); k.t.splice(-4, 4, ...w.t.slice(j * 4, j * 4 + 4)); } for (let j = 0; j < w.i.length; j += 3) { const q = [w.i[j], w.i[j + 1], w.i[j + 2]]; if (w.k[q[0]] === K.back && Math.min(...q.map(v => w.p[v * 3 + 1])) < 20) continue; /* its own back would stand in the street */ k.i.push(...q.map(v => v + at)); } }
  for (const x of [-1, 1]) for (const [d, y, s, n, q] of [[12.5, 14, 4.2, 3, 2], [18, 20, 3.4, 9, 3], [11.4, 22.5, 3, 12, 1], [17.4, 9, 3, 6, 4]]) { const X = x * d; k.tc = [[0, 0, n + x, q], [1, 0, n + x, q], [1, 1, n + x, q], [0, 1, n + x, q]]; k.q = 0; k.quad([X - s / 2, y, 3 + OUT], [X + s / 2, y, 3 + OUT], [X + s / 2, y + s, 3 + OUT], [X - s / 2, y + s, 3 + OUT], WHITE, K.tubes); k.tc = null; for (const v of [.4, s - .4]) k.brick(X - s / 2, X + s / 2, y + v - .04, y + v + .04, 2.9 + OUT, 2.96 + OUT, STEEL, K.metal); for (const u of [-.4, .4]) k.brick(X + s * u - .04, X + s * u + .04, y + .2, y + .3, OUT, 2.95 + OUT, STEEL, K.metal); }
  return k.geometry();
}
// eight metres of duct, with a lit edge so you can see where to put your board, or of rail between two posts. 0 is the top of it
export function duct(high) {
  const k = new Heap(); if (high) { k.brick(-.40, .40, -.46, -.02, -8, 0, STEEL, K.duct); for (const e of [-1, 1]) k.brick(e * .39, e * .45, -.10, -.03, -8, 0, WHITE, K.edge); for (let i = 0; i < 3; i++) { const z = -(i + .5) * 8 / 3; k.brick(-.45, .45, -.51, .0, z - .05, z + .05, STEEL, K.metal); } for (const e of [-1, 1]) k.line([e * .44, -.3, -4], [e * 5.8, 8.8, -4], .018, 0, 1, STEEL, K.wire); }
  else { k.brick(-.07, .07, -.10, 0, -4, 0, STEEL, K.duct); k.brick(-.05, .05, -.16, -.10, -4, 0, WHITE, K.edge); for (const s of [1]) k.brick(-.04, .04, -1.6, -.1, -s - .04, -s + .04, STEEL, K.metal); } return k.geometry();
}
// the way in: posts and three green roofs over the snow, with the name of the place on it. Nobody can read it
export function gate() {
  const k = new Heap(), tiles = (y, w, d) => { for (const e of [-1, 1]) k.quad([-w, y, e * d], [w, y, e * d], [w * .94, y + .9, 0], [-w * .94, y + .9, 0], [.06, .34, .24], K.sheet); for (const s of [-1, 1]) { k.quad([s * w, y, -d], [s * w, y, d], [s * (w + .5), y + .55, d * .8], [s * (w + .5), y + .55, -d * .8], [.06, .34, .24], K.sheet); k.quad([s * w * .94, y + .9, 0], [s * w, y, d], [s * w, y, -d], [s * w * .94, y + .9, 0], [.5, .4, .1], K.metal); } k.brick(-w * .95, w * .95, y + .85, y + 1.05, -.12, .12, [.52, .38, .10], K.metal); };
  for (const s of [-1, 1]) for (const x of [WALL + .5, 13.5]) { k.pole(s * x, 0, -4, x > 10 ? 9 : 13, .42, .42, 14, [.46, .05, .04], K.metal); k.brick(s * x - .7, s * x + .7, -4, 1.1, -.7, .7, GREY, K.plaster); }
  for (const [y, w] of [[9.2, 14.2], [12.2, 9.8]]) { k.brick(-w, w, y, y + .7, -.35, .35, [.10, .24, .36], K.metal); k.brick(-w, w, y + .7, y + 1.0, -.5, .5, [.50, .07, .05], K.metal); for (let x = -w + .4; x < w; x += .8) { k.brick(x - .14, x + .14, y + 1.0, y + 1.4, -.8, .8, [.08, .30, .24], K.metal); k.brick(x - .06, x + .06, y - .02, y + .72, -.37, .37, [.55, .42, .12], K.metal); } } tiles(10.5, 14.8, 1.6); tiles(13.5, 10.4, 1.7);
  for (const e of [-1, 1]) { const w = 5.2, l = e > 0 ? [-w, w] : [w, -w]; k.tc = [[0, 0, 5, 0], [1, 0, 5, 0], [1, 1, 5, 0], [0, 1, 5, 0]]; k.q = 0; k.quad([l[0], 9.75, e * .58], [l[1], 9.75, e * .58], [l[1], 12.1, e * .58], [l[0], 12.1, e * .58], WHITE, K.box); k.tc = null; } k.brick(-5.3, 5.3, 9.65, 12.2, -.55, .55, [.4, .3, .1], K.metal);
  for (const x of [-6.6, 6.6]) { k.ball(x, 8.2, 0, .55, 14, RED, K.lantern, 1, .85); k.line([x, 9.2, 0], [x, 8.6, 0], .03, 0, 1); } return k.geometry();
}

export class Alley {
  constructor(scene) { this.group = new THREE.Group(); scene.add(this.group); this.group.visible = false; this.now = null; this.inside = 0; this.lit = new Float32Array(64 * 4 * 4); }
  async build(wait) {
    const T = U.uSigns.value = new THREE.DataTexture(this.lit, 64, 4, THREE.RGBAFormat, THREE.FloatType); T.minFilter = T.magFilter = THREE.NearestFilter; T.needsUpdate = true;
    const mat = alleyMaterial(), inst = (g, n, m = mat) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; }; this.bays = [];
    for (let i = 0; i < KINDS; i++) { this.bays.push([0, 1, 2].map(l => inst(bay(i, l), 60))); await wait(); } this.ducts = [inst(duct(false), 40), inst(duct(true), 20)]; this.gates = inst(gate(), 2); this.fronts = [0, 1].map(l => inst(front(l), 2)); this.aura = inst(new THREE.PlaneGeometry(2, 2), 120, auraMaterial()); this.aura.renderOrder = 3; for (const m of [...this.bays.flat(), ...this.ducts, ...this.fronts, this.gates]) m.renderOrder = -4; this.all = [...this.bays.flat(), ...this.ducts, ...this.fronts, this.gates, this.aura]; this.m = new THREE.Matrix4();
  }
  kind(i) { const n = this.now.n * 7 + 3; let k = hash2(i, n) * KINDS | 0; if (k === (hash2(i - 1, n) * KINDS | 0)) k = (k + 3) % KINDS; return k; }
  // what colour everything is, and which of them can't hold it
  light(time) {
    const L = this.lit, n = this.now.n; for (let i = 0; i < 60; i++) for (const s of [0, 1]) { const h = HUES[hash2(i * 2 + s, n + 50) * 8 | 0], bad = hash2(i * 2 + s, n + 51) < .09, b = Math.floor(time * 11), on = bad && hash2(b, i) < .35 ? .12 : 1, o = (s * 64 + i) * 4, q = ((s + 2) * 64 + i) * 4, w = hash2(i * 2 + s, n + 52), c = w < .5 ? [1, .56, .22] : w < .8 ? [.78, 1, .84] : [1, .34, .30]; for (let e = 0; e < 3; e++) { L[o + e] = h[e] * on; L[q + e] = c[e]; } L[o + 3] = signAt(this.kind(i), s ? 1 : -1); L[q + 3] = .7 + .6 * hash2(i * 2 + s, n + 53); }
    U.uSigns.value.needsUpdate = true;
  }
  update(S, off, eye, vp) {
    const n = nave(S.t), u = U.uHall.value; if (!n?.alley || n.from - S.t > 1650 || S.t - n.to > 420) { this.now = null; this.group.visible = false; this.inside = 0; return; }
    this.now = n; U.uKow.value = 1; this.group.visible = true; const f = n.from, wrap = v => v % (2 * PI); this.light(U.uTime.value);
    u.set(-f - off.z, LONG, 1, 1); U.uHallP.value.set(wrap(f * .0045 + 1), wrap(f * .0127 + .4), wrap(f * .031), 72 - .25 * f - off.y); U.uHallQ.value.set(wrap(f * .017), wrap(f * .043)); U.uHallX.value = 290 - off.x;
    const et = -eye.z - off.z, ex = eye.x + off.x - centre(et), deep = Math.min(et - f, n.to - et); this.inside = U.uIn.value = Math.abs(ex) < 14 ? smooth(-3, 9, deep) : 0;
    for (const m of this.all) m.count = 0; const el = this.m.elements, put = (m, x, y, t, cx, cy, id, lo, hi) => { el[0] = 1; el[1] = el[2] = 0; el[3] = lo; el[4] = 0; el[5] = 1; el[6] = 0; el[7] = hi; el[8] = -cx; el[9] = -cy; el[10] = 1; el[11] = id; el[12] = x - off.x; el[13] = y - off.y; el[14] = -t - off.z; el[15] = 1; m.setMatrixAt(m.count++, this.m); };
    const F = this.fr ??= new THREE.Frustum(), ball = this.ball_ ??= new THREE.Sphere(); F.setFromProjectionMatrix(vp); const near = 38, mid = 130, M = LONG / BAY;
    for (let i = 0; i < M; i++) {
      const a = f + i * BAY, b = a + BAY, x = centre(a), y = base(a), cx = (centre(b) - x) / BAY, cy = (base(b) - y) / BAY, d = Math.hypot(a + 4 - et, Math.abs(ex) < 12 ? 0 : ex); ball.center.set(x - off.x, y + 14 - off.y, -a - 4 - off.z); ball.radius = 32; if (!F.intersectsSphere(ball)) continue; const k = this.bays[this.kind(i)];
      if (d < near + 4) put(k[0], x, y, a, cx, cy, i, 0, near); if (d > near * .8 - 4 && d < mid + 4) put(k[1], x, y, a, cx, cy, i, near, mid); if (d > mid * .8 - 4) put(k[2], x, y, a, cx, cy, i, mid, 0);
      for (const s of [0, 1]) put(this.aura, x + cx * 4 + (s ? 1 : -1) * 6.6, y + cy * 4 + this.lit[(s * 64 + i) * 4 + 3], a + 4, 0, 0, i * 2 + s, 0, 0);
      const e = i * BAY; for (const q of DUCTS) if (e >= q.from && e < q.to) { const r = rail(a + .01), L = q.high ? BAY : BAY / 2; for (let t = a; t < b; t += L) { const Y = railTop(t + 1e-4, r); put(this.ducts[q.high ? 1 : 0], centre(t) + q.off, Y, t, (centre(t + L) - centre(t)) / L, (railTop(t + L - 1e-4, r) - Y) / L, i + (t - a) / BAY, 0, 0); } } }
    for (const [t, i] of [[f - 4.6, 0], [n.to + 4.6, 59]]) put(this.gates, centre(t), base(Math.min(t, n.to)), t, 0, 0, i, 0, 0);
    for (const [t, i, back] of [[f, 0, 0], [n.to, 59, 1]]) { const h = (centre(t + 2) - centre(t - 2)) / 4, d = Math.abs(t - et); for (const l of [0, 1]) if (l ? d > 60 : d < 90) { put(this.fronts[l], centre(t), base(t), t, h, 0, i, l ? 80 : 0, l ? 0 : 80); if (back) { const o = this.fronts[l], j = (o.count - 1) * 16, A = o.instanceMatrix.array; A[j] = -1; A[j + 10] = -1; A[j + 8] = h; } } }
    for (const m of this.all) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
  outside(vp) { return vp; }
  shade(on) { if (!this.now) return; for (const k of this.bays) k[0].visible = on ? false : k[0].count > 0; this.aura.visible = !on && this.aura.count > 0; }
  warm(on) { this.group.visible = on; for (const m of this.all) { m.count = on ? 1 : 0; m.visible = on; } }
}

// whichever of the two you are coming to
export class Halls {
  constructor(nave_, alley) { this.nave = nave_; this.alley = alley; }
  get at() { return this.alley.now ? this.alley : this.nave; } get now() { return this.at.now; } get inside() { return this.at.inside; } get roof() { return this.alley.now ? 0 : this.nave.inside; } get dim() { return this.alley.now ? .42 * this.alley.inside : this.nave.inside; }
  async build(wait) { await this.nave.build(wait); await this.alley.build(wait); }
  update(...a) { this.nave.update(...a); this.alley.update(...a); } outside(...a) { return this.at.outside(...a); } shade(on) { this.at.shade(on); } warm(on) { this.nave.warm(on); this.alley.warm(on); }
}
