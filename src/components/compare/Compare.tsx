'use client';
import Link from 'next/link';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ROWS, type Row } from '@/lib/compare/rows';
import { SETS, SOURCES, SPEC } from '@/lib/compare/specs';
import { addressOf, chosen, MOST, tableOf } from '@/lib/compare/table';
import { COMPARE as C } from '@/lib/i18n/compare';
import { fill } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { KIND } from '@/lib/sandbox/catalog';
import { useText } from '@/lib/workbench/state';
import { nameOf, plainOf, Shelf } from '../sandbox/Shelf';
import { Thumb } from '../sandbox/Thumb';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';

const Scale = lazy(() => import('./Scale'));
/** The address is the only memory this page has, so it can be sent to somebody as it is. */
const MOVED = 'voltcraft:compare';
const listen = (f: () => void) => { addEventListener('popstate', f); addEventListener(MOVED, f); return () => { removeEventListener('popstate', f); removeEventListener(MOVED, f); }; };
const go = (ids: readonly string[]) => { history.replaceState(null, '', addressOf(ids)); dispatchEvent(new Event(MOVED)); };

/** The shelf in a window, to take one part from. */
function Picker({ at, ids, onPick, onClose }: { at: number | null; ids: readonly string[]; onPick: (id: string) => void; onClose: () => void }) {
  const text = useText(), box = useRef<HTMLDialogElement>(null);
  // With a keyboard at hand people start typing at once. On a phone the keys would only cover the shelf.
  useEffect(() => { const d = box.current; if (at === null || !d || d.open) return; d.showModal(); if (matchMedia('(pointer: fine)').matches) d.querySelector('input')?.focus(); }, [at]);
  const shut = () => box.current?.close();
  const card = (id: string) => <button type="button" className="good" aria-pressed={ids.includes(id)} disabled={ids.includes(id)} onClick={() => { onPick(id); shut(); }}><Thumb id={id} /><b><T t={nameOf(id)} /></b><span><T t={plainOf(id)} /></span></button>;
  return (
    <dialog ref={box} className="wide cmp-pick" aria-labelledby="pick-h" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) shut(); }}>
      <header><div><h2 id="pick-h"><T t={C.pick} /></h2><p><T t={C.pickHint} /></p></div><button type="button" className="btn quiet square" aria-label={text(UI.close)} onClick={shut}><Icon n="close" /></button></header>
      {at !== null && <Shelf card={card} />}
    </dialog>
  );
}

export function Compare() {
  const text = useText(), search = useSyncExternalStore(listen, () => location.search, () => ''), ids = useMemo(() => chosen(search), [search]);
  const [at, setAt] = useState<number | null>(null);
  const [differ, setDiffer] = useState(false);
  const { lines, only } = useMemo(() => tableOf(ids), [ids]), n = ids.length, shown = differ ? lines.filter((l) => !l.same) : lines;
  const from = [...new Set(ids.flatMap((id) => SPEC[id].from))], plain = ids.filter((id) => !SPEC[id].from.length);
  // The page was sent out with a first pair on it. Whoever asked for others only sees theirs.
  useEffect(() => { delete document.documentElement.dataset.ask; }, []);
  return (
    <>
      <div className="cmp" style={{ '--n': n } as React.CSSProperties}>
        <div className="cmp-stage"><Suspense fallback={null}><Scale ids={ids} /></Suspense></div>
        <p className="cmp-note"><T t={C.scale} /></p>
        <div className="cmp-heads">
          <div className="cmp-tools">
            {n < MOST && <button type="button" className="btn" onClick={() => setAt(n)}><Icon n="plus" size={18} /><T t={C.add} /></button>}
            <label className="switch"><input type="checkbox" checked={differ} onChange={(e) => setDiffer(e.target.checked)} /><T t={C.differ} /></label>
          </div>
          {ids.map((id, i) => (
            <div key={id} className="cmp-part">
              <Thumb id={id} />
              <div>
                <button type="button" className="btn quiet" aria-label={text(fill(C.swapOne, { part: KIND[id].name }))} onClick={() => setAt(i)}><Icon n="swap" size={18} /><T t={C.swap} /></button>
                {n > 2 && <button type="button" className="btn quiet square" aria-label={text(fill(C.drop, { part: KIND[id].name }))} title={text(fill(C.drop, { part: KIND[id].name }))} onClick={() => go(ids.filter((x) => x !== id))}><Icon n="close" size={18} /></button>}
              </div>
            </div>
          ))}
        </div>
        <table role="table">
          <thead role="rowgroup"><tr role="row"><td role="cell"><span className="vh"><T t={C.title} /></span></td>{ids.map((id) => <th key={id} role="columnheader" scope="col"><T t={KIND[id].name} /></th>)}</tr></thead>
          <tbody role="rowgroup">
            <tr role="row" className="use"><th role="rowheader" scope="row"><T t={C.use} /></th>{ids.map((id) => <td key={id} role="cell"><T t={SPEC[id].use} /></td>)}</tr>
            {shown.map((l) => {
              const r: Row = ROWS[l.id];
              return (
                <tr key={l.id} role="row" data-same={l.same || undefined}>
                  <th role="rowheader" scope="row"><T t={r.name} />{r.hint && <small><T t={r.hint} /></small>}</th>
                  {l.same ? <td role="cell" colSpan={n}><T t={l.cells[0]!} /></td> : l.cells.map((c, i) => (
                    <td key={ids[i]} role="cell" data-none={!c || undefined}>{c ? <T t={c} /> : <span className="vh"><T t={C.none} /></span>}{l.bars && <i className="cmp-share" style={{ '--share': l.bars[i] } as React.CSSProperties} aria-hidden="true" />}</td>
                  ))}
                </tr>
              );
            })}
            {!shown.length && <tr role="row"><td role="cell" className="cmp-same" colSpan={n + 1}><T t={C.allSame} /></td></tr>}
            <tr role="row" className="cmp-open"><th role="rowheader" scope="row"><span className="vh"><T t={C.open} /></span></th>{ids.map((id) => <td key={id} role="cell"><Link href={`/?part=${id}`} prefetch={false}><T t={C.open} /></Link></td>)}</tr>
          </tbody>
        </table>
        {only.length > 0 && (
          <div className="cmp-only">
            {only.map((o) => <section key={o.id}><h3><T t={fill(C.only, { part: KIND[o.id].name })} /></h3><dl>{o.facts.map((f) => <div key={f.id}><dt><T t={ROWS[f.id].name} /></dt><dd><T t={f.text} /></dd></div>)}</dl></section>)}
          </div>
        )}
        <footer>
          {from.length > 0 && <p><T t={C.sources} />{' '}{from.map((s, i) => <span key={s}>{i > 0 && ', '}<a href={SOURCES[s][1]} target="_blank" rel="noopener noreferrer">{SOURCES[s][0]}</a></span>)}</p>}
          {plain.map((id) => <p key={id}><T t={fill(C.generic, { part: KIND[id].name })} /></p>)}
        </footer>
      </div>
      <section className="cmp-sets" aria-labelledby="sets-h">
        <h2 id="sets-h"><T t={C.sets} /></h2>
        <ul>
          {SETS.map((s) => (
            <li key={s.ask.en}>
              <a href={addressOf(s.ids)} aria-current={s.ids.join() === ids.join() ? 'true' : undefined} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(s.ids); document.getElementById('main')!.scrollIntoView({ block: 'start' }); }}>
                <span aria-hidden="true">{s.ids.map((id) => <Thumb key={id} id={id} />)}</span><b><T t={s.ask} /></b>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <Picker at={at} ids={ids} onPick={(id) => go(at === n ? [...ids, id] : ids.map((x, i) => (i === at ? id : x)))} onClose={() => setAt(null)} />
    </>
  );
}
