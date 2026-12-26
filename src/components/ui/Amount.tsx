'use client';
import { useId, useState } from 'react';
import type { Control } from '@/lib/curriculum/types';
import { si } from '@/lib/format';
import { fill } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { parseValue } from '@/lib/physics/resistor';
import { useText } from '@/lib/workbench/state';
import { Range } from './Range';
import { T } from './T';

/** A value of your own: typed, dragged, or picked from the common ones. Whatever is typed lands inside the limits. */
export function Amount({ c, value, onValue }: { c: Extract<Control, { kind: 'num' }>; value: number; onValue: (v: number) => void }) {
  const text = useText();
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const { min, max, unit, log } = c;
  const shown = si(value, unit);
  const raw = typed === null ? null : parseValue(typed, unit);
  const out = raw !== null && (raw < min || raw > max);
  const put = (v: number) => onValue(Number(Math.max(min, Math.min(max, v)).toPrecision(3)));
  const lo = log ? Math.log10(min) : min, hi = log ? Math.log10(max) : max;
  return (
    <div className="field amount" role="group" aria-labelledby={`${id}n`}>
      <span><label id={`${id}n`} htmlFor={id}><T t={c.label} /></label></span>
      <div>
        <input id={id} className="input" inputMode="text" autoComplete="off" spellCheck={false} value={typed ?? shown} aria-invalid={typed !== null && raw === null} aria-describedby={typed === null ? undefined : `${id}h`}
          onFocus={(e) => { setTyped(shown); e.target.select(); }}
          onChange={(e) => { setTyped(e.target.value); const v = parseValue(e.target.value, unit); if (v !== null) put(v); }}
          onBlur={() => setTyped(null)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }} />
        <Range min={lo} max={hi} step={log ? (hi - lo) / 240 : (hi - lo) / 300} value={log ? Math.log10(Math.max(value, min)) : value} onValue={(v) => { setTyped(null); put(log ? 10 ** v : v); }} aria-label={text(c.label)} aria-valuetext={shown} />
      </div>
      {typed !== null && (raw === null || out) && <small id={`${id}h`} role="status"><T t={fill(raw === null ? UI.unreadable : UI.between, { a: si(min, unit), b: si(max, unit) })} /></small>}
      <div className="chips">{c.common.map((v) => <button key={v} type="button" aria-pressed={Math.abs(v - value) < v * 1e-6} onClick={() => { setTyped(null); onValue(v); }}>{si(v, unit)}</button>)}</div>
    </div>
  );
}
