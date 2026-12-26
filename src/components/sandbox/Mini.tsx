import type { Slab } from '@/lib/sandbox/board';
import { KIND, type Cat } from '@/lib/sandbox/catalog';
import { bodyOf, boardRect, extent, gripOf } from '@/lib/sandbox/table';
import type { SandboxPart } from '@/lib/storage/workspace';

const FILL: Record<Cat, string> = { board: 'act', light: 'yellow-t', sense: 'blue-t', climate: 'green-t', meter: 'blue-t', input: 'steel-t', move: 'steel-t', screen: 'black-l', basic: 'beige-t', power: 'black-l', logic: 'black-l', link: 'blue-t' };
/** The whole table from above at the size of a stamp: every part as its outline, every wire as a line. Bigger parts can carry their name. */
export function Mini({ parts, boards, names }: { parts: readonly SandboxPart[]; boards: readonly Slab[]; names?: (p: SandboxPart) => string }) {
  const b = { parts: [...parts], boards: [...boards] }, { lo, hi } = extent(b);
  return (
    <svg className="mini" viewBox={`${lo[0]} ${lo[1]} ${hi[0] - lo[0]} ${hi[1] - lo[1]}`} fill="none" aria-hidden="true">
      {boards.map((s) => { const r = boardRect(s), w = r.x1 - r.x0, h = r.y1 - r.y0; return <g key={s.n}><rect x={r.x0} y={r.y0} width={w} height={h} rx="1.6" /><path className="gap" d={s.turn % 2 ? `M${(r.x0 + r.x1) / 2} ${r.y0 + 1}V${r.y1 - 1}` : `M${r.x0 + 1} ${(r.y0 + r.y1) / 2}H${r.x1 - 1}`} /></g>; })}
      {parts.map((p) => { const r = p.kind === 'wire' ? null : bodyOf(p, boards); return r && <rect key={p.id} className="body" x={r.x0} y={r.y0} width={r.x1 - r.x0} height={r.y1 - r.y0} rx=".8" style={{ fill: `var(--${p.kind === 'led' ? `${p.v.color}-t` : FILL[KIND[p.kind].cat]})` }} />; })}
      {parts.map((p) => { if (p.kind !== 'wire') return null; const [a, c] = p.at.map((h) => gripOf(h, b)); return a && c && <path key={p.id} className="strand" d={`M${a.at[0]} ${a.at[1]}L${c.at[0]} ${c.at[1]}`} style={{ stroke: `var(--${p.v.color}-t)` }} />; })}
      {names && parts.map((p) => {
        const r = p.kind === 'wire' ? null : bodyOf(p, boards);
        if (!r) return null;
        const w = r.x1 - r.x0, h = r.y1 - r.y0, long = Math.max(w, h), x = (r.x0 + r.x1) / 2, y = (r.y0 + r.y1) / 2, name = names(p);
        return long >= 14 && <text key={p.id} x={x} y={y} fontSize={Math.min(5.4, long / (name.length * 0.6))} transform={h > w ? `rotate(-90 ${x} ${y})` : undefined}>{name}</text>;
      })}
    </svg>
  );
}
