'use client';
import { useEffect, useMemo, useState } from 'react';
import { EGG } from '@/lib/i18n/jokes';
import { fill } from '@/lib/i18n/types';
import { scorchMarks } from '@/lib/render/scorch';
import { note, useText, type Egg as Note } from '@/lib/workbench/state';
import { InkG } from '../bench/Ink';
import { Owl } from '../brand/Seals';
import { Icon } from '../ui/Icon';
import { T, Ticks } from '../ui/T';

const hush = () => note.set({ egg: null });
const STAR = Array.from({ length: 22 }, (_, k) => { const a = (k / 22) * Math.PI * 2; const r = k % 2 ? 17 : 25; return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join('L');
const SHARDS = ['red', 'steel', 'beige', 'yellow', 'steel', 'red', 'beige', 'orange'];

/** The burnt part from the board, close up: it blinks, smokes and has clearly seen things. */
export function Scorched({ n, boom }: { n: number; boom: boolean }) {
  const marks = useMemo(() => scorchMarks(14, (n % 9) + 1), [n]);
  return (
    <svg className="mug" viewBox="-27 -38 54 56" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {boom && <path className="bang" d={`M${STAR}Z`} />}
      {[-7, 1, 8].map((x, i) => <circle key={x} className="wisp" cx={x} cy={-20} r={3 + i * 0.7} style={{ animationDelay: `${0.5 + i * 0.55}s` }} />)}
      <g className="peek">
        <path className="legs" d="M-26 4h13M13 4h13" />
        <InkG marks={marks} />
        <g className="lids"><circle cx="-5.3" cy="-1.7" r="4.7" /><circle cx="5.3" cy="-1.7" r="4.7" /></g>
        <path className="brows" d="M-9.4-7.1-3-9M9.4-7.1 3-9" />
      </g>
      {boom && SHARDS.map((c, i) => { const a = -Math.PI * (0.08 + (i / (SHARDS.length - 1)) * 0.84); return <rect key={i} className="shard" x="-2.4" y="-1.3" width="4.8" height="2.6" rx=".8" fill={`var(--${c}-t)`} style={{ '--x': `${Math.round(Math.cos(a) * 58)}px`, '--y': `${Math.round(Math.sin(a) * 50)}px`, '--r': `${(i % 2 ? -1 : 1) * (200 + i * 70)}deg` } as React.CSSProperties} />; })}
    </svg>
  );
}
export default function Egg({ egg }: { egg: Note }) {
  const text = useText();
  const [held, hold] = useState(false);
  const ms = Math.max(8000, (egg.line.id.length + (egg.tip?.id.length ?? 0)) * 75);
  useEffect(() => {
    if (held) return;
    const id = setTimeout(hush, ms);
    return () => clearTimeout(id);
  }, [held, ms]);
  useEffect(() => {
    const shut = (e: KeyboardEvent) => { if (e.key === 'Escape') hush(); };
    addEventListener('keydown', shut);
    return () => removeEventListener('keydown', shut);
  }, []);
  return (
    <div className="note" onPointerEnter={() => hold(true)} onPointerLeave={() => hold(false)} onFocus={() => hold(true)} onBlur={() => hold(false)}>
      <div className="bubble">
        <p className="from"><T t={EGG.from} /></p>
        <p className="joke"><T t={egg.line} /></p>
        {egg.tip && <p className="cure"><b><T t={EGG.tip} /></b> <Ticks t={egg.tip} /></p>}
        {egg.count > 0 && <p className="toll"><T t={fill(EGG.count, { n: egg.count })} /></p>}
        <button type="button" aria-label={text(EGG.close)} title={text(EGG.close)} onClick={hush}><Icon n="close" size={18} /></button>
      </div>
      {egg.scorched ? <Scorched n={egg.n} boom={egg.count > 0} /> : <span className="mug peek"><Owl size={112} /></span>}
    </div>
  );
}
