'use strict';
// Mothing's drawings: 12 moths as data, the card they sit on, and the pixel lettering. No DOM: everything comes back as
// plain pixel arrays, so the page, the guide and the contact sheet all draw from the same place.
//
// Art space is the card: 112 x 156, one unit per card pixel. A moth is drawn as one half, where h is the distance from
// the centre line, so it always mirrors itself. The same description also draws the small ones that land on the sheet.
const MothArt = (() => {
  const W = 112, H = 156, PIC_TOP = 19, PIC_BOT = 125;
  const NONE = 0, SKY = 1, FRAME = 2, INK = 3;          // which parts of a card can take foil
  const BAYER = [0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5].map(v => (v + 0.5) / 16);
  const dith = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const ramp = s => s.split(' ').map(hex);
  const speck = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };

  const C = {
    mint:   ramp('#0d2f38 #17575a #2f9179 #6fcf9b #c4f5c0'),
    plum:   ramp('#2e0d33 #63184f #a82d6b #e85d86 #ffb0ae'),
    cream:  ramp('#6b5a4c #a8946f #dccb96 #f6ecc4 #fffdf0'),
    amber:  ramp('#6b2c12 #b85a17 #ec9526 #ffd35c #fff3b0'),
    silver: ramp('#262a3d #454b63 #757c95 #b0b7ca #f6f8ff'),
    moon:   ramp('#a9a3cf #c6c1e2 #dcd8ee'),
    cocoa:  ramp('#1d0f12 #351a1a #552b22 #7d4630 #a86a45'),
    flame:  ramp('#5a1018 #a31f1c #e0421f #ff7a2e #ffb35c'),
    mauve:  ramp('#241c33 #40304f #63496f #8c6c90 #b99ab0'),
    rose:   ramp('#5c1840 #a02a5c #e2507c #ff8f9c #ffd0c4'),
    chalk:  ramp('#5a5f73 #8f94a6 #c3c6cf #e6e6e2 #ffffff'),
    soot:   ramp('#0c0b14 #1b1a28 #2e2d3f #47465a #6a697c'),
    moss:   ramp('#142015 #273a1d #465a26 #708235 #a7b257'),
    bark:   ramp('#1f1510 #3a271a #5c4027 #87633a #b89358'),
    lemon:  ramp('#7a4a08 #c08510 #f2bd22 #ffe45c #fff8b8'),
    ink:    ramp('#0a0d24 #141b4a #22358a #3f64c8 #86b4f2'),
    ice:    ramp('#2b4a78 #4f86b4 #8cc7e0 #c8eef4 #ffffff'),
    rust:   ramp('#35110f #6b2317 #a8432a #d6714a #f2a883'),
    cobalt: ramp('#0b0f3a #1a2382 #2f4fd6 #4fa0ff #b4ecff'),
    violet: ramp('#1c0c3a #3d1c78 #6c3bc4 #a678f0 #e2c8ff'),
    smoke:  ramp('#15131f #2c2838 #4a4560 #857ea6 #d5cfee'),
    void:   ramp('#050308 #0c0812 #17101e #251a2c #3a2a3c'),
    gold:   ramp('#5a2508 #a8540c #f09a1a #ffd75a #fffbe0'),
    gem:    ramp('#1a0d2c #33205a #5a3f94 #9b86d0 #e6dcff')
  };
  const BLACK = hex('#050308');

  // ---------- shapes ----------
  function smooth(pts) {                 // closed Catmull-Rom through the control points
    const out = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]];
      for (let t = 0; t < 1; t += 0.125) out.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t +
        (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
    }
    return out;
  }
  function inside(p, x, y) {
    let r = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++)
      if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r;
    return r;
  }
  const SLICES = 256;                    // how far the wing reaches from its root, by direction
  function reach(poly, root) {
    const out = new Float32Array(SLICES);
    for (let i = 0; i < SLICES; i++) {
      const a = (i / SLICES - 0.5) * 2 * Math.PI, dx = Math.cos(a), dy = Math.sin(a);
      let best = 0;
      for (let r = 1; r < 100; r += 0.5) if (inside(poly, root[0] + dx * r, root[1] + dy * r)) best = r;
      out[i] = best;
    }
    return out;
  }
  const curve = (pts, n = 48) => {       // open curve through points, evenly enough spaced
    const out = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n * (pts.length - 1), k = Math.min(pts.length - 2, u | 0), t = u - k;
      const [a, b, c, d] = [pts[Math.max(0, k - 1)], pts[k], pts[k + 1], pts[Math.min(pts.length - 1, k + 2)]];
      out.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
    return out;
  };

  // ---------- pattern helpers ----------
  // Bands from root to edge: [reaches to, ramp, brightness].
  const band = (s, list) => list.find(b => s < b[0]) || list[list.length - 1];
  const bands = (s, list) => { const b = band(s, list); return [b[1], b[2]]; };
  // Rings of an eyespot, outside in: [thickness, ramp, step]. Null when the point is outside it.
  function eye(p, x, y, r, rings, squash = 1.1) {
    let d = r - Math.hypot(p.h - x, (p.y - y) * squash);
    if (d < 0) return null;
    for (const [w, c, v] of rings) { if (d < w) return [c, v, 1]; d -= w; }
    const last = rings[rings.length - 1];
    return [last[1], last[2], 1];
  }
  const near = (v, line, w) => Math.abs(v - line) < w;

  // ---------- the twelve ----------
  // wings: back to front. paint(p, v) gives [ramp, brightness, flat?] or null for clear. In p: h, y the point; s 0 at the
  // root to 1 at the edge; cell 0 to 1 between two veins; k which cell; r and R distances from the root; edge = R - r.
  // v holds three numbers from -1 to 1 taken from the individual's number, which nudge its markings.
  const SPOT = [[1.1, C.plum, 0], [1.2, C.amber, 3], [1, C.plum, 2], [1.4, C.soot, 0], [9, C.cream, 4]];
  const MOTHS = [
    { // EMBER: a tiger moth. Cream forewings cut into dark blotches over hot orange hindwings.
      wings: [
        { pts: [[3,66],[18,66],[34,72],[41,84],[36,97],[25,104],[12,98],[4,84]], root: [3, 68], veins: [0.3, 0.7, 1.1, 1.4], rib: 0.5,
          paint: (p, v) => {
            for (const [x, y, r] of [[17, 81, 4.4], [29, 80, 4.8], [28, 93, 4.2], [16, 94, 3.2]])
              if (Math.hypot(p.h - x, p.y - y) < r + v[0] * 0.6) return Math.hypot(p.h - x + 1, p.y - y + 1) < r - 2.2 ? [C.ink, 3, 1] : [C.soot, 0, 1];
            return p.s > 0.9 ? [C.flame, 4] : [C.flame, 2.6];
          } },
        { pts: [[3,60],[14,50],[30,44],[45,46],[50,54],[46,66],[34,73],[18,74],[3,72]], root: [3, 66], veins: [-0.4, -0.1, 0.15], rib: 0.3,
          paint: (p, v) => {
            const x = p.h + v[0], y = p.y + v[1];
            const cut = Math.min(Math.abs(y - 58 - 7 * Math.sin(x * 0.17)), Math.abs(((x * 0.9 - y * 0.55 + 60) % 13) - 6.5) + (y > 61 ? 0 : 0.7), Math.abs(((x * 0.75 + y * 0.8) % 17) - 8.5) + 0.4);
            return cut < 1.75 ? [C.cream, 3.4] : [C.cocoa, 1.6];
          } }
      ],
      body: { head: [50, 5, 4.4], thorax: [62, 8.5, 9.5], tail: [70, 97, 6.4], paint: q => q.y < 57 ? [C.cocoa, 2.6] : q.part === 'thorax' ? [C.cocoa, q.h < 1.2 ? 1 : 2.8] : [q.stripe(5) ? C.soot : C.flame, q.stripe(5) ? 1.4 : 3.2] },
      horns: { path: [[2, 48], [8, 40], [18, 35]], width: 1.4, ramp: C.cream, thin: 0 }
    },
    { // DUSK: at rest with its wings shut, a tent the colour of dead leaves, and a line of pink where the hindwing shows.
      wings: [
        { pts: [[0,84],[24,94],[42,100],[39,112],[24,117],[8,114],[0,106]], root: [0, 78], veins: [], rib: 0,
          paint: p => p.s > 0.93 ? [C.rose, 4] : p.s > 0.78 ? [C.soot, 0.6] : [C.rose, 2.3] },
        { pts: [[0,46],[9,46],[18,56],[31,76],[47,98],[46,106],[34,106],[20,104],[8,100],[0,95]], root: [0, 42], veins: [0.95, 1.12, 1.27, 1.42], rib: 0.4,
          paint: (p, v) => {
            const d = p.y - 40 + p.h * 0.28, wave = Math.sin(p.h * 0.62) * 1.7;
            const spot = eye(p, 17 + v[0], 77 + v[1], 5.6, [[1, C.soot, 0], [1.2, C.mauve, 4], [9, C.bark, 1]], 0.75); if (spot) return spot;
            const dot = eye(p, 10, 65 + v[1], 3, [[0.9, C.soot, 0], [9, C.mauve, 3]]); if (dot) return dot;
            if (near(d + wave, 19 + v[2], 0.9) || near(d + wave, 53 + v[2], 0.9)) return [C.soot, 0.8, 1];
            if (near(d + wave, 55.2 + v[2], 1.2) || near(d + wave, 21 + v[2], 0.9)) return [C.mauve, 4];
            if (d > 66) return [C.mauve, near(p.cell, 0.5, 0.2) ? 0.4 : 1.6];
            return d < 20 ? [C.bark, 1.8] : d < 54 ? [C.mauve, 2.1] : [C.bark, 2.6];
          } }
      ],
      body: { head: [42, 5.4, 4.6], thorax: [52, 8, 9.5], paint: q => q.y < 46 ? [C.bark, 2.4] : [q.h > q.w - 2.4 ? C.mauve : C.bark, q.h < 1 ? 0.8 : 2.8] },
      horns: { path: [[3, 40], [13, 41], [24, 52], [33, 66]], width: 0.7, ramp: C.bark, thin: 0 }
    },
    { // ASH: wide, flat and paper-white, peppered with soot.
      wings: [
        { pts: [[3,66],[20,68],[37,70],[43,78],[38,90],[27,97],[14,95],[4,82]], root: [3, 68], veins: [0.25, 0.6, 0.95, 1.25], rib: 0.35, paint: (p, v) => pepper(p, v, 28) },
        { pts: [[3,61],[16,53],[34,47],[49,43],[50,49],[45,61],[30,71],[14,74],[3,72]], root: [3, 67], veins: [-0.38, -0.2, -0.03, 0.12], rib: 0.35, paint: (p, v) => pepper(p, v, 33) }
      ],
      body: { head: [56, 3.6, 3.4], thorax: [65, 5, 7.5], tail: [70, 101, 3.2], paint: q => q.stripe(4) && q.y > 73 ? [C.soot, 2.2] : [C.chalk, 3] },
      horns: { path: [[2, 54], [12, 45], [25, 41]], width: 2, ramp: C.soot, thin: 1 }
    },
    { // PINE: a hawk moth, all speed. Swept wings, a body like a dart, moss and bark.
      wings: [
        { pts: [[4,72],[14,76],[25,86],[25,95],[17,99],[8,92],[4,82]], root: [4, 72], veins: [0.6, 1, 1.4], rib: 0.4,
          paint: p => p.s > 0.86 ? [C.moss, 1.6] : p.s > 0.66 ? [C.soot, 0.8] : [C.rose, 2.4] },
        { pts: [[4,55],[13,54],[27,64],[41,82],[52,103],[50,107],[38,100],[24,90],[12,80],[4,74]], root: [4, 60], veins: [0.42, 0.6, 0.76, 0.95], rib: 0.5,
          paint: (p, v) => {
            const run = p.h * 0.72 + p.y * 0.7, across = p.y - p.h;      // along the wing, and across it
            if (near(across, 50.5 - (run - 45) * 0.12, 1.3) && run > 46) return [C.moss, 4.2];
            for (const [a, b, c] of [[53, 60, 45], [63, 71, 40.5], [74, 83, 47], [86, 95, 44]]) if (run > a + v[0] * 2 && run < b + v[0] * 2 && near(across, c + v[1], 1.35)) return [C.soot, 0.3, 1];
            const wedge = Math.sin(run * 0.3 + v[2]) + Math.sin(across * 0.45);
            return wedge > 0.75 ? [C.bark, 2.8] : wedge < -0.8 ? [C.moss, 0.8] : [C.moss, 2.3];
          } }
      ],
      body: { head: [45, 5.6, 5], thorax: [58, 9, 12], tail: [66, 121, 7.6], paint: q => q.part === 'thorax' ? [C.moss, near(q.h, 5.4, 0.9) ? 0.4 : 2.6]
        : q.y < 50 ? [C.moss, 3] : q.h > q.w - 3 && q.y < 110 ? (q.stripe(7) ? [C.soot, 0.8] : [C.rose, 2.8]) : [C.bark, q.h < 1 ? 0.8 : 2.5] },
      horns: { path: [[3, 42], [9, 33], [15, 28]], width: 1.5, ramp: C.cream, thin: 0 }
    },
    { // ACTIAS: the luna moth, green with a long tail to each hindwing.
      wings: [
        { pts: [[3,68],[16,69],[31,69],[41,76],[43,87],[37,96],[32,103],[34,112],[31,119],[27,117],[26,109],[22,100],[13,92],[4,82]], root: [3, 70], veins: [0.12, 0.38, 0.62, 0.84, 1.08, 1.3], rib: 1,
          paint: (p, v) => eye(p, 27 + v[0], 83 + v[1], 5.6 + v[2] * 0.5, SPOT) ||
            bands(p.s, [[.12, C.cream, 2], [.5, C.mint, 2], [.56, C.plum, 1], [.8, C.mint, 3], [.88, C.cream, 2], [9, C.plum, 2]]) },
        { pts: [[3,60],[13,49],[27,38],[41,30],[49,29],[49,36],[45,47],[43,58],[41,68],[31,73],[16,73],[3,71]], root: [3, 66], veins: [-0.72, -0.56, -0.4, -0.22, -0.03, 0.12], rib: 1,
          paint: (p, v) => {
            const lead = 60.5 - 28 * Math.pow(clamp((p.h - 5) / 41, 0, 1), 0.86);
            if (p.y < lead + 0.5) return [C.plum, 1.6, 1];
            if (p.y < lead + 1.6) return [C.plum, 3, 1];
            return eye(p, 29 + v[0], 55 + v[1], 6 + v[2] * 0.5, SPOT) ||
              bands(p.s, [[.14, C.cream, 2], [.36, C.mint, 1.6], [.41, C.plum, 1.4], [.74, C.mint, 2.4], [.79, C.plum, 1], [.88, C.mint, 3], [9, C.plum, 2.2]]);
          } }
      ],
      body: { head: [54, 4.7, 4.6], thorax: [66, 7, 10.5], tail: [72, 102, 4.6], paint: q => q.y > 75 && q.stripe(4) ? [C.plum, 1, 1] : q.y > 75 ? [Math.floor((q.y - 76) / 4) % 2 ? C.amber : C.cream, 3] : [C.cream, 3.4] },
      horns: { path: [[2, 51], [8, 41], [17, 36]], width: 3.6, ramp: C.amber, thin: 1 }
    },
    { // HONEY: mostly fur. A fat striped body on short wings, each one a piece of comb.
      wings: [
        { pts: [[6,68],[20,70],[32,76],[34,84],[27,92],[15,92],[6,84]], root: [6, 70], veins: [], rib: 0, paint: (p, v) => comb(p, v) },
        { pts: [[6,60],[14,48],[27,39],[39,37],[45,43],[43,54],[34,65],[20,71],[6,72]], root: [6, 66], veins: [], rib: 0, paint: (p, v) => comb(p, v) }
      ],
      body: { head: [48, 7.4, 5.6], thorax: [62, 13.5, 12], tail: [66, 112, 13], fan: true, paint: q => {
        const f = speck(q.i, q.j) > 0.8 ? -1 : 0;
        if (q.part === 'thorax' || q.y < 54) return [C.lemon, 3 + f];
        return Math.floor((q.y - 73 + q.h * q.h * 0.02) / 6) % 2 === 0 ? [C.cocoa, 1.6 + f] : [C.amber, 3 + f];
      } },
      horns: { path: [[3, 44], [8, 36], [16, 32]], width: 1.3, ramp: C.cocoa, thin: 0, light: 1 }
    },
    { // BEACON: raises its forewings to flash two enormous eyes.
      wings: [
        { pts: [[3,68],[18,63],[36,63],[48,72],[51,86],[45,101],[31,110],[16,106],[5,90]], root: [3, 72], veins: [], rib: 0,
          paint: (p, v) => eye(p, 27.5, 86, 16.5 + v[0], [[2.2, C.soot, 0], [2.6, C.flame, 2], [1.6, C.lemon, 4], [3.4, C.soot, 0.6], [2.4, C.cobalt, 2], [2.2, C.cobalt, 3], [9, C.chalk, 4]], 1)
            || bands(p.s, [[0.3, C.rose, 2], [0.87, C.lemon, 2.9], [9, C.rose, 2.4]]) },
        { pts: [[3,60],[7,45],[15,32],[28,23],[41,23],[47,30],[43,43],[33,56],[18,66],[3,70]], root: [3, 66], veins: [-1.25, -1.05, -0.85, -0.65, -0.45], rib: 0.8,
          paint: (p, v) => near(p.s, 0.7 + v[1] * 0.02, 0.035) ? [C.flame, 1.4] : near(p.s, 0.32, 0.03) ? [C.flame, 1.4]
            : eye(p, 22 + v[0], 45 + v[1], 3.4, [[1.1, C.flame, 1], [9, C.flame, 3]]) || (p.s > 0.92 ? [C.flame, 2.4] : [C.lemon, p.s > 0.7 ? 3 : 2.5]) }
      ],
      body: { head: [55, 5, 4.4], thorax: [66, 7.4, 9.5], tail: [72, 104, 5.4], paint: q => q.y > 76 && q.stripe(5) ? [C.flame, 1.4] : [C.lemon, 3] },
      horns: { path: [[2, 52], [6, 42], [9, 34]], width: 3, ramp: C.flame, thin: 1 }
    },
    { // FROST: a plume moth. No wing surface at all, just five feathers a side.
      plumes: [
        { path: [[3, 68], [14, 84], [22, 106]], width: 4.6 }, { path: [[3, 67], [22, 80], [38, 96]], width: 5 }, { path: [[3, 66], [26, 71], [47, 78]], width: 5 },
        { path: [[3, 63], [26, 57], [51, 58]], width: 5.4 }, { path: [[3, 61], [24, 46], [47, 34]], width: 6 }
      ],
      plume: C.ice,
      body: { head: [54, 3.4, 3.2], thorax: [62, 4.6, 6.5], tail: [66, 112, 2.6], paint: q => q.stripe(6) && q.y > 70 ? [C.ice, 0.8] : [C.ice, 3.2] },
      horns: { path: [[1.5, 51], [5, 40], [12, 30]], width: 0.7, ramp: C.ice, thin: 0 }
    },
    { // SILK: the giant. Hooked snake-head tips and a clear window in every wing.
      wings: [
        { pts: [[3,66],[20,70],[40,70],[49,80],[49,95],[41,110],[29,117],[15,110],[5,92]], root: [3, 68], veins: [0.35, 0.7, 1.05, 1.35], rib: 0.4,
          paint: (p, v) => pane(p, [[20,82],[33,83],[25,95]]) || silk(p, v) },
        { pts: [[3,58],[9,44],[22,31],[37,22],[49,20],[53,26],[52,34],[45,40],[42,50],[45,62],[42,70],[22,74],[3,72]], root: [3, 66], veins: [-0.85, -0.6, -0.35, -0.1], rib: 0.4,
          paint: (p, v) => {
            const tip = eye(p, 47.5, 27.5, 2.6, [[1.1, C.cream, 4], [9, C.soot, 0]]); if (tip) return tip;
            if (p.h > 41 && p.y < 36) return near(p.y, 35 - (p.h - 41) * 0.4, 0.9) ? [C.soot, 1] : [C.rose, 3];
            return pane(p, [[20,50],[34,43],[30,58]]) || silk(p, v);
          } }
      ],
      body: { head: [54, 4.6, 4], thorax: [64, 7.4, 9], tail: [69, 92, 5.6], paint: q => q.stripe(5) ? [C.cream, 3.4] : [C.rust, 2.4] },
      horns: { path: [[2, 51], [7, 41], [15, 35]], width: 3.4, ramp: C.bark, thin: 1, light: 1 }
    },
    { // COMET: thin blue blades held high, and streamers twice as long as the moth.
      ribbons: [{ path: [[5, 72], [12, 84], [13, 97], [21, 108], [35, 113], [48, 107]], width: t => t < 0.5 ? 1.3 : 1.3 + 3.6 * Math.sin((t - 0.5) / 0.5 * Math.PI) ** 0.8,
        paint: t => t < 0.5 ? [C.cobalt, 3.2] : t < 0.6 ? [C.violet, 2] : [C.violet, 1.6 + (t - 0.6) * 5] }],
      wings: [
        { pts: [[3,66],[13,67],[22,72],[22,79],[13,81],[4,76]], root: [3, 68], veins: [], rib: 0, paint: p => p.s > 0.82 ? [C.ice, 3] : [C.cobalt, 1.8] },
        { pts: [[3,62],[7,49],[17,35],[31,25],[47,21],[50,23],[45,33],[35,45],[21,59],[3,69]], root: [3, 66], veins: [-0.98, -0.88, -0.78, -0.66], rib: 0.7,
          paint: (p, v) => {
            if (p.edge < 2.2 && p.s > 0.5) return [C.ice, 3.6];
            for (const [x, y, r] of [[36, 32, 2.6], [28, 40, 2], [20, 48, 1.6], [42, 27, 1.4]]) {
              const dx = Math.abs(p.h - x - v[0]), dy = Math.abs(p.y - y - v[1]);
              if (dx + dy < r) return [C.ice, 4, 1]; if (dx + dy < r + 1.6) return [C.cobalt, 0.4, 1];
            }
            return bands(p.s, [[0.25, C.ice, 2], [0.5, C.cobalt, 2.6], [0.8, C.cobalt, 1.6], [9, C.violet, 1.6]]);
          } }
      ],
      body: { head: [55, 3.8, 3.6], thorax: [65, 5.6, 8.5], tail: [70, 96, 3.6], paint: q => q.stripe(4) && q.y > 74 ? [C.cobalt, 1] : [C.ice, 3] },
      horns: { path: [[1.5, 52], [4, 42], [5, 31]], width: 1, ramp: C.ice, thin: 0 }
    },
    { // VEIL: clear as a window. Only the veins are really there.
      wings: [
        { pts: [[4,68],[16,69],[34,76],[46,87],[47,95],[40,98],[27,92],[12,82],[4,75]], root: [4, 70], veins: [], rib: 0, paint: (p, v) => glass(p, v, [0.3, 0.56, 0.84]) },
        { pts: [[4,60],[14,50],[32,40],[47,37],[52,42],[49,51],[36,61],[18,68],[4,69]], root: [4, 66], veins: [], rib: 0, paint: (p, v) => glass(p, v, [-0.52, -0.36, -0.19]) }
      ],
      body: { head: [53, 4.2, 3.8], thorax: [63, 6, 8.5], tail: [68, 110, 4.2], paint: q => q.part === 'thorax' ? [C.smoke, 2.2] : q.stripe(6) && q.y > 70 ? [C.rose, 2.6] : [C.smoke, 1.4] },
      horns: { path: [[2, 50], [10, 40], [22, 32], [30, 31]], width: 0.8, ramp: C.smoke, thin: 0, light: 1 }
    },
    { // ECLIPSE: wings that close into one black disc with the light leaking round it.
      wings: [
        { pts: disc(0.05, 1.42, 1), root: [0, 72], veins: [], rib: 0, paint: (p, v) => corona(p, v) },
        { pts: disc(-1.32, 0.05, 0), root: [0, 72], veins: [], rib: 0, paint: (p, v) => corona(p, v) }
      ],
      body: { head: [44, 4.4, 4], thorax: [55, 7, 9], tail: [62, 98, 5], paint: q => q.part === 'thorax' ? [C.void, 3.4] : q.stripe(6) && q.y > 64 ? [C.gold, 2.4] : [C.void, 2.6] },
      horns: { path: [[2, 41], [6, 30], [15, 22]], width: 2.4, ramp: C.gold, thin: 1 }
    }
  ];

  function pepper(p, v, at) {
    const line = p.r + Math.sin(p.a * 26) * 1.6;
    if (near(line, at + v[0] * 1.5, 1) || near(line, at - 14 + v[1], 0.8)) return [C.soot, 1.4, 1];
    if (p.edge < 2 && p.s > 0.6 && near(p.cell, 0.5, 0.26)) return [C.soot, 1, 1];
    const n = speck(p.i * 3 + v[2] * 9, p.j * 5) + (p.s > 0.75 ? 0.06 : 0);
    return n > 0.94 ? [C.soot, 1.6, 1] : n > 0.86 ? [C.chalk, 1.4] : [C.chalk, p.s < 0.3 ? 2.4 : 3.3];
  }
  function comb(p, v) {                  // hexagons: the distance to the nearest of two offset grids
    const X = 8.4, Y = 14.6, wrap = (n, m) => { n = ((n % m) + m) % m; return n - m / 2; };
    const x = p.h + v[0] * 2, y = p.y + v[1] * 2;
    const a = [wrap(x, X), wrap(y, Y)], b = [wrap(x + X / 2, X), wrap(y + Y / 2, Y)];
    const [dx, dy] = Math.hypot(...a) < Math.hypot(...b) ? a : b;
    const d = Math.max(Math.abs(dx), Math.abs(dx) * 0.5 + Math.abs(dy) * 0.866);
    if (p.edge < 1.8) return [C.amber, 1];
    if (d > X / 2 - 0.75) return [C.amber, 0.6, 1];
    return [C.amber, dx + dy < -1.4 ? 4 : p.s > 0.7 ? 3.1 : 2.4];
  }
  function pane(p, tri) {
    const poly = tri, on = inside(poly, p.h, p.y);
    if (on) return 'clear';
    let d = 9;
    for (let i = 0; i < 3; i++) {
      const [a, b] = [tri[i], tri[(i + 1) % 3]], t = clamp(((p.h - a[0]) * (b[0] - a[0]) + (p.y - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2), 0, 1);
      d = Math.min(d, Math.hypot(p.h - a[0] - t * (b[0] - a[0]), p.y - a[1] - t * (b[1] - a[1])));
    }
    return d < 1 ? [C.soot, 0.6, 1] : d < 2.1 ? [C.cream, 4, 1] : null;
  }
  function silk(p, v) {
    const s = p.s + Math.sin(p.a * 22) * 0.012;
    if (near(s, 0.72 + v[0] * 0.02, 0.028)) return [C.cream, 4];
    if (near(s, 0.775 + v[0] * 0.02, 0.024)) return [C.soot, 1.4];
    if (near(s, 0.28, 0.03)) return [C.cream, 3.4];
    if (s > 0.95) return [C.bark, 4];
    if (s > 0.8) return near(p.cell, 0.5, 0.16) && near(s, 0.88, 0.03) ? [C.soot, 0.6] : [C.rust, 3.4];
    return s < 0.28 ? [C.rust, 1.2] : [C.rust, 2.1];
  }
  function glass(p, v, veins) {
    if (p.edge < 1.6) return [C.smoke, 3, 1];
    if (p.s > 0.84) return [C.smoke, p.s > 0.9 ? 1.4 : 2.4];
    if (p.s < 0.16) return [C.smoke, 2.4];
    const off = Math.min(...veins.map(a => Math.abs(p.a - a))) * p.r;
    if (off < 0.55) return [C.smoke, 3, 1];
    const run = p.r - (Math.floor((p.a + 2) * 6) % 2) * 5;
    if (near(run, 24 + v[0], 0.5) || near(run, 35 + v[1], 0.5)) return [C.smoke, 3, 1];
    const sheen = (p.h * 0.8 + p.y + v[2] * 6) % 26;       // light sliding off the pane
    return sheen < 3 ? [C.smoke, 4.4, 1] : sheen > 4.5 && sheen < 5.6 ? [C.smoke, 3.6, 1] : 'clear';
  }
  function disc(from, to, odd) {         // half a circle with a small flare at every third step
    const out = [[0, 72 + Math.sin(from) * 4]];
    const n = 21;
    for (let i = 0; i <= n; i++) { const a = from + (to - from) * i / n, r = 46 + ((i + odd) % 3 === 0 ? 4 : -0.8); out.push([Math.cos(a) * r, 72 + Math.sin(a) * r]); }
    out.push([0, 72 + Math.sin(to) * 12]);
    return out;
  }
  function corona(p, v) {
    const d = Math.hypot(p.h, p.y - 72), a = Math.atan2(p.y - 72, p.h);
    if (d > 45.5) return [C.gold, 1.2];
    if (d > 43) return [C.gold, 2.4];
    if (d > 41) return [C.gold, 4.4];
    if (d > 39.6) return [C.gold, 2];
    const c1 = Math.hypot(p.h - 23, p.y - 62), c2 = Math.hypot(p.h - 20.4 - v[0] * 0.6, p.y - 60.4 + v[1] * 0.6);   // a crescent on each wing
    if (c1 < 9.5 && c2 > 8.2) return [C.gold, 3.4 + (c2 - 10) * 0.4];
    if (Math.hypot(p.h - 21, p.y - 92) < 3.4 + v[2] * 0.4) return [C.gold, Math.hypot(p.h - 21, p.y - 92) < 1.6 ? 4.4 : 2.2];
    if (near(d, 31 + Math.sin(a * 12) * 1.2, 0.7)) return [C.gem, 2.2];
    if (near(a, 0.05, 0.75 / d)) return [C.void, 0, 1];
    return [C.void, (d > 31 ? 3 : 1.7) + (speck(p.i, p.j) > 0.93 ? 1.4 : 0)];
  }

  // Shapes are the same for every size and individual, so they are worked out once.
  for (const m of MOTHS) for (const w of m.wings || []) { w.poly = smooth(w.pts); w.reach = reach(w.poly, w.root); }

  // ---------- drawing a moth ----------
  const traits = n => [n & 255, n >> 8 & 255, n >> 16 & 255].map(b => b / 127.5 - 1);
  // Returns { w, h, px } with px as RGBA. size 1 is the card's own scale; smaller drops the dithering and thin lines.
  // plain: false leaves see-through parts clear, silhouette fills the whole shape with one colour.
  function moth(id, number, size = 1, silhouette = null) {
    const m = MOTHS[id], v = traits(number), half = Math.ceil(56 * size), hgt = Math.ceil((PIC_BOT - PIC_TOP + 4) * size), small = size < 0.75;
    const top = PIC_TOP - 2, buf = new Uint8ClampedArray(half * hgt * 4);
    const set = (i, j, c) => { const o = (j * half + i) * 4; if (silhouette) c = silhouette; buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; buf[o + 3] = 255; };
    const clear = (i, j) => { if (!silhouette) buf[(j * half + i) * 4 + 3] = 0; };
    const tone = (c, b, i, j) => c[clamp(Math.floor(b + (small ? 0.4 : dith(i, j) * 0.7)), 0, c.length - 1)];
    // One layer: `hit` says what is covered, `color` paints it, and a dark outline goes round the edge.
    function layer(hit, color, line = BLACK) {
      const on = new Uint8Array(half * hgt);
      for (let j = 0; j < hgt; j++) for (let i = 0; i < half; i++) on[j * half + i] = hit((i + 0.5) / size, (j + 0.5) / size + top) ? 1 : 0;
      for (let j = 0; j < hgt; j++) for (let i = 0; i < half; i++) {
        const o = j * half + i;
        if (on[o]) { color((i + 0.5) / size, (j + 0.5) / size + top, i, j); continue; }
        if (line && (on[o - 1] && i || on[o + 1] && i < half - 1 || on[o - half] || on[o + half])) set(i, j, line);
      }
    }
    // A strip along a curve. width(t) is its half-width; color gets t along it and d across it.
    function strip(path, width, color, line) {
      const pts = curve(path), last = pts.length - 1, wide = typeof width === 'function' ? width : () => width;
      let at = 0, off = 0;
      const find = (h, y) => {
        let best = 1e9;
        for (let k = 0; k < last; k++) {
          const [a, b] = [pts[k], pts[k + 1]], dx = b[0] - a[0], dy = b[1] - a[1];
          const t = clamp(((h - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1), ex = h - a[0] - t * dx, ey = y - a[1] - t * dy, d = ex * ex + ey * ey;
          if (d < best) { best = d; at = (k + t) / last; off = Math.sign(dx * ey - dy * ex) * Math.sqrt(d); }
        }
        return Math.abs(off);
      };
      layer((h, y) => find(h, y) <= Math.max(wide(at = 0, find(h, y)) && wide(at), 0.62 / size), (h, y, i, j) => { find(h, y); color(at, off, i, j); }, line);
    }
    const feather = t => 0.35 + 0.65 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.86);

    for (const r of m.ribbons || []) strip(r.path, r.width, (t, d, i, j) => { const [c, b] = r.paint(t); set(i, j, tone(c, b - (Math.abs(d) > r.width(t) - 1 ? 1 : 0), i, j)); });
    for (const f of m.plumes || []) strip(f.path, t => f.width * feather(t), (t, d, i, j) => {
      const barb = Math.floor((t * 46 - Math.abs(d) * 0.9 + 60) / (small ? 4 : 2)) % 2, a = Math.abs(d);
      set(i, j, a < 0.7 / size ? m.plume[4] : barb ? tone(m.plume, 3.2 - a * 0.35, i, j) : tone(m.plume, 1.5 - a * 0.1 + v[0] * 0.3, i, j));
    });
    for (const w of m.wings || []) {
      layer((h, y) => inside(w.poly, h, y), (h, y, i, j) => {
        const dx = h - w.root[0], dy = y - w.root[1], r = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx);
        const R = Math.max(r, w.reach[Math.round((a / 2 / Math.PI + 0.5) * SLICES) % SLICES]), n = w.veins.length;
        let k = 0; while (k < n && a > w.veins[k]) k++;
        const lo = k ? w.veins[k - 1] : (w.veins[0] || 0) - 0.3, hi = k < n ? w.veins[k] : lo + 0.3, cell = n ? clamp((a - lo) / (hi - lo), 0, 1) : 0.5;
        const p = { h, y, i, j, r, R, a, k, cell, edge: R - r, s: r / R - 0.05 * Math.sin(cell * Math.PI) * w.rib };   // bands scallop between veins
        const got = w.paint(p, v);
        if (got === 'clear') return clear(i, j);
        let b = got[1];
        if (!got[2] && w.rib) {
          b += (1.5 * (1 - cell) - 0.5) * w.rib;
          if (!small && r > 9 && Math.min(Math.abs(a - lo), Math.abs(a - hi)) * r < 0.55) b -= 1.4 * w.rib;
        }
        set(i, j, tone(got[0], b, i, j));
      });
    }
    const q = m.horns;
    strip(q.path, q.width > 1.6 ? t => q.width * feather(t) : q.width, (t, d, i, j) => {
      const comb = q.thin && !small && Math.floor(t * 24) % 2;
      set(i, j, Math.abs(d) < 0.7 ? q.ramp[3] : comb ? BLACK : q.ramp[2]);
    }, q.light ? C.silver[1] : BLACK);
    const bd = m.body, oval = ([cy, rx, ry], y) => rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2));
    const parts = y => {
      const hd = oval(bd.head, y), th = oval(bd.thorax, y);
      let tl = 0;
      if (bd.tail && y > bd.tail[0] && y < bd.tail[1]) {
        const t = (y - bd.tail[0]) / (bd.tail[1] - bd.tail[0]);
        tl = bd.tail[2] * (bd.fan ? Math.sqrt(1 - t * t) * (t > 0.86 ? 0.9 : 1) : Math.sqrt(1 - t));
      }
      return [Math.max(hd, th, tl), tl > th && tl > hd ? 'tail' : th > hd ? 'thorax' : 'head'];
    };
    layer((h, y) => h < parts(y)[0], (h, y, i, j) => {
      const [w, part] = parts(y);
      const [c, b, flat] = bd.paint({ h, y, i, j, w, part, stripe: n => Math.floor(y - bd.head[0]) % n === 0 || (small && Math.floor(y - bd.head[0]) % n < 2) });
      set(i, j, tone(c, flat ? b : b + 0.5 - 2 * (h / (w + 0.01)) ** 2, i, j));
    });
    // eyes
    const [hy, hw] = bd.head, ex = Math.max(1.5, hw * 0.55);
    if (!small && !silhouette) for (const [a, b, c] of [[0, 0, BLACK], [1, 0, BLACK], [0, 1, BLACK], [1, 1, BLACK], [0, 0, C.cream[4]]]) set(Math.floor(ex) + a, Math.floor(hy - 1 - top) + b, c);

    const w = half * 2, px = new Uint8ClampedArray(w * hgt * 4);
    for (let j = 0; j < hgt; j++) for (let i = 0; i < half; i++) for (let k = 0; k < 4; k++)
      px[(j * w + half + i) * 4 + k] = px[(j * w + half - 1 - i) * 4 + k] = buf[(j * half + i) * 4 + k];
    return { w, h: hgt, px };
  }

  // ---------- lettering ----------
  const GLYPHS = {
    0:'01110 10001 10011 10101 11001 10001 01110', 1:'00100 01100 00100 00100 00100 00100 01110',
    2:'01110 10001 00001 00110 01000 10000 11111', 3:'01110 10001 00001 00110 00001 10001 01110',
    4:'00010 00110 01010 10010 11111 00010 00010', 5:'11111 10000 11110 00001 00001 10001 01110',
    6:'00110 01000 10000 11110 10001 10001 01110', 7:'11111 00001 00010 00100 00100 01000 01000',
    8:'01110 10001 10001 01110 10001 10001 01110', 9:'01110 10001 10001 01111 00001 00010 01100',
    A:'01110 10001 10001 11111 10001 10001 10001', B:'11110 10001 10001 11110 10001 10001 11110',
    C:'01110 10001 10000 10000 10000 10001 01110', D:'11110 10001 10001 10001 10001 10001 11110',
    E:'11111 10000 10000 11110 10000 10000 11111', F:'11111 10000 10000 11110 10000 10000 10000',
    G:'01110 10001 10000 10111 10001 10001 01110', H:'10001 10001 10001 11111 10001 10001 10001',
    I:'01110 00100 00100 00100 00100 00100 01110', J:'00001 00001 00001 00001 00001 10001 01110',
    K:'10001 10010 10100 11000 10100 10010 10001', L:'10000 10000 10000 10000 10000 10000 11111',
    M:'10001 11011 10101 10101 10001 10001 10001', N:'10001 11001 10101 10101 10011 10001 10001',
    O:'01110 10001 10001 10001 10001 10001 01110', P:'11110 10001 10001 11110 10000 10000 10000',
    Q:'01110 10001 10001 10001 10101 10010 01101', R:'11110 10001 10001 11110 10100 10010 10001',
    S:'01111 10000 10000 01110 00001 00001 11110', T:'11111 00100 00100 00100 00100 00100 00100',
    U:'10001 10001 10001 10001 10001 10001 01110', V:'10001 10001 10001 10001 10001 01010 00100',
    W:'10001 10001 10001 10101 10101 11011 10001', X:'10001 10001 01010 00100 01010 10001 10001',
    Y:'10001 10001 01010 00100 00100 00100 00100', Z:'11111 00001 00010 00100 01000 10000 11111',
    '#':'01010 01010 11111 01010 11111 01010 01010', ':':'0 0 1 0 1 0 0', '?':'01110 10001 00001 00110 00100 00000 00100', ' ':'000 000 000 000 000 000 000'
  };
  const ICONS = {
    flame: '0001000 0001100 0101110 0111110 1111111 1110111 0111110',
    glass: '1111111 0100010 0010100 0001000 0010100 0111110 1111111',
    star:  '0001000 0001000 1111111 0111110 0011100 0110110 0100010',
    WARM:  '0011100 0111110 0111110 0111110 0011100 0000000 0011100',
    UV:    '1111111 1111111 0000000 0101010 0101010 1001001 1001001',
    SUGAR: '0001000 0011100 0011100 0111110 0111110 0111110 0011100',
    FULL:  '0011100 0111110 1111111 1111111 1111111 0111110 0011100',
    HALF:  '0011100 0100110 1000111 1000111 1000111 0100110 0011100',
    NEW:   '0011100 0100010 1000001 1000001 1000001 0100010 0011100',
    ANY:   '0011100 0100110 1010111 1001011 1010111 0100110 0011100'
  };
  function bitmap(put, bits, x, y, c, m) {
    const rows = bits.split(' ');
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '1') put(x + i, y + j, c, m); });
    return rows[0].length;
  }
  function text(put, s, x, y, c, m) { for (const ch of s) x += bitmap(put, GLYPHS[ch], x, y, c, m) + 1; return x - 1; }
  const textWidth = s => [...s].reduce((n, ch) => n + GLYPHS[ch].split(' ')[0].length + 1, -1);

  // ---------- the moon ----------
  // turn 0 new, 0.5 full. Returns null off the disc, else [lit?, brightness]. x, y are from the middle, r is its radius.
  const CRATERS = [[-0.33, -0.44, 0.16], [0.3, -0.55, 0.11], [0.08, -0.18, 0.1], [0.52, -0.18, 0.15], [-0.6, -0.1, 0.12], [-0.2, 0.35, 0.18], [0.35, 0.4, 0.13]];
  function moonAt(x, y, r, turn) {
    const nx = x / r, ny = y / r, d = nx * nx + ny * ny;
    if (d > 1) return null;
    const limb = Math.sqrt(1 - ny * ny), edge = Math.cos(turn * 2 * Math.PI) * limb;
    const lit = turn < 0.5 ? nx > edge : nx < -edge;
    const crater = CRATERS.some(([a, b, q]) => Math.hypot(nx - a, ny - b) < q);
    return [lit, 1.9 - (nx + ny) * 0.65 - (crater ? 1 : 0)];
  }

  // ---------- the card ----------
  const PANEL = hex('#0e0b18'), PANEL_DOT = hex('#151029');
  const SKIES = { WARM: ramp('#1c0f1e #2f1624 #4a2029 #6d3230'), UV: ramp('#160f33 #1d1442 #261b54 #302465'), SUGAR: ramp('#08181c #0c2428 #123434 #1b473e') };
  const LAND = { WARM: hex('#120810'), UV: hex('#0b0820'), SUGAR: hex('#041012') };
  const STOCK = { WARM: ramp('#4a2110 #7d3d18 #b56a28 #e0a04a #ffdc96'), UV: ramp('#241a4c #3f2e7c #6550ac #9a86d8 #d6caff'), SUGAR: ramp('#0e2f2c #1a5147 #327a5f #63a97c #b4dea6') };

  function land(lure, x) {               // the height of the ground at a column
    if (lure === 'UV') {                 // pines
      let top = 3;
      for (const [px, ph] of [[8, 25], [17, 16], [26, 11], [37, 7], [73, 6], [84, 11], [94, 17], [103, 28]])
        for (let k = 0; k < ph; k++) if (Math.abs(x - px) <= k * 0.22 + (k % 5) * 0.45) { top = Math.max(top, ph - k); break; }
      return top;
    }
    if (lure === 'WARM') return 7 + Math.sin(x * 0.055 + 1) * 4 + (speck(x, 3) > 0.55 ? 2 : 0) + (speck(x, 9) > 0.85 ? 3 : 0);   // long grass on a hill
    return 4 + Math.sin(x * 0.3) + (x % 7 < 4 ? 1 : 0);
  }
  function backdrop(put, sp, number) {
    const sky = SKIES[sp.lure], seed = number & 1023, turn = { FULL: 0.5, HALF: 0.25, NEW: 0.02, ANY: -1 }[sp.moon];
    for (let y = PIC_TOP; y < PIC_BOT; y++) for (let x = 4; x < W - 4; x++) {
      const cloud = Math.sin(x * 0.09 + Math.sin(y * 0.35) * 1.3 + seed) + Math.sin(y * 0.42 + 1);
      let c = sky[clamp(Math.floor((y - PIC_TOP) / 42 - 0.3 + (cloud > 1.1 ? 0.8 : 0) + dith(x, y) * 0.7), 0, 3)];
      const star = speck(x + seed, y * 7);
      if (star > (turn < 0 ? 0.986 : 0.994)) c = C.moon[star > 0.996 ? 2 : 0];
      if (turn >= 0) {
        const mo = moonAt(x - 55.5, y - 49, 27, turn), mr = Math.hypot(x - 55.5, y - 49);
        if (mo && mo[0] && !(y - 49 > 5 && Math.sin(x * 0.12 + 2) + (y - 49) / 7 > 2)) c = C.moon[clamp(Math.floor(mo[1] + dith(x, y) * 0.7), 0, 2)];
        else if (mo && !mo[0]) c = mr > 26 && sp.moon === 'NEW' ? C.moon[0] : sky[0];
      }
      put(x, y, c, SKY);
    }
    for (let x = 4; x < W - 4; x++) {
      const g = land(sp.lure, x);
      for (let y = Math.round(PIC_BOT - g); y < PIC_BOT; y++) put(x, y, LAND[sp.lure]);
      if (sp.lure === 'SUGAR') {         // tree trunks either side, with sap on the bark
        const side = x < W / 2 ? x - 4 : W - 5 - x, x0 = x < W / 2 ? 0 : 50;
        for (let y = PIC_TOP; y < PIC_BOT; y++) {
          const w = 7 + Math.sin(y * 0.07 + x0) * 2 + Math.max(0, y - 108) * 0.35;
          if (side < w) put(x, y, side > w - 2 ? hex('#16302a') : (side * 3 + Math.floor(y / 5) * 2) % 5 === 0 ? hex('#0c2220') : LAND.SUGAR);
          const drip = 34 + x0 * 0.7;
          if (side === 4 && y > drip && y < drip + 17 || Math.abs(side - 4) === 1 && y > drip + 13 && y < drip + 17) put(x, y, C.amber[y > drip + 12 ? 3 : 1]);
        }
      }
    }
  }

  // The whole card as { art, mask }: art is RGB, mask says which pixels can take foil.
  function card(sp, number, { known = true } = {}) {
    const art = new Uint8ClampedArray(W * H * 3), mask = new Uint8Array(W * H);
    const put = (x, y, c, m = NONE) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = y * W + x;
      art[i * 3] = c[0]; art[i * 3 + 1] = c[1]; art[i * 3 + 2] = c[2]; mask[i] = m;
    };
    const stock = known ? STOCK[sp.lure] : ramp('#15131f #211e2e #2f2b40 #423d57 #5c5674');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.min(x, y, W - 1 - x, H - 1 - y), lit = x < y * W / H || y < 3 ? (Math.min(x, y) === d) : false;
      if (d < 3) put(x, y, stock[d === 1 ? 3 : d === 0 ? (lit ? 2 : 1) : (lit ? 1 : 2)], FRAME);
      else put(x, y, d > 3 && y >= PIC_BOT && x % 2 && y % 2 ? PANEL_DOT : PANEL);
    }
    if (known) backdrop(put, sp, number);
    else for (let y = PIC_TOP; y < PIC_BOT; y++) for (let x = 4; x < W - 4; x++) put(x, y, hex(dith(x, y) * 1.4 < (y - PIC_TOP) / 110 ? '#1a1728' : '#141120'));
    const m = moth(sp.id, number, 1, known ? null : hex('#2e2945'));
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
      const o = (j * m.w + i) * 4, y = j + PIC_TOP - 2;
      if (m.px[o + 3] && y >= PIC_TOP && y < PIC_BOT && i > 3 && i < W - 4) put(i, y, [m.px[o], m.px[o + 1], m.px[o + 2]]);
    }
    const dim = C.silver[1], ink = c => known ? c : dim;
    text(put, sp.name, 9, 8, C.silver[known ? 4 : 2], known ? INK : NONE);
    bitmap(put, ICONS[sp.lure], W - 16, 8, STOCK[sp.lure][known ? 3 : 2]);
    let x = 10;
    x += bitmap(put, ICONS.flame, x, 130, ink(C.amber[2])) + 2; text(put, known ? String(sp.flame) : '?', x, 130, ink(C.cream[3]));
    x = Math.round((W - 9 - textWidth(sp.moon)) / 2) - 3;
    bitmap(put, ICONS[sp.moon], x, 130, C.moon[known ? 1 : 0]); text(put, sp.moon, x + 9, 130, C.cream[known ? 3 : 1]);
    const stay = known ? '0:' + String(sp.stay).padStart(2, '0') : '?';
    x = W - 10 - textWidth(stay); text(put, stay, x, 130, ink(C.cream[3])); bitmap(put, ICONS.glass, x - 9, 130, ink(C.cream[1]));
    for (let i = 0; i < sp.stars; i++) bitmap(put, ICONS.star, 9 + i * 9, 142, known ? C.silver[4] : C.silver[2], known ? INK : NONE);
    if (known) { const id = '#' + number.toString(16).toUpperCase().padStart(6, '0'); text(put, id, W - 9 - textWidth(id), 142, C.cream[1]); }
    return { art, mask };
  }

  return { W, H, PIC_TOP, PIC_BOT, NONE, SKY, FRAME, INK, C, BLACK, SKIES, LAND, dith, clamp, hex, ramp, speck, moth, card, moonAt, text, textWidth, bitmap, ICONS };
})();
