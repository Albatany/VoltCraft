import type { P2, P3, Paint } from '../render/iso';
import type { Pen, SolidStyle, Stuff, Style } from '../render/pen';
import { paintId, toneId } from './paints';

/**
 * The drawing verbs as geometry. Every call leaves triangles with normals, and edges
 * that know the two faces they join, so an outline can be found from any side.
 */
export type V3 = readonly [number, number, number];
type XY = readonly [number, number];
/** 32-bit words per corner of a triangle, and per edge. */
export const FACE = 8, EDGE = 11;
/** How a face is coloured: by where it points, plain, or as solder mask. */
export const SHADED = 0, FLAT = 1, MASK = 2;
/** Always drawn, outline only, runs past its corners, scales with the part. */
export const ALWAYS = 1, OUTLINE = 2, OVER = 4, REAL = 8;
export interface Txt { p: V3; u: V3; v: V3; s: string; size: number; fill: number; anchor: 'start' | 'middle' | 'end'; weight: number; bias: number }
export interface Box3 { lo: V3; hi: V3 }
export interface Mesh { face: ArrayBuffer; edge: ArrayBuffer; text: Txt[]; box: Box3; faces: number; edges: number }

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const UP: V3 = [0, 0, 1], DOWN: V3 = [0, 0, -1], NONE: V3 = [0, 0, 0];
const TAU = Math.PI * 2;
type Rows = readonly [number, number, number, number, number, number, number, number, number];
const STILL: Rows = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** Cuts any outline without holes into triangles, by clipping its ears. */
export function ears(p: readonly XY[]): [number, number, number][] {
  const n = p.length;
  let area = 0;
  for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const idx = p.map((_, i) => i);
  if (area < 0) idx.reverse();
  const out: [number, number, number][] = [];
  const turn = (a: XY, b: XY, c: XY) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  // Most outlines are boxes and discs. Without a dent, every corner is an ear of a fan around the last one.
  const at = (i: number) => p[idx[i]], last = at(n - 1);
  let fan = n > 3;
  for (let i = 0; i < n && fan; i++) fan = turn(at((i + n - 1) % n), at(i), at((i + 1) % n)) > 1e-9 && (i > n - 3 || turn(last, at(i), at(i + 1)) > 1e-9);
  if (fan) { for (let i = 0; i < n - 3; i++) out.push([idx[n - 1], idx[i], idx[i + 1]]); out.push([idx[n - 3], idx[n - 2], idx[n - 1]]); return out; }
  while (idx.length > 3) {
    const m = idx.length;
    let cut = -1;
    for (let i = 0; i < m && cut < 0; i++) {
      const [ia, ib, ic] = [idx[(i + m - 1) % m], idx[i], idx[(i + 1) % m]];
      const [a, b, c] = [p[ia], p[ib], p[ic]];
      if (turn(a, b, c) <= 1e-9) continue;
      if (!idx.some((j) => j !== ia && j !== ib && j !== ic && turn(a, b, p[j]) > -1e-9 && turn(b, c, p[j]) > -1e-9 && turn(c, a, p[j]) > -1e-9)) cut = i;
    }
    // Points on one straight line have no ear, so the flattest corner is dropped instead.
    if (cut < 0) { idx.splice(idx.findIndex((_, i) => Math.abs(turn(p[idx[(i + m - 1) % m]], p[idx[i]], p[idx[(i + 1) % m]])) < 1e-7), 1); if (idx.length === m) idx.pop(); continue; }
    out.push([idx[(cut + m - 1) % m], idx[cut], idx[(cut + 1) % m]]);
    idx.splice(cut, 1);
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  return out;
}
/** Smooth path through points, `per` steps between each pair. */
export function smooth(p: readonly V3[], per: number, closed = false): V3[] {
  const n = p.length;
  if (n < 3 || per < 2) return [...p];
  const at = (i: number) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  const out: V3[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const f = (j: 0 | 1 | 2) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([f(0), f(1), f(2)]);
    }
  }
  if (!closed) out.push(p[n - 1]);
  return out;
}

/** Words that grow as needed, read as floats, bytes or half words. */
class Words {
  f = new Float32Array(8192);
  b = new Int8Array(this.f.buffer);
  h = new Uint16Array(this.f.buffer);
  n = 0;
  room(k: number) {
    if (this.n + k <= this.f.length) return;
    const f = new Float32Array(Math.max(this.f.length * 2, this.n + k));
    f.set(this.f);
    this.f = f; this.b = new Int8Array(f.buffer); this.h = new Uint16Array(f.buffer);
  }
}
const i8 = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 127);

export class Solid implements Pen {
  readonly solid = true;
  readonly scale = 1;
  marks: never[] = [];
  private face = new Words();
  private edge = new Words();
  private words: Txt[] = [];
  private seed = 1;
  /** Flat artwork is stacked by a hair, in the order it is drawn. */
  private hair = 0.01;
  private at: V3 = NONE;
  /** Which way the frame is turned, as three rows. */
  private m: Rows = STILL;
  /** `rot`, `L` and `W` say which side a board shows first, for parts that only have one front. */
  constructor(private rot: 0 | 1 | 2 | 3 = 0, private L = 0, private W = 0) {}

  private frame(at: V3, turn: Rows, draw: () => void) {
    const keep = [this.at, this.m] as const, m = this.m;
    this.at = this.mv(at);
    this.m = [0, 3, 6].flatMap((r) => [0, 1, 2].map((c) => m[r] * turn[c] + m[r + 1] * turn[c + 3] + m[r + 2] * turn[c + 6])) as unknown as Rows;
    draw();
    [this.at, this.m] = keep;
  }
  /** Draws inside a frame that is moved, and turned by an angle in radians, clockwise as seen from above. */
  within(x: number, y: number, z: number, angle: number, draw: () => void) { const [c, s] = [Math.cos(angle), Math.sin(angle)]; this.frame([x, y, z], [c, -s, 0, s, c, 0, 0, 0, 1], draw); }
  lift(dz: number, draw: () => void) { this.frame([0, 0, dz], STILL, draw); }
  /** Lays something that stands on its back: its front looks up and its feet point at the reader. */
  lay(up: number, draw: () => void) { this.frame([0, 0, up], [1, 0, 0, 0, 0, -1, 0, 1, 0], draw); }
  /** A frame at a point of a standing board, whose upward side points at the reader. For lenses and cans on its front. */
  tip(x: number, y: number, z: number, draw: () => void) { this.frame([x, y, z], [1, 0, 0, 0, 0, 1, 0, -1, 0], draw); }
  /** A new surface starts, so its artwork may lie close to it again. `from` leaves room for artwork of another mesh below it. */
  fresh(from = 0.01) { this.hair = from; }
  private rn(p: V3): V3 { const { m } = this, x = p[0], y = p[1], z = p[2]; return [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z]; }
  private mv(p: V3): V3 { const q = this.rn(p); return [q[0] + this.at[0], q[1] + this.at[1], q[2] + this.at[2]]; }
  private stack() { return (this.hair = Math.min(0.32, this.hair + 0.0016)); }

  private turn(x: number, y: number): [number, number] {
    switch (this.rot) {
      case 0: return [x, y];
      case 1: return [y, this.L - x];
      case 2: return [this.L - x, this.W - y];
      case 3: return [this.W - y, x];
    }
  }
  depth(x: number, y: number) { const [X, Y] = this.turn(x, y); return X + Y; }
  before(px: number, py: number, x: number, y: number, w: number, d: number) {
    const [X, Y] = this.turn(px, py), a = this.turn(x, y), b = this.turn(x + w, y + d);
    return X >= Math.max(a[0], b[0]) - 0.01 || Y >= Math.max(a[1], b[1]) - 0.01;
  }
  reads(along: 'x' | 'y'): 0 | 1 | 2 | 3 {
    const f = (x: number, y: number) => { const [X, Y] = this.turn(x, y); return X - Y; };
    return along === 'x' ? (f(1, 0) > f(0, 0) ? 0 : 2) : f(0, 1) > f(0, 0) ? 1 : 3;
  }
  p(x: number, y: number, z = 0): P2 { return [x, y, z] as unknown as P2; }
  capture(draw: () => void) { draw(); return []; }
  dots() { /* only the paper engine draws holes this way */ }
  hatch() { /* walls are hatched while they are painted */ }

  private corner(p: V3, n: V3, u: number, v: number, paint: number, kind: number, hatch: number, bias: number) {
    // Every shape passes through here tens of thousands of times, so nothing is made that is thrown away again.
    const w = this.face, { m, at } = this, x = p[0], y = p[1], z = p[2], a = n[0], c = n[1], d = n[2];
    w.room(FACE);
    const { f, b, h } = w, i = w.n, k = i * 4;
    f[i] = m[0] * x + m[1] * y + m[2] * z + at[0]; f[i + 1] = m[3] * x + m[4] * y + m[5] * z + at[1]; f[i + 2] = m[6] * x + m[7] * y + m[8] * z + at[2];
    b[k + 12] = i8(m[0] * a + m[1] * c + m[2] * d); b[k + 13] = i8(m[3] * a + m[4] * c + m[5] * d); b[k + 14] = i8(m[6] * a + m[7] * c + m[8] * d); b[k + 15] = 0;
    f[i + 4] = u; f[i + 5] = v;
    h[i * 2 + 12] = paint; h[i * 2 + 13] = kind | (Math.min(255, Math.round(hatch * 4)) << 8);
    f[i + 7] = bias;
    w.n += FACE;
  }
  private tri(a: V3, b: V3, c: V3, n: V3, paint: number, kind: number, bias = 0) {
    this.corner(a, n, 0, 0, paint, kind, 0, bias); this.corner(b, n, 0, 0, paint, kind, 0, bias); this.corner(c, n, 0, 0, paint, kind, 0, bias);
  }
  private rim(a: V3, b: V3, n1: V3, n2: V3, outline: number, crease: number, w: number, wc: number, flags: number, bias = 0.12) {
    const o = this.edge;
    o.room(EDGE);
    const A = this.mv(a), B = this.mv(b), p = this.rn(n1), q = this.rn(n2), i = o.n;
    o.f[i] = A[0]; o.f[i + 1] = A[1]; o.f[i + 2] = A[2]; o.f[i + 3] = B[0]; o.f[i + 4] = B[1]; o.f[i + 5] = B[2];
    const k = i * 4;
    o.b[k + 24] = i8(p[0]); o.b[k + 25] = i8(p[1]); o.b[k + 26] = i8(p[2]); o.b[k + 28] = i8(q[0]); o.b[k + 29] = i8(q[1]); o.b[k + 30] = i8(q[2]);
    o.h[i * 2 + 16] = outline; o.h[i * 2 + 17] = crease;
    this.seed = (this.seed * 16807) % 2147483647;
    o.b[k + 36] = Math.min(127, Math.round(w * 16)); o.b[k + 37] = Math.min(127, Math.round(wc * 16)); o.b[k + 38] = flags; o.b[k + 39] = this.seed & 127;
    o.f[i + 10] = bias;
    o.n += EDGE;
  }

  // Flat artwork ------------------------------------------------------------
  private area(pts: readonly V3[], fill: Paint) {
    if (fill.startsWith('url')) return;
    const q = pts.filter((p, i) => { const o = pts[(i + pts.length - 1) % pts.length]; return Math.abs(p[0] - o[0]) + Math.abs(p[1] - o[1]) + Math.abs(p[2] - o[2]) > 1e-6; });
    if (q.length < 3) return;
    let n: V3 = NONE;
    for (let i = 1; i + 1 < q.length; i++) { const c = cross(sub(q[i], q[0]), sub(q[i + 1], q[0])); n = [n[0] + c[0], n[1] + c[1], n[2] + c[2]]; }
    const [x, y, z] = [Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])];
    const flat = q.map((p): XY => (z >= x && z >= y ? [p[0], p[1]] : x >= y ? [p[1], p[2]] : [p[0], p[2]]));
    const paint = paintId(fill), bias = this.stack(), N = unit(n);
    for (const [i, j, k] of ears(flat)) this.tri(q[i], q[j], q[k], N, paint, fill === 'mask.t' ? MASK : FLAT, bias);
  }
  private stroke(p: readonly V3[], paint: Paint, w: number, closed: boolean, over = 0) {
    const bias = this.stack() + 0.02, id = paintId(paint);
    const flags = ALWAYS | (over ? OVER : 0) | (paint === 'ink' || /\.[eh]$/.test(paint) ? 0 : REAL);
    for (let i = 0; i < p.length - (closed ? 0 : 1); i++) this.rim(p[i], p[(i + 1) % p.length], NONE, NONE, id, id, w, w, flags, bias);
  }
  private points = (p: readonly P2[]): V3[] => p.map((q) => { const [x, y, z = 0] = q as unknown as V3; return [x, y, z]; });
  poly(p: P2[], s: Style) {
    const q = this.points(p);
    if (s.fill) this.area(q, s.fill);
    if (s.stroke) this.stroke(q, s.stroke, s.w ?? 1, true);
  }
  line(p: P2[], s: Style, over = 0, closed = false) { if (s.stroke) this.stroke(this.points(p), s.stroke, s.w ?? 1, closed, over); }
  curve(p: P2[], s: Style, closed = true) {
    const q = smooth(this.points(p), p.length > 12 ? 1 : 3, closed);
    if (s.fill) this.area(q, s.fill);
    if (s.stroke) this.stroke(q, s.stroke, s.w ?? 1, closed);
  }
  flat(pts: readonly XY[], z: number, s: Style) { this.poly(pts.map(([x, y]) => this.p(x, y, z)), s); }
  disc(cx: number, cy: number, z: number, r: number, s: Style, n = 16) {
    const m = Math.max(14, n);
    this.curve(Array.from({ length: m }, (_, i) => this.p(cx + Math.cos((i / m) * TAU) * r, cy + Math.sin((i / m) * TAU) * r, z)), s);
  }
  text(x: number, y: number, z: number, s: string, size: number, o: { fill?: Paint; anchor?: 'start' | 'middle' | 'end'; turn?: 0 | 1 | 2 | 3; weight?: number; face?: 't' | 'f' } = {}) {
    if (!s) return;
    const dirs: readonly XY[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    const t = o.turn ?? 0, u = dirs[t], v = dirs[(t + 1) % 4];
    this.words.push({ p: this.mv([x, y, z]), u: this.rn([u[0], u[1], 0]), v: o.face === 'f' ? DOWN : this.rn([v[0], v[1], 0]), s, size, fill: paintId(o.fill ?? 'silk'), anchor: o.anchor ?? 'middle', weight: o.weight ?? 600, bias: this.stack() + 0.05 });
  }

  // Bodies ------------------------------------------------------------------
  prism(pts: readonly XY[], z: number, h: number, mat: Stuff, o: SolidStyle = {}) {
    let area = 0;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
    const q = area < 0 ? [...pts].reverse() : pts;
    const n = q.length, m = toneId(mat, 't'), ink = paintId('ink'), soft = toneId(mat, 'e');
    const w = o.w ?? 1.5, z1 = z + h;
    const lid = o.top ? paintId(o.top) : m;
    const at = (i: number, k: number): V3 => [q[i % n][0], q[i % n][1], k];
    for (const [i, j, k] of ears(q)) {
      this.tri(at(i, z1), at(j, z1), at(k, z1), UP, lid, o.top ? (o.top === 'mask.t' ? MASK : FLAT) : SHADED);
      if (h > 0) this.tri(at(i, z), at(k, z), at(j, z), DOWN, m, SHADED);
    }
    if (h <= 0) { this.stroke(q.map((a): V3 => [a[0], a[1], z]), 'ink', w, true, 1); return; }
    const out = q.map((a, i): V3 => { const b = q[(i + 1) % n]; return unit([b[1] - a[1], a[0] - b[0], 0]); });
    const round = o.edges === false;
    let run = 0;
    for (let i = 0; i < n; i++) {
      const a = q[i], b = q[(i + 1) % n], N = out[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const mark = (o.hatch ?? 5) > 0 && h > 1 && (round || l > 1.2) ? h : 0;
      // Rounded corners are lit as one curve.
      const [na, nb] = round ? [unit([N[0] + out[(i + n - 1) % n][0], N[1] + out[(i + n - 1) % n][1], 0]), unit([N[0] + out[(i + 1) % n][0], N[1] + out[(i + 1) % n][1], 0])] : [N, N];
      this.corner(at(i, z), na, run, 0, m, SHADED, mark, 0); this.corner(at(i + 1, z), nb, run + l, 0, m, SHADED, mark, 0); this.corner(at(i + 1, z1), nb, run + l, 1, m, SHADED, mark, 0);
      this.corner(at(i, z), na, run, 0, m, SHADED, mark, 0); this.corner(at(i + 1, z1), nb, run + l, 1, m, SHADED, mark, 0); this.corner(at(i, z1), na, run, 1, m, SHADED, mark, 0);
      run += l;
      this.rim(at(i, z1), at(i + 1, z1), UP, N, ink, soft, w, w * 0.62, OVER);
      this.rim(at(i, z), at(i + 1, z), DOWN, N, ink, soft, w, w * 0.62, OVER);
      this.rim(at(i + 1, z), at(i + 1, z1), N, out[(i + 1) % n], ink, soft, w, w * 0.62, round ? OUTLINE : OVER);
    }
  }
  box(x: number, y: number, z: number, w: number, d: number, h: number, mat: Stuff, o: SolidStyle = {}) { this.prism([[x, y], [x + w, y], [x + w, y + d], [x, y + d]], z, h, mat, o); }
  slab(x: number, y: number, z: number, w: number, d: number, h: number, r: number, mat: Stuff, o: SolidStyle = {}) {
    const pts: XY[] = [];
    const n = r > 1.6 ? 5 : 2;
    const arc = (cx: number, cy: number, from: number) => { for (let i = 0; i <= n; i++) { const a = from + (i / n) * (Math.PI / 2); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    arc(x + w - r, y + r, -Math.PI / 2); arc(x + w - r, y + d - r, 0); arc(x + r, y + d - r, Math.PI / 2); arc(x + r, y + r, Math.PI);
    this.prism(pts, z, h, mat, { ...o, edges: false });
  }
  /** Body turned on an axis, given as rings: distance along it and radius. */
  private lathe(o: V3, along: 'x' | 'y' | 'z', rings: readonly XY[], mat: Stuff, w: number, hatch: boolean, lid?: Paint) {
    const big = Math.max(...rings.map((r) => r[1]));
    const n = big < 0.8 ? 10 : big < 3.2 ? 16 : 24;
    const m = toneId(mat, 't'), ink = paintId('ink'), soft = toneId(mat, 'e');
    // Round the axis in half steps, and two more, because the skin looks past the seam.
    const C = new Float64Array(2 * n + 4), S = new Float64Array(2 * n + 4);
    for (let k = 0; k < C.length; k++) { const t = (k / 2 / n) * TAU; C[k] = Math.cos(t); S[k] = Math.sin(t); }
    const pt = (s: number, r: number, i: number): V3 => {
      const c = C[2 * i] * r, d = S[2 * i] * r;
      return along === 'z' ? [o[0] + c, o[1] + d, o[2] + s] : along === 'x' ? [o[0] + s, o[1] + c, o[2] + d] : [o[0] + d, o[1] + s, o[2] + c];
    };
    /** Normal of the skin between two rings. */
    const skin = (j: number, i: number): V3 => {
      const a = rings[j], b = rings[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const r = (b[0] - a[0]) / l, s = -(b[1] - a[1]) / l, c = C[2 * i] * r, d = S[2 * i] * r;
      return along === 'z' ? [c, d, s] : along === 'x' ? [s, c, d] : [d, s, c];
    };
    const ax: V3 = along === 'z' ? UP : along === 'x' ? [1, 0, 0] : [0, 1, 0];
    /** Where two rings meet softly, light runs across the seam. */
    const soft2 = (j: number, i: number, other: number): V3 => { const a = skin(j, i); if (other < 0 || other + 1 >= rings.length) return a; const b = skin(other, i); return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > 0.8 ? unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]) : a; };
    for (let j = 0; j + 1 < rings.length; j++) {
      const [s0, r0] = rings[j], [s1, r1] = rings[j + 1], far = Math.max(r0, r1);
      const mark = hatch && along === 'z' && s1 - s0 > 1 ? s1 - s0 : 0;
      for (let i = 0; i < n; i++) {
        const [a, b, c, d] = [pt(s0, r0, i), pt(s0, r0, i + 1), pt(s1, r1, i + 1), pt(s1, r1, i)];
        const [p, q, P, Q] = [soft2(j, i, j - 1), soft2(j, i + 1, j - 1), soft2(j, i, j + 1), soft2(j, i + 1, j + 1)], [u, v] = [(i / n) * TAU * far, ((i + 1) / n) * TAU * far];
        this.corner(a, p, u, 0, m, SHADED, mark, 0); this.corner(b, q, v, 0, m, SHADED, mark, 0); this.corner(c, r1 > 1e-6 ? Q : ax, v, 1, m, SHADED, mark, 0);
        if (r1 > 1e-6) { this.corner(a, p, u, 0, m, SHADED, mark, 0); this.corner(c, Q, v, 1, m, SHADED, mark, 0); this.corner(d, P, u, 1, m, SHADED, mark, 0); }
        const flat = skin(j, i + 0.5);
        this.rim(b, c, flat, skin(j, i + 1.5), ink, soft, w, 0, OUTLINE);
        if (rings[j + 2] && r1 > 1e-6) { const next = skin(j + 1, i + 0.5); this.rim(d, c, flat, next, ink, soft, w, w * 0.62, flat[0] * next[0] + flat[1] * next[1] + flat[2] * next[2] < 0.82 ? 0 : OUTLINE); }
      }
    }
    for (const end of [0, rings.length - 1]) {
      const [s, r] = rings[end];
      if (r < 1e-6) continue;
      const N: V3 = end ? ax : [-ax[0], -ax[1], -ax[2]], mid = pt(s, 0, 0), side = end ? end - 1 : 0, paint = end && lid ? paintId(lid) : m;
      for (let i = 0; i < n; i++) {
        const [a, b] = [pt(s, r, i), pt(s, r, i + 1)];
        this.tri(mid, a, b, N, paint, end && lid ? FLAT : SHADED);
        this.rim(a, b, N, skin(side, i + 0.5), ink, ink, w, w * 0.8, 0);
      }
    }
  }
  cyl(cx: number, cy: number, z: number, r: number, h: number, mat: Stuff, o: { top?: Paint; w?: number; hatch?: boolean; dome?: boolean } = {}) {
    const rings: XY[] = [[0, r], [Math.max(h, 0.01), r]];
    if (o.dome) for (let i = 1; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2); rings.push([h + Math.sin(a) * r * 0.98, i === 6 ? 0 : Math.cos(a) * r]); }
    this.lathe([cx, cy, z], 'z', rings, mat, o.w ?? 1.5, o.hatch !== false, o.top);
  }
  rod(x: number, y: number, z: number, len: number, r: number, along: 'x' | 'y', mat: Stuff, o: { w?: number } = {}) { this.lathe([x, y, z], along, [[0, r], [len, r]], mat, o.w ?? 1.4, false); }
  cone(x: number, y: number, z: number, r: number, h: number, mat: Stuff) { this.lathe([x, y, z], 'z', [[0, r], [h * 0.35, r * 0.6], [h, r * 0.22]], mat, 0.8, false); }
  wire(pts: readonly P3[], w: number, paint: Paint, o: { smooth?: boolean } = {}) {
    const mat = (paint.startsWith('#') ? paint : paint.split('.')[0]) as Stuff;
    this.tube(o.smooth === false ? pts : smooth(pts, 5), (w + 1.2) / 16, mat, w > 4 ? 1.2 : 0.8);
  }
  /** Round lead along a path. */
  tube(path: readonly V3[], r: number, mat: Stuff, w = 1.2) {
    const N = r > 0.5 ? 10 : 6, n = path.length;
    if (n < 2) return;
    const m = toneId(mat, 't'), ink = paintId('ink');
    let u: V3 = [1, 0, 0];
    const ring = path.map((p, i) => {
      const t = unit(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
      let v = cross(t, u);
      if (Math.hypot(v[0], v[1], v[2]) < 1e-3) v = cross(t, [0, 1, 0]);
      if (Math.hypot(v[0], v[1], v[2]) < 1e-3) v = cross(t, UP);
      v = unit(v); u = unit(cross(v, t));
      return Array.from({ length: N }, (_, j) => {
        const c = Math.cos((j / N) * TAU), s = Math.sin((j / N) * TAU);
        const d: V3 = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s];
        return { d, p: [p[0] + d[0] * r, p[1] + d[1] * r, p[2] + d[2] * r] as V3 };
      });
    });
    const between = (i: number, j: number): V3 => { const a = ring[i][(j + N) % N].d, b = ring[i][(j + 1) % N].d; return unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]); };
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j < N; j++) {
      const [a, b, c, d] = [ring[i][j], ring[i][(j + 1) % N], ring[i + 1][(j + 1) % N], ring[i + 1][j]];
      for (const q of [a, b, c, a, c, d]) this.corner(q.p, q.d, 0, 0, m, SHADED, 0, 0);
      this.rim(b.p, c.p, between(i, j), between(i, j + 1), ink, ink, w, 0, OUTLINE, r * 0.3);
    }
    for (const i of [0, n - 1]) {
      const t = unit(sub(path[i], path[i ? n - 2 : 1]));
      for (let j = 0; j < N; j++) { const [a, b] = [ring[i][j], ring[i][(j + 1) % N]]; this.tri(path[i], a.p, b.p, t, m, SHADED); this.rim(a.p, b.p, t, between(i, j), ink, ink, w, w * 0.8, 0, r * 0.3); }
    }
  }

  mesh(): Mesh {
    const { f, n } = this.face, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i += FACE) for (let k = 0; k < 3; k++) { const v = f[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    const box: Box3 = n ? { lo: lo as unknown as V3, hi: hi as unknown as V3 } : { lo: NONE, hi: NONE };
    return { face: f.buffer.slice(0, n * 4) as ArrayBuffer, edge: this.edge.f.buffer.slice(0, this.edge.n * 4) as ArrayBuffer, text: this.words, box, faces: n / FACE, edges: this.edge.n / EDGE };
  }
}
