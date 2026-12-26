export interface Plot {
  names: string[];
  /** One entry per printed line, aligned with `names`. */
  rows: (number | null)[][];
}
export const NO_PLOT: Plot = { names: [], rows: [] };
export const PLOT_ROWS = 300;
const TEXT = 24_000;

/** Reads `name:1.2,other:3`, `1.2,3` or `1.2 3`. Null when the line holds no numbers. */
export function values(line: string): [string, number][] | null {
  const out: [string, number][] = [];
  for (const [i, bit] of line.trim().split(/[,\t ]+/).entries()) {
    const m = /^(?:([^:]*):)?(-?\d+(?:\.\d+)?)$/.exec(bit);
    if (!m) return null;
    out.push([m[1]?.trim() || String(i + 1), Number(m[2])]);
  }
  return out.length ? out.slice(0, 8) : null;
}
export function plot(p: Plot, lines: readonly string[]): Plot {
  let names = p.names;
  const rows = [...p.rows];
  for (const line of lines) {
    const v = values(line);
    if (!v) continue;
    const extra = v.map(([n]) => n).filter((n) => !names.includes(n));
    if (extra.length) names = [...names, ...extra].slice(0, 8);
    rows.push(names.map((n) => v.find(([k]) => k === n)?.[1] ?? null));
  }
  return { names, rows: rows.slice(-PLOT_ROWS) };
}
/** Keeps the tail of a long log, cut at a line break. */
/** Whether the monitor keeps to its last line after a scroll. Any move up lets go, and coming back to the end takes hold again. */
export const follows = (was: boolean, from: number, to: number, gap: number) => !(to < from && gap > 1) && (was || gap < 24);
export function append(text: string, more: string): string {
  const s = text + more;
  if (s.length <= TEXT) return s;
  const cut = s.slice(-TEXT);
  return cut.slice(cut.indexOf('\n') + 1);
}
/** What a monitor at the wrong speed shows: bits sampled at the wrong moments. */
export const garble = (s: string) => s.replace(/[^\n]/g, (c, i: number) => 'x?~¿þÿà■x?ø¥'[(c.charCodeAt(0) * 7 + i * 5) % 12]);
