/**
 * Marks a typed answer. No AI and no network: it compares letters.
 *
 * There is no one right way to write Khmer in English letters, so it forgives the differences people
 * really make (oo/ou, w/v, j/ch, a missing h or doubled letter) and is strict about different sounds.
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
  // Target letters, each remembering which word it belongs to.
  const want = says.flatMap((s, i) => [...simplify(s)].map((ch) => ({ ch, i }))).filter((x, k, all) => x.ch !== all[k - 1]?.ch);

  // Cheapest way to turn what was typed into the target.
  const cost = Array.from({ length: want.length + 1 }, () => new Float64Array(got.length + 1));
  for (let a = 1; a <= want.length; a++) cost[a][0] = cost[a - 1][0] + drop(want[a - 1].ch);
  for (let b = 1; b <= got.length; b++) cost[0][b] = cost[0][b - 1] + drop(got[b - 1]);
  for (let a = 1; a <= want.length; a++)
    for (let b = 1; b <= got.length; b++)
      cost[a][b] = Math.min(cost[a - 1][b - 1] + swap(want[a - 1].ch, got[b - 1]), cost[a - 1][b] + drop(want[a - 1].ch), cost[a][b - 1] + drop(got[b - 1]));

  // Walk back through it and charge each slip to the word it happened in.
  const spent = says.map(() => 0);
  for (let a = want.length, b = got.length; a > 0 || b > 0; ) {
    const here = want[Math.max(0, a - 1)].i;
    const now = cost[a][b];
    if (a > 0 && b > 0 && Math.abs(now - cost[a - 1][b - 1] - swap(want[a - 1].ch, got[b - 1])) < 1e-9) {
      spent[here] += swap(want[a - 1].ch, got[b - 1]);
      a--;
      b--;
    } else if (a > 0 && Math.abs(now - cost[a - 1][b] - drop(want[a - 1].ch)) < 1e-9) {
      spent[here] += drop(want[a - 1].ch);
      a--;
    } else {
      spent[here] += drop(got[b - 1]);
      b--;
    }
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
