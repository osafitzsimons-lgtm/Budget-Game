/** Turns Khmer text from the recogniser back into the spelling used on the cards. */
import { normalise, sounds } from './khmer';
import { decksFor } from './phrases';

let lexicon: [string, string][] | undefined;
const EXTRA: [string, string][] = [['បាទ', 'baat'], ['ចាស', 'chaa'], ['ខ្ញុំ', "k'nyom"], ['បង', 'bong'], ['អូន', 'oun'], ['ទេ', 'te'], ['បាន', 'baan'], ['ទៅ', 'tov'], ['ហើយ', 'haey']];
const SPELL: Record<string, string> = { q: '', c: 'ch', ch: 'chh' };

function words(): [string, string][] {
  if (lexicon) return lexicon;
  const map = new Map(EXTRA);
  for (const d of decksFor({ me: 'bong', gender: 'm' })) for (const ph of d.phrases) for (const c of ph.chunks) map.set(normalise(c.kh), c.say);
  lexicon = [...map].sort((a, b) => b[0].length - a[0].length);
  return lexicon;
}

export function romanise(text: string): string {
  const out: string[] = [];
  let unknown = '';
  const flush = () => {
    if (unknown) out.push(sounds(unknown).map((s) => SPELL[s.s] ?? s.s.replace('~', '')).join(''));
    unknown = '';
  };
  let rest = normalise(text);
  while (rest) {
    const hit = words().find(([kh]) => rest.startsWith(kh));
    if (hit) {
      flush();
      out.push(hit[1]);
      rest = rest.slice(hit[0].length);
    } else {
      unknown += rest[0];
      rest = rest.slice(1);
    }
  }
  flush();
  return out.filter(Boolean).join(' ');
}
