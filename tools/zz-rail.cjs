'use strict';
// Scratch, not for merging: rails close up, and going under one, on the real page
const http = require('http'), fs = require('fs'), path = require('path'), pw = require('playwright'), part = process.argv[2], ROOT = path.resolve(process.argv[3] || '.'), OUT = path.resolve('out'); fs.mkdirSync(OUT, { recursive: true });
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }, T0 = Date.now();
http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); }); }).listen(8123);
const say = (...v) => { const s = `${(Date.now() - T0) / 1000 | 0}s ` + v.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); console.log(s); fs.appendFileSync(path.join(OUT, 'log.txt'), s + '\n'); };
(async () => {
  const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: /^gaps/.test(part) ? { width: 1120, height: 630 } : { width: 800, height: 450 } }), p = await c.newPage(); p.setDefaultTimeout(900000);
  p.on('pageerror', e => say('PAGE ERROR', String(e.stack || e))); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) say('CONSOLE', m.text().slice(0, 600)); });
  await p.addInitScript(() => { let a = 1; Math.random = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; new MutationObserver((_, o) => { if (document.body?.classList.contains('ready')) { o.disconnect(); queueMicrotask(() => window.dreamSlope?.hold()); } }).observe(document, { attributes: true, subtree: true }); });
  await p.goto(`http://localhost:8123/dream-slope.html?seed=3&t=300&q=1&sky=512&ss=1${part === 'eyes' ? '&view=first' : ''}`); await p.waitForFunction(() => window.dreamSlope && document.body.classList.contains('ready'), null, { timeout: 800000, polling: 500 }); say('loaded');
  await p.evaluate(async () => { const P = window.P = await import(new URL('dream-slope/path.js', location.href).href), G = dreamSlope; G.hold(); G.begin(); document.querySelectorAll('#sign,#load,#keys').forEach(e => e.remove());
    window.put = (t, off = 0, turn = 0, v = 20) => { const S = G.S, R = G.R; S.wake(); Object.assign(S, { t, x: P.centre(t) + off, v, face: 0, spun: 0, slope: undefined, lie: undefined, safe: 0 }); S.y = P.height(S.x, t); S.th = S.dir = S.yaw = S.camYaw = P.heading(t) + turn; S.camY = S.y; S.white = 0; G.input.at = 1e9; G.at(11); };
    window.go = n => { for (let i = 0; i < n; i++) { Object.assign(G.input, { l: 0, r: 0, u: 0, d: 0, jump: 0, axis: 0, pitch: 0, boost: 0, at: 1e9 }); G.step(1 / 60); } G.hud(); };
    window.pic = () => { G.S.white = 0; G.draw_(); return document.getElementById('view').toDataURL('image/jpeg', .9).slice(23); }; });
  const save = async n => fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(await p.evaluate(() => pic()), 'base64'));
  if (/^gaps/.test(part)) for (const [name, t, side, up, off] of [['rail', 4178, 2.3, .5, -3.5], ['box', 6162, -3.4, 1.0, null], ['box-beside-rail', 3952, -4, 3.2, 11.9], ['rail-long', 4176, 1.1, 1.0, -3.5]]) {
    await p.evaluate(([t]) => { dreamSlope.view = null; put(t - 14, 0, 0, 1); go(100); put(t - 14, 0, 0, 1); dreamSlope.R.t = t + 60; go(4); dreamSlope.S.white = 0; }, [t]);
    await p.evaluate(([name, t, side, up, off]) => { const S = dreamSlope.S, o = off ?? P.extra(t).off, at = t => [P.centre(t) + o, P.railTop(t, { from: t - 20 }), t], a = at(t - 5), b = at(t + (name === 'rail' ? 0 : 3)); dreamSlope.view = [a[0] + side, a[1] + up, a[2] + (name === 'rail' ? 2 : 0), b[0], b[1] - .3, b[2]]; }, [name, t, side, up, off]);
    await save('warm'); await p.evaluate(() => go(2)); await save(`${part}-${name}`); say(name); }
  else {
    const spots = [[1322, -3.5, .5, 17, 'mid']];
    const list = part === 'outfits' ? ['bubblegum', 'silver', 'lilac', 'cherry', 'midnight'] : ['classic'];
    for (const o of list) { if (part === 'outfits') for (let j = 0; j < 7 && !await p.evaluate(o => document.querySelector('#outfit output').textContent === o, o); j++) { await p.evaluate(() => document.getElementById('outfit').onclick()); await p.waitForTimeout(3000); }
      for (const [t, off, ang, v, name] of part === 'outfits' ? spots.slice(0, 1) : spots) { const sg = 1, back = v * 1.0, t0 = t - Math.cos(ang) * back;
        const start = () => p.evaluate(([t, t0, off, ang, v, sg, part]) => { dreamSlope.view = null; put(t0, 0, 0, 1); go(70); const h = P.heading(t), x = P.centre(t) + off - Math.sin(h + sg * ang) * v; put(t0, x - P.centre(t0), 0, v); const S = dreamSlope.S; S.th = S.dir = S.yaw = S.camYaw = h + sg * ang; window.side = part === 'side' || part === 'outfits'; }, [t, t0, off, ang, v, sg, part]);
        await start(); const look = () => p.evaluate(([t, off]) => { if (!window.side) return; const S = dreamSlope.S, y = P.height(P.centre(t) + off, t); dreamSlope.view = [P.centre(t) + off + 3.3, y + 1.25, t + 3.6, P.centre(t) + off - .3, y + .8, t + .2]; }, [t, off]);
        await look(); for (let i = 0; i < 3; i++) await save('warm'); await start(); await look();
        let n = 0; for (let f = 0; f < 150; f += 2) { const l = await p.evaluate(([off]) => { go(2); const S = dreamSlope.S; return [S.x - P.centre(S.t) - off, S.stoop, S.t, S.grind ? 1 : 0, S.air, S.y + 0]; }, [off]); if (l[0] < -5.5) continue; if (l[0] > 4.5) break; if (part === 'outfits' && (l[0] < -.5 || l[0] > .5)) continue; await look(); await save(`${part}-${name}-${o}-${String(n++).padStart(2, '0')}`); say(o, name, l.map(v => +v.toFixed(2))); } } }
  }
  say('done'); await b.close(); process.exit(0);
})().catch(e => { say('FAIL', String(e.stack || e)); process.exit(1); });
