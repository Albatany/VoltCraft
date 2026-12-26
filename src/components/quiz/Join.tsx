'use client';
import { useLayoutEffect, useRef, useState, type PointerEvent as Pointed } from 'react';
import { gpio } from '@/lib/chips';
import { QUIZ as Q } from '@/lib/i18n/quiz';
import { fill } from '@/lib/i18n/types';
import { legsOf } from '@/lib/quiz/practice';
import type { Joins } from '@/lib/quiz/types';
import { label } from '@/lib/sandbox/board';
import { KIND } from '@/lib/sandbox/catalog';
import { useText } from '@/lib/workbench/state';
import { Thumb } from '../sandbox/Thumb';
import { T } from '../ui/T';
import type { Playing } from './Round';

const HUES = ['--w1', '--w2', '--w3', '--w4', '--w5', '--w6'];
type At = Readonly<Record<string, readonly [number, number]>>;
/** The legs of a part above, the pins of a board below, and wires in between. */
export function Join({ q, help, over, solve, at, onAnswer }: Playing<'wires', Joins>) {
  const text = useText(), legs = legsOf(q.part);
  const [mine, setMine] = useState<Joins>(q.start);
  const [leg, setLeg] = useState<string | null>(null);
  const [end, setEnd] = useState<readonly [number, number] | null>(null);
  const [spots, setSpots] = useState<At>({});
  const box = useRef<HTMLDivElement>(null), from = useRef<{ leg: string; x: number; y: number; on: boolean } | null>(null), quiet = useRef(false);
  const set = (j: Joins) => { setMine(j); onAnswer(legs.every((l) => j[l]) ? j : null); };
  const [aided, setAided] = useState(false);
  if (help && !aided && !over) { setAided(true); const l = legs.find((x) => mine[x] !== q.solve[x] && (gpio(q.mcu, q.solve[x]) === null || !Object.values(mine).includes(q.solve[x]))) ?? legs[0], j = { ...mine, [l]: q.solve[l] }; setMine(j); queueMicrotask(() => onAnswer(legs.every((x) => j[x]) ? j : null)); }
  // A table that is wired already can be checked at once.
  useLayoutEffect(() => {
    if (legs.every((l) => q.start[l])) onAnswer(q.start);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the question appears
  }, []);
  // Where the pads are, measured again whenever the box changes its width.
  useLayoutEffect(() => {
    const look = () => { const b = box.current!.getBoundingClientRect(), o: Record<string, readonly [number, number]> = {}; for (const el of box.current!.querySelectorAll<HTMLElement>('[data-pad]')) { const r = el.querySelector('i')!.getBoundingClientRect(); o[el.dataset.pad!] = [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2]; } setSpots(o); };
    const watch = new ResizeObserver(look);
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const now = solve ? q.solve : mine;
  const hue = (l: string) => { const base = now[l]?.split('~')[0]; return base === 'GND' ? '--wg' : /^(5V|3V3)$/.test(base ?? '') ? '--wr' : HUES[legs.filter((x) => gpio(q.mcu, now[x] ?? '') !== null || x === l).indexOf(l) % HUES.length]; };
  const line = (a: readonly [number, number], b: readonly [number, number]) => { const h = Math.max(24, Math.abs(b[1] - a[1]) * 0.45); return `M${a[0]} ${a[1]}C${a[0]} ${a[1] + h} ${b[0]} ${b[1] - h} ${b[0]} ${b[1]}`; };
  const onLeg = (l: string) => { if (quiet.current) return; if (leg === l) { const j: Record<string, string> = { ...mine }; delete j[l]; set(j); setLeg(null); } else setLeg(l); };
  const onPin = (p: string) => {
    if (quiet.current) return;
    const l = leg ?? legs.find((x) => !mine[x]);
    if (l) { set({ ...mine, [l]: p }); setLeg(null); }
  };
  const local = (e: Pointed) => { const b = box.current!.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] as const; };
  const pull = (l: string) => ({
    // The leg keeps the pointer from the start, or a quick pull would be taken over by the leg next to it.
    onPointerDown: (e: Pointed<HTMLElement>) => { if (over || e.button) return; from.current = { leg: l, x: e.clientX, y: e.clientY, on: false }; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: Pointed<HTMLElement>) => { const f = from.current; if (!f) return; if (!f.on && Math.hypot(e.clientX - f.x, e.clientY - f.y) > 7) { f.on = true; setLeg(l); } if (f.on) setEnd(local(e)); },
    onPointerUp: (e: Pointed<HTMLElement>) => { const f = from.current; from.current = null; setEnd(null); if (!f?.on) return; quiet.current = true; setTimeout(() => { quiet.current = false; }); const to = document.elementsFromPoint(e.clientX, e.clientY).find((x) => (x as HTMLElement).dataset.pin !== undefined) as HTMLElement | undefined; if (to) set({ ...mine, [l]: to.dataset.pin! }); setLeg(null); },
    onPointerCancel: () => { from.current = null; setEnd(null); setLeg(null); },
  });
  return (
    <>
      {!over && <p className="how-to"><T t={Q.wiresHow} /></p>}
      <div ref={box} className="join" data-picking={leg !== null || undefined}>
        <div className="unit">
          <Thumb id={q.part} />
          <ul aria-label={text(fill(Q.legs, { part: KIND[q.part].name }))}>
            {legs.map((l) => <li key={l}><button type="button" data-pad={`l ${l}`} disabled={over} aria-pressed={leg === l} data-s={at === l ? 'wrong' : undefined} aria-label={text(now[l] ? fill(Q.joined, { leg: label(l), pin: label(now[l]) }) : fill(Q.loose, { leg: label(l) }))} onClick={() => onLeg(l)} {...pull(l)}><span>{label(l)}</span><i /></button></li>)}
          </ul>
        </div>
        <svg aria-hidden="true">
          {legs.map((l) => { const a = spots[`l ${l}`], b = now[l] ? spots[`p ${now[l]}`] : undefined; return a && b && !(end && leg === l) ? <g key={l} style={{ '--hue': `var(${hue(l)})` } as React.CSSProperties} data-s={at === l ? 'wrong' : undefined}><path className="edge-line" d={line(a, b)} /><path d={line(a, b)} /></g> : null; })}
          {end && leg && spots[`l ${leg}`] && <g style={{ '--hue': 'var(--act)' } as React.CSSProperties}><path d={line(spots[`l ${leg}`], end)} /></g>}
        </svg>
        <div className="unit mcu">
          <ul aria-label={text(fill(Q.pins, { part: KIND[q.mcu].name }))}>
            {q.pins.map((p) => <li key={p}><button type="button" data-pad={`p ${p}`} data-pin={p} disabled={over} onClick={() => onPin(p)}><i /><span>{label(p)}</span></button></li>)}
          </ul>
          <p><Thumb id={q.mcu} /><b><T t={KIND[q.mcu].name} /></b></p>
        </div>
      </div>
    </>
  );
}
