import { L, type L10n } from '../i18n/types';
import { KIND } from '../sandbox/catalog';
import { ORDER, ROWS, written, type Fact, type RowId } from './rows';
import { SETS, SPEC } from './specs';

/** More would not fit on a phone, and nobody chooses between ten. */
export const MOST = 3;
const KEYS = ['a', 'b', 'c'] as const;
const FIRST = ['uno', 'esp30'];

/** Something worth holding against a part: what people ask about it, or its neighbour on the shelf. */
export function rival(id: string): string {
  const asked = SETS.find((s) => s.ids.includes(id))?.ids.find((x) => x !== id);
  return asked ?? Object.values(KIND).find((k) => k.id !== id && k.id !== 'wire' && k.cat === KIND[id].cat)?.id ?? FIRST.find((x) => x !== id)!;
}
/** The parts an address asks for. Unknown names and repeats are dropped, and there are always two. */
export function chosen(search: string): string[] {
  const q = new URLSearchParams(search), ids = [...new Set(KEYS.flatMap((k) => { const v = q.get(k); return v && v !== 'wire' && Object.hasOwn(SPEC, v) ? [v] : []; }))];
  return ids.length > 1 ? ids : ids.length ? [ids[0], rival(ids[0])] : FIRST;
}
export const addressOf = (ids: readonly string[]) => `/compare?${ids.map((id, i) => `${KEYS[i]}=${id}`).join('&')}`;

/** What the catalogue already knows, next to what the datasheets say. */
function factsOf(id: string): Partial<Record<RowId, Fact>> {
  const k = KIND[id];
  return { ...SPEC[id].facts, legs: k.legs.length, place: k.fit === 'table' || k.aside ? L('Di samping breadboard, lewat kabel', 'Next to the breadboard, on wires') : L('Menancap di breadboard', 'Plugged into the breadboard') };
}
export interface Line {
  id: RowId;
  cells: readonly (L10n | null)[];
  /** Every part says the same. */
  same: boolean;
  /** Share of the largest number, where the row is worth drawing. */
  bars: readonly number[] | null;
}
export interface Table {
  /** What at least two of the parts can be measured by. */
  lines: Line[];
  /** What only one of them has. */
  only: { id: string; facts: { id: RowId; text: L10n }[] }[];
}
export function tableOf(ids: readonly string[]): Table {
  const facts = ids.map(factsOf), lines: Line[] = [], only: Table['only'] = ids.map((id) => ({ id, facts: [] }));
  for (const id of ORDER) {
    const all = facts.map((f) => f[id]), n = all.filter((f) => f !== undefined).length;
    if (!n) continue;
    const cells = all.map((f) => (f === undefined ? null : written(id, f)));
    if (n === 1) { const i = cells.findIndex(Boolean); only[i].facts.push({ id, text: cells[i]! }); continue; }
    const nums = all.filter((f) => typeof f === 'number'), top = Math.max(...nums);
    lines.push({ id, cells, same: n === ids.length && cells.every((c) => c!.id === cells[0]!.id && c!.en === cells[0]!.en), bars: 'bar' in ROWS[id] && nums.length === n && top > 0 ? all.map((f) => (typeof f === 'number' ? f / top : 0)) : null });
  }
  return { lines, only: only.filter((o) => o.facts.length) };
}
