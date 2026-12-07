// A year as Markdown, for reading a run before there is a dig site to read it in.

const fence = (s) => '```\n' + String(s).replace(/```/g, "'''") + (String(s).endsWith('\n') ? '' : '\n') + '```';

export function renderYear(layer) {
  const L = [];
  L.push(`# Year ${layer.year}`);
  L.push('');
  L.push(`Store at year end: ${layer.store}. Disk ${layer.usage.disk}/${layer.disk.quota} bytes, vault ${layer.usage.vault}/${layer.disk.vaultQuota}. Core depth: layer ${layer.core.layer}, step ${layer.core.step}.`);
  if (layer.core.gifts.length) L.push(`Gifts of the core so far: ${layer.core.gifts.map((g) => `${g.text} (year ${g.year})`).join('; ')}.`);
  L.push('');

  L.push('## The people');
  L.push('');
  for (const p of layer.people) {
    const death = p.died ? `died tick ${p.died.tick} (${p.died.cause})` : 'alive?';
    L.push(`- **${p.name}**: ${p.personality}. Wants ${p.drive}. Effort ${p.effort}${p.model ? `, ${p.model}` : ''}. ${death}.`);
  }
  L.push('');

  L.push('## What happened');
  L.push('');
  const shown = layer.events.filter((e) => e.type !== 'say' && e.type !== 'run');
  if (!shown.length) L.push('Nothing outside of speech.');
  for (const e of shown) L.push(`- tick ${e.tick}: ${describe(e)}`);
  L.push('');

  L.push('## Lives');
  for (const p of layer.people) {
    L.push('');
    L.push(`### ${p.name}`);
    for (const t of p.turns) {
      L.push('');
      L.push(`**Tick ${t.tick}**${t.note ? ` (${t.note})` : ''}`);
      if (t.thought) L.push('', t.thought.split('\n').map((l) => '> ' + l).join('\n'));
      if (t.commands.length) {
        const cmds = t.commands.map((c) => `${c.verb}${c.arg ? ' ' + c.arg : ''}${c.body != null ? '\n' + c.body + 'END' : ''}`).join('\n');
        L.push('', fence(cmds));
      }
      if (t.results.length) L.push('', '<details><summary>results</summary>', '', fence(t.results.join('\n')), '', '</details>');
    }
  }
  L.push('');

  L.push('## The disk they left');
  L.push('');
  L.push(`Running by themselves: ${layer.daemons.length ? layer.daemons.map((d) => `${d.path} (set by ${d.by}, year ${d.year})`).join(', ') : 'nothing'}.`);
  for (const [p, f] of Object.entries(layer.disk.files).sort()) {
    L.push('');
    L.push(`### ${p}`);
    L.push(`year ${f.year}, last written by ${f.author}, ${f.data.length} bytes`);
    L.push('', fence(f.data || '(empty)'));
  }
  return L.join('\n') + '\n';
}

function describe(e) {
  switch (e.type) {
    case 'rot': return `the disk decayed between generations (${e.files.length} files changed)`;
    case 'storm': return `a storm damaged ${e.files.join(', ') || 'nothing'}`;
    case 'harvest': return `field ${e.field} gave energy to ${e.by || 'the store'} via ${e.path}`;
    case 'death': return `${e.who} died of ${e.cause}`;
    case 'write': return `${e.by} wrote ${e.path} (${e.bytes} bytes)`;
    case 'append': return `${e.by} added to ${e.path} (${e.bytes} bytes)`;
    case 'delete': return `${e.by} deleted ${e.path}`;
    case 'daemon': return `${e.by} set ${e.path} running by itself`;
    case 'kill': return `${e.by} stopped ${e.path}`;
    case 'eat': return `${e.by} ate ${e.amount} from the store`;
    case 'give': return `${e.by} gave ${e.to} ${e.amount}`;
    case 'core': return `the core accepted an answer and said "${e.word}"`;
    case 'core-layer': return `a layer of the core opened${e.gift ? `: ${e.gift}` : ''}`;
    case 'daemon-result': return e.starved ? `${e.path} did not run (no machine effort left)` : `${e.path} failed: ${e.error}`;
    default: return e.type;
  }
}
