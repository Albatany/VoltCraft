import type { Mark, Mat, P2, P3, Paint } from './iso';

/** A named material, or a plain colour such as a resistor band. */
export type Stuff = Mat | `#${string}`;
export interface Style {
  fill?: Paint;
  stroke?: Paint;
  w?: number;
  o?: number;
  /** Extra class for live elements (LED lens, rotor, screen). */
  cls?: string;
  dash?: string;
}
type XY = readonly [number, number];
export interface SolidStyle { hatch?: number; w?: number; top?: Paint; edges?: boolean; cls?: string }

/**
 * The drawing verbs every part is written in, in board millimetres: x right, y down, z up.
 * `Iso` turns them into ink on paper, `Solid` into geometry that can be seen from every side.
 */
export interface Pen {
  /** Drawing units per millimetre. */
  readonly scale: number;
  /** True for geometry. Points are then three numbers, so they must not be used for screen sums. */
  readonly solid: boolean;
  marks: Mark[];
  /** A point in space, ready to hand to `poly`, `line` or `curve`. */
  p(x: number, y: number, z?: number): P2;
  /** Larger is closer to the viewer. */
  depth(x: number, y: number): number;
  /** True when a point stands on the viewer's side of a box footprint. */
  before(px: number, py: number, x: number, y: number, w: number, d: number): boolean;
  /** Turn that makes lettering readable on the front of a wall that runs along an axis. */
  reads(along: 'x' | 'y'): 0 | 1 | 2 | 3;
  capture(draw: () => void, seed?: number): Mark[];
  /** Draws everything inside higher up. */
  lift(dz: number, draw: () => void): void;
  poly(p: P2[], s: Style): void;
  line(p: P2[], s: Style, over?: number, closed?: boolean): void;
  curve(p: P2[], s: Style, closed?: boolean): void;
  dots(p: P2[], r: number, s: Style): void;
  hatch(q: [P2, P2, P2, P2], stroke: Paint, gap?: number, fade?: number, w?: number, o?: number): void;
  text(x: number, y: number, z: number, s: string, size: number, o?: { fill?: Paint; anchor?: 'start' | 'middle' | 'end'; turn?: 0 | 1 | 2 | 3; weight?: number; face?: 't' | 'f'; o?: number; cls?: string }): void;
  flat(pts: readonly XY[], z: number, s: Style): void;
  disc(cx: number, cy: number, z: number, r: number, s: Style, n?: number): void;
  prism(pts: readonly XY[], z: number, h: number, mat: Stuff, o?: SolidStyle): void;
  box(x: number, y: number, z: number, w: number, d: number, h: number, mat: Stuff, o?: SolidStyle): void;
  slab(x: number, y: number, z: number, w: number, d: number, h: number, r: number, mat: Stuff, o?: SolidStyle): void;
  cyl(cx: number, cy: number, z: number, r: number, h: number, mat: Stuff, o?: { top?: Paint; w?: number; hatch?: boolean; cls?: string; dome?: boolean }): void;
  rod(x: number, y: number, z: number, len: number, r: number, along: 'x' | 'y', mat: Stuff, o?: { w?: number; line?: Paint }): void;
  /** Small cone around a lead: a solder joint. */
  cone(x: number, y: number, z: number, r: number, h: number, mat: Stuff): void;
  /** Round lead. `w` is its width in drawing units at eight per millimetre. */
  wire(pts: readonly P3[], w: number, paint: Paint, o?: { edge?: boolean; cls?: string; smooth?: boolean }): void;
}
