import type { L10n } from '../../i18n/types';
import { chip, P, pins, qfn } from '../../render/parts';
import type { Stuff } from '../../render/pen';
import type { Solid, V3 } from '../../solid/solid';
import { KIND } from '../kinds';
import { LEG, level, names, thin, UP, type Glass, type Knob, type Lamp, type Seat, type Shape, type Top } from '../forms';
import type { Ask, Making, Piece } from './types';

/** What the shelves of the third round share. */
export const none: L10n = { id: '', en: '' };
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const rad = (d: number) => (d * Math.PI) / 180;
/** Name of an angle, in steps coarse enough to share pictures. */
export const facing = (a: number, step: number) => String(Math.round((((a % 360) + 360) % 360) / step) * step);

// Models ------------------------------------------------------------------------
/** Middle of the header of a module, so things can be centred on it. */
export const middle = (kind: string) => ((KIND[kind].legs.length - 1) * P) / 2;
/** Room for something that hangs off a module: a cable, a pipe or whatever it looks at. */
export const around = (o: Shape, left: number, back: number, right: number, front: number): Shape => ({ ...o, foot: [o.foot[0] - left, o.foot[1] - back, o.foot[2] + right, o.foot[3] + front] });
/** Small breakout lying flat: a chip, the parts around it, and its name along the front. */
export const breakout = (kind: string, s: Seat, o: { w: number; d: number; mat: Stuff; name: string; ic?: readonly string[]; size?: number; tall?: number; dx?: number; more?: (g: Solid, t: Top, x: number, y: number) => void; lamps?: (t: Top) => Lamp[]; glass?: (t: Top) => Glass[]; knobs?: (t: Top) => Knob[] }): Shape => level(kind, s, {
  w: o.w, d: o.d, mat: o.mat, tall: o.tall ?? 1.4, dx: o.dx,
  top: (g, t) => {
    const x = t.x + t.w / 2, y = t.y + 4 + (t.d - 5.4) / 2;
    if (o.ic) g.lift(t.z, () => { qfn(g, x, y, o.size ?? 3.4, 5, [...o.ic!]); chip(g, t.x + 2.4, y - 1, 'y', 'c'); chip(g, t.x + t.w - 2.4, y - 1, 'y', 'r'); });
    g.text(x, t.y + t.d - 0.9, t.z, o.name, 1.15, { fill: 'laser', weight: 700 });
    o.more?.(g, t, x, y);
  },
  lamps: o.lamps, glass: o.glass, knobs: o.knobs,
});
/** Controller board with a row of pins along both sides, pin 1 at the front left. On the table its pins point up. */
export function stick(kind: string, s: Seat, o: { n: number; gap: number; over: readonly [number, number]; edge: number; mat: Stuff; size?: number; top: (g: Solid) => void; lamps?: (z: number) => Lamp[] }): Shape {
  const up = s.table ? 1.2 : 2.5, z = up + 1.6, w = (o.n - 1) * P, { gap, n, edge } = o;
  return {
    foot: [-o.over[0], -gap - edge, w + o.over[1], edge], tall: z + (s.table ? 8.5 : 3.6),
    grips: KIND[kind].legs.map((_, i) => ({ at: [(i < n ? i : 2 * n - 1 - i) * P, i < n ? 0 : -gap, z + 8.5] as V3, dir: UP })),
    draw: (g) => {
      for (const y of [0, -gap]) { if (s.table) g.lift(z, () => pins(g, 0, y, n, 'x')); else { g.box(-P / 2, y - P / 2, 0, n * P, P, 2.5, 'black', { hatch: 4, w: 1.1 }); for (let i = 0; i < n; i++) thin(g, i * P, y, -LEG, LEG); } }
      g.box(-o.over[0], -gap - edge, up, w + o.over[0] + o.over[1], gap + 2 * edge, 1.6, o.mat, { hatch: 0, w: 1.4 });
      g.fresh(0.02);
      for (let i = 0; i < n; i++) for (const y of [0, -gap]) g.disc(i * P, y, z, 0.85, { fill: 'pad', stroke: 'ink', w: 0.6 });
      names(kind).forEach((t, i) => g.text((i < n ? i : 2 * n - 1 - i) * P, i < n ? -1.75 : 2.65 - gap, z, t, o.size ?? (t.length > 3 ? 0.72 : 0.9), { fill: 'laser' }));
      g.lift(z, () => o.top(g));
    },
    lamps: o.lamps?.(z),
  };
}

// Behaviour -----------------------------------------------------------------------
/** A module that simply draws some milliamps, given as ohms. */
export const idle = (ohms: number, hi = 'VCC') => ({ R, leg }: Making) => R('', leg(hi), leg('GND'), ohms);
/** The same with the two pull-ups of its bus. */
export const onBus = (ohms: number) => ({ R, leg }: Making) => { const vcc = leg('VCC'); R('', vcc, leg('GND'), ohms); R('a', vcc, leg('SCL'), 1e4); R('b', vcc, leg('SDA'), 1e4); };

// Sketches ------------------------------------------------------------------------
export const every = (ms: number, on = 2) => `millis() / ${ms} % ${on} == 0`;
export const def = (name: string, pin: string) => `const int ${name} = ${pin};`;
/** Both bus legs sit on the pins `Wire` uses by itself. */
export const i2c = ({ p, trace, chip: c }: Pick<Ask, 'p' | 'trace' | 'chip'>) => trace.gpio(p, 'SDA') === c.i2c[0] && trace.gpio(p, 'SCL') === c.i2c[1];
/** A sensor that answers yes or no on one leg. */
export const yes = (leg: string, name: string, v: string, id: string, en: string, on: 'HIGH' | 'LOW' = 'HIGH', pull = false) => ({ pin, n }: Ask): Piece | null => {
  const g = pin(leg);
  if (!g) return null;
  const [N, x] = [n(name), n(v)];
  return { top: [def(N, g)], vars: [`bool ${x} = false;`], setup: [`pinMode(${N}, INPUT${pull ? '_PULLUP' : ''});`], read: [`${x} = digitalRead(${N}) == ${on};`], show: [[x, x]], on: x, why: [id, en] };
};
/** A sensor whose voltage tells how much. `read` turns the pin into the value. */
export const much = (leg: string, name: string, v: string, o: { ty?: 'int' | 'float'; read: (a: Ask, pin: string) => string; note?: [string, string]; on: string; why: [string, string]; level?: (v: string) => string; res?: boolean }) => (a: Ask): Piece | null => {
  const g = a.pin(leg, o.res);
  if (!g) return null;
  const [N, x] = [a.n(name), a.n(v)];
  return { top: [def(N, g)], vars: [`${o.ty ?? 'int'} ${x} = 0;`], read: [`${x} = ${o.read(a, N)};${o.note ? `   // ${a.t(...o.note)}` : ''}`], show: [[x, x]], on: `${x} ${o.on}`, why: o.why, ...(o.level ? { level: o.level(x) } : {}) };
};
/** An output that is simply on or off, or follows a knob when its pin can dim. */
export const switched = (leg: string, name: string, ms = 2000, dim = true) => ({ pin, dims, n }: Ask): Piece | null => {
  const g = pin(leg, true);
  if (!g) return null;
  const N = n(name);
  return { top: [def(N, g)], setup: [`pinMode(${N}, OUTPUT);`], out: (on, amount) => [dim && amount && dims(leg) ? `analogWrite(${N}, map(${amount}, 0, 100, 0, 255));` : `digitalWrite(${N}, ${on ?? every(ms)});`] };
};
