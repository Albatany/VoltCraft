'use client';
import { useEffect, useMemo, useRef, type KeyboardEvent, type PointerEvent, type ReactNode, type SVGProps } from 'react';
import { curvePath, linePath, polyPath, type P2 } from '@/lib/render/ink';
import { calm } from '@/lib/workbench/bench';
import { useLive, useWs, type Live } from '@/lib/workbench/state';

/** Live values as a small object that only changes when one of them does. */
export function usePick<T>(pick: (l: Live) => T): T {
  const s = useLive((l) => JSON.stringify(pick(l)));
  return useMemo(() => JSON.parse(s) as T, [s]);
}
/** Labs follow the wobble slider in steps, which is as fine as small drawings need. */
export const useK = () => useWs((w) => Math.round(w.wobble / 10) / 10);
type Shape = Omit<SVGProps<SVGPathElement>, 'd'> & { p: readonly P2[]; seed?: number };

export function Line({ p, seed = 1, over = 0, closed = false, ...rest }: Shape & { over?: number; closed?: boolean }) {
  return <path d={linePath(p, seed, useK(), over, closed)} fill="none" {...rest} />;
}
export const Poly = ({ p, seed = 1, ...rest }: Shape) => <path d={polyPath(p, seed, useK())} {...rest} />;
export const Curve = ({ p, seed = 1, closed = false, ...rest }: Shape & { closed?: boolean }) => <path d={curvePath(p, seed, useK(), closed)} fill="none" {...rest} />;
export const Rect = ({ x, y, w, h, seed = 1, ...rest }: Omit<Shape, 'p' | 'x' | 'y'> & { x: number; y: number; w: number; h: number }) => (
  <Poly p={[[x, y], [x + w, y], [x + w, y + h], [x, y + h]]} seed={seed} {...rest} />
);
export const Round = ({ x, y, r, ry = r, seed = 1, ...rest }: Omit<Shape, 'p' | 'x' | 'y' | 'r' | 'ry'> & { x: number; y: number; r: number; ry?: number }) => (
  <Curve closed p={Array.from({ length: 14 }, (_, i): P2 => [x + Math.cos((i / 14) * Math.PI * 2) * r, y + Math.sin((i / 14) * Math.PI * 2) * ry])} seed={seed} {...rest} />
);
/** Exact data line, never wobbled: a measurement is not a sketch. */
export const Data = ({ p, ...rest }: Omit<Shape, 'seed'>) => <path d={`M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`} fill="none" {...rest} />;

/** One lab drawing. Text inside is sized for a 380-unit sheet. */
export function Sheet({ h, w = 380, label, children, ...rest }: { h: number; w?: number; label: string; children: ReactNode } & Omit<SVGProps<SVGSVGElement>, 'label'>) {
  return <svg className="labdraw" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} {...rest}>{children}</svg>;
}

export interface Scale { X: (v: number) => number; Y: (v: number) => number }
/** Plot area with axes. `children` receives the scales. */
export function Axes({ x, y, w, h, xs, ys, xt = [], yt = [], xl, yl, children }: {
  x: number; y: number; w: number; h: number; xs: readonly [number, number]; ys: readonly [number, number];
  xt?: readonly (readonly [number, string])[]; yt?: readonly (readonly [number, string])[]; xl?: ReactNode; yl?: ReactNode; children: (s: Scale) => ReactNode;
}) {
  const s: Scale = { X: (v) => x + ((v - xs[0]) / (xs[1] - xs[0])) * w, Y: (v) => y + h - ((v - ys[0]) / (ys[1] - ys[0])) * h };
  return (
    <g>
      {yt.map(([v, t]) => <g key={`y${v}`}><path className="rule" d={`M${x} ${s.Y(v).toFixed(1)}h${w}`} /><text className="tick" x={x - 6} y={s.Y(v) + 4} textAnchor="end">{t}</text></g>)}
      {xt.map(([v, t]) => <g key={`x${v}`}><path className="rule" d={`M${s.X(v).toFixed(1)} ${y}v${h}`} /><text className="tick" x={s.X(v)} y={y + h + 15} textAnchor="middle">{t}</text></g>)}
      <Line p={[[x, y - 3], [x, y + h], [x + w + 3, y + h]]} className="axis" over={0.6} seed={x + y} />
      {yl && <text className="tick" x={x + 5} y={y + 5}>{yl}</text>}
      {xl && <text className="tick" x={x + w} y={y + h - 6} textAnchor="end">{xl}</text>}
      {children(s)}
    </g>
  );
}

/** Turns its children about (x, y) at `rps`, easing towards a new speed with time constant `tau` seconds. */
export function Turning({ x, y, rps, tau, children }: { x: number; y: number; rps: number; tau: number; children: ReactNode }) {
  const ref = useRef<SVGGElement>(null);
  const run = useRef<Animation>(null);
  const now = useRef(0);
  useEffect(() => {
    if (calm()) return;
    const a = ref.current!.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 1000, iterations: Infinity });
    a.playbackRate = 0;
    // Room to run backwards from the start.
    a.currentTime = 1e6;
    run.current = a;
    return () => a.cancel();
  }, []);
  useEffect(() => {
    let raf = 0, at = performance.now();
    const step = (t: number) => {
      const v = rps + (now.current - rps) * Math.exp(-(t - at) / 1000 / tau);
      at = t;
      now.current = Math.abs(v - rps) < 0.004 ? rps : v;
      run.current?.updatePlaybackRate(now.current);
      if (now.current !== rps) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [rps, tau]);
  return <g ref={ref} style={{ transformOrigin: `${x}px ${y}px` }}>{children}</g>;
}

/** Drags inside an SVG in its own units. Every handle also takes the arrow keys. */
export function useDrag(move: (x: number, y: number) => void) {
  const on = useRef(false);
  const at = (e: PointerEvent<SVGElement>) => {
    const svg = e.currentTarget.ownerSVGElement ?? (e.currentTarget as unknown as SVGSVGElement);
    const m = svg.getScreenCTM();
    if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    move(p.x, p.y);
  };
  return {
    onPointerDown: (e: PointerEvent<SVGElement>) => { on.current = true; e.currentTarget.setPointerCapture(e.pointerId); at(e); },
    onPointerMove: (e: PointerEvent<SVGElement>) => { if (on.current) at(e); },
    onPointerUp: () => { on.current = false; },
    onPointerCancel: () => { on.current = false; },
  };
}
/** Makes a drawn handle behave as a slider for keyboards and screen readers. */
export const slider = (o: { label: string; value: number; min: number; max: number; step: number; text?: string; set: (v: number) => void }) => ({
  role: 'slider', tabIndex: 0, 'aria-label': o.label, 'aria-valuemin': o.min, 'aria-valuemax': o.max, 'aria-valuenow': Number(o.value.toFixed(3)), 'aria-valuetext': o.text,
  onKeyDown: (e: KeyboardEvent) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (d === undefined && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    o.set(e.key === 'Home' ? o.min : e.key === 'End' ? o.max : Math.max(o.min, Math.min(o.max, o.value + d! * o.step)));
  },
});
/** Square wave between two levels. */
export function useWave(duty: number, periods: number, s: Scale, period: number, hi: number, lo = 0): P2[] {
  return useMemo(() => {
    const p: P2[] = [];
    for (let i = 0; i < periods; i++) {
      const t = i * period;
      if (duty > 0) p.push([s.X(t), s.Y(hi)], [s.X(t + duty * period), s.Y(hi)]);
      if (duty < 1) p.push([s.X(t + duty * period), s.Y(lo)], [s.X(t + period), s.Y(lo)]);
    }
    return p;
    // The scale is rebuilt every render but only depends on constants.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duty, periods, period, hi, lo]);
}
