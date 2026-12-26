'use client';
import { useEffect, useState } from 'react';
import type { Hint } from '@/lib/albatany/hints';
import { BOX } from '@/lib/i18n/box';
import { OWL } from '@/lib/i18n/owl';
import { UI } from '@/lib/i18n/ui';
import { useStore } from '@/lib/store';
import { note, useText, useWs } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { BIRD } from './bird';
import '@/app/albatany.css';

const ACT = { wire: { icon: 'wire', label: BOX.wireIt }, power: { icon: 'power', label: UI.dPower }, upload: { icon: 'upload', label: UI.dUpload }, run: { icon: 'play', label: UI.runPy }, replace: { icon: 'repair', label: BOX.replace } } as const;
export const Bird = ({ size = 58 }: { size?: number }) => <svg className="bird" viewBox="-6 -8 178 206" width={size} height={Math.round((size * 206) / 178)} fill="none" aria-hidden="true" dangerouslySetInnerHTML={{ __html: BIRD }} />;
/** A small owl in the corner of the bench. It says one thing at a time, folds away by itself, and a tap brings the next hint. */
export function Albatany({ hints, onAct }: { hints: readonly Hint[]; onAct?: (h: Hint) => void }) {
  const text = useText();
  const on = useWs((w) => w.coach);
  const busy = useStore(note, (n) => n.egg !== null);
  const [open, setOpen] = useState(true);
  const [at, setAt] = useState(0);
  const [held, hold] = useState(false);
  const first = hints[0]?.id;
  const [seen, setSeen] = useState(first);
  // The greeting is part of the first picture. Only what comes after it pops up.
  const [pop, setPop] = useState(false);
  if (first !== seen) { setSeen(first); setAt(0); setOpen(true); setPop(true); }
  const h = hints[at % Math.max(1, hints.length)];
  const long = h ? h.text.id.length : 0;
  useEffect(() => {
    // Trouble stays until it is solved, everything else makes room again.
    if (!open || held || !h || h.mood === 'bad') return;
    const id = setTimeout(() => setOpen(false), 7000 + long * 85);
    return () => clearTimeout(id);
  }, [open, held, h, long]);
  if (!on || !h) return null;
  const show = open && !busy, act = h.act && onAct ? ACT[h.act] : null;
  return (
    <aside className="albatany" data-mood={h.mood} data-open={show || undefined} aria-label={text(OWL.name)} onPointerEnter={() => hold(true)} onPointerLeave={() => hold(false)} onFocus={() => hold(true)} onBlur={() => hold(false)}>
      <button type="button" className="who" aria-label={text(show ? OWL.next : OWL.wake)} title={text(show ? OWL.next : OWL.wake)} onClick={() => { if (show && hints.length > 1) setAt((n) => (n + 1) % hints.length); setOpen(true); setPop(true); }}><Bird /></button>
      <div className="words" role="status">
        {show && (
          <div key={h.id} className={pop ? 'bubble pop' : 'bubble'}>
            <p><T t={h.text} /></p>
            {act && <button type="button" className="btn primary" data-does={h.act} onClick={() => onAct!(h)}><Icon n={act.icon} size={16} /><T t={act.label} /></button>}
            <button type="button" className="shut" aria-label={text(OWL.hide)} onClick={() => setOpen(false)}><Icon n="close" size={15} /></button>
          </div>
        )}
      </div>
    </aside>
  );
}
