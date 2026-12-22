// ===== landings: the floors between the lobby and the roof (lift.js goes to them, landings-render.js draws them).
// A corridor with the lift at one end and a window at the other, and numbered doors down both sides. What's behind each
// door, and what's been left outside it, comes from the building and the floor, so a landing's the same every time.
// Pure: no room, no player, no drawing.
// len: the corridor, in metres; at: how far along the doors are, on each side; w: how wide a door is
const LANDINGS = {
  apts: { len: 11, at: [3.4, 6.2, 9], w: 0.92 },
  hotel: { len: 13, at: [3.2, 5.7, 8.2, 10.7], w: 0.92 },
  tower: { len: 12, at: [4, 8.6], w: 1 },
  freightlobby: { len: 12, at: [4.2, 8.6], w: 1.7 },
  bellelobby: { len: 11, at: [3.8, 8], w: 1.3 },
};
const LANDING_W = 5; // cells across, walls and all
// the doors of a floor. floor: as the lift counts, 0 the ground; site: a number for the building
function landingDoors(kind, site, floor) {
  const P = LANDINGS[kind], out = [];
  P.at.forEach((y, k) => [-1, 1].forEach((side, s) => {
    const n = k * 2 + s, r = hash(site, floor * 31 + n, 301);
    out.push({ side, y, w: P.w, n, name: kind === 'hotel' ? `${floor + 1}${String(n + 1).padStart(2, '0')}` : `${floor + 1}${'ABCDEFGH'[n]}`,
      mat: kind !== 'freightlobby' && hash(site, floor * 31 + n, 302) < (kind === 'hotel' ? 0 : 0.7), // (what's left outside, beside the door)
      left: r < 0.12 ? 'parcel' : r < 0.22 ? (kind === 'hotel' ? 'tray' : 'shoes') : r < 0.32 && kind !== 'hotel' ? 'plant' : r < 0.4 ? 'papers' : '' });
  }));
  return out;
}
const landingLampOut = (site, floor) => hash(site, floor, 303) < 0.3 ? Math.floor(hash(site, floor, 304) * 3) : -1; // (which lamp's gone, or none)
const LANDING_SAYS = {
  any: ['"Wrong door."', '"Not today, thank you."', '"Who?"', '"Just leave it on the mat."', '"No, that\'s next door."', '"He moved out in June."', '"I\'m not dressed."', '"We\'re fine, thanks."', '"Is it about the water?"'],
  night: ['"Do you know what time it is?"', '"Go to bed."', '"I\'m calling downstairs."'],
  hotel: ['"We have towels."', '"I asked for no housekeeping."', '"The ice machine is on three."', '"Late checkout. I arranged it."'],
  tower: ['"Deliveries go to the desk."', '"Did the desk send you up?"', '"I\'m on a call."'],
  freightlobby: ['"Mind the paint, it\'s wet."', '"Use the loading side!"', '"It\'s open studio on Saturday. This isn\'t Saturday."'],
  bellelobby: ['"Madame is resting."', '"We are not at home."', '"The piano lesson is at four."'],
};
const landingLate = hour => hour >= 23 || hour < 6;
// anybody in, behind a door, at this hour
const landingIn = (site, floor, n, day, hour) => hash(site + n * 7, floor * 131 + day * 9 + Math.floor(hour / 3), 305) < (landingLate(hour) ? 0.75 : hour >= 18 ? 0.65 : 0.35);
// what you get for knocking. tries: how many times you've knocked on it already
function landingAnswer(kind, site, floor, n, day, hour, tries = 0) {
  if (!landingIn(site, floor, n, day, hour)) return tries === 1 ? 'Still nobody.' : 'No answer.';
  const r = hash(site + n * 7, floor * 131 + day, 306);
  if (tries === 0 && r < 0.4) return 'Somebody\'s in. They\'re not coming to the door.';
  if (tries >= 2) return tries === 2 ? '"I can see you, you know."' : 'They\'ve turned the telly up.';
  const says = landingLate(hour) ? LANDING_SAYS.night : [...LANDING_SAYS.any, ...(LANDING_SAYS[kind] || []), ...(LANDING_SAYS[kind] || [])]; // (its own lines come up twice as often)
  return says[Math.floor(hash(site + n * 7, floor * 131 + day, 307 + tries) * says.length)];
}
// the lift's buttons: typing a floor's number. Returns [typed so far, the floor to go to or null]: it goes as soon as no
// longer number could be a floor
function liftType(typed, digit, n) {
  let s = typed + digit; if (+s > n || +s < 1) s = +digit >= 1 && +digit <= n ? String(digit) : '';
  return s && +s * 10 > n ? ['', +s - 1] : [s, null];
}
