import { store } from '../store';
import { shelf, ws } from '../workbench/state';

/** What one picture may cost. */
export interface Tier {
  /** Canvas pixels per CSS pixel, as far as the screen has them. */
  rest: number;
  /** Share of them that is drawn while something on the table runs, and while the table turns. */
  run: number;
  turn: number;
  /** When the graphics chip smooths every edge: 0 never, 1 at rest, 2 also while something runs on a screen where it shows, 3 always. */
  smooth: 0 | 1 | 2 | 3;
  shadows: boolean;
  /** 0 draws everything, 1 leaves out the hatching, 2 also the finest lines. */
  plain: 0 | 1 | 2;
  /** Milliseconds between two pictures when nobody turns the table. */
  pace: number;
  /** Longest a complete picture may take on the graphics chip, in milliseconds. */
  fits: number;
}
/** From the least a table can still be read with to all that a good screen can show. */
export const TIERS: readonly Tier[] = [
  { rest: 1, run: 0.75, turn: 0.75, smooth: 0, shadows: false, plain: 2, pace: 40, fits: Infinity },
  { rest: 1.5, run: 0.8, turn: 0.6, smooth: 1, shadows: false, plain: 1, pace: 32, fits: 130 },
  { rest: 2, run: 0.75, turn: 0.5, smooth: 1, shadows: true, plain: 0, pace: 32, fits: 60 },
  { rest: 2, run: 0.85, turn: 0.7, smooth: 1, shadows: true, plain: 0, pace: 0, fits: 28 },
  { rest: 2, run: 1, turn: 1, smooth: 2, shadows: true, plain: 0, pace: 0, fits: 18 },
  { rest: 3, run: 1, turn: 1, smooth: 3, shadows: true, plain: 0, pace: 0, fits: 7 },
];
const TOP = TIERS.length - 1;
/** For a device that has not been measured yet. */
const START = TOP - 1;
/** A picture that takes longer misses its turn on a screen that shows sixty a second. */
const LATE = 25;
/** What suits a graphics chip that needs this long for a complete picture. */
export const suits = (ms: number) => TIERS.filter((t) => ms <= t.fits).length - 1;

/** Finds the best drawing a device keeps up with. It only counts pictures while a hand turns the table, because that is when people notice. */
export class Gauge {
  private seen: number[] = [];
  private trial: { from: number; was: number; steps: number } | null = null;
  /** Drawing less did not make it faster, so something else holds the clock, such as a battery saver. */
  private held = false;
  constructor(public level: number, public top = TOP) {}
  /** The level is only being tried out. */
  get trying() { return this.trial !== null; }
  /** The graphics chip took this long for a complete picture. True when the drawing changes because of it. */
  rate(ms: number): boolean { this.seen = []; this.trial = null; return this.to(Math.min(this.top, suits(ms))); }
  /** One picture took this long. True when the drawing changes because of it. */
  note(ms: number): boolean {
    this.seen.push(ms);
    const t = this.trial, n = this.seen.length;
    // Half a second is enough on a good day. On a very slow device a few pictures already say it all.
    if (n < (t ? 36 : 24) && (n < 4 || this.seen.reduce((a, b) => a + b) < 700)) return false;
    // The slowest tenth is left out, so a hiccup among smooth pictures does not count.
    const calm = this.seen.sort((a, b) => a - b).slice(0, Math.ceil(n * 0.9)), usual = calm.reduce((a, b) => a + b) / calm.length, late = calm.filter((v) => v > LATE).length / calm.length;
    // How a table looks at rest is up to the chip. Falling behind only makes it softer while it turns, unless there are hardly ten pictures a second.
    const least = this.level > 1 && usual <= 90 ? 2 : 0;
    this.seen = [];
    if (t) {
      if (usual > t.was * 0.9) {
        if (t.steps < 2 && this.level > least) { t.steps++; return this.to(this.level - 1); }
        this.trial = null;
        this.held = true;
        return this.to(t.from);
      }
      this.trial = null;
      this.top = this.level;
    }
    if (late < 0.15 || this.level <= least || this.held) return false;
    this.trial = { from: this.level, was: usual, steps: 1 };
    return this.to(Math.max(least, usual > 90 ? Math.min(1, this.level - 1) : this.level - (usual > 50 ? 2 : 1)));
  }
  private to(level: number) { const was = this.level; this.level = level; return level !== was; }
}

/** The level that suited this device last time. */
const KEY = 'voltcraft:drawing';
const known = () => { const l = Number(shelf().getItem(KEY) ?? START); return TIERS[l] ? l : START; };
let gauge: Gauge | null = null, wish = '', asked = false;
/** The drawing in use, for the parts of the page around it. */
export const drawing = store<{ level: number }>({ level: START });
function current(): Gauge {
  const { quality } = ws.get();
  if (!gauge || wish !== quality) { wish = quality; gauge = quality === 'light' ? new Gauge(1, 1) : new Gauge(quality === 'high' ? TOP : known()); drawing.set({ level: gauge.level }); }
  return gauge;
}
// A choice in the menu counts at once, also on a page without a table.
ws.sub(() => void current());
export const tierNow = (): Tier => TIERS[current().level];
/** The page around the table follows, and the next visit starts here. Not with a level on trial, which would make the page flicker. */
function keep({ level, trying }: Gauge) {
  if (trying || level === drawing.get().level) return;
  drawing.set({ level });
  if (wish === 'auto') try { shelf().setItem(KEY, String(level)); } catch { /* it is measured again next time */ }
}
/** A hand turned the table, and this is how long it took from one picture to the next. */
export function noteFrame(ms: number) { const g = current(); if (wish !== 'high') { g.note(ms); keep(g); } }
/** The graphics chip took this long for a complete picture. */
export function rate(ms: number) { const g = current(); asked = true; if (wish !== 'high') { g.rate(ms); keep(g); } }
/** Another table, so what was too much for the last one may be fine here. True when its chip is worth asking, which takes the slowest of them half a second. */
export function stage(): boolean { current(); const { level } = drawing.get(); gauge = new Gauge(level, wish === 'light' ? 1 : TOP); return wish !== 'high' && !(asked && level === 0); }
