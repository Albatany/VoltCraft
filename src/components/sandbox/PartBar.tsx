'use client';
import { play } from '@/lib/audio/engine';
import { BOX } from '@/lib/i18n/box';
import { KIND } from '@/lib/sandbox/catalog';
import { canWire, needsMcu, openLegs } from '@/lib/sandbox/hooks';
import { adjust, autoWire, partName, remove, resize, rig, turnIt, useBox, useSaved } from '@/lib/sandbox/session';
import type { SandboxPart } from '@/lib/storage/workspace';
import { useSession, useText, useWs } from '@/lib/workbench/state';
import { toDeck } from '../bench/Actions';
import { Setting } from '../bench/Controls';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { isLive, World } from './Live';
import { Nudge } from './Nudge';
import { Thumb } from './Thumb';

/** Colours are quicker to pick by eye than by name. */
function Hues({ p }: { p: SandboxPart }) {
  const text = useText();
  const c = KIND[p.kind].set.find((x) => x.id === 'color');
  if (c?.kind !== 'pick') return null;
  return <div className="hues" role="group" aria-label={text(c.label)}>{c.options.map((o) => <button key={o.v} type="button" aria-pressed={p.v.color === o.v} aria-label={text(o.label)} title={text(o.label)} style={{ background: `var(--${o.v}-t)` }} onClick={() => adjust(p.id, { color: o.v })} />)}</div>;
}

/** Settings worth changing without opening the panel. */
const QUICK: Record<string, string> = { res: 'ohms', lamp: 'type', batt: 'type', buzzer: 'type', neo: 'count', motor: 'use', fuse: 'amps' };
/** The part in focus: the one setting that matters most, and what can be done with it. */
export function PartBar() {
  const text = useText();
  const sel = useSession((s) => s.sel);
  const tool = useBox((b) => b.tool !== null);
  const p = useSaved((s) => s.parts.find((x) => x.id === sel));
  const parts = useSaved((s) => s.parts);
  const slab = useSaved((s) => s.boards.find((b) => sel === `bb${b.n}`));
  const burnt = useBox(() => !!sel && rig.state.get(sel)?.burnt != null);
  // Wiring it up in one go would give a puzzle away.
  const riddle = useWs((w) => w.aside !== undefined);
  if (tool || (!p && !slab)) return null;
  const off = <button type="button" className="btn square" aria-label={text(BOX.remove)} title={text(BOX.remove)} onClick={() => remove(sel!)}><Icon n="trash" size={18} /></button>;
  const spin = <button type="button" className="btn square" aria-label={text(BOX.turn)} title={text(BOX.turn)} onClick={turnIt}><Icon n="turn" size={18} /></button>;
  if (slab) return (
    <div className="partbar" role="group" aria-label={text(BOX.picked)}>
      <Thumb id="slab" />
      <div><b><T t={BOX.slab} /></b><div className="seg" role="group" aria-label={text(BOX.size)}>{([17, 30, 63] as const).map((c) => <button key={c} type="button" aria-pressed={slab.cols === c} onClick={() => resize(slab.n, c)}><T t={BOX.sizes[c]} /></button>)}</div></div>
      <Nudge />
      <div className="does">{spin}{off}</div>
    </div>
  );
  const k = KIND[p!.kind], c = k.set.find((x) => x.id === QUICK[p!.kind]), wire = p!.kind === 'wire';
  return (
    <div className="partbar" role="group" aria-label={text(BOX.picked)}>
      <Thumb id={p!.kind} />
      <div>
        <b><T t={partName(p!)} /></b>
        {burnt ? <button type="button" className="btn primary" onClick={() => { rig.renew(p!.id); play('snap'); }}><Icon n="repair" size={18} /><T t={BOX.replace} /></button>
          : wire || p!.kind === 'led' ? <Hues p={p!} />
          : isLive(p!.kind) ? <World p={p!} /> : c ? <Setting c={c.kind === 'num' ? { ...c, common: c.common.slice(0, 4) } : c} value={p!.v[c.id]} onValue={(v) => adjust(p!.id, { [c.id]: v })} /> : <span className="quiet"><T t={k.plain} /></span>}
      </div>
      {!riddle && canWire(p!.kind) && (!needsMcu(p!.kind) || parts.length > 1) && openLegs(parts, p!).length > 0 && <button type="button" className="btn wireit" title={text(BOX.wireItHint)} onClick={() => autoWire(p!.id)}><Icon n="wire" size={18} /><T t={BOX.wireIt} /></button>}
      {!wire && !burnt && <Nudge />}
      <div className="does">
        {!wire && spin}{off}
        <button type="button" className="btn square" aria-label={text(BOX.more)} title={text(BOX.more)} onClick={() => toDeck('study')}><Icon n="tune" size={18} /></button>
      </div>
    </div>
  );
}
