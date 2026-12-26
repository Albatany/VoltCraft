'use client';
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { QUIZ as Q } from '@/lib/i18n/quiz';
import { fill, L, type L10n } from '@/lib/i18n/types';
import { streak, total, type Done } from '@/lib/quiz/score';
import { openQuiz, useQuiz } from '@/lib/quiz/state';
import { LEVELS } from '@/lib/quiz/types';
import { useText } from '@/lib/workbench/state';
import { Bird } from '../albatany/Albatany';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';

const load = () => import('./Round');
const Round = lazy(load);
const GROUPS = [1, 2, 3, 4] as const;
/** A date in both languages, from the plain day the quiz counts with. */
export const written = (day: string): L10n => { const f = (l: string) => new Intl.DateTimeFormat(l, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`)); return L(f('id-ID'), f('en-GB')); };

/** Ten marks on a ruler, and Albatany walks along it. */
export function Ruler({ done, at }: { done: readonly Done[]; at: number | null }) {
  const text = useText();
  return (
    <div className="ruler" role="group" aria-label={text(Q.progress)}>
      <div className="walk" aria-hidden="true" style={{ '--at': at ?? 0 } as React.CSSProperties} data-on={at !== null || undefined}><Bird size={38} /></div>
      <ol>{LEVELS.map((_, i) => { const d = done[i]; return <li key={i} data-s={d ? (d.ok ? (d.hints ? 'help' : 'right') : 'wrong') : undefined} aria-current={i === at ? 'step' : undefined}><span className="vh">{d ? `${i + 1}, ${text(d.ok ? (d.hints ? Q.gotHint : Q.got) : Q.missed)}` : i + 1}</span><b aria-hidden="true">{d ? <Icon n={d.ok ? 'check' : 'close'} size={16} /> : i + 1}</b></li>; })}</ol>
      <div className="stages" aria-hidden="true">{GROUPS.map((l) => <span key={l} style={{ gridColumn: `span ${LEVELS.filter((x) => x === l).length}` }}><T t={Q.levels[l]} /></span>)}</div>
    </div>
  );
}
/** A lost connection is worth a second try, not a blank page. */
class Guard extends Component<{ children: ReactNode }, { lost: boolean }> {
  state = { lost: false };
  static getDerivedStateFromError() { return { lost: true }; }
  render() { return this.state.lost ? <div className="ask lost-round" role="alert"><p><T t={Q.failed} /></p><button type="button" className="btn primary" onClick={() => location.reload()}><T t={Q.retry} /></button></div> : this.props.children; }
}

/** The way in: what is waiting, how far one got, and one button. The questions and the simulator behind them only load when somebody starts. */
export function Quiz() {
  const save = useQuiz(), [on, setOn] = useState(false);
  useEffect(() => {
    openQuiz();
    const back = () => { if (!document.hidden) openQuiz(); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);
  if (on && save) return <Guard><Suspense fallback={<div className="ask wait" role="status"><Bird size={64} /><p><T t={Q.loading} /></p></div>}><Round key={save.day} /></Suspense></Guard>;
  const n = save?.done.length ?? 0, days = save ? streak(save.past, save.day) : 0;
  return (
    <div className="gate">
      <Ruler done={save?.done ?? []} at={n < 10 ? n : null} />
      <div className="gate-in">
        <div>
          <h2>{save ? <T t={fill(Q.today, { day: written(save.day) })} /> : <T t={Q.now} />}</h2>
          <p>{n === 10 ? <T t={fill(Q.score, { n: total(save!.done) })} /> : days > 0 ? <T t={days > 1 ? fill(Q.streak, { n: days }) : Q.yesterday} /> : <T t={Q.time} />}</p>
        </div>
        <button type="button" className="btn primary big" disabled={!save} onPointerEnter={() => void load()} onFocus={() => void load()} onClick={() => setOn(true)}><Icon n={n === 10 ? 'list' : 'play'} /><T t={n === 10 ? Q.again : n ? fill(Q.resume, { n: n + 1 }) : Q.start} /></button>
      </div>
    </div>
  );
}
