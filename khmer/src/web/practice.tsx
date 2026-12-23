import { useEffect, useRef, useState } from 'preact/hooks';
import type { Colour } from '../shared/khmer';
import { khmerOf, type Chunk, type Deck, type Phrase, type Speaker } from '../shared/phrases';
import { spellingTip } from '../shared/tips';
import { canSpeak, speak } from './audio';
import { feedback, nonResult } from './feedback';
import type { Heard } from './listen';
import { recalled } from './memory';
import { buildRound, FROM_MEMORY, RANK, record } from './rounds';
import { Cloth, CloseButton, MicButton, phaseLabel, Plates, Stage, useMic } from './stage';
import { load, save } from './store';

interface Slot {
  phrase: Phrase;
  best?: Colour;
  /** Second go at something missed earlier in the round. */
  again?: boolean;
  fromMemory: boolean;
}

export function Practice({ decks, speaker, title }: { decks: Deck[]; speaker: Speaker; title: string }) {
  const newRound = (): Slot[] => buildRound(decks, load().items, Date.now()).map((phrase) => ({ phrase, fromMemory: (load().items[phrase.id]?.level ?? 0) >= FROM_MEMORY }));
  const [slots, setSlots] = useState<Slot[]>(newRound);
  const [at, setAt] = useState(0);
  const [heard, setHeard] = useState<Heard | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [peek, setPeek] = useState(false);
  const [used, setUsed] = useState<number[]>([]);
  const mic = useMic(speaker);
  const timer = useRef(0);

  const slot = slots[at] as Slot | undefined;
  const phrase = slot?.phrase;
  const hidden = !!slot?.fromMemory && !peek && !heard;

  const next = () => {
    clearTimeout(timer.current);
    mic.cancel();
    setSlots((list) => {
      const cur = list[at];
      if (!cur || cur.again || cur.best === 'green') return list;
      return [...list, { phrase: cur.phrase, again: true, fromMemory: false }];
    });
    setHeard(null);
    setMessage(null);
    setTries(0);
    setPeek(false);
    setUsed([]);
    setAt((i) => i + 1);
  };

  const talk = async () => {
    if (!phrase) return;
    clearTimeout(timer.current);
    setHeard(null);
    setMessage(null);
    const o = await mic.start([phrase]);
    if (o.kind !== 'heard') return setMessage(nonResult(o));
    const { colour } = o.heard;
    setHeard(o.heard);
    setTries((n) => n + 1);
    setSlots((list) => list.map((s, i) => (i === at && (!s.best || RANK[colour] > RANK[s.best]) ? { ...s, best: colour } : s)));
    const first = tries === 0 && !slot?.again;
    save({ items: record(load().items, phrase.id, colour, Date.now(), first) });
    // Said right with the words hidden and no listening counts as remembering it. A miss doesn't count against you: it may be the listener.
    if (first && hidden && !used.length && colour === 'green') save({ learn: recalled(load().learn, phrase.id, colour, Date.now(), true) });
  };

  // Green moves on by itself, after a moment to enjoy it.
  useEffect(() => {
    if (heard?.colour !== 'green') return;
    timer.current = window.setTimeout(next, 1700);
    return () => clearTimeout(timer.current);
  }, [heard]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || (e.target as HTMLElement).closest('button, a')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (mic.phase) mic.stop();
        else void talk();
      }
      if (e.code === 'Enter' || e.code === 'ArrowRight') next();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  if (!phrase || !slot) {
    return (
      <Summary
        slots={slots}
        title={title}
        onAgain={() => {
          setSlots(newRound());
          setAt(0);
        }}
      />
    );
  }

  const text = khmerOf(phrase);
  const said = heard && feedback(heard, tries);
  const audible = canSpeak(text) && !mic.phase;
  const tapWord = (c: Chunk, i: number) => {
    // Never into an open mic.
    if (mic.phase || used.includes(i)) return;
    setUsed([...used, i]);
    void speak(c.kh);
  };

  return (
    <Stage
      colour={heard?.colour}
      top={
        <>
          <CloseButton />
          <Cloth cells={slots.map((s) => s.best ?? 'new')} at={at} label={`Phrase ${at + 1} of ${slots.length}`} />
        </>
      }
      controls={
        <>
          <button type="button" class="side" disabled={!audible} onClick={() => { setPeek(true); void speak(text, { slow: tries > 0 && heard?.colour !== 'green' }); }}>
            {tries > 0 && heard?.colour !== 'green' ? 'Hear it slowly' : 'Hear it'}
          </button>
          <MicButton mic={mic} onTap={() => void talk()} label={heard ? 'Try again' : 'Speak'} />
          <button type="button" class="side" onClick={next}>
            {heard ? 'Next' : 'Skip'}
          </button>
        </>
      }
    >
      <h1 class="cue">{phrase.en}</h1>
      <Plates phrase={phrase} colours={heard?.chunkColours} hidden={hidden} used={used} onWord={hidden ? tapWord : undefined} />
      <div class="status" aria-live="polite">
        {mic.phase ? (
          <p class="status-title">{phaseLabel(mic.phase)}</p>
        ) : said ? (
          <>
            <p class="status-title">{said.title}</p>
            {said.detail && <p>{said.detail}</p>}
          </>
        ) : message ? (
          <p>{message}</p>
        ) : (
          <p class="quiet">{slot.again ? 'One more go at this one.' : hidden ? 'From memory. Stuck on a word? Tap it to hear it once.' : (phrase.note ?? spellingTip(phrase) ?? 'Tap the mic and say it out loud.')}</p>
        )}
      </div>
    </Stage>
  );
}

function Summary({ slots, title, onAgain }: { slots: Slot[]; title: string; onAgain(): void }) {
  const final = new Map<string, Slot>();
  for (const s of slots) {
    const prev = final.get(s.phrase.id);
    if (!prev || RANK[s.best ?? 'red'] >= RANK[prev.best ?? 'red']) final.set(s.phrase.id, s);
  }
  const list = [...final.values()];
  const green = list.filter((s) => s.best === 'green');
  const rest = list.filter((s) => s.best !== 'green');
  return (
    <main class="page summary">
      <h1>{green.length === list.length ? 'All green' : `${green.length} of ${list.length} green`}</h1>
      <Cloth cells={list.map((s) => s.best ?? 'new')} label={`${green.length} of ${list.length} green`} />
      {rest.length > 0 && (
        <>
          <h2>These come back next round</h2>
          <ul class="lines">
            {rest.map((s) => (
              <li key={s.phrase.id}>
                <span class="line-en">{s.phrase.en}</span>
                <span class="line-say">{s.phrase.chunks.map((c) => c.say).join(' ')}</span>
                {canSpeak(khmerOf(s.phrase)) && (
                  <button type="button" class="text-button" onClick={() => void speak(khmerOf(s.phrase))} aria-label={`Hear ${s.phrase.en}`}>
                    Hear it
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <div class="actions">
        <button type="button" class="primary" onClick={onAgain}>Another round of {title.toLowerCase()}</button>
        {rest.length > 0 && <a class="outline" href={`#/learn/pick/${rest.map((s) => s.phrase.id).join('+')}`}>Learn the ones you missed</a>}
        <a class="secondary" href="#/">Back to all phrases</a>
      </div>
    </main>
  );
}
