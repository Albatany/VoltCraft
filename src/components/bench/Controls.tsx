'use client';
import { useId } from 'react';
import type { Control, Figure, Reading } from '@/lib/curriculum/types';
import { amount, fix, si } from '@/lib/format';
import { glue } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { labOf, setLab, useBench, useText } from '@/lib/workbench/state';
import type { LabValue } from '@/lib/storage/workspace';
import { Icon } from '../ui/Icon';
import { Amount } from '../ui/Amount';
import { Range, Switch } from '../ui/Range';
import { T } from '../ui/T';

/** One setting. The breadboard uses the same ones for its parts. */
export function Setting({ c, value, onValue }: { c: Control; value: LabValue; onValue: (v: LabValue) => void }) {
  const text = useText();
  const id = useId();
  if (c.kind === 'own') return null;
  if (c.kind === 'num') return <Amount c={c} value={Number(value)} onValue={onValue} />;
  if (c.kind === 'toggle') return <Switch on={Boolean(value)} set={onValue}><T t={c.label} /></Switch>;
  if (c.kind === 'range') {
    const digits = (String(c.step).split('.')[1] ?? '').length;
    const shown = c.log ? si(10 ** Number(value), c.unit ?? '', 2) : amount(fix(Number(value), digits), c.unit);
    return <label className="field"><span><T t={c.label} /><output>{shown}</output></span><Range min={c.min} max={c.max} step={c.step} value={Number(value)} onValue={onValue} aria-valuetext={shown} /></label>;
  }
  return (
    <div className="field" role="group" aria-labelledby={id}>
      <span id={id}><T t={c.label} /></span>
      <div className="seg">{c.options.map((o) => <button key={o.v} type="button" aria-pressed={o.v === value} aria-label={`${text(c.label)}: ${text(o.label)}`} onClick={() => onValue(o.v)}><T t={o.label} /></button>)}</div>
    </div>
  );
}
export function Controls({ fig, skip = [] }: { fig: Figure; skip?: readonly string[] }) {
  const own = useBench(fig, (b) => b.lab);
  const lab = labOf(fig, { lab: own });
  const shown = fig.controls.filter((c) => c.kind !== 'own' && !skip.includes(c.id) && (!c.when || lab[c.when[0]] === c.when[1]));
  if (!shown.length) return null;
  return <div className="settings">{shown.map((c) => <Setting key={c.id} c={c} value={lab[c.id]} onValue={(v) => setLab(fig, { [c.id]: v })} />)}</div>;
}
export function Readings({ list }: { list: readonly Reading[] }) {
  const text = useText();
  if (!list.length) return null;
  return (
    <dl className="reads">
      {list.map((r) => (
        <div key={r.label.en} data-s={r.state}>
          <dt><T t={r.label} /></dt>
          <dd>{(r.state === 'bad' || r.state === 'warn') && <><Icon n="warn" size={16} /><span className="vh">{text(UI.shows[r.state])}: </span></>}{typeof r.value === 'string' ? glue(r.value) : text(r.value)}</dd>
        </div>
      ))}
    </dl>
  );
}
