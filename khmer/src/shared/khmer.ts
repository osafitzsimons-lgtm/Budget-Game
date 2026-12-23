/**
 * Compares what a recogniser heard with what the player was meant to say.
 *
 * Khmer spelling has many ways to write one sound (ល/ឡ, ត/ដ, ឱ្យ/ឲ្យ/អោយ), so comparing letters
 * would punish people for the recogniser's spelling. Both sides are turned into rough sounds first.
 */

export type Colour = 'green' | 'yellow' | 'red';

interface Sound {
  /** c = consonant, v = vowel */
  k: 'c' | 'v';
  s: string;
  /** Index into the source string, so sounds can be traced back to a chunk. */
  at: number;
}

const A = 'a'; // first series
const O = 'o'; // second series
const CONSONANTS: Record<string, [string, 'a' | 'o']> = {
  ក: ['k', A], ខ: ['kh', A], គ: ['k', O], ឃ: ['kh', O], ង: ['ng', O],
  ច: ['c', A], ឆ: ['ch', A], ជ: ['c', O], ឈ: ['ch', O], ញ: ['ny', O],
  ដ: ['d', A], ឋ: ['th', A], ឌ: ['d', O], ឍ: ['th', O], ណ: ['n', A],
  ត: ['t', A], ថ: ['th', A], ទ: ['t', O], ធ: ['th', O], ន: ['n', O],
  ប: ['b', A], ផ: ['ph', A], ព: ['p', O], ភ: ['ph', O], ម: ['m', O],
  យ: ['y', O], រ: ['r', O], ល: ['l', O], វ: ['v', O], ឝ: ['s', A], ឞ: ['s', A],
  ស: ['s', A], ហ: ['h', A], ឡ: ['l', A], អ: ['q', A],
};
/** Sonorants take the series of the consonant before them in a cluster. */
const WEAK = new Set(['ង', 'ញ', 'ណ', 'ន', 'ម', 'យ', 'រ', 'ល', 'វ', 'ឡ']);

const VOWELS: Record<string, [string, string]> = {
  'ា': ['aa', 'ie'], 'ិ': ['e', 'i'], 'ី': ['ey', 'ii'], 'ឹ': ['oe', 'eu'], 'ឺ': ['eu', 'eu'],
  'ុ': ['o', 'u'], 'ូ': ['ou', 'uu'], 'ួ': ['uo', 'uo'], 'ើ': ['aeu', 'eu'], 'ឿ': ['oea', 'oea'],
  'ៀ': ['ie', 'ie'], 'េ': ['e', 'e'], 'ែ': ['ae', 'e'], 'ៃ': ['ai', 'ey'], 'ោ': ['ao', 'oo'], 'ៅ': ['av', 'ov'],
};
const INDEPENDENT: Record<string, string> = {
  ឥ: 'e', ឦ: 'ey', ឧ: 'o', ឩ: 'ou', ឪ: 'ov', ឫ: 'r+eu', ឬ: 'r+eu', ឭ: 'l+eu', ឮ: 'l+eu', ឯ: 'ae', ឰ: 'ai', ឱ: 'ao', ឲ: 'ao', ឳ: 'av',
};
const DIGITS: Record<string, string> = { '0': 'សូន្យ', '1': 'មួយ', '2': 'ពីរ', '3': 'បី', '4': 'បួន', '5': 'ប្រាំ', '០': 'សូន្យ', '១': 'មួយ', '២': 'ពីរ', '៣': 'បី', '៤': 'បួន', '៥': 'ប្រាំ' };

/** One spelling per word, no spaces, no punctuation. */
export function normalise(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\s\u200b-\u200d\u2060\ufeff។៕៖ៗ?!.,;:'"“”‘’…()-]/g, '')
    .replace(/telegram/g, 'តេឡេក្រាម')
    .replace(/[0-5០-៥]/g, (d) => DIGITS[d])
    .replace(/ឱ្យ|ឲ្យ|ឪ្យ|អោយ|ឲយ|ឱយ/g, 'អោយ')
    .replace(/អោប|ឳប/g, 'ឱប')
    .replace(/្ដ/g, '្ត')
    .replace(/អ្វី/g, 'អី')
    .replace(/សួរស្ត/g, 'សួស្ត');
}

const CACHE = new Map<string, Sound[]>();

export function sounds(raw: string): Sound[] {
  const hit = CACHE.get(raw);
  if (hit) return hit;
  const out: Sound[] = [];
  const chars = [...raw];
  let series: 'a' | 'o' = A;
  let strong = false;
  let sub = false;
  chars.forEach((ch, at) => {
    const c = CONSONANTS[ch];
    if (c) {
      if (!(sub && WEAK.has(ch) && strong)) series = c[1];
      strong = sub ? strong || !WEAK.has(ch) : !WEAK.has(ch);
      sub = false;
      out.push({ k: 'c', s: c[0], at });
    } else if (ch === '្') {
      sub = true;
    } else if (VOWELS[ch]) {
      out.push({ k: 'v', s: VOWELS[ch][series === A ? 0 : 1], at });
    } else if (INDEPENDENT[ch]) {
      for (const part of INDEPENDENT[ch].split('+')) out.push({ k: part === 'r' || part === 'l' ? 'c' : 'v', s: part, at });
    } else if (ch === 'ំ') {
      out.push({ k: 'c', s: 'm', at });
    } else if (ch === 'ះ' || ch === 'ៈ') {
      out.push({ k: 'c', s: 'h', at });
    } else if (ch === '៉') {
      series = A;
      const last = out.at(-1);
      if (last?.s === 'b') last.s = 'p';
    } else if (ch === '៊') {
      series = O;
    } else if (ch === '៍') {
      // Silences the letter it sits on.
      while (out.length && out.at(-1)!.k === 'v') out.pop();
      out.pop();
    } else if (/[a-z]/.test(ch)) {
      // Stray Latin from the recogniser never matches Khmer.
      out.push({ k: 'c', s: `~${ch}`, at });
    }
  });
  if (CACHE.size > 800) CACHE.clear();
  CACHE.set(raw, out);
  return out;
}

const key = (a: string, b: string) => (a < b ? `${a} ${b}` : `${b} ${a}`);
const NEAR: Record<string, number> = {};
const near = (cost: number, ...pairs: string[]) => pairs.forEach((x) => (NEAR[key(...(x.split(' ') as [string, string]))] = cost));
// Learner mix-ups that a Khmer listener would still understand.
near(0.35, 'k kh', 'c ch', 't th', 'p ph', 'b ph');
near(0.2, 'b p', 'd t');
near(0.5, 'd th', 'l r', 'n ng', 'n ny', 'ng ny', 'm n', 's ch', 's c', 'v b', 'c ny');
near(0.4, 'h q');
near(0.15, 'uu ou', 'i ii', 'e i', 'e ae', 'ey ii', 'eu oe', 'u uu', 'o u', 'ao oo', 'aa ae', 'ov av');
near(0.35, 'ie aa', 'ey ai', 'ey e', 'ey i', 'ae aeu', 'eu aeu', 'uo u', 'uo uu', 'o ou', 'o ao', 'o oo', 'ou oo', 'ou ao', 'oea ie', 'uo oea', 'ov oo', 'ov ou', 'av ao', 'eu u', 'eu uu', 'eu i', 'ae ai');

function sub(a: Sound, b: Sound): number {
  if (a.s === b.s && a.k === b.k) return 0;
  if (a.k !== b.k) return 1.4;
  return NEAR[key(a.s, b.s)] ?? (a.k === 'v' ? 0.75 : 1);
}
const gap = (a: Sound): number => (a.k === 'v' ? 0.55 : a.s === 'h' || a.s === 'q' ? 0.35 : a.s === 'r' ? 0.45 : 0.9);

export interface Match {
  /** 0 to 1 */
  score: number;
  /** One score per chunk of the target. */
  chunks: number[];
}

/**
 * Lines the target up with what was heard. Extra words before or after cost less than wrong words
 * inside, so a stray "um" doesn't sink a good attempt but a different sentence does.
 */
export function compare(target: string[], heardRaw: string): Match {
  const parts = target.map(normalise);
  const joined = parts.join('');
  const T = sounds(joined);
  const H = sounds(normalise(heardRaw));
  if (!T.length || !H.length) return { score: 0, chunks: target.map(() => 0) };

  // Which chunk each target sound belongs to.
  const bounds: number[] = [];
  let n = 0;
  for (const part of parts) bounds.push((n += [...part].length));
  const owner = T.map((x) => bounds.findIndex((b) => x.at < b));

  const EDGE = 0.45;
  const rows = T.length + 1;
  const cols = H.length + 1;
  const d = new Float64Array(rows * cols);
  for (let j = 1; j < cols; j++) d[j] = d[j - 1] + EDGE;
  for (let i = 1; i < rows; i++) d[i * cols] = d[(i - 1) * cols] + gap(T[i - 1]);
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const ins = i === rows - 1 ? Math.min(EDGE, gap(H[j - 1])) : gap(H[j - 1]);
      d[i * cols + j] = Math.min(
        d[(i - 1) * cols + j - 1] + sub(T[i - 1], H[j - 1]),
        d[(i - 1) * cols + j] + gap(T[i - 1]),
        d[i * cols + j - 1] + ins,
      );
    }
  }

  const cost = target.map(() => 0);
  let i = rows - 1;
  let j = cols - 1;
  while (i > 0) {
    const here = d[i * cols + j];
    if (j > 0 && Math.abs(here - (d[(i - 1) * cols + j - 1] + sub(T[i - 1], H[j - 1]))) < 1e-9) {
      cost[owner[i - 1]] += sub(T[i - 1], H[j - 1]);
      i--;
      j--;
    } else if (Math.abs(here - (d[(i - 1) * cols + j] + gap(T[i - 1]))) < 1e-9) {
      cost[owner[i - 1]] += gap(T[i - 1]);
      i--;
    } else {
      const ins = i === rows - 1 ? Math.min(EDGE, gap(H[j - 1])) : gap(H[j - 1]);
      if (i < rows - 1) cost[owner[i - 1]] += ins;
      j--;
    }
  }

  const weight = target.map(() => 0);
  T.forEach((x, k) => (weight[owner[k]] += gap(x)));
  const total = weight.reduce((a, b) => a + b, 0);
  return {
    score: clamp(1 - d[rows * cols - 1] / total),
    chunks: cost.map((c, k) => (weight[k] ? clamp(1 - c / weight[k]) : 1)),
  };
}

const clamp = (x: number) => Math.max(0, Math.min(1, x));

export const GREEN = 0.84;
export const YELLOW = 0.52;

export interface Verdict extends Match {
  colour: Colour;
  chunkColours: Colour[];
  heard: string;
}

export const colourOf = (score: number): Colour => (score >= GREEN ? 'green' : score >= YELLOW ? 'yellow' : 'red');

/** Politeness people naturally add at either end. Never counts against them. */
const POLITE_START = /^(បាទ|ចាស|ចា|បង|អូន)/;
const POLITE_END = /(បាទ|ចាស|បង|អូន|ណា|អា|ហា)$/;
function withoutManners(heard: string): string[] {
  const h = normalise(heard);
  const a = h.replace(POLITE_START, '');
  return [...new Set([h, a, h.replace(POLITE_END, ''), a.replace(POLITE_END, '')])].filter(Boolean);
}

/** The recogniser's later guesses count for less: if it needed five goes, it was not clear speech. */
const RANK_PENALTY = [0, 0.03, 0.08, 0.13, 0.17];

/** Judges the recogniser's guesses against a phrase, and any accepted alternative spellings. */
export function judge(target: { chunks: { kh: string }[]; alts?: string[] }, guesses: string[]): Verdict {
  const chunkText = target.chunks.map((c) => c.kh);
  let best: Verdict = { score: 0, chunks: chunkText.map(() => 0), colour: 'red', chunkColours: chunkText.map(() => 'red'), heard: guesses[0] ?? '' };
  guesses.forEach((said, rank) => {
    const penalty = RANK_PENALTY[Math.min(rank, RANK_PENALTY.length - 1)];
    const consider = (m: Match) => {
      const score = Math.max(0, m.score - penalty);
      if (score <= best.score) return;
      best = { ...m, score, heard: said, colour: 'red', chunkColours: [] };
    };
    for (const h of withoutManners(said)) {
      consider(compare(chunkText, h));
      for (const alt of target.alts ?? []) {
        const whole = compare([alt], h).score;
        // Another accepted wording only counts if it's close to exact.
        if (whole >= 0.9) consider({ score: whole, chunks: chunkText.map(() => whole) });
      }
    }
  });
  let colour = colourOf(best.score);
  const chunkColours = best.chunks.map(colourOf);
  // One badly wrong word keeps a long sentence from going green on average.
  if (colour === 'green' && chunkColours.includes('red')) colour = 'yellow';
  return { ...best, colour, chunkColours: colour === 'green' ? chunkColours.map(() => 'green') : colour === 'red' && best.score < 0.25 ? chunkColours.map(() => 'red') : chunkColours };
}
