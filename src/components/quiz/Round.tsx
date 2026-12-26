'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { QUIZ as Q } from '@/lib/i18n/quiz';
import { fill, type L10n } from '@/lib/i18n/types';
import { daily } from '@/lib/quiz/daily';
import { judge } from '@/lib/quiz/practice';
import { total, worth, type Done } from '@/lib/quiz/score';
import { keepQuiz, useQuiz } from '@/lib/quiz/state';
import type { Question, Verdict } from '@/lib/quiz/types';
import { Bird } from '../albatany/Albatany';
import { Say } from '../pages/Say';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { Choose, Look } from './Choose';
import { Arrange, Spot } from './Code';
import { Result } from './Result';
import { Ruler } from './Quiz';
import { Place } from './Place';
import { Join } from './Join';

/** What every puzzle gets. `help` means that Albatany lends a hand, `over` that nothing can change any more. */
export interface Playing<K extends Question['type'], A> { q: Extract<Question, { type: K }>; help: boolean; over: boolean; /** Show the right answer instead of the one that was given. */ solve: boolean; at?: number | string; onAnswer: (a: A | null) => void }

export default function Round() {
  const save = useQuiz()!, all = useMemo(() => daily(save.day), [save.day]);
  // The question on screen stays until somebody moves on, even though its result is kept at once.
  const [view, setView] = useState(save.done.length);
  if (view >= all.length) return <><Ruler done={save.done} at={null} /><Result all={all} save={save} /></>;
  return (
    <>
      <Ruler done={save.done} at={view} />
      <Ask key={all[view].id} q={all[view]} n={view} next={() => setView(view + 1)} />
    </>
  );
}

function Ask({ q, n, next }: { q: Question; n: number; next: () => void }) {
  const save = useQuiz()!;
  const [answer, setAnswer] = useState<unknown>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [shown, setShown] = useState(false);
  const head = useRef<HTMLHeadingElement>(null), first = useRef(n === save.done.length && n === 0);
  const mine: Done | undefined = save.done[n], over = mine !== undefined, { hints, tries } = over ? { hints: mine.hints, tries: 0 } : save;
  useEffect(() => { const h = head.current!; if (!first.current) h.focus({ preventScroll: true }); document.querySelector('.ruler')!.scrollIntoView({ block: 'start' }); }, []);
  const finish = (ok: boolean) => {
    const done = [...save.done, { ok, points: ok ? worth(save.hints, save.tries) : 0, hints: save.hints }];
    keepQuiz({ ...save, done, hints: 0, tries: 0, past: done.length === 10 ? { ...save.past, [save.day]: total(done) } : save.past });
  };
  const check = () => {
    if (answer === null) return;
    if (q.type === 'choice') { finish(answer === q.right); return; }
    const v = judge(q, answer);
    setVerdict(v);
    if (v.ok) finish(true); else keepQuiz({ ...save, tries: save.tries + 1 });
  };
  const give = () => { setShown(true); setVerdict(null); finish(false); };
  const play = { help: hints > 1, over, solve: shown || (over && !mine.ok), at: over ? undefined : verdict?.at, onAnswer: (a: unknown) => { setAnswer(a); if (!over) setVerdict(null); } };
  const say: L10n | null = over ? (mine.ok ? (verdict?.say ?? Q.right) : shown ? Q.solution : Q.wrong) : (verdict?.say ?? null);
  return (
    <article className="ask" data-s={over ? (mine.ok ? 'right' : 'wrong') : undefined}>
      <p className="of"><T t={fill(Q.at, { n: n + 1, level: { id: Q.levels[q.level].id.toLowerCase(), en: Q.levels[q.level].en.toLowerCase() } })} /></p>
      <h2 ref={head} tabIndex={-1}><Say t={q.ask} /></h2>
      {q.type === 'choice' && q.pic && <Look pic={q.pic} />}
      {q.type === 'choice' ? <Choose q={q} {...play} /> : q.type === 'lines' ? <Spot q={q} {...play} /> : q.type === 'order' ? <Arrange q={q} {...play} /> : q.type === 'wires' ? <Join q={q} {...play} /> : <Place q={q} {...play} />}
      {hints > 0 && (
        <div className="owl-says" role="status">
          <Bird size={52} />
          <div><p><Say t={q.hint} /></p>{hints > 1 && <p><T t={Q.helped[q.type]} /></p>}</div>
        </div>
      )}
      <div className="verdict" role="status">
        {say && (
          <div data-s={over ? (mine.ok ? 'right' : 'wrong') : 'no'}>
            <p className="say"><Icon n={over && mine.ok ? 'check' : over ? 'info' : 'warn'} /><b><Say t={say} /></b>{over && mine.ok && <span><T t={fill(Q.points, { n: mine.points })} /></span>}</p>
            {over && <p><Say t={q.why} /></p>}
            {over && q.more && <Link href={q.more} prefetch={false} target="_blank"><T t={q.more.startsWith('/?') ? Q.try : Q.read} /></Link>}
          </div>
        )}
      </div>
      <div className="moves">
        {!over && hints < 2 && <button type="button" className="btn quiet ask-owl" onClick={() => keepQuiz({ ...save, hints: hints + 1 })}><Bird size={30} /><span><T t={hints ? Q.hint2 : Q.hint} /><small><T t={Q.hintCost} /></small></span></button>}
        {!over && q.type !== 'choice' && tries > 1 && <button type="button" className="btn quiet" onClick={give}><T t={Q.show} /></button>}
        {over ? <button type="button" className="btn primary big" onClick={next}><T t={n === 9 ? Q.finish : Q.next} /><Icon n="right" /></button>
          : <button type="button" className="btn primary big" disabled={answer === null} onClick={check}><T t={Q.check} /></button>}
      </div>
    </article>
  );
}
