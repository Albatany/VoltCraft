import { heatHex } from '../render/palette';
import type { Rgb } from './view';

export const rgbOf = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as Rgb;
/** Fast start, soft landing. */
export const ease = (t: number) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 4;
/** Colour of a temperature, as a wash over a body. */
export const heat = (t: number, a = 0.86) => [...rgbOf(heatHex(t)), a] as const;
