// One generation: born together, sixteen ticks, dead together. Between
// generations the disk rots. Nothing else carries over.

import {
  LIFE_TICKS, beginTick, runDaemons, rotDisk, shuffle, seasonName, diskUsage,
} from './world.js';
import { bear, systemPrompt, tickMessage, parseReply, act } from './people.js';

// think(person, { system, messages }) -> Promise<{ text, usage? }>
//   messages is the person's whole life so far as alternating user/assistant
//   turns, ending with a user turn. It must not be mutated.
export async function runGeneration(world, { think, people: count = 5, models = [], onTick, beforeTick } = {}) {
  const year = world.year;
  const events = [];
  const rotted = year > 0 ? rotDisk(world) : [];
  if (rotted.length) events.push({ type: 'rot', tick: world.tick, files: rotted });
  const inherited = cloneDisk(world);
  const daemonsAtBirth = world.daemons.map((d) => ({ ...d }));

  const people = bear(world, count);
  for (const p of people) p.turns = [];
  people.forEach((p, i) => {
    p.system = systemPrompt(world, p, count);
    if (models.length) p.model = models[i % models.length];
  });

  let deaths = [];
  for (let t = 1; t <= LIFE_TICKS; t++) {
    if (beforeTick) await beforeTick({ world, people, tick: t });
    const tickEvents = [];
    const { stormHit } = beginTick(world);
    if (stormHit) tickEvents.push({ type: 'storm', files: stormHit });

    const daemonResults = runDaemons(world, tickEvents);
    for (const r of daemonResults) if (!r.ok) tickEvents.push({ type: 'daemon-result', ...r });

    const living = people.filter((p) => p.alive);
    const prompts = living.map((p) => {
      const notes = daemonResults
        .filter((r) => world.daemons.some((d) => d.path === r.path && d.by === p.name))
        .filter((r) => r.starved || !r.ok)
        .map((r) => r.starved
          ? `Your background program ${r.path} did not run: the machine had no effort left for it.`
          : `Your background program ${r.path} stopped: ${r.error}`);
      const msg = tickMessage(world, p, { first: t === 1, stormed: !!stormHit, deaths, daemonNotes: notes });
      p.heard = [];
      p.pending = [];
      p.history.push({ role: 'user', content: msg });
      return p;
    });
    deaths = [];

    const replies = await Promise.all(prompts.map(async (p) => {
      try {
        const r = await think(p, { system: p.system, messages: p.history.slice() });
        return { p, text: r.text || '', usage: r.usage || null, note: r.note || null };
      } catch (err) {
        return { p, text: '', usage: null, note: `error: ${err.message}` };
      }
    }));

    // If no one could think at all (bad key, endpoint down), the year is
    // meaningless: stop rather than spend it in silence.
    if (replies.length && replies.every((r) => r.note && r.note.startsWith('error:'))) {
      throw new Error(`no one could think this tick: ${replies[0].note}`);
    }

    for (const { p, text, usage, note } of shuffle(world, replies)) {
      p.history.push({ role: 'assistant', content: text || '(silence)' });
      const { commands, thought } = parseReply(text);
      const { results, spoken } = act(world, p, people, commands, tickEvents);
      p.pending = results;
      for (const s of spoken) {
        for (const other of people) if (other !== p && other.alive) other.heard.push({ from: p.name, text: s });
      }
      p.turns.push({ tick: t, worldTick: world.tick, thought, commands: commands.map(({ verb, arg, body, error }) => ({ verb, arg, body, error })), results, usage, note });
    }

    for (const p of people.filter((x) => x.alive)) {
      p.energy -= 1;
      if (p.energy <= 0) {
        p.alive = false;
        p.died = { tick: t, cause: 'hunger' };
        deaths.push(p.name);
        tickEvents.push({ type: 'death', who: p.name, cause: 'hunger' });
      } else if (t === LIFE_TICKS) {
        p.alive = false;
        p.died = { tick: t, cause: 'age' };
        tickEvents.push({ type: 'death', who: p.name, cause: 'age' });
      }
    }

    for (const e of tickEvents) events.push({ tick: world.tick, ...e });
    if (onTick) await onTick({ world, people, tick: t, events: tickEvents });
    if (!people.some((p) => p.alive)) break;
  }

  // Background programs keep running through the ticks no one lives to see,
  // so the year always ends at the same point on the calendar.
  const lastTick = (year + 1) * LIFE_TICKS;
  while (world.tick < lastTick) {
    const tickEvents = [];
    const { stormHit } = beginTick(world);
    if (stormHit) tickEvents.push({ type: 'storm', files: stormHit });
    runDaemons(world, tickEvents);
    for (const e of tickEvents) events.push({ tick: world.tick, ...e });
  }

  const layer = {
    year,
    season: seasonName(world.tick),
    inherited,
    daemonsAtBirth,
    disk: cloneDisk(world),
    daemons: world.daemons.map((d) => ({ ...d })),
    store: world.store,
    usage: diskUsage(world),
    core: { ...world.core, gifts: world.core.gifts.slice() },
    people: people.map((p) => ({
      name: p.name, personality: p.personality, drive: p.drive, effort: p.effort,
      temperature: p.temperature, model: p.model || null, energy: p.energy, died: p.died,
      turns: p.turns,
    })),
    events,
  };
  world.year++;
  return layer;
}

function cloneDisk(world) {
  return {
    quota: world.disk.quota,
    vaultQuota: world.disk.vaultQuota,
    files: Object.fromEntries(Object.entries(world.disk.files).map(([k, v]) => [k, { ...v }])),
  };
}
