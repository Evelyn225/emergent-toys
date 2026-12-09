// The chronicle: once a year, one model call turns the year's record into a
// short story for the people watching. The islanders never see it.

export const CHRONICLER = { name: 'the chronicler', effort: 'low', temperature: 0.8 };
const MAX_LINES = 140;
const MAX_CHARS = 1500;

const SYSTEM = `You keep the chronicle of a small island where a few people live, farm, steal, write and die. Each year you write one short entry for the people who watch the island from outside.

Write 80 to 150 words, in the past tense, in plain words. Be concrete: use names, and say what people did to each other, who died and how, and what was written, kept, lost or painted. Pick the two or three things that matter most and tell them well; don't list everything. Notice what someone wanted and whether they got it. Dry or wry is fine. No grand words about destiny, legacy or the great cycle. No headings, no lists, no title.

Only tell what is in the record. Don't invent events.`;

const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 3)}...` : s);

// The year as plain lines, with the busywork counted rather than listed.
export function digestYear(layer) {
  const L = [];
  L.push(`Year ${layer.year}.`);
  L.push('');
  L.push('The people:');
  for (const p of layer.people) {
    const age = layer.year - p.bornYear + 1;
    const fate = p.died ? `died of ${p.died.cause} on tick ${p.died.tick}` : 'alive at the end of the year';
    L.push(`- ${p.name}, ${age === 1 ? 'born this year' : `in their ${age} year`}, ${fate}. ${p.personality} Secretly wanted ${p.drive}.`);
  }
  L.push('');
  L.push('What happened (tick: event):');
  const fed = {};
  let misses = 0;
  let runs = 0;
  const lines = [];
  for (const e of layer.events) {
    const t = ((e.tick - 1) % 16) + 1;
    switch (e.type) {
      case 'harvest': { const who = e.by || 'a program running by itself, for the store'; fed[who] = (fed[who] || 0) + 1; break; }
      case 'miss': misses++; break;
      case 'run': runs++; break;
      case 'birth': lines.push(`${t}: ${e.who} was born`); break;
      case 'say': lines.push(`${t}: ${e.by} said "${clip(e.text, 160)}"`); break;
      case 'whisper': lines.push(`${t}: ${e.by} whispered to ${e.to}: "${clip(e.text, 160)}"`); break;
      case 'steal': lines.push(`${t}: ${e.by} stole ${e.amount} energy from ${e.from}${e.seen ? ', and everyone saw' : ', unseen'}`); break;
      case 'caught': lines.push(`${t}: ${e.by} was caught trying to steal from ${e.from}`); break;
      case 'give': lines.push(`${t}: ${e.by} gave ${e.to} ${e.amount} energy`); break;
      case 'eat': lines.push(`${t}: ${e.by} ate ${e.amount} from the store`); break;
      case 'write': lines.push(`${t}: ${e.by} wrote ${e.path}`); break;
      case 'delete': lines.push(`${t}: ${e.by} deleted ${e.path}`); break;
      case 'daemon': lines.push(`${t}: ${e.by} set ${e.path} running by itself`); break;
      case 'kill': lines.push(`${t}: ${e.by} stopped ${e.path}`); break;
      case 'death': lines.push(`${t}: ${e.who} died of ${e.cause}`); break;
      case 'paint': lines.push(`${t}: ${e.by || e.path} ${e.words ? `wrote "${e.words}" on the wall` : `painted ${e.shape ? `a ${e.shape}` : `${e.squares} squares`} on the wall`}`); break;
      case 'core': lines.push(`${t}: the core said "${e.word}"`); break;
      case 'core-layer': lines.push(`${t}: the core finished a sentence`); break;
      case 'lost': lines.push(`end of year: these files were lost because nobody rewrote them: ${e.files.join(', ')}`); break;
      default: break;
    }
  }
  if (lines.length > MAX_LINES) {
    const cut = lines.length - MAX_LINES;
    lines.splice(MAX_LINES / 2, cut, `(${cut} more events)`);
  }
  L.push(...(lines.length ? lines : ['(nothing but farming)']));
  L.push('');
  const fedText = Object.entries(fed).map(([who, n]) => `${who} ${n}`).join(', ');
  L.push(`Farming: ${fedText ? `right guesses fed ${fedText}` : 'no one guessed right all year'}; ${misses} wrong guesses; programs run ${runs} times.`);
  return L.join('\n');
}

export function chronicleRequest(layer, earlier = []) {
  const before = earlier.slice(-2).map((c) => `Year ${c.year}: ${c.text}`).join('\n\n');
  const content = `${before ? `The chronicle so far (latest years):\n\n${before}\n\n---\n\n` : ''}The record of this year:\n\n${digestYear(layer)}\n\nWrite the entry for year ${layer.year}.`;
  return { system: SYSTEM, messages: [{ role: 'user', content }] };
}

export function cleanChronicle(text) {
  const t = String(text || '').trim().replace(/^#+\s.*\n+/, '');
  return t.length > MAX_CHARS ? `${t.slice(0, MAX_CHARS - 3)}...` : t;
}
