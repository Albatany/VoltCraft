import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadFigure } from '@/lib/curriculum/figures';
import { FIGURE_IDS } from '@/lib/curriculum/ids';
import { outlineOf } from '@/lib/render/scene';
import { defaults, KINDS } from '@/lib/sandbox/catalog';
import { shapeOf } from '@/lib/sandbox/shapes';
import { apart } from '@/components/bench/overlay';
import { ACROSS, CELL, down, sheetOf, SHEETS, spritePos } from '@/lib/sandbox/sprites';
import { ears, FACE, Solid, type Mesh, type V3 } from '@/lib/solid/solid';
import { onPlane, project, sight, type Cam } from '@/lib/solid/view';

type XY = readonly [number, number];
const area = (p: readonly XY[]) => Math.abs(p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0)) / 2;
/** Corners and normals of every triangle. */
function* triangles(m: Mesh): Generator<{ p: V3[]; n: V3 }> {
  const f = new Float32Array(m.face), i8 = new Int8Array(m.face);
  for (let i = 0; i < f.length / FACE; i += 3) {
    const at = (k: number): V3 => [f[(i + k) * FACE], f[(i + k) * FACE + 1], f[(i + k) * FACE + 2]], b = (i * FACE + 3) * 4;
    yield { p: [at(0), at(1), at(2)], n: [i8[b] / 127, i8[b + 1] / 127, i8[b + 2] / 127] };
  }
}

describe('the 3D drawing engine', () => {
  it('cuts every board outline into triangles without losing or adding any of it', async () => {
    for (const id of FIGURE_IDS) {
      if (id === 'sandbox') continue;
      const p = outlineOf((await loadFigure(id)).board) as readonly XY[];
      expect(ears(p).reduce((a, t) => a + area(t.map((i) => p[i])), 0), id).toBeCloseTo(area(p), 1);
    }
    const notched: XY[] = [[0, 0], [10, 0], [10, 4], [6, 4], [6, 6], [10, 6], [10, 10], [0, 10]];
    expect(ears(notched).reduce((a, t) => a + area(t.map((i) => notched[i])), 0)).toBeCloseTo(92, 9);
  });
  it('turns every wall of a solid outward', () => {
    const g = new Solid(); g.box(-5, -4, 0, 10, 8, 6, 'black'); g.slab(20, 20, 0, 10, 8, 6, 2, 'black'); g.cyl(-20, -20, 0, 5, 9, 'steel');
    let seen = 0;
    for (const { p, n } of triangles(g.mesh())) {
      const mid = [0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k]) / 3), home = mid[0] > 10 ? [25, 24, 3] : mid[0] < -10 ? [-20, -20, 4.5] : [0, 0, 3];
      expect((mid[0] - home[0]) * n[0] + (mid[1] - home[1]) * n[1] + (mid[2] - home[2]) * n[2]).toBeGreaterThan(-0.01);
      seen++;
    }
    expect(seen).toBeGreaterThan(40);
  });
  it('finds the same point again on the way from the table to the screen and back', () => {
    for (const yaw of [-2.4, -0.5, 0, 1.3, 3]) for (const pitch of [0.2, 0.86, 1.4, Math.PI / 2]) {
      const c: Cam = { yaw, pitch, zoom: 5.5, at: [12, -7, 3] };
      for (const q of [[0, 0, 0], [31, -18, 8.5], [-44, 60, 0]] as V3[]) {
        const [x, y] = project(c, q), back = onPlane(sight(c, x, y), q[2])!;
        expect(Math.hypot(back[0] - q[0], back[1] - q[1])).toBeLessThan(1e-3);
      }
    }
  });
});
describe('the shape of every part', () => {
  it('has one grip or leg for each pin and stands on its own footprint', () => {
    for (const k of KINDS) {
      if (k.id === 'wire') continue;
      const table = shapeOf(k.id, defaults(k), { table: true, span: (k.span ?? 1) * 2.54 }), g = new Solid(); table.draw(g);
      const m = g.mesh(), [x0, y0, x1, y1] = table.foot;
      expect(table.grips.length, k.id).toBe(k.legs.length);
      expect(m.faces, k.id).toBeGreaterThan(10);
      expect(table.tall, k.id).toBeGreaterThan(0);
      for (const { at } of table.grips) expect(at.every(Number.isFinite), k.id).toBe(true);
      // Wheels and leads may stick out a little, but a part must not be drawn next to its own place.
      const mid = [(m.box.lo[0] + m.box.hi[0]) / 2, (m.box.lo[1] + m.box.hi[1]) / 2];
      expect(mid[0] > x0 - 3 && mid[0] < x1 + 3 && mid[1] > y0 - 3 && mid[1] < y1 + 3, `${k.id} is drawn at ${mid.map((v) => v.toFixed(1))} on ${table.foot.map((v) => v.toFixed(1))}`).toBe(true);
    }
  });
  it('has its picture on one of the sheets, in both themes', () => {
    expect(SHEETS.flat().sort()).toEqual(['slab', ...KINDS.map((k) => k.id)].sort());
    SHEETS.forEach((list, n) => {
      for (const theme of ['light', 'dark']) {
        const b = readFileSync(`src/assets/parts/${theme}${n ? '-more' : ''}.webp`), at = b.indexOf('VP8X') + 12, read = (i: number) => b.readUIntLE(i, 3) + 1;
        expect([read(at), read(at + 3)], `${theme} ${n}`).toEqual([ACROSS * CELL.w, down(n) * CELL.h]);
      }
      expect(new Set(list.map(spritePos)).size).toBe(list.length);
      expect(list.every((id) => sheetOf(id) === n)).toBe(true);
    });
    expect(spritePos('slab')).toBe('0% 0%');
  });
});

describe('names beside a model', () => {
  it('move apart when they crowd, and stay on the stage', () => {
    for (const ys of [[100, 102, 104, 300], [5, 6, 7], [310, 312, 318, 319], [40, 200]]) {
      const y = apart(ys, 36, 20, 320);
      y.forEach((v, i) => { expect(v).toBeGreaterThanOrEqual(20); expect(v).toBeLessThanOrEqual(320); if (i) expect(v - y[i - 1]).toBeGreaterThanOrEqual(35.99); });
    }
    expect(apart([40, 200], 36, 20, 320)).toEqual([40, 200]);
  });
});
