import { range } from '../curriculum/common';
import type { Control } from '../curriculum/types';
import { L, type L10n } from '../i18n/types';

/** Shelves of the parts box, in the order somebody new would need them. */
export const CATS = ['board', 'light', 'sense', 'climate', 'meter', 'input', 'move', 'screen', 'basic', 'power', 'logic', 'link'] as const;
export type Cat = (typeof CATS)[number];
export interface Kind {
  id: string;
  cat: Cat;
  name: L10n;
  /** What it is, for somebody who has never held one. */
  plain: L10n;
  text: L10n;
  /** Leg names, pin 1 first. Chips count anticlockwise. `GND~2` is a second GND, `A4~SDA` is A4 with another print. */
  legs: readonly string[];
  /** `free`: two ends anywhere. `row`: side by side. `dip`: across the channel. `wide`: two rows of 0.6 inch. `tact`: four legs across the channel. `table`: too big for a breadboard. */
  fit: 'free' | 'row' | 'dip' | 'wide' | 'tact' | 'table';
  /** Rows a `wide` part stands in, front and back, when they are not d and h. */
  rows?: readonly [string, string];
  /** Goes next to the breadboard unless somebody plugs it in: it leaves too few holes for wires. */
  aside?: true;
  /** Columns between the ends when placed with one tap. */
  span?: number;
  set: readonly Control[];
  /** Extra search words. */
  find: string;
}
/** One entry of the catalogue. */
export const kind = (id: string, cat: Cat, name: L10n, fit: Kind['fit'], legs: string, plain: L10n, text: L10n, set: readonly Control[] = [], find = '', span?: number): Kind => ({ id, cat, name, plain, fit, legs: legs.split(' '), text, set, find, span });

export const VALUE = L('Nilai', 'Value');
export const VOLTS = L('Tegangan', 'Voltage');
/** The screw most sensor modules carry. */
export const trim = range('trim', L('Ambang (sekrup di modul)', 'Threshold (screw on the module)'), 5, 95, 1, '%', 50);
/** Every kind by its name. The catalogue fills it, and drawing code reads it from here so the two never wait for each other. */
export const KIND: Record<string, Kind> = {};
