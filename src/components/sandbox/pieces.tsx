'use client';
import type { P2 } from '@/lib/render/iso';
import '@/app/fx.css';

export const path = (p: readonly P2[], closed = true) => `M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}${closed ? 'Z' : ''}`;

const ray = (x: number, y: number, r: number, n: number, from: number, to: (i: number) => number) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + 0.3; const [c, s] = [Math.cos(a), Math.sin(a)]; return `M${(x + c * r * from).toFixed(1)} ${(y + s * r * from).toFixed(1)}L${(x + c * r * to(i)).toFixed(1)} ${(y + s * r * to(i)).toFixed(1)}`; }).join('');
/** Light the way a pen draws it: washes of colour, then short strokes leaving the lens. */
export function Lamp({ x, y, r, hex, level }: { x: number; y: number; r: number; hex: string; level: number }) {
  const R = Math.max(r, 9);
  return (
    <g className="glow" style={{ opacity: level }}>
      <circle cx={x} cy={y} r={R * 2.6} fill={hex} opacity=".16" /><circle cx={x} cy={y} r={R * 1.6} fill={hex} opacity=".3" /><circle cx={x} cy={y} r={R * 0.85} fill={hex} opacity=".75" />
      <path d={ray(x, y, R, 10, 1.75, (i) => (i % 2 ? 2.5 : 2.9))} stroke={hex} strokeWidth="2.6" strokeLinecap="round" />
    </g>
  );
}
/** Soldering iron with its tip at the origin. */
export const IronShape = () => <><path className="puff" d="M-1-8c-5-7 4-10-1-18M5-10c-4-6 4-9 0-16" /><path className="tip" d="M0 0 13-17 21-10Z" /><path className="barrel" d="M12-18 48-56 60-45 21-9Z" /><path className="grip" d="M44-60 84-96 102-78 64-41Z" /></>;
