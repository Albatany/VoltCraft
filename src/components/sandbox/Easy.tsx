'use client';
import { useMemo, useState } from 'react';
import { EASY } from '@/lib/i18n/easy';
import { fill, type L10n } from '@/lib/i18n/types';
import { LIMIT } from '@/lib/sandbox/board';
import { ACT, ACTS, assemble, COLORS, fits, limited, pack, rule, SENSE, SENSES, TEMPLATES, type Rule } from '@/lib/sandbox/recipes';
import { build, matches, setRules, useRules, useSaved } from '@/lib/sandbox/session';
import { useText } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';

function Pick<V extends string>({ label, value, list, onPick }: { label: L10n; value: V; list: readonly (readonly [V, L10n])[]; onPick: (v: V) => void }) {
  const text = useText();
  return <select className="input" aria-label={text(label)} value={value} onChange={(e) => onPick(e.target.value as V)}>{list.map(([v, l]) => <option key={v} value={v}>{text(l)}</option>)}</select>;
}
/** The number a rule compares with. Half-typed text stays put until it is a number. */
function Limit({ r, onValue }: { r: Rule; onValue: (at: number) => void }) {
  const text = useText();
  const n = SENSE[r.when].num!;
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <label className="limit">
      <input className="input" type="number" inputMode="decimal" min={n.min} max={n.max} step="any" aria-label={`${text(EASY.value)} (${n.unit})`} value={typed ?? r.at}
        onChange={(e) => { setTyped(e.target.value); const v = e.target.valueAsNumber; if (Number.isFinite(v)) onValue(Math.max(n.min, Math.min(n.max, v))); }} onBlur={() => setTyped(null)} />
      <span aria-hidden="true">{n.unit}</span>
    </label>
  );
}
/** One rule, laid out so it reads as a sentence. */
function Row({ r, i, set, drop }: { r: Rule; i: number; set: (r: Rule) => void; drop: () => void }) {
  const text = useText();
  const s = SENSE[r.when];
  return (
    <li className="rule" role="group" aria-label={text(fill(EASY.rule, { n: i + 1 }))}>
      <div>
        {r.when !== 'always' && <span><T t={EASY.when} /></span>}
        <Pick label={EASY.when} value={r.when} list={SENSES.map((w) => [w, SENSE[w].name] as const)} onPick={(when) => set(rule(when, fits(when, r.act) ? r.act : 'led', { hue: r.hue }))} />
        {limited(r) && <><Pick label={EASY.value} value={r.how} list={[['under', EASY.under], ['over', EASY.over]]} onPick={(how) => set({ ...r, how })} /><Limit r={r} onValue={(at) => set({ ...r, at })} /></>}
        {s.yes && <Pick label={EASY.value} value={r.how} list={[['yes', s.yes.yes], ['no', s.yes.no], ['toggle', s.yes.toggle]]} onPick={(how) => set({ ...r, how })} />}
      </div>
      <div>
        <Pick label={EASY.then} value={r.act} list={ACTS.filter((a) => fits(r.when, a)).map((a) => [a, ACT[a].name] as const)} onPick={(act) => set({ ...r, act })} />
        {ACT[r.act].hue && <Pick label={EASY.colour} value={r.hue} list={COLORS.map((c) => [c, EASY.hues[c]] as const)} onPick={(hue) => set({ ...r, hue })} />}
      </div>
      <button type="button" className="btn quiet square" aria-label={text(fill(EASY.drop, { n: i + 1 }))} title={text(fill(EASY.drop, { n: i + 1 }))} onClick={drop}><Icon n="trash" size={18} /></button>
    </li>
  );
}
/** Sketch and circuit from a list of rules. Nothing to type. */
export function Easy() {
  const text = useText();
  const rules = useRules();
  const made = useMemo(() => assemble(rules), [rules]);
  return (
    <div className="easy">
      <p className="hint"><T t={EASY.intro} /></p>
      {rules.length ? <ol className="rules">{rules.map((r, i) => <Row key={i} r={r} i={i} set={(next) => setRules(rules.map((x, k) => (k === i ? next : x)))} drop={() => setRules(rules.filter((_, k) => k !== i))} />)}</ol> : <p className="quiet"><T t={EASY.none} /></p>}
      {!made && <p className="alarm" role="status"><Icon n="warn" size={18} /><T t={fill(EASY.noPins, { board: 'Uno' })} /></p>}
      <div className="row">
        <button type="button" className="btn" disabled={rules.length >= LIMIT.rules} onClick={() => setRules([...rules, rule('btn', 'led')])}><Icon n="plus" size={18} /><T t={EASY.add} /></button>
        <select className="input" aria-label={text(EASY.from)} value="" disabled={rules.length >= LIMIT.rules} onChange={(e) => { const t = TEMPLATES.find((x) => x.id === e.target.value); if (t) setRules([...rules, ...t.rules].slice(0, LIMIT.rules)); }}>
          <option value="">{text(EASY.from)}</option>
          {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{text(t.name)}</option>)}
        </select>
      </div>
    </div>
  );
}
/** Whether the board fits the sketch, and the button that makes it fit. */
export function Built() {
  const rules = useRules();
  const parts = useSaved((s) => s.parts);
  const same = useMemo(() => matches(rules, parts), [rules, parts]);
  if (!rules.length || !assemble(rules)) return null;
  if (same) return <p className="clean"><Icon n="check" size={18} /><T t={EASY.ready} /></p>;
  return <div className="build"><button type="button" className="btn primary" onClick={() => build()}><Icon n="place" size={18} /><T t={EASY.build} /></button><p className="quiet"><T t={EASY.buildHint} /></p></div>;
}
/** Which template the rules still are. Null for a mix, empty when there are no rules. */
export const templateOf = (rules: readonly Rule[]) => (rules.length ? (TEMPLATES.find((t) => pack(t.rules) === pack(rules))?.id ?? null) : '');
/** Constants of the sketch and the pins behind them. */
export function Pins() {
  const rules = useRules();
  const made = useMemo(() => assemble(rules), [rules]);
  if (!made || !rules.length) return null;
  return (
    <details className="fold wiring">
      <summary><h3><T t={EASY.pins} /></h3><Icon n="down" size={18} /></summary>
      <table><tbody>{Object.entries(made.pins).map(([n, p]) => <tr key={n}><td><code>{n}</code></td><td>{p}</td></tr>)}</tbody></table>
    </details>
  );
}
