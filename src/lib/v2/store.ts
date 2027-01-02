import type { Hint } from '../albatany/hints';
import { store, useStore } from '../store';

/** Panels that can open over any page. */
export type Panel = 'find' | 'paper' | 'puzzles';
/** A puzzle that was just solved. */
export interface Won { id: string; ms: number; /** The answer was on the table already, so it earns no badge. */ shown: boolean; /** Faster than before, or solved for the first time. */ record: boolean }
export interface V2State {
  panel: Panel | null;
  /** Pins of the line the caret stands on. */
  pins: readonly number[];
  /** Parts on the shared bus that line means by name. */
  kinds: readonly string[];
  /** Lines of the sketch that belong to what was tapped on the board, counted from zero. */
  lit: readonly number[];
  /** What the owl says while a puzzle stands on the table. */
  whisper: readonly Hint[];
  won: Won | null;
}
/** What the second version shows right now. Nothing here is saved. */
export const v2 = store<V2State>({ panel: null, pins: [], kinds: [], lit: [], whisper: [], won: null });
export const useV2 = <S,>(pick: (s: V2State) => S) => useStore(v2, pick);
