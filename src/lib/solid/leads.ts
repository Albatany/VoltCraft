import type { Stuff } from '../render/pen';
import type { Grip } from '../sandbox/shapes';
import { Solid, type V3 } from './solid';

export interface Lead { path: V3[]; /** Length up to every point. */ run: number[] }
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const isUp = (g: Grip) => g.dir[2] > 0.5;
/** Short links between two holes of a board lie low, like cut wire. */
export const isShort = (a: Grip, b: Grip) => isUp(a) && isUp(b) && Math.abs(a.at[2] - b.at[2]) < 0.5 && a.at[2] < 9 && Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) < 27;

/** The way a wire takes from one grip to the other. `n` keeps neighbours from lying inside each other. */
export function lead(a: Grip, b: Grip, n = 0): Lead {
  const span = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]), low = isShort(a, b);
  const [p0, p3] = low ? [add(a.at, a.dir, 1), add(b.at, b.dir, 1)] : [add(a.at, a.dir, 7), add(b.at, b.dir, 7)];
  const h = low ? 2.4 + span * 0.16 + (n % 3) * 0.9 : Math.min(40, 9 + span * 0.24) + (n % 5) * 2.4, r = Math.max(3, Math.min(20, span * 0.24));
  const pull = (p: V3, g: Grip): V3 => (isUp(g) ? [p[0], p[1], p[2] + h * 1.25] : [p[0] + g.dir[0] * r, p[1] + g.dir[1] * r, p[2] + h]);
  const [p1, p2] = [pull(p0, a), pull(p3, b)], steps = low ? 8 : Math.max(10, Math.min(20, Math.round(span / 6)));
  const path: V3[] = low ? [add(a.at, a.dir, -2)] : [];
  for (let i = 0; i <= steps; i++) { const t = i / steps, u = 1 - t, [k0, k1, k2, k3] = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3]; path.push([0, 1, 2].map((j) => p0[j] * k0 + p1[j] * k1 + p2[j] * k2 + p3[j] * k3) as unknown as V3); }
  if (low) path.push(add(b.at, b.dir, -2));
  const run = [0];
  for (let i = 1; i < path.length; i++) run.push(run[i - 1] + Math.hypot(...([0, 1, 2].map((j) => path[i][j] - path[i - 1][j]) as [number, number, number])));
  return { path, run };
}
/** Point a distance along a lead. */
export function along({ path, run }: Lead, d: number): V3 {
  let i = 1;
  while (i < run.length - 1 && run[i] < d) i++;
  const t = (d - run[i - 1]) / (run[i] - run[i - 1] || 1);
  return [0, 1, 2].map((j) => path[i - 1][j] + (path[i][j] - path[i - 1][j]) * t) as unknown as V3;
}
/** A jumper lead: a black shell and a pin at both ends, unless it is a short link. */
export function drawLead(g: Solid, a: Grip, b: Grip, l: Lead, color: string) {
  const mat = color as Stuff;
  if (!isShort(a, b)) for (const q of [a, b]) {
    g.tube([add(q.at, q.dir, -2.5), add(q.at, q.dir, 1)], 0.34, 'tin', 0.7);
    g.tube([add(q.at, q.dir, 0.6), add(q.at, q.dir, 7.4)], 1.24, 'black', 1);
  }
  g.tube(l.path, isShort(a, b) ? 0.6 : 0.72, mat, 1.1);
}
