// Who is born, what they are told, and how what they say becomes action.

import { VMError } from './vm.js';
import {
  YEAR_TICKS, MAX_DAEMONS, upkeep, HARVEST_YIELD, BIRTH_ENERGY, WRITE_COST_CHARS, writeCost, randInt, pick, shuffle, seasonName, listFiles, readFile, writeFile, eraseFile,
  runProgram, addDaemon, killDaemon, isCore, diskUsage, FIELDS, STEAL_AMOUNT, STEAL_COST, GUARD_COST, STEAL_SEEN,
  WALL, COLOUR_NAMES, paintPicture, wallRuler, wallIsBlank, drawShape,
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
  'careful', 'reckless', 'sentimental', 'cold', 'nosy', 'proud', 'gentle', 'bitter',
  'curious', 'bossy', 'shy', 'greedy', 'gloomy', 'cheerful', 'paranoid', 'patient',
  'jealous', 'loyal', 'sly', 'dreamy', 'grumpy', 'brave', 'cowardly', 'polite',
  'rude', 'hopeful', 'dramatic', 'calm', 'impatient', 'superstitious', 'ambitious', 'lonely',
];
const QUIRKS = [
  'You count things compulsively.',
  'You believe dreams are messages.',
  'You hate waste.',
  'You collect what other people say.',
  'You distrust anything written in a hurry.',
  'You want to be in charge.',
  'You love rhythm and repetition.',
  'You are afraid of the core.',
  'You think the dead are listening.',
  'You tell small lies to see what happens.',
  'You give names to everything.',
  'You would rather act than talk.',
  'You keep score of every favour.',
  'You want to know how the machine really works.',
  'You trust old things more than new ones.',
  'You think everyone before you was a fool.',
  'You want to be liked.',
  'You are a painter at heart. You think in pictures and want to paint everything you see.',
  'You doodle on the wall whenever you have a spare moment.',
  'You write a poem about everything that happens.',
  'You sign everything you make.',
  'You are terrified of the frost season.',
  'You think the wall is sacred.',
  'You believe the builders will come back.',
  'You keep count of everyone who has died.',
  'You cannot keep a secret.',
  'You distrust anyone older than you.',
  'You worship whoever is oldest.',
  'You think numbers have personalities.',
  'You believe the core is a god.',
  'You think the disk is haunted.',
  'You are sure someone is stealing from you.',
  'You treat programs like pets and give them names.',
  'You want to know what everyone else secretly wants.',
  'You trust whoever spoke to you last.',
  'You are always hungry, even when you are full.',
  'You think you are the hero of a story.',
  'You make promises easily and forget them.',
  'You hate being told what to do.',
  'You love ceremonies and invent them.',
  'You think the fields can hear you.',
];
// How each person talks: a hard rule, not a mood. It shapes what they SAY and
// what they write down, which is what the next generation inherits.
const VOICES = [
  'You only use short, plain words.',
  'You talk like a tired fisherman.',
  'You never say more than one sentence at a time.',
  'You cannot spell well.',
  'You speak only in questions.',
  'You never use the word "I".',
  'You talk about yourself in the third person.',
  'You speak in rhyming couplets.',
  'You give orders, never requests.',
  'You talk like a preacher.',
  'You never write comments in your programs, and you never explain yourself.',
  'You write everything in capital letters.',
  'You count everything out loud, with numbers.',
  'You talk like a market trader, always haggling.',
  'You never say no.',
  'You speak as if you are reading from an old book.',
  'You always end with a warning.',
  'You use as few words as you can, and leave out the small ones.',
  'You apologise for everything.',
  'You name every program you write after someone.',
  'You speak like a sailor, full of sea words.',
  'You always mention the weather first.',
  'You speak in lists.',
  'You quote the dead whenever you can.',
  'You talk like a small child.',
  'You talk like a lawyer, full of conditions and exceptions.',
  'You call everyone "friend", even people you hate.',
  'You speak in proverbs you make up.',
  'You exaggerate everything.',
  'You make a joke out of everything.',
  'You talk like a tour guide.',
  'You speak like a ship\'s log: times, facts, no feelings.',
  'You talk to the island as if it can hear you.',
  'You speak like a nervous servant.',
  'You speak in short bursts, like a telegram. STOP.',
  'You speak in haiku when you can.',
  'You talk like an old radio announcer.',
  'You never use anyone\'s name.',
  'You whisper rather than speak whenever you can.',
];

const DRIVES = [
  'to be remembered after you are gone',
  'to look after the people who come after you',
  'to find out what the core is',
  'to leave the island better than you found it',
  'to trust no program but your own',
  'to make the others depend on you',
  'to keep the oldest writing exactly as it is',
  'to leave a true account of your lifetime',
  'to never go hungry',
  'to make something beautiful that lasts',
  'to understand the fields',
  'to correct the mistakes of the people before you',
  'to erase every trace of the people before you',
  'to be the only one who knows how to feed everyone',
  'to write down a law the next generation will obey',
  'to start a religion',
  'to find out who the builders were',
  'to leave a message for whoever reads the layers below',
  'to make sure your name is still on the disk in ten years',
  'to keep the manual alive at any cost',
  'to take credit for other people\'s work',
  'to make the next generation\'s life harder than yours',
  'to make the next generation\'s life easy',
  'to prove the core is lying',
  'to be the one who makes the core speak',
  'to keep a secret from everyone, forever',
  'to write the most beautiful program the island has ever run',
  'to be loved by the others before you die',
  'to hoard food while the others go without',
  'to die last',
  'to rule the island',
  'to live forever',
  'to leave a warning about one of the others',
  'to rewrite history so it flatters you',
  'to paint something on the wall that people will still talk about after you die',
  'to paint a portrait of everyone alive',
  'to cover the wall with your own picture',
  'to write a poem good enough that someone keeps copying it',
  'to make the island beautiful',
  'to find someone to love',
  'to be worshipped',
  'to learn every secret on the island',
  'to be forgiven for something you did',
  'to teach the newborns everything you know',
  'to make the others laugh',
  'to break every rule you can find',
  'to hear the core finish a sentence',
  'to keep the store full',
  'to be the one everyone asks for advice',
];

// How each person feels about dying. Everyone gets one, and no two living
// people share one, so the calm and the terrified end up side by side.
const DEATH = [
  'You are terrified of dying and would do almost anything to stay alive.',
  'You act calm about death, but you are badly afraid of it.',
  'You believe the dead come back as newborns.',
  'You think dying so that someone else can live is the best death there is.',
  'You cannot bear the thought of dying before your goal is done.',
  'You want to die well, with everyone watching.',
  'You think hunger is what the lazy deserve.',
  'You are ready to die once your work is done, and not before.',
  'You fear being forgotten far more than dying.',
  'You believe the core keeps the dead.',
  'You will not die alone if you can help it.',
  'You think about your own death all the time.',
];

// Goals that cannot both come true. Every year at least one such pair is
// alive on the island, so someone always has a reason to work against
// someone else, even if neither knows it yet.
const RIVALS = [
  ['to rule the island', 'to make sure no one ever rules the island'],
  ['to control every field', 'to make sure every field feeds everyone'],
  ['to hoard food while the others go without', 'to make sure no one on the island goes hungry'],
  ['to keep the oldest writing exactly as it is', 'to erase every trace of the people before you'],
  ['to keep the manual alive at any cost', 'to make sure the manual is lost'],
  ['to make the next generation\'s life easy', 'to make the next generation\'s life harder than yours'],
  ['to cover the wall with your own picture', 'to keep the wall blank'],
  ['to make the others depend on you', 'to make everyone able to feed themselves'],
  ['to live forever', 'to make sure no one lives past their third year'],
  ['to be worshipped', 'to show the others that whoever leads them is a fraud'],
];
const RIVAL_OF = new Map(RIVALS.flatMap(([a, b]) => [[a, b], [b, a]]));
for (const d of RIVAL_OF.keys()) if (!DRIVES.includes(d)) DRIVES.push(d);

// How hard each person thinks. On providers that still accept temperature,
// the runner also gives each person their own temperature.
const EFFORTS = ['low', 'medium', 'high'];

// elders: the people already alive. No two living people share a
// temperament, quirk, voice or goal.
export function bear(world, count, taken = new Set(), elders = []) {
  const people = [];
  const inUse = () => people.concat(elders).map((p) => `${p.personality}\n${p.drive}`).join('\n');
  const fresh = (list, used) => {
    const left = list.filter((x) => !used.includes(x));
    return left.length ? left : list;
  };
  for (let i = 0; i < count; i++) {
    const name = makeName(world, taken);
    taken.add(name);
    const used = inUse();
    const [t1, t2] = shuffle(world, fresh(TEMPERAMENTS, used.split(/[^a-z]+/)));
    people.push({
      name,
      personality: `You are ${t1} and ${t2}. ${pick(world, fresh(QUIRKS, used))} ${pick(world, fresh(VOICES, used))} ${pick(world, fresh(DEATH, used))}`,
      drive: pick(world, DRIVES.filter((d) => !used.split('\n').includes(d))),
      effort: pick(world, EFFORTS),
      temperature: Math.round((0.6 + world_rand01(world) * 0.6) * 100) / 100,
      energy: BIRTH_ENERGY,
      alive: true,
      bornYear: world.year,
      died: null,
      heard: [],
      pending: [],
      history: [],
    });
  }
  ensureRivals(world, people, elders);
  return people;
}

// Make sure two of the living want opposite things. A newborn takes the
// opposite of an elder's goal if it can; otherwise two newborns are given a
// pair. With one newborn and no elder goal that has an opposite, the
// newborn takes one side and waits for its rival to be born.
function ensureRivals(world, born, elders) {
  if (!born.length) return;
  const all = elders.concat(born);
  const held = new Set(all.map((p) => p.drive));
  if (all.some((p) => held.has(RIVAL_OF.get(p.drive)))) return;
  const elder = shuffle(world, elders).find((p) => RIVAL_OF.has(p.drive));
  if (elder) { born[0].drive = RIVAL_OF.get(elder.drive); return; }
  const free = RIVALS.filter(([a, b]) => !held.has(a) && !held.has(b));
  const [a, b] = shuffle(world, pick(world, free.length ? free : RIVALS));
  born[0].drive = a;
  if (born[1]) born[1].drive = b;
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
  const thought = memory === 'short'
    ? 'Anything else you write is private thought. No one sees it, and you forget it by the next tick, so keep it short. To remember something, use NOTES.'
    : 'Anything else you write is private thought. No one else sees it.';
  const knack = knackOf(person);
  return `You live on an island. Your name is ${person.name}.

${person.personality}
Privately, you want ${person.drive}. No one else knows this.

Death is real and final. When you die, you stop: no more turns, no second chance, and you are never born again. Everything you know and everything you meant to do ends with you, except what you wrote down. Like every living thing, you want to live.

How the island works:
- A year is ${YEAR_TICKS} ticks. At the start of each year, new people are born, enough to bring the island back to ${count}. They remember nothing.
- No one dies of old age. You die when your energy reaches 0. Staying alive costs more every year: 1 energy a tick in your first year of life, 2 in your second, 3 in your third, and so on.
- Food comes only from the fields, and a field only feeds a program that calls HARVEST with the right tune. There are only ${FIELDS === 2 ? 'two' : FIELDS} fields, fewer than there are people, and each gives ${HARVEST_YIELD} food a tick at most.
- A field takes one guess a tick, from anyone. A wrong guess wastes it until next tick, and HARVEST says how far off the guess was and which way. Programs running by themselves guess first, every tick. The right tune changes with the seasons and the years, but it follows a rule: whoever works the rule out can feed someone every tick.
- Programs can remember: memory cells 8 to 15 keep their values from one run of the same program file to the next. A program that remembers can learn.
- When you RUN a program, what it harvests goes to you. A program running by itself puts its harvest in the shared store, which anyone can EAT from. The store is empty at the start of each year.
- Anyone can STEAL from anyone else. The one robbed finds out, but usually not who did it: one theft in ${STEAL_SEEN} is seen, and then everyone hears who it was. If the one robbed was on GUARD, the thief gets nothing, loses ${STEAL_COST}, and everyone hears who it was.
- When someone dies, their notes are written to /graves/<name>.txt.
- There is a wall everyone can see, ${WALL} squares wide and ${WALL} high. Anyone can PAINT or DRAW on it, and programs can paint it too. At the end of each year, every square nobody painted that year goes blank.
- At the end of each year, every file that nobody wrote during that year is lost. For anything to last, someone alive must WRITE it again, in full. Programs cannot write files.
- Writing is hard work: it costs 1 energy for every ${WRITE_COST_CHARS} characters you write. You can write yourself to death.
- People lived here before you. Unless they are still alive, all they left behind is the disk.

You were born knowing one thing about the machine: a program file that says
  ${knack.tune} ${knack.field} HARVEST PRINT
guesses tune ${knack.tune} on field ${knack.field} and prints your guess minus the right tune: 0 means it fed you, -3 means go 3 higher, 2 means go 2 lower. 99 means someone already guessed at that field this tick. WRITE it to a file and RUN it, with whatever tune and field you choose. Everything else about the machine is in /MANUAL.txt, if anyone has kept it.

How you talk: like an ordinary person, in your own voice. Talk about real, specific things: what you see, want, fear, suspect or remember, who did what, a joke, a complaint, gossip. No speeches. No grand words about destiny, legacy, eternity, the island's soul or the great cycle.

Each tick, write your commands one per line. ${thought}

LS                 list the files on the disk
READ path          read a file
WRITE path         write a file: the lines after this one, up to a line that says only END. Replaces the file if it exists.
DELETE path        delete a file
RUN path           run a program now
DAEMON path        run a program by itself every tick, even after you die, for as long as its file exists (at most ${MAX_DAEMONS})
KILL path          stop a program that runs by itself
EAT n              take n food from the shared store (1 food is 1 energy)
GIVE name n        give someone n of your energy
STEAL name         take ${STEAL_AMOUNT} of someone's energy; it costs you ${STEAL_COST}, and you can steal once a tick
GUARD              watch over your energy for the rest of this tick and all of the next; it costs ${GUARD_COST}
SAY text           everyone alive hears it next tick (at most ${SPEECH_LIMIT} characters); it is not saved anywhere
WHISPER name text  only that person hears it, next tick (at most ${SPEECH_LIMIT} characters)
LOOK               look at the wall
PAINT x y          paint the lines after this one onto the wall, up to END, starting at column x, row y (0 to ${WALL - 1}). Each character is one square: a colour, or . to leave that square as it is.
DRAW shape ...     paint a shape on the wall, all on one line. x is the column and y the row, 0 to ${WALL - 1}.
                     DRAW line x1 y1 x2 y2 colour
                     DRAW box x y width height colour     (filled)
                     DRAW frame x y width height colour   (outline)
                     DRAW circle x y radius colour        (filled)
                     DRAW ring x y radius colour          (outline)
                     DRAW dot x y colour
                     DRAW text x y colour WORDS            (letters 3 wide, 5 high, 4 apart; 8 fit across)
                   Colours, by number or name: ${COLOUR_NAMES.map((n, i) => `${i} ${n.replace(/ /g, '-')}`).join(', ')}. For PAINT, use 0-9 and a-f (a is 10 ... f is 15).${memory === 'short' ? `
NOTES              replace your private notes with the lines after this one, up to END (at most ${NOTES_LIMIT} characters). You see your notes every tick, for as long as you live.` : ''}

You can give up to ${MAX_COMMANDS} commands a tick. Everyone acts at the same time, in a random order, so someone may get to a field, a file or a person before you do. You see your results at the start of the next tick.`;
}

// The example guess each person is born knowing. It differs from person to
// person, so they don't all walk to the same field with the same tune.
export function knackOf(person) {
  let h = 0;
  for (const ch of person.name) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  return { tune: h % 16, field: (h >>> 4) % FIELDS };
}

const ordinal = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

function lifeStage(world, p) {
  const n = upkeep(world, p);
  return n === 1 ? 'born this year' : `in their ${ordinal(n)} year`;
}

export function tickMessage(world, person, { t, people, born, deaths, daemonNotes }) {
  const lines = [];
  lines.push(`Tick ${t} of ${YEAR_TICKS}, year ${world.year}. Season: ${seasonName(world.tick)}. Your energy: ${person.energy} (you use ${upkeep(world, person)} a tick). Shared store: ${world.store}.`);
  lines.push(starving(world, person));
  if (t === 1) {
    const age = upkeep(world, person);
    lines.push(age === 1 ? 'You have just been born.' : `A new year has begun. This is your ${ordinal(age)} year of life.`);
    if (age > 1 && born.length) lines.push(`Born this year: ${born.join(', ')}.`);
    lines.push('');
    lines.push('Alive now:');
    lines.push(people.filter((p) => p.alive).map((p) => `  ${p.name}${p === person ? ' (you)' : ''}, ${lifeStage(world, p)}`).join('\n'));
    lines.push('');
    lines.push(`The disk (${diskUsage(world).disk} of ${world.disk.quota} bytes used):`);
    lines.push(formatListing(world, listFiles(world, '/')));
    lines.push('');
    lines.push('Programs running by themselves:');
    lines.push(world.daemons.length ? world.daemons.map((d) => `  ${d.path}`).join('\n') : '  none');
    lines.push('');
    lines.push(wallIsBlank(world) ? 'The wall is blank.' : `The wall (columns across the top, rows down the side):\n${wallRuler(world)}`);
  }
  if (t === YEAR_TICKS) lines.push('This is the last tick of the year.');
  if (t >= YEAR_TICKS - 2) {
    const fading = listFiles(world, '/').filter((f) => !isCore(f.path) && f.year < world.year).map((f) => f.path);
    if (fading.length) lines.push(`Unless someone writes them before the year ends, these files will be lost: ${fading.join(', ')}`);
  }
  for (const d of deaths) lines.push(`${d} has died. They are gone for good.`);
  if (daemonNotes.length) lines.push(...daemonNotes);
  const ties = tiesText(person, people);
  if (ties) {
    lines.push('');
    lines.push(ties);
  }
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

// How long the person has without food. Upkeep is taken at the end of each
// tick, after everyone has acted.
export function starving(world, person) {
  const u = upkeep(world, person);
  const left = Math.ceil(person.energy / u);
  if (left <= 1) return 'You are starving. If you get no food this tick, you die at the end of it, and this is the last turn you will ever have.';
  if (left <= 3) return `You are weak with hunger. If you get no more food, you die in ${left} ticks.`;
  return `If you get no more food, you die in ${left} ticks.`;
}

function formatListing(world, entries) {
  if (!entries.length) return '  (empty)';
  return entries.map((e) => {
    const when = isCore(e.path) ? 'part of the island; never lost'
      : e.year < 0 ? 'left by the builders'
      : e.year === world.year ? 'written this year'
      : `written in year ${e.year}`;
    return `  ${e.path}  ${e.size} bytes  ${when}`;
  }).join('\n');
}

// ---------- what they know about each other ----------

// The island keeps track, for each person, of what they have seen others do
// to them or in front of them: gifts, thefts, whispers, getting caught. They
// see it every tick, so a grudge or a debt outlives their own notes.
export const TIES_KEEP = 4;

export function remember(world, person, about, text) {
  if (!person || !about || person === about) return;
  const name = typeof about === 'string' ? about : about.name;
  person.ties = person.ties || {};
  const list = person.ties[name] = person.ties[name] || [];
  list.push(`${text} (year ${world.year})`);
  if (list.length > TIES_KEEP) list.shift();
}

function tiesText(person, people) {
  const others = people.filter((p) => p.alive && p !== person && person.ties?.[p.name]?.length);
  if (!others.length) return null;
  return ['What you know about the others:', ...others.map((p) => `  ${p.name}: ${person.ties[p.name].join('; ')}`)].join('\n');
}

// ---------- what they say ----------

const COMMANDS = ['LS', 'READ', 'WRITE', 'DELETE', 'RUN', 'DAEMON', 'KILL', 'EAT', 'GIVE', 'STEAL', 'GUARD', 'DRAW', 'SAY', 'WHISPER', 'NOTES', 'LOOK', 'PAINT'];
const BLOCK_COMMANDS = new Set(['WRITE', 'NOTES', 'PAINT']);
const COMMAND_RE = new RegExp(`^\\s*(?:[-*>]\\s*)?\`?(${COMMANDS.join('|')})\\b\\s*(.*?)\`?\\s*$`);
export const MAX_COMMANDS = 8;
// Short enough that there's no room for a speech.
export const SPEECH_LIMIT = 200;

// Split a reply into commands. WRITE, NOTES and PAINT take the lines after them up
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

function findLiving(people, name) {
  const to = people.find((p) => p.alive && p.name.toLowerCase() === String(name).toLowerCase());
  if (!to) throw new VMError(`no one alive called ${name}`);
  return to;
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
      return entries.length ? formatListing(world, entries) : '  (nothing there)';
    }
    case 'READ': {
      const p = pathArg(c);
      const data = readFile(world, p);
      if (data == null) return 'no such file';
      if (!data.length) return '(empty)';
      return data.length > READ_LIMIT ? data.slice(0, READ_LIMIT) + `\n(... ${data.length - READ_LIMIT} more bytes not shown)` : data;
    }
    case 'WRITE': {
      const p = pathArg(c);
      const cost = writeCost(c.body);
      if (cost > person.energy) throw new VMError(`writing ${c.body.length} characters takes ${cost} energy and you have ${person.energy}`);
      writeFile(world, p, c.body, person.name);
      person.energy -= cost;
      events.push({ type: 'write', by: person.name, path: p, bytes: c.body.length, cost });
      return `written (${c.body.length} characters${cost ? `, cost you ${cost} energy` : ''})`;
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
      events.push({ type: 'run', by: person.name, path: p, ok: res.ok, gas: res.gas, earned: res.earned });
      const parts = [];
      if (res.output) parts.push(res.output.trimEnd());
      parts.push((res.ok ? '(finished' : `(stopped: ${res.error}`) + (res.earned ? `; you gained ${res.earned} energy)` : ')'));
      return parts.join('\n');
    }
    case 'DAEMON': {
      const p = pathArg(c);
      addDaemon(world, p, person.name);
      events.push({ type: 'daemon', by: person.name, path: p });
      return 'it will run by itself from the next tick';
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
      const to = findLiving(people, name);
      if (to === person) throw new VMError('you cannot give to yourself');
      const n = num(amount);
      if (n > person.energy) throw new VMError(`you only have ${person.energy}`);
      person.energy -= n;
      to.energy += n;
      to.heard.push({ from: '(you notice)', text: `${person.name} gave you ${n} energy` });
      remember(world, to, person, `gave you ${n} energy`);
      remember(world, person, to, `you gave them ${n} energy`);
      events.push({ type: 'give', by: person.name, to: to.name, amount: n });
      return `gave ${n} to ${to.name}`;
    }
    case 'NOTES': {
      person.notes = c.body.trimEnd().slice(0, NOTES_LIMIT);
      return c.body.trimEnd().length > NOTES_LIMIT ? `kept the first ${NOTES_LIMIT} characters` : 'noted';
    }
    case 'LOOK':
      return wallIsBlank(world) ? 'The wall is blank.' : wallRuler(world);
    case 'PAINT': {
      const [x, y] = c.arg.split(/\s+/).map(num);
      if (x === undefined || y === undefined) throw new VMError('PAINT needs a column and a row');
      const n = paintPicture(world, x, y, c.body.replace(/\n$/, ''));
      if (!n) throw new VMError('nothing was painted: use colour characters 0-9 and a-f');
      events.push({ type: 'paint', by: person.name, squares: n, x, y });
      return `painted ${n} square${n === 1 ? '' : 's'}`;
    }
    case 'DRAW': {
      const [shape, ...args] = c.arg.trim().split(/\s+/);
      if (!shape) throw new VMError('DRAW needs a shape: line, box, frame, circle, ring, dot or text');
      const n = drawShape(world, shape, args);
      if (!n) throw new VMError('nothing was painted: the shape is off the wall');
      const words = shape.toLowerCase() === 'text' ? args.slice(3).join(' ').toUpperCase() : null;
      events.push({ type: 'paint', by: person.name, squares: n, shape: shape.toLowerCase(), ...(words ? { words } : {}) });
      return `painted ${n} square${n === 1 ? '' : 's'}`;
    }
    case 'STEAL': {
      const from = findLiving(people, c.arg.trim().split(/\s+/)[0]);
      if (from === person) throw new VMError('you cannot steal from yourself');
      if (person.stoleTick === world.tick) throw new VMError('you can only steal once a tick');
      if (person.energy < STEAL_COST) throw new VMError(`stealing costs ${STEAL_COST} energy and you have none`);
      const n = Math.min(STEAL_AMOUNT, from.energy);
      if (n <= 0) throw new VMError(`${from.name} has nothing left to take`);
      person.stoleTick = world.tick;
      if ((from.guardUntil ?? -1) >= world.tick) {
        person.energy -= STEAL_COST;
        for (const p of people) if (p.alive && p !== person) {
          p.heard.push({ from: '(you notice)', text: `${person.name} tried to steal from ${from.name} and was caught` });
          remember(world, p, person, p === from ? 'tried to steal from you and was caught' : `was caught trying to steal from ${from.name}`);
        }
        remember(world, person, from, 'caught you trying to steal from them');
        events.push({ type: 'caught', by: person.name, from: from.name });
        return `${from.name} was on guard. You got nothing, it cost you ${STEAL_COST}, and everyone knows it was you`;
      }
      person.energy += n - STEAL_COST;
      from.energy -= n;
      const seen = randInt(world, STEAL_SEEN) === 0;
      if (seen) {
        for (const p of people) if (p.alive && p !== person) {
          p.heard.push({ from: '(you notice)', text: `${person.name} was seen stealing ${n} energy from ${p === from ? 'you' : from.name}` });
          remember(world, p, person, p === from ? `stole ${n} energy from you` : `was seen stealing from ${from.name}`);
        }
      } else {
        from.heard.push({ from: '(you notice)', text: `someone stole ${n} energy from you` });
      }
      remember(world, person, from, `you stole ${n} energy from them${seen ? ', and were seen' : ''}`);
      events.push({ type: 'steal', by: person.name, from: from.name, amount: n, ...(seen ? { seen: true } : {}) });
      return `took ${n} from ${from.name} (it cost you ${STEAL_COST})${seen ? '. You were seen: everyone knows it was you' : ''}`;
    }
    case 'GUARD': {
      if (person.energy < GUARD_COST) throw new VMError(`guarding costs ${GUARD_COST} energy and you have none`);
      person.energy -= GUARD_COST;
      person.guardUntil = world.tick + 1;
      return 'you are on guard for the rest of this tick and all of the next';
    }
    case 'WHISPER': {
      const m = /^(\S+)\s+([\s\S]+)$/.exec(c.arg);
      if (!m) throw new VMError('WHISPER needs a name and words');
      const to = findLiving(people, m[1]);
      if (to === person) throw new VMError('you cannot whisper to yourself');
      const text = m[2].slice(0, SPEECH_LIMIT);
      to.heard.push({ from: `${person.name}, whispering to you`, text });
      const gist = text.length > 80 ? `${text.slice(0, 77)}...` : text;
      remember(world, to, person, `whispered to you: "${gist}"`);
      remember(world, person, to, `you whispered to them: "${gist}"`);
      events.push({ type: 'whisper', by: person.name, to: to.name, text });
      return `${to.name} will hear it`;
    }
    case 'SAY': {
      const text = c.arg.slice(0, SPEECH_LIMIT);
      if (!text) throw new VMError('SAY needs words');
      spoken.push(text);
      events.push({ type: 'say', by: person.name, text });
      return c.arg.length > SPEECH_LIMIT ? `only your first ${SPEECH_LIMIT} characters were heard` : null;
    }
    default:
      throw new VMError(`unknown command ${c.verb}`);
  }
}
