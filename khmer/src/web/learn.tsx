/** Learn mode: teaches words, then makes you type them from memory. Runs on the recordings alone, no AI. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Colour } from '../shared/khmer';
import { khmerOf, soundOf, type Chunk, type Deck, type Phrase } from '../shared/phrases';
import { lessonNotes } from '../shared/tips';
import { markTyped, type Marked } from '../shared/typed';
import { canSpeak, chime, speak, stopSpeaking } from './audio';
import { answer, buildLesson, results, type Step } from './lesson';
import { recalled } from './memory';
import { Cloth, CloseButton, Plates } from './stage';
import { load, save, type Saved } from './store';

const hear = (ph: Phrase, slow = false) => speak(khmerOf(ph), { slow });
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function Learn({ decks, all, reteach }: { decks: Deck[]; all: Phrase[]; reteach?: boolean }) {
  const plan = () => buildLesson({ decks, all, learn: load().learn, now: Date.now(), reteach });
  const [steps, setSteps] = useState<Step[]>(plan);
  const [at, setAt] = useState(0);
  const step = steps[at] as Step | undefined;

  const next = () => {
    stopSpeaking();
    setAt((i) => i + 1);
  };
  // Always worked out from how things stood before the answer, so "I got it right" can replace the first mark.
  const before = useRef<{ at: number; steps: Step[]; learn: Saved['learn'] } | undefined>(undefined);
  const finish = (result: Colour | 'seen') => {
    if (!step) return;
    if (before.current?.at !== at) before.current = { at, steps, learn: load().learn };
    const was = before.current;
    if (step.kind === 'recall' && result !== 'seen') save({ learn: recalled(was.learn, step.phrase.id, result, Date.now(), !step.again) });
    setSteps(answer(was.steps, at, result));
  };

  if (!step) {
    return (
      <Summary
        steps={steps}
        onAgain={() => {
          before.current = undefined;
          setSteps(plan());
          setAt(0);
        }}
      />
    );
  }
  const View = step.kind === 'meet' ? Meet : step.kind === 'pick' ? Pick : Type;
  const top = (
    <header class="stage-top">
      <CloseButton />
      <Cloth cells={steps.map((s) => s.result ?? 'new')} at={at} label={`Step ${at + 1} of ${steps.length}`} />
    </header>
  );
  return <View key={at} step={step} top={top} finish={finish} next={next} />;
}

export interface ViewProps {
  step: Step;
  top: preact.JSX.Element;
  finish(result: Colour | 'seen'): void;
  next(): void;
  /** Quiz only: what passing or missing it means. */
  outcome?(result: Colour): string;
}

function Shell({ colour, top, children }: { colour?: Colour; top: preact.JSX.Element; children: preact.ComponentChildren }) {
  return (
    <main class="stage learn" data-colour={colour}>
      <div class="flood" aria-hidden="true" />
      {top}
      <div class="stage-body">{children}</div>
    </main>
  );
}

/** Enter moves on, except when a button or the text box has its own use for it. */
function useEnter(go: () => void, on = true) {
  useEffect(() => {
    if (!on) return;
    const f = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || (e.target as HTMLElement).closest('button, a, input')) return;
      e.preventDefault();
      go();
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  });
}

function HearButtons({ phrase }: { phrase: Phrase }) {
  if (!canSpeak(khmerOf(phrase))) return null;
  return (
    <div class="hear">
      <button type="button" class="text-button" onClick={() => void hear(phrase)}>Hear it</button>
      <button type="button" class="text-button" onClick={() => void hear(phrase, true)}>Hear it slowly</button>
    </div>
  );
}

function Meet({ step: { phrase }, top, finish, next }: ViewProps) {
  useEffect(() => void hear(phrase), []);
  const go = () => {
    finish('seen');
    next();
  };
  useEnter(go);
  return (
    <Shell top={top}>
      <h1 class="cue">{phrase.en}</h1>
      <Plates phrase={phrase} onWord={(c) => void speak(c.kh)} />
      <HearButtons phrase={phrase} />
      <ul class="notes">
        {lessonNotes(phrase).map((n) => (
          <li key={n}>{n}</li>
        ))}
        <li class="quiet">{phrase.word ? 'Say it out loud with the voice a few times.' : 'Tap a word to hear it alone, then say the whole line with the voice.'}</li>
      </ul>
      <button type="button" class="primary" onClick={go}>Got it</button>
    </Shell>
  );
}

function Pick({ step: { phrase, options = [] }, top, finish, next }: ViewProps) {
  const [picked, setPicked] = useState<Phrase | null>(null);
  const right = picked?.id === phrase.id;
  useEffect(() => void hear(phrase), []);
  useEnter(next, !!picked);

  const choose = async (ph: Phrase) => {
    if (picked) return;
    const colour = ph.id === phrase.id ? 'green' : 'red';
    setPicked(ph);
    finish(colour);
    chime(colour);
  };
  useEffect(() => {
    if (!right) return;
    const t = setTimeout(next, 1100);
    return () => clearTimeout(t);
  }, [right]);

  return (
    <Shell top={top} colour={picked ? (right ? 'green' : 'red') : undefined}>
      <h1 class="cue small">What does this mean?</h1>
      <Plates phrase={phrase} bare={!picked} />
      <HearButtons phrase={phrase} />
      <ul class="answers">
        {options.map((ph) => (
          <li key={ph.id}>
            <button type="button" disabled={!!picked} data-colour={picked && (ph.id === phrase.id ? 'green' : ph === picked ? 'red' : undefined)} onClick={() => void choose(ph)}>
              {ph.en}
            </button>
          </li>
        ))}
      </ul>
      {picked && !right && <button type="button" class="primary" onClick={next}>Next</button>}
    </Shell>
  );
}

export function Type({ step: { kind, phrase, again }, top, finish, next, outcome }: ViewProps) {
  const memory = kind === 'recall';
  const quiz = kind === 'quiz';
  const [text, setText] = useState('');
  const [marked, setMarked] = useState<(Marked & { helped: boolean }) | null>(null);
  const [used, setUsed] = useState<number[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const live = useRef(true);
  useLayoutEffect(() => {
    input.current?.focus();
    return () => void (live.current = false);
  }, []);

  const check = async (answered: string) => {
    const m = markTyped(phrase, answered);
    // A word you had to hear isn't remembered yet, so it's yellow at best.
    const helped = m.colour === 'green' && used.length > 0;
    const colour = helped ? 'yellow' : m.colour;
    setMarked({ ...m, colour, helped, chunkColours: m.chunkColours.map((c, i) => (c === 'green' && used.includes(i) ? 'yellow' : c)) });
    finish(colour);
    chime(colour);
    await wait(420);
    if (!live.current) return;
    await hear(phrase);
    if (colour !== 'green' || !live.current) return;
    // Leave time to read the note when it was spelled differently.
    await wait(m.exact && !quiz ? 500 : 1900);
    if (live.current) next();
  };
  // Khmer in English letters has no fixed spelling, so the player gets the last word on their own answer.
  const claim = async () => {
    input.current?.focus();
    setMarked({ colour: 'green', chunkColours: phrase.chunks.map(() => 'green'), exact: false, helped: false });
    finish('green');
    chime('green');
    await wait(1900);
    if (live.current) next();
  };
  useEnter(next, !!marked);

  const hidden = memory && !marked;
  const tapWord = (c: Chunk, i: number) => {
    if (!marked) input.current?.focus();
    if (hidden && used.includes(i)) return;
    if (hidden) setUsed([...used, i]);
    void speak(c.kh);
  };

  const said = marked && verdict(phrase, marked, text);
  const claimable = marked && marked.colour !== 'green' && !used.length && !!text.trim();
  const plates = <Plates phrase={phrase} colours={marked?.chunkColours} hint={!marked && !memory} hidden={hidden} used={used} onWord={tapWord} />;
  return (
    <Shell top={top} colour={marked?.colour}>
      <h1 class="cue">{phrase.en}</h1>
      {/* Even blank plates give away how many words there are, so the quiz shows none until you've answered. */}
      {!quiz && plates}
      <form
        class="typing"
        onSubmit={(e) => {
          e.preventDefault();
          if (marked) next();
          else if (text.trim()) void check(text);
        }}
      >
        <input
          ref={input}
          type="text"
          value={text}
          onInput={(e) => !marked && setText(e.currentTarget.value)}
          readOnly={!!marked}
          aria-label={`Type "${phrase.en}" in Khmer, in English letters`}
          placeholder="Type how it sounds"
          autocomplete="off"
          autocapitalize="none"
          autocorrect="off"
          spellcheck={false}
          enterkeyhint={marked ? 'next' : 'go'}
        />
        <button type="submit" class="primary" disabled={!marked && !text.trim()}>{marked ? 'Next' : 'Check'}</button>
      </form>
      <div class="status" aria-live="polite">
        {said ? (
          <>
            {/* Straight under the text box, so an open keyboard doesn't cover it. */}
            <div class="mark">
              <p class="status-title">{said.title}</p>
              {claimable && <button type="button" class="claim" onClick={() => void claim()}>I got it right</button>}
            </div>
            {quiz ? <p>{outcome?.(marked.colour)}</p> : said.detail && <p>{said.detail}</p>}
          </>
        ) : (
          <>
            <p class="quiet">{quiz ? 'No hints. Spelling is loose, the sounds count.' : again ? 'One more go at this one.' : memory ? 'From memory. Stuck on a word? Tap it to hear it once.' : 'The first letters are there to help.'}</p>
            <div class="hear">
              {!memory && !quiz && canSpeak(khmerOf(phrase)) && <button type="button" class="text-button" onClick={() => { void hear(phrase); input.current?.focus(); }}>Hear it</button>}
              <button type="button" class="text-button" onClick={() => void check('')}>I don't know</button>
            </div>
          </>
        )}
      </div>
      {quiz && marked && plates}
    </Shell>
  );
}

function verdict(phrase: Phrase, m: Marked & { helped: boolean }, text: string): { title: string; detail?: string } {
  if (m.colour === 'green') return { title: 'Got it', detail: m.exact ? undefined : `Here it's spelled “${soundOf(phrase)}”.` };
  if (m.helped) return { title: 'Right, with help', detail: 'Next time without listening.' };
  const weak = phrase.chunks.filter((_, i) => m.chunkColours[i] !== 'green').map((c) => c.say);
  if (m.colour === 'yellow') return { title: 'Close', detail: weak.length < phrase.chunks.length ? `Look at “${weak.join(' … ')}” again.` : `You put “${text.trim()}”.` };
  return { title: text.trim() ? 'Not that one' : 'Here it is', detail: 'Read it, say it with the voice. It comes back in a moment.' };
}

function Summary({ steps, onAgain }: { steps: Step[]; onAgain(): void }) {
  const list = useMemo(() => results(steps), [steps]);
  const green = list.filter((r) => r.colour === 'green').length;
  return (
    <main class="page summary">
      <h1>{green === list.length ? `All ${list.length} remembered` : `${green} of ${list.length} remembered`}</h1>
      <Cloth cells={list.map((r) => r.colour)} label={`${green} of ${list.length} typed from memory`} />
      <ul class="lines">
        {list.map(({ phrase }) => (
          <li key={phrase.id}>
            <span class="line-en">{phrase.en}</span>
            <span class="line-say">{soundOf(phrase)}</span>
            {canSpeak(khmerOf(phrase)) && (
              <button type="button" class="text-button" onClick={() => void hear(phrase)} aria-label={`Hear ${phrase.en}`}>Hear it</button>
            )}
          </li>
        ))}
      </ul>
      <div class="actions">
        <a class="primary" href={`#/deck/pick/${list.map((r) => r.phrase.id).join('+')}`}>Now say them out loud</a>
        <button type="button" class="secondary" onClick={onAgain}>Another lesson</button>
        <a class="secondary" href="#/">Back to all phrases</a>
      </div>
    </main>
  );
}
