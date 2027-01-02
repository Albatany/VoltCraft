'use client';
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { si } from '@/lib/format';
import { BOX, CLIP_NOTES } from '@/lib/i18n/box';
import { fill, type L10n } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { isTerm, net, spoken, unterm, type Hole } from '@/lib/sandbox/board';
import { KIND, WIRES } from '@/lib/sandbox/catalog';
import { box, partName, probing, readings, rig, saved, turnIt, useBox, useSaved } from '@/lib/sandbox/session';
import type { BenchScene } from '@/lib/solid/bench';
import { useStore } from '@/lib/store';
import { drawing, type Drawing } from '@/lib/workbench/drawing';
import { langNow, session, useSession, useText, useWs } from '@/lib/workbench/state';
import { IronShape } from './pieces';
import { fan, put, useAfter } from '../bench/overlay';
import { turnKeys, Views } from '../bench/Views';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { Card } from './Catalogue';
import { Mini } from './Mini';
import { openLegs } from '@/lib/sandbox/hooks';
import { pinsInUse } from '@/lib/sandbox/trace';
import { table } from './scene';
import { press } from './useKeys';
import { gripOf } from '@/lib/sandbox/table';

const TableV2 = lazy(() => import('../v2/Table'));

/** Name people know a hole or a pin by, with the part it belongs to. */
export function placeName(h: Hole): L10n {
  if (!isTerm(h)) return fill(BOX.strip, { h });
  const p = saved().parts.find((x) => x.id === unterm(h)[0]);
  return p ? { id: `${partName(p).id} ${spoken(h)}`, en: `${partName(p).en} ${spoken(h)}` } : { id: spoken(h), en: spoken(h) };
}
/** What the pointer is on: a pin with its voltage, or the name of a part. */
function Label({ sc }: { sc: BenchScene }) {
  const el = useRef<HTMLDivElement>(null);
  const hole = useBox((b) => b.hole);
  const volts = useBox(() => (hole && rig.usb && rig.sol.v[net(hole)] !== undefined ? si(Math.abs(rig.volts(hole) - rig.volts(rig.zero)) < 5e-4 ? 0 : rig.volts(hole) - rig.volts(rig.zero), 'V') : ''));
  useAfter(sc, (sp) => {
    const at = sc.aim?.at;
    if (!el.current || !at) return;
    const l = sp.loupe, [x, y] = l ? [l.x, l.y - l.size / 2 - 8] : sp.screen(at);
    put(el.current, Math.max(60, Math.min(sp.w - 60, x)), l ? y : y - 16);
  });
  const name = hole && placeName(hole);
  return <div ref={el} className="mark" hidden={!hole} aria-hidden="true">{name && <b><T t={name} />{volts && <span className="nums"> {volts}</span>}</b>}</div>;
}
/** Frame around the magnifier, which the scene draws itself. */
function Lens({ sc }: { sc: BenchScene }) {
  const el = useRef<HTMLDivElement>(null);
  useAfter(sc, (sp) => { const l = sp.loupe; if (!el.current) return; el.current.hidden = !l; if (l) put(el.current, l.x - l.size / 2, l.y - l.size / 2); });
  return <div ref={el} className="lens" hidden aria-hidden="true" />;
}
/** Names of the legs around whatever is selected, or over the holes that a part in hand would go into. */
function Tags({ sc }: { sc: BenchScene }) {
  const el = useRef<HTMLDivElement>(null);
  const sel = useSession((s) => s.sel);
  const held = useBox((b) => (b.tool?.id === 'place' && KIND[b.tool.kind].fit !== 'table' && KIND[b.tool.kind].legs.length <= 8 ? b.tool.kind : null));
  const on = useWs((w) => w.labels);
  // Once every leg has its wire, the names have done their job.
  const kind = useSaved((s) => { const p = s.parts.find((x) => x.id === sel); return p && p.kind !== 'wire' && KIND[p.kind].legs.length <= 8 && openLegs(s.parts, p).length > 0 ? p.kind : null; });
  const shown = held ?? (on ? kind : null), legs = shown ? KIND[shown].legs.map((l) => spoken(`x.${l}`)) : [];
  useAfter(sc, (sp) => {
    const kids = el.current?.children;
    if (!kids || !legs.length || (!sel && !held)) return;
    const at = (held ? sc.target() : sc.legs(sel!)).map((l, i) => ({ i, p: sp.screen(l.at) })).sort((a, b) => a.p[0] - b.p[0]);
    if (held) el.current!.hidden = !at.length;
    // Every name takes the lowest row with room for it, and a line leads down to its leg.
    const ends: number[] = [], floor = Math.min(...at.map((a) => a.p[1])) - 27;
    // All widths first, because asking for one after something moved makes the browser lay out the page again.
    const wide = at.map(({ i }) => (kids[i] as HTMLElement | undefined)?.offsetWidth ?? 0);
    for (const [n, { i, p: [x, y] }] of at.entries()) {
      const t = kids[i] as HTMLElement | undefined;
      if (!t) continue;
      const w = wide[n], free = ends.findIndex((end) => x - w / 2 > end + 2), row = free < 0 ? ends.length : free, top = floor - row * 20;
      ends[row] = x + w / 2;
      t.style.visibility = x < 0 || x > sp.w || y < 0 || y > sp.h ? 'hidden' : '';
      t.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${top.toFixed(1)}px)`;
      t.style.setProperty('--stalk', `${Math.max(0, y - top - 19).toFixed(0)}px`);
    }
  });
  if (!legs.length) return null;
  return <div ref={el} key={shown} className="legs-on" data-held={held ? '' : undefined} aria-hidden="true">{legs.map((l, i) => <span key={i}>{l}</span>)}</div>;
}
/** The main reading of the selected part, right above it. */
function Reading({ sc }: { sc: BenchScene }) {
  const el = useRef<HTMLDivElement>(null);
  const sel = useSession((s) => s.sel);
  const say = useBox(() => { const p = rig.usb && saved().parts.find((x) => x.id === sel); if (!p || rig.of(p.id).burnt) return ''; const r = readings(p).find((x) => x.label !== BOX.volts) ?? readings(p)[0]; return r ? String(r.value) : ''; });
  useAfter(sc, (sp) => { const at = sel && sc.tip(sel); if (at) { const [x, y] = sp.screen(at); put(el.current, x, y - 34); } });
  return say ? <div ref={el} className="mark plain" aria-hidden="true"><b className="nums">{say}</b></div> : null;
}
function Iron({ sc }: { sc: BenchScene }) {
  const iron = useSession((s) => s.iron);
  const el = useRef<HTMLDivElement>(null);
  useAfter(sc, (sp) => { const b = saved(), p = iron && b.parts.find((x) => x.id === iron.part), g = p && gripOf(p.at[iron.joint], b); if (g) { const [x, y] = sp.screen(g.at); put(el.current, x, y); } });
  return iron && <div ref={el} className="pinned-at"><svg className="iron" viewBox="-6 -96 110 104" width="110" height="104" aria-hidden="true"><IronShape /></svg></div>;
}
/** Names for the metal under the holes, while the boards are opened up. */
function Layers({ sc }: { sc: BenchScene }) {
  const el = useRef<HTMLDivElement>(null);
  const layer = useSession((s) => s.layer as string | null);
  useAfter(sc, (sp) => fan(el.current, sc.layers().map((p) => p && sp.screen(p)), sp));
  return <div ref={el} className="callouts">{CLIP_NOTES.map((n) => <div key={n.id}><button type="button" className="callout" aria-pressed={layer === n.id} onClick={() => session.set({ layer: (layer === n.id ? null : n.id) as null, sel: null, deck: 'study' })}><T t={n.name} /></button></div>)}</div>;
}
/** Height of the instruments where they float over the table. */
const covered = (stage: HTMLElement) => { const t = stage.parentElement?.querySelector<HTMLElement>(':scope > .tray'); return t && getComputedStyle(t).position === 'absolute' ? t.offsetHeight : 0; };
/** Something to start with, so nobody faces a bare table without a clue. */
function Empty({ onProjects }: { onProjects: () => void }) {
  const none = useSaved((s) => !s.parts.length && !s.boards.length);
  const busy = useBox((b) => b.tool !== null);
  if (!none || busy) return null;
  return (
    <div className="empty-table">
      <h2><T t={BOX.emptyTitle} /></h2>
      <p><T t={BOX.emptyText} /></p>
      <ul>{['slab', 'uno', 'led'].map((id) => <li key={id}><Card id={id} brief /></li>)}</ul>
      <button type="button" className="btn quiet" onClick={onProjects}><Icon n="pack" size={18} /><T t={BOX.emptyOr} /></button>
    </div>
  );
}
/** What the next tap does, and the ways out while something is in hand. */
export function Aim() {
  const text = useText();
  const tool = useBox((b) => b.tool);
  if (!tool) return null;
  const say = tool.id === 'red' ? BOX.redAt : tool.id === 'black' ? BOX.blackAt : tool.id === 'ch' ? fill(BOX.chAt, { n: tool.n + 1 }) : tool.id === 'board' ? BOX.dropBoard
    : tool.id === 'place' ? fill(KIND[tool.kind].fit === 'table' ? BOX.dropBig : BOX.drop, { part: KIND[tool.kind].name }) : tool.from ? fill(BOX.wireTo, { h: placeName(tool.from) }) : BOX.wireFrom;
  const hue = KIND.wire.set[0];
  return (
    <div className="aim">
      <p className="say" role="status"><T t={say} /></p>
      {tool.id === 'wire' && hue.kind === 'pick' && (
        <div className="hues" role="group" aria-label={text(BOX.wireColour)}>
          {WIRES.map((w) => { const name = hue.options.find((x) => x.v === w)!.label; return <button key={w} type="button" aria-pressed={tool.color === w} aria-label={text(name)} title={text(name)} style={{ background: `var(--${w}-t)` }} onClick={() => box.set({ tool: { ...tool, color: tool.color === w ? 'auto' : w } })} />; })}
        </div>
      )}
      {(tool.id === 'place' || tool.id === 'board') && <button type="button" className="btn" onClick={turnIt}><Icon n="turn" size={18} /><T t={BOX.turn} /></button>}
      <button type="button" className="btn" onClick={() => box.set({ tool: null })}><Icon n="close" size={18} /><T t={BOX.cancel} /></button>
    </div>
  );
}
/** The table for the lab sheet: as it is seen right now, with a reading of every part that has one. */
function sheetOf(sc: BenchScene): Drawing {
  const { parts } = saved(), lang = langNow(), things = parts.filter((p) => p.kind !== 'wire');
  return {
    pic: (w, h) => sc.space.picture(w, h), count: String(things.length), sub: [...new Set(things.map((p) => partName(p)[lang]))].join(', '),
    reads: rig.usb ? things.filter((p) => p.kind !== 'res').flatMap((p) => { const r = readings(p)[0]; return r ? [{ ...r, label: partName(p) }] : []; }) : [],
    hook: pinsInUse(parts).map(({ pin, to, leg }) => [pin, `${partName(to)[lang]} ${leg}`] as const),
  };
}
/** The table. Everything on it can be picked up, turned around and looked at from any side. */
export function Board({ onProjects, children }: { onProjects: () => void; children?: ReactNode }) {
  const text = useText();
  const el = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [sc, setSc] = useState<BenchScene | null>(null);
  const flat = useStore(table, (t) => t.flat);
  const tool = useBox((b) => b.tool?.id);
  const exploded = useSession((s) => s.exploded);
  const thermal = useWs((w) => w.thermal);
  const bare = useSaved((s) => !s.boards.length);
  /** Whatever lies over the table on a phone: instruments below, names of the layers at the side. The picture moves into the rest. */
  const cover = useBox((b) => `${b.meter !== null}${b.scope}${probing(b.tool)}`) + exploded;
  const before = useRef(cover);
  useEffect(() => {
    let mine: BenchScene | null = null, gone = false;
    const font = getComputedStyle(document.body).fontFamily;
    void import('@/lib/solid/bench').then(({ BenchScene }) => {
      if (gone) return;
      const box = el.current!;
      mine = new BenchScene(box, canvas.current!, font, () => (box.clientWidth < 600 ? { l: 16, r: session.get().exploded ? 124 : 16, t: 64, b: Math.max(96, covered(box) + 14) } : { l: 40, r: 40, t: 58, b: 88 }));
      setSc(mine);
      table.set({ scene: mine });
      drawing.current = () => sheetOf(mine!);
      void document.fonts.ready.then(() => mine?.space.setFont(font));
    }).catch(() => { if (!gone) table.set({ flat: true }); });
    return () => { gone = true; mine?.destroy(); setSc(null); table.set({ scene: null }); drawing.current = null; };
  }, []);
  useEffect(() => { if (before.current === cover) return; before.current = cover; if (el.current && el.current.clientWidth < 600) sc?.settle(); }, [cover, sc]);
  const home = () => sc?.home();
  return (
    <div id="bench-top" ref={el} className="stage solid table" role="group" tabIndex={0} aria-label={text(BOX.board)} data-tool={tool} data-thermal={thermal || undefined}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) box.set({ hole: null }); }}
      onKeyDown={(e) => { if (e.target === e.currentTarget) { if (press(e, e.currentTarget, true)) e.preventDefault(); else turnKeys(e, sc?.space ?? null, home); } }}>
      <canvas ref={canvas} hidden={flat} />
      {flat && <Paper />}
      {sc && (
        <div className="float">
          <Reading sc={sc} /><Tags sc={sc} /><Lens sc={sc} /><Label sc={sc} /><Iron sc={sc} />
          {exploded && !bare && <Layers sc={sc} />}
        </div>
      )}
      {sc && <Suspense><TableV2 sc={sc} /></Suspense>}
      <Empty onProjects={onProjects} />
      {thermal && <p className="ramp"><span>25 °C</span><i aria-hidden="true" /><span>150 °C</span></p>}
      {!flat && <Views space={() => sc?.space ?? null} home={home} />}
      {children}
    </div>
  );
}
/** Without 3D the table is a plan from above, and everything is still built from the lists beside it. */
function Paper() {
  const text = useText();
  const parts = useSaved((s) => s.parts), boards = useSaved((s) => s.boards);
  if (!parts.length && !boards.length) return null;
  return <div className="on-paper"><p className="quiet"><T t={UI.no3d} /></p><Mini parts={parts} boards={boards} names={(p) => text(partName(p))} /></div>;
}
