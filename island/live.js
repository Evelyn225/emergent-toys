// The live island behind /bitrot: one tick per request, saved after each.
//
// State lives in one JSON document (STATE_KEY); every finished year is also
// written to its own document so the dig can read layers without loading the
// whole history. A tick takes a lock first (a conditional write), so two
// requests can never advance the island at the same time, and money spent is
// counted even if the tick then fails.

import { createWorld, seasonName, diskUsage, LIFE_TICKS } from './world.js';
import { startGeneration, stepGeneration, finishGeneration } from './sim.js';
import { costOf } from './providers.js';

// v2: the island was restarted when random decay was replaced by forgetting.
// The v1 state is only read for its budget, so a restart cannot reset what
// has been spent this month.
export const STATE_KEY = 'bitrot/v2/state.json';
const LEGACY_STATE_KEY = 'bitrot/state.json';
export const yearKey = (y) => `bitrot/v2/years/year-${String(y).padStart(4, '0')}.json`;
// A tick holds the lock at most this long. The function itself is cut off at
// 60 seconds (api/bitrot.js), so a lock older than that belongs to a tick
// that died without cleaning up.
const LOCK_MS = 70_000;
const RECENT_TURNS = 3;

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
    const old = await store.read(LEGACY_STATE_KEY);
    if (old) {
      try { state.budget = JSON.parse(old.text).budget || state.budget; } catch { /* keep a fresh budget */ }
    }
  }
  if (state.busy && now - state.busy.since < LOCK_MS) throw new Busy(`a tick is already running (or died mid-way); try again in ${Math.ceil((LOCK_MS - (now - state.busy.since)) / 1000)}s`);
  if (state.budget.month !== monthOf(now)) state.budget = freshBudget(now);
  if (state.budget.usd >= settings.monthlyUsd) {
    throw new Asleep(`the island is asleep until next month: $${state.budget.usd.toFixed(2)} of $${settings.monthlyUsd.toFixed(2)} spent`);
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

  try {
    const world = state.world;
    if (!state.gen) {
      state.gen = startGeneration(world, { people: settings.people, memory: settings.memory, models: [settings.model] });
      emit({ type: 'born', year: state.gen.year, people: state.gen.people.map(personView) });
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
    if (res.done) {
      const layer = finishGeneration(world, state.gen);
      await store.write(yearKey(layer.year), JSON.stringify(layer));
      state.years.push(yearSummary(layer));
      state.gen = null;
      emit({ type: 'year', summary: state.years[state.years.length - 1] });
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

function personView(p) {
  return {
    name: p.name, personality: p.personality, drive: p.drive, effort: p.effort,
    energy: p.energy, alive: p.alive, died: p.died, notes: p.notes || '',
  };
}

export function yearSummary(layer) {
  const count = (type) => layer.events.filter((e) => e.type === type).length;
  return {
    year: layer.year,
    people: layer.people.map((p) => ({ name: p.name, died: p.died })),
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
  if (!state) return { empty: true, budget: { usd: 0, cap: settings.monthlyUsd } };
  const w = state.world;
  const gen = state.gen;
  return {
    year: w.year,
    worldTick: w.tick,
    lifeTick: gen ? gen.t : 0,
    lifeTicks: LIFE_TICKS,
    season: seasonName(Math.max(1, w.tick + (gen ? 0 : 1))),
    store: w.store,
    disk: {
      quota: w.disk.quota,
      usage: diskUsage(w),
      files: Object.entries(w.disk.files).sort(([a], [b]) => a.localeCompare(b))
        .map(([path, f]) => ({ path, size: f.data.length, year: f.year, author: f.author, data: f.data })),
    },
    daemons: w.daemons,
    core: { layer: w.core.layer, step: w.core.step },
    people: gen ? gen.people.map((p) => ({
      ...personView(p),
      turns: p.turns.slice(-RECENT_TURNS).map((t) => ({ tick: t.tick, thought: t.thought, commands: t.commands, results: t.results, note: t.note })),
    })) : [],
    events: gen ? gen.events.slice(-60) : [],
    years: state.years,
    budget: { month: state.budget.month, usd: state.budget.usd, tokens: state.budget.tokens, calls: state.budget.calls, cap: settings.monthlyUsd },
    model: settings.model,
    busy: !!(state.busy && Date.now() - state.busy.since < LOCK_MS),
    lastTickAt: state.lastTickAt,
  };
}
