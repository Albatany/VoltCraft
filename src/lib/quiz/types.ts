import type { L10n } from '../i18n/types';
import type { Band } from '../physics/resistor';
import type { LabValue } from '../storage/workspace';

/** Easy, medium, hard, advanced. */
export type Level = 1 | 2 | 3 | 4;
interface Base {
  /** Name of the question inside its deck, for tests and for the page. */
  id: string;
  level: Level;
  /** What it is about, for the list at the end. */
  topic: L10n;
  ask: L10n;
  /** What Albatany says when somebody asks. The second help is something it does, so it needs no words. */
  hint: L10n;
  /** Shown once the question is over. */
  why: L10n;
  /** Where to read on or try it. */
  more?: string;
}
export interface Option { text?: L10n; part?: string }
export type Picture = { bands: readonly Band[] } | { part: string } | { code: string; py?: boolean };
export interface Choice extends Base { type: 'choice'; pic?: Picture; options: readonly Option[]; right: number }
/** Tap the line that is wrong. */
export interface Lines extends Base { type: 'lines'; code: readonly string[]; py?: boolean; right: number }
/** Put the lines back in order. `code` is right, `start` is how they lie on the table at first. */
export interface Order extends Base { type: 'order'; code: readonly string[]; py?: boolean; start: readonly number[] }
/** Run wires from the legs of a part to the pins of a board. With `start` some are there already, and one of them is wrong. */
export interface Wires extends Base { type: 'wires'; mcu: string; part: string; pins: readonly string[]; start: Joins; solve: Joins }
/** Which pin each leg goes to, by their full names. */
export type Joins = Readonly<Record<string, string>>;
export interface Item { id: string; kind: string; v?: Readonly<Record<string, LabValue>>; label: L10n; /** It has a plus side, so it matters which way round it lies. */ polar?: true }
export type Goal =
  /** Kinds that fit each place of the design. */
  | { is: 'plan'; accept: readonly (readonly string[])[] }
  /** A battery, some places in a ring, and what has to happen. */
  | { is: 'loop'; batt: string; volts: number; want: 'light' | 'press' | 'beep' | 'spin' }
  | { is: 'divider'; volts: number; lo: number; hi: number };
/** Something in a place, and whether it was turned round. */
export interface Put { id: string; flip?: boolean }
export type Placed = readonly (Put | null)[];
export interface Slots extends Base { type: 'slots'; slots: readonly L10n[]; tray: readonly Item[]; goal: Goal; solve: Placed }
export type Question = Choice | Lines | Order | Wires | Slots;
export type Answer = number | readonly number[] | Joins | Placed;
export interface Verdict { ok: boolean; /** What happened, in words. */ say: L10n; /** The place, leg or line it is about. */ at?: number | string }
/** Three easy ones, three medium, two hard and two advanced. The last of each level is always something to do with your hands. */
export const LEVELS: readonly Level[] = [1, 1, 1, 2, 2, 2, 3, 3, 4, 4];
