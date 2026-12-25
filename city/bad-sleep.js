// ===== bad sleep: now and then a night goes wrong. You wake at 7:00 in the bed you lay down in, and it takes a minute to
// notice it isn't the morning. Nobody's about, the signs are nearly right, and the doors go to the wrong places. The way
// out is to go back to sleep in the same bed, and its door has moved: it's behind whichever shop has your bed's name
// over it. After three minutes any bed will do, and after five you wake up anyway.
// A night is 1% at first, and that plus a fifth of your wrongness once that's awake (wrong.js); never twice in a week,
// and never on your first three nights. Nothing done in there is kept: the game doesn't save while you're under
// (save.js), and the ordinary night has already passed before it starts, so waking is only a matter of putting you back
// in bed. Pure: this has the odds, the signs, where doors go and the save; bad-sleep-ui.js is the city with nobody in it.
const BAD_SLEEP = { gap: 7, first: 7, anyBed: 180, wake: 300, find: 0.25 }; // (first: day 4's your first, so three nights in it's day 7)
const badSleep = { night: null }; // the last one
let dream = null; // while you're in one: see dreamBegin

const badSleepChance = () => 0.01 + (wrong.woke ? wrong.level / 500 : 0);
const sleepNight = (d = dayNum, t = tod) => t < 7 ? d - 1 : d; // (gone to bed after midnight: it's still last night)
const badSleepRested = night => night >= BAD_SLEEP.first && (badSleep.night == null || night - badSleep.night >= BAD_SLEEP.gap);
// as you drop off (before the clock moves): is it tonight?
function badSleepRoll(r = Math.random()) {
  if (typeof net !== 'undefined' && net.on || wrongBusy()) return false; // (everybody's street, or you've something on)
  wrongSettle();
  return badSleepRested(sleepNight()) && r < badSleepChance();
}
// you've woken from it: it counts, and that's today's oddity
function badSleepOver(night) {
  badSleep.night = night;
  wrongAdd('sleep'); wrong.spent = { day: dayNum, kinds: Object.keys(WRONG_ODD) };
}

// ---- the signs. Worked out once each as you see them; the shops themselves don't change
const dreamHash = (sh, n) => { let h = 7; for (const c of sh.word) h = h * 31 + c.charCodeAt(0) & 0xffffff; return hash(h, dream.seed, n); };
// two letters in the middle changed round (ones that differ, or there's nothing to see)
function dreamSwap(word, r) {
  const at = []; for (let k = 1; k < word.length - 2; k++) if (word[k] !== word[k + 1] && word[k] !== ' ' && word[k + 1] !== ' ') at.push(k);
  if (!at.length) return word;
  const k = at[Math.floor(r * at.length)]; return word.slice(0, k) + word[k + 1] + word[k] + word.slice(k + 2);
}
function dreamWord(sh) {
  let w = dream.words.get(sh); if (w != null) return w;
  const r = dreamHash(sh, 411), other = dream.names.filter(n => n !== sh.word && n.length <= sh.word.length + 1);
  w = sh === dream.way?.sh ? dream.sign : sh.kind === SHOP_SHUT ? sh.word
    : r < 0.4 && sh.kind !== SHOP_APTS && other.length ? other[Math.floor(dreamHash(sh, 412) * other.length)] : r < 0.85 ? dreamSwap(sh.word, dreamHash(sh, 413)) : sh.word;
  dream.words.set(sh, w); return w;
}
const signWord = sh => dream ? dreamWord(sh) : bizSigns.length && bizSigns.find(s => SHOP[s.cell] === sh)?.name || sh.word; // (what's drawn: city-render.js, architecture-render.js)

// ---- the doors (ROOM_FOR, which room a shop has, is rooms.js's). Never the room it ought to be; one in five or so has a bed in it
const DREAM_ROOMS = ['aquarium', 'laundry', 'bank', 'barber', 'petshop', 'florist', 'cinema', 'gym', 'books', 'arcade', 'apts', 'walkup', 'bellelobby', 'tailor', 'antiques', 'pharmacy', 'bodega', 'karaoke', 'storage'];
const DREAM_BEDS = ['hotelroom', 'hospital'];
function dreamRoom(sh) {
  let k = dream.rooms.get(sh); if (k) return k;
  if (sh === dream.way?.sh) return 'bed';
  const list = (dreamHash(sh, 414) < 0.22 ? DREAM_BEDS : DREAM_ROOMS).filter(n => n !== ROOM_FOR[sh.word]);
  k = list[Math.floor(dreamHash(sh, 415) * list.length)];
  dream.rooms.set(sh, k); return k;
}
// going back to sleep: true, or why not
const dreamSleepy = own => own ? dream.out || 'You\'ve only just got up.' : dream.t >= BAD_SLEEP.anyBed || 'Not your bed.';

// ---- one thing in your bag, now and then
const DREAM_FINDS = ['duck', 'candy', 'fortunecookie', 'luckycoin', 'redstring', 'postcard', 'plaintin'];
function dreamFind(r = Math.random(), which = Math.random()) {
  if (r >= BAD_SLEEP.find || inv.length >= INV_SIZE) return null;
  const id = DREAM_FINDS[Math.floor(which * DREAM_FINDS.length)]; carryItem({ id, uses: ITEMS[id].uses }); return id;
}

// ---- the save: nothing till you've had one
const badSleepSave = () => badSleep.night == null ? undefined : { night: badSleep.night };
function badSleepLoad(d) { dream = null; badSleep.night = Number.isInteger(d?.night) ? d.night : null; }
