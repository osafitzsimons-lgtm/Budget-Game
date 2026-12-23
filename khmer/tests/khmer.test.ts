import { describe, expect, it } from 'vitest';
import { compare, judge, normalise } from '../src/shared/khmer';
import { DEFAULT_SPEAKER, decksFor, khmerOf, phraseIndex } from '../src/shared/phrases';

const idx = phraseIndex(DEFAULT_SPEAKER);
const say = (id: string, ...heard: string[]) => judge(idx.get(id)!, heard);
const all = decksFor(DEFAULT_SPEAKER).flatMap((d) => d.phrases);

describe('judge', () => {
  it('goes green for every phrase said perfectly, including alternative spellings', () => {
    for (const ph of all) {
      expect(judge(ph, [khmerOf(ph)]).colour, ph.id).toBe('green');
      for (const a of ph.alts ?? []) expect(judge(ph, [a]).colour, `${ph.id} ${a}`).toBe('green');
    }
  });

  it('does not care how the recogniser spells or spaces it', () => {
    expect(say('love-you', 'បង ស្រលាញ់ អូន។').colour).toBe('green');
    expect(say('happy', 'អូនធ្វើឲ្យបងសប្បាយចិត្ត').colour).toBe('green');
    expect(say('hi', 'សួស្ដីអូន').colour).toBe('green');
    expect(normalise('ឱ្យ')).toBe(normalise('ឲ្យ'));
  });

  it('forgives a polite baat or oun around the phrase', () => {
    expect(say('coffee', 'បាទ ទៅផឹកកាហ្វេជាមួយបងទេអូន').colour).toBe('green');
  });

  it('goes yellow when a word is missing or off, and points at that word', () => {
    const v = say('like-you', 'បងចូលអូន');
    expect(v.colour).toBe('yellow');
    expect(v.chunkColours[0]).toBe('green');
    expect(v.chunkColours[1]).not.toBe('green');
    expect(v.chunkColours[2]).toBe('green');
    const w = say('free-tomorrow', 'ស្អែកអូនទេ');
    expect(w.colour).toBe('yellow');
    expect(w.chunkColours[2]).toBe('red');
  });

  it('goes yellow, not green, when only a late guess matched', () => {
    expect(say('like-you', 'ចាន', 'បាន', 'ចាន់', 'ចាម', 'បងចូលចិត្តអូន').colour).toBe('yellow');
  });

  it('goes red for silence, English, and something else entirely', () => {
    expect(say('like-you').colour).toBe('red');
    expect(say('like-you', '').colour).toBe('red');
    expect(say('like-you', 'hello how are you').colour).toBe('red');
    expect(say('love-you', 'ថ្លៃប៉ុន្មាន').colour).toBe('red');
  });

  it('never gives green for a different phrase', () => {
    const wrong: string[] = [];
    for (const a of all) {
      for (const b of all) {
        if (a === b || khmerOf(a) === khmerOf(b)) continue;
        const v = judge(a, [khmerOf(b)]);
        // "Hello" said as "hello oun" is right, so skip pairs that differ only by a polite word.
        const manners = khmerOf(b).replace(/^(បង|អូន)|(បង|អូន)$/g, '') === khmerOf(a);
        if (v.colour === 'green' && !manners) wrong.push(`${a.id} <- ${b.id} ${v.score.toFixed(2)}`);
      }
    }
    // "Ot ey te" and "min ey te" are interchangeable, and listed as such.
    expect(wrong.filter((x) => !/^(its-fine <- welcome|welcome <- its-fine)/.test(x))).toEqual([]);
  });

  it('scores chunks in order', () => {
    const m = compare(['បង', 'នឹក', 'អូន'], 'បងនឹកអូន');
    expect(m.score).toBe(1);
    expect(m.chunks).toEqual([1, 1, 1]);
  });
});
