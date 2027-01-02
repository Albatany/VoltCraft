'use client';
import { useEffect } from 'react';
import { booms } from '@/lib/sandbox/session';
import type { BenchScene } from '@/lib/solid/bench';
import { buzz } from '@/lib/v2/haptics';
import { session } from '@/lib/workbench/state';
import { TablePins } from './Pins';
import '@/app/v2.css';

/** The hand that holds the phone feels a wire go in, and a part go up in smoke. */
function useTaps() {
  useEffect(() => {
    let last = session.get().fresh, heard = booms.get().list.at(-1)?.t ?? 0;
    const off = [
      session.sub(() => { const { fresh } = session.get(); if (fresh === last) return; last = fresh; if (fresh.length === 1 && fresh[0].startsWith('wire')) buzz('snap'); }),
      booms.sub(() => { const t = booms.get().list.at(-1)?.t ?? 0; if (t > heard) { heard = t; buzz('spark'); } }),
    ];
    return () => off.forEach((f) => f());
  }, []);
}
/** Everything the second version lays over the table. */
export default function TableV2({ sc }: { sc: BenchScene }) {
  useTaps();
  return <div className="v2-over"><TablePins sc={sc} /></div>;
}
