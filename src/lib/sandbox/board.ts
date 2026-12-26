/**
 * Breadboards lying on their side: rails R at the back, rows j to f, the channel,
 * rows e to a, rails L at the front. Holes are named `e12` or `L+5`, and the second
 * and third board put their number first: `2e12`. Things that lie on the table have
 * terminals instead, named `uno1.D13`. Everything is measured in millimetres.
 */
export type Hole = string;
export type Turn = 0 | 1 | 2 | 3;
export interface Slab { n: number; cols: number; x: number; y: number; /** Quarter turns clockwise. */ turn: Turn }
/** A plain stack of boards, for circuits that are laid out by the site itself. */
export interface Grid { cols: number; boards: number }
export const GRID: Grid = { cols: 30, boards: 1 };
/** What a board is called when it is selected like a part. */
export const boardId = (n: number) => `bb${n}`;
/** Sizes and part counts that still run smoothly on a slow phone. `tests/load.test.ts` holds the timings to them. */
export const LIMIT = { minCols: 10, maxCols: 63, boards: 3, parts: 240, /** Of easy mode: pins and board space run out somewhere past this. */ rules: 8, /** Half the width and depth of the table. */ x: 270, y: 190 } as const;
export const PITCH = 2.54;
/** Depth and height of one board, and the column line of its first hole. */
export const DEEP = 54.5, HIGH = 8.5, EDGE = 4.2;
export const wide = (cols: number) => (cols - 1) * PITCH + EDGE * 2;

/** Rows from back to front. */
export const ROW: Readonly<Record<string, number>> = { 'R+': 3.5, 'R-': 6.04, j: 13.2, i: 15.74, h: 18.28, g: 20.82, f: 23.36, e: 31, d: 33.54, c: 36.08, b: 38.62, a: 41.16, 'L+': 48.4, 'L-': 50.94 };
const ORDER = Object.keys(ROW);
export const LETTERS = ['j', 'i', 'h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'] as const;
export const RAILS = ['R+', 'R-', 'L+', 'L-'] as const;

const snap = (v: number, lo: number, hi: number, d: number) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : v > 0 ? hi : d);
/** Any typed width, brought back to one that exists. */
export const toCols = (cols: number) => snap(cols, LIMIT.minCols, LIMIT.maxCols, GRID.cols);
/** Any typed size, brought back to one that exists. Rows come in tens, one ten per board. */
export const toGrid = (cols: number, rows: number): Grid => ({ cols: toCols(cols), boards: snap(rows / 10, 1, LIMIT.boards, 1) });
/** Boards one below the other, with the middle of the stack at `x`, `y`. */
export const stack = (g: Grid, x = 0, y = 0): Slab[] => Array.from({ length: g.boards }, (_, i) => ({ n: i + 1, cols: g.cols, x: x - wide(g.cols) / 2, y: y + (i - g.boards / 2) * DEEP, turn: 0 as Turn }));

/** Row, number along it, and board. */
export function split(h: Hole): [row: string, n: number, board: number] {
  const b = h[0] >= '2' && h[0] <= '9' ? Number(h[0]) : 1;
  const s = b > 1 ? h.slice(1) : h;
  const k = s[1] === '+' || s[1] === '-' ? 2 : 1;
  return [s.slice(0, k), Number(s.slice(k) || NaN), b];
}
export const join = (row: string, n: number, board = 1): Hole => `${board > 1 ? board : ''}${row}${n}`;
/** A terminal on a part, instead of a hole in a board. */
export const isTerm = (h: Hole) => h.includes('.');
export const term = (id: string, leg: string): Hole => `${id}.${leg}`;
/** Part and leg behind a terminal. */
export const unterm = (h: Hole): [id: string, leg: string] => { const i = h.indexOf('.'); return [h.slice(0, i), h.slice(i + 1)]; };
/** What is printed next to a leg. `GND~2` is a second GND, and `A4~SDA` is A4 under another name. */
export const label = (leg: string) => { const [a, b] = leg.split('~'); return b && !/^\d$/.test(b) ? b : a; };
/** The name people use for a hole or a terminal. */
export const spoken = (h: Hole) => (isTerm(h) ? label(unterm(h)[1]) : h);

export const railHoles = (cols: number) => Math.floor(cols / 6) * 5;
export const slabOf = (b: number, s: readonly Slab[]) => s.find((x) => x.n === b);
export function valid(h: Hole, s: readonly Slab[]): boolean {
  const [r, n, b] = split(h), slab = slabOf(b, s);
  return slab !== undefined && r in ROW && Number.isInteger(n) && n >= 1 && n <= (r.length === 2 ? railHoles(slab.cols) : slab.cols) && join(r, n, b) === h;
}
/** Column line of a hole, in steps of one hole. The rails skip every sixth. */
export const colOf = (r: string, n: number) => (r.length === 2 ? 1.5 + (n - 1) + Math.floor((n - 1) / 5) : n);
/** A hole on its own board, from its back left corner. */
export function local(h: Hole): [number, number] {
  const [r, n] = split(h);
  return [EDGE + (colOf(r, n) - 1) * PITCH, ROW[r]];
}
/** Turns a point by quarter turns, clockwise as seen from above. */
export const spin = (x: number, y: number, t: Turn): [number, number] => (t === 0 ? [x, y] : t === 1 ? [-y, x] : t === 2 ? [-x, -y] : [y, -x]);
/** A point of a board on the table. A board turns around its own middle. */
export function onSlab(s: Slab, x: number, y: number): [number, number] {
  const [w, d] = [wide(s.cols) / 2, DEEP / 2], [a, b] = spin(x - w, y - d, s.turn);
  return [s.x + w + a, s.y + d + b];
}
/** The other way round: a point of the table on a board. */
export function toSlab(s: Slab, x: number, y: number): [number, number] {
  const [w, d] = [wide(s.cols) / 2, DEEP / 2], [a, b] = spin(x - s.x - w, y - s.y - d, ((4 - s.turn) % 4) as Turn);
  return [a + w, b + d];
}
/** Mouth of a hole on the table. */
export function spot(h: Hole, slabs: readonly Slab[]): [number, number, number] | null {
  const s = slabOf(split(h)[2], slabs);
  return s ? [...onSlab(s, ...local(h)), HIGH] : null;
}
const made = new Map<string, readonly Hole[]>();
/** Every hole of a set of boards. */
export function holes(slabs: readonly Slab[]): readonly Hole[] {
  const key = slabs.map((s) => `${s.n}x${s.cols}`).join();
  let all = made.get(key);
  if (!all) {
    const run = (r: string, n: number, b: number) => Array.from({ length: n }, (_, i) => join(r, i + 1, b));
    all = slabs.flatMap((s) => [...RAILS.flatMap((r) => run(r, railHoles(s.cols), s.n)), ...LETTERS.flatMap((r) => run(r, s.cols, s.n))]);
    made.set(key, all);
  }
  return all;
}
/** Holes joined by the same metal clip share a net, and so do pins of one name on one part. */
export function net(h: Hole): string {
  if (isTerm(h)) return h.split('~')[0];
  const [r, n, b] = split(h);
  const p = b > 1 ? b : '';
  return r.length === 2 ? `${p}${r}` : `${p}${r <= 'e' ? 'e' : 'f'}${n}`;
}
export const mates = (h: Hole, slabs: readonly Slab[]): Hole[] => { const n = net(h); return holes(slabs).filter((x) => net(x) === n); };
/** Hole on one row closest to a column line. */
function along(r: string, s: Slab, u: number): Hole {
  if (r.length === 1) return join(r, Math.max(1, Math.min(s.cols, Math.round(u))), s.n);
  const t = u - 1.5, five = Math.max(0, Math.floor((t + 0.5) / 6));
  return join(r, Math.min(railHoles(s.cols), five * 5 + Math.max(0, Math.min(4, Math.round(t - five * 6))) + 1), s.n);
}
/** Closest hole to a point on the table, or null when none is within `reach` millimetres. */
export function nearest(x: number, y: number, slabs: readonly Slab[], reach = 2.4): Hole | null {
  let best: Hole | null = null, d = reach * reach;
  for (const s of slabs) {
    const [a, b] = toSlab(s, x, y);
    if (a < -reach || a > wide(s.cols) + reach || b < -reach || b > DEEP + reach) continue;
    for (const r of ORDER) {
      const dy = ROW[r] - b;
      if (dy * dy >= d) continue;
      const at = along(r, s, (a - EDGE) / PITCH + 1), dx = local(at)[0] - a;
      if (dx * dx + dy * dy < d) { d = dx * dx + dy * dy; best = at; }
    }
  }
  return best;
}
/** Hole `dx` columns and `dy` rows away, for keyboard travel. */
export function step(h: Hole, dx: number, dy: number, slabs: readonly Slab[]): Hole {
  const [r, n, b] = split(h);
  if (dx) { const to = join(r, n + dx, b); return valid(to, slabs) ? to : h; }
  let k = ORDER.indexOf(r) + dy, at = slabs.findIndex((s) => s.n === b);
  if (k < 0) { k += ORDER.length; at--; }
  if (k >= ORDER.length) { k -= ORDER.length; at++; }
  const s = slabs[at];
  if (!s) return h;
  const to = ORDER[k];
  return to.length === r.length && n <= (r.length === 2 ? railHoles(s.cols) : s.cols) ? join(to, n, s.n) : along(to, s, colOf(r, n));
}
