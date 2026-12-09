// One year: sixteen ticks. At the start, people are born to bring the island
// back to its size; whoever survives the year carries on into the next. At the
// end, every file nobody wrote that year is lost.
//
// A year runs as start -> step (once per tick) -> finish, and everything in
// between is plain JSON, so a server can save it after any tick and pick it
// up again on the next request. runGeneration does all three in one go.

import {
  YEAR_TICKS, beginTick, runDaemons, forget, shuffle, seasonName, diskUsage, upkeep,
  settleOwed, releaseFields, writeGrave, fadeWall, lapseFields,
} from './world.js';
import { bear, systemPrompt, tickMessage, parseReply, act } from './people.js';

export function startGeneration(world, { people: count = 5, models = [], memory = 'full' } = {}) {
  // Survivors keep their energy, notes and model. Their per-year records
  // start empty, and in full memory so does their transcript: an elder would
  // otherwise resend every year of their life on every tick.
  const elders = (world.living || []).map((p) => ({ ...p, turns: [], heard: [], pending: [], history: [] }));
  world.living = [];
  const taken = new Set(elders.map((p) => p.name));
  const born = bear(world, Math.max(0, count - elders.length), taken, elders);
  born.forEach((p, i) => {
    p.notes = '';
    p.turns = [];
    if (models.length) p.model = models[(elders.length + i) % models.length];
  });
  const people = elders.concat(born);
  for (const p of people) {
    p.memory = memory;
    p.system = systemPrompt(world, p, count, memory);
  }
  return {
    year: world.year,
    memory,
    t: 0,
    done: false,
    deaths: [],
    events: [],
    born: born.map((p) => p.name),
    inherited: cloneDisk(world),
    daemonsAtBirth: world.daemons.map((d) => ({ ...d })),
    people,
  };
}

// think(person, { system, messages }) -> Promise<{ text, usage?, note? }>
//   In 'full' memory, messages is the person's life so far (alternating
//   user/assistant, ending with a user turn); in 'short', just this tick.
// onThought(person, { text, thought, commands }) is called as each reply
//   arrives, before anyone acts, for showing minds at work.
export async function stepGeneration(world, gen, { think, onThought } = {}) {
  if (gen.done) throw new Error('this generation is over');
  const { people } = gen;
  const t = ++gen.t;
  const tickEvents = [];
  beginTick(world);

  const daemonResults = runDaemons(world, tickEvents);
  for (const r of daemonResults) if (!r.ok) tickEvents.push({ type: 'daemon-result', ...r });
  settleOwed(world, people);

  const living = people.filter((p) => p.alive);
  const asks = living.map((p) => {
    const notes = daemonResults
      .filter((r) => !r.ok && r.by === p.name)
      .map((r) => `Your program ${r.path} failed while running by itself: ${r.error}`);
    const msg = tickMessage(world, p, { t, people, born: gen.born, deaths: gen.deaths, daemonNotes: notes });
    p.heard = [];
    p.pending = [];
    let messages;
    if (gen.memory === 'short') {
      messages = [{ role: 'user', content: msg }];
    } else {
      p.history.push({ role: 'user', content: msg });
      messages = p.history.slice();
    }
    return { p, messages, prompt: msg };
  });
  gen.deaths = [];

  const replies = await Promise.all(asks.map(async ({ p, messages, prompt }) => {
    let r;
    try {
      r = await think(p, { system: p.system, messages });
    } catch (err) {
      r = { text: '', usage: null, note: `error: ${err.message}` };
    }
    const text = r.text || '';
    const parsed = parseReply(text);
    if (onThought) await onThought(p, { text, ...parsed, note: r.note || null });
    return { p, text, parsed, prompt, usage: r.usage || null, note: r.note || null };
  }));

  // If no one could think at all (bad key, endpoint down), the year is
  // meaningless: stop rather than spend it in silence.
  if (replies.length && replies.every((r) => r.note && r.note.startsWith('error:'))) {
    throw new Error(`no one could think this tick: ${replies[0].note}`);
  }

  for (const { p, text, parsed, prompt, usage, note } of shuffle(world, replies)) {
    if (gen.memory !== 'short') p.history.push({ role: 'assistant', content: text || '(silence)' });
    const { commands, thought } = parsed;
    const { results, spoken } = act(world, p, people, commands, tickEvents);
    p.pending = results;
    for (const s of spoken) {
      for (const other of people) if (other !== p && other.alive) other.heard.push({ from: p.name, text: s });
    }
    p.turns.push({
      tick: t, worldTick: world.tick, prompt, thought,
      commands: commands.map(({ verb, arg, body, error }) => ({ verb, arg, body, error })),
      results, usage, note,
    });
  }

  settleOwed(world, people);
  for (const { field, who } of lapseFields(world)) tickEvents.push({ type: 'lapsed', field, who });
  for (const p of people.filter((x) => x.alive)) {
    p.energy -= upkeep(world, p);
    if (p.energy <= 0) {
      p.energy = 0;
      p.alive = false;
      p.died = { year: world.year, tick: t, cause: 'hunger' };
      gen.deaths.push(p.name);
      tickEvents.push({ type: 'death', who: p.name, cause: 'hunger' });
      const freed = releaseFields(world, p.name);
      if (freed.length) tickEvents.push({ type: 'unclaimed', who: p.name, fields: freed });
      const grave = writeGrave(world, p);
      tickEvents.push({ type: 'grave', who: p.name, path: grave });
    }
  }

  const stamped = tickEvents.map((e) => ({ tick: world.tick, ...e }));
  gen.events.push(...stamped);
  gen.done = t >= YEAR_TICKS || !people.some((p) => p.alive);
  return { tick: t, events: stamped, done: gen.done };
}

export function finishGeneration(world, gen) {
  // If everyone starved, background programs keep running through the ticks
  // no one lives to see, so the year always ends at the same point.
  const lastTick = (gen.year + 1) * YEAR_TICKS;
  while (world.tick < lastTick) {
    const tickEvents = [];
    beginTick(world);
    runDaemons(world, tickEvents);
    for (const e of tickEvents) gen.events.push({ tick: world.tick, ...e });
  }

  const lost = forget(world);
  if (lost.length) gen.events.push({ tick: world.tick, type: 'lost', files: lost });
  const wall = world.wall ? { ...world.wall } : null;
  const faded = fadeWall(world);
  if (faded) gen.events.push({ tick: world.tick, type: 'faded', squares: faded });
  const storeLeft = world.store;
  world.store = 0;

  const layer = {
    year: gen.year,
    season: seasonName(world.tick),
    memory: gen.memory,
    inherited: gen.inherited,
    daemonsAtBirth: gen.daemonsAtBirth,
    disk: cloneDisk(world),
    daemons: world.daemons.map((d) => ({ ...d })),
    lost,
    wall, // as the year left it, before its unpainted squares faded
    store: storeLeft,
    usage: diskUsage(world),
    core: { ...world.core },
    people: gen.people.map((p) => ({
      name: p.name, personality: p.personality, drive: p.drive, effort: p.effort,
      temperature: p.temperature, model: p.model || null, bornYear: p.bornYear,
      energy: p.energy, alive: p.alive, died: p.died, notes: p.notes || '', turns: p.turns,
    })),
    events: gen.events,
  };
  world.living = gen.people.filter((p) => p.alive).map((p) => ({
    name: p.name, personality: p.personality, drive: p.drive, effort: p.effort,
    temperature: p.temperature, model: p.model, bornYear: p.bornYear,
    energy: p.energy, alive: true, died: null, notes: p.notes || '',
  }));
  world.year++;
  return layer;
}

export async function runGeneration(world, { think, people = 5, models = [], memory = 'full', onTick, beforeTick, onThought } = {}) {
  const gen = startGeneration(world, { people, models, memory });
  while (!gen.done) {
    if (beforeTick) await beforeTick({ world, people: gen.people, tick: gen.t + 1 });
    const { tick, events } = await stepGeneration(world, gen, { think, onThought });
    if (onTick) await onTick({ world, people: gen.people, tick, events });
  }
  return finishGeneration(world, gen);
}

function cloneDisk(world) {
  return {
    quota: world.disk.quota,
    files: Object.fromEntries(Object.entries(world.disk.files).map(([k, v]) => [k, { ...v }])),
  };
}
