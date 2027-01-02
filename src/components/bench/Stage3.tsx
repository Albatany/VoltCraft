'use client';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { metaOf } from '@/lib/curriculum/meta';
import type { Figure } from '@/lib/curriculum/types';
import { UI } from '@/lib/i18n/ui';
import { fill } from '@/lib/i18n/types';
import { scorchMarks } from '@/lib/render/scorch';
import type { FigureScene } from '@/lib/solid/figure';
import { store, useStore } from '@/lib/store';
import { faultOf } from '@/lib/workbench/bench';
import { drawing } from '@/lib/workbench/drawing';
import { layersOf } from '@/lib/v2/layers';
import { benchOf, live, session, useBench, useLive, useSession, useText, useWs, ws } from '@/lib/workbench/state';
import { IronShape } from '../sandbox/pieces';
import { T } from '../ui/T';
import { InkG } from './Ink';
import { fan, put, useAfter } from './overlay';
import { turnKeys, Views } from './Views';

const Flat = lazy(() => import('./Stage'));
/** Solder by hand, the slider of the layers and the way from code to pin come after the board itself. */
const StageV2 = lazy(() => import('../v2/Stage'));
/** Set once a device turns out to have no 3D, so every stage falls back to the drawing on paper. */
export const flat = store<{ on: boolean }>({ on: false });

/** Live values on stalks above their parts, stacked so they never overlap. */
function Flags({ sc, fig, placed }: { sc: FigureScene; fig: Figure; placed: readonly string[] }) {
  const text = useText();
  const box = useRef<HTMLDivElement>(null);
  const thermal = useWs((w) => w.thermal);
  const sel = useSession((s) => s.sel);
  const list = useLive((l) => {
    const out: string[] = [];
    if (thermal) {
      const hot = placed.filter((id) => id !== sel && (l.temps[id] ?? 25) > 32).sort((a, b) => l.temps[b] - l.temps[a]).slice(0, 5);
      for (const id of hot) out.push(`${id}\t${Math.round(l.temps[id])} °C`);
      if (sel && placed.includes(sel)) out.push(`${sel}\t${Math.round(l.temps[sel] ?? 25)} °C`);
    } else if (l.on) for (const [id, s] of Object.entries(l.sim.tag ?? {})) if (s && placed.includes(id) && id !== sel) out.push(`${id}\t${s}`);
    if (!thermal && sel && placed.includes(sel)) out.push(`${sel}\t${(l.on && l.sim.tag?.[sel]) || ''}`);
    return out.join('\n');
  });
  const rows = useMemo(() => list.split('\n').filter(Boolean).map((r) => {
    const [id, s] = r.split('\t');
    const name = id === sel ? text(fig.parts[id].name) : '';
    const label = [name, s].filter(Boolean).join(name && s ? ': ' : '');
    return { id, label, w: label.length * 7.4 + 24 };
  }), [list, sel, text, fig]);
  useAfter(sc, (sp) => {
    const kids = box.current?.children;
    if (!kids) return;
    const small = sp.w < 520, H = 29, done: { x: number; y: number; w: number }[] = [];
    const at = rows.flatMap((r, i) => { const t = sc.tip(r.id); return t && kids[i] ? [{ r, el: kids[i] as HTMLElement, p: sp.screen(t) }] : []; }).sort((a, b) => a.p[1] - b.p[1]);
    let shown = 0;
    for (const { r, el, p } of at) {
      const hide = (small && r.id !== sel && shown >= 3) || p[0] < 0 || p[0] > sp.w || p[1] < 0 || p[1] > sp.h;
      el.style.visibility = hide ? 'hidden' : '';
      if (hide) continue;
      shown++;
      const x = Math.max(r.w / 2 + 6, Math.min(sp.w - r.w / 2 - 6, p[0]));
      let y = Math.max(34, p[1] - 20);
      for (let k = 0; k < 14 && done.some((d) => Math.abs(d.x - x) < (d.w + r.w) / 2 && Math.abs(d.y - y) < H); k++) y -= H / 2;
      done.push({ x, y, w: r.w });
      put(el, x, y);
      el.style.setProperty('--stalk', `${Math.max(0, p[1] - y).toFixed(0)}px`);
    }
  });
  return <div ref={box} className="flags" aria-hidden="true">{rows.map((r) => <span key={r.id} className={`flag${r.id === sel ? ' sel' : ''}`}><b>{r.label}</b></span>)}</div>;
}
function Callouts({ sc, fig }: { sc: FigureScene; fig: Figure }) {
  const layer = useSession((s) => s.layer);
  const box = useRef<HTMLDivElement>(null);
  const list = useMemo(() => layersOf(fig.board), [fig]);
  useAfter(sc, (sp) => fan(box.current, list.map((l) => sp.screen(sc.edge(l.id))), sp));
  return (
    <div ref={box} className="callouts">
      {list.map((l) => <div key={l.id}><button type="button" className="callout" aria-pressed={layer === l.id} onClick={() => session.set({ layer: layer === l.id ? null : l.id, sel: null, deck: 'study' })}><T t={l.short} /></button></div>)}
    </div>
  );
}
function Iron({ sc }: { sc: FigureScene }) {
  const iron = useSession((s) => s.iron);
  const el = useRef<HTMLDivElement>(null);
  useAfter(sc, (sp) => { const p = iron && sc.spot(iron.part, iron.joint); if (el.current && p) { const [x, y] = sp.screen(p); put(el.current, x, y); } });
  return iron && <div ref={el} className="pinned-at"><svg className="iron" viewBox="-6 -96 110 104" width="110" height="104" aria-hidden="true"><IronShape /></svg></div>;
}
const CLOUD = 'a13 13 0 0 1 2-26 17 17 0 0 1 32-4 13.5 13.5 0 0 1 8 24 10 10 0 0 1-9 6z';
function Fx({ sc, fig }: { sc: FigureScene; fig: Figure }) {
  const id = useSession((s) => s.fault);
  const x = faultOf(fig, id);
  const el = useRef<HTMLDivElement>(null);
  const face = useMemo(() => scorchMarks(23, 4), []);
  useAfter(sc, (sp) => { const p = x && sc.mid(x.part); if (el.current && p) { const [a, b] = sp.screen(p); put(el.current, a, b); el.current.style.setProperty('--by', String(Math.max(0.62, Math.min(1.35, sp.cam.zoom / 7.5)))); } });
  if (!x) return null;
  const burnt = x.fx === 'smoke' || x.fx === 'spark';
  return (
    <div ref={el} key={id} className="pinned-at">
      <svg className={`fx ${x.fx}`} viewBox="-80 -130 160 170" width="160" height="170" aria-hidden="true">
        {burnt && [[-56, 4], [14, -2], [-22, -12]].map(([u, v], i) => <path key={i} className="cloud" style={{ animationDelay: `${0.15 + i * 0.85}s` }} d={`M${u} ${v}${CLOUD}`} />)}
        {burnt && <g className="face" onClick={() => void import('@/lib/workbench/egg').then((m) => m.tease('poke'))}><g className="pop"><InkG marks={face} /></g></g>}
        {burnt && <path className="bolt" d="M0-14 8-40 16-24 34-44 24-16 48-14 26 0 40 20 14 10 4 32-4 10-30 22-16 2-44-6-16-14-30-40-8-24Z" />}
        {x.fx === 'heat' && [-22, 0, 22].map((u, i) => <path key={u} className="wave" style={{ animationDelay: `${i * 0.4}s` }} d={`M${u}-16c-12-13 12-20 0-34s12-20 0-34`} />)}
        {(x.fx === 'dead' || x.fx === 'glitch') && <path className="mark" d="M0-34V-8M0 4v2M-30 18 0-52 30 18Z" />}
      </svg>
    </div>
  );
}

function Stage3({ fig, children }: { fig: Figure; children?: React.ReactNode }) {
  const text = useText();
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [sc, setSc] = useState<FigureScene | null>(null);
  const placed = useBench(fig, (b) => b.placed);
  const exploded = useSession((s) => s.exploded);
  const labels = useWs((w) => w.labels);
  const thermal = useWs((w) => w.thermal);
  useEffect(() => {
    let mine: FigureScene | null = null, gone = false;
    const font = getComputedStyle(document.body).fontFamily;
    void Promise.all([import('@/lib/solid/figure'), import('@/lib/solid/boards')]).then(async ([{ FigureScene }, { shapeBoard }]) => {
      const shape = await shapeBoard(fig.board);
      if (gone) return;
      const el = box.current!;
      mine = new FigureScene(el, canvas.current!, fig, shape, font, () => (el.clientWidth < 600 ? { l: 14, r: 14, t: 40, b: 20 } : { l: 34, r: 34, t: 46, b: 40 }));
      setSc(mine);
      drawing.current = () => ({ pic: (w, h) => mine!.space.picture(w, h), reads: live.get().sim.read, count: `${benchOf(ws.get(), fig).placed.length}/${Object.keys(fig.board.parts).length}` });
      void document.fonts.ready.then(() => mine?.space.setFont(font));
    }).catch(() => { if (!gone) flat.set({ on: true }); });
    return () => { gone = true; mine?.destroy(); setSc(null); drawing.current = null; };
  }, [fig]);
  const home = () => sc?.home();
  return (
    <div ref={box} className="stage solid" role="group" tabIndex={0} aria-label={text(fill(UI.stage, { name: metaOf(fig.id).name }))} data-thermal={thermal || undefined} data-exploded={exploded || undefined}
      onKeyDown={(e) => { if (e.target === e.currentTarget) turnKeys(e, sc?.space ?? null, () => sc?.home()); }}>
      <canvas ref={canvas} />
      {sc ? (
        <div className="float">
          {labels && !exploded && <Flags sc={sc} fig={fig} placed={placed} />}
          {exploded && <Callouts sc={sc} fig={fig} />}
          <Fx sc={sc} fig={fig} />
          <Iron sc={sc} />
        </div>
      ) : <p className="waiting"><T t={UI.loading} /></p>}
      {sc && <Suspense><StageV2 sc={sc} fig={fig} /></Suspense>}
      {thermal && <p className="ramp"><span>25 °C</span><i aria-hidden="true" /><span>150 °C</span></p>}
      <Views space={() => sc?.space ?? null} home={home} />
      {children}
    </div>
  );
}
export function Stage(p: { fig: Figure; children?: React.ReactNode }) {
  const paper = useStore(flat, (s) => s.on);
  return paper ? <Suspense fallback={<div className="stage" />}><Flat {...p} /></Suspense> : <Stage3 {...p} />;
}
