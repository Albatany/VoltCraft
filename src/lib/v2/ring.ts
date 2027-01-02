import { rnd } from '../render/ink';

/** A circle the way a hand draws one: nearly round, and its end runs a little past its beginning. */
export function ring(r: number, seed: number, rough = 0.02): string {
  const n = 18, at = (i: number) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2, q = r * (1 + rnd(seed, i % n) * rough + (i > n ? rough : 0)); return [Math.cos(a) * q, Math.sin(a) * q] as const; };
  const pts = Array.from({ length: n + 2 }, (_, i) => at(i));
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  // Catmull-Rom through every point, written as Bézier curves.
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, e] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`;
  }
  return d;
}
