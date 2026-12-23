import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Colour } from '../shared/khmer';
import { khmerOf, phraseIndex, soundOf, type Phrase, type Speaker } from '../shared/phrases';
import { line, type Scene } from '../shared/scenes';
import { canSpeak, speak, theirs } from './audio';
import { feedback, nonResult } from './feedback';
import type { Heard } from './listen';
import { Cloth, CloseButton, MicButton, phaseLabel, Plates, Stage, useMic } from './stage';
import { load, save } from './store';

const RANK: Record<Colour, number> = { red: 0, yellow: 1, green: 2 };

/** Longest route through the scene, for the progress strip. */
function longest(scene: Scene, id: string): number {
  const beat = scene.beats.find((b) => b.id === id)!;
  return 1 + Math.max(...beat.replies.map((r) => (r.to ? longest(scene, r.to) : 0)));
}

export function ScenePlay({ scene, speaker }: { scene: Scene; speaker: Speaker }) {
  const index = useMemo(() => phraseIndex(speaker), [speaker]);
  const [started, setStarted] = useState(false);
  const [beatId, setBeatId] = useState(scene.beats[0].id);
  const [marks, setMarks] = useState<Colour[]>([]);
  const [heard, setHeard] = useState<Heard | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [misses, setMisses] = useState(0);
  const [english, setEnglish] = useState(false);
  const [lastLine, setLastLine] = useState<string | null>(null);
  const mic = useMic(speaker);

  const beat = scene.beats.find((b) => b.id === beatId)!;
  const replies = beat.replies.map((r) => index.get(r.say)!);
  const them = beat.them && line(beat.them, speaker);

  useEffect(() => {
    if (started && them && !lastLine) void speak(them.kh, { voice: theirs() });
  }, [started, beatId]);

  if (!started) {
    return (
      <main class="page scene-intro">
        <h1>{scene.title}</h1>
        <p class="place">{scene.place}</p>
        <p>They talk, you answer out loud. What you say changes what happens next.</p>
        <div class="actions">
          <button type="button" class="primary" onClick={() => setStarted(true)}>Start the scene</button>
          <a class="secondary" href="#/">Back to all phrases</a>
        </div>
      </main>
    );
  }

  if (lastLine) {
    const end = line(scene.endings[lastLine] ?? scene.endings['*'], speaker);
    const green = marks.filter((m) => m === 'green').length;
    return (
      <main class="page summary">
        <p class="them-plate">
          <span lang="km" class="kh">{end.kh}</span>
          <span class="say">{end.say}</span>
          <span class="gloss">{end.en}</span>
        </p>
        <h1>{green === marks.length ? 'Every line green' : `${green} of ${marks.length} lines green`}</h1>
        <Cloth cells={marks} label={`${green} of ${marks.length} lines green`} />
        <p>{green >= marks.length * 0.75 ? 'They understood nearly everything. Play it again and pick different lines.' : 'They got the idea. Practise the shaky lines, then play it again.'}</p>
        <div class="actions">
          <button
            type="button"
            class="primary"
            onClick={() => {
              setBeatId(scene.beats[0].id);
              setMarks([]);
              setLastLine(null);
              setHeard(null);
              setMisses(0);
              setEnglish(false);
            }}
          >
            Play it again
          </button>
          <a class="secondary" href="#/">Back to all phrases</a>
        </div>
      </main>
    );
  }

  const go = (said: Phrase, colour: Colour) => {
    const all = [...marks, colour];
    setMarks(all);
    setHeard(null);
    setMessage(null);
    setMisses(0);
    setEnglish(false);
    const to = beat.replies.find((r) => r.say === said.id)?.to;
    if (to) return setBeatId(to);
    const { scenes } = load();
    const green = all.filter((m) => m === 'green').length;
    const prev = scenes[scene.id];
    if (!prev || green / all.length >= prev.green / prev.total) save({ scenes: { ...scenes, [scene.id]: { green, total: all.length } } });
    setLastLine(said.id);
    void speak(line(scene.endings[said.id] ?? scene.endings['*'], speaker).kh, { voice: theirs() });
  };

  const talk = async () => {
    setHeard(null);
    setMessage(null);
    const o = await mic.start(replies);
    if (o.kind !== 'heard') return setMessage(nonResult(o));
    setHeard(o.heard);
    if (o.heard.colour === 'red') return setMisses((n) => n + 1);
    const colour = misses > 0 && RANK[o.heard.colour] === 2 ? 'yellow' : o.heard.colour;
    window.setTimeout(() => go(o.heard.phrase, colour), 1500);
  };

  const total = Math.max(marks.length + longest(scene, beatId), marks.length + 1);
  const cells: (Colour | 'new')[] = [...marks, ...Array<'new'>(total - marks.length).fill('new')];
  const moving = !!heard && heard.colour !== 'red';
  const said = heard && feedback(heard, marks.length);

  return (
    <Stage
      colour={heard?.colour}
      top={
        <>
          <CloseButton />
          <Cloth cells={cells} at={marks.length} label={`Line ${marks.length + 1} of about ${total}`} />
        </>
      }
      controls={
        <>
          <button type="button" class="side" disabled={!them || !canSpeak(them.kh, theirs()) || !!mic.phase} onClick={() => them && void speak(them.kh, { voice: theirs() })}>
            Hear them
          </button>
          <MicButton mic={mic} onTap={() => !moving && void talk()} />
          <button type="button" class="side" disabled={misses < 2 || moving || !!mic.phase} onClick={() => go(replies[0], 'red')}>
            Skip
          </button>
        </>
      }
    >
      {them ? (
        <button type="button" class="them-plate" onClick={() => setEnglish((v) => !v)} aria-expanded={english}>
          <span lang="km" class="kh">{them.kh}</span>
          <span class="say">{them.say}</span>
          <span class="gloss">{english ? them.en : 'Tap for English'}</span>
        </button>
      ) : (
        <p class="place">{scene.place}</p>
      )}
      <h1 class="cue small">{beat.cue}</h1>
      {moving ? (
        <Plates phrase={heard!.phrase} colours={heard!.chunkColours} />
      ) : (
        <ul class="options">
          {replies.map((ph) => (
            <li key={ph.id}>
              <span class="line-en">{ph.en}</span>
              <span class="line-say">{soundOf(ph)}</span>
              {canSpeak(khmerOf(ph)) && (
                <button type="button" class="text-button" disabled={!!mic.phase} onClick={() => void speak(khmerOf(ph))} aria-label={`Hear ${ph.en}`}>
                  Hear it
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div class="status" aria-live="polite">
        {mic.phase ? (
          <p class="status-title">{phaseLabel(mic.phase)}</p>
        ) : said ? (
          <>
            <p class="status-title">{heard!.colour === 'red' ? 'They look confused' : said.title}</p>
            {said.detail && <p>{said.detail}</p>}
          </>
        ) : (
          <p class="quiet">{message ?? (replies.length > 1 ? replies.length > 2 ? 'Say any of these.' : 'Say either one.' : 'Your line.')}</p>
        )}
      </div>
    </Stage>
  );
}
