/**
 * One way to listen, whichever engine is behind it. Give it the phrases the player might say and it
 * comes back with the best match and a colour.
 */
import { judge, type Colour } from '../shared/khmer';
import { listenColour, type ListenResult } from '../shared/listen';
import type { Phrase, Speaker } from '../shared/phrases';
import { listenNative, nativeLikely } from './native';
import { MicError, record } from './recorder';
import { load, save, type EnginePref } from './store';

export interface Heard {
  phrase: Phrase;
  colour: Colour;
  chunkColours: Colour[];
  /** Khmer text the recogniser wrote down, when it gives text. */
  transcript?: string;
  /** Id of another phrase it sounded more like. */
  soundedLike?: string;
}

export type Outcome =
  | { kind: 'heard'; heard: Heard }
  | { kind: 'silence' }
  | { kind: 'cancelled' }
  | { kind: 'problem'; message: string };

export interface Session {
  outcome: Promise<Outcome>;
  stop(): void;
  cancel(): void;
}

export type Phase = 'waiting' | 'speaking' | 'thinking';

const problem = (message: string): Outcome => ({ kind: 'problem', message });
const NO_MIC = 'The microphone is blocked. Allow it for this site in your browser settings, then try again.';
const MISSING_MIC = "This browser can't use the microphone. If you opened this inside another app, open it in Chrome or Safari.";
const OFFLINE = "You're offline. Listening needs a connection.";

export function activeEngine(pref: EnginePref = load().engine): 'browser' | 'cloud' {
  if (pref === 'cloud') return 'cloud';
  if (pref === 'browser') return 'browser';
  return nativeLikely() && !load().nativeFailed ? 'browser' : 'cloud';
}

export function listenFor(phrases: Phrase[], speaker: Speaker, on: { phase(p: Phase): void; level(l: number): void }): Session {
  return activeEngine() === 'browser' ? viaBrowser(phrases, on) : viaCloud(phrases, speaker, on);
}

function viaBrowser(phrases: Phrase[], on: { phase(p: Phase): void; level(l: number): void }): Session {
  on.phase('waiting');
  const s = listenNative(() => on.phase('speaking'));
  return {
    stop: () => {
      on.phase('thinking');
      s.stop();
    },
    cancel: s.cancel,
    outcome: s.result.then((r): Outcome => {
      switch (r.kind) {
        case 'heard':
          return { kind: 'heard', heard: best(phrases, r.guesses) };
        case 'denied':
          return problem(NO_MIC);
        case 'offline':
          return problem(OFFLINE);
        case 'unsupported':
          save({ nativeFailed: true, engine: 'auto' });
          return problem("This browser can't do Khmer itself, so I've switched to the online listener. Tap and say it again.");
        default:
          return r;
      }
    }),
  };
}

export function best(phrases: Phrase[], guesses: string[]): Heard {
  const ranked = phrases.map((phrase) => ({ phrase, v: judge(phrase, guesses) })).sort((a, b) => b.v.score - a.v.score);
  const { phrase, v } = ranked[0];
  return { phrase, colour: v.colour, chunkColours: v.chunkColours, transcript: v.heard };
}

function viaCloud(phrases: Phrase[], speaker: Speaker, on: { phase(p: Phase): void; level(l: number): void }): Session {
  on.phase('waiting');
  let cancelled = false;
  let stopEarly = false;
  let rec: Awaited<ReturnType<typeof record>> | undefined;
  const run = async (): Promise<Outcome> => {
    if (!navigator.onLine) return problem(OFFLINE);
    let speaking = false;
    try {
      rec = await record((level, talking) => {
        on.level(level);
        if (talking && !speaking) {
          speaking = true;
          on.phase('speaking');
        }
      });
    } catch (e) {
      return problem(e instanceof MicError && e.reason === 'denied' ? NO_MIC : MISSING_MIC);
    }
    if (cancelled) rec.cancel();
    else if (stopEarly) rec.stop();
    const r = await rec.result;
    if (r.kind !== 'audio') return r;
    on.phase('thinking');
    const q = new URLSearchParams({ say: phrases.map((ph) => ph.id).join(','), me: speaker.me, g: speaker.gender });
    let res: Response;
    try {
      res = await fetch(`/api/listen?${q}`, { method: 'POST', body: r.wav, headers: { 'content-type': 'audio/wav' }, signal: AbortSignal.timeout(12000) });
    } catch {
      return problem(navigator.onLine ? "The listener didn't answer. Try again." : OFFLINE);
    }
    if (cancelled) return { kind: 'cancelled' };
    const body = (await res.json().catch(() => null)) as (ListenResult & { error?: string }) | null;
    if (!res.ok || !body) return problem(body?.error ?? "The listener isn't answering. Try again.");
    const [id, p] = Object.entries(body.scores).sort((a, b) => b[1] - a[1])[0];
    const phrase = phrases.find((ph) => ph.id === id)!;
    const colour = listenColour(p);
    return { kind: 'heard', heard: { phrase, colour, chunkColours: phrase.chunks.map(() => colour), soundedLike: body.soundedLike } };
  };
  return {
    outcome: run(),
    stop: () => {
      stopEarly = true;
      rec?.stop();
    },
    cancel: () => {
      cancelled = true;
      rec?.cancel();
    },
  };
}
