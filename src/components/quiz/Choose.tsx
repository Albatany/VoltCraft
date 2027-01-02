'use client';
import { useMemo, useState } from 'react';
import { LAB } from '@/lib/i18n/labs';
import { QUIZ as Q } from '@/lib/i18n/quiz';
import type { Picture } from '@/lib/quiz/types';
import { KIND } from '@/lib/sandbox/catalog';
import { useOneLang } from '@/lib/workbench/state';
import { highlight } from '../code/highlight';
import { Resistor } from '../pages/Resistor';
import { Say } from '../pages/Say';
import { Thumb } from '../sandbox/Thumb';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import type { Playing } from './Round';

/** What a question is about: a part, a resistor or a piece of code. */
export function Look({ pic }: { pic: Picture }) {
  const lang = useOneLang();
  if ('bands' in pic) return <div className="q-look reading"><Resistor bands={pic.bands} name={pic.bands.map((b) => LAB.hues[b][lang]).join(', ')} /></div>;
  if ('part' in pic) return <div className="q-look"><Thumb id={pic.part} /></div>;
  return <pre className="q-look snippet" tabIndex={0}>{highlight(pic.code, pic.py).map((b, i) => (b.k ? <span key={i} className={b.k}>{b.s}</span> : b.s))}</pre>;
}
/** Four answers, one of them right. */
export function Choose({ q, help, over, onAnswer }: Playing<'choice', number>) {
  const [mine, setMine] = useState<number | null>(null);
  const out = useMemo(() => (help ? q.options.map((_, i) => i).filter((i) => i !== q.right).slice(0, 2) : []), [help, q]);
  const pick = (i: number) => { setMine(i); onAnswer(i); };
  // Help must not leave a crossed out answer selected.
  if (mine !== null && out.includes(mine) && !over) { setMine(null); queueMicrotask(() => onAnswer(null)); }
  return (
    <fieldset className="choices" data-pics={q.options[0].part ? '' : undefined}>
      <legend className="vh"><T t={Q.answer} /></legend>
      {q.options.map((o, i) => (
        <label key={i} data-s={over ? (i === q.right ? 'right' : i === mine ? 'wrong' : 'rest') : out.includes(i) ? 'out' : undefined}>
          <input type="radio" name="answer" checked={mine === i} disabled={over || out.includes(i)} onChange={() => pick(i)} />
          {o.part ? <><Thumb id={o.part} /><span className="name"><T t={KIND[o.part].name} /></span></> : <span className="name"><Say t={o.text!} /></span>}
          {over && (i === q.right || i === mine) && <Icon n={i === q.right ? 'check' : 'close'} />}
        </label>
      ))}
    </fieldset>
  );
}
