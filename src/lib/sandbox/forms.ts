import type { Stuff } from '../render/pen';
import { dip, P } from '../render/parts';
import { outlineOf, THICK, type BoardDef } from '../render/scene';
import type { Box3, Solid, V3 } from '../solid/solid';
import type { LabValue } from '../storage/workspace';
import { label } from './board';
import { KIND } from './kinds';

/** Building blocks for the models of parts: how modules stand, lie and hold on to a wire. */
export type Values = Readonly<Record<string, LabValue>>;
/** Where a wire holds on to a leg, and the way it leaves. */
export interface Grip { at: V3; dir: V3 }
/** A light on a part. `of` names what switches it. */
export interface Lamp { at: V3; r: number; hex: string; of: string }
/** A picture on a part: its corner and the two sides, and what it shows. */
export interface Glass { at: V3; across: V3; down: V3; of: 'oled' | 'lcd' | 'digits' | 'dots' | 'tft'; w: number; h: number }
/** Something to press, turn or slide, as a box in the part's own frame. */
export interface Knob { id: string; box: Box3 }
export interface Shape {
  /** Room it takes on the table: left, back, right, front. */
  foot: readonly [number, number, number, number];
  tall: number;
  grips: readonly Grip[];
  draw: (g: Solid) => void;
  lamps?: readonly Lamp[];
  glass?: readonly Glass[];
  knobs?: readonly Knob[];
}
/** How a part sits: legs in holes, `span` millimetres apart, or lying on the table. */
export interface Seat { table: boolean; span: number }

export const LEG = 6;
export const FRONT: V3 = [0, 1, 0], BACK: V3 = [0, -1, 0], UP: V3 = [0, 0, 1];
export const box3 = (x: number, y: number, z: number, w: number, d: number, h: number): Box3 => ({ lo: [x, y, z], hi: [x + w, y + d, z + h] });
/** Square header pin, and the flat tinned leg of a loose part. */
export const thin = (g: Solid, x: number, y: number, z: number, h: number) => g.box(x - 0.32, y - 0.32, z, 0.64, 0.64, h, 'gold', { hatch: 0, w: 0.7 });
export const leg = (g: Solid, x: number, y: number, z: number, h: number) => g.box(x - 0.27, y - 0.22, z, 0.54, 0.44, h, 'tin', { hatch: 0, w: 0.7 });
export const num = (v: Values, k: string, d: number) => { const n = Number(v[k]); return Number.isFinite(n) ? n : d; };
export const names = (kind: string) => KIND[kind].legs.map(label);
export const mask = { red: '#a5302b', green: '#1f6b43', blue: '#1c4f8f', black: '#23262b', purple: '#5a3f8f', white: '#e8e6df' } as const;

// Modules -------------------------------------------------------------------
export interface Face { x: number; z: number; w: number; h: number }
/**
 * A circuit board standing on its row of pins with its front toward the reader.
 * On the table it lies on its back, so the front looks up and the pins point at the reader.
 */
export function upright(kind: string, s: Seat, o: { w: number; h: number; mat: Stuff; dx?: number; deep: number; front: (g: Solid, f: Face) => void; back?: (g: Solid, f: Face) => void; lamps?: (f: Face) => Lamp[]; knobs?: (f: Face) => Knob[] }): Shape {
  const n = KIND[kind].legs.length, f: Face = { x: ((n - 1) * P - o.w) / 2 + (o.dx ?? 0), z: 1.6, w: o.w, h: o.h };
  const print = names(kind), up = 3.4;
  const body = (g: Solid) => {
    g.box(-P / 2, -0.8 - P, 0, n * P, P, 2.5, 'black', { hatch: 4, w: 1.1 });
    for (let i = 0; i < n; i++) thin(g, i * P, 0, -LEG, LEG + 1.6);
    g.box(f.x, -0.8, f.z, f.w, 1.6, f.h, o.mat, { hatch: 0, w: 1.3 });
    g.fresh(0.02);
    print.forEach((t, i) => g.text(i * P, 0.8, 3.7, t, t.length > 3 ? 0.86 : 1.1, { fill: 'laser', face: 'f' }));
    o.front(g, f);
    o.back?.(g, f);
  };
  const lie = (p: V3): V3 => [p[0], -p[2], p[1] + up];
  const lamps = o.lamps?.(f) ?? [], knobs = o.knobs?.(f) ?? [];
  if (!s.table) return { foot: [f.x, -4, f.x + f.w, o.deep], tall: f.z + f.h, grips: [], draw: body, lamps, knobs };
  return {
    foot: [Math.min(f.x, -2), -f.z - f.h, Math.max(f.x + f.w, n * P - 0.5), LEG + 1], tall: o.deep + up,
    grips: print.map((_, i) => ({ at: [i * P, LEG - 1.4, up], dir: FRONT })), draw: (g) => g.lay(up, () => body(g)),
    lamps: lamps.map((l) => ({ ...l, at: lie(l.at) })), knobs: knobs.map((q) => ({ id: q.id, box: { lo: [q.box.lo[0], -q.box.hi[2], q.box.lo[1] + up], hi: [q.box.hi[0], -q.box.lo[2], q.box.hi[1] + up] } })),
  };
}
export interface Top { x: number; y: number; z: number; w: number; d: number }
/** A circuit board lying flat, with its pins along the back edge. On the table the pins stick out backwards. */
export function level(kind: string, s: Seat, o: { w: number; d: number; mat: Stuff; dx?: number; tall: number; top: (g: Solid, t: Top) => void; lamps?: (t: Top) => Lamp[]; glass?: (t: Top) => Glass[]; knobs?: (t: Top) => Knob[]; print?: boolean }): Shape {
  const n = KIND[kind].legs.length, t: Top = { x: ((n - 1) * P - o.w) / 2 + (o.dx ?? 0), y: -1.7, z: 4.1, w: o.w, d: o.d };
  return {
    foot: [Math.min(t.x, -2), s.table ? -LEG - 3 : t.y, Math.max(t.x + t.w, n * P - 0.5), t.y + t.d], tall: t.z + o.tall,
    grips: s.table ? KIND[kind].legs.map((_, i) => ({ at: [i * P, -LEG - 1, 3.2], dir: BACK })) : [],
    draw: (g) => {
      if (s.table) { g.box(-P / 2, -1.7 - P, 1.9, n * P, P, 2.4, 'black', { hatch: 0, w: 1.1 }); for (let i = 0; i < n; i++) g.box(i * P - 0.32, -LEG - 2.4, 2.9, 0.64, LEG - 1, 0.64, 'gold', { hatch: 0, w: 0.7 }); for (const x of [t.x + 2, t.x + t.w - 2]) g.cyl(x, t.y + t.d - 2, 0, 1.2, 2.6, 'white', { hatch: false, w: 0.8 }); } else { g.box(-P / 2, -P / 2, 0, n * P, P, 2.5, 'black', { hatch: 4, w: 1.1 }); for (let i = 0; i < n; i++) thin(g, i * P, 0, -LEG, LEG); }
      g.box(t.x, t.y, 2.5, t.w, t.d, 1.6, o.mat, { hatch: 0, w: 1.3 });
      g.fresh(0.02);
      for (let i = 0; i < n; i++) g.disc(i * P, 0, t.z, 0.85, { fill: 'pad', stroke: 'ink', w: 0.6 });
      if (o.print !== false) names(kind).forEach((q, i) => g.text(i * P, 2.5, t.z, q, q.length > 3 ? 0.86 : 1.1, { fill: 'laser' }));
      o.top(g, t);
    },
    lamps: o.lamps?.(t), glass: o.glass?.(t), knobs: o.knobs?.(t),
  };
}
/** Something that stands on its own legs, side by side. */
export const onLegs = (n: number, foot: Shape['foot'], tall: number, draw: (g: Solid) => void, more: Partial<Shape> = {}): Shape => ({ foot, tall, grips: Array.from({ length: n }, (_, i) => ({ at: [i * P, 0.3, 0.9] as V3, dir: FRONT })), draw, ...more });
/** Something with one leg at each end. */
export const twoLegs = (span: number, half: number, tall: number, draw: (g: Solid) => void, more: Partial<Shape> = {}): Shape => ({ foot: [Math.min(-1, span / 2 - half), -half, Math.max(span + 1, span / 2 + half), half], tall, grips: [{ at: [0, 0, 0.8], dir: [-1, 0, 0] }, { at: [span, 0, 0.8], dir: [1, 0, 0] }], draw, ...more });
/** Legs that reach down into the holes, however far apart they are. */
export const reach = (g: Solid, span: number, x0: number, x1: number, z: number) => { for (const [a, b] of [[0, x0], [span, x1]] as const) g.wire([[a, 0, -LEG], [a, 0, Math.max(0.6, z - 1.6)], [a + (b - a) * 0.85, 0, z - 0.4], [b, 0, z]], 1.8, 'tin.t', { smooth: false }); };

/** Small lamps most sensor boards carry: red for power, green for the signal. */
export const duo = (x: number, z: number): Lamp[] => [{ at: [x, 1.7, z], r: 1.1, hex: '#ff4a36', of: 'power' }, { at: [x + 3.4, 1.7, z], r: 1.1, hex: '#55e06a', of: 'signal' }];
/** Flat parts soldered on the front of a standing board, drawn upright. */
export const smd = (g: Solid, x: number, z: number, w: number, h: number, mat: Stuff, deep = 0.9) => g.box(x - w / 2, 0.8, z - h / 2, w, deep, h, mat, { hatch: 0, w: 0.9 });
/** Comparator board with its blue trimmer, the pattern of nearly every cheap sensor. */
export const compare = (g: Solid, f: Face, z = f.z + 7) => {
  g.box(f.x + f.w / 2 - 3.2, 0.8, z, 6.4, 4.8, 6.4, 'blue', { hatch: 0, w: 1.1 });
  g.rod(f.x + f.w / 2, 5.6, z + 3.2, 0.5, 1.9, 'y', 'gold', { w: 0.8 });
  smd(g, f.x + 3, z + 8.8, 2, 1.2, 'white'); smd(g, f.x + 6.4, z + 8.8, 2, 1.2, 'white');
  smd(g, f.x + f.w - 3, z + 1.4, 1.2, 2, 'black'); smd(g, f.x + f.w - 3, z + 5, 1.2, 2, 'brown');
  smd(g, f.x + 3, z + 2.6, 3, 4.4, 'black', 1.3);
};
/** Small infrared lamp or eye that looks at the reader. */
export const bulb = (g: Solid, x: number, z: number, mat: Stuff) => g.tip(x, 0.8, z, () => g.cyl(0, 0, 0, 2.5, 4.8, mat, { dome: true, hatch: false, w: 1.2 }));
/** Screw holes in the corners of a standing board. */
export const holesUp = (g: Solid, pts: readonly (readonly [number, number])[], r = 1.6) => pts.forEach(([x, z]) => { const ring = (q: number) => Array.from({ length: 14 }, (_, i) => g.p(x + Math.cos((i / 14) * 6.2832) * q, 0.8, z + Math.sin((i / 14) * 6.2832) * q)); g.curve(ring(r + 0.6), { fill: 'pad', stroke: 'ink', w: 0.7 }); g.curve(ring(r), { fill: 'hole' }); });
export const holesFlat = (g: Solid, pts: readonly (readonly [number, number])[], z: number, r = 1.5) => pts.forEach(([x, y]) => { g.disc(x, y, z, r + 0.6, { fill: 'pad', stroke: 'ink', w: 0.7 }); g.disc(x, y, z, r, { fill: 'hole' }); });

// Whole boards ---------------------------------------------------------------
/** A figure's board with everything on it, standing `up` millimetres above the table. */
export function whole(g: Solid, def: BoardDef, up: number, but: readonly string[] = []) {
  g.lift(up + THICK, () => {
    g.prism(outlineOf(def), -THICK, THICK, 'fr4', { hatch: 7, w: 2, edges: false, top: 'mask.t' });
    g.flat(outlineOf(def), -THICK, { fill: 'mask.t' });
    g.fresh(0.012);
    def.traces?.forEach((t) => g.line(t.map(([x, y]) => g.p(x, y)), { stroke: 'trace', w: 2.2 }));
    g.fresh(0.1);
    for (const [x, y] of def.holes ?? []) { g.disc(x, y, 0, (def.holeR ?? 1.6) + 0.8, { fill: 'pad', stroke: 'ink', w: 0.7 }); g.disc(x, y, 0, def.holeR ?? 1.6, { fill: 'hole' }); }
    for (const [x, y] of def.pads ?? []) g.disc(x, y, 0, def.padR ?? 0.95, { fill: 'pad', stroke: 'ink', w: 0.7 });
    def.silk?.(g);
    for (const [id, p] of Object.entries(def.parts)) if (!but.includes(id)) p.draw(g);
  });
}
/** Rubber feet, so a board does not float. */
export const feet = (g: Solid, pts: readonly (readonly [number, number])[], h: number) => pts.forEach(([x, y]) => g.cyl(x, y, 0, 2.4, h, 'rubber', { hatch: false, w: 0.9 }));
export const row = (x: number, y: number, n: number, z: number, dir: V3 = UP, step = P): Grip[] => Array.from({ length: n }, (_, i) => ({ at: [x + i * step, y, z], dir }));
export const glow = (def: BoardDef, up: number, ids: Record<string, readonly [string, string]>): Lamp[] => Object.entries(ids).flatMap(([id, [of, hex]]) => { const l = def.parts[id].lens; return l ? [{ at: [l[0], l[1], l[2] + up + THICK] as V3, r: l[3], hex, of }] : []; });
/** A chip across the channel of a breadboard. */
export function chipShape(n: number, text: string): Shape {
  const half = n / 2, w = (half - 1) * P;
  return { foot: [-1.4, -8.6, w + 1.4, 1], tall: 5, grips: Array.from({ length: n }, (_, i) => ({ at: i < half ? [i * P, 0.4, 0.9] as V3 : [(n - 1 - i) * P, -8, 0.9] as V3, dir: i < half ? FRONT : BACK })), draw: (g) => { for (let i = 0; i < half; i++) for (const y of [0, -7.62]) leg(g, i * P, y, -LEG, LEG); dip(g, w / 2, -3.81, n, 7.62, 0, text, { lift: 0.6 }); } };
}
