'use client';
import Image from 'next/image';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import photo from '@/assets/developer/aziz.jpg';
import { calm } from '@/lib/calm';
import { ME } from '@/lib/i18n/maker';
import { MAKER, MINE } from '@/lib/site';
import { useText } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';

/** Scraps of paper in the colours of the LEDs, each thrown its own way. */
const COLOURS = ['red-t', 'yellow-t', 'blue-t', 'green-t', 'orange-t', 'sun'];
const scraps = () => Array.from({ length: 42 }, (_, i) => {
  const r = (lo: number, hi: number) => Math.round(lo + Math.random() * (hi - lo));
  return { '--x': `${r(-270, 270)}px`, '--up': `${r(-190, -40)}px`, '--down': `${r(140, 380)}px`, '--turn': `${r(-720, 720)}deg`, '--late': `${r(0, 90)}ms`, '--c': `var(--${COLOURS[i % COLOURS.length]})` } as CSSProperties;
});
/** The whole picture, untouched. It says hello to whoever clicks it, one line per click, and the small link below opens the file itself. */
export function Face() {
  const text = useText();
  const [said, say] = useState(0), [paper, throwPaper] = useState<CSSProperties[]>([]);
  const me = useRef<HTMLButtonElement>(null), chat = useRef<HTMLDivElement>(null), talk = useRef<HTMLOListElement>(null);
  const open = said > 0, all = said >= ME.hello.length;
  const next = () => {
    if (!open && !calm()) { throwPaper(scraps()); setTimeout(() => throwPaper([]), 1900); }
    say((n) => Math.min(n + 1, ME.hello.length));
  };
  const shut = () => { if (chat.current?.contains(document.activeElement)) me.current?.focus(); say(0); };
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target as Element).closest?.('dialog')) shut(); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [open]);
  useEffect(() => {
    const t = talk.current;
    if (!t) return;
    // Only a talk that is longer than its card is a stop for the keyboard. The newest line is still on its way and reaches a little further.
    t.tabIndex = getComputedStyle(t).overflowY === 'auto' && t.scrollHeight > t.clientHeight + 12 ? 0 : -1;
    if (said > 1) t.lastElementChild!.scrollIntoView({ block: 'nearest' });
    // The last line trades the button for the link, so the keyboard moves along instead of getting lost.
    if (all && document.activeElement === document.body) chat.current!.querySelector('a')!.focus({ preventScroll: true });
  }, [said, all]);
  return (
    <div className="face-box">
      <button ref={me} type="button" className="face-photo" aria-expanded={open} aria-haspopup="dialog" onClick={next}><Image src={photo} alt={MAKER} sizes="(max-width: 767px) 260px, 340px" quality={90} priority /></button>
      <div aria-live="polite">
        {open && (
          <div ref={chat} className="hello" role="dialog" aria-label={text(ME.chat)} onClick={(e) => { if (!(e.target as Element).closest('a, button')) next(); }}>
            <ol ref={talk}>{ME.hello.slice(0, said).map((t, i) => <li key={i}><T t={t} /></li>)}</ol>
            {all ? <a className="btn primary" href={MINE.web} target="_blank" rel="me noopener noreferrer"><T t={ME.site} /><Icon n="right" size={18} /></a> : <button type="button" className="btn" onClick={next}><T t={ME.more} /></button>}
            <button type="button" className="btn quiet square" aria-label={text(ME.shut)} onClick={shut}><Icon n="close" /></button>
          </div>
        )}
      </div>
      {paper.length > 0 && <div className="scraps" aria-hidden="true">{paper.map((s, i) => <i key={i} style={s} />)}</div>}
      <a className="whole" href={photo.src} target="_blank" rel="noopener"><T t={ME.whole} /></a>
    </div>
  );
}
