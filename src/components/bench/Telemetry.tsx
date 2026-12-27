'use client';
import { useRef, useState } from 'react';
import type { FigureId } from '@/lib/curriculum/ids';
import { metaOf } from '@/lib/curriculum/meta';
import type { Figure } from '@/lib/curriculum/types';
import { UI } from '@/lib/i18n/ui';
import type { L10n } from '@/lib/i18n/types';
import { pack } from '@/lib/storage/share';
import { benchOf, session, statusOf, toast, unsoldered, useBench, useSession, useText, useWs, ws, type Status } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { showRail } from './Rail';

const NAMES: Record<Status, L10n> = { 'BARE PCB': UI.sBare, ASSEMBLING: UI.sBuild, SOLDERING: UI.sSolder, READY: UI.sReady, POWERED: UI.sPower, RUNNING: UI.sRun, 'FAULT!': UI.sFault };

async function link(): Promise<string> {
  const w = ws.get();
  const f = session.get().figure;
  const bench = f ? benchOf(w, f) : (w.benches[w.figure] ?? { placed: [], soldered: [], usb: false, uploaded: false, lab: {}, done: [] });
  const code = await pack({ figure: w.figure, bench, ...(w.figure === 'sandbox' ? { sandbox: w.sandbox } : {}), ...(w.figure === 'arena' ? { arena: w.arena } : {}) });
  return `${location.origin}/#s=${code}`;
}
/** Sharing and the lab sheet. In the bar above the bench, and in the tools of a phone. */
export function Keep() {
  const text = useText();
  const box = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState('');
  const [making, setMaking] = useState(false);
  const share = async () => {
    const u = await link();
    try { await navigator.clipboard.writeText(u); toast(UI.linkCopied); } catch { setUrl(u); box.current?.showModal(); }
  };
  const sheet = async () => {
    setMaking(true);
    try { await (await import('@/lib/workbench/sheet')).download(); toast(UI.sheetReady); } catch { toast(UI.sheetFailed, { bad: true }); }
    setMaking(false);
  };
  return (
    <>
      <button type="button" className="btn quiet" aria-label={text(UI.share)} onClick={() => void share()}><Icon n="share" /><span><T t={UI.share} /></span></button>
      <button type="button" className="btn quiet" aria-label={text(UI.sheetHint)} title={text(UI.sheetHint)} disabled={making} onClick={() => void sheet()}><Icon n="sheet" /><span><T t={UI.sheet} /></span></button>
      <dialog ref={box} aria-label={text(UI.share)}>
        <h2><T t={UI.share} /></h2>
        <p><T t={UI.copyFailed} /></p>
        <input className="input" readOnly value={url} aria-label={text(UI.share)} onFocus={(e) => e.target.select()} />
        <div className="row"><button type="button" className="btn" onClick={() => box.current?.close()}><T t={UI.close} /></button></div>
      </dialog>
    </>
  );
}
export function Telemetry({ id, count, total, status, todo }: { id: FigureId; count: number; total?: number; status: Status; /** Parts that still need solder. Left out on the free table. */ todo?: number }) {
  const text = useText();
  const thermal = useWs((w) => w.thermal);
  const m = metaOf(id);
  return (
    <div className="tele">
      <button type="button" className="btn square to-index" aria-label={text(UI.openIndex)} onClick={() => session.set({ index: true })}><Icon n="list" /></button>
      <button type="button" className="btn rail-open" aria-expanded="false" aria-controls="rail" onClick={() => showRail(true)}><Icon n="list" /><T t={UI.showRail} /></button>
      <h2 className="title"><span><T t={m.name} /></span> <small><T t={m.sub} /></small></h2>
      <dl className="counts">
        <div><dt><T t={UI.parts} /></dt><dd>{count}{total !== undefined && <span>/{total}</span>}</dd></div>
        <div className="status" data-s={status}><dt><T t={UI.status} /></dt><dd aria-live="polite"><T t={todo === undefined && status === 'BARE PCB' ? UI.sEmpty : NAMES[status]} /></dd></div>
        {todo !== undefined && <div><dt><T t={UI.toSolder} /></dt><dd>{todo}</dd></div>}
      </dl>
      <div className="tools">
        <button type="button" className="btn quiet only-wide" aria-pressed={thermal} title={text(UI.thermalHint)} aria-label={`${text(UI.thermalView)}, ${text(UI.thermalHint)}`} onClick={() => ws.set({ thermal: !thermal })}><Icon n="thermal" /><span><T t={UI.thermalView} /></span></button>
        <Keep />
      </div>
    </div>
  );
}
export function FigureTelemetry({ fig }: { fig: Figure }) {
  const count = useBench(fig, (b) => b.placed.length);
  const todo = useBench(fig, (b) => unsoldered(fig, b).length);
  const fault = useSession((s) => s.fault);
  const running = useSession((s) => s.running);
  const status = useBench(fig, (b) => statusOf(fig, b, { fault, running }));
  return <Telemetry id={fig.id} count={count} total={Object.keys(fig.board.parts).length} status={status} todo={todo} />;
}
