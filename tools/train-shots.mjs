// pictures of the train: node tools/train-shots.mjs ROOT OUT set
import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const [ROOT, OUT, SET] = process.argv.slice(2), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); }).listen(0); await new Promise(r => srv.on('listening', r));
fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), stats = {};

// one page, ridden down once: [name, hour, look, where the nose of the train is, eye, target]. eye and target are along the train from the named place, to the right of its middle, and up from the rails; or 'roof', 'beside'
const U = 'L', V = { side: [[U, -10, 13, 3.4], [U, -14, 0, 2]], nose: [[U, 9, 5.5, 2.6], [U, -4, 0, 2]], coach: [['c', 7, 7.5, 2.4], ['c', 0, 0, 2.2]], flat: [['f', 9, 8, 4], ['f', 0, 0, 1.6]], whole: [[U, 22, 26, 9], [U, -26, 0, 3]], steam: [[U, -22, 17, 6], [U, -8, 0, 6]], far: [[U, 96, 12, 7], [U, 0, 0, 3]], three: [[U, 14, 12, 4.4], [U, -12, 0, 2.6]] };
const IN = [[U, 17, 13, 3.6], [U, -9, 0, 2.6]], GONE = [[U, -40, 15, 4.5], [U, 4, 0, 3]];
const SETS = {
  a: [['mouth', 9.6, 'clean', 'in', IN], ['nose', 9.6, 'clean', .4, V.nose], ['coach', 9.6, 'clean', .4, V.coach], ['lamps', 9.6, 'clean', .4, [['p', 9, 8.5, 3.4], ['p', 0, 0, 2.2]]], ['roof', 9.6, 'ps1 light', .55, 'roof'], ['leaving', 9.6, 'clean', 'out', GONE]],
  b: [['three', 9.6, 'clean', .4, V.three], ['steam', 9.6, 'film', .4, V.steam], ['nose-dusk', 17.6, 'film', .4, V.nose], ['lamps-night', 23, 'film', .4, [['p', 9, 8.5, 3.4], ['p', 0, 0, 2.2]]], ['side', 9.6, 'ps1 light', .4, V.side], ['roof-night', 23, 'film', .55, 'roof']] };
if (ROOT.includes('old')) { SETS.a = SETS.a.filter(s => ['nose', 'coach', 'roof'].includes(s[0])); SETS.b = SETS.b.filter(s => ['three', 'lamps-night', 'steam'].includes(s[0])); }
const T0 = Date.now(), tell = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
const page = await b.newPage({ viewport: { width: 1120, height: 630 } }); page.setDefaultTimeout(400000); page.on('pageerror', e => tell('PAGE', e.message)); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') tell(m.type(), m.text().slice(0, 600)); });
await page.goto(`http://localhost:${srv.address().port}/dream-slope.html?seed=4&t=735&q=2&ss=2&sky=1024`); await page.waitForFunction(() => document.body.classList.contains('ready') && window.dreamSlope, null, { timeout: 900000, polling: 500 }); tell('ready');
await page.evaluate(async () => {
  const D = dreamSlope, P = await import('/dream-slope/path.js'), W = await import('/dream-slope/tramway.js'), S = D.S, T = S.tram; D.hold(); D.begin(); document.getElementById('focus').onclick(); document.body.classList.add('skipped'); const L = W.LONG_, n = P.tram(1200), dt = 1 / 30;
  const f = W.CARS.find(c => c.kind === 'flat'), k = W.CARS.filter(c => c.kind === 'coach').pop(), p = W.CARS.find(c => c.kind === 'lamps'), B = { L, c: (k.a + k.b) / 2, f: (f.a + f.b) / 2, p: (p.a + p.b) / 2 }, pt = ([b, u, l, h]) => { const t = T.place ? T.place(B[b] + u) : T.tail + (B[b] + u) * Math.cos(T.at(T.tail).a), q = T.at(t); return [q.x + Math.cos(q.a) * l, q.y + h, t - Math.sin(q.a) * l]; }, aim = v => { const e = pt(v[0]); e[1] = Math.max(e[1], P.height(e[0], e[2]) + 1.4); D.view = [...e, ...pt(v[1])]; };
  const up = () => { const u = 58, t = T.place ? T.place(u) : T.tail + u * Math.cos(T.at(T.tail + u).a), q = T.at(t); S.t = t; S.by = null; S.beside = 0; S.rode = 0; S.x = q.x; S.y = q.y + W.top(u) + .3; S.air = .5; S.v = T.v; S.vy = q.g * S.v - 2; S.loose = 0; S.dir = S.th = q.a; S.gone = S.way = null; };
  window.go = (at, eye) => { D.view = null; const goal = at === 'in' ? n.from + 26 : at === 'out' ? n.to - 4 : n.near + (n.far - n.near) * at + 60, was = performance.now(); let c = 0, mounts = 0;
    for (; c < 90 && !(T.line && T.tail + L >= goal); c += dt) { const lead = T.line ? T.tail + L - 20 - S.t : 9; S.v = S.roof ? S.v : lead > 30 ? 26 : lead < -10 ? 12 : 19; if (eye === 'roof') { if (!S.roof && mounts < 60) { mounts++; up(); } } else { S.roof = null; S.x = P.centre(S.t) + 2; S.dir = S.th = P.heading(S.t); S.y = P.height(S.x, S.t); S.air = 0; S.grind = 0; S.way = null; } S.safe = 0; D.step(dt); }
    if (eye === 'roof' && !S.roof) { up(); for (let i = 0; i < 12; i++) D.step(dt); } D.run(.04, .02); return { ms: performance.now() - was | 0, c: +c.toFixed(1), tail: T.tail | 0, v: +T.v.toFixed(1), S: S.t | 0, on: !!S.roof }; };
  window.take = (hour, look, eye) => { D.at(hour); const b = document.getElementById('look'); for (let i = 0; i < 6 && D.post.look !== look; i++) b.onclick(); if (Array.isArray(eye)) aim(eye); else D.view = null; if (Array.isArray(eye)) { S.t = D.view[2]; S.x = P.centre(S.t) + 2; S.y = P.height(S.x, S.t); S.air = 0; S.roof = null; D.R.t = S.t - 60; D.run(1 / 600, 1 / 600); aim(eye); } for (let i = 0; i < 2; i++) D.frame(1 / 600); D.info.reset(); D.frame(1 / 600); const i = { ...D.info.render }; return { ...i, png: document.querySelector('canvas').toDataURL('image/png') }; };
}); tell('set up');
let last = '';
for (const [name, hour, look, at, eye] of SETS[SET]) { try {
    const k = at + (Array.isArray(eye) ? '' : eye); if (k !== last) tell('to', k, JSON.stringify(await page.evaluate(([a, e]) => go(a, e), [at, eye]))); last = k;
    const { png, ...i } = await page.evaluate(a => take(...a), [hour, look, eye]); fs.writeFileSync(`${OUT}/${name}.png`, Buffer.from(png.split(',')[1], 'base64')); stats[name] = i; tell(name, JSON.stringify(stats[name]));
  } catch (e) { tell('FAILED', name, e.message.slice(0, 600)); } }
fs.writeFileSync(`${OUT}/${SET}.json`, JSON.stringify(stats)); await b.close(); srv.close();
