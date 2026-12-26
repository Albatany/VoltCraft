'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { COMPARE as C } from '@/lib/i18n/compare';
import { fill, L } from '@/lib/i18n/types';
import { defaults, KIND } from '@/lib/sandbox/catalog';
import { bodyOf, sizeOn } from '@/lib/sandbox/table';
import type { SandboxPart } from '@/lib/storage/workspace';
import { useText } from '@/lib/workbench/state';
import { PosedTable, type Pose } from '../demo/posed';
import { Mini } from '../sandbox/Mini';
import { T } from '../ui/T';

/** The parts in a row with their front edges on one line, as somebody would lay them down to compare them. */
function lined(ids: readonly string[]): SandboxPart[] {
  const size = ids.map((kind) => sizeOn({ kind, v: defaults(KIND[kind]) }, 0)), gap = Math.max(7, Math.max(...size.map(([w]) => w)) * 0.16), wide = size.reduce((s, [w]) => s + w, gap * (ids.length - 1));
  let x = -wide / 2;
  return ids.map((kind, i) => { const [w, d] = size[i], at = x + w / 2; x += w + gap; return { id: kind, kind, at: [], on: [at, -d / 2, 0], v: defaults(KIND[kind]) }; });
}
/** Two or three parts on one table, at the same scale. */
export default function Scale({ ids }: { ids: readonly string[] }) {
  const text = useText(), el = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), tags = useRef<HTMLDivElement>(null);
  const [table, setTable] = useState<PosedTable | null>(null);
  const [flat, setFlat] = useState(false);
  const parts = useMemo(() => lined(ids), [ids]);
  useEffect(() => {
    let mine: PosedTable | null = null, gone = false;
    const font = getComputedStyle(document.body).fontFamily;
    void document.fonts.ready.then(() => {
      if (gone) return;
      try { mine = new PosedTable(el.current!, canvas.current!, font, true); setTable(mine); } catch { setFlat(true); }
    });
    return () => { gone = true; mine?.destroy(); };
  }, []);
  useEffect(() => { const pose: Pose = { parts, boards: [], shoot: { yaw: -0.34, pitch: 0.72, gap: 3, most: 20, keep: [0, 0.02, 0, 0.12], ms: 520 } }; table?.show(pose, false, false); }, [table, parts]);
  // The names stand in front of their parts and follow them around.
  useEffect(() => {
    if (!table) return;
    const put = () => {
      const { w: W, h: H } = table.space, laid: { x: number; y: number; w: number }[] = [];
      const want = parts.flatMap((p, i) => {
        const b = bodyOf(p, []), tag = tags.current?.children[i] as HTMLElement | undefined;
        if (!b || !tag) return [];
        const all = ([[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]] as const).map(([x, y]) => table.space.screen([x, y, 0])), w = (tag.firstElementChild as HTMLElement).offsetWidth / 2;
        return [{ tag, w, x: Math.max(w + 6, Math.min(W - w - 6, all.reduce((s, q) => s + q[0], 0) / 4)), y: Math.max(...all.map((q) => q[1])) + 6 }];
      }).sort((a, b) => a.y - b.y);
      // Small parts stand close together, so a name that would cover another one moves down a line.
      for (const t of want) {
        for (const o of laid) if (Math.abs(o.x - t.x) < o.w + t.w + 4 && Math.abs(o.y - t.y) < 26) t.y = o.y + 26;
        laid.push(t);
        t.tag.style.transform = `translate(${t.x.toFixed(1)}px, ${Math.min(H - 26, t.y).toFixed(1)}px)`;
      }
    };
    table.space.after.add(put);
    table.space.wake();
    return () => void table.space.after.delete(put);
  }, [table, parts]);
  const names = ids.map((id) => KIND[id].name);
  return (
    <div ref={el} className="cmp-table" role="img" aria-label={text(fill(C.scene, { parts: L(names.map((n) => n.id).join(', '), names.map((n) => n.en).join(', ')) }))}>
      {flat ? <Mini parts={parts} boards={[]} /> : <canvas ref={canvas} />}
      {!flat && <div ref={tags} className="cmp-tags" aria-hidden="true" data-on={table !== null || undefined}>{parts.map((p) => <span key={p.id}><b><T t={KIND[p.kind].name} /></b></span>)}</div>}
    </div>
  );
}
