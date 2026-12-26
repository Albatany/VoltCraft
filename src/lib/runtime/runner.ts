import { message, SketchError } from './diag';
import type { L10n } from '../i18n/types';
import type { Machine } from './machine';
import { Py } from './python/lib';

type Wait = Generator<undefined, unknown, undefined>;

/** Helpers that compiled code reaches through `$` but that need no hardware. */
const PURE = {
  constrain: (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v),
  sq: (v: number) => v * v,
  round: (v: number) => (v >= 0 ? Math.floor(v + 0.5) : -Math.floor(-v + 0.5)),
  fmod: (a: number, b: number) => a % b,
  rad: (v: number) => (v * Math.PI) / 180,
  deg: (v: number) => (v * 180) / Math.PI,
  bit: (n: number) => (1 << n) >>> 0,
  bitRead: (v: number, n: number) => (v >>> n) & 1,
  highByte: (v: number) => (v >> 8) & 255,
  lowByte: (v: number) => v & 255,
  isnan: (v: number) => (Number.isNaN(v) ? 1 : 0),
  isDigit: (c: number) => (c >= 48 && c <= 57 ? 1 : 0),
  isAlpha: (c: number) => (/[A-Za-z]/.test(String.fromCharCode(c)) ? 1 : 0),
  isSpace: (c: number) => (/\s/.test(String.fromCharCode(c)) ? 1 : 0),
  strlen: (s: string) => s.length,
  strcmp: (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0),
  atoi: (s: string) => parseInt(s, 10) || 0,
  indexOf: (s: string, q: string | number, from = 0) => s.indexOf(typeof q === 'number' ? String.fromCharCode(q) : q, from),
};

export interface Crash {
  line: number;
  msg: L10n;
}

/** Drives one compiled sketch. The clock is the machine's own, so tests need no real time. */
export class Runner {
  crash: Crash | null = null;
  private it: Wait;
  constructor(readonly m: Machine, js: string) {
    const $ = Object.assign(m, PURE, {
      pulseIn: (p: number, _state: number, timeout?: number) => m.pulse(p, timeout),
      ...(m.chip.lang === 'py' ? { py: new Py(m) } : {}),
    });
    // The generated source only ever refers to `$` and to names the compiler made up.
    this.it = (new Function('$', js) as (m: Machine) => () => Wait)($ as Machine)();
  }
  /** Runs until the simulated clock reaches `untilUs` or `slices` hand-backs have happened. */
  run(untilUs: number, slices = 64): void {
    if (this.crash) return;
    try {
      for (let i = 0; i < slices && this.m.us < untilUs; i++) this.it.next();
      this.m.settleWorld();
    } catch (e) {
      this.crash = e instanceof SketchError
        ? { line: e.line || this.m.line, msg: message(e.key, e.slots) }
        : { line: this.m.line, msg: message(e instanceof RangeError ? 'stackOverflow' : 'internal', { x: e instanceof Error ? e.message : String(e) }) };
    }
  }
}
