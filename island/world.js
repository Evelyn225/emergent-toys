// The island's rules. Pure state plus functions over it: no I/O, no clock, no
// Math.random. Everything random draws from the world's own seeded RNG, so a
// world replays exactly from its seed and the islanders' words.
//
// The rules, in full:
// - A year is 16 ticks. At the start of each year, people are born to bring
//   the island back to three.
// - No one dies of old age. A person dies at 0 energy, and living costs more
//   every year: 1 energy a tick in their first year, 2 in their second, and
//   so on. Food comes only from programs that call HARVEST with the right
//   tune for a field. There are two fields for three people.
// - A field takes one guess a tick, right or wrong. The right tune follows a
//   fixed rule of the season and the year, so whoever works the rule out can
//   hit every tick, and whoever doesn't has to feel for it.
// - Whoever is alive at the end of a year carries on into the next.
// - A field can be claimed. Everything a claimed field gives goes to its
//   owner, whoever's program harvested it, until the owner dies, gives it
//   away, or lets it go 4 ticks without a hit.
// - When someone dies, their notes are written to /graves/<name>.txt.
// - There is a wall of 32 by 32 squares that anyone can paint. At the end of
//   each year, every square nobody painted that year goes blank.
// - Food harvested by background programs goes to a shared store. The store
//   is empty at the start of every year.
// - At the end of each year, every file that nobody wrote that year is lost.
//   Programs cannot write files; only people can.
// - Anyone can steal 2 energy from someone else, at a cost of 1. The victim
//   learns they were robbed, but not by whom. Anyone can guard themselves
//   for 1; a thief who tries a guarded person gets nothing, loses 1, and
//   everyone hears who it was.
// - The core answers numbers. Each answer it likes adds a word to
//   /core/echo, and each finished sentence grows the disk.

import { run as runVM, VMError, popcount8 } from './vm.js';

// What HARVEST answers when the field has already taken its guess this tick.
export const ALREADY_GUESSED = 99;
import { MANUAL, LISTEN, LORE, SEASONS } from './texts.js';

export const TICKS_PER_SEASON = 4;
export const YEAR_TICKS = 16;
export const HARVEST_YIELD = 3;
// Enough to feel for a tune for a few ticks before hunger wins.
export const BIRTH_ENERGY = 8;
// Writing is work: 1 energy for every full WRITE_COST_CHARS characters.
export const WRITE_COST_CHARS = 200;
export const writeCost = (text) => Math.floor(String(text).length / WRITE_COST_CHARS);
// Fewer fields than people: someone is always left out.
export const FIELDS = 2;
// An owned field that gives nothing for this many ticks in a row goes free.
export const FIELD_LAPSE = 4;
// STEAL takes this much from someone and costs the thief STEAL_COST.
export const STEAL_AMOUNT = 2;
export const STEAL_COST = 1;
// GUARD costs this much and protects you for the rest of the tick and all of
// the next. A thief who tries a guarded person is caught.
export const GUARD_COST = 1;
export const RUN_GAS = 2000;
export const DAEMON_GAS = 600;
export const MAX_DAEMONS = 5;
export const CORE_CALLS_PER_TICK = 6;
export const DISK_QUOTA = 8192;
export const DISK_GROWTH = 1024; // per sentence the core finishes
export const MAX_PATH = 48;
export const WALL = 32;
export const COLOURS = '0123456789abcdef'; // 0 is blank
export const COLOUR_NAMES = ['blank', 'black', 'white', 'grey', 'red', 'orange', 'yellow', 'green', 'dark green', 'blue', 'sky blue', 'purple', 'pink', 'brown', 'sand', 'sea green'];

// ---------- randomness ----------

function hash32(a, b) {
  let h = (a ^ Math.imul(b + 0x9e3779b9, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function rand(world) {
  // mulberry32, state kept in the world so it survives save/load
  world.rng = (world.rng + 0x6d2b79f5) >>> 0;
  let t = world.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function randInt(world, n) {
  return Math.floor(rand(world) * n);
}
export function pick(world, list) {
  return list[randInt(world, list.length)];
}
export function shuffle(world, list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(world, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- creation ----------

export function createWorld({ seed = 1 } = {}) {
  seed = seed >>> 0;
  const world = {
    version: 3,
    seed,
    rng: hash32(seed, 1),
    year: 0, // generations that have lived; the first generation is year 0
    tick: 0, // global, never resets
    store: 0,
    disk: { quota: DISK_QUOTA, files: {} },
    daemons: [],
    living: [], // people who survived the last year, carried into the next
    // harvested: guessed at this tick; fed: hit this tick; idle: ticks an
    // owned field has gone without a hit
    fields: { tunes: [], harvested: [], fed: [], owners: [], idle: [] },
    owed: {}, // food a claimed field gave its owner, delivered at the next settle
    memory: {}, // path -> what that program keeps in cells 8-15 between runs
    wall: newWall(),
    core: { layer: 0, step: 0, callsThisTick: 0 },
  };
  for (let f = 0; f < FIELDS; f++) {
    world.fields.tunes.push({ a: 1 + randInt(world, 15), b: randInt(world, 16), c: randInt(world, 4) });
  }
  // Year -1: left by whoever built the island. Lost at the end of the first
  // year like anything else nobody rewrites.
  putFile(world, '/MANUAL.txt', MANUAL, 'the builders', -1);
  putFile(world, '/core/LISTEN.td', LISTEN, 'the builders', -1);
  putFile(world, '/core/echo', '', 'the core', -1);
  return world;
}

// ---------- calendar ----------

export function seasonIndex(tick) {
  // Tick 1 is the first tick of the first thaw.
  return Math.floor(Math.max(0, tick - 1) / TICKS_PER_SEASON) % SEASONS.length;
}
export function seasonName(tick) {
  return SEASONS[seasonIndex(tick)];
}

// ---------- disk ----------

// /core belongs to the island: no one can write it and it is never lost.
export function isCore(path) {
  return path === '/core' || path.startsWith('/core/');
}

export function checkPath(path) {
  if (typeof path !== 'string' || !path.startsWith('/')) throw new VMError(`paths start with / (got "${path}")`);
  if (path.length > MAX_PATH) throw new VMError(`path too long: ${path}`);
  if (!/^\/[A-Za-z0-9._\-/]*$/.test(path) || path.includes('//') || path.includes('..') || path.endsWith('/')) {
    throw new VMError(`bad path: ${path}`);
  }
  return path;
}

export function diskUsage(world) {
  let disk = 0;
  for (const [p, f] of Object.entries(world.disk.files)) if (!isCore(p)) disk += f.data.length;
  return { disk };
}

function putFile(world, path, data, author, year = world.year) {
  world.disk.files[path] = { data, year, author };
}

export function readFile(world, path) {
  checkPath(path);
  const f = world.disk.files[path];
  return f ? f.data : null;
}

export function writeFile(world, path, data, author) {
  checkPath(path);
  if (isCore(path)) throw new VMError(`${path} cannot be changed`);
  data = String(data).replace(/[^\n\x20-\x7e]/g, '?');
  const old = world.disk.files[path];
  const used = diskUsage(world).disk - (old ? old.data.length : 0);
  if (used + data.length > world.disk.quota) {
    throw new VMError(`disk full: ${used} of ${world.disk.quota} bytes used, this needs ${data.length}`);
  }
  putFile(world, path, data, author);
}

export function eraseFile(world, path) {
  checkPath(path);
  if (isCore(path)) throw new VMError(`${path} cannot be changed`);
  if (!world.disk.files[path]) throw new VMError(`no file ${path}`);
  delete world.disk.files[path];
  if (world.memory) delete world.memory[path];
  world.daemons = world.daemons.filter((d) => d.path !== path);
}

export function listFiles(world, dir = '/') {
  const prefix = dir === '/' ? '/' : dir.replace(/\/$/, '') + '/';
  return Object.keys(world.disk.files)
    .filter((p) => p.startsWith(prefix))
    .sort()
    .map((p) => ({ path: p, size: world.disk.files[p].data.length, year: world.disk.files[p].year }));
}

// End of a year: everything nobody wrote this year is gone, and so are the
// programs that ran from it.
export function forget(world) {
  const lost = [];
  for (const [path, f] of Object.entries(world.disk.files)) {
    if (isCore(path) || f.year >= world.year) continue;
    lost.push(path);
    eraseFile(world, path);
  }
  return lost;
}

// ---------- the wall ----------

// px: one colour character per square, row by row. fresh: '1' where a square
// was painted this year. Strings keep the saved state small.
export function newWall() {
  return { px: '0'.repeat(WALL * WALL), fresh: '0'.repeat(WALL * WALL) };
}

function wallOf(world) {
  if (!world.wall) world.wall = newWall();
  return world.wall;
}

// Paint squares from a picture: one line per row, one character per square,
// a colour character or . to leave the square alone. Squares off the wall are
// dropped. Returns how many squares were painted.
export function paintPicture(world, x0, y0, picture) {
  const w = wallOf(world);
  const px = w.px.split('');
  const fresh = w.fresh.split('');
  let n = 0;
  picture.split('\n').forEach((line, dy) => {
    [...line.toLowerCase()].forEach((ch, dx) => {
      const x = x0 + dx, y = y0 + dy;
      if (!COLOURS.includes(ch) || x < 0 || y < 0 || x >= WALL || y >= WALL) return;
      px[y * WALL + x] = ch;
      fresh[y * WALL + x] = '1';
      n++;
    });
  });
  w.px = px.join('');
  w.fresh = fresh.join('');
  return n;
}

export function paintSquare(world, x, y, c) {
  if (x < 0 || y < 0 || x >= WALL || y >= WALL) throw new VMError(`square ${x} ${y} is off the wall (0 to ${WALL - 1})`);
  if (c < 0 || c > 15) throw new VMError(`there is no colour ${c} (0 to 15)`);
  return paintPicture(world, x, y, COLOURS[c]);
}

// ---------- drawing shapes ----------
// Language models are poor at pixel grids, so DRAW lets them paint in shapes
// and words instead. All of it ends up as ordinary squares.

// Letters 3 squares wide and 5 high, row by row.
const FONT = {
  A: '.#. #.# ### #.# #.#',
  B: '##. #.# ##. #.# ##.',
  C: '.## #.. #.. #.. .##',
  D: '##. #.# #.# #.# ##.',
  E: '### #.. ##. #.. ###',
  F: '### #.. ##. #.. #..',
  G: '.## #.. #.# #.# .##',
  H: '#.# #.# ### #.# #.#',
  I: '### .#. .#. .#. ###',
  J: '..# ..# ..# #.# .#.',
  K: '#.# #.# ##. #.# #.#',
  L: '#.. #.. #.. #.. ###',
  M: '#.# ### ### #.# #.#',
  N: '##. #.# #.# #.# #.#',
  O: '.#. #.# #.# #.# .#.',
  P: '##. #.# ##. #.. #..',
  Q: '.#. #.# #.# ##. .##',
  R: '##. #.# ##. #.# #.#',
  S: '.## #.. .#. ..# ##.',
  T: '### .#. .#. .#. .#.',
  U: '#.# #.# #.# #.# ###',
  V: '#.# #.# #.# #.# .#.',
  W: '#.# #.# ### ### #.#',
  X: '#.# #.# .#. #.# #.#',
  Y: '#.# #.# .#. .#. .#.',
  Z: '### ..# .#. #.. ###',
  0: '### #.# #.# #.# ###',
  1: '.#. ##. .#. .#. ###',
  2: '##. ..# .#. #.. ###',
  3: '##. ..# .#. ..# ##.',
  4: '#.# #.# ### ..# ..#',
  5: '### #.. ##. ..# ##.',
  6: '.## #.. ### #.# ###',
  7: '### ..# .#. .#. .#.',
  8: '### #.# ### #.# ###',
  9: '### #.# ### ..# ##.',
  '.': '... ... ... ... .#.',
  '!': '.#. .#. .#. ... .#.',
  '?': '##. ..# .#. ... .#.',
  '-': '... ... ### ... ...',
  "'": '.#. .#. ... ... ...',
  ':': '... .#. ... .#. ...',
  ',': '... ... ... .#. #..',
  '+': '... .#. ### .#. ...',
  '/': '..# ..# .#. #.. #..',
  '=': '... ### ... ### ...',
};
for (const k of Object.keys(FONT)) FONT[k] = FONT[k].replace(/ /g, '');

// A colour by number (0-15), hex digit, or name ('dark green', 'dark-green').
export function colourOf(word) {
  const w = String(word ?? '').toLowerCase().replace(/[-_]/g, ' ');
  if (/^\d+$/.test(w) && Number(w) <= 15) return Number(w);
  if (/^[0-9a-f]$/.test(w)) return parseInt(w, 16);
  const i = COLOUR_NAMES.indexOf(w);
  if (i >= 0) return i;
  throw new VMError(`there is no colour "${word}": use 0 to 15 or a name (${COLOUR_NAMES.map((n) => n.replace(/ /g, '-')).join(', ')})`);
}

function paintAll(world, squares, c) {
  const w = wallOf(world);
  const px = w.px.split('');
  const fresh = w.fresh.split('');
  const seen = new Set();
  for (const [x, y] of squares) {
    if (x < 0 || y < 0 || x >= WALL || y >= WALL) continue;
    const i = y * WALL + x;
    if (seen.has(i)) continue;
    seen.add(i);
    px[i] = COLOURS[c];
    fresh[i] = '1';
  }
  w.px = px.join('');
  w.fresh = fresh.join('');
  return seen.size;
}

// Draw a shape. Returns how many squares were painted.
export function drawShape(world, shape, args) {
  const n = (i, what) => {
    const v = Number(args[i]);
    if (!Number.isInteger(v)) throw new VMError(`${shape} needs ${what}`);
    return v;
  };
  const sq = [];
  switch (String(shape).toLowerCase()) {
    case 'dot': sq.push([n(0, 'x y colour'), n(1, 'x y colour')]); return paintAll(world, sq, colourOf(args[2]));
    case 'line': {
      let [x0, y0, x1, y1] = [0, 1, 2, 3].map((i) => n(i, 'x1 y1 x2 y2 colour'));
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (let k = 0; k < 200; k++) {
        sq.push([x0, y0]);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
      return paintAll(world, sq, colourOf(args[4]));
    }
    case 'box': case 'frame': {
      const [x, y, w, h] = [0, 1, 2, 3].map((i) => n(i, 'x y width height colour'));
      if (w < 1 || h < 1) throw new VMError('width and height must be at least 1');
      for (let j = 0; j < Math.min(h, WALL); j++) for (let i = 0; i < Math.min(w, WALL); i++) {
        if (shape === 'box' || i === 0 || j === 0 || i === w - 1 || j === h - 1) sq.push([x + i, y + j]);
      }
      return paintAll(world, sq, colourOf(args[4]));
    }
    case 'circle': case 'ring': {
      const [cx, cy, r] = [0, 1, 2].map((i) => n(i, 'x y radius colour'));
      if (r < 0 || r > WALL) throw new VMError(`the radius must be 0 to ${WALL}`);
      for (let y = cy - r - 1; y <= cy + r + 1; y++) for (let x = cx - r - 1; x <= cx + r + 1; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (shape === 'circle' ? d <= r + 0.4 : Math.abs(d - r) < 0.55) sq.push([x, y]);
      }
      return paintAll(world, sq, colourOf(args[3]));
    }
    case 'text': {
      const [x, y] = [0, 1].map((i) => n(i, 'x y colour WORDS'));
      const c = colourOf(args[2]);
      const words = args.slice(3).join(' ').toUpperCase();
      if (!words) throw new VMError('text needs words after the colour');
      [...words].forEach((ch, k) => {
        const g = FONT[ch];
        if (!g) return;
        for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '#') sq.push([x + k * 4 + i, y + j]);
      });
      return paintAll(world, sq, c);
    }
    default: throw new VMError(`there is no shape "${shape}": use dot, line, box, frame, circle, ring or text`);
  }
}

// The wall as text, for the islanders: . for blank, with column and row
// numbers so they can find their way around it.
export function wallRuler(world) {
  const tens = '   ' + Array.from({ length: WALL }, (_, x) => (x % 10 === 0 ? String(x / 10) : ' ')).join('');
  const ones = '   ' + Array.from({ length: WALL }, (_, x) => String(x % 10)).join('');
  const rows = wallText(world).split('\n').map((r, y) => `${String(y).padStart(2)} ${r}`);
  return [tens, ones, ...rows].join('\n');
}

// The wall as text, for the islanders: . for blank.
export function wallText(world) {
  const { px } = wallOf(world);
  const rows = [];
  for (let y = 0; y < WALL; y++) rows.push(px.slice(y * WALL, (y + 1) * WALL).replace(/0/g, '.'));
  return rows.join('\n');
}

export function wallIsBlank(world) {
  return !/[^0]/.test(wallOf(world).px);
}

// End of a year: unpainted squares go blank. Returns how many faded.
export function fadeWall(world) {
  const w = wallOf(world);
  let faded = 0;
  w.px = [...w.px].map((c, i) => {
    if (c !== '0' && w.fresh[i] !== '1') { faded++; return '0'; }
    return c;
  }).join('');
  w.fresh = '0'.repeat(WALL * WALL);
  return faded;
}

// ---------- people ----------

// What staying alive costs a person each tick: 1 in their first year of life,
// 2 in their second, and so on.
export function upkeep(world, person) {
  return world.year - person.bornYear + 1;
}

// ---------- fields ----------

export function fieldOwner(world, f) {
  return (world.fields.owners || [])[f] || null;
}

export function claimField(world, name, f) {
  if (!Number.isInteger(f) || f < 0 || f >= FIELDS) throw new VMError(`there is no field ${f}; the fields are 0 to ${FIELDS - 1}`);
  const owner = fieldOwner(world, f);
  if (owner === name) throw new VMError(`field ${f} is already yours`);
  if (owner) throw new VMError(`field ${f} belongs to ${owner}`);
  world.fields.owners = world.fields.owners || [];
  world.fields.owners[f] = name;
  idleOf(world)[f] = 0;
}

function idleOf(world) {
  if (!world.fields.idle) world.fields.idle = [];
  return world.fields.idle;
}

// Ticks the owned field f has gone without a hit.
export function fieldIdle(world, f) {
  return idleOf(world)[f] || 0;
}

// After everyone has acted: owned fields that gave nothing this tick count
// one more idle tick, and those idle for FIELD_LAPSE ticks go free. Passing
// a field on with GIVE does not reset its count.
export function lapseFields(world) {
  const idle = idleOf(world);
  const lapsed = [];
  (world.fields.owners || []).forEach((owner, f) => {
    if (!owner) return;
    idle[f] = (world.fields.fed || [])[f] ? 0 : (idle[f] || 0) + 1;
    if (idle[f] >= FIELD_LAPSE) {
      world.fields.owners[f] = null;
      idle[f] = 0;
      lapsed.push({ field: f, who: owner });
    }
  });
  return lapsed;
}

export function giveField(world, from, to, f) {
  if (fieldOwner(world, f) !== from) throw new VMError(`field ${f} is not yours`);
  world.fields.owners[f] = to;
}

// The dead own nothing.
export function releaseFields(world, name) {
  const owners = world.fields.owners || [];
  const freed = [];
  owners.forEach((o, f) => { if (o === name) { owners[f] = null; freed.push(f); } });
  return freed;
}

// Hand owners the food their fields gave. Food owed to someone no longer
// alive goes to the store.
export function settleOwed(world, people) {
  for (const [name, n] of Object.entries(world.owed || {})) {
    const p = people.find((x) => x.alive && x.name === name);
    if (p) p.energy += n;
    else world.store += n;
  }
  world.owed = {};
}

// A dead person's notes, kept as a file. Like any file, it is lost at the end
// of the next year unless someone writes it again.
export function writeGrave(world, person) {
  const path = `/graves/${person.name}.txt`;
  const body = `${person.name}, born in year ${person.bornYear}, died in year ${world.year}.\n\n${person.notes || '(left no notes)'}\n`;
  try {
    writeFile(world, path, body, person.name);
    return path;
  } catch (err) {
    if (err instanceof VMError) return null; // the disk is full
    throw err;
  }
}

export function fieldTune(world, f, tick = world.tick) {
  const t = world.fields.tunes[f];
  return (t.a * seasonIndex(tick) + t.b + t.c * world.year) % 16;
}

// ---------- the core ----------

export function coreTarget(world, layer, step) {
  const h = hash32(world.seed, 1000 + layer);
  const a = 1 + (h & 63);
  const b = (h >>> 8) & 255;
  const c = (h >>> 16) & 255;
  // Even layers walk a line, odd layers walk a curve. Either way the answers
  // follow a rule, so a patient lineage can stop guessing.
  return layer % 2 === 0 ? (a * step + b) & 255 : (a * step * step + c * step + b) & 255;
}

export function coreWords(layer) {
  if (layer < LORE.length) return LORE[layer].split(' ');
  // Past the lore the core still answers, in numbers only.
  return Array.from({ length: 4 + (layer % 5) }, (_, i) => '#' + ((layer * 31 + i * 7) % 97));
}

// Returns 9 for a right answer, -1 if the core is quiet this tick, otherwise
// how many of the 8 low bits match the answer it wanted.
export function coreAnswer(world, n, events) {
  const core = world.core;
  if (core.callsThisTick >= CORE_CALLS_PER_TICK) return -1;
  core.callsThisTick++;
  const target = coreTarget(world, core.layer, core.step);
  if ((n & 255) !== target) return popcount8(~(n ^ target));
  const words = coreWords(core.layer);
  const echo = world.disk.files['/core/echo'];
  echo.data += (echo.data && !echo.data.endsWith('\n') ? ' ' : '') + words[core.step];
  echo.year = world.year;
  core.step++;
  events.push({ type: 'core', layer: core.layer, step: core.step, word: words[core.step - 1] });
  if (core.step >= words.length) {
    echo.data += '\n';
    world.disk.quota += DISK_GROWTH;
    events.push({ type: 'core-layer', layer: core.layer, quota: world.disk.quota });
    core.layer++;
    core.step = 0;
  }
  return 9;
}

// ---------- programs ----------

// ctx: { who: person's name, or null for a background program; energy(): int;
// credit(n): where harvested food goes }
export function runProgram(world, path, ctx, events, gasLimit = RUN_GAS) {
  const src = readFile(world, path);
  if (src == null) return { ok: false, error: `no file ${path}`, output: '', gas: 0, earned: 0 };
  let earned = 0;
  const host = {
    sense(name) {
      switch (name) {
        case 'TICK': return world.tick;
        case 'SEASON': return seasonIndex(world.tick);
        case 'YEAR': return world.year;
        case 'STORE': return world.store;
        case 'ENERGY': return ctx.energy ? ctx.energy() : 0;
        case 'DEPTH': return world.core.layer * 100 + world.core.step;
        default: return 0;
      }
    },
    rand(n) { return randInt(world, n); },
    harvest(guess, f) {
      if (f < 0 || f >= FIELDS) throw new VMError(`no field ${f}`);
      // One guess a tick: a miss uses the field up just like a hit. The
      // answer is the guess minus the tune, so it says which way to go.
      if (world.fields.harvested[f]) return ALREADY_GUESSED;
      world.fields.harvested[f] = true;
      const d = (guess | 0) - fieldTune(world, f);
      if (d !== 0) events.push({ type: 'miss', field: f, by: ctx.who || null, path, off: Math.abs(d) });
      if (d === 0) {
        world.fields.fed = world.fields.fed || [];
        world.fields.fed[f] = true;
        const owner = fieldOwner(world, f);
        if (owner && owner !== ctx.who) {
          world.owed = world.owed || {};
          world.owed[owner] = (world.owed[owner] || 0) + HARVEST_YIELD;
        } else {
          earned += HARVEST_YIELD;
          if (ctx.credit) ctx.credit(HARVEST_YIELD);
        }
        events.push({ type: 'harvest', field: f, by: ctx.who || null, path, to: owner || ctx.who || null });
      }
      return d;
    },
    core(n) { return coreAnswer(world, n, events); },
    paint(x, y, c) {
      paintSquare(world, x, y, c);
      painted++;
    },
  };
  let painted = 0;
  if (!world.memory) world.memory = {};
  const res = runVM(src, host, { gasLimit, kept: world.memory[path] || [] });
  if (readFile(world, path) != null) {
    if (res.kept.some((v) => v !== 0)) world.memory[path] = res.kept;
    else delete world.memory[path];
  }
  if (painted) events.push({ type: 'paint', by: ctx.who || null, path, squares: painted });
  return { ...res, earned };
}

export function addDaemon(world, path, by) {
  checkPath(path);
  if (!world.disk.files[path]) throw new VMError(`no file ${path}`);
  if (world.daemons.some((d) => d.path === path)) throw new VMError(`${path} already runs by itself`);
  if (world.daemons.length >= MAX_DAEMONS) throw new VMError(`${MAX_DAEMONS} programs already run by themselves`);
  world.daemons.push({ path, by, year: world.year, lastError: null });
}

export function killDaemon(world, path) {
  const before = world.daemons.length;
  world.daemons = world.daemons.filter((d) => d.path !== path);
  if (world.daemons.length === before) throw new VMError(`${path} is not running`);
}

// Background programs run oldest first. What they harvest goes to the store.
export function runDaemons(world, events) {
  return world.daemons.slice().map((d) => {
    const res = runProgram(world, d.path, {
      who: null,
      energy: () => world.store,
      credit: (n) => { world.store += n; },
    }, events, DAEMON_GAS);
    d.lastError = res.ok ? null : res.error;
    return { path: d.path, by: d.by, ok: res.ok, error: res.error, earned: res.earned };
  });
}

// ---------- time ----------

export function beginTick(world) {
  world.tick++;
  world.fields.harvested = [];
  world.fields.fed = [];
  world.core.callsThisTick = 0;
}
