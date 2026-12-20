// ===== speed cameras: yellow boxes on poles at the kerb, mid-block on streets round town. Go through one over the
// limit (50 km/h, with 10 km/h of grace) and it flashes: the fine goes in the post. In a car that's yours, the letter's
// waiting the next time you're home, and it's paid then (what you can cover; the rest waits for the next visit). With
// no home to post it to, it comes straight out of your account. In a car that isn't yours, the fine goes to whoever
// it's registered to; a cruiser or an ambulance on a call isn't fined at all. No stars: it's a fine, not the police.
const SPEEDCAM = {
  n: 18,            // how many round town
  apart: 3,         // at least this many blocks between any two
  limit: 50 / 36,   // units/s (50 km/h)
  grace: 10 / 36,   // flashed over 60 km/h
  gate: 0.35,       // half the length of road it watches, along the street
  half: 1.05,       // and across it (the whole road, both ways)
  side: 1.2,        // the post, out from the middle of the street (on the sidewalk, past the kerb)
  fine: [40, 4],    // $40, and $4 a km/h over the limit
  cap: 400,
  rest: 4,          // seconds before the same camera flashes again
  late: [7, 0.5],   // a letter still unpaid a week after it came gets a late fee: half as much again (once)
};
// average-speed checks: a gantry at each end of a long straight stretch of one street, a camera either side of the
// road at each. Through the first, your time's taken; through the other, your average over the stretch, and over 60
// km/h it's a fine as from any camera (the same post, the same rules for a car that isn't yours or one on a call).
// Turn off the street, or take more than AVGCAM.maxT over it, and it's forgotten. Either way along.
const AVGCAM = { n: 3, blocks: 6, maxT: 150, off: 1.4 }; // blocks: from the middle of the first to the middle of the last (400 m)
let AVG_CAMS = null;
let avgRun = null; // under way: { zone, from (0 or 1: the gantry you came through), t0 }
let SPEED_CAMS = null;
let camFines = { owed: [], paid: 0, count: 0 }; // owed: letters in the post: [{ day, amt, kmh, street }]
let camHome = false; // (you were at home last frame)
let camFlash = null; // the last flash, for the screen and the post's lamp: { t, cam }
function speedCams() {
  if (!SPEED_CAMS && worldReady) SPEED_CAMS = buildSpeedCams();
  return SPEED_CAMS || [];
}
// mid-block on a street in town, the post on one side or the other; spread out
function buildSpeedCams() {
  const out = [], cand = [];
  for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) for (const vert of [false, true]) {
    if (!(vert ? vseg(bx, by) : hseg(bx, by)) || !raceInTown(bx, by) || !raceInTown(bx + !vert, by + vert)) continue;
    cand.push({ bx, by, vert, r: hash(bx, by, vert ? 8803 : 8801) });
  }
  cand.sort((p, q) => p.r - q.r);
  for (const c of cand) {
    if (out.length >= SPEEDCAM.n) break;
    if (out.some(o => Math.abs(o.bx - c.bx) + Math.abs(o.by - c.by) < SPEEDCAM.apart)) continue;
    const mid = (c.vert ? c.by : c.bx) * 8 + 5, line = (c.vert ? c.bx : c.by) * 8 + 1, side = hash(c.bx, c.by, 8805) < 0.5 ? -1 : 1;
    const x = c.vert ? line : mid, y = c.vert ? mid : line;
    const ax = c.vert ? 0 : 1, ay = c.vert ? 1 : 0; // (along the street)
    const post = [x - ay * side * SPEEDCAM.side, y + ax * side * SPEEDCAM.side];
    if (isWater(x, y) || isWater(...post) || !carBodyClear(x, y, ax, ay) || !streetName(x, y)) continue; // (a named street, that a car can get along)
    out.push({ id: out.length, bx: c.bx, by: c.by, x: worldCoord(x), y: worldCoord(y), ax, ay, post: post.map(worldCoord), lastT: -99 });
  }
  return out;
}
function avgCams() {
  if (!AVG_CAMS && worldReady) AVG_CAMS = buildAvgCams();
  return AVG_CAMS || [];
}
// the long straight runs of one named street through town (AVGCAM.blocks segments in a row), a few, on different streets
function buildAvgCams() {
  const out = [], cand = [], L = AVGCAM.blocks;
  for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) for (const vert of [false, true]) {
    const seg = k => { const x = vert ? bx : bx + k, y = vert ? by + k : by; return (vert ? vseg(x, y) : hseg(x, y)) && raceInTown(x, y) && raceInTown(x + !vert, y + vert); };
    let ok = true; for (let k = 0; k < L && ok; k++) ok = seg(k);
    if (ok) cand.push({ bx, by, vert, r: hash(bx, by, vert ? 8813 : 8811) });
  }
  cand.sort((p, q) => p.r - q.r);
  for (const c of cand) {
    if (out.length >= AVGCAM.n) break;
    const line = (c.vert ? c.bx : c.by) * 8 + 1, a0 = (c.vert ? c.by : c.bx) * 8 + 5, a1 = a0 + (L - 1) * 8;
    const ax = c.vert ? 0 : 1, ay = c.vert ? 1 : 0, at = d => c.vert ? [line, d] : [d, line];
    const street = streetName(...at(a0));
    if (!street || streetName(...at(a1)) !== street || out.some(o => o.street === street)) continue; // (the one street all the way, and one check to a street)
    if (out.some(o => o.vert === c.vert && Math.abs(rel(o.line - line)) < 1 && Math.abs(rel(o.a0 - a0)) < L * 8)) continue;
    if (![a0, a1].every(d => !isWater(...at(d)) && carBodyClear(...at(d), ax, ay))) continue;
    const gate = d => { const [x, y] = at(d); return { x: worldCoord(x), y: worldCoord(y), posts: [-1, 1].map(s => [worldCoord(x - ay * s * SPEEDCAM.side), worldCoord(y + ax * s * SPEEDCAM.side)]), lastT: -99 }; };
    out.push({ id: out.length, vert: c.vert, line, a0, a1, ax, ay, street, len: (L - 1) * 8, gates: [gate(a0), gate(a1)] });
  }
  return out;
}
// the average so far in the stretch under way (units/s), or null
function avgRunSpeed(car) {
  if (!avgRun || T - avgRun.t0 < 1) return null;
  const [al] = avgCamPos(avgRun.zone, car.x, car.y), from = avgRun.from ? avgRun.zone.len : 0;
  return Math.abs(al - from) / (T - avgRun.t0);
}
// where (x, y) is against zone z: [how far along from the first gantry, how far off the street's line]
function avgCamPos(z, x, y) {
  const along = rel((z.vert ? y : x) - z.a0), off = rel((z.vert ? x : y) - z.line);
  return [along, off];
}
// each frame in a car: through a gantry heading into the stretch starts it; through the other ends it, and fines
function stepAvgCams(car) {
  if (avgRun) {
    const z = avgRun.zone, [al, off] = avgCamPos(z, car.x, car.y);
    if (Math.abs(off) > AVGCAM.off || T - avgRun.t0 > AVGCAM.maxT || al < -SPEEDCAM.gate * 2 - 1 || al > z.len + SPEEDCAM.gate * 2 + 1) { avgRun = null; return null; } // (off the street: forgotten)
    const end = 1 - avgRun.from, endAl = end ? z.len : 0;
    if (Math.abs(al - endAl) < SPEEDCAM.gate) {
      const secs = T - avgRun.t0, v = z.len / Math.max(secs, 0.1); avgRun = null;
      if (v <= SPEEDCAM.limit + SPEEDCAM.grace) return { why: 'under', kmh: camKmh(v) };
      return speedCamCaught(z.gates[end], car, camKmh(v), z.street);
    }
    return null;
  }
  if (Math.abs(car.v) < 0.3) return null;
  for (const z of avgCams()) {
    const [al, off] = avgCamPos(z, car.x, car.y);
    if (Math.abs(off) > SPEEDCAM.half) continue;
    const dir = car.v * (Math.cos(car.travelA ?? Math.atan2(car.hy, car.hx)) * z.ax + Math.sin(car.travelA ?? Math.atan2(car.hy, car.hx)) * z.ay); // (+: toward the far gantry)
    for (const from of [0, 1]) {
      const gAl = from ? z.len : 0;
      if (Math.abs(al - gAl) < SPEEDCAM.gate && (from ? dir < 0 : dir > 0)) {
        avgRun = { zone: z, from, t0: T };
        say(`Average speed check: 50 km/h for the next ${z.len * 10} m.`, 3);
        return { why: 'start', zone: z.id };
      }
    }
  }
  return null;
}
// the camera whose stretch of road (x, y) is in, or null
function speedCamAt(x, y) {
  for (const c of speedCams()) {
    const rx = rel(x - c.x), ry = rel(y - c.y);
    if (Math.abs(rx * c.ax + ry * c.ay) < SPEEDCAM.gate && Math.abs(-rx * c.ay + ry * c.ax) < SPEEDCAM.half) return c;
  }
  return null;
}
const camKmh = v => Math.round(Math.abs(v) * 36);
const camFine = kmh => Math.min(SPEEDCAM.cap, Math.round((SPEEDCAM.fine[0] + SPEEDCAM.fine[1] * Math.max(0, kmh - 50)) / 5) * 5);
const camHasHome = () => typeof owned !== 'undefined' && owned.homes.length > 0;

// each frame (main.js): you through a camera too fast; and the post at home
function stepSpeedCams() {
  const home = mode === 'room' && typeof homeRecord === 'function' && !!homeRecord(room);
  if (home && !camHome && camFines.owed.length) camOpenPost(); // (once each time you come in)
  camHome = home;
  if (mode !== 'drive' || !me || me.wrecked) { avgRun = null; return null; }
  const avg = stepAvgCams(me); if (avg && avg.why !== 'start' && avg.why !== 'under') return avg;
  const c = speedCamAt(me.x, me.y);
  if (!c || Math.abs(me.v) <= SPEEDCAM.limit + SPEEDCAM.grace || T - c.lastT < SPEEDCAM.rest) return avg; // (a check starting, or passed under the limit)
  return speedCamCaught(c, me);
}
// flashed: the fine (or why there isn't one), and what's said. Returns what happened.
function speedCamCaught(c, car, avgKmh = null, avgStreet = '') { // (avgKmh: an average-speed check's, over its stretch)
  c.lastT = T; camFlash = { t: T, cam: c };
  const kmh = avgKmh ?? camKmh(car.v), street = avgStreet || streetName(c.x, c.y) || 'the street', amt = camFine(kmh);
  const what = avgKmh != null ? 'Average speed' : 'Flash';
  if ((car.patrol || car.ev) && car.siren) return { why: 'duty', kmh }; // (on a call, lights going: no fine)
  if (!car.owned) { say(`${what}: ${kmh} km/h on ${street}. Not your car: the fine goes to whoever it's registered to.`, 4); return { why: 'stolen', kmh }; }
  camFines.count++;
  if (!camHasHome()) {
    const paid = Math.min(Math.max(0, money), amt); money -= paid; camFines.paid += paid;
    if (paid < amt) camFines.owed.push({ day: dayNum, amt: amt - paid, kmh, street }); // (the rest waits for a home to post it to)
    say(`${what}: ${kmh} km/h in a 50 on ${street}. A ${fmt$(amt)} fine${paid ? ', taken from your account' : ''}.`, 4);
    return { why: 'fined', kmh, amt, paid };
  }
  camFines.owed.push({ day: dayNum, amt, kmh, street });
  say(`${what}: ${kmh} km/h in a 50 on ${street}. A ${fmt$(amt)} fine is in the post to your place.`, 4);
  return { why: 'posted', kmh, amt };
}
// a week overdue and it's half as much again (once): the final notice
function camLateFees() {
  let n = 0;
  for (const f of camFines.owed) if (!f.late && dayNum - f.day >= SPEEDCAM.late[0]) { f.amt += Math.round(f.amt * SPEEDCAM.late[1] / 5) * 5; f.late = true; n++; }
  return n;
}
// home: the letters on the mat, paid in the order they came while the money lasts
function camOpenPost() {
  const late = camLateFees(), n = camFines.owed.length; let paid = 0, k = 0;
  while (k < n && money >= camFines.owed[k].amt) { paid += camFines.owed[k].amt; money -= camFines.owed[k].amt; k++; }
  const left = camFines.owed.slice(k); camFines.owed = left; camFines.paid += paid;
  const owe = left.reduce((t, f) => t + f.amt, 0);
  const letters = (n === 1 ? 'A letter on the mat: a speed camera fine' : `${n} letters on the mat: speed camera fines`) + (late ? ` (${late === n ? (n === 1 ? 'a final notice, with a late fee' : 'final notices, with late fees') : `${late} with a late fee`})` : '');
  say(paid ? `${letters}. You pay ${fmt$(paid)}${owe ? `; ${fmt$(owe)} more when you have it` : ''}.` : `${letters}, ${fmt$(owe)}. You can't cover it yet.`, 5);
  return { paid, owe };
}

// ---- saved: the letters still owed and the tally
function loadSpeedCams(d) {
  camFines = { owed: [], paid: 0, count: 0 }; camFlash = null; avgRun = null;
  if (!d || typeof d !== 'object') return;
  for (const k of ['paid', 'count']) if (Number.isFinite(d[k]) && d[k] >= 0) camFines[k] = Math.floor(d[k]);
  if (Array.isArray(d.owed)) for (const f of d.owed.slice(0, 50))
    if (f && Number.isFinite(f.amt) && f.amt > 0 && f.amt <= SPEEDCAM.cap * (1 + SPEEDCAM.late[1]) && Number.isFinite(f.kmh) && Number.isInteger(f.day))
      camFines.owed.push({ day: f.day, amt: f.amt, kmh: f.kmh, street: typeof f.street === 'string' ? f.street.slice(0, 40) : '', ...f.late && { late: true } });
}
