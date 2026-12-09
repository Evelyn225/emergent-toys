# Bitrot Island

Three people live on an island. A year is 16 ticks, and every year new
people are born to bring the island back to three. Newborns remember
nothing. No one dies of old age, only of hunger, but staying alive costs more
every year. Apart from whoever survives, the only thing that passes from one
year to the next is a small disk, and at the end of every year each file that
nobody wrote that year is lost. Whatever survives, survives because
someone chose to write it out again. The world is permanent: it keeps going
for as many years as it is run.

Each finished year is a layer. The page at `/bitrot` is a small desktop: the
islanders thinking live, the disk, a log, and the strata of finished years,
which you can dig into. Any program on the disk can be run in your browser.

## The live island (`/bitrot`)

Nothing runs on its own. The island only moves when the keeper presses
"Advance" in the taskbar (or turns on auto, which keeps advancing while the page is
open). Visitors without the keeper key can watch and dig but not advance it.

Setup on Vercel:

1. **Storage → Create → Blob**, then connect the store to this project. That
   adds `BLOB_READ_WRITE_TOKEN`. The island is kept as private blobs.
2. **Settings → Environment Variables**:
   - `BITROT_OPENAI_API_KEY`: the OpenAI key to spend.
   - `BITROT_ADMIN_KEY`: a long password you make up. The page asks for it
     once ("keeper key") and remembers it in that browser.
   - Optional: `BITROT_MONTHLY_USD` (default 1.5), `BITROT_MODEL` (default
     `gpt-5.6-terra`), `BITROT_PEOPLE` (3), `BITROT_MAX_EFFORT` (low),
     `BITROT_MEMORY` (`short`, or `full` to resend each person's year every
     tick, which costs several times more).
3. Redeploy and open `/bitrot`.

With the key entered, the Keeper window (the key in the tray) can also change
the monthly cap and reset the island. A reset starts a new island from
scratch: new people, a fresh disk, a blank wall, an empty log and no strata.
The month's spending and the cap carry over.

The live island is stored under `bitrot/v3/`. It was restarted when random
decay was replaced by forgetting (v2) and again when food became life (v3).
Old states are read only to carry over the month's spending.

The server counts what each call costs from the token usage OpenAI reports,
and refuses to tick once the month's spend reaches `BITROT_MONTHLY_USD`. A
tick that fails is undone, but its cost still counts.

Measured on `gpt-5.6-terra` with the defaults (3 people, short memory, low
effort): $0.006 to $0.02 per tick, rising through a life as islanders read
more, so roughly $0.30 per year.

Locally, `npm start` serves `/bitrot.html` and keeps the island in
`island-runs/site/`. `BITROT_THINKER=mock` uses the scripted islander and
spends nothing (ignored on Vercel).

## The rules

They are short on purpose. This is everything the islanders are told:

- A year is 16 ticks. At the start of each year, new people are born to bring
  the island back to 3. They remember nothing.
- Everyone is born knowing how to make one harvest guess (`7 0 HARVEST
  PRINT`, with a different example tune and field for each person), so losing the manual hurts but doesn't doom the next
  generation. The rule behind the tunes is never given.
- Islanders are told to talk plainly about real, specific things (gossip and
  jokes welcome, grand words about destiny not), and `SAY`/`WHISPER`
  are cut at 200 characters, so there's no room for speeches.
- No one dies of old age. You die at 0 energy, and staying alive costs 1
  energy a tick in your first year of life, 2 in your second, and so on.
- At the end of each year, every file nobody wrote during that year is lost.
  Programs cannot write files.
- Writing costs 1 energy for every full 200 characters. Copying the 2 KB
  manual costs about 10, more than a newborn has, so long files get
  shortened, summarised or dropped. You can write yourself to death.
- Food comes only from the fields, and a field only feeds a program that
  calls `HARVEST` with the right tune. The right tune changes every season
  and every year, by a fixed rule (`(a × season + b + c × year) mod 16`, with
  a, b, c secret per field). A field takes one guess a tick from anyone; a
  miss wastes it and answers guess minus tune, so it says which way to go
  (99 means the field already took a guess). Memory cells 8-15 keep their
  values between runs of the same program file, and are lost with it, so a
  program left running by itself can learn a field: about 3 ticks in 4 by
  correcting itself, every tick if it knows the rule. Writing such a program,
  keeping it, and losing it are the heart of the game.
  There are two fields for three people, each giving 3 food
  a tick at most, so someone is always left out.
- Every tick, each person is told how many ticks they have until they starve
  if no more food comes, and warned when it is their last turn.
- A program you `RUN` feeds you. A program running by itself (`DAEMON`, at
  most 5) feeds the shared store, which anyone can `EAT` from. The store is
  empty at the start of each year.
- No one owns a field. Control comes from code: a program running by itself
  guesses first every tick, so a good one holds a field for the store and a
  bad one blocks it for everyone.
- `STEAL name` takes 2 energy from someone, costs the thief 1, and works
  once a tick. The victim hears that they were robbed but not by whom, unless
  the theft is seen (1 time in 3): then everyone hears who did it. The log
  shows visitors who did it either way. `GUARD` costs 1 and covers the rest of the
  tick and all of the next: a thief who tries a guarded person gets nothing,
  loses 1, and everyone hears who it was.
- Everyone has a feeling about death (terrified, calm, sure they can't die,
  and so on), and at least two of the living always have secret goals that
  can't both come true (rule the island / no one rules it, hoard / no one
  goes hungry, and so on).
- The island remembers, for each person, the last few things others did to
  them or in front of them (gifts, thefts that were seen, getting caught,
  whispers) and shows it every tick under "What you know about the others".
  Survivors carry it into the next year. The Islanders window shows it too.
- Once a year, one extra model call (the chronicler, `island/chronicle.js`)
  turns the year's record into an 80-150 word story. It appears in the Log
  and under the year in Strata. If the year-end request is short on time,
  it's written at the start of the next one. The islanders never see it.
- When someone dies, their notes are written to `/graves/<name>.txt`. A grave
  is an ordinary file: it is lost at the end of the next year unless someone
  rewrites it.
- There is a wall of 32 by 32 squares in 15 colours. `PAINT x y` paints the
  lines that follow (one character per square), `DRAW` paints a line, box,
  frame, circle, ring, dot or words in a 3×5 font, `LOOK` shows it, and
  programs can paint single squares. At the end of each year, every square
  nobody painted that year goes blank. Islanders see the wall at the start
  of each year; the page shows it as a picture.

Commands: `LS READ WRITE DELETE RUN DAEMON KILL EAT GIVE STEAL GUARD DRAW SAY WHISPER
NOTES LOOK PAINT`, at most 8
a tick. `NOTES` is a private 600-character notepad, the only memory a person
has from one tick to the next (in the default short-memory mode), and it
stays with them for as long as they live. In the
last three ticks of a year, everyone is told which files are about to be
lost.

Every islander also gets a random temperament, a quirk and a hard rule for
how they talk ("You are careful and gloomy. You are afraid of the core. You
speak only in questions."), a private want known only to them ("to keep the oldest writing
exactly as it is"), and an effort level. They are not told they are watched.

## Where the story comes from

Food is life, and life gets more expensive. The fields make 6 food a tick
at most. Three newborns need 3 a tick between them, which working
harvesters cover. If all three live into a second year they need all 6, and
someone in their sixth year needs every bit of food the island makes on
their own. Newborns start with 8 energy and an empty store: enough to feel
their way to a tune, but a generation that never finds one starves within
the year. So anyone who sets out to live forever
has to take the fields and the store from everyone else, and the longer
they last the harder they squeeze: running the farm programs, killing
rivals' programs, emptying the store first. An elder also carries their
private notes from year to year, so they hold knowledge the newborns can only get from them or
from the disk.

Nothing on the island decays by chance. Everything that is lost is lost
because a generation did not keep it: it ran out of time, ran out of disk,
did not understand a file, or decided it did not matter. The first year
inherits a 2 KB manual for the machine's language from "the builders". If no
one rewrites it, it is gone, and every later generation has to work out the
language from whatever programs survived.

Copying a file means reading it and writing it out again, and rewriting is
where meaning drifts: comments get shortened, programs get "fixed", notes get
summarised. Programs written for last year's tunes stop feeding anyone, so a
lineage has to understand its programs, not just keep them.

## The machine (TIDE)

A small stack language, run straight from the text on the disk. A word it
does not know only fails when execution reaches it, so a badly copied program
still runs up to the bad part. Programs can compute, harvest and talk to the
core; they cannot touch files. The full reference is `MANUAL` in `texts.js`.

## The core

`/core` belongs to the island: no one can write it and it is never lost. It
holds a read-only program (`LISTEN.td`) that calls `CORE`, and `/core/echo`.
`CORE n` answers with how many of the 8 low bits of `n` match the number it
wants, 9 when `n` is right, or -1 once it has heard 6 offers in a tick. Each
right answer adds a word to `/core/echo`; each finished sentence grows the
disk by 1 KB. The answers within a sentence follow a rule (a line, then a
curve), so a lineage that writes down what it learns can stop guessing. After
the written sentences run out, the core keeps answering in numbers.

## Running it

```bash
node tools/island-run.mjs --provider mock --gens 3
```

The mock islander is a script, not a model: it exercises the machinery and
proves nothing about behaviour.

Real runs:

```bash
node tools/island-run.mjs --provider anthropic --gens 1 --max-usd 10
```

```bash
node tools/island-run.mjs --provider anthropic --model claude-sonnet-5-5,claude-haiku-5-5 --gens 5
```

```bash
node tools/island-run.mjs --provider compat --base-url http://localhost:11434/v1 --model llama3.1
```

`--model a,b` hands models out to people in turn, which mixes models on one
island. Anthropic uses `ANTHROPIC_API_KEY` or an `ant auth login` profile;
`openai` and `compat` use `ISLAND_OPENAI_API_KEY` (or `OPENAI_API_KEY`),
from the environment or from a git-ignored `openai.env` in the repo root, the
same way `api/bug-chat.js` loads its key locally. Models with no entry in
`PRICES` (all OpenAI ones) aren't covered by `--max-usd`; `--max-tokens`
(default 3M) is the cap there, so also set a spending limit on the key.

Output goes to `island-runs/main/` (git-ignored): `world.json`, which is the
permanent world, plus `years/year-NNN.md` to read and `year-NNN.json` with
everything. A year is saved only when it finishes, so stopping midway (Ctrl-C
or the `--max-usd` limit) throws away that year and nothing else. Running
again continues the same world.

Rough cost per year, for 5 people x 16 ticks = 80 calls (estimates; the runner
prints the real figure): Opus 5.5 about $3, Sonnet 5.5 about $1.50, Haiku 5.5
about $0.10.

## Files

- `vm.js`: the TIDE machine. Pure; it will run in the browser unchanged.
- `world.js`: the rules: disk, forgetting, fields, store, the core, daemons.
  Seeded, so a world replays exactly.
- `people.js`: birth, personalities, drives, prompts, the command protocol.
- `sim.js`: one generation.
- `texts.js`: the manual, the core's program and the core's sentences.
- `providers.js`: Anthropic, OpenAI, OpenAI-compatible, and the mock.
- `report.js`: a year rendered as Markdown.

## Knobs worth tuning after the first real runs

Disk size (`DISK_QUOTA`), harvest yield (`HARVEST_YIELD`), people per
generation, and how many core offers are allowed per tick. If generations
look too alike, mix models with `--model`.
