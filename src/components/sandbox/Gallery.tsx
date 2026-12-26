'use client';
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { PROJECTS } from '@/assets/projects';
import { BOX } from '@/lib/i18n/box';
import { fill, type L10n } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { KITS } from '@/lib/sandbox/kits';
import { banner } from '@/lib/sandbox/lettering';
import { TEMPLATES } from '@/lib/sandbox/recipes';
import { loadStarter, openKit, openTemplate, spell } from '@/lib/sandbox/session';
import { STARTERS } from '@/lib/sandbox/starters';
import { useText } from '@/lib/workbench/state';
import { Pic } from '../pages/Pic';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { Mini as Plain } from './Mini';

/** The same message does not need drawing twice. */
const Mini = memo(Plain);
function Card({ id, name, text, onOpen }: { id: string; name: L10n; text: L10n; onOpen: () => void }) {
  return <li><button type="button" className="card" onClick={onOpen}><Pic {...PROJECTS[id]} /><b><T t={name} /></b><span><T t={text} /></span></button></li>;
}
/** Any message, written in resistors. */
function Letters({ onOpen }: { onOpen: () => void }) {
  const text = useText();
  const [say, setSay] = useState('HAPPY BIRTHDAY');
  const late = useDeferredValue(say);
  const b = useMemo(() => banner(late), [late]);
  return (
    <div className="letters">
      <Mini parts={b?.parts ?? []} boards={b?.boards ?? []} />
      <form onSubmit={(e) => { e.preventDefault(); if (spell(say)) onOpen(); }}>
        <label className="field"><span><T t={BOX.message} /></span><input className="input" value={say} maxLength={60} autoComplete="off" onChange={(e) => setSay(e.target.value.toUpperCase())} /></label>
        <p className="quiet" role="status"><T t={b ? fill(BOX.spellCount, { n: b.resistors, c: b.boards[0].cols, r: b.boards.length * 10 }) : BOX.tooLong} /></p>
        <button type="submit" className="btn primary" disabled={!b} aria-label={text(BOX.spell)}><Icon n="break" size={18} /><T t={BOX.spell} /></button>
      </form>
    </div>
  );
}
/** Projects to open and take apart. The parent says when, because not every browser reports a dialog that opens. */
export function Gallery({ open, onClose }: { open: boolean; onClose: () => void }) {
  const text = useText();
  const box = useRef<HTMLDialogElement>(null);
  const shut = () => box.current?.close();
  useEffect(() => { const d = box.current; if (open && d && !d.open) d.showModal(); }, [open]);
  return (
    <dialog ref={box} className="wide" aria-labelledby="gallery-h" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) shut(); }}>
      <header><div><h2 id="gallery-h"><T t={BOX.galleryTitle} /></h2><p><T t={BOX.galleryHint} /></p></div><button type="button" className="btn quiet square" aria-label={text(UI.close)} onClick={shut}><Icon n="close" /></button></header>
      {open && (
        <div className="shelves">
          <section><h3><T t={BOX.basics} /></h3><p><T t={BOX.basicsHint} /></p><ul className="cards">{STARTERS.map((s) => <Card key={s.id} id={s.id} name={s.name} text={s.text} onOpen={() => { loadStarter(s); shut(); }} />)}</ul></section>
          <section><h3><T t={BOX.products} /></h3><p><T t={BOX.productsHint} /></p><ul className="cards">{TEMPLATES.map((t) => <Card key={t.id} id={t.id} name={t.name} text={t.text} onOpen={() => { openTemplate(t); shut(); }} />)}</ul></section>
          <section><h3><T t={BOX.harder} /></h3><p><T t={BOX.harderHint} /></p><ul className="cards">{KITS.map((k) => <Card key={k.id} id={k.id} name={k.name} text={k.text} onOpen={() => { openKit(k); shut(); }} />)}</ul></section>
          <section><h3><T t={BOX.shows} /></h3><p><T t={BOX.showsHint} /></p><Letters onOpen={shut} /></section>
        </div>
      )}
    </dialog>
  );
}
