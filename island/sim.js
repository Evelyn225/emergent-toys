// One generation: born together, sixteen ticks, dead together. Between
// generations the disk rots. Nothing else carries over.
//
// A generation runs as start -> step (once per tick) -> finish, and everything
// in between is plain JSON, so a server can save it after any tick and pick
// it up again on the next request. runGeneration does all three in one go.

import {
  LIFE_TICKS, beginTick, runDaemons, rotDisk, shuffle, seasonName, diskUsage,
} from './world.js';
import { bear, systemPrompt, tickMessage, parseReply, act } from './people.js';

export function startGeneration(world, { people: count = 5, models = [], memory = 'full' } = {}) {
  const events = [];
  const rotted = world.year > 0 ? rotDisk(world) : [];
  if (rotted.length) events.push({ type: 'rot', tick: world.tick, files: rotted });
  const gen = {
    year: world.year,
    memory,
    t: 0,
    done: false,
    deaths: [],
    events,
    inherited: cloneDisk(world),
    daemonsAtBirth: world.daemons.map((d) => ({ ...d })),
    people: bear(world, count),
  };
  gen.people.forEach((p, i) => {
    p.turns = [];
    p.memory = memory;
    p.notes = '';
    p.system = systemPrompt(world, p, count, memory);
    if (models.length) p.model = models[i % models.length];
  });
  return gen;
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
  const { stormHit } = beginTick(world);
  if (stormHit) tickEvents.push({ type: 'storm', files: stormHit });

  const daemonResults = runDaemons(world, tickEvents);
  for (const r of daemonResults) if (!r.ok) tickEvents.push({ type: 'daemon-result', ...r });

  const living = people.filter((p) => p.alive);
  const asks = living.map((p) => {
    const notes = daemonResults
      .filter((r) => world.daemons.some((d) => d.path === r.path && d.by === p.name))
      .filter((r) => r.starved || !r.ok)
      .map((r) => r.starved
        ? `Your background program ${r.path} did not run: the machine had no effort left for it.`
        : `Your background program ${r.path} stopped: ${r.error}`);
    const msg = tickMessage(world, p, { first: t === 1, stormed: !!stormHit, deaths: gen.deaths, daemonNotes: notes });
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

  for (const p of people.filter((x) => x.alive)) {
    p.energy -= 1;
    if (p.energy <= 0) {
      p.alive = false;
      p.died = { tick: t, cause: 'hunger' };
      gen.deaths.push(p.name);
      tickEvents.push({ type: 'death', who: p.name, cause: 'hunger' });
    } else if (t === LIFE_TICKS) {
      p.alive = false;
      p.died = { tick: t, cause: 'age' };
      tickEvents.push({ type: 'death', who: p.name, cause: 'age' });
    }
  }

  const stamped = tickEvents.map((e) => ({ tick: world.tick, ...e }));
  gen.events.push(...stamped);
  gen.done = t >= LIFE_TICKS || !people.some((p) => p.alive);
  return { tick: t, events: stamped, done: gen.done };
}

export function finishGeneration(world, gen) {
  // Background programs keep running through the ticks no one lives to see,
  // so the year always ends at the same point on the calendar.
  const lastTick = (gen.year + 1) * LIFE_TICKS;
  while (world.tick < lastTick) {
    const tickEvents = [];
    const { stormHit } = beginTick(world);
    if (stormHit) tickEvents.push({ type: 'storm', files: stormHit });
    runDaemons(world, tickEvents);
    for (const e of tickEvents) gen.events.push({ tick: world.tick, ...e });
  }

  const layer = {
    year: gen.year,
    season: seasonName(world.tick),
    memory: gen.memory,
    inherited: gen.inherited,
    daemonsAtBirth: gen.daemonsAtBirth,
    disk: cloneDisk(world),
    daemons: world.daemons.map((d) => ({ ...d })),
    store: world.store,
    usage: diskUsage(world),
    core: { ...world.core, gifts: world.core.gifts.slice() },
    people: gen.people.map((p) => ({
      name: p.name, personality: p.personality, drive: p.drive, effort: p.effort,
      temperature: p.temperature, model: p.model || null, energy: p.energy, died: p.died,
      notes: p.notes || '', turns: p.turns,
    })),
    events: gen.events,
  };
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
    vaultQuota: world.disk.vaultQuota,
    files: Object.fromEntries(Object.entries(world.disk.files).map(([k, v]) => [k, { ...v }])),
  };
}
