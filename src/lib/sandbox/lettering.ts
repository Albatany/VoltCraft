import type { SandboxPart } from '../storage/workspace';
import { colOf, join, LIMIT, railHoles, stack, type Grid, type Hole, type Slab } from './board';
import { defaults, KIND } from './catalog';

/**
 * Words made of resistors that burn out letter by letter while the supply ramps up.
 *
 * Every stroke is one resistor, written `row column row column` on a cell of four rows.
 * Columns are plus and minus in turn, so a stroke always spans an odd number of columns.
 * The fifth row of holes, next to the rail, belongs to the jumpers.
 */
const STROKES: Record<string, string> = {
  A: '3001 0233 2023', B: '3001 3304 0003 3134 2023', C: '3001 0003 3134', D: '3001 0013 3124', E: '3001 0003 2023 3134', F: '3001 0003 2023', G: '3001 0003 3134 3314',
  H: '3001 3203 2023', I: '3001', J: '0332 3033', K: '3001 2003 1233', L: '3001 3134', M: '3001 1132 3314 0435', N: '3001 0033 3203', O: '3001 3304 0003 3134', P: '3001 0003 2124 0423',
  Q: '3001 3304 0003 3134 1223', R: '3001 0003 2124 0423 2033', S: '0003 1023 3033', T: '0003 0231', U: '3001 3304 3134', V: '0031 3203', W: '0031 2102 0324 3405', X: '0033 3003', Y: '0330 0021', Z: '0003 1320 3033',
  0: '3001 3304 0003 3134', 1: '3102 1001', 2: '1003 1320 3033', 3: '0003 1013 3134 3304', 4: '0120 2124 3203', 5: '0003 0120 1124 3033', 6: '3001 3134 2023 3314', 7: '0003 0431', 8: '3001 3304 0003 3134 2023', 9: '3304 0003 2124 0120',
};
export const GLYPHS = Object.keys(STROKES);
export const strokesOf = (c: string) => (STROKES[c] ?? '').split(' ').filter(Boolean).map((s) => [...s].map(Number) as [number, number, number, number]);
const widthOf = (c: string) => (c === ' ' ? 2 : Math.max(...strokesOf(c).flatMap((s) => [s[1], s[3]])) + 1);
/** Letters that can be written. Everything else is dropped. */
export const legible = (text: string) => text.toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/ +/g, ' ').trim();
const lineWidth = (s: string) => [...s].reduce((t, c) => t + widthOf(c) + 1, -1);

/** Words on as few lines as they need, at most two on every board. Null when they do not fit. */
function wrap(text: string): string[] | null {
  const words = text.split(' ');
  const room = LIMIT.maxCols - 1;
  if (words.some((w) => lineWidth(w) > room)) return null;
  // Narrow lines read best, so the width grows only until everything fits.
  for (let w = Math.max(...words.map(lineWidth)); w <= room; w++) {
    const out: string[] = [];
    for (const word of words) { const last = out.at(-1); if (last !== undefined && lineWidth(`${last} ${word}`) <= w) out[out.length - 1] = `${last} ${word}`; else out.push(word); }
    if (out.length <= (w < 45 ? 2 : LIMIT.boards * 2)) return out;
  }
  return null;
}
export interface Banner { parts: SandboxPart[]; size: Grid; boards: Slab[]; letters: number; resistors: number }
/** Heat that brings a resistor body to the 263 °C where its paint burns, from a room at 25 °C. */
const burn = (watts: number) => ((155 * 1.7 - 25) * watts) / (155 - 70);

/** Builds the whole board. Null when the text is empty, too long, or needs more parts than a board may hold. */
export function banner(raw: string): Banner | null {
  const text = legible(raw);
  const lines = text ? wrap(text) : null;
  if (!lines) return null;
  // Rails run in groups of six columns, so a round number of groups puts a rail hole above every letter.
  const size: Grid = { cols: Math.min(LIMIT.maxCols, Math.ceil(Math.max(30, ...lines.map((l) => lineWidth(l) + 1)) / 6) * 6), boards: Math.ceil(lines.length / 2) };
  const letters = [...text.replaceAll(' ', '')].length;
  const parts: SandboxPart[] = [];
  const put = (kind: string, at: Hole[], v: SandboxPart['v']) => { parts.push({ id: `${kind}${parts.length + 1}`, kind, at, v: { ...defaults(KIND[kind]), ...v } }); };
  let nth = 0;
  lines.forEach((line, l) => {
    const [board, top] = [Math.floor(l / 2) + 1, l % 2 === 0];
    const rows = top ? 'ihgf' : 'edcb';
    const rail = (sign: '+' | '-', n: number) => join(`${top ? 'R' : 'L'}${sign}`, n, board);
    // Each line hangs on a supply of its own, so no wire has to cross the letters.
    put('supply', [rail('+', 1), rail('-', 1)], { volts: 30, amps: 5, ramp: 2 });
    const free = { '+': new Set<number>(), '-': new Set<number>() };
    for (let i = 2; i <= railHoles(size.cols); i++) { free['+'].add(i); free['-'].add(i); }
    const cols = new Set<number>();
    let x = Math.max(1, Math.floor((size.cols - lineWidth(line)) / 2) + 1);
    for (const c of line) {
      if (c !== ' ') {
        // The first letter goes at about 6 V and the last one at 25 V, well before the supply reaches its 30 V.
        const volts = 6 * (25 / 6) ** (letters > 1 ? nth / (letters - 1) : 0);
        nth++;
        for (const [r1, c1, r2, c2] of strokesOf(c)) {
          const watts = Math.hypot(r2 - r1, c2 - c1) > 2.7 ? 0.25 : 0.125;
          put('res', [join(rows[r1], x + c1, board), join(rows[r2], x + c2, board)], { ohms: Number(((volts * volts) / burn(watts)).toPrecision(2)), watts });
          cols.add(x + c1); cols.add(x + c2);
        }
      }
      x += widthOf(c) + 1;
    }
    for (const n of [...cols].sort((a, b) => a - b)) {
      const sign = n % 2 ? '+' : '-';
      const near = [...free[sign]].reduce((a, b) => (Math.abs(colOf('R+', a) - n) <= Math.abs(colOf('R+', b) - n) ? a : b));
      free[sign].delete(near);
      put('wire', [join(top ? 'j' : 'a', n, board), rail(sign, near)], { color: sign === '+' ? 'red' : 'black' });
    }
  });
  return parts.length <= LIMIT.parts ? { parts, size, boards: stack(size), letters, resistors: parts.filter((p) => p.kind === 'res').length } : null;
}
