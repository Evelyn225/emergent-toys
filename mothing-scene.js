'use strict';
// Mothing's clearing: a sheet hung between two trees, under the real moon. No DOM.
//
// Everything is painted once into three layers of light: `moon` (the lantern off), `lamp` (what the lantern adds, in
// white, so one painting serves every lure) and `dawn`. A frame mixes the three, adds what moves (leaves, mist, moths,
// the lantern itself) and then cuts the tones down with an ordered dither.
const MothScene = (() => {
  const { clamp, speck, moonAt, ramp, C } = MothArt;
  const mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
    return mix(mix(speck(i, j), speck(i + 1, j), u), mix(speck(i, j + 1), speck(i + 1, j + 1), u), v);
  };
  const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.29 + noise(x * 4.3, y * 4.3 + 7) * 0.16;
  const MOONLIGHT = [0.30, 0.36, 0.62], DAWNLIGHT = [0.98, 0.74, 0.66];
  const SKY = 0, FAR = 1, NEAR = 2, SHEET = 3;       // what a pixel belongs to: mist and shadows ask

  // L: where the sheet, lantern and moon are (see mothing.html). turn: the moon's phase, 0 to 1. day: picks the clouds.
  function paint(w, h, L, turn, day) {
    const moon = new Uint8ClampedArray(w * h * 3), lamp = new Uint8ClampedArray(w * h * 3), dawn = new Uint8ClampedArray(w * h * 3), kind = new Uint8Array(w * h);
    const { x0, x1, y0, y1, cx, cy } = L, sw = x1 - x0, sh = y1 - y0, [mx, my, mr] = L.moon, seed = day % 512;
    const horizon = Math.round(mix(y0, y1, 0.74)), reach = Math.max(sw * 0.5, sh * 0.62), full = 1 - Math.abs(turn - 0.5) * 2;
    const night = 0.78 + 0.34 * full;                 // a full moon lights the clearing better than a new one
    // the lantern's strength at a point; facing is how squarely the surface looks at it
    const lit = (x, y, facing = 1) => facing * 1.2 / (1 + ((x - cx) ** 2 + ((y - cy) * 1.05) ** 2) / (reach * reach) * 2.6);
    // one pixel of something solid: its colour, how much moon and how much lantern falls on it
    function put(x, y, c, m, l, k = NEAR) {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const n = y * w + x, o = n * 3;
      for (let i = 0; i < 3; i++) {
        moon[o + i] = c[i] * MOONLIGHT[i] * m * night; lamp[o + i] = c[i] * l; dawn[o + i] = c[i] * DAWNLIGHT[i] * (0.35 + m * 0.62);
      }
      kind[n] = k;
    }
    function raw(x, y, a, b, k, l = 0) {              // sky and haze: their own light
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const n = y * w + x, o = n * 3;
      for (let i = 0; i < 3; i++) { moon[o + i] = a[i]; dawn[o + i] = b[i]; lamp[o + i] = a[i] * l; }
      kind[n] = k;
    }

    // ---- sky: a gradient, the milky way, thin cloud with the moon behind it, stars
    const TOP = [9, 9, 30], LOW = [58, 52, 112], TOP_D = [44, 50, 104], LOW_D = [250, 172, 128];
    for (let y = 0; y <= horizon; y++) for (let x = 0; x < w; x++) {
      const t = y / horizon, md = Math.hypot(x - mx, y - my), halo = Math.exp(-md / (mr * 2.6)) * (0.25 + full * 0.75);
      let a = mix3(TOP, LOW, Math.pow(t, 1.5)), b = mix3(TOP_D, LOW_D, Math.pow(t, 1.25));
      const across = (x * 0.42 + y - h * 0.42) / (h * 0.17), way = Math.exp(-across * across) * (0.35 + fbm(x / 26 + 40, y / 20) * 1.1) * (1 - full * 0.45);
      const rift = ease((fbm(x / 17 + 9, y / 12 + 3) - 0.5) * 5) * Math.exp(-across * across * 5);
      a = mix3(a, [104, 92, 158], clamp(way * 0.62 - rift * 0.34, 0, 0.6));
      const s = speck(x + seed, y * 3), big = speck(x * 7, y + seed);
      if (s > 0.9955 - way * 0.008) a = mix3(a, big > 0.6 ? [255, 236, 210] : [205, 220, 255], (s > 0.9985 ? 1 : 0.35 + big * 0.4) * (1 - t * 0.6));
      a = [a[0] + 74 * halo, a[1] + 78 * halo, a[2] + 96 * halo];
      const mo = moonAt(x + 0.5 - mx, y + 0.5 - my, mr, turn);
      if (mo) {
        const rough = (fbm(x / 4 + 3, y / 4) - 0.5) * 34, v = 196 + mo[1] * 26 + rough;
        a = mo[0] ? [v, v * 0.985, Math.min(255, v * 1.03 + 10)] : mix3(a, [44, 42, 78], 0.75);
        b = mix3(b, [250, 236, 226], mo[0] ? 0.7 : 0.05);
      }
      const cl = ease((fbm(x / 58 + seed, y / 13 + seed * 0.7) - 0.53) * 4.6) * ease(t * 5) * 0.8, rim = ease((fbm(x / 58 + seed, (y - 3) / 13 + seed * 0.7) - 0.53) * 4.6);
      const edge = clamp(cl - rim * 0.8, 0, 1);
      a = mix3(a, [38 + 92 * halo + edge * 46, 36 + 92 * halo + edge * 46, 82 + 96 * halo + edge * 52], cl * 0.78);
      b = mix3(b, mix3([140, 86, 120], [255, 214, 170], clamp(edge * 1.6 + 0.2, 0, 1)), cl * 0.7);
      raw(x, y, a, b, SKY);
    }

    // ---- two ranges of hills, each face lit or not by where the moon stands
    for (const [k, base, tall, scale, c, d] of [[1, 0.44, 0.24, 74, [50, 50, 104], [178, 122, 140]], [2, 0.64, 0.17, 46, [34, 38, 82], [122, 86, 118]]]) {
      const top = x => { const n = fbm(x / scale + k * 31, 4), r = 1 - Math.abs(noise(x / (scale * 0.42) + k * 7, 9) - 0.5) * 2; return horizon * (base - tall * (n * 0.62 + r * 0.5 - 0.35)) + (noise(x / 3, k) - 0.5) * 2.4; };
      for (let x = 0; x < w; x++) {
        const y = top(x), slope = top(x + 2) - top(x - 2), side = clamp((mx - x) / 50, -1, 1);
        for (let j = Math.max(0, Math.round(y)); j <= horizon; j++) {
          const deep = (j - y) / (horizon * 0.3), ridge = fbm((x + (j - y) * side * 0.6) / 8, (j - y) / 15 + k * 5) - 0.5;
          const f = 1 + clamp(slope * side * 0.06, -0.24, 0.3) * (1 - deep) + ridge * 0.75 * (1 - deep * 0.5), haze = ease(deep * 0.9);
          raw(x, j, mix3(c.map(v => v * f), [62, 60, 120], haze * 0.72), mix3(d.map(v => v * f), [236, 172, 146], haze * 0.62), FAR);
        }
      }
    }

    // ---- the forest: rows of firs, paler and smaller the further back they stand
    function fir(x, foot, tall, c, m, l, haze) {
      const wide = tall * 0.21, id = Math.round(x * 7), side = Math.sign(mx - x) || 1;
      for (let j = 0; j < tall; j++) {
        const t = j / tall, tier = (t * (6 + tall / 22)) % 1, half = (wide * Math.pow(t, 0.86)) * (0.5 + 0.62 * tier) + 0.5, y = foot - tall + j;
        const ragged = half * (0.86 + speck(id, j) * 0.32);
        for (let i = -Math.ceil(ragged); i <= ragged; i++) {
          if (Math.abs(i) > ragged) continue;
          const u = i / (half + 1), needle = speck(id + i, j * 3), tip = tier < 0.24 ? 0.32 : 0;
          const f = m * (0.62 + tip + u * side * 0.42 + (needle - 0.5) * 0.55 - (tier > 0.8 ? 0.22 : 0));
          const X = Math.round(x + i), Y = Math.round(y + Math.abs(u) * 2.4), warm = lit(X, Y, l) * (0.5 + needle * 0.6 + tip);
          put(X, Y, c, f, warm, FAR);
          if (haze && X >= 0 && Y >= 0 && X < w && Y < h) {
            const o = (Y * w + X) * 3;
            for (let q = 0; q < 3; q++) { moon[o + q] = mix(moon[o + q], [58, 58, 112][q], haze * (0.55 + t * 0.6)); dawn[o + q] = mix(dawn[o + q], [226, 164, 146][q], haze * (0.5 + t * 0.7)); }
          }
        }
      }
    }
    for (const [row, gap, lo, hi, c, m, l, haze, foot] of [
      [1, 8, 0.15, 0.13, [66, 92, 104], 1.2, 0, 0.56, -5], [2, 12, 0.22, 0.2, [50, 88, 86], 1.12, 0.05, 0.3, -2], [3, 19, 0.3, 0.3, [38, 78, 66], 1, 0.16, 0.06, 2]
    ]) for (let n = -1; n < w / gap + 1; n++) {
      if (speck(n, row * 5) > 0.9) continue;
      fir((n + 0.15 + speck(n, row) * 0.7) * gap, horizon + foot + speck(n, row + 20) * 3, sh * (lo + speck(n, row + 40) * hi), c, m, l, haze);
    }

    // ---- the ground, planted blade by blade from the back to the front
    for (let y = horizon - 1; y < h; y++) for (let x = 0; x < w; x++) {
      const n = fbm(x / 13, y / 5);
      put(x, y, mix3([34, 52, 38], [62, 74, 44], n), 0.5 + n * 0.4, lit(x, y, 0.95), NEAR);
    }
    const under = y => (y - horizon) / Math.max(1, h - horizon);
    function blade(x, y, tall, lean, c, m, l) {
      for (let k = 0; k <= tall; k++) { const t = k / tall; put(x + lean * t * t * tall, y - k, c, m * (0.3 + t * 0.95), l * (0.25 + t), NEAR); }
    }
    function grass(from, to, thick, skip) {
      for (let y = from; y < to; y++) for (let k = 0; k < w * thick; k++) {
        const x = speck(k, y * 3) * w, r = speck(k + 7, y * 5), near = under(y);
        if (skip && skip(x, y)) continue;
        const patch = fbm(x / 30, y / 9), c = r > 0.93 ? [150, 142, 88] : mix3([48, 88, 50], [104, 132, 62], clamp(patch * 1.6 - 0.35 + (r - 0.5) * 0.4, 0, 1));
        blade(x, y, 2 + (1.5 + 8 * near) * (0.4 + r * 0.9), (speck(k, y + 9) - 0.5) * 1.1, c, 0.8 + patch * 1.05, lit(x, y, 1.9 + r * 1.3));
      }
    }
    grass(horizon, h, 0.1);

    // ---- the two trees and the bough between them
    const wood = [122, 92, 74], mossy = [86, 118, 58], tufts = [], bough = [];
    function bark(x, y, u, along, shade = 1) {        // u: across the limb, -1 to 1
      const plate = fbm(u * 3.4 + Math.sin(along * 0.05) * 0.5 + 20, along * 0.075), crack = Math.abs(noise(u * 5.2 + fbm(3, along / 17) * 2, along * 0.1) - 0.5);
      const round = Math.sqrt(Math.max(0, 1 - u * u)), toMoon = 0.42 + 0.6 * clamp(round * 0.45 + u * Math.sign(mx - x) * 0.75, 0, 1);
      const f = (0.45 + plate * 0.95) * (crack < 0.06 ? 0.35 : crack < 0.11 ? 0.75 : 1) * shade, moss = ease((fbm(x / 9 + 60, y / 13) - 0.52) * 7) * 0.85;
      const c = mix3(wood, mossy, moss);
      put(x, y, c, f * toMoon * 1.05, lit(x, y, 1.7) * f * clamp(0.16 + round * 0.3 + u * Math.sign(cx - x) * 0.95, 0.04, 1.15), NEAR);
    }
    function trunk(at, foot, top, thick, lean, k) {
      const mid = y => { const t = (foot - y) / (foot - top); return at + lean * t * t + Math.sin(t * 5 + k) * thick * 0.13; };
      for (let y = Math.round(top); y < foot + thick * 0.3; y++) {
        const t = clamp((foot - y) / (foot - top), 0, 1), flare = Math.pow(1 - t, 11), m = mid(y);
        for (let x = Math.floor(m - thick * 2); x <= m + thick * 2; x++) {
          const root = flare * (0.75 + 0.8 * Math.pow(Math.abs(Math.sin((x - m) / thick * 3.4 + k)), 2)), half = thick * (0.5 - 0.13 * t) + thick * root, u = (x - m) / half;
          if (Math.abs(u) > 1 || y > foot + thick * 0.24 * (1 - Math.abs(u)) + speck(x, k) * 2) continue;
          bark(x, y, u, y + k * 40);
        }
      }
      return mid;
    }
    function limb(x, y, a, len, w0, w1, bend, keep) {
      for (let i = 0; i <= len; i++) {
        const t = i / len, half = Math.max(0.6, mix(w0, w1, t) / 2), nx = -Math.sin(a), ny = Math.cos(a);
        for (let q = -Math.ceil(half); q <= half; q += 0.5) if (Math.abs(q) <= half) bark(x + nx * q, y + ny * q, q / (half + 0.3), i + 300, q < 0 ? 1.15 : 0.8);
        if (keep) keep.push([x, y, half]);
        a += bend / len + Math.sin(i * 0.11 + w0) * 0.011; x += Math.cos(a); y += Math.sin(a);
      }
      return [x, y];
    }
    const thick = clamp(sw * 0.1, 15, 40), tl = x0 - thick * 0.72, tr = x1 + thick * 0.66, by = L.bough;
    trunk(tr, y1 + 5, -6, thick * 0.78, thick * 0.35, 2);
    trunk(tl, y1 + 8, -6, thick, -thick * 0.3, 1);
    limb(tl, by + thick * 0.7, -0.42, sw * 0.34, thick * 0.52, thick * 0.32, 0.47, bough);
    const joint = bough[bough.length - 1];
    limb(joint[0], joint[1], 0.03, x1 + thick * 0.2 - joint[0], thick * 0.32, thick * 0.12, 0.05, bough);
    for (const [t, a, len] of [[0.12, -1.25, 0.16], [0.3, -0.95, 0.14], [0.47, -1.1, 0.12], [0.62, -0.7, 0.13], [0.8, -0.95, 0.1]]) {
      const b = bough[Math.floor(t * bough.length)], end = limb(b[0], b[1], a, sw * len, Math.max(2, thick * 0.12), 1, 0.35);
      tufts.push([end[0], end[1], 1]);
    }
    const column = new Map(bough.map(b => [Math.round(b[0]), b]));
    const boughAt = x => { x = Math.round(x); for (let d = 0; d < 90; d++) { const b = column.get(x - d) || column.get(x + d); if (b) return b; } return x < cx ? bough[0] : bough[bough.length - 1]; };

    // ---- the sheet: pegged to a rope, creased from the drawer, resting on the grass
    const pins = [0, 0.24, 0.5, 0.76, 1], ropeY = u => y0 - 3 + Math.sin(u * Math.PI) * 4;
    const rope = (xa, ya, xb, yb, sag) => { for (let x = Math.round(xa); x <= xb; x++) { const u = (x - xa) / (xb - xa), y = mix(ya, yb, u) + Math.sin(u * Math.PI) * sag; put(x, y, [196, 172, 130], x % 3 ? 0.9 : 0.5, lit(x, y, x % 3 ? 0.9 : 0.5)); put(x, y + 1, [120, 98, 70], 0.5, lit(x, y, 0.4)); } };
    const cloth = new Float32Array(sw + 2);           // the lowest row of the sheet in each column
    const fold = (u, v) => Math.sin(u * 21 + Math.sin(v * 2.4) * 1.1) * 0.5 + Math.sin(u * 47 + v * 3) * 0.22 * v + Math.sin(u * 9 - v * 2) * 0.35;
    for (let i = 0; i < sw; i++) {
      const u = i / (sw - 1), x = x0 + i;
      let p = 0; while (p < 3 && u > pins[p + 1]) p++;
      const f = (u - pins[p]) / (pins[p + 1] - pins[p]), top = ropeY(u) + 1 + Math.sin(f * Math.PI) * 4.5, hem = y1 - 2 + Math.sin(u * 23) * 1.4 + Math.sin(u * 7) * 1.6;
      cloth[i] = hem;
      for (let y = Math.round(top); y < hem; y++) {
        const v = (y - top) / (hem - top), e = 1 / sw, slope = (fold(u + e, v) - fold(u - e, v)) * sw * 0.0062 * (0.5 + v * 0.8), tug = Math.sin(f * Math.PI * 2) * Math.exp(-v * 9) * 0.16;
        const d = Math.hypot(x - cx, (y - cy) * 0.94) / reach, up = Math.abs(Math.atan2(x - cx, cy - y)), cap = 1 - 0.34 * (1 - ease((up - 0.28) / 0.3)) * clamp(d * 5, 0, 1);
        let l = 1.12 / (1 + d * d * 2.5) * cap * (1 + slope * clamp((cx - x) / reach * 2.4, -1.2, 1.2)), m = 1.16 - v * 0.34 + slope * 0.85 + tug;
        const crease = Math.min(Math.abs(u - 0.333), Math.abs(u - 0.667)) * sw < 0.6 || Math.abs(v - 0.5) * sh < 0.6, stitch = Math.min(i, sw - 1 - i, y - top, hem - y);
        let c = [238, 231, 236];
        if (crease) { l *= 0.93; m *= 0.93; }
        if ((x + y) & 1) { l *= 0.985; m *= 0.98; }
        if (stitch > 3 && stitch <= 4 && (x + y) % 4) { l *= 0.86; m *= 0.86; }
        if (stitch < 1) { l *= 0.72; m *= 0.78; }
        const pu = i - sw * 0.84, pv = y - (y1 - sh * 0.13);    // a patch
        if (Math.abs(pu) < 9 && Math.abs(pv) < 8) c = Math.abs(pu) > 7.4 || Math.abs(pv) > 6.4 ? ((x + y) & 1 ? [120, 96, 120] : [226, 200, 196]) : (Math.floor(pu / 3 + 9) + Math.floor(pv / 3 + 9)) % 2 ? [226, 178, 178] : [236, 206, 196];
        const grime = ease((v - 0.86) * 6) * fbm(x / 7, y / 4); c = mix3(c, [150, 140, 116], grime * 0.55);
        put(x, y, c, m, l, SHEET);
      }
    }
    for (const u of pins) {                           // pegs
      const x = Math.round(x0 + u * (sw - 1)), y = Math.round(ropeY(u));
      for (let j = -3; j < 7; j++) for (let i = -1; i < 2; i++) put(x + i, y + j, j === 1 ? [90, 90, 100] : [206, 160, 98], i ? 0.8 : 1.2, lit(x, y, i ? 0.7 : 1), NEAR);
    }
    rope(tl + thick * 0.2, y0 - 9, x0, ropeY(0), 1); rope(x0, ropeY(0), x1 - 1, ropeY(1), 4); rope(x1 - 1, ropeY(1), tr, y0 - 9, 1);
    for (const [t, half] of [[tl, thick * 0.5], [tr, thick * 0.4]]) for (let j = -1; j < 5; j++) for (let i = -half; i < half; i++) {   // the rope round each trunk
      const x = t + i + (t < cx ? -thick * 0.18 : thick * 0.18), y = y0 - 10 + j + (i / half) ** 2 * -2; if (j % 3 !== 2) put(x, y, [196, 172, 130], (i + j) % 3 ? 0.8 : 0.45, lit(x, y, 0.6 * (0.4 + 0.6 * (i * Math.sign(cx - t) / half * 0.5 + 0.5))));
    }

    // ---- around its foot: a shadow, then grass in front of the hem, ferns, flowers and mushrooms
    for (let y = y1 - 1; y < Math.min(h, y1 + 6); y++) for (let x = x0 - 3; x < x1 + 3; x++) if (x >= 0 && x < w && y >= 0) { const o = (y * w + x) * 3; for (let q = 0; q < 3; q++) { moon[o + q] *= 0.6; lamp[o + q] *= 0.7; dawn[o + q] *= 0.75; } }
    grass(Math.max(horizon, y1 - 1), h, 0.085);
    function fern(x, y, size, c) {
      for (let f = 0; f < 7; f++) {
        let a = -Math.PI / 2 + (f - 3) * 0.42 + (speck(x, f) - 0.5) * 0.2, px = x, py = y; const len = size * (1 - Math.abs(f - 3) * 0.09), turnBy = (f - 3) * 0.028;
        for (let i = 0; i < len; i++) {
          const t = i / len, leaf = Math.sin(Math.min(1, t * 1.5 + 0.12) * Math.PI * 0.8) * size * 0.2 * (i % 2 ? 1 : 0.35);
          for (let q = -Math.round(leaf); q <= leaf; q++) put(px - Math.sin(a) * q + Math.cos(a) * -Math.abs(q) * -0.4, py + Math.cos(a) * q + Math.abs(q) * 0.2, c, q ? 0.62 + t * 0.6 + (q > 0 ? 0.2 : 0) : 0.4, lit(px, py, q ? 1 + t : 0.5));
          px += Math.cos(a); py += Math.sin(a); a += turnBy;
        }
      }
    }
    function cap(x, y, r, c) {                        // a mushroom
      for (let j = 0; j < r * 1.7; j++) for (let i = -r * 0.32; i <= r * 0.32; i++) put(x + i, y - j, [226, 210, 186], 0.9, lit(x, y, 0.7 + i * Math.sign(cx - x) * 0.12));
      for (let j = 0; j <= r; j++) { const half = r * Math.sqrt(1 - (j / (r + 0.5)) ** 2); for (let i = -half; i <= half; i++) put(x + i, y - r * 1.5 - j, speck(x + Math.round(i / 1.6), j >> 1) > 0.78 && j > 0 ? [250, 236, 220] : c, 0.7 + j / r * 0.6, lit(x, y, 0.75 + i / r * Math.sign(cx - x) * 0.35)); }
    }
    const deep = h - y1, F = clamp(sh * 0.12, 13, 30);
    for (const [u, v, s] of [[-0.13, 0.32, 1], [1.13, 0.3, 1.05], [-0.05, 0.9, 0.8], [1.24, 0.95, 1], [-0.32, 0.7, 1.15], [0.62, 1.25, 0.8]]) fern(Math.round(x0 + u * sw), y1 + 3 + v * deep * 0.5, F * s, [78, 138, 68]);
    for (const [u, v, r] of [[0.05, 0.16, 4], [0.085, 0.28, 2.6], [0.02, 0.3, 3], [0.93, 0.2, 3.4], [0.965, 0.32, 2.4]]) cap(Math.round(x0 + u * sw), Math.round(y1 + 5 + v * deep), r, [206, 74, 58]);
    for (let k = 0; k < w / 9; k++) {                 // small flowers, moonflower white and violet
      const x = speck(k, 77) * w, y = mix(y1 + 4, h, 0.12 + speck(k, 78) * 0.88), t = 3 + speck(k, 79) * 5, c = speck(k, 80) > 0.45 ? [236, 230, 250] : speck(k, 80) > 0.2 ? [176, 132, 232] : [244, 206, 110];
      blade(x, y, t, 0.1, [70, 112, 60], 0.9, lit(x, y, 0.7));
      for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + i, y - t + j, i || j ? c : [255, 214, 96], 1.25, lit(x, y, 0.95));
    }

    // ---- what you brought: a crate with the field guide open on it and a jar
    const gx = Math.round(x1 - sw * 0.03), gy = Math.round(y1 + Math.min(deep * 0.55, 26));
    if (sw > 200 && gx + 44 < w && deep > 20) {
      const box = [150, 108, 70];
      for (let j = 0; j < 25; j++) for (let i = 0; i < 48; i++) {
        const slat = j % 8, post = i < 4 || i > 43, grain = fbm(i / 9, j * 1.7), f = slat === 7 && !post ? 0.18 : (0.65 + grain * 0.6) * (post ? 1.12 : 1) * (slat === 0 ? 1.15 : 1);
        put(gx - 6 + i, gy - 24 + j, box, f * 0.8, lit(gx + i, gy, 1.5) * f * (1.2 - i / 60));
        if (post && slat === 3 && (i === 1 || i === 46)) put(gx - 6 + i, gy - 24 + j, [220, 220, 230], 1, 0.6);
      }
      for (let j = 0; j < 6; j++) for (let i = -j; i < 48 + j * 0.4 - 2; i++) put(gx - 4 + i, gy - 30 + j, box, 1 + (i % 11 ? 0 : -0.5), lit(gx + i, gy, 2) * (i % 11 ? 1 : 0.5));
      for (let i = -14; i <= 14; i++) {               // the guide
        const lift = Math.round(Math.sin(Math.abs(i) / 14 * Math.PI) * 2.4), x = gx + 13 + i;
        for (let j = 0; j < 7; j++) { const text = i && Math.abs(i) > 2 && Math.abs(i) < 12 && j % 2 === 1 && speck(i, j) > 0.25, y = gy - 27 - lift - j; put(x + (j >> 1), y, !i ? [150, 130, 110] : text ? (i < 0 ? [186, 110, 90] : [120, 112, 126]) : [246, 238, 214], text ? 0.8 : 1.25, lit(x, y, text ? 1 : 2)); }
        put(x, gy - 26 - lift, [130, 44, 52], 1, lit(x, gy, 0.7));
      }
      for (let j = 0; j < 19; j++) for (let i = -6; i <= 6; i++) {      // the jar: glass, a brass lid, a leaf inside
        const y = gy - 28 - j, x = gx + 36 + i, a = Math.abs(i);
        if (j > 15) { if (a < 6) put(x, y, [214, 166, 84], 0.8 + (i < 0 ? 0.35 : 0), lit(x, y, 0.8 - i * 0.05)); continue; }
        if (a === 6 && (j < 1 || j > 13)) continue;
        if (a > 5 || !j || j === 15) put(x, y, [186, 214, 226], 1.1, lit(x, y, 0.75)); else if (i === -3 && j > 3 && j < 13) put(x, y, [244, 252, 255], 1.6, lit(x, y, 1.3));
        else if (Math.abs(i - 1 - Math.sin(j * 0.5)) < 2.6 - Math.abs(j - 6) * 0.42) put(x, y, [110, 160, 74], 1, lit(x, y, 0.8)); else put(x, y, [92, 112, 124], 0.7, lit(x, y, 0.32));
      }
    }

    // ---- out-of-focus stalks right in front of us
    for (let k = 0; k < w / 3; k++) {
      const x = speck(k, 91) * w, r = speck(k, 92), t = (h - y1) * (0.2 + r * r * 0.4), lean = (speck(k, 93) - 0.5) * 1.1;
      for (let j = 0; j < t; j++) { const X = x + lean * j * j / t, wide = r > 0.6 && j < t * 0.7 ? 1 : 0; for (let i = 0; i <= wide; i++) put(X + i, h - 1 - j, [30, 50, 42], 0.34 + j / t * 0.2, lit(X, h - j, 0.09)); }
    }

    // ---- the air glows around the lantern
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = y * w + x; if (kind[n] === SHEET) continue;
      const g = 46 * Math.exp(-Math.hypot(x - cx, y - cy) / (reach * 0.42)), o = n * 3;
      lamp[o] += g; lamp[o + 1] += g; lamp[o + 2] += g;
    }

    // ---- leaves: a list, not a painting, because they move. Undersides face the lantern, tops face the moon.
    const spots = tufts.map(([x, y]) => [x, y, sw * 0.055]);
    const crown = (at, from, to, wide, n, k) => { for (let i = 0; i < n; i++) spots.push([at + (speck(i, k) - 0.5) * wide, mix(from, to, Math.pow(speck(i, k + 1), 1.4)), sw * (0.05 + speck(i, k + 2) * 0.05)]); };
    crown(tl - thick * 0.3, -8, by + thick * 0.5, thick * 4.6, 24, 101); crown(tr + thick * 0.3, -8, by + thick * 0.6, thick * 4.2, 22, 111);
    for (let i = 0; i < 26; i++) { const b = bough[Math.floor(speck(i, 121) * (bough.length - 1))]; spots.push([b[0], b[1] - thick * 0.1 - speck(i, 122) * b[1] * 0.9, sw * (0.035 + speck(i, 123) * 0.045)]); }
    const leaves = [], pick = (i, k) => speck(i, k);
    spots.forEach(([sx, sy, r], s) => {
      const far = speck(s, 131), count = Math.min(300, Math.round(r * r * 0.52));
      for (let i = 0; i < count; i++) {
        const q = Math.sqrt(pick(i, s * 5)), a = pick(i, s * 5 + 1) * 2 * Math.PI, u = Math.cos(a) * q, v = Math.sin(a) * q, x = sx + u * r * 1.4, y = sy + v * r * 0.85, z = pick(i, s * 5 + 2);
        if (y > boughAt(x)[1] + (Math.abs(x - cx) > sw * 0.47 ? thick * (0.9 + z * 1.6) : (speck(Math.round(x / 7), 141) - 0.35) * 13 * z) || x < -4 || x > w + 4 || y < -4 || Math.hypot(x - mx, y - my) < mr + 5 + z * 7) continue;
        const c = mix3([52, 112, 66], [132, 160, 76], z * 0.8 + far * 0.2), m = clamp(0.62 - v * 0.62 + u * Math.sign(mx - x) * 0.25 + (z - 0.5) * 0.5 + (far - 0.5) * 0.4, 0.14, 1.7), l = lit(x, y, 2.3) * clamp(0.5 + v * 0.55 + (z - 0.5) * 0.5 + (far - 0.5) * 0.4, 0.06, 1.2);
        leaves.push([far + z * 0.2, x, y, 1 + (pick(i, s * 5 + 3) * 3 | 0), pick(i, s * 5 + 4) * 6.28, c, m, l]);
      }
    });
    leaves.sort((a, b) => a[0] - b[0]);
    const n = leaves.length, leaf = { n, x: new Float32Array(n), y: new Float32Array(n), shape: new Uint8Array(n), phase: new Float32Array(n), moon: new Uint8ClampedArray(n * 3), lamp: new Uint8ClampedArray(n * 3), dawn: new Uint8ClampedArray(n * 3) };
    leaves.forEach(([, x, y, shape, phase, c, m, l], i) => {
      leaf.x[i] = x; leaf.y[i] = y; leaf.shape[i] = shape; leaf.phase[i] = phase;
      for (let q = 0; q < 3; q++) { leaf.moon[i * 3 + q] = c[q] * MOONLIGHT[q] * m * night; leaf.lamp[i * 3 + q] = c[q] * l; leaf.dawn[i * 3 + q] = c[q] * DAWNLIGHT[q] * (0.2 + m * 0.6); }
    });
    return { w, h, L, moon, lamp, dawn, kind, leaf, horizon, reach, boughAt };
  }

  // ---------- one frame ----------
  // The colour of each lure's light: how much of red, green and blue is left as it fades with distance. The exponents make
  // it near white at the lantern and deep in colour at the edge.
  const GLOW = { WARM: [[1.12, 0.8], [0.99, 1.25], [0.74, 2]], UV: [[0.93, 1.35], [0.84, 1.9], [1.16, 0.72]], SUGAR: [[0.95, 1.3], [1.06, 0.88], [0.66, 2]], OFF: [[0, 1], [0, 1], [0, 1]] };
  const curves = new Map();
  function curve(lure, glow) {                        // 256 steps of lamp light for each channel, at this moment's flicker
    const key = lure + Math.round(glow * 50);
    if (!curves.has(key)) curves.set(key, GLOW[lure].map(([k, e]) => Float32Array.from({ length: 256 }, (_, v) => Math.pow(v / 255, e) * 255 * k * Math.round(glow * 50) / 50)));
    return curves.get(key);
  }
  const SHAPES = [[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]]];
  const STEP = 15, CUT = [];                          // tones kept per channel, one table per place in the 4x4 grid
  for (let k = 0; k < 16; k++) {
    const t = (MothArt.dith(k & 3, k >> 2)), row = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) { const c = Math.pow(v / 255, 0.8) * 255, q = Math.floor(c / STEP + t) * STEP; row[v] = Math.pow(Math.min(1, q / 255), 1 / 0.8) * 255; }
    CUT.push(row);
  }
  // Fills out (RGBA). glow: 0 off to about 1. late: 0 night to 1 dawn. wind: seconds, or 0 to hold still.
  function mixDown(sc, out, lure, glow, late, wind) {
    const { w, h, moon, lamp, dawn, leaf, kind } = sc, [R, G, B] = curve(lure, glow * (1 - late * 0.5)), keep = (1 - late) * (1 - Math.min(1, glow) * 0.5);   // eyes adjust: by lantern light the moon looks dimmer
    for (let n = 0, i = 0, o = 0; n < w * h; n++, i += 3, o += 4) {
      out[o] = moon[i] * keep + dawn[i] * late + R[lamp[i]];
      out[o + 1] = moon[i + 1] * keep + dawn[i + 1] * late + G[lamp[i + 1]];
      out[o + 2] = moon[i + 2] * keep + dawn[i + 2] * late + B[lamp[i + 2]];
      out[o + 3] = 255;
    }
    // mist: two slow sheets of it lying in the trees
    const y0 = Math.round(sc.horizon - h * 0.13), y1 = Math.min(h, sc.horizon + 8), mist = late ? mix3([96, 96, 164], [255, 206, 176], late) : [96, 96, 164];
    const bump = new Float32Array(w);
    for (let y = Math.max(0, y0); y < y1; y++) {
      const v = (y - y0) / (y1 - y0), band = Math.sin(v * Math.PI) * 0.62, row = y >> 1;
      if (!(y & 1) || y === y0) for (let x = 0; x < w; x++) bump[x] = x & 3 ? bump[x - 1] : noise((x + wind * 2.2) / 52, row / 5) * 0.6 + noise((x - wind * 1.3) / 27 + 50, row / 3.4) * 0.4;
      for (let x = 0; x < w; x++) {
        const n = y * w + x; if (kind[n] !== FAR && kind[n] !== SKY) continue;
        const a = band * clamp(bump[x] * 2 - 0.55, 0, 1), o = n * 4;
        out[o] += (mist[0] + R[lamp[n * 3]] - out[o]) * a; out[o + 1] += (mist[1] + G[lamp[n * 3 + 1]] - out[o + 1]) * a; out[o + 2] += (mist[2] - out[o + 2]) * a;
      }
    }
    const gust = wind ? 0.6 + 0.4 * Math.sin(wind * 0.37) : 0;
    for (let i = 0; i < leaf.n; i++) {
      const p = leaf.phase[i], x = Math.round(leaf.x[i] + (wind ? Math.sin(wind * 1.1 + leaf.x[i] * 0.03 + p * 0.3) * 1.6 * gust + Math.sin(wind * 2.7 + p) * 0.5 : 0)), y = Math.round(leaf.y[i] + (wind ? Math.sin(wind * 1.7 + p) * 0.5 : 0));
      const k = i * 3, a = leaf.moon[k] * keep + leaf.dawn[k] * late + R[leaf.lamp[k]], d = leaf.moon[k + 1] * keep + leaf.dawn[k + 1] * late + G[leaf.lamp[k + 1]], e = leaf.moon[k + 2] * keep + leaf.dawn[k + 2] * late + B[leaf.lamp[k + 2]];
      for (const [u, v] of SHAPES[leaf.shape[i]]) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const o = (Y * w + X) * 4; out[o] = a; out[o + 1] = d; out[o + 2] = e; }
    }
  }
  function dither(sc, out) {
    const { w, h } = sc;
    for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) { const t = CUT[(y & 3) << 2 | x & 3]; out[o] = t[out[o]]; out[o + 1] = t[out[o + 1]]; out[o + 2] = t[out[o + 2]]; }
  }

  // ---------- the lantern ----------
  const BRASS = ramp('#1a0f0c #4a2a18 #8a5524 #c98f3c #f3cf7a #fff3c4'), IRON = ramp('#0b0a12 #1e1d2b #36354a #565570 #8584a2 #c4c4da');
  const GLASS = { WARM: ramp('#5a2508 #b85a17 #f09a1a #ffd35c #fff3b0 #fffff2'), SUGAR: ramp('#1f3a18 #47752a #8cb944 #cdea74 #f2ffc0 #fffff2'), OFF: ramp('#0f1220 #1b2034 #2a314c #3b4566 #5c6a90 #9fb0d4') };
  // Drawn after the dither so its own pixels stay clean. put(x, y, colour). k is its scale.
  function lantern(plot, x, y, lure, wind, k = 1) {
    const put = lure === 'OFF' ? (a, b, c) => plot(a, b, [c[0] * 0.42, c[1] * 0.46, c[2] * 0.72]) : plot;
    const on = lure !== 'OFF', tone = (r, v) => r[clamp(Math.floor(v), 0, 5)];
    if (lure === 'UV') {                              // a hooded tube
      const half = Math.round(30 * k);
      for (let j = -12; j < 7; j++) for (let i = -half - 4; i <= half + 4; i++) {
        const a = Math.abs(i);
        if (j < -3) { const wide = half - 4 + (j + 12) * 0.9; if (a <= wide) put(x + i, y + j, a > wide - 1 || j === -12 || j === -4 ? IRON[0] : tone(IRON, 3.6 - (j + 12) * 0.32 - i / half * 0.9 + (j === -11 ? 1 : 0))); }
        else if (a < half && a > half - 5) put(x + i, y + j, j === 6 || j === -3 || a === half - 1 ? IRON[0] : tone(IRON, 3 - Math.abs(j - 1) * 0.6));
        else if (a <= half - 5 && j > -2 && j < 6) put(x + i, y + j, j === -1 || j === 5 ? [150, 110, 250] : j === 0 || j === 4 ? [206, 182, 255] : [250, 244, 255]);
      }
      for (const s of [-1, 1]) for (let j = 0; j < 12; j++) put(x + s * (half - 6 - j * 1.1), y - 13 - j, IRON[j % 2 ? 4 : 2]);
      return;
    }
    const metal = BRASS, glass = GLASS[lure] || GLASS.OFF, S = v => v * k, flick = on && wind ? Math.sin(wind * 9) * 0.6 + Math.sin(wind * 23) * 0.4 : 0;
    for (let j = Math.round(S(-27)); j <= S(21); j++) for (let i = Math.round(S(-16)); i <= S(16); i++) {
      const u = i / k, v = j / k, a = Math.abs(u), side = u / 13;
      if (v < -17) {                                  // the handle and chimney cap
        const ring = Math.hypot(u, v + 21); if (Math.abs(ring - 4.6) < 0.8 / Math.min(1, k) && v < -18) put(x + i, y + j, metal[u < 0 ? 4 : 2]); if (v >= -18.6 && a < 4) put(x + i, y + j, metal[a > 3 ? 0 : 3]);
        continue;
      }
      if (v < -8) { const wide = 3.6 + Math.pow((v + 17) / 9, 0.75) * 9.4; if (a < wide) put(x + i, y + j, a > wide - 1 ? metal[0] : tone(metal, 3.4 - side * 1.8 - (v + 17) * 0.1 + ((v + 17 | 0) % 4 === 0 ? 1.1 : 0))); continue; }
      if (v < -6) { if (a < 14) put(x + i, y + j, a > 13 ? metal[0] : tone(metal, 4.4 - a * 0.16 - side)); continue; }
      if (v > 13) { const wide = v < 15.4 ? 14 : v < 19 ? 11.5 : 13; if (a < wide) put(x + i, y + j, a > wide - 1 || v > 20 ? metal[0] : tone(metal, 3.2 - side * 1.4 + (v < 14.6 || v > 18.8 ? 1.2 : 0))); continue; }
      const belly = 9.6 + Math.sin((v + 6) / 19 * Math.PI) * 2.8;
      if (Math.abs(a - 13) < 0.7 / Math.min(1, k)) { put(x + i, y + j, metal[on ? 3 : 2]); continue; }   // the cage
      if (a > belly) continue;
      const fx = u - flick * Math.max(0, (6 - v) / 14), flame = v > -5 && v < 10 ? Math.hypot(fx / (3.4 - Math.max(0, 4 - v) * 0.3), (v - 4.5) / (v < 4.5 ? 8.6 + flick : 5)) : 9;
      if (on && flame < 1) { put(x + i, y + j, flame < 0.5 ? glass[5] : glass[4]); continue; }
      if (v > 9 && a < 1.4) { put(x + i, y + j, metal[1]); continue; }
      const shine = u < -5.4 && u > -7.6 && v > -3 && v < 7;
      put(x + i, y + j, a > belly - 1 ? glass[on ? 1 : 2] : shine ? glass[5] : on ? tone(glass, 3.9 - Math.hypot(u, (v - 4) * 0.8) * 0.17) : tone(glass, 1.2 + (a > 7 ? 0.8 : 0) + (v < -2 ? 0.6 : 0)));
    }
  }

  // ---------- indoors: the wall ----------
  // R: { cases: [[x, y]...] the top left of each card, shelf: its y, win: [x, y, w, h], from: where the shelf starts, turn: the moon }.
  // Painted once, in final tones. The cards themselves are drawn over it by the page.
  const CASE = 9;                                     // the frame round a card
  function room(w, h, R) {
    const out = new Uint8ClampedArray(w * h * 4).fill(255), { cases, shelf, win, from, turn } = R, lampX = R.lamp, lampY = shelf - 40;
    const glow = (x, y) => { const d = Math.hypot(x - lampX, (y - lampY) * 1.1) / (Math.min(w, h * 1.4) * 0.5); return 1.25 / (1 + d * d * 2.4); };
    const put = (x, y, c, k = 1, own = 0) => {        // k: how much light it takes; own: how much it makes
      x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return;
      const l = glow(x, y) * k, o = (y * w + x) * 4; out[o] = c[0] * (0.2 + l * 0.94 + own); out[o + 1] = c[1] * (0.2 + l * 0.78 + own); out[o + 2] = c[2] * (0.34 + l * 0.5 + own); out[o + 3] = 255;
    };
    for (let i = 0; i < out.length; i += 4) { out[i] = 14; out[i + 1] = 9; out[i + 2] = 12; }     // gaps between boards
    const dim = (x, y, k) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const o = (y * w + x) * 4; out[o] *= k; out[o + 1] *= k; out[o + 2] *= k; };
    const oak = [150, 98, 60], dark = [92, 56, 40], rail = shelf + 12, floor = Math.max(rail + 30, h - Math.round(h * 0.07));
    const board = (x, y, wide, tall, c, k, along = 0) => { for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) { const a = along ? j : i, b = along ? i : j, g = fbm((x + a) / 26, (y + b) / 2.2 + x) - 0.5, ring = Math.abs(noise((x + a) / 40 + 7, (y + b) / 5) - 0.5) < 0.05 ? 0.82 : 1; put(x + i, y + j, c, k * (1 + g * 0.55) * ring * (b === 0 ? 1.3 : b === (along ? wide : tall) - 1 ? 0.6 : 1)); } };
    // wallpaper: ferns and small diamonds, in stripes
    for (let y = 0; y < rail; y++) for (let x = 0; x < w; x++) {
      const cell = Math.floor(x / 26), u = x - cell * 26 - 13, v = ((y + (cell & 1) * 22) % 44) - 22, stem = Math.sin(v * 0.14) * 3, side = Math.abs(u - stem), leaf = v > -15 && v < 13 && ((v + 30) % 5) < 2 && side < 7.5 - Math.abs(v) * 0.34 + ((v + 30) % 5), moon = Math.abs(u) + Math.abs(v + 19) < 2.5;
      const c = moon ? [126, 122, 92] : leaf || side < 0.7 && Math.abs(v) < 16 ? [66, 98, 90] : x % 26 === 0 ? [58, 78, 82] : [40, 62, 70];
      put(x, y, c, 0.92 + (fbm(x / 30, y / 30) - 0.5) * 0.3);
    }
    for (let x = 0; x < w; x += 22) { board(x, rail + 5, 21, floor - rail - 5, dark, 0.86, 1); for (let y = rail + 5; y < floor; y++) dim(x + 21, y, 0.4); for (let j = rail + 11; j < floor - 6; j++) for (const i of [4, 16]) dim(x + i, j, i === 4 ? 0.66 : 1.24); }
    board(0, rail, w, 5, oak, 1); for (let x = 0; x < w; x++) { dim(x, rail + 5, 0.5); dim(x, rail + 6, 0.75); }
    for (let y = floor, n = 0; y < h; y += 8, n++) for (let x = -(n * 37 % 60); x < w; x += 62) board(x, y, 61, 8, [112, 70, 48], 0.9);
    for (let x = 0; x < w; x++) { put(x, floor, dark, 1.2); dim(x, floor + 1, 0.4); }

    if (win) {                                        // the window, with the clearing's own moon in it
      const [wx, wy, ww, wh] = win, mx = wx + ww * 0.62, my = wy + wh * 0.34, mr = Math.min(ww, wh) * 0.17, night = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) { const o = (y * w + x) * 4; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255; } };
      for (let y = wy; y < wy + wh; y++) for (let x = wx; x < wx + ww; x++) {
        const t = (y - wy) / wh, halo = Math.exp(-Math.hypot(x - mx, y - my) / (mr * 1.7)) * (0.2 + (1 - Math.abs(turn - 0.5) * 2) * 0.8), mo = moonAt(x + 0.5 - mx, y + 0.5 - my, mr, turn);
        let c = mix3([14, 14, 42], [72, 66, 128], t); const st = speck(x, y * 3); if (st > 0.988) c = [214, 214, 246]; c = c.map((v, i) => v + [74, 78, 96][i] * halo);
        if (mo && mo[0]) { const v = 200 + mo[1] * 25; c = [v, v, v * 1.04]; } else if (mo) c = [34, 33, 68];
        for (const [k, gap, lo, hi, tone] of [[1, 9, 0.2, 0.22, [44, 56, 96]], [2, 15, 0.12, 0.34, [18, 30, 46]]]) { const n = Math.floor((x - wx) / gap); for (let q = n - 1; q < n + 2; q++) { const top = wy + wh * (1 - lo - speck(q + 40, k) * hi), at = wx + (q + 0.3 + speck(q, k + 5) * 0.5) * gap, d = y - top; if (d > 0 && Math.abs(x - at) < d * 0.2 + (d % 6) * 0.35) c = tone; } }
        night(x, y, c);
      }
      const bar = (x, y, a, b) => board(Math.round(x), Math.round(y), Math.round(a), Math.round(b), [172, 124, 84], 1, b > a ? 1 : 0);
      bar(wx - 7, wy - 7, ww + 14, 7); bar(wx - 7, wy, 7, wh); bar(wx + ww, wy, 7, wh); bar(wx + ww / 2 - 2, wy, 4, wh); bar(wx, wy + wh * 0.5 - 2, ww, 4); bar(wx - 11, wy + wh, ww + 22, 8);
      for (let x = wx - 9; x < wx + ww + 9; x++) for (let j = 8; j < 13; j++) dim(x, wy + wh + j, 0.55 + (j - 8) * 0.09);
      for (const s of [0, 1]) for (let j = -9; j < wh + 2; j++) { const wide = ww * 0.2 * (1 + 0.4 * Math.sin(j / wh * 2.6)); for (let i = 0; i < wide; i++) { const x = s ? wx + ww + 9 - i : wx - 10 + i; put(x, wy + j, j > wh - 3 ? [214, 170, 92] : [158, 62, 66], 0.72 + Math.sin(i * 1.05 + j * 0.02) * 0.34); } }
      for (let x = wx - 15; x < wx + ww + 15; x++) for (let j = 0; j < 3; j++) put(x, wy - 12 + j, [216, 166, 84], 1.3 - j * 0.4);
    }

    // the cases: a shadow on the wall, an oak frame, velvet behind the glass
    for (const [cx, cy] of cases) {
      const x0 = cx - CASE, y0 = cy - CASE, W = MothArt.W + CASE * 2, H = MothArt.H + CASE * 2;
      for (let y = 0; y < H + 7; y++) for (let x = 0; x < W + 5; x++) if (x >= W || y >= H) dim(x0 + x + (y >= H ? 2 : 0), y0 + y, 0.5);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const d = Math.min(x, y, W - 1 - x, H - 1 - y), side = x === d || y === d, flat = y === d || H - 1 - y === d;
        if (d < CASE - 2) { const g = fbm((flat ? x : y) / 24 + cx, (flat ? y : x) / 1.7) - 0.5, mitre = Math.abs(Math.min(x, W - 1 - x) - Math.min(y, H - 1 - y)) < 0.5; put(x0 + x, y0 + y, d === 0 || d === CASE - 3 ? [214, 164, 86] : oak, (mitre ? 0.5 : 1) * (1 + g * 0.6) * [0.75, 1.35, 1.12, 1, 0.9, 0.62, 0.95][d] * (side ? 1.1 : 0.84)); }
        else put(x0 + x, y0 + y, [96, 30, 52], d < CASE ? 0.32 : 0.52 + (speck(x, y) - 0.5) * 0.16);
      }
      for (const j of [24, H - 34]) for (let y = 0; y < 10; y++) for (let x = -2; x < 3; x++) put(x0 + x, y0 + j + y, [224, 176, 92], y === 0 || x < -1 ? 1.4 : y === 9 ? 0.5 : (y === 2 || y === 7) && x === 0 ? 0.3 : 1);   // hinges
      for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) put(x0 + W - 6 + x, y0 + (H >> 1) - 4 + y, [224, 176, 92], x === 2 && y > 2 && y < 6 ? 0.15 : 1.2);        // and a keyhole
    }

    // the shelf and what stands on it
    const X = from, end = w + 2; board(X, shelf, end - X, 6, oak, 1.15); for (let x = X; x < end; x++) for (let j = 6; j < 12; j++) dim(x, shelf + j, 0.45 + (j - 6) * 0.07);
    const spines = [[164, 60, 56], [58, 98, 116], [196, 150, 78], [92, 116, 70], [120, 76, 120], [206, 190, 160], [60, 66, 104]], span = w - X;
    const books = (x, n, k) => { for (let b = 0; b < n; b++) { const t = 18 + speck(b, k) * 12 | 0, wide = 4 + speck(b, k + 1) * 4 | 0, c = spines[(speck(b, k + 2) * 7) | 0]; for (let j = 0; j < t; j++) for (let i = 0; i < wide; i++) put(x + i, shelf - 1 - j, (j === 3 || j === t - 4 || j === t - 6) && i && i < wide - 1 ? [230, 192, 112] : c, i === 0 ? 1.25 : i === wide - 1 ? 0.55 : 1); x += wide; } return x; };
    const pot = x => { for (let j = 0; j < 13; j++) { const a = 6 + j * 0.28; for (let i = -a; i <= a; i++) put(x + i, shelf - 1 - j, [190, 104, 72], (j > 9 ? 1.2 : 0.95) - i * 0.035); } for (let f = 0; f < 11; f++) { let a = -Math.PI / 2 + (f - 5) * 0.27, px = x, py = shelf - 13; const len = 15 + speck(f, 3) * 11; for (let i = 0; i < len; i++) { const t = i / len, half = Math.sin(t * Math.PI) * 3.2 * (i % 2); for (let q = -Math.ceil(half); q <= half; q++) put(px - Math.sin(a) * q, py + Math.cos(a) * q + Math.abs(q) * 0.4, [88, 142, 78], 0.7 + t * 0.5 - (q > 0 ? 0.2 : 0)); px += Math.cos(a); py += Math.sin(a); a += (f - 5) * 0.017; } } };
    const lampAt = x => { for (let j = 0; j < 22; j++) { const a = j < 3 ? 8 - j : j < 14 ? 3 + Math.sin(j / 14 * Math.PI) * 4 : 1.4; for (let i = -a; i <= a; i++) put(x + i, shelf - 1 - j, [70, 118, 130], 1.2 - Math.abs(i + 2) * 0.09); } for (let j = 0; j < 23; j++) { const a = 18 - j * 0.42; for (let i = -a; i <= a; i++) { const o = 0.75 - Math.hypot(i / 18, (j - 7) / 17) * 0.5; put(x + i, shelf - 22 - j, j === 0 || j === 22 ? [214, 150, 80] : [255, 214, 138], 0.55 + (Math.floor((i + 40) / 4) % 2) * 0.06, o); } } };
    const jar = x => { for (let j = 0; j < 20; j++) for (let i = -6; i <= 6; i++) { const a = Math.abs(i); if (j > 16) { if (a < 6) put(x + i, shelf - 1 - j, [214, 166, 84], 1.2 - i * 0.04); } else if (a > 5 || j === 0) put(x + i, shelf - 1 - j, [168, 196, 206], 0.9); else if (i === -3 && j > 3 && j < 13) put(x + i, shelf - 1 - j, [240, 250, 255], 1.2); else if (j < 3 + Math.sin(i) * 1.2) put(x + i, shelf - 1 - j, [112, 96, 62], 0.9); else dim(x + i, shelf - 1 - j, 0.82); } };
    lampAt(lampX);
    if (span > 150) { let x = books(X + 12, 6, 11); books(lampX - 86, 7, 31); pot(lampX - 28 - 16); jar(x + 16); if (span > 330) { pot(X + span * 0.42); books(lampX + 34, 5, 51); } }
    for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) { const t = CUT[(y & 3) << 2 | x & 3]; out[o] = t[out[o]]; out[o + 1] = t[out[o + 1]]; out[o + 2] = t[out[o + 2]]; }
    return out;
  }

  return { CASE, room, paint, mixDown, dither, lantern, noise, curve, SHEET };
})();
