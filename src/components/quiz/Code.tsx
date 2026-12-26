'use client';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { calm } from '@/lib/calm';
import { QUIZ as Q } from '@/lib/i18n/quiz';
import { fill } from '@/lib/i18n/types';
import { useText } from '@/lib/workbench/state';
import { highlight } from '../code/highlight';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import type { Playing } from './Round';

const Line = ({ s, py }: { s: string; py?: boolean }) => <code>{highlight(s, py).map((b, i) => (b.k ? <span key={i} className={b.k}>{b.s}</span> : b.s))}</code>;

/** Tap the line that is wrong. Help dims all but three of them. */
export function Spot({ q, help, over, at, onAnswer }: Playing<'lines', number>) {
  const [mine, setMine] = useState<number | null>(null);
  const near = useMemo(() => { const full = q.code.map((l, i) => (l.trim().length > 1 && i !== q.right ? i : -1)).filter((i) => i >= 0); return new Set([q.right, ...full.sort((a, b) => Math.abs(a - q.right) - Math.abs(b - q.right)).slice(0, 2)]); }, [q]);
  return (
    <>
      <p className="how-to"><T t={Q.linesHow} /></p>
      <fieldset className="code-lines">
        <legend className="vh"><T t={Q.linesHow} /></legend>
        {q.code.map((l, i) => (
          <label key={i} data-s={over ? (i === q.right ? 'right' : undefined) : at === i ? 'wrong' : help && !near.has(i) ? 'out' : undefined}>
            <input type="radio" name="line" checked={mine === i} disabled={over || !l.trim() || (help && !near.has(i))} onChange={() => { setMine(i); onAnswer(i); }} />
            <b aria-hidden="true">{i + 1}</b><Line s={l || ' '} py={q.py} />
          </label>
        ))}
      </fieldset>
    </>
  );
}

/** Lines that have to go back into order, by dragging or with the arrows. */
export function Arrange({ q, help, over, solve, onAnswer }: Playing<'order', readonly number[]>) {
  const text = useText();
  const [mine, setMine] = useState<readonly number[]>(q.start);
  const list = useRef<HTMLOListElement>(null), tops = useRef(new Map<number, number>()), held = useRef<number | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const fixed = help ? 2 : 0, right = q.code.map((_, i) => i);
  // With help the first two lines stand where they belong, and only the rest still moves.
  const now = solve ? right : fixed && !over && mine.slice(0, fixed).some((x, i) => x !== i) ? [...right.slice(0, fixed), ...mine.filter((x) => x >= fixed)] : mine;
  const told = useRef('');
  useLayoutEffect(() => {
    const key = now.join();
    if (!over && key !== told.current) { told.current = key; onAnswer(now); }
    // Every line that changed its place slides there from where it was.
    for (const el of list.current!.children as unknown as HTMLElement[]) {
      const id = Number(el.dataset.id), was = tops.current.get(id), top = el.offsetTop;
      if (was !== undefined && was !== top && !calm()) el.animate([{ transform: `translateY(${was - top}px)` }, { transform: 'none' }], { duration: 170, easing: 'cubic-bezier(.2, .8, .2, 1)' });
      tops.current.set(id, top);
    }
  });
  const move = (id: number, to: number) => { const from = now.indexOf(id), at = Math.max(fixed, Math.min(now.length - 1, to)); if (over || from < fixed || from === at) return; const l = now.filter((x) => x !== id); l.splice(at, 0, id); setMine(l); };
  /** The row at a height, by where rows belong and not by where a slide has got to. */
  const rowAt = (y: number) => { const l = list.current!, rows = [...l.children] as HTMLElement[], at = y - l.getBoundingClientRect().top + l.offsetTop, i = rows.findIndex((r) => at < r.offsetTop + r.offsetHeight); return i < 0 ? rows.length - 1 : i; };
  return (
    <>
      <p className="how-to"><T t={Q.orderHow} /></p>
      <ol ref={list} className="sortable">
        {now.map((id, i) => (
          <li key={id} data-id={id} data-drag={drag === id || undefined} data-fixed={i < fixed || undefined}>
            <div onPointerDown={(e) => { if (over || i < fixed || e.button || (e.pointerType !== 'mouse' && !(e.target as Element).closest('.grip'))) return; held.current = id; setDrag(id); e.currentTarget.setPointerCapture(e.pointerId); }}
              onPointerMove={(e) => { if (held.current === id) move(id, rowAt(e.clientY)); }}
              onPointerUp={() => { held.current = null; setDrag(null); }} onPointerCancel={() => { held.current = null; setDrag(null); }}><i className="grip" aria-hidden="true" /><Line s={q.code[id]} py={q.py} /></div>
            <span><button type="button" disabled={over || i <= fixed} aria-label={text(fill(Q.up, { n: i + 1 }))} onClick={() => move(id, i - 1)}><Icon n="up" size={18} /></button><button type="button" disabled={over || i < fixed || i === now.length - 1} aria-label={text(fill(Q.down, { n: i + 1 }))} onClick={() => move(id, i + 1)}><Icon n="down" size={18} /></button></span>
          </li>
        ))}
      </ol>
    </>
  );
}
