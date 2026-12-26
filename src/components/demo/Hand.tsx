'use client';
import { useLayoutEffect, useRef } from 'react';
import type { Now } from './script';
import { MOVED } from './moved';

/** The hand that does what the reader is about to do. It looks up its target in the scene, so no position is written down anywhere. */
export function Hand({ now }: { now: Now }) {
  const ref = useRef<HTMLDivElement>(null);
  const { to, act, step, beat } = now;
  useLayoutEffect(() => {
    const h = ref.current!;
    const box = h.parentElement!;
    const put = () => {
      const t = to && box.querySelector(`[data-spot="${to}"]`);
      if (!t) return;
      const b = box.getBoundingClientRect(), r = t.getBoundingClientRect();
      h.style.transform = `translate(${(r.left + r.width / 2 - b.left).toFixed(1)}px, ${(r.top + r.height / 2 - b.top).toFixed(1)}px)`;
    };
    put();
    // Rows of buttons may still be sliding, so the aim is taken once more on the way.
    const id = setTimeout(put, 300);
    const o = new ResizeObserver(put);
    o.observe(box);
    box.addEventListener(MOVED, put);
    return () => { clearTimeout(id); o.disconnect(); box.removeEventListener(MOVED, put); };
  }, [to, step, beat]);
  return (
    <div ref={ref} className="hand" data-act={act} data-away={!to || undefined}>
      {act === 'tap' && <i key={`${step}-${beat}`} />}
      <svg viewBox="0 0 34 42" width="34" height="42" fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <path className="skin" d="M9.5 24.5V5.2a3.2 3.2 0 0 1 6.4 0v11.3a3 3 0 0 1 5.8.2 2.9 2.9 0 0 1 5.4 1.3 2.7 2.7 0 0 1 4.7 1.9v8.8c0 7-4 11.5-10.8 11.5-5 0-8-1.9-10.2-5.5l-7.7-12c-1.7-2.9 2-5.7 4.4-3.3z" />
        <path d="M15.9 16.5v5.4M21.7 16.7v5.2M27.1 18v4.6" />
      </svg>
    </div>
  );
}
