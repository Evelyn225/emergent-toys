// What people have put up along the street with the roof of yarn (yarn.js), 16 m of it at a time, so that it isn't only the roof: knitted sleeves on the
// posts, scarves out of the windows, flags, wreaths, lanterns, signs, things hung out of the yarn, and cats. At each end two knitting needles stand
// crossed over the way in, with the piece that is still on them. Nothing here is where you can ride into it; what is, is in loose.js
import * as THREE from './three.module.min.js';
import { rng } from './util.js';
import { FRONT, BACK } from './path.js';
import { Kit, INK, LIT, pattern, ball, pom, skein, mitten, stocking, beanie, heart, cat, HEART } from './knit.js';

export const LEN = 16;
const TAU = Math.PI * 2, IRON = [.09, .09, .12], OAK = [.40, .23, .12], BRASS = [.80, .55, .18], STEEL = [.62, .68, .78], M = THREE.Matrix4;
const RUGS = [[INK.pink, INK.cream, INK.rose], [INK.sky, INK.cream, INK.pink], [INK.lilac, INK.cream, INK.butter], [INK.mint, INK.cream, INK.pink]];
const SETS = [[INK.pink, INK.cream, INK.rose], [INK.lilac, INK.butter, INK.cream], [INK.mint, INK.cream, INK.orange], [INK.sky, INK.cream, INK.pink], [INK.rose, INK.cream, INK.butter], [INK.cream, INK.sky, INK.rose], [INK.butter, INK.plum, INK.pink], [INK.plum, INK.mint, INK.cream]];

// the houses in one of them, as the street is built: which side, how wide, how tall, how far it stands back, and whether there is a shop under it
export function plan(kind) {
  const r = rng(700 + kind * 53), l = [];
  for (const s of [-1, 1]) { let x = -LEN / 2, i = 0; while (x < LEN / 2 - .1) { let w = r.range(4.2, 7.4); if (LEN / 2 - x - w < 4) w = LEN / 2 - x; if (w > 8.4) w /= 2; const h = r.range(10.5, 17.5), back = r.range(0, .5); l.push({ s, i, x, w, h, back, shop: s < 0 ? x + w >= LEN / 2 - .1 : i === 0, wool: (kind % 2 === 0) === (s < 0) }); x += w; i++; } }
  return l;
}
// and none of it upright: they lean over the street as if to see who is coming
export const leaning = (kind, x, y, z) => { const u = Math.max(0, y) / 16, s = Math.sign(x); return x - s * (1.5 * u * u + .35 * Math.sin(z / LEN * TAU + kind + s) * u); };

// a scarf let out of a window, with a fringe: a along the wall, from y1 down to y0
function scarf(k, a, y1, y0, w, style, set, lod, out = .10) {
  const at = (u, v) => [a + (u - .5) * w + .05 * Math.sin(v * 7 + a), y0 + (y1 - y0) * v, out + .05 * Math.sin(v * 9 + u * 2 + a) + .05 * Math.sin(u * TAU)], nu = lod ? 4 : Math.round(w / .12), nv = Math.round((y1 - y0) / (lod ? .32 : .12)), col = pattern(style, set, nu, nv);
  k.knit(nu, nv, at, col, lod ? .01 : .022); if (!lod) k.box(a, y1 + .04, out * .6, w + .16, .10, .22, OAK);
  for (let i = 0, n = lod ? 3 : 8; i < n; i++) { const p = at((i + .5) / n, 0); k.rope([p, [p[0] + .02, p[1] - .14, p[2] + .01], [p[0] - .01, p[1] - .28, p[2]]], u => .028 * (1 - .4 * u), set[i & 1 ? 1 : 2], .96, lod ? 3 : 4); }
}
// something somebody has knitted round a post
function sleeve(k, a, y0, y1, R, style, set, lod) {
  k.turned(a, y0 - .5, .1, [[R * .8, 0], [R * .8, y1 - y0 + .9]], lod ? 5 : 8, [.22, .24, .28], .6); const at = (u, v) => { const q = (u - .5) * 4.4, b = R * (1 + .06 * Math.sin(v * 31)); return [a + Math.sin(q) * b, y0 + (y1 - y0) * v, .1 + Math.cos(q) * b]; }, nu = lod ? 4 : 7, nv = Math.round((y1 - y0) / (lod ? .3 : .13)); k.knit(nu, nv, at, pattern(style, set, nu, nv), .02);
  if (!lod) for (const y of [y0, y1]) k.turned(a, y - .05, .1, [[R * 1.02, 0], [R * 1.25, .03], [R * 1.25, .09], [R * 1.02, .12]], 9, set[1]);
}
function wreath(k, a, y, R, set, lod) { const n = lod ? 7 : 12; for (let i = 0; i < n; i++) { const t = i / n * TAU, c = set[i % 3]; lod ? k.blob(a + Math.cos(t) * R, y + Math.sin(t) * R, .16, .15, .15, .12, c, .96, 5, 4) : pom(k, a + Math.cos(t) * R, y + Math.sin(t) * R, .16, .14 + .03 * (i & 1), c, 12); } if (lod) return; for (const s of [-1, 1]) { k.rope([[a, y - R, .3], [a + s * .20, y - R + .12, .34], [a + s * .26, y - R - .02, .34], [a, y - R, .3]], .04, INK.rose, .96, 5); k.rope([[a, y - R, .3], [a + s * .10, y - R - .22, .32], [a + s * .17, y - R - .46, .28]], .035, INK.rose, .96, 4); } }
// on a bracket, with a little hat on
function lantern(k, a, y, set, lod) {
  k.rope([[a, y + .55, 0], [a, y + .62, .35], [a, y + .52, .62]], .03, IRON, .6, 4); k.box(a, y + .3, .05, .12, .7, .08, IRON); k.turned(a, y - .22, .62, [[.07, 0], [.17, .07], [.19, .30], [.13, .46]], lod ? 6 : 9, LIT, 2.9); if (lod) return; for (let i = 0; i < 4; i++) { const t = i / 4 * TAU + .4; k.rope([[a + Math.sin(t) * .18, y - .15, .62 + Math.cos(t) * .18], [a + Math.sin(t) * .205, y + .08, .62 + Math.cos(t) * .205], [a + Math.sin(t) * .15, y + .24, .62 + Math.cos(t) * .15]], .014, IRON, .6, 3); }
  k.turned(a, y + .20, .62, [[.20, 0], [.21, .08], [.16, .2], [.05, .28]], 10, (i, j) => i ? set[0] : j & 1 ? set[1] : set[2]); pom(k, a, y + .53, .62, .085, set[1], 12);
}
// a box under a window, and what is growing in it
function flowers(k, a, y, w, set, lod, r) { k.box(a, y, .18, w, .22, .32, OAK); k.box(a, y + .11, .18, w + .06, .05, .38, set[0]); const n = Math.round(w / (lod ? .5 : .24)); for (let i = 0; i < n; i++) { const X = a - w / 2 + (i + .5) * w / n, Y = y + .30 + .14 * r(), Z = .18 + .12 * (r() - .5), c = [INK.pink, INK.butter, INK.lilac, INK.cream, INK.rose][Math.floor(r() * 5)]; if (lod) { k.blob(X, Y, Z, .13, .12, .11, c, .96, 5, 4); continue; } k.rope([[X, y + .1, Z], [X + .02, Y, Z]], .014, [.16, .42, .22], .9, 3); pom(k, X, Y + .05, Z, .095 + .03 * r(), c, 9); k.blob(X + .07, y + .2, Z + .05, .08, .03, .05, [.18, .48, .26], .9, 5, 3); } }
// a sign sticking out of the wall: 0 a button, 1 a ball with its needles, 2 a mitten
function sign(k, a, y, what, set, lod) {
  k.rope([[a, y + .78, 0], [a, y + .78, 1.25]], .03, IRON, .5, 4); k.rope([[a, y + .30, 0], [a, y + .76, .55]], .02, IRON, .5, 3); for (const z of [.55, 1.05]) k.rope([[a, y + .78, z], [a, y + .52, z]], .012, IRON, .5, 3);
  k.at(a, y, .8, Math.PI / 2, () => { if (what === 0) { const c = set[0]; k.in(new M().makeRotationX(Math.PI / 2), () => { k.turned(0, -.07, 0, [[0, 0], [.46, 0], [.54, .03], [.54, .11], [.46, .14], [.42, .10], [0, .10]], lod ? 10 : 18, c, .35); k.turned(0, -.07, 0, [[.42, .10], [.46, .0], [0, .0]].reverse(), 12, c, .35); }); for (const s of [-1, 1]) for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.blob(i * .15, j * .15, s * .055, .07, .07, .03, INK.plum, .5, 6, 4); for (const s of [-1, 1]) for (const q of [-1, 1]) k.rope([[-.15 * q, -.15, s * .09], [.15 * q, .15, s * .10]], .03, set[1], .96, 4); }
    else if (what === 1) { lod ? k.blob(0, 0, 0, .42, .42, .42, set[0], .96, 8, 6) : ball(k, 0, 0, 0, .42, set[0], { lay: 14, steps: 10, seed: 5, n: 7 }); for (const s of [-1, 1]) { k.rope([[s * -.5, -.42, .05 * s], [s * .46, .5, .05 * s]], .026, STEEL, .2, 5); k.blob(s * .5, .54, .05 * s, .07, .07, .07, set[2], .4, 6, 5); } }
    else k.add(mitten(...set), new M().makeTranslation(0, .5, 0)); });
}

// z runs back up the hill from nought to -16; x across, y from the level of the snow
export function dressing(kind, lod) {
  const k = new Kit(), r = rng(3100 + kind * 17), P = plan(kind);
  for (const o of P) {
    const { s, x, w, shop, wool, i } = o, q = kind * 5 + i * 3 + (s > 0 ? 1 : 0), set = SETS[q % 8], next = SETS[(q + 3) % 8], from = k.n, front = o.back;
    // along the wall, up, and out from the front of the house
    k.in(new M().makeRotationY(-s * Math.PI / 2).setPosition(s * (FRONT + front), 0, -LEN / 2), () => {
      const L = x + .1, Rr = x + w - .1, mid = x + w / 2; sleeve(k, x + .12, -.35, 2.5 + .5 * r(), .17, q % 3 === 0 ? 2 : q % 3 === 1 ? 1 : 5, set, lod);
      if (shop) { // on the awning
        const reach = wool ? 1.43 : 1.16, half = w * .45, n = Math.round(half * 2 / (lod ? .8 : .42)); for (let j = 0; j <= n; j++) { const a = mid - half + half * 2 * j / n, c = [set[0], INK.cream, next[0]][j % 3]; lod ? k.blob(a, 2.26, reach + .06, .12, .12, .12, c, .96, 5, 4) : pom(k, a, 2.24 - .05 * (j & 1), reach + .07, .115, c, 10); }
        if (!lod) { const a = mid + half * (r() - .5); k.at(a, 2.73, .78, (r() - .5) * 1.6, () => { if (kind & 1 || wool) k.turned(.0, -.02, 0, [[.0, .02], [.40, .02], [.46, .07], [.42, .13], [.34, .06], [0, .05]], 12, (i, j) => j & 1 ? set[0] : set[1]); k.add(cat(q, kind % 2 ? 1 : 0)); }, 1.9); for (let j = 0; j < 3; j++) { const X = mid + half * (.55 - .5 * j) * (a > mid ? -1 : 1), R = .16 + .05 * r(); if (Math.abs(X - a) > .6) ball(k, X, 2.72 + R, .5 + .3 * r(), R, SETS[(q + j) % 8][0], { lay: 8, steps: 8, seed: q + j, n: 6 }); } }
        sign(k, s > 0 ? L + .5 : Rr - .5, 3.75, wool ? 1 : kind % 4 === 1 ? 0 : 2, set, lod); lantern(k, s > 0 ? Rr - .35 : L + .45, 2.35, set, lod);
      } else {
        const wide = Math.min(1.15, w * .24), y1 = 6.6 + 1.1 * r(), a = mid + (r() - .5) * .6; if (q % 4 !== 2) scarf(k, a, y1, 2.75 + .5 * r(), wide, q % 5, set, lod); else { k.add(heart(set[0], set[1]), new M().makeScale(1.9, 1.9, 1.9).setPosition(a, 4.9, .25)); k.rope([[a - .5, 5.25, .05], [a, 4.8, .22], [a + .5, 5.25, .05]], .025, INK.cream, .96, 3); }
        flowers(k, mid - w * .30, 3.35, Math.min(1.3, w * .26), set, lod, r); flowers(k, mid + w * .31, 3.35, Math.min(1.2, w * .24), next, lod, r); wreath(k, a, 1.75, .36, next, lod); lantern(k, Rr - .5, 2.35, next, lod);
      }
      // and flags from one end of the house to the other, each its own colour, with a loop of thread to hold them up
      const n = Math.max(3, Math.round(w / .74)), Y = shop ? 4.75 : 2.62, D = .42, S = a => { const u = (a - x) / w; return Y - .42 * 4 * u * (1 - u); }; if (!shop) { const pts = []; for (let j = 0; j <= (lod ? 4 : 12); j++) { const a = x + w * j / (lod ? 4 : 12); pts.push([a, S(a) + .2, D]); } k.rope(pts, .022, INK.cream, .96, 3); for (let j = 0; j < n; j++) { const a = x + w * (j + .5) / n, c = SETS[(q + j) % 8], h = .50, W = .46; if (lod) { k.tri([a - W / 2, S(a) + .2, D], [a, S(a) - h + .2, D + .03], [a + W / 2, S(a) + .2, D], c[0], .96); continue; } k.knit(4, 5, (u, v) => [a + (u - .5) * W * (.12 + .88 * v), S(a) + .2 - h * (1 - v), D + .03 * Math.sin(u * 5 + j)], (i, e) => e === 4 ? c[1] : e === 2 && i > 0 && i < 3 ? c[2] : c[0], .016, false); } }
    });
    k.bend(from, (X, Y, Z) => [leaning(kind, X, Y, Z), Y, Z]);
  }
  // hung out of the yarn. Over the middle it all stops short of where you would be
  const hang = [[-7.9, 5.6, mitten], [7.6, 5.9, beanie], [-4.6, 6.95, heart], [4.9, 7.0, stocking], [7.9, 5.4, heart], [-7.4, 6.2, stocking], [1.2, 7.1, mitten], [-1.9, 7.2, beanie]];
  for (let j = 0; j < 5; j++) { const [X, y, what] = hang[(kind * 3 + j) % 8], z = -1.6 - j * 3.1, set = SETS[(kind * 2 + j * 3) % 8], g = what === heart ? heart(set[0], set[1]) : what(...set), big = what === beanie ? 1.15 : 1.3, turn = .5 * Math.sin(j * 4.3 + kind); k.rope([[X + .1, 9.4, z], [X, y + .02, z]], .022, INK.cream, .96, 3); if (lod) { k.blob(X, y - .55, z, .30, .5, .2, set[0], .96, 6, 5); continue; } k.add(g, new M().makeRotationY(turn).scale(new THREE.Vector3(big, big, big)).setPosition(X, y, z)); if (what === beanie) pom(k, X, y + .05, z, .17, set[1], 22); if (what === mitten) { k.add(mitten(...set), new M().makeRotationY(turn + Math.PI).scale(new THREE.Vector3(big, big, big)).setPosition(X + .9, y - .35, z + .2)); k.rope([[X + .1, 9.4, z], [X + .9, y - .33, z + .2]], .022, INK.cream, .96, 3); } }
  return k.geometry();
}

// The way in, and the way out: needles as tall as the houses, crossed, and what is on them
export function gateway(lod) {
  const k = new Kit(), top = 12.6, cross = 9.0; for (const s of [-1, 1]) { const a = [s * -10.6, 2.2, s * .28], b = [s * 9.2, 17.6, s * .28]; k.rope([a, b], .26, s > 0 ? INK.pink : INK.lilac, .35, lod ? 6 : 12); const e = b; ball(k, e[0] + s * .4, e[1] + .35, e[2], .95, s > 0 ? INK.rose : INK.butter, lod ? { lay: 8, steps: 8, n: 8 } : { lay: 30, steps: 18, n: 12, seed: 3 }); k.turned(e[0], e[1] - .3, e[2], [[.34, 0], [.42, .16], [.34, .34]], 10, INK.cream, .4); }
  // Across from one needle to the other, as far down as it goes before it is in your way. Every stitch is the same size, and there are more rows at the sides
  const nu = lod ? 20 : 41, nv = lod ? 19 : 38, W = 8.2, H = 6.5, y0 = 5.95, edge = u => cross + .30 + Math.abs(u - .5) * W * .778, at = (u, v) => [(u - .5) * W * (1 - .05 * Math.sin(v * 3.1)), y0 + .45 * (Math.abs(u - .5) * 2) ** 2 + H * v, .62 + .16 * Math.sin(u * 9 + v * 3) * (1 - v) + .10 * Math.sin(v * 8 + u * 4)];
  const words = (i, j) => { if (at((i + .5) / nu, (j + 1) / nv)[1] > edge((i + .5) / nu)) return null; const k = lod ? 2 : 1, q = j * k; if (q < 2 || i < 1 || i >= nu - 1) return INK.cream; if (q < 4) return (i * k >> 1) & 1 ? INK.pink : INK.cream; if (q === 4) return INK.rose; if (q < 15) { const e = (i * k - 4) % 12, n = Math.floor((i * k - 4) / 12); return n >= 0 && n < 3 && e < 11 && HEART[HEART.length - 1 - (q - 5)]?.[e] === '#' ? n === 1 ? INK.butter : INK.cream : INK.rose; } if (q < 17) return q & 1 ? INK.butter : INK.rose; return Math.floor((q - 17 + Math.abs(i * k % 8 - 4)) / 3) % 2 ? INK.pink : INK.cream; };
  k.knit(nu, nv, at, words, .03); for (let i = 0; i < nu; i += lod ? 3 : 1) { const u = (i + .5) / nu, y = edge(u), p = [(u - .5) * W * .96, y, .6]; k.rope([[p[0] - .07, y - .22, p[2]], [p[0] - .05, y + .34, .30], [p[0] + .05, y + .34, .30], [p[0] + .07, y - .22, p[2]]], .045, INK.cream, .96, 3); }
  for (let i = 0; i <= 8; i++) { const p = at(i / 8, 0); pom(k, p[0], p[1] - .16, p[2], .2, [INK.pink, INK.butter, INK.cream, INK.lilac][i % 4], lod ? 10 : 24); } { const p = at(1, .05), pts = []; for (let i = 0; i <= 26; i++) { const u = i / 26; pts.push([p[0] + u * 3.6, p[1] - 1.1 * Math.sin(u * Math.PI) + u * 3.2, p[2] - .5 * u]); } k.rope(pts, .05, INK.rose, .96, 4); }
  for (let i = 0; i < 9; i++) k.blob(((i + .5) / 9 - .5) * W * .96, edge((i + .5) / 9) - .12, .74, .11, .11, .11, [LIT, [1, .42, .55], [.5, 1, .78]][i % 3], 3.2, 6, 5); return k.geometry();
}

// ---- what stands on the snow, and goes when you ride into it (loose.js)
const COLOURS = [INK.pink, INK.sky, INK.butter, INK.mint, INK.lilac];
function basket(k, far) { const cane = [.66, .44, .22], dark = [.42, .26, .12]; for (let j = 0; j < 5; j++) { const r = .34 + .035 * j; k.turned(0, .03 + j * .09, 0, [[r, 0], [r + .045, .045], [r + .03, .09]].filter((_, i) => !far || i !== 1), far ? 8 : 14, (i, q) => (q + j) & 1 ? cane : dark, .8); } k.turned(0, .46, 0, [[.52, 0], [.56, .04], [.50, .07], [.44, .0], [.40, -.3], [0, -.3]], far ? 8 : 14, cane, .8); const pts = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; pts.push([Math.cos(a) * .50, .46 + Math.sin(a) * .52, 0]); } k.rope(pts, .03, (u, i) => i & 1 ? cane : dark, .8, 5); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? .27 : 0; far ? k.blob(Math.sin(a) * r, .50 + (i ? 0 : .16), Math.cos(a) * r, .17, .17, .17, COLOURS[i % 5], .96, 6, 5) : ball(k, Math.sin(a) * r, .50 + (i ? 0 : .16), Math.cos(a) * r, .17, COLOURS[i % 5], { lay: 8, steps: 8, seed: i + 1, n: 6 }); } for (const s of [-1, 1]) { k.rope([[s * .05, .5, .1], [s * .28, 1.16, .02]], .014, STEEL, .2, 4); k.blob(s * .285, 1.18, .02, .035, .035, .035, INK.rose, .4, 6, 4); } }
function crate(k, far) { const c = [.56, .38, .20]; for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { k.box(0, .09 + j * .17, s * .30, .96, .13, .035, c.map(v => v * (1 - .12 * (j & 1)))); k.box(s * .47, .09 + j * .17, 0, .035, .13, .60, c.map(v => v * .85)); } for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * .43, .26, b * .265, .06, .52, .05, c.map(v => v * .6)); k.box(0, .05, 0, .9, .04, .56, c.map(v => v * .5)); for (let i = 0; i < 8; i++) far ? k.blob(-.26 + .175 * (i % 4), .42 + .13 * (i >> 2), (i & 1 ? .1 : -.1), .15, .09, .09, SETS[i % 8][0], .96, 6, 4) : skein(k, -.26 + .175 * (i % 4), .42 + .13 * (i >> 2), (i & 1 ? .1 : -.1), .30, .085, SETS[i % 8][0]); k.box(0, .27, .325, .36, .16, .01, INK.cream, .7); k.blob(0, .27, .33, .05, .05, .01, INK.rose, .7, 8, 4); }
// a dressmaker's dummy, in a jumper and a hat
function dummy(k, far, set = SETS[3]) { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; k.rope([[0, .30, 0], [Math.sin(a) * .20, .16, Math.cos(a) * .20], [Math.sin(a) * .30, 0, Math.cos(a) * .30]], .025, OAK, .5, 5); } k.rope([[0, .25, 0], [0, .82, 0]], .03, OAK, .5, 6); k.turned(0, .78, 0, [[0, 0], [.20, .01], [.21, .05], [.165, .26]], 12, set[1], .9);
  const prof = v => .165 + .055 * Math.sin(v * 2.6 - .2) - .085 * Math.max(0, v - .86) / .14, at = (u, v) => { const a = u * TAU, r = prof(v) * (1 + .18 * Math.cos(a * 2) * -.6); return [Math.sin(a) * r * 1.12, .84 + .62 * v, Math.cos(a) * r * .85]; }; far ? k.knit(9, 7, at, pattern(3, set, 9, 7), .016) : k.knit(18, 15, at, pattern(3, set, 18, 15), .016); for (const s of [-1, 1]) { const arm = [[s * .20, 1.38, 0], [s * .31, 1.18, .02], [s * .28, .96, .10]]; k.rope(arm, u => .075 - .015 * u, (u, i) => i === 1 ? set[2] : set[0], .96, 7); k.turned(s * .28, .90, .11, [[.055, 0], [.07, .03], [.055, .08]], 8, set[1]); } k.turned(0, 1.44, 0, [[.095, 0], [.10, .07], [.06, .09]], 10, set[1]); k.turned(0, 1.50, 0, [[.05, 0], [.05, .08], [.09, .13], [.105, .22], [.07, .32], [0, .35]], 10, [.80, .68, .52], .8); if (far) { k.blob(0, 1.78, 0, .125, .14, .125, SETS[1][0], .96, 8, 5); return; } k.add(beanie(...SETS[1]), new M().makeScale(.36, .36, .36).setPosition(0, 1.90, 0)); pom(k, 0, 1.91, 0, .06, INK.cream, 14); }
const made = f => () => { const k = new Kit(); f(k); return k.geometry(); };
export const WOOL = { // the balls are one metre from the middle to the outside, before they are made smaller
  ...Object.fromEntries(COLOURS.map((c, i) => ['ball' + i, { round: true, shape: [0, 0, 1, 1.9], gives: .985, sound: 'wool', most: 26, make: made(k => ball(k, 0, 0, 0, 1, c, { lay: 30, steps: 16, seed: i + 11 })), far: made(k => ball(k, 0, 0, 0, 1, c, { lay: 14, steps: 8, n: 7, seed: i + 11 })), thread: made(k => k.rope([[0, 0, 0], [0, .35, 0], [0, .7, 0], [0, 1, 0]], .035, c, .96, 4)) }])),
  basket: { most: 30, shape: [0, 0, .5, .7], gives: .97, sound: 'wood', make: made(k => basket(k)), far: made(k => basket(k, true)), spills: [['ball0', 'ball1', 'ball2', 'ball3', 'ball4'], 7, .17] },
  crate: { shape: [.48, .31, .02, .6], gives: .96, sound: 'wood', make: made(k => crate(k)), far: made(k => crate(k, true)), spills: [['ball3', 'ball0', 'ball4'], 4, .13] },
  dummy: { most: 30, shape: [0, 0, .3, 1.8], gives: .97, sound: 'wood', make: made(k => dummy(k)), far: made(k => dummy(k, true)) },
};
// where all that stands in a street: against the houses on both sides, never where the run goes
export function wares(n, seed, centre, height) {
  const l = [], r = rng(n.n * 977 + seed * 131 + 5), put = (kind, a, t, s = 1, ry = r() * TAU) => { const x = centre(t) + a; l.push({ kind, x, y: height(x, t) - .03, t, s, ry }); };
  for (const s of [-1, 1]) for (let t = n.from + 9 + 4 * r(); t < n.to - 7; t += 6 + 5 * r()) { const q = r(), c = () => 'ball' + Math.floor(r() * 5);
    if (q < .30) { put(c(), s * (7.4 + .5 * r()), t, .85 + .55 * r()); put(c(), s * (8.9 + .2 * r()), t + 1.3, .38 + .14 * r()); }
    else if (q < .58) { put('basket', s * (8.5 + .4 * r()), t, 1.15, r() * 3); put(c(), s * (7.7 + .3 * r()), t + .8, .24 + .1 * r()); put(c(), s * (8.9 + .2 * r()), t - .9, .28 + .1 * r()); put(c(), s * (8.0 + .3 * r()), t - .6, .18 + .05 * r()); }
    else if (q < .80) { put('crate', s * 8.9, t, 1.1, Math.PI / 2 + .3 * (r() - .5)); put(r() < .5 ? 'basket' : 'dummy', s * (8.8 + .2 * r()), t + 1.4, 1.05, -s * Math.PI / 2 + .5 * (r() - .5)); put(c(), s * (8.1 + .3 * r()), t - .9, .26 + .1 * r()); }
    else { put('dummy', s * 8.9, t, 1.05, -s * Math.PI / 2 + .6 * (r() - .5)); put('dummy', s * 8.8, t + 1.1, 1, -s * Math.PI / 2 + .6 * (r() - .5)); put(c(), s * (7.9 + .3 * r()), t - .8, .42 + .2 * r()); } }
  return l;
}
// threads that have got away, lying on the snow in loops. Comes a bit at a time, as there is a good deal of hill to ask about
export function* threads(n, seed, centre, base, height) {
  const k = new Kit(), r = rng(n.n * 311 + seed * 17 + 3), x0 = centre(n.from), y0 = base(n.from); for (let i = 0; i < 40; i++) { const s = i & 1 ? 1 : -1, t0 = n.from + 3 + (i + r()) * 6, L = r.range(3, 9), a0 = s * r.range(8.2, 9.4), a1 = s * r.range(3.5, 8.5), R = r.range(.35, .95), turns = r.range(2.5, 5.5), h = r() * 9, pts = [], c = r.pick(COLOURS); for (let j = 0; j <= 60; j++) { const u = j / 60, e = Math.min(1, 5 * u, 5 * (1 - u)), g = h + u * turns * TAU, a = a0 + (a1 - a0) * u * u + R * e * Math.sin(g), t = t0 + L * u + R * e * Math.cos(g) + .4 * Math.sin(u * 9 + h), x = centre(t) + a; if (t < n.from || t > n.to || Math.abs(a) > 9.6) continue; pts.push([x - x0, height(x, t) + .045 - y0, -(t - n.from)]); } if (pts.length > 3) k.rope(pts, .042, c, .96, 4); yield; }
  return k.geometry();
}
// And two scarves somebody never stopped knitting, lying down the middle of the street for you to ride along, with the snow blown over them in places
export function* runners(n, seed, centre, base, height) {
  const k = new Kit(), r = rng(n.n * 53 + seed * 29 + 11), x0 = centre(n.from), y0 = base(n.from), W = 2.9, S = .3; for (const [i, a, b] of [[0, 20, 92], [1, 138, 222]]) { const set = RUGS[(i * 2 + Math.floor(r() * 2)) % 4], h = r() * 9, nu = 10, nv = Math.round((b - a) / S), mid = t => 1.5 * Math.sin((t - a) / 21 + h) + (i ? .8 : -.8), side = new Float32Array((nv + 1) * 5), at = (u, v) => { const t = b - (b - a) * v, j = Math.min(nv - 1e-3, v * nv), J = Math.floor(j), q = Math.min(3.999, u * 4), Q = Math.floor(q), f = j - J, e = q - Q, g = (x, y) => side[x * 5 + y], y = (g(J, Q) * (1 - e) + g(J, Q + 1) * e) * (1 - f) + (g(J + 1, Q) * (1 - e) + g(J + 1, Q + 1) * e) * f; return [centre(n.from + t) + mid(t) + (u - .5) * W - x0, y, -t]; };
    for (let j = 0; j <= nv; j++) { const t = b - (b - a) * j / nv; for (let q = 0; q < 5; q++) { const x = centre(n.from + t) + mid(t) + (q / 4 - .5) * W; side[j * 5 + q] = height(x, n.from + t) + .055 - y0; } if (j % 12 === 0) yield; }
    const p = pattern(i ? 3 : 0, set, nu, nv), P = 24; for (let j = 0; j < nv; j += P) { const m = Math.min(P, nv - j); k.knit(nu, m, (u, v) => at(1 - u, (j + v * m) / nv), (x, y) => p(x, y + j), .012); yield; } for (const v of [0, 1]) for (let q = 0; q < 12; q++) { const u = (q + .5) / 12, e = at(u, v), d = v ? 1 : -1; k.rope([e, [e[0] + .03, e[1] + .02, e[2] + d * .3], [e[0] - .05, e[1], e[2] + d * .62]], .045, set[q & 1 ? 1 : 2], .96, 4); } }
  return k.geometry();
}
// where the lanterns are, for the light round them
export function lanterns(kind) { const l = [], r = rng(3100 + kind * 17); for (const o of plan(kind)) { const q = kind * 5 + o.i * 3 + (o.s > 0 ? 1 : 0), L = o.x + .1, R = o.x + o.w - .1, a = o.shop ? o.s > 0 ? R - .35 : L + .45 : R - .5; l.push([o.s * (FRONT + o.back - .62), 2.45, o.s * a - LEN / 2, q]); } return l; }
