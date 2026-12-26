import { store } from '../store';
import { ws } from '../workbench/state';

/** What one picture may cost. */
export interface Tier {
  /** Canvas pixels per CSS pixel while somebody turns the table, and once it rests. */
  move: number;
  rest: number;
  shadows: boolean;
  /** 0 draws everything, 1 leaves out the hatching, 2 also the finest lines. */
  plain: 0 | 1 | 2;
  /** Milliseconds between two pictures when nothing but a light or a wheel is moving. */
  pace: number;
}
/** From the least a table can still be read with to everything there is. */
export const TIERS: readonly Tier[] = [
  { move: 0.75, rest: 1, shadows: false, plain: 2, pace: 40 },
  { move: 1, rest: 1.5, shadows: false, plain: 1, pace: 32 },
  { move: 1.25, rest: 2, shadows: true, plain: 0, pace: 0 },
  { move: 2, rest: 2, shadows: true, plain: 0, pace: 0 },
];
const TOP = TIERS.length - 1;
/** Milliseconds per picture: above the first a turn starts to stutter, below the second there is room for more. */
const SLOW = 26, QUICK = 13;

/** The one in the middle, so a single hiccup among smooth pictures does not count. */
const middle = (l: readonly number[]) => [...l].sort((a, b) => a - b)[(l.length - 1) >> 1];
/** Finds the best drawing a device keeps up with. It only counts pictures while the whole table moves, because that is when people notice. */
export class Gauge {
  private seen: number[] = [];
  private spent = 0;
  private smooth = 0;
  private trial: { from: number; was: number; steps: number } | null = null;
  /** Drawing less did not make it faster, so something else holds the clock, such as a battery saver. */
  private held = false;
  private climbed = false;
  constructor(public level: number, private readonly top = TOP) {}
  /** One picture took this long. True when the drawing changes because of it. */
  note(ms: number): boolean {
    this.seen.push(ms);
    this.spent += ms;
    const t = this.trial, n = this.seen.length;
    // A third of a second is enough on a good day. On a very slow device a few pictures already say it all.
    if (n < (t ? 30 : 18) && (n < 4 || this.spent < 700)) return false;
    const mid = middle(this.seen);
    this.seen = [];
    this.spent = 0;
    if (t) {
      if (mid > t.was * 0.9) {
        if (t.steps < 2 && this.level > 0) { t.steps++; return this.to(this.level - 1); }
        this.trial = null;
        this.held = true;
        return this.to(t.from);
      }
      this.trial = null;
    }
    if (mid > SLOW && this.level > 0 && !this.held) { this.trial = { from: this.level, was: mid, steps: 1 }; return this.to(mid > 90 ? 0 : mid > 50 ? Math.max(0, this.level - 2) : this.level - 1); }
    // One look upwards after a long smooth stretch, for a device that was only busy while the page loaded.
    this.smooth = mid < QUICK ? this.smooth + 1 : 0;
    if (this.smooth > 12 && this.level < this.top && !this.climbed) { this.climbed = true; return this.to(this.level + 1); }
    return false;
  }
  private to(level: number) { this.level = level; this.smooth = 0; return true; }
}

let gauge: Gauge | null = null, wish = '';
/** The drawing in use, for the parts of the page around it. */
export const drawing = store<{ level: number }>({ level: TOP });
function current(): Gauge {
  const { quality } = ws.get();
  if (!gauge || wish !== quality) { wish = quality; gauge = new Gauge(quality === 'light' ? 1 : TOP, quality === 'light' ? 1 : TOP); drawing.set({ level: gauge.level }); }
  return gauge;
}
// A choice in the menu counts at once, also on a page without a table.
ws.sub(() => void current());
export const tierNow = (): Tier => TIERS[current().level];
/** A turn of the table took this long from one picture to the next. */
export function noteFrame(ms: number) {
  const g = current();
  if (wish !== 'high' && g.note(ms)) drawing.set({ level: g.level });
}
