// ===== the islands' fish (island-fish.js) in your hand and off the hook, and the catch log at the bait hut
// the ones that aren't just a fish of another colour. Head to the left, as denseFish does it; each gives what's at (x, y)
const ISLAND_FISH_ART = {
  // plated and long, moss down its back, whiskers under its nose
  mosssturgeon: { W: 38, H: 11, nose: 10.6, cell(x, y, tail) {
    if (x > 7) { const s = x - 7; return s < 3.4 && y < 1.2 + s * .25 && y > -.6 - s * 1.1 && !(s > 2 && y > -.6) ? dLit(.6, GREEN, 6) : null; } // (the top of its tail's much the longer)
    if (y > .9 && y < 2.4 && x < -6.6 && x > -8.6 && Math.abs(fract(x) - .5) < .22) return [':', C(WARM, 11)];
    const wide = x < -6 ? 1.9 * Math.max(0, (x + 10.6) / 4.6) ** .7 : 1.9 * (1 - Math.max(0, x) / 11), up = y + wide;
    if (up > -.9 && up < .35 && x > -6.6 && hash(Math.floor(x * 1.7), 3, 1977) > .3) return dLit(.6 + hash(Math.floor(x * 1.7), 4, 1977) * .4, GREEN, 12); // the moss
    if (Math.abs(y) > wide) return null;
    if (Math.hypot((x + 7.7) / .5, (y + .5) / .5) < 1) return ['o', C(WHITE, 15)];
    if (Math.abs(y) < .5 && x > -5.5 && fract(x * .62) < .5) return dLit(.9, STONE, 11); // the plates along its side
    return y > wide * .4 ? dLit(.7, WARM, 9) : dLit(.75 - y * .12, GREEN, 5);
  } },
  // small and dark, a row of lights along it and one hung out in front
  lanternfish: { W: 28, H: 13, nose: 7.2, cell(x, y, tail) {
    const pulse = .75 + .25 * Math.sin(T * 2.2), lamp = Math.hypot(x + 6.6, y + 3.2);
    if (lamp < 1.05) return ['@', C(lamp < .6 ? WHITE : YEL, 9 + pulse * 6)];
    if (Math.abs(y + 3.9 - (x + 4.6) ** 2 * .17) < .4 && x < -3.4 && x > -6.4) return ['-', C(BLUE, 8)];
    if (x > 4.4) return Math.abs(y) < Math.min(2.6, (x - 4.4) * 1.2 + .4) && x < 7 ? dLit(.6, BLUE, 6) : null;
    if (dEll(x, y, -.4, 0, 5.2, 2.9) > 1) return null;
    if (Math.hypot((x + 3.5) / .8, (y + .7) / .8) < 1) return ['o', C(CYAN, 15)];
    if (Math.abs(y - 1.2) < .5 && fract(x * .55) < .5) return ['o', C(CYAN, 7 + 8 * pulse * (.5 + .5 * Math.sin(T * 3 - x)))];
    return dLit(dBall(x, y, -.4, 0, 5.2, 2.9), BLUE, 4);
  } },
  // two claws out in front, a jointed tail behind
  lobster: { W: 38, H: 15, nose: 10.6, stiff: true, cell(x, y) {
    const snap = Math.sin(T * 2.6) * .35;
    for (const s of [-1, 1]) {
      const cy = s * (3.7 + snap * s), big = s < 0 ? 1.15 : 1;
      if (dEll(x, y, -7.4, cy, 2.9 * big, 1.6 * big) < 1 && !(x < -7.6 && Math.abs(y - cy) < .4)) return dLit(dBall(x, y, -7.4, cy, 2.9 * big, 1.6 * big), BLUE, 8);
      if (x > -5 && x < -2.4 && Math.abs(y - s * (3.4 - (x + 5) * .75)) < .55) return dLit(.5, BLUE, 7); // the arm
      if (x > -2.6 && x < 2.4 && fract(x * .7) < .34 && y * s > 1.5 && y * s < 3.6) return dLit(.45, BLUE, 6); // legs
      if (x < -3.6 && x > -10.4 && Math.abs(y - s * (.5 + (x + 3.6) ** 2 * .012)) < .3) return ['-', C(RED, 12)]; // feelers
      if (Math.hypot((x + 3.7) / .5, (y - s * .75) / .5) < 1) return ['o', C(WHITE, 14)];
    }
    if (x > 8) return x < 10.8 && Math.abs(y) < (x - 7) * .85 && Math.abs(fract(y * .8) - .5) > .1 ? dLit(.8, BLUE, 8) : null; // the fan
    if (x < 2.2) return dEll(x, y, -.7, 0, 3.5, 2.1) < 1 ? dLit(dBall(x, y, -.7, 0, 3.5, 2.1), BLUE, 7) : null;
    return Math.abs(y) < 1.75 - (x - 2) * .1 ? dLit(fract(x * .75) < .25 ? .25 : .8 - Math.abs(y) * .15, BLUE, 8) : null;
  } },
  // a great blunt head, more teeth than it needs, and a long ribbon of a body
  wolffish: { W: 38, H: 13, nose: 10.4, cell(x, y) {
    const wide = x < -5 ? 3.6 * Math.sqrt(Math.max(0, 1 - ((x + 5) / 5.4) ** 2)) : 3.6 * (1 - (x + 5) / 17) ** 1.1;
    if (x < -10.2 || x > 10.8 || Math.abs(y) > wide + (x > -4 && fract(x * 1.3) < .6 ? .8 : 0)) return null;
    if (Math.abs(y) > wide) return dLit(.45, GRAY, 6); // a fin all the way along, above and below
    if (Math.hypot((x + 7.2) / .7, (y + 1.5) / .6) < 1) return ['o', C(YEL, 15)];
    if (x < -5.6 && y > -.1 && y < 1.7) return fract(x * 1.1) < .55 && (y < .55 || y > 1.1) ? ['v', C(WHITE, 15)] : ['#', C(RED, 4)]; // the mouth
    if (x > -3.6 && fract(x * .32 + .1) < .3) return dLit(.35, GRAY, 3); // bars
    return dLit(.85 - (y + wide) / wide * .25, GRAY, 7);
  } },
  // a diamond seen from above, the wings lifting, and a whip of a tail
  stingray: { W: 40, H: 17, nose: 9.4, cell(x, y) {
    const flap = Math.sin(T * 3) * .12, u = (x + 3.4) / 6, v = Math.abs(y) / 7.2;
    if (Math.abs(u) + v * (1 + flap) < 1) {
      if (Math.hypot((x + 6.4) / .6, (Math.abs(y) - 1.1) / .55) < 1) return ['o', C(WHITE, 15)];
      if (Math.abs(u) + v * (1 + flap) > .86) return dLit(.9, WARM, 9); // the pale edge
      return hash(Math.floor(x * 1.4), Math.floor(y * 1.1), 1978) > .84 ? dLit(1, CYAN, 9) : dLit(.9 - v * .5, BRICK, 7);
    }
    return x > 1 && x < 11.4 && Math.abs(y - Math.sin(x * .5 + T * 2.4) * .5) < .75 - x * .045 ? dLit(.5, BRICK, x > 5 && x < 6 ? 12 : 6) : null; // (the barb, partway along)
  } },
  // flat and next to nothing: an edge, its bones, two eyes on the one side
  glassflounder: { W: 30, H: 14, nose: 7.6, cell(x, y) {
    const e = dEll(x, y, -1, 0, 6.4, 4), shine = .5 + .5 * Math.sin(x * .5 + y * .3 - T * 1.4);
    if (x > 5) return Math.abs(y) < (x - 4.4) * .9 && x < 7.6 && fract(y * .7) < .5 ? ['-', C(CYAN, 7)] : null;
    if (e > 1) return null;
    for (const [ex, ey] of [[-5, -1], [-4, .5]]) if (Math.hypot((x - ex) / .55, (y - ey) / .5) < 1) return ['o', C(GRAY, 13)];
    if (e > .86) return ['/', C(CYAN, 9 + shine * 5)];
    if (Math.abs(y) < .4 && x > -4) return ['-', C(WHITE, 12)]; // the spine
    if (x > -3.4 && fract((x + Math.abs(y) * .5) * .5) < .24) return ['/', C(WHITE, 7 + shine * 3)]; // the ribs
    return Math.abs(shine - .97) < .03 ? ['.', C(WHITE, 10)] : null; // (and through the rest of it, whatever's behind)
  } },
  // a fish. It looks at you, and it can wait
  tenant: { W: 32, H: 14, nose: 8.4, stiff: true, cell(x, y) {
    if (x > 5.2) return Math.abs(y) < .7 + (x - 5.2) * .8 && x < 8.4 ? dLit(.55, WARM, 6) : null;
    if (y < -3.2 && y > -4.6 && x > -2 && x < 3) return dLit(.5, WARM, 6);
    if (dEll(x, y, -1.4, 0, 7, 3.7) > 1) return null;
    const blink = fract(T / 7) < .02;
    for (const ex of [-6, -3.6]) { // both of them on this side
      if (Math.hypot((x - ex) / .95, (y + .9) / (blink ? .2 : .75)) < 1) return Math.hypot((x - ex) / .45, (y + .9) / .45) < 1 ? ['@', C(GRAY, 1)] : ['o', C(WHITE, 15)];
      if (Math.abs(x - ex) < 1 && Math.abs(y + 2.1) < .3) return ['-', C(BRICK, 6)]; // brows
    }
    if (Math.abs(x + 4.8) < 1.5 && Math.abs(y - 1.2) < .35) return ['-', C(BRICK, 5)]; // a mouth, quite level
    if (Math.abs(x + 4.8) < .35 && y > -.3 && y < .6) return dLit(.35, WARM, 7); // is that a nose
    return dLit(dBall(x, y, -1.4, 0, 7, 3.7), WARM, x < -1.8 ? 9 : 7);
  } },
  octopus: { W: 34, H: 19, nose: 8, stiff: true, upright: true, cell(x, y) {
    if (dEll(x, y, 0, -4, 4.2, 4.6) < 1) {
      if (Math.hypot((Math.abs(x) - 1.7) / .7, (y + 1.8) / .7) < 1) return Math.abs(Math.abs(x) - 1.7) < .5 && Math.abs(y + 1.8) < .3 ? ['-', C(GRAY, 2)] : ['o', C(YEL, 15)];
      return dLit(dBall(x, y, 0, -4, 4.2, 4.6), RED, hash(Math.floor(x * 1.5), Math.floor(y), 1979) > .8 ? 10 : 7);
    }
    if (y > -.6) for (let k = 0; k < 6; k++) { // three arms a side, each bowing out, back in, and curling up at its tip; none hangs straight down the middle
      const sg = k % 2 ? 1 : -1, n = k >> 1, long = [7.6, 7, 4.4][n], d = (y + .6) / long, sway = Math.sin(T * 1.8 + k * 1.9) * d * .6;
      const at = e => sg * ([1.1, 2.3, 3.2][n] + (n ? [0, 3.2, 5][n] * Math.sin(e * 2.3) : .9 * Math.sin(e * 6.4) + e * 1.4)), cx = at(Math.min(1, d)) + sway, w = .85 - d * .35;
      if (d < 1 && Math.abs(x - cx) < w) return n && (x - cx) * sg < -.2 && fract(y * .5 + n * .3) < .45 ? ['o', C(WARM, 13)] : dLit(.85 - n * .15 - d * .2, RED, 7);
      const tx = at(1) + Math.sin(T * 1.8 + k * 1.9) * .6 + sg * 1.1, r = Math.hypot(x - tx, (y + .6 - long) / .9); // the curl
      if (r > .55 && r < 1.4 && !(y + .6 < long && (x - tx) * sg < .2)) return dLit(.7 - n * .15, RED, 7);
    }
    return null;
  } },
  // round and pale, craters and all
  moonfish: { W: 32, H: 18, nose: 7.6, cell(x, y) {
    if (x > 5.4) return Math.abs(y) < 1 + (x - 5.4) * 1.3 && x < 7.8 && !(x > 6.6 && Math.abs(y) < .9) ? dLit(.8, RED, 9) : null;
    if (x > 0 && x < 3.4 && Math.abs(y) > 5.6 && Math.abs(y) < 8.2 - x * .5) return dLit(.7, RED, 9);
    if (dEll(x, y, -.8, 0, 6.6, 6.6) > 1) return null;
    if (Math.hypot((x + 4.7) / .8, (y + 1.2) / .8) < 1) return ['o', C(GRAY, 2)];
    if (x < -6.4 && Math.abs(y - .7) < .5) return ['<', C(RED, 11)];
    for (const [cx, cy, r] of [[1.8, -2.6, 1.4], [-1.2, 2.8, 1.7], [3, 1.8, 1], [-1, -4.3, .9]]) if (Math.hypot(x - cx, y - cy) < r) return dLit(.55, STONE, 10);
    return dLit(.55 + dBall(x, y, -.8, 0, 6.6, 6.6) * .45, WHITE, 11);
  } },
};
function denseIslandFish(it) {
  const p = ISLAND_FISH_ART[it.id], swing = FLAPPING(it) ? Math.sin(T * 14) : Math.sin(T * 1.3) * .2;
  const cell = (x, y) => p.cell(x, p.stiff ? y : y - swing * Math.max(0, x) / 9 * 1.3); // (the tail end swings)
  if (!it.hang || p.upright) return sculptSurface(p.W, p.H, cell);
  return sculptSurface(Math.round(p.H / D_ASPECT), Math.round(p.W * D_ASPECT), (x, y) => { // hooked by the mouth: head up
    const c = cell(y + p.W * D_ASPECT / 2 - p.nose - .5, x); return c && [HANG_CH[c[0]] ?? c[0], c[1]];
  });
}
for (const id in ISLAND_FISH_ART) DENSE[id] = denseIslandFish;
Object.assign(DROPPED_ART, {
  lobster: () => [['(\\/)        ', ' \\\\ ___ ____', '  >(o__|_|_|}', ' // ', '(/\\)'], c => c === 'o' ? C(WHITE, 15) : C(BLUE, 13)],
  stingray: () => [['    /\\', '  /    \\', '<  o o  >~~~', '  \\    /', '    \\/'], c => c === 'o' ? C(WHITE, 15) : C(BRICK, 13)],
  octopus: () => [['   .--.', '  ( oo )', '  /||||\\', ' ( )()( )'], c => c === 'o' ? C(YEL, 15) : C(RED, 13)],
  lanternfish: () => [['o_', '  <o)))><'], (c, r) => r === 0 && c === 'o' ? C(YEL, 15) : C(c === ')' ? CYAN : BLUE, 13)],
  tenant: () => [['  <oo)  )><'], c => c === 'o' ? C(WHITE, 15) : C(WARM, 13)],
});

// ---- the log: L at the hut's counter
const catchLogRow = (id, rare) => {
  const e = fishLog.seen[id], d = ITEMS[id];
  return `<tr data-catch="${id}"${e ? '' : ' style="opacity:.45"'}><td style="padding:2px 5px">${e ? d.name : rare ? '?' : d.name}</td><td style="padding:2px 5px;text-align:right">${e ? `${e.n} &middot; best ${e.kg}kg` : 'not yet'}</td></tr>`;
};
function openCatchLog() {
  if (shopEl?.style.display === 'flex') hidePanel(shopEl);
  fishingCompetitionEl ||= panel('fishing-competition'); // (the hut's other notice: the same board, and E and Esc already shut it)
  showPanel(fishingCompetitionEl, `<h1>Catch log</h1><p class="sub">${catchCount()} of ${CATCH_IDS.size} kinds landed</p>
    ${CATCH_PAGES.map(p => `<h2>${p.name}</h2><table style="width:100%;font:inherit">${p.ids.map(id => catchLogRow(id, id === p.rare)).join('')}</table>`).join('')}
    <button class="item" data-log-back>Back to the counter</button><p class="hint">E / Esc: close</p>`);
  fishingCompetitionEl.onclick = e => { if (e.target.closest('[data-log-back]')) { hidePanel(fishingCompetitionEl); useHut(); } };
}
function addCatchLogRow() {
  const row = document.createElement('button'); row.className = 'item'; row.dataset.catchLog = '';
  row.innerHTML = `<span class="k">L</span><span>Catch log &middot; ${catchCount()} of ${CATCH_IDS.size} kinds</span>`;
  row.onclick = openCatchLog; shopEl.querySelector('.panel').append(row);
}
