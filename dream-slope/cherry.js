// Cherry. White and red and not one bit subtle: a glossy white puffer with cherries on it, a bucket hat made of fluff, a black bob, and red tartan.
import { SEW, lerp } from './clothes.js';
import { lin, headOf, fringe } from './looks.js';
import { dressed, bucket, bob, furCollar, check, cherry as fruit, badge, word } from './pieces.js';

const WHITE = '#f3ecec', RED = '#e0203f', DEEP = '#8f0f2a', ROSE = '#ffc2cf', INK = '#3a0a18', JET = '#36262e', LEAF = '#3f9a52';
// cherries: the fruit, then the stalks and the leaf over it in green
const bunchOf = (c, h, x, y, r) => { badge(c, h, fruit, x, y, r, [[1, WHITE, .35]], r * .42); badge(c, h, fruit, x, y, r, [[1, LEAF, .5]], r * .06); for (const [X, Y] of [[-.55, .55], [.55, .75]]) for (const q of [c, h]) { q.beginPath(); q.arc(x + X * r, y + Y * r, r * .54, 0, 7); q.fillStyle = q === c ? RED : SEW.gray(.75); q.fill(); if (q === c) { q.beginPath(); q.ellipse(x + (X - .18) * r, y + (Y - .18) * r, r * .15, r * .09, -.7, 0, 7); q.fillStyle = 'rgba(255,255,255,.85)'; q.fill(); } } };
const jacket = { main: WHITE, light: RED, line: DEEP, zip: INK, teeth: '#f6e6e6', side: 'rgba(224,32,63,.80)', dark: '120,40,60', deep: '110,30,50', worn: '150,70,90', fade: '200,150,160', stripe: false,
  back(c, h, K, Y) { const y = Y(.196); badge(c, h, SEW.heart, K, y, 92, [[1.20, INK, .30], [1.08, RED, .45], [.86, ROSE, .50]], 8); bunchOf(c, h, K, y - 14, 42); word(c, h, 'SWEET', K, y + 42, { size: 34, ink: INK, fill: '#ffffff' }); } };

export const cherry = dressed({
  goes: { board: 'sweetheart', charm: 'cherries' }, rough: .36, fur: '#fbf4f2', hand: [RED, '#fbe6e6', '#ffffff', DEEP], boots: ['#fbf4f2', '#e7b8c0', ROSE, RED, INK], mask: [RED, '#ffffff'], icon: fruit, jacket,
  pants: { cloth: check('#c9152f', [[.5, .36, 'rgba(28,6,14,.50)'], [.0, .10, 'rgba(28,6,14,.55)'], [.5, .035, 'rgba(255,240,236,.85)'], [.14, .022, 'rgba(255,214,120,.75)'], [.86, .022, 'rgba(255,214,120,.75)']]), under: '#7d1022', stitch: '#ffe9e6', gore: '#fbf4f2', line: INK, light: '#fbf4f2', pocket: '#8f0f2a', rub: '255,190,190', icon: SEW.heart },
  head(P) { furCollar(P, lin('#fbf4f2')); headOf(P, { hair: JET, lens: '#8c0f4a', glare: '#ff8fbe', band: '#ffffff' }); bob(P, JET, RED); fringe(P, JET, RED, { long: false }); bucket(P, lin('#fbf4f2')); },
  more(cl) { cl.on('arm', (c, h, W, H) => { bunchOf(c, h, W * .50, H * .42, 32); bunchOf(c, h, W * .60, H * .66, 20); bunchOf(c, h, W * .38, H * .74, 17); });
    cl.on('coat', (c, h, W, H) => { for (const [x, y, r] of [[.135, .56, 17], [.36, .50, 15], [.17, .78, 14], [.345, .74, 17]]) bunchOf(c, h, W * x, H * y, r); }); },
});
