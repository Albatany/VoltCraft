import type { Hw } from '../runtime/hw';
import { hull } from './ink';
import { bounds, inkMarks, Iso, type Mark, type P2 } from './iso';
import { fillet, hole, pad } from './parts';
import type { Pen } from './pen';

export type XY = readonly [number, number];
export type Lift = 'smd' | 'th' | 'top' | 'off';

/** What a moving part needs to know to draw itself. */
export interface LiveView {
  lab: Readonly<Record<string, number | string | boolean>>;
  hw: Hw;
  /** Board has power. */
  on: boolean;
  /** Angles the bench integrates over time, in radians. */
  turn: Readonly<Record<string, number>>;
}
/** How one part is drawn. `at` is its footprint and height: x, y, width, depth, height. */
export interface PartDraw {
  at: readonly [number, number, number, number, number];
  z?: number;
  lift?: Lift;
  /** Visible pads the iron touches. */
  joints?: readonly XY[];
  /** Centre and radius of a lens that can light up. */
  lens?: readonly [number, number, number, number];
  draw: (g: Pen) => void;
  /** Redrawn whenever `key` changes: knobs, horns, wheels, colour bands, screens. */
  live?: { key: (s: LiveView) => string | number; draw: (g: Pen, s: LiveView) => void };
}
export interface BoardDef {
  L: number;
  W: number;
  rot: 0 | 1 | 2 | 3;
  scale: number;
  /** Omit for a rounded rectangle. */
  outline?: readonly XY[];
  radius?: number;
  holes?: readonly XY[];
  holeR?: number;
  pads?: readonly XY[];
  padR?: number;
  traces?: readonly (readonly XY[])[];
  /** Extra static artwork on the board surface. */
  silk?: (g: Pen) => void;
  /** Objects standing beside or under the board that are not parts. */
  under?: (g: Pen) => void;
  parts: Record<string, PartDraw>;
  /** Where the USB or bench lead meets the board, and the direction it leaves in. */
  plug: { at: readonly [number, number, number]; dir: XY; kind: 'b' | 'small' | 'lead' };
  /** Room for objects outside the board outline, in mm: left, top, right, bottom of the plan. */
  room?: readonly [number, number, number, number];
}
export interface PartScene {
  id: string;
  lift: Lift;
  marks: Mark[];
  /** Outline of the drawn part, for picking, highlighting and the thermal view. */
  shape: P2[];
  lens: { p: P2; r: number } | null;
  ghost: P2[];
  joints: { p: P2; marks: Mark[] }[];
  /** Label anchor on screen. */
  tip: P2;
  mid: P2;
}
export interface Scene {
  core: Mark[];
  copper: Mark[];
  mask: Mark[];
  under: Mark[];
  parts: PartScene[];
  outline: P2[];
  view: [number, number, number, number];
  scale: number;
  /** Connector and cable in the plugged position, and the way it pulls out. */
  cable: { marks: Mark[]; out: P2; tip: P2 };
  iso: Iso;
  dims: { a: P2; b: P2; c: P2; L: number; W: number };
}

export const THICK = 1.6;
/** Exploded-view height per layer in mm of board scale, tuned at 8 px per mm. */
export const LIFT: Record<Lift | 'copper' | 'mask' | 'silk', number> = { copper: 70, mask: 140, silk: 172, smd: 205, th: 270, top: 345, off: 0 };

/** Screen points a mark covers. Text is skipped. */
const reach = (marks: readonly Mark[]): P2[] => marks.flatMap((m) => (m.g === 'text' ? [] : m.g === 'hatch' ? [...m.q] : [...m.p]));

/** Moulded connector and lead leaving the board along `dir`. */
export function cable(g: Pen, { at: [x, y, z], dir: [dx, dy], kind }: BoardDef['plug']) {
  const [w, h, len] = kind === 'b' ? [9.5, 9, 22] : kind === 'small' ? [9, 5.4, 17] : [7, 5, 12];
  const along = dx !== 0;
  const box = (a: number, b: number, hw: number, z0: number, hh: number, mat: 'black' | 'steel') => {
    const lo = Math.min(a, b), l = Math.abs(b - a);
    if (along) g.box(x + (dx > 0 ? lo : -lo - l), y - hw / 2, z0, l, hw, hh, mat, { hatch: mat === 'black' ? 5 : 0, w: 1.3 });
    else g.box(x - hw / 2, y + (dy > 0 ? lo : -lo - l), z0, hw, l, hh, mat, { hatch: mat === 'black' ? 5 : 0, w: 1.3 });
  };
  const q = (s: number, side = 0, zz = z): [number, number, number] => [x + dx * s - dy * side, y + dy * s + dx * side, zz];
  const lead = () => {
    const pts = [q(len, 0, z), q(len + 10, 0, z), q(len + 22, 3, z - 2), q(len + 38, 12, z - 5), q(len + 60, 26, z - 6), q(len + 90, 34, z - 6)];
    if (kind === 'lead') { for (const [o, c] of [[-1.6, 'red.t'], [1.6, 'black.l']] as const) g.wire(pts.map(([a, b, c2]) => [a - dy * o, b + dx * o, c2] as const), 5, c); } else g.wire(pts, 11, 'black.l');
  };
  const back = g.depth(x + dx, y + dy) < g.depth(x, y);
  const shell = () => { if (kind !== 'lead') box(0, 4, w * 0.82, z - h * 0.34, h * 0.68, 'steel'); };
  const body = () => box(kind === 'lead' ? 0 : 3.4, len, w + 1.6, z - h * 0.55, h * 1.1, 'black');
  if (back) { lead(); body(); shell(); } else { shell(); body(); lead(); }
}

interface Box { X0: number; X1: number; Y0: number; Y1: number; Z0: number; Z1: number }

/** Back-to-front order for boxes that do not intersect. */
export function depthOrder(b: readonly Box[]): number[] {
  const E = 0.01;
  const n = b.length;
  const next: number[][] = b.map(() => []);
  const need = new Array<number>(n).fill(0);
  const behind = (p: Box, q: Box) => p.X1 <= q.X0 + E || p.Y1 <= q.Y0 + E || p.Z1 <= q.Z0 + E;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = behind(b[i], b[j]);
    const c = behind(b[j], b[i]);
    if (a === c) continue;
    const [from, to] = a ? [i, j] : [j, i];
    next[from].push(to);
    need[to]++;
  }
  const key = (i: number) => b[i].X0 + b[i].X1 + b[i].Y0 + b[i].Y1;
  const left = new Set(b.map((_, i) => i));
  const out: number[] = [];
  while (left.size) {
    const pool = [...left];
    const free = pool.filter((i) => need[i] <= 0);
    const pick = (free.length ? free : pool).reduce((m, i) => (key(i) < key(m) ? i : m));
    left.delete(pick);
    out.push(pick);
    next[pick].forEach((j) => need[j]--);
  }
  return out;
}

const cache = new WeakMap<BoardDef, Scene>();
/** Drawings that `warmScene` has started and not finished. */
const begun = new WeakMap<BoardDef, Generator<void, Scene>>();

function go(def: BoardDef, until: number): Scene | undefined {
  const job = begun.get(def) ?? draw(def);
  begun.delete(def);
  let step = job.next();
  while (!step.done && performance.now() < until) step = job.next();
  if (step.done) cache.set(def, step.value); else begun.set(def, job);
  return cache.get(def);
}
/** The whole drawing, now, going on from wherever `warmScene` had got to. */
export const buildScene = (def: BoardDef): Scene => cache.get(def) ?? go(def, Infinity)!;
/** Draws ahead a few milliseconds at a time, so a slow phone keeps answering taps meanwhile. */
export async function warmScene(def: BoardDef) {
  while (!cache.has(def) && !go(def, performance.now() + 6)) await new Promise((r) => setTimeout(r));
}

/** Edge of the board, corners included. */
export function outlineOf(def: BoardDef): XY[] {
  if (def.outline) return [...def.outline];
  const { L, W } = def, r = def.radius ?? 1.6, out: XY[] = [];
  const arc = (cx: number, cy: number, a0: number) => { for (let i = 0; i <= 3; i++) out.push([cx + Math.cos(a0 + (i * Math.PI) / 6) * r, cy + Math.sin(a0 + (i * Math.PI) / 6) * r]); };
  arc(L - r, r, -Math.PI / 2);
  arc(L - r, W - r, 0);
  arc(r, W - r, Math.PI / 2);
  arc(r, r, Math.PI);
  return out;
}

function* draw(def: BoardDef): Generator<void, Scene> {
  const g = new Iso(def.scale, def.rot, def.L, def.W);
  const { L, W } = def;
  const outline = outlineOf(def);

  const core = g.capture(() => g.prism(outline, -THICK, THICK, 'fr4', { hatch: 7, w: 2.1, edges: false }));
  yield;
  const drills = () => {
    def.holes?.forEach(([x, y]) => hole(g, x, y, def.holeR ?? 1.6));
    def.pads?.forEach(([x, y]) => pad(g, x, y, def.padR ?? 0.95));
  };
  const trace = (w: number, o: number) => def.traces?.forEach((t) => g.line(t.map(([x, y]) => g.p(x, y)), { stroke: 'trace', w, o, cls: 'trace' }));
  const copper = g.capture(() => { trace(3, 1); drills(); });
  yield;
  const mask = g.capture(() => {
    g.flat(outline, 0, { fill: 'mask.t', cls: 'mask' });
    trace(2.2, 0.75);
    g.flat(outline, 0, { fill: 'url(#weave)', o: 0.5 });
    g.flat(outline, 0, { fill: 'url(#sheen)' });
    g.line(outline.map(([x, y]) => g.p(x, y)), { stroke: 'ink', w: 1.9 }, 1, true);
    drills();
    def.silk?.(g);
  });
  yield;
  const under = def.under ? g.capture(() => def.under!(g)) : [];

  const ids = Object.keys(def.parts);
  const boxes = ids.map((id): Box => {
    const p = def.parts[id];
    const [x, y, w, d, h] = p.at;
    const a = g.turn(x, y);
    const b = g.turn(x + w, y + d);
    const z = p.z ?? 0;
    return { X0: Math.min(a[0], b[0]), X1: Math.max(a[0], b[0]), Y0: Math.min(a[1], b[1]), Y1: Math.max(a[1], b[1]), Z0: z, Z1: z + h };
  });
  const parts: PartScene[] = [];
  for (const i of depthOrder(boxes)) {
    yield;
    const id = ids[i];
    const p = def.parts[id];
    const [x, y, w, d, h] = p.at;
    const z = p.z ?? 0;
    const corners: P2[] = [];
    for (const a of [x, x + w]) for (const b of [y, y + d]) for (const c of [z, z + h]) corners.push(g.p(a, b, c));
    const top = hull(corners);
    const marks = g.capture(() => p.draw(g));
    parts.push({
      id,
      lift: p.lift ?? 'th',
      marks,
      shape: hull([...corners, ...reach(marks)]),
      lens: p.lens ? { p: g.p(p.lens[0], p.lens[1], p.lens[2]), r: p.lens[3] * def.scale } : null,
      ghost: [g.p(x, y, z), g.p(x + w, y, z), g.p(x + w, y + d, z), g.p(x, y + d, z)],
      joints: (p.joints ?? []).map(([a, b]) => ({ p: g.p(a, b), marks: g.capture(() => fillet(g, a, b)) })),
      tip: top.reduce((m, q) => (q[1] < m[1] ? q : m)),
      mid: g.p(x + w / 2, y + d / 2, z + h * 0.7),
    });
  }
  yield;

  const [ml, mt, mr, mb] = def.room ?? [0, 0, 0, 0];
  const all = bounds([...core, ...under, ...parts.flatMap((p) => p.marks)]);
  for (const [x, y] of [[-ml, -mt], [L + mr, -mt], [L + mr, W + mb], [-ml, W + mb]] as const) {
    const q = g.p(x, y);
    all[0] = Math.min(all[0], q[0]); all[1] = Math.min(all[1], q[1]); all[2] = Math.max(all[2], q[0]); all[3] = Math.max(all[3], q[1]);
  }
  const { at: pa, dir: pd } = def.plug;
  const plugAt = g.p(...pa);
  const plugTo = g.p(pa[0] + pd[0] * 26, pa[1] + pd[1] * 26, pa[2]);
  const front = [[0, 0], [L, 0], [L, W], [0, W]].map(([x, y]) => ({ q: g.p(x, y, -THICK), s: g.p(x, y)[1] })).sort((a, b) => b.s - a.s);
  const low = front[0].q;
  const sides = front.slice(1, 3).map((e) => e.q).sort((a, b) => a[0] - b[0]);
  const xAlong = Math.abs(Math.hypot(sides[0][0] - low[0], sides[0][1] - low[1]) - L * def.scale) < Math.abs(Math.hypot(sides[0][0] - low[0], sides[0][1] - low[1]) - W * def.scale);
  return {
    core, copper, mask, under, parts,
    outline: outline.map(([x, y]) => g.p(x, y)),
    view: [all[0], all[1], all[2] - all[0], all[3] - all[1]],
    scale: def.scale,
    cable: { marks: g.capture(() => cable(g, def.plug)), out: [plugTo[0] - plugAt[0], plugTo[1] - plugAt[1]], tip: plugAt },
    iso: g,
    dims: { a: sides[0], b: low, c: sides[1], L: xAlong ? L : W, W: xAlong ? W : L },
  };
}

export { inkMarks };
