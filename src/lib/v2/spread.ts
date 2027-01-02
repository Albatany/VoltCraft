import type { Lift } from '../render/scene';

export type DeepId = Lift | 'copper' | 'mask' | 'silk' | 'core';
/** Where on the slider each layer starts to leave and where it has arrived. The top goes first, so nothing ever passes through what lies above it. */
const WAY: Readonly<Record<DeepId, readonly [number, number]>> = { top: [0, 0.55], th: [0, 0.55], smd: [0, 0.55], off: [0, 0.55], silk: [0.15, 0.7], mask: [0.3, 0.85], copper: [0.45, 1], core: [0, 1] };
/** Share of its full height a layer has risen to when the slider stands at `at`, both from 0 to 1. */
export function share(id: DeepId, at: number): number {
  const [from, to] = WAY[id];
  return Math.max(0, Math.min(1, (at - from) / (to - from)));
}

/** Topmost layer under a line of sight, given the height of each. `inside` says whether a point of the plan lies on the board. */
export function layerAt(ray: { from: readonly number[]; dir: readonly number[] }, heights: readonly (readonly [id: DeepId, z: number])[], inside: (x: number, y: number) => boolean): DeepId | null {
  let best: DeepId | null = null, near = Infinity;
  for (const [id, z] of heights) {
    if (Math.abs(ray.dir[2]) < 1e-4) continue;
    const t = (z - ray.from[2]) / ray.dir[2];
    if (t > 0 && t < near && inside(ray.from[0] + ray.dir[0] * t, ray.from[1] + ray.dir[1] * t)) { near = t; best = id; }
  }
  return best;
}
/** Whether a point lies inside an outline. */
export function within(outline: readonly (readonly [number, number])[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, k = outline.length - 1; i < outline.length; k = i++) {
    const [ax, ay] = outline[i], [bx, by] = outline[k];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}
