import type { L10n } from '../../i18n/types';
import type { DiodeModel } from '../../physics/mnaSolver';
import type { Hw } from '../../runtime/hw';
import type { Wiring } from '../../runtime/machine';
import type { Solid } from '../../solid/solid';
import type { LabValue, SandboxPart } from '../../storage/workspace';
import type { PartState, Why } from '../circuit';
import type { Lamp, Seat, Shape, Values } from '../forms';
import type { Weaver } from '../hooks';
import type { Kind } from '../kinds';
import type { Ask, Piece } from '../samples';
import type { Pose } from '../shapes';

interface Common {
  p: SandboxPart;
  /** Strip under every leg. */
  n: readonly string[];
  s: PartState;
  /** A setting as a number. */
  num: (key: string, otherwise: number) => number;
  /** Strip under a leg, by its name. */
  leg: (name: string) => string;
  /** Volts between its supply pins, a moment ago. */
  supply: number;
  hw: Hw;
  /** Controller pin on a strip, straight or through a small resistor. */
  pin: (strip: string) => number | null;
  /** Volts from one leg to another, a moment ago. Without the second one it is measured against its GND. */
  over: (leg: string, to?: string) => number;
  gate: (key: string) => boolean;
  /** Amps through one of its elements, a moment ago. */
  was: (key?: string) => number;
  /** The sketch talks on the two bus pins this part hangs on. */
  talks: () => boolean;
  /** Angle a servo is asked for. */
  told: () => number | null;
  /** State of the part whose leg is wired to one of these legs, when it is of that kind. */
  peer: (kind: string, mine: string, its: string) => PartState | null;
}
/** Turns a part into elements of the circuit. Keys only have to be unique inside the part, and an empty one is the part itself. */
export interface Making extends Common {
  live: boolean;
  R: (key: string, a: string, b: string, ohms: number) => void;
  D: (key: string, a: string, k: string, model: DiodeModel) => void;
  Q: (key: string, c: string, b: string, e: string, beta: number, pnp?: boolean) => void;
  M: (key: string, d: string, g: string, s: string, vth: number, k: number, p?: boolean) => void;
  C: (key: string, a: string, b: string, farads: number) => void;
  L: (key: string, a: string, b: string, henries: number) => void;
  /** Source of `volts` with its plus at `a`. */
  V: (key: string, a: string, b: string, volts: number) => void;
  /** Pushes amps from one point to another. */
  I: (key: string, from: string, to: string, amps: number) => void;
  /** Op-amp between two rails, measured from `gnd`. */
  A: (key: string, plus: string, minus: string, out: string, gnd: string, lo: number, hi: number) => void;
  /** Holds `to` at a voltage above `gnd`, behind some ohms. */
  drive: (key: string, volts: number, gnd: string, to: string, ohms: number) => void;
  /** Sits at a share of the supply, from 0 to 1. */
  share: (part: number, vcc: string, gnd: string, to: string) => void;
  /** Open-collector output of a comparator with a 10 kΩ pull-up. */
  flag: (high: boolean, vcc: string, gnd: string, to: string) => void;
  /** The inside of the part has points of its own. */
  inner: (name: string) => string;
}
export interface Thinking extends Common {
  /** Volts of a leg above the GND of the part, in the solution being checked. */
  at: (leg: string) => number;
  /** Keeps an output, and asks for another round when it changed. */
  latch: (key: string, on: boolean) => void;
  /** Rising edges on a leg since the last look: counted in the sketch when a pin drives it, seen in the circuit otherwise. */
  edges: (leg: string, high: number) => number;
}
export interface Ageing extends Common {
  dt: number;
  watts: (key?: string) => number;
  heat: (rth: number, watts: number, tau: number, max: number, why: Why, amps?: number) => void;
  fail: (why: Why, amps?: number) => void;
  /** A finger is on it. */
  held: boolean;
}
export interface Feeling extends Common {
  /** Controller pin on a leg. */
  on: (leg: string) => number | null;
  /** Ohms of the resistor that pulls a leg up to something high, or null without one. */
  lift: (leg: string) => number | null;
  inputs: Record<string, number>;
  wiring: Wiring;
  bus: (address: number, volts: number) => void;
  /** Name of a part of this kind whose leg feeds one of mine, for chips in a chain. */
  before: (kind: string, mine: string, its: string) => string | null;
  /** All SPI legs sit where the chip has them. Returns the pin on the select leg. */
  spi: (sck: string, mosi: string | null, miso: string | null, ss: string) => number | null;
}
export interface Glowing extends Common { of: string }

/** A part of the third round, all in one place. The older parts live in the big tables, which fall back to this. */
export interface PartDef {
  kind: Kind;
  /** Volts on its supply pins it survives. */
  most?: number;
  build?: (c: Making) => void;
  think?: (c: Thinking) => void;
  age?: (c: Ageing) => void;
  signals?: (c: Feeling) => void;
  /** State runs on between two pictures, so time is cut finer. */
  moving?: true;
  /** Pairs of legs that carry the same signal, such as the two sides of a level shifter. */
  pass?: readonly (readonly [string, string])[];
  draw: (v: Values, s: Seat) => Shape;
  /** It stands on its own legs when it lies on the table. */
  legged?: true;
  /** Its terminals take several wires. */
  roomy?: true;
  /** Settings that change how it looks. */
  looks?: readonly string[];
  poseKey?: (v: Values, q: Pose) => string | null;
  pose?: (g: Solid, v: Values, s: Seat, q: Pose) => void;
  /** Light of a lamp from 0 to 1 when the plain rules do not fit, with its colour when that changes. */
  lamp?: (c: Glowing) => { a: number; rgb?: number } | null;
  /** What each leg wants, in the words of `hooks.ts`. */
  wish?: string;
  /** Wiring that needs more than one word per leg. A name borrows the way of an older part. */
  weave?: string | Weaver;
  /** Works without a controller. */
  alone?: true;
  /** It gives power by itself. Its first leg is the plus and the second the minus. */
  source?: true;
  sample?: (a: Ask) => Piece | null;
  /** Settings that belong next to the table while it runs, and a button that is held. */
  world?: readonly string[];
  push?: { label: L10n; on?: Record<string, LabValue>; off?: Record<string, LabValue> };
  /** Extra lines in the panel of the running part. */
  reads?: (c: Common) => readonly (readonly [label: L10n, value: string])[];
}
export type { Ask, Common, Kind, Lamp, Piece, Pose, Seat, Shape, Values, Weaver };
