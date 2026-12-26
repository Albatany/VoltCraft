import { expect, test } from 'vitest';
import { isTerm, join, LIMIT, stack } from '@/lib/sandbox/board';
import { defaults, find, KIND } from '@/lib/sandbox/catalog';
import { Circuit } from '@/lib/sandbox/circuit';
import { make } from '@/lib/sandbox/starters';
import type { SandboxPart } from '@/lib/storage/workspace';

/** The largest boards anyone can build. The page gives the solver 8 ms per picture, whatever is on the board. */
const G = stack({ cols: LIMIT.maxCols, boards: LIMIT.boards });
const add = (parts: SandboxPart[], kind: string, at: string[] | null, v = {}) => { if (at && parts.length < LIMIT.parts) parts.push({ id: `${kind}-${parts.length}`, kind, at, v: { ...defaults(KIND[kind]), ...v } }); };

/** A mesh of resistors, the worst case for the solver. */
function mesh() {
  const p = make([['supply', 'L+1 L-1'], ['wire', 'L+2 a1'], ['wire', 'L-3 a60']]);
  for (let n = 1; n < 62; n++) { add(p, 'res', [`b${n}`, `c${n + 1}`]); add(p, 'res', [`g${n}`, `h${n + 1}`]); add(p, 'res', [`e${n}`, `f${n}`]); add(p, 'res', [`d${n}`, `2e${n}`]); }
  return p;
}
/** A controller with a bit of everything on every free spot, and wires between random holes. */
function busy() {
  const p = make([['uno', '', {}, [0, 140, 0]], ['wire', 'uno1.5V L+2'], ['wire', 'uno1.GND L-3'], ...[3, 5, 6, 9, 10, 11].map((n, i): [string, string] => ['wire', `uno1.D${n} j${n * 5 + i}`])]);
  for (const [kind, n] of [['ecap', 14], ['motor', 10], ['npn', 14], ['diode', 14], ['led', 40], ['res', 50], ['cap', 10], ['relay', 5], ['neo', 6], ['servo', 4], ['and', 3], ['ic555', 3], ['ldr', 6]] as const) for (let i = 0; i < n; i++) add(p, kind, find(KIND[kind], p, G));
  const free = [1, 2, 3].flatMap((b) => [...'abcdefghij'].flatMap((r) => Array.from({ length: LIMIT.maxCols }, (_, i) => join(r, i + 1, b)))).filter((h) => !isTerm(h) && !p.some((x) => x.at.includes(h)));
  for (let s = 5; p.length < LIMIT.parts;) { const pick = () => free.splice((s = (s * 48271) % 2147483647) % free.length, 1)[0]; add(p, 'wire', [pick(), pick()]); }
  return p;
}
/** Processor time of this thread alone, in ms, so other programs on a busy computer do not count. */
const spent = (f: () => void) => { const t = process.threadCpuUsage(); f(); const { user, system } = process.threadCpuUsage(t); return (user + system) / 1000; };
/** The first ten are slow everywhere, because the code has yet to be compiled. */
const middle = (l: number[]) => l.slice(10).sort((a, b) => a - b)[(l.length - 10) >> 1];
/** The same sums every time, and the ms they take on the laptop the limit was set on. */
const row = Float64Array.from({ length: 4096 }, (_, i) => 1 + i / 4096), DRILL = 16;
const drill = () => { let sum = 0; for (let k = 0; k < 500; k++) for (let i = 0; i < 4096; i++) sum += row[i] * row[(i * 7 + k) & 4095]; row[0] = 1 + sum * 1e-12; };
test.each([['a mesh of resistors', mesh], ['a bit of everything', busy]])('the fullest board keeps its pace: %s', (_, build) => {
  const c = new Circuit();
  Object.assign(c, { parts: build(), usb: true, budget: 8 });
  expect(c.parts).toHaveLength(LIMIT.parts);
  c.hw = { ...c.hw, pins: Object.fromEntries([3, 5, 6, 9, 10, 11].map((n, i) => [n, { m: 3, v: 0.12 + i * 0.14, hz: 490 }])) as unknown as typeof c.hw.pins };
  const steps: number[] = [], drills: number[] = [];
  for (let i = 0; i < 40; i++) { steps.push(spent(() => c.step(33))); drills.push(spent(drill)); }
  expect(c.sol.ok).toBe(true);
  // A picture lasts 16.7 ms at 60 per second. Twice that is still 30 per second. A computer that is slow at everything gets more time.
  expect(middle(steps) / Math.max(1, middle(drills) / DRILL), 'median step').toBeLessThan(33);
});
