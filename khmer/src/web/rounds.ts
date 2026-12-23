/** Decides what to practise next: things you're about to forget, then new key words, then new lines. */
import type { Colour } from '../shared/khmer';
import type { Deck, Phrase } from '../shared/phrases';

export interface ItemProgress {
  /** 0 = just met it, 8 = solid. Goes up on green, down on red. */
  level: number;
  /** When to bring it back (ms). */
  due: number;
  last: Colour;
}

const MIN = 60_000;
export const DAY = 24 * 60 * MIN;
/** How long to leave it, by level. */
export const WAIT = [0, 10 * MIN, DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY, 75 * DAY, 150 * DAY];

export const ROUND_SIZE = 8;
const MAX_NEW = 5;
/** From this level you get the English only and have to remember the Khmer. */
export const FROM_MEMORY = 2;

export function update(prev: ItemProgress | undefined, result: Colour, now: number): ItemProgress {
  const level = prev?.level ?? 0;
  if (result === 'green') {
    // Practising something again before it's due keeps it fresh but doesn't race it up the ladder.
    const next = prev && prev.due > now && level >= FROM_MEMORY ? level : Math.min(WAIT.length - 1, level + 1);
    return { level: next, due: now + WAIT[next], last: result };
  }
  if (result === 'yellow') return { level: Math.min(level, 1), due: now + 5 * MIN, last: result };
  return { level: Math.max(0, level - 1), due: now, last: result };
}

export const RANK: Record<Colour, number> = { red: 0, yellow: 1, green: 2 };

/** The first try decides when a phrase comes back. Getting it on a later try only repairs a miss. */
export function record(items: Record<string, ItemProgress>, id: string, colour: Colour, now: number, first: boolean): Record<string, ItemProgress> {
  const prev = items[id];
  if (first) return { ...items, [id]: update(prev, colour, now) };
  if (!prev || RANK[colour] <= RANK[prev.last]) return items;
  return { ...items, [id]: { ...prev, level: Math.max(prev.level, colour === 'green' ? 1 : 0), last: colour } };
}

export function buildRound(decks: Deck[], items: Record<string, ItemProgress>, now: number, size = ROUND_SIZE): Phrase[] {
  const all = decks.flatMap((d) => d.phrases);
  const due = all.filter((ph) => items[ph.id] && items[ph.id].due <= now).sort((a, b) => items[a.id].due - items[b.id].due);
  const fresh = all.filter((ph) => !items[ph.id]);
  const later = all.filter((ph) => items[ph.id] && items[ph.id].due > now).sort((a, b) => items[a.id].due - items[b.id].due);

  const review = due.slice(0, Math.max(size - MAX_NEW, size - fresh.length));
  const picked = [...review, ...fresh.slice(0, size - review.length)];
  for (const ph of [...due.slice(review.length), ...later]) {
    if (picked.length >= size) break;
    picked.push(ph);
  }
  return picked;
}
