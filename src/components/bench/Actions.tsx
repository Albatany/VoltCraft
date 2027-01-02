'use client';
import { useEffect, useRef } from 'react';
import { UI } from '@/lib/i18n/ui';
import type { L10n } from '@/lib/i18n/types';
import type { Figure } from '@/lib/curriculum/types';
import { explode, placePart, placeSmd, repair, solder, stop, strip, toggleUsb, upload, useStep } from '@/lib/workbench/bench';
import { session, useBench, useSession, useText } from '@/lib/workbench/state';
import { hideSheet, showSheet } from '../shell/Sheet';
import { Icon, type IconName } from '../ui/Icon';
import { T } from '../ui/T';

export interface Act {
  id: 'strip' | 'smd' | 'place' | 'solder' | 'usb' | 'upload' | 'explode' | 'break';
  icon: IconName;
  long: L10n;
  short: L10n;
  go: () => void;
  /** For actions that stay on. */
  on?: boolean;
  /** What to say while it works. */
  busy?: L10n | false;
}
const GROUPS: readonly { name: L10n; ids: readonly Act['id'][] }[] = [
  { name: UI.gBuild, ids: ['strip', 'smd', 'place', 'solder'] },
  { name: UI.gRun, ids: ['usb', 'upload'] },
  { name: UI.gCheck, ids: ['explode', 'break'] },
];
/** The eight things you can do to a board. Exactly one is filled: the sensible next step. */
export function Actions({ acts, next }: { acts: readonly Act[]; next: Act['id'] | null }) {
  const text = useText();
  const ref = useRef<HTMLDivElement>(null);
  // On a phone the buttons are one long row, so the next step is brought to its start.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const row = ref.current!, b = row.querySelector<HTMLElement>('.primary');
      if (b && row.scrollWidth > row.clientWidth) row.scrollTo({ left: b.offsetLeft - 12, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    return () => cancelAnimationFrame(id);
  }, [next]);
  const waiting = acts.some((a) => a.busy);
  return (
    <div ref={ref} className="actions" role="toolbar" aria-label={text(UI.actions)}>
      {GROUPS.map((g) => (
        <div key={g.name.en} className="acts" role="group" aria-label={text(g.name)}>
          <span className="acts-name" aria-hidden="true"><T t={g.name} /></span>
          {acts.filter((a) => g.ids.includes(a.id)).map((a) => (
            <button key={a.id} type="button" data-act={a.id} className={`btn act${next === a.id && !waiting ? ' primary' : ''}`} data-busy={a.busy ? true : undefined} aria-pressed={a.on} aria-label={text(a.busy || a.long)} disabled={waiting && !a.busy} onClick={a.go}>
              <Icon n={a.icon} />
              <span className="long"><T t={a.busy || a.long} /></span>
              <span className="short"><T t={a.short} /></span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
/** Brings a panel into view: it slides up on a phone, and the page scrolls to it elsewhere. */
export function toDeck(deck: 'study' | 'code' | 'serial' | 'fault') {
  session.set({ deck });
  requestAnimationFrame(() => showSheet('decks'));
}
export function FigureActions({ fig }: { fig: Figure }) {
  const step = useStep(fig);
  const busy = useSession((s) => s.busy);
  const running = useSession((s) => s.running);
  const fault = useSession((s) => s.fault !== null);
  const exploded = useSession((s) => s.exploded);
  const usb = useBench(fig, (b) => b.usb);
  const acts: Act[] = [
    { id: 'strip', icon: 'strip', long: UI.aStrip, short: UI.mStrip, go: strip },
    { id: 'smd', icon: 'smd', long: UI.aSmd, short: UI.mSmd, go: () => { hideSheet(); void placeSmd(); }, busy: busy === 'smd' && UI.bSmd },
    { id: 'place', icon: 'place', long: UI.aPlace, short: UI.mPlace, go: () => placePart() },
    { id: 'solder', icon: 'solder', long: UI.aSolder, short: UI.mSolder, go: () => { hideSheet(); void solder(); }, busy: busy === 'solder' && UI.bSolder },
    { id: 'usb', icon: 'usb', long: UI.aUsb, short: UI.mUsb, go: toggleUsb, on: usb },
    running && busy === null
      ? { id: 'upload', icon: 'stop', long: UI.aStop, short: UI.mStop, go: stop }
      : { id: 'upload', icon: 'upload', long: UI.aUpload, short: UI.mUpload, go: () => void upload(), busy: busy === 'compile' ? UI.bCompile : busy === 'upload' && UI.bUpload },
    { id: 'explode', icon: 'explode', long: UI.aExplode, short: UI.mExplode, go: () => { hideSheet(); explode(); }, on: exploded },
    fault
      ? { id: 'break', icon: 'repair', long: UI.aRepair, short: UI.mRepair, go: () => void repair() }
      : { id: 'break', icon: 'break', long: UI.aBreak, short: UI.mBreak, go: () => toDeck('fault') },
  ];
  return <Actions acts={acts} next={step === 'repair' ? 'break' : step} />;
}
