'use client';
import { useState, type ReactNode } from 'react';
import { UI } from '@/lib/i18n/ui';
import { session, useSession, useText, type Deck } from '@/lib/workbench/state';
import { SheetHead, sheets } from '../shell/Sheet';
import { T } from '../ui/T';

const TABS: readonly { id: Deck; label: typeof UI.tStudy }[] = [{ id: 'study', label: UI.tStudy }, { id: 'code', label: UI.tCode }, { id: 'serial', label: UI.tSerial }, { id: 'fault', label: UI.tFault }];

/** Four panels: a sheet with tabs on a phone, tabs beside the stage on a tablet, two columns on a desktop. All stay mounted. */
export function Decks({ study, code, serial, fault, circuit = false }: Record<Deck, ReactNode> & { circuit?: boolean }) {
  const text = useText();
  const deck = useSession((s) => s.deck);
  const [left, setLeft] = useState<Deck>('study');
  if ((deck === 'study' || deck === 'fault') && deck !== left) setLeft(deck);
  const tab = (t: (typeof TABS)[number], on: boolean) => <button key={t.id} type="button" aria-pressed={on} aria-controls={`deck-${t.id}`} onClick={() => session.set({ deck: t.id })}><T t={circuit && t.id === 'study' ? UI.tCircuit : t.label} /></button>;
  return (
    <div id="decks" className="decks" popover="auto" role="region" aria-label={text(UI.decks)} data-deck={deck} data-left={left} onToggle={(e) => { if (e.target !== e.currentTarget) return; sheets.set((s) => ({ open: e.newState === 'open' ? 'decks' : s.open === 'decks' ? null : s.open })); }}>
      <SheetHead id="decks" title={UI.decks} />
      <div className="tabs" role="group" aria-label={text(UI.decks)}>{TABS.map((t) => tab(t, t.id === deck))}</div>
      <div className="col">
        <header><h2><T t={circuit ? UI.meetYours : UI.meet} /></h2><div className="seg" role="group" aria-label={text(UI.leftDeck)}>{[TABS[0], TABS[3]].map((t) => tab(t, t.id === left))}</div></header>
        <div id="deck-study" className="deck d-study">{study}</div>
        <div id="deck-fault" className="deck d-fault">{fault}</div>
      </div>
      <div className="col">
        <header><h2><T t={UI.tryIt} /></h2></header>
        <div id="deck-code" className="deck d-code">{code}</div>
        <div id="deck-serial" className="deck d-serial">{serial}</div>
      </div>
    </div>
  );
}
