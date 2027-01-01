'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), pw = require('playwright'), G = process.argv[2];
const ROOT = path.join(__dirname, '..'), SITE = G === 'before' ? path.join(ROOT, 'old') : ROOT, T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' };
http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); }); }).listen(8123);
(async () => {
  const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [w, h] of [[320, 568], [375, 667], [390, 844], [430, 932], [600, 900], [768, 1024], [667, 375], [1280, 720]]) {
    const x = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 1000, hasTouch: w < 1000, deviceScaleFactor: w < 500 ? 2 : 1 }), p = await x.newPage(), errs = new Set(); p.setDefaultTimeout(20000); p.on('pageerror', e => errs.add(String(e)));
    try {
      await p.addInitScript(() => { localStorage.setItem('house-edge-v1', JSON.stringify({ v: 1, xp: 6000, runs: 30, wins: 1, got: [3], tickets: 40, shown: true, seen: 99, late: 99 })); localStorage.setItem('house-edge-music', '0'); });
      await p.goto('http://localhost:8123/house-edge.html'); await p.waitForFunction(() => mode === 'lobby' && last > 0); await p.waitForFunction(() => book.met.length > 0);
      const gap = () => p.evaluate(() => { const r = e => e.getBoundingClientRect(), pk = [...document.querySelectorAll('#pockets button')], d = [...document.querySelectorAll('#do button')]; return { slips: pk.length, rows: new Set(d.map(e => Math.round(r(e).top))).size, clear: Math.round(Math.min(...d.map(e => r(e).top)) - Math.max(...pk.map(e => r(e).bottom))), labels: d.map(e => e.textContent).join('|') }; });
      await p.evaluate(() => openDares(() => lobby())); await p.waitForTimeout(1500); console.log(G, w + 'x' + h, 'challenges, one to collect', JSON.stringify(await gap())); await p.screenshot({ path: `out/${G}-${w}-challenges.png` });
      const pages = []; for (let i = 0; i < 30; i++) { const m = p.locator('#do button:has-text("More ")'); if (!await m.count()) break; await m.click(); const g = await gap(); pages.push(g.clear); if (/More 1\//.test(g.labels)) break; } console.log('  clear on every page:', pages.join(' '));
      if (w === 375) { await p.locator('#do button:text-is("Collect all")').click(); await p.waitForTimeout(2500); console.log('  after collecting', JSON.stringify(await p.evaluate(() => [mode, document.getElementById('say').textContent]))); }
      await p.evaluate(() => { book.met.length = 0; openDares(() => lobby()); }); await p.waitForTimeout(300); console.log('  nothing to collect', JSON.stringify(await gap()));
      const before = errs.size; await p.evaluate(() => { document.getElementById('pockets').replaceChildren(); openTree(() => lobby()); }); await p.waitForTimeout(2000); await p.screenshot({ path: `out/${G}-${w}-upgrades.png` }); console.log('  errors:', [...errs].join(' ; ') || 'none');
    } catch (e) { console.log(G, w, 'failed', String(e).slice(0, 300)); await p.screenshot({ path: `out/${G}-${w}-failed.png` }).catch(() => {}); }
    await x.close();
  }
  await b.close(); process.exit(0);
})();
