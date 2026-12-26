import { LED, type LedColor } from './ratings';
export const BANDS = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white', 'gold', 'silver'] as const;
export type Band = (typeof BANDS)[number];

/** Power of ten for the multiplier band. */
export const MULTIPLIER: Record<Band, number> = {
  black: 0, brown: 1, red: 2, orange: 3, yellow: 4, green: 5, blue: 6, violet: 7, grey: 8, white: 9, gold: -1, silver: -2,
};
/** Percent, IEC 60062:2016. Charts older than 2016 print grey as 0.05. */
export const TOLERANCE: Partial<Record<Band, number>> = {
  brown: 1, red: 2, orange: 0.05, yellow: 0.02, green: 0.5, blue: 0.25, violet: 0.1, grey: 0.01, gold: 5, silver: 10,
};
export const BAND_HEX: Record<Band, string> = {
  black: '#23262b', brown: '#7a4a26', red: '#c8372d', orange: '#e8792b', yellow: '#f0c330', green: '#3f8f57',
  blue: '#2f6db5', violet: '#7d4fa3', grey: '#8b9096', white: '#f4f1ea', gold: '#c99a3a', silver: '#b9bec2',
};

/** The multiplier band the way charts print it. */
export const times = (b: Band): string => { const e = MULTIPLIER[b]; return e < 3 ? `×${10 ** e}` : e < 6 ? `×${10 ** (e - 3)}k` : e < 9 ? `×${10 ** (e - 6)}M` : '×1G'; };

export interface Resistance {
  ohms: number;
  /** Percent. */
  tolerance: number;
}

/** Reads four bands (two digits) or five bands (three digits). Null when a band cannot mean anything there. */
export function decode(bands: readonly Band[]): Resistance | null {
  if (bands.length !== 4 && bands.length !== 5) return null;
  const digits = bands.slice(0, -2).map((b) => BANDS.indexOf(b));
  const tolerance = TOLERANCE[bands[bands.length - 1]];
  if (digits.some((d) => d < 0 || d > 9) || tolerance === undefined) return null;
  const n = digits.reduce((s, d) => s * 10 + d, 0);
  const e = MULTIPLIER[bands[bands.length - 2]];
  // Dividing by a whole power keeps 4.7 exact where multiplying by 0.1 would not.
  return { ohms: e < 0 ? n / 10 ** -e : n * 10 ** e, tolerance };
}

export interface Encoded extends Resistance {
  bands: Band[];
  /** False when the value had to be rounded to the digits available. */
  exact: boolean;
}

/** Nearest colour code for a value. Null outside what the bands can express. */
export function encode(ohms: number, count: 4 | 5, tolerance = count === 4 ? 5 : 1): Encoded | null {
  const n = count === 4 ? 2 : 3;
  const tol = (Object.keys(TOLERANCE) as Band[]).find((b) => TOLERANCE[b] === tolerance);
  if (!tol || !Number.isFinite(ohms) || ohms < 0) return null;
  if (ohms === 0) return { bands: [...Array<Band>(n).fill('black'), 'black', tol], ohms: 0, tolerance, exact: true };
  let e = Math.floor(Math.log10(ohms) + 1e-9) - (n - 1);
  if (e < -2) e = -2;
  let m = Math.round(e < 0 ? ohms * 10 ** -e : ohms / 10 ** e);
  if (m >= 10 ** n) {
    e++;
    m = Math.round(e < 0 ? ohms * 10 ** -e : ohms / 10 ** e);
  }
  if (m === 0 || e > 9) return null;
  const mult = (Object.keys(MULTIPLIER) as Band[]).find((b) => MULTIPLIER[b] === e)!;
  const digits = String(m).padStart(n, '0').split('').map((d) => BANDS[Number(d)]);
  const value = e < 0 ? m / 10 ** -e : m * 10 ** e;
  return { bands: [...digits, mult, tol], ohms: value, tolerance, exact: Math.abs(value - ohms) <= ohms * 1e-9 };
}

const PREFIX: Record<string, number> = { p: 1e-12, n: 1e-9, u: 1e-6, μ: 1e-6, µ: 1e-6, m: 1e-3, '': 1, r: 1, R: 1, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };
/** Reads a value the way people write it: 220, 4k7, 1.5k, 2R2, 100n, 12 V. Null when it is not one. */
export function parseValue(text: string, unit = ''): number | null {
  let s = text.replace(/\s/g, '');
  for (const u of unit === 'Ω' ? ['Ω', 'ohms', 'ohm'] : [unit]) if (u && s.toLowerCase().endsWith(u.toLowerCase())) { s = s.slice(0, -u.length); break; }
  const m = /^(\d*)(?:[.,](\d+))?([pnuμµmrkMGRK]?)(\d*)$/.exec(s);
  if (!m || !(m[1] || m[2]) || (m[2] && m[4])) return null;
  // Nobody sells milliohm resistors here, so `1m` next to an ohm sign means mega.
  const k = unit === 'Ω' && m[3] === 'm' ? 1e6 : PREFIX[m[3]];
  return Number((Number(`${m[1] || 0}.${m[2] || m[4] || 0}`) * k).toPrecision(12));
}

const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91];
/** Closest value a shop sells in the 5 percent series, never below when `up` is set. */
export function nearestE24(ohms: number, up = false): number {
  const e = Math.floor(Math.log10(ohms) + 1e-9) - 1;
  const all = [e, e + 1].flatMap((k) => E24.map((m) => (k < 0 ? m / 10 ** -k : m * 10 ** k)));
  const pool = up ? all.filter((v) => v >= ohms * (1 - 1e-9)) : all;
  return pool.reduce((a, b) => (Math.abs(b - ohms) < Math.abs(a - ohms) ? b : a));
}

const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
/** The next resistor you can buy that is at least this large. */
export const nextE12 = (ohms: number) => { const d = 10 ** Math.floor(Math.log10(Math.max(ohms, 10)) - 1); return (E12.find((e) => e * d >= ohms * 0.999) ?? 100) * d; };
/** Resistor that keeps an LED at 15 mA or a little less. */
export const forLed = (volts: number, color: LedColor) => nextE12((volts - LED[color].vf) / 0.015);
