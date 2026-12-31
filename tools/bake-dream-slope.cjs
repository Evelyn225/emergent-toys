// From the repo root, with the site served locally. Rebuild after changing the city,
// facade textures or bake shader. Only distant buildings use these two arrays.
const { chromium } = require('playwright');
const fs = require('node:fs');
const { gzipSync } = require('node:zlib');

function pack(pixels) {
  // At the first distant LOD an 80 m beam spans about 70 pixels at 1080p.
  // Store its first mip, with four bits per component, including lamp and snow masks.
  const packed = Buffer.alloc(pixels.length / 8);
  let i = 0;
  for (let base = 0; base < pixels.length; base += 256 * 256 * 4)
    for (let y = 0; y < 256; y += 2) for (let x = 0; x < 256; x += 2) {
      const a = base + (y * 256 + x) * 4;
      const nibble = k => Math.round((pixels[k] + pixels[k + 4] + pixels[k + 1024] + pixels[k + 1028]) / 68);
      packed[i++] = nibble(a) * 16 + nibble(a + 1);
      packed[i++] = nibble(a + 2) * 16 + nibble(a + 3);
    }
  return packed;
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage();
    page.on('console', m => { if (m.type() !== 'warning') console.log(m.text()); });
    await page.route('**/dream-slope.html', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
    await page.goto(new URL('/dream-slope.html', process.argv[2] || 'http://localhost:8066').href);
    await page.evaluate(async () => {
      const THREE = await import('./dream-slope/three.module.min.js');
      const { segment, VARIANTS } = await import('./dream-slope/city.js');
      const { U } = await import('./dream-slope/shaders.js');
      const { buildNoise, buildFacades } = await import('./dream-slope/textures.js');
      const { bakeTowns } = await import('./dream-slope/bake.js');
      const renderer = new THREE.WebGLRenderer({ antialias: false, stencil: false });
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
      const gl = renderer.getContext(), geo = {};
      U.uNoise.value = buildNoise();
      const { facade, relief } = await buildFacades(() => {});
      U.uFacade.value = facade;
      U.uRelief.value = relief;
      for (let w = 0; w < 3; w++) for (const k of ['h', 'v']) for (let v = 0; v < VARIANTS; v++)
        geo[`${w}${k}${v}0`] = segment(w, k, v, 0);
      window.layers = [];
      function capture(pass, layer, n) {
        const pixels = new Uint8Array(n * n * 4);
        gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        if (gl.getError() || gl.isContextLost()) throw Error('Cannot read town layer');
        layers[pass * 24 * VARIANTS + layer] = pixels;
      }
      for (const p of bakeTowns(renderer, geo, 2, undefined, capture)) console.log(Math.round(p * 100));
    });
    const data = [];
    for (let i = 0; i < await page.evaluate(() => layers.length); i++) {
      const b64 = await page.evaluate(i => {
        let s = '';
        for (let k = 0; k < layers[i].length; k += 8192) s += String.fromCharCode(...layers[i].subarray(k, k + 8192));
        return btoa(s);
      }, i);
      data.push(Buffer.from(b64, 'base64'));
    }
    fs.writeFileSync('dream-slope/towns.bin', gzipSync(pack(Buffer.concat(data)), { level: 9 }));
  } finally { await browser.close(); }
})();
