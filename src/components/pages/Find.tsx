'use client';
import { useState } from 'react';
import { LEARN } from '@/lib/i18n/learn';
import { fill } from '@/lib/i18n/types';
import { useText } from '@/lib/workbench/state';
import { T } from '../ui/T';

/** Lower case, without accents, and with hyphens as spaces, so "hc sr04" finds HC-SR04. */
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[-\s]+/g, ' ').trim();

/** Search over what the server already put on the page. It matches both languages and hides the rest. */
export function Find() {
  const text = useText();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<number | null>(null);
  const run = (v: string) => {
    const words = fold(v).split(' ').filter(Boolean);
    const items = [...document.querySelectorAll<HTMLElement>('.doc [data-find]')];
    for (const e of items) { const all = fold(e.textContent ?? ''); e.hidden = !words.every((w) => all.includes(w)); }
    for (const s of document.querySelectorAll<HTMLElement>('.doc [data-group], .doc .topic')) s.hidden = words.length > 0 && !s.querySelector('[data-find]:not([hidden])');
    setQ(v);
    setHits(words.length ? items.filter((e) => !e.hidden).length : null);
  };
  return (
    <form className="seek" role="search" onSubmit={(e) => e.preventDefault()}>
      <label className="field"><span><T t={LEARN.search} /></span>
        <input className="input" type="search" value={q} placeholder={text(LEARN.hint)} autoComplete="off" onChange={(e) => run(e.target.value)} />
      </label>
      <p role="status">{hits !== null && <T t={hits ? fill(LEARN.found, { n: hits }) : fill(LEARN.none, { q: q.trim() })} />}</p>
    </form>
  );
}
