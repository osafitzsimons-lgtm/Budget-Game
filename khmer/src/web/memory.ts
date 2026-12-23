/**
 * What you can recall with nothing to go on: when to check it again, which words count as learnt,
 * and how likely you are to remember each one right now.
 */
import type { Colour } from '../shared/khmer';
import type { Deck, Phrase } from '../shared/phrases';
import { shuffle } from './lesson';
import { DAY, record, update, WAIT, type ItemProgress } from './rounds';

export interface Memory extends ItemProgress {
  /** Last time you tried to recall it. */
  at?: number;
  /** When you passed the quiz on it. Missing it later takes this away again. */
  learnt?: number;
}
type Memories = Record<string, Memory>;

/** Recalled outside the quiz: typed in a lesson, or said out loud with the words hidden. */
export function recalled(learn: Memories, id: string, colour: Colour, now: number, first: boolean): Memories {
  const next = record(learn, id, colour, now, first)[id];
  if (!next || next === learn[id]) return learn;
  const kept = first && colour === 'green' && learn[id]?.learnt;
  return { ...learn, [id]: { ...next, level: first && colour !== 'green' ? Math.min(1, next.level) : next.level, at: now, ...(kept ? { learnt: kept } : {}) } };
}

/** Knowing it cold, before the app ever taught it, says more than passing just after a lesson. */
const COLD = 3;

export function quizzed(learn: Memories, id: string, colour: Colour, now: number): Memories {
  const prev = learn[id];
  if (colour === 'green') {
    // However recently you saw it, the next check is at least a day away: that's what makes it stick.
    const level = prev ? Math.max(2, update(prev, 'green', now).level) : COLD;
    return { ...learn, [id]: { level, due: now + WAIT[level], last: 'green', at: now, learnt: prev?.learnt ?? now } };
  }
  // Never been taught it: leave it that way, so Learn starts from the beginning.
  if (!prev) return learn;
  return { ...learn, [id]: { level: Math.max(0, Math.min(1, prev.level - 1)), due: now, last: colour, at: now } };
}

/** Days until the odds of recalling it fall to 90%, by level. Each check comes just before that. */
const STABLE = [0.05, 0.5, 1.5, 4, 9, 20, 45, 95, 190];
/** Right after a try, by how it went. */
const START: Record<Colour, number> = { green: 0.99, yellow: 0.7, red: 0.35 };

/** The odds, 0 to 1, that you'd recall it now. It falls quickly at first, then slowly (the FSRS forgetting curve). */
export function odds(m: Memory | undefined, now: number): number | undefined {
  if (!m) return undefined;
  const level = Math.min(m.level, STABLE.length - 1);
  const at = m.at ?? m.due - (m.last === 'green' ? WAIT[level] : 0);
  const days = Math.max(0, now - at) / DAY;
  return START[m.last] * (1 + ((19 / 81) * days) / STABLE[level]) ** -0.5;
}

export const QUIZ_SIZE = 10;

/** Learnt words that are due a check, then what you've been learning, then things you may already know. */
export function buildQuiz(decks: Deck[], learn: Memories, now: number, random: () => number = Math.random): Phrase[] {
  const all = decks.flatMap((d) => d.phrases);
  const seen = all.filter((ph) => learn[ph.id]).sort((a, b) => learn[a.id].due - learn[b.id].due);
  const checks = seen.filter((ph) => learn[ph.id].learnt && learn[ph.id].due <= now);
  const learning = seen.filter((ph) => !learn[ph.id].learnt);
  const fresh = all.filter((ph) => !learn[ph.id]);
  const quiz = [...checks, ...learning, ...(decks.length > 1 ? shuffle(fresh, random) : fresh)].slice(0, QUIZ_SIZE);
  return quiz.length ? quiz : seen.slice(0, QUIZ_SIZE);
}

/** "in 3 days", for when a word is checked next. */
export function until(due: number, now: number): string {
  const hours = (due - now) / (60 * 60_000);
  if (hours <= 0) return 'now';
  if (hours < 1) return 'within the hour';
  if (hours < 20) return `in ${Math.round(hours)} hour${Math.round(hours) === 1 ? '' : 's'}`;
  const days = Math.round(hours / 24) || 1;
  return days === 1 ? 'in a day' : `in ${days} days`;
}
