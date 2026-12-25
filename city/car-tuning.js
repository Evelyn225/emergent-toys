// ===== tuning and the look of a car (DRIVING_PLAN.md, tier 5): fitted at any AUTO REPAIR to a car you own
// (garage-ui.js), kept with it (save.js). c.tune = { tyres, springs, brakes, diff, turbo, engine, gears } (each a key
// below; missing: stock); c.look = { stripe, rims, tint, glow, wing, kit } (stripe: a colour, -1 none; rims: a RIMS key;
// tint: 0/1; glow: a colour for the neon under it; wing: a WINGS key, a spoiler, and kit: a KITS key, a body kit, both
// of which the physics reads too). The physics reads one resolved spec, carTune(c), cached on the car till the tune
// changes. Stolen cars and the traffic are stock.
const TUNING = {
  tyres: {
    street: { name: 'Street tyres', price: 0, note: 'what it came with' },
    sport: { name: 'Sport tyres', price: 180, grip: 1.07, wet: 1.15, heat: 1.3, wear: 1.8, note: 'more grip; worse in the wet; wear faster' },
    slick: { name: 'Semi-slicks', price: 320, grip: 1.14, wet: 1.6, heat: 1.6, wear: 3, note: 'the most grip when dry and warm; treacherous in rain' },
    winter: { name: 'Winter tyres', price: 150, grip: .96, wet: .5, heat: .8, wear: 1.2, ice: 1.8, note: 'lose half as much grip in rain and snow; better on ice; a little less when dry' },
  },
  springs: {
    stock: { name: 'Stock springs', price: 0, note: 'what it came with' },
    soft: { name: 'Comfort springs', price: 120, hz: .8, roll: 1.3, grip: .98, note: 'soaks up kerbs; leans more' },
    sport: { name: 'Sport springs', price: 250, hz: 1.3, roll: .65, cg: .95, grip: 1.03, note: 'stiffer and flatter through corners' },
    lowered: { name: 'Lowered', price: 300, hz: 1.55, roll: .5, cg: .85, grip: 1.05, kerb: 1.6, note: 'low and flat; every kerb a jolt' },
  },
  brakes: {
    stock: { name: 'Stock brake balance', price: 0, bias: .65, note: 'two thirds on the front' },
    front: { name: 'Brake bias forward', price: 40, bias: .8, stop: 1.15, note: 'stops shorter and stays straight; pushes wide braking into a turn' },
    rear: { name: 'Brake bias rearward', price: 40, bias: .54, note: 'the tail comes round braking into a corner' },
  },
  diff: {
    open: { name: 'Open differential', price: 0, note: 'what it came with' },
    lsd: { name: 'Limited-slip diff', price: 280, cap: 1.08, hold: .5, note: 'puts the power down out of corners; holds a drift on the throttle' },
  },
  turbo: {
    none: { name: 'No turbo', price: 0, note: 'what it came with' },
    kit: { name: 'Turbo kit', price: 600, pull: 1.16, top: 1.06, power: 1.1, spool: 1.4, note: 'a big shove once it spools up; lag below that' },
  },
  // accel: the pull off the line and through the gears; power: how long it keeps pulling as the speed builds (what
  // the top speed comes down to, against the air); limit: top gear runs out of revs at this share of the speed the
  // air would hold it to; final: the gearing (revs at a speed: shorter gears rev higher)
  engine: {
    stock: { name: 'Stock engine', price: 0, note: 'what it came with' },
    remap: { name: 'ECU remap', price: 350, accel: 1.06, power: 1.08, note: 'a little more everywhere, no lag' },
    race: { name: 'Race engine', price: 900, accel: 1.12, power: 1.18, note: 'built: much stronger, all the way up' },
  },
  gears: {
    stock: { name: 'Stock gearbox', price: 0, note: 'what it came with' },
    short: { name: 'Short gears', price: 260, accel: 1.15, limit: .9, final: 1.08, note: 'quicker off the line and through the gears; a lower top speed' },
    long: { name: 'Long gears', price: 260, accel: .92, power: 1.2, final: .94, note: 'slower to pull; taller, so more top speed' },
  },
};
const TUNE_SLOTS = ['tyres', 'springs', 'brakes', 'diff', 'turbo', 'engine', 'gears'];
const TUNE_STOCK = { tyres: 'street', springs: 'stock', brakes: 'stock', diff: 'open', turbo: 'none', engine: 'stock', gears: 'stock' };
// a spoiler (c.look.wing: seen, so other players see it too): downforce, a share more weight on the back wheels at
// 100 km/h (and half that on the front), going up with the speed squared; its drag costs a little top speed
const WINGS = {
  lip: { name: 'Ducktail spoiler', price: 180, down: .06, drag: 1.01, note: 'a little more grip at the back at speed' },
  wing: { name: 'Rear wing', price: 320, down: .14, drag: 1.04, note: 'planted at speed; a touch less top end' },
};
// a body kit (c.look.kit: seen, so other players see it too; drawn by car-kits.js). The street kit is looks only; the
// race kit's splitter and canards press the front tyres down (front: a share more weight on them at 100 km/h, with
// the speed squared, as a spoiler does the back), its diffuser the back a little, for a touch of drag
const KITS = {
  street: { name: 'Street kit', price: 380, note: 'a front lip, side skirts and a rear valance in the body colour: looks only' },
  race: { name: 'Race kit', price: 760, front: .1, down: .03, drag: 1.02, note: 'a carbon splitter, canards, skirts and a diffuser: more front grip at speed' },
};
const TUNE_PLAIN = Object.freeze({ grip: 1, wet: 1, heat: 1, wear: 1, ice: 1, hz: 1, roll: 1, cg: 1, kerb: 1, bias: .65, stop: 1, cap: 1, hold: 0, pull: 1, top: 1, power: 1, spool: 0, turbo: false, accel: 1, final: 1, limit: 0, down: 0, front: 0, drag: 1 });
// what's fitted in each slot (stock where nothing is)
const tuneOf = (c, slot) => TUNING[slot][c?.tune?.[slot]] ? c.tune[slot] : TUNE_STOCK[slot];
// the car's tuning, worked out: multipliers on its grip and the rest (TUNE_PLAIN for a stock car)
function carTune(c) {
  const t = c?.tune, wg = WINGS[c?.look?.wing], kt = KITS[c?.look?.kit], go = c?.look?.rare ? rareCarOf(c)?.go ?? 1 : 1; // (go: a one-off's own, on top of what's fitted: rare-car.js)
  if (!t && !wg && !kt && go === 1) return TUNE_PLAIN;
  const key = TUNE_SLOTS.map(s => tuneOf(c, s)).join() + (wg ? ',' + c.look.wing : '') + (kt ? ',kit:' + c.look.kit : '') + (go > 1 ? ',go:' + go : '');
  if (c.tuneSpec?.key === key) return c.tuneSpec;
  const ty = TUNING.tyres[tuneOf(c, 'tyres')], sp = TUNING.springs[tuneOf(c, 'springs')], br = TUNING.brakes[tuneOf(c, 'brakes')];
  const df = TUNING.diff[tuneOf(c, 'diff')], tb = TUNING.turbo[tuneOf(c, 'turbo')], en = TUNING.engine[tuneOf(c, 'engine')], gb = TUNING.gears[tuneOf(c, 'gears')];
  return c.tuneSpec = { key, grip: (ty.grip ?? 1) * (sp.grip ?? 1) * (1 + (go - 1) / 2), wet: ty.wet ?? 1, heat: ty.heat ?? 1, wear: ty.wear ?? 1, ice: ty.ice ?? 1,
    hz: sp.hz ?? 1, roll: sp.roll ?? 1, cg: sp.cg ?? 1, kerb: sp.kerb ?? 1, bias: br.bias, stop: br.stop ?? 1, cap: df.cap ?? 1, hold: df.hold ?? 0,
    pull: tb.pull ?? 1, top: tb.top ?? 1, power: (tb.power ?? 1) * (en.power ?? 1) * (gb.power ?? 1) * go, spool: tb.spool ?? 0, turbo: !!tb.spool,
    accel: (en.accel ?? 1) * (gb.accel ?? 1) * go, final: gb.final ?? 1, limit: gb.limit ?? 0, down: (wg?.down ?? 0) + (kt?.down ?? 0), front: kt?.front ?? 0, drag: (wg?.drag ?? 1) * (kt?.drag ?? 1) };
}
// the turbo's boost: spools up with the throttle down and the revs past 45% of the redline (lag: about 1/spool s),
// drops quickly off it; the pull it adds (vehicleStep)
function turboStep(c, thr, dt, spec = carTune(c)) {
  if (!spec.spool) { c.spool = 0; return 1; }
  const E = carEngine(c), want = thr > .3 && (c.rpm || 0) > E.red * .45 ? 1 : 0;
  c.spool = clamp((c.spool || 0) + (want ? spec.spool : -3) * dt, 0, 1);
  return 1 + (spec.pull - 1) * c.spool;
}
// fit something (garage-ui.js): true if it changed anything
function fitTune(c, slot, key) {
  if (!TUNING[slot]?.[key] || tuneOf(c, slot) === key) return false;
  c.tune = { ...(c.tune || {}), [slot]: key };
  if (key === TUNE_STOCK[slot]) delete c.tune[slot];
  if (!Object.keys(c.tune).length) delete c.tune;
  c.tuneSpec = null; c.spool = 0;
  return true;
}
// ---- the look
const LOOK_RIMS = { factory: 'As it came', alloy: 'Silver alloys', sport: 'Ten-spoke', dark: 'Dark alloys', steel: 'Steelies', chrome: 'Chrome' };
const LOOK_COLS = [RED, BLUE, GREEN, WHITE, YEL, ORANGE, MAG, CYAN, GRAY, BRICK]; // (the respray's colours)
const LOOK_PRICE = { paint: 100, stripe: 60, rims: 140, tint: 80, glow: 150 }; // (the spoilers' prices: WINGS; the kits': KITS)
// the saved forms, checked (save.js): anything not one of the choices is dropped
function loadTune(o) {
  if (!o || typeof o !== 'object') return undefined;
  const t = {};
  for (const s of TUNE_SLOTS) if (typeof o[s] === 'string' && TUNING[s][o[s]] && o[s] !== TUNE_STOCK[s]) t[s] = o[s];
  return Object.keys(t).length ? t : undefined;
}
function loadLook(o) {
  if (!o || typeof o !== 'object') return undefined;
  const l = {};
  if (o.stripe === -1 || LOOK_COLS.includes(o.stripe)) l.stripe = o.stripe;
  if (typeof o.rims === 'string' && LOOK_RIMS[o.rims] && o.rims !== 'factory') l.rims = o.rims;
  if (o.tint === 1) l.tint = 1;
  if (LOOK_COLS.includes(o.glow)) l.glow = o.glow;
  if (typeof o.wing === 'string' && Object.hasOwn(WINGS, o.wing)) l.wing = o.wing;
  if (typeof o.kit === 'string' && Object.hasOwn(KITS, o.kit)) l.kit = o.kit;
  if (typeof o.rare === 'string' && Object.hasOwn(RARE, o.rare)) l.rare = o.rare; // (rare-car.js: not for sale)
  return Object.keys(l).length ? l : undefined;
}
