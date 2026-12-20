// ===== police impounds. A car of yours goes to the pound: towed to the kerb outside the nearest police station, a
// yellow wheel clamp on its front wheel on the kerb side (vehicle-parts.js drawWheelClamp). Two ways it gets there:
// you go to jail from its driving seat, or you'd got out of it and left it on the street while the police were after
// you, and you lose them more than 30 m from it (they found it; GTA's way with a car you ditch in a chase). It waits
// there, saved, till you pay the release fee at the car (E); then it's yours to drive off. The key fob can't fetch a
// clamped car (property.js summonCar). Paying the fine when you're busted leaves the car where they stopped you.
const IMPOUND = {
  fee: 250,
  far: 3,                                                     // lose them this far from it (cells) and they've found it
  spots: [1.3, -1.3, 2, -2, 2.7, -2.7, 3.4, -3.4, 4.1, -4.1], // along the kerb from the station's door (not in front of it)
  gap: 0.5,                                                   // clear of any other car by this much
};
let impoundLast = null; // the car of yours you were driving last frame (one you get out of while wanted is marked)

// the police station nearest (x, y): a SERVICES entry
function impoundStation(x, y) {
  let best = null, bd = Infinity;
  for (const b of SERVICES) if (b.kind === 'police') { const d = Math.hypot(rel(b.x - x), rel(b.y - y)); if (d < bd) { bd = d; best = b; } }
  return best;
}
// tow c to the pound: parked at the kerb in front of the station, clamped. The station, or null if there's none
function impoundCar(c) {
  const st = impoundStation(c.x, c.y);
  if (!st) return null;
  const y = st.lane; // (the lane on the station's side of the street in front of it: world.js)
  for (const s of IMPOUND.spots) {
    c.x = worldCoord(st.door[0] + s); c.y = y; c.hx = s > 0 ? -1 : 1; c.hy = 0; parkCar(c); // (facing the door: towed in from either end)
    if (!cars.some(o => o !== c && Math.hypot(rel((o.ex ?? o.x) - c.x), rel((o.ey ?? o.y) - c.y)) < IMPOUND.gap)) break;
  }
  const ky = Math.sign(c.y - (st.by * 8 + 1)) || 1; // the kerb: the side of the street the car's pulled in to
  Object.assign(c, { v: 0, yawV: 0, rolling: false, loose: false, player: false, impound: { fee: IMPOUND.fee, side: Math.sign(c.hx * ky) || 1 } });
  delete c.leftWanted; delete c.alarmT;
  return st;
}
const impoundName = c => ITEMS[c.model]?.name || 'car';
// every frame: a car of yours you get out of (or bail out of) while they're after you is one they might find
function stepImpound() {
  const cur = mode === 'drive' && me?.owned ? me : null;
  if (impoundLast && impoundLast !== cur && wanted.stars > 0 && owned.cars.includes(impoundLast) && !impoundLast.wrecked) impoundLast.leftWanted = true;
  impoundLast = cur;
  if (cur) delete cur.leftWanted; // (back in it: it's with you)
}
// you've lost them: whatever of yours they found goes to the pound. What to add to "You lost them."
function impoundLost() {
  const got = [];
  for (const c of owned.cars) if (c.leftWanted) {
    delete c.leftWanted;
    if (!c.player && !c.impound && !c.wrecked && Math.hypot(rel(c.x - px), rel(c.y - py)) > IMPOUND.far && impoundCar(c)) got.push(c);
  }
  impoundLast = null;
  if (!got.length) return '';
  return ` They found your ${got.map(impoundName).join(' and your ')}, though: ${got.length > 1 ? 'they\'re' : 'it\'s'} clamped outside the police station (${fmt$(IMPOUND.fee)} to get ${got.length > 1 ? 'each' : 'it'} back).`;
}
// busted, and you chose: to jail from the driving seat of your own car, and it's towed; anything of yours they'd found
// on the way goes too. Called before you're taken out of it. What to add to what's said
function impoundBusted(how) {
  const got = [];
  if (how === 'jail' && mode === 'drive' && me?.owned && !me.wrecked) got.push(me);
  for (const c of owned.cars) if (c.leftWanted) { delete c.leftWanted; if (how === 'jail' && !c.wrecked && !got.includes(c)) got.push(c); }
  impoundLast = null;
  return got;
}
function impoundTow(got) { // (after you're out of it: outOfCar)
  const done = got.filter(c => impoundCar(c));
  return done.length ? ` Your ${done.map(impoundName).join(' and your ')} ${done.length > 1 ? 'are' : 'is'} in the police impound (${fmt$(IMPOUND.fee)} to get ${done.length > 1 ? 'each' : 'it'} back).` : '';
}
// at the clamped car: E pays the release fee
const impoundPrompt = c => `E: pay the release fee for your ${impoundName(c)} (${fmt$(c.impound.fee)})`;
function impoundUse(c) {
  if (!pay(c.impound.fee)) return say(`The release fee's ${fmt$(c.impound.fee)}. You're short.`, 3);
  delete c.impound;
  say(`You pay the ${fmt$(IMPOUND.fee)} release fee. An officer comes out, unlocks the clamp and hands you a receipt. "Drive carefully."`, 4);
  if (typeof saveGame === 'function') saveGame();
}
