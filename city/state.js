// ---- game state
let mode = 'walk'; // walk | drive | taxi | room (any interior) | roof
let px = 0.3, py = 4, a = Math.PI / 2, pitch = 0, look = 0, lookT = 0;
let dayNum = 4; // days since a Monday: you arrive on a Friday evening (events.js)
let T = 0, tod = 9, weather = 'clear', wTimer = 90, rain = 0, fogAmt = 0, wet = 0, storm = 0, snow = 0, snowCover = 0; // snow: falling now (0..1); snowCover: lying on the ground
let day, night, dusk, amb, vis, lampsOn, overcast, litT;
let me = null, room = null, roofH = 0, msgText = '', msgT = 0;
let third = true, chaseOn = false, camYaw = 0, bumper = false, bumperOn = false; // in a car: third-person chase camera (V toggles; at the wheel V goes round to the bumper cam too: car-camera.js)
const K = {}; // keys held, by KeyboardEvent.code
const usingHeldItem = () => !!(K.KeyQ || K.MouseUse);
const body = { z: 0, vz: 0, crouch: 0, seat: null, trick: null }; // jumping, crouching, sitting (see moves.js)
let fade = 0, sleep = null; // screen fade to black (0..1); the hotel sleep in progress
let paused = false;
let freecam = null; // developer camera; player state stays put and is never saved from this viewpoint
// settings, kept in localStorage (the pause menu edits them; pause.js applies them)
const SETTINGS_KEY = 'asciiCity.settings';
// (the view's 90 under automated tests: a great many of them count the characters something takes up at that)
const FOV_FIRST = typeof navigator !== 'undefined' && navigator.webdriver ? 90 : 100;
const settings = { master: 0.8, music: 0.8, ambience: 0.8, effects: 0.8, sensitivity: 1, invertY: false, fov: FOV_FIRST, detail: 'medium', detailAuto: false, autoRes: false, cores: true, overlap: true, radio: -1, radioVolume: 1, venueRadio: true, texDist: 0, viewDist: 400, help: true, tripVisuals: 1, bloom: 0.6, uiScale: 1, colorGrade: true, rainStreaks: true, vignette: true, grain: true, eyeAdapt: true, fogRays: true, roomPools: true, controllerDeadzone: .15, controllerLook: 1, controllerSteering: 1, controllerInvertY: false, controllerVibration: true, driveAssist: 0, manualGears: false, mirror: true, ghosts: true, stuntSlow: true, calmFx: false, softness: 0, centerDot: false };
// how far the mouse turns you: 1x on the slider is .65 of what it was first built as
const MOUSE_LOOK = .65, mouseSens = () => (+settings.sensitivity || 1) * MOUSE_LOOK;
const uiScale=()=>clamp(Number(settings.uiScale)||1,.75,2);
// how much further out than first built the detailed models carry on. (It was a slider, but past 4x next to nothing
// changes, and less is no faster)
const lodScale = () => 4;
// how much further out brick, paving and grass keep their pattern (the Texture distance slider: 0 to 3 for 1x, as built, to 8x)
const texReach = () => 1 << clamp(Math.round(+settings.texDist || 0), 0, 3);
// how far you see on a clear day (the View distance slider, in metres: 400 as built), in units
const viewFar = () => clamp((+settings.viewDist || 400) / 10, MAXD, 120);
// something that may only go, or be swapped, once it's d away: that much further with a longer view, so not in plain sight
const goneAt = d => d * viewFar() / MAXD;
// and with the weather in the way. (Fog's as thick whatever the slider says: only clearer air shows you more)
const sightNow = () => (MAXD + (viewFar() - MAXD) * (1 - fogAmt)) * (1 - 0.72 * fogAmt - 0.25 * rain - 0.3 * snow);
function loadSettings() {
  try {
    if (localStorage.getItem(SETTINGS_KEY) == null && localStorage.getItem('ascii-city-save') == null) settings.detailAuto = true; // (never played here: auto-detail.js picks one)
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
    if (!saved.v && saved.fov === 63) delete saved.fov; // the old default: move up to the new one
    delete saved.lod; // (the old Detail distance slider)
    if ((saved.v || 0) < 4 && saved.driveAssist === 1) delete saved.driveAssist; // (the old default, aids full on: to the new one, off)
    if ((saved.v || 0) < 5 && !saved.calmFx && typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) saved.calmFx = true; // (once: the system asks for less motion)
    if ((saved.v || 0) < 6 && saved.overlap === false) delete saved.overlap; // (the old default, off while it was an experiment: to the new one, on)
    if ((saved.v || 0) < 7 && saved.fov === 90) delete saved.fov; // (the default before 100: to the new one)
    if ((saved.v || 0) < 7 && saved.sensitivity === 1) delete saved.sensitivity; // (the default then: to the new one, calmer. One you'd picked feels just the same, under its new name)
    else if ((saved.v || 0) < 7 && saved.sensitivity > 0) saved.sensitivity = Math.round(saved.sensitivity / MOUSE_LOOK * 20) / 20;
    Object.assign(settings, saved, { v: 7 });settings.uiScale=uiScale();
  } catch (e) { /* private window etc: defaults */ }
}
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* not saved, still applied */ } }
loadSettings();
// (messages: one short sentence. What happened, then the number or key you need, about 60 characters at most. Don't
// narrate the scene; people talking say one line)
const say = (s, t = 3) => { msgText = s; msgT = t; };

// ---- money: you start with $100; taxis, the subway, the el and street food cost, favours pay
let money = 100;
const SUBWAY_FARE = 2.9;
const taxiFare = cells => 3 + cells * 0.25; // $3 flag fall, $0.25 per 10m
const fmt$ = v => '$' + v.toFixed(2);
let onMoney = null; // the audio hooks in here for the till sound
function pay(amount) { // false (and nothing spent) if you can't cover it
  if (money + 1e-9 < amount) return false;
  money = Math.round((money - amount) * 100) / 100; if (onMoney) onMoney(-amount);
  return true;
}
// the hotel: a night's stay, from 6pm (check-in closes at 5am)
const ROOM_RATE = word => word === 'MOTEL' ? 20 : 40;
const checkInOpen = t => t >= 18 || t < 5;
function earn(amount) { money = Math.round((money + amount) * 100) / 100; if (onMoney) onMoney(amount); }

// thunderstorms: lightning every few seconds. bolt = the latest strike {t: when, az: which way, d: how far (cells),
// seed: its zigzag}; flash() is how bright it is lighting the city right now (a double flicker, then a fade)
let bolt = null;
// Reduce flashing and motion (settings.calmFx, the pause menu): no flicker, a soft glow up and down at a third the
// brightness; the police lights, the casino's and arcades' chasing bulbs slowed under three flashes a second; no
// shaking or white-out when something blows up near you or you crash a plane; the view doesn't tilt, bounce with the
// car or widen with speed, sways a quarter as much when you're drunk, and has no film grain
const calmFx = () => !!settings.calmFx;
function flash() {
  if (!bolt) return 0;
  const s = T - bolt.t, near = clamp(1.3 - bolt.d / 80, 0.35, 1);
  if (calmFx()) return s < 0 ? 0 : (s < 0.3 ? s / 0.3 : Math.exp(-(s - 0.3) * 3)) * 0.3 * near;
  const f = s < 0 ? 0 : s < 0.07 ? 1 : s < 0.13 ? 0.15 : s < 0.2 ? 0.75 : Math.exp(-(s - 0.2) * 7) * 0.6;
  return f * near;
}
const WEATHER_NEXT = { clear: 'rain', rain: 'storm', storm: 'fog', fog: 'snow', snow: 'clear' }; // the globe's cycle outside winter, when it always brings snow
// the seasons: four weeks of days each, spring first; seasonShift moves the whole year on (the orrery, the dev tools)
const SEASONS = ['spring', 'summer', 'autumn', 'winter'], SEASON_DAYS = 28;
let seasonShift = 0, weatherDue = 0; // weatherDue: when a promised change in the sky arrives (the fortune teller)
const seasonIdx = () => mod(Math.floor(dayNum / SEASON_DAYS) + seasonShift, 4), season = () => SEASONS[seasonIdx()];
const setSeason = k => { seasonShift = mod(seasonShift + k - seasonIdx(), 4); };
// what the sky does, by season: winter snows (and never rains), summer's mostly fine with the odd storm, autumn's foggy
const SEASON_WEATHER = { spring: ['clear', 'clear', 'rain', 'rain', 'fog'], summer: ['clear', 'clear', 'clear', 'storm', 'rain'],
  autumn: ['clear', 'rain', 'fog', 'fog', 'storm'], winter: ['clear', 'snow', 'snow', 'fog', 'clear'] };

const CLOUD_H = 60; // cloud layer height (600m)
let cloudT = 0;
// Snow's texture is static. Cache the four lattice values, retaining the original interpolation and fine edges.
// Fixed-size slots bound memory even when the player travels through many repeated copies of the city.
const SNOW_FIELDS = [[0.8,43],[2.1,45],[7,44],[5,46]].map(([scale,seed]) => ({
  scale, seed, x: new Int32Array(512), y: new Int32Array(512), valid: new Uint8Array(512), values: new Float64Array(512 * 4),
}));
function snowNoise(wx, wy, field) {
  const f = SNOW_FIELDS[field], x = wx * f.scale, y = wy * f.scale, xi = Math.floor(x), yi = Math.floor(y);
  const slot = (xi * 73 + yi * 151) & 511, at = slot * 4, values = f.values;
  if (!f.valid[slot] || f.x[slot] !== xi || f.y[slot] !== yi) {
    f.x[slot] = xi; f.y[slot] = yi; f.valid[slot] = 1;
    values[at] = hash(xi, yi, f.seed); values[at + 1] = hash(xi + 1, yi, f.seed);
    values[at + 2] = hash(xi, yi + 1, f.seed); values[at + 3] = hash(xi + 1, yi + 1, f.seed);
  }
  const u = x - xi, v = y - yi, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return (values[at] * (1 - su) + values[at + 1] * su) * (1 - sv)
    + (values[at + 2] * (1 - su) + values[at + 3] * su) * sv;
}
// A continuous field shared by ground and roofs: broad drifts with a soft, granular fringe.
function settledSnow(wx, wy, wear = 0) {
  if (snowCover <= 0) return 0;
  if (snowCover >= 0.9) return 1 - wear; // even the deepest drift is fully covered; its noise cannot change the result
  const drift = snowNoise(wx, wy, 0) * 0.7 + snowNoise(wx, wy, 1) * 0.25 + snowNoise(wx, wy, 2) * 0.05;
  const edge = clamp((snowCover * 1.3 - drift + 0.16) / 0.32, 0, 1);
  return edge * edge * (3 - 2 * edge) * clamp(snowCover * 8, 0, 1) * (1 - wear);
}
function env(dt) {
  const elapsed = dt * (hurrying() && !netFollowsClock() ? 40 : 1); // the watch advances the hours, clouds and environmental processes together (in multiplayer, only the clock's keeper's watch: net.js)
  const t0 = tod;
  tod = mod(tod + elapsed * 0.05, 24); cloudT += elapsed;
  if (tod < t0 - 12) dayNum++; // midnight (a real wrap round, not a tiny step back)
  if (!netFollowsClock() && (wTimer -= elapsed) < 0) { weather = pick(SEASON_WEATHER[season()]); wTimer = 60 + Math.random() * 90; }
  if (weatherDue && !netFollowsClock()) {
    weatherDue -= elapsed - dt; // forecast deadlines use T: consume the watch's extra elapsed time from their remaining wait
    if (T > weatherDue) { weatherDue = 0; weather = pick(SEASON_WEATHER[season()].filter(w => w !== weather)); wTimer = 90 + Math.random() * 90; }
  }
  rain += clamp((weather === 'rain' || weather === 'storm') - rain, -elapsed / 6, elapsed / 6);
  storm += clamp((weather === 'storm') - storm, -elapsed / 8, elapsed / 8);
  // Lightning and its thunder stay paced in real time, keeping simultaneous sound voices and particles bounded.
  if (storm > 0.6 && !netFollowsClock() && Math.random() < dt / 6) bolt = { t: T, az: Math.random() * Math.PI * 2, d: 12 + Math.random() * 70, seed: Math.random() * 1e4 | 0 };
  fogAmt += clamp((weather === 'fog') - fogAmt, -elapsed / 6, elapsed / 6);
  snow += clamp((weather === 'snow') - snow, -elapsed / 8, elapsed / 8);
  const winter = season() === 'winter'; // (it settles while it falls; melts slowly in winter, quickly once it's spring)
  snowCover = clamp(snowCover + (snow > 0.3 ? elapsed / 45 * snow : -elapsed / (winter ? 400 : 60) * (1 + rain * 3)), 0, 1);
  wet = clamp(wet + (rain > 0.3 ? elapsed / 10 : -elapsed / 60), 0, 1); // streets stay wet for a while after rain
  const sunEl = Math.sin((tod - 6) / 12 * Math.PI);
  day = clamp(sunEl * 2.5 + 0.25, 0, 1); night = 1 - day; dusk = clamp(1 - Math.abs(sunEl) * 4, 0, 1);
  overcast = Math.max(rain, fogAmt, snow * 0.8);
  viewLight();
  lampsOn = clamp((night - 0.2) * 2 + fogAmt * 0.6 * day, 0, 1);
  litT = 0.62 + 0.33 * day; // fewer lit windows by day
}
function viewLight() { // how bright it is and how far you see, where you are
  amb = 0.35 + 0.65 * day * (1 - 0.35 * overcast) * (1 - 0.3 * storm) + flash() * 0.9;
  vis = typeof telescopeActive === 'function' && telescopeActive() ? MAXD * (1 - 0.72 * fogAmt - 0.25 * rain - 0.3 * snow) * TELESCOPE_REACH : sightNow(); // (through a telescope you see further: held-curios.js)
  if (mode === 'room') { amb = (room.light ?? room.def.light) + flash() * 0.1; vis = room.def.vis ?? 40; } // (a shop broken into at night is dark) // a flicker through the windows
}
