'use client';
import type { Figure } from '@/lib/curriculum/types';
import { fix } from '@/lib/format';
import { RACE } from '@/lib/i18n/box';
import type { L10n } from '@/lib/i18n/types';
import type { ArenaView } from '@/lib/physics/arena';
import { GAINS, TUNE, type Gains, type TrackId } from '@/lib/physics/robot';
import { useStore } from '@/lib/store';
import { race, stop, tune } from '@/lib/workbench/bench';
import { benchOf, langNow, MINE, patchBench, session, sketchId, toast, useLive, useSession, useText, useWs, ws } from '@/lib/workbench/state';
import { toDeck } from '../bench/Actions';
import { Icon } from '../ui/Icon';
import { Range } from '../ui/Range';
import { T } from '../ui/T';
import { score } from './run';

const LINES: readonly TrackId[] = ['scurve', 'ukm', 'maze'];
/** Starts again when a choice changes the race itself. */
const again = () => { if (session.get().running) void race(); };

/** Which view, and which track. */
export function Course({ fig }: { fig: Figure }) {
  const text = useText();
  const view = useSession((s) => s.arena);
  const track = useWs((w) => w.arena.track);
  const pick = (to: TrackId) => {
    if (to === track) return;
    // A sketch made for lines cannot read a maze, so the ready-made ones follow the track.
    const b = benchOf(ws.get(), fig);
    const now = sketchId(fig, b), fit = to === 'maze' ? 'maze' : now === 'maze' ? 'pid' : now;
    if (now !== MINE && now !== fit) patchBench(fig, { lab: { ...b.lab, sketch: fit } });
    ws.set((w) => ({ arena: { ...w.arena, track: to } }));
    again();
  };
  return (
    <div className="course">
      <div className="seg" role="group" aria-label={text(RACE.view)}>
        {(['track', 'robot'] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => session.set({ arena: v })}><T t={RACE[v]} /></button>)}
      </div>
      {view === 'track' && (
        <>
          <div className="seg tracks" role="group" aria-label={text(RACE.track)}>{LINES.map((id) => <button key={id} type="button" aria-pressed={id === track} onClick={() => pick(id)}><T t={RACE.tracks[id]} /></button>)}</div>
          <label className="which"><span className="vh"><T t={RACE.track} /></span>
          <select className="input" value={track} aria-label={text(RACE.track)} onChange={(e) => pick(e.target.value as TrackId)}>{LINES.map((id) => <option key={id} value={id}>{text(RACE.tracks[id])}</option>)}</select>
          </label>
        </>
      )}
    </div>
  );
}

const SLIDERS: readonly { k: keyof Gains; name: L10n; hint?: L10n }[] = [
  { k: 'speed', name: RACE.speed }, { k: 'kp', name: { id: 'Kp', en: 'Kp' }, hint: RACE.kpHint }, { k: 'ki', name: { id: 'Ki', en: 'Ki' }, hint: RACE.kiHint }, { k: 'kd', name: { id: 'Kd', en: 'Kd' }, hint: RACE.kdHint },
];
/** Hands the tuned numbers to a sketch, so tuning ends in code the visitor can read and change. */
function toSketch(fig: Figure) {
  const { gains } = ws.get().arena;
  const old = benchOf(ws.get(), fig);
  const num = { KP: gains.kp, KI: gains.ki, KD: gains.kd, SPEED: gains.speed };
  const code = fig.sketches[0].code[langNow()].replace(/\b(KP|KI|KD|SPEED) = [\d.]+/g, (_, k: keyof typeof num) => `${k} = ${num[k]}`);
  patchBench(fig, { code, lab: { ...old.lab, sketch: MINE } });
  ws.set((w) => ({ arena: { ...w.arena, mode: 'code' } }));
  toast(RACE.copied, { undo: () => { patchBench(fig, { code: old.code, lab: old.lab }); ws.set((w) => ({ arena: { ...w.arena, mode: 'pid' } })); again(); } });
  toDeck('code');
  again();
}
export function Panel({ fig }: { fig: Figure }) {
  const text = useText();
  const { track, mode, gains } = useWs((w) => w.arena);
  const running = useSession((s) => s.running);
  const busy = useSession((s) => s.busy !== null);
  const { fresh, goal, lost } = useStore(score, (s) => s);
  const maze = track === 'maze';
  const stale = SLIDERS.some(({ k }) => gains[k] !== GAINS[k]);
  const drive = (m: 'pid' | 'code') => { if (m === mode) return; ws.set((w) => ({ arena: { ...w.arena, mode: m } })); again(); };
  return (
    <div className="race">
      <div className="go">
        {running && !goal
          ? <button type="button" className="btn" onClick={stop}><Icon n="stop" /><T t={RACE.stop} /></button>
          : <button type="button" className="btn primary" data-run disabled={busy} onClick={() => void race()}><Icon n="play" /><T t={RACE.start} /></button>}
        <button type="button" className={`btn${lost ? ' primary' : ''}`} disabled={busy || fresh} aria-label={text(RACE.again)} title={text(RACE.again)} onClick={() => void race()}><Icon n="reset" /><T t={RACE.redo} /></button>
      </div>
      <div className="field" role="group" aria-label={text(RACE.driver)}>
        <span><T t={RACE.driver} /></span>
        <div className="seg">{(['pid', 'code'] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => drive(m)}><T t={RACE[m]} /></button>)}</div>
      </div>
      {mode === 'pid' ? (
        <>
          <div className="gains">
            {SLIDERS.filter((s) => !maze || s.k === 'speed' || s.k === 'kp').map(({ k, name, hint }) => (
              <label key={k} className="field" title={hint && text(hint)}>
                <span><T t={name} /><output>{gains[k]}</output></span>
                <Range min={TUNE[k][0]} max={TUNE[k][1]} step={TUNE[k][2]} value={gains[k]} onValue={(v) => tune({ gains: { ...gains, [k]: v } })} aria-valuetext={String(gains[k])} />
              </label>
            ))}
          </div>
          {maze && <p className="quiet"><T t={RACE.mazeNote} /></p>}
          <div className="ends">
            {!maze && <button type="button" className="btn" title={text(RACE.toCodeHint)} onClick={() => toSketch(fig)}><Icon n="chip" size={18} /><T t={RACE.toCode} /></button>}
            <button type="button" className="btn quiet" disabled={!stale} onClick={() => tune({ gains: GAINS })}><T t={RACE.defaults} /></button>
          </div>
        </>
      ) : (
        <>
          <p className="quiet"><T t={RACE.codeNote} /></p>
          <button type="button" className="btn" onClick={() => toDeck('code')}><Icon n="chip" size={18} /><T t={RACE.openCode} /></button>
        </>
      )}
    </div>
  );
}

const Bar = ({ name, v }: { name: L10n; v: number }) => (
  <div className="wheel"><span><T t={name} /></span><i aria-hidden="true"><b data-back={v < 0 || undefined} style={{ transform: `scaleX(${Math.min(1, Math.abs(v)).toFixed(2)})` }} /></i><output>{v < -0.004 ? '−' : ''}{Math.abs(Math.round(v * 100))}%</output></div>
);
/** What the robot feels and does, as it happens. */
export function Dash() {
  const text = useText();
  const maze = useWs((w) => w.arena.track === 'maze');
  const v = useLive((l) => l.hw.world as ArenaView | null);
  const s = v?.sensors ?? [0, 0, 0, 0, 0], d = v?.dist ?? [0, 0, 0];
  const e = v?.error ?? 0;
  return (
    <div className="gauges">
      {maze ? (
        <dl className="far">{([['left', 1], ['ahead1', 0], ['right', 2]] as const).map(([k, i]) => <div key={k}><dt><T t={RACE[k]} /></dt><dd>{Math.round(d[i])} cm</dd></div>)}</dl>
      ) : (
        <div className="sees">
          <span><T t={RACE.sensors} /></span>
          <div className="cells" role="img" aria-label={`${text(RACE.sensors)}: ${s.map((x) => `${Math.round(x * 100)}%`).join(', ')}`}>
            {s.map((x, i) => <i key={i}><b style={{ opacity: x }} /></i>)}
            <u aria-hidden="true" style={{ transform: `translateX(${(Math.max(-2.4, Math.min(2.4, e)) * 100).toFixed(0)}%)` }} />
          </div>
        </div>
      )}
      <div className="wheels"><Bar name={RACE.left} v={v?.l ?? 0} /><Bar name={RACE.right} v={v?.r ?? 0} /></div>
      <dl className="far"><div><dt><T t={RACE.now} /></dt><dd>{fix(v?.speed ?? 0, 0)} cm/s</dd></div></dl>
      {!maze && <ul className="bands" aria-label={text(RACE.legend)}>{RACE.bands.map((b, i) => <li key={b.en} className={`b${i}`}><T t={b} /></li>)}</ul>}
    </div>
  );
}
