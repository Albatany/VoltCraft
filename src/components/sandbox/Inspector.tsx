'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { play } from '@/lib/audio/engine';
import { si } from '@/lib/format';
import { BOX, CLIP_NOTES } from '@/lib/i18n/box';
import { fill, type L10n } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { isTerm, join, LIMIT, mates, net, railHoles, spoken, split, term, unterm, type Hole, type Slab } from '@/lib/sandbox/board';
import { isMcu, KIND } from '@/lib/sandbox/catalog';
import { canWire, wishOf } from '@/lib/sandbox/hooks';
import { exampleFor } from '@/lib/sandbox/python';
import { adjust, autoWire, box, connect, openExample, partName, readings, remove, resize, rig, swapLegs, take, takeBoard, turnIt, useBox, useSaved } from '@/lib/sandbox/session';
import { NOTES } from '@/lib/sandbox/starters';
import { isFull } from '@/lib/sandbox/table';
import { Trace } from '@/lib/sandbox/trace';
import { topVolts } from '@/lib/sandbox/volts';
import type { SandboxPart } from '@/lib/storage/workspace';
import { session, useSession, useText, useWs } from '@/lib/workbench/state';
import { toDeck } from '../bench/Actions';
import { Readings, Setting } from '../bench/Controls';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { placeName } from './Board';
import { isLive, World } from './Live';

const two = (f: (l: 'id' | 'en') => string): L10n => ({ id: f('id'), en: f('en') });
/** Every leg, what it is joined to, and a list to join it to something else. The way to build without aiming. */
function Legs({ p }: { p: SandboxPart }) {
  const text = useText();
  const parts = useSaved((s) => s.parts), boards = useSaved((s) => s.boards);
  const t = useMemo(() => new Trace(parts), [parts]);
  const legs = KIND[p.kind].legs, mcu = t.mcu;
  const free = (h: Hole): Hole | null => { if (isTerm(h)) return isFull(h, parts) ? null : h; return mates(h, boards).filter((x) => !isFull(x, parts)).sort((a, b) => 'abjcidheg'.indexOf(split(a)[0]) - 'abjcidheg'.indexOf(split(b)[0]))[0] ?? null; };
  const rows = legs.map((l, i) => { const h = t.leg(p, l), on = t.on(h).filter((q) => q.p !== p || (q.i !== i && !l.includes('~'))); return { l, i, h, on }; }).filter(({ l, on }) => !isMcu(p.kind) || on.length || !l.includes('~')).filter(({ on }) => !isMcu(p.kind) || on.length > 0);
  if (isMcu(p.kind) && !rows.length) return null;
  const goals = (h: Hole) => {
    const rails = boards.flatMap((b) => ['L+', 'L-', 'R+', 'R-'].flatMap((r) => { for (let n = 1; n <= railHoles(b.cols); n++) { const x = join(r, n, b.n); if (!isFull(x, parts)) return [{ v: x, name: `${r[0] === 'L' ? text(BOX.front) : text(BOX.back)} ${r[1] === '+' ? '+' : '−'}${b.n > 1 ? ` (${b.n})` : ''}` }]; } return []; }));
    const pins = mcu && mcu !== p ? KIND[mcu.kind].legs.flatMap((l) => { const x = free(mcu.on ? term(mcu.id, l) : t.leg(mcu, l)); return x ? [{ v: x, name: spoken(`x.${l}`) }] : []; }) : [];
    // Legs that share a strip offer the same hole, so each strip is listed once.
    const seen = new Set<string>(), rest = parts.flatMap((q) => (q === p || q === mcu || q.kind === 'wire' ? [] : KIND[q.kind].legs.flatMap((l) => { const at = t.leg(q, l), x = net(at) === net(h) || seen.has(net(at)) ? null : free(at); if (!x) return []; seen.add(net(at)); return [{ v: x, name: `${text(partName(q))} ${spoken(`x.${l}`)}` }]; }))).slice(0, 60);
    return { pins, rails, rest };
  };
  return (
    <details className="fold wiring" open={legs.length <= 16}>
      <summary><h4><T t={BOX.legTable} /></h4><Icon n="down" size={18} /></summary>
      <table className="legs"><tbody>
        {rows.map(({ l, i, h, on }) => {
          const wish = wishOf(p.kind, i, mcu?.kind), g = on.length ? null : goals(h), name = spoken(`x.${l}`);
          return (
            <tr key={l}>
              <th scope="row"><code>{name}</code></th>
              <td>{on.length ? <><T t={two((x) => on.slice(0, 4).map((q) => `${partName(q.p)[x]} ${KIND[q.p.kind].legs.length > 2 || isMcu(q.p.kind) || q.p.kind === 'led' ? spoken(`x.${KIND[q.p.kind].legs[q.i]}`) : ''}`.trim()).join(', '))} />
                {parts.filter((w) => w.kind === 'wire' && w.at.some((x) => net(x) === net(h))).slice(0, 1).map((w) => <button key={w.id} type="button" className="btn quiet square" aria-label={text(fill(BOX.unwire, { leg: name }))} title={text(fill(BOX.unwire, { leg: name }))} onClick={() => { remove(w.id); session.set({ sel: p.id }); }}><Icon n="close" size={16} /></button>)}</>
                : (
                  <select className="input" aria-label={text(fill(BOX.joinTo, { leg: name }))} value="" onChange={(e) => { const from = free(h); if (from && connect(from, e.target.value)) session.set({ sel: p.id }); }}>
                    <option value="">{text(BOX.legFree)}{wish && mcu ? `, ${text(BOX.suggest)} ${wish}` : ''}</option>
                    {g!.pins.length > 0 && <optgroup label={text(fill(BOX.pinsOf, { part: partName(mcu!) }))}>{g!.pins.map((o) => <option key={o.v} value={o.v}>{o.name}</option>)}</optgroup>}
                    {g!.rails.length > 0 && <optgroup label={text(BOX.toRail)}>{g!.rails.map((o) => <option key={o.v} value={o.v}>{o.name}</option>)}</optgroup>}
                    {g!.rest.length > 0 && <optgroup label={text(BOX.otherLegs)}>{g!.rest.map((o) => <option key={o.v} value={o.v}>{o.name}</option>)}</optgroup>}
                  </select>
                )}</td>
            </tr>
          );
        })}
      </tbody></table>
    </details>
  );
}
function Part({ p }: { p: SandboxPart }) {
  const text = useText();
  const k = KIND[p.kind];
  const parts = useSaved((s) => s.parts);
  const burnt = useBox(() => rig.of(p.id).burnt !== null);
  const on = useBox(() => rig.usb), riddle = useWs((w) => w.aside !== undefined);
  const sample = useMemo(() => exampleFor(parts, 'en')?.parts.includes(p.id), [parts, p.id]);
  // Values move thirty times a second, so the text decides when to draw again.
  const list = useBox(() => (rig.usb ? readings(p).map((r) => `${r.label.id}\t${r.label.en}\t${r.value}\t${r.state ?? ''}`).join('\n') : ''));
  const reads = list.split('\n').filter(Boolean).map((r) => { const [id, en, value, state] = r.split('\t'); return { label: { id, en }, value, ...(state ? { state: state as 'ok' } : {}) }; });
  const world = isLive(p.kind) && !['supply', 'pot', 'ldr', 'sonar', 'soil', 'gas', 'dht'].includes(p.kind) && ['btn', 'touch', 'vib', 'mic', 'keypad', 'ir'].includes(p.kind);
  return (
    <div className="inspect" aria-live="polite">
      <h3><T t={k.name} /></h3>
      <p className="lead-in"><T t={k.plain} /></p>
      <p><T t={k.text} /></p>
      {p.kind !== 'wire' && <p className="against"><Link href={`/compare?a=${p.kind}`} prefetch={false}><T t={BOX.against} /></Link></p>}
      {burnt && <><p className="alarm"><Icon n="warn" size={18} /><T t={BOX.isBurnt} /></p><button type="button" className="btn primary" onClick={() => { rig.renew(p.id); play('snap'); }}><Icon n="repair" size={18} /><T t={BOX.replace} /></button></>}
      <div className="row">
        {!riddle && canWire(p.kind) && <button type="button" className="btn" title={text(BOX.wireItHint)} onClick={() => autoWire(p.id)}><Icon n="wire" size={18} /><T t={BOX.wireIt} /></button>}
        {!riddle && sample && <button type="button" className="btn" onClick={() => { if (openExample()) toDeck('code'); }}><Icon n="code" size={18} /><T t={BOX.sample} /></button>}
      </div>
      {k.set.length > 0 && <div className="settings">{k.set.map((c) => <Setting key={c.id} c={c} value={p.v[c.id]} onValue={(v) => adjust(p.id, { [c.id]: v })} />)}</div>}
      {world && <World p={p} />}
      {on && !burnt && <Readings list={reads} />}
      {p.kind !== 'wire' && <Legs p={p} />}
      <div className="row">
        <button type="button" className="btn" onClick={() => take(p.kind, { v: p.v, part: p.id })} hidden={p.kind === 'wire'}><Icon n="place" size={18} /><T t={BOX.move} /></button>
        {p.kind !== 'wire' && <button type="button" className="btn" onClick={turnIt}><Icon n="turn" size={18} /><T t={BOX.turn} /></button>}
        {k.fit === 'free' && p.kind !== 'wire' && !p.on && <button type="button" className="btn" onClick={() => swapLegs(p)}><Icon n="flip" size={18} /><T t={BOX.flip} /></button>}
        {k.fit === 'free' && p.at.length === 2 && <button type="button" className="btn" onClick={() => box.set({ meter: 'V', red: p.at[0], black: p.at[1], tool: null })}><Icon n="meter" size={18} /><T t={BOX.measure} /></button>}
        <button type="button" className="btn" aria-label={`${text(BOX.remove)} ${text(partName(p))}`} onClick={() => remove(p.id)}><Icon n="trash" size={18} /><T t={BOX.remove} /></button>
      </div>
    </div>
  );
}
function SlabCard({ s }: { s: Slab }) {
  const text = useText();
  const [typed, setTyped] = useState<string | null>(null);
  const over = typed !== null && Number(typed) > LIMIT.maxCols;
  const done = () => { if (typed !== null && Number(typed)) resize(s.n, Number(typed)); setTyped(null); };
  return (
    <div className="inspect" aria-live="polite">
      <h3><T t={BOX.slab} /></h3>
      <p><T t={BOX.slabText} /></p>
      <div className="field size"><span><label htmlFor="cols"><T t={BOX.cols} /></label></span>
        <div className="row">
          <input id="cols" className="input" type="number" inputMode="numeric" min={LIMIT.minCols} max={LIMIT.maxCols} value={typed ?? s.cols} onChange={(e) => setTyped(e.target.value)} onBlur={done} onKeyDown={(e) => { if (e.key === 'Enter') done(); }} />
          <div className="seg" role="group" aria-label={text(BOX.size)}>{([17, 30, 63] as const).map((c) => <button key={c} type="button" aria-pressed={s.cols === c} onClick={() => { setTyped(null); resize(s.n, c); }}><T t={BOX.sizes[c]} /> {c}</button>)}</div>
        </div>
        <small className={over ? 'alarm' : 'quiet'} role="status"><T t={over ? fill(BOX.biggest, { c: LIMIT.maxCols }) : fill(BOX.sizeHint, { a: LIMIT.minCols, b: LIMIT.maxCols })} /></small>
      </div>
      <div className="row">
        <button type="button" className="btn" onClick={() => takeBoard(s.cols, s.n)}><Icon n="place" size={18} /><T t={BOX.move} /></button>
        <button type="button" className="btn" onClick={turnIt}><Icon n="turn" size={18} /><T t={BOX.turn} /></button>
        <button type="button" className="btn" onClick={() => remove(`bb${s.n}`)}><Icon n="trash" size={18} /><T t={BOX.remove} /></button>
      </div>
    </div>
  );
}
function Point({ h }: { h: Hole }) {
  const parts = useSaved((s) => s.parts), boards = useSaved((s) => s.boards);
  const volts = useBox(() => (rig.usb && rig.sol.v[net(h)] !== undefined ? si(Math.abs(rig.volts(h) - rig.volts(rig.zero)) < 5e-4 ? 0 : rig.volts(h) - rig.volts(rig.zero), 'V') : ''));
  const on = useMemo(() => new Trace(parts).on(h).filter((q) => !(isTerm(h) && q.p.id === unterm(h)[0] && net(q.at) === net(h))), [parts, h]);
  return (
    <div className="inspect" aria-live="polite">
      <h3><T t={placeName(h)} />{volts && <span className="nums"> {volts}</span>}</h3>
      {!isTerm(h) && <p><T t={fill(BOX.joined, { n: mates(h, boards).length - 1 })} /></p>}
      {on.length > 0 && <p><T t={fill(BOX.joinedTo, { list: two((l) => on.slice(0, 8).map((q) => `${partName(q.p)[l]} ${spoken(`x.${KIND[q.p.kind].legs[q.i]}`)}`).join(', ')) })} /></p>}
    </div>
  );
}
/** Whatever was tapped last: a part, a board, a hole, or a layer of the opened board. */
function Picked() {
  const sel = useSession((s) => s.sel);
  const layer = useSession((s) => s.layer as string | null);
  const exploded = useSession((s) => s.exploded);
  const pin = useBox((b) => b.pin);
  const p = useSaved((s) => s.parts.find((q) => q.id === sel));
  const slab = useSaved((s) => s.boards.find((b) => sel === `bb${b.n}`));
  const n = CLIP_NOTES.find((x) => x.id === layer);
  if (n) return <div className="inspect" aria-live="polite"><h3><T t={n.name} /></h3><p><T t={n.text} /></p></div>;
  if (p) return <Part key={p.id} p={p} />;
  if (slab) return <SlabCard key={slab.n} s={slab} />;
  if (pin) return <Point h={pin} />;
  return <p className="hint" aria-live="polite">{exploded ? <T t={fill(BOX.clipVolts, { v: si(topVolts(rig), 'V') })} /> : <T t={BOX.tapHole} />}</p>;
}
export function Inspector() {
  const parts = useSaved((s) => s.parts), boards = useSaved((s) => s.boards);
  const sel = useSession((s) => s.sel);
  const rest = parts.filter((p) => p.kind !== 'wire');
  const pick = (id: string) => { session.set({ sel: sel === id ? null : id, layer: null }); box.set({ pin: null }); };
  return (
    <>
      <Picked />
      {rest.length + boards.length > 0 && (
        <details className="fold" open={rest.length < 25}>
          <summary><h3><T t={fill(BOX.onBoard, { n: parts.length, max: LIMIT.parts })} /></h3><Icon n="down" size={18} /></summary>
          <ul className="plist">
            {boards.map((b) => <li key={b.n}><button type="button" aria-pressed={sel === `bb${b.n}`} onClick={() => pick(`bb${b.n}`)}><T t={boards.length > 1 ? fill(BOX.boardName, { n: b.n }) : BOX.slab} /> <small>{b.cols}</small></button></li>)}
            {rest.map((p) => <li key={p.id}><button type="button" aria-pressed={sel === p.id} onClick={() => pick(p.id)}><T t={partName(p)} />{p.at[0] && <> <small>{p.at[0]}</small></>}</button></li>)}
          </ul>
        </details>
      )}
      <section className="notes">
        <h3><T t={UI.notes} /></h3>
        {NOTES.map((n, i) => <details key={n.title.en} className="fold" open={i === 0}><summary><h4><T t={n.title} /></h4><Icon n="down" size={18} /></summary><p><T t={n.body} /></p>{n.math && <p className="math">{n.math}</p>}</details>)}
      </section>
    </>
  );
}
