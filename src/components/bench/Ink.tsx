'use client';
import { memo, useEffect, useMemo, useRef, type CSSProperties, type ReactNode, type SVGProps } from 'react';
import { bounds, inkMarks, type Mark } from '@/lib/render/iso';
import { liveMarkup } from '@/lib/render/svg';
import { ws } from '@/lib/workbench/state';

/** Every group of lines on screen, with the wobble it was last drawn at. */
const drawn = new Map<SVGGElement, { marks: readonly Mark[]; k: number }>();
const now = () => ws.get().wobble / 100;
let raf = 0;

/** Redraws lines at the current wobble, a few milliseconds per frame, so the slider never stutters. */
function reink() {
  raf = 0;
  const k = now();
  const t = performance.now();
  for (const [g, job] of drawn) {
    if (job.k === k) continue;
    const out = inkMarks(job.marks, k);
    if (out.length === g.children.length) out.forEach((o, i) => { if ('d' in o) g.children[i].setAttribute('d', o.d); });
    else g.innerHTML = liveMarkup(job.marks, k);
    job.k = k;
    if (performance.now() - t > 7) { raf = requestAnimationFrame(reink); return; }
  }
}
let watching = false;
function watch() {
  if (watching) return;
  watching = true;
  let last = now();
  ws.sub(() => { const k = now(); if (k !== last) { last = k; if (!raf) raf = requestAnimationFrame(reink); } });
}

export type Frame = readonly [number, number, number, number];
export const place = ([x, y, w, h]: Frame, v: Frame): CSSProperties => ({
  left: `${(((x - v[0]) / v[2]) * 100).toFixed(3)}%`, top: `${(((y - v[1]) / v[3]) * 100).toFixed(3)}%`,
  width: `${((w / v[2]) * 100).toFixed(3)}%`, height: `${((h / v[3]) * 100).toFixed(3)}%`,
});
const PAD = 7;
export function frameOf(marks: readonly Mark[]): Frame {
  const [a, b, c, d] = bounds(marks).map(Math.round);
  return Number.isFinite(a) ? [a - PAD, b - PAD, c - a + PAD * 2, d - b + PAD * 2] : [0, 0, 1, 1];
}

/** Lines of ink as a group inside someone else's drawing. */
export const InkG = memo(function InkG({ marks, ...rest }: { marks: readonly Mark[] } & Omit<SVGProps<SVGGElement>, 'ref' | 'dangerouslySetInnerHTML'>) {
  const g = useRef<SVGGElement>(null);
  const html = useMemo(() => ({ __html: liveMarkup(marks, now()) }), [marks]);
  useEffect(() => {
    const el = g.current!;
    drawn.set(el, { marks, k: now() });
    watch();
    return () => void drawn.delete(el);
  }, [marks, html]);
  return <g {...rest} ref={g} dangerouslySetInnerHTML={html} />;
});
/** One sheet of ink, positioned inside the plate. `frame` stays put while a moving part redraws. */
export const Ink = memo(function Ink({ marks, view, frame, className, style, children }: { marks: readonly Mark[]; view: Frame; frame?: Frame; className?: string; style?: CSSProperties; children?: ReactNode }) {
  const f = useMemo(() => frame ?? frameOf(marks), [frame, marks]);
  return (
    <svg className={`ink ${className ?? ''}`} fill="none" viewBox={f.join(' ')} style={{ ...place(f, view), ...style }} aria-hidden="true">
      <InkG marks={marks} />
      {children}
    </svg>
  );
});
