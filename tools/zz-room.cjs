'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), pw = require('playwright'), part = process.argv[2], half = +process.argv[3];
const ROOT = path.join(__dirname, '..'), BASE = part === 'before' ? 'base/' : ''; fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); }); }).listen(8123);
(async () => {
  const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0;
  for (const o of require('./zz-spots.json').filter((_, i) => i % 3 === half)) { if (process.uptime() > 900) { console.log('out of time before', o.n); break; }
    const p = await b.newPage({ viewport: { width: 840, height: 560 } }); p.setDefaultTimeout(400000); p.on('pageerror', e => { console.log('page error', String(e)); bad++; }); const t0 = process.uptime(), at = () => (process.uptime() - t0).toFixed(0) + ' s';
    await p.goto(`http://localhost:8123/${BASE}dream-slope.html?seed=0&t=${o.t}&view=chase&q=1&ss=2&sky=256&look=clean`); await p.waitForFunction(() => document.body.classList.contains('ready'), null, { polling: 500 }); console.log(o.n, 'ready', at());
    const { u, r } = await p.evaluate(async o => { const G = dreamSlope, S = G.S, P = await import(new URL('dream-slope/path.js', location.href).href); G.hold(); G.begin(); document.getElementById('focus').click(); G.input.at = 1e9; const x = P.centre(o.t); S.wake(); Object.assign(S, { t: o.t, x, y: P.height(x, o.t), v: 8, th: P.heading(o.t), dir: P.heading(o.t), slope: undefined, lie: undefined, vy: 0 }); G.view = o.view; for (let i = 0; i < 20; i++) G.step(1e-4); S.white = 0; G.run(1e-4, 1e-4); S.white = 0; const r = G.shot(1e-4); return { u: document.getElementById('view').toDataURL('image/jpeg', .86), r: { calls: r.calls, tris: r.triangles } }; }, o).catch(e => { console.log(o.n, String(e)); bad++; return {}; });
    if (u) { fs.writeFileSync(path.join(ROOT, 'out', `${o.n}-${part}.jpg`), Buffer.from(u.split(',')[1], 'base64')); console.log(o.n, JSON.stringify(r), at()); const d = u.split(',')[1]; for (let i = 0; i < d.length; i += 4000) console.log(`PIC ${o.n}-${part} ${d.slice(i, i + 4000)}`); } await p.close(); }
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e); process.exit(1); });
