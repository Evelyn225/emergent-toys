#!/usr/bin/env node
// ASCII City screenshot / before-after tool. Renders the built bundle (ascii-city.bundle.js) through WebGL in
// headless Chromium, from a camera you place, and writes PNGs. With --compare it also builds REF (default HEAD) in a
// temporary git worktree, renders the same views there, and writes a side-by-side (before left, after right).
//
//   node .claude/skills/city-visual-check/shoot.cjs --out /path/name [options]
//
// Where to stand (pick one; later options run after earlier ones):
//   --place REGEX        a devPlaces() entry whose label matches, e.g. --place "Night market"
//   --room KIND          enterRoom(KIND, {word, ret}, spawn): --word WORD sets the shop word (default KIND)
//   --at X,Y[,A[,PITCH]] camera position (world units; 1 unit = 10 m), heading A (radians), pitch
//   --eval JS            any JS run in the page after the above (camera, state, helpers below)
// Conditions:
//   --tod H              time of day, 0-24 (default 13)        --weather clear|rain|snow|fog (default clear)
// Views:
//   --views JSON         several cameras: [[x,y,a,pitch],...] or [{eval:"..."},...]; one PNG each
// Output:
//   --compare [REF]      also render REF and write side-by-side NAME-cmp[-k].png
//   --crop X0,Y0,X1,Y1   crop (fractions 0-1 of the frame) before writing, e.g. 0.25,0.2,0.75,0.6
//   --size WxH           viewport (default 1170x760)
//   --dump R0,R1,C0,C1   also print the character grid (CH) and depth (ZB) for those rows/cols
//
// Page helpers for --eval / --views eval: shot.openSpot(x, y, nx, ny, dist) returns a point about `dist` from
// (x,y) on the side its normal (nx,ny) faces that is open ground (not inside a building), or null;
// shot.look(x, y) turns the camera to face (x, y).
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os'), { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const args = process.argv.slice(2), opt = { tod: 13, weather: 'clear', size: '1170x760', steps: [] };
for (let k = 0; k < args.length; k++) {
  const a = args[k], next = () => args[++k];
  if (a === '--out') opt.out = next();
  else if (a === '--place') opt.steps.push(['place', next()]);
  else if (a === '--room') opt.steps.push(['room', next()]);
  else if (a === '--word') opt.word = next();
  else if (a === '--at') opt.steps.push(['at', next().split(',').map(Number)]);
  else if (a === '--eval') opt.steps.push(['eval', next()]);
  else if (a === '--tod') opt.tod = +next();
  else if (a === '--weather') opt.weather = next();
  else if (a === '--views') opt.views = JSON.parse(next());
  else if (a === '--compare') opt.compare = args[k + 1] && !args[k + 1].startsWith('--') ? next() : 'HEAD';
  else if (a === '--crop') opt.crop = next().split(',').map(Number);
  else if (a === '--size') opt.size = next();
  else if (a === '--dump') opt.dump = next().split(',').map(Number);
  else { console.error('unknown option ' + a); process.exit(2); }
}
if (!opt.out) { console.error('--out is required'); process.exit(2); }
const [W, H] = opt.size.split('x').map(Number);
const repo = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

async function render(dir) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(pathToFileURL(path.join(dir, 'ascii-city.html')).href);
    await page.waitForFunction(() => typeof worldReady !== 'undefined' && worldReady, null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1500);
    await page.evaluate(({ steps, word }) => {
      GLP_SOFT = true; GLP_OFF = false;
      window.shot = {
        openSpot(x, y, nx, ny, dist) { // open ground about dist from (x,y), on its (nx,ny) side, sweeping across it
          const tx = -ny, ty = nx;
          for (let n = Math.min(2.5, dist); n <= dist; n += 0.25) for (const sg of [1, -1]) {
            const al = Math.sqrt(Math.max(0, dist * dist - n * n)), qx = x + nx * n + tx * al * sg, qy = y + ny * n + ty * al * sg;
            if (map[idx(Math.floor(qx), Math.floor(qy))] === 0) return [qx, qy];
          }
          return null;
        },
        look(x, y) { a = Math.atan2(y - py, x - px); },
      };
      for (const [kind, v] of steps) {
        if (kind === 'place') { const p = devPlaces().find(([, label]) => new RegExp(v, 'i').test(label)); if (!p) throw new Error('no devPlaces entry matching ' + v); p[2](); }
        else if (kind === 'room') enterRoom(v, { word: word || v.toUpperCase(), ret: [px, py, Math.PI / 2] }, [ (ROOM_DEFS[v]?.spawn || [2, 2])[0], (ROOM_DEFS[v]?.spawn || [2, 2])[1], 0 ]);
        else if (kind === 'at') { const [x, y, aa, p] = v; px = x; py = y; if (aa != null) a = aa; if (p != null) pitch = p; }
        else if (kind === 'eval') (0, eval)(v);
      }
    }, { steps: opt.steps, word: opt.word });
    await page.evaluate(({ t, w }) => {
      tod = t; weather = w;
      if (typeof rain === 'number') rain = w === 'rain' ? 1 : 0;
      if (typeof snow === 'number') snow = w === 'snow' ? 1 : 0;
      if (typeof wet === 'number') wet = w === 'rain' ? 1 : wet;
    }, { t: opt.tod, w: opt.weather });
    await page.waitForTimeout(800);
    const views = opt.views || [null], shots = [];
    for (const v of views) {
      const r = await page.evaluate(({ v, dump }) => {
        if (Array.isArray(v)) { const [x, y, aa, p] = v; px = x; py = y; if (aa != null) a = aa; if (p != null) pitch = p; }
        else if (v && v.eval) (0, eval)(v.eval);
        paused = true; render(0); render(0);
        const url = frameCanvas().toDataURL();
        let grid = null;
        if (dump) { const [r0, r1, c0, c1] = dump; grid = [];
          for (let r = r0; r <= r1; r++) { let s = '', z = ''; for (let c = c0; c <= c1; c++) { const i = r * cols + c; s += CH[i] || ' '; z += (ZB[i] > 1e6 ? '  inf' : ZB[i].toFixed(1).padStart(5)); } grid.push(String(r).padStart(3) + ' |' + s + '| ' + z); } }
        paused = false;
        return { url, grid, cam: [px, py, a, pitch], mode, cols, rows };
      }, { v, dump: opt.dump });
      shots.push(r);
    }
    if (errors.length) console.error('page errors:', errors.slice(0, 5));
    return shots;
  } finally { await browser.close(); }
}

async function writeImages(pairs) { // pairs: [[beforeDataURL|null, afterDataURL, outPath]]
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const [before, after, out] of pairs) {
      const png = await page.evaluate(async ({ before, after, crop }) => {
        const load = u => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.src = u; });
        const ims = await Promise.all([before, after].filter(Boolean).map(load));
        const w0 = ims[0].width, h0 = ims[0].height, [x0, y0, x1, y1] = crop || [0, 0, 1, 1];
        const sx = Math.round(x0 * w0), sy = Math.round(y0 * h0), sw = Math.round((x1 - x0) * w0), sh = Math.round((y1 - y0) * h0), gap = ims.length > 1 ? 8 : 0;
        const c = document.createElement('canvas'); c.width = sw * ims.length + gap * (ims.length - 1); c.height = sh;
        const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
        ims.forEach((im, k) => g.drawImage(im, sx, sy, sw, sh, k * (sw + gap), 0, sw, sh));
        return c.toDataURL('image/png');
      }, { before, after, crop: opt.crop });
      fs.writeFileSync(out, Buffer.from(png.split(',')[1], 'base64'));
      console.log('wrote ' + out);
    }
  } finally { await browser.close(); }
}

(async () => {
  execFileSync('node', ['tools/build-city.cjs'], { cwd: repo, stdio: 'ignore' });
  const after = await render(repo);
  let before = null, tmp = null;
  if (opt.compare) {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'city-ref-'));
    try {
      execFileSync('git', ['worktree', 'add', '--detach', tmp, opt.compare], { cwd: repo, stdio: 'ignore' });
      execFileSync('node', ['tools/build-city.cjs'], { cwd: tmp, stdio: 'ignore' });
      before = await render(tmp);
    } finally {
      try { execFileSync('git', ['worktree', 'remove', '--force', tmp], { cwd: repo, stdio: 'ignore' }); } catch {}
    }
  }
  const multi = after.length > 1, pairs = [];
  after.forEach((s, k) => {
    const suffix = multi ? '-' + k : '';
    pairs.push([null, s.url, `${opt.out}${suffix}.png`]);
    if (before) pairs.push([before[k].url, s.url, `${opt.out}-cmp${suffix}.png`]);
    console.log(`view ${k}: mode ${s.mode}, camera [${s.cam.map(v => +v.toFixed(3)).join(', ')}], grid ${s.cols}x${s.rows}`);
    if (s.grid) console.log((before ? 'after:\n' : '') + s.grid.join('\n'));
    if (before && before[k].grid) console.log('before:\n' + before[k].grid.join('\n'));
  });
  await writeImages(pairs);
})().catch(e => { console.error(e.message || e); process.exit(1); });
