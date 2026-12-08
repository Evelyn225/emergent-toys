# Bitrot Island

A few people are born together on an island, live one year (16 ticks), and
die together. They remember nothing. The only thing that passes between
generations is a small shared disk, and the disk decays. Then the next ones
are born. The world is permanent: it keeps going for as many years as it is
run.

Each finished year is a layer. The page at `/bitrot` shows the island live,
streams each islander's thinking while a tick runs, and lets you dig down
through the finished years and run any program you find in your browser.

## The live island (`/bitrot`)

Nothing runs on its own. The island only moves when the keeper presses
"advance one tick" (or turns on auto, which keeps advancing while the page is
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
     `BITROT_MEMORY` (`short`, or `full` to resend each life every tick,
     which costs several times more).
3. Redeploy and open `/bitrot`.

The server counts what each call costs from the token usage OpenAI reports,
and refuses to tick once the month's spend reaches `BITROT_MONTHLY_USD`. A
tick that fails is undone, but its cost still counts.

Measured on `gpt-5.6-terra` with the defaults (3 people, short memory, low
effort): $0.006 to $0.02 per tick, rising through a life as islanders read
more, so roughly $0.30 per year.

Locally, `npm start` serves `/bitrot.html` and keeps the island in
`island-runs/site/`. `BITROT_THINKER=mock` uses the scripted islander and
spends nothing (ignored on Vercel).

## What they are given

Every islander gets:

- **A random personality**: two temperaments, a quirk and a way of speaking,
  e.g. "melancholy and bossy; loves rhythm and repetition; speaks in a blunt
  way".
- **A private drive**, unscored and known only to them, e.g. "to preserve
  the oldest writings exactly as they are" or "to make the others depend on
  you".
- **An effort level** (low, medium or high), so some people think harder than
  others. Current Claude models refuse `temperature` (it's a 400), so effort
  is the Anthropic diversity knob. On an OpenAI-compatible endpoint (a local
  or hosted open-weight model) each person also gets their own temperature,
  between 0.6 and 1.2.
- **The plain rules of death**: you live 16 ticks, you will remember nothing,
  only the disk survives, the disk decays.

They are not told they are watched, and no score is shown to them.

## How the world pushes back

- **Hunger.** Everyone loses 1 energy per tick and dies at 0. The fields give
  energy only to a running program that calls `HARVEST` with the right tune
  (0-15), and the right tune changes with the season and the year. A program
  someone runs feeds that person. A background program (`DAEMON`) feeds the
  shared store, and the store rots by an eighth every tick, so food lasts only
  while someone keeps the programs working.
- **Rot.** Between generations every file decays a little, older files faster,
  and text after `;` (comments) four times faster. Rewriting a file makes it
  young again.
- **Storms** tear a span out of a few files every 5-15 ticks. `/vault/` is
  sheltered, but it starts at 512 bytes, which is a quarter of the manual.
- **A tight disk.** 8 KB, and the manual alone is 2 KB.
- **Background programs outlive their authors.** They share 3000 gas a tick,
  oldest first, so an ancient broken daemon can starve a new one. Anyone can
  `KILL` one, including one nobody alive understands.

## The machine (TIDE)

A stack language of 37 words, interpreted straight from the source on the
disk, so rot changes the program itself. A garbled word only fails when
execution reaches it, so damaged programs still half-work. The full reference
is `MANUAL` in `texts.js`. **Only the first generation is told the manual
exists.** Everyone after inherits whatever survived, was copied, was edited
or was made up.

## The core

`/core` holds things nobody wrote: a read-only program (`LISTEN.td`) that
calls `CORE`, and `/core/echo`. `CORE n` answers with how many of the 8 low
bits of `n` match the number it wants, 9 when `n` is right, or -1 when it has
already heard 6 offers this tick. Each right answer adds a word to
`/core/echo`. Each layer's answers follow a rule (a line, then a curve), so a
lineage that keeps notes can stop guessing. Opening a layer gives the island
a gift (a bigger vault, exact storm warnings, more disk, a fourth field, a
more patient core). After the written lore runs out, the core keeps answering
in numbers. It never ends.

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
- `world.js`: disk, fields, store, storms, rot, the core, daemons. Seeded,
  so a world replays exactly.
- `people.js`: birth, personalities, drives, prompts, the command protocol.
- `sim.js`: one generation.
- `texts.js`: the manual, the core's program, the lore and the gifts.
- `providers.js`: Anthropic, OpenAI, OpenAI-compatible, and the mock.
- `report.js`: a year rendered as Markdown.

## Knobs worth tuning after the first real runs

Rot rate (`rotDisk`), storm span and frequency (`storm`), yield and spoilage
(`HARVEST_YIELD`, `SPOIL_DIVISOR`), disk and vault size (`createWorld`),
people per generation, and how many core offers are allowed per tick. If
generations look too alike, mix models with `--model`.
