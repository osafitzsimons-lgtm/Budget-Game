/** The cards are sounded out in English letters. These are the spellings an English reader gets wrong. */
import type { Phrase } from './phrases';

const TIPS: [RegExp, string][] = [
  [/ph/, '"ph" is a p with a puff of air, never an f.'],
  [/th/, '"th" is a t with a puff of air, never "the".'],
  [/eu/, '"eu" is "oo" said with your lips spread wide.'],
  [/chh/, '"chh" is "ch" with a puff of air.'],
  [/[oa]v(?![a-z])/, '"ov" and "av" slide into a w: "oh-w", "ah-w".'],
];

/** The one tip that matters most for this phrase, if any. */
export function spellingTip(phrase: Phrase): string | undefined {
  const words = phrase.chunks.map((c) => c.say);
  return TIPS.find(([trap]) => words.some((w) => trap.test(w)))?.[1];
}
