'use client';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useV2, v2, type Panel } from '@/lib/v2/store';
import { Safe } from '../site/Safe';

/** Three panels that can open over any page. Each of them arrives the first time somebody asks for it. */
const PANELS = { find: lazy(() => import('./Palette')), paper: lazy(() => import('./Paper')), puzzles: lazy(() => import('./Puzzles')) } as const;
/** Read before the bench tidies the address up. */
const wish = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('open');

export function Host() {
  const panel = useV2((s) => s.panel);
  const [seen, see] = useState<readonly Panel[]>([]);
  if (panel && !seen.includes(panel)) see([...seen, panel]);
  useEffect(() => {
    if (wish && Object.hasOwn(PANELS, wish)) v2.set({ panel: wish as Panel });
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return;
      e.preventDefault();
      if (!e.repeat) v2.set((s) => ({ panel: s.panel === 'find' ? null : 'find' }));
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  return <>{seen.map((id) => { const P = PANELS[id]; return <Safe key={id}><Suspense><P open={panel === id} /></Suspense></Safe>; })}</>;
}
