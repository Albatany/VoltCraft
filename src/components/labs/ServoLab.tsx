'use client';
import { useState } from 'react';
import { pose } from '@/lib/curriculum/figures/pca9685';
import type { Figure } from '@/lib/curriculum/types';
import { LAB } from '@/lib/i18n/labs';
import { fill, type L10n } from '@/lib/i18n/types';
import { pcaCount, servoUs } from '@/lib/physics/models';
import type { P2 } from '@/lib/render/ink';
import { useLabs, useText } from '@/lib/workbench/state';
import { T } from '../ui/T';
import { Data, Line, Poly, Round, Sheet, usePick } from './kit';

const rad = Math.PI / 180;
const NAMES = ['s0', 's1', 's2'] as const;
const hex = (v: number) => `0x${v.toString(16).toUpperCase().padStart(2, '0')}`;

/** Clock and data lines for three bytes, nine clocks each. The chip answers on the ninth. */
function Bytes({ y, bytes, names, first, last }: { y: number; bytes: readonly number[]; names: readonly L10n[]; first: boolean; last: boolean }) {
  const text = useText();
  const X0 = 30, W = 12.1;
  const x = (b: number, k: number) => X0 + (b * 9 + k) * W + b * 4;
  const scl: P2[] = first ? [[X0 - 14, y], [X0 - 3, y], [X0 - 3, y + 16]] : [[X0 - 14, y + 16]];
  const sda: P2[] = first ? [[X0 - 14, y + 26], [X0 - 8, y + 26], [X0 - 8, y + 42]] : [[X0 - 14, y + 42]];
  const acks: P2[][] = [];
  let was = sda[sda.length - 1][1];
  bytes.forEach((v, b) => {
    for (let k = 0; k < 9; k++) {
      const a = x(b, k);
      scl.push([a + W * 0.3, y + 16], [a + W * 0.3, y], [a + W * 0.8, y], [a + W * 0.8, y + 16]);
      const level = k === 8 ? y + 42 : (v >> (7 - k)) & 1 ? y + 26 : y + 42;
      sda.push([a, was], [a, level], [a + W, level]);
      was = level;
      if (k === 8) acks.push([[a, y + 42], [a + W, y + 42]]);
    }
  });
  const end = x(2, 9);
  if (last) { scl.push([end + 5, y + 16], [end + 5, y], [end + 14, y]); sda.push([end + 9, y + 42], [end + 9, y + 26], [end + 14, y + 26]); }
  return (
    <g>
      <text className="tick" x={0} y={y + 11}>C</text><text className="tick" x={0} y={y + 38}>D</text>
      {bytes.map((v, b) => <g key={b}><path className="rule" d={`M${x(b, 8)} ${y - 4}V${y + 46}`} /><text className="tick" x={x(b, 4)} y={y + 59} textAnchor="middle">{text(names[b])}</text><text className="tag" x={x(b, 4)} y={y + 74} textAnchor="middle">{hex(v)}</text><text className="tick" x={x(b, 8) + W / 2} y={y + 59} textAnchor="middle">ACK</text></g>)}
      <Data p={scl} className="data p8" /><Data p={sda} className="data p1" />
      {acks.map((p, i) => <Data key={i} p={p} className="data p3 bold" />)}
    </g>
  );
}

export function ServoLab({ fig }: { fig: Figure }) {
  const text = useText();
  const lab = useLabs(fig);
  const [ch, setCh] = useState(0);
  const deg = usePick((l) => pose({ lab, hw: l.hw }).map((v) => Math.round(v)));
  const [base, shoulder, elbow] = deg;
  const A = { x: 102, y: 118 };
  const t1 = shoulder * rad, t2 = (shoulder + elbow - 180) * rad;
  const E = { x: A.x + Math.cos(t1) * 56, y: A.y - Math.sin(t1) * 56 };
  const link = (len: number) => [[0, -7], [len, -5], [len, 5], [0, 7]] as P2[];
  const count = pcaCount(servoUs(deg[ch]));
  const reg = 0x06 + 4 * ch;
  return (
    <>
      <Sheet h={286} label={text(fill(LAB.armView, { a: base, b: shoulder, c: elbow }))}>
        <Line p={[[0, 172], [210, 172]]} className="wire" seed={1} />
        <Poly p={[[74, 172], [84, 132], [120, 132], [130, 172]]} className="wire" fill="var(--sheet)" seed={2} />
        <g className="arm" style={{ transform: `translate(${E.x}px, ${E.y}px) rotate(${-t2 / rad}deg)` }}>
          <Poly p={link(44)} className="wire" fill="var(--sheet)" seed={4} />
          <path className="wire" d="M44-5 56-10 62-5M44 5 56 10 62 5" />
        </g>
        <g className="arm" style={{ transform: `translate(${A.x}px, ${A.y}px) rotate(${-shoulder}deg)` }}>
          <Poly p={link(56)} className="wire" fill="var(--tint)" seed={3} />
          <Round x={56} y={0} r={7} className="wire" fill="var(--sheet)" seed={5} />
        </g>
        <Round x={A.x} y={A.y} r={10} className="wire" fill="var(--sheet)" seed={6} />
        <g transform="translate(300 74)">
          <path className="wire" d="M-46 0A46 46 0 0 1 46 0" /><Line p={[[-52, 0], [52, 0]]} className="wire" seed={7} />
          {[0, 45, 90, 135, 180].map((d) => <path key={d} className="wire" d={`M${Math.cos(d * rad) * 46} ${-Math.sin(d * rad) * 46}L${Math.cos(d * rad) * 39} ${-Math.sin(d * rad) * 39}`} />)}
          <g className="arm" style={{ transform: `rotate(${-base}deg)` }}><path className="solid" d="M0-5 38-1.5V1.5L0 5Z" /></g><circle r="5" className="pad" />
          <text className="tick" x={52} y={15} textAnchor="middle">0°</text><text className="tick" x={-50} y={15} textAnchor="middle">180°</text>
        </g>
        {NAMES.map((n, i) => {
          const c = fig.controls.find((x) => x.id === n)!;
          return <text key={n} className="tick" x={230} y={118 + i * 18}><tspan>{text(c.label)}</tspan><tspan className="tag" x={378} textAnchor="end">{deg[i]}°</tspan></text>;
        })}
        <text className="tick" x={0} y={196}>{text(LAB.pulses)}</text>
        {deg.map((d, i) => {
          const y = 204 + i * 20, w = (servoUs(d) / 20000) * 346;
          return <g key={i}><text className="tick" x={0} y={y + 14}>{i}</text><Data p={[[16, y + 15], [20, y + 15], [20, y + 3], [20 + w, y + 3], [20 + w, y + 15], [366, y + 15]]} className={`data p${i + 1}`} /><text className="tick" x={28 + w} y={y + 11}>{Math.round(servoUs(d))} μs</text></g>;
        })}
        <text className="tick" x={20} y={280} textAnchor="middle">0</text><text className="tick" x={193} y={280} textAnchor="middle">10</text><text className="tick" x={366} y={280} textAnchor="end">20 ms</text>
      </Sheet>
      <div className="field" role="group" aria-label={text(LAB.channel)}>
        <span><T t={fill(LAB.bus, { n: ch })} /></span>
        <div className="seg">{[0, 1, 2].map((n) => <button key={n} type="button" aria-pressed={n === ch} aria-label={`${text(LAB.channel)} ${n}`} onClick={() => setCh(n)}>{n}</button>)}</div>
      </div>
      <Sheet h={176} label={text(fill(LAB.busView, { n: 6 }))}>
        <Bytes y={6} first last={false} bytes={[0x80, reg, 0]} names={[LAB.bytes.addr, LAB.bytes.reg, LAB.bytes.onL]} />
        <Bytes y={98} first={false} last bytes={[0, count & 255, count >> 8]} names={[LAB.bytes.onH, LAB.bytes.offL, LAB.bytes.offH]} />
      </Sheet>
    </>
  );
}
