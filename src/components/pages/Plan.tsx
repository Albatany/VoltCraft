import type { CSSProperties, ReactNode } from 'react';
import { SHOTS } from '@/assets/guide';
import { DEVICES } from '@/lib/curriculum/meta';
import { GUIDE } from '@/lib/i18n/guide';
import { PCB_COLORS } from '@/lib/render/palette';
import { Bird } from '../albatany/Albatany';
import { Demo } from '../demo/Demo';
import { Thumb } from '../sandbox/Thumb';
import { Icon, type IconName } from '../ui/Icon';
import { Pic } from './Pic';

const ACTS: IconName[] = ['power', 'upload', 'explode', 'solder', 'break', 'trash'];
/** Length of each word in a few lines of a sketch, with the colour the editor gives it. */
const CODE: [number, string][][] = [[[3, 'key'], [4, 'fn']], [[1, ''], [6, 'fn'], [3, 'num']], [[1, ''], [9, 'fn'], [5, 'str']], [], [[3, 'key'], [4, 'fn']], [[1, ''], [2, 'key'], [7, 'ink']], [[2, ''], [8, 'fn'], [3, 'num']]];
const bar = (em: number, color = 'rule-2'): CSSProperties => ({ width: `${em}em`, background: `var(--${color})` });
const Zone = ({ n, children }: { n: number; children?: ReactNode }) => <div className={`z z${n}`}><b className="ball">{n}</b>{children}</div>;
/** Buttons at the bottom of a phone, with every number that lives behind them. */
const DOCK: readonly [icon: IconName, zones: readonly number[]][] = [['chip', [2]], ['wire', [3]], ['power', [6]], ['code', [8, 9]], ['menu', [1, 7]]];

/** The workbench as a scale model, once as a laptop shows it and once on a phone. It has no words, so it reads the same in every language. */
function Model() {
  return (
    <div className="model">
      <div className="pc">
        <Zone n={1}>
          {(['bench', 'flag'] as const).map((n, i) => <p key={n} className="mode" data-on={!i || undefined}><Icon n={n} /><u style={bar(5 + i, i ? 'ink-2' : 'ink')} /></p>)}
          {DEVICES.map((m) => <p key={m.id}><i>{m.no}</i><u style={bar(2.6 + (m.name.en.length % 11) * 0.3)} /></p>)}
        </Zone>
        <Zone n={2}><p className="seek"><Icon n="search" /></p>{['slab', 'uno', 'led', 'sonar'].map((k, i) => <p key={k}><Thumb id={k} /><u style={bar(3.6 + ((i * 7) % 4) * 0.6)} /></p>)}</Zone>
        <Zone n={3}>{(['wire', 'pack', 'meter', 'scope', 'undo'] as const).map((k) => <span key={k}><Icon n={k} /></span>)}</Zone>
        <Zone n={4}><Pic {...SHOTS.first} /></Zone>
        <Zone n={5}><Bird size={30} /></Zone>
        <Zone n={6}>{ACTS.map((a, i) => <p key={a} data-on={i === 1 || undefined}><Icon n={a} /><u style={bar(2.6 + (i % 3) * 0.7, i === 1 ? 'on-act' : 'ink')} /></p>)}</Zone>
        <Zone n={7}><em><i /></em>{PCB_COLORS.map((c) => <span key={c} data-pcb={c} />)}{[1, 1, 0].map((on, i) => <q key={i} data-on={on || undefined} />)}</Zone>
        <Zone n={8}><p className="tab"><u style={bar(5, 'on-act')} /></p><p className="tab"><u style={bar(4, 'ink')} /></p>{[7, 9, 6, 8].map((w, i) => <u key={i} className="row" style={bar(w)} />)}</Zone>
        <Zone n={9}>
          <p className="tab"><u style={bar(4, 'on-act')} /></p><p className="tab"><u style={bar(3, 'ink')} /></p>
          <div className="lines">{CODE.map((l, i) => <p key={i}>{l.map(([w, c], k) => <u key={k} style={bar(w, !c ? 'sheet' : c === 'ink' ? c : `code-${c}`)} />)}</p>)}</div>
        </Zone>
      </div>
      <div className="hp">
        <header><Bird size={15} /><u style={bar(8, 'ink')} /><i /></header>
        <div className="z z4"><b className="ball">4</b><Pic {...SHOTS.first} /></div>
        <div className="z z5"><b className="ball">5</b><Bird size={26} /></div>
        <div className="z z3 gear"><b className="ball">3</b><Icon n="undo" /><Icon n="toolbox" /></div>
        <footer>{DOCK.map(([icon, zones]) => <div key={icon} className={`z ${zones.map((n) => `z${n}`).join(' ')}`} data-main={icon === 'power' || undefined}>{zones.map((n) => <b key={n} className="ball">{n}</b>)}<Icon n={icon} /></div>)}</footer>
      </div>
    </div>
  );
}
/** The plan and its legend. The zone being read about lights up. */
export const Plan = () => <Demo id="map" steps={GUIDE.map.items} label={GUIDE.map.plate}><Model /></Demo>;
