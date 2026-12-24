/** What the browser and the Worker say to each other, and how the online listener's numbers become colours. */
import type { Colour } from './khmer';

export interface Attempt {
  /** How sure the model is that the player said the same thing as the reference recording, 0 to 1. */
  score: number;
  /** The same for each word. Empty for a phrase that is a single word. */
  words: number[];
}

/** One entry for each phrase the player could have been saying. */
export type ListenResult = Record<string, Attempt>;

/** 16 kHz, 16-bit, mono: ten seconds. */
export const MAX_AUDIO_BYTES = 16000 * 2 * 10 + 44;

/**
 * Cut-offs, measured against this app's own recordings.
 *
 * Lines: real Khmer speakers scored .81-.90 (middle half) on the right phrase and .58-.66 on a wrong one.
 * Single words run lower: .73-.89 (middle 80%) when right and .55-.64 when wrong, in synthetic voices.
 */
export const LINE = { green: 0.8, yellow: 0.7 };
export const WORD = { green: 0.72, yellow: 0.64 };
/** The per-word scores are much rougher, so they only pick out which word to work on. */
const PART = { green: 0.55, yellow: 0.35 };
/** ...except that one word this weak stops a line going green: usually it was left out or swapped. */
const PART_MISSING = 0.3;
/**
 * Words the model can't pick out, so their scores are ignored. Measured live on 11 lines: "nah" scored
 * .14-.65 when it was said and .04-.42 when it was left out. Judging it held five correct lines at yellow.
 */
const UNHEARD = new Set(['nah']);

/** `says` is how each word of the phrase sounds, in the same order as `words`. */
export function grade({ score, words }: Attempt, says: string[] = []): { colour: Colour; chunkColours: Colour[] } {
  if (words.length < 2) {
    const colour = score >= WORD.green ? 'green' : score >= WORD.yellow ? 'yellow' : 'red';
    return { colour, chunkColours: [colour] };
  }
  if (score < LINE.yellow) return { colour: 'red', chunkColours: words.map(() => 'red') };
  const judged = (i: number) => !UNHEARD.has(says[i] ?? '');
  const weakest = Math.min(...words.filter((_, i) => judged(i)));
  if (score >= LINE.green && weakest >= PART_MISSING) return { colour: 'green', chunkColours: words.map(() => 'green') };
  return {
    colour: 'yellow',
    // Always mark the weakest word, so there's something to work on.
    chunkColours: words.map((w, i) => (!judged(i) ? 'green' : w < PART.yellow ? 'red' : w < PART.green || w === weakest ? 'yellow' : 'green')),
  };
}
