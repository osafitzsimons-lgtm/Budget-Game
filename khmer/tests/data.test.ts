import { describe, expect, it } from 'vitest';
import { decksFor, khmerOf, phraseIndex, type Speaker, soundOf } from '../src/shared/phrases';
import { line, SCENES, repliesFor } from '../src/shared/scenes';

const speakers: Speaker[] = (['bong', 'oun'] as const).flatMap((me) => (['m', 'f'] as const).map((gender) => ({ me, gender })));
const KHMER = /^[\u1780-\u17d2\u17d7]+$/;

describe('phrases', () => {
  it('starts with flirting and ends with basics', () => {
    const ids = decksFor(speakers[0]).map((d) => d.id);
    expect(ids.slice(0, 2)).toEqual(['compliments', 'flirt']);
    expect(ids.at(-1)).toBe('basics');
  });

  it.each(speakers)('has clean, complete text for %o', (s) => {
    const ids = new Set<string>();
    for (const d of decksFor(s)) {
      expect(d.phrases.some((ph) => ph.word)).toBe(true);
      for (const ph of d.phrases) {
        expect(ids.has(ph.id), `duplicate id ${ph.id}`).toBe(false);
        ids.add(ph.id);
        for (const c of ph.chunks) {
          expect(c.kh, ph.id).toMatch(KHMER);
          expect(c.say && c.en, ph.id).toBeTruthy();
          expect(c.say, ph.id).not.toMatch(/[\u1780-\u17ff|{}]/);
        }
        for (const a of ph.alts ?? []) expect(a).not.toMatch(/[{}]/);
      }
    }
  });

  it('swaps bong and oun with the setting', () => {
    expect(khmerOf(phraseIndex({ me: 'bong', gender: 'm' }).get('like-you')!)).toBe('បងចូលចិត្តអូន');
    expect(khmerOf(phraseIndex({ me: 'oun', gender: 'f' }).get('like-you')!)).toBe('អូនចូលចិត្តបង');
  });
});

describe('scenes', () => {
  const index = phraseIndex(speakers[0]);
  it.each(SCENES)('$id: every reply exists, every beat is reachable, every path ends', (scene) => {
    const beats = new Map(scene.beats.map((b) => [b.id, b]));
    const seen = new Set<string>();
    const walk = (id: string, path: string[]) => {
      expect(path, 'loop').not.toContain(id);
      const beat = beats.get(id);
      expect(beat, `missing beat ${id}`).toBeTruthy();
      seen.add(id);
      for (const r of beat!.replies) {
        expect(index.has(r.say), r.say).toBe(true);
        if (r.to) walk(r.to, [...path, id]);
      }
    };
    walk(scene.beats[0].id, []);
    expect(seen.size).toBe(scene.beats.length);
    expect(scene.endings['*']).toBeTruthy();
    for (const s of speakers) for (const b of scene.beats) if (b.them) expect(Object.values(line(b.them, s)).join(' ')).not.toMatch(/[{}]/);
  });
  it('only calls someone handsome as bong, and only where that is who they are', () => {
    for (const s of speakers) {
      expect(soundOf(phraseIndex(s).get('so-handsome')!)).toBe('bong song-haa nah');
      const offered = SCENES.flatMap((x) => x.beats).flatMap((b) => repliesFor(b, s)).map((r) => r.say);
      expect(offered.includes('so-handsome')).toBe(s.me === 'oun');
    }
    for (const b of SCENES.flatMap((x) => x.beats)) for (const s of speakers) expect(repliesFor(b, s).length).toBeGreaterThan(0);
  });
});
