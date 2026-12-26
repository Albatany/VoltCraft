'use client';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { amount, fix, si } from '@/lib/format';
import type { SHOW } from '@/lib/guide';
import { BOX } from '@/lib/i18n/box';
import { EASY } from '@/lib/i18n/easy';
import { EGG } from '@/lib/i18n/jokes';
import type { L10n } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { PSU } from '@/lib/physics/ratings';
import { KIND } from '@/lib/sandbox/catalog';
import { banner, strokesOf } from '@/lib/sandbox/lettering';
import { ACT, limited, SENSE, type Rule } from '@/lib/sandbox/recipes';
import { extent } from '@/lib/sandbox/table';
import type { Rgb } from '@/lib/solid/view';
import type { SandboxPart } from '@/lib/storage/workspace';
import { useOneLang } from '@/lib/workbench/state';
import { highlight } from '../code/highlight';
import { Thumb } from '../sandbox/Thumb';
import { Scorched } from '../site/Egg';
import { Icon, type IconName } from '../ui/Icon';
import { T } from '../ui/T';
import type { SceneProps } from './Demo';
import type { Pose } from './posed';
import { BURNS, SAYS, type Now } from './script';
import { Table } from './Table';

const RED: Rgb = [0.8, 0.2, 0.16], BLACK: Rgb = [0.1, 0.11, 0.13];
const nameOf = (id: string) => (id === 'slab' ? BOX.slab : KIND[id].name);
/** A button of the bench. `at` is the name the hand knows it by. */
const Key = ({ at, icon, name, on, main }: { at: string; icon: IconName; name: L10n; on?: boolean; main?: boolean }) => <span className={`btn${main && !on ? ' primary' : ''}`} data-spot={at} data-on={on || undefined}><Icon n={icon} size={18} /><T t={name} /></span>;
/** The first shelf of the catalogue. */
const Shelf = ({ held }: { held?: string }) => <ul className="demo-shelf">{['slab', 'uno', 'led', 'sonar'].map((k) => <li key={k} data-spot={k} data-on={k === held || undefined}><Thumb id={k} /><b><T t={nameOf(k)} /></b></li>)}</ul>;
/** The card of the part that is selected. */
const Part = ({ kind, children }: { kind: string; children?: ReactNode }) => <div className="demo-part"><Thumb id={kind} /><div><b><T t={nameOf(kind)} /></b>{children}</div></div>;
const Lines = ({ code }: { code: string }) => <pre className="snippet">{highlight(code).map((b, i) => (b.k ? <b key={i} className={b.k}>{b.s}</b> : b.s))}</pre>;

// The first circuit -----------------------------------------------------------
function First({ now, data }: { now: Now; data: (typeof SHOW)['first'] }) {
  const lang = useOneLang();
  const { step, beat, past } = now, { boards, parts, pin } = data;
  const n = past(2, 1) ? parts.length : past(1, 3) ? 2 : past(0, 5) ? 1 : 0;
  const board = past(0, 2), drag = step === 1 && beat === 2, on = past(3, 1), runs = past(3, 3), sel = step === 2 || (step === 1 && beat > 3);
  const box = useMemo(() => extent({ parts: [...parts], boards: [...boards] }), [parts, boards]);
  const pose = useMemo<Pose>(() => ({
    parts: parts.slice(0, n), boards: board ? boards : [], usb: on, blink: runs ? pin : undefined, sel: sel ? 'led1' : null,
    ghost: drag ? { part: { ...parts[1], id: 'x' }, ok: true } : null,
    shoot: step === 2 ? { on: ['led1', 'uno1.D6', 'R-11'], gap: 12, keep: [0, 0.26, 0, 0] } : { box, keep: [0, step === 3 ? 0.3 : 0.28, 0, 0] },
  }), [parts, boards, n, board, on, runs, pin, sel, drag, step, box]);
  return (
    <>
      <Table pose={pose} now={now} spots={{ seat: 'h2' }} />
      <div key={step} className="demo-top">
        {step < 2 && <Shelf held={step === 1 ? (beat < 3 ? 'led' : undefined) : beat === 2 ? 'slab' : beat === 5 ? 'uno' : undefined} />}
        {step === 2 && <Part kind="led"><Key at="wireit" icon="wire" name={BOX.wireIt} on={past(2, 1)} main /></Part>}
        {step === 3 && <div className="demo-line"><Key at="upload" icon={runs ? 'stop' : 'upload'} name={runs ? UI.mStop : on ? UI.bCompile : UI.mUpload} on={on} main /><Lines code={data.code[lang]} /></div>}
      </div>
    </>
  );
}

// Looking around ---------------------------------------------------------------
/** Shares of the stage where the fingers are, step by step. */
const FINGERS: readonly (readonly (readonly [number, number])[])[][] = [
  [[[72, 62]], [[30, 58]], [[34, 88]], [[34, 88]]],
  [[[44, 58], [56, 50]], [[24, 74], [76, 34]], [[24, 74], [76, 34]]],
  [[[40, 60], [54, 54]], [[58, 32], [72, 26]], [[58, 32], [72, 26]]],
];
function Turn({ now, data }: { now: Now; data: (typeof SHOW)['first'] }) {
  const { step, beat, past } = now, { boards, parts, pin } = data;
  const side = past(0, 1) && !past(3, 1), above = past(0, 2) && !past(3, 1), near = past(1, 1) && !past(3, 1), moved = past(2, 1) && !past(3, 1), picked = past(4, 1);
  const { ms } = now;
  const pose = useMemo<Pose>(() => ({
    parts, boards, usb: true, blink: pin, sel: picked ? 'led1' : null,
    shoot: { on: moved ? ['uno1'] : near ? ['led1', 'res1', 'c9'] : undefined, gap: near && !moved ? 9 : 4, yaw: side ? 1.0 : undefined, pitch: above ? 1.2 : undefined, keep: picked ? [0, 0.2, 0, 0.1] : [0, 0, 0, 0.1], ms: step < 3 ? ms * 0.9 : undefined },
  }), [parts, boards, pin, picked, moved, near, side, above, step, ms]);
  const tips = FINGERS[step]?.[beat] ?? [];
  return (
    <>
      <Table pose={pose} now={now} spots={{ led: 'led1' }} />
      {tips.map(([x, y], i) => <i key={i} className="touch" style={{ transform: `translate(${x}cqw, ${y}cqh)` }} />)}
      <div className="demo-zoom"><span className="btn square"><Icon n="minus" size={18} /></span><span className="btn" data-spot="fit"><Icon n="fit" size={18} /><T t={UI.fit} /></span><span className="btn square"><Icon n="plus" size={18} /></span></div>
      {picked && <div className="demo-top"><Part kind="led"><span className="quiet"><T t={KIND.led.plain} /></span></Part></div>}
    </>
  );
}

// Wires of your own -------------------------------------------------------------
function Wire({ now, data }: { now: Now; data: (typeof SHOW)['wire'] }) {
  const { step, beat, past } = now, { boards } = data;
  const tuned = past(1, 3), on = past(2, 1), wired = past(0, 6), pulling = step === 0 && beat === 5, from = step === 0 && beat === 4;
  const [red, black] = [past(2, 4), past(2, 6)];
  const pose = useMemo<Pose>(() => ({
    boards, usb: on, sel: step === 1 && past(1, 1) ? 'res3' : null, lit: from ? 'a10' : null,
    parts: data.parts.filter((p) => p.id !== 'wire5' || wired).map((p) => (p.id === 'res3' && tuned ? { ...p, v: { ...p.v, ohms: data.ohms[1] } } : p)),
    pull: pulling ? { from: 'a10', color: 'black' } : undefined,
    probes: [...(red ? [{ h: 'b5', rgb: RED }] : []), ...(black ? [{ h: 'b9', rgb: BLACK }] : [])],
    shoot: { on: ['L-1', 'L-14', 'e1', 'e14'], gap: 1, pitch: 0.98, yaw: -0.3, keep: [0, 0.24, 0, 0], most: 30 },
  }), [boards, data, on, step, past, from, wired, tuned, pulling, red, black]);
  return (
    <>
      <Table pose={pose} now={now} spots={{ a10: 'a10', 'L-8': 'L-8', res: 'res3', b5: 'b5', b9: 'b9' }} />
      <div key={step} className="demo-top">
        {step === 0 && <div className="demo-line"><Key at="wire" icon="wire" name={BOX.wire} on={past(0, 2)} />{past(0, 2) && <span className="demo-hues">{['red', 'black', 'yellow', 'green', 'blue'].map((w) => <i key={w} data-on={w === 'black' || undefined} style={{ background: `var(--${w}-t)` }} />)}</span>}</div>}
        {step === 1 && past(1, 1) && <Part kind="res"><span className="demo-line">{[data.ohms[0], 470, data.ohms[1]].map((r) => <span key={r} className="demo-chip" data-spot={r === data.ohms[1] ? '1k' : undefined} data-on={r === (tuned ? data.ohms[1] : data.ohms[0]) || undefined}>{si(r, 'Ω')}</span>)}</span></Part>}
        {step === 2 && <div className="demo-line"><Key at="usb" icon="power" name={on ? BOX.powerOff : BOX.powerOn} on={on} main />{past(2, 3) && <span className="demo-lcd"><small><T t={BOX.meter} /></small><output>{black ? data.volts : '----'}</output></span>}</div>}
      </div>
    </>
  );
}

// Something burns ----------------------------------------------------------------
function Burnt({ now, data }: { now: Now; data: (typeof SHOW)['burnt'] }) {
  const { step, past } = now, { boards } = data;
  const fixed = past(2, 1), renewed = past(2, 5), dead = past(0, 2) && !renewed, on = past(0, 1) && (!fixed || renewed);
  const pose = useMemo<Pose>(() => ({
    boards, parts: fixed ? data.good : data.bad, usb: on, burnt: dead ? new Set(['led4']) : undefined, sel: step === 2 && past(2, 3) ? 'led4' : null,
    shoot: { on: ['L-1', 'L-14', 'e1', 'e14'], gap: 1, pitch: 0.86, yaw: -0.34, keep: [0, step === 1 ? 0.44 : 0.24, 0, 0], most: 30 },
  }), [boards, data, fixed, dead, on, step, past]);
  return (
    <>
      <Table pose={pose} now={now} spots={{ b7: 'b7', led: 'led4' }} />
      <div key={step} className="demo-top">
        {step === 0 && <div className="demo-line"><Key at="usb" icon="power" name={past(0, 1) ? BOX.powerOff : BOX.powerOn} on={past(0, 1)} main />{past(0, 2) && <span className="demo-lcd" data-bad=""><small><T t={BOX.amps} /></small><output>{data.surge}</output></span>}</div>}
        {step === 1 && (
          <div className="demo-note">
            <div className="bubble"><p className="from"><T t={EGG.from} /></p><p className="joke"><T t={data.joke} /></p><p className="cure"><b><T t={EGG.tip} /></b> <T t={data.cure} /></p></div>
            <Scorched n={4} boom />
          </div>
        )}
        {step === 2 && past(2, 3) && <Part kind="led"><Key at="new" icon="repair" name={BOX.replace} on={renewed} main /></Part>}
      </div>
    </>
  );
}

// Easy mode ----------------------------------------------------------------------
const Choice = ({ at, t, list, pick }: { at?: string; t: L10n; list?: readonly L10n[]; pick?: number }) => (
  <span className="demo-sel" data-spot={at} data-open={list ? '' : undefined}><T t={t} />{list && <span className="demo-menu">{list.map((o, i) => <i key={o.en} data-spot={i === pick ? 'pick' : undefined}><T t={o} /></i>)}</span>}</span>
);
function RuleRow({ r, n, when, act }: { r: Rule; n: number; when?: readonly L10n[]; act?: readonly L10n[] }) {
  const s = SENSE[r.when];
  return (
    <li>
      <span><T t={EASY.when} /> <Choice at={n ? undefined : 'when'} t={s.name} list={when} pick={0} />{limited(r) ? <> <Choice t={EASY[r.how as 'under']} /> <b>{amount(r.at, s.num!.unit)}</b></> : s.yes && <> <Choice t={s.yes[r.how as 'yes']} /></>}</span>
      <span><Choice at={n ? undefined : 'act'} t={ACT[r.act].name} list={act} pick={1} />{ACT[r.act].hue && <> <Choice t={EASY.hues[r.hue]} /></>}</span>
    </li>
  );
}
function Easy({ now, data }: { now: Now; data: (typeof SHOW)['easy'] }) {
  const lang = useOneLang();
  const { step, beat, past } = now;
  const { rules, code } = data.stages[past(2, 4) ? 3 : past(1, 4) ? 2 : past(0, 4) ? 1 : 0];
  const open = (s: number) => step === s && beat > (s ? 0 : 1) && beat < 4;
  const lines = useMemo(() => code[lang].split('\n'), [code, lang]);
  const built = past(3, 1);
  const [dark, close] = [past(3, 3), past(3, 4)];
  const { parts, boards, lamp, strip, count } = data.build;
  // On a phone the code is longer than its box, so the newest rule is brought into view.
  const sheet = useRef<HTMLPreElement>(null);
  useEffect(() => { sheet.current?.scrollTo({ top: sheet.current.scrollHeight, behavior: 'smooth' }); }, [lines]);
  const pose = useMemo<Pose>(() => ({
    parts: built ? parts : [], boards: built ? boards : [], usb: past(3, 2), high: dark ? [lamp] : [], pixels: { pin: strip, rgb: Array(count).fill(close ? 0x2040ff : 0) },
    shoot: { box: extent({ parts: [...parts], boards: [...boards] }), keep: [0, 0.08, 0, 0] },
  }), [built, parts, boards, past, dark, close, lamp, strip, count]);
  return (
    <>
      {step === 3 && <Table pose={pose} now={now} />}
      {built ? past(3, 2) && <p className="demo-tags"><span data-on={dark || undefined}><T t={SENSE.light.name} /> {dark ? 20 : 80}%</span><span data-on={close || undefined}><T t={SENSE.dist.name} /> {close ? 18 : 90} cm</span></p> : (
        <div className="demo-easy">
          <ol>{rules.map((r, i) => <RuleRow key={i} r={r} n={i} when={!i && open(0) ? data.when : undefined} act={!i && open(1) ? data.act : undefined} />)}</ol>
          <div className="demo-line"><Choice at="from" t={EASY.from} list={open(2) ? data.from : undefined} pick={2} /><span className="btn primary" data-spot="build"><Icon n="place" size={18} /><T t={EASY.build} /></span></div>
          <pre ref={sheet} className="snippet">{lines.map((l, i) => <span key={`${i}${l}`}>{highlight(l).map((b, k) => (b.k ? <b key={k} className={b.k}>{b.s}</b> : b.s))}{'\n'}</span>)}</pre>
        </div>
      )}
    </>
  );
}

// Letters ------------------------------------------------------------------------
const PAGE = banner(SAYS)!;
/** Resistors of each letter, in reading order. */
const LETTERS = (() => { const left = PAGE.parts.filter((p) => p.kind === 'res').map((p) => p.id); return [...SAYS.replace(/ /g, '')].map((c) => left.splice(0, strokesOf(c).length)); })();
const LETTER_OF = new Map(LETTERS.flatMap((ids, i) => ids.map((id) => [id, i] as const)));
const RAMP = 2;
const voltsAt = (s: number) => Math.min(PSU.volts, s * RAMP);

/** The reading climbs on its own clock between two beats. */
function Volts({ from, to, ms, run }: { from: number; to: number; ms: number; run: boolean }) {
  const out = useRef<HTMLOutputElement>(null);
  useEffect(() => {
    const show = (v: number) => { if (out.current) out.current.textContent = `${fix(v, 1)} V`; };
    if (!run) { show(from); return; }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - t0) / ms); show(from + (to - from) * k); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [from, to, ms, run]);
  return <output ref={out} />;
}
function Letters({ now }: { now: Now }) {
  const { step, beat, ms, playing, past } = now;
  const typed = step ? SAYS.length : Math.max(0, Math.min(SAYS.length, beat));
  const shown = SAYS.slice(0, typed).replace(/ /g, '').length;
  const wired = past(0, SAYS.length + 1);
  const gone = step === 2 ? Math.min(LETTERS.length, beat + 1) : 0;
  const on = past(1, 1);
  const near = step === 2 && beat < BURNS.length ? Math.min(LETTERS.length - 1, gone) : null;
  const pose = useMemo<Pose>(() => {
    const parts: SandboxPart[] = PAGE.parts.filter((p) => (p.kind === 'res' ? LETTER_OF.get(p.id)! < shown : wired));
    return { parts, boards: PAGE.boards, usb: on, burnt: new Set(LETTERS.slice(0, gone).flat()), shoot: { on: near === null ? ['j1', 'j42', 'a1', 'a42'] : LETTERS[near], gap: near === null ? 3 : 13, yaw: near === null ? -0.12 : -0.28, pitch: near === null ? 1.15 : 0.95, most: 18, ms: 640 } };
  }, [shown, wired, gone, near, on]);
  const s = (n: number) => (n < 0 ? 0 : (BURNS[n] ?? BURNS[BURNS.length - 1]));
  const climbing = step === 1 ? past(1, 2) : step === 2 && beat < BURNS.length;
  return (
    <>
      <div className="demo-form"><span className="input">{SAYS.slice(0, typed)}{step === 0 && <i />}</span><Key at="usb" icon="power" name={on ? BOX.powerOff : BOX.powerOn} on={on} main />{on && <span className="demo-lcd"><Volts from={voltsAt(step === 2 ? s(beat) : 0)} to={voltsAt(step === 1 ? BURNS[0] : s(beat + 1))} ms={ms} run={playing && climbing} /></span>}</div>
      <div className="demo-page"><Table pose={pose} now={now} /></div>
    </>
  );
}

export default function Scene({ id, now, data }: SceneProps) {
  if (id === 'first') return <First now={now} data={data as (typeof SHOW)['first']} />;
  if (id === 'turn') return <Turn now={now} data={data as (typeof SHOW)['first']} />;
  if (id === 'wire') return <Wire now={now} data={data as (typeof SHOW)['wire']} />;
  if (id === 'burnt') return <Burnt now={now} data={data as (typeof SHOW)['burnt']} />;
  if (id === 'easy') return <Easy now={now} data={data as (typeof SHOW)['easy']} />;
  return <Letters now={now} />;
}
