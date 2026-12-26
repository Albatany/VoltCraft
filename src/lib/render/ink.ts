/**
 * Turns exact geometry into pen strokes. Every offset is seeded, so moving the
 * wobble slider scales the same hand instead of redrawing with a new one.
 */
export type P2 = readonly [number, number];

/** Deterministic noise in [-1, 1]. */
export function rnd(seed: number, i = 0): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2147483648 - 1;
}

const f = (n: number) => String(Math.round(n * 10) / 10);

/** Peak offset in drawing units at 100 percent wobble. */
const AMP = 2.1;

/** Path commands from A to B, assuming the pen is already at A. */
function run(ax: number, ay: number, bx: number, by: number, seed: number, k: number): string {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (k === 0 || len < 7) return `L${f(bx)} ${f(by)}`;
  const nx = -dy / len;
  const ny = dx / len;
  const a = AMP * k * Math.min(1, len / 110);
  if (len < 70) {
    const c = rnd(seed) * a * 1.7;
    return `Q${f((ax + bx) / 2 + nx * c)} ${f((ay + by) / 2 + ny * c)} ${f(bx)} ${f(by)}`;
  }
  const n = Math.ceil(len / 130);
  let out = '';
  let px = ax;
  let py = ay;
  let prev = rnd(seed, 40) * a;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const off = i === n ? 0 : rnd(seed, i) * a;
    const qx = ax + dx * t + nx * off;
    const qy = ay + dy * t + ny * off;
    const next = rnd(seed, i + 40) * a;
    const step = len / n / 3;
    const ux = dx / len;
    const uy = dy / len;
    out += `C${f(px + ux * step + nx * prev)} ${f(py + uy * step + ny * prev)} ${f(qx - ux * step - nx * next)} ${f(qy - uy * step - ny * next)} ${f(qx)} ${f(qy)}`;
    px = qx;
    py = qy;
    prev = next;
  }
  return out;
}

const jog = (p: P2, seed: number, i: number, k: number): P2 =>
  k === 0 ? p : [p[0] + rnd(seed, i * 2 + 100) * 0.55 * k, p[1] + rnd(seed, i * 2 + 101) * 0.55 * k];

/** Closed polygon with sharp corners. */
export function polyPath(pts: readonly P2[], seed: number, k: number): string {
  const c = pts.map((p, i) => jog(p, seed, i, k));
  let d = `M${f(c[0][0])} ${f(c[0][1])}`;
  for (let i = 0; i < c.length; i++) {
    const a = c[i];
    const b = c[(i + 1) % c.length];
    d += run(a[0], a[1], b[0], b[1], seed + i * 7, k);
  }
  return d + 'Z';
}

/**
 * Open strokes. `over` lets a corner overshoot the way a drafting pen does.
 * Above 45 percent wobble a second, offset pass is added.
 */
export function linePath(pts: readonly P2[], seed: number, k: number, over = 0, closed = false): string {
  const n = closed ? pts.length : pts.length - 1;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = jog(pts[i], seed, i, k);
    const b = jog(pts[(i + 1) % pts.length], seed, (i + 1) % pts.length, k);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const ov = Math.min(over * k * (2.2 + rnd(seed, i + 9) * 1.6), len * 0.08);
    const ux = ((b[0] - a[0]) / len) * ov;
    const uy = ((b[1] - a[1]) / len) * ov;
    d += `M${f(a[0] - ux)} ${f(a[1] - uy)}` + run(a[0] - ux, a[1] - uy, b[0] + ux, b[1] + uy, seed + i * 7, k);
    if (over > 0 && k > 0.45 && len > 46) {
      const g = (k - 0.45) * 1.7;
      const ox = rnd(seed, i + 60) * g;
      const oy = rnd(seed, i + 61) * g;
      d += `M${f(a[0] + ox)} ${f(a[1] + oy)}` + run(a[0] + ox, a[1] + oy, b[0] - oy, b[1] + ox, seed + i * 7 + 3, k);
    }
  }
  return d;
}

/** Smooth curve through points (Catmull-Rom), optionally closed. */
export function curvePath(pts: readonly P2[], seed: number, k: number, closed: boolean): string {
  const span = Math.min(1, Math.hypot(pts[0][0] - pts[pts.length >> 1][0], pts[0][1] - pts[pts.length >> 1][1]) / 60);
  const p = k === 0 ? pts : pts.map((q, i): P2 => {
    // Low frequency only: a hand drifts on a circle, it does not shiver.
    const s = i / pts.length;
    const e = AMP * 0.6 * k * span;
    const w = Math.sin(s * 6.283 + rnd(seed) * 3) * rnd(seed, 1) + Math.sin(s * 12.566 + rnd(seed, 2) * 3) * rnd(seed, 3) * 0.6;
    const v = Math.sin(s * 6.283 + rnd(seed, 4) * 3) * rnd(seed, 5);
    return [q[0] + w * e, q[1] + v * e];
  });
  const n = p.length;
  const at = (i: number) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1);
    const b = at(i);
    const c = at(i + 1);
    const e = at(i + 2);
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return closed ? d + 'Z' : d;
}

/** Pen hatching across a quad, from edge ab to edge dc. Strokes lift early, unevenly. */
export function hatchPath(a: P2, b: P2, c: P2, e: P2, gap: number, seed: number, k: number, fade: number): string {
  const n = Math.min(90, Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap));
  let d = '';
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5 + rnd(seed, i) * 0.28 * k) / n;
    const x0 = a[0] + (b[0] - a[0]) * t;
    const y0 = a[1] + (b[1] - a[1]) * t;
    const x1 = e[0] + (c[0] - e[0]) * t;
    const y1 = e[1] + (c[1] - e[1]) * t;
    const s = 0.04 + Math.abs(rnd(seed, i + 200)) * 0.1 * k;
    const g = 1 - fade * (0.5 + 0.5 * Math.abs(rnd(seed, i + 300)));
    d += `M${f(x0 + (x1 - x0) * s)} ${f(y0 + (y1 - y0) * s)}L${f(x0 + (x1 - x0) * g)} ${f(y0 + (y1 - y0) * g)}`;
  }
  return d;
}

/** Convex hull, used as the silhouette of any convex solid. */
export function hull(points: readonly P2[]): P2[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (src: P2[]) => {
    const out: P2[] = [];
    for (const q of src) {
      while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half(p.reverse())];
}
