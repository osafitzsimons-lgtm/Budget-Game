/** Chrome's own recogniser. It uses Google's Khmer model, is free, and returns several guesses. */

interface SpeechEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface SpeechRecognition {
  lang: string;
  maxAlternatives: number;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SpeechEvent) => void) | null;
  onspeechstart: (() => void) | null;
  onnomatch: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export type Heard =
  | { kind: 'heard'; guesses: string[] }
  | { kind: 'silence' }
  | { kind: 'cancelled' }
  /** Microphone permission refused. */
  | { kind: 'denied' }
  /** This browser has the feature but can't do Khmer. Use the other engine from now on. */
  | { kind: 'unsupported' }
  | { kind: 'offline' };

const ctor = (): (new () => SpeechRecognition) | undefined => {
  const w = globalThis as unknown as Record<string, new () => SpeechRecognition>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export function nativeLikely(ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints): boolean {
  if (!ctor()) return false;
  // Every iPhone and iPad browser is Safari underneath, and Apple has no Khmer.
  const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (touchPoints > 1 || !/Chrome\//.test(ua)));
  return !apple && /Chrome\//.test(ua);
}

export interface NativeSession {
  result: Promise<Heard>;
  stop(): void;
  cancel(): void;
}

export function listenNative(onSpeech: () => void): NativeSession {
  const Rec = ctor()!;
  const rec = new Rec();
  rec.lang = 'km-KH';
  rec.maxAlternatives = 5;
  rec.interimResults = false;
  rec.continuous = false;
  let settle!: (h: Heard) => void;
  let settled = false;
  const result = new Promise<Heard>((r) => {
    settle = (h) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      r(h);
    };
  });
  // Some browsers accept Khmer and then never answer.
  const timer = setTimeout(() => {
    settle({ kind: 'silence' });
    rec.abort();
  }, 15000);
  rec.onspeechstart = onSpeech;
  rec.onresult = (e) => {
    const guesses = Array.from(e.results[0] ?? [], (g) => g.transcript).filter((t) => t.trim());
    settle(guesses.length ? { kind: 'heard', guesses } : { kind: 'silence' });
  };
  rec.onnomatch = () => settle({ kind: 'silence' });
  rec.onerror = ({ error }) => {
    if (error === 'no-speech') settle({ kind: 'silence' });
    else if (error === 'aborted') settle({ kind: 'cancelled' });
    else if (error === 'not-allowed' || error === 'audio-capture') settle({ kind: 'denied' });
    else if (error === 'network' && !navigator.onLine) settle({ kind: 'offline' });
    else settle({ kind: 'unsupported' });
  };
  rec.onend = () => settle({ kind: 'silence' });
  try {
    rec.start();
  } catch {
    settle({ kind: 'unsupported' });
  }
  return {
    result,
    stop: () => rec.stop(),
    cancel: () => {
      settle({ kind: 'cancelled' });
      rec.abort();
    },
  };
}
