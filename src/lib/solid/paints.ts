import { paintHex, shade, type PcbColor, type Theme } from '../render/palette';
import type { Stuff } from '../render/pen';

/** Colours by number, so the graphics card can swap a whole theme at once. */
const MATS = ['black', 'steel', 'gold', 'tin', 'white', 'blue', 'green', 'yellow', 'red', 'orange', 'brown', 'beige', 'glass', 'copper', 'fr4', 'mask', 'pcb2', 'rubber'] as const;
const FACES = ['t', 'l', 'r', 'e', 'h'] as const;
const list: string[] = MATS.flatMap((m) => FACES.map((f) => `${m}.${f}`));
const known = new Map(list.map((p, i) => [p, i]));
/** First number of the metals, for the realistic look. */
export const METAL = ['steel', 'gold', 'tin', 'copper'].map((m) => MATS.indexOf(m as 'steel') * 5);
export const MOST_PAINTS = 1024;
let changed = 0;
/** Goes up whenever a colour nobody had used before turns up. */
export const paintsNow = () => changed;

export function paintId(p: string): number {
  let i = known.get(p);
  if (i === undefined) {
    if (list.length >= MOST_PAINTS) return 0;
    i = list.length;
    list.push(p);
    known.set(p, i);
    changed++;
  }
  return i;
}
/** Number of one shade of a material. The five shades always follow each other, starting with the lightest. */
export function toneId(m: Stuff, f: (typeof FACES)[number]): number {
  if (!m.startsWith('#')) return paintId(`${m}.${f}`);
  const first = paintId(`${m}|t`);
  if (!known.has(`${m}|l`)) for (const x of FACES) paintId(`${m}|${x}`);
  return first + FACES.indexOf(f);
}
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** The whole palette as one row of pixels. */
export function paletteRow(theme: Theme, pcb: PcbColor): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(MOST_PAINTS * 4);
  list.forEach((p, i) => { const [hex, f] = p.split('|'); out.set([...rgb(f ? shade(hex, f as 't') : paintHex(p, theme, pcb)), 255], i * 4); });
  return out;
}
