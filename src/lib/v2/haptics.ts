import { ws } from '../workbench/state';

/** Short taps in the hand, in milliseconds: buzz, pause, buzz. Strong enough to notice and never long enough to annoy. */
export const TAPS = {
  /** A joint has just melted. */
  solder: [18],
  /** The end of a wire went into its hole. */
  snap: [8],
  /** Something burnt. */
  spark: [26, 32, 48],
  /** A puzzle is solved. */
  win: [18, 50, 18, 50, 70],
} as const satisfies Record<string, readonly number[]>;
/** Nothing happens on a device without a motor, before the first touch, or for somebody who has switched the effects off. */
export function buzz(tap: keyof typeof TAPS): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function' || !ws.get().effects || navigator.userActivation?.hasBeenActive === false) return false;
  return navigator.vibrate([...TAPS[tap]]);
}
