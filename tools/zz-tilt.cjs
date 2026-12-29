'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), pw = require('playwright'), part = process.argv[2], GROUP = process.argv[3], T0 = Date.now();
const ROOT = path.join(__dirname, '..'), BASE = part === 'before' ? 'base/' : ''; fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); }); }).listen(8123);
(async () => {
  const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 900, height: 600 } }); let bad = 0; p.setDefaultTimeout(900000);
  p.on('pageerror', e => { console.log('page error', String(e)); bad++; }); p.on('console', m => { if (m.type() === 'error' || m.text() === 'ready') console.log('console', m.text()); });
  await p.goto(`http://localhost:8123/${BASE}dream-slope.html?seed=0&t=400&view=chase&q=1&look=clean&sky=512&ss=1`); await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => {
    const G = dreamSlope, S = G.S, R = G.R, P = await import(new URL('dream-slope/path.js', location.href).href), T = await import(new URL('dream-slope/three.module.min.js', location.href).href); G.hold(); G.begin(); document.getElementById('focus').click(); console.log('ready');
    const [other, me] = G.vm.root.parent.children.filter(o => o.geometry?.attributes.skin), D = 180 / Math.PI, h = P.height; G.input.at = 1e9;
    const angles = (q, x, t, dir) => { const n = new T.Vector3(0, 0, -.7).applyQuaternion(q), u = new T.Vector3(0, 1, 0).applyQuaternion(q), s = Math.sin(dir), c = Math.cos(dir), g = Math.atan((h(x + s * .8, t + c * .8) - h(x - s * .8, t - c * .8)) / 1.6); return { nose: (Math.asin(n.y / .7) - Math.atan((h(x + n.x, t - n.z) - h(x - n.x, t + n.z)) / (2 * Math.hypot(n.x, n.z)))) * D, back: -(Math.atan2(u.x * s - u.z * c, u.y) + g) * D, right: Math.atan2(u.x * c + u.z * s, u.y) * D, hill: g * D }; };
    const place = (t, v = 20, face = 0, x = P.centre(t)) => { S.wake(); Object.assign(S, { t, x, y: h(x, t), v, face, spun: face, th: P.heading(t), dir: P.heading(t), slope: undefined, lie: undefined, vy: 0 }); R.t = t + 13; R.x = P.centre(R.t); R.y = h(R.x, R.t); R.vy = 0; G.input.d = G.input.jump = G.input.axis = 0; };
    const hold = th => Math.max(-1, Math.min(1, (th - S.th) * 3)), down = () => hold(Math.atan((P.centre(S.t + 18) - S.x) / 18));
    window.drive = (o, drive) => { place(o.t ?? 400, o.v ?? 20, o.face ? Math.PI : 0, o.x); if (o.set) o.set(S, P); const rows = []; for (let f = 0; f < o.sec * 60; f++) { const T_ = f / 60; G.input.axis = down(); drive?.(T_, S, G.input, hold); G.step(1 / 60); if (o.face && !S.air && !o.turns) S.face = Math.PI; if (T_ < (o.from ?? .6)) continue; if ((o.want || (S => !S.air && !S.grind && !S.way))(S)) rows.push({ me: angles(me.quaternion, S.x, S.t, S.dir - S.jolt), deck: angles(G.vm.deck.quaternion, S.x, S.t, S.dir - S.jolt), ahead: angles(other.quaternion, R.x, R.t, R.th), lean: S.lean, r: !R.up && R.y < h(R.x, R.t) + .1, back: Math.cos(S.spin + S.spun) < 0 }); if (o.stop?.(S)) break; }
      const mean = l => l.length ? +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1) : null, sum = (k, l = rows) => l.length ? { noseAboveSnow: mean(l.map(r => r[k].nose)), leansBack: mean(l.map(r => r[k].back)), leansIntoTurn: mean(l.map(r => r.lean * r[k].right)) } : null; const ways = rows.filter(r => r.back === !!o.face); return { frames: ways.length, hill: mean(ways.map(r => r.me.hill)), you: sum('me', ways), ownBoardFirstPerson: sum('deck', ways), riderAhead: sum('ahead', rows.filter(r => r.r)) }; };
    window.pic = (who, dist = 3.3) => { const c = document.getElementById('view'), a = who === 'ahead' ? R : S, dir = who === 'ahead' ? R.th : S.dir; dreamSlope.view = who ? [a.x + Math.cos(dir) * dist, a.y + .95, a.t - Math.sin(dir) * dist, a.x, a.y + .72, a.t] : null; const t0 = performance.now(), ms = []; G.run(1e-4, 1e-4); for (let i = 0; i < 3; i++) { G.draw_(); c.getContext('webgl2').readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4)); ms.push(Math.round(performance.now() - t0)); if (i < 2) G.step(1e-5); } window.took = ms; const u = c.toDataURL('image/png'); dreamSlope.view = null; return u; };
  });
  const save = async (n, who, dist) => { const u = await p.evaluate(([w, d]) => pic(w, d), [who, dist]); fs.writeFileSync(path.join(ROOT, 'out', `${part}-${n}.png`), Buffer.from(u.split(',')[1], 'base64')); say('  picture ' + n, await p.evaluate(() => took)); }, say = (n, v) => { console.log(((Date.now() - T0) / 1000 | 0) + 's', n.padEnd(34), JSON.stringify(v)); };
  const go = async (name, src) => say(name, await p.evaluate(src));
  if (GROUP === 'straight') {
  await go('straight down', () => drive({ sec: 2.2 })); await save('forwards-side', 'me'); await save('ahead-side', 'ahead'); await save('forwards-chase', null);
  await go('straight down, backwards', () => drive({ sec: 2.2, face: 1 })); await save('backwards-side', 'me'); await save('backwards-chase', null);
  }
  if (GROUP === 'back') {
  await go('straight down, backwards', () => drive({ sec: 2.2, face: 1 })); await save('backwards-chase', null); await save('backwards-side', 'me');
  await go('a whole flip', () => { let most = 0, mid = null; const r = drive({ sec: 5, v: 34, from: 0, want: S => { most = Math.max(most, Math.abs(S.flip)); return !S.air && most > 5; } }, (T, S, I) => { I.jump = T > .1 && T < .9 ? 1 : 0; if (T >= .9 && T < .9 + 1 / 60) I.pop = 1; I.u = S.air > .1 && S.air < 1.2 ? 1 : 0; }); dreamSlope.input.u = 0; return { most, ...r }; });
  }
  if (GROUP === 'turn') {
  await go('turning', () => drive({ sec: 3 }, (T, S, I) => { I.axis = Math.sin(T * 2.2); })); await go('turning, backwards', () => drive({ sec: 3, face: 1 }, (T, S, I) => { I.axis = Math.sin(T * 2.2); }));
  await go('held right turn, backwards', () => drive({ sec: 1, face: 1, from: .4 }, (T, S, I) => { I.axis = .8; })); await save('turn-backwards-chase', null);
  await go('across the hill', () => drive({ sec: 1.8 }, (T, S, I, hold) => { I.axis = hold(1); })); await go('across the hill, backwards', () => drive({ sec: 1.8, face: 1 }, (T, S, I, hold) => { I.axis = hold(1); }));
  await go('gentle, slow', () => drive({ sec: 1.6, v: 7, t: 330 })); await go('gentle, slow, backwards', () => drive({ sec: 1.6, v: 7, t: 330, face: 1 }));
  }
  if (GROUP === 'steep') {
  const spots = await p.evaluate(async () => { const P = await import(new URL('dream-slope/path.js', location.href).href); let steep = 0, flat = 0, s = 0, f = -9; for (let t = 200; t < 11000; t += 2) { let g = 0; for (let u = 0; u < 24; u += 4) g += P.grade ? P.grade(P.centre(t + u), t + u, P.heading(t + u)) / 6 : Math.atan((P.height(P.centre(t + u + .8), t + u + .8) - P.height(P.centre(t + u - .8), t + u - .8)) / 1.6) / 6; let k = 0; for (let u = -4; u < 40; u++) k = Math.max(k, P.kicker(t + u)); if (k) continue; if (g < s) { s = g; steep = t; } if (g > f) { f = g; flat = t; } } return { steep, s: s * 57.3, flat, f: f * 57.3 }; }); console.log(JSON.stringify(spots));
  for (const k of ['steep', 'flat']) for (const face of [0, 1]) { say(`${k}${face ? ', backwards' : ''}`, await p.evaluate(([t, face]) => drive({ t, face, v: 14, sec: 1, from: .3 }), [spots[k], face])); await save(`${k}${face ? '-backwards' : ''}-side`, 'me'); }
  }
  if (GROUP === 'jump') {
  await go('braking', () => drive({ sec: 1.9, want: S => S.skid > .9 && !S.air }, (T, S, I) => { I.d = T > .6 ? 1 : 0; })); await save('braking-side', 'me');
  const jump = face => drive({ sec: 6, face, turns: 1, from: 0, want: (n => S => { if (S.air) n = 12; return !S.air && n-- > 0; })(0), stop: (n => S => { if (S.air > .3) n = 1; return n && !S.air && ++n > 14; })(0) }, (T, S, I) => { I.jump = T > .4 && T < .9 ? 1 : 0; if (T >= .9 && T < .9 + 1 / 60) I.pop = 1; });
  await go('just landed', `(${jump})(0)`); await go('just landed, backwards', `(${jump})(1)`);
  await go('in the air', () => drive({ sec: 1.5, from: 0, want: S => S.air }, (T, S, I) => { I.jump = T > .4 && T < .9 ? 1 : 0; if (T >= .9 && T < .9 + 1 / 60) I.pop = 1; })); await save('air-side', 'me');
  await go('a whole flip', async () => { let most = 0; const r = drive({ sec: 4, from: 0, want: S => { most = Math.max(most, Math.abs(S.flip)); return !S.air && most > 5; } }, (T, S, I) => { I.jump = T > .1 && T < .9 ? 1 : 0; if (T >= .9 && T < .9 + 1 / 60) I.pop = 1; I.u = S.air > .1 && S.air < .9 ? 1 : 0; }); dreamSlope.input.u = 0; return { most, ...r }; });
  }
  if (GROUP === 'rail') {
  await go('on a rail', async () => { const P = await import(new URL('dream-slope/path.js', location.href).href); let r; for (let t = 200; t < 20000; t += 4) { r = P.rail(t); if (r && !r.tube && !r.box) break; r = null; } if (!r) return 'none'; const t = r.from + 15; return drive({ t, v: 22, sec: .9, from: .2, x: P.centre(t) + r.off, set: S => { S.y = P.railTop(t, r) + .1; S.air = 1; S.vy = -7; }, want: S => S.grind }, (T, S, I) => { I.axis = 0; }); }); await save('rail-side', 'me');
  await p.evaluate(() => { drive({ sec: 1.5 }); document.getElementById('view-mode').click(); dreamSlope.run(1 / 60, 1 / 60); }); await save('first-person', null);
  }
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e); process.exit(1); });
