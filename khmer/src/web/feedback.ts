import { romanise } from '../shared/romanise';
import type { Heard, Outcome } from './listen';

const GREEN = ['Got it', "That's it", 'Perfect', 'Clear as day'];

/** What to tell the player, in one or two short lines. */
export function feedback(h: Heard, tries: number): { title: string; detail?: string } {
  const heardAs = h.transcript ? romanise(h.transcript) : '';
  if (h.colour === 'green') return { title: GREEN[(tries + h.phrase.id.length) % GREEN.length] };
  if (h.colour === 'yellow') {
    const weak = h.phrase.chunks.filter((_, i) => h.chunkColours[i] !== 'green').map((c) => c.say);
    if (heardAs && weak.length && weak.length < h.phrase.chunks.length) return { title: 'Close', detail: `Work on “${weak.join(' … ')}”. I heard “${heardAs}”.` };
    if (heardAs) return { title: 'Close', detail: `I heard “${heardAs}”.` };
    if (weak.length < h.phrase.chunks.length) return { title: 'Close', detail: `Work on “${weak.join(' … ')}”.` };
    return { title: 'Close', detail: 'Say it once more, slower and clearer.' };
  }
  if (heardAs) return { title: "I didn't get that", detail: `I heard “${heardAs}”.` };
  return { title: "I didn't get that", detail: 'Listen to it once, then copy the rhythm.' };
}

export function nonResult(o: Outcome): string | null {
  if (o.kind === 'silence') return "I didn't hear anything. Hold the phone closer and try again.";
  if (o.kind === 'problem') return o.message;
  return null;
}
