// The island's physics. Pure state plus functions over it: no I/O, no clock,
// no Math.random. Everything random draws from the world's own seeded RNG, so a
// world replays exactly from its seed and the agents' words.

import { run as runVM, VMError, popcount8 } from './vm.js';
import { MANUAL, LISTEN, LORE, GIFTS, SEASONS } from './texts.js';

export const TICKS_PER_SEASON = 4;
export const LIFE_TICKS = 16; // one generation lives one year
export const HARVEST_YIELD = 3;
// Food rots: each tick the store loses an eighth of itself, rounded down.
export const SPOIL_DIVISOR = 8;
export const RUN_GAS = 2000;
export const DAEMON_GAS = 600;
export const MACHINE_GAS_PER_TICK = 3000;
export const CORE_CALLS_PER_TICK = 6;
export const MAX_PATH = 48;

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
    version: 1,
    seed,
    rng: hash32(seed, 1),
    year: 0, // generations that have lived; the first generation is year 0
    tick: 0, // global, never resets
    store: 20,
    disk: { quota: 8192, vaultQuota: 512, files: {} },
    daemons: [],
    fields: { count: 3, tunes: [], harvested: [] },
    core: { layer: 0, step: 0, callsThisTick: 0, quota: CORE_CALLS_PER_TICK, gifts: [] },
    storm: { next: 0, exact: false },
  };
  for (let f = 0; f < 4; f++) {
    world.fields.tunes.push({ a: 1 + randInt(world, 15), b: randInt(world, 16), c: randInt(world, 4) });
  }
  world.storm.next = 6 + randInt(world, 8);
  putFile(world, '/doc/MANUAL.txt', MANUAL, 'the builders');
  putFile(world, '/core/LISTEN.td', LISTEN, 'the builders');
  putFile(world, '/core/echo', '', 'the core');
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

export function isCore(path) {
  return path === '/core' || path.startsWith('/core/');
}
export function isVault(path) {
  return path.startsWith('/vault/');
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
  let vault = 0;
  for (const [p, f] of Object.entries(world.disk.files)) {
    if (isCore(p)) continue;
    if (isVault(p)) vault += f.data.length;
    else disk += f.data.length;
  }
  return { disk, vault };
}

function putFile(world, path, data, author) {
  world.disk.files[path] = { data, year: world.year, author };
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
  const delta = data.length - (old ? old.data.length : 0);
  const use = diskUsage(world);
  if (isVault(path)) {
    if (use.vault + delta > world.disk.vaultQuota) throw new VMError(`vault full (${use.vault}/${world.disk.vaultQuota} bytes)`);
  } else if (use.disk + delta > world.disk.quota) {
    throw new VMError(`disk full (${use.disk}/${world.disk.quota} bytes)`);
  }
  putFile(world, path, data, author);
}

export function eraseFile(world, path) {
  checkPath(path);
  if (isCore(path)) throw new VMError(`${path} cannot be changed`);
  if (!world.disk.files[path]) throw new VMError(`no file ${path}`);
  delete world.disk.files[path];
  world.daemons = world.daemons.filter((d) => d.path !== path);
}

export function listFiles(world, dir = '/') {
  const prefix = dir === '/' ? '/' : dir.replace(/\/$/, '') + '/';
  return Object.keys(world.disk.files)
    .filter((p) => p.startsWith(prefix))
    .sort()
    .map((p) => ({ path: p, size: world.disk.files[p].data.length, year: world.disk.files[p].year }));
}

// ---------- fields ----------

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

function grantGift(world, layer) {
  const gift = GIFTS[layer];
  if (!gift) return null;
  if (gift.kind === 'vault') world.disk.vaultQuota += gift.amount;
  if (gift.kind === 'disk') world.disk.quota += gift.amount;
  if (gift.kind === 'stormExact') world.storm.exact = true;
  if (gift.kind === 'field') world.fields.count = Math.min(4, world.fields.count + 1);
  if (gift.kind === 'coreQuota') world.core.quota += gift.amount;
  world.core.gifts.push({ layer, year: world.year, text: gift.text });
  return gift;
}

// Returns 9 for a right answer, -1 if the core is quiet this tick, otherwise
// how many of the 8 low bits match the answer it wanted.
export function coreAnswer(world, n, events) {
  const core = world.core;
  if (core.callsThisTick >= core.quota) return -1;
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
    const gift = grantGift(world, core.layer);
    events.push({ type: 'core-layer', layer: core.layer, gift: gift ? gift.text : null });
    core.layer++;
    core.step = 0;
  }
  return 9;
}

// ---------- programs ----------

// ctx: { who: agent name or null (background), energy(): int, credit(n) }
export function runProgram(world, path, ctx, events, gasLimit = RUN_GAS) {
  const src = readFile(world, path);
  if (src == null) return { ok: false, error: `no file ${path}`, output: '', gas: 0, earned: 0 };
  let earned = 0;
  const author = ctx.who || `background:${path}`;
  const host = {
    sense(name) {
      switch (name) {
        case 'TICK': return world.tick;
        case 'SEASON': return seasonIndex(world.tick);
        case 'YEAR': return world.year;
        case 'STORE': return world.store;
        case 'ENERGY': return ctx.energy ? ctx.energy() : 0;
        case 'DEPTH': return world.core.layer * 100 + world.core.step;
        case 'STORM': {
          const d = Math.max(0, world.storm.next - world.tick);
          return world.storm.exact ? d : Math.max(0, d + randInt(world, 5) - 2);
        }
        default: return 0;
      }
    },
    rand(n) { return randInt(world, n); },
    harvest(guess, f) {
      if (f < 0 || f >= world.fields.count) throw new VMError(`no field ${f}`);
      if (world.fields.harvested[f]) return -1;
      const d = Math.abs((guess | 0) - fieldTune(world, f));
      if (d === 0) {
        world.fields.harvested[f] = true;
        earned += HARVEST_YIELD;
        if (ctx.credit) ctx.credit(HARVEST_YIELD);
        events.push({ type: 'harvest', field: f, by: ctx.who || null, path });
      }
      return d;
    },
    core(n) { return coreAnswer(world, n, events); },
    fs: {
      read: (p) => readFile(world, p),
      write: (p, data) => writeFile(world, p, data, author),
      erase: (p) => eraseFile(world, p),
    },
  };
  const res = runVM(src, host, { gasLimit });
  return { ...res, earned };
}

export function addDaemon(world, path, by) {
  checkPath(path);
  if (!world.disk.files[path]) throw new VMError(`no file ${path}`);
  if (world.daemons.some((d) => d.path === path)) throw new VMError(`${path} already runs by itself`);
  world.daemons.push({ path, by, year: world.year, lastError: null });
}

export function killDaemon(world, path) {
  const before = world.daemons.length;
  world.daemons = world.daemons.filter((d) => d.path !== path);
  if (world.daemons.length === before) throw new VMError(`${path} is not running`);
}

// Background programs run oldest first and share the machine's gas. Anything
// they harvest goes to the shared store.
export function runDaemons(world, events) {
  let budget = MACHINE_GAS_PER_TICK;
  const results = [];
  for (const d of world.daemons.slice()) {
    if (budget <= 0) { results.push({ path: d.path, starved: true }); continue; }
    const limit = Math.min(DAEMON_GAS, budget);
    const res = runProgram(world, d.path, {
      who: null,
      energy: () => world.store,
      credit: (n) => { world.store += n; },
    }, events, limit);
    budget -= res.gas;
    d.lastError = res.ok ? null : res.error;
    results.push({ path: d.path, ok: res.ok, error: res.error, output: res.output, earned: res.earned, gas: res.gas });
  }
  return results;
}

// ---------- weather and decay ----------

const ROT_CHARS = '#%&*~?!:.,;\'"`^_-=+|/\\<>(){}[]0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

function corruptChar(world) {
  const r = rand(world);
  if (r < 0.15) return ''; // dropped
  if (r < 0.25) return ' ';
  return ROT_CHARS[randInt(world, ROT_CHARS.length)];
}

// Per-character decay. Text after ; on a line rots four times faster.
export function rotText(world, text, rate) {
  let out = '';
  let inComment = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\n') { inComment = false; out += c; continue; }
    if (c === ';') inComment = true;
    const p = inComment ? rate * 4 : rate;
    out += rand(world) < p ? corruptChar(world) : c;
  }
  return out;
}

// Between generations. Older files rot faster; the vault halves the rate.
export function rotDisk(world) {
  const damaged = [];
  for (const [path, f] of Object.entries(world.disk.files)) {
    if (isCore(path)) continue;
    const age = Math.max(0, world.year - f.year);
    let rate = 0.003 * (1 + 0.3 * age);
    if (isVault(path)) rate /= 2;
    const before = f.data;
    f.data = rotText(world, before, rate);
    if (f.data !== before) damaged.push(path);
  }
  return damaged;
}

// A storm tears a span out of a few unsheltered files.
export function storm(world) {
  const candidates = Object.keys(world.disk.files).filter((p) => !isCore(p) && !isVault(p));
  const hit = shuffle(world, candidates).slice(0, 2 + randInt(world, 3));
  for (const path of hit) {
    const f = world.disk.files[path];
    if (!f.data.length) continue;
    const len = Math.max(1, Math.floor(f.data.length * (0.05 + rand(world) * 0.15)));
    const start = randInt(world, Math.max(1, f.data.length - len));
    const mid = rotText(world, f.data.slice(start, start + len), 0.35);
    f.data = f.data.slice(0, start) + mid + f.data.slice(start + len);
  }
  world.storm.next = world.tick + 5 + randInt(world, 10);
  return hit;
}

// Start of every tick: the clock moves, the fields wake, the core listens
// again, and maybe a storm passes.
export function beginTick(world) {
  world.tick++;
  world.fields.harvested = [];
  world.core.callsThisTick = 0;
  const spoiled = Math.floor(world.store / SPOIL_DIVISOR);
  world.store -= spoiled;
  let stormHit = null;
  if (world.tick >= world.storm.next) stormHit = storm(world);
  return { stormHit, spoiled };
}
