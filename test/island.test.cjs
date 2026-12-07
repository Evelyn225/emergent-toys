'use strict';
// The island (island/): the TIDE machine, the world's physics, the command
// protocol and a whole generation run by the scripted mock islander.
const test = require('node:test');
const assert = require('node:assert');

const load = (f) => import(require('path').join(__dirname, '..', 'island', f));

function host(overrides = {}) {
  const files = {};
  return {
    files,
    sense: () => 7,
    rand: () => 0,
    harvest: () => 0,
    core: () => 0,
    fs: {
      read: (p) => (p in files ? files[p] : null),
      write: (p, d) => { files[p] = d; },
      erase: (p) => { delete files[p]; },
    },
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

test('file words read, write, copy and erase through the host', async () => {
  const { run } = await load('vm.js');
  const h = host();
  h.files['/a'] = 'hi';
  const r = run('OPEN "/a" 33 2 PUT SIZE PRINT 0 GET EMIT COPY "/b" ERASE', h);
  assert.strictEqual(r.ok, true, r.error);
  assert.strictEqual(r.output, '3 h');
  assert.deepStrictEqual(h.files, { '/b': 'hi!' });
});

test('stack underflow and divide by zero are errors, not crashes', async () => {
  const { run } = await load('vm.js');
  assert.match(run('DROP', host()).error, /stack empty/);
  assert.match(run('1 0 DIV', host()).error, /divide by zero/);
});

test('a new world has the manual, the core and nothing else', async () => {
  const { createWorld, listFiles } = await load('world.js');
  const w = createWorld({ seed: 5 });
  assert.deepStrictEqual(listFiles(w).map((f) => f.path), ['/core/LISTEN.td', '/core/echo', '/doc/MANUAL.txt']);
});

test('the manual\'s example harvester actually harvests', async () => {
  const { createWorld, runProgram, writeFile, beginTick } = await load('world.js');
  const { MANUAL } = await load('texts.js');
  const w = createWorld({ seed: 9 });
  beginTick(w);
  const example = MANUAL.slice(MANUAL.indexOf('EXAMPLE'));
  writeFile(w, '/h.td', example.split('\n').slice(1).join('\n'), 'test');
  let energy = 0;
  const r = runProgram(w, '/h.td', { who: 'x', energy: () => energy, credit: (n) => { energy += n; } }, []);
  assert.strictEqual(r.ok, true, r.error);
  assert.strictEqual(r.output, 'fed\n');
  assert.strictEqual(energy, 3);
  const again = runProgram(w, '/h.td', { who: 'x', energy: () => energy, credit: (n) => { energy += n; } }, []);
  assert.strictEqual(again.output, 'resting\n');
});

test('the disk quota holds and /core cannot be written', async () => {
  const { createWorld, writeFile } = await load('world.js');
  const { VMError } = await load('vm.js');
  const w = createWorld({ seed: 1 });
  assert.throws(() => writeFile(w, '/core/echo', 'x', 't'), VMError);
  assert.throws(() => writeFile(w, '/big', 'x'.repeat(8192), 't'), /disk full/);
  assert.throws(() => writeFile(w, '/vault/big', 'x'.repeat(600), 't'), /vault full/);
  assert.throws(() => writeFile(w, '/../etc', 'x', 't'), /bad path/);
});

test('the core counts matching bits, answers 9 when right, and opens a layer with a gift', async () => {
  const { createWorld, coreAnswer, coreTarget, coreWords } = await load('world.js');
  const w = createWorld({ seed: 77 });
  w.core.quota = 100;
  const events = [];
  const t0 = coreTarget(w, 0, 0);
  assert.strictEqual(coreAnswer(w, t0 ^ 1, events), 7);
  const words = coreWords(0);
  for (let s = 0; s < words.length; s++) assert.strictEqual(coreAnswer(w, coreTarget(w, 0, s), events), 9);
  assert.strictEqual(w.disk.files['/core/echo'].data, words.join(' ') + '\n');
  assert.strictEqual(w.core.layer, 1);
  assert.strictEqual(w.disk.vaultQuota, 1024);
});

test('the core goes quiet after its calls for the tick', async () => {
  const { createWorld, coreAnswer, beginTick, CORE_CALLS_PER_TICK } = await load('world.js');
  const w = createWorld({ seed: 3 });
  for (let i = 0; i < CORE_CALLS_PER_TICK; i++) assert.notStrictEqual(coreAnswer(w, 999, []), -1);
  assert.strictEqual(coreAnswer(w, 999, []), -1);
  beginTick(w);
  assert.notStrictEqual(coreAnswer(w, 999, []), -1);
});

test('rot hits comments harder than code, and the same seed rots the same way', async () => {
  const { createWorld, rotText } = await load('world.js');
  // Damage = characters lost plus characters changed. Text of one repeated
  // letter makes that countable even when rot deletes characters.
  const code = 'a'.repeat(4000);
  const comment = ';' + 'a'.repeat(3999);
  const damage = (out, orig) => (orig.length - out.length) + [...out.replace(/^;/, '')].filter((c) => c !== 'a').length;
  const w = createWorld({ seed: 11 });
  const codeHits = damage(rotText(w, code, 0.01), code);
  const commentHits = damage(rotText(w, comment, 0.01), comment);
  assert.ok(commentHits > codeHits * 2, `comments ${commentHits} vs code ${codeHits}`);
  const a = createWorld({ seed: 4 });
  const b = createWorld({ seed: 4 });
  assert.strictEqual(rotText(a, code, 0.05), rotText(b, code, 0.05));
});

test('replies parse into commands and private thought', async () => {
  const { parseReply } = await load('people.js');
  const { commands, thought } = parseReply([
    'I should eat.',
    '- `EAT 2`',
    'WRITE /x.td',
    'SAY not a command inside a file',
    '  END  ',
    'APPEND /y',
    'never closed',
  ].join('\n'));
  assert.strictEqual(thought, 'I should eat.');
  assert.deepStrictEqual(commands.map((c) => c.verb), ['EAT', 'WRITE', 'APPEND']);
  assert.strictEqual(commands[0].arg, '2');
  assert.strictEqual(commands[1].body, 'SAY not a command inside a file\n');
  assert.match(commands[2].error, /no END/);
});

test('a mock generation runs, people die, the year advances, and it replays exactly', async () => {
  const { createWorld, LIFE_TICKS } = await load('world.js');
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
  assert.strictEqual(a.w.tick, 2 * LIFE_TICKS);
  assert.ok(a.y0.people.every((p) => p.died));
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
