'use client';
import { useRef, useState, type PointerEvent as Pointed } from 'react';
import { QUIZ as Q } from '@/lib/i18n/quiz';
import { fill } from '@/lib/i18n/types';
import { local } from '@/lib/quiz/make';
import type { Item, Placed, Put } from '@/lib/quiz/types';
import { useText } from '@/lib/workbench/state';
import { Thumb } from '../sandbox/Thumb';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import type { Playing } from './Round';

/** The picture of a tray item. The sheet only has a red LED, so other colours are turned on the colour wheel. */
const Pic = ({ x }: { x: Item }) => <span className="pic" data-hue={x.kind === 'led' ? String(x.v?.color ?? '') : undefined}><Thumb id={x.kind} /></span>;

/** Parts that go into places: the plan of a machine, a ring with a battery, or two resistors in a row. */
export function Place({ q, help, over, solve, at, onAnswer }: Playing<'slots', Placed>) {
  const text = useText(), { goal } = q, n = q.slots.length;
  const [mine, setMine] = useState<Placed>(() => Array.from({ length: n }, () => null));
  const [active, setActive] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const drag = useRef<{ id: string; from: number; x: number; y: number; on: boolean; el: HTMLElement } | null>(null), quiet = useRef(false);
  const set = (l: Placed) => { setMine(l); onAnswer(l.every(Boolean) ? l : null); };
  // Albatany puts down the first part that is still missing or wrong, once.
  const [aided, setAided] = useState(false);
  if (help && !aided && !over) {
    setAided(true);
    const i = Math.max(0, q.solve.findIndex((p, k) => mine[k]?.id !== p!.id)), l = mine.map((p, k) => (k === i ? q.solve[i] : p?.id === q.solve[i]!.id ? null : p));
    setMine(l);
    setActive(Math.max(0, l.findIndex((p) => !p)));
    queueMicrotask(() => onAnswer(l.every(Boolean) ? l : null));
  }
  const now = solve ? q.solve : mine, used = new Set(now.flatMap((p) => (p ? [p.id] : []))), thing = (p: Put) => q.tray.find((x) => x.id === p.id)!;
  const put = (id: string, i: number, from = -1) => {
    const l = mine.map((p, k) => (k === from ? null : p?.id === id && k !== i ? null : p)), there = l[i];
    l[i] = { id };
    // Two parts that meet change places.
    if (from >= 0 && there) l[from] = there;
    set(l);
    const free = l.findIndex((p) => !p);
    setActive(free < 0 ? i : free);
  };
  const take = (i: number) => { set(mine.map((p, k) => (k === i ? null : p))); setActive(i); };
  const flip = (i: number) => set(mine.map((p, k) => (k === i && p ? { ...p, flip: !p.flip } : p)));
  const slotAt = (e: Pointed) => { const el = document.elementsFromPoint(e.clientX, e.clientY).find((x) => (x as HTMLElement).dataset.slot !== undefined) as HTMLElement | undefined; return el ? Number(el.dataset.slot) : null; };
  /** Dragging starts after a few pixels, so a tap stays a tap. */
  const grab = (id: string, from: number) => ({
    onPointerDown: (e: Pointed<HTMLElement>) => { if (over || e.button) return; drag.current = { id, from, x: e.clientX, y: e.clientY, on: false, el: e.currentTarget }; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: Pointed<HTMLElement>) => {
      const d = drag.current;
      if (!d) return;
      const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
      if (!d.on && Math.hypot(dx, dy) > 7) { d.on = true; d.el.dataset.drag = ''; }
      if (d.on) { d.el.style.translate = `${dx}px ${dy}px`; setLit(slotAt(e)); }
    },
    onPointerUp: (e: Pointed<HTMLElement>) => { const d = drag.current; drag.current = null; if (!d?.on) return; quiet.current = true; setTimeout(() => { quiet.current = false; }); drop(d.el); const i = slotAt(e); if (i !== null) put(d.id, i, d.from); else if (d.from >= 0) take(d.from); },
    onPointerCancel: () => { const d = drag.current; drag.current = null; if (d?.on) drop(d.el); },
  });
  const drop = (el: HTMLElement) => { delete el.dataset.drag; el.style.translate = ''; setLit(null); };
  const slot = (i: number) => {
    const p = now[i], x = p && thing(p), name = text(goal.is === 'plan' || goal.is === 'divider' ? q.slots[i] : fill({ id: 'Tempat {n}', en: 'Place {n}' }, { n: i + 1 }));
    return (
      <div key={i} className="slot" data-slot={i} data-on={(!over && active === i) || undefined} data-lit={lit === i || undefined} data-s={over ? (goal.is === 'plan' && !solve ? 'right' : undefined) : at === i ? 'wrong' : undefined}>
        {goal.is !== 'loop' && <span className="role"><T t={q.slots[i]} /></span>}
        <button type="button" className="hold" disabled={over} aria-label={x ? text(fill(Q.filled, { slot: name, part: x.label })) : text(fill(Q.empty, { slot: name }))} aria-pressed={active === i} onClick={() => { if (quiet.current) return; if (x) take(i); else setActive(i); }} {...(x ? grab(x.id, i) : {})}>
          {x ? <><Pic x={x} /><span className="name"><T t={x.label} /></span>{x.polar && <i className="poles" data-flip={p.flip || undefined} aria-hidden="true"><b>+</b><b>−</b></i>}</> : <span className="hole" aria-hidden="true">{i + 1}</span>}
        </button>
        {x?.polar && !over && <button type="button" className="turn" aria-label={text(fill(Q.flip, { part: x.label }))} title={text(fill(Q.flip, { part: x.label }))} onClick={() => flip(i)}><Icon n="flip" size={17} /></button>}
      </div>
    );
  };
  return (
    <>
      {!over && <p className="how-to"><T t={Q.slotsHow} /></p>}
      {goal.is === 'plan' ? <div className="plan" style={{ '--n': n } as React.CSSProperties}>{q.slots.map((_, i) => slot(i))}</div>
        : goal.is === 'loop' ? (
          <div className="q-ring">
            <div className="cell" aria-hidden="true"><b>+</b><span><T t={local(`${goal.volts} V`)} /></span><b>−</b></div>
            {q.slots.map((_, i) => slot(i))}
          </div>
        ) : <div className="tower"><b>{goal.volts} V</b>{slot(0)}<p className="tap"><Icon n="right" size={18} /><T t={Q.tap} /></p>{slot(1)}<b>GND</b></div>}
      {!over && (
        <div className="tray-box">
          <h3><T t={Q.tray} /></h3>
          <ul className="tray-items">{q.tray.map((x) => <li key={x.id}><button type="button" disabled={used.has(x.id)} aria-label={text(fill(Q.place, { slot: { id: `${text(x.label)}. ${q.slots[active].id}`, en: `${text(x.label)}. ${q.slots[active].en}` } }))} onClick={() => { if (!quiet.current) put(x.id, active); }} {...grab(x.id, -1)}><Pic x={x} /><span className="name"><T t={x.label} /></span></button></li>)}</ul>
        </div>
      )}
    </>
  );
}
