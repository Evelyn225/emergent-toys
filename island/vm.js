// TIDE: the island machine's language. A small stack machine that interprets
// program SOURCE directly, so the text on the disk is the program: when bit rot
// flips a character, the program changes with it. Corrupted words are not a
// parse failure; they become BAD instructions that only fail when execution
// reaches them, so a damaged program still runs up to its damage.
//
// Pure and environment-free: the world (or a browser page) supplies a host.

export const MAX_STACK = 64;
export const MAX_CALL_DEPTH = 32;
export const MEMORY_CELLS = 16;
export const MAX_OUTPUT = 600;

// Gas per instruction. Anything not listed costs 1.
export const GAS_COST = {
  HARVEST: 5,
  CORE: 40,
  OPEN: 2,
  GET: 2,
  PUT: 2,
  COPY: 4,
  ERASE: 2,
};

// Words that consume the following token as their argument.
const TAKES_LABEL = new Set(['JMP', 'JZ', 'JNZ', 'CALL']);
const TAKES_NAME = new Set(['SENSE']);
const TAKES_STRING = new Set(['OPEN', 'COPY', 'SHOW']);

export const SENSE_NAMES = ['TICK', 'SEASON', 'YEAR', 'STORM', 'STORE', 'ENERGY', 'DEPTH'];

export const WORDS = [
  'DUP', 'DROP', 'SWAP', 'OVER', 'ROT',
  'ADD', 'SUB', 'MUL', 'DIV', 'MOD',
  'EQ', 'LT', 'GT', 'NOT', 'AND', 'OR',
  'JMP', 'JZ', 'JNZ', 'CALL', 'RET', 'HALT',
  'LOAD', 'STORE',
  'PRINT', 'EMIT', 'SHOW',
  'SENSE', 'RAND', 'HARVEST', 'CORE',
  'OPEN', 'SIZE', 'GET', 'PUT', 'COPY', 'ERASE',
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
// Returns { ok, error, output, gas, steps }.
export function run(src, host, { gasLimit = 2000 } = {}) {
  const { code, labels } = compile(src);
  const stack = [];
  const calls = [];
  const mem = new Array(MEMORY_CELLS).fill(0);
  let output = '';
  let gas = 0;
  let pc = 0;
  let steps = 0;
  let file = null; // { path, data }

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
  const needFile = (ins) => {
    if (!file) throw new VMError(`${ins.op} with no file open (line ${ins.line})`);
    return file;
  };
  const flush = () => {
    if (file && file.dirty) {
      host.fs.write(file.path, file.data);
      file.dirty = false;
    }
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
        case 'OPEN': {
          flush();
          const data = host.fs.read(ins.arg);
          file = { path: ins.arg, data: data == null ? '' : data, dirty: false };
          break;
        }
        case 'SIZE': push(needFile(ins).data.length, ins); break;
        case 'GET': {
          const f = needFile(ins), i = pop(ins);
          push(i >= 0 && i < f.data.length ? f.data.charCodeAt(i) & 127 : -1, ins);
          break;
        }
        case 'PUT': {
          const f = needFile(ins), i = pop(ins), b = pop(ins) & 127;
          if (i < 0 || i > 4096) throw new VMError(`PUT position ${i} out of range (line ${ins.line})`);
          let d = f.data;
          if (i >= d.length) d = d + ' '.repeat(i - d.length + 1);
          f.data = d.slice(0, i) + String.fromCharCode(b) + d.slice(i + 1);
          f.dirty = true;
          break;
        }
        case 'COPY': {
          const f = needFile(ins);
          gas += Math.floor(f.data.length / 64);
          flush();
          host.fs.write(ins.arg, f.data);
          break;
        }
        case 'ERASE': {
          const f = needFile(ins);
          host.fs.erase(f.path);
          file = null;
          break;
        }
        case 'BAD':
          throw new VMError(`cannot understand "${ins.text}" (line ${ins.line})`);
        default:
          throw new VMError(`unknown instruction ${ins.op}`);
      }
    }
    flush();
    return { ok: true, error: null, output, gas, steps };
  } catch (err) {
    if (!(err instanceof VMError)) throw err;
    try { flush(); } catch (e) { if (!(e instanceof VMError)) throw e; }
    return { ok: false, error: err.message, output, gas, steps };
  }
}
