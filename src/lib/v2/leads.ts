import { gpio, pinName } from '../chips';
import { ends, KIND } from '../sandbox/catalog';
import { label, type Hole } from '../sandbox/board';
import { Trace } from '../sandbox/trace';
import type { SandboxPart } from '../storage/workspace';
import type { Use } from './pins';

/** A pin of the controller on the table, and one of the parts that hang on it. */
export interface Lead { gpio: number; name: string; at: Hole; to: SandboxPart | null; leg: string }

/** Follows the wires from a pin to what it is for. A resistor on the way does not count as the end. `kinds` picks among parts that share a pin. */
export function leads(parts: readonly SandboxPart[], pins: readonly number[], kinds: readonly string[] = []): Lead[] {
  const t = new Trace(parts), m = t.mcu;
  if (!m) return [];
  const legs = KIND[m.kind].legs, at = ends(m);
  return pins.flatMap((g): Lead[] => {
    const own = legs.flatMap((l, i) => (gpio(m.kind, l) === g ? [i] : [])), name = pinName(m.kind, g);
    if (!own.length) return [];
    const found = new Map<string, Lead>();
    // Two prints of one pin, such as A4 and SDA, are the same metal. The one with the wire in it is the one to point at.
    const used = own.find((i) => t.on(at[i]).some((q) => q.p !== m)) ?? own[0];
    for (const q of t.on(at[used])) {
      if (q.p === m) continue;
      const far = q.p.kind === 'res' ? t.on(ends(q.p)[1 - q.i]).filter((x) => x.p !== q.p && x.p !== m) : [q];
      for (const e of far.length ? far : [q]) if (!found.has(e.p.id)) found.set(e.p.id, { gpio: g, name, at: at[used], to: e.p, leg: label(KIND[e.p.kind].legs[e.i]) });
    }
    const all = [...found.values()], meant = all.filter((l) => kinds.includes(l.to!.kind));
    return found.size ? (meant.length ? meant : all) : [{ gpio: g, name, at: at[used], to: null, leg: '' }];
  });
}
/** The other way round: pins that lead to a part, or that a tapped point of the table belongs to. */
export function pinsOf(parts: readonly SandboxPart[], pick: { part?: string | null; hole?: Hole | null }): number[] {
  const t = new Trace(parts), m = t.mcu;
  if (!m) return [];
  const legs = KIND[m.kind].legs, all = [...new Set(legs.flatMap((l) => gpio(m.kind, l) ?? []))];
  if (pick.part && pick.part !== m.id) return all.filter((g) => leads(parts, [g]).some((l) => l.to?.id === pick.part));
  if (!pick.hole) return [];
  const here = new Set(t.on(pick.hole).filter((q) => q.p === m).map((q) => gpio(m.kind, legs[q.i])));
  return all.filter((g) => here.has(g));
}
/** What a part wants from its pin. */
export function jobOf(p: SandboxPart, leg: string): Use {
  if (['led', 'rgb', 'traffic', 'laser', 'vibro', 'fan', 'pump'].includes(p.kind)) return 'out';
  if (['ldr', 'pot', 'lm35', 'soil', 'fsr', 'flex', 'ntc', 'trimmer', 'slide', 'sharp', 'volt25', 'acs712', 'photo', 'uv'].includes(p.kind) || /^(AO|AOUT|VRX|VRY)$/.test(leg)) return 'read';
  if (['btn', 'sw', 'limit', 'reed', 'tilt', 'estop', 'dipsw'].includes(p.kind)) return 'pull';
  return ['sense', 'climate', 'input', 'meter'].includes(KIND[p.kind].cat) ? 'in' : 'out';
}
