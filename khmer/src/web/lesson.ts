/** Plans a Learn lesson: meet a word, pick its meaning, type it with help, then type it from memory. */
import type { Colour } from '../shared/khmer';
import { soundOf, type Deck, type Phrase } from '../shared/phrases';
import type { Memory } from './memory';

export type Kind = 'meet' | 'pick' | 'type' | 'recall' | 'quiz';
export interface Step {
  kind: Kind;
  phrase: Phrase;
  /** Meanings to choose from, for "pick". */
  options?: Phrase[];
  /** Another go at something missed earlier in the lesson. */
  again?: number;
  result?: Colour | 'seen';
}

export const NEW_PER_LESSON = 4;
const REVIEWS = 4;
const MAX_REPEATS = 2;

export function shuffle<T>(list: T[], random: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The right meaning and three wrong ones, words with words and lines with lines. */
export function optionsFor(target: Phrase, pool: Phrase[], random: () => number): Phrase[] {
  const wrong: Phrase[] = [];
  for (const ph of [...shuffle(pool.filter((x) => !!x.word === !!target.word), random), ...shuffle(pool, random)]) {
    if (wrong.length === 3) break;
    if (![target, ...wrong].some((x) => x.en === ph.en || soundOf(x) === soundOf(ph))) wrong.push(ph);
  }
  return shuffle([target, ...wrong], random);
}

interface Plan {
  decks: Deck[];
  /** Everything there is, for wrong answers when a deck is too small. */
  all: Phrase[];
  learn: Record<string, Memory>;
  now: number;
  /** Teach these from scratch even if they've been learned before. */
  reteach?: boolean;
  random?: () => number;
}

export function buildLesson({ decks, all, learn, now, reteach, random = Math.random }: Plan): Step[] {
  const pool = decks.flatMap((d) => d.phrases);
  const seen = pool.filter((ph) => learn[ph.id]).sort((a, b) => learn[a.id].due - learn[b.id].due);
  // Learnt words are checked in the quiz, where there are no hints. They only show up here if nothing else is left.
  const learning = seen.filter((ph) => !learn[ph.id].learnt);
  const known = learning.length ? learning : seen;
  const fresh = (reteach ? pool : pool.filter((ph) => !learn[ph.id])).slice(0, NEW_PER_LESSON);
  const due = reteach ? [] : known.filter((ph) => learn[ph.id].due <= now);
  // Nothing new left: a pure memory test, starting with whatever is closest to being forgotten.
  const reviews = fresh.length ? (learning.length ? due.slice(0, REVIEWS) : []) : known.slice(0, REVIEWS * 2);

  const wrongs = pool.length >= 8 ? pool : all;
  const steps: Step[] = reviews.map((phrase) => ({ kind: 'recall', phrase }));
  for (let i = 0; i < fresh.length; i += 2) {
    const pair = fresh.slice(i, i + 2);
    steps.push(...pair.map((phrase): Step => ({ kind: 'meet', phrase })));
    steps.push(...pair.map((phrase): Step => ({ kind: 'pick', phrase, options: optionsFor(phrase, wrongs, random) })));
    steps.push(...pair.map((phrase): Step => ({ kind: 'type', phrase })));
  }
  // Mixed up, and starting with the first pair, so nothing is recalled straight after being typed.
  steps.push(...[...shuffle(fresh.slice(0, 2), random), ...shuffle(fresh.slice(2), random)].map((phrase): Step => ({ kind: 'recall', phrase })));
  return steps;
}

/** Marks a step, and brings a missed one back a few steps later. */
export function answer(steps: Step[], at: number, result: Colour | 'seen'): Step[] {
  const step = steps[at];
  const next = steps.map((s, i) => (i === at ? { ...s, result } : s));
  if (result === 'green' || result === 'seen' || (step.again ?? 0) >= MAX_REPEATS) return next;
  next.splice(Math.min(at + 3, next.length), 0, { kind: step.kind, phrase: step.phrase, options: step.options, again: (step.again ?? 0) + 1 });
  return next;
}

/** How each phrase ended up: the last time it was typed from memory. */
export function results(steps: Step[]): { phrase: Phrase; colour: Colour }[] {
  const last = new Map<string, { phrase: Phrase; colour: Colour }>();
  for (const s of steps) if (s.kind === 'recall' && s.result && s.result !== 'seen') last.set(s.phrase.id, { phrase: s.phrase, colour: s.result });
  return [...last.values()];
}
