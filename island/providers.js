// How a person thinks. Node only: the browser never talks to a model.
//
// Diversity between people comes from three places: their personality and
// drive (in the system prompt), their `effort`, and their `temperature`.
// Current Claude models reject `temperature` outright (a 400), so for
// Anthropic only effort varies. OpenAI's reasoning models also reject it and
// take reasoning effort instead. Any OpenAI-compatible endpoint (a local
// model, a hosted open-weight model) gets the person's own temperature.

const MAX_TOKENS = 16000;

// USD per million tokens, for the spend guard. A model missing here is not
// counted, and the runner says so.
export const PRICES = {
  'claude-opus-5-5': { in: 4, out: 20, cacheRead: 0.2 },
  'claude-sonnet-5-5': { in: 2, out: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, cacheRead: 0.01 },
  // OpenAI list price after the July 2026 cut. Reasoning tokens bill as output.
  'gpt-5.6-terra': { in: 2, out: 12, cacheRead: 0.2 },
};

export function costOf(model, usage) {
  const p = PRICES[model];
  if (!p || !usage) return null;
  const cacheWrite = usage.cache_creation_input_tokens || 0;
  const cacheRead = usage.cache_read_input_tokens || 0;
  return ((usage.input_tokens || 0) * p.in + cacheWrite * p.in * 1.25 + cacheRead * p.cacheRead + (usage.output_tokens || 0) * p.out) / 1e6;
}

// Models with server-side refusal fallback on the Claude API.
const FALLBACK_MODELS = /^claude-(fable|opus-5|sonnet-5-5)/;

export async function anthropicThinker({ models }) {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic();
  return async (person, { system, messages }) => {
    const model = person.model || models[0];
    const params = {
      model,
      max_tokens: MAX_TOKENS,
      system,
      messages,
      output_config: { effort: person.effort },
      cache_control: { type: 'ephemeral' },
    };
    let res;
    if (FALLBACK_MODELS.test(model)) {
      res = await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
    } else {
      res = await client.messages.create(params);
    }
    if (res.stop_reason === 'refusal') {
      return { text: '', usage: res.usage, model: res.model, note: `refusal (${res.stop_details?.category ?? 'no category'})` };
    }
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
    return { text, usage: res.usage, model: res.model, note: res.stop_reason === 'max_tokens' ? 'cut off at max_tokens' : null };
  };
}

const EFFORT_ORDER = ['low', 'medium', 'high'];

// maxEffort caps how hard anyone thinks (reasoning tokens are the expensive
// part); maxOutput caps each reply; timeoutMs bounds a single call so one slow
// answer cannot hold a whole tick hostage.
export async function openaiThinker({ models, baseURL, apiKey, maxEffort = 'high', maxOutput = MAX_TOKENS, timeoutMs = 120000, maxRetries = 1 }) {
  const { OpenAI } = await import('openai');
  // Same key convention as the site's other OpenAI routes: a per-project
  // variable, falling back to the generic one. When neither is set, a
  // placeholder lets a credential-injecting proxy supply the real key.
  apiKey = apiKey || process.env.ISLAND_OPENAI_API_KEY || process.env.OPENAI_API_KEY || 'sk-placeholder';
  // Node's built-in fetch rather than the SDK's shim, so NODE_USE_ENV_PROXY=1
  // can route it through an HTTPS proxy when one is required.
  const opts = { apiKey, fetch: globalThis.fetch, timeout: timeoutMs, maxRetries };
  const cap = EFFORT_ORDER.indexOf(maxEffort);
  const client = new OpenAI(baseURL ? { ...opts, baseURL } : opts);
  return async (person, { system, messages }) => {
    const model = person.model || models[0];
    const params = { model, messages: [{ role: 'system', content: system }, ...messages] };
    // Reasoning models on OpenAI itself take effort, not temperature.
    if (!baseURL && /^(gpt-5|o\d)/.test(model)) {
      params.reasoning_effort = EFFORT_ORDER[Math.min(cap, Math.max(0, EFFORT_ORDER.indexOf(person.effort)))];
      params.max_completion_tokens = maxOutput;
    } else {
      params.temperature = person.temperature;
      params.max_tokens = 2000;
    }
    const res = await client.chat.completions.create(params);
    const u = res.usage || {};
    const cached = u.prompt_tokens_details?.cached_tokens || 0;
    const choice = res.choices?.[0];
    return {
      text: choice?.message?.content || '',
      // Same shape as Anthropic usage, so one costOf prices both.
      usage: {
        input_tokens: (u.prompt_tokens || 0) - cached,
        cache_read_input_tokens: cached,
        output_tokens: u.completion_tokens || 0,
      },
      model,
      note: choice?.finish_reason === 'length' ? 'cut off at max tokens' : null,
    };
  };
}

// A scripted islander for tests and dry runs. It reads the manual, writes a
// harvester, sometimes sets it running, keeps a few notes and talks a little.
// It is deliberately simple-minded and makes no use of what it reads.
export function mockThinker() {
  return async (person, { messages }) => {
    if (person.name === 'the chronicler') {
      return { text: 'Three people farmed and argued. Nothing was kept.', usage: null, model: 'mock' };
    }
    const last = messages[messages.length - 1].content;
    const turn = Number((/^Tick (\d+) of/m.exec(last) || [])[1] || Math.ceil(messages.length / 2));
    const energy = Number((/Your energy: (-?\d+)/.exec(last) || [])[1] || 0);
    const store = Number((/Shared store: (\d+)/.exec(last) || [])[1] || 0);
    const me = person.name.toLowerCase();
    const field = person.name.length % 2;
    const out = [`I am ${person.name}. Turn ${turn}.`];
    if (turn === 1) {
      out.push('LS /', 'READ /MANUAL.txt', `SAY I am ${person.name}. I will try field ${field}.`);
    } else if (turn === 2) {
      out.push(`WRITE /farm/${me}.td`, ...harvester(field), 'END', `RUN /farm/${me}.td`);
    } else if (turn === 3 && person.name.length % 2 === 0) {
      out.push(`DAEMON /farm/${me}.td`, `SAY My program on field ${field} now runs by itself. Eat from the store.`);
    } else if (turn === 5) {
      out.push(`WRITE /notes/${me}.txt`, `${person.name} was here. Field ${field} answers to searching.`, 'END');
    } else if (turn === 4) {
      out.push(`PAINT ${field * 8} ${field * 8}`, '4444', '4..4', '4444', 'END');
    } else if (turn === 7) {
      out.push('READ /core/echo', 'RUN /core/LISTEN.td');
    } else {
      out.push(`RUN /farm/${me}.td`);
    }
    if (energy <= 2 && store > 0) out.push(`EAT ${Math.min(3, store)}`);
    return { text: out.join('\n'), usage: null, model: 'mock' };
  };
}

function harvester(field) {
  return [
    '; a different guess every tick',
    `SENSE TICK 16 MOD ${field} HARVEST`,
    'DUP 0 EQ JNZ fed',
    'PRINT SHOW "away" HALT',
    'fed: DROP SHOW "fed" HALT',
  ];
}
