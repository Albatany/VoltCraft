'use client';
import { memo, useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { metaOf } from '@/lib/curriculum/meta';
import type { Figure } from '@/lib/curriculum/types';
import { UI } from '@/lib/i18n/ui';
import { fill } from '@/lib/i18n/types';
import type { Mark, P2 } from '@/lib/render/iso';
import { heatHex } from '@/lib/render/palette';
import { scorchMarks } from '@/lib/render/scorch';
import { buildScene, LIFT, THICK, type LiveView, type PartScene, type Scene } from '@/lib/render/scene';
import { calm, faultOf, placePart, placeSmd } from '@/lib/workbench/bench';
import { live, session, useBench, useLabs, useLive, useSession, useText, useWs, type Layer, type Live } from '@/lib/workbench/state';
import { IronShape, Lamp, path } from '../sandbox/pieces';
import { T } from '../ui/T';
import { LAYERS } from './layers';
import { Ink, InkG, place, type Frame } from './Ink';
import { useCamera } from './useCamera';
import { Zoom } from './Zoom';

const RANK: Record<Layer, number> = { core: 0, copper: 1, mask: 2, silk: 2, off: 3, smd: 4, th: 5, top: 6 };
const lift = (l: Layer): CSSProperties => ({ '--raise': l === 'core' ? 0 : LIFT[l] }) as CSSProperties;

function useView(f: Figure, on: boolean) {
  const lab = useLabs(f);
  return useMemo(() => (l: Live): LiveView => ({ lab, hw: l.hw, on, turn: l.turn }), [lab, on]);
}

const Heat = ({ id, shape }: { id: string; shape: readonly P2[] }) => {
  const t = useLive((l) => Math.round(l.temps[id] ?? 25));
  return <path className="heat" d={path(shape)} fill={heatHex(t)} />;
};
const Glow = ({ id, lens }: { id: string; lens: NonNullable<PartScene['lens']> }) => {
  const g = useLive((l) => { const x = l.on ? l.sim.glow?.[id] : undefined; return x && x.level > 0.02 ? `${x.hex} ${Math.min(1, x.level).toFixed(2)}` : ''; });
  if (!g) return null;
  const [hex, level] = g.split(' ');
  return <Lamp x={lens.p[0]} y={lens.p[1]} r={lens.r} hex={hex} level={Number(level)} />;
};

interface Piece { fig: Figure; scene: Scene; part: PartScene; i: number; drop: number }
const Part = memo(function Part({ fig, scene, part, i, drop }: Piece) {
  const { id } = part;
  const def = fig.board.parts[id];
  const soldered = useBench(fig, (b) => b.soldered.includes(id));
  const usb = useBench(fig, (b) => b.usb);
  const sel = useSession((s) => s.sel === id);
  const exploded = useSession((s) => s.exploded);
  const thermal = useWs((w) => w.thermal);
  const view = useView(fig, usb);
  const key = useLive((l) => (def.live ? String(def.live.key(view(l))) : ''));
  const marks = useMemo((): readonly Mark[] => {
    const body = def.live && key !== '' ? scene.iso.capture(() => def.live!.draw(scene.iso, view(live.get())), 1000 + i * 97) : part.marks;
    return soldered ? [...part.joints.flatMap((j) => j.marks), ...body] : body;
    // `key` stands for everything in `view` that changes the drawing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def, key, part, scene, soldered, i]);
  const still = useMemo((): Frame | undefined => {
    if (!def.live) return undefined;
    const xs = part.shape.map((p) => p[0]), ys = part.shape.map((p) => p[1]);
    const [x, y] = [Math.min(...xs) - 12, Math.min(...ys) - 12];
    return [x, y, Math.max(...xs) + 12 - x, Math.max(...ys) + 12 - y];
  }, [def, part]);
  return (
    <Ink marks={marks} view={scene.view} frame={still} className={`part${drop >= 0 ? ' drop' : ''}${sel ? ' sel' : ''}`}
      style={{ ...lift(part.lift), zIndex: exploded ? RANK[part.lift] * 100 + i : 100 + i, animationDelay: drop > 0 ? `${drop}ms` : undefined }}>
      {part.lens && <Glow id={id} lens={part.lens} />}
      {thermal && <Heat id={id} shape={part.shape} />}
      <path className="hit" d={path(part.shape)} onClick={() => session.set({ sel: sel ? null : id, layer: null, deck: session.get().deck === 'fault' ? 'fault' : 'study' })} />
    </Ink>
  );
});

/** Outlines of parts still in the tray. The nearest way to place one is to tap it. */
function Ghosts({ scene, fig, placed }: { scene: Scene; fig: Figure; placed: readonly string[] }) {
  const left = scene.parts.filter((p) => !placed.includes(p.id));
  const next = Object.keys(fig.board.parts).find((id) => fig.board.parts[id].lift !== 'smd' && !placed.includes(id));
  return (
    <svg className="ghosts" viewBox={scene.view.join(' ')} aria-hidden="true">
      {left.map((p) => (
        <path key={p.id} d={path(p.ghost)} data-next={p.id === next || undefined} data-smd={p.lift === 'smd' || undefined} onClick={() => (p.lift === 'smd' ? void placeSmd() : placePart(p.id))} />
      ))}
    </svg>
  );
}
function Dims({ scene }: { scene: Scene }) {
  const { a, b, c, L, W } = scene.dims;
  const off = (p: P2, q: P2, t: string) => {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    // Offset away from the board: downwards on both front edges.
    const n: P2 = [((q[1] - p[1]) / d) * (q[1] > p[1] ? -1 : 1) * 22, Math.abs((q[0] - p[0]) / d) * 22];
    const [s, e]: [P2, P2] = [[p[0] + n[0], p[1] + n[1]], [q[0] + n[0], q[1] + n[1]]];
    const slope = (Math.atan2(e[1] - s[1], e[0] - s[0]) * 180) / Math.PI;
    return (
      <g key={t}>
        <path d={`M${p[0] + n[0] * 0.35} ${p[1] + n[1] * 0.35}L${p[0] + n[0] * 1.25} ${p[1] + n[1] * 1.25}M${q[0] + n[0] * 0.35} ${q[1] + n[1] * 0.35}L${q[0] + n[0] * 1.25} ${q[1] + n[1] * 1.25}M${s[0]} ${s[1]}L${e[0]} ${e[1]}`} />
        <text transform={`translate(${(s[0] + e[0]) / 2} ${(s[1] + e[1]) / 2 + 17}) rotate(${slope})`} textAnchor="middle">{t}</text>
      </g>
    );
  };
  return <svg className="dims" viewBox={scene.view.join(' ')} aria-hidden="true">{off(a, b, `${L} mm`)}{off(b, c, `${W} mm `)}</svg>;
}
function Cable({ scene, on }: { scene: Scene; on: boolean }) {
  const [x, y] = scene.cable.out;
  return <Ink marks={scene.cable.marks} view={scene.view} className="cable" style={{ zIndex: y < 0 ? 60 : 900, '--ox': (x * 1.6).toFixed(0), '--oy': (y * 1.6).toFixed(0), opacity: on ? 1 : 0, transform: on ? 'none' : undefined } as CSSProperties} />;
}
function Iron({ scene }: { scene: Scene }) {
  const iron = useSession((s) => s.iron);
  if (!iron) return null;
  const p = scene.parts.find((x) => x.id === iron.part)?.joints[iron.joint]?.p;
  if (!p) return null;
  const [x, y, w, h] = scene.view;
  return (
    <svg className="iron" viewBox="-6 -96 110 104" aria-hidden="true" style={{ left: `${((p[0] - x) / w) * 100}%`, top: `${((p[1] - y) / h) * 100}%`, width: `${(110 / w) * 100}%` }}><IronShape /></svg>
  );
}
const CLOUD = 'a13 13 0 0 1 2-26 17 17 0 0 1 32-4 13.5 13.5 0 0 1 8 24 10 10 0 0 1-9 6z';
function Fx({ scene, fig }: { scene: Scene; fig: Figure }) {
  const id = useSession((s) => s.fault);
  const x = faultOf(fig, id);
  const part = x && scene.parts.find((p) => p.id === x.part);
  const face = useMemo(() => {
    if (!part) return [];
    const wide = (k: 0 | 1) => { const n = part.shape.map((p) => p[k]); return Math.max(...n) - Math.min(...n); };
    return scorchMarks(Math.max(18, Math.min(29, Math.min(wide(0), wide(1)) * 0.2)), 4);
  }, [part]);
  if (!x || !part) return null;
  const f: Frame = [part.mid[0] - 80, part.mid[1] - 130, 160, 170];
  const burnt = x.fx === 'smoke' || x.fx === 'spark';
  return (
    <svg key={id} className={`fx ${x.fx}`} viewBox="-80 -130 160 170" style={place(f, scene.view)} aria-hidden="true">
      {burnt && [[-56, 4], [14, -2], [-22, -12]].map(([u, v], i) => <path key={i} className="cloud" style={{ animationDelay: `${0.15 + i * 0.85}s` }} d={`M${u} ${v}${CLOUD}`} />)}
      {burnt && <g className="face" onClick={() => void import('@/lib/workbench/egg').then((m) => m.tease('poke'))}><g className="pop"><InkG marks={face} /></g></g>}
      {burnt && <path className="bolt" d="M0-14 8-40 16-24 34-44 24-16 48-14 26 0 40 20 14 10 4 32-4 10-30 22-16 2-44-6-16-14-30-40-8-24Z" />}
      {x.fx === 'heat' && [-22, 0, 22].map((u, i) => <path key={u} className="wave" style={{ animationDelay: `${i * 0.4}s` }} d={`M${u}-16c-12-13 12-20 0-34s12-20 0-34`} />)}
      {(x.fx === 'dead' || x.fx === 'glitch') && <path className="mark" d="M0-34V-8M0 4v2M-30 18 0-52 30 18Z" />}
    </svg>
  );
}

interface Flag { id: string; x: number; y: number; tip: number; s: string; hot: boolean }
/** Live values on stalks above their parts, stacked so they never overlap. */
function Flags({ scene, fig, unit, placed }: { scene: Scene; fig: Figure; unit: number; placed: readonly string[] }) {
  const text = useText();
  const thermal = useWs((w) => w.thermal);
  const sel = useSession((s) => s.sel);
  const list = useLive((l) => {
    const out: string[] = [];
    if (thermal) {
      const hot = placed.filter((id) => id !== sel && (l.temps[id] ?? 25) > 32).sort((a, b) => l.temps[b] - l.temps[a]).slice(0, unit > 0.7 ? 5 : 2);
      for (const id of hot) out.push(`${id}\t${Math.round(l.temps[id])} °C`);
      if (sel && placed.includes(sel)) out.push(`${sel}\t${Math.round(l.temps[sel] ?? 25)} °C`);
    } else if (l.on && unit > 0.62) for (const [id, s] of Object.entries(l.sim.tag ?? {})) if (placed.includes(id) && id !== sel) out.push(`${id}\t${s}`);
    if (!thermal && sel && placed.includes(sel)) out.push(`${sel}\t${(l.on && l.sim.tag?.[sel]) || ''}`);
    return out.join('\n');
  });
  const flags = useMemo(() => {
    const done: (Flag & { w: number })[] = [];
    const rows = list.split('\n').filter(Boolean).map((r) => r.split('\t')).flatMap(([id, s]) => { const p = scene.parts.find((q) => q.id === id); return p ? [{ p, id, s }] : []; }).sort((a, b) => a.p.tip[1] - b.p.tip[1]);
    const H = 30 / unit;
    for (const { p, id, s } of rows) {
      const name = id === sel ? text(fig.parts[id].name) : '';
      const label = [name, s].filter(Boolean).join(name && s ? ': ' : '');
      const w = (label.length * 7.4 + 22) / unit;
      const [vx, , vw] = scene.view;
      const x = Math.max(vx + w / 2, Math.min(vx + vw - w / 2, p.tip[0]));
      let y = p.tip[1] - 22 / unit;
      for (let k = 0; k < 14 && done.some((d) => Math.abs(d.x - x) < (d.w + w) / 2 && Math.abs(d.y - y) < H); k++) y -= H / 2;
      done.push({ id, x, y, tip: p.tip[1], s: label, hot: thermal, w });
    }
    return done;
  }, [list, scene, unit, sel, text, fig, thermal]);
  const [vx, vy, vw, vh] = scene.view;
  return flags.map((f) => (
    <span key={f.id} className={`flag${f.id === sel ? ' sel' : ''}`} style={{ left: `${((f.x - vx) / vw) * 100}%`, top: `${((f.y - vy) / vh) * 100}%`, '--stalk': (f.tip - f.y).toFixed(0) } as CSSProperties}><b>{f.s}</b></span>
  ));
}

function Callouts({ scene, fig, z }: { scene: Scene; fig: Figure; z: number }) {
  const layer = useSession((s) => s.layer);
  const kinds = useMemo(() => new Set(Object.values(fig.board.parts).map((p) => p.lift ?? 'th')), [fig]);
  const [vx, vy, vw, vh] = scene.view;
  const right = scene.outline.reduce((m, p) => (p[0] > m[0] ? p : m));
  return LAYERS.filter((l) => l.id === 'core' || l.id === 'copper' || l.id === 'mask' || kinds.has(l.id as 'smd')).map((l) => (
    <button key={l.id} type="button" className="callout" aria-pressed={layer === l.id} style={{ left: `${((right[0] - vx) / vw) * 100}%`, top: `${((right[1] - (l.id === 'core' ? 0 : LIFT[l.id as 'smd']) - vy) / vh) * 100}%`, '--k': (1 / z).toFixed(3) } as CSSProperties}
      onClick={() => session.set({ layer: layer === l.id ? null : l.id, sel: null, deck: 'study' })}>
      <T t={l.short} />
    </button>
  ));
}

/** The flat drawing, for devices that cannot show the bench in 3D. */
export default function Stage({ fig, children }: { fig: Figure; children?: React.ReactNode }) {
  const scene = useMemo(() => buildScene(fig.board), [fig]);
  const text = useText();
  const placed = useBench(fig, (b) => b.placed);
  const usb = useBench(fig, (b) => b.usb);
  const powered = useSession((s) => faultOf(fig, s.fault)?.stops !== 'power') && usb;
  const exploded = useSession((s) => s.exploded);
  const layer = useSession((s) => s.layer);
  const arriving = useSession((s) => s.fresh);
  const labels = useWs((w) => w.labels);
  const thermal = useWs((w) => w.thermal);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // Once separated the copper stays mounted, so closing the view can animate.
  const [opened, setOpened] = useState(false);
  if (exploded && !opened) setOpened(true);
  const [, , vw, vh] = scene.view;
  const plate = Math.min(size.w, (size.h * vw) / vh) || 1;
  const unit = plate / vw;
  const home = useCallback(() => {
    if (!exploded || !size.w) return { x: 0, y: 0, z: 1 };
    const tall = vh + LIFT.top;
    const gutter = size.w < 520 ? 104 : 190;
    const z = Math.min(1, size.h / (tall * unit + 30), (size.w - gutter) / plate);
    // Centre the stack, leaving room for the layer names on its right.
    return { x: (size.w * (1 - z)) / 2 - gutter / 2, y: (size.h * (1 - z)) / 2 + (LIFT.top * unit * z) / 2, z };
  }, [exploded, size, vh, unit, plate]);
  const { box, cam, zoom, fit, by } = useCamera(home);
  useEffect(() => {
    const b = box.current!;
    const o = new ResizeObserver(() => setSize({ w: b.clientWidth, h: b.clientHeight }));
    o.observe(b);
    return () => o.disconnect();
  }, [box]);
  useEffect(() => { fit(!calm()); }, [fit, home, fig]);

  const css = { '--vw': vw, '--vh': vh } as CSSProperties;
  return (
    <div ref={box} className="stage" role="group" tabIndex={0} aria-label={text(fill(UI.stage, { name: metaOf(fig.id).name }))}
      data-on={powered || undefined} data-exploded={exploded || undefined} data-thermal={thermal || undefined} data-labels={labels || undefined} data-layer={layer ?? undefined}>
      <div ref={cam} className="cam">
        <div className="plate" style={css}>
          <svg className="cast" viewBox={scene.view.join(' ')} aria-hidden="true">{[5, 10, 16].map((d) => <path key={d} d={path(scene.outline)} transform={`translate(${d * 0.7} ${d + THICK * scene.scale})`} />)}</svg>
          {scene.under.length > 0 && <Ink marks={scene.under} view={scene.view} style={{ zIndex: 0 }} />}
          {labels && !exploded && <Dims scene={scene} />}
          <Ink marks={scene.core} view={scene.view} className="layer l-core" style={{ ...lift('core'), zIndex: 1 }} />
          {opened && <Ink marks={scene.copper} view={scene.view} className="layer l-copper" style={{ ...lift('copper'), zIndex: 2 }} />}
          <Ink marks={scene.mask} view={scene.view} className="layer l-mask" style={{ ...lift('mask'), zIndex: 3 }}>{thermal && <path className="heat" d={path(scene.outline)} fill={heatHex(25)} />}</Ink>
          {!exploded && <Ghosts scene={scene} fig={fig} placed={placed} />}
          <Cable scene={scene} on={usb && !exploded} />
          {scene.parts.map((p, i) => placed.includes(p.id) && <Part key={p.id} fig={fig} scene={scene} part={p} i={i} drop={arriving.includes(p.id) ? (arriving.length > 1 ? arriving.indexOf(p.id) * 45 : 0) : -1} />)}
          <Fx scene={scene} fig={fig} />
          <Iron scene={scene} />
          {labels && !exploded && size.w > 0 && zoom < 1.35 && <Flags scene={scene} fig={fig} unit={unit} placed={placed} />}
          {exploded && <Callouts scene={scene} fig={fig} z={zoom} />}
        </div>
      </div>
      {thermal && <p className="ramp"><span>25 °C</span><i aria-hidden="true" /><span>150 °C</span></p>}
      <Zoom zoom={zoom} fit={fit} by={by} />
      {children}
    </div>
  );
}
