import type { Workspace } from '../storage/workspace';

/** What puts the visitor's own build back on the table. Null when no puzzle stands on it. */
export function comeBack(w: Pick<Workspace, 'aside' | 'benches'>): Pick<Workspace, 'sandbox' | 'benches' | 'aside'> | null {
  const a = w.aside;
  if (!a) return null;
  const benches = { ...w.benches };
  if (a.bench) benches.sandbox = a.bench; else delete benches.sandbox;
  return { sandbox: a.sandbox, benches, aside: undefined };
}
