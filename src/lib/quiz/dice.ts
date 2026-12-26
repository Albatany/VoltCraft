const span = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Random numbers that come out the same on every device for the same words. Whole numbers only, so no browser rounds them its own way. */
export class Dice {
  private s: number;
  constructor(seed: string) { let h = 2166136261; for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619); this.s = h >>> 0; for (let i = 0; i < 3; i++) this.roll(); }
  private roll(): number { this.s = (this.s + 0x6d2b79f5) >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return (t ^ (t >>> 14)) >>> 0; }
  /** A whole number from 0 up to, but not including, `n`. */
  below(n: number) { return this.roll() % n; }
  pick<T>(list: readonly T[]): T { return list[this.below(list.length)]; }
  mix<T>(list: readonly T[]): T[] { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = this.below(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }
  some<T>(list: readonly T[], n: number): T[] { return this.mix(list).slice(0, n); }
}
/** Card number `n` of an endless row of shuffled decks. Every card of a deck comes up once before any of them returns. */
export function dealt(name: string, size: number, n: number): number {
  const round = (r: number) => new Dice(`${name} ${r}`).mix(span(size)), r = Math.floor(n / size), now = round(r);
  // The last card of one deck must not be the first of the next.
  if (r > 0 && size > 2 && round(r - 1)[size - 1] === now[0]) now.push(now.shift()!);
  return now[n % size];
}

const HOUR = 3_600_000;
/** The date in Jambi, where a new quiz starts at midnight whatever the visitor's own clock says. */
export const dayOf = (now: number) => new Date(now + 7 * HOUR).toISOString().slice(0, 10);
/** Days since 1970, to count streaks and cards with. */
export const dayNo = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / (24 * HOUR));
/** Milliseconds until the next quiz. */
export const untilNext = (now: number) => (dayNo(dayOf(now)) + 1) * 24 * HOUR - 7 * HOUR - now;
