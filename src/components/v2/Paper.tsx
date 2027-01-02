'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { play } from '@/lib/audio/engine';
import { DEVICES, metaOf } from '@/lib/curriculum/meta';
import type { FigureId } from '@/lib/curriculum/ids';
import { fill } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { CLUB, UNIVERSITY } from '@/lib/site';
import { buzz } from '@/lib/v2/haptics';
import { draw, file, SEAL, SIZE, STAMP, tidyName, type Shape, type Sheet } from '@/lib/v2/paper';
import { ring } from '@/lib/v2/ring';
import { v2 } from '@/lib/v2/store';
import { V2 } from '@/lib/v2/text';
import { passed, ran, solvedRow, TOPICS } from '@/lib/v2/topics';
import { saveAs } from '@/lib/workbench/save';
import { door, toast, useOneLang, useText, useWs } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { useDialog } from './dialog';
import '@/app/v2.css';

const P = V2.paper;
/** The stamp, pressed in ink over the preview. The file gets the same one painted on. */
function Stamp({ shape, n }: { shape: Shape; n: number }) {
  const text = useText(), id = useId(), at = SEAL[shape], [w] = SIZE[shape];
  return (
    <svg key={shape} className="v2-stamp" viewBox="-54 -54 108 108" aria-hidden="true" style={{ '--x': at.x, '--y': at.y, '--r': (at.r * 2 * w * 1.08) / w, '--turn': `${at.turn}deg`, color: STAMP } as CSSProperties}>
      <defs><path id={`${id}a`} d="M-36.5 0A36.5 36.5 0 0 1 36.5 0" /><path id={`${id}b`} d="M-41.500 0A41.500 41.500 0 0 0 41.500 0" /></defs>
      {[[50, 2.6, 5], [45, 0.9, 6], [31, 1.2, 7]].map(([r, line, seed], i) => <path key={r} pathLength={1} d={ring(r, seed, 0.009)} strokeWidth={line} style={{ '--i': i } as CSSProperties} />)}
      <g><text className="v2-rim"><textPath href={`#${id}a`} startOffset="50%" textAnchor="middle">{CLUB.toUpperCase()}</textPath></text><text className="v2-rim"><textPath href={`#${id}b`} startOffset="50%" textAnchor="middle">{UNIVERSITY.toUpperCase()}</textPath></text><text className="v2-score" y="5" textAnchor="middle">{`${n}/${TOPICS.length}`}</text><text className="v2-parts" y="17" textAnchor="middle">{text(P.stamp)}</text></g>
    </svg>
  );
}
/** The certificate of the lab: a look at it at any time, and the file once all seven parts are done. */
export default function Paper({ open }: { open: boolean }) {
  const text = useText(), lang = useOneLang(), router = useRouter(), path = usePathname();
  const ref = useDialog(open), canvas = useRef<HTMLCanvasElement>(null);
  const marks = useWs((w) => passed(w).map(Number).join('')), devices = useWs((w) => DEVICES.filter((d) => ran(w, d.id)).length), row = useWs(solvedRow);
  const [name, setName] = useState(''), [shape, setShape] = useState<Shape>('wide'), [busy, setBusy] = useState(false);
  const list = useMemo(() => [...marks].map((m) => m === '1'), [marks]), n = list.filter(Boolean).length, all = n === TOPICS.length;
  const sheet = useMemo((): Sheet => ({ name: tidyName(name).trim(), passed: list, devices, solved: [...row].map((x) => x === '1'), date: new Date(), lang }), [name, list, devices, row, lang]);
  useEffect(() => {
    const c = canvas.current;
    if (!open || !c) return;
    // A moment after the last letter, and no larger than the screen can show.
    const id = setTimeout(() => void draw(c, shape, sheet, { scale: Math.min(1, (c.clientWidth * Math.min(2, devicePixelRatio)) / SIZE[shape][0]), stamp: false, sample: !all }).catch(() => {}), 40);
    return () => clearTimeout(id);
  }, [open, shape, sheet, all]);
  const shut = () => v2.set((s) => (s.panel === 'paper' ? { panel: null } : {}));
  const visit = (id: FigureId) => { shut(); if (path === '/' && door.open) door.open(id); else router.push(`/?fig=${id}`); };
  const [canShare, setCanShare] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setCanShare(!!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] }) && matchMedia('(pointer: coarse)').matches)); return () => cancelAnimationFrame(id); }, []);
  const make = async (share: boolean) => {
    if (!sheet.name) { toast(P.noName); document.getElementById('v2-name')?.focus(); return; }
    setBusy(true);
    try {
      const f = await file(shape, { ...sheet, date: new Date() });
      if (share) await navigator.share({ files: [f], title: text(P.title) }); else { saveAs(f.name, f); toast(P.made); }
      play('done'); buzz('win');
    } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) toast(P.failed, { bad: true }); }
    setBusy(false);
  };
  const first = list.indexOf(false);
  return (
    <dialog ref={ref} className="v2-wide v2-paper" aria-labelledby="v2-paper-h" onClose={shut} onClick={(e) => { if (e.target === e.currentTarget) shut(); }}>
      <header>
        <div><h2 id="v2-paper-h"><T t={P.title} /></h2><p><T t={P.about} /></p></div>
        <button type="button" className="btn quiet square" aria-label={text(UI.close)} onClick={shut}><Icon n="close" /></button>
      </header>
      <div className="v2-body">
        <div className="v2-sheet" data-shape={shape} style={{ aspectRatio: `${SIZE[shape][0]} / ${SIZE[shape][1]}` }}><canvas ref={canvas} role="img" aria-label={text(P.preview)} />{all && open && <Stamp key={shape} shape={shape} n={n} />}</div>
        <div className="v2-side">
          <label className="field"><span><T t={P.name} /></span><input id="v2-name" className="input" value={name} maxLength={40} autoComplete="off" spellCheck={false} placeholder={text(P.someone)} onChange={(e) => setName(tidyName(e.target.value))} /><small><T t={P.private} /></small></label>
          <div className="seg" role="group" aria-label={text(P.shape)}>{(['wide', 'tall'] as const).map((s) => <button key={s} type="button" aria-pressed={shape === s} onClick={() => setShape(s)}><T t={P[s]} /></button>)}</div>
          <section>
            <h3><T t={fill(P.done, { n, all: TOPICS.length })} /></h3>
            <ol className="v2-parts-list">
              {TOPICS.map((t, i) => (
                <li key={t.id} data-on={list[i] || undefined}>
                  <i>{list[i] ? <Icon n="check" size={16} /> : i + 1}</i>
                  <span><b><T t={t.name} /></b><small><T t={{ id: t.figs.map((f) => metaOf(f).name.id).join(', '), en: t.figs.map((f) => metaOf(f).name.en).join(', ') }} /></small></span>
                  {!list[i] && <button type="button" className={i === first ? 'btn primary' : 'btn'} onClick={() => visit(t.figs[0])}><T t={P.go} /></button>}
                </li>
              ))}
            </ol>
          </section>
          <p className="v2-note"><T t={all ? P.ready : P.again} /></p>
          <div className="row">
            {canShare && <button type="button" className="btn" disabled={!all || busy} onClick={() => void make(true)}><Icon n="share" size={18} /><T t={P.share} /></button>}
            <button type="button" className={all ? 'btn primary' : 'btn'} disabled={!all || busy} onClick={() => void make(false)}><Icon n="save" size={18} /><T t={all ? P.get : fill(P.left, { n: TOPICS.length - n })} /></button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
