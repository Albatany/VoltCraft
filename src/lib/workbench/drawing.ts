import type { Reading } from '../curriculum/types';
import { store } from '../store';

/** What a stage hands over for the lab sheet: a picture it takes itself, or a drawing as SVG. */
export interface Drawing {
  pic?: (w: number, h: number) => string;
  svg?: string;
  box?: readonly [number, number, number, number];
  reads: readonly Reading[];
  count: string;
  /** What is on it, instead of the usual line under the title. */
  sub?: string;
  /** Pins of the controller and what they lead to. */
  hook?: readonly (readonly [string, string])[];
}
/** Set once a device turns out to have no 3D, so every stage falls back to the drawing on paper. */
export const flat = store<{ on: boolean }>({ on: false });
/** Set by whichever stage is on screen. */
export const drawing: { current: (() => Drawing) | null } = { current: null };
