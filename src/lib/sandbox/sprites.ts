import { KINDS } from './catalog';
import { EXTRA } from './extra';

/** Pictures of every part, rendered from the 3D shapes by the site itself. The newer parts have a sheet of their own, so the first one stays small. */
export const SHEETS: readonly (readonly string[])[] = [['slab', ...KINDS.filter((k) => !EXTRA[k.id]).map((k) => k.id)], KINDS.filter((k) => EXTRA[k.id]).map((k) => k.id)];
export const ACROSS = 8;
export const down = (sheet: number) => Math.ceil(SHEETS[sheet].length / ACROSS);
/** One cell in pixels, twice the size it is shown at. */
export const CELL = { w: 176, h: 136 } as const;
const PLACE = new Map(SHEETS.flatMap((s, n) => s.map((id, i) => [id, [n, i]] as const)));
export const sheetOf = (id: string) => PLACE.get(id)?.[0] ?? 0;
/** Where a part is on its sheet, as a CSS background position. */
export function spritePos(id: string): string {
  const [n, i] = PLACE.get(id) ?? [0, 0];
  return `${((i % ACROSS) / (ACROSS - 1)) * 100}% ${(Math.floor(i / ACROSS) / (down(n) - 1)) * 100}%`;
}
