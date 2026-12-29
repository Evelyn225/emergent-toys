// pictures of the train: node tools/train-shots.mjs ROOT OUT set
import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const [ROOT, OUT, SET] = process.argv.slice(2), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); }).listen(0); await new Promise(r => srv.on('listening', r));
fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), stats = {};

// one page, ridden down once: [name, hour, look, where the nose of the train is, eye, target]. eye and target are along the train from the named place, to the right of its middle, and up from the rails; or 'roof', 'beside'
const U = 'L', V = { side: [[U, -10, 13, 3.4], [U, -14, 0, 2]], nose: [[U, 9, 5.5, 2.6], [U, -4, 0, 2]], coach: [['c', 7, 7.5, 2.4], ['c', 0, 0, 2.2]], flat: [['f', 9, 8, 4], ['f', 0, 0, 1.6]], whole: [[U, 22, 26, 9], [U, -26, 0, 3]], steam: [[U, -22, 17, 6], [U, -8, 0, 6]], far: [[U, 96, 12, 7], [U, 0, 0, 3]], three: [[U, 14, 12, 4.4], [U, -12, 0, 2.6]] };
const SETS = {
  a: [['mouth', 9.6, 'film', 'in', [[U, 30, 24, 5], [U, -12, 0, 2.5]]], ...['side', 'nose', 'coach', 'flat', 'whole', 'steam'].map(k => [k, 9.6, 'clean', .4, V[k]]), ['far', 9.6, 'film', .4, V.far], ['beside', 9.6, 'film', .4, 'beside'], ['roof', 9.6, 'film', .55, 'roof'], ['leaving', 9.6, 'film', 'out', [[U, -46, 24, 6], [U, 0, 0, 3]]]],
  b: [...['ps1 light', 'ps1', 'film', 'clean', 'tape'].map(k => [`look-${k.replace(' ', '-')}`, 9.6, k, .4, V.three]), ['nose-dusk', 17.6, 'film', .4, V.nose], ['whole-dusk', 17.6, 'film', .4, V.whole], ['whole-night', 23, 'film', .4, V.whole], ['flat-night', 23, 'film', .4, V.flat], ['roof-night', 23, 'film', .55, 'roof'], ['roof-dusk', 17.6, 'ps1 light', .6, 'roof']] };
const T0 = Date.now(), tell = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
const page = await b.newPage({ viewport: { width: 1120, height: 630 } }); page.setDefaultTimeout(400000); page.on('pageerror', e => tell('PAGE', e.message)); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') tell(m.type(), m.text().slice(0, 600)); });
await page.goto(`http://localhost:${srv.address().port}/dream-slope.html?seed=4&t=735&q=2&ss=2&sky=1024`); await page.waitForFunction(() => document.body.classList.contains('ready') && window.dreamSlope, null, { timeout: 900000, polling: 500 }); tell('ready');
await page.evaluate(async () => {
  const D = dreamSlope, P = await import('/dream-slope/path.js'), W = await import('/dream-slope/tramway.js'), S = D.S, T = S.tram; D.hold(); D.begin(); document.body.classList.add('skipped'); const L = W.LONG_, n = P.tram(1200), dt = 1 / 30;
  const f = W.CARS.find(c => c.kind === 'flat'), k = W.CARS.filter(c => c.kind === 'coach').pop(), B = { L, c: (k.a + k.b) / 2, f: (f.a + f.b) / 2 }, pt = ([b, u, l, h]) => { const t = T.tail + B[b] + u, q = T.at(t); return [q.x + Math.cos(q.a) * l, q.y + h, t - Math.sin(q.a) * l]; }, aim = v => { const e = pt(v[0]); e[1] = Math.max(e[1], P.height(e[0], e[2]) + 1.4); D.view = [...e, ...pt(v[1])]; };
  const up = () => { const u = L * .36, q = T.at(T.tail + u); S.t = T.tail + u; S.x = q.x; S.y = q.y + W.top(u) + .3; S.vy = -1; S.air = .5; S.v = T.v; S.loose = 0; S.dir = S.th = q.a; S.gone = S.way = null; };
  window.go = (at, eye) => { D.view = null; const goal = at === 'in' ? n.from + 26 : at === 'out' ? n.to - 4 : n.near + (n.far - n.near) * at + 60, was = performance.now(); let c = 0, mounts = 0;
    for (; c < 90 && !(T.line && T.tail + L >= goal); c += dt) { const lead = T.line ? T.tail + L - 20 - S.t : 9; S.v = S.roof ? S.v : lead > 30 ? 26 : lead < -10 ? 12 : 19; if (eye === 'roof') { if (!S.roof && mounts < 60) { mounts++; up(); } } else { S.roof = null; S.x = P.centre(S.t) + 2; S.dir = S.th = P.heading(S.t); S.y = P.height(S.x, S.t); S.air = 0; S.grind = 0; S.way = null; } S.safe = 0; D.step(dt); }
    if (eye === 'roof' && !S.roof) { up(); for (let i = 0; i < 12; i++) D.step(dt); } D.run(.04, .02); return { ms: performance.now() - was | 0, c: +c.toFixed(1), tail: T.tail | 0, v: +T.v.toFixed(1), S: S.t | 0, on: !!S.roof }; };
  window.take = (hour, look, eye) => { D.at(hour); const b = document.getElementById('look'); for (let i = 0; i < 6 && D.post.look !== look; i++) b.onclick(); if (Array.isArray(eye)) aim(eye); else D.view = null; D.step(1 / 600); if (Array.isArray(eye)) aim(eye); const i = D.shot(1 / 600); return { ...i, png: document.querySelector('canvas').toDataURL('image/png') }; };
}); tell('set up');
let last = '';
for (const [name, hour, look, at, eye] of SETS[SET]) { try {
    const k = at + (Array.isArray(eye) ? '' : eye); if (k !== last) tell('to', k, JSON.stringify(await page.evaluate(([a, e]) => go(a, e), [at, eye]))); last = k;
    const { png, ...i } = await page.evaluate(a => take(...a), [hour, look, eye]); fs.writeFileSync(`${OUT}/${name}.png`, Buffer.from(png.split(',')[1], 'base64')); stats[name] = i; tell(name, JSON.stringify(stats[name]));
  } catch (e) { tell('FAILED', name, e.message.slice(0, 600)); } }
fs.writeFileSync(`${OUT}/${SET}.json`, JSON.stringify(stats)); await b.close(); srv.close();
