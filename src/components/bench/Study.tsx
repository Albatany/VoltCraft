'use client';
import { Suspense } from 'react';
import type { Figure } from '@/lib/curriculum/types';
import { fill } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { faultOf, placePart, placeSmd, solder } from '@/lib/workbench/bench';
import { session, unsoldered, useBench, useLive, useSession } from '@/lib/workbench/state';
import { LabView } from '../labs/LabView';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { Controls, Readings } from './Controls';
import { DEEP } from '@/lib/v2/layers';

/** What the visitor just tapped: a part, or a layer of the exploded board. */
function Inspector({ fig }: { fig: Figure }) {
  const sel = useSession((s) => s.sel);
  const layer = useSession((s) => s.layer);
  const placed = useBench(fig, (b) => sel !== null && b.placed.includes(sel));
  const loose = useBench(fig, (b) => sel !== null && unsoldered(fig, b).includes(sel));
  const track = useSession((s) => fig.id === 'arena' && s.arena === 'track');
  const l = DEEP.find((x) => x.id === layer);
  const p = sel ? fig.parts[sel] : null;
  if (l) return <div className="inspect" aria-live="polite"><h3><T t={l.name} /></h3><p><T t={l.text} /></p></div>;
  // On the race track there is no part to tap.
  if (!p || !sel) return track ? null : <p className="hint" aria-live="polite"><T t={UI.tapPart} /></p>;
  const joints = (fig.board.parts[sel].joints?.length ?? 0) > 0;
  return (
    <div className="inspect" aria-live="polite">
      <h3><T t={p.name} /></h3>
      <p><T t={p.text} /></p>
      {!placed && <button type="button" className="btn" onClick={() => (fig.board.parts[sel].lift === 'smd' ? void placeSmd() : placePart(sel))}><Icon n="place" size={18} /><T t={UI.placeIt} /></button>}
      {loose && <button type="button" className="btn" onClick={() => void solder(sel)}><Icon n="solder" size={18} /><T t={UI.solderIt} /></button>}
      {placed && joints && !loose && <p className="quiet"><T t={UI.joints} /></p>}
    </div>
  );
}
/** Every part as a button: what is on the board first, then what is still in the tray. */
function Parts({ fig }: { fig: Figure }) {
  const placed = useBench(fig, (b) => b.placed);
  const soldered = useBench(fig, (b) => b.soldered);
  const sel = useSession((s) => s.sel);
  return (
    <details className="fold" open>
      <summary><h3><T t={UI.partsList} /></h3><Icon n="down" size={18} /></summary>
      {[true, false].map((here) => {
        const ids = Object.keys(fig.board.parts).filter((id) => placed.includes(id) === here);
        return ids.length > 0 && (
          <div key={String(here)} className="pile">
            <h4><T t={fill(here ? UI.onBoard : UI.inTray, { n: ids.length })} /></h4>
            <ul className="plist">{ids.map((id) => {
              const loose = here && (fig.board.parts[id].joints?.length ?? 0) > 0 && !soldered.includes(id);
              return (
                <li key={id}>
                  <button type="button" aria-pressed={sel === id} data-s={here ? undefined : 'tray'} onClick={() => session.set({ sel: sel === id ? null : id, layer: null })}>
                    <T t={fig.parts[id].name} />{loose && <small><T t={UI.notSoldered} /></small>}
                  </button>
                </li>
              );
            })}</ul>
          </div>
        );
      })}
    </details>
  );
}
function Notes({ fig }: { fig: Figure }) {
  return (
    <section className="notes">
      <h3><T t={UI.notes} /></h3>
      {fig.notes.map((n, i) => (
        <details key={n.title.en} className="fold" open={i === 0}>
          <summary><h4><T t={n.title} /></h4><Icon n="down" size={18} /></summary>
          <p><T t={n.body} /></p>
          {n.math && <p className="math">{n.math}</p>}
        </details>
      ))}
    </section>
  );
}
function Panel({ fig }: { fig: Figure }) {
  const on = useLive((l) => l.on);
  const read = useLive((l) => l.sim.read);
  const fault = useSession((s) => faultOf(fig, s.fault));
  return (
    <>
      <Inspector fig={fig} />
      <section className="lab">
        <h3><T t={UI.lab} /></h3>
        <LabView fig={fig} />
        <Controls fig={fig} />
        <Readings list={fault?.stops ? [] : read} />
        {!on && !fault && fig.controls.length > 0 && <p className="quiet"><T t={UI.labOff} /></p>}
      </section>
      <Parts fig={fig} />
      <Notes fig={fig} />
    </>
  );
}
/** The panel appears once its lab has arrived, so nothing already on screen gets pushed down. */
export function Study({ fig }: { fig: Figure }) {
  // The first figure ships with its lab, and a boundary would only hold back the first picture.
  if (fig.id === 'uno') return <Panel fig={fig} />;
  return <Suspense fallback={<div className="labdraw wait" aria-hidden="true" />}><Panel fig={fig} /></Suspense>;
}
