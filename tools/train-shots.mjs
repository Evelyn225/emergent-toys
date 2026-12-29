// pictures of the train: node tools/train-shots.mjs ROOT OUT set
import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const [ROOT, OUT, SET] = process.argv.slice(2), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); }).listen(0); await new Promise(r => srv.on('listening', r));
fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), stats = {};
const LOOKS = ['ps1 light', 'ps1', 'film', 'clean', 'tape'];
// [name, hour, look, where the train's nose is, eye, target]: eye and target are u along the train (from the back), l to the right of its middle, h over the rails; or 'ride', 'beside'
const U = 'L';
const SETS = {
  day: [['side', 9.6, 'clean', .4, [U, -10, 13, 3.4], [U, -14, 0, 2]], ['nose', 9.6, 'clean', .4, [U, 9, 5.5, 2.6], [U, -4, 0, 2]], ['coach', 9.6, 'clean', .4, ['c', 7, 7.5, 2.4], ['c', 0, 0, 2.2]], ['flat', 9.6, 'clean', .4, ['f', 9, 8, 4], ['f', 0, 0, 1.6]], ['whole', 9.6, 'clean', .4, [U, 22, 26, 9], [U, -26, 0, 3]], ['steam', 9.6, 'clean', .4, [U, -22, 17, 6], [U, -8, 0, 6]]],
  run: [['roof', 9.6, 'film', .3, 'ride'], ['beside', 9.6, 'film', .3, 'beside'], ['mouth', 9.6, 'film', 'in', [U, 30, 24, 5], [U, -12, 0, 2.5]], ['leaving', 9.6, 'film', 'out', [U, -46, 24, 6], [U, 0, 0, 3]], ['far', 9.6, 'film', .4, [U, 96, 12, 7], [U, 0, 0, 3]]],
  dusk: [['nose-dusk', 17.6, 'film', .4, [U, 9, 5.5, 2.6], [U, -4, 0, 2]], ['whole-dusk', 17.6, 'film', .4, [U, 22, 26, 9], [U, -26, 0, 3]], ['whole-night', 23, 'film', .4, [U, 22, 26, 9], [U, -26, 0, 3]], ['roof-night', 23, 'film', .3, 'ride'], ['flat-night', 23, 'film', .4, ['f', 9, 8, 4], ['f', 0, 0, 1.6]]],
  looks: LOOKS.map(k => [`look-${k.replace(' ', '-')}`, 9.6, k, .4, [U, 14, 12, 4.4], [U, -12, 0, 2.6]]) };
for (const [name, hour, look, at, eye, to] of SETS[SET]) {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } }); page.on('pageerror', e => console.log('PAGE', e.message)); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 600)); });
  try {
    await page.goto(`http://localhost:${srv.address().port}/dream-slope.html?seed=4&t=735&q=2&ss=2&sky=1024&hour=${hour}&look=${encodeURIComponent(look)}`); await page.waitForFunction(() => document.body.classList.contains('ready') && window.dreamSlope, null, { timeout: 400000 });
    stats[name] = await page.evaluate(async ([hour, at, eye, to]) => {
      const D = dreamSlope, P = await import('/dream-slope/path.js'), W = await import('/dream-slope/tramway.js'), S = D.S, T = S.tram; D.hold(); D.begin(); document.body.classList.add('skipped'); D.at(hour); const L = W.LONG_, n = P.tram(1200), dt = 1 / 30;
      const goal = at === 'in' ? n.from + 26 : at === 'out' ? n.to - 4 : n.near + (n.far - n.near) * at + 60; let c = 0;
      const near = at === 'in' ? 0 : 1;
      for (; c < 120; c += dt) { if (T.line && T.tail + L >= goal) break; const lead = T.line ? T.tail + L - 20 - S.t : 9; S.v = lead > 30 ? 26 : lead < -10 ? 12 : 19; if (eye !== 'ride' || !S.roof) { S.x = P.centre(S.t) + 2; S.dir = S.th = P.heading(S.t); S.y = P.height(S.x, S.t); S.air = 0; S.grind = 0; S.way = null; } S.safe = 0;
        if (eye === 'ride' && !S.roof && T.line && T.tail + L > n.near + 60) { const u = L * .36, q = T.at(T.tail + u); S.t = T.tail + u; S.x = q.x; S.y = q.y + W.top(u) + .3; S.vy = -1; S.air = .5; S.v = T.v; S.loose = 0; S.dir = S.th = q.a; S.gone = null; }
        D.step(dt); }
      const back = CARS => { const f = W.CARS.find(c => c.kind === 'flat'), k = W.CARS.filter(c => c.kind === 'coach').pop(); return { L, c: (k.a + k.b) / 2, f: (f.a + f.b) / 2 }; }, B = back(), pt = ([b, u, l, h]) => { const t = T.tail + B[b] + u, q = T.at(t); return [q.x + Math.cos(q.a) * l, q.y + h, t - Math.sin(q.a) * l]; };
      if (Array.isArray(eye)) { const e = pt(eye); e[1] = Math.max(e[1], P.height(e[0], e[2]) + 1.4); D.view = [...e, ...pt(to)]; D.run(.1); const e2 = pt(eye); e2[1] = Math.max(e2[1], P.height(e2[0], e2[2]) + 1.4); D.view = [...e2, ...pt(to)]; } else D.run(.1);
      const i = D.shot(1 / 600); return { ...i, on: !!S.roof, tail: T.tail | 0, c: +c.toFixed(1), v: +T.v.toFixed(1), S: S.t | 0 };
    }, [hour, at, eye, to]);
    await page.addStyleTag({ content: '#hud,#help,#menu,#card,.keys{}' }); await page.screenshot({ path: `${OUT}/${name}.png` }); console.log(name, JSON.stringify(stats[name]));
  } catch (e) { console.log('FAILED', name, e.message.slice(0, 600)); } await page.close();
}
fs.writeFileSync(`${OUT}/${SET}.json`, JSON.stringify(stats)); await b.close(); srv.close();
