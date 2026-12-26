import { curvePath, hatchPath, hull, linePath, polyPath, type P2 } from './ink';
import { shade } from './palette';
import type { Pen, Stuff, Style } from './pen';

export type { P2 };
export type P3 = readonly [number, number, number];
export type Mat =
  | 'black' | 'steel' | 'gold' | 'tin' | 'white' | 'blue' | 'green' | 'yellow' | 'red' | 'orange'
  | 'brown' | 'beige' | 'glass' | 'copper' | 'fr4' | 'mask' | 'pcb2' | 'rubber';
export type Face = 't' | 'l' | 'r';
/** `mat.face`, or a named paint such as `ink`, `silk`, `trace`. */
export type Paint = string;

type Geo =
  | { g: 'poly'; p: P2[] }
  | { g: 'line'; p: P2[]; over: number; closed: boolean }
  | { g: 'curve'; p: P2[]; closed: boolean }
  | { g: 'hatch'; q: [P2, P2, P2, P2]; gap: number; fade: number }
  /** Many equal squares, written as briefly as a path allows. */
  | { g: 'dots'; p: P2[]; r: number };
export type Mark =
  | (Style & Geo & { seed: number })
  | { g: 'text'; m: [number, number, number, number, number, number]; s: string; size: number; fill: Paint; anchor: 'start' | 'middle' | 'end'; weight: number; o?: number; cls?: string };

export interface PathOut extends Style {
  d: string;
}
export type TextOut = Extract<Mark, { g: 'text' }>;

const COS = Math.cos(Math.PI / 6);
export const HW = Math.SQRT2 * COS;
export const HH = Math.SQRT2 / 2;

/** One of the five shades of a material: top, left, right, edge or hatch. */
const tone = (mat: Stuff, f: 't' | 'l' | 'r' | 'e' | 'h'): Paint => (mat.startsWith('#') ? shade(mat, f) : `${mat}.${f}`);

/** Drawing surface in board millimetres: x right, y down, z up, projected isometrically. */
export class Iso implements Pen {
  marks: Mark[] = [];
  readonly solid = false;
  private n = 1;
  private up = 0;
  constructor(
    readonly scale: number,
    /** Quarter turns that bring a chosen side to the front. */
    readonly rot: 0 | 1 | 2 | 3,
    readonly L: number,
    readonly W: number,
  ) {}

  private seed() {
    return (this.n += 13);
  }
  /** Board millimetres to rotated plan. */
  turn(x: number, y: number): [number, number] {
    switch (this.rot) {
      case 0: return [x, y];
      case 1: return [y, this.L - x];
      case 2: return [this.L - x, this.W - y];
      case 3: return [this.W - y, x];
    }
  }
  private at(X: number, Y: number, z: number): P2 {
    return [(X - Y) * COS * this.scale, ((X + Y) * 0.5 - z - this.up) * this.scale];
  }
  lift(dz: number, draw: () => void) { this.up += dz; draw(); this.up -= dz; }
  reads(along: 'x' | 'y'): 0 | 1 | 2 | 3 {
    const a = this.p(0, 0);
    const b = along === 'x' ? this.p(1, 0) : this.p(0, 1);
    return along === 'x' ? (b[0] > a[0] ? 0 : 2) : b[0] > a[0] ? 1 : 3;
  }
  p(x: number, y: number, z = 0): P2 {
    const [X, Y] = this.turn(x, y);
    return this.at(X, Y, z);
  }
  /** Runs `draw` and returns only what it added. A fixed `seed` keeps the same hand on every redraw. */
  capture(draw: () => void, seed?: number): Mark[] {
    const keep = this.marks;
    if (seed !== undefined) this.n = seed;
    this.marks = [];
    draw();
    const out = this.marks;
    this.marks = keep;
    return out;
  }

  poly(p: P2[], s: Style) {
    this.marks.push({ g: 'poly', p, seed: this.seed(), ...s });
  }
  line(p: P2[], s: Style, over = 0, closed = false) {
    this.marks.push({ g: 'line', p, over, closed, seed: this.seed(), ...s });
  }
  curve(p: P2[], s: Style, closed = true) {
    this.marks.push({ g: 'curve', p, closed, seed: this.seed(), ...s });
  }
  dots(p: P2[], r: number, s: Style) {
    this.marks.push({ g: 'dots', p, r, seed: this.seed(), ...s });
  }
  hatch(q: [P2, P2, P2, P2], stroke: Paint, gap = 5, fade = 0.35, w = 0.8, o = 0.75) {
    this.marks.push({ g: 'hatch', q, gap, fade, seed: this.seed(), stroke, w, o });
  }

  /** Lettering lying on the board plane, or standing on a side face. */
  text(x: number, y: number, z: number, s: string, size: number, o: { fill?: Paint; anchor?: 'start' | 'middle' | 'end'; turn?: 0 | 1 | 2 | 3; weight?: number; face?: 't' | 'f'; o?: number; cls?: string } = {}) {
    const [px, py] = this.p(x, y, z);
    const dirs: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    const t = o.turn ?? 0;
    const [ux, uy] = dirs[t];
    const [vx, vy] = dirs[(t + 1) % 4];
    const a = this.p(x + ux, y + uy, z);
    const b = o.face === 'f' ? this.p(x, y, z - 1) : this.p(x + vx, y + vy, z);
    const k = this.scale;
    this.marks.push({
      g: 'text', s, size: size * k, fill: o.fill ?? 'silk', anchor: o.anchor ?? 'middle', weight: o.weight ?? 600, o: o.o, cls: o.cls,
      m: [(a[0] - px) / k, (a[1] - py) / k, (b[0] - px) / k, (b[1] - py) / k, px, py],
    });
  }

  /** Flat polygon on a horizontal plane. */
  flat(pts: readonly (readonly [number, number])[], z: number, s: Style) {
    this.poly(pts.map(([x, y]) => this.p(x, y, z)), s);
  }
  /** Circle on a horizontal plane. */
  disc(cx: number, cy: number, z: number, r: number, s: Style, n = 16) {
    const [x, y] = this.p(cx, cy, z);
    const k = this.scale;
    this.curve(Array.from({ length: n }, (_, i): P2 => {
      const a = (i / n) * Math.PI * 2;
      return [x + Math.cos(a) * r * HW * k, y + Math.sin(a) * r * HH * k];
    }), s);
  }

  /** Straight-sided solid over a convex footprint. */
  prism(pts: readonly (readonly [number, number])[], z: number, h: number, mat: Stuff, o: { hatch?: number; w?: number; top?: Paint; edges?: boolean; cls?: string } = {}) {
    let q = pts.map(([x, y]) => this.turn(x, y));
    const area = q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
    if (area < 0) q = q.reverse();
    const z1 = z + h;
    const w = o.w ?? 1.5;
    const all: P2[] = [];
    const inner: P2[][] = [];
    q.forEach((a, i) => {
      const b = q[(i + 1) % q.length];
      const nx = b[1] - a[1];
      const ny = a[0] - b[0];
      const vis = nx + ny > 1e-6;
      if (vis && h > 0) {
        const face: Face = nx > ny ? 'r' : 'l';
        const f4: [P2, P2, P2, P2] = [this.at(a[0], a[1], z1), this.at(b[0], b[1], z1), this.at(b[0], b[1], z), this.at(a[0], a[1], z)];
        this.poly(f4, { fill: tone(mat, face) });
        const tall = h * this.scale;
        const wide = Math.hypot(f4[0][0] - f4[1][0], f4[0][1] - f4[1][1]);
        const gap = o.hatch ?? 5;
        if (gap > 0 && tall > 9 && wide > 12) this.hatch(f4, tone(mat, 'h'), face === 'r' ? gap : gap * 1.9, face === 'r' ? 0.18 : 0.6);
        const c = q[(i + 2) % q.length];
        if (o.edges !== false && c[1] - b[1] + (b[0] - c[0]) > 1e-6) inner.push([f4[1], f4[2]]);
        inner.push([f4[0], f4[1]]);
      }
      all.push(this.at(a[0], a[1], z), this.at(a[0], a[1], z1));
    });
    this.poly(q.map((a) => this.at(a[0], a[1], z1)), { fill: o.top ?? tone(mat, 't'), cls: o.cls });
    if (h > 0) for (const e of inner) this.line(e, { stroke: tone(mat, 'e'), w: w * 0.62 });
    const turnAt = (i: number) => {
      const [a, b, c] = [q[i], q[(i + 1) % q.length], q[(i + 2) % q.length]];
      return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    };
    if (h > 0 && q.some((_, i) => turnAt(i) < -1e-6)) {
      // A notched outline has no convex silhouette: ink the top edge and the visible skirt.
      this.line(q.map((a) => this.at(a[0], a[1], z1)), { stroke: 'ink', w }, 1, true);
      const seen = q.map((a, i) => { const b = q[(i + 1) % q.length]; return b[1] - a[1] + (a[0] - b[0]) > 1e-6; });
      q.forEach((a, i) => {
        const b = q[(i + 1) % q.length];
        if (!seen[i]) return;
        this.line([this.at(a[0], a[1], z), this.at(b[0], b[1], z)], { stroke: 'ink', w });
        if (!seen[(i + q.length - 1) % q.length]) this.line([this.at(a[0], a[1], z), this.at(a[0], a[1], z1)], { stroke: 'ink', w });
        if (!seen[(i + 1) % q.length]) this.line([this.at(b[0], b[1], z), this.at(b[0], b[1], z1)], { stroke: 'ink', w });
      });
      return;
    }
    this.line(h > 0 ? hull(all) : q.map((a) => this.at(a[0], a[1], z1)), { stroke: 'ink', w }, 1, true);
  }
  box(x: number, y: number, z: number, w: number, d: number, h: number, mat: Stuff, o: { hatch?: number; w?: number; top?: Paint; cls?: string } = {}) {
    this.prism([[x, y], [x + w, y], [x + w, y + d], [x, y + d]], z, h, mat, o);
  }
  /** Box with eased corners, for cans and moulded cases. */
  slab(x: number, y: number, z: number, w: number, d: number, h: number, r: number, mat: Stuff, o: { hatch?: number; w?: number; top?: Paint } = {}) {
    const pts: [number, number][] = [];
    const arc = (cx: number, cy: number, from: number) => {
      const n = r > 1.6 ? 5 : 2;
      for (let i = 0; i <= n; i++) {
        const a = from + (i / n) * (Math.PI / 2);
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
    };
    arc(x + w - r, y + r, -Math.PI / 2);
    arc(x + w - r, y + d - r, 0);
    arc(x + r, y + d - r, Math.PI / 2);
    arc(x + r, y + r, Math.PI);
    this.prism(pts, z, h, mat, { ...o, edges: false });
  }

  /** Upright cylinder, shaded by vertical strokes that crowd to the right. */
  cyl(cx: number, cy: number, z: number, r: number, h: number, mat: Stuff, o: { top?: Paint; w?: number; hatch?: boolean; cls?: string; dome?: boolean } = {}) {
    const k = this.scale;
    const [x, y0] = this.p(cx, cy, z);
    const y1 = y0 - h * k;
    const a = r * HW * k;
    const b = r * HH * k;
    const w = o.w ?? 1.5;
    const arc = (y: number, from: number, to: number, n = 10): P2[] =>
      Array.from({ length: n + 1 }, (_, i): P2 => {
        const t = from + ((to - from) * i) / n;
        return [x + Math.cos(t) * a, y + Math.sin(t) * b];
      });
    const PI = Math.PI;
    if (h > 0) {
      this.poly([...arc(y1, PI, 0), ...arc(y0, 0, PI)], { fill: tone(mat, 'l'), cls: o.cls });
      this.poly([...arc(y1, PI * 0.36, 0, 4), ...arc(y0, 0, PI * 0.36, 4)], { fill: tone(mat, 'r'), cls: o.cls });
      if (o.hatch !== false && a > 7 && h * k > 7) {
        const ds: P2[] = [];
        for (let i = 0; i < 7; i++) {
          const t = PI * (0.02 + 0.44 * (i / 7) ** 1.25);
          const u = 1 - 0.55 * (i / 7);
          const px = x + Math.cos(t) * a;
          const py = Math.sin(t) * b;
          ds.push([px, y1 + py + 1.5], [px, y1 + py + h * k * u - 1.5]);
        }
        for (let i = 0; i < ds.length; i += 2) this.line([ds[i], ds[i + 1]], { stroke: tone(mat, 'h'), w: 0.8, o: 0.8 });
      }
    }
    if (o.dome) {
      const R = r * HW * k;
      const dome = Array.from({ length: 13 }, (_, i): P2 => {
        const t = PI + (PI * i) / 12;
        return [x + Math.cos(t) * R, y1 + Math.sin(t) * R * 0.98];
      });
      this.poly([...dome, ...arc(y1, 0, PI)], { fill: tone(mat, 't'), cls: o.cls });
      this.curve([...dome, [x + a, y0] as P2, ...arc(y0, 0, PI), [x - a, y0] as P2].filter((_, i, s) => i === 0 || s[i] !== s[i - 1]), { stroke: 'ink', w }, true);
      return;
    }
    this.curve(arc(y1, 0, PI * 2, 18).slice(0, -1), { fill: o.top ?? tone(mat, 't'), stroke: 'ink', w: w * 0.8, cls: o.cls });
    if (h > 0) {
      this.line([[x - a, y1], [x - a, y0]], { stroke: 'ink', w });
      this.line([[x + a, y1], [x + a, y0]], { stroke: 'ink', w });
      this.curve(arc(y0, 0, PI), { stroke: 'ink', w }, false);
    }
  }

  /** Lying cylinder along x or y. */
  rod(x: number, y: number, z: number, len: number, r: number, along: 'x' | 'y', mat: Stuff, o: { w?: number; line?: Paint } = {}) {
    const ring = (s: number, n = 18): P2[] =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const u = Math.cos(a) * r;
        const v = Math.sin(a) * r;
        return along === 'x' ? this.p(x + s, y + u, z + v) : this.p(x + u, y + s, z + v);
      });
    const A = ring(0);
    const B = ring(len);
    const body = hull([...A, ...B]);
    const w = o.w ?? 1.4;
    this.poly(body, { fill: tone(mat, 'l') });
    // Lit strip along the top of the barrel.
    const up = (s: number, u: number, v: number) => (along === 'x' ? this.p(x + s, y + u * r, z + v * r) : this.p(x + u * r, y + s, z + v * r));
    this.poly([up(0, -0.5, 0.86), up(len, -0.5, 0.86), up(len, 0.35, 0.94), up(0, 0.35, 0.94)], { fill: tone(mat, 't') });
    const front = this.depth(x + (along === 'x' ? len : 0), y + (along === 'y' ? len : 0)) > this.depth(x, y) ? B : A;
    this.curve(front, { fill: tone(mat, 'r'), stroke: 'ink', w: w * 0.7 });
    this.line(body, { stroke: o.line ?? 'ink', w }, 0, true);
  }
  depth(x: number, y: number) {
    const [X, Y] = this.turn(x, y);
    return X + Y;
  }
  /** True when a point stands on the viewer's side of a box footprint. */
  before(px: number, py: number, x: number, y: number, w: number, d: number) {
    const [X, Y] = this.turn(px, py);
    const a = this.turn(x, y);
    const b = this.turn(x + w, y + d);
    return X >= Math.max(a[0], b[0]) - 0.01 || Y >= Math.max(a[1], b[1]) - 0.01;
  }
  cone(x: number, y: number, z: number, r: number, h: number, mat: Stuff) {
    const [cx, cy] = this.p(x, y, z);
    const k = this.scale;
    const a = r * HW * k, b = r * HH * k, top = h * k;
    this.poly([[cx - a, cy], [cx - a * 0.35, cy - top * 0.62], [cx, cy - top], [cx + a * 0.35, cy - top * 0.62], [cx + a, cy], [cx + a * 0.6, cy + b * 0.8], [cx, cy + b], [cx - a * 0.6, cy + b * 0.8]], { fill: tone(mat, 't'), stroke: 'ink', w: 0.8 });
    this.line([[cx - a * 0.3, cy + b * 0.1], [cx - a * 0.08, cy - top * 0.6]], { stroke: 'white.t', w: 1.3 });
  }
  /** Round lead or wire through 3D points. */
  wire(pts: readonly P3[], w: number, paint: Paint, o: { edge?: boolean; cls?: string; smooth?: boolean } = {}) {
    const p = pts.map((q) => this.p(q[0], q[1], q[2]));
    const add = (s: Style) => (o.smooth === false ? this.line(p, s) : this.curve(p, s, false));
    if (o.edge !== false) add({ stroke: 'ink', w: w + 1.8 });
    add({ stroke: paint, w, cls: o.cls });
  }
}

/** Squares that each sit a hair off their grid, more so as the hand gets shakier. */
function dotsPath(p: readonly P2[], r: number, seed: number, k: number): string {
  let s = seed * 7919 + 1;
  const off = () => { s = (Math.imul(s, 48271) >>> 0) % 2147483647; return (s / 2147483647 - 0.5) * 1.6 * k; };
  const n = (v: number) => +v.toFixed(1);
  let d = '';
  for (const [x, y] of p) { const w = n(2 * r + off() * 0.5), h = n(2 * r + off() * 0.5); d += `M${n(x - r + off())} ${n(y - r + off())}h${w}v${h}h${-w}z`; }
  return d;
}
/** Resolves marks to path data at a given wobble, merging neighbours that share a style. */
export function inkMarks(marks: readonly Mark[], k: number): (PathOut | TextOut)[] {
  const out: (PathOut | TextOut)[] = [];
  let last: PathOut | null = null;
  for (const m of marks) {
    if (m.g === 'text') {
      out.push(m);
      last = null;
      continue;
    }
    const d =
      m.g === 'poly' ? polyPath(m.p, m.seed, k)
      : m.g === 'line' ? linePath(m.p, m.seed, k, m.over, m.closed)
      : m.g === 'curve' ? curvePath(m.p, m.seed, k, m.closed)
      : m.g === 'dots' ? dotsPath(m.p, m.r, m.seed, k)
      : hatchPath(m.q[0], m.q[1], m.q[2], m.q[3], m.gap, m.seed, k, m.fade);
    if (!d) continue;
    if (last && last.fill === m.fill && last.stroke === m.stroke && last.w === m.w && last.o === m.o && last.cls === m.cls && last.dash === m.dash && (!m.fill || !m.stroke)) {
      last.d += d;
    } else {
      last = { d, fill: m.fill, stroke: m.stroke, w: m.w, o: m.o, cls: m.cls, dash: m.dash };
      out.push(last);
    }
  }
  return out;
}

export function bounds(marks: readonly Mark[]): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (p: P2) => {
    x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
  };
  for (const m of marks) {
    if (m.g === 'text') continue;
    (m.g === 'hatch' ? m.q : m.p).forEach(add);
  }
  return [x0, y0, x1, y1];
}
