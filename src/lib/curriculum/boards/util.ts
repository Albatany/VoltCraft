import type { Pen } from '@/lib/render/pen';
import { chip, P } from '@/lib/render/parts';
import type { PartDraw, XY } from '@/lib/render/scene';

export const row = (x: number, y: number, n: number, pitch = P): XY[] => Array.from({ length: n }, (_, i) => [x + i * pitch, y] as const);
export const col = (x: number, y: number, n: number, pitch = P): XY[] => Array.from({ length: n }, (_, i) => [x, y + i * pitch] as const);
/** Silkscreen writer. */
export const ink = (g: Pen) => (x: number, y: number, s: string, size = 1.6, anchor: 'start' | 'middle' | 'end' = 'middle', turn: 0 | 1 | 2 | 3 = 0) => g.text(x, y, 0, s, size, { anchor, turn });
/** Component outline printed on the board. */
export const frame = (g: Pen, x: number, y: number, w: number, d: number) => g.line([g.p(x, y), g.p(x + w, y), g.p(x + w, y + d), g.p(x, y + d)], { stroke: 'silk', w: 1.1, o: 0.8 }, 0, true);

type Kind = Parameters<typeof chip>[4];
/** A tight group of chip parts that is placed as one step. */
export function chips(list: readonly (readonly [number, number, 'x' | 'y', Kind, string?])[], o: { l?: number; w?: number } = {}): PartDraw {
  const l = o.l ?? 2, w = o.w ?? 1.25;
  const x0 = Math.min(...list.map(([x, , a]) => x - (a === 'x' ? l : w) / 2)), x1 = Math.max(...list.map(([x, , a]) => x + (a === 'x' ? l : w) / 2));
  const y0 = Math.min(...list.map(([, y, a]) => y - (a === 'y' ? l : w) / 2)), y1 = Math.max(...list.map(([, y, a]) => y + (a === 'y' ? l : w) / 2));
  return {
    at: [x0, y0, x1 - x0, y1 - y0, 0.9], lift: 'smd',
    draw: (g) => [...list].sort((a, b) => g.depth(a[0], a[1]) - g.depth(b[0], b[1])).forEach(([x, y, a, k, t]) => chip(g, x, y, a, k, { l, w, text: t })),
  };
}
/** One indicator LED in chip size. */
export const lamp = (x: number, y: number, along: 'x' | 'y' = 'x'): PartDraw => ({
  at: along === 'x' ? [x - 1.2, y - 0.75, 2.4, 1.5, 0.8] : [x - 0.75, y - 1.2, 1.5, 2.4, 0.8], lift: 'smd', lens: [x, y, 0.8, 1.6],
  draw: (g) => chip(g, x, y, along, 'led', { l: 2.4, w: 1.5 }),
});
