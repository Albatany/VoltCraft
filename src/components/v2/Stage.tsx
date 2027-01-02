'use client';
import { useEffect } from 'react';
import type { Figure } from '@/lib/curriculum/types';
import type { FigureScene } from '@/lib/solid/figure';
import { buzz } from '@/lib/v2/haptics';
import { useSession } from '@/lib/workbench/state';
import { Spread } from './Layers';
import { FigurePins } from './Pins';
import { Solder } from './Solder';
import '@/app/v2.css';

/** Everything the second version lays over a device. */
export default function StageV2({ sc, fig }: { sc: FigureScene; fig: Figure }) {
  const open = useSession((s) => s.exploded), fault = useSession((s) => s.fault);
  // Breaking something is felt as well as seen.
  useEffect(() => { if (fault) buzz('spark'); }, [fault]);
  return <div className="v2-over">{open ? <Spread sc={sc} fig={fig} /> : <><FigurePins sc={sc} fig={fig} /><Solder sc={sc} fig={fig} /></>}</div>;
}
