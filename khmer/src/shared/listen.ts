/** What the browser and the Worker say to each other. */
import { compare, type Colour } from './khmer';
import { khmerOf, type Phrase } from './phrases';

export interface ListenResult {
  /** 0 to 1 for each phrase the player could have been saying. */
  scores: Record<string, number>;
  /** A different phrase it sounded more like, if there was a clear one. */
  soundedLike?: string;
}

/** 16 kHz, 16-bit, mono: ten seconds. */
export const MAX_AUDIO_BYTES = 16000 * 2 * 10 + 44;

/**
 * Cut-offs for the audio model's average probability. Measured on native speakers: with these, about
 * 4 in 5 correct phrases are green and about 1 in 20 wrong ones are.
 */
export const LISTEN_GREEN = 0.5;
export const LISTEN_YELLOW = 0.28;
export const listenColour = (p: number): Colour => (p >= LISTEN_GREEN ? 'green' : p >= LISTEN_YELLOW ? 'yellow' : 'red');

/** Phrases that mean the model can't tell the target apart, so they never appear as a wrong option. */
const TOO_CLOSE = 0.8;

/**
 * Wrong options to hide the real phrase among. Similar length matters most: next to a long sentence, a
 * one-word answer gives itself away.
 */
export function decoys(targets: Phrase[], all: Phrase[], count: number, random: () => number): Phrase[] {
  const length = targets.reduce((n, t) => n + khmerOf(t).length, 0) / targets.length;
  const pool = all
    .filter((ph) => !targets.some((t) => t.id === ph.id || Math.max(compare([khmerOf(t)], khmerOf(ph)).score, compare([khmerOf(ph)], khmerOf(t)).score) >= TOO_CLOSE))
    .sort((a, b) => Math.abs(khmerOf(a).length - length) - Math.abs(khmerOf(b).length - length))
    .slice(0, count * 2);
  return shuffle(pool, random).slice(0, count);
}

export function shuffle<T>(list: T[], random: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
