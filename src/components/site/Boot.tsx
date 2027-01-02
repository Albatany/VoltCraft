'use client';
import { usePathname } from 'next/navigation';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { UI } from '@/lib/i18n/ui';
import { turnPage } from '@/lib/motion';
import { renew } from '@/lib/renew';
import { drawing } from '@/lib/solid/quality';
import { useStore } from '@/lib/store';
import { boot, note, useWs, ws } from '@/lib/workbench/state';
import { T } from '../ui/T';
import { useText } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { Safe } from './Safe';

/** Writing to the root makes the browser restyle the whole page, so a value that is already there is left alone. */
function put(name: '--k' | '--casl', v: number) {
  const { style } = document.documentElement;
  if (Number(style.getPropertyValue(name) || ws.first.wobble / 100) !== v) style.setProperty(name, String(v));
}
/** Loads the saved workspace on every page and binds the wobble slider to ink, edges and lettering. */
export function Boot() {
  const wobble = useWs((w) => w.wobble);
  const pcb = useWs((w) => w.pcb);
  const live = useWs((w) => w.lastActiveAt > 0);
  const spare = useStore(drawing, (d) => d.level < 2);
  const path = usePathname(), was = useRef(path);
  useLayoutEffect(() => { if (was.current !== path) { was.current = path; turnPage(); } }, [path]);
  useEffect(boot, []);
  useEffect(() => {
    const gone = ({ target: t }: Event) => { const file = t instanceof HTMLScriptElement ? t.src : t instanceof HTMLLinkElement ? t.href : ''; if (file.includes('/_next/static/')) void renew(file); };
    addEventListener('error', gone, true);
    return () => removeEventListener('error', gone, true);
  }, []);
  useEffect(() => { document.documentElement.toggleAttribute('data-spare', spare); }, [spare]);
  useEffect(() => console.info('%cRobotics: VoltCraft%c\nHalo, kamu yang membuka DevTools. Di sini tidak ada yang bisa meledak, jadi kembali ke papan dan coba LED tanpa resistor.\nHello, you who opened DevTools. Nothing explodes in here, so go back to the board and try an LED without a resistor.', 'font-size:18px;font-weight:800', ''), []);
  useEffect(() => {
    if (!live) return;
    document.documentElement.dataset.pcb = pcb;
    put('--k', wobble / 100);
    // Lettering moves in steps of 5: each one makes the browser set all text again.
    put('--casl', Math.round(wobble / 5) / 20);
  }, [live, wobble, pcb]);
  return null;
}

const Egg = lazy(() => import('./Egg'));
/** Notes from the developer. The page announces them, and they load with the first thing that goes wrong. */
export function Notes() {
  const egg = useStore(note, (n) => n.egg);
  return <div className="egg" role="status">{egg && <Safe><Suspense><Egg key={egg.n} egg={egg} /></Suspense></Safe>}</div>;
}
export function Toaster() {
  const t = useStore(note, (n) => n.toast);
  const text = useText();
  const box = useRef<HTMLDivElement>(null);
  // The words stay until the fade is over, unless something newer has taken their place.
  const away = useCallback(() => { box.current?.hidePopover(); setTimeout(() => note.set((n) => (n.toast === t ? { toast: null } : {})), 160); }, [t]);
  useEffect(() => {
    if (!t) return;
    // Above whatever panel is open, because the newest thing in the top layer lies on top.
    const b = box.current;
    if (b?.matches(':popover-open')) b.hidePopover();
    b?.showPopover();
    const id = setTimeout(away, t.undo ? 9000 : Math.max(4500, t.text.en.length * 70));
    return () => clearTimeout(id);
  }, [t, away]);
  return (
    <div ref={box} className="toast" popover="manual" role="status" data-bad={t?.bad || undefined}>
      {t && (
        <p key={t.n}>
          <span><T t={t.text} /></span>
          {t.undo && <button type="button" onClick={() => { t.undo!(); away(); }}><T t={UI.undo} /></button>}
          <button type="button" aria-label={text(UI.close)} onClick={away}><Icon n="close" size={18} /></button>
        </p>
      )}
    </div>
  );
}
