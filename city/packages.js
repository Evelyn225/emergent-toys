// ===== parcels left outside apartment doors (landings.js puts some there for good; new ones turn up every day): G takes
// one, and you get whatever was in it. Sometimes that's a flip-flop. Whoever ordered it might open the door, and somebody
// across the hall might be looking: then it's a call to the police, for the building's front door.
const PARCEL = { fresh: .1, days: 3, seenIn: .34, seenOut: .07, reach: 1.15 }; // (fresh: a door's chance of a new one on any day; days: before another's left where you took one)
const PARCEL_POOL = {
  dud: ['flipflop', 'tincan', 'plasticbag', 'oldboot', 'soggybook', 'postcard', 'newspaper', 'plaintin'],
  usual: ['book', 'vhs', 'vinyl', 'scarf', 'umbrella', 'duck', 'yoyo', 'snowglobe', 'plushcat', 'plushbear', 'harmonica', 'lantern', 'sparklers', 'tigerbalm', 'f_frame', 'pasta', 'coffee', 'mysterybox', 'spraypaint', 'dinotoy', 'flowers', 'ball', 'pocketknife'],
  nice: ['skateboard', 'boombox', 'f_lamp', 'f_clock', 'f_plant', 'vape', 'compass', 'jadedragon', 'telescope', 'iceskates'],
  rare: ['camera', 'divewatch', 'goldring', 'earring', 'f_recordplayer', 'pearl'],
};
const parcelsTaken = new Map(); // which door: the day you took it
const parcelKey = (P, D) => `${P.kind}:${P.site}:${P.floor}:${D.n}`;
// is there one outside this door today
function parcelAt(P, D, day = dayNum) {
  if (P.floor % 1 || P.kind === 'hotel' || D.left && D.left !== 'parcel') return false;
  const taken = parcelsTaken.get(parcelKey(P, D)); if (taken !== undefined && day - taken < PARCEL.days && day >= taken) return false;
  return D.left === 'parcel' || hash(P.site + D.n * 13, P.floor * 131 + day, 311) < PARCEL.fresh;
}
const parcelSpot = D => [(D.side < 0 ? 1 : LANDING_W - 1) - D.side * .22, D.y + D.w / 2 + .32];
function parcelNear() {
  if (mode !== 'room' || !room?.plan?.doors || !room.parcels) return null;
  let best = null, bd = PARCEL.reach;
  for (const D of room.plan.doors) {
    if (!room.parcels.has(D.n)) continue;
    const [x, y] = parcelSpot(D), ex = x - px, ey = y - py, d = Math.hypot(ex, ey);
    if (d < bd && (d < .45 || (ex * Math.cos(a) + ey * Math.sin(a)) / d > .35)) { bd = d; best = D; }
  }
  return best;
}
const parcelPrompt = () => parcelNear() ? 'G: take the parcel' : '';
function parcelItem(roll = Math.random()) {
  const kind = roll < .2 ? 'dud' : roll < .8 ? 'usual' : roll < .96 ? 'nice' : 'rare';
  return pick(PARCEL_POOL[kind].filter(id => ITEMS[id]));
}
function takeParcel(roll = Math.random(), seen = Math.random()) {
  const D = parcelNear(); if (!D) return false;
  if (inv.length >= INV_SIZE) return say('Your bag is full.'), true;
  const P = room.plan, id = parcelItem(roll), home = landingIn(P.site, P.floor, D.n, dayNum, tod);
  parcelsTaken.set(parcelKey(P, D), dayNum); for (const [k, day] of parcelsTaken) if (dayNum - day >= PARCEL.days) parcelsTaken.delete(k);
  room.parcels.delete(D.n); room.props = room.props.filter(p => p.parcel !== D.n);
  carryItem({ id, uses: ITEMS[id].uses || 0 }); if (actx) sfxUse('page');
  const what = `You tear it open. ${PARCEL_POOL.dud.includes(id) ? `It's ${aOrSome(ITEMS[id].name)}. Somebody paid for that.` : `It's ${aOrSome(ITEMS[id].name)}.`}`;
  if (seen < (home ? PARCEL.seenIn : PARCEL.seenOut)) {
    say(`${what} ${home ? pick(['The door opens. "HEY! That\'s MINE!"', '"I can see you through the peephole! I\'m calling the police!"']) : 'Across the hall, a door clicks shut. Somebody saw that.'}`, 5);
    const [x, y] = crimePos(); reports.push({ t: T + reportDelay(), x, y, kind: 'parcel' });
  } else say(what, 4);
  saveGame(); return true;
}
const parcelsSave = () => parcelsTaken.size ? [...parcelsTaken] : undefined;
function parcelsLoad(d) { parcelsTaken.clear(); if (Array.isArray(d)) for (const c of d) if (Array.isArray(c) && typeof c[0] === 'string' && Number.isFinite(c[1])) parcelsTaken.set(c[0].slice(0, 60), c[1]); }
