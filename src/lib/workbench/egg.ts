import { JOKES, MILESTONES, type Cause } from '../i18n/jokes';
import type { L10n } from '../i18n/types';
import { note, ws } from './state';

/** Long enough to read one note before the next, however fast things blow up. */
const GAP = 3500;
const bags = new Map<Cause, number[]>();
let last = -GAP;
let n = 0;

/** Draws without putting back, so nobody reads the same joke twice in a row. */
function draw(cause: Cause): L10n {
  const all = JOKES[cause];
  let bag = bags.get(cause);
  if (!bag?.length) bags.set(cause, (bag = all.map((_, i) => i)));
  return all[bag.splice(Math.floor(Math.random() * bag.length), 1)[0]];
}
/** Shows a note. False when jokes are off, so the caller can say it plainly instead. */
export function tease(cause: Cause, tip: L10n | null = null, burnt = 0): boolean {
  const w = ws.get();
  const count = w.booms + burnt;
  if (burnt) ws.set({ booms: count });
  if (!w.jokes) return false;
  const mark = burnt ? Object.keys(MILESTONES).map(Number).find((m) => w.booms < m && count >= m) : undefined;
  const now = performance.now();
  if (now - last < GAP && !mark) return true;
  last = now;
  note.set({ egg: { n: ++n, line: mark ? MILESTONES[mark] : draw(cause), tip: w.aside ? null : tip, count: burnt ? count : 0, scorched: !['huge', 'many', 'code', 'crash', 'night', 'owl', 'lost'].includes(cause) } });
  return true;
}
