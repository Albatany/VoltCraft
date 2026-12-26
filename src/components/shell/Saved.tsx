'use client';
import { useRef } from 'react';
import { UI } from '@/lib/i18n/ui';
import { exportFile, importFile } from '@/lib/storage/workspace';
import { useStore } from '@/lib/store';
import { saveAs } from '@/lib/workbench/save';
import { note, replace, reset, toast, useText, ws } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';

/** Whether the work is safe, and the ways to keep it for longer than two days. */
export function Saved({ onReset }: { onReset?: () => void }) {
  const text = useText();
  const saved = useStore(note, (n) => n.saved);
  const ask = useRef<HTMLDialogElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const day = () => new Date().toISOString().slice(0, 10);
  const load = async (f: File | undefined) => {
    if (!f) return;
    const w = f.size < 5e6 ? importFile(await f.text(), Date.now()) : null;
    if (!w) { toast(UI.importFailed, { bad: true }); return; }
    const old = ws.get();
    replace(w);
    toast(UI.imported, { undo: () => replace(old) });
  };
  return (
    <div className="session">
      <p data-s={saved}><Icon n={saved === 'failed' ? 'warn' : 'check'} size={16} /><span><T t={saved === 'saving' ? UI.saving : saved === 'failed' ? UI.saveFailed : UI.saved} /></span></p>
      <p className="quiet"><T t={UI.keeps} /></p>
      <div>
        <button type="button" className="btn quiet" onClick={() => saveAs(`voltcraft-${day()}.voltcraft.json`, new Blob([exportFile(ws.get(), Date.now())], { type: 'application/json' }))}><Icon n="save" size={18} /><T t={UI.export} /></button>
        <button type="button" className="btn quiet" onClick={() => pick.current?.click()}><Icon n="open" size={18} /><T t={UI.import} /></button>
        <button type="button" className="btn quiet" onClick={() => ask.current?.showModal()}><Icon n="reset" size={18} /><T t={UI.reset} /></button>
      </div>
      <input ref={pick} type="file" accept=".json,application/json" hidden aria-label={text(UI.import)} onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ''; }} />
      <dialog ref={ask} aria-label={text(UI.resetTitle)}>
        <h2><T t={UI.resetTitle} /></h2>
        <p><T t={UI.resetBody} /></p>
        <div className="row">
          <button type="button" className="btn" onClick={() => ask.current?.close()}><T t={UI.cancel} /></button>
          <button type="button" className="btn danger" onClick={() => { ask.current?.close(); reset(); toast(UI.resetDone); onReset?.(); }}><T t={UI.resetYes} /></button>
        </div>
      </dialog>
    </div>
  );
}
