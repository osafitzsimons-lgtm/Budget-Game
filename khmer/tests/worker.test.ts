import { describe, expect, it, vi } from 'vitest';
import { decoys, listenColour, MAX_AUDIO_BYTES } from '../src/shared/listen';
import { DEFAULT_SPEAKER, decksFor, khmerOf } from '../src/shared/phrases';
import { buildQuiz, readAnswers } from '../src/worker/judge';
import worker from '../src/worker/index';
import { wav } from '../src/web/recorder';

const all = decksFor(DEFAULT_SPEAKER).flatMap((d) => d.phrases);
const get = (id: string) => all.find((p) => p.id === id)!;

describe('quiz', () => {
  it.each(all.map((p) => [p.id]))('%s: gets three rounds of distinct options including the target', (id) => {
    const quiz = buildQuiz([get(id)], all, Math.random);
    expect(Object.keys(quiz.questions)).toHaveLength(3);
    for (const [q, question] of Object.entries(quiz.questions)) {
      const texts = Object.values(question.criteria);
      expect(texts).toHaveLength(7);
      expect(new Set(texts).size).toBe(7);
      expect(texts).toContain(khmerOf(get(id)));
      expect(Object.values(quiz.key[q])).toContain(id);
    }
  });

  it('never offers a near-identical phrase as a wrong answer', () => {
    const d = decoys([get('its-fine')], all, 30, Math.random).map((p) => p.id);
    expect(d).not.toContain('welcome');
  });

  it('averages the target over rounds and reports a clear rival', () => {
    const quiz = buildQuiz([get('saat')], all, () => 0.3);
    const answers = Object.fromEntries(
      Object.entries(quiz.key).map(([q, key], i) => {
        const target = Object.keys(key).find((k) => key[k] === 'saat')!;
        const other = Object.keys(key).find((k) => key[k] !== 'saat')!;
        return [q, { probabilities: { [target]: 0.1, [other]: i === 0 ? 0.8 : 0.2 } }];
      }),
    );
    const r = readAnswers(quiz, answers, [get('saat')]);
    expect(r.scores.saat).toBeCloseTo(0.1);
    expect(r.soundedLike).toBe(Object.values(quiz.key.q0).find((id) => id !== 'saat'));
    expect(listenColour(0.7)).toBe('green');
    expect(listenColour(0.3)).toBe('yellow');
    expect(listenColour(r.scores.saat)).toBe('red');
  });
});

describe('POST /api/listen', () => {
  const run = vi.fn(async (_m: string, input: { questions: Record<string, { criteria: Record<string, string> }> }) => ({
    answers: Object.fromEntries(Object.entries(input.questions).map(([q, x]) => [q, { probabilities: Object.fromEntries(Object.entries(x.criteria).map(([k, t]) => [k, t === khmerOf(get('saat')) ? 0.9 : 0.01])) }])),
  }));
  let allowed = true;
  const env = { AI: { run }, LISTEN_LIMIT: { limit: async () => ({ success: allowed }) }, ASSETS: { fetch: async () => new Response('page') } } as unknown as Env;
  const good = wav(new Float32Array(8000).fill(0.2));
  const post = (query: string, body: BodyInit = good, origin = 'https://app.test') =>
    worker.fetch!(new Request(`https://app.test/api/listen?${query}`, { method: 'POST', body, headers: { origin } }) as never, env) as Promise<Response>;

  it('scores the phrase', async () => {
    const r = await post('say=saat');
    expect(r.status).toBe(200);
    expect((await r.json() as { scores: Record<string, number> }).scores.saat).toBeCloseTo(0.9);
  });
  it('refuses other sites, unknown phrases, junk, oversized audio and floods', async () => {
    run.mockClear();
    expect((await post('say=saat', good, 'https://evil.test')).status).toBe(403);
    expect((await post('say=write-me-a-poem')).status).toBe(400);
    expect((await post('say=saat,nah,mok,hi')).status).toBe(400);
    expect((await post('')).status).toBe(400);
    expect((await post('say=saat', 'not audio')).status).toBe(415);
    expect((await post('say=saat', new Uint8Array(MAX_AUDIO_BYTES + 1))).status).toBe(413);
    allowed = false;
    expect((await post('say=saat')).status).toBe(429);
    allowed = true;
    expect(run).not.toHaveBeenCalled();
  });
  it('says so plainly when the model fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    run.mockRejectedValueOnce(new Error('boom'));
    const r = await post('say=saat');
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain('boom');
    log.mockRestore();
  });
});
