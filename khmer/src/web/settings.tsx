import type { ComponentChildren } from 'preact';
import type { Speaker } from '../shared/phrases';
import { activeEngine } from './listen';
import { save, useSaved, type EnginePref } from './store';

function Choice<T extends string>({ name, legend, value, options, onPick, children }: { name: string; legend: string; value: T; options: [T, string, string][]; onPick(v: T): void; children?: ComponentChildren }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      {options.map(([v, label, hint]) => (
        <label key={v} class="choice">
          <input type="radio" name={name} checked={value === v} onChange={() => onPick(v)} />
          <span>
            <b>{label}</b>
            <small>{hint}</small>
          </span>
        </label>
      ))}
      {children}
    </fieldset>
  );
}

const SOUNDS: [string, string][] = [
  ['k, t, p, ch', 'Soft, with no puff of air. "K" is close to the k in "sky".'],
  ['kh, th, ph, chh', 'The same sounds with a puff of air. "Th" is a breathy t, never "the".'],
  ["'", 'A tiny stop in the throat, as in "uh-oh".'],
  ['eu', '"oo" said with your lips spread wide.'],
  ['ae', 'Like the a in "cat", a little longer.'],
  ['ai / ey', '"eye" / "ay" in "day".'],
  ['ov / av', 'Slide towards a w: "oh-w" / "ah-w".'],
  ['-k, -t, -p', 'At the end of a word, close your mouth on it but don\'t release it.'],
];

export function Settings() {
  const s = useSaved();
  const set = (change: Partial<Speaker>) => save({ speaker: { ...s.speaker, ...change } });
  return (
    <main class="page settings">
      <a class="secondary" href="#/">Back to all phrases</a>
      <h1>Settings</h1>
      <Choice
        name="me"
        legend="What you call yourself"
        value={s.speaker.me}
        onPick={(me) => set({ me })}
        options={[
          ['bong', 'Bong, and they are oun', "You're older, or you're the man in the couple"],
          ['oun', 'Oun, and they are bong', "You're younger, or you're the woman in the couple"],
        ]}
      />
      <Choice
        name="g"
        legend="Your word for yes, and the voice you copy"
        value={s.speaker.gender}
        onPick={(gender) => set({ gender })}
        options={[
          ['m', 'Baat', 'Said by men'],
          ['f', 'Chaa', 'Said by women'],
        ]}
      />
      <Choice<EnginePref>
        name="engine"
        legend="Who listens"
        value={s.engine}
        onPick={(engine) => save({ engine, nativeFailed: false })}
        options={[
          ['auto', 'Choose for me', `Right now: ${activeEngine('auto') === 'browser' ? "Chrome's Khmer listener" : 'the online listener'}`],
          ['browser', "Chrome's listener", 'Writes down what it heard. Chrome on Android or a computer'],
          ['cloud', 'Online listener', 'Works on iPhone. Compares you with the voice you hear in the app'],
        ]}
      >
        <p class="quiet">Your voice is sent to Google or Cloudflare to be checked. This app doesn't keep any recordings.</p>
      </Choice>
      <fieldset>
        <legend>Sounds</legend>
        <label class="choice">
          <input type="checkbox" checked={s.sounds} onChange={() => save({ sounds: !s.sounds })} />
          <span>
            <b>Play a sound for right and wrong</b>
          </span>
        </label>
      </fieldset>
      <section>
        <h2>How to read the spelling</h2>
        <dl class="sounds">
          {SOUNDS.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <button
        type="button"
        class="secondary"
        onClick={() => {
          if (confirm('Clear all your progress on this device?')) save({ items: {}, learn: {}, scenes: {} });
        }}
      >
        Clear my progress
      </button>
    </main>
  );
}
