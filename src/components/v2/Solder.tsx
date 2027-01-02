'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { play } from '@/lib/audio/engine';
import type { Figure } from '@/lib/curriculum/types';
import { fill } from '@/lib/i18n/types';
import type { FigureScene } from '@/lib/solid/figure';
import type { V3 } from '@/lib/solid/solid';
import type { Touch } from '@/lib/solid/space';
import { buzz } from '@/lib/v2/haptics';
import { HOLD, nearestPad, REACH, type Pad } from '@/lib/v2/solder';
import { V2 } from '@/lib/v2/text';
import { calm, solder } from '@/lib/workbench/bench';
import { benchOf, complete, done, patchBench, toast, unsoldered, useBench, useSession, useText, useWs, ws } from '@/lib/workbench/state';
import { put, useAfter } from '../bench/overlay';
import { IronShape } from '../sandbox/pieces';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';

/** Joints that have just melted: one blob for each, and a puff where the iron was. */
interface Melt { n: number; at: readonly V3[]; from: V3 }
const CLOUD = 'M-9 2a6 6 0 0 1 1-12 8 8 0 0 1 15-2 6.400 6.400 0 0 1 4 11.300 5 5 0 0 1-4.500 2.700z';
let count = 0;

/** The iron in somebody's own hand. Whatever is not near a pad still turns the board. */
function Iron({ sc, fig }: { sc: FigureScene; fig: Figure }) {
  const [hot, setHot] = useState<Pad | null>(null);
  const [melts, setMelts] = useState<readonly Melt[]>([]);
  const iron = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null), dots = useRef<SVGPathElement>(null), drops = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const held = useRef<Pad | null>(null);
  const pads = () => unsoldered(fig, benchOf(ws.get(), fig)).flatMap((part) => fig.board.parts[part].joints!.map((_, joint): Pad => ({ part, joint, at: sc.spot(part, joint)! })));

  useAfter(sc, (sp) => {
    const r = Math.max(3.2, Math.min(7, sp.cam.zoom * 0.95));
    // One path for all of them, so a board with a hundred pads costs no more than one.
    dots.current?.setAttribute('d', pads().map(({ at }) => { const [x, y] = sp.screen(at); return `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${(r * 0.72).toFixed(1)} 0 1 0 ${(r * 2).toFixed(1)} 0a${r.toFixed(1)} ${(r * 0.72).toFixed(1)} 0 1 0-${(r * 2).toFixed(1)} 0`; }).join(''));
    if (hot) { const [x, y] = sp.screen(hot.at); put(ring.current, x, y); put(iron.current, x, y); }
    melts.forEach((m, i) => [...(drops.current?.children[i]?.children ?? [])].forEach((el, k) => { const [x, y] = sp.screen(k < m.at.length ? m.at[k] : m.from); put(el as HTMLElement, x, y); }));
  });
  useEffect(() => {
    const cool = (soon = false) => { clearTimeout(timer.current); if (held.current && soon) toast(V2.solder.soon); held.current = null; setHot(null); };
    const near = (t: Touch) => nearestPad(pads(), (p) => sc.space.screen(p), t.x, t.y, REACH[t.type === 'mouse' ? 'mouse' : 'finger']);
    const melt = (p: Pad) => {
      held.current = null;
      setHot(null);
      const b = benchOf(ws.get(), fig);
      if (b.soldered.includes(p.part)) return;
      // The tip is hot now, so the other legs of the same part follow in one stroke.
      const n = ++count, at = fig.board.parts[p.part].joints!.map((_, k) => sc.spot(p.part, k)!).sort((u, v) => Math.hypot(u[0] - p.at[0], u[1] - p.at[1]) - Math.hypot(v[0] - p.at[0], v[1] - p.at[1]));
      if (!calm()) { setMelts((m) => [...m, { n, at, from: p.at }]); setTimeout(() => setMelts((m) => m.filter((x) => x.n !== n)), 1300); }
      patchBench(fig, { soldered: [...b.soldered, p.part] });
      play('sizzle');
      buzz('solder');
      const now = benchOf(ws.get(), fig);
      if (unsoldered(fig, now).length) return;
      if (complete(fig, now)) done(fig.id, 'solder');
      play('done');
      toast(V2.solder.done);
    };
    const warm = (p: Pad | null) => {
      if (p && held.current && p.part === held.current.part && p.joint === held.current.joint) return;
      clearTimeout(timer.current);
      held.current = p;
      setHot(p);
      if (p) timer.current = setTimeout(() => melt(p), HOLD);
    };
    const float = (t: Touch | null) => { const el = iron.current; if (!el) return; el.hidden = !t || t.type !== 'mouse'; if (t) put(el, t.x, t.y); };
    const back = sc.space.lend({
      hover: float,
      grab: (t) => { float(t); const p = near(t); if (!p) return false; warm(p); return true; },
      drag: (t) => { float(t); warm(near(t)); },
      drop: (t) => { cool(t !== null); float(t); },
    });
    return () => { cool(); back(); };
    // The hands read the stores themselves, so they only change with the board they work on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sc, fig]);

  const place = (p: V3): CSSProperties => { const [x, y] = sc.space.screen(p); return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` }; };
  return (
    <>
      <svg className="v2-pads" aria-hidden="true"><path ref={dots} /></svg>
      <div ref={drops}>{melts.map((m) => (
        <div key={m.n}>
          {m.at.map((p, k) => <div key={k} className="v2-at" style={place(p)}><i className="v2-drop" style={{ animationDelay: `${Math.min(k * 26, 420)}ms` }} /></div>)}
          <div className="v2-at" style={place(m.from)}><svg className="v2-puff" viewBox="-20 -20 40 28" width="40" height="28" aria-hidden="true"><path d={CLOUD} /></svg></div>
        </div>
      ))}</div>
      {hot && <div key={`${hot.part}.${hot.joint}`} ref={ring} className="v2-at" style={place(hot.at)}><svg className="v2-ring" viewBox="-22 -22 44 44" width="44" height="44" aria-hidden="true"><circle r="17" /><circle r="17" pathLength="1" /></svg></div>}
      <div ref={iron} className="pinned-at" hidden={!hot}><svg className="iron" viewBox="-6 -96 110 104" width="110" height="104" aria-hidden="true"><IronShape /></svg></div>
    </>
  );
}
/** A way to solder by hand, next to the button that does it all. It only shows while something is waiting for solder. */
export function Solder({ sc, fig }: { sc: FigureScene; fig: Figure }) {
  const text = useText();
  const left = useBench(fig, (b) => unsoldered(fig, b).length);
  const on = useWs((w) => w.holdToSolderMode === true);
  const busy = useSession((s) => s.busy !== null), fault = useSession((s) => s.fault !== null);
  const [finger] = useState(() => matchMedia('(pointer: coarse)').matches);
  if (!left || fault) return null;
  if (!on) return <button type="button" className="btn v2-own" disabled={busy} title={text(V2.solder.ownHint)} onClick={() => { ws.set({ holdToSolderMode: true }); play('lift'); }}><Icon n="solder" size={18} /><T t={V2.solder.own} /></button>;
  return (
    <>
      {!busy && <Iron sc={sc} fig={fig} />}
      <div className="v2-bar" role="group" aria-label={text(V2.solder.own)}>
        <p role="status"><b><T t={finger ? V2.solder.touch : V2.solder.hold} /></b><span><T t={fill(V2.solder.left, { n: left })} /></span></p>
        <button type="button" className="btn" disabled={busy} onClick={() => void solder()}><T t={V2.solder.all} /></button>
        <button type="button" className="btn quiet square" aria-label={text(V2.solder.stop)} title={text(V2.solder.stop)} onClick={() => ws.set({ holdToSolderMode: false })}><Icon n="close" size={18} /></button>
      </div>
    </>
  );
}
