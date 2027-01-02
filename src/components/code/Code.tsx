'use client';
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import type { Figure } from '@/lib/curriculum/types';
import { EASY } from '@/lib/i18n/easy';
import type { L10n } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { check, choose, edit, errors, faultOf, open, stop, upload } from '@/lib/workbench/bench';
import { useV2 } from '@/lib/v2/store';
import { BLOCKS, codeOf, EASY_SKETCH, MINE, session, sketchId, source, speaksPython, useBench, useOneLang, useSession, useText, useWs, ws } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T, Ticks } from '../ui/T';
import { Problems } from './Problems';
import { Editor } from './Editor';

/** From a pin on the board to its line of code and back. The table asks its wires, a device its own map. */
const FigureLink = lazy(() => import('../v2/CodeLink'));
const TableLink = lazy(() => import('../v2/TableLink'));
const Blocks = lazy(() => import('../v2/Blocks'));
/** Benches whose pins a block can use. The other devices are run through a library of their own. */
const VISUAL = new Set<string>(['sandbox', 'uno', 'led', 'active', 'esp32', 'tb6612', 'l298n', 'sense', 'node', 'display']);

/** What easy mode adds to the code panel. */
export interface Extra {
  list: readonly { id: string; name: L10n }[];
  /** Template the rules still are. Null once they were changed or combined. */
  now: string | null;
  pick: (id: string) => void;
  panel: ReactNode;
  /** Shown above the sketch it wrote. */
  note: ReactNode;
  pins: ReactNode;
}
export function CodeDeck({ fig, onRun = upload, extra }: { fig: Figure; onRun?: () => Promise<void>; extra?: Extra }) {
  const text = useText();
  const lang = useOneLang();
  const fault = useSession((s) => s.fault);
  const diags = useSession((s) => s.diags);
  const crash = useSession((s) => s.crash);
  const busy = useSession((s) => s.busy);
  const running = useSession((s) => s.running);
  const over = useSession((s) => s.over);
  const py = speaksPython(fig);
  const id = useBench(fig, (b) => sketchId(fig, b));
  const mine = useBench(fig, (b) => codeOf(fig, b) !== undefined);
  const code = useBench(fig, (b) => source(fig, b, lang, fault));
  const easy = useSession((s) => s.easy) && extra !== undefined;
  const patched = Boolean(faultOf(fig, fault)?.patch);
  const blocks = !py && VISUAL.has(fig.id), stacked = useBench(fig, (b) => b.lab.sketch === BLOCKS), made = useBench(fig, (b) => b.made !== undefined);
  const visual = useWs((w) => w.codingMode === 'blocks') && blocks && stacked && !easy && !patched;
  const toBlocks = () => { session.set({ easy: false }); ws.set({ codingMode: 'blocks' }); if (!stacked) choose(fig, BLOCKS); };
  const lit = useV2((s) => s.lit), Link = fig.id === 'sandbox' ? TableLink : FigureLink;
  const [goto, setGoto] = useState<{ line: number; n: number } | null>(null);
  // On a phone this panel waits behind its tab, and the compiler waits with it.
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); o.disconnect(); } });
    o.observe(document.getElementById('deck-code')!);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!seen) return;
    let live = true;
    const t = setTimeout(async () => { const r = await check(code, fig.mcu); if (live && session.get().busy === null) session.set({ diags: r.diags }); }, 450);
    return () => { live = false; clearTimeout(t); };
  }, [code, fig, seen]);
  const jump = (line: number) => setGoto((g) => ({ line, n: (g?.n ?? 0) + 1 }));
  return (
    <>
      {(extra || blocks) && (
        <div className="seg ways v2-ways" role="group" aria-label={text(EASY.how)}>
          <button type="button" aria-pressed={!easy && !visual} onClick={() => { session.set({ easy: false }); ws.set({ codingMode: 'code' }); }}><T t={extra ? EASY.code : UI.cpp} /></button>
          {extra && <button type="button" aria-pressed={easy} onClick={() => { session.set({ easy: true }); if (extra.now !== '' && id !== EASY_SKETCH) choose(fig, EASY_SKETCH); }}><T t={EASY.easy} /></button>}
          {blocks && <button type="button" data-way="blocks" aria-pressed={visual} onClick={toBlocks}><T t={UI.visual} /></button>}
        </div>
      )}
      <div className="bar">
        <label><span className="vh"><T t={UI.sketch} /></span>
          <select className="input" value={id === EASY_SKETCH ? `t:${extra?.now ?? ''}` : id} aria-label={text(UI.sketch)} onChange={(e) => { const v = e.target.value; if (v.startsWith('t:')) extra!.pick(v.slice(2)); else if (v === BLOCKS) toBlocks(); else { session.set({ easy: false }); choose(fig, v); } }}>
            {extra ? (
              <>
                <optgroup label={text(EASY.templates)}>
                  {extra.list.map((t) => <option key={t.id} value={`t:${t.id}`}>{text(t.name)}</option>)}
                  {id === EASY_SKETCH && !extra.now && <option value="t:">{text(EASY.mix)}</option>}
                </optgroup>
                <optgroup label={text(EASY.examples)}>{fig.sketches.map((s) => <option key={s.id} value={s.id}>{text(s.name)}</option>)}</optgroup>
              </>
            ) : fig.sketches.map((s) => <option key={s.id} value={s.id}>{text(s.name)}</option>)}
            {made && <option value={BLOCKS}>{text(UI.fromBlocks)}</option>}
            {mine && <option value={MINE}>{text(py ? UI.myProgram : UI.mySketch)}</option>}
          </select>
        </label>
        {running
          ? <button type="button" className="btn" onClick={stop}><Icon n="stop" size={18} /><T t={UI.stop} /></button>
          : <button type="button" className="btn run" disabled={busy !== null} onClick={() => { if (fig.id === 'arena') ws.set((w) => ({ arena: { ...w.arena, mode: 'code' } })); void onRun(); }}><Icon n="play" size={18} /><T t={busy === 'compile' ? (py ? UI.checking : UI.bCompile) : busy === 'upload' ? UI.bUpload : py ? UI.runPy : UI.uploadRun} /></button>}
      </div>
      {id === EASY_SKETCH && extra?.note}
      {easy ? extra.panel : visual ? <><Suspense><Blocks key={fig.id} fig={fig} /></Suspense><Problems diags={diags} crash={crash} onLine={jump} clean={!errors(diags).length} /></> : (
        <>
          <Editor py={py} code={code} onCode={(c) => edit(fig, c)} diags={diags} stopped={crash?.line} locked={patched} goto={goto} lit={lit} />
          {patched ? <p className="quiet"><T t={UI.faultCode} /></p> : <Problems py={py} diags={diags} crash={crash} onLine={jump} clean={!errors(diags).length} />}
          <Suspense><Link fig={fig} code={code} locked={patched} onLine={jump} /></Suspense>
        </>
      )}
      {over && !crash && <p className="quiet" role="status"><Ticks t={UI.over} /></p>}
      {id === EASY_SKETCH ? extra?.pins : fig.hook.length > 0 && (
        <details className="fold wiring">
          <summary><h3><T t={UI.wiring} /></h3><Icon n="down" size={18} /></summary>
          <table><thead><tr><th scope="col"><T t={UI.pin} /></th><th scope="col"><T t={UI.goesTo} /></th></tr></thead>
            <tbody>{fig.hook.map(([a, b]) => <tr key={a + b}><td>{a}</td><td>{b}</td></tr>)}</tbody></table>
        </details>
      )}
      <p className="quiet"><T t={py ? UI.subsetPy : UI.subset} /></p>
      {fig.id !== 'sandbox' && <button type="button" className="btn quiet invite" onClick={() => { session.set({ easy: true, deck: 'code' }); void open('sandbox'); }}><Icon n="chip" size={18} /><T t={EASY.invite} /></button>}
    </>
  );
}
