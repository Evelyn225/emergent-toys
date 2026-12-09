// The live island behind /bitrot: one tick per request, saved after each.
//
// State lives in one JSON document (STATE_KEY); every finished year is also
// written to its own document so the dig can read layers without loading the
// whole history. A tick takes a lock first (a conditional write), so two
// requests can never advance the island at the same time, and money spent is
// counted even if the tick then fails.

import { createWorld, seasonName, diskUsage, upkeep, YEAR_TICKS } from './world.js';
import { startGeneration, stepGeneration, finishGeneration } from './sim.js';
import { costOf } from './providers.js';
import { StoreConflict } from './store.js';
import { CHRONICLER, chronicleRequest, cleanChronicle } from './chronicle.js';

// The year's chronicle is written in the request that ends the year if there
// is time left before the function is cut off; otherwise at the start of the
// next request.
const CHRONICLE_IF_UNDER_MS = 30_000;

// The island has been restarted when its rules changed: v2 when random decay
// became forgetting, v3 when food became life. Older states are read only for
// their budget, so a restart cannot reset what has been spent this month.
export const STATE_KEY = 'bitrot/v3/state.json';
const LEGACY_STATE_KEYS = ['bitrot/v2/state.json', 'bitrot/state.json'];
// Each reset starts a new run; its years are kept apart from the old ones.
export const yearKey = (y, run = 0) => `bitrot/v3/${run ? `runs/${run}/` : ''}years/year-${String(y).padStart(4, '0')}.json`;
// A tick holds the lock at most this long. The function itself is cut off at
// 60 seconds (api/bitrot.js), so a lock older than that belongs to a tick
// that died without cleaning up.
const LOCK_MS = 70_000;
const RECENT_TURNS = 3;
// The log runs across years, so a visitor can scroll back past a birth.
const LOG_KEEP = 400;

export class Busy extends Error {}
export class Asleep extends Error {}

export function settingsFromEnv(env = process.env) {
  return {
    model: env.BITROT_MODEL || 'gpt-5.6-terra',
    people: Number(env.BITROT_PEOPLE || 3),
    memory: env.BITROT_MEMORY === 'full' ? 'full' : 'short',
    monthlyUsd: Number(env.BITROT_MONTHLY_USD || 1.5),
    maxEffort: env.BITROT_MAX_EFFORT || 'low',
    maxOutput: Number(env.BITROT_MAX_OUTPUT || 3000),
    seed: env.BITROT_SEED ? Number(env.BITROT_SEED) : null,
  };
}

const monthOf = (now) => new Date(now).toISOString().slice(0, 7);

// The month's spending cap. The keeper can override BITROT_MONTHLY_USD from
// the page: state.cap is { usd } for a set cap, { none: true } for no cap,
// or absent to use the environment's. null means no cap.
export function capOf(state, settings) {
  if (state?.cap?.none) return null;
  if (state?.cap && Number.isFinite(state.cap.usd)) return state.cap.usd;
  return settings.monthlyUsd;
}

// Set the cap: a number of dollars, or null for no cap.
export async function setCap(store, usd, settings, now = Date.now()) {
  if (usd !== null && !(Number.isFinite(usd) && usd >= 0 && usd <= 1000)) throw new Error('the cap must be between $0 and $1000, or none');
  let { state, etag } = await loadState(store);
  if (!state) state = newState(settings.seed, now);
  if (state.busy && now - state.busy.since < LOCK_MS) throw new Busy('a tick is running; set the cap when it has finished');
  state.cap = usd === null ? { none: true } : { usd: Math.round(usd * 100) / 100 };
  try {
    await store.write(STATE_KEY, JSON.stringify(state), etag ? { ifMatch: etag } : {});
  } catch (err) {
    if (err instanceof StoreConflict) throw new Busy('the island changed while the cap was being set; try again');
    throw err;
  }
  return state;
}

// Start the island over: a new world, an empty log and no strata. The
// month's spending and the keeper's cap carry over, so a reset can't get
// round the cap.
export async function reset(store, settings, now = Date.now()) {
  const { state: old, etag } = await loadState(store);
  if (old?.busy && now - old.busy.since < LOCK_MS) throw new Busy('a tick is running; reset when it has finished');
  const state = newState(settings.seed, now);
  if (old) {
    state.budget = old.budget;
    if (old.cap) state.cap = old.cap;
    state.run = (old.run || 0) + 1;
  }
  state.log = [{ tick: 0, type: 'reset' }];
  try {
    await store.write(STATE_KEY, JSON.stringify(state), etag ? { ifMatch: etag } : {});
  } catch (err) {
    if (err instanceof StoreConflict) throw new Busy('the island changed during the reset; try again');
    throw err;
  }
  return state;
}

function freshBudget(now) {
  return { month: monthOf(now), usd: 0, tokens: 0, calls: 0 };
}

export function newState(seed, now = Date.now()) {
  return {
    version: 1,
    world: createWorld({ seed: seed ?? Math.floor(Math.random() * 2 ** 32) }),
    gen: null,
    busy: null,
    budget: freshBudget(now),
    years: [],
    log: [],
    lastTickAt: null,
  };
}

export async function loadState(store) {
  const r = await store.read(STATE_KEY);
  return r ? { state: JSON.parse(r.text), etag: r.etag } : { state: null, etag: null };
}

// Advance the island by one tick. emit(event) receives progress as it
// happens: born, thinking, thought (one per islander, as each answers), tick,
// year. Returns the new state.
export async function advance(store, { think, settings, now = Date.now(), emit = () => {} }) {
  let { state, etag } = await loadState(store);
  if (!state) {
    state = newState(settings.seed, now);
    for (const key of LEGACY_STATE_KEYS) {
      const old = await store.read(key);
      if (!old) continue;
      try { state.budget = JSON.parse(old.text).budget || state.budget; } catch { /* keep a fresh budget */ }
      break;
    }
  }
  if (state.busy && now - state.busy.since < LOCK_MS) throw new Busy(`a tick is already running (or died mid-way); try again in ${Math.ceil((LOCK_MS - (now - state.busy.since)) / 1000)}s`);
  if (state.budget.month !== monthOf(now)) state.budget = freshBudget(now);
  const cap = capOf(state, settings);
  if (cap !== null && state.budget.usd >= cap) {
    throw new Asleep(`the island is asleep until next month: $${state.budget.usd.toFixed(2)} of $${cap.toFixed(2)} spent. The keeper can raise the cap.`);
  }

  const before = JSON.stringify({ ...state, busy: null });
  state.busy = { since: now };
  etag = await store.write(STATE_KEY, JSON.stringify(state), etag ? { ifMatch: etag } : {});

  const counted = async (person, req) => {
    const r = await think(person, req);
    const c = costOf(r.model || settings.model, r.usage);
    state.budget.calls++;
    if (c) state.budget.usd += c;
    if (r.usage) state.budget.tokens += (r.usage.input_tokens || 0) + (r.usage.cache_read_input_tokens || 0) + (r.usage.output_tokens || 0);
    return r;
  };

  // One call turns a finished year into a short story for the page.
  const chronicle = async (layer) => {
    const summary = state.years.find((y) => y.year === layer.year);
    if (!summary || summary.chronicle) return;
    try {
      const earlier = state.years.filter((y) => y.chronicle).map((y) => ({ year: y.year, text: y.chronicle }));
      const r = await counted({ ...CHRONICLER, model: settings.model }, chronicleRequest(layer, earlier));
      const text = cleanChronicle(r.text);
      if (!text) return;
      summary.chronicle = text;
      log(state, [{ tick: state.world.tick, type: 'chronicle', year: layer.year, text }]);
      emit({ type: 'chronicle', year: layer.year, text });
    } catch (err) {
      console.error(`chronicle for year ${layer.year} failed:`, err.message);
    }
  };

  try {
    const world = state.world;
    // A year that ended without its chronicle gets one before the next begins.
    const last = state.years[state.years.length - 1];
    if (!state.gen && last && !last.chronicle) {
      const r = await store.read(yearKey(last.year, state.run));
      if (r) await chronicle(JSON.parse(r.text));
    }
    if (!state.gen) {
      state.gen = startGeneration(world, { people: settings.people, memory: settings.memory, models: [settings.model] });
      emit({ type: 'born', year: state.gen.year, born: state.gen.born, people: state.gen.people.map((p) => personView(world, p)) });
      log(state, [
        { tick: world.tick + 1, type: 'year-start', year: state.gen.year, born: state.gen.born },
        ...state.gen.born.map((who) => ({ tick: world.tick + 1, type: 'birth', who })),
      ]);
    }
    emit({ type: 'thinking', tick: state.gen.t + 1, names: state.gen.people.filter((p) => p.alive).map((p) => p.name) });
    const res = await stepGeneration(world, state.gen, {
      think: counted,
      onThought: (p, { thought, commands, note }) => emit({
        type: 'thought', name: p.name, thought, note,
        commands: commands.map((c) => ({ verb: c.verb, arg: c.arg, body: c.body ?? null })),
      }),
    });
    emit({ type: 'tick', tick: res.tick, events: res.events });
    log(state, res.events);
    if (res.done) {
      const seen = state.gen.events.length;
      const layer = finishGeneration(world, state.gen);
      const ending = layer.events.slice(seen);
      if (ending.length) emit({ type: 'tick', tick: res.tick, events: ending });
      log(state, ending);
      await store.write(yearKey(layer.year, state.run), JSON.stringify(layer));
      state.years.push(yearSummary(layer));
      state.gen = null;
      emit({ type: 'year', summary: state.years[state.years.length - 1] });
      if (Date.now() - now < CHRONICLE_IF_UNDER_MS) await chronicle(layer);
    }
    state.lastTickAt = now;
    state.busy = null;
    await store.write(STATE_KEY, JSON.stringify(state), { ifMatch: etag });
    return state;
  } catch (err) {
    // Undo the half-done tick, but keep counting what it cost.
    const restored = JSON.parse(before);
    restored.budget = state.budget;
    try { await store.write(STATE_KEY, JSON.stringify(restored), { ifMatch: etag }); } catch { /* the lock expires on its own */ }
    throw err;
  }
}

function log(state, events) {
  state.log = (state.log || []).concat(events).slice(-LOG_KEEP);
}

function personView(world, p) {
  return {
    name: p.name, personality: p.personality, drive: p.drive, effort: p.effort,
    bornYear: p.bornYear, upkeep: upkeep(world, p),
    energy: p.energy, alive: p.alive, died: p.died, notes: p.notes || '', ties: p.ties || {},
  };
}

export function yearSummary(layer) {
  const count = (type) => layer.events.filter((e) => e.type === type).length;
  return {
    year: layer.year,
    people: layer.people.map((p) => ({ name: p.name, bornYear: p.bornYear, died: p.died })),
    files: Object.keys(layer.disk.files).length,
    bytes: layer.usage.disk,
    lost: layer.lost.length,
    harvests: count('harvest'),
    core: { layer: layer.core.layer, step: layer.core.step },
  };
}

// What the page sees. Everything on the island is public, private drives
// included: the islanders can't see each other's minds, but visitors can.
export function publicView(state, settings) {
  if (!state) return { empty: true, budget: { usd: 0, cap: settings.monthlyUsd, defaultCap: settings.monthlyUsd } };
  const w = state.world;
  const gen = state.gen;
  return {
    year: w.year,
    worldTick: w.tick,
    lifeTick: gen ? gen.t : 0,
    lifeTicks: YEAR_TICKS,
    season: seasonName(Math.max(1, w.tick + (gen ? 0 : 1))),
    store: w.store,
    disk: {
      quota: w.disk.quota,
      usage: diskUsage(w),
      files: Object.entries(w.disk.files).sort(([a], [b]) => a.localeCompare(b))
        .map(([path, f]) => ({ path, size: f.data.length, year: f.year, author: f.author, data: f.data })),
    },
    daemons: w.daemons,
    wall: w.wall || null,
    core: { layer: w.core.layer, step: w.core.step },
    // Between years, the people waiting to see the next one.
    people: gen ? gen.people.map((p) => ({
      ...personView(w, p),
      turns: p.turns.slice(-RECENT_TURNS).map((t) => ({ tick: t.tick, thought: t.thought, commands: t.commands, results: t.results, note: t.note })),
    })) : (w.living || []).map((p) => ({ ...personView(w, p), turns: [] })),
    events: (state.log || []).slice(-LOG_KEEP),
    years: state.years,
    budget: { month: state.budget.month, usd: state.budget.usd, tokens: state.budget.tokens, calls: state.budget.calls, cap: capOf(state, settings), defaultCap: settings.monthlyUsd },
    model: settings.model,
    busy: !!(state.busy && Date.now() - state.busy.since < LOCK_MS),
    lastTickAt: state.lastTickAt,
  };
}
