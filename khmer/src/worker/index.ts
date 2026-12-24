import { audioKey } from '../shared/audio-key';
import { MAX_AUDIO_BYTES, type ListenResult } from '../shared/listen';
import { decksFor, khmerOf, type Phrase, type Speaker } from '../shared/phrases';
import { assess, MODEL, type Answers, type Exam } from './judge';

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

  const player = `data:audio/wav;base64,${toBase64(audio)}`;
  const run = env.AI.run as (model: string, input: Exam) => Promise<{ answers?: Answers }>;
  const ask = async (exam: Exam) => {
    const { answers } = await run.call(env.AI, MODEL, exam);
    if (!answers) throw new Error('model returned no answers');
    return answers;
  };
  const attempt = async (target: Phrase) => {
    const file = await env.ASSETS.fetch(new URL(`/audio/${audioKey(khmerOf(target), speaker.gender)}.mp3`, url));
    if (!file.ok) throw new Error(`no recording for ${target.id}`);
    const reference = `data:audio/mpeg;base64,${toBase64(new Uint8Array(await file.arrayBuffer()))}`;
    return [target.id, await assess(ask, target, reference, player)] as const;
  };

  const started = Date.now();
  try {
    const result: ListenResult = Object.fromEntries(await Promise.all(targets.map(attempt)));
    return json(result);
  } catch (e) {
    console.error(JSON.stringify({ event: 'listen_failed', ids, ms: Date.now() - started, error: String(e) }));
    // On the free plan Workers AI stops for the day once its allowance is gone. Trying again won't help.
    if (/daily free allocation/i.test(String(e))) return fail(503, "The online listener has used up today's free allowance. It usually comes back within a day. Until then, use Learn mode here, or Chrome on Android or a computer.");
    return fail(502, "The listener isn't answering. Try again.");
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/listen') return listen(request, env, url);
    if (url.pathname.startsWith('/api/')) return fail(404, 'Not found.');
    // Only paths with no file behind them get this far. Screens live after the #, so a wrong address goes home.
    if (request.headers.get('sec-fetch-mode') === 'navigate') return Response.redirect(`${url.origin}/`, 302);
    return new Response('Not found.', { status: 404, headers: { 'cache-control': 'no-store' } });
  },
} satisfies ExportedHandler<Env>;
