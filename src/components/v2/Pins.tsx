'use client';
import { useMemo, useRef } from 'react';
import type { Figure } from '@/lib/curriculum/types';
import type { L10n } from '@/lib/i18n/types';
import { gripOf } from '@/lib/sandbox/table';
import { partName, saved, useSaved } from '@/lib/sandbox/session';
import type { BenchScene } from '@/lib/solid/bench';
import type { FigureScene } from '@/lib/solid/figure';
import type { V3 } from '@/lib/solid/solid';
import type { Space } from '@/lib/solid/space';
import { leads } from '@/lib/v2/leads';
import { PINMAP } from '@/lib/v2/pinmap';
import { useV2 } from '@/lib/v2/store';
import { useBench } from '@/lib/workbench/state';
import { put, useAfter } from '../bench/overlay';
import { T } from '../ui/T';

/** A line from a pin to what it drives: both ends in the scene, and a name for each. */
interface Link { key: string; pin: string; to: L10n | null; from: () => V3 | null; end: () => V3 | null }

/** Ink over the picture: a halo on the pin, a dashed line, and a halo on the part that answers. */
function Ink({ sc, list }: { sc: { space: Space }; list: readonly Link[] }) {
  const box = useRef<HTMLDivElement>(null), lines = useRef<SVGSVGElement>(null);
  useAfter(sc, (sp) => { const rows: [number, number, number][] = []; list.forEach((l, i) => {
    const g = lines.current?.children[i], [a, b] = [l.from(), l.end()], path = g?.firstElementChild, tags = [...(box.current?.children ?? [])].slice(i * 2, i * 2 + 2) as HTMLElement[];
    if (!g || !a) return;
    const [x, y] = sp.screen(a), off = (u: number, v: number) => u < -20 || u > sp.w + 20 || v < -20 || v > sp.h + 20;
    g.children[1].setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    // Pins stand closer together than their names, so a name moves up until it has room.
    const label = (el: HTMLElement, h: number, top: number) => { const w = el.firstElementChild!.clientWidth + 8; let t = top; for (let k = 0; k < 9 && rows.some(([a, b, c]) => Math.abs(a - h) < (w + c) / 2 && Math.abs(b - t) < 21); k++) t -= 21; rows.push([h, t, w]); put(el, h, t); };
    tags[0].hidden = off(x, y) || list.slice(0, i).some((o) => o.pin === l.pin);
    if (!tags[0].hidden) label(tags[0], x, y - 15);
    (g.children[2] as SVGElement).style.display = b ? '' : 'none';
    tags[1].hidden = !b;
    if (!b) { path!.setAttribute('d', ''); return; }
    const [u, v] = sp.screen(b), up = Math.min(y, v) - Math.min(64, 22 + Math.hypot(u - x, v - y) * 0.22);
    path!.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}C${(x + (u - x) * 0.18).toFixed(1)} ${up.toFixed(1)} ${(x + (u - x) * 0.82).toFixed(1)} ${up.toFixed(1)} ${u.toFixed(1)} ${v.toFixed(1)}`);
    g.children[2].setAttribute('transform', `translate(${u.toFixed(1)} ${v.toFixed(1)})`);
    tags[1].hidden = off(u, v) || list.slice(0, i).some((o) => o.to?.en === l.to?.en && o.end()?.join() === b.join());
    if (!tags[1].hidden) label(tags[1], u, v - 16);
  }); });
  return (
    <div className="v2-links" aria-hidden="true">
      <svg ref={lines}>{list.map((l) => <g key={l.key}><path className="v2-lead" /><g><circle className="v2-halo" r="9" /></g><g><circle className="v2-halo" r="13" /></g></g>)}</svg>
      <div ref={box}>{list.flatMap((l) => [<div key={`${l.key}.a`} className="v2-at"><b className="v2-tag">{l.pin}</b></div>, <div key={`${l.key}.b`} className="v2-at"><b className="v2-tag" data-to="">{l.to && <T t={l.to} />}</b></div>])}</div>
    </div>
  );
}
/** Shows where the line of code under the caret leads on a device. */
export function FigurePins({ sc, fig }: { sc: FigureScene; fig: Figure }) {
  const placed = useBench(fig, (b) => b.placed);
  const pins = useV2((s) => s.pins), kinds = useV2((s) => s.kinds), map = PINMAP[fig.id];
  const list = useMemo(() => pins.flatMap((g): Link[] => {
    const s = map?.pins[g];
    if (!s) return [];
    const [part, joint] = s.at, from = () => { const top = sc.tip(part), at = joint === undefined ? null : sc.spot(part, joint); return at && top ? [at[0], at[1], placed.includes(part) ? top[2] : 0] as const : top; };
    const meant = s.to.filter((t) => kinds.includes(t)), to = meant.length ? meant : s.to;
    return (to.length ? to : [null]).map((to) => ({ key: `${g}.${to}`, pin: s.name, to: to ? fig.parts[to].name : null, from, end: () => (to ? sc.tip(to) : null) }));
  }).slice(0, 8), [pins, kinds, map, sc, fig, placed]);
  return list.length ? <Ink sc={sc} list={list} /> : null;
}
/** The same on the table, where the wires themselves say what hangs on a pin. */
export function TablePins({ sc }: { sc: BenchScene }) {
  const pins = useV2((s) => s.pins), kinds = useV2((s) => s.kinds), parts = useSaved((s) => s.parts);
  const list = useMemo(() => leads(parts, pins, kinds).slice(0, 8).map((l): Link => ({ key: `${l.gpio}.${l.to?.id}`, pin: l.name, to: l.to ? partName(l.to) : null, from: () => gripOf(l.at, saved())?.at ?? null, end: () => (l.to ? sc.tip(l.to.id) : null) })), [parts, pins, kinds, sc]);
  return list.length ? <Ink sc={sc} list={list} /> : null;
}
