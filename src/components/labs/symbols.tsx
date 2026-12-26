'use client';
import { useEffect, useRef } from 'react';
import { heatHex } from '@/lib/render/palette';
import type { P2 } from '@/lib/render/ink';
import { calm } from '@/lib/workbench/bench';
import { Line, Poly, Rect, Round } from './kit';

interface At { x: number; y: number; r?: number }
const at = ({ x, y, r = 0 }: At) => `translate(${x} ${y})${r ? ` rotate(${r})` : ''}`;

export const Wire = ({ p, seed = 3 }: { p: readonly P2[]; seed?: number }) => <Line p={p} seed={seed} className="wire" />;
export const Dot = ({ x, y }: At) => <circle cx={x} cy={y} r="3.4" className="solid" />;
/** Terminal a wire ends at. */
export const Pad = ({ x, y }: At) => <circle cx={x} cy={y} r="3.6" className="pad" />;
export const Res = ({ n = 44, ...p }: At & { n?: number }) => (
  <g transform={at(p)}><Line className="wire" seed={11} p={[[-n / 2, 0], ...[-7, 7, -7, 7, -7, 7].map((v, i): P2 => [-n / 2 + (n / 6) * (i + 0.5), v]), [n / 2, 0]]} /></g>
);
/** Two plates. The long one is positive and faces up at zero rotation. */
export const Cell = (p: At) => <g transform={at(p)}><Line className="wire" p={[[-13, -5], [13, -5]]} seed={5} /><Line className="wire thick" p={[[-7, 5], [7, 5]]} seed={6} /></g>;
export const Gnd = (p: At) => <g transform={at(p)}><Line className="wire" p={[[-11, 0], [11, 0]]} seed={7} /><Line className="wire" p={[[-7, 5], [7, 5]]} seed={8} /><Line className="wire" p={[[-3, 10], [3, 10]]} seed={9} /></g>;
/** Points right at zero rotation, 24 units long. */
export const Diode = ({ fill = 'none', ...p }: At & { fill?: string }) => (
  <g transform={at(p)}><Poly className="wire" p={[[-10, -10], [-10, 10], [10, 0]]} seed={12} fill={fill} /><Line className="wire" p={[[10, -11], [10, 11]]} seed={13} /><path className="wire" d="M-16 0h6M10 0h6" /></g>
);
export const Led = ({ hex, level, ...p }: At & { hex: string; level: number }) => (
  <g>
    {level > 0.02 && <g style={{ opacity: Math.min(1, level) }}><circle cx={p.x} cy={p.y} r="34" fill={hex} opacity=".2" /><circle cx={p.x} cy={p.y} r="21" fill={hex} opacity=".38" /></g>}
    <Diode {...p} fill={level > 0.02 ? hex : 'none'} />
    <g transform={at(p)}><path className="wire" d="M-2-15 5-24M5-24l-6 2M5-24l0 6M8-13l7-9M15-22l-6 2M15-22l0 6" /></g>
  </g>
);
export const Coil = ({ n = 48, ...p }: At & { n?: number }) => (
  <g transform={at(p)}><path className="wire" d={`M${-n / 2} 0${Array.from({ length: 4 }, () => `a${n / 8} ${n / 8} 0 0 1 ${n / 4} 0`).join('')}`} fill="none" /></g>
);
/** Collector up, emitter down, base to the left. */
export const Npn = (p: At) => (
  <g transform={at(p)}><Round x={2} y={0} r={17} className="wire" seed={14} /><path className="wire" d="M-24 0H-6M-6-10V10M-6-5 8-13V-24M-6 5 8 13V24" /><path className="solid" d="M8 13 0 12.4 3.8 6.6Z" /></g>
);
/** Drain up, source down, gate to the left. */
export const Nmos = (p: At) => (
  <g transform={at(p)}><Round x={2} y={0} r={17} className="wire" seed={15} /><path className="wire" d="M-24 8H-9V-9M-5-11V-5M-5-3V3M-5 5V11M-5-8H8V-24M-5 8H8V24M-5 0H8V8" /><path className="solid" d="M-4 0 3-3.6V3.6Z" /></g>
);
export const Motor = ({ on, ...p }: At & { on?: boolean }) => <g transform={at(p)}><Round x={0} y={0} r={16} className="wire" seed={16} fill={on ? 'var(--live-tint)' : 'none'} /><text y="5" textAnchor="middle" className="tag">M</text></g>;

/** Charge moving along a wire. The gap between dots is fixed, the speed follows the current. */
export function Flow({ p, amps, full = 0.02 }: { p: readonly P2[]; amps: number; full?: number }) {
  const ref = useRef<SVGPathElement>(null);
  const run = useRef<Animation>(null);
  const share = Math.sqrt(Math.abs(amps) / full);
  const rate = Math.min(4, 0.15 + 1.7 * share);
  useEffect(() => {
    if (calm()) return;
    const a = ref.current!.animate([{ strokeDashoffset: '0' }, { strokeDashoffset: '-16' }], { duration: 1000, iterations: Infinity });
    run.current = a;
    return () => a.cancel();
  }, []);
  useEffect(() => { run.current?.updatePlaybackRate(rate); }, [rate]);
  const q = amps < 0 ? [...p].reverse() : p;
  return <path ref={ref} className="flow" d={`M${q.map(([x, y]) => `${x} ${y}`).join('L')}`} style={{ opacity: Math.abs(amps) > full / 4000 ? 1 : 0 }} />;
}

export interface Row { name: string; out: number; heat: number; temp: number; outText: string; heatText: string }
/** Where the input power goes: delivered on the left, wasted on the right, both rows on one scale. */
export function Energy({ rows, y = 0 }: { rows: readonly Row[]; y?: number }) {
  const max = Math.max(0.001, ...rows.map((r) => r.out + r.heat));
  return (
    <g transform={`translate(0 ${y})`}>
      {rows.map((r, i) => {
        const a = (r.out / max) * 368, b = Math.max(3, (r.heat / max) * 368);
        const top = i * 74;
        const wide = a + b < 200;
        return (
          <g key={r.name} transform={`translate(6 ${top})`}>
            <text className="tag" y="12">{r.name}</text>
            {a > 1 && <Rect x={0} y={20} w={a} h={26} seed={20 + i} className="bar good" />}
            <Rect x={a} y={20} w={b} h={26} seed={24 + i} className="bar" fill={heatHex(r.temp)} />
            <text y="62" className="tick">{r.outText}</text>
            <text y="62" x={wide ? 368 : Math.max(a + b, 200)} className="tick" textAnchor="end">{r.heatText}</text>
          </g>
        );
      })}
    </g>
  );
}
/** One temperature scale with a marker per part and the limit drawn in. */
export function Temps({ y, list, limit }: { y: number; list: readonly { name: string; t: number }[]; limit: number }) {
  const X = (t: number) => 6 + ((Math.max(25, Math.min(175, t)) - 25) / 150) * 368;
  const low = Math.min(...list.map((m) => m.t));
  return (
    <g transform={`translate(0 ${y})`}>
      <defs><linearGradient id="hot">{[25, 50, 75, 100, 125, 150, 175].map((t) => <stop key={t} offset={(t - 25) / 150} stopColor={heatHex(t)} />)}</linearGradient></defs>
      <Rect x={6} y={0} w={368} h={8} seed={31} fill="url(#hot)" className="bar" />
      {[25, 50, 75, 100, 125, 150].map((t) => <text key={t} className="tick" x={X(t)} y={24} textAnchor={t === 25 ? 'start' : 'middle'}>{t === 25 ? '25 °C' : t}</text>)}
      <path className="wire bad" d={`M${X(limit)} -4V14`} />
      {list.map((m) => {
        // The cooler part is named on its left, the hotter one on its right, so the names never meet.
        const left = m.t === low ? X(m.t) > 90 : X(m.t) > 290;
        const up = m.t === low ? !left : left;
        return <g key={m.name} style={{ transform: `translate(${X(m.t)}px, 0px)` }} className="slide"><path className="solid" d="M0-1-5-10H5Z" /><text className="tag" x={up ? (left ? 5 : -5) : left ? -9 : 9} y={up ? -15 : -2} textAnchor={left ? 'end' : 'start'}>{m.name}</text></g>;
      })}
    </g>
  );
}
