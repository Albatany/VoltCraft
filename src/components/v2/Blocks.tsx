'use client';
import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { play } from '@/lib/audio/engine';
import { pinName } from '@/lib/chips';
import type { Figure } from '@/lib/curriculum/types';
import { fill, type L10n } from '@/lib/i18n/types';
import { isMcu } from '@/lib/sandbox/catalog';
import { bring, saved, undo as undoBench, useSaved } from '@/lib/sandbox/session';
import { add, block, copy, drop, find, firstPin, fits, KINDS, measured, MOST, move, pack, patch, settle, SPAN, startOf, step, unpack, useful, walk, write, type Block, type How, type Job, type Kind, type Place, type SenseId, type Slot, type Where } from '@/lib/v2/blocks';
import { BT, NAMES, SAY, SENSE, WANTS } from '@/lib/v2/blocktext';
import { figurePlace, gather, missing, sensesOf, tablePlace } from '@/lib/v2/places';
import { sample, samplesFor, starter } from '@/lib/v2/samples';
import { v2 } from '@/lib/v2/store';
import { edit } from '@/lib/workbench/bench';
import { benchOf, patchBench, toast, useBench, useLive, useOneLang, useSession, useText, ws } from '@/lib/workbench/state';
import { Editor } from '../code/Editor';
import { Slide } from '../ui/Slide';
import { Icon, type IconName } from '../ui/Icon';
import { T } from '../ui/T';
import '@/app/v2.css';

const ICONS: Record<Kind, IconName> = { when: 'eye', times: 'redo', wait: 'clock', put: 'power', dim: 'sun', servo: 'turn', tone: 'sound', motor: 'reset', show: 'phone', say: 'list' };
const STEER: readonly Kind[] = ['when', 'times', 'wait'];
/** Everything the blocks of one stack share. */
interface Desk {
  place: Place; board: string; lines: ReadonlyMap<number, string>; sel: string | null; drag: Drag | null;
  pick: (k: string) => void; set: (k: string, v: Partial<Block>) => void;
  grab: (e: PointerEvent<HTMLElement>, b: Block, from: string | null) => void; key: (e: KeyboardEvent, k: string) => void;
  act: (what: 'up' | 'down' | 'copy' | 'drop', k: string) => void;
}
interface Drag { b: Block; from: string | null; x: number; y: number; dx: number; dy: number; to: Where | null }

// Fields --------------------------------------------------------------------
/** A number in a sentence. Half-typed text stays put until it is a number. */
function Num({ value, span, label, onValue }: { value: number; span: readonly [number, number, number]; label: string; onValue: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return <input className="input" type="number" inputMode="decimal" min={span[0]} max={span[1]} step="any" aria-label={label} value={typed ?? value} style={{ '--w': Math.max(2, String(typed ?? value).length) } as CSSProperties}
    onChange={(e) => { setTyped(e.target.value); const n = e.target.valueAsNumber; if (Number.isFinite(n)) onValue(Math.max(span[0], Math.min(span[1], n))); }} onBlur={() => setTyped(null)} />;
}
function Choice<V extends string>({ value, label, list, onPick }: { value: V; label: string; list: readonly (readonly [V, L10n])[]; onPick: (v: V) => void }) {
  const text = useText();
  return <select className="input" aria-label={label} value={value} onChange={(e) => onPick(e.target.value as V)}>{list.map(([v, l]) => <option key={v} value={v}>{text(l)}</option>)}</select>;
}
function PinOf({ job, pin, d, onPick, short }: { job: Job; pin: number; d: Desk; onPick: (pin: number) => void; short?: boolean }) {
  const text = useText(), list = d.place.spots[job], here = list.filter((s) => s.name), free = list.filter((s) => !s.name), name = (g: number) => pinName(d.board, g);
  return (
    <select className="input" aria-label={text(BT.pin)} value={pin} onChange={(e) => onPick(Number(e.target.value))}>
      {here.length > 0 && <optgroup label={text(BT.here)}>{here.map((s) => <option key={s.pin} value={s.pin}>{short ? name(s.pin) : `${name(s.pin)}, ${text(s.name!)}`}</option>)}</optgroup>}
      {free.length > 0 && <optgroup label={text(BT.free)}>{free.map((s) => <option key={s.pin} value={s.pin}>{name(s.pin)}</option>)}</optgroup>}
    </select>
  );
}
/** One field of a sentence, by its name in braces. */
function Field({ name, b, d }: { name: string; b: Block; d: Desk }): ReactNode {
  const text = useText(), set = (v: Record<string, unknown>) => d.set(b.k, v as Partial<Block>);
  // The unit stays on the same line as its number.
  const num = (key: 'n' | 'ms' | 'hz' | 'level' | 'angle' | 'at', value: number, unit = '') => <span className="v2-unit"><Num value={value} span={b.t === 'when' ? SPAN[b.sense] : SPAN[key as 'n']} label={text(BT.value)} onValue={(n) => set({ [key]: key === 'at' ? n : Math.round(n) })} />{unit}</span>;
  switch (name) {
    case 'pin': return b.t === 'when' ? <PinOf job={b.sense} pin={b.pin} d={d} short onPick={(pin) => set({ pin })} /> : 'pin' in b ? <PinOf job={b.t as Job} pin={b.pin} d={d} short={b.t === 'servo'} onPick={(pin) => set({ pin })} /> : null;
    case 'sense': return b.t === 'when' && <Choice<SenseId> value={b.sense} label={text(BT.sense)} list={sensesOf(d.place).map((s) => [s, SENSE[s].name] as const)} onPick={(sense) => set({ sense, how: startOf(sense), at: SPAN[sense][2], pin: firstPin(d.place, sense) })} />;
    case 'how': return b.t === 'when' && <Choice<How> value={b.how} label={text(BT.how)} list={Object.entries(SENSE[b.sense].how) as [How, L10n][]} onPick={(how) => set({ how })} />;
    case 'at': return b.t === 'when' && measured(b.sense) ? num('at', b.at, SENSE[b.sense].unit) : null;
    case 'on': return b.t === 'put' && <Choice value={b.on ? 'on' : 'off'} label={text(BT.state)} list={[['on', BT.on], ['off', BT.off]]} onPick={(v) => set({ on: v === 'on' })} />;
    case 'way': return b.t === 'motor' && <Choice value={b.way} label={text(BT.way)} list={[['ahead', BT.ahead], ['back', BT.back], ['stop', BT.stop]]} onPick={(way) => set({ way })} />;
    case 'text': return 'text' in b && <input className="input v2-words" aria-label={text(BT.words)} maxLength={MOST.text} value={b.text} onChange={(e) => set({ text: e.target.value })} />;
    case 'n': return b.t === 'times' && num('n', b.n);
    case 'ms': return 'ms' in b && num('ms', b.ms, 'ms');
    case 'hz': return b.t === 'tone' && num('hz', b.hz, 'Hz');
    case 'level': return 'level' in b && num('level', b.level, '%');
    case 'angle': return b.t === 'servo' && num('angle', b.angle, '°');
    default: return null;
  }
}
/** A block reads as a sentence, in whatever order the language wants its fields. */
function Sentence({ b, d }: { b: Block; d: Desk }) {
  const text = useText(), stopped = b.t === 'motor' && b.way === 'stop', say = stopped ? text(SAY.motor).replace(/ *(at )?\{level\}/, '') : text(SAY[b.t]);
  return <div className="v2-say">{say.split(/(\{\w+\})/).map((bit, i) => (bit.startsWith('{') ? <Field key={i} name={bit.slice(1, -1)} b={b} d={d} /> : bit.trim() && <span key={i}>{bit.trim()}</span>))}</div>;
}

// Blocks --------------------------------------------------------------------
const Gap = ({ into, slot, at, d }: Where & { d: Desk }) => <li className="v2-gap" aria-hidden="true" data-into={into ?? ''} data-slot={slot ?? ''} data-at={at} data-on={(d.drag?.to && d.drag.to.into === into && d.drag.to.slot === slot && d.drag.to.at === at) || undefined} />;
function List({ list, into, slot, label, d }: { list: readonly Block[]; into: string | null; slot: Slot | null; label: L10n; d: Desk }) {
  const text = useText();
  return (
    <ol className="v2-stack" aria-label={text(label)}>
      <Gap into={into} slot={slot} at={0} d={d} />
      {list.map((b, i) => <Fragment key={b.k}><li><Piece b={b} d={d} /></li><Gap into={into} slot={slot} at={i + 1} d={d} /></Fragment>)}
      {!list.length && <li className="v2-none"><T t={BT.empty} /></li>}
    </ol>
  );
}
function Piece({ b, d }: { b: Block; d: Desk }) {
  const text = useText(), sel = d.sel === b.k, mine = d.drag?.from === b.k ? d.drag : null;
  const now = useLive((l) => l.hw.line > 0 && d.lines.get(l.hw.line) === b.k), running = useSession((s) => s.running);
  const tool = (what: 'up' | 'down' | 'copy' | 'drop', icon: IconName, label: L10n) => <button type="button" className="btn quiet square" aria-label={text(label)} title={text(label)} onClick={() => d.act(what, b.k)}><Icon n={icon} size={17} /></button>;
  return (
    <div className="v2-b" data-t={STEER.includes(b.t) ? 'steer' : 'act'} data-sel={sel || undefined} data-now={(running && now) || undefined} data-held={mine ? true : undefined} style={mine ? { transform: `translate(${mine.dx}px, ${mine.dy}px)` } : undefined}
      onFocus={(e) => { e.stopPropagation(); d.pick(b.k); }} onPointerDown={(e) => { e.stopPropagation(); d.pick(b.k); }}>
      <div className="v2-row">
        <button type="button" className="v2-grip" data-k={b.k} aria-label={text(fill(BT.grab, { name: NAMES[b.t] }))} onPointerDown={(e) => d.grab(e, b, b.k)} onKeyDown={(e) => d.key(e, b.k)}><Icon n="grip" size={18} /></button>
        <Icon n={ICONS[b.t]} size={18} />
        <Sentence b={b} d={d} />
        {sel && !d.drag && <div className="v2-acts">{tool('up', 'up', BT.up)}{tool('down', 'down', BT.down)}{tool('copy', 'copy', BT.copy)}{tool('drop', 'trash', BT.drop)}</div>}
      </div>
      {b.t === 'when' && <><p className="v2-arm"><T t={BT.then} /></p><List list={b.then} into={b.k} slot="then" label={BT.then} d={d} /><p className="v2-arm"><T t={BT.other} /></p><List list={b.other} into={b.k} slot="other" label={BT.other} d={d} /></>}
      {b.t === 'times' && <List list={b.body} into={b.k} slot="body" label={BT.body} d={d} />}
    </div>
  );
}
/** The place under the pointer where a block would land, or null when it is too far from all of them. */
function nearest(root: HTMLElement, stack: readonly Block[], b: Block, x: number, y: number): Where | null {
  let best: Where | null = null, least = 80;
  for (const g of root.querySelectorAll<HTMLElement>('.v2-gap')) {
    const r = g.getBoundingClientRect();
    if (!r.width || g.closest('[data-held]')) continue;
    const far = Math.abs(y - r.top - r.height / 2) + 2 * Math.max(0, r.left - 28 - x, x - r.right), { into, slot, at } = g.dataset, w: Where = { into: into || null, slot: (slot || null) as Slot | null, at: Number(at) };
    if (far < least && fits(stack, b, w)) { least = far; best = w; }
  }
  return best;
}
const noop = () => {};
/** Logic without typing: a stack of blocks, and under it the sketch they stand for. */
export default function Blocks({ fig }: { fig: Figure }) {
  const text = useText(), lang = useOneLang(), table = fig.id === 'sandbox';
  const parts = useSaved((s) => s.parts);
  const place = useMemo(() => (table ? tablePlace(parts) : figurePlace(fig.id)!), [table, parts, fig.id]);
  const board = (table && parts.find((p) => isMcu(p.kind))?.kind) || place.chip;
  const raw = useBench(fig, (b) => b.blocks);
  const stack = useMemo(() => settle(unpack(raw) ?? starter(place, lang), place), [raw, place, lang]);
  const out = useMemo(() => write(stack, place, lang), [stack, place, lang]);
  const [sel, setSel] = useState<string | null>(null), [past, setPast] = useState<readonly string[]>([]), [drag, setDrag] = useState<Drag | null>(null);
  const root = useRef<HTMLDivElement>(null), dragged = useRef(false), said = useRef<HTMLParagraphElement>(null);
  // The sketch follows the blocks, the wires on the table and the language.
  useEffect(() => { const b = benchOf(ws.get(), fig); if (b.made !== out.code || b.blocks === undefined) patchBench(fig, { blocks: pack(stack), made: out.code }); }, [fig, out, stack]);
  // A chosen block shows its pin on the board, the way a line of code does.
  const chosen = sel === null ? null : find(stack, sel)?.b ?? null, pin = chosen && 'pin' in chosen ? chosen.pin : null;
  useEffect(() => { v2.set({ pins: pin === null ? [] : [pin], kinds: [] }); return () => v2.set({ pins: [] }); }, [pin]);
  // A tap anywhere else lets go of it.
  useEffect(() => { const off = (e: globalThis.PointerEvent) => { if (!root.current?.contains(e.target as Node)) setSel(null); }; document.addEventListener('pointerdown', off); return () => document.removeEventListener('pointerdown', off); }, []);
  const change = (next: Block[] | null, pick?: string | null) => {
    if (!next) { toast(fill(BT.most, { n: MOST.blocks })); play('error'); return false; }
    setPast((p) => [...p.slice(-49), pack(stack)]);
    patchBench(fig, { blocks: pack(next) });
    if (pick !== undefined) setSel(pick);
    return true;
  };
  const fresh = (t: Kind) => block(t, stack, place, lang);
  /** Behind the chosen block, or inside it while it is still empty. Otherwise at the end. */
  const append = (b: Block) => {
    const at = sel === null ? null : find(stack, sel), host = at?.b, inner = host?.t === 'when' && !host.then.length ? 'then' : host?.t === 'times' && !host.body.length ? 'body' : null;
    const w: Where = at ? (inner && at.deep < MOST.deep ? { into: at.b.k, slot: inner, at: 0 } : { into: at.into, slot: at.slot, at: at.at + 1 }) : { into: null, slot: null, at: stack.length };
    if (change(add(stack, b, w) ?? add(stack, b), b.k)) play('snap');
  };
  const grab = (e: PointerEvent<HTMLElement>, b: Block, from: string | null) => {
    if (e.button) return;
    const el = e.currentTarget, { clientX: x0, clientY: y0, pointerId } = e, host = el.closest<HTMLElement>('.col');
    let live = false, to: Where | null = null;
    el.setPointerCapture(pointerId);
    const go = (q: globalThis.PointerEvent) => {
      if (!live && Math.hypot(q.clientX - x0, q.clientY - y0) < 6) return;
      live = true;
      to = nearest(root.current!, stack, b, q.clientX, q.clientY);
      setDrag({ b, from, x: q.clientX, y: q.clientY, dx: q.clientX - x0, dy: q.clientY - y0, to });
      // Near the edge of a sheet the list comes along.
      const r = host?.getBoundingClientRect();
      if (r && host!.scrollHeight > host!.clientHeight) host!.scrollBy(0, q.clientY < r.top + 46 ? -9 : q.clientY > r.bottom - 46 ? 9 : 0);
    };
    const end = (q: globalThis.PointerEvent) => {
      el.removeEventListener('pointermove', go); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end);
      setDrag(null);
      if (!live) return;
      dragged.current = true;
      setTimeout(() => { dragged.current = false; }, 0);
      if (q.type === 'pointercancel' || !to) return;
      if (change(from === null ? add(stack, b, to) : move(stack, from, to), b.k)) play('snap');
    };
    el.addEventListener('pointermove', go); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  };
  const act = (what: 'up' | 'down' | 'copy' | 'drop', k: string) => {
    if (what === 'drop') { change(drop(stack, k), null); play('lift'); return; }
    const next = what === 'copy' ? copy(stack, k) : step(stack, k, what === 'up' ? -1 : 1);
    // At the very top there is nowhere left to go, and that is nothing to complain about.
    if (!next && what !== 'copy') return;
    if (change(next)) { play('snap'); said.current!.textContent = text(BT.moved); }
  };
  const key = (e: KeyboardEvent, k: string) => {
    const what = e.key === 'ArrowUp' ? 'up' : e.key === 'ArrowDown' ? 'down' : e.key === 'Delete' || e.key === 'Backspace' ? 'drop' : null;
    if (!what) return;
    e.preventDefault(); e.stopPropagation();
    act(what, k);
    // The block may stand in another list now, so the keyboard goes along with it.
    if (what !== 'drop') requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-k="${k}"]`)?.focus());
  };
  const d: Desk = { place, board, lines: out.lines, sel, drag, pick: setSel, set: (k, v) => void change(patch(stack, k, v)), grab, key, act };
  const lack = table ? [...new Set([...missing(stack, place).map((x) => x.job as string), ...([...walk(stack)].some(({ b }) => b.t === 'show') && !parts.some((p) => p.kind === 'oled') ? ['show'] : [])])] : [];
  const build = () => {
    const g = gather(stack, saved());
    if (!g) { toast(BT.full, { bad: true }); play('error'); return; }
    const old = pack(stack);
    bring(g.bench, g.added);
    patchBench(fig, { blocks: pack(g.stack) });
    toast(BT.gathered, { undo: () => { undoBench(); patchBench(fig, { blocks: old }); } });
  };
  const inside = new Set(chosen ? [...walk([chosen])].map((x) => x.b.k) : []), lit = [...out.lines].flatMap(([n, k]) => (inside.has(k) ? [n - 1] : [])), some = samplesFor(place);
  const chip = (t: Kind) => <button key={t} type="button" className="v2-chip" data-t={STEER.includes(t) ? 'steer' : 'act'} onClick={() => { if (!dragged.current) append(fresh(t)); }} onPointerDown={(e) => { if (e.pointerType !== 'touch') grab(e, fresh(t), null); }}><Icon n={ICONS[t]} size={17} /><T t={NAMES[t]} /></button>;
  const kit = KINDS.filter((t) => useful(t, place));
  return (
    <div ref={root} className="v2-blocks" data-busy={drag ? true : undefined}>
      <div className="v2-cols">
        <div className="v2-left">
          <div className="v2-kit">
            <p><b><T t={BT.kit} /></b> <span><T t={BT.kitHint} /></span></p>
            <Slide className="v2-chips" label={text(BT.kit)}>{kit.filter((t) => STEER.includes(t)).map(chip)}<i aria-hidden="true" />{kit.filter((t) => !STEER.includes(t)).map(chip)}</Slide>
          </div>
          <div className="v2-top">
            {some.length > 0 && <select className="input" aria-label={text(BT.samples)} value="" onChange={(e) => { const s = sample(e.target.value, place, lang); if (s) { const old = pack(stack); change(s, null); toast(BT.swapped, { undo: () => patchBench(fig, { blocks: old }) }); } }}><option value="">{text(BT.samples)}</option>{some.map((s) => <option key={s.id} value={s.id}>{text(s.name)}</option>)}</select>}
            <button type="button" className="btn" disabled={!past.length} onClick={() => { patchBench(fig, { blocks: past[past.length - 1] }); setPast(past.slice(0, -1)); play('lift'); }}><Icon n="undo" size={18} /><T t={BT.undo} /></button>
          </div>
          <div className="v2-loop">
            <p className="v2-arm"><Icon n="redo" size={16} /><T t={BT.always} /></p>
            {stack.length ? <List list={stack} into={null} slot={null} label={BT.stack} d={d} /> : <ol className="v2-stack"><Gap into={null} slot={null} at={0} d={d} /><li className="v2-none"><T t={BT.none} /></li></ol>}
          </div>
          <p ref={said} className="vh" role="status" />
          {lack.length > 0 && <div className="v2-lack"><p><T t={{ id: BT.lacks.id.replace('{list}', lack.map((j) => WANTS[j].id).join(', ')), en: BT.lacks.en.replace('{list}', lack.map((j) => WANTS[j].en).join(', ')) }} /></p><button type="button" className="btn primary" onClick={build}><Icon n="place" size={18} /><T t={BT.gather} /></button></div>}
          {table && !lack.length && stack.length > 0 && <p className="clean"><Icon n="check" size={18} /><T t={BT.ready} /></p>}
        </div>
        <section className="v2-made">
          <header><h3><T t={BT.made} /></h3><button type="button" className="btn" title={text(BT.takeHint)} onClick={() => { ws.set({ codingMode: 'code' }); edit(fig, out.code); }}><Icon n="code" size={18} /><T t={BT.take} /></button></header>
          <Editor code={out.code} onCode={noop} diags={[]} locked lit={lit} />
        </section>
      </div>
      {drag && drag.from === null && <div className="v2-ghost" data-t={STEER.includes(drag.b.t) ? 'steer' : 'act'} style={{ transform: `translate(${drag.x + 10}px, ${drag.y - 16}px)` }} aria-hidden="true"><Icon n={ICONS[drag.b.t]} size={17} /><T t={NAMES[drag.b.t]} /></div>}
    </div>
  );
}
