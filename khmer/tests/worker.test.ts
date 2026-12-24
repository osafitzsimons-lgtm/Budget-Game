import { existsSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { audioKey } from '../src/shared/audio-key';
import { grade, LINE, MAX_AUDIO_BYTES, WORD } from '../src/shared/listen';
import { DEFAULT_SPEAKER, decksFor, khmerOf, type Gender, type Role } from '../src/shared/phrases';
import { line, SCENES } from '../src/shared/scenes';
import type { Exam } from '../src/worker/judge';
import worker from '../src/worker/index';
import files from '../src/web/audio-files.json';
import { wav } from '../src/web/recorder';

const all = decksFor(DEFAULT_SPEAKER).flatMap((d) => d.phrases);
const get = (id: string) => all.find((p) => p.id === id)!;

describe('grade', () => {
  it('uses the whole score for a single word', () => {
    expect(grade({ score: WORD.green, words: [] })).toEqual({ colour: 'green', chunkColours: ['green'] });
    expect(grade({ score: WORD.yellow, words: [] }).colour).toBe('yellow');
    expect(grade({ score: WORD.yellow - 0.01, words: [] }).colour).toBe('red');
  });
  it('is green all over when a line is right', () => {
    expect(grade({ score: LINE.green, words: [0.9, 0.4, 0.8] })).toEqual({ colour: 'green', chunkColours: ['green', 'green', 'green'] });
  });
  it('goes yellow and points at a word that was left out', () => {
    expect(grade({ score: 0.9, words: [0.9, 0.1, 0.8] })).toEqual({ colour: 'yellow', chunkColours: ['green', 'red', 'green'] });
  });
  it('always has a word to work on in yellow', () => {
    expect(grade({ score: 0.75, words: [0.9, 0.7, 0.8] })).toEqual({ colour: 'yellow', chunkColours: ['green', 'yellow', 'green'] });
  });
  it('is red all over when it was something else', () => {
    expect(grade({ score: 0.6, words: [0.9, 0.9] })).toEqual({ colour: 'red', chunkColours: ['red', 'red'] });
  });

  it("doesn't blame \"nah\", which the model can't hear reliably", () => {
    const says = ['oun', 'kro-oup', 'nah'];
    expect(grade({ score: 0.91, words: [0.95, 0.81, 0.15] }, says).colour).toBe('green');
    // The other words still count, and the one to work on is never "nah".
    expect(grade({ score: 0.91, words: [0.95, 0.2, 0.15] }, says)).toEqual({ colour: 'yellow', chunkColours: ['green', 'red', 'green'] });
    expect(grade({ score: 0.75, words: [0.95, 0.81, 0.15] }, says)).toEqual({ colour: 'yellow', chunkColours: ['green', 'yellow', 'green'] });
    expect(grade({ score: 0.6, words: [0.95, 0.81, 0.15] }, says).colour).toBe('red');
  });
});

describe('recordings', () => {
  it('has one for every line, for every kind of speaker', () => {
    const have = new Set(files);
    const missing: string[] = [];
    const need = (text: string, voice: Gender) => {
      const key = audioKey(text, voice);
      if (!have.has(key) || !existsSync(`public/audio/${key}.mp3`)) missing.push(`${voice} ${text}`);
    };
    for (const me of ['bong', 'oun'] as Role[])
      for (const gender of ['m', 'f'] as Gender[]) {
        const speaker = { me, gender };
        for (const ph of decksFor(speaker).flatMap((d) => d.phrases)) {
          need(khmerOf(ph), gender);
          for (const c of ph.chunks) need(c.kh, gender);
        }
        for (const sc of SCENES)
          for (const l of [...sc.beats.flatMap((b) => b.them ?? []), ...Object.values(sc.endings)]) need(line(l, speaker).kh, gender === 'm' ? 'f' : 'm');
      }
    expect(missing).toEqual([]);
  });
});

describe('POST /api/listen', () => {
  /** The words the pretend player says; everything else scores low. */
  let said = khmerOf(get('saat'));
  let allowed = true;
  const fetched: string[] = [];
  const reference = (e: Exam) => Buffer.from(e.audio[0].split(',')[1], 'base64').toString();
  const run = vi.fn(async (_model: string, e: Exam) => {
    const hit = reference(e) === audioKey(said, 'm') ? 0.9 : 0.5;
    return { answers: Object.fromEntries(Object.entries(e.questions).map(([q, x]) => [q, x.type === 'noul' ? { noul: hit } : { score: hit * 2 }])) };
  });
  const env = {
    AI: { run },
    LISTEN_LIMIT: { limit: async () => ({ success: allowed }) },
    ASSETS: {
      fetch: async (u: URL) => {
        const key = u.pathname.replace(/^\/audio\/|\.mp3$/g, '');
        fetched.push(key);
        return files.includes(key) ? new Response(key, { headers: { 'content-type': 'audio/mpeg' } }) : new Response('page', { headers: { 'content-type': 'text/html' } });
      },
    },
  } as unknown as Env;
  const good = wav(new Float32Array(8000).fill(0.2));
  const post = (query: string, body: BodyInit = good, origin = 'https://app.test') =>
    worker.fetch!(new Request(`https://app.test/api/listen?${query}`, { method: 'POST', body, headers: { origin } }) as never, env) as Promise<Response>;

  beforeEach(() => {
    run.mockClear();
    fetched.length = 0;
    allowed = true;
    said = khmerOf(get('saat'));
  });

  it('scores a single word with one question sheet', async () => {
    const r = await post('say=saat');
    expect(r.status).toBe(200);
    const { saat } = (await r.json()) as Record<string, { score: number; words: number[] }>;
    expect(saat.score).toBeCloseTo(0.9);
    expect(saat.words).toEqual([]);
    expect(run).toHaveBeenCalledTimes(1);
  });
  it('scores each word of a line, and picks out which line was said', async () => {
    const [a, b] = all.filter((p) => p.chunks.length > 2);
    said = khmerOf(b);
    const r = (await (await post(`say=${a.id},${b.id}`)).json()) as Record<string, { score: number; words: number[] }>;
    expect(r[b.id].score).toBeGreaterThan(r[a.id].score);
    expect(r[b.id].words).toHaveLength(b.chunks.length);
  });
  it("never tells the model the phrase in the call that gives the verdict", async () => {
    const target = all.find((p) => p.chunks.length > 2)!;
    await post(`say=${target.id}`);
    const verdict = run.mock.calls.map(([, e]) => e).filter((e) => e.questions.same);
    expect(verdict).toHaveLength(1);
    expect(Object.keys(verdict[0].questions)).toEqual(['same', 'close']);
    expect(JSON.stringify({ ...verdict[0], audio: [] })).not.toMatch(/\p{Script=Khmer}/u);
  });
  it("compares with a voice like the player's", async () => {
    await post('say=saat&g=f');
    expect(fetched).toEqual([audioKey(khmerOf(get('saat')), 'f')]);
  });
  it('refuses other sites, unknown phrases, junk, oversized audio and floods', async () => {
    expect((await post('say=saat', good, 'https://evil.test')).status).toBe(403);
    expect((await post('say=write-me-a-poem')).status).toBe(400);
    expect((await post('say=saat,nah,mok,hi')).status).toBe(400);
    expect((await post('')).status).toBe(400);
    expect((await post('say=saat', 'not audio')).status).toBe(415);
    expect((await post('say=saat', new Uint8Array(MAX_AUDIO_BYTES + 1))).status).toBe(413);
    allowed = false;
    expect((await post('say=saat')).status).toBe(429);
    expect(run).not.toHaveBeenCalled();
  });
  it('says so plainly when the model fails or leaves an answer out', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    run.mockRejectedValueOnce(new Error('boom'));
    const r = await post('say=saat');
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain('boom');
    run.mockResolvedValueOnce({ answers: {} });
    expect((await post('say=saat')).status).toBe(502);
    run.mockRejectedValueOnce(new Error('4006: you have used up your daily free allocation of 10,000 neurons'));
    const spent = await post('say=saat');
    expect(spent.status).toBe(503);
    expect(await spent.text()).toContain('within a day');
    log.mockRestore();
  });
});

describe('paths with no file', () => {
  const get = (path: string, headers = {}) => worker.fetch!(new Request(`https://app.test${path}`, { headers }) as never, {} as never) as Promise<Response>;
  it('are never answered with a page a browser would keep in place of the file', async () => {
    for (const path of ['/app/index-old.js', '/audio/gone.mp3']) {
      const r = await get(path);
      expect(r.status).toBe(404);
      expect(r.headers.get('cache-control')).toBe('no-store');
    }
  });
  it('send a visitor to the home page', async () => {
    const r = await get('/learn', { 'sec-fetch-mode': 'navigate' });
    expect(r.status).toBe(302);
    expect(r.headers.get('location')).toBe('https://app.test/');
  });
});
