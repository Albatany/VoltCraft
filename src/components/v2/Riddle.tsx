'use client';
import { useEffect, useState } from 'react';
import { UI } from '@/lib/i18n/ui';
import { fill } from '@/lib/i18n/types';
import { box, useBox } from '@/lib/sandbox/session';
import { PUZZLES, puzzleOf, type Aid } from '@/lib/v2/puzzles';
import { ANSWER, attend, clock, enter, hint, leave, nextPuzzle, reveal, useRiddle } from '@/lib/v2/riddle';
import { solvedOf } from '@/lib/v2/save';
import { useV2, v2 } from '@/lib/v2/store';
import { V2 } from '@/lib/v2/text';
import { useSession, useText, useWs, ws } from '@/lib/workbench/state';
import { toDeck } from '../bench/Actions';
import { Icon, type IconName } from '../ui/Icon';
import { T } from '../ui/T';
import { useDialog } from './dialog';
import { Emblem } from './Emblem';
import '@/app/v2.css';

const R = V2.riddle;
/** Tools that are worth reaching for in this puzzle. Each one opens what the bench already has. */
function Tools({ aids }: { aids: readonly Aid[] }) {
  const meter = useBox((b) => b.meter !== null), thermal = useWs((w) => w.thermal), deck = useSession((s) => s.deck);
  const all: Record<Aid, { icon: IconName; on?: boolean; go: () => void }> = {
    meter: { icon: 'meter', on: meter, go: () => box.set((b) => (b.meter ? { meter: null, tool: null } : { meter: 'V', tool: b.red && b.black ? null : { id: b.red ? 'black' : 'red' } })) },
    thermal: { icon: 'thermal', on: thermal, go: () => ws.set({ thermal: !thermal }) },
    code: { icon: 'code', on: deck === 'code', go: () => toDeck('code') },
    serial: { icon: 'list', on: deck === 'serial', go: () => toDeck('serial') },
    wires: { icon: 'wire', go: () => toDeck('study') },
  };
  return <>{aids.map((a) => <button key={a} type="button" className="btn" aria-pressed={all[a].on !== undefined && a !== 'code' && a !== 'serial' ? all[a].on : undefined} onClick={all[a].go}><Icon n={all[a].icon} size={17} /><T t={R.aids[a]} /></button>)}</>;
}
/** The moment it works. */
function Won() {
  const text = useText();
  const won = useV2((s) => s.won), solved = useWs(solvedOf);
  const ref = useDialog(won !== null);
  const z = won && puzzleOf(won.id), next = won && nextPuzzle(won.id), every = PUZZLES.every((p) => solved[p.id] !== undefined);
  const shut = () => v2.set({ won: null });
  return (
    <dialog ref={ref} className="v2-won" aria-labelledby="v2-won-h" onClose={shut} onClick={(e) => { if (e.target === e.currentTarget) shut(); }}>
      {won && z && (
        <>
          <button type="button" className="btn quiet square v2-shut" aria-label={text(UI.close)} onClick={shut}><Icon n="close" /></button>
          <Emblem id={z.id} n={PUZZLES.indexOf(z)} on={!won.shown} draw size={132} />
          <h2 id="v2-won-h"><T t={won.shown ? R.works : R.done} /></h2>
          <p><b><T t={won.shown ? R.noBadge : fill(R.badge, { name: z.badge })} /></b></p>
          {!won.shown && <p className="v2-time"><T t={fill(R.time, { t: clock(won.ms) })} />{won.record && solved[z.id] === won.ms && <> <small><T t={R.record} /></small></>}</p>}
          <section><h3><T t={R.lesson} /></h3><p><T t={z.why} /></p></section>
          {every && <p><b><T t={R.all} /></b></p>}
          <div className="row">
            <button type="button" className="btn" onClick={shut}><T t={R.stay} /></button>
            {next ? <button type="button" className="btn primary" onClick={() => enter(next.id)}><T t={R.next} /><Icon n="right" size={18} /></button> : <button type="button" className="btn primary" onClick={() => v2.set({ won: null, panel: 'puzzles' })}><T t={R.list} /></button>}
          </div>
        </>
      )}
    </dialog>
  );
}
/** The slip that lies with a broken circuit: what its owner says, what has to work, and how it is going. */
export default function Riddle() {
  const text = useText();
  useEffect(attend, []);
  const a = useWs((w) => w.aside), z = a && puzzleOf(a.puzzle);
  const spent = useRiddle((r) => Math.floor(r.spent / 1000)), now = useRiddle((r) => r.now), ok = useRiddle((r) => r.ok), share = useRiddle((r) => r.share);
  const [open, setOpen] = useState(false);
  const read = a?.hints ?? 0;
  useEffect(() => {
    if (!z) return;
    const said = z.hints.slice(0, Math.min(3, read)).map((t, i) => ({ id: `${z.id}.${i + 1}`, mood: 'think' as const, text: t })).reverse();
    v2.set({ whisper: read > 3 ? [{ id: `${z.id}.answer`, mood: 'good', text: R.given }] : said.length ? said : [{ id: `${z.id}.shy`, mood: 'hi', text: R.shy }] });
  }, [z, read]);
  if (!z) return null;
  const n = PUZZLES.indexOf(z) + 1;
  return (
    <section className="v2-riddle" data-open={open || undefined} aria-label={text(fill(R.of, { n }))}>
      <button type="button" className="v2-tab" aria-expanded={open} aria-label={`${text(fill(R.of, { n }))}, ${text(z.name)}. ${text(R.fold)}`} onClick={() => setOpen(!open)}>
        <span><small><T t={fill(R.of, { n })} /> <time>{clock(spent * 1000)}</time></small><b><T t={z.name} /></b></span><Icon n={open ? 'up' : 'down'} size={18} />
      </button>
      <div className="v2-slip">
        <header>
          <span className="v2-no">{n}</span>
          <div><h3><T t={z.name} /></h3><p><T t={z.story} /></p></div>
          <time aria-label={text(fill(R.time, { t: clock(spent * 1000) }))}><Icon n="clock" size={17} />{clock(spent * 1000)}</time>
        </header>
        <dl>
          <div><dt><T t={R.goal} /></dt><dd><T t={z.goal} /></dd></div>
          <div data-ok={ok || undefined}><dt><T t={R.now} /></dt><dd aria-live="polite">{ok && <Icon n="check" size={17} />}<T t={now} /></dd><i aria-hidden="true" style={{ transform: `scaleX(${share})` }} /></div>
        </dl>
        {read > 0 && read <= 3 && <ol aria-label={text(R.hints)}>{z.hints.slice(0, read).map((h) => <li key={h.en}><T t={h} /></li>)}</ol>}
        {read > 3 && <p className="v2-given"><T t={R.given} /></p>}
        <div className="v2-does">
          <small><T t={R.tools} /></small>
          <Tools aids={z.aids} />
          <span />
          {read < 3 ? <button type="button" className="btn" onClick={hint}><Icon n="bulb" size={18} /><T t={read ? R.more : R.ask} /></button> : read < ANSWER ? <button type="button" className="btn" onClick={reveal}><Icon n="eye" size={18} /><T t={R.answer} /></button> : null}
          <button type="button" className="btn" onClick={() => enter(z.id)}><Icon n="reset" size={18} /><T t={R.again} /></button>
          <button type="button" className="btn" onClick={leave}><Icon n="exit" size={18} /><T t={R.leave} /></button>
        </div>
      </div>
      <Won />
    </section>
  );
}
