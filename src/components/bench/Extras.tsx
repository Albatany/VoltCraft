'use client';
import { UI } from '@/lib/i18n/ui';
import { useWs, ws } from '@/lib/workbench/state';
import { Switch } from '../ui/Range';
import { T } from '../ui/T';
import { Keep } from './Telemetry';

/** What sits in the bar above the bench on a wide screen, gathered at the end of the tools on a phone. */
export function Extras() {
  const thermal = useWs((w) => w.thermal), labels = useWs((w) => w.labels);
  return (
    <div className="extras">
      <Switch on={thermal} set={(v) => ws.set({ thermal: v })}><T t={UI.thermalView} /></Switch>
      <Switch on={labels} set={(v) => ws.set({ labels: v })}><T t={UI.labels} /></Switch>
      <Keep />
    </div>
  );
}
