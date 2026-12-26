'use client';
import { useEffect, useRef } from 'react';
import { ws } from '@/lib/workbench/state';

export type Paint = (g: CanvasRenderingContext2D, w: number, h: number, ink: (name: string) => string) => void;

/**
 * A sharp canvas that repaints when a source changes, at most once per frame,
 * and never while it is off screen.
 */
export function useCanvas(paint: Paint, sources: readonly ((f: () => void) => () => void)[]) {
  const ref = useRef<HTMLCanvasElement>(null);
  const draw = useRef(paint);
  const poke = useRef<() => void>(() => {});
  useEffect(() => { draw.current = paint; poke.current(); });
  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext('2d')!;
    let raf = 0, seen = false, stale = true;
    const run = () => {
      raf = 0;
      if (!seen) return;
      stale = false;
      const w = c.clientWidth, h = c.clientHeight;
      const d = Math.min(3, devicePixelRatio || 1);
      if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, w, h);
      g.lineJoin = 'round'; g.lineCap = 'round';
      const css = getComputedStyle(c);
      draw.current(g, w, h, (n) => css.getPropertyValue(n).trim());
    };
    const ask = () => { stale = true; if (!raf && seen) raf = requestAnimationFrame(run); };
    poke.current = ask;
    const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && stale) ask(); });
    const size = new ResizeObserver(ask);
    view.observe(c); size.observe(c);
    const off = [...sources.map((s) => s(ask)), ws.sub(ask)];
    return () => { view.disconnect(); size.disconnect(); off.forEach((f) => f()); cancelAnimationFrame(raf); poke.current = () => {}; };
    // Sources are module-level stores and never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ref;
}
/** Round numbers for an axis that has to cover lo to hi. */
export function ticks(lo: number, hi: number, want = 4): number[] {
  const raw = (hi - lo || 1) / want;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw * 0.999)!;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-6; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}
