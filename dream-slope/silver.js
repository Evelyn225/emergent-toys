// Silver. A bright metal puffer with the hood up, ice fur round the face, and washed-out denim: everything else is pale blue, and stars.
import { SEW, noise, TAU } from './clothes.js';
import { lin, headOf, fringe } from './looks.js';
import { dressed, hoodUp, hoodCloth, collar, star, badge, word } from './pieces.js';

const CHROME = '#c6cad6', ICE = '#bfe0fb', BLUE = '#4c8fe0', NAVY = '#27457c', SNOW = '#f5faff', DENIM = '#7199d2', UMBER = '#4a342c', METAL = -.42;
// denim, washed until it is nearly white where it is rubbed: a diagonal weave, threads that run thick and thin, and whiskers fanned out from the hips
const denim = (c, h, W, H) => {
  SEW.fill(c, DENIM, 0, 0, W, H); for (let i = 0; i < W; i += 2) { const v = noise(i * .61, 3); c.fillStyle = v > 0 ? `rgba(255,255,255,${(v * .20).toFixed(3)})` : `rgba(20,44,96,${(-v * .22).toFixed(3)})`; c.fillRect(i, 0, 2, H); }
  c.lineWidth = 1.6; h.lineWidth = 2; for (let i = -H; i < W; i += 6) { c.strokeStyle = 'rgba(24,48,104,.16)'; c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke(); h.strokeStyle = SEW.gray(-.22); h.beginPath(); h.moveTo(i, 0); h.lineTo(i + H, H); h.stroke(); }
  for (const x of [.25, .5, .75]) { const g = c.createLinearGradient(W * x - 46, 0, W * x + 46, 0); g.addColorStop(0, 'rgba(24,52,116,0)'); g.addColorStop(.5, 'rgba(24,52,116,.30)'); g.addColorStop(1, 'rgba(24,52,116,0)'); SEW.fill(c, g, W * x - 46, 0, 92, H); }
  for (const x of [0, W]) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(232,243,255,.36)'); g.addColorStop(.55, 'rgba(232,243,255,.20)'); g.addColorStop(1, 'rgba(232,243,255,0)'); c.save(); c.translate(x, H * .36); c.scale(W * .20, H * .34); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = s > 0 ? 0 : W, y = H * (.085 + i * .024); for (const [w, a] of [[9, .10], [4, .22]]) { c.strokeStyle = `rgba(248,252,255,${a})`; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + s * W * .03, y); c.quadraticCurveTo(x + s * W * .11, y + 6 + i * 2, x + s * W * .20, y - 12 + i * 7); c.stroke(); } }
};
const jacket = { main: CHROME, light: ICE, line: BLUE, zip: NAVY, teeth: '#eef3fb', side: 'rgba(96,160,235,.55)', dark: '40,60,110', deep: '30,50,100', worn: '60,90,150', fade: '120,150,200', stripe: false,
  back(c, h, K, Y) { // a star in an orbit, and the other half of the name
    const y = Y(.196), r = 98; badge(c, h, (q, X, Y_, R) => SEW.star(q, X, Y_, R, .52, 0), K, y, r, [[1.20, NAVY, .35], [1.06, SNOW, .55], [.80, '#5f9dea', .5]], 12);
    for (const q of [c, h]) { q.save(); q.translate(K, y + 4); q.rotate(-.28); q.scale(1, .30); q.beginPath(); q.arc(0, 0, r * 1.28, 0, TAU); q.restore(); for (const [w, col, up] of [[13, NAVY, .5], [7, SNOW, .8]]) { q.lineWidth = w; q.strokeStyle = q === c ? col : SEW.gray(up); q.stroke(); } } word(c, h, 'SLOPE', K, y + 4, { ink: NAVY, fill: SNOW }); } };

export const silver = dressed({
  goes: { board: 'starlight', charm: 'star' }, rough: METAL, fur: '#e9f4fd', hand: [BLUE, ICE, SNOW, '#2f66b4'], boots: [SNOW, '#b3cdea', ICE, BLUE, NAVY], mask: ['#5d9fe6', SNOW], icon: star, jacket,
  pants: { cloth: denim, under: '#54769f', stitch: SNOW, gore: '#dcecfb', line: BLUE, light: SNOW, pocket: '#7fa6d6', rub: '246,251,255' },
  head(P) { hoodUp(P, { rough: METAL, fur: lin('#e9f4fd'), inside: [.045, .070, .13] }); collar(P, { rough: METAL }); headOf(P, { hair: UMBER, lens: '#6a4be8', glare: '#ffb0ea', band: BLUE }); fringe(P, UMBER, '#8fc8ff', { long: false }); },
  more(cl) { hoodCloth(cl, { ...jacket, band: '#8fc4f6' });
    cl.on('arm', (c, h, W, H) => { for (const [x, y, r, col] of [[.50, .40, 40, BLUE], [.58, .60, 24, SNOW], [.44, .70, 16, BLUE]]) for (const q of [c, h]) { SEW.star(q, W * x, H * y, r, .52, x * 3); q.lineJoin = 'round'; q.lineWidth = r * .3; q.strokeStyle = q === c ? (col === SNOW ? BLUE : SNOW) : SEW.gray(.3); q.stroke(); q.fillStyle = q === c ? col : SEW.gray(.7); q.fill(); } }); },
});
