'use client';
import { useEffect, useState } from 'react';
import { hintsFor, type Hint } from '@/lib/albatany/hints';
import { pinName } from '@/lib/sandbox/circuit';
import { rig, useBox, usePower, useSaved } from '@/lib/sandbox/session';
import { useSession } from '@/lib/workbench/state';

/** What Albatany makes of the bench, a moment after the hands have come to rest. */
export function useHints(): readonly Hint[] {
  const parts = useSaved((s) => s.parts), boards = useSaved((s) => s.boards);
  const usb = usePower();
  const running = useSession((s) => s.running);
  const over = useSession((s) => s.over);
  const error = useSession((s) => (s.easy ? null : (s.diags.find((d) => d.severity === 'error')?.line ?? null)));
  const burnt = useBox(() => parts.filter((p) => rig.state.get(p.id)?.burnt).map((p) => p.id).join());
  const tripped = useBox(() => rig.tripped), awake = useBox(() => rig.awake);
  const used = useBox(() => (running && rig.mcu ? Object.entries(rig.hw.pins).filter(([, q]) => q.m === 1 || q.m === 3).map(([g]) => pinName(rig.mcu!.kind, Number(g))).join() : ''));
  const holding = useBox((b) => b.tool !== null && b.tool.id !== 'wire');
  const now = () => hintsFor({ bench: { parts, boards }, usb, running, over, awake, tripped, burnt: burnt.split(',').filter(Boolean), error, used: used.split(',').filter(Boolean) });
  const [hints, setHints] = useState<readonly Hint[]>(now);
  useEffect(() => {
    if (holding) return;
    const id = setTimeout(() => setHints(now()), burnt || tripped ? 900 : 450);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `now` is made of exactly these values
  }, [parts, boards, usb, running, over, awake, tripped, burnt, error, used, holding]);
  return hints;
}
