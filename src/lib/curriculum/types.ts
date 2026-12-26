import type { L10n, Lang } from '../i18n/types';
import type { BoardDef } from '../render/scene';
import type { Board } from '../runtime/diag';
import type { Wiring } from '../runtime/machine';
import type { Hw } from '../runtime/hw';
import type { LabValue } from '../storage/workspace';
import type { FigureId } from './ids';

export type Lab = Readonly<Record<string, LabValue>>;

export type Control = { id: string; label: L10n; /** Only offered while another control has this value. */ when?: readonly [string, LabValue] } & (
  | { kind: 'range'; /** The slider holds the power of ten. */ log?: true; min: number; max: number; step: number; unit: string; init: number }
  /** Typed by hand in engineering notation, with a slider and a few common values beside it. */
  | { kind: 'num'; min: number; max: number; unit: string; init: number; common: readonly number[]; /** The slider covers decades instead of steps. */ log: boolean }
  | { kind: 'pick'; options: readonly { v: string | number; label: L10n }[]; init: string | number }
  | { kind: 'toggle'; init: boolean }
  /** Edited by the figure's own lab drawing. */
  | { kind: 'own'; init: LabValue }
);

export type State = 'ok' | 'warn' | 'bad';
export interface Reading {
  label: L10n;
  value: string | L10n;
  state?: State;
}

/** Everything a figure needs to work out what its board is doing. */
export interface Ctx {
  lab: Lab;
  hw: Hw;
  /** Change per second of each numeric lab value, for parts that feel motion. */
  rate: Readonly<Record<string, number>>;
  running: boolean;
  fault: string | null;
}
export interface Sim {
  read: Reading[];
  /** Steady temperature by part, in Celsius. */
  heat?: Record<string, number>;
  glow?: Record<string, { hex: string; level: number }>;
  /** Live values pinned to parts on the drawing. */
  tag?: Record<string, string>;
  /** Signals the sketch can read. */
  inputs?: Record<string, number>;
  /** Radians per second for turning parts. */
  turn?: Record<string, number>;
  /** Absolute angle for positioned parts. */
  angle?: Record<string, number>;
  relay?: boolean;
  /** Buzzer frequency, Hz. */
  buzz?: number;
}

export interface PartInfo {
  name: L10n;
  text: L10n;
}
export interface Sketch {
  id: string;
  name: L10n;
  code: L10n;
}
export interface Fault {
  id: string;
  name: L10n;
  /** What the visitor is about to do wrong. */
  act: L10n;
  cause: L10n;
  fix: L10n;
  part: string;
  fx: 'smoke' | 'spark' | 'heat' | 'dead' | 'glitch';
  /** Measurements that prove the fault, always computed. */
  evidence: (lab: Lab) => Reading[];
  /** Temperature the damaged part reaches. */
  temp?: (lab: Lab) => number;
  /** Lab values the mistake forces. */
  set?: Lab;
  /** The mistake lives in the code. */
  patch?: (code: string) => string;
  /** Signals the sketch sees while broken. */
  inputs?: Record<string, number>;
  /** The board loses power, or only the program stops. */
  stops?: 'power' | 'sketch';
}
export interface Note {
  title: L10n;
  body: L10n;
  /** Formula, set in the code face. */
  math?: string;
}
export interface Figure {
  id: FigureId;
  board: BoardDef;
  mcu: Board;
  wiring: Wiring;
  /** Sketch pin and the terminal it goes to. */
  hook: readonly (readonly [string, string])[];
  parts: Record<string, PartInfo>;
  /** Without these the board has no power. */
  need: readonly string[];
  controls: readonly Control[];
  sim: (c: Ctx) => Sim;
  notes: readonly Note[];
  sketches: readonly Sketch[];
  /** Writes a sketch from saved choices instead of typed text. Only the breadboard has one. */
  recipe?: (lab: Readonly<Record<string, LabValue>>, lang: Lang) => string;
  faults: readonly Fault[];
}

export const initial = (controls: readonly Control[]): Record<string, LabValue> => Object.fromEntries(controls.map((c) => [c.id, c.init]));
