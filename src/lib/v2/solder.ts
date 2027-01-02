import type { V3 } from '../solid/solid';

/** One place the iron can touch. */
export interface Pad { part: string; joint: number; at: V3 }
/** Milliseconds a pad needs until the solder flows. */
export const HOLD = 400;
/** Pixels from the middle of a pad that still count as touching it. */
export const REACH = { mouse: 20, finger: 34 } as const;

/** The pad closest to a point of the stage, or null when none is within reach. */
export function nearestPad(pads: readonly Pad[], screen: (p: V3) => readonly [number, number, number], x: number, y: number, reach: number): Pad | null {
  let best: Pad | null = null, d = reach;
  for (const p of pads) { const [a, b] = screen(p.at), e = Math.hypot(a - x, b - y); if (e < d) { d = e; best = p; } }
  return best;
}
