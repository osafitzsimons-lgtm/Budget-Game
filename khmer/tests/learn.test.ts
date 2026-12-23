import { describe, expect, it } from 'vitest';
import { decksFor, DEFAULT_SPEAKER, soundOf } from '../src/shared/phrases';
import { grammarTip, lessonNotes } from '../src/shared/tips';
import { firstLetters, markTyped } from '../src/shared/typed';
import { answer, buildLesson, NEW_PER_LESSON, optionsFor, results, type Step } from '../src/web/lesson';

const decks = decksFor(DEFAULT_SPEAKER);
const all = decks.flatMap((d) => d.phrases);
const get = (id: string) => all.find((p) => p.id === id)!;
const typed = (id: string, text: string) => markTyped(get(id), text);

describe('markTyped', () => {
  it.each(all.map((p) => [p.id]))('%s: takes the card spelling however it is spaced', (id) => {
    const say = soundOf(get(id));
    for (const t of [say, say.replace(/[^a-z]/gi, ''), say.replace(/-/g, ' ').toUpperCase(), ` ${say}. `]) expect(typed(id, t), t).toMatchObject({ colour: 'green', exact: true });
  });
  it.each([
    ['saat', 'saat'], ['thanks', 'awkun'], ['thanks', 'ar kun'], ['thanks', 'orkoun'], ['hello', 'suosdey'], ['hello', 'sousdey'], 
    ['like-you', 'bong chol jet oun'], ['miss-you', 'bong nek oun'], ['eat-together', 'tow nyam bay chea muoy knea'], ['sabai', 'sabay'], ['sorry', 'bong somtos'], ['free-tonight', 'yup nih oun tumnae te'],
    ['name-q', 'oun chmuoh ey'], ['go-where', 'oun chong tow na'], ['srolanh', 'sralang'], ['nyonyum', 'nyonyim'], ['nyonyum', 'nhonhim'], ['nyonyum', 'nyaw nyeum'], ['smile', 'snam nhonhim oun saat nah'], ['pnaek', 'pineak'], ['pnaek', 'panaek'], ['pnaek', 'pnek'], ['so-beautiful', 'oun saat naah'],
  ])('%s: forgives "%s"', (id, text) => expect(typed(id, text).colour).toBe('green'));

  it('allows a small vowel between consonants in any word, and "ea" for "ae"', () => {
    const cluster = /(^|[- ])(kh|ph|th|chh|ch|[bdgklmnprst])(?=(?!h|y|g[aeiou])[bdklmnprstv])/;
    const tried: string[] = [];
    for (const p of all.filter((x) => x.word)) {
      const say = soundOf(p);
      const ways = [...(cluster.test(say) ? ['i', 'a', 'e', 'o', 'u'].map((v) => say.replace(cluster, `$1$2${v}`)) : []), ...(say.includes('ae') ? [say.replace('ae', 'ea')] : [])];
      for (const t of ways) expect(markTyped(p, t).colour, `${t} for ${say}`).toBe('green');
      tried.push(...ways);
    }
    expect(tried.length).toBeGreaterThan(20);
  });
  it('goes yellow and points at the word that is off', () => {
    expect(typed('like-you', 'bong chol oun')).toMatchObject({ colour: 'yellow', chunkColours: ['green', 'yellow', 'green'] });
    expect(typed('like-you', 'bong srolanh oun')).toMatchObject({ colour: 'yellow', chunkColours: ['green', 'red', 'green'] });
    expect(typed('free-tonight', 'yup nih oun tum ne').chunkColours).toEqual(['green', 'green', 'green', 'red']);
    expect(typed('free-tomorrow', 'yup nih oun tum ne te').colour).toBe('yellow');
    expect(typed('nah', 'na')).toMatchObject({ colour: 'yellow', chunkColours: ['yellow'] });
  });
  it('is red for something else, for English and for nothing', () => {
    for (const t of ['', '   ', '???', 'beautiful', 'toh', 'nyae']) expect(typed('saat', t).colour, t).toBe('red');
    expect(typed('like-you', 'i like you').colour).toBe('red');
    expect(typed('like-you', '').chunkColours).toEqual(['red', 'red', 'red']);
  });
  it('never passes one phrase off as another', () => {
    const clashes: string[] = [];
    for (const a of all) for (const b of all) if (soundOf(a) !== soundOf(b) && markTyped(a, soundOf(b)).colour === 'green') clashes.push(`${soundOf(b)} passes for ${soundOf(a)}`);
    expect(clashes).toEqual([]);
  });
});

describe('teaching notes', () => {
  it('explains how lines are built', () => {
    expect(grammarTip(get('eaten-yet'))).toContain('yet');
    expect(grammarTip(get('sit-q'))).toContain('can I');
    expect(grammarTip(get('not-drunk'))).toContain('two parts');
    expect(grammarTip(get('dance'))).toContain('yes or no');
    expect(grammarTip(get('hold-hand'))).toContain('whose it is');
    expect(grammarTip(get('dont-be-shy'))).toContain("don't");
    expect(grammarTip(get('miss-you'))).toBe('Same word order as English.');
    expect(grammarTip(get('no'))).toBeUndefined();
  });
  it('keeps it to two short lines', () => {
    for (const p of all) {
      const notes = lessonNotes(p);
      expect(notes.length).toBeLessThanOrEqual(2);
      expect(new Set(notes).size).toBe(notes.length);
    }
  });
  it('gives a nudge, not the answer', () => {
    expect(firstLetters("oun s'aat nah")).toBe("o·· s'··· n··");
    expect(firstLetters('sro-lanh')).toBe('s··-l···');
  });
});

describe('lessons', () => {
  const now = 1_800_000_000_000;
  const plan = (learn = {}, extra = {}) => buildLesson({ decks: [decks[0]], all, learn, now, ...extra });
  const order = (steps: Step[], id: string) => steps.filter((s) => s.phrase.id === id).map((s) => s.kind);

  it('teaches a few new words, each met, picked, typed, then typed from memory', () => {
    const steps = plan();
    const ids = [...new Set(steps.map((s) => s.phrase.id))];
    expect(ids).toEqual(decks[0].phrases.slice(0, NEW_PER_LESSON).map((p) => p.id));
    for (const id of ids) expect(order(steps, id)).toEqual(['meet', 'pick', 'type', 'recall']);
    // Something always comes between typing a word with help and typing it from memory.
    for (const id of ids) {
      const mine = steps.map((s, i) => [s, i] as const).filter(([s]) => s.phrase.id === id).map(([, i]) => i);
      expect(mine[3] - mine[2]).toBeGreaterThan(1);
    }
  });
  it('opens with words that are due, then new ones', () => {
    const steps = plan({ saat: { level: 1, due: now - 1, last: 'green' }, nah: { level: 2, due: now + 9e9, last: 'green' } });
    expect(steps[0]).toMatchObject({ kind: 'recall', phrase: { id: 'saat' } });
    expect(steps.some((s) => s.phrase.id === 'nah')).toBe(false);
    expect(steps[1]).toMatchObject({ kind: 'meet', phrase: { id: 'sanghaa' } });
  });
  it('is a memory test once everything has been learned', () => {
    const steps = plan(Object.fromEntries(decks[0].phrases.map((p, i) => [p.id, { level: 3, due: now + i, last: 'green' }])));
    expect(steps.length).toBeGreaterThan(3);
    expect(steps.every((s) => s.kind === 'recall')).toBe(true);
  });
  it('teaches missed words again from scratch when asked', () => {
    const steps = buildLesson({ decks: [{ ...decks[0], phrases: [get('saat')] }], all, learn: { saat: { level: 3, due: now + 9, last: 'green' } }, now, reteach: true });
    expect(order(steps, 'saat')).toEqual(['meet', 'pick', 'type', 'recall']);
    expect(steps[1].options).toHaveLength(4);
  });
  it('offers four different meanings, the right one among them', () => {
    for (const p of all) {
      const o = optionsFor(p, all, Math.random);
      expect(new Set(o.map((x) => x.en)).size).toBe(4);
      expect(o).toContain(p);
    }
  });
  it('brings a miss back soon, but not forever', () => {
    let steps = plan();
    const n = steps.length;
    steps = answer(steps, 4, 'red');
    expect(steps).toHaveLength(n + 1);
    expect(steps[7]).toMatchObject({ kind: 'type', again: 1, phrase: { id: steps[4].phrase.id } });
    steps = answer(answer(steps, 7, 'yellow'), 10, 'red');
    expect(steps).toHaveLength(n + 2);
    expect(answer(steps, 0, 'seen')).toHaveLength(steps.length);
  });
  it('reports how each word was last typed from memory', () => {
    const a = get('saat');
    expect(results([{ kind: 'type', phrase: a, result: 'green' }, { kind: 'recall', phrase: a, result: 'red' }, { kind: 'recall', phrase: a, again: 1, result: 'green' }])).toEqual([{ phrase: a, colour: 'green' }]);
  });
});
