// Midnight. Black satin and hot pink, out long after the lifts have stopped: flames up the flares, fluffy ear muffs, and a ponytail down to there.
import { SEW, noise, TAU } from './clothes.js';
import { lin, headOf, combed, fringe, bunch, trim, HEAD, big } from './looks.js';
import { V } from './clothes.js';
import { dressed, muffs, furCollar, star, badge, word } from './pieces.js';

const BLACK = '#2a2236', PINK = '#ff4fa3', CANDY = '#ffb0d8', PALE = '#ffe6f3', INK = '#150e20', RAVEN = '#241a26';
// flames, licking up from the hem: the same tongues three times, each time shorter and paler
const fire = (c, h, W, H) => {
  SEW.fill(c, '#2c2438', 0, 0, W, H); for (let i = 0; i < 2400; i++) { c.fillStyle = i & 1 ? 'rgba(190,150,230,.05)' : 'rgba(0,0,0,.10)'; c.fillRect((i * 131.7) % W, (i * 77.1 + (i % 7) * 31) % H, 2, 6); } h.lineWidth = 2; for (let i = -H; i < W; i += 6) { h.strokeStyle = SEW.gray(-.20); h.beginPath(); h.moveTo(i, 0); h.lineTo(i + H, H); h.stroke(); }
  const N = 7, w = W / N; for (const [tall, fat, col, up] of [[1, 1, PINK, .22], [.72, .74, CANDY, .30], [.46, .48, PALE, .36]]) for (const q of [c, h]) { q.fillStyle = q === c ? col : SEW.gray(up);
    for (let i = -1; i <= N; i++) { const j = (i + N) % N, l = H * (.44 + .09 * noise(j * 2.3, 4) + (j & 1 ? .08 : -.05)) * tall, x = (i + .5) * w, b = w * .56 * fat, tip = x + w * (.30 * (j % 3 - 1) + .12), y = H + 4; q.beginPath(); q.moveTo(x - b, y); q.bezierCurveTo(x - b * 1.5, y - l * .42, x + b * .5, y - l * .50, tip - w * .10, y - l); q.bezierCurveTo(tip + w * .26, y - l * .62, x + b * .15, y - l * .42, x + b * 1.0, y - l * .30); q.bezierCurveTo(x + b * 1.25, y - l * .20, x + b, y - l * .05, x + b, y); q.closePath(); q.fill(); } }
};
const wings = (q, x, y, r) => { q.save(); q.translate(x, y); q.scale(r, r); q.beginPath(); for (const s of [-1, 1]) { q.moveTo(s * .30, .05); q.quadraticCurveTo(s * .70, -.85, s * 1.75, -.80); q.quadraticCurveTo(s * 1.45, -.45, s * 1.55, -.18); q.quadraticCurveTo(s * 1.20, -.22, s * 1.12, .12); q.quadraticCurveTo(s * .80, .02, s * .66, .36); q.quadraticCurveTo(s * .45, .20, s * .30, .40); q.closePath(); } q.restore(); };
const jacket = { main: BLACK, light: PINK, line: CANDY, zip: INK, teeth: '#dfe4ee', side: 'rgba(255,79,163,.30)', dark: '10,4,20', deep: '8,2,16', worn: '20,8,40', fade: '60,40,80',
  back(c, h, K, Y) { const y = Y(.196); badge(c, h, wings, K, y - 8, 82, [[1.0, CANDY, .45]], 11); badge(c, h, wings, K, y - 8, 82, [[1.0, '#6a3a9c', .5]], 1); badge(c, h, SEW.heart, K, y, 76, [[1.16, PALE, .40], [1, PINK, .60]], 8); word(c, h, 'NITE', K, y - 2, { size: 44, ink: INK, fill: '#ffffff' }); } };

export const midnight = dressed({
  goes: { board: 'chrome', charm: 'heart' }, rough: .40, tail: { at: [-.128, .318, 0], two: false }, fur: '#ff86c2', hand: [PINK, BLACK, CANDY, '#b02a70'], boots: [BLACK, '#4a3d5e', PINK, CANDY, PINK], mask: [BLACK, PINK], icon: star, jacket,
  pants: { cloth: fire, under: '#1d1628', stitch: PINK, gore: PINK, line: PINK, light: PALE, pocket: '#3c3150', rub: '150,120,180', icon: SEW.heart },
  head(P) { furCollar(P, lin('#ff86c2')); const tie = [-.104, .286, .006]; headOf(P, { hair: RAVEN, lens: '#c01f8f', glare: '#8f7bff', band: PINK, frame: '#2a2236' }); combed(P, RAVEN, PINK, { tie }); fringe(P, RAVEN, PINK); bunch(P, RAVEN, PINK, { long: .68, wide: .066, two: false });
    trim(P, t => big(V(-.110 + Math.cos(t * TAU) * .012, .292 + Math.cos(t * TAU) * .020, Math.sin(t * TAU) * .026)), .011, () => [HEAD, HEAD, 0], lin(PINK), { n: 18, m: 7, long: .016, up: V(-1, .5, 0) }); muffs(P, lin('#ff86c2'), lin('#3a2f4e')); },
});
