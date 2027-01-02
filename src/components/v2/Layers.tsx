'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Figure } from '@/lib/curriculum/types';
import type { FigureScene } from '@/lib/solid/figure';
import { layersOf } from '@/lib/v2/layers';
import { V2 } from '@/lib/v2/text';
import { session, useSession, useText } from '@/lib/workbench/state';
import { UI } from '@/lib/i18n/ui';
import { Icon } from '../ui/Icon';
import { Range } from '../ui/Range';
import { T } from '../ui/T';

/** What a layer is for and how it gets there. On a narrow stage it lies over some of the tags, so arrows lead to the layers next to it. */
function Card({ fig }: { fig: Figure }) {
  const text = useText(), layer = useSession((s) => s.layer), box = useRef<HTMLElement>(null);
  const all = useMemo(() => layersOf(fig.board), [fig]), at = all.findIndex((x) => x.id === layer), l = all[at];
  useEffect(() => { box.current?.scrollTo(0, 0); }, [layer]);
  if (!l) return null;
  const step = (way: -1 | 1) => <button type="button" className="btn quiet square v2-step" aria-label={text(way < 0 ? V2.layers.above : V2.layers.below)} disabled={!all[at + way]} onClick={() => session.set({ layer: all[at + way].id })}><Icon n={way < 0 ? 'up' : 'down'} size={18} /></button>;
  return (
    <section ref={box} className="v2-card v2-layer" aria-live="polite">
      <header><h3><T t={l.name} /></h3>{step(-1)}{step(1)}<button type="button" className="btn quiet square" aria-label={text(UI.close)} onClick={() => session.set({ layer: null })}><Icon n="close" size={18} /></button></header>
      <p><T t={l.text} /></p>
      <h4><T t={V2.layers.made} /></h4>
      <p><T t={l.made} /></p>
      {l.facts.length > 0 && <dl>{l.facts.map(([what, value]) => <div key={what.en}><dt><T t={what} /></dt><dd><T t={value} /></dd></div>)}</dl>}
    </section>
  );
}
/** Slider along the height of an opened board. Every opening starts fully apart, as the button has always done. */
export function Spread({ sc, fig }: { sc: FigureScene; fig: Figure }) {
  const text = useText();
  const [at, setAt] = useState(100);
  useEffect(() => sc.pull(at / 100), [sc, at]);
  return (
    <>
      <div className="v2-spread">
        <output>{at}%</output>
        <span><Range value={at} min={0} max={100} aria-label={text(V2.layers.gap)} aria-orientation="vertical" aria-valuetext={`${at}%`} title={text(V2.layers.gap)} onValue={setAt} /></span>
        <Icon n="explode" size={18} />
      </div>
      <Card fig={fig} />
    </>
  );
}
