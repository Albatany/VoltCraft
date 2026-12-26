'use client';
import { useEffect, useRef, useState } from 'react';
import { loadFigure } from '@/lib/curriculum/figures';
import { DEVICES, metaOf, type Meta } from '@/lib/curriculum/meta';
import { fill } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { MISSIONS } from '@/lib/storage/workspace';
import { open } from '@/lib/workbench/bench';
import { session, useSession, useText, useWs, ws } from '@/lib/workbench/state';
import { Saved } from '../shell/Saved';
import { Icon, type IconName } from '../ui/Icon';
import { T } from '../ui/T';

const warm = (id: Meta['id']) => { if (id !== 'sandbox') { void loadFigure(id).catch(() => {}); void import('./Device').catch(() => {}); } };
function Entry({ m, icon }: { m: Meta; icon?: IconName }) {
  const text = useText();
  const at = useWs((w) => w.figure);
  const n = useWs((w) => w.benches[m.id]?.done.length ?? 0);
  return (
    <a href={m.id === 'sandbox' ? '/' : `/?fig=${m.id}`} aria-current={at === m.id ? 'true' : undefined} onPointerEnter={() => warm(m.id)} title={text(m.name)}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); void open(m.id); }}>
      <span className="no">{icon ? <Icon n={icon} size={19} /> : m.no}</span>
      <span className="name"><T t={m.name} /></span>
      <span className="track"><T t={m.track} /></span>
      {!icon && <span className="pips" role="img" aria-label={text(fill(UI.progress, { n }))}>{MISSIONS.map((x, i) => <i key={x} data-on={i < n || undefined} />)}</span>}
    </a>
  );
}
/** The free table and the arena first, then every device with its story. */
function Index() {
  return (
    <>
      <ul className="index modes"><li><Entry m={metaOf('sandbox')} icon="bench" /></li><li><Entry m={metaOf('arena')} icon="flag" /></li></ul>
      <h2 className="index-h"><T t={UI.index} /></h2>
      <ol className="index">{DEVICES.map((m) => <li key={m.id}><Entry m={m} /></li>)}</ol>
    </>
  );
}
export function Rail() {
  const text = useText();
  const wide = useWs((w) => w.rail);
  const drawer = useSession((s) => s.index);
  const box = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(false);
  if (drawer && !mounted) setMounted(true);
  useEffect(() => { const d = box.current; if (!d) return; if (drawer && !d.open) d.showModal(); if (!drawer && d.open) d.close(); }, [drawer, mounted]);
  return (
    <>
      <aside className="rail" data-wide={wide || undefined} aria-label={text(UI.doWhat)}>
        <div className="rail-head">
          <h2><T t={UI.doWhat} /></h2>
          <button type="button" className="btn quiet square" aria-expanded={wide} aria-label={text(wide ? UI.hideRail : UI.showRail)} title={text(wide ? UI.hideRail : UI.showRail)} onClick={() => ws.set({ rail: !wide })}><Icon n={wide ? 'left' : 'right'} /></button>
        </div>
        <Index />
        <Saved />
      </aside>
      {mounted && (
        <dialog ref={box} className="drawer" aria-label={text(UI.index)} onClose={() => session.set({ index: false })} onClick={(e) => { if (e.target === box.current) session.set({ index: false }); }}>
          <div>
            <div className="rail-head"><h2><T t={UI.doWhat} /></h2><button type="button" className="btn quiet square" aria-label={text(UI.close)} onClick={() => session.set({ index: false })}><Icon n="close" /></button></div>
            <Index />
            <Saved />
          </div>
        </dialog>
      )}
    </>
  );
}
