/** Short teaching notes, worked out from the words in a phrase. */
import { soundOf, type Phrase } from './phrases';

/** The cards are sounded out in English letters. These are the spellings an English reader gets wrong. */
const SPELLING: [RegExp, string][] = [
  [/ph/, '"ph" is a p with a puff of air, never an f.'],
  [/th/, '"th" is a t with a puff of air, never "the".'],
  [/eu/, '"eu" is "oo" said with your lips spread wide.'],
  [/chh/, '"chh" is "ch" with a puff of air.'],
  [/[oa]v(?![a-z])/, '"ov" and "av" slide into a w: "oh-w", "ah-w".'],
];

/** The one spelling that matters most for this phrase, if any. */
export function spellingTip(phrase: Phrase): string | undefined {
  const words = phrase.chunks.map((c) => c.say);
  return SPELLING.find(([trap]) => words.some((w) => trap.test(w)))?.[1];
}

/** How the line is put together. First match wins, so the more specific patterns come first. */
const GRAMMAR: [RegExp, string][] = [
  [/ haey reu nov$/, '"Haey reu nov" asks "yet?". Word for word it\'s "already or not yet".'],
  [/ baan te$/, '"Baan te" on the end asks "can I?" or "can you?".'],
  [/ men te$/, '"Men te" on the end means "right?".'],
  [/ leng te$/, '"Leng" means for fun, so this is "I only talk for play".'],
  [/\bot\b.* te$/, '"Not" comes in two parts: "ot" before the word, "te" after it.'],
  [/\bmin\b.* te$/, '"Not" comes in two parts: "min" before the word, "te" after it.'],
  [/ te$/, '"Te" on the end turns it into a yes or no question.'],
  [/^kom /, '"Kom" in front means "don\'t".'],
  [/ kom-pung /, '"Kom-pung" means you\'re in the middle of doing it.'],
  [/ (ey|naa|pon-maan)$/, 'The question word goes last.'],
  [/ chong /, '"Chong" means "want to". It goes before what you want to do.'],
  [/ nah$/, '"Nah" goes after the word it boosts: "beautiful so".'],
];
const OWNED = /^(hair|hand|heart|smile|eyes)$/;

export function grammarTip(phrase: Phrase): string | undefined {
  if (phrase.word) return undefined;
  const c = phrase.chunks;
  if (c.some((x, i) => OWNED.test(x.en) && /^(me|you)$/.test(c[i + 1]?.en))) return 'There\'s no "my" or "your". Say the thing, then whose it is.';
  const hit = GRAMMAR.find(([pattern]) => pattern.test(soundOf(phrase)));
  if (hit) return hit[1];
  if (c.length === 3 && c[0].en === 'me' && c[2].en === 'you') return 'Same word order as English.';
  return undefined;
}

/** What to teach alongside a phrase the first time: two short lines at most. */
export const lessonNotes = (phrase: Phrase): string[] => [phrase.note, grammarTip(phrase), spellingTip(phrase)].filter((x): x is string => !!x).slice(0, 2);
