import type { Gender } from './phrases';

/** File name for a spoken line in a man's or a woman's voice. The same words share one recording. */
export function audioKey(khmer: string, voice: Gender): string {
  let h = 0x811c9dc5;
  for (const ch of khmer) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${voice}-${h.toString(36).padStart(7, '0')}`;
}
