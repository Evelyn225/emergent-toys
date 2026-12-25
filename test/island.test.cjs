'use strict';
// The island (island/): the TIDE machine, the world's physics, the command
// protocol and a whole generation run by the scripted mock islander.
const test = require('node:test');
const assert = require('node:assert');

const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

// Windows needs a file:// URL here: import() rejects bare C:\ paths.
const load = (f) => import(pathToFileURL(join(__dirname, '..', 'island', f)).href);

function host(overrides = {}) {
  const files = {};
  return {
    files,
    sense: () => 7,
    rand: () => 0,
    harvest: () => 0,
    core: () => 0,
    ...overrides,
  };
}

test('TIDE runs arithmetic, jumps, calls and memory', async () => {
  const { run } = await load('vm.js');
  const src = `
    0 0 STORE            ; counter
    loop: 0 LOAD 1 ADD 0 STORE
    0 LOAD 5 LT JNZ loop
    0 LOAD PRINT
    CALL twice PRINT HALT
    twice: 21 2 MUL RET
  `;
  const r = run(src, host());
  assert.strictEqual(r.ok, true, r.error);
  assert.strictEqual(r.output, '5 42 ');
});

test('a corrupted word fails only when execution reaches it', async () => {
  const { run } = await load('vm.js');
  const r = run('SHOW "before"\nJMP end\nGARBLE\nend: SHOW "after"\nGAR#LE', host());
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.output, 'before\nafter\n');
  assert.match(r.error, /cannot understand "GAR#LE" \(line 5\)/);
});

test('words are case-insensitive and comments are ignored, but not inside strings', async () => {
  const { run } = await load('vm.js');
  const r = run('show "a;b" ; a comment\n2 3 add print', host());
  assert.strictEqual(r.ok, true, r.error);
  assert.strictEqual(r.output, 'a;b\n5 ');
});

test('gas runs out on an endless loop', async () => {
  const { run } = await load('vm.js');
  const r = run('top: JMP top', host(), { gasLimit: 100 });
  assert.strictEqual(r.ok, false);
  assert.match(r.error, /out of gas/);
  assert.ok(r.gas <= 101);
});

test('programs cannot touch files: there are no file words', async () => {
  const { run } = await load('vm.js');
  const r = run('OPEN "/a"', host());
  assert.strictEqual(r.ok, false);
  assert.match(r.error, /cannot understand/);
});

test('stack underflow and divide by zero are errors, not crashes', async () => {
  const { run } = await load('vm.js');
  assert.match(run('DROP', host()).error, /stack empty/);
  assert.match(run('1 0 DIV', host()).error, /divide by zero/);
});

test('a new world has the manual, the core and nothing else', async () => {
  const { createWorld, listFiles } = await load('world.js');
  const w = createWorld({ seed: 5 });
  assert.deepStrictEqual(listFiles(w).map((f) => f.path), ['/MANUAL.txt', '/core/LISTEN.td', '/core/echo']);
});

test('the manual\'s example makes one guess, and a field takes only one a tick', async () => {
  const { createWorld, runProgram, writeFile, beginTick, fieldTune, HARVEST_YIELD } = await load('world.js');
  const { MANUAL } = await load('texts.js');
  const w = createWorld({ seed: 9 });
  beginTick(w);
  const example = MANUAL.slice(MANUAL.indexOf('EXAMPLE'));
  writeFile(w, '/h.td', example.split('\n').slice(1).join('\n'), 'test');
  let energy = 0;
  const r = runProgram(w, '/h.td', { who: 'x', energy: () => energy, credit: (n) => { energy += n; } }, []);
  assert.strictEqual(r.ok, true, r.error);
  const off = 7 - fieldTune(w, 0);
  assert.strictEqual(r.output, off ? `${off} off (below 0: go higher, above 0: go lower)\n` : 'fed\n');
  assert.strictEqual(energy, off ? 0 : HARVEST_YIELD);
  // The field is used up for this tick, even by the right tune.
  writeFile(w, '/right.td', `${fieldTune(w, 0)} 0 HARVEST PRINT`, 'test');
  const again = runProgram(w, '/right.td', { who: 'y', energy: () => 0, credit: () => {} }, []);
  assert.strictEqual(again.output, '99 ');
  // Next tick it answers again.
  beginTick(w);
  assert.strictEqual(runProgram(w, '/right.td', { who: 'y', energy: () => 0, credit: () => {} }, []).output, '0 ');
});

test('the disk quota holds and /core cannot be written', async () => {
  const { createWorld, writeFile } = await load('world.js');
  const { VMError } = await load('vm.js');
  const w = createWorld({ seed: 1 });
  assert.throws(() => writeFile(w, '/core/echo', 'x', 't'), VMError);
  assert.throws(() => writeFile(w, '/big', 'x'.repeat(8192), 't'), /disk full/);
  assert.throws(() => writeFile(w, '/../etc', 'x', 't'), /bad path/);
});

test('the core counts matching bits, answers 9 when right, and grows the disk after a sentence', async () => {
  const { createWorld, coreAnswer, coreTarget, coreWords } = await load('world.js');
  const w = createWorld({ seed: 77 });
  const events = [];
  const t0 = coreTarget(w, 0, 0);
  assert.strictEqual(coreAnswer(w, t0 ^ 1, events), 7);
  const words = coreWords(0);
  for (let s = 0; s < words.length; s++) {
    w.core.callsThisTick = 0;
    assert.strictEqual(coreAnswer(w, coreTarget(w, 0, s), events), 9);
  }
  assert.strictEqual(w.disk.files['/core/echo'].data, words.join(' ') + '\n');
  assert.strictEqual(w.core.layer, 1);
  assert.strictEqual(w.disk.quota, 8192 + 1024);
});

test('the core goes quiet after its calls for the tick', async () => {
  const { createWorld, coreAnswer, beginTick, CORE_CALLS_PER_TICK } = await load('world.js');
  const w = createWorld({ seed: 3 });
  for (let i = 0; i < CORE_CALLS_PER_TICK; i++) assert.notStrictEqual(coreAnswer(w, 999, []), -1);
  assert.strictEqual(coreAnswer(w, 999, []), -1);
  beginTick(w);
  assert.notStrictEqual(coreAnswer(w, 999, []), -1);
});

test('at the end of a year, only files written that year survive', async () => {
  const { createWorld, writeFile, addDaemon, forget } = await load('world.js');
  const w = createWorld({ seed: 11 });
  writeFile(w, '/old.td', 'HALT', 'a');
  addDaemon(w, '/old.td', 'a');
  w.year = 1;
  writeFile(w, '/new.td', 'HALT', 'b');
  const lost = forget(w);
  assert.deepStrictEqual(lost.sort(), ['/MANUAL.txt', '/old.td']);
  assert.deepStrictEqual(Object.keys(w.disk.files).sort(), ['/core/LISTEN.td', '/core/echo', '/new.td']);
  assert.deepStrictEqual(w.daemons, []);
});

test('survivors carry into the next year, cost more, and the island is topped up with newborns', async () => {
  const { createWorld, upkeep } = await load('world.js');
  const { startGeneration, stepGeneration, finishGeneration } = await load('sim.js');
  const { mockThinker } = await load('providers.js');
  const w = createWorld({ seed: 8 });
  let gen = startGeneration(w, { people: 3, memory: 'short' });
  const elder = gen.people[0];
  // Feed one person well and starve the other two.
  elder.energy = 100;
  gen.people[1].energy = 1;
  gen.people[2].energy = 1;
  const idle = async () => ({ text: 'SAY hm' });
  while (!gen.done) await stepGeneration(w, gen, { think: idle });
  const layer = finishGeneration(w, gen);
  assert.deepStrictEqual(layer.people.map((p) => p.alive), [true, false, false]);
  assert.strictEqual(w.living.length, 1);
  assert.strictEqual(w.living[0].energy, 100 - 16);
  gen = startGeneration(w, { people: 3, memory: 'short' });
  assert.strictEqual(gen.people.length, 3);
  assert.strictEqual(gen.people[0].name, elder.name);
  assert.deepStrictEqual(gen.born, gen.people.slice(1).map((p) => p.name));
  assert.strictEqual(upkeep(w, gen.people[0]), 2);
  await stepGeneration(w, gen, { think: mockThinker() });
  assert.strictEqual(gen.people[0].energy, 100 - 16 - 2);
  assert.match(gen.people[1].turns[0].prompt, /You have just been born/);
  assert.match(gen.people[0].turns[0].prompt, /This is your 2nd year of life/);
});

test('a hit feeds whoever guessed, and a death leaves a grave', async () => {
  const { createWorld, beginTick, fieldTune, HARVEST_YIELD } = await load('world.js');
  const { startGeneration, stepGeneration } = await load('sim.js');
  const { act } = await load('people.js');
  const w = createWorld({ seed: 21 });
  const gen = startGeneration(w, { people: 3, memory: 'short' });
  const [farmer, other, third] = gen.people;
  beginTick(w);
  const events = [];
  const before = { farmer: farmer.energy, other: other.energy };
  act(w, farmer, gen.people, [{ verb: 'WRITE', arg: '/p.td', body: `${fieldTune(w, 0)} 0 HARVEST PRINT` }, { verb: 'RUN', arg: '/p.td' }], events);
  assert.strictEqual(farmer.energy, before.farmer + HARVEST_YIELD);
  assert.strictEqual(other.energy, before.other);
  assert.match(act(w, other, gen.people, [{ verb: 'CLAIM', arg: '0' }], events).results[0], /CLAIM/);
  third.notes = 'the tune is in the seasons';
  third.energy = 1;
  await stepGeneration(w, gen, { think: async () => ({ text: 'SAY hm' }) });
  assert.strictEqual(third.alive, false);
  assert.match(w.disk.files[`/graves/${third.name}.txt`].data, /the tune is in the seasons/);
});

test('a whisper reaches only the person it is for', async () => {
  const { createWorld } = await load('world.js');
  const { startGeneration, stepGeneration } = await load('sim.js');
  const w = createWorld({ seed: 4 });
  const gen = startGeneration(w, { people: 3, memory: 'short' });
  const [a, b, c] = gen.people;
  const think = async (p) => ({ text: p === a ? `WHISPER ${b.name} meet me at field 2` : 'SAY hm' });
  await stepGeneration(w, gen, { think });
  const seen = [];
  await stepGeneration(w, gen, { think: async (p, req) => { seen.push([p.name, req.messages[0].content]); return { text: '' }; } });
  const heard = Object.fromEntries(seen);
  assert.match(heard[b.name], /whispering to you: meet me at field 2/);
  assert.doesNotMatch(heard[c.name], /meet me/);
});

test('the wall takes paint from people and programs, and unpainted squares fade each year', async () => {
  const { createWorld, paintPicture, fadeWall, wallText, runProgram, writeFile } = await load('world.js');
  const w = createWorld({ seed: 2 });
  assert.strictEqual(paintPicture(w, 30, 0, '4.6\nzz7'), 1); // off the wall and unknown characters are skipped
  writeFile(w, '/p.td', '0 1 9 PAINT', 't');
  const events = [];
  assert.strictEqual(runProgram(w, '/p.td', { who: 'x' }, events).ok, true);
  assert.deepStrictEqual(events.map((e) => [e.type, e.squares]), [['paint', 1]]);
  assert.strictEqual(wallText(w).split('\n')[0].slice(30), '4.');
  assert.strictEqual(wallText(w).split('\n')[1][0], '9');
  assert.strictEqual(fadeWall(w), 0); // painted this year: nothing fades yet
  w.year++;
  paintPicture(w, 30, 0, '4');
  assert.strictEqual(fadeWall(w), 1); // only the square nobody repainted
  assert.strictEqual(wallText(w).split('\n')[1][0], '.');
});

test('writing costs energy by length, and you cannot write more than you can pay for', async () => {
  const { createWorld } = await load('world.js');
  const { startGeneration } = await load('sim.js');
  const { act } = await load('people.js');
  const w = createWorld({ seed: 6 });
  const [p] = startGeneration(w, { people: 1, memory: 'short' }).people;
  p.energy = 5;
  const r1 = act(w, p, [p], [{ verb: 'WRITE', arg: '/short', body: 'x'.repeat(199) }], []).results[0];
  assert.strictEqual(p.energy, 5);
  assert.match(r1, /written \(199 characters\)/);
  act(w, p, [p], [{ verb: 'WRITE', arg: '/long', body: 'x'.repeat(650) }], []);
  assert.strictEqual(p.energy, 2);
  const r3 = act(w, p, [p], [{ verb: 'WRITE', arg: '/manual', body: 'x'.repeat(2000) }], []).results[0];
  assert.match(r3, /takes 10 energy and you have 2/);
  assert.strictEqual(w.disk.files['/manual'], undefined);
});

test('replies parse into commands and private thought', async () => {
  const { parseReply } = await load('people.js');
  const { commands, thought } = parseReply([
    'I should eat.',
    '- `EAT 2`',
    'WRITE /x.td',
    'SAY not a command inside a file',
    '  END  ',
    'NOTES',
    'never closed',
  ].join('\n'));
  assert.strictEqual(thought, 'I should eat.');
  assert.deepStrictEqual(commands.map((c) => c.verb), ['EAT', 'WRITE', 'NOTES']);
  assert.strictEqual(commands[0].arg, '2');
  assert.strictEqual(commands[1].body, 'SAY not a command inside a file\n');
  assert.match(commands[2].error, /no END/);
});

test('a mock generation runs, people die, the year advances, and it replays exactly', async () => {
  const { createWorld, YEAR_TICKS } = await load('world.js');
  const { runGeneration } = await load('sim.js');
  const { mockThinker } = await load('providers.js');
  const { renderYear } = await load('report.js');
  const go = async () => {
    const w = createWorld({ seed: 2024 });
    const y0 = await runGeneration(w, { think: mockThinker(), people: 4 });
    const y1 = await runGeneration(w, { think: mockThinker(), people: 4 });
    return { w, y0, y1 };
  };
  const a = await go();
  assert.strictEqual(a.w.year, 2);
  assert.strictEqual(a.w.tick, 2 * YEAR_TICKS);
  assert.ok(a.y0.events.some((e) => e.type === 'harvest'));
  assert.ok(Object.keys(a.y0.disk.files).some((p) => p.startsWith('/farm/')));
  assert.ok(renderYear(a.y1).startsWith('# Year 1'));
  const b = await go();
  assert.strictEqual(JSON.stringify(a.y1), JSON.stringify(b.y1));
});

test('if no one can think, the generation stops instead of passing in silence', async () => {
  const { createWorld } = await load('world.js');
  const { runGeneration } = await load('sim.js');
  const w = createWorld({ seed: 1 });
  await assert.rejects(
    runGeneration(w, { think: async () => { throw new Error('401 bad key'); }, people: 2 }),
    /no one could think this tick: error: 401 bad key/,
  );
});

// ---------- the live island (/bitrot) ----------

function tmpStore() {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bitrot-'));
}
const liveSettings = { model: 'gpt-5.6-terra', people: 3, memory: 'short', monthlyUsd: 1, maxEffort: 'low', maxOutput: 3000, seed: 7 };

test('the live island advances one tick per call and saves each finished year', async () => {
  const { fileStore } = await load('store.js');
  const { advance, loadState, publicView, yearKey } = await load('live.js');
  const { mockThinker } = await load('providers.js');
  const store = fileStore(tmpStore());
  const seen = [];
  await advance(store, { think: mockThinker(), settings: liveSettings, emit: (e) => seen.push(e.type) });
  assert.deepStrictEqual(seen, ['born', 'thinking', 'thought', 'thought', 'thought', 'tick']);
  let { state } = await loadState(store);
  assert.strictEqual(state.gen.t, 1);
  assert.strictEqual(state.busy, null);
  for (let i = 0; i < 40 && state.years.length === 0; i++) {
    state = await advance(store, { think: mockThinker(), settings: liveSettings });
  }
  assert.strictEqual(state.years.length, 1);
  assert.strictEqual(state.gen, null);
  assert.ok(await store.read(yearKey(0)));
  const view = publicView(state, liveSettings);
  assert.strictEqual(view.year, 1);
  assert.ok(view.people.every((p) => p.alive && p.bornYear === 0 && p.upkeep === 2));
  // The log outlives the year it describes.
  assert.ok(view.events.some((e) => e.type === 'year-start' && e.year === 0));
  assert.ok(view.events.some((e) => e.type === 'harvest' || e.type === 'miss'));
});

test('a second tick is refused while one is running', async () => {
  const { fileStore } = await load('store.js');
  const { advance, Busy } = await load('live.js');
  const store = fileStore(tmpStore());
  let release;
  const gate = new Promise((r) => { release = r; }); // every islander waits on the same gate
  const first = advance(store, { think: async () => { await gate; return { text: 'LS /' }; }, settings: liveSettings });
  await new Promise((r) => setTimeout(r, 20));
  await assert.rejects(advance(store, { think: async () => ({ text: '' }), settings: liveSettings }), Busy);
  release();
  await first;
});

test('the island sleeps once the month\'s budget is spent, and wakes next month', async () => {
  const { fileStore } = await load('store.js');
  const { advance, loadState, Asleep } = await load('live.js');
  const store = fileStore(tmpStore());
  // Each call reports 100k output tokens at $12/M = $1.20, over the $1 cap.
  const pricey = async () => ({ text: 'LS /', model: 'gpt-5.6-terra', usage: { input_tokens: 0, output_tokens: 100000 } });
  const dec = Date.UTC(2026, 11, 8);
  await advance(store, { think: pricey, settings: liveSettings, now: dec });
  const { state } = await loadState(store);
  assert.ok(state.budget.usd > 1);
  await assert.rejects(advance(store, { think: pricey, settings: liveSettings, now: dec + 60000 }), Asleep);
  await advance(store, { think: pricey, settings: liveSettings, now: Date.UTC(2027, 0, 1) });
});

test('a failed tick is undone, but what it cost is still counted', async () => {
  const { fileStore } = await load('store.js');
  const { advance, loadState } = await load('live.js');
  const { mockThinker } = await load('providers.js');
  const store = fileStore(tmpStore());
  await advance(store, { think: mockThinker(), settings: liveSettings });
  const before = (await loadState(store)).state;
  let calls = 0;
  const failing = async () => {
    calls++;
    throw new Error('503 upstream');
  };
  await assert.rejects(advance(store, { think: failing, settings: liveSettings }), /no one could think/);
  const after = (await loadState(store)).state;
  assert.strictEqual(after.gen.t, before.gen.t);
  assert.strictEqual(after.world.tick, before.world.tick);
  assert.strictEqual(after.busy, null);
  assert.strictEqual(after.budget.calls, before.budget.calls);
  assert.strictEqual(calls, 3);
});

test('short memory sends only this tick, and NOTES carry over', async () => {
  const { createWorld } = await load('world.js');
  const { startGeneration, stepGeneration } = await load('sim.js');
  const w = createWorld({ seed: 3 });
  const gen = startGeneration(w, { people: 1, memory: 'short' });
  const asked = [];
  const think = async (p, req) => {
    asked.push(req.messages);
    return { text: asked.length === 1 ? 'NOTES\nfield 0 is good\nEND' : '' };
  };
  await stepGeneration(w, gen, { think });
  await stepGeneration(w, gen, { think });
  assert.strictEqual(asked[1].length, 1);
  assert.match(asked[1][0].content, /Your notes:\nfield 0 is good/);
  assert.match(gen.people[0].system, /NOTES/);
});

test('restarting the island keeps the month\'s spending from the old one', async () => {
  const { fileStore } = await load('store.js');
  const { advance } = await load('live.js');
  const { mockThinker } = await load('providers.js');
  const store = fileStore(tmpStore());
  const month = new Date().toISOString().slice(0, 7);
  await store.write('bitrot/state.json', JSON.stringify({ budget: { month, usd: 0.4, tokens: 10, calls: 2 } }));
  const state = await advance(store, { think: mockThinker(), settings: liveSettings });
  assert.strictEqual(state.budget.usd, 0.4);
  assert.strictEqual(state.budget.calls, 5);
});

test('the keeper can raise, lower or remove the monthly cap', async () => {
  const { fileStore } = await load('store.js');
  const { advance, setCap, publicView } = await load('live.js');
  const { mockThinker } = await load('providers.js');
  const store = fileStore(tmpStore());
  const month = new Date().toISOString().slice(0, 7);
  let state = await setCap(store, 0.5, liveSettings);
  assert.strictEqual(publicView(state, liveSettings).budget.cap, 0.5);
  // Pretend the month is spent: the island sleeps until the cap is lifted.
  const raw = JSON.parse((await store.read('bitrot/v3/state.json')).text);
  raw.budget = { month, usd: 0.6, tokens: 0, calls: 0 };
  await store.write('bitrot/v3/state.json', JSON.stringify(raw));
  await assert.rejects(advance(store, { think: mockThinker(), settings: liveSettings }), /asleep/);
  state = await setCap(store, null, liveSettings);
  assert.strictEqual(publicView(state, liveSettings).budget.cap, null);
  await advance(store, { think: mockThinker(), settings: liveSettings });
  await assert.rejects(setCap(store, -1, liveSettings), /between/);
});

test('no two living islanders share a voice, quirk or goal', async () => {
  const { createWorld } = await load('world.js');
  const { bear } = await load('people.js');
  for (let seed = 1; seed <= 30; seed++) {
    const world = createWorld({ seed });
    const elders = bear(world, 2);
    const kids = bear(world, 3, new Set(elders.map((p) => p.name)), elders);
    const all = elders.concat(kids);
    const drives = all.map((p) => p.drive);
    assert.strictEqual(new Set(drives).size, all.length, `seed ${seed} drives`);
    const tails = all.map((p) => p.personality.split('. ').slice(1).join('. '));
    for (let i = 0; i < tails.length; i++)
      for (let j = i + 1; j < tails.length; j++) {
        const a = tails[i].split(/(?<=\.) /), b = tails[j].split(/(?<=\.) /);
        for (const s of a) assert.ok(!b.includes(s), `seed ${seed}: shared "${s}"`);
      }
  }
});

test('a reset starts a new island but keeps the month\'s spending and the cap', async () => {
  const { fileStore } = await load('store.js');
  const { advance, reset, setCap, loadState, yearKey, STATE_KEY } = await load('live.js');
  const { mockThinker } = await load('providers.js');
  const store = fileStore(tmpStore());
  let state;
  do state = await advance(store, { think: mockThinker(), settings: liveSettings }); while (!state.years.length);
  await setCap(store, 3, liveSettings);
  ({ state } = await loadState(store));
  state.budget.usd = 0.42;
  await store.write(STATE_KEY, JSON.stringify(state));

  const fresh = await reset(store, liveSettings);
  assert.strictEqual(fresh.world.year, 0);
  assert.strictEqual(fresh.gen, null);
  assert.deepStrictEqual(fresh.years, []);
  assert.deepStrictEqual(fresh.log.map((e) => e.type), ['reset']);
  assert.strictEqual(fresh.budget.usd, 0.42);
  assert.deepStrictEqual(fresh.cap, { usd: 3 });
  assert.strictEqual(fresh.run, 1);
  // The new island's years don't overwrite or show the old ones.
  do state = await advance(store, { think: mockThinker(), settings: liveSettings }); while (!state.years.length);
  assert.notStrictEqual(yearKey(0, 1), yearKey(0));
  assert.ok(await store.read(yearKey(0, 1)));
  assert.ok(await store.read(yearKey(0)));
});

test('there are fewer fields than people', async () => {
  const { FIELDS, createWorld } = await load('world.js');
  const { systemPrompt, bear } = await load('people.js');
  assert.ok(FIELDS < 3);
  const w = createWorld({ seed: 3 });
  const [p] = bear(w, 1);
  assert.match(systemPrompt(w, p, 3), /only two fields, fewer than there are people/);
});

test('each tick says how long until starving, and warns on the last turn', async () => {
  const { createWorld } = await load('world.js');
  const { starving, bear } = await load('people.js');
  const w = createWorld({ seed: 4 });
  const [p] = bear(w, 1);
  p.energy = 5;
  assert.match(starving(w, p), /die in 5 ticks/);
  w.year = 1; // second year: 2 a tick
  assert.match(starving(w, p), /die in 3 ticks/);
  p.energy = 6;
  assert.match(starving(w, p), /weak with hunger.*die in 3 ticks/);
  p.energy = 2;
  assert.match(starving(w, p), /last turn you will ever have/);
});

test('every islander has a feeling about death, and two of the living always want opposite things', async () => {
  const { createWorld } = await load('world.js');
  const { bear } = await load('people.js');
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'island', 'people.js'), 'utf8');
  const pairs = [...src.slice(src.indexOf('const RIVALS'), src.indexOf('const RIVAL_OF')).matchAll(/\['(.*?)', '(.*?)'\]/g)]
    .map((m) => [m[1], m[2]].map((s) => s.replace(/\\'/g, "'")));
  const clash = (all) => pairs.some(([a, b]) => all.some((p) => p.drive === a) && all.some((p) => p.drive === b));
  for (let seed = 1; seed <= 40; seed++) {
    const w = createWorld({ seed });
    const first = bear(w, 3);
    assert.ok(clash(first), `seed ${seed}: no rivals among newborns`);
    // One newborn joining two elders.
    const later = bear(w, 1, new Set(first.map((p) => p.name)), first.slice(0, 2));
    assert.ok(clash(first.slice(0, 2).concat(later)) || !first.slice(0, 2).some((p) => pairs.flat().includes(p.drive)), `seed ${seed}: newborn did not take a side`);
    for (const p of first) assert.strictEqual(p.personality.split('. ').length >= 4, true);
  }
});

test('stealing takes 2, costs 1, once a tick; usually unseen, sometimes everyone hears', async () => {
  const { createWorld, beginTick, BIRTH_ENERGY: E } = await load('world.js');
  const { startGeneration } = await load('sim.js');
  const { act } = await load('people.js');
  let seenCount = 0;
  const N = 60;
  for (let seed = 1; seed <= N; seed++) {
    const w = createWorld({ seed });
    const gen = startGeneration(w, { people: 3, memory: 'short' });
    const [thief, mark, other] = gen.people;
    beginTick(w);
    const events = [];
    const r = act(w, thief, gen.people, [{ verb: 'STEAL', arg: mark.name }, { verb: 'STEAL', arg: mark.name }], events);
    assert.strictEqual(thief.energy, E + 2 - 1);
    assert.strictEqual(mark.energy, E - 2);
    assert.match(r.results[1], /once a tick/);
    const [e] = events.filter((x) => x.type === 'steal');
    if (e.seen) {
      seenCount++;
      assert.match(r.results[0], /You were seen/);
      assert.deepStrictEqual(mark.heard, [{ from: '(you notice)', text: `${thief.name} was seen stealing 2 energy from you` }]);
      assert.deepStrictEqual(other.heard, [{ from: '(you notice)', text: `${thief.name} was seen stealing 2 energy from ${mark.name}` }]);
    } else {
      assert.deepStrictEqual(mark.heard, [{ from: '(you notice)', text: 'someone stole 2 energy from you' }]);
      assert.deepStrictEqual(other.heard, []);
    }
    // Next tick they can steal again, but not more than the mark has.
    beginTick(w);
    mark.energy = 1;
    act(w, thief, gen.people, [{ verb: 'STEAL', arg: mark.name }], events);
    assert.strictEqual(mark.energy, 0);
  }
  assert.ok(seenCount > N / 6 && seenCount < N / 2, `seen ${seenCount} of ${N}`);
});

test('DRAW paints shapes and words, by colour name or number', async () => {
  const { createWorld, beginTick, wallText } = await load('world.js');
  const { startGeneration } = await load('sim.js');
  const { act } = await load('people.js');
  const w = createWorld({ seed: 40 });
  const gen = startGeneration(w, { people: 3, memory: 'short' });
  const [p] = gen.people;
  beginTick(w);
  const events = [];
  const r = act(w, p, gen.people, [
    { verb: 'DRAW', arg: 'box 0 0 3 2 red' },
    { verb: 'DRAW', arg: 'text 0 10 dark-green HI' },
    { verb: 'DRAW', arg: 'line 0 31 31 31 9' },
    { verb: 'DRAW', arg: 'blob 1 1 red' },
    { verb: 'DRAW', arg: 'dot 1 1 mauve' },
  ], events);
  const rows = wallText(w).split('\n');
  assert.strictEqual(rows[0].slice(0, 4), '444.');
  assert.strictEqual(rows[1].slice(0, 4), '444.');
  assert.strictEqual(rows[10].slice(0, 8), '8.8.888.');
  assert.strictEqual(rows[12].slice(0, 8), '888..8..');
  assert.strictEqual(rows[31], '9'.repeat(32));
  assert.match(r.results[3], /no shape "blob"/);
  assert.match(r.results[4], /no colour "mauve"/);
  assert.deepStrictEqual(events.filter((e) => e.words).map((e) => e.words), ['HI']);
});

test('newborns know how to make one guess, and speeches are cut short', async () => {
  const { createWorld, beginTick } = await load('world.js');
  const { startGeneration } = await load('sim.js');
  const { systemPrompt, act, SPEECH_LIMIT } = await load('people.js');
  const w = createWorld({ seed: 41 });
  const gen = startGeneration(w, { people: 3, memory: 'short' });
  const [p, q] = gen.people;
  const prompt = systemPrompt(w, p, 3, 'short');
  assert.match(prompt, /\n  \d+ [01] HARVEST PRINT\n/);
  assert.match(prompt, /99 means someone already guessed/);
  assert.match(prompt, /-3 means go 3 higher/);
  assert.match(prompt, /Everyone acts at the same time, in a random order/);
  assert.match(prompt, /No speeches/);
  beginTick(w);
  const events = [];
  const r = act(w, p, gen.people, [{ verb: 'SAY', arg: 'x'.repeat(500) }, { verb: 'WHISPER', arg: `${q.name} ${'y'.repeat(500)}` }], events);
  assert.match(r.results[0], /first 200 characters/);
  assert.strictEqual(r.spoken[0].length, SPEECH_LIMIT);
  assert.strictEqual(events.find((e) => e.type === 'whisper').text.length, SPEECH_LIMIT);
});

test('a thief who tries someone on guard is caught and named to everyone', async () => {
  const { createWorld, beginTick } = await load('world.js');
  const { startGeneration } = await load('sim.js');
  const { act } = await load('people.js');
  const w = createWorld({ seed: 60 });
  const gen = startGeneration(w, { people: 3, memory: 'short' });
  const [thief, mark, other] = gen.people;
  beginTick(w);
  const events = [];
  act(w, mark, gen.people, [{ verb: 'GUARD', arg: '' }], events);
  const { BIRTH_ENERGY: E } = await load('world.js');
  assert.strictEqual(mark.energy, E - 1);
  // Still covered next tick.
  beginTick(w);
  const r = act(w, thief, gen.people, [{ verb: 'STEAL', arg: mark.name }], events);
  assert.match(r.results[0], /on guard.*everyone knows/);
  assert.strictEqual(thief.energy, E - 1);
  assert.strictEqual(mark.energy, E - 1);
  assert.ok(other.heard.some((h) => h.text === `${thief.name} tried to steal from ${mark.name} and was caught`));
  assert.ok(mark.heard.some((h) => h.text.includes(thief.name)));
  assert.deepStrictEqual(events.map((e) => e.type), ['caught']);
  // The tick after that, the guard is down.
  beginTick(w);
  act(w, thief, gen.people, [{ verb: 'STEAL', arg: mark.name }], events);
  assert.strictEqual(mark.energy, E - 3);
});

test('a program remembers cells 8-15 between runs, and a self-correcting farm learns its field', async () => {
  const { createWorld, beginTick, runProgram, writeFile, eraseFile, runDaemons, addDaemon } = await load('world.js');
  const w = createWorld({ seed: 70 });
  beginTick(w);
  writeFile(w, '/count.td', '8 LOAD 1 ADD DUP 8 STORE PRINT 3 LOAD 1 ADD 3 STORE', 'test');
  const ctx = { who: 'x', energy: () => 0, credit: () => {} };
  assert.strictEqual(runProgram(w, '/count.td', ctx, []).output, '1 ');
  assert.strictEqual(runProgram(w, '/count.td', ctx, []).output, '2 ');
  // Rewriting the file keeps its memory; losing the file loses it.
  writeFile(w, '/count.td', '8 LOAD 1 ADD DUP 8 STORE PRINT', 'test');
  assert.strictEqual(runProgram(w, '/count.td', ctx, []).output, '3 ');
  eraseFile(w, '/count.td');
  writeFile(w, '/count.td', '8 LOAD 1 ADD DUP 8 STORE PRINT', 'test');
  assert.strictEqual(runProgram(w, '/count.td', ctx, []).output, '1 ');

  // Guess what's in cell 8; the answer is guess minus tune, so guess minus
  // answer is the tune. Left running by itself for a year, it misses only
  // when the season or year moves the tune.
  writeFile(w, '/farm.td', '8 LOAD DUP 0 HARVEST DUP 99 EQ JNZ busy SUB 8 STORE HALT busy: DROP DROP', 'test');
  addDaemon(w, '/farm.td', 'test');
  let hits = 0;
  for (let t = 0; t < 32; t++) {
    beginTick(w);
    const events = [];
    runDaemons(w, events);
    hits += events.filter((e) => e.type === 'harvest').length;
  }
  assert.ok(hits >= 22, `only ${hits} of 32`);
});

test('islanders remember what others did to them, across ticks and years', async () => {
  const { createWorld, beginTick } = await load('world.js');
  const { startGeneration, stepGeneration, finishGeneration } = await load('sim.js');
  const { act, tickMessage, TIES_KEEP } = await load('people.js');
  const w = createWorld({ seed: 80 });
  let gen = startGeneration(w, { people: 3, memory: 'short' });
  const [a, b, c] = gen.people;
  for (const p of gen.people) p.energy = 80;
  beginTick(w);
  const events = [];
  act(w, a, gen.people, [{ verb: 'GIVE', arg: `${b.name} 2` }, { verb: 'WHISPER', arg: `${b.name} meet me at field 1` }], events);
  const msg = tickMessage(w, b, { t: 2, people: gen.people, born: [], deaths: [], daemonNotes: [] });
  assert.match(msg, new RegExp(`What you know about the others:\\n  ${a.name}: gave you 2 energy \\(year 0\\); whispered to you: "meet me at field 1" \\(year 0\\)`));
  assert.match(tickMessage(w, a, { t: 2, people: gen.people, born: [], deaths: [], daemonNotes: [] }), new RegExp(`${b.name}: you gave them 2 energy`));
  assert.doesNotMatch(tickMessage(w, c, { t: 2, people: gen.people, born: [], deaths: [], daemonNotes: [] }), /What you know/);
  // Only the last few things are kept.
  for (let i = 0; i < 10; i++) act(w, a, gen.people, [{ verb: 'GIVE', arg: `${b.name} 1` }], events);
  assert.strictEqual(b.ties[a.name].length, TIES_KEEP);
  // Survivors carry it into the next year.
  while (!gen.done) await stepGeneration(w, gen, { think: async () => ({ text: 'SAY hm' }) });
  finishGeneration(w, gen);
  gen = startGeneration(w, { people: 3, memory: 'short' });
  const b2 = gen.people.find((p) => p.name === b.name);
  assert.strictEqual(b2.ties[a.name].length, TIES_KEEP);
});

test('each finished year gets a chronicle, in the log and the strata', async () => {
  const { fileStore } = await load('store.js');
  const { advance, publicView } = await load('live.js');
  const { mockThinker } = await load('providers.js');
  const { digestYear } = await load('chronicle.js');
  const store = fileStore(tmpStore());
  let state;
  const seen = [];
  do state = await advance(store, { think: mockThinker(), settings: liveSettings, emit: (e) => seen.push(e) }); while (!state.years.length);
  assert.strictEqual(state.years[0].chronicle, 'Three people farmed and argued. Nothing was kept.');
  assert.ok(seen.some((e) => e.type === 'chronicle' && e.year === 0));
  const view = publicView(state, liveSettings);
  assert.ok(view.events.some((e) => e.type === 'chronicle' && e.year === 0));
  assert.strictEqual(view.years[0].chronicle, state.years[0].chronicle);
  // A year that ended without one gets it before the next year begins.
  delete state.years[0].chronicle;
  const { STATE_KEY } = await load('live.js');
  await store.write(STATE_KEY, JSON.stringify(state));
  state = await advance(store, { think: mockThinker(), settings: liveSettings });
  assert.ok(state.years[0].chronicle);
  // The digest counts the busywork instead of listing it.
  const layer = JSON.parse((await store.read((await load('live.js')).yearKey(0))).text);
  const digest = digestYear(layer);
  assert.match(digest, /Farming: /);
  assert.doesNotMatch(digest, / ran \//);
});
