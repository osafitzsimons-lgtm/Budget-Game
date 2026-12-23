import { describe, expect, it } from 'vitest';
import { decksFor, DEFAULT_SPEAKER } from '../src/shared/phrases';
import { buildLesson } from '../src/web/lesson';
import { buildQuiz, odds, quizzed, QUIZ_SIZE, recalled, until, type Memory } from '../src/web/memory';
import { DAY, WAIT } from '../src/web/rounds';

const decks = decksFor(DEFAULT_SPEAKER);
const all = decks.flatMap((d) => d.phrases);
const now = 1_800_000_000_000;
const m = (level: number, due: number, extra: Partial<Memory> = {}): Memory => ({ level, due, last: 'green', ...extra });

describe('quizzed', () => {
  it('puts a passed word in Learnt, with the first check at least a day away', () => {
    const justLearned = { saat: m(1, now + 60_000) };
    const { saat } = quizzed(justLearned, 'saat', 'green', now);
    expect(saat.learnt).toBe(now);
    expect(saat.due - now).toBe(DAY);
  });
  it('waits longer for a word you knew cold', () => {
    expect(quizzed({}, 'saat', 'green', now).saat).toMatchObject({ learnt: now, due: now + 3 * DAY });
  });
  it('stretches the gap every time you pass a check on time', () => {
    let learn = quizzed({}, 'saat', 'green', now);
    const gaps: number[] = [];
    for (let i = 0; i < 6; i++) {
      const t = learn.saat.due;
      learn = quizzed(learn, 'saat', 'green', t);
      gaps.push((learn.saat.due - t) / DAY);
      expect(learn.saat.learnt).toBe(now);
    }
    expect(gaps).toEqual([7, 16, 35, 75, 150, 150]);
  });
  it('does not stretch it for quizzing again too soon', () => {
    const learn = quizzed({ saat: m(4, now + 5 * DAY, { learnt: 1 }) }, 'saat', 'green', now);
    expect(learn.saat.level).toBe(4);
  });
  it('takes a missed word out of Learnt and starts the gaps again', () => {
    for (const colour of ['yellow', 'red'] as const) {
      const { saat } = quizzed({ saat: m(6, now, { learnt: 1 }) }, 'saat', colour, now);
      expect(saat.learnt).toBeUndefined();
      expect(saat).toMatchObject({ level: 1, due: now, last: colour });
      expect(quizzed({ saat }, 'saat', 'green', now + 60_000).saat.due - now).toBeLessThan(2 * DAY);
    }
  });
  it('leaves a missed word alone if it was never taught, so Learn teaches it properly', () => {
    const learn = quizzed({}, 'saat', 'red', now);
    expect(learn).toEqual({});
    expect(buildLesson({ decks: [decks[0]], all, learn, now })[0]).toMatchObject({ kind: 'meet', phrase: { id: 'saat' } });
  });
});

describe('recalled', () => {
  it('keeps a learnt word learnt when you get it right, and not when you miss', () => {
    const learn = { saat: m(4, now, { learnt: 5 }) };
    expect(recalled(learn, 'saat', 'green', now, true).saat).toMatchObject({ level: 5, learnt: 5, at: now });
    const missed = recalled(learn, 'saat', 'red', now, true);
    expect(missed.saat.learnt).toBeUndefined();
    expect(missed.saat.level).toBe(1);
    expect(recalled(missed, 'saat', 'green', now, false).saat).toMatchObject({ level: 1, last: 'green' });
  });
});

describe('odds', () => {
  it('knows nothing about a word you have never tried', () => expect(odds(undefined, now)).toBeUndefined());
  it('starts high after getting it right, lower after a near miss, low after a miss', () => {
    const at = (last: Memory['last']) => odds({ level: 1, due: now, last, at: now }, now)!;
    expect(at('green')).toBeGreaterThan(0.95);
    expect(at('yellow')).toBeLessThan(at('green'));
    expect(at('red')).toBeLessThan(at('yellow'));
  });
  it('falls over time, and more slowly the better you know it', () => {
    for (let level = 0; level < WAIT.length; level++) {
      const word = m(level, now + WAIT[level], { at: now });
      const curve = [0, 1, 3, 10, 60].map((d) => odds(word, now + d * DAY)!);
      for (let i = 1; i < curve.length; i++) expect(curve[i]).toBeLessThan(curve[i - 1]);
      if (level) expect(odds(word, now + 10 * DAY)!).toBeGreaterThan(odds(m(level - 1, now, { at: now }), now + 10 * DAY)!);
    }
  });
  it('brings a word back while it is still about 90% likely', () => {
    for (let level = 2; level < WAIT.length; level++) {
      const p = odds(m(level, now + WAIT[level], { at: now }), now + WAIT[level])!;
      expect(p).toBeGreaterThan(0.88);
      expect(p).toBeLessThan(0.95);
    }
  });
  it('works for progress saved before this existed', () => {
    expect(odds(m(3, now + 3 * DAY), now)).toBeCloseTo(0.99);
    expect(odds({ level: 0, due: now, last: 'red' }, now)).toBeCloseTo(0.35);
  });
});

describe('buildQuiz', () => {
  const learn = { saat: m(4, now - 1, { learnt: 1 }), nah: m(4, now + DAY, { learnt: 1 }), sanghaa: m(1, now - 5), pnaek: m(1, now + 5) };
  it('checks learnt words that are due, then what you are learning, then the rest', () => {
    const ids = buildQuiz([decks[0]], learn, now).map((p) => p.id);
    expect(ids.slice(0, 3)).toEqual(['saat', 'sanghaa', 'pnaek']);
    expect(ids).toHaveLength(QUIZ_SIZE);
    expect(new Set(ids).size).toBe(QUIZ_SIZE);
    expect(ids).not.toContain('nah');
  });
  it('still has something to ask when everything is learnt', () => {
    const done = Object.fromEntries(decks[0].phrases.map((p, i) => [p.id, m(5, now + DAY + i, { learnt: 1 })]));
    expect(buildQuiz([decks[0]], done, now)).toHaveLength(QUIZ_SIZE);
    expect(buildLesson({ decks: [decks[0]], all, learn: done, now }).length).toBeGreaterThan(0);
  });
  it('keeps learnt words out of lessons, which have hints', () => {
    const steps = buildLesson({ decks: [decks[0]], all, learn: { ...learn }, now });
    expect(steps.map((s) => s.phrase.id)).not.toContain('saat');
    expect(steps[0]).toMatchObject({ kind: 'recall', phrase: { id: 'sanghaa' } });
    const onlyLearnt = buildLesson({ decks: [decks[0]], all, learn: { saat: learn.saat }, now });
    expect(onlyLearnt.map((s) => s.phrase.id)).not.toContain('saat');
  });
});

it('says when the next check is', () => {
  const inHours = (h: number) => until(now + h * 3600_000, now);
  expect([inHours(-1), inHours(0.2), inHours(1), inHours(5), inHours(23), inHours(24), inHours(72)]).toEqual(['now', 'within the hour', 'in 1 hour', 'in 5 hours', 'in a day', 'in a day', 'in 3 days']);
});
