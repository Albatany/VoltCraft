import { fillet } from '../render/parts';
import { cable, outlineOf, THICK, type BoardDef, type Lift, type XY } from '../render/scene';
import { inSteps } from '../steps';
import { Solid, type Box3, type Mesh, type V3 } from './solid';

export interface PartShape {
  id: string;
  lift: Lift;
  mesh: Mesh;
  joints: Mesh | null;
  /** Where the iron touches. */
  spots: readonly V3[];
  lens: { at: V3; r: number } | null;
  /** The place the part takes on the board. */
  foot: Box3;
  tip: V3;
  mid: V3;
}
export interface BoardShape {
  core: Mesh;
  copper: Mesh;
  mask: Mesh;
  /** What is printed on the mask. */
  silk: Mesh | null;
  /** Tracks under the mask, without and with power. */
  dim: Mesh;
  lit: Mesh;
  under: Mesh | null;
  cable: Mesh;
  /** Measurements, lying on the table. */
  dims: Mesh;
  /** Printed outlines for parts that are still in the tray. */
  empty: Map<string, Mesh>;
  parts: readonly PartShape[];
  outline: readonly XY[];
  box: Box3;
  floor: number;
}
export const joinBox = (a: Box3, b: Box3): Box3 => ({ lo: a.lo.map((v, i) => Math.min(v, b.lo[i])) as unknown as V3, hi: a.hi.map((v, i) => Math.max(v, b.hi[i])) as unknown as V3 });

/** One drilled and plated hole, seen from both sides. */
function drill(g: Solid, x: number, y: number, r: number, q: number) {
  for (const z of [0, -THICK]) { g.disc(x, y, z, r, { fill: 'pad', stroke: 'ink', w: 0.7 }); g.disc(x, y, z, q, { fill: 'hole' }); }
}
function* build(def: BoardDef): Generator<void, BoardShape> {
  const make = (draw: (g: Solid) => void) => { const g = new Solid(def.rot, def.L, def.W); draw(g); return g.mesh(); };
  const { L, W } = def, outline = outlineOf(def);
  const drills = (g: Solid) => {
    def.holes?.forEach(([x, y]) => drill(g, x, y, (def.holeR ?? 1.6) + 0.8, def.holeR ?? 1.6));
    def.pads?.forEach(([x, y]) => drill(g, x, y, def.padR ?? 0.95, (def.padR ?? 0.95) * 0.48));
  };
  const tracks = (g: Solid, stroke: string, w: number) => def.traces?.forEach((t) => g.line(t.map(([x, y]) => g.p(x, y)), { stroke, w }));
  const core = make((g) => { g.prism(outline, -THICK, THICK, 'fr4', { hatch: 7, w: 2.1, edges: false }); g.flat(outline, -THICK, { fill: 'mask.t' }); });
  yield;
  const copper = make((g) => { tracks(g, 'trace', 3); g.fresh(0.12); drills(g); });
  yield;
  const mask = make((g) => { g.flat(outline, 0, { fill: 'mask.t' }); g.fresh(0.12); drills(g); });
  const silk = def.silk ? make((g) => { g.fresh(0.2); def.silk!(g); }) : null;
  yield;
  const [dim, lit] = ['trace', 'amp'].map((c) => make((g) => { g.fresh(0.012); tracks(g, c, c === 'amp' ? 2.8 : 2.2); }));
  const under = def.under ? make((g) => def.under!(g)) : null;
  yield;
  const parts: PartShape[] = [];
  const empty = new Map<string, Mesh>();
  for (const [id, p] of Object.entries(def.parts)) {
    const [x, y, w, d, h] = p.at, z = p.z ?? 0;
    const mesh = make((g) => p.draw(g));
    const top = Math.max(z + h, mesh.box.hi[2]);
    parts.push({
      id, lift: p.lift ?? 'th', mesh,
      joints: p.joints?.length ? make((g) => p.joints!.forEach(([a, b]) => fillet(g, a, b))) : null,
      spots: (p.joints ?? []).map(([a, b]): V3 => [a, b, 0]),
      lens: p.lens ? { at: [p.lens[0], p.lens[1], p.lens[2]], r: p.lens[3] } : null,
      foot: { lo: [x, y, Math.min(z, 0)], hi: [x + w, y + d, Math.max(z, 0) + 1] },
      tip: [x + w / 2, y + d / 2, top], mid: [x + w / 2, y + d / 2, z + h * 0.7],
    });
    empty.set(id, make((g) => {
      const c: XY[] = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
      g.fresh(0.3);
      // Dashes, so an empty place reads as a promise.
      const at = Math.max(0, z);
      for (let i = 0; i < 4; i++) {
        const [a, b] = [c[i], c[(i + 1) % 4]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 2.2));
        for (let k = 0; k < n; k++) g.line([0.18, 0.82].map((t) => g.p(a[0] + ((b[0] - a[0]) * (k + t)) / n, a[1] + ((b[1] - a[1]) * (k + t)) / n, at)), { stroke: 'silk', w: 1.3 });
      }
    }));
    yield;
  }
  const lead = make((g) => cable(g, def.plug));
  let box: Box3 = { lo: [0, 0, -THICK], hi: [L, W, 0] };
  for (const m of [core, ...(under ? [under] : []), ...parts.map((p) => p.mesh)]) box = joinBox(box, m.box);
  const floor = box.lo[2] - 0.02;
  const dims = make((g) => {
    // On the two edges that face the reader first.
    const front = g.depth(L / 2, W) > g.depth(L / 2, 0), right = g.depth(L, W / 2) > g.depth(0, W / 2);
    const [oy, ox] = [front ? W : 0, right ? L : 0], [sy, sx] = [front ? 1 : -1, right ? 1 : -1];
    // A board of 50 mm and up has letters of 2.7 mm. On a smaller one they shrink with it, or they would be bigger than its chips.
    const u = Math.min(1, Math.max(L, W) / 50);
    const rule = (a: XY, b: XY, n: XY, text: string, turn: 0 | 1 | 2 | 3) => {
      const q = (p: XY, k: number) => g.p(p[0] + n[0] * k * u, p[1] + n[1] * k * u, floor + 0.05);
      g.line([q(a, 5), q(b, 5)], { stroke: 'dim', w: 1.5 });
      for (const p of [a, b]) g.line([q(p, 2), q(p, 6.6)], { stroke: 'dim', w: 1.5 });
      const down = turn === 0 ? 1 : turn === 1 ? -1 : turn === 2 ? -1 : 1;
      const off = (5 + ((turn % 2 ? n[0] : n[1]) * down > 0 ? 3.4 : 1.2)) * u;
      g.text((a[0] + b[0]) / 2 + n[0] * off, (a[1] + b[1]) / 2 + n[1] * off, floor + 0.05, text, 2.7 * u, { fill: 'dim', turn, weight: 650 });
    };
    rule([0, oy], [L, oy], [0, sy], `${L} mm`, g.reads('x'));
    rule([ox, 0], [ox, W], [sx, 0], `${W} mm`, g.reads('y'));
  });
  const [ml, mt, mr, mb] = def.room ?? [0, 0, 0, 0];
  box = joinBox(box, { lo: [-ml, -mt, 0], hi: [L + mr, W + mb, 0] });
  return { core, copper, mask, silk, dim, lit, under, cable: lead, dims, empty, parts, outline, box, floor };
}
const made = new WeakMap<BoardDef, Promise<BoardShape>>();
/** Every shape of a board, built a little at a time and kept. */
export function shapeBoard(def: BoardDef): Promise<BoardShape> {
  let p = made.get(def);
  if (!p) made.set(def, (p = inSteps(build(def))));
  return p;
}
