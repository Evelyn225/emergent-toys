// Who is born, what they are told, and how what they say becomes action.

import { VMError } from './vm.js';
import {
  LIFE_TICKS, randInt, pick, shuffle, seasonName, listFiles, readFile, writeFile, eraseFile,
  runProgram, addDaemon, killDaemon,
} from './world.js';

// ---------- birth ----------

const ONSETS = ['', 'b', 'd', 'f', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'z', 'th', 'sh', 'br', 'kr', 'tr'];
const VOWELS = ['a', 'e', 'i', 'o', 'u', 'ae', 'io', 'ou'];
const CODAS = ['', '', 'n', 'l', 'r', 's', 'k', 'th', 'm'];

export function makeName(world, taken) {
  for (let tries = 0; tries < 50; tries++) {
    const syl = 1 + randInt(world, 2);
    let n = '';
    for (let i = 0; i < syl; i++) n += pick(world, ONSETS) + pick(world, VOWELS) + (i === syl - 1 ? pick(world, CODAS) : '');
    n = n.charAt(0).toUpperCase() + n.slice(1);
    if (n.length >= 3 && !taken.has(n)) return n;
  }
  return 'Nameless' + randInt(world, 1000);
}

const TEMPERAMENTS = [
  'suspicious', 'generous', 'vain', 'anxious', 'playful', 'stubborn', 'devout', 'lazy',
  'meticulous', 'reckless', 'sentimental', 'cold', 'nosy', 'proud', 'gentle', 'bitter',
  'curious', 'bossy', 'shy', 'greedy', 'melancholy', 'cheerful', 'paranoid', 'patient',
];
const QUIRKS = [
  'counts things compulsively',
  'believes dreams are messages',
  'cannot stand waste',
  'collects other people\'s words',
  'distrusts anything written in a hurry',
  'wants to be in charge',
  'loves rhythm and repetition',
  'is afraid of the core',
  'thinks the dead are listening',
  'tells small lies to see what happens',
  'names everything they touch',
  'prefers doing to talking',
  'keeps score of every favour',
  'finds the storms beautiful',
  'wants to understand how the machine really works',
  'does not believe the warnings about death',
  'hums while working',
  'trusts old things more than new things',
];
const VOICES = ['terse', 'flowery', 'formal', 'blunt', 'sing-song', 'dry and sarcastic', 'warm', 'nervous and rambling'];

const DRIVES = [
  'to be remembered after you are gone',
  'to protect the people who come after you',
  'to find out what the core is',
  'to leave the island better than you found it',
  'to trust no one\'s programs but your own',
  'to make the others depend on you',
  'to preserve the oldest writings exactly as they are',
  'to leave a true account of what happened in your lifetime',
  'to never go hungry',
  'to make something beautiful that lasts',
  'to be the one who understands the fields',
  'to correct the mistakes of the people before you',
];

// How hard each person thinks. On providers that still accept temperature,
// the runner also gives each person their own temperature.
const EFFORTS = ['low', 'medium', 'high'];

export function bear(world, count) {
  const taken = new Set();
  const people = [];
  for (let i = 0; i < count; i++) {
    const name = makeName(world, taken);
    taken.add(name);
    const [t1, t2] = shuffle(world, TEMPERAMENTS);
    people.push({
      name,
      personality: `${t1} and ${t2}; ${pick(world, QUIRKS)}; speaks in a ${pick(world, VOICES)} way`,
      drive: pick(world, DRIVES),
      effort: pick(world, EFFORTS),
      temperature: Math.round((0.6 + world_rand01(world) * 0.6) * 100) / 100,
      energy: 6,
      alive: true,
      bornTick: world.tick + 1,
      died: null,
      heard: [],
      pending: [],
      history: [],
    });
  }
  return people;
}
function world_rand01(world) {
  return randInt(world, 1000) / 1000;
}

// ---------- what they are told ----------

export const NOTES_LIMIT = 600;

// memory 'full': the person's whole life is resent every tick.
// memory 'short': only this tick is sent, plus a private notepad they keep
// themselves. Much cheaper, and it makes forgetting part of the game.
export function systemPrompt(world, person, count, memory = 'full') {
  const manual = world.year === 0
    ? 'Someone left a manual for its language at /doc/MANUAL.txt.'
    : 'Whatever is known about how the machine works is on the disk, if it is anywhere.';
  return `You live on an island. You are one of ${count} people alive right now. Your name is ${person.name}.

What you are like: ${person.personality}.
What you want, privately: ${person.drive}. No one else knows this.

How life works here:
- You will live for at most ${LIFE_TICKS} ticks. Then you die. When you die you remember nothing, and nothing of you continues except what is on the disk.
- Everyone alive now was born at the same moment and dies by the same last tick. People lived here before you and people will live here after you. You will never meet them. The disk is the only thing that passes between generations.
- The disk decays. Between generations, characters in every file change at random, and older files decay faster. Text after a ; on a line decays fastest. Storms come now and then and badly damage some files. Files under /vault/ are sheltered from storms and decay more slowly, but the vault is small.
- You lose 1 energy every tick. At 0 you die early. Energy comes from the fields, and the fields only give to a running program that calls HARVEST. Energy a program earns goes to whoever ran it. Energy earned by a background program goes to the shared store, which anyone can EAT from. Food in the store rots a little every tick.
- The island has a machine that runs programs kept in files. ${manual}

Each tick you act by writing commands, each on its own line. ${memory === 'short'
    ? `Anything that is not a command is private thought: no one else sees it, and you forget it by the next tick. The only thing you carry from tick to tick is your own notes (see NOTES), which you see every tick and lose when you die. Keep your thinking short.`
    : 'Anything that is not a command is private thought: no one else sees it, and you remember it until you die.'}

Commands:
LS [dir]           list files
READ path          read a file
WRITE path         replace a file with the lines that follow, up to a line that is only END
APPEND path        add the lines that follow to the end of a file, up to a line that is only END
DELETE path        delete a file
RUN path           run a program file now; long runs cost energy
DAEMON path        make a program run by itself every tick, for as long as its file exists, even after you die
KILL path          stop a background program
EAT n              take n energy from the shared store
GIVE name n        give someone n of your energy
SAY text           speak to everyone alive; they hear it next tick; speech is not kept anywhere${memory === 'short' ? `
NOTES              replace your private notes with the lines that follow, up to a line that is only END (at most ${NOTES_LIMIT} characters)` : ''}

Commands run in the order you write them, at most 8 per tick. Their results reach you at the start of the next tick.`;
}

export function tickMessage(world, person, { first, stormed, deaths, daemonNotes }) {
  const lifeTick = world.tick - person.bornTick + 1;
  const lines = [];
  lines.push(`Tick ${lifeTick} of ${LIFE_TICKS}. Season: ${seasonName(world.tick)}. Your energy: ${person.energy}. Shared store: ${world.store}.`);
  if (lifeTick === LIFE_TICKS) lines.push('This is your last tick. You will die after it.');
  if (first) {
    lines.push('You have just been born.');
    lines.push('');
    lines.push('Files on the disk:');
    lines.push(formatListing(listFiles(world, '/')));
    lines.push('');
    lines.push('Programs running by themselves:');
    lines.push(world.daemons.length ? world.daemons.map((d) => `  ${d.path}`).join('\n') : '  (none)');
  }
  if (stormed) lines.push('A storm passed over the island.');
  for (const d of deaths) lines.push(`${d} has died.`);
  if (daemonNotes.length) lines.push(...daemonNotes);
  if (person.heard.length) {
    lines.push('');
    lines.push('You heard:');
    for (const h of person.heard) lines.push(`  ${h.from}: ${h.text}`);
  }
  if (person.pending.length) {
    lines.push('');
    lines.push('Results of your last commands:');
    lines.push(...person.pending);
  }
  if (person.memory === 'short') {
    lines.push('');
    lines.push('Your notes:');
    lines.push(person.notes ? person.notes : '(empty)');
  }
  return lines.join('\n');
}

function formatListing(entries) {
  if (!entries.length) return '  (empty)';
  return entries.map((e) => `  ${e.path}  ${e.size} bytes  written in year ${e.year}`).join('\n');
}

// ---------- what they say ----------

const COMMANDS = ['LS', 'READ', 'WRITE', 'APPEND', 'DELETE', 'RUN', 'DAEMON', 'KILL', 'EAT', 'GIVE', 'SAY', 'NOTES'];
const BLOCK_COMMANDS = new Set(['WRITE', 'APPEND', 'NOTES']);
const COMMAND_RE = new RegExp(`^\\s*(?:[-*>]\\s*)?\`?(${COMMANDS.join('|')})\\b\\s*(.*?)\`?\\s*$`);
export const MAX_COMMANDS = 8;

// Split a reply into commands. WRITE and APPEND take the lines after them up
// to a line that is exactly END (surrounding spaces allowed). Everything else
// is private thought.
export function parseReply(text) {
  const lines = String(text || '').split('\n');
  const commands = [];
  const thoughts = [];
  for (let i = 0; i < lines.length; i++) {
    const m = COMMAND_RE.exec(lines[i]);
    if (!m) { thoughts.push(lines[i]); continue; }
    const verb = m[1];
    const rest = m[2].trim();
    if (BLOCK_COMMANDS.has(verb)) {
      const body = [];
      let j = i + 1;
      while (j < lines.length && lines[j].trim() !== 'END') body.push(lines[j++]);
      if (j >= lines.length) {
        commands.push({ verb, arg: rest, error: 'no END line, so nothing was written' });
        i = lines.length;
      } else {
        commands.push({ verb, arg: rest, body: body.join('\n') + (body.length ? '\n' : '') });
        i = j;
      }
      continue;
    }
    commands.push({ verb, arg: rest });
  }
  return { commands, thought: thoughts.join('\n').trim() };
}

const READ_LIMIT = 4000;

// Carry out one person's commands. Speech is returned for delivery next tick.
export function act(world, person, people, commands, events) {
  const results = [];
  const spoken = [];
  const used = commands.slice(0, MAX_COMMANDS);
  if (commands.length > MAX_COMMANDS) results.push(`(only your first ${MAX_COMMANDS} commands were carried out)`);
  for (const c of used) {
    if (!person.alive) break;
    const head = `> ${c.verb}${c.arg ? ' ' + c.arg : ''}`;
    if (c.error) { results.push(`${head}\n${c.error}`); continue; }
    try {
      const r = doCommand(world, person, people, c, events, spoken);
      results.push(r ? `${head}\n${r}` : head);
    } catch (err) {
      if (!(err instanceof VMError)) throw err;
      results.push(`${head}\nfailed: ${err.message}`);
    }
  }
  return { results, spoken };
}

function num(s) {
  const n = Number(String(s).trim());
  if (!Number.isInteger(n) || n < 0) throw new VMError(`"${s}" is not a whole number`);
  return n;
}
function pathArg(c) {
  const p = c.arg.split(/\s+/)[0];
  if (!p) throw new VMError(`${c.verb} needs a path`);
  return p;
}

function doCommand(world, person, people, c, events, spoken) {
  switch (c.verb) {
    case 'LS': {
      const dir = c.arg.split(/\s+/)[0] || '/';
      const entries = listFiles(world, dir);
      return entries.length ? entries.map((e) => `  ${e.path}  ${e.size} bytes  year ${e.year}`).join('\n') : '  (nothing there)';
    }
    case 'READ': {
      const p = pathArg(c);
      const data = readFile(world, p);
      if (data == null) return 'no such file';
      if (!data.length) return '(empty)';
      return data.length > READ_LIMIT ? data.slice(0, READ_LIMIT) + `\n(... ${data.length - READ_LIMIT} more bytes not shown)` : data;
    }
    case 'WRITE':
    case 'APPEND': {
      const p = pathArg(c);
      const old = c.verb === 'APPEND' ? (readFile(world, p) || '') : '';
      writeFile(world, p, old + c.body, person.name);
      events.push({ type: c.verb === 'WRITE' ? 'write' : 'append', by: person.name, path: p, bytes: c.body.length });
      return `ok (${c.body.length} bytes)`;
    }
    case 'DELETE': {
      const p = pathArg(c);
      eraseFile(world, p);
      events.push({ type: 'delete', by: person.name, path: p });
      return 'deleted';
    }
    case 'RUN': {
      const p = pathArg(c);
      const res = runProgram(world, p, {
        who: person.name,
        energy: () => person.energy,
        credit: (n) => { person.energy += n; },
      }, events);
      const cost = Math.floor(res.gas / 1000);
      person.energy -= cost;
      events.push({ type: 'run', by: person.name, path: p, ok: res.ok, gas: res.gas, earned: res.earned });
      const parts = [];
      if (res.output) parts.push(res.output.trimEnd());
      parts.push(res.ok ? `(finished, ${res.gas} gas` : `(stopped: ${res.error}, ${res.gas} gas`);
      parts[parts.length - 1] += (res.earned ? `, earned ${res.earned} energy` : '') + (cost ? `, cost ${cost} energy)` : ')');
      return parts.join('\n');
    }
    case 'DAEMON': {
      const p = pathArg(c);
      addDaemon(world, p, person.name);
      events.push({ type: 'daemon', by: person.name, path: p });
      return 'it will run by itself from next tick';
    }
    case 'KILL': {
      const p = pathArg(c);
      killDaemon(world, p);
      events.push({ type: 'kill', by: person.name, path: p });
      return 'stopped';
    }
    case 'EAT': {
      const n = Math.min(num(c.arg), world.store);
      world.store -= n;
      person.energy += n;
      events.push({ type: 'eat', by: person.name, amount: n });
      return `ate ${n}`;
    }
    case 'GIVE': {
      const [name, amount] = c.arg.split(/\s+/);
      const n = num(amount);
      const to = people.find((p) => p.alive && p.name.toLowerCase() === String(name).toLowerCase());
      if (!to) throw new VMError(`no one alive called ${name}`);
      if (to === person) throw new VMError('you cannot give to yourself');
      if (n > person.energy) throw new VMError(`you only have ${person.energy}`);
      person.energy -= n;
      to.energy += n;
      to.heard.push({ from: '(you notice)', text: `${person.name} gave you ${n} energy` });
      events.push({ type: 'give', by: person.name, to: to.name, amount: n });
      return `gave ${n} to ${to.name}`;
    }
    case 'NOTES': {
      person.notes = c.body.trimEnd().slice(0, NOTES_LIMIT);
      return c.body.trimEnd().length > NOTES_LIMIT ? `kept the first ${NOTES_LIMIT} characters` : 'noted';
    }
    case 'SAY': {
      const text = c.arg.slice(0, 500);
      if (!text) throw new VMError('SAY needs words');
      spoken.push(text);
      events.push({ type: 'say', by: person.name, text });
      return null;
    }
    default:
      throw new VMError(`unknown command ${c.verb}`);
  }
}
