// Bitrot Island's live endpoint.
//
//   GET  /api/bitrot.js            the island as it is now
//   GET  /api/bitrot.js?year=N     a finished year, in full (the dig)
//   POST /api/bitrot.js            advance one tick; streams progress as
//                               server-sent events. Needs the x-bitrot-key
//                               header to match BITROT_ADMIN_KEY.
//   POST ?action=cap / ?action=reset   keeper only: set the spending cap,
//                               or start the island over.
//
// Environment: BITROT_OPENAI_API_KEY, BITROT_ADMIN_KEY, and optionally
// BITROT_MODEL, BITROT_MONTHLY_USD (default 1.5), BITROT_PEOPLE (3),
// BITROT_MAX_EFFORT (low). Storage: a connected Vercel Blob store.
import crypto from 'node:crypto';
import { makeStore } from '../island/store.js';
import { advance, loadState, publicView, settingsFromEnv, setCap, reset, yearKey, Busy, Asleep } from '../island/live.js';
import { openaiThinker, mockThinker } from '../island/providers.js';

export const config = { maxDuration: 60 };

function keyMatches(given) {
  const want = process.env.BITROT_ADMIN_KEY;
  if (!want || typeof given !== 'string') return false;
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(want).digest();
  return crypto.timingSafeEqual(a, b);
}

function send(res, event) {
  if (!res.destroyed) res.write(`data: ${JSON.stringify(event)}\n\n`);
}

export default async function handler(req, res) {
  const settings = settingsFromEnv();
  res.setHeader('Cache-Control', 'no-store');
  let store;
  try {
    store = await makeStore();
  } catch (err) {
    return res.status(503).json({ error: err.message });
  }

  if (req.method === 'GET') {
    try {
      const year = req.query?.year;
      if (year !== undefined) {
        const y = Number(year);
        if (!Number.isInteger(y) || y < 0) return res.status(400).json({ error: 'year must be a whole number' });
        const { state } = await loadState(store);
        const r = state && y < state.world.year ? await store.read(yearKey(y, state.run)) : null;
        if (!r) return res.status(404).json({ error: `no year ${y} yet` });
        res.setHeader('Content-Type', 'application/json');
        return res.status(200).send(r.text);
      }
      const { state } = await loadState(store);
      return res.status(200).json(publicView(state, settings));
    } catch (err) {
      console.error('bitrot read failed:', err);
      return res.status(500).json({ error: 'could not read the island' });
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
  if (!process.env.BITROT_ADMIN_KEY) return res.status(503).json({ error: 'BITROT_ADMIN_KEY is not set, so no one can advance the island' });
  if (!keyMatches(req.headers['x-bitrot-key'])) return res.status(401).json({ error: 'wrong key' });

  // POST ?action=cap with { usd: number | null }: the keeper sets the month's
  // spending cap, or removes it.
  if (req.query?.action === 'cap') {
    try {
      const usd = req.body?.usd === null ? null : Number(req.body?.usd);
      const state = await setCap(store, usd, settings);
      return res.status(200).json(publicView(state, settings));
    } catch (err) {
      return res.status(err instanceof Busy ? 409 : 400).json({ error: err.message });
    }
  }
  // POST ?action=reset: the keeper starts the island over.
  if (req.query?.action === 'reset') {
    try {
      const state = await reset(store, settings);
      return res.status(200).json(publicView(state, settings));
    } catch (err) {
      return res.status(err instanceof Busy ? 409 : 500).json({ error: err.message });
    }
  }
  if (!process.env.BITROT_OPENAI_API_KEY && process.env.VERCEL) return res.status(503).json({ error: 'BITROT_OPENAI_API_KEY is not set' });

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  try {
    // BITROT_THINKER=mock swaps in the scripted islander for local testing.
    // Never on Vercel, so a stray variable can't fake a live island.
    const think = process.env.BITROT_THINKER === 'mock' && !process.env.VERCEL
      ? mockThinker()
      : await openaiThinker({
        models: [settings.model],
        apiKey: process.env.BITROT_OPENAI_API_KEY,
        maxEffort: settings.maxEffort,
        maxOutput: settings.maxOutput,
        timeoutMs: 45000,
        maxRetries: 0,
      });
    const state = await advance(store, { think, settings, emit: (e) => send(res, e) });
    send(res, { type: 'state', view: publicView(state, settings) });
  } catch (err) {
    if (!(err instanceof Busy) && !(err instanceof Asleep)) console.error('bitrot tick failed:', err);
    send(res, { type: 'error', message: err.message, asleep: err instanceof Asleep, busy: err instanceof Busy });
  }
  res.end();
}
