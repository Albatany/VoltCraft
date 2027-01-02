'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { QUIZ as Q } from '@/lib/i18n/quiz';
import { fill, type L10n } from '@/lib/i18n/types';
import { untilNext } from '@/lib/quiz/dice';
import { streak, total, type QuizSave } from '@/lib/quiz/score';
import type { Question } from '@/lib/quiz/types';
import { Bird } from '../albatany/Albatany';
import { Say } from '../pages/Say';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';

const left = (): L10n => { const m = Math.max(1, Math.ceil(untilNext(Date.now()) / 60000)), h = Math.floor(m / 60); return h ? fill(Q.hours, { h, m: m % 60 }) : fill(Q.minutes, { m }); };
/** The end of the round: the score, the days in a row, and what is worth reading again. */
export function Result({ all, save }: { all: readonly Question[]; save: QuizSave }) {
  const points = total(save.done), days = streak(save.past, save.day), best = Math.max(points, ...Object.values(save.past)), [, verdict] = Q.verdicts.find(([from]) => points >= from)!;
  const [wait, setWait] = useState(left);
  useEffect(() => { const id = setInterval(() => setWait(left()), 20_000); return () => clearInterval(id); }, []);
  return (
    <section className="ask result">
      <header>
        <Bird size={96} />
        <div>
          <h2><T t={fill(Q.score, { n: points })} /></h2>
          <p className="big-say"><T t={verdict} /></p>
          <p><T t={days > 1 ? fill(Q.streak, { n: days }) : Q.first} /></p>
          {best > points && <p><T t={fill(Q.best, { n: best })} /></p>}
        </div>
      </header>
      <h3><T t={Q.list} /></h3>
      <ol className="marks">
        {all.map((q, i) => { const d = save.done[i]; return (
          <li key={q.id}>
            <details>
              <summary><span className="q-mark" data-s={d.ok ? (d.hints ? 'help' : 'right') : 'wrong'}><Icon n={d.ok ? 'check' : 'close'} size={17} /></span><span className="what"><b><T t={q.topic} /></b><span><Say t={q.ask} /></span></span><span className="pts"><T t={fill(Q.points, { n: d.points })} /></span><Icon n="down" size={17} /></summary>
              <div><p><Say t={q.why} /></p>{q.more && <Link href={q.more} prefetch={false} target="_blank"><T t={q.more.startsWith('/?') ? Q.try : Q.read} /></Link>}</div>
            </details>
          </li>
        ); })}
      </ol>
      <div className="moves"><p role="timer"><T t={fill(Q.more, { t: wait })} /></p><Link className="btn primary big" href="/"><Icon n="bench" /><T t={Q.bench} /></Link></div>
    </section>
  );
}
