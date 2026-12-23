import { MAX_AUDIO_BYTES } from '../shared/listen';
import { decksFor, type Phrase, type Speaker } from '../shared/phrases';
import { buildQuiz, readAnswers, type Answers } from './judge';

const MODEL = '@cf/cloudflare/clef-omni';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const fail = (status: number, error: string) => json({ error }, status);

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Reads the body, giving up as soon as it goes over the limit. */
async function readUpTo(body: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array | null> {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of body) {
    size += part.byteLength;
    if (size > limit) return null;
    parts.push(part);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.byteLength;
  }
  return out;
}

const isWav = (b: Uint8Array) => b.length > 44 && String.fromCharCode(...b.subarray(0, 4), ...b.subarray(8, 12)) === 'RIFFWAVE';

async function listen(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method !== 'POST' || !request.body) return fail(405, 'Send a recording.');
  if (request.headers.get('origin') !== url.origin) return fail(403, 'Not allowed from here.');

  // Only phrase ids are accepted, never text, so nobody can use this as a free AI endpoint.
  const speaker: Speaker = { me: url.searchParams.get('me') === 'oun' ? 'oun' : 'bong', gender: url.searchParams.get('g') === 'f' ? 'f' : 'm' };
  const all = decksFor(speaker).flatMap((d) => d.phrases);
  const ids = [...new Set((url.searchParams.get('say') ?? '').split(','))];
  const targets = ids.map((id) => all.find((ph) => ph.id === id)).filter((ph): ph is Phrase => !!ph);
  if (!targets.length || targets.length !== ids.length || ids.length > 3) return fail(400, 'Unknown phrase.');

  const { success } = await env.LISTEN_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'local' });
  if (!success) return fail(429, 'Too many tries at once. Wait a minute.');

  const audio = await readUpTo(request.body, MAX_AUDIO_BYTES);
  if (!audio) return fail(413, 'That recording is too long.');
  if (!isWav(audio)) return fail(415, 'Unreadable recording.');

  const quiz = buildQuiz(targets, all, Math.random);
  const started = Date.now();
  try {
    const run = env.AI.run as (model: string, input: unknown) => Promise<{ answers?: Answers; result?: { answers?: Answers } }>;
    const reply = await run.call(env.AI, MODEL, {
      model: 'clef-omni',
      state: 'A short recording of one person speaking Khmer (Cambodian).',
      audio: [`data:audio/wav;base64,${toBase64(audio)}`],
      questions: quiz.questions,
    });
    const answers = reply.answers ?? reply.result?.answers;
    if (!answers) throw new Error('model returned no answers');
    return json(readAnswers(quiz, answers, targets));
  } catch (e) {
    console.error(JSON.stringify({ event: 'listen_failed', ids, ms: Date.now() - started, error: String(e) }));
    return fail(502, "The listener isn't answering. Try again.");
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/listen') return listen(request, env, url);
    if (url.pathname.startsWith('/api/')) return fail(404, 'Not found.');
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
