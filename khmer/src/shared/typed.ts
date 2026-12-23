/**
 * Marks a typed answer. No AI and no network: it compares letters.
 *
 * There is no one right way to write Khmer in English letters, so it forgives the differences people
 * really make (oo/ou, w/v, j/ch, ae/ea, a missing h or doubled letter, "pinaek" for "phnaek") and is
 * strict about different sounds.
 */
import type { Colour } from './khmer';
import type { Phrase } from './phrases';

export interface Marked {
  colour: Colour;
  chunkColours: Colour[];
  /** Same letters as the card, ignoring spaces, hyphens and apostrophes. */
  exact: boolean;
}

const GREEN = 0.85;
const YELLOW = 0.55;
const PART = { green: 0.7, yellow: 0.4 };

const letters = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');

/** Well-known spellings from phrasebooks and chat that are too far off for the letter rules. */
const ALSO: [string, RegExp][] = [
  ['orkun', /[ao][wr]?k(oo|ou|u)n/g],
  ['suesdey', /s(uo|ou|ua|u)?sd(ey|ay|ei|ai)/g],
  ['srolanh', /sr[ao]l(anh|ang|an|ong)/g],
  ['somtoh', /s[ou]mto[sh]?/g],
  ['khmae', /khmer|khmai/g],
  ['nyam', /nham/g],
  ['phnaek', /pnek/g],
  ['nyonyeum', /n[hy](?:aw|or|[aou])?n[hy](?:eu|oe|[eiu])m/g],
  ['bong', /bang/g],
];

const simplify = (s: string) =>
  letters(s)
    .replace(/oo|ou/g, 'u')
    .replace(/ee/g, 'i')
    .replace(/j/g, 'ch')
    .replace(/w/g, 'v')
    .replace(/q|c(?!h)/g, 'k')
    .replace(/(.)\1+/g, '$1');

const VOWEL = /[aeiouy]/;

interface Target {
  ch: string;
  /** Which word of the phrase it belongs to. */
  i: number;
  /** Another consonant follows straight on, as in the "phn" of "phnaek". */
  tight: boolean;
}

const targets = (say: string, i: number): Target[] =>
  say.split(/[- ]/).flatMap((syllable) => {
    const all = [...simplify(syllable)];
    return all.map((ch, k) => ({ ch, i, tight: !VOWEL.test(ch) && k + 1 < all.length && !VOWEL.test(all[k + 1]) }));
  });

/** English speakers slip a small vowel into "phn" or "sr" to say it, and don't hear the h. Neither is a mistake. */
const HELPER = 0.1;
const QUIET_H = 0.15;
/** "ea" for "ae". */
const FLIPPED = 0.15;
const ALIKE = ['pb', 'td', 'kg', 'rl', 'nm', 'ng'];
const drop = (c: string) => (c === 'h' ? 0.3 : VOWEL.test(c) ? 0.5 : c === 'r' ? 0.6 : 0.9);
const swap = (a: string, b: string) => {
  if (a === b) return 0;
  if ('iy'.includes(a) && 'iy'.includes(b)) return 0.1;
  if ('ae'.includes(a) && 'ae'.includes(b)) return 0.3;
  if (VOWEL.test(a) && VOWEL.test(b)) return 0.5;
  return ALIKE.some((p) => p.includes(a) && p.includes(b)) ? 0.5 : 1;
};

export function markTyped(phrase: Phrase, input: string): Marked {
  const says = phrase.chunks.map((c) => c.say);
  const wanted = letters(says.join(''));
  const exact = letters(input) === wanted;
  if (exact) return { colour: 'green', chunkColours: says.map(() => 'green'), exact };

  let raw = letters(input);
  for (const [ours, theirs] of ALSO) if (wanted.includes(ours)) raw = raw.replace(theirs, ours);
  const got = simplify(raw);
  const want = says.flatMap(targets).filter((x, k, all) => x.ch !== all[k - 1]?.ch);

  /** Every way to have got to here: [price, target letters used, typed letters used]. */
  const moves = (a: number, b: number): [number, number, number][] => {
    const w = want[a - 1];
    const g = got[b - 1];
    const list: [number, number, number][] = [];
    if (w && g) list.push([swap(w.ch, g), 1, 1]);
    if (w) list.push([w.ch === 'h' && w.tight ? QUIET_H : drop(w.ch), 1, 0]);
    if (g) list.push([w?.tight && VOWEL.test(g) ? HELPER : drop(g), 0, 1]);
    if (a > 1 && b > 1 && w.ch === got[b - 2] && g === want[a - 2].ch && VOWEL.test(g) && VOWEL.test(w.ch)) list.push([FLIPPED, 2, 2]);
    return list;
  };
  // Cheapest way to turn what was typed into the target.
  const cost = Array.from({ length: want.length + 1 }, () => new Float64Array(got.length + 1));
  for (let a = 0; a <= want.length; a++)
    for (let b = 0; b <= got.length; b++) if (a || b) cost[a][b] = Math.min(...moves(a, b).map(([price, da, db]) => price + cost[a - da][b - db]));

  // Walk back through it and charge each slip to the word it happened in.
  const spent = says.map(() => 0);
  for (let a = want.length, b = got.length; a > 0 || b > 0; ) {
    const [price, da, db] = moves(a, b).find(([p, x, y]) => Math.abs(cost[a][b] - p - cost[a - x][b - y]) < 1e-9)!;
    spent[want[Math.max(0, a - 1)].i] += price;
    a -= da;
    b -= db;
  }
  const worth = says.map(() => 0);
  for (const { ch, i } of want) worth[i] += drop(ch);
  const parts = spent.map((s, i) => 1 - s / (worth[i] || 1));
  const score = 1 - cost[want.length][got.length] / worth.reduce((a, b) => a + b, 0);

  const chunkColours: Colour[] = parts.map((p) => (p >= PART.green ? 'green' : p >= PART.yellow ? 'yellow' : 'red'));
  const noSlips = !chunkColours.some((c) => c !== 'green');
  if (score >= GREEN && noSlips) return { colour: 'green', chunkColours, exact };
  if (noSlips) chunkColours[parts.indexOf(Math.min(...parts))] = 'yellow';
  const mostWords = chunkColours.filter((c) => c === 'green').length > says.length / 2;
  return score >= YELLOW || mostWords ? { colour: 'yellow', chunkColours, exact } : { colour: 'red', chunkColours: got ? chunkColours : says.map(() => 'red'), exact };
}

/** "oun s'aat" -> "o·· s'···": a nudge that doesn't give it away. */
export const firstLetters = (say: string): string => say.replace(/([a-z])([a-z'’]*)/gi, (_, first: string, rest: string) => first + rest.replace(/[a-z]/gi, '·'));
