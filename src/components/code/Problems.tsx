'use client';
import { fill } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import type { Diag } from '@/lib/runtime/diag';
import type { Crash } from '@/lib/runtime/runner';
import { Icon } from '../ui/Icon';
import { T, Ticks } from '../ui/T';

export function Problems({ py = false, diags, crash, onLine, clean }: { py?: boolean; diags: readonly Diag[]; crash: Crash | null; onLine: (n: number) => void; clean: boolean }) {
  if (crash) return (
    <div className="problems" role="alert">
      <button type="button" data-s="error" onClick={() => onLine(crash.line)}><Icon n="warn" size={18} /><span><b><T t={fill(py ? UI.crashedPy : UI.crashed, { n: crash.line })} /></b> <Ticks t={crash.msg} /></span></button>
    </div>
  );
  if (!diags.length) return <p className="clean"><Icon n="check" size={18} /><T t={py ? UI.readyPy : UI.compiled} /></p>;
  return (
    <div className="problems" role={clean ? 'status' : 'alert'}>
      <h3><T t={UI.problems} /></h3>
      <ul className="plain">
        {diags.slice(0, 8).map((d, i) => (
          <li key={i}><button type="button" data-s={d.severity} onClick={() => onLine(d.line)}><Icon n={d.severity === 'error' ? 'warn' : 'info'} size={18} /><span><b><T t={fill(UI.line, { n: d.line })} /></b> <Ticks t={d.msg} /></span></button></li>
        ))}
      </ul>
    </div>
  );
}
