import { normalise } from './khmer';

/** File name for a spoken line: the same words always share one recording. */
export function audioKey(khmer: string): string {
  let h = 0x811c9dc5;
  for (const ch of normalise(khmer)) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).padStart(7, '0');
}
