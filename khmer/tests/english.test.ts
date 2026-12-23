import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decksFor, type Gender, type Role } from '../src/shared/phrases';
import { romanise } from '../src/shared/romanise';
import { line, SCENES } from '../src/shared/scenes';
import { spellingTip } from '../src/shared/spelling';

const KHMER = /\p{Script=Khmer}/u;
const speakers = (['bong', 'oun'] as Role[]).flatMap((me) => (['m', 'f'] as Gender[]).map((gender) => ({ me, gender })));

// The player is learning to speak, not to read Khmer script. Khmer text is only for the listener and the recordings.
describe('everything on screen is in English letters', () => {
  it.each(speakers)('phrases and scenes for $me, $gender', (s) => {
    for (const d of decksFor(s)) {
      expect(`${d.title} ${d.blurb}`).not.toMatch(KHMER);
      for (const ph of d.phrases) {
        expect([ph.en, ph.note, spellingTip(ph), ...ph.chunks.flatMap((c) => [c.say, c.en])].join(' ')).not.toMatch(KHMER);
        for (const c of ph.chunks) expect(c.say && c.en, ph.id).toBeTruthy();
      }
    }
    for (const sc of SCENES) {
      expect(`${sc.title} ${sc.place} ${sc.beats.map((b) => b.cue).join(' ')}`).not.toMatch(KHMER);
      for (const l of [...sc.beats.flatMap((b) => b.them ?? []), ...Object.values(sc.endings)]) {
        const { say, en } = line(l, s);
        expect(say && en).toBeTruthy();
        expect(`${say} ${en}`).not.toMatch(KHMER);
      }
    }
  });
  it('what the recogniser heard is sounded out, whatever it writes', () => {
    const letters = Array.from({ length: 0x17f9 - 0x1780 + 1 }, (_, i) => String.fromCodePoint(0x1780 + i));
    for (const c of letters) expect(romanise(c)).not.toMatch(KHMER);
    expect(romanise(`${letters.join('')} ឪពុកឱ្យឥឡូវ ១២៣ ៗ។`)).not.toMatch(KHMER);
  });
  it('the screens never print the script themselves', () => {
    for (const f of readdirSync('src/web').filter((x) => /\.tsx?$/.test(x))) expect(readFileSync(`src/web/${f}`, 'utf8'), f).not.toMatch(/\p{Script=Khmer}|>\{[^}]*(\.kh\b|khmerOf)/u);
  });
});

describe('spelling tips', () => {
  const all = decksFor(speakers[0]).flatMap((d) => d.phrases);
  const get = (id: string) => all.find((p) => p.id === id)!;
  it('warns about the spellings that trip people up, and stays quiet otherwise', () => {
    expect(spellingTip(get('pnaek'))).toContain('never an f');
    expect(spellingTip(get('thaeup'))).toContain('never "the"');
    expect(spellingTip(get('sanghaa'))).toBeUndefined();
  });
});
