// ===== Crescent Sands' finds and Cormorant Rock's presents (island-gifts.js) out on the ground, and the birds coming for a
// fish or all leaving at once. The things themselves are ordinary dropped things (goods.js) with d.gift set: yours to pick
// up like any other, but not shown to other players, who've a beach of their own.
let giftsLaid = false, giftSpots = null, roostThief = null; // roostThief: the one on its way to a fish, { t: when it set off, d, from }
// along the cove at the east end, by the tide pools: just above the water, every 9m
function beachSpots() {
  if (giftSpots) return giftSpots;
  const I = WILD_ISLANDS.find(o => o.id === 'sand');
  return (giftSpots = Array.from({ length: BEACH_SPOTS }, (_, k) => {
    const y = 105.6 + k * .9; let x = 712; while (x < 730 && wildIslandEdge(x, y, I) > .45) x += .05;
    return [x - hash(k, 1, 2001) * .25, y];
  }));
}
const giftsNear = () => px > 640; // (out by those two islands: nobody else needs them lying about)
function giftsClear() { for (let k = dropped.length - 1; k >= 0; k--) if (dropped[k].gift) dropped.splice(k, 1); giftsLaid = false; }
function giftsLay() { // put out whatever there is, afresh
  giftsClear();
  const lay = (e, x, y) => dropped.push({ ...JSON.parse(JSON.stringify(e.it)), x, y, at: '', z: outdoorGroundHeight(x, y), gift: e });
  for (const e of beach.here) lay(e, ...beachSpots()[e.spot]);
  roost.gifts.forEach((e, k) => lay(e, ROOST.sign[0] - .32 + (k % 3) * .16, ROOST.sign[1] + .22 + Math.floor(k / 3) * .16));
  giftsLaid = true;
}
const giftTake = e => e.why ? beachTake(e) : roostTake(e); // (goods.js pickUpDropped)
// what you left lying too near the water goes out with the tide
function tideTakes() {
  let any = false;
  for (let k = dropped.length - 1; k >= 0; k--) {
    const d = dropped[k];
    if (d.at !== '' || d.gift || (d.z || 0) > .3 || near(d.x, d.y, px, py) < 3 || roostNear(d.x, d.y) || ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => seaAt(d.x + u * .8, d.y + v * .8) && !onPier(d.x + u * .8, d.y + v * .8))) continue;
    const { x, y, at, z, displayZ, displaySize, netId, ...it } = d; if (beachLose(it)) { dropped.splice(k, 1); any = true; }
  }
  if (any && net.on) netSendDrops();
}
function stepIslandGifts(dt) {
  if (!worldReady || dream) return;
  beach.rough = Math.max(beach.rough, storm);
  const day = tideDay();
  if (beach.day !== day) {
    if (beach.day != null) tideTakes();
    if (!(mode === 'room' && room.kind === 'jail')) lostSort(); // (what they weren't going to keep for you: backroom-shop.js)
    const took = beachTide(day); giftsLaid = false;
    if (took.length) say(`The tide's had your ${ITEMS[took[0]].name}.`, 4);
  }
  if (roost.day !== day) { roostMorning(day); giftsLaid = false; }
  if (mode !== 'room') { if (!giftsNear()) { if (giftsLaid) giftsClear(); } else if (!giftsLaid) giftsLay(); }
  stepRoost();
}
function stepRoost() {
  if (roostThief) {
    const { d, t } = roostThief, s = T - t;
    if (s > ROOST_FLY && !roostThief.got) {
      roostThief.got = true; const k = dropped.indexOf(d);
      if (k < 0) roostThief.missed = true; // (you picked it up again)
      else {
        const what = roostOffer(d);
        if (what === 'gone') { roost.leftT = T; roostThief = null; if (near(px, py, ROOST.x, ROOST.y) < 14) say('They look at it. Then they go.', 4); return; }
        if (what) { dropped.splice(k, 1); if (net.on) netSendDrops(); } else roostThief.missed = true;
      }
    }
    if (s > ROOST_FLY * 2) roostThief = null;
    return;
  }
  if (roostAway() || mode === 'walk' && !roostNear(px, py) || tod < 5 || tod > 21) return; // (asleep)
  const d = dropped.find(d => d.at === '' && !d.gift && ITEMS[d.id].kind === 'fish' && roostNear(d.x, d.y) && !(d.z > outdoorGroundHeight(d.x, d.y) + .3)); if (!d) return;
  const sp = CORMORANT_SPIRES[0]; roostThief = { t: T + 1.5, d, from: [sp.x, sp.y, terrainHeight(sp.x, sp.y) + sp.h + .1] };
}
const ROOST_FLY = 3.2; // seconds down from the stack, and back up
// drawn with the rest of the birds (island-sights.js drawIslandLife)
function drawRoostThief() {
  const R = roostThief; if (!R || T < R.t) return;
  const s = Math.min(2, (T - R.t) / ROOST_FLY), k = s < 1 ? s : 2 - s, e = k * k * (3 - 2 * k), { from: [fx_, fy_, fz], d } = R, back = s > 1 ? -1 : 1;
  const x = fx_ + (d.x - fx_) * e, y = fy_ + (d.y - fy_) * e, z = fz + ((d.z || 0) + .03 - fz) * e + Math.sin(e * Math.PI) * .12;
  drawAnimal(x - px, y - py, z, ISLAND_BIRD_SIZE.cormorant, (d.x - fx_) * back, (d.y - fy_) * back, ISLAND_CORMORANT_LOOK, k > .5 && k < .8 && back > 0 ? 5 : 1 + (Math.floor(T * 7) & 1));
}
// how far off they've got since they all left: 0 at home, or seconds; Infinity once there's nothing to see
const roostLeft = () => !roostAway() ? 0 : roost.leftT == null || T - roost.leftT > 14 ? Infinity : Math.max(1e-3, T - roost.leftT);
const onRoost = b => b.kind === 'cormorant' && near(b.x ?? b.cx, b.y ?? b.cy, ROOST.x, ROOST.y) < 14;
function roostLeaving(seed, x, y, z, s) { // one of them, s seconds after: up, and away to the east
  const t = Math.max(0, s - hash(seed, 1, 2002) * 2.5), an = -.5 + hash(seed, 2, 2002);
  return { x: x + Math.cos(an) * t * t * .12, y: y + Math.sin(an) * t * t * .12, z: z + t * .11, dx: Math.cos(an), dy: Math.sin(an), frame: t ? 1 + (Math.floor(T * 6 + seed) & 1) : 0 };
}
// a heap of weed at each find, so there's something to walk over to
function drawBeachWrack() {
  if (near(px, py, 717, 111) > 30) return;
  for (const e of beach.here) {
    const [x, y] = beachSpots()[e.spot], vx = x - px + .13, vy = y - py - .03; if (!inView(vx, vy, .15)) continue;
    const z = terrainHeight(x, y), turn = hash(e.spot, 3, 2001) * 3;
    for (let k = 0; k < 4; k++) { // four rounded clumps, knee high at the most
      const u = (k - 1.5) * .06, v = hash(e.spot, k, 2003) * .07, r = .05 + hash(e.spot, k, 2004) * .025, h = .022 + hash(e.spot, k, 2005) * .022, c = Math.cos(turn + k), n = Math.sin(turn + k);
      drawBox({ ...boxAt(vx + u, vy + v, c, n, r, r * .7, z - .01, z + h), planes: landmarkPlanes(r, r * .7, z - .01, z + h, 'hip') }, (i, t, L) => { const f = coveDetail(t, .03); BG[i] = C(hash(Math.floor(HIT.u * 220 + HIT.w * 300), Math.floor(HIT.v * 90), k) > .7 ? BRICK : GREEN, (1 + L * .16) * (.7 + .5 * hash(Math.floor(HIT.u * 300), Math.floor(HIT.w * 200), 7) * f)); set(i, ' ', 0); return true; }, rayMansard);
    }
  }
}

// ---- the four new things, in your hand and on the ground
const heldBeachFind = it => sculptSurface(28, 19, (x, y) => {
  const glint = Math.sin(T * 2.3) > .9;
  if (it.id === 'seashell') { // a scallop: ribs out of the hinge
    const X = x, Y = y - 5, r = Math.hypot(X / 1.05, Y), an = Math.atan2(X, -Y);
    if (Math.abs(X) < 2.6 && y > 4.4 && y < 6.6) return dLit(.6, WARM, 8);
    if (Math.abs(an) > 1.15 || r > 11 + Math.cos(an * 11) * .6) return null;
    return dLit((Math.cos(an * 11) > -.2 ? .85 : .35) - Math.abs(an) * .15, r > 8.5 && r < 9.6 ? ORANGE : WARM, 11);
  }
  if (it.id === 'seaglass') {
    const e = Math.hypot(x / 6.4, y / 4.6) + Math.sin(Math.atan2(y, x) * 3 + 1) * .12; if (e > 1) return null;
    return dLit(.9 - e * .45 - (x + y) * .02, GREEN, e > .85 ? 13 : 9);
  }
  if (it.id === 'goldtooth') { // a molar: the crown, two roots
    if (y < 1.6) return Math.abs(x) < 4.6 - Math.max(0, -y - 4) * .5 && y > -6 + (Math.abs(x) < 1.2 ? 1 : 0) ? glint && x < -2 && y < -2 ? ['*', C(WHITE, 15)] : dLit(.85 - x * .06, YEL, 10) : null;
    return y < 8 && Math.abs(Math.abs(x) - 2.6) < 1.7 - (y - 1.6) * .2 ? dLit(.7 - x * .05, WARM, 10) : null;
  }
  if (Math.abs(Math.hypot(x, (y + 4.6)) - 2.6) < .55 && !(x > .8 && y > -4.6)) return dLit(.8, YEL, 12); // the hook
  if (Math.abs(x) < .6 && y > -2.4 && y < -.6) return dLit(.7, YEL, 11);
  const w = y < 1.4 ? 2.4 + (y + .6) * 1.1 : 4.6 * (1 - (y - 1.4) / 6.2);
  return y >= -.6 && y < 7.6 && Math.abs(x) < w ? glint && y < 2 ? ['*', C(WHITE, 15)] : dLit(.9 - Math.abs(fract((x + y) * .28) - .5), CYAN, 13) : null;
});
for (const id of ['seashell', 'seaglass', 'goldtooth', 'earring']) DENSE[id] = heldBeachFind;
Object.assign(DROPPED_ART, {
  seashell: () => [[' .-.-. ', '(|||||)', ' \\|||/ ', "  '-'"], () => C(WARM, 14)],
  seaglass: () => [[' .--. ', '(    )', " `--'"], () => C(GREEN, 13)],
  goldtooth: () => [['.-^-.', '|   |', '|/ \\|'], () => C(YEL, 14)],
  earring: () => [[' (', ' |', '/#\\', '\\#/'], c => c === '#' ? C(CYAN, 15) : C(YEL, 14)],
});

// ---- dev tools (dev.js, Other)
function giftsDev(act) {
  const go = (x, y, an) => { closeDev(); devFree(); devAt(x, y, an); };
  return `<div class="grp">island gifts</div><p class="note">on the sand: ${beach.here.length}; still out there: ${beach.lost.length}; cormorants: ${roostAway() ? `back on day ${roost.gone} (today is ${dayNum})` : `at home, ${fmt$(roost.offered)} of fish today`}</p><div class="bar">
    ${act('New tide', () => { beach.day = roost.day = -99; go(716, 108, 0); })}${act('Storm tide', () => { beach.day = roost.day = -99; beach.rough = 1; go(716, 108, 0); })}${act('Something you haven\'t lost yet', () => { const w = beachTwin(); if (w && beach.here.length) { Object.assign(beach.here[0], { it: { ...w }, why: 'same' }); giftsLaid = false; } go(716, 108, 0); })}
    ${act('To the roost', () => go(697.6, 354.2, -.4))}${act('Birds back', () => { roost.gone = roost.leftT = null; })}${act('Behind the waterfall', () => go(FERN_CRAG.gap, 194.9, -Math.PI / 2))}</div>`;
}
