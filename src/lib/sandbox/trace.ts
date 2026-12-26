import type { SandboxPart } from '../storage/workspace';
import { label, net, type Hole } from './board';
import { chipOf, gpio, pinCode, type ChipId } from '../chips';
import { ends, isMcu, KIND, legAt } from './catalog';

/** A leg of a part: its place in the leg list and the point a wire can take hold of. */
export interface Leg { p: SandboxPart; i: number; at: Hole }
class Union {
  private up = new Map<string, string>();
  find(a: string): string { let r = a; for (let u = this.up.get(r); u !== undefined; u = this.up.get(r)) r = u; if (r !== a) this.up.set(a, r); return r; }
  join(a: string, b: string) { const [x, y] = [this.find(a), this.find(b)]; if (x !== y) this.up.set(x, y); }
}
/** What is joined to what, read from the bench as it is drawn. The running circuit has the voltages, this has the meaning. */
export class Trace {
  readonly mcu: SandboxPart | null;
  readonly chip: ChipId;
  private wires = new Union();
  private legs = new Map<string, Leg[]>();
  constructor(readonly parts: readonly SandboxPart[]) {
    this.mcu = parts.find((p) => isMcu(p.kind)) ?? null;
    this.chip = chipOf(this.mcu?.kind);
    for (const p of parts) {
      const at = ends(p);
      if (p.kind === 'wire') this.wires.join(net(at[0]), net(at[1]));
    }
    for (const p of parts) if (p.kind !== 'wire') ends(p).forEach((h, i) => { const r = this.wires.find(net(h)); const l = this.legs.get(r); if (l) l.push({ p, i, at: h }); else this.legs.set(r, [{ p, i, at: h }]); });
  }
  /** Every leg that wires tie to this point. */
  on(h: Hole): readonly Leg[] { return this.legs.get(this.wires.find(net(h))) ?? []; }
  same(a: Hole, b: Hole) { return this.wires.find(net(a)) === this.wires.find(net(b)); }
  leg(p: SandboxPart, name: string): Hole { return ends(p)[legAt(p.kind, name)]; }
  /** Pins of the controller on this point, by the first name on the board. With `res`, one resistor may sit in between. */
  pins(h: Hole, res = false): string[] {
    const m = this.mcu;
    if (!m) return [];
    const here = [...new Set(this.on(h).flatMap((l) => (l.p === m ? [KIND[m.kind].legs[l.i].split('~')[0]] : [])))];
    if (here.length || !res) return here;
    return this.on(h).flatMap((l) => (l.p.kind === 'res' ? this.pins(ends(l.p)[1 - l.i]) : []));
  }
  /** The pin that can talk to a leg: no power, ground or reset. */
  pin(p: SandboxPart, name: string, res = false): string | null { return this.pins(this.leg(p, name), res).find((l) => /^(D|A|IO)\d/.test(l)) ?? null; }
  /** The same as a number of the chip, and as a sketch writes it. */
  gpio(p: SandboxPart, name: string, res = false): number | null { const l = this.pin(p, name, res); return l === null ? null : gpio(this.mcu!.kind, l); }
  code(p: SandboxPart, name: string, res = false): string | null { const g = this.gpio(p, name, res); return g === null ? null : pinCode(this.chip, g); }
}
/** Legs that are one piece of metal inside the part, such as the two feet on one side of a push button. */
export const twins = (kind: string, i: number): number[] => { const { legs } = KIND[kind], [name] = legs[i].split('~'); return legs.flatMap((l, k) => (l.split('~')[0] === name ? [k] : [])); };
/** Signal pins of the controller that lead somewhere, with the part and the leg at the other end. */
export function pinsInUse(parts: readonly SandboxPart[]): { pin: string; to: SandboxPart; leg: string }[] {
  const t = new Trace(parts), m = t.mcu;
  if (!m) return [];
  return KIND[m.kind].legs.flatMap((l) => {
    if (!/^(D|A|IO)\d/.test(l) || l.includes('~') && /^[\dA-Z]+~\d$/.test(l)) return [];
    // A resistor in between is only on the way to what the pin is for.
    const seen = t.on(t.leg(m, l)).filter((q) => q.p !== m), end = seen.flatMap((q) => (q.p.kind === 'res' ? t.on(ends(q.p)[1 - q.i]).filter((x) => x.p !== q.p && x.p !== m) : [q]))[0] ?? seen[0];
    return end ? [{ pin: label(l), to: end.p, leg: label(KIND[end.p.kind].legs[end.i]) }] : [];
  });
}

