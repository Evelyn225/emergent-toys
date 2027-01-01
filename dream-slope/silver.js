// Silver. A mirror-bright puffer with the hood up, ice fur round the face, and washed-out denim: everything else is pale blue, and stars.
import { Cloth, SEW, V, noise, lerp, smooth, clamp, TAU, PI } from './clothes.js';
import { coat } from './coat.js';
import { pants } from './legs.js';
import { sd, mesh } from './util.js';
import { PELVIS, CHEST, HEAD, HAND, FLARE, lin, trim, glove, headOf, fringe, basics, gloves, puffer, flares, aged } from './looks.js';

const CHROME = '#c6cad6', ICE = '#bfe0fb', BLUE = '#4c8fe0', NAVY = '#27457c', SNOW = '#f5faff', DENIM = '#7199d2', UMBER = '#4a342c';
const on = b => () => [b, b, 0], star = (q, x, y, r) => SEW.star(q, x, y, r * 1.25, .5, .1), METAL = -.30;
// the hood, filled out round the head the way padding is: a dome, a point that has slumped at the back, and a neck that goes down into the collar. The front of it is cut open
const dome = ([x, y, z]) => { const p = [x, y, z]; let d = sd.mix(sd.ell(p, [-.014, .214, 0], [.158, .166, .146]), sd.cap(p, [-.020, -.03, 0], [-.016, .13, 0], .098, .106), .05); d = sd.mix(d, sd.cap(p, [-.060, .280, 0], [-.128, .236, 0], .080, .062), .07); return d; };
const gap = p => sd.ell(p, [.172, .176, 0], [.150, .152, .124]);
// its padding goes over the head in rolls, from behind the fur to the back, and into one point there. back(p): how far behind the fur this bit is
const SEAMS = [-.05, .035, .088, .138, .186, .340], back = (x, y) => .070 - x + .10 * (y - .19);
const hood = p => { const [x, y, z] = p, d = dome(p); if (d > .03) return Math.max(d, -gap(p), -.055 - y); const a = back(x, y); let i = 0; while (i < SEAMS.length - 2 && a > SEAMS[i + 1]) i++; const t = (a - SEAMS[i]) / (SEAMS[i + 1] - SEAMS[i]), q = Math.atan2(z, y - .19), n = noise(Math.cos(q) * 1.4 + i * 3, Math.sin(q) * 1.4 + i) * smooth(.02, .09, Math.hypot(z, y - .19)), puff = t > 0 && t < 1 ? Math.sin(t * PI) ** .75 : 0; return Math.max(d - puff * .0125 * (.8 + .5 * n) * smooth(.01, .08, y) - .0035 * n, -gap(p), -.055 - y); };

export const silver = {
  frame: { tall: .10, neck: .022 }, zip: [.140, .345, 0], hang: [-.118, -.052, -.030], goes: { board: 'starlight', charm: 'star' },
  shine: .30, cuff: { fur: lin('#e9f4fd') }, mitt: { glove: lin(BLUE), cuff: lin('#eef6fd'), strap: lin(ICE), tab: lin(SNOW), palm: lin('#2f66b4') }, charms: [.66, 1.0],
  kit: { boot0: [lin(SNOW), .62], boot1: [lin('#b3cdea'), .7], boot2: [lin(ICE), .9], boot3: [lin(BLUE), .5], boot4: [lin(BLUE), .5], boot5: [[.82, .84, .9], -.15], boot6: [lin('#e3edf7'), .5], boot7: [lin(ICE), .5], strap: [lin(NAVY), .7] },
  sew(P) {
    const white = lin('#e9f4fd'), blue = lin(BLUE), ice = lin(ICE);
    coat(P, { rough: y => y < -.058 ? .9 : METAL }); this.trousers(P);
    { const g = mesh(hood, [-.260, -.07, -.175], [.11, .41, .175], .0074, () => [0, 0, 0, 0], true); P.shape(g, HEAD, v => { return gap([v.x, v.y, v.z]) < .004 ? [[.045, .070, .13, .95]] : [[1, 1, 1, METAL], 'collar', .5 + Math.atan2(v.z, v.y - .19) / TAU, clamp((back(v.x, v.y) + .05) / .35)]; }); }
    trim(P, t => { const q = t * TAU, c = Math.cos(q), d = Math.sin(q); return V(.070 + .012 * d - .018 * Math.abs(c) ** 2, .180 + .150 * d, .124 * c); }, t => .025 + .005 * Math.sin(t * TAU), on(HEAD), white, { n: 56, m: 12, long: .030, up: V(1, 0, .01) });
    // the collar it stands in
    P.tube({ path: t => { const q = t * TAU, c = Math.cos(q); return V(-.014 + (c > 0 ? .100 : .112) * c, .436 + .010 * -c, .120 * Math.sin(q)); }, flat: 1.5, r: (t, a) => .032 * (1 + .10 * noise(Math.cos(t * TAU) * 2 + 3, Math.sin(t * TAU) * 2)), m: 20, n: 56, on: 'collar', part: [.02, .80, .98, .98], rough: METAL, bone: on(CHEST), up: V(0, 1, .01) });
    P.loft({ on: 'collar', part: [.02, .80, .98, .98], n: 6, m: 48, rough: METAL, bone: on(CHEST), at: (t, a) => { const q = -a * TAU, c = Math.cos(q), k = lerp(1, .45, t); return V(-.014 + (c > 0 ? .100 : .112) * c * k, .452 + .014 * Math.sin(t * PI), .120 * Math.sin(q) * k); } }); // and the inside of that, drawn in round the neck
    for (const s of [-1, 1]) { trim(P, t => { const q = t * TAU; return V(Math.cos(q) * .050, .036, Math.sin(q) * .052); }, .013, on(HAND + (s > 0 ? 1 : 0)), white, { n: 20, m: 8, long: .016, up: V(0, 1, .01) }); glove(P, s, { fingers: blue, back: ice, cuff: white, strap: blue }); }
    headOf(P, { hair: UMBER, lens: '#6a4be8', glare: '#ffb0ea', band: BLUE }); fringe(P, UMBER, '#8fc8ff', { long: false });
  },
  lower(P) { this.trousers(P, { n: 140, m: 84 }); coat(P, { arms: false, step: .0078 }); },
  trousers(P, o) {
    P.loft({ on: 'plain', n: 12, m: 20, rough: .95, tint: lin(DENIM).map(v => v * .7), bone: on(PELVIS), at: (t, a) => { const q = a * TAU, k = Math.sin(t * PI); return V(-.004 + Math.cos(q) * k * .086, -.104 + Math.cos(t * PI) * .050, Math.sin(q) * k * .062); } });
    return pants(P, { ...FLARE, n: 90, m: 56, rough: .95, lining: lin('#1b2740'), ...o });
  },
  paint() {
    const cl = basics(new Cloth(), { warm: '#5d9fe6', print: SNOW, icon: star }); gloves(cl, { fingers: BLUE, back: ICE, stitch: SNOW, icon: star });
    puffer(cl, { main: CHROME, light: ICE, line: BLUE, zip: NAVY, teeth: '#eef3fb', side: 'rgba(96,160,235,.55)', dark: '40,60,110', deep: '30,50,100', worn: '60,90,150', fade: '120,150,200', stripe: false,
      back(c, h, K, Y) { // a star in an orbit, and the other half of the name
        const y = Y(.196), r = 98; for (const [q, k] of [[c, 0], [h, 1]]) { for (const [s, col, up] of [[1.20, NAVY, .35], [1.06, SNOW, .55], [.80, '#5f9dea', .5]]) { SEW.star(q, K, y, r * s, .52, 0); q.lineJoin = 'round'; q.fillStyle = q.strokeStyle = k ? SEW.gray(up) : col; q.lineWidth = 12; q.stroke(); q.fill(); }
          q.save(); q.translate(K, y + 4); q.rotate(-.28); q.scale(1, .30); q.beginPath(); q.arc(0, 0, r * 1.28, 0, TAU); q.restore(); for (const [w, col, up] of [[13, NAVY, .5], [7, SNOW, .8]]) { q.lineWidth = w; q.strokeStyle = k ? SEW.gray(up) : col; q.stroke(); }
          q.font = '400 38px DreamSign, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.save(); q.translate(K, y + 4); q.rotate(.10); q.scale(-1, 1); if (k) { q.fillStyle = SEW.gray(.8); q.fillText('SLOPE', 0, 0); } else { q.strokeStyle = NAVY; q.lineWidth = 13; q.strokeText('SLOPE', 0, 0); q.fillStyle = SNOW; q.fillText('SLOPE', 0, 0); } q.restore(); } } });
    cl.on('arm', (c, h, W, H) => { for (const [x, y, r, col] of [[.50, .40, 40, BLUE], [.58, .60, 24, SNOW], [.44, .70, 16, BLUE]]) for (const q of [c, h]) { SEW.star(q, W * x, H * y, r, .52, x * 3); q.lineJoin = 'round'; q.lineWidth = r * .3; q.strokeStyle = q === c ? (col === SNOW ? BLUE : SNOW) : SEW.gray(.3); q.stroke(); q.fillStyle = q === c ? col : SEW.gray(.7); q.fill(); } });
    // denim, washed until it is nearly white where it is rubbed: a diagonal weave, threads that run thick and thin, and whiskers fanned out from the hips
    const denim = (c, h, W, H) => { SEW.fill(c, DENIM, 0, 0, W, H); for (let i = 0; i < W; i += 2) { const v = noise(i * .61, 3); c.fillStyle = v > 0 ? `rgba(255,255,255,${(v * .20).toFixed(3)})` : `rgba(20,44,96,${(-v * .22).toFixed(3)})`; c.fillRect(i, 0, 2, H); } c.lineWidth = 1.6; h.lineWidth = 2; for (let i = -H; i < W; i += 6) { c.strokeStyle = 'rgba(24,48,104,.16)'; c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke(); h.strokeStyle = SEW.gray(-.22); h.beginPath(); h.moveTo(i, 0); h.lineTo(i + H, H); h.stroke(); }
      for (const x of [.25, .5, .75]) { const g = c.createLinearGradient(W * x - 46, 0, W * x + 46, 0); g.addColorStop(0, 'rgba(24,52,116,0)'); g.addColorStop(.5, 'rgba(24,52,116,.30)'); g.addColorStop(1, 'rgba(24,52,116,0)'); SEW.fill(c, g, W * x - 46, 0, 92, H); }
      for (const x of [0, W]) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(232,243,255,.36)'); g.addColorStop(.55, 'rgba(232,243,255,.20)'); g.addColorStop(1, 'rgba(244,250,255,0)'); c.save(); c.translate(x, H * .36); c.scale(W * .20, H * .34); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); }
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = s > 0 ? 0 : W, y = H * (.085 + i * .024); for (const [w, a] of [[9, .10], [4, .22]]) { c.strokeStyle = `rgba(248,252,255,${a})`; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + s * W * .03, y); c.quadraticCurveTo(x + s * W * .11, y + 6 + i * 2, x + s * W * .20, y - 12 + i * 7); c.stroke(); } } };
    flares(cl, { cloth: denim, stitch: SNOW, gore: '#dcecfb', line: BLUE, light: SNOW, pocket: '#7fa6d6', rub: '246,251,255', icon: star });
    cl.on('collar', (c, h, W, H) => { SEW.fill(c, CHROME, 0, 0, W, H); SEW.fill(c, '#8fc4f6', 0, .138 / .35 * H, W, .050 / .35 * H); aged({ worn: '60,90,150', fade: '120,150,200' })(c, W, H, 30); for (const a of SEAMS.slice(1, -1)) { const y = (a + .05) / .35 * H; for (const [w, k] of [[14, .07], [5, .16], [2, .35]]) { c.strokeStyle = `rgba(30,50,100,${k})`; c.lineWidth = w; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } } });
    return cl.texture();
  },
};
