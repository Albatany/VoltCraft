'use client';
import { usePathname, useRouter } from 'next/navigation';
import { fill } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { PUZZLES } from '@/lib/v2/puzzles';
import { clock, enter } from '@/lib/v2/riddle';
import { solvedOf } from '@/lib/v2/save';
import { v2 } from '@/lib/v2/store';
import { V2 } from '@/lib/v2/text';
import { useText, useWs } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { useDialog } from './dialog';
import { Emblem } from './Emblem';
import '@/app/v2.css';

const R = V2.riddle;
/** All ten, from a warm-up to a head-scratcher, with the badges that were earned. */
export default function Puzzles({ open }: { open: boolean }) {
  const text = useText(), router = useRouter(), path = usePathname();
  const ref = useDialog(open);
  const solved = useWs(solvedOf), on = useWs((w) => w.aside?.puzzle), own = useWs((w) => w.aside === undefined && w.sandbox.parts.length > 0);
  const shut = () => v2.set((s) => (s.panel === 'puzzles' ? { panel: null } : {}));
  const go = (id: string) => { enter(id); if (path !== '/') router.push('/'); };
  return (
    <dialog ref={ref} className="v2-wide" aria-labelledby="v2-puzzles-h" onClose={shut} onClick={(e) => { if (e.target === e.currentTarget) shut(); }}>
      <header>
        <div><h2 id="v2-puzzles-h"><T t={R.title} /></h2><p><T t={R.about} /></p></div>
        <button type="button" className="btn quiet square" aria-label={text(UI.close)} onClick={shut}><Icon n="close" /></button>
      </header>
      <div className="v2-body">
        <p className="v2-count"><b><T t={fill(R.count, { n: PUZZLES.filter((p) => solved[p.id] !== undefined).length, all: PUZZLES.length })} /></b>{own && <span><T t={R.safe} /></span>}</p>
        <ol className="v2-list">
          {PUZZLES.map((p, i) => (
            <li key={p.id}>
              <button type="button" aria-current={on === p.id || undefined} onClick={() => go(p.id)}>
                <Emblem id={p.id} n={i} on={solved[p.id] !== undefined} />
                <span><small><i>{i + 1}</i> <T t={R.levels[p.level - 1]} /></small><b><T t={p.name} /></b><span><T t={solved[p.id] !== undefined ? fill(R.best, { t: clock(solved[p.id]) }) : p.goal} /></span></span>
                <Icon n="right" size={18} />
              </button>
            </li>
          ))}
        </ol>
      </div>
    </dialog>
  );
}
