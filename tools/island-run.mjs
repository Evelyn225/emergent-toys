#!/usr/bin/env node
// Run Bitrot Island offline, one generation (one year) at a time.
//
//   node tools/island-run.mjs --provider mock --gens 3
//   node tools/island-run.mjs --provider anthropic --model claude-opus-5-5 --gens 1 --max-usd 10
//   node tools/island-run.mjs --provider compat --base-url http://localhost:11434/v1 --model llama3.1
//
// The world is permanent: each run continues from <out>/world.json. A
// generation is saved only when it finishes, so stopping midway (Ctrl-C, the
// spend limit) loses that year and nothing else. Every finished year leaves
// <out>/years/year-NNN.json (everything) and year-NNN.md (for reading).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createWorld } from '../island/world.js';
import { runGeneration } from '../island/sim.js';
import { anthropicThinker, openaiThinker, mockThinker, costOf, PRICES } from '../island/providers.js';
import { renderYear } from '../island/report.js';

function parseArgs(argv) {
  const args = {
    out: 'island-runs/main', gens: 1, provider: 'mock', model: '', baseUrl: '',
    people: 5, seed: null, maxUsd: 10, maxTokens: 3_000_000,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      return v;
    };
    if (a === '--out') args.out = next();
    else if (a === '--gens') args.gens = Number(next());
    else if (a === '--provider') args.provider = next();
    else if (a === '--model') args.model = next();
    else if (a === '--base-url') args.baseUrl = next();
    else if (a === '--people') args.people = Number(next());
    else if (a === '--seed') args.seed = Number(next());
    else if (a === '--max-usd') args.maxUsd = Number(next());
    else if (a === '--max-tokens') args.maxTokens = Number(next());
    else if (a === '--help' || a === '-h') { args.help = true; }
    else throw new Error(`unknown option ${a}`);
  }
  return args;
}

const HELP = `usage: node tools/island-run.mjs [options]
  --provider mock|anthropic|openai|compat   who does the thinking (default mock)
  --model a[,b,...]                          model per person, assigned in turn
  --base-url URL                             endpoint for --provider compat
  --gens N                                   generations to run (default 1)
  --people N                                 people per generation (default 5)
  --out DIR                                  world directory (default island-runs/main)
  --seed N                                   seed for a new world (ignored when resuming)
  --max-usd X                                stop when this run's spend passes X (default 10)
  --max-tokens N                             stop when this run's tokens pass N (default 3000000);
                                             the only guard for models with no known price

OpenAI keys: ISLAND_OPENAI_API_KEY or OPENAI_API_KEY, from the environment
or from openai.env in the repo root (git-ignored, like the other sites).`;

// Local runs read openai.env the way api/bug-chat.js does, without
// overriding anything already set.
function loadEnvFile() {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'openai.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = /^([^=#]+)=(.*)$/.exec(line);
    if (m && !process.env[m[1].trim()]) process.env[m[1].trim()] = m[2].trim();
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) { console.log(HELP); return; }
  loadEnvFile();

  const models = args.model ? args.model.split(',').map((s) => s.trim()).filter(Boolean) : [];
  let think;
  if (args.provider === 'mock') think = mockThinker();
  else if (args.provider === 'anthropic') {
    if (!models.length) models.push('claude-opus-5-5');
    think = await anthropicThinker({ models });
  } else if (args.provider === 'openai') {
    if (!models.length) throw new Error('--provider openai needs --model');
    think = await openaiThinker({ models });
  } else if (args.provider === 'compat') {
    if (!models.length || !args.baseUrl) throw new Error('--provider compat needs --model and --base-url');
    think = await openaiThinker({ models, baseURL: args.baseUrl });
  } else throw new Error(`unknown provider ${args.provider}`);

  const unpriced = models.filter((m) => !PRICES[m]);
  if (args.provider !== 'mock' && unpriced.length) {
    console.warn(`warning: no price known for ${unpriced.join(', ')}; --max-usd cannot guard spend on it`);
  }

  const out = path.resolve(args.out);
  const yearsDir = path.join(out, 'years');
  fs.mkdirSync(yearsDir, { recursive: true });
  const worldFile = path.join(out, 'world.json');
  let world;
  if (fs.existsSync(worldFile)) {
    world = JSON.parse(fs.readFileSync(worldFile, 'utf8'));
    console.log(`continuing the world in ${out} at year ${world.year}`);
  } else {
    const seed = args.seed ?? Math.floor(Math.random() * 2 ** 32);
    world = createWorld({ seed });
    console.log(`new world in ${out}, seed ${seed}`);
  }

  let spent = 0;
  let tokens = 0;
  class SpendLimit extends Error {}
  const counted = async (person, req) => {
    const r = await think(person, req);
    const c = costOf(r.model || person.model, r.usage);
    if (c) spent += c;
    if (r.usage) tokens += (r.usage.input_tokens || 0) + (r.usage.output_tokens || 0);
    return r;
  };

  for (let g = 0; g < args.gens; g++) {
    // Work on a copy, so an abandoned year leaves the saved world untouched.
    const draft = JSON.parse(JSON.stringify(world));
    const year = draft.year;
    console.log(`\nyear ${year}`);
    let layer;
    try {
      layer = await runGeneration(draft, {
        think: counted,
        people: args.people,
        models,
        beforeTick: ({ tick }) => {
          if (spent > args.maxUsd) throw new SpendLimit(`spend limit reached ($${spent.toFixed(2)}) at tick ${tick}`);
          if (tokens > args.maxTokens) throw new SpendLimit(`token limit reached (${tokens}) at tick ${tick}`);
        },
        onTick: ({ tick, people, events }) => {
          const alive = people.filter((p) => p.alive).length;
          const notable = events.filter((e) => ['harvest', 'death', 'storm', 'core', 'core-layer', 'daemon'].includes(e.type))
            .map((e) => e.type + (e.who ? ':' + e.who : e.by ? ':' + e.by : ''));
          console.log(`  tick ${String(tick).padStart(2)}  alive ${alive}  store ${draft.store}  $${spent.toFixed(3)}  ${Math.round(tokens / 1000)}k tok  ${notable.join(' ')}`);
        },
      });
    } catch (err) {
      if (err instanceof SpendLimit) {
        console.log(`\n${err.message}. Year ${year} was not saved.`);
        break;
      }
      throw err;
    }
    world = draft;
    const name = `year-${String(year).padStart(3, '0')}`;
    fs.writeFileSync(path.join(yearsDir, name + '.json'), JSON.stringify(layer, null, 1));
    fs.writeFileSync(path.join(yearsDir, name + '.md'), renderYear(layer));
    fs.writeFileSync(worldFile, JSON.stringify(world));
    console.log(`  saved ${path.join(yearsDir, name)}.md`);
  }
  if (args.provider !== 'mock') console.log(`\nused ${tokens} tokens${spent ? `, about $${spent.toFixed(2)}` : ''} this run`);
}

main().catch((err) => {
  console.error(err.stack || err.message);
  process.exit(1);
});
