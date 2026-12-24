// ===== the extra floor: a button in the lift that isn't usually there, blank and unlit, between two real ones. It goes
// to a landing with one door, ajar, and behind that is your flat, with you in it. You don't mind being walked in on.
// This has when the button turns up, the one thing in there that isn't in your own flat (and is, from the next time
// you go home), what the one who lives there is doing and what they say, and the save. Nothing here ever takes, moves or
// uses anything of yours: the thing that's different is only ever added. Pure: extra-floor-ui.js has the flat.
const EXTRA_FROM = 20, EXTRA_TO = 80, EXTRA_LOW = 0.04, EXTRA_HIGH = 0.15, EXTRA_GAP = 7; // (levels of wrongness; the chance a ride at each; days between)
// day: when it last turned up; due: the lift button's been pressed, the next ride has it; owed: what's to change at home
// the next time you're there; hotel: what's changed in your hotel room (you've no home to change)
const extraFloor = { day: null, due: false, owed: null, hotel: [] };
const extraChance = level => level < EXTRA_FROM ? 0 : EXTRA_LOW + (EXTRA_HIGH - EXTRA_LOW) * clamp((level - EXTRA_FROM) / (EXTRA_TO - EXTRA_FROM), 0, 1);
// which floor it's between: a half, above the landing (or the lobby) under it
const extraBetween = (n, r = Math.random()) => n < 3 ? 0.5 : 1.5 + Math.floor(r * (n - 2));
const extraAt = c => c.extra != null && c.pos === c.extra;
// once a ride, as you get in: does this one have it?
function extraRoll(c, r = Math.random()) {
  if (c.extra != null || c.rolled || c.n < 2 || c.two || wrongBusy()) return false;
  c.rolled = true; wrongSettle();
  const rested = extraFloor.day == null || dayNum - extraFloor.day >= EXTRA_GAP || dayNum < extraFloor.day;
  if (!extraFloor.due && !(wrong.woke && rested && r < extraChance(wrong.level))) return false;
  c.extra = extraBetween(c.n); c.visit = null; extraFloor.day = dayNum; extraFloor.due = false; return true;
}
// the car's off: to it, or that was your chance
function extraLeft(c) { c.rolled = false; if (c.extra != null && c.dest !== c.extra) c.extra = null; }
// a landing up there has one door, where one of the building's would be, and no number on it
function extraDoors(kind, site, floor) {
  const all = landingDoors(kind, site, Math.floor(floor)), D = all[Math.floor(hash(site, floor * 2, 311) * all.length)];
  return [{ ...D, name: '', left: '', mat: false, ajar: true }];
}

// ---- the one thing that's different
const EXTRA_THINGS = ['photo', 'plant', 'cat', 'chair'];
const extraOdd = list => (Array.isArray(list) ? list : []).filter((k, i, all) => EXTRA_THINGS.includes(k) && all.indexOf(k) === i);
// one you haven't got; null once you've had them all
function extraThing(odd, pets = [], r = Math.random()) {
  const left = EXTRA_THINGS.filter(k => !odd.includes(k) && !(k === 'cat' && pets.includes('petcat')));
  return left.length ? left[Math.floor(r * left.length)] : null;
}
// you're home (home: your own record; null, a hotel room): it's changed here too
function extraSettle(home) {
  const owed = extraFloor.owed; if (!owed || owed.cell !== (home ? home.cell : null)) return false;
  extraFloor.owed = null;
  if (home) home.odd = extraOdd([...(home.odd || []), owed.thing]); else extraFloor.hotel = extraOdd([...extraFloor.hotel, owed.thing]);
  return true;
}

// ---- the one who lives there
const extraDoing = (hour, r = Math.random()) => hour >= 23 || hour < 7 ? 'asleep' : r < 0.1 ? 'asleep' : r < 0.55 ? 'washing' : 'telly';
const EXTRA_SAYS = {
  washing: ['"Oh, hello. Mind the floor, it\'s wet."', '"I\'ll be out of your way in a minute."', '"Your post came. I put it with mine."', '"Did you want the big pan? I\'m nearly done with it."'],
  telly: ['"Hi. It\'s only just started."', '"Sit down if you like. Not there."', '"It\'s a repeat. You\'ll like the end."', '"Is it raining where you are?"'],
  asleep: ['They\'re asleep. You sleep on that side too.', '"Mm. Leave the light."', 'They\'ve gone back to sleep.'],
};
const extraSays = (doing, k) => EXTRA_SAYS[doing][k % EXTRA_SAYS[doing].length];
function extraFridge(list) {
  if (!list?.length) return 'Nothing in it. Same as yours.';
  const names = [...new Set(list.map(it => itemName(it)))], more = names.length - 2;
  const said = more > 0 ? `${names[0]}, ${names[1]} and ${more} more` : names.join(' and ');
  return `${said[0].toUpperCase()}${said.slice(1)}. Same as yours.`;
}

// ---- the lift button, from the shop in the backrooms (goods.js useHeld, by way of backshopUse)
function extraPress() {
  if (extraFloor.due) return ['It\'s already been pressed.', null];
  extraFloor.due = true; removeHeld(); return ['You press it. It stays in.', 'click'];
}

// ---- the save: nothing till it's happened, or been bought
const extraReset = () => Object.assign(extraFloor, { day: null, due: false, owed: null, hotel: [] });
const extraSave = () => extraFloor.day != null || extraFloor.due ? { ...extraFloor, owed: extraFloor.owed && { ...extraFloor.owed }, hotel: extraFloor.hotel.slice() } : undefined;
function extraLoad(d) {
  extraReset(); if (!d || typeof d !== 'object') return;
  extraFloor.day = Number.isInteger(d.day) ? d.day : null; extraFloor.due = d.due === true; extraFloor.hotel = extraOdd(d.hotel);
  if (d.owed && EXTRA_THINGS.includes(d.owed.thing) && (d.owed.cell === null || Number.isInteger(d.owed.cell))) extraFloor.owed = { cell: d.owed.cell, thing: d.owed.thing };
}
