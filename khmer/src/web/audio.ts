/** Plays the recorded Khmer lines, and the little sounds for right and wrong. */
import { audioKey } from '../shared/audio-key';
import type { Colour } from '../shared/khmer';
import type { Gender } from '../shared/phrases';
import files from './audio-files.json';
import { load } from './store';

const recorded = new Set<string>(files as string[]);
// One element, reused: iPhones only let an element play on its own after you've tapped to play it once.
const player = new Audio();
player.preload = 'auto';

const khmerVoice = (): SpeechSynthesisVoice | undefined => globalThis.speechSynthesis?.getVoices().find((v) => v.lang.toLowerCase().startsWith('km'));

/** Your lines are read in your own voice, theirs in the other one. */
export const mine = (): Gender => load().speaker.gender;
export const theirs = (): Gender => (mine() === 'm' ? 'f' : 'm');

export const canSpeak = (khmer: string, voice: Gender = mine()): boolean => recorded.has(audioKey(khmer, voice)) || !!khmerVoice();

export function speak(khmer: string, { slow = false, voice = mine() }: { slow?: boolean; voice?: Gender } = {}): Promise<void> {
  stopSpeaking();
  const key = audioKey(khmer, voice);
  if (recorded.has(key)) {
    return new Promise((done) => {
      player.src = `/audio/${key}.mp3`;
      player.onended = () => done();
      player.onerror = () => done();
      player.preservesPitch = true;
      player.defaultPlaybackRate = player.playbackRate = slow ? 0.65 : 1;
      player.play().catch(() => done());
    });
  }
  const synth = khmerVoice();
  if (!synth) return Promise.resolve();
  return new Promise((done) => {
    const u = new SpeechSynthesisUtterance(khmer);
    u.voice = synth;
    u.lang = synth.lang;
    u.rate = slow ? 0.55 : 0.9;
    u.onend = u.onerror = () => done();
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking(): void {
  player.pause();
  player.onended = null;
  globalThis.speechSynthesis?.cancel();
}

let ctx: AudioContext | undefined;
const NOTES: Record<Colour, number[]> = { green: [660, 880, 1320], yellow: [520, 620], red: [200, 160] };

export function chime(colour: Colour): void {
  navigator.vibrate?.(colour === 'green' ? 30 : colour === 'yellow' ? [20, 60, 20] : 160);
  if (!load().sounds) return;
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    NOTES[colour].forEach((hz, i) => {
      const at = ctx!.currentTime + i * 0.085;
      const osc = ctx!.createOscillator();
      const vol = ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.value = hz;
      vol.gain.setValueAtTime(0.0001, at);
      vol.gain.exponentialRampToValueAtTime(0.16, at + 0.012);
      vol.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
      osc.connect(vol).connect(ctx!.destination);
      osc.start(at);
      osc.stop(at + 0.22);
    });
  } catch {
    // No sound is fine.
  }
}
