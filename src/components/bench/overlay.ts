import { useEffect, useRef } from 'react';
import type { Space } from '@/lib/solid/space';

/** Runs `f` after every frame of a scene, so page elements can sit on top of it. */
export function useAfter(sc: { space: Space }, f: (s: Space) => void) {
  const last = useRef(f);
  useEffect(() => { last.current = f; sc.space.wake(); });
  useEffect(() => { const go = (s: Space) => last.current(s); sc.space.after.add(go); return () => void sc.space.after.delete(go); }, [sc]);
}
export const put = (el: HTMLElement | null, x: number, y: number) => { if (el) el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };

/** Heights moved apart until no two are closer than `gap`, staying between `lo` and `hi`. Sorted from top to bottom. */
export function apart(ys: readonly number[], gap: number, lo: number, hi: number): number[] {
  const y = [...ys];
  for (let k = 0; k < 24; k++) for (let i = 1; i < y.length; i++) { const d = gap - (y[i] - y[i - 1]); if (d > 0) { y[i - 1] -= d / 2; y[i] += d / 2; } }
  y.forEach((v, i) => { y[i] = Math.max(v, i ? y[i - 1] + gap : lo); });
  for (let i = y.length - 1; i >= 0; i--) y[i] = Math.min(y[i], i === y.length - 1 ? hi : y[i + 1] - gap);
  return y;
}
/** Names beside the layers they belong to. Crowded names spread out, and their short line leans back to the layer. */
export function fan(box: HTMLElement | null, at: readonly (readonly number[] | undefined)[], sp: Space) {
  const rows = [...(box?.children ?? [])].flatMap((k, i) => { const p = at[i], tag = k.firstElementChild as HTMLElement | null; return p && tag ? [{ el: k as HTMLElement, tag, x: p[0], y: p[1] }] : []; }).sort((a, b) => a.y - b.y);
  if (!rows.length) return;
  const h = rows[0].tag.offsetHeight + 5, to = apart(rows.map((r) => r.y), h, h / 2 + 4, sp.h - h / 2 - 4);
  // The zoom buttons stand at the top on a phone and at the bottom elsewhere. A name on their height stops in front of them.
  const from = box!.getBoundingClientRect(), zoom = box!.closest('.stage')?.querySelector('.zoom')?.getBoundingClientRect();
  rows.forEach(({ el, tag, x, y }, i) => {
    const edge = zoom && to[i] + h / 2 > zoom.top - from.top && to[i] - h / 2 < zoom.bottom - from.top ? 22 + sp.w - (zoom.left - from.left) : 22;
    const left = Math.max(4, Math.min(x, sp.w - tag.offsetWidth - edge)), run = left + 16 - x, dy = to[i] - y;
    put(el, left, to[i]);
    tag.style.setProperty('--len', `${run > 0 ? Math.hypot(run, dy).toFixed(1) : 0}px`);
    tag.style.setProperty('--lean', `${Math.atan2(dy, Math.max(1, run)).toFixed(3)}rad`);
  });
}
