import '@fontsource-variable/kantumruy-pro/index.css';
import '@fontsource/moul/khmer-400.css';
import './styles.css';
import { render } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { decksFor } from '../shared/phrases';
import { SCENES } from '../shared/scenes';
import { stopSpeaking } from './audio';
import { Home } from './home';
import { Practice } from './practice';
import { ScenePlay } from './scene';
import { Settings } from './settings';
import { useSaved } from './store';

const route = () => location.hash.replace(/^#\/?/, '').split('/');

function App() {
  const [[name, id], setRoute] = useState(route);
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
  const deck = name === 'deck' && decks.find((d) => d.id === id);
  if (deck) return <Practice key={id} decks={[deck]} speaker={speaker} title={deck.title} />;
  const scene = name === 'scene' && SCENES.find((x) => x.id === id);
  if (scene) return <ScenePlay key={id} scene={scene} speaker={speaker} />;
  return <Home decks={decks} />;
}

render(<App />, document.getElementById('app')!);
