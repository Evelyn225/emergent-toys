// ===== hunger, thirst and health. Food fills `food`, drink fills `drink` (0-100); both run down as you play
// (real time: neither fast-forward nor a night's sleep speeds them up), thirst a little faster. They never hurt you:
// well fed and watered you're quicker on your feet and heal faster; hungry or thirsty you're a little slower, and
// slower still run dry (needsMood). The quickness is earned: a meal or a drink that leaves you
// full (both meters NEED_FULL and over) gives you MEAL_BUFF seconds of it, so it never changes the baseline you start at. Health is for injuries: a long fall (moves.js), a shot (gun.js). At nothing you
// pass out and wake up in the hospital with a bill (crime-ui.js / actions.js). Food heals a little as you eat it,
// health comes back slowly while you're fed and watered, and the nurse at the hospital patches you up for a fee.
const DRINK_LAST = 60 * 60, FOOD_LAST = 80 * 60; // seconds from full to empty
const HEAL_T = 10 * 60; // seconds to get your health all the way back, fed and watered (half that well fed)
// what the meters do to you. Each meter low (under LOW) or empty takes a little off your pace; for MEAL_BUFF seconds
// after eating or drinking yourself full (both NEED_FULL and over), or after a perfect dish, you're a little quicker
// and heal twice as fast
const NEED_LOW = 20, NEED_FULL = 70, NEED_PACE = { well: 1.1, low: .93, empty: .85 }, MEAL_BUFF = 5 * 60;
const MEDICAL_BILL = 80, NURSE_FEE = 25;
const FOOD_HEALS = 0.4; // health per point of hunger filled: a burger (50) is 20 health, a candy bar 8
const needs = { food: 85, drink: 85, health: 100, warned: '', bladder: 20, fit: 0, trained: -1 };
// the gym: an hour with the trainer builds you up a little, FIT_HP more health at most for each day you put in, up to
// FIT_MAX days of it. fit = days trained; trained = the last day you did (dayNum): a second session that day is no use
const GYM_FEE = 20, FIT_HP = 2, FIT_MAX = 15;
const maxHealth = () => 100 + clamp(needs.fit | 0, 0, FIT_MAX) * FIT_HP - (kidneyGone() ? KIDNEY_HP : 0); // (kidney.js)
const trainedOut = () => (needs.fit | 0) >= FIT_MAX;
// the session itself: it takes it out of you (hungry, thirsty); true if it built you up
function workout() {
  const gain = needs.trained !== dayNum && !trainedOut();
  needs.food = Math.max(0, needs.food - 12); needs.drink = Math.max(0, needs.drink - 20);
  if (gain) { needs.fit = (needs.fit | 0) + 1; needs.health = Math.min(maxHealth(), needs.health + FIT_HP); }
  needs.trained = dayNum;
  return gain;
}
// the bladder (0-100): never shown. Fills slowly by itself and faster with every drink, booze fastest; P empties it (pee.js)
const BLADDER_FILL = 25 * 60; // seconds to fill up drinking nothing at all
const wetting = (d, w) => d.booze ? w * 2.4 : w * 0.5; // bladder from `w` points of drink: a beer goes straight through you

// how much an item fills you up, all its bites or sips together: [food, drink]. Dearer food is more of a meal;
// water is the best thing for thirst, booze the worst; a milkshake or a bowl of soup counts for both
const SOUPY = { ramen: 1, pho: 1, noodlebox: 0.5, greencurry: 0.5, icecream: 0.5, apple: 0.5 };
const FILLING = { milkshake: 1, smoothie: 1, lemonade: 0.3, bubbletea: 0.5 };
function nourish(id, d) {
  if (d.kind === 'food') return [d.fill || clamp(10 + d.price * 5, 15, 70), (SOUPY[id] || 0) * 30];
  if (d.kind !== 'drink') return [0, 0];
  const base = id === 'water' ? 55 : clamp(25 + d.price * 3, 25, 50);
  return [(FILLING[id] || 0) * 30, d.booze ? base * 0.5 : base];
}
// a bite or a sip of it: returns a word about how you feel now, or ''
function eatSome(id, d, k = 1) { // k: how much more (or less) it does for you (a dish as good as you cooked it)
  const [f0, w0] = nourish(id, d), f = f0 * k, w = w0 * k, wasHungry = needs.food < 30, wasThirsty = needs.drink < 30;
  needs.food = Math.min(100, needs.food + f / d.uses); needs.drink = Math.min(100, needs.drink + w / d.uses);
  needs.health = Math.min(maxHealth(), needs.health + f * FOOD_HEALS / d.uses); // a proper meal patches you up a bit
  needs.bladder = Math.min(100, needs.bladder + wetting(d, w) / d.uses);
  if (needs.food >= NEED_FULL && needs.drink >= NEED_FULL && typeof fx !== 'undefined') fx.meal = MEAL_BUFF; // (full: the buff, needsMood)
  if (wasHungry && needs.food >= 30) return ' That takes the edge off.';
  if (wasThirsty && needs.drink >= 30) return ' That\'s better.';
  return '';
}
// how you're doing on food and drink: pace (on foot), heal (how fast health comes back, 0 not at all) and a label
function needsMood() {
  const level = v => v <= 0 ? 'empty' : v <= NEED_LOW ? 'low' : '';
  const f = level(needs.food), w = level(needs.drink);
  const fed = typeof fx !== 'undefined' && (fx.meal > 0 || fx.fed > 0);
  if (!f && !w && fed) return { pace: NEED_PACE.well, heal: 2, label: 'fed', buff: true };
  const pace = (f ? NEED_PACE[f] : 1) * (w ? NEED_PACE[w] : 1);
  return { pace, heal: needs.food > 30 && needs.drink > 30 ? 1 : 0, label: pace < 1 ? [f && 'hungry', w && 'thirsty'].filter(Boolean).join(' and ') : '', buff: false };
}
// Shared warning text stays accurate for either resource, even after a save
// reload or another message replaces the brief stage-change announcement.
function needsAlert(){
  const stage=v=>v<=0?3:v<=10?2:v<=NEED_LOW?1:0,f=stage(needs.food),w=stage(needs.drink);
  if(!f&&!w)return null;
  const labels=[];
  if(f)labels.push(f===3?'STARVING':f===2?'FOOD CRITICAL':'LOW FOOD');
  if(w)labels.push(w===3?'DEHYDRATED':w===2?'WATER CRITICAL':'LOW WATER');
  const empty=f===3||w===3,slow=Math.round((1-needsMood().pace)*100);
  const action=f&&w?'Eat and drink':f?'Eat':'Drink';
  return {stage:`${f}:${w}`,urgent:f>=2||w>=2,
    text:labels.join(' + ')+` - ${slow}% slower on foot. `+action+(empty?' to get your strength back.':' soon.')};
}
// every frame (on your feet or not). Returns a warning to show once, or ''. (canFaint: kept for the callers; hunger
// and thirst never knock you down now)
function stepNeeds(dt, canFaint) {
  const fed = typeof fx !== 'undefined' && fx.fed > 0 ? 0.5 : 1; // (well fed, after something perfect you cooked: cooking.js)
  needs.food = Math.max(0, needs.food - dt * 100 / FOOD_LAST * fed);
  needs.drink = Math.max(0, needs.drink - dt * 100 / DRINK_LAST * fed);
  needs.bladder = Math.min(100, needs.bladder + dt * 100 / BLADDER_FILL);
  const heal = needsMood().heal;
  if (heal && needs.health > 0) needs.health = Math.min(maxHealth(), needs.health + dt * 100 / HEAL_T * heal);
  // Announce stage changes once; the HUD keeps the current warning visible.
  const alert=needsAlert(),stage=alert?.stage||(needs.health<35?'weak':'');
  if(stage===needs.warned)return '';
  needs.warned=stage;
  return alert?.text||(stage==='weak'?'Your vision swims. Find medical help.':'');
}
// fell `m` metres: health it costs (a storey or so is nothing; past about 25m it's the hospital whatever)
const fallHurt = m => m < 4 ? 0 : (m - 4) * 4.5;
function hurt(n) { needs.health = Math.max(0, needs.health - n); return needs.health <= 0; }
// after passing out: the hospital's done its bit
function hospitalised(charge = MEDICAL_BILL) { // (charge: nothing, on a policy)
  const bill = Math.min(charge, Math.max(0, money));
  money -= bill; needs.health = maxHealth(); needs.bladder = 10; needs.food = Math.max(needs.food, 50); needs.drink = Math.max(needs.drink, 50); needs.warned = '';
  return bill;
}
const refillNeeds = () => { needs.food = needs.drink = 100; needs.health = maxHealth(); needs.warned = ''; };
