'use client';
import { play } from '@/lib/audio/engine';
import { BOX } from '@/lib/i18n/box';
import { box, redo, take, undo, useBox, useSaved } from '@/lib/sandbox/session';
import { useText } from '@/lib/workbench/state';
import { hideSheet, showSheet } from '../shell/Sheet';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';

export const flipWire = () => { const { tool } = box.get(); if (tool?.id === 'wire') box.set({ tool: null }); else { take('wire'); hideSheet(); } };
/** Tools that belong to the table, from the ones you need first to the ones you need last. */
export function Kit({ onProjects }: { onProjects: () => void }) {
  const text = useText();
  const wiring = useBox((b) => b.tool?.id === 'wire');
  const meter = useBox((b) => b.meter !== null);
  const scope = useBox((b) => b.scope);
  const past = useBox((b) => b.past);
  const future = useBox((b) => b.future);
  const empty = useSaved((s) => !s.parts.length);
  return (
    <div className="kit" role="toolbar" aria-label={text(BOX.tools)}>
      <span className="set">
        <button type="button" className="btn not-wide" onClick={() => showSheet('parts')}><Icon n="chip" size={18} /><T t={BOX.parts} /></button>
        <button type="button" className="btn wiring-on" aria-pressed={wiring} onClick={flipWire}><Icon n="wire" size={18} /><T t={BOX.wire} /></button>
        <button type="button" className={`btn${empty ? ' primary' : ''}`} onClick={() => { hideSheet(); onProjects(); }}><Icon n="pack" size={18} /><T t={BOX.gallery} /></button>
      </span>
      <span className="set">
        <button type="button" className="btn gauge" aria-pressed={meter} aria-label={text(BOX.meter)} title={text(BOX.meter)} onClick={() => { play('tick'); hideSheet(); box.set((b) => (meter ? { meter: null, tool: null } : { meter: 'V', tool: b.red && b.black ? null : { id: b.red ? 'black' : 'red' } })); }}><Icon n="meter" size={18} /><span className="tool-name"><T t={BOX.meter} /></span></button>
        <button type="button" className="btn gauge" aria-pressed={scope} aria-label={text(BOX.scope)} title={text(BOX.scope)} onClick={() => { play('tick'); hideSheet(); box.set((b) => (scope ? { scope: false, tool: null } : { scope: true, tool: b.probes.some(Boolean) ? null : { id: 'ch', n: 0 } })); }}><Icon n="scope" size={18} /><span className="tool-name"><T t={BOX.scope} /></span></button>
      </span>
      <span className="set ends">
        <button type="button" className="btn square" disabled={!past} aria-label={text(BOX.undo)} title={`${text(BOX.undo)} (Ctrl Z)`} aria-keyshortcuts="Control+Z" onClick={undo}><Icon n="undo" size={18} /></button>
        <button type="button" className="btn square" disabled={!future} aria-label={text(BOX.redo)} title={`${text(BOX.redo)} (Ctrl Y)`} aria-keyshortcuts="Control+Y" onClick={redo}><Icon n="redo" size={18} /></button>
      </span>
    </div>
  );
}
