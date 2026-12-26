import { FACE, type Box3, type V3 } from './solid';
import type { Body, Ray } from './view';

/** A line of sight in a body's own frame. */
export function into(r: Ray, b: Pick<Body, 'x' | 'y' | 'z' | 'turn'>): { o: V3; d: V3 } {
  const c = Math.cos(b.turn), s = Math.sin(b.turn), dx = r.from[0] - b.x, dy = r.from[1] - b.y;
  return { o: [dx * c + dy * s, dy * c - dx * s, r.from[2] - b.z], d: [r.dir[0] * c + r.dir[1] * s, r.dir[1] * c - r.dir[0] * s, r.dir[2]] };
}
/** Where a line enters a box, or null. `grow` makes the box easier to hit. */
export function boxHit({ o, d }: { o: V3; d: V3 }, { lo, hi }: Box3, grow = 0): number | null {
  let t0 = -Infinity, t1 = Infinity;
  for (let k = 0; k < 3; k++) {
    const [l, h] = [lo[k] - grow, hi[k] + grow];
    if (Math.abs(d[k]) < 1e-9) { if (o[k] < l || o[k] > h) return null; continue; }
    const [a, e] = [(l - o[k]) / d[k], (h - o[k]) / d[k]];
    t0 = Math.max(t0, Math.min(a, e)); t1 = Math.min(t1, Math.max(a, e));
  }
  return t0 <= t1 && t1 > 0 ? t0 : null;
}
const floats = new WeakMap<ArrayBuffer, Float32Array>();
/** Distance to the first triangle a line meets, or null. */
export function meshHit(q: { o: V3; d: V3 }, b: Body): number | null {
  if (boxHit(q, b.mesh.box) === null) return null;
  let f = floats.get(b.mesh.face);
  if (!f) floats.set(b.mesh.face, (f = new Float32Array(b.mesh.face)));
  const [ox, oy, oz] = q.o, [dx, dy, dz] = q.d;
  let best = Infinity;
  for (let i = 0; i < f.length; i += FACE * 3) {
    const ax = f[i], ay = f[i + 1], az = f[i + 2];
    const ux = f[i + FACE] - ax, uy = f[i + FACE + 1] - ay, uz = f[i + FACE + 2] - az;
    const vx = f[i + FACE * 2] - ax, vy = f[i + FACE * 2 + 1] - ay, vz = f[i + FACE * 2 + 2] - az;
    const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx;
    const det = ux * px + uy * py + uz * pz;
    if (det > -1e-9 && det < 1e-9) continue;
    const tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, v = (dx * qx + dy * qy + dz * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (vx * qx + vy * qy + vz * qz) / det;
    if (t > 0 && t < best) best = t;
  }
  return best < Infinity ? best : null;
}
/** Index of the body somebody points at. Nothing under the pointer: the nearest one within `grow` millimetres. */
export function pickBody(r: Ray, bodies: readonly Body[], can: (i: number) => boolean, grow = 0): { i: number; t: number } | null {
  let best: { i: number; t: number } | null = null, near: { i: number; t: number } | null = null;
  bodies.forEach((b, i) => {
    const q = into(r, b), t = meshHit(q, b);
    if (t !== null && (!best || t < best.t)) best = { i, t };
    if (grow && can(i)) { const n = boxHit(q, b.mesh.box, grow); if (n !== null && (!near || n < near.t)) near = { i, t: n }; }
  });
  const hit = best as { i: number; t: number } | null;
  return hit && can(hit.i) ? hit : near;
}
