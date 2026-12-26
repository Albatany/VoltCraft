'use client';
import { useEffect, useRef, useState } from 'react';
import { Mini } from '../sandbox/Mini';
import { PosedTable, type Pose } from './posed';
import { MOVED } from './moved';
import type { Now } from './script';

/** The table of the bench inside a demonstration. `spots` are places the hand goes to: a name for the script, and a hole, pin or part. */
export function Table({ pose, now, spots = {} }: { pose: Pose; now: Now; spots?: Readonly<Record<string, string>> }) {
  const el = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), marks = useRef<HTMLDivElement>(null);
  const [t, setT] = useState<PosedTable | null>(null);
  const [flat, setFlat] = useState(false);
  const { playing, still } = now;
  useEffect(() => {
    let mine: PosedTable | null = null, gone = false;
    const font = getComputedStyle(document.body).fontFamily;
    void document.fonts.ready.then(() => {
      if (gone) return;
      try { mine = new PosedTable(el.current!, canvas.current!, font); setT(mine); } catch { setFlat(true); }
    });
    return () => { gone = true; mine?.destroy(); };
  }, []);
  useEffect(() => t?.show(pose, playing, still), [t, pose, playing, still]);
  useEffect(() => {
    if (!t) return;
    let was = '';
    const put = () => {
      const box = marks.current;
      // One more picture may be drawn while the page is already leaving.
      if (!box) return;
      let is = '';
      for (const m of box.children as HTMLCollectionOf<HTMLElement>) { const p = t.spot(m.dataset.at!, t.space); if (!p) continue; const to = `translate(${p[0].toFixed(0)}px, ${p[1].toFixed(0)}px)`; m.style.transform = to; is += to; }
      if (is !== was) { was = is; el.current!.dispatchEvent(new Event(MOVED, { bubbles: true })); }
    };
    t.space.after.add(put);
    return () => void t.space.after.delete(put);
  }, [t]);
  return (
    <div ref={el} className="demo-table">
      {flat ? <Mini parts={pose.parts} boards={pose.boards} /> : <canvas ref={canvas} />}
      <div ref={marks}>{Object.entries(spots).map(([name, at]) => <i key={name} data-spot={name} data-at={at} />)}</div>
    </div>
  );
}
