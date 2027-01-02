'use client';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { Hint } from '@/lib/albatany/hints';
import { play } from '@/lib/audio/engine';
import { BOX } from '@/lib/i18n/box';
import { UI } from '@/lib/i18n/ui';
import { isMcu } from '@/lib/sandbox/catalog';
import { autoWire, clear, mcuOf, mount, power, probing, redo, repair, rig, run, solder, statusNow, stepNow, undo, useBox, usePower, useSaved } from '@/lib/sandbox/session';
import { explode, stop } from '@/lib/workbench/bench';
import { useV2 } from '@/lib/v2/store';
import { door, session, speaksPython, useSession, useText, useWs } from '@/lib/workbench/state';
import { Albatany } from '../albatany/Albatany';
import { Actions, toDeck, type Act } from '../bench/Actions';
import { Extras } from '../bench/Extras';
import { Strip } from '../bench/Strip';
import { Telemetry } from '../bench/Telemetry';
import { Dock, type Item } from '../shell/Dock';
import { flipSheet, hideSheet, Sheet, useSheet } from '../shell/Sheet';
import { Safe } from '../site/Safe';
import { Icon } from '../ui/Icon';
import { Aim, Board } from './Board';
import { Catalogue, Pulled } from './Catalogue';
import { flipWire, Kit } from './Kit';
import { Live } from './Live';
import { PartBar } from './PartBar';
import { Meter, Scope } from './Tray';
import { useHints } from './useHints';
import { useKeys } from './useKeys';
import '@/app/box.css';

/** Neither is part of the first look, so both come a moment later and in pieces of their own. */
const Panels = lazy(() => import('./Panels'));
const Riddle = lazy(() => import('../v2/Riddle'));
const Gallery = lazy(() => import('./Gallery').then((m) => ({ default: m.Gallery })));

/** Undo, the tools, and nothing else, on the edge of a phone screen. */
function Side() {
  const text = useText();
  const past = useBox((b) => b.past);
  const future = useBox((b) => b.future);
  const tools = useSheet('tools');
  return (
    <div className="edge">
      <button type="button" disabled={!past} aria-label={text(BOX.undo)} onClick={undo}><Icon n="undo" /></button>
      <button type="button" disabled={!future} aria-label={text(BOX.redo)} onClick={redo}><Icon n="redo" /></button>
      <button type="button" aria-pressed={tools} aria-label={text(BOX.tools)} onClick={() => flipSheet('tools')}><Icon n="toolbox" /></button>
    </div>
  );
}
/** The empty table: put anything on it, wire it up, write the code, and see what happens. */
export default function Sandbox() {
  useEffect(mount, []);
  useKeys();
  const save = useSaved((s) => s);
  const usb = usePower();
  const running = useSession((s) => s.running);
  const fault = useSession((s) => s.fault !== null);
  const busy = useSession((s) => s.busy);
  const exploded = useSession((s) => s.exploded);
  const meter = useBox((b) => b.meter !== null);
  const scope = useBox((b) => b.scope);
  const wiring = useBox((b) => b.tool?.id === 'wire');
  const bin = useSheet('parts'), code = useSheet('decks');
  const aiming = useBox((b) => probing(b.tool));
  const hints = useHints();
  const riddle = useWs((w) => w.aside !== undefined), whisper = useV2((s) => s.whisper);
  const gallery = useSession((s) => s.projects);
  const [asked, ask] = useState(false);
  if (gallery && !asked) ask(true);
  const projects = () => session.set({ projects: true });
  const mcu = save.parts.some((p) => isMcu(p.kind));
  // A Raspberry Pi is a computer of its own, so there is nothing to upload.
  const py = speaksPython({ mcu: mcuOf(save.parts) }), checks = py ? UI.checking : UI.bCompile;
  const now = { usb, running, fault, busy: busy === 'solder' };
  const next = stepNow(save, now);
  const start = () => { hideSheet(); void run(); };
  const acts: Act[] = [
    { id: 'usb', icon: 'power', long: usb ? BOX.powerOff : BOX.powerOn, short: usb ? BOX.powerOff : BOX.powerOn, go: () => void power(), on: usb },
    running && busy === null
      ? { id: 'upload', icon: 'stop', long: UI.aStop, short: UI.mStop, go: stop }
      : { id: 'upload', icon: py ? 'play' : 'upload', long: py ? UI.runPy : UI.aUpload, short: py ? UI.runPy : UI.mUpload, go: start, busy: busy === 'compile' ? checks : busy === 'upload' && UI.bUpload },
    { id: 'explode', icon: 'explode', long: BOX.inside, short: UI.mExplode, go: () => { hideSheet(); explode(); }, on: exploded },
    { id: 'solder', icon: 'solder', long: UI.aSolder, short: UI.mSolder, go: () => { hideSheet(); void solder(); }, busy: busy === 'solder' && UI.bSolder },
    fault
      ? { id: 'break', icon: 'repair', long: UI.aRepair, short: UI.mRepair, go: () => void repair() }
      : { id: 'break', icon: 'break', long: UI.aBreak, short: UI.mBreak, go: () => { hideSheet(); toDeck('fault'); } },
    { id: 'strip', icon: 'trash', long: BOX.clearAll, short: BOX.clearShort, go: () => { hideSheet(); clear(); } },
  ];
  const main: Item = busy === 'compile' || busy === 'upload' ? { id: 'go', icon: 'upload', label: busy === 'compile' ? checks : UI.bUpload, go: () => {}, main: true, busy: true }
    : fault ? { id: 'go', icon: 'repair', label: UI.dRepair, go: () => void repair(), main: true }
    : running ? { id: 'go', icon: 'stop', label: UI.dStop, go: stop, main: true }
    : usb && mcu ? { id: 'go', icon: py ? 'play' : 'upload', label: py ? UI.runPy : UI.dUpload, go: start, main: true }
    : { id: 'go', icon: 'power', label: usb ? BOX.powerOff : UI.dPower, go: () => { hideSheet(); power(); }, main: true };
  const items: Item[] = [
    { id: 'parts', icon: 'chip', label: UI.dParts, go: () => flipSheet('parts'), on: bin },
    { id: 'wire', icon: 'wire', label: UI.dWire, go: flipWire, on: wiring },
    main,
    { id: 'code', icon: 'code', label: UI.dCode, go: () => { if (!code) session.set({ deck: 'code' }); flipSheet('decks'); }, on: code },
    { id: 'menu', icon: 'menu', label: UI.menu, go: () => door.menu?.() },
  ];
  const act = (h: Hint) => {
    if (h.act === 'wire') autoWire(h.part!); else if (h.act === 'power') power(true); else if (h.act === 'upload' || h.act === 'run') start(); else if (h.act === 'replace') { rig.renew(h.part!); play('snap'); }
  };
  return (
    <>
      <div className="desk">
        <Telemetry id="sandbox" count={save.parts.length} status={statusNow(save, now)} />
        {riddle && <Suspense><Riddle /></Suspense>}
        <div className="bench box">
          <Sheet id="parts" title={BOX.parts} className="bin"><Suspense><Catalogue /></Suspense></Sheet>
          <Board onProjects={projects}>
            <Aim />
            <PartBar />
            <Side />
            <Albatany hints={riddle ? whisper : hints} onAct={act} />
          </Board>
          {(meter || scope) && <div className="tray" data-probing={aiming || undefined}>{meter && <Meter />}{scope && <Scope />}</div>}
          <Sheet id="tools" title={BOX.tools} className="gear">
            <Kit onProjects={projects} />
            <Live />
            <Actions acts={acts} next={next === 'repair' ? 'break' : next === 'place' || next === 'break' ? null : next} />
            <Extras />
          </Sheet>
        </div>
        <Strip />
      </div>
      <Suspense><Panels /></Suspense>
      <Dock items={items} />
      {asked && <Safe><Suspense><Gallery open={gallery} onClose={() => session.set({ projects: false })} /></Suspense></Safe>}
      <Pulled />
    </>
  );
}
