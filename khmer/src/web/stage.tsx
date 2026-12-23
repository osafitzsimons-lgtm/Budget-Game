/** Pieces shared by practice rounds and scenes: the word plates, the mic, the flood of colour. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Colour } from '../shared/khmer';
import type { Chunk, Phrase, Speaker } from '../shared/phrases';
import { firstLetters } from '../shared/typed';
import { chime, stopSpeaking } from './audio';
import { listenFor, type Outcome, type Phase, type Session } from './listen';

export function useMic(speaker: Speaker) {
  const [phase, setPhase] = useState<Phase | null>(null);
  const [level, setLevel] = useState(0);
  const session = useRef<Session | null>(null);
  useEffect(() => () => session.current?.cancel(), []);

  const start = async (phrases: Phrase[]): Promise<Outcome> => {
    stopSpeaking();
    const s = listenFor(phrases, speaker, { phase: setPhase, level: setLevel });
    session.current = s;
    const outcome = await s.outcome;
    if (session.current === s) {
      session.current = null;
      setPhase(null);
      setLevel(0);
    }
    if (outcome.kind === 'heard') chime(outcome.heard.colour);
    return outcome;
  };
  return { phase, level, start, stop: () => session.current?.stop(), cancel: () => session.current?.cancel() };
}

export type Mic = ReturnType<typeof useMic>;

interface PlatesProps {
  phrase: Phrase;
  colours?: Colour[];
  hidden?: boolean;
  /** First letters only. */
  hint?: boolean;
  /** Leave out the meanings. */
  bare?: boolean;
  /** Makes each word a button. */
  onWord?(chunk: Chunk): void;
}

export function Plates({ phrase, colours, hidden, hint, bare, onWord }: PlatesProps) {
  return (
    <div class={`plates ${phrase.chunks.length > 4 ? 'many' : ''}`} aria-label={hidden ? 'Hidden until you say it' : undefined}>
      {phrase.chunks.map((c, i) => (
        <PlateBox key={i} colour={colours?.[i]} hidden={hidden} onTap={onWord && (() => onWord(c))}>
          <span class="say">{hint ? firstLetters(c.say) : c.say}</span>
          {!bare && <span class="gloss">{c.en}</span>}
        </PlateBox>
      ))}
    </div>
  );
}

function PlateBox({ colour, hidden, onTap, children }: { colour?: Colour; hidden?: boolean; onTap?(): void; children: ComponentChildren }) {
  const look = { class: 'plate', 'data-colour': colour, 'data-hidden': hidden || undefined };
  return onTap ? <button type="button" {...look} onClick={onTap}>{children}</button> : <div {...look}>{children}</div>;
}

const PHASE_LABEL: Record<Phase, string> = { waiting: 'Listening. Say it now', speaking: 'I can hear you', thinking: 'Checking' };
export const phaseLabel = (p: Phase): string => PHASE_LABEL[p];

export function MicButton({ mic, onTap, label = 'Speak' }: { mic: Mic; onTap(): void; label?: string }) {
  const busy = mic.phase === 'thinking';
  return (
    <button
      type="button"
      class="mic"
      data-phase={mic.phase ?? 'idle'}
      style={{ '--level': mic.level.toFixed(2) }}
      disabled={busy}
      aria-label={mic.phase ? 'Stop listening' : label}
      onClick={() => (mic.phase ? mic.stop() : onTap())}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {mic.phase && !busy ? (
          <rect x="7" y="7" width="10" height="10" rx="2" />
        ) : (
          <path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 1 0-7 0v5A3.5 3.5 0 0 0 12 15Zm6.5-3.5a1 1 0 1 0-2 0 4.5 4.5 0 0 1-9 0 1 1 0 1 0-2 0 6.5 6.5 0 0 0 5.5 6.42V20H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-2.08a6.5 6.5 0 0 0 5.5-6.42Z" />
        )}
      </svg>
    </button>
  );
}

/** Strip of cloth: one check per phrase, dyed by how well you last said it. */
export function Cloth({ cells, at, label }: { cells: (Colour | 'new' | 'seen')[]; at?: number; label: string }) {
  return (
    <div class="cloth" role="img" aria-label={label}>
      {cells.map((c, i) => (
        <i key={i} data-colour={c} data-at={i === at || undefined} />
      ))}
    </div>
  );
}

export function Stage({ colour, top, children, controls }: { colour?: Colour; top: ComponentChildren; children: ComponentChildren; controls: ComponentChildren }) {
  return (
    <main class="stage" data-colour={colour}>
      <div class="flood" aria-hidden="true" />
      <header class="stage-top">{top}</header>
      <div class="stage-body">{children}</div>
      <footer class="controls">{controls}</footer>
    </main>
  );
}

export function CloseButton() {
  return (
    <a class="icon-button" href="#/" aria-label="Back to all phrases">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </a>
  );
}
