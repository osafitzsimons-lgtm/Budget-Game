// Lists every line that needs a recording, for make-audio.py. Prints [[key, voice, text], ...].
import { audioKey } from '../src/shared/audio-key';
import { decksFor, khmerOf, type Gender, type Role } from '../src/shared/phrases';
import { line, SCENES } from '../src/shared/scenes';

const jobs = new Map<string, [string, Gender, string]>();
const add = (text: string, voice: Gender) => {
  const key = audioKey(text, voice);
  const clash = jobs.get(key);
  if (clash && clash[2] !== text) throw new Error(`Two lines share ${key}`);
  jobs.set(key, [key, voice, text]);
};
for (const me of ['bong', 'oun'] as Role[]) {
  for (const gender of ['m', 'f'] as Gender[]) {
    const s = { me, gender };
    const them: Gender = gender === 'm' ? 'f' : 'm';
    for (const d of decksFor(s))
      for (const ph of d.phrases) {
        add(khmerOf(ph), gender);
        // Learn mode plays each word on its own.
        for (const c of ph.chunks) add(c.kh, gender);
      }
    for (const sc of SCENES) for (const l of [...sc.beats.flatMap((b) => b.them ?? []), ...Object.values(sc.endings)]) add(line(l, s).kh, them);
  }
}
console.log(JSON.stringify([...jobs.values()]));
