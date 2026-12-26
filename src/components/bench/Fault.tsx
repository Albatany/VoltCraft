'use client';
import type { Figure } from '@/lib/curriculum/types';
import { UI } from '@/lib/i18n/ui';
import { breakIt, faultOf, repair } from '@/lib/workbench/bench';
import { useLabs, useSession } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { Readings } from './Controls';

export function FaultDeck({ fig, onBreak = breakIt, onRepair = repair }: { fig: Figure; onBreak?: (id: string) => Promise<void>; onRepair?: () => Promise<void> }) {
  const id = useSession((s) => s.fault);
  const busy = useSession((s) => s.busy !== null);
  const lab = useLabs(fig);
  const x = faultOf(fig, id);
  return (
    <>
      <p className="hint"><T t={UI.faultIntro} /></p>
      <ul className="faults">
        {fig.faults.map((f) => (
          <li key={f.id} data-on={f.id === id || undefined}>
            <div className="row">
              <div><h3><T t={f.name} /></h3><p><T t={f.act} /></p></div>
              {f.id === id
                ? <button type="button" className="btn" onClick={() => void onRepair()}><Icon n="repair" size={18} /><T t={UI.mRepair} /></button>
                : <button type="button" className="btn" disabled={busy} onClick={() => void onBreak(f.id)}><Icon n="break" size={18} /><T t={UI.breakThis} /></button>}
            </div>
            {x && f.id === id && (
              <div className="report" role="status">
                <h4><T t={UI.cause} /></h4><p><T t={x.cause} /></p>
                <h4><T t={UI.evidence} /></h4><Readings list={x.evidence(lab)} />
                <h4><T t={UI.fix} /></h4><p><T t={x.fix} /></p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
