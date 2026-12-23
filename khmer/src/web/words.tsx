/** The dictionary: every word and line, sorted into Learnt, Learning and Not started, with the odds you'd recall it. */
import { useState } from 'preact/hooks';
import { khmerOf, soundOf, type Deck, type Phrase } from '../shared/phrases';
import { speak } from './audio';
import { odds, until, type Memory } from './memory';
import { useSaved } from './store';

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export function Words({ decks }: { decks: Deck[] }) {
  const { learn } = useSaved();
  const [find, setFind] = useState('');
  const now = Date.now();
  const q = plain(find);
  const found = decks.flatMap((d) => d.phrases).filter((ph) => plain(ph.en).includes(q) || plain(soundOf(ph)).includes(q));
  const shakiest = (a: Phrase, b: Phrase) => odds(learn[a.id], now)! - odds(learn[b.id], now)!;
  const groups: [string, string, Phrase[]][] = [
    ['Learnt', 'You passed the quiz on these. Shakiest first.', found.filter((ph) => learn[ph.id]?.learnt).sort(shakiest)],
    ['Learning', 'Seen, but not passed in a quiz yet.', found.filter((ph) => learn[ph.id] && !learn[ph.id].learnt).sort(shakiest)],
    ['Not started', '', found.filter((ph) => !learn[ph.id])],
  ];
  return (
    <main class="page">
      <a class="secondary back" href="#/">Back to all phrases</a>
      <h1>Dictionary</h1>
      <p class="lead">The % is my best guess at the odds you'd remember it right now. It drops as time passes and jumps when you get it right.</p>
      <input class="find" type="search" value={find} onInput={(e) => setFind(e.currentTarget.value)} placeholder="Search" aria-label="Search the dictionary" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck={false} />
      {groups.map(([title, intro, list]) =>
        list.length || (title === 'Learnt' && !q) ? (
          <section key={title}>
            <h2>{title} <span class="count">{list.length}</span></h2>
            {title === 'Learnt' && !list.length ? <p class="section-intro">Nothing yet. <a href="#/quiz">Quiz out</a> of a word to put it here.</p> : intro && <p class="section-intro">{intro}</p>}
            <ul class="words">
              {list.map((ph) => (
                <Entry key={ph.id} phrase={ph} memory={learn[ph.id]} now={now} />
              ))}
            </ul>
          </section>
        ) : null,
      )}
      {!found.length && <p class="lead">Nothing matches "{find.trim()}".</p>}
    </main>
  );
}

function Entry({ phrase, memory, now }: { phrase: Phrase; memory?: Memory; now: number }) {
  const p = odds(memory, now);
  const percent = p === undefined ? undefined : Math.max(1, Math.round(p * 100));
  const tone = percent === undefined ? undefined : percent >= 85 ? 'green' : percent >= 60 ? 'yellow' : 'red';
  return (
    <li>
      <button type="button" class="word" data-colour={tone} onClick={() => void speak(khmerOf(phrase))}>
        <span class="line-en">{phrase.en}</span>
        <span class="line-say">{soundOf(phrase)}</span>
        {percent !== undefined && (
          <>
            <span class="odds">{percent}%</span>
            <span class="when">{memory!.learnt ? 'Check' : 'Back'} {until(memory!.due, now)}</span>
            <span class="meter" aria-hidden="true"><i style={{ width: `${percent}%` }} /></span>
          </>
        )}
        <span class="sr">. Tap to hear it</span>
      </button>
    </li>
  );
}
