import '@fontsource-variable/kantumruy-pro/index.css';
import './styles.css';
import { render } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { decksFor, type Deck } from '../shared/phrases';
import { SCENES } from '../shared/scenes';
import { stopSpeaking } from './audio';
import { Home } from './home';
import { Learn } from './learn';
import { Practice } from './practice';
import { Quiz, QuizHome } from './quiz';
import { ScenePlay } from './scene';
import { Settings } from './settings';
import { useSaved } from './store';
import { Words } from './words';

const route = () => location.hash.replace(/^#\/?/, '').split('/');

/** A deck by id, or "pick/saat+nah" for exactly those phrases. */
function findDeck(decks: Deck[], id: string, ids = ''): Deck | undefined {
  if (id !== 'pick') return decks.find((d) => d.id === id);
  const all = decks.flatMap((d) => d.phrases);
  const phrases = ids.split('+').flatMap((x) => all.find((ph) => ph.id === x) ?? []);
  return phrases.length ? { id, title: 'These ones', blurb: '', phrases } : undefined;
}

function App() {
  const [[name, id, ids], setRoute] = useState(route);
  const { speaker } = useSaved();
  const decks = useMemo(() => decksFor(speaker), [speaker]);
  useEffect(() => {
    const f = () => {
      stopSpeaking();
      setRoute(route());
      scrollTo(0, 0);
    };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);

  if (name === 'settings') return <Settings />;
  if (name === 'round') return <Practice key="round" decks={decks} speaker={speaker} title="Everything" />;
  if (name === 'words') return <Words decks={decks} />;
  const deck = (name === 'deck' || name === 'learn' || name === 'quiz') && findDeck(decks, id, ids);
  if (name === 'learn' && (deck || id === 'all')) return <Learn key={`${id}/${ids}`} decks={deck ? [deck] : decks} all={decks.flatMap((d) => d.phrases)} reteach={id === 'pick'} />;
  if (name === 'quiz') return deck || id === 'all' ? <Quiz key={`${id}/${ids}`} decks={deck ? [deck] : decks} /> : <QuizHome decks={decks} />;
  if (deck) return <Practice key={`${id}/${ids}`} decks={[deck]} speaker={speaker} title={deck.title} />;
  const scene = name === 'scene' && SCENES.find((x) => x.id === id);
  if (scene) return <ScenePlay key={id} scene={scene} speaker={speaker} />;
  return <Home decks={decks} />;
}

render(<App />, document.getElementById('app')!);
