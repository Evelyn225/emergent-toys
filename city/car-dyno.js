// ===== the rolling road at the AUTO REPAIR (DRIVING_PLAN.md tier 5: tuning, "a test drive or dyno readout"): what the
// car does, worked out by running a copy of it on the same tyre model you drive (vehicleStep), on a dry road with
// fresh tyres and the aids on: 0-100 km/h flat out on Shift, its top speed, the distance it stops in from 100, and the
// most it'll hold round a steady corner at 72 km/h. The garage shows it under the car's name, and next to each part
// what fitting it would change (garage-ui.js), the way a tuning shop's sheet would.
const DYNO = {
  dt: 1 / 30,
  hundred: 100 / 36, // 100 km/h, units/s
  corner: 2,         // 72 km/h, for the cornering grip
  maxT: 45,          // flat out this long at most, for the top speed (s)
};
const dynoCache = new Map();
// a copy of car c to run, with tune / look in place of its own if given
function dynoCopy(c, tune = c.tune, look = c.look) {
  return { kind: c.kind || 'car', type: c.type, model: c.model, handling: c.handling, top: c.top, boost: c.boost, tune: tune ? { ...tune } : undefined, look: look ? { ...look } : undefined, v: 0, travelA: 0, yawV: 0 };
}
// one run: ctl(t, car) -> { f, s, done } each step; the copy's state at the end, how long it took and how far it went
function dynoRun(c, v0, ctl, maxT) {
  const H = c.handling || vehicleStats(c), top = (c.boost || H.boost);
  c.v = v0; c.travelA = 0; c.yawV = 0; c.steerA = 0; c.lonA = 0; c.gear = null; c.rpm = null; c.shiftT = 0; c.cutT = 0; c.turbo = 0;
  let a = 0, t = 0, dist = 0, peakLat = 0, latSum = 0, latN = 0;
  for (; t < maxT; t += DYNO.dt) {
    T += DYNO.dt;
    const k = ctl(t, c); if (k.done) break;
    a = vehicleStep(c, a, { f: k.f || 0, s: k.s || 0, hand: false, top, H, brake: H.brake, accel: H.accel, traction: 1, assist: 1 }, DYNO.dt);
    dist += Math.abs(c.v) * DYNO.dt; peakLat = Math.max(peakLat, Math.abs(c.latA || 0));
    if (k.lat) { latSum += Math.abs(c.latA || 0); latN++; }
  }
  return { t, dist, v: c.v, peakLat, lat: latN ? latSum / latN : 0 };
}
// the sheet: { t60, t100: s to 60 and 100 km/h, top: km/h, stop: m from 100, grip: g round the corner }
function carDyno(c, tune = c.tune, look = c.look) {
  const key = [c.kind, c.type, c.model, c.top, c.boost, JSON.stringify(tune || {}), look?.wing || '', look?.kit || '', look?.rare || ''].join('|');
  if (dynoCache.has(key)) return dynoCache.get(key);
  const T0 = T; // (the copy runs on the game clock, moved on and put back: the gearbox and the limiter time by it)
  try {
    let at60 = null, at100 = null, topV = 0, mark = 0, markT = 0; // (flat out till the speed stops climbing: 60 and 100 on the way, then the top)
    dynoRun(dynoCopy(c, tune, look), 0, (t, x) => {
      if (at60 == null && x.v >= DYNO.hundred * 0.6) at60 = t;
      if (at100 == null && x.v >= DYNO.hundred) at100 = t;
      topV = Math.max(topV, x.v);
      if (t - markT >= 1) { if (x.v - mark < 0.004 && t > 3) return { done: true }; mark = x.v; markT = t; }
      return { f: 1 };
    }, DYNO.maxT);
    const stop = dynoRun(dynoCopy(c, tune, look), DYNO.hundred, (t, x) => x.v <= 0.01 ? { done: true } : { f: -1 }, 10);
    const corner = dynoRun(dynoCopy(c, tune, look), DYNO.corner, (t, x) => ({ s: 1, f: x.v < DYNO.corner ? 0.6 : 0, lat: t > 1.5 }), 3);
    const out = { t60: at60 ?? Infinity, t100: at100 ?? Infinity, top: topV * 36, stop: stop.dist * 10, grip: corner.lat * 10 / 9.81 };
    dynoCache.set(key, out);
    return out;
  } finally { T = T0; }
}
const dynoLine = d => `0-100 ${Number.isFinite(d.t100) ? d.t100.toFixed(1) + ' s' : '-'} · top ${Math.round(d.top)} km/h · 100-0 in ${Math.round(d.stop)} m · ${d.grip.toFixed(2)} g`;
// what fitting a part would change against what's on it now: the figures that move, as "+6 km/h", "-0.4 s"...
function dynoDiff(now, then) {
  const out = [];
  const add = (k, d, unit, places, better) => { if (Math.abs(d) >= (places ? 0.05 : 0.5)) out.push({ k, text: `${d > 0 ? '+' : '-'}${Math.abs(d).toFixed(places)}${unit}`, better: better(d) }); };
  if (Number.isFinite(now.t100) && Number.isFinite(then.t100)) add('0-100', then.t100 - now.t100, ' s', 1, d => d < 0);
  else if (Number.isFinite(now.t60) && Number.isFinite(then.t60)) add('0-60', then.t60 - now.t60, ' s', 1, d => d < 0);
  add('top', then.top - now.top, ' km/h', 0, d => d > 0);
  add('stop', then.stop - now.stop, ' m', 0, d => d < 0);
  if (Math.abs(then.grip - now.grip) >= 0.03) // (less is the noise of a run, not the part)
    out.push({ k: 'grip', text: `${then.grip > now.grip ? '+' : '-'}${Math.abs(then.grip - now.grip).toFixed(2)} g`, better: then.grip > now.grip });
  return out;
}
// the four bars a tuning sheet shows, out of 10: [name, filled, what it says] (one that never makes 100: a sliver of
// acceleration)
function dynoBars(d) {
  const n = (v, lo, hi) => Math.round(clamp((v - lo) / (hi - lo), 0, 1) * 10);
  return [
    ['Speed', n(d.top, 80, 160), `${Math.round(d.top)} km/h`],
    ['Acceleration', Number.isFinite(d.t100) ? n(-d.t100, -9, -2) : Number.isFinite(d.t60) ? 1 : 0, Number.isFinite(d.t100) ? `0-100 ${d.t100.toFixed(1)}s` : Number.isFinite(d.t60) ? `0-60 ${d.t60.toFixed(1)}s` : ''],
    ['Braking', n(-d.stop, -20, -8), ''],
    ['Grip', n(d.grip, 0.9, 2.1), ''],
  ];
}
