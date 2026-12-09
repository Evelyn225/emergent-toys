// TIDE: the island machine's language. A small stack machine that runs program
// source directly, so the text on the disk is the program. A word it does not
// know is not a parse error: it becomes a BAD instruction that fails only when
// execution reaches it, so a garbled copy of a program still runs up to the
// garbled part.
//
// Programs can compute, harvest and talk to the core. They cannot touch files:
// only people write the disk.
//
// Pure and environment-free: the world (or a browser page) supplies a host.

export const MAX_STACK = 64;
export const MAX_CALL_DEPTH = 32;
export const MEMORY_CELLS = 16;
// Cells from KEPT_FROM up keep their values between runs of the same program
// file (the host saves and restores them); the rest start at 0 every run.
export const KEPT_FROM = 8;
export const MAX_OUTPUT = 600;

// Gas per instruction. Anything not listed costs 1.
export const GAS_COST = {
  HARVEST: 5,
  CORE: 40,
  PAINT: 2,
};

// Words that consume the following token as their argument.
const TAKES_LABEL = new Set(['JMP', 'JZ', 'JNZ', 'CALL']);
const TAKES_NAME = new Set(['SENSE']);
const TAKES_STRING = new Set(['SHOW']);

export const SENSE_NAMES = ['TICK', 'SEASON', 'YEAR', 'STORE', 'ENERGY', 'DEPTH'];

export const WORDS = [
  'DUP', 'DROP', 'SWAP', 'OVER', 'ROT',
  'ADD', 'SUB', 'MUL', 'DIV', 'MOD',
  'EQ', 'LT', 'GT', 'NOT', 'AND', 'OR',
  'JMP', 'JZ', 'JNZ', 'CALL', 'RET', 'HALT',
  'LOAD', 'STORE',
  'PRINT', 'EMIT', 'SHOW',
  'SENSE', 'RAND', 'HARVEST', 'CORE', 'PAINT',
];
const WORD_SET = new Set(WORDS);

export class VMError extends Error {}

function stripComment(line) {
  let inStr = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') inStr = !inStr;
    else if (c === ';' && !inStr) return line.slice(0, i);
  }
  return line;
}

// Split one comment-free line into raw tokens. Quoted strings stay whole;
// an unterminated quote yields a BAD token rather than throwing.
function tokenizeLine(line) {
  const out = [];
  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '"') {
      const end = line.indexOf('"', i + 1);
      if (end === -1) { out.push({ kind: 'bad', text: line.slice(i) }); break; }
      out.push({ kind: 'str', text: line.slice(i + 1, end) });
      i = end + 1;
      continue;
    }
    let j = i;
    while (j < line.length && !/[\s"]/.test(line[j])) j++;
    out.push({ kind: 'raw', text: line.slice(i, j) });
    i = j;
  }
  return out;
}

// Compile source into a flat instruction list plus a label table.
// Never throws: anything unrecognisable becomes { op: 'BAD' }.
export function compile(src) {
  const code = [];
  const labels = Object.create(null);
  const lines = String(src).split('\n');
  for (let n = 0; n < lines.length; n++) {
    const toks = tokenizeLine(stripComment(lines[n]));
    for (let k = 0; k < toks.length; k++) {
      const tok = toks[k];
      const line = n + 1;
      if (tok.kind === 'bad') { code.push({ op: 'BAD', text: tok.text, line }); continue; }
      if (tok.kind === 'str') { code.push({ op: 'BAD', text: '"' + tok.text + '"', line }); continue; }
      const text = tok.text;
      if (/^-?\d+$/.test(text)) { code.push({ op: 'PUSH', value: Number(text) | 0, line }); continue; }
      if (/^[A-Za-z_][A-Za-z0-9_]*:$/.test(text)) {
        const name = text.slice(0, -1).toUpperCase();
        if (!(name in labels)) labels[name] = code.length;
        continue;
      }
      const word = text.toUpperCase();
      if (!WORD_SET.has(word)) { code.push({ op: 'BAD', text, line }); continue; }
      if (TAKES_LABEL.has(word) || TAKES_NAME.has(word) || TAKES_STRING.has(word)) {
        const arg = toks[k + 1];
        k++;
        if (!arg) { code.push({ op: 'BAD', text: word + ' (missing argument)', line }); continue; }
        if (TAKES_STRING.has(word)) {
          if (arg.kind !== 'str') { code.push({ op: 'BAD', text: word + ' ' + arg.text, line }); continue; }
          code.push({ op: word, arg: arg.text, line });
        } else {
          if (arg.kind !== 'raw') { code.push({ op: 'BAD', text: word + ' ' + arg.text, line }); continue; }
          code.push({ op: word, arg: arg.text.toUpperCase(), line });
        }
        continue;
      }
      code.push({ op: word, line });
    }
  }
  return { code, labels };
}

function popcount8(x) {
  x &= 255;
  let c = 0;
  while (x) { c += x & 1; x >>= 1; }
  return c;
}
export { popcount8 };

// Run a program.
//   host: {
//     sense(name) -> int
//     harvest(guess, field) -> int
//     core(n) -> int
//     rand(n) -> int in [0, n)
//     fs: { read(path) -> string|null, write(path, string), erase(path) }
//   }
// kept: the values of cells KEPT_FROM and up from the last run, if any.
// Returns { ok, error, output, gas, steps, kept }.
export function run(src, host, { gasLimit = 2000, kept = [] } = {}) {
  const { code, labels } = compile(src);
  const stack = [];
  const calls = [];
  const mem = new Array(MEMORY_CELLS).fill(0);
  kept.slice(0, MEMORY_CELLS - KEPT_FROM).forEach((v, i) => { mem[KEPT_FROM + i] = v | 0; });
  let output = '';
  let gas = 0;
  let pc = 0;
  let steps = 0;

  const out = (s) => {
    if (output.length < MAX_OUTPUT) output += s;
  };
  const pop = (ins) => {
    if (!stack.length) throw new VMError(`stack empty at ${ins.op} (line ${ins.line})`);
    return stack.pop();
  };
  const push = (v, ins) => {
    if (stack.length >= MAX_STACK) throw new VMError(`stack overflow at ${ins.op} (line ${ins.line})`);
    stack.push(v | 0);
  };
  const jump = (ins) => {
    if (!(ins.arg in labels)) throw new VMError(`no label ${ins.arg} (line ${ins.line})`);
    pc = labels[ins.arg];
  };

  try {
    while (pc < code.length) {
      const ins = code[pc++];
      steps++;
      gas += GAS_COST[ins.op] || 1;
      if (gas > gasLimit) throw new VMError(`out of gas after ${steps} steps`);
      switch (ins.op) {
        case 'PUSH': push(ins.value, ins); break;
        case 'DUP': { const a = pop(ins); push(a, ins); push(a, ins); break; }
        case 'DROP': pop(ins); break;
        case 'SWAP': { const b = pop(ins), a = pop(ins); push(b, ins); push(a, ins); break; }
        case 'OVER': { const b = pop(ins), a = pop(ins); push(a, ins); push(b, ins); push(a, ins); break; }
        case 'ROT': { const c = pop(ins), b = pop(ins), a = pop(ins); push(b, ins); push(c, ins); push(a, ins); break; }
        case 'ADD': { const b = pop(ins), a = pop(ins); push(a + b, ins); break; }
        case 'SUB': { const b = pop(ins), a = pop(ins); push(a - b, ins); break; }
        case 'MUL': { const b = pop(ins), a = pop(ins); push(Math.imul(a, b), ins); break; }
        case 'DIV':
        case 'MOD': {
          const b = pop(ins), a = pop(ins);
          if (b === 0) throw new VMError(`divide by zero (line ${ins.line})`);
          push(ins.op === 'DIV' ? Math.trunc(a / b) : a % b, ins);
          break;
        }
        case 'EQ': { const b = pop(ins), a = pop(ins); push(a === b ? 1 : 0, ins); break; }
        case 'LT': { const b = pop(ins), a = pop(ins); push(a < b ? 1 : 0, ins); break; }
        case 'GT': { const b = pop(ins), a = pop(ins); push(a > b ? 1 : 0, ins); break; }
        case 'NOT': push(pop(ins) === 0 ? 1 : 0, ins); break;
        case 'AND': { const b = pop(ins), a = pop(ins); push(a & b, ins); break; }
        case 'OR': { const b = pop(ins), a = pop(ins); push(a | b, ins); break; }
        case 'JMP': jump(ins); break;
        case 'JZ': if (pop(ins) === 0) jump(ins); break;
        case 'JNZ': if (pop(ins) !== 0) jump(ins); break;
        case 'CALL':
          if (calls.length >= MAX_CALL_DEPTH) throw new VMError(`calls nested too deep (line ${ins.line})`);
          calls.push(pc);
          jump(ins);
          break;
        case 'RET':
          if (!calls.length) throw new VMError(`RET with nowhere to return (line ${ins.line})`);
          pc = calls.pop();
          break;
        case 'HALT': pc = code.length; break;
        case 'LOAD': {
          const a = pop(ins);
          if (a < 0 || a >= MEMORY_CELLS) throw new VMError(`no memory cell ${a} (line ${ins.line})`);
          push(mem[a], ins);
          break;
        }
        case 'STORE': {
          const a = pop(ins), v = pop(ins);
          if (a < 0 || a >= MEMORY_CELLS) throw new VMError(`no memory cell ${a} (line ${ins.line})`);
          mem[a] = v | 0;
          break;
        }
        case 'PRINT': out(String(pop(ins)) + ' '); break;
        case 'EMIT': {
          const c = pop(ins) & 127;
          out(c === 10 || (c >= 32 && c < 127) ? String.fromCharCode(c) : '?');
          break;
        }
        case 'SHOW': out(ins.arg + '\n'); break;
        case 'SENSE':
          if (!SENSE_NAMES.includes(ins.arg)) throw new VMError(`cannot sense ${ins.arg} (line ${ins.line})`);
          push(host.sense(ins.arg), ins);
          break;
        case 'RAND': {
          const n = pop(ins);
          if (n <= 0) throw new VMError(`RAND needs a positive number (line ${ins.line})`);
          push(host.rand(n), ins);
          break;
        }
        case 'HARVEST': { const f = pop(ins), g = pop(ins); push(host.harvest(g, f), ins); break; }
        case 'CORE': push(host.core(pop(ins)), ins); break;
        case 'PAINT': {
          const c = pop(ins), y = pop(ins), x = pop(ins);
          if (!host.paint) throw new VMError(`there is no wall here (line ${ins.line})`);
          host.paint(x, y, c, ins.line);
          break;
        }
        case 'BAD':
          throw new VMError(`cannot understand "${ins.text}" (line ${ins.line})`);
        default:
          throw new VMError(`unknown instruction ${ins.op}`);
      }
    }
    return { ok: true, error: null, output, gas, steps, kept: mem.slice(KEPT_FROM) };
  } catch (err) {
    if (!(err instanceof VMError)) throw err;
    return { ok: false, error: err.message, output, gas, steps, kept: mem.slice(KEPT_FROM) };
  }
}
