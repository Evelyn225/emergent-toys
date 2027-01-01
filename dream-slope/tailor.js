// The back room. The same sewing as everywhere else (closet.js says what there is to make), on a thread of its own, so that nothing waits for it
import { CUT, pack, unpack } from './closet.js';
import { blank } from './rider.js';
import { OUTFITS, BOARDS, CHARMS } from './wardrobe.js';

let sign = null; const font = () => sign ??= (async () => { const f = new FontFace('DreamSign', `url(${new URL('./DreamSign.woff2', import.meta.url)})`); await f.load(); self.fonts.add(f); return new OffscreenCanvas(1, 1).getContext('2d') !== null; })().catch(() => false); // there are words on some of them
self.onmessage = async ({ data }) => {
  if (data.blank) { blank(unpack(data.blank)); return; } // the board and the boots, which are the slowest of it and the same for everybody
  const w = [OUTFITS, BOARDS, CHARMS].map((l, i) => l.findIndex(q => q.name === data.names[i])); if (w.includes(-1)) throw new Error('a newer wardrobe than the page has');
  if (data.part === 'cloth') { const sheet = await font() ? OUTFITS[w[0]].paint().image.data : null; self.postMessage({ sheet }, sheet ? [sheet.buffer] : []); return; }
  const shape = pack(CUT[data.part](...w)); self.postMessage({ shape }, [shape.index.buffer, ...shape.parts.map(p => p[1].buffer)]);
};
