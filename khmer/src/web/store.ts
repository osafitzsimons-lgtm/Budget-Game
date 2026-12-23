/** Everything you've done, kept on this device only. */
import { useEffect, useState } from 'preact/hooks';
import type { Colour } from '../shared/khmer';
import { DEFAULT_SPEAKER, type Speaker } from '../shared/phrases';
import type { ItemProgress } from './rounds';

export type EnginePref = 'auto' | 'browser' | 'cloud';

export interface Saved {
  v: 1;
  /** Speaking progress. */
  items: Record<string, ItemProgress>;
  /** Learn mode progress, kept apart: typing a word isn't the same as saying it. */
  learn: Record<string, ItemProgress>;
  /** Scene id -> lines that were green out of lines said, best run. */
  scenes: Record<string, { green: number; total: number }>;
  speaker: Speaker;
  engine: EnginePref;
  nativeFailed: boolean;
  sounds: boolean;
}

const KEY = 'niyeay';
const EMPTY: Saved = { v: 1, items: {}, learn: {}, scenes: {}, speaker: DEFAULT_SPEAKER, engine: 'auto', nativeFailed: false, sounds: true };

let state: Saved | undefined;
const watchers = new Set<() => void>();

export function load(): Saved {
  if (state) return state;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    state = raw?.v === 1 ? { ...EMPTY, ...raw } : EMPTY;
  } catch {
    state = EMPTY;
  }
  return state;
}

export function save(change: Partial<Saved>): void {
  state = { ...load(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private browsing: carry on without saving.
  }
  watchers.forEach((f) => f());
}

export function useSaved(): Saved {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    watchers.add(f);
    return () => void watchers.delete(f);
  }, []);
  return load();
}

export const colourFor = (item?: ItemProgress): Colour | 'new' => item?.last ?? 'new';
