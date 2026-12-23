/** Quiz out: the English and nothing else. Pass and the word is learnt, until a later check says otherwise. */
import { useMemo, useRef, useState } from 'preact/hooks';
import type { Colour } from '../shared/khmer';
import { soundOf, type Deck, type Phrase } from '../shared/phrases';
import { stopSpeaking } from './audio';
import { Type } from './learn';
import { buildQuiz, quizzed, until } from './memory';
import { Cloth, CloseButton } from './stage';
import { load, save, useSaved, type Saved } from './store';

export function QuizHome({ decks }: { decks: Deck[] }) {
  const { learn } = useSaved();
  const now = Date.now();
  const learnt = decks.flatMap((d) => d.phrases).map((ph) => learn[ph.id]).filter((m) => m?.learnt);
  const checks = learnt.filter((m) => m.due <= now).length;
  const next = Math.min(...learnt.map((m) => m.due));
  return (
    <main class="page">
      <a class="secondary back" href="#/">Back to all phrases</a>
      <h1>Quiz out</h1>
      <p class="lead">You get the English and nothing else. Type it right and it moves to Learnt. I'll check it again later, leaving it longer each time you pass.</p>
      <a class="primary" href="#/quiz/all">{checks ? `Check ${checks} learnt ${checks === 1 ? 'word' : 'words'} and more` : 'Start a quiz'}</a>
      {learnt.length > 0 && !checks && <p class="quiet after">{learnt.length} learnt. Next check {until(next, now)}.</p>}
      <h2>Quiz one set</h2>
      <ul class="songbook">
        {decks.map((d) => {
          const cells = d.phrases.map((ph) => (learn[ph.id]?.learnt ? 'green' : learn[ph.id] ? 'seen' : 'new'));
          const n = cells.filter((c) => c === 'green').length;
          return (
            <li key={d.id}>
              <a href={`#/quiz/${d.id}`}>
                <span class="song-title">{d.title}</span>
                <span class="song-best">{n} of {cells.length} learnt</span>
                <Cloth cells={cells} label={`${n} of ${cells.length} learnt`} />
              </a>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

interface Question {
  phrase: Phrase;
  result?: Colour;
}

export function Quiz({ decks }: { decks: Deck[] }) {
  const plan = (): Question[] => buildQuiz(decks, load().learn, Date.now()).map((phrase) => ({ phrase }));
  const [list, setList] = useState<Question[]>(plan);
  const [at, setAt] = useState(0);
  // How things stood before the answer, so "I got it right" can replace the first mark.
  const before = useRef<{ at: number; learn: Saved['learn'] } | undefined>(undefined);
  const question = list[at] as Question | undefined;

  if (!question) {
    return (
      <Results
        list={list}
        onAgain={() => {
          before.current = undefined;
          setList(plan());
          setAt(0);
        }}
      />
    );
  }
  const { phrase } = question;
  const finish = (result: Colour | 'seen') => {
    if (result === 'seen') return;
    if (before.current?.at !== at) before.current = { at, learn: load().learn };
    save({ learn: quizzed(before.current.learn, phrase.id, result, Date.now()) });
    setList((all) => all.map((q, i) => (i === at ? { ...q, result } : q)));
  };
  const outcome = (result: Colour) => {
    if (result === 'green') return `Learnt. I'll check it again ${until(load().learn[phrase.id].due, Date.now())}.`;
    return before.current?.learn[phrase.id]?.learnt ? 'Back to Learn with this one.' : 'Not learnt yet.';
  };
  return (
    <Type
      key={at}
      step={{ kind: 'quiz', phrase }}
      finish={finish}
      outcome={outcome}
      next={() => {
        stopSpeaking();
        setAt((i) => i + 1);
      }}
      top={
        <header class="stage-top">
          <CloseButton />
          <Cloth cells={list.map((q) => q.result ?? 'new')} at={at} label={`Question ${at + 1} of ${list.length}`} />
        </header>
      }
    />
  );
}

function Results({ list, onAgain }: { list: Question[]; onAgain(): void }) {
  const { learn } = useSaved();
  const now = useMemo(() => Date.now(), []);
  const missed = list.filter((q) => q.result !== 'green');
  const ids = (qs: Question[]) => qs.map((q) => q.phrase.id).join('+');
  return (
    <main class="page summary">
      <h1>{missed.length ? `${list.length - missed.length} of ${list.length} learnt` : `All ${list.length} learnt`}</h1>
      <Cloth cells={list.map((q) => q.result ?? 'new')} label={`${list.length - missed.length} of ${list.length} right`} />
      <ul class="lines">
        {list.map(({ phrase, result }) => (
          <li key={phrase.id}>
            <span class="line-en">{phrase.en}</span>
            <span class="line-say">{soundOf(phrase)}</span>
            <span class="line-note" data-colour={result}>{result === 'green' ? `Next check ${until(learn[phrase.id]?.due ?? now, now)}` : 'Not yet'}</span>
          </li>
        ))}
      </ul>
      <div class="actions">
        <a class="primary" href={`#/deck/pick/${ids(list)}`}>Now say them out loud</a>
        {missed.length > 0 && <a class="outline" href={`#/learn/pick/${ids(missed)}`}>Learn the ones you missed</a>}
        <button type="button" class="secondary" onClick={onAgain}>Another quiz</button>
        <a class="secondary" href="#/words">Open the dictionary</a>
        <a class="secondary" href="#/">Back to all phrases</a>
      </div>
    </main>
  );
}
