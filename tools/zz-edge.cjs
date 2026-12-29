'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), pw = require('playwright'), KIND = process.argv[2], T0 = Date.now();
const ROOT = path.join(__dirname, '..'); fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); }); }).listen(8123);
(async () => {
  const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1200, height: 750 } }); let bad = 0; p.setDefaultTimeout(900000);
  p.on('pageerror', e => { console.log('page error', String(e)); bad++; }); p.on('console', m => { if (m.type() === 'error') console.log('console', m.text()); });
  await p.goto(`http://localhost:8123/dream-slope.html?seed=0&show=${KIND}&view=chase&q=1&look=clean&sky=512&ss=1`); await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 600000, polling: 500 });
  const say = v => console.log(((Date.now() - T0) / 1000 | 0) + 's', JSON.stringify(v));
  const save = async (n, view) => { const u = await p.evaluate(v => { const G = dreamSlope, S = G.S, c = document.getElementById('view'); if (v) { const [r, u_, f, ry] = v, cs = Math.cos(S.dir), sn = Math.sin(S.dir); G.view = [S.x + cs * r + sn * f, S.y + u_, S.t - sn * r + cs * f, S.x, S.y + ry, S.t]; } else G.view = null; for (let i = 0; i < 3; i++) { G.draw_(); G.step(1e-5); } G.draw_(); const u = c.toDataURL('image/png'); G.view = null; return u; }, view); fs.writeFileSync(path.join(ROOT, 'out', `${KIND}-${n}.png`), Buffer.from(u.split(',')[1], 'base64')); };
  await p.evaluate(() => { const G = dreamSlope; G.hold(); G.begin(); document.getElementById('focus').click(); G.input.at = 1e9; });
  // ride up on to the slide, then hop on to an edge, with the page's own step
  say(await p.evaluate(async () => { const G = dreamSlope, S = G.S, P = await import(new URL('dream-slope/path.js', location.href).href), log = []; const on = S.on; S.on = (e, o) => { log.push(e); on(e, o); }; window.log = log; let t = 0, popped = 0;
    for (let f = 0; f < 60 * 60 && !(S.rim && S.grind > .55); f++) { G.input.at = 1e9; G.input.axis = 0; if (!S.air && !S.grind && !S.way) G.input.axis = Math.max(-1, Math.min(1, (Math.atan((P.centre(S.t + 18) - S.x) / 18) - S.th) * 3)); if (S.way) { t += 1 / 60; if (!popped && t > 1.2 && !S.air) { popped = 1; G.input.axis = window.SIDE || 1; G.input.pop = 1; } else if (popped && !S.rim && S.air && S.air < .22) G.input.axis = window.SIDE || 1; else if (popped && !S.air && !S.rim) { popped = 0; t = .5; } } G.step(1 / 60); }
    return { rim: S.rim, grind: S.grind, way: S.way?.kind, along: S.along, x: S.x, tip: S.tip, log: log.slice(-12) }; }));
  await save('chase'); await save('front', [2.6, 1.9, 5.2, .8]); await save('side', [-5.5, 2.4, 1.2, .7]); await save('close', [1.6, .9, 2.4, .35]);
  await p.evaluate(() => { document.getElementById('view-mode').click(); for (let i = 0; i < 6; i++) dreamSlope.step(1 / 60); }); await save('first'); await p.evaluate(() => { document.getElementById('view-mode').click(); dreamSlope.step(1 / 60); });
  // and to the end of it, looking at what is said and how long a frame takes
  say(await p.evaluate(async () => { const G = dreamSlope, S = G.S; let n = 0; G.input.axis = 0; for (let f = 0; f < 60 * 60 && S.way; f++) { G.input.at = 1e9; G.step(1 / 60); n++; } for (let f = 0; f < 200; f++) { G.input.at = 1e9; G.step(1 / 60); } return { secs: n / 60, score: S.score, log: window.log.slice(-14), said: document.body.innerText.slice(0, 300) }; }));
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e); process.exit(1); });
