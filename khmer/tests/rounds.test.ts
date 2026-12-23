import { describe, expect, it } from 'vitest';
import { DEFAULT_SPEAKER, decksFor } from '../src/shared/phrases';
import { buildRound, ROUND_SIZE, update, type ItemProgress } from '../src/web/rounds';

const decks = decksFor(DEFAULT_SPEAKER);
const now = 1_800_000_000_000;
const item = (level: number, due: number): ItemProgress => ({ level, due, last: 'green' });

describe('buildRound', () => {
  it('opens with the key words of the first deck', () => {
    const r = buildRound(decks, {}, now);
    expect(r).toHaveLength(ROUND_SIZE);
    expect(r.map((p) => p.id)).toEqual(decks[0].phrases.slice(0, ROUND_SIZE).map((p) => p.id));
    expect(r[0].word).toBe(true);
  });

  it('puts overdue phrases first, then adds new ones', () => {
    const r = buildRound(decks, { hello: item(2, now - 5), bye: item(2, now - 9), saat: item(3, now + 1e9) }, now);
    expect(r.slice(0, 2).map((p) => p.id)).toEqual(['bye', 'hello']);
    expect(r.map((p) => p.id)).not.toContain('saat');
    expect(r).toHaveLength(ROUND_SIZE);
  });

  it('still fills a round when everything has been learned, with no repeats', () => {
    const items = Object.fromEntries(decks[0].phrases.map((p, i) => [p.id, item(4, now + i)]));
    const r = buildRound([decks[0]], items, now);
    expect(new Set(r.map((p) => p.id)).size).toBe(ROUND_SIZE);
  });

  it('never leaves new phrases out when reviews pile up', () => {
    const items = Object.fromEntries(decks[0].phrases.map((p) => [p.id, item(1, now - 1)]));
    const r = buildRound(decks, items, now);
    expect(r.filter((p) => !items[p.id]).length).toBeGreaterThan(0);
  });
});

describe('update', () => {
  it('climbs on green, holds on yellow, drops on red', () => {
    const a = update(undefined, 'green', now);
    expect(a).toMatchObject({ level: 1, last: 'green' });
    const b = update(a, 'green', a.due);
    expect(b.level).toBe(2);
    expect(b.due - a.due).toBe(24 * 3600_000);
    expect(update(b, 'yellow', b.due).level).toBe(1);
    expect(update(b, 'red', b.due)).toMatchObject({ level: 1, due: b.due, last: 'red' });
    expect(update(undefined, 'red', now).level).toBe(0);
  });
  it('does not let cramming push something up the ladder', () => {
    const b = item(2, now + 1e8);
    expect(update(b, 'green', now).level).toBe(2);
  });
});
