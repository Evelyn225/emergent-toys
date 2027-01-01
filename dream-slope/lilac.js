// Lilac. A teddy fleece you want to put your face in, a chunky hat with a pompom, two long bunches, and flares that went into the bucket with three colours of dye.
import { SEW, V, noise, TAU } from './clothes.js';
import { lin, headOf, combed, fringe, bunch, trim, big, HEAD } from './looks.js';
import { dressed, beanie, knitted, collar, teddy, butterfly, badge, word } from './pieces.js';

const PLUSH = '#b592ea', MILK = '#fbf1ff', GRAPE = '#7a4fcf', PINK = '#ff9ccd', SKY = '#9fd0ff', CHESTNUT = '#6f4133', INK = '#3f2478';
// tie-dye: rings out from where it was tied, each colour running into the next, with the cloth's creases left white
const dyed = (c, h, W, H) => {
  SEW.fill(c, '#d5b8fb', 0, 0, W, H); const D = ['160,100,235', '250,104,178', '96,166,248', '250,206,110', '160,100,235'];
  for (const [x, y, r, k] of [[.06, .30, 210, 0], [.56, .16, 190, 2], [.40, .62, 220, 1], [.88, .78, 210, 3], [.80, .44, 170, 0]]) for (const s of [-1, 0, 1]) { const X = (x + s) * W, Y = y * H, g = c.createRadialGradient(X, Y, 0, X, Y, r); for (let i = 0; i <= 8; i++) { const col = D[(Math.floor(i / 2) + k) % 5]; g.addColorStop(i / 8, `rgba(${col},${i === 8 ? 0 : i & 1 ? .34 : .78})`); } SEW.fill(c, g, X - r, Y - r, 2 * r, 2 * r);
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + noise(i, k) * .3, l = r * (.55 + .4 * Math.abs(noise(i * 1.7, k))); for (const [q, w, col] of [[c, 5, 'rgba(255,255,255,.30)'], [h, 6, SEW.gray(-.10)]]) { q.strokeStyle = col; q.lineWidth = w; q.lineCap = 'round'; q.beginPath(); q.moveTo(X + Math.cos(a) * 16, Y + Math.sin(a) * 16); q.quadraticCurveTo(X + Math.cos(a + .2) * l * .6, Y + Math.sin(a + .2) * l * .6, X + Math.cos(a) * l, Y + Math.sin(a) * l); q.stroke(); } } }
  for (let i = 0; i < 1800; i++) { c.fillStyle = i & 1 ? 'rgba(255,255,255,.07)' : 'rgba(90,40,150,.06)'; c.fillRect((i * 131.7) % W, (i * 77.1 + (i % 7) * 31) % H, 2, 6); }
};
const jacket = { cloth: teddy(PLUSH, '74,34,140', '250,238,255'), main: PLUSH, quilt: false, light: MILK, line: GRAPE, zip: INK, teeth: '#ffe9a8', side: 'rgba(122,79,207,.42)', dark: '70,30,130', deep: '60,24,120', worn: '80,40,150', fade: '150,110,210', stripe: false,
  back(c, h, K, Y) { const y = Y(.196); badge(c, h, (q, x, Y_, r) => butterfly(q, x, Y_, r, -.10), K, y, 84, [[1.14, INK, .40], [1.02, MILK, .60], [.86, PINK, .55], [.54, SKY, .60]], 11); word(c, h, 'FLY', K, y + 8, { size: 46, ink: INK, fill: MILK }); } };

export const lilac = dressed({
  goes: { board: 'butterfly', charm: 'butterfly' }, full: .25, rough: .95, tail: { at: [-.062, .208, .134], two: true, low: true }, fur: MILK, hand: [GRAPE, '#d9c2fb', MILK, '#5f37b0'], boots: [MILK, '#cdb4ef', '#d9c2fb', GRAPE, INK], mask: ['#c9a8f4', MILK], icon: butterfly, jacket,
  pants: { cloth: dyed, under: '#a98bd6', stitch: MILK, gore: '#fbf1ff', line: GRAPE, light: MILK, pocket: '#c9a8f4', rub: '255,250,255' },
  head(P) { collar(P, { rough: .95, tall: 1.7 }); headOf(P, { hair: CHESTNUT, lens: '#2f8fd8', glare: '#ffc2f0', band: GRAPE }); combed(P, CHESTNUT, '#c79bff', { tie: [-.050, .190, .106] }); fringe(P, CHESTNUT, '#c79bff'); bunch(P, CHESTNUT, '#c79bff', { long: .50, wide: .050 }); beanie(P, { pom: lin(MILK) });
    for (const s of [-1, 1]) trim(P, t => big(V(-.052 + Math.cos(t * TAU) * .020, .192 + Math.sin(t * TAU) * .020, s * .112)), .009, () => [HEAD, HEAD, 0], lin(PINK), { n: 16, m: 7, long: .013, up: V(0, 0, 1) }); },
  more(cl) { knitted(cl, { main: '#c4a3f3', two: MILK, icon: butterfly, print: MILK });
    cl.on('arm', (c, h, W, H) => { for (const [x, y, r, a, col] of [[.50, .42, 30, .2, PINK], [.60, .62, 19, -.5, SKY], [.42, .72, 15, .5, '#ffe38a']]) { badge(c, h, (q, X, Y, R) => butterfly(q, X, Y, R, a), W * x, H * y, r, [[1.1, MILK, .4], [.80, col, .6]], 6); } }); },
});
