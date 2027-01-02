// What was there before the train was: its track, the mouths of its tunnels, and the lanterns and signs about them. Somebody spent a very long
// time on it all. The train is in metro.js. In here -z is down the hill
import * as THREE from './three.module.min.js';
import { merge, paint, rng } from './util.js';
import { box, pipe } from './train.js';
import { WIDE, SPRING } from './path.js';

const PI = Math.PI, Q = PI / 2, GOLD = [.90, .62, .20], RED = [.52, .055, .045], TEAL = [.035, .20, .20], CREAM = [.86, .78, .60], OAK = [.42, .25, .14], IRON = [.12, .13, .15], BLACK = [.028, .028, .034], COPPER = [.72, .33, .18], LIT = [1, .72, .36], PAPER = [1, .34, .16];
const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
const put = (l, g, c, k, m) => { l.push(paint(g.index ? g : indexed(g), c, k, m)); }, indexed = g => { g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return g; };
export const beam = (l, a, b, w, h, c, k = .8) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); put(l, new THREE.BoxGeometry(w, h, d.length()), c, k, new THREE.Matrix4().lookAt(A, B, new THREE.Vector3(0, 1, .001)).setPosition(A.add(B).multiplyScalar(.5))); };
const ball = (l, r, x, y, z, c, k = .3, s = [1, 1, 1], n = 8) => put(l, new THREE.SphereGeometry(r, n, Math.max(4, n - 2)), c, k, at(x, y, z, 0, 0, 0, s));
// flat work across the end of something, facing along it: a disc, and a piece of a ring
const face = (l, x, y, z, r, c, k = .3, n = 14, th = .03) => put(l, new THREE.CylinderGeometry(r, r, th, n), c, k, at(x, y, z, Q)), arch = (l, x, y, z, r, t, a0, a1, c = GOLD, k = .28, n = 10) => put(l, new THREE.TorusGeometry(r, t, 4, n, a1 - a0), c, k, new THREE.Matrix4().makeRotationZ(a0).setPosition(x, y, z));
const lantern = (l, x, y, z, s = 1, fine = true, c = PAPER) => { ball(l, .17 * s, x, y, z, c, 3.0, [1, 1.25, 1], fine ? 9 : 6); l.push(pipe(.075 * s, .075 * s, .05, x, y + .21 * s, z, GOLD, .3, 8), pipe(.075 * s, .075 * s, .05, x, y - .21 * s, z, GOLD, .3, 8)); if (fine) l.push(pipe(.008, .008, .22, x, y + .33 * s, z, BLACK, .6, 4), pipe(.012 * s, .035 * s, .16 * s, x, y - .31 * s, z, RED, .8, 5)); };

export function track() { // four metres of it, with a light under every other sleeper
  const l = []; for (const s of [-1, 1]) l.push(box(.07, .13, 4.04, s * .72, -.065, 0, [.55, .56, .60], .3), box(.05, .10, 4.04, s * 1.02, -.22, 0, IRON)); for (let i = 0; i < 5; i++) l.push(box(2.3, .10, .22, 0, -.18, -1.6 + i * .8, [.26, .18, .12].map(v => v * (.8 + (i * 7 % 5) * .1)), .9)); for (const s of [-1, 1]) l.push(box(.16, .06, .12, s * 1.0, -.27, 0, LIT, 3.2)); return merge(l);
}
// the mouth of a tunnel, facing back up the hill, with 0 at the floor of it: dressed stone round an arch as wide as the way through, and lit so that you
// can see from a long way off that it is open. bar: with a stone across it under the glass, where no train comes
// A true annular wedge. The keystone and its neighbours share radial
// joints, so the inner edge never dips below the clearance of the bore.
function archBlock(l, a, b, inner, outer, back, front, colour, gloss=.82) {
  const point = (t,r,z) => [Math.cos(t)*r, SPRING+Math.sin(t)*r, z];
  const ring = z => [point(a,inner,z),point(a,outer,z),point(b,outer,z),point(b,inner,z)];
  const v = [...ring(front),...ring(back)], p = [];
  for (const [i,j,k,m] of [[0,1,2,3],[7,6,5,4],[4,5,1,0],[5,6,2,1],[6,7,3,2],[7,4,0,3]]) {
    p.push(...v[i],...v[j],...v[k],...v[i],...v[k],...v[m]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.computeVertexNormals();
  l.push(paint(g,colour,gloss));
}

export function portal(bar) {
  const l = [], r = rng(61), W = WIDE, Y = SPRING, stone = () => { const k = r.range(.78, 1.12); return [.40 * k, .37 * k, .35 * k]; }, pale = [.62, .58, .52];
  for (let row = -2; row < 21; row++) { const y = .3 + row * .6; for (let i = -10; i <= 10; i++) { const x = (i + (row & 1 ? .5 : 0)) * .95, a = Math.abs(x), tall = a < 6.4 ? 12.4 : a < 8 ? 10 : 7.2; if (y > tall || a > 9.1 || (y < Y ? a - .47 < W + .3 : Math.hypot(Math.max(0, a - .4), y - Y) < W + .5)) continue; l.push(box(.91, .56, .9 + r.range(-.05, .05), x, y, 0, stone(), .9)); } }
  // Recessed mortar under the individual blocks. No daylight between them.
  const count = 25;
  for (let i=0; i<count; i++) {
    const a = i*PI/count, b = (i+1)*PI/count, key = i===12;
    archBlock(l,a,b,W+.06,W+1.18,-.64,.55,IRON);
    archBlock(l,a+.004,b-.004,W+.012,key ? W+1.25 : W+.97,.51,key ? 1.08 : .8,
      key ? CREAM : i%2 ? pale : stone());
    archBlock(l,a,b,W+1.01,W+1.14,.55,.85,TEAL,.42);
    archBlock(l,a,b,W+.14,W+.207,.8,.83,GOLD,.32);
  }
  for (const s of [-1,1]) {
    l.push(box(1.13,Y+1,1.22,s*(W+.59),(Y-1)/2,-.05,IRON));
    for (let i=-1; i<11; i++) {
      l.push(box(i%2 ? .85 : .92,.55,1.35,s*(W+.475),.28+i*.585,.12,i%2 ? pale : stone(),.85));
    }
    l.push(box(.067,Y,.09,s*(W+.17),Y/2,.81,GOLD,.3));
    l.push(box(1.42,.24,1.72,s*(W+.72),Y-.12,.11,TEAL,.5));
  }
  l.push(box(13.4, .36, 1.6, 0, 12.55, .1, pale, .85), box(13.0, .24, 1.4, 0, 12.25, .1, stone(), .85)); for (let i = -10; i <= 10; i++) l.push(box(.28, .32, .42, i * .62, 12.0, .62, pale, .85));
  for (const s of [-1, 1]) { l.push(box(1.0, 13.6, 1.5, s * 6.5, 6.3, .05, pale, .85), box(1.3, .32, 1.75, s * 6.5, 13.2, .05, stone(), .85), box(1.8, .28, 1.3, s * 7.6, 10.2, 0, pale, .85), box(1.4, .28, 1.3, s * 8.6, 7.4, 0, pale, .85)); ball(l, .46, s * 6.5, 13.75, .05, pale, .85, [1, 1, 1], 12);
    for (const [x, y, k] of [[5.5, 4.4, 2.1], [6.5, 9.4, 1.7]]) { beam(l, [s * x, y + .1, .5], [s * x, y + .7, 1.55], .07, .07, IRON); lantern(l, s * x, y, 1.55, k); } }
  for (let i = 1; i < 16; i++) { const a = i / 16 * PI; ball(l, .11, Math.cos(a) * (W + .42), Y + Math.sin(a) * (W + .42), .90, LIT, 3.4, [1, 1, 1], 6); } for (const s of [-1, 1]) for (let i = 0; i < 6; i++) ball(l, .11, s * (W + .46), .9 + i * 1.05, .90, LIT, 3.4, [1, 1, 1], 6); // a string of lamps, all the way round it
  l.push(box(3.3, .82, .12, 0, 11.72, .86, TEAL, .4), box(3.5, .08, .16, 0, 12.16, .86, GOLD, .28), box(3.5, .08, .16, 0, 11.28, .86, GOLD, .28)); for (let i = 0; i < 5; i++) { face(l, -1.26 + i * .63, 11.72, .94, .21, GOLD, .28, i & 1 ? 6 : 12, .04); face(l, -1.26 + i * .63, 11.72, .96, .12, i & 1 ? CREAM : RED, .4, 8, .04); }
  if (bar) { l.push(box(W * 2 + .3, .34, .5, 0, 6.2, -.1, pale, .85)); for (let i = -3; i <= 3; i++) if (i) lantern(l, i * 1.15, 5.62, .1, .9, true, i & 1 ? PAPER : LIT); }
  return merge(l);
}
// what you see of one from too far off to see in: the dark, and the lamps going away down it
// Only the crossing is seen almost side-on. Return the masonry into the
// snow bank and carry the stepped wings well past the thin front wall.
// Like depths(), these measurements are before the crossing's .55 scale.
export function crossingDepths() {
  const l = [depths()], slate = [.19,.23,.28], ash = [.43,.45,.46];
  for (let i=0;i<32;i++) {
    const a=i*PI/32,b=(i+1)*PI/32;
    archBlock(l,a,b,WIDE+.02,WIDE+1.5,-6.4,-.38,slate);
  }
  l.push(box(13,1.44,6,0,11.67,-3.33,slate),box(13.5,.36,6,0,12.54,-3.33,ash));
  for (const s of [-1,1]) {
    l.push(box(2.16,12.6,6,5.5*s,5.2,-3.34,slate));
    // Stepped retaining walls. The uphill face is what the rider sees first.
    for (let j=0;j<3;j++) {
      const x = s*(7.43+j*1.63), h = 10.2-j*2.65;
      l.push(box(1.65,h+2,7.1,x,h/2-1,-2.98,slate));
      for (let row=0; row<Math.floor(h/1.25); row++) {
        for (let k=0;k<3;k++) {
          l.push(box(1.76,1.18,2.31,x,.61+row*1.25,-.49-2.37*k,(row+k)%2 ? ash : [.34,.35,.38]));
        }
      }
      l.push(box(1.91,.36,7.5,x,h,-2.98,TEAL),box(1.96,.14,7.55,x,h+.22,-2.98,CREAM));
    }
    // A glazed signal drum with louvres, visible across the slope.
    const x = s*7.46;
    l.push(pipe(.54,.64,1.47,x,11.21,-1.47,LIT,2.15,12));
    for (const y of [10.54,10.87,11.2,11.53,11.86]) l.push(pipe(.73,.73,.09,x,y,-1.47,TEAL,.42,12));
    l.push(pipe(.1,.96,.87,x,12.33,-1.47,COPPER,.31,12));
    ball(l,.19,x,12.86,-1.47,GOLD);
  }
  return merge(l);
}

export function depths() {
  const l = []; for (let i = 0; i < 5; i++) { const k = 1 / (1 + i * .62), z = -1.3 + i * .03, c = [.115, .058, .026].map(v => v * (1 - i * .15)), y = 2.2 * (1 - k); l.push(box(WIDE * 2 * k, SPRING * k, .02, 0, y + SPRING * k / 2, z, c, 1)); put(l, new THREE.CylinderGeometry(WIDE * k, WIDE * k, .02, 22, 1, false, 0, PI), c, 1, at(0, y + SPRING * k, z, Q, 0, 0).multiply(new THREE.Matrix4().makeRotationY(Q))); for (const s of [-1, 1]) ball(l, .17 * k, s * WIDE * k * .9, y + 3.7 * k, z + .08, LIT, 3.6 - i * .4, [1, 1.25, .4], 6); } return merge(l);
}
export const lamps2 = () => { const l = []; for (const s of [-1, 1]) { beam(l, [s * (WIDE + .2), 4.25, 0], [s * 3.95, 4.25, 0], .06, .06, IRON); beam(l, [s * (WIDE + .2), 3.7, 0], [s * 4.05, 4.25, 0], .04, .04, IRON); lantern(l, s * 3.95, 3.78, 0, 1.35); } return merge(l); }; // on both walls
// beside the way over to a tunnel: a striped post with a lantern on it, and a board that says what is over there and which way
export const post_ = () => { const l = []; for (let i = 0; i < 5; i++) l.push(pipe(.055, .06, .5, 0, .05 + i * .5, 0, i & 1 ? CREAM : RED, .6, 8)); beam(l, [0, 2.22, 0], [.42, 2.40, 0], .05, .05, IRON); lantern(l, .42, 1.98, 0, 1.5); return merge(l); };
export function board() { // it points to the left
  const l = [], B = [.93, .92, .86], arch_ = (x, y, w, c, z, k) => { l.push(box(w * 2, w * 1.1, .03, x, y + w * .55, z, c, k)); put(l, new THREE.CylinderGeometry(w, w, .03, 20, 1, false, 0, PI), c, k, at(x, y + w * 1.1, z, Q, 0, 0).multiply(new THREE.Matrix4().makeRotationY(Q))); };
  for (const s of [-1, 1]) l.push(box(.16, 5.2, .16, s * 1.9, 1.6, -.06, OAK, .8)); l.push(box(5.0, 2.5, .10, 0, 3.55, 0, B, 1.25), box(4.8, 2.3, .03, 0, 3.55, .05, [.02, .16, .24], 1.1), box(5.6, .14, .5, 0, 4.95, 0, RED, .5)); // a white tunnel on blue, and an arrow
  arch_(1.15, 2.66, .92, B, .075, 1.7); arch_(1.15, 2.66, .62, [.02, .05, .08], .095, .9); for (const s of [-1, 1]) { beam(l, [1.15 + s * .30, 2.68, .12], [1.15 + s * .09, 3.32, .12], .06, .02, B, 1.7); } ball(l, .09, 1.15, 3.52, .115, LIT, 3.6, [1, 1, .3], 8);
  l.push(box(1.35, .30, .03, -.95, 3.55, .075, LIT, 2.4)); for (const s of [-1, 1]) put(l, new THREE.BoxGeometry(1.05, .30, .03), LIT, 2.4, at(-1.56, 3.55 + s * .30, .078, 0, 0, s * .82)); for (const s of [-1, 1]) lantern(l, s * 2.45, 4.35, .2, 1.4); return merge(l);
}
export const arrow = () => merge([-1, 1].map(s => paint(new THREE.BoxGeometry(.62, .05, 3.0), [.95, .30, .03], 1.02, at(s * .92, 0, .55, 0, s * .72, 0)))); // it points down the hill
