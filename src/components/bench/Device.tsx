'use client';
import { lazy, Suspense } from 'react';
import { metaOf } from '@/lib/curriculum/meta';
import type { Figure } from '@/lib/curriculum/types';
import { RACE } from '@/lib/i18n/box';
import { UI } from '@/lib/i18n/ui';
import { race, run, stop, useStep } from '@/lib/workbench/bench';
import { door, session, useSession, type Step } from '@/lib/workbench/state';
import { CodeDeck } from '../code/Code';
import { SerialDeck } from '../code/Serial';
import { Dock, type Item } from '../shell/Dock';
import { flipSheet, hideSheet, Sheet, useSheet } from '../shell/Sheet';
import type { IconName } from '../ui/Icon';
import { T } from '../ui/T';
import { FigureActions } from './Actions';
import { FigureGuide } from './Coach';
import { Decks } from './Decks';
import { Extras } from './Extras';
import { FaultDeck } from './Fault';
import { Loading } from './Loading';
import { Stage } from './Stage3';
import { Strip } from './Strip';
import { Study } from './Study';
import { FigureTelemetry } from './Telemetry';

const Arena = lazy(() => import('../arena/Arena'));

const NEXT: Record<Step, { icon: IconName; label: Item['label'] }> = {
  smd: { icon: 'smd', label: UI.mSmd }, place: { icon: 'place', label: UI.mPlace }, solder: { icon: 'solder', label: UI.mSolder }, usb: { icon: 'usb', label: UI.mUsb }, upload: { icon: 'upload', label: UI.dUpload },
  break: { icon: 'stop', label: UI.dStop }, repair: { icon: 'repair', label: UI.dRepair },
};
/** The bottom row of a phone while a device is on the bench. */
function FigureDock({ fig }: { fig: Figure }) {
  const step = useStep(fig);
  const busy = useSession((s) => s.busy);
  const tools = useSheet('tools'), decks = useSheet('decks');
  const deck = useSession((s) => s.deck);
  // On the track there is a race to start, whatever the robot still misses.
  const track = useSession((s) => fig.id === 'arena' && s.arena === 'track'), running = useSession((s) => s.running);
  const flip = (to: 'study' | 'code') => () => { const same = decks && (to === 'code') === (deck === 'code' || deck === 'serial'); if (!same) session.set({ deck: to }); if (same || !decks) flipSheet('decks'); };
  const n = busy === 'compile' || busy === 'upload' ? { icon: 'upload' as const, label: busy === 'compile' ? UI.bCompile : UI.bUpload } : track ? { icon: running ? 'stop' as const : 'play' as const, label: running ? UI.dStop : RACE.start } : NEXT[step];
  return <Dock items={[
    { id: 'study', icon: 'book', label: UI.dStudy, go: flip('study'), on: decks && (deck === 'study' || deck === 'fault') },
    { id: 'tools', icon: 'toolbox', label: UI.dTools, go: () => flipSheet('tools'), on: tools },
    { id: 'go', ...n, main: true, busy: busy !== null, go: () => { if (busy) return; hideSheet(); if (track ? running : step === 'break') stop(); else if (track) void race(); else run(step); } },
    { id: 'code', icon: 'code', label: UI.dCode, go: flip('code'), on: decks && (deck === 'code' || deck === 'serial') },
    { id: 'menu', icon: 'menu', label: UI.menu, go: () => door.menu?.() },
  ]} />;
}
/** Name of the device in the corner of a phone, which is also the way to the next one. Of a long name the first half is enough there. */
function Plate({ fig }: { fig: Figure }) {
  const { no, name } = metaOf(fig.id);
  return <button type="button" className="plate-name" onClick={() => session.set({ index: true })}><b>{no}</b> <T t={{ id: name.id.split(' & ')[0], en: name.en.split(' & ')[0] }} /></button>;
}
/** One device on the bench, or the robot in its arena. */
export default function Device({ fig }: { fig: Figure }) {
  return (
    <>
      <div className="desk">
        <FigureTelemetry fig={fig} />
        {fig.id === 'arena' ? <Suspense fallback={<Loading />}><Arena fig={fig} /></Suspense> : (
          <div className="bench">
            <Stage key={fig.id} fig={fig}><Plate fig={fig} /><FigureGuide fig={fig} /></Stage>
            <Sheet id="tools" title={UI.dTools} className="gear"><FigureActions fig={fig} /><Extras /></Sheet>
          </div>
        )}
        <Strip />
      </div>
      <Decks study={<Study key={fig.id} fig={fig} />} fault={<FaultDeck fig={fig} />} code={<CodeDeck key={fig.id} fig={fig} />} serial={<SerialDeck fig={fig} />} />
      <FigureDock fig={fig} />
    </>
  );
}
