// ===== cooking, on screen (cooking.js has the rules): the public grills and the campfire out of doors, the panel of
// what you can make where you are, the pan itself (a minigame: minigame-ui.js shows it), and the pictures of the
// groceries and what you make of them

// ---- out of doors: a kettle grill on its three legs, the coals glowing while you're cooking on it; and a campfire in its
// ring of stones on Lighthouse Island, always burning a little, roaring while there's something over it
let cookCtx = null; // what's on, and where: { on: 'stove' | 'grill' | 'fire', spot, recipe, pantry }
const cookingOn = () => game && game.g.id === 'cook' && cookCtx ? cookCtx.on : netHomeCooking() ? 'stove' : null;
SOLID_SHADE.grill = o => (i,t,L)=>{
  const f=HIT.face,w=HIT.w,lit=cookCtx&&cookCtx.spot===o.spot&&game&&game.g.id==='cook';
  if(w<.06&&f!==5){
    if(Math.abs(Math.abs(HIT.u)-o.hl+.008)>=.008||f!==3&&f!==4)return false;
    BG[i]=C(GRAY,L);return set(i,' ',0),true;
  }
  if(f===5){
    const bar=fract(HIT.u*40)<.4;
    BG[i]=bar?C(GRAY,L*.7):lit?C(ORANGE,9+Math.sin(T*7+HIT.u*40)*2):C(GRAY,1);
    return set(i,' ',0),true;
  }
  const trim=w>.094,knob=f===3&&Math.abs(HIT.u)<.012&&w<.075;
  BG[i]=C(GRAY,trim||knob?L*.7:(.7+L*.12)*shadeFace(f));return set(i,' ',0),true;
};
// the campfire: a ring of round stones, logs leaning in together, flames that face you from whichever side you
// come at it (licking up in tongues, white-hot at the heart, red at the tips), sparks drifting up out of it, and a warm
// pool of light flickering on the ground round it (fireGlow: the floor asks). It's always burning a little; it roars
// while you've something over it. (Its solid box is only there to walk round)
SOLID_SHADE.campfire = () => () => false;
const fireRoar = o => cookCtx && cookCtx.spot === o && game && game.g.id === 'cook' ? 1 : 0.6;
const FIRES = GRILLS.filter(o => o.on === 'fire'); // (campfires added later push themselves: coast-life.js, islands-content.js)
// a camp's fire burns after dark, and whenever someone's cooking over it
const fireLit = o => !o.nightOnly || night >= .3 || fireRoar(o) === 1;
const campfireFlameSeed=o=>hash(Math.floor(o.x*100),Math.floor(o.y*100),1817)*50;
// The floor asks for every cell, so the lit fires are gathered once per frame (and by day, none).
const fireGlowState={x:NaN,y:NaN,reach:NaN,T:NaN,night:NaN,overcast:NaN,n:-1,game:null,cook:null,scale:0,list:[]};
function fireGlowPrepare(){
  const s=fireGlowState,reach=vis*Math.hypot(1,tf)+1; // (vis is how deep you see: out at the sides of the screen that's further off)
  if(s.x===px&&s.y===py&&s.reach===reach&&s.T===T&&s.night===night&&s.overcast===overcast&&s.n===FIRES.length&&s.game===game&&s.cook===cookCtx)return s;
  s.x=px;s.y=py;s.reach=reach;s.T=T;s.night=night;s.overcast=overcast;s.n=FIRES.length;s.game=game;s.cook=cookCtx;
  s.scale=clamp(Math.max(night, overcast * 0.5) * 1.4 - 0.1, 0, 1);s.list.length=0;
  if(s.scale>0)for(const o of FIRES){
    if(!(Math.abs(rel(o.x-px))<reach&&Math.abs(rel(o.y-py))<reach)||!fireLit(o))continue; // (out of sight: no ground it lights is on screen)
    s.list.push({o,R:.3+fireRoar(o)*.2,glow:-1});
  }
  return s;
}
function fireGlow(wx, wy) {
  const s=WH.live?fireGlowState:fireGlowPrepare(); // (render's gridColumns has it ready, not to check for every cell)
  if(!s.list.length)return 0; // (by day you'd never see it)
  let k = 0;
  for (const f of s.list) {
    const o=f.o,R=f.R,d = Math.hypot(rel(wx - o.x), rel(wy - o.y));
    if (d < R) {
      if(f.glow<0)f.glow=.72+.26*cityFlameFrame(campfireFlameSeed(o),T).glow;
      k = Math.max(k, (1 - d / R) ** 2.2 * f.glow);
    }
  }
  return k * s.scale;
}
// Add warm light to the material's existing colour. Keep its texture instead
// of replacing the ground with an orange disc and rows of dot characters.
const campfireLightLUT=new Uint16Array(255*25).fill(65535);
function campfireLightColour(index,amount){
  if(index===NONE||amount<=0)return index;
  const band=clamp(Math.round(amount*24),0,24);if(!band)return index;
  const key=index*25+band,known=campfireLightLUT[key];if(known!==65535)return known;
  const rgb=PALRGB[index],gain=band/24,r=Math.min(255,rgb[0]+gain*90),g=Math.min(255,rgb[1]+gain*42),b=Math.min(255,rgb[2]+gain*12);
  let best=index,error=Infinity;
  for(let c=0;c<255;c++){const p=PALRGB[c],e=(p[0]-r)**2+(p[1]-g)**2+(p[2]-b)**2;if(e<error){best=c;error=e;}}
  campfireLightLUT[key]=best;return best;
}
function drawCampfires() {
  for (const o of FIRES) {
    const [vx, vy] = R(o.x, o.y);
    if (Math.hypot(vx, vy) > Math.min(vis, 16) || !inView(vx, vy, 0.4)) continue;
    const ground=o.z??outdoorGroundHeight(o.x,o.y),lit=fireLit(o),seed=campfireFlameSeed(o),glow=lit?cityFlameFrame(seed,T).glow:0;
    const roar=fireRoar(o),warm=lit ? .35+.65*Math.max(night,overcast*.5) : 0;
    if (!o.ring) for (let k = 0; k < 10; k++) { // the stones (a ring the islands built has its own)
      const an = k / 10 * TAU + 0.3, sx = vx + Math.cos(an) * 0.075, sy = vy + Math.sin(an) * 0.075, face = Math.cos(an - Math.atan2(-vy, -vx)); // (the side towards the fire's lit)
      dot(sx, sy, ground+0.009, 0.013, (i, t, L) => { BG[i] = C(face < 0 ? ORANGE : GRAY, 1.1 + L * 0.2 + (face < 0 ? warm * 2.5 : 0)); return set(i,' ',0),true; });
    }
    if (!o.ring) for (let k = 0; k < 5; k++) { // the logs, leaning in to a point
      const an = k / 5 * TAU + 0.6;
      drawRod(vx + Math.cos(an) * 0.05, vy + Math.sin(an) * 0.05, ground+0.004, vx + Math.cos(an) * 0.008, vy + Math.sin(an) * 0.008, ground+0.055, 0.006, (i, t, L) => {
        const ember=lit&&HIT.w-ground>.03&&noise(HIT.u*220,HIT.w*120,seed+k)>.5;
        BG[i]=ember?C(ORANGE,9+glow*4):C(BRICK,1+L*.15);return set(i,' ',0),true;
      });
    }
    // A shallow coal bed sits on the ground inside the logs and stone ring.
    // Its cracks stay attached to the coals; only their heat pulses slowly.
    drawBox(boxAt(vx,vy,1,0,.045,.045,ground+.003,ground+.009),(i,t,L)=>{
      const grain=noise(HIT.u*180,HIT.v*180,seed),hot=lit&&grain>.42;
      BG[i]=hot?C(grain>.72?YEL:ORANGE,7+glow*6):C(GRAY,1+L*.12);set(i,' ',0);return true;
    },rayCopperDrum);
    if(!lit)continue;
    drawFirePlume(vx,vy,ground+.009,.072,.105+.085*roar,seed);
    // The shared particle system supplies rising sparks and wind-blown smoke.

  }
}
// standing at one, out of doors
const nearGrill = () => mode === 'walk' ? GRILLS.find(o => Math.hypot(rel(o.x - px), rel(o.y - py)) < 0.28) || null : null;
const grillPrompt = o => o.on === 'fire' ? 'E: cook over the campfire' : 'E: cook on the grill';

// ---- the panel: what you can make here, what each needs, and whether you've got it (in your bag, or at home in the
// fridge); the ones you can make first. 1-9 or a click to start one
let cookEl = null;
function openCooking(on, pantry = null, spot = null) {
  if (!cookEl) { cookEl = panel('cooking'); cookEl.querySelector('.panel').style.width = 'min(580px, calc(100vw - 32px))'; } // (wider: what each needs goes along the row)
  cookCtx = { on, pantry: pantry || [], spot };
  const list = recipesAt(on).map(r => ({ r, ms: makings(r, cookCtx.pantry) })).sort((p, q) => q.ms.every(m => m.from) - p.ms.every(m => m.from));
  cookCtx.list = list.map(e => e.r);
  const ready = list.filter(e => e.ms.every(m => m.from)).length;
  const rows_ = list.map(({ r, ms }, k) => {
    const ok = ms.every(m => m.from), needs = ms.map(m => `<span class="${m.from?'available':'missing'}">${m.from?'':'need '}${m.need === 'fish' ? 'a fish' : ITEMS[m.need].name}${m.from === 'fridge' ? ' (fridge)' : ''}</span>`).join(', ');
    return `${k === 0 && ready ? '<h2>you can make</h2>' : ''}${k === ready ? `<h2>${ready ? 'missing something' : 'nothing you have the makings of yet'}</h2>` : ''}<button class="item" data-cook="${k}" ${ok ? '' : 'disabled'}><span class="k">${k < 9 ? k + 1 : ''}</span><span class="recipe-label"><span class="recipe-name">${r.name}</span><span class="recipe-needs">${needs}</span></span></button>`;
  }).join('');
  const where = { stove: 'At the stove', grill: 'At the grill', fire: 'At the campfire' }[on];
  showPanel(cookEl, `<h1>${where}</h1><p class="sub">${pantry ? 'From your bag and the fridge' : 'From your bag'} &middot; the grocer's, the market and the deli sell the makings</p>${rows_}
    <p class="hint">${TOUCH ? 'Tap a recipe, then hold Heat; use Flip / Stir / Turn and Add when prompted. Close to leave.' : '1-9 cook &middot; then HOLD SPACE for heat, UP to flip or stir, DOWN to add &middot; E / Esc close'}</p>`);
  cookEl.onclick = e => { const b = e.target.closest('[data-cook]'); if (b) startCooking(cookCtx.list[+b.dataset.cook]); };
}
function startCooking(r) {
  if (!r || !canMake(r, cookCtx.pantry)) return;
  hidePanel(cookEl);
  cookCtx.recipe = r.id;
  startGame('cook', 'cook', '', { recipe: r.id });
  game.onDone = verdict => { say(serveDish(r, verdict, cookCtx.pantry), 5); if (actx) sfxUse('chime'); cookSmoke(verdict); };
}
// what's left in the air afterwards, where you cooked (at the grill or the fire; at a stove, in front of you): a wisp of
// steam off a good dish, smoke off a burnt one (indoors it hangs about the kitchen, and sets the smoke alarm off)
let smokeAlarm = null; // { at: the room, until }
function cookSmoke(verdict) {
  const at = placeKey(), inside = mode === 'room', s = inside ? 1 : 0.1, spot = cookCtx?.spot;
  if (at === null) return;
  const x = spot ? spot.x : px + Math.cos(a) * 0.6 * s, y = spot ? spot.y : py + Math.sin(a) * 0.6 * s;
  const z = inside ? 1.1 : (spot?.z ?? terrainHeight(x, y)) + 0.1, burnt = verdict === 'burnt';
  for (let k = 0; k < (burnt ? 8 : 2); k++) haze.push({ at, kind: burnt ? 'smoke' : 'steam', s, x: x + (Math.random() - 0.5) * 0.3 * s, y: y + (Math.random() - 0.5) * 0.3 * s,
    z: z + k * 0.08 * s, r: (burnt ? 0.25 : 0.12) * s, rMax: (burnt ? 0.9 : 0.3) * s, vx: 0, vy: 0, vz: 0.06 * s, life: 1, fade: burnt ? (inside ? 1 / 40 : 1 / 8) : 1 / 4, seed: Math.random() * 100 });
  while (haze.length > 140) haze.shift();
  if (burnt && inside) smokeAlarm = { at, until: T + 8, next: T };
}
// its chirps, three at a time, while you're in the room with it
function tickSmokeAlarm() {
  if (!smokeAlarm || T > smokeAlarm.until) { smokeAlarm = null; return; }
  if (placeKey() !== smokeAlarm.at || T < smokeAlarm.next) return;
  smokeAlarm.next = T + 1.4;
  for (let k = 0; k < 3; k++) tone(actx.currentTime + k * 0.22, 3100, 0.14, 0.035, 'square');
}
// keys while the panel's up (goods-ui.js panelKey asks); true if handled
function cookPanelKey(e) {
  if (!cookEl || cookEl.style.display !== 'flex') return false;
  const n = /^Digit([1-9])$/.exec(e.code);
  if (e.code === 'Escape' || e.code === 'KeyE') hidePanel(cookEl);
  else if (n) startCooking(cookCtx.list[n[1] - 1]);
  return true;
}
// the pan's noises (minigame-ui.js sfxGame asks first)
function sfxCook(e) {
  const at = actx.currentTime;
  if (e === 'sizzle') { if (!gameplayBuffers.sizzle) fishNoise(at, 0.3, 5000, 3500, 1.2, 0.05, 0.1); return true; }
  if (e === 'flip') { fishNoise(at, 0.12, 900, 1600, 1, 0.12, 0.2); tone(at + 0.1, 140, 0.08, 0.1); return true; }
  if (e === 'stir') { fishNoise(at, 0.25, 600, 400, 2, 0.1, 0.3); return true; }
  if (e === 'add') { fishNoise(at, 0.4, 4500, 3000, 1, 0.14, 0.05); return true; } // into the hot pan: a hiss
  if (e === 'flare') { fishNoise(at, 0.5, 800, 300, 0.7, 0.2, 0.1); return true; }
  if (e === 'due') { tone(at, 990, 0.06, 0.04, 'square'); return true; }
  return false;
}

// ---- the pictures: the groceries, and what you make of them (eaten down bite by bite)
Object.assign(DROPPED_ART, {
  eggs: () => [[' ______', '|(O)(O)|', '|(O)(O)|', "'------'"], c => c === 'O' ? C(WHITE, 15) : C(BRICK, 12)],
  bread: () => [['  .----.', ' (~~~~~~)', ' |      |', ' |______|'], (c, r) => r < 2 ? C(BRICK, 13) : C(WARM, 14)],
  butter: () => [[' ______', '|BUTTER|', "'------'"], (c, r) => r === 1 && /[A-Z]/.test(c) ? C(RED, 13) : C(YEL, 14)],
  cheese: () => [['   ___', '  /o  \\', ' /__o__\\', '|  o   |', "'------'"], c => c === 'o' ? C(WARM, 9) : C(YEL, 14)],
  rice: () => [['  _____', ' | RICE|', ' |.....|', " '-----'"], (c, r) => /[A-Z]/.test(c) ? C(RED, 13) : c === '.' ? C(WHITE, 14) : C(WHITE, 11)],
  pasta: () => [['  _____', ' |PASTA|', ' ||||||| ', " '-----'"], (c, r) => /[A-Z]/.test(c) ? C(BLUE, 13) : c === '|' && r === 2 ? C(YEL, 14) : C(WHITE, 11)],
  drynoodles: () => [[' ~~~~~~', '(~~~~~~)', " ~~~~~~"], () => C(YEL, 13)],
  potatoes: () => [['  .-. .-.', ' ( o )( . )', "  `-' `-'"], c => c === 'o' || c === '.' ? C(BRICK, 8) : C(BRICK, 13)],
  onion: () => [['   |', '  .^.', ' ( | )', "  `-'"], (c, r) => r === 0 ? C(GREEN, 12) : C(WARM, 14)],
  tomatoes: () => [['  v   v', ' (o) (o)', "  -   -"], (c, r) => c === 'v' ? C(GREEN, 13) : C(RED, 14)],
  garlic: () => [['   |', '  /|\\', ' (_|_)'], (c, r) => C(WHITE, 14)],
  mushrooms: () => [[' .--. .--.', '(____)(____)', '  ||    ||'], (c, r) => r === 2 ? C(WHITE, 13) : C(WARM, 13)],
  greens: () => [['  \\|/', '  \\|/', '  (|)', '   |'], (c, r) => r < 2 ? C(GREEN, 14) : C(WHITE, 12)],
  peppers: () => [['   |   |', '  (R) (Y)', "   V   V"], c => c === 'Y' ? C(YEL, 14) : c === '|' ? C(GREEN, 12) : C(RED, 14)],
  chilli: () => [['  _', ' / )', '( /', ' V'], (c, r) => r === 0 ? C(GREEN, 12) : C(RED, 14)],
  lemon: () => [['  .--.', ' (    )>', "  `--'"], () => C(YEL, 15)],
  rawchicken: () => [[' ______', '|(%%%%)|', '|(%%%%)|', "'------'"], c => c === '%' ? C(MAG, 12) : C(WHITE, 12)],
  mince: () => [[' ______', '|~%~%~%|', '|%~%~%~|', "'------'"], c => c === '%' || c === '~' ? C(RED, 12) : C(WHITE, 12)],
  bacon: () => [[' ~=~=~=~', ' =~=~=~=', ' ~=~=~=~'], c => c === '=' ? C(WHITE, 13) : C(RED, 13)],
  tofu: () => [[' ______', '|      |', '|______|'], () => C(WHITE, 14)],
});
// the dishes: a plate (or a bowl, or a bun), less of it each bite
const plate = (food, col, bowl = false) => (it, f) => [[bitten([` ${food}`], f)[0] || ' ', bowl ? '\\_____/' : '(_______)'], (c, r) => r === 0 && c !== ' ' ? C(it.q === 'burnt' ? GRAY : col, it.q === 'burnt' ? 7 : 14) : C(WHITE, 12)]; // (the food goes, the plate stays)
Object.assign(DROPPED_ART, {
  panfish: plate('<o)))><', ORANGE), fishchips: plate('<o)>=-=-', YEL), fishcurry: plate('~o~o~o', ORANGE, true), grilledfish: plate('<o)))>()', WARM),
  fishstick: plate('-<o)))>', ORANGE), fishsandwich: plate('[<o)>]', WARM), friedeggs: plate('(O) (O)', YEL), omelette: plate('(=====)', YEL),
  baconeggs: plate('~~(O)~~', ORANGE), grilledcheese: plate('[####]', YEL), toast: plate('[ ] [ ]', BRICK), pomodoro: plate('~@~@~@', RED, true),
  bolognese: plate('~@#@#@', RED, true), macncheese: plate('oooooo', YEL, true), homeburger: plate('(####)', BRICK), friedrice: plate(':.:.:.', YEL, true),
  chickencurry: plate('~#~#~#', ORANGE, true), roastchicken: plate('(%%)oo', WARM), skewers: plate('-#-o-#-', BRICK), stirfry: plate('~%~%~%', GREEN, true),
  risotto: plate(':o:o:o', WHITE, true), jacketpotato: plate('(    )', BRICK), tomatosoup: plate('~~~~~~', RED, true), grilledveg: plate('#o# #o#', GREEN),
});
