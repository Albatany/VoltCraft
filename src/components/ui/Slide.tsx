'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { calm } from '@/lib/calm';
import { UI } from '@/lib/i18n/ui';
import { useText } from '@/lib/workbench/state';
import { Icon } from './Icon';

/** A row that runs on past its edge. The buttons are for everybody who does not know that such a row can be pushed, and they are only there while something is hidden on their side. */
export function Slide({ className, label, role = 'group', children }: { className: string; label?: string; role?: 'group' | 'tablist'; children: ReactNode }) {
  const text = useText(), row = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  useEffect(() => {
    const el = row.current!;
    const look = () => { const left = el.scrollLeft > 4, right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4; setMore((m) => (m.left === left && m.right === right ? m : { left, right })); };
    const size = new ResizeObserver(look);
    size.observe(el);
    for (const c of el.children) size.observe(c);
    el.addEventListener('scroll', look, { passive: true });
    return () => { size.disconnect(); el.removeEventListener('scroll', look); };
  }, [children]);
  const go = (way: 1 | -1) => { const el = row.current!; el.scrollBy({ left: way * Math.max(120, el.clientWidth * 0.72), behavior: calm() ? 'auto' : 'smooth' }); };
  // Keys already move through the row one by one, so the buttons stay out of their way.
  const button = (way: 'left' | 'right') => <button type="button" className="slide-go" data-way={way} hidden={!more[way]} tabIndex={-1} aria-label={text(way === 'left' ? UI.slideLeft : UI.slideRight)} onClick={() => go(way === 'left' ? -1 : 1)}><Icon n={way} size={18} /></button>;
  return (
    <div className="row-slide" data-left={more.left || undefined} data-right={more.right || undefined}>
      <div ref={row} className={className} role={role} aria-label={label}>{children}</div>
      {button('left')}{button('right')}
    </div>
  );
}
