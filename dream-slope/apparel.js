// The old mountain team's kit. The bag, helmet and shell all carry the same sunset.
// Reuse free rectangles of the trousers' sheet. No extra texture or material per rider.
import * as THREE from './three.module.min.js';
import { AT, SHEET, SEW, TAU, clamp } from './clothes.js';

const ink = '#182039', snow = '#fff7d9', fire = '#f4403c', gold = '#ffc345', lilac = '#9579cb';
const fill = (c, col) => { c.fillStyle = col; c.fill(); };
const shape = (c, col, pts) => { SEW.path(c, pts, true); fill(c, col); };
const disk = (c, col, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); fill(c, col); };
const line = (c, col, w, pts) => { SEW.path(c, pts); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };

function summit(c, h, x, y, r) {
  c.save(); c.translate(x, y); c.scale(r, r);
  disk(c, ink, 0, .04, 1.06); disk(c, snow, 0, 0, 1);
  c.beginPath(); c.arc(0, 0, .91, 0, TAU); c.clip();
  disk(c, ink, 0, 0, 1); disk(c, gold, 0, -.1, .68);
  for (let j = 0; j < 4; j++) SEW.fill(c, fire, -1, -.36 + j * .17, 2, .06 + j * .03);
  shape(c, lilac, [[-1, .2], [-.5, -.18], [-.1, .22], [.53, -.1], [1, .26], [1, 1], [-1, 1]]);
  shape(c, ink, [[-1, .77], [.06, -.51], [1, .65], [1, 1], [-1, 1]]);
  shape(c, snow, [[-.72, .49], [.06, -.51], [.51, .07], [.2, -.06], [.22, .22], [-.04, -.07], [-.19, .23], [-.22, .08]]);
  for (let j = 0; j < 2; j++) line(c, j ? fire : snow, .07, [[-.68, .52 + j * .15], [-.05, .22 + j * .26], [.72, .55 + j * .15]]);
  c.restore();
  disk(h, SEW.gray(-.6), x, y, r * 1.06); disk(h, SEW.gray(.7), x, y, r); disk(h, SEW.gray(.35), x, y, r * .91);
}

// Baked dark and light folds still show when the normal detail is smaller than a pixel.
function wrinkles(c, h, W, H, centres) {
  for (const y of centres) for (let j = 0; j < 7; j++) {
    const x = j * W / 7, v = y + Math.sin(j * 12.53 + y) * 15;
    const path = [[x - W / 6, v], [x, v + Math.cos(j + y) * 22, x + W / 6, v - 9]];
    line(c, 'rgba(30,12,49,.09)', 10, path); line(h, SEW.gray(-.18), 6, path);
    c.save(); c.translate(0, -6); line(c, 'rgba(255,255,255,.22)', 4, path); c.restore();
  }
}
export function paintRider(cl) {
  cl.on('boot', (c, h, W, H) => { // back panel of the pack. Vertical centre corresponds to y=.12.
    SEW.fill(c, '#bd3533', 0, 0, W, H);
    for (const s of [-1, 1]) {
      const x = W / 2 + s * 138;
      SEW.fill(c, '#701e2f', x - 27, 0, 54, H);
      SEW.seam(c, h, [[x - s * 27, 0], [x - s * 27, H]], { stitch: gold });
    }
    for (const [y, col, w] of [[103, gold, 14], [117, snow, 7], [124, ink, 18]]) SEW.fill(c, col, 0, y, W, w);
    wrinkles(c, h, W, H, [42, 208]);
    c.save(); h.save(); c.scale(2, 1); h.scale(2, 1); summit(c, h, 128, 125, 63); c.restore(); h.restore();
  });
  cl.on('hat', (c, h, W, H) => {
    SEW.fill(c, snow, 0, 0, W, H);
    for (const [x, w, col] of [[149, 70, ink], [163, 21, gold], [184, 24, fire], [230, 10, ink]])
      shape(c, col, [[x, 0], [x + w, 0], [x + w - 125, H], [x - 125, H]]);
    summit(c, h, 260, 97, 45);
  });
  cl.on('sleeve', (c, h, W, H) => {
    for (const [v, w, col] of [[84, 37, ink], [120, 8, fire], [132, 4, ink], [298, 34, '#363445'], [334, 5, '#463c56']])
      shape(c, col, [[0, v], [W, v + 28], [W, v + 28 + w], [0, v + w]]);
    for (const x of [75, 416]) SEW.seam(c, h, [[x, 0], [x + 40, H]], { w: 5, stitch: '#ffefd2' });
    wrinkles(c, h, W, H, [42, 213, 241, 370]);
  });
  cl.on('under', (c, h, W, H) => {
    // Woven diamonds in the scarf.
    for (let x = 0; x <= W; x += 64) {
      shape(c, '#844466', [[x - 28, 80], [x, 5], [x + 28, 80], [x, 155]]);
      shape(c, snow, [[x - 16, 80], [x, 37], [x + 16, 80], [x, 123]]);
    }
    for (const y of [11, H - 11]) SEW.fill(c, ink, 0, y, W, 6);
  });
  cl.on('hips', (c, h, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H);
    for (const [y, col] of [[0, '#1a1543'], [.38, '#7653b6'], [.56, '#ff9264'], [.63, '#ffcf7a'], [.65, '#622e6d'], [1, '#27224e']]) g.addColorStop(y, col);
    SEW.fill(c, g, 0, 0, W, H);
    shape(c, '#31234f', [[0, 78], [62, 51], [160, 103], [294, 69], [408, 106], [512, 72], [512, 155], [0, 155]]);
    for (const [x, w] of [[115, 32], [165, 11], [404, 18]]) line(c, '#fff7e8bb', w, [[x + 56, 8], [x, 92]]);
  });
  cl.on('leg', (c, h, W, H) => {
    const x = W * .25;
    SEW.fill(c, '#433953', x - 14, 0, 28, H);
    SEW.fill(c, '#ffb952', x - 9, 0, 8, H);
    SEW.fill(c, '#f1eada', x + 3, 0, 6, H);
    wrinkles(c, h, W, H, [310, 369, 574, 631]);
  });
  return cl;
}

const HEAD = 2, CHEST = 1;
export function styleRider(P, outfit, g, source, kinds) {
  const { position, uv, color, skin } = g.attributes;
  function print(i, region, u, v, fullColour = false) {
    const [x, y, w, h] = AT[region];
    uv.setXY(i, 2 + (x + 3 + clamp(u) * (w - 6)) / SHEET[0], 1 - (y + 3 + clamp(v) * (h - 6)) / SHEET[1]);
    if (fullColour) { const light = source.getY(i); color.setXYZ(i, light, light, light); }
  }
  for (let i = 0; i < source.count; i++) {
    const kind = kinds[source.getX(i)], x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    if (kind === 'pack2') print(i, 'boot', .5 + z / .23, (.238 - y) / .23, true);
    else if (kind === 'helmet') print(i, 'hat', .5 + x / .29, (.33 - y) / .16, true);
    else if (kind === 'lens') print(i, 'hips', .5 + z / .18, (.234 - y) / .08, true);
    else if (kind === 'scarf') print(i, 'under', -y / .88, .5 + z / .15);
    else if (kind === 'coat' && skin.getX(i) >= 3) print(i, 'sleeve', .5 + x / .20, (.085 - y) / .63);
  }
  // Earpads with a coloured bezel. All these parts join the one skinned rider draw.
  const disc = (r, d, z, colour) => P.put(new THREE.CylinderGeometry(r, r, d, 16).rotateX(Math.PI / 2).translate(-.009, .122, z), [...colour, .42], [HEAD, HEAD, 0]);
  for (const s of [-1, 1]) {
    disc(.047, .026, s * .109, outfit.strap);
    disc(.040, .007, s * .124, outfit.trim);
    disc(.032, .009, s * .128, outfit.scarf);
    disc(.013, .005, s * .133, outfit.trim);
  }
  // A star inset in each ear cup, flush with the raised centre button.
  for (const s of [-1,1]) for (let j=0;j<4;j++) {
    const a = j*Math.PI/2;
    const g = new THREE.ConeGeometry(.008,.021,5).translate(0,.018,0)
      .rotateZ(a).translate(-.009,.122,s*.133);
    P.put(g,[...outfit.trim,.22],[HEAD,HEAD,0]);
  }
  // Chunky buckles on the compression straps, and a reinforced handle above the zip.
  for (const s of [-1, 1]) {
    const block = (w, h, x, tint) => P.put(new THREE.BoxGeometry(.012, h, w).translate(x, .188, .066 * s), [...tint, .32], [CHEST, CHEST, 0]);
    block(.037, .045, -.255, outfit.trim);
    block(.025, .028, -.258, outfit.strap);
    // Reflective chevrons across the pocket, readable from the chase camera.
    const tape = new THREE.BoxGeometry(.006,.012,.073).rotateX(-s*.33)
      .translate(-.258,.128,s*.034);
    P.put(tape,[...outfit.trim,.19],[CHEST,CHEST,0]);
  }
}
