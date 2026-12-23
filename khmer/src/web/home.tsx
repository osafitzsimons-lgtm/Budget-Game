import { soundOf, type Deck } from '../shared/phrases';
import { SCENES } from '../shared/scenes';
import { buildRound } from './rounds';
import { Cloth } from './stage';
import { colourFor, useSaved } from './store';

export function Home({ decks }: { decks: Deck[] }) {
  const s = useSaved();
  const round = buildRound(decks, s.items, Date.now());
  // Show off a full line from the round rather than a lone word.
  const next = round.find((ph) => !ph.word) ?? round[0];
  const all = decks.flatMap((d) => d.phrases);
  const green = all.filter((ph) => s.items[ph.id]?.last === 'green').length;
  const seen = all.map((ph) => s.learn[ph.id]).filter((m) => !!m);
  const due = seen.filter((m) => !m.learnt && m.due <= Date.now()).length;
  const learnt = seen.filter((m) => m.learnt);
  const checks = learnt.filter((m) => m.due <= Date.now()).length;
  const them = s.speaker.me === 'bong' ? 'oun' : 'bong';
  return (
    <main class="page home">
      <header class="home-top">
        <span class="logo">Niyeay</span>
        <a class="icon-button" href="#/settings" aria-label="Settings">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
        </a>
      </header>

      <section class="hero">
        <p class="hero-line">
          <span>{soundOf(next)}</span>
        </p>
        <h1>{next.en}</h1>
        <p class="hero-sub">{green ? `You've said ${green} of ${all.length} out loud and got green.` : 'Say it out loud. Green means they\'d understand you.'}</p>
        <a class="primary" href="#/round">{green ? 'Start a round' : 'Say your first one'}</a>
        <a class="outline" href="#/learn/all">{due ? `Learn: ${due} to remember` : seen.length ? 'Learn more words' : 'Learn the words first'}</a>
        <div class="tiles">
          <a href="#/quiz">
            <b>Quiz out</b>
            <span>{checks ? `${checks} to check` : 'No hints'}</span>
          </a>
          <a href="#/words">
            <b>Dictionary</b>
            <span>{learnt.length ? `${learnt.length} learnt` : 'What you know'}</span>
          </a>
        </div>
      </section>

      <section>
        <h2>Phrases</h2>
        <p class="section-intro">Tap one to say it out loud. Learn teaches it first, then you type it from memory.</p>
        <ul class="songbook">
          {decks.map((d) => {
            const cells = d.phrases.map((ph) => colourFor(s.items[ph.id]));
            const n = cells.filter((c) => c === 'green').length;
            const known = d.phrases.filter((ph) => s.learn[ph.id]).length;
            return (
              <li key={d.id} class="deck">
                <a href={`#/deck/${d.id}`}>
                  <span class="song-title">{d.title}</span>
                  <span class="song-blurb">{d.blurb}</span>
                  <Cloth cells={cells} label={`${n} of ${cells.length} green`} />
                </a>
                <a class="learn-link" href={`#/learn/${d.id}`} aria-label={`Learn ${d.title}, ${known} of ${cells.length} learned`}>
                  Learn <span>{known}/{cells.length}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2>Scenes</h2>
        <p class="section-intro">They talk, you answer. Best after a round or two of flirting.</p>
        <ul class="songbook">
          {SCENES.map((sc) => {
            const best = s.scenes[sc.id];
            return (
              <li key={sc.id}>
                <a href={`#/scene/${sc.id}`}>
                  <span class="song-title">{sc.title}</span>
                  {best && <span class="song-best">{best.green} of {best.total} green</span>}
                  <span class="song-blurb">{sc.place}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      <p class="who">
        You're {s.speaker.me}, they're {them}. <a href="#/settings">Change</a>
      </p>
    </main>
  );
}
