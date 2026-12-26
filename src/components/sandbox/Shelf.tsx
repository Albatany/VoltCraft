'use client';
import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { BOX, CAT_NAMES } from '@/lib/i18n/box';
import { fill } from '@/lib/i18n/types';
import { CATS, FIRST, KIND, KINDS, type Cat } from '@/lib/sandbox/catalog';
import { useText } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { Slide } from '../ui/Slide';
import { T } from '../ui/T';

export const nameOf = (id: string) => (id === 'slab' ? BOX.slab : KIND[id].name);
export const plainOf = (id: string) => (id === 'slab' ? BOX.slabPlain : KIND[id].plain);
const words = (id: string) => { const n = nameOf(id), p = plainOf(id); return `${n.id} ${n.en} ${p.id} ${p.en} ${id === 'slab' ? 'papan roti project board protoboard' : KIND[id].find}`.toLowerCase(); };

/** Every part there is, for people who know the name and for people who only know what it should do. `table` adds what only makes sense next to a table: breadboards, wires and a place to start. */
export function Shelf({ card, table }: { card: (id: string) => ReactNode; table?: boolean }) {
  const text = useText();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Cat | 'all'>('all');
  const ask = useDeferredValue(q.trim().toLowerCase());
  const list = useMemo(() => {
    const terms = ask.split(/\s+/).filter(Boolean), has = (id: string) => (table || id !== 'wire') && terms.every((t) => words(id).includes(t));
    const shelves = CATS.map((c) => ({ id: c as string, name: CAT_NAMES[c], ids: [...(table && c === 'board' ? ['slab'] : []), ...KINDS.filter((k) => k.cat === c).map((k) => k.id)].filter(has) })).filter((g) => (cat === 'all' || cat === g.id) && g.ids.length);
    return table && cat === 'all' && !terms.length ? [{ id: 'first', name: BOX.first, ids: ['slab', ...FIRST] as string[] }, ...shelves] : shelves;
  }, [ask, cat, table]);
  // The page arrives with the top of the shelf, and the rest follows once it is alive. That keeps the first picture quick.
  const shown = useDeferredValue(list, list.slice(0, 2));
  return (
    <div className="cata">
      <label className="find"><Icon n="search" size={18} /><span className="vh"><T t={BOX.search} /></span>
        <input className="input" type="search" value={q} placeholder={text(BOX.search)} onChange={(e) => setQ(e.target.value)} /></label>
      <Slide className="cats" label={text(BOX.category)}>
        {(['all', ...CATS] as const).map((c) => <button key={c} type="button" aria-pressed={cat === c} onClick={(e) => { setCat(c); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'auto' }); }}><T t={c === 'all' ? BOX.every : CAT_NAMES[c]} /></button>)}
      </Slide>
      <div className="shelf">
        {shown.map((g) => (
          <section key={g.id} aria-label={text(g.name)}>
            <h3><T t={g.name} /></h3>
            {g.id === 'first' && <p className="quiet"><T t={BOX.pickHint} /></p>}
            <ul className="goods">{g.ids.map((id) => <li key={id}>{card(id)}</li>)}</ul>
          </section>
        ))}
        {!list.length && <p className="quiet" role="status"><T t={fill(BOX.none, { q: q.trim() })} /></p>}
      </div>
    </div>
  );
}
