'use client';
import { useMemo } from 'react';
import { partName, useBox, useSaved } from '@/lib/sandbox/session';
import { isTerm, unterm } from '@/lib/sandbox/board';
import { jobOf, leads, pinsOf } from '@/lib/v2/leads';
import { useV2 } from '@/lib/v2/store';
import { useSession } from '@/lib/workbench/state';
import { Bridge, type LinkProps, type Tapped } from './CodeLink';

/** On the table the wires say which pin leads to a part. */
export default function TableLink(p: LinkProps) {
  const sel = useSession((s) => s.sel), hole = useBox((b) => b.pin), parts = useSaved((s) => s.parts);
  const tapped = useMemo((): Tapped | null => {
    const pins = pinsOf(parts, { part: sel, hole });
    if (!pins.length) return null;
    const all = leads(parts, pins), lead = all.find((l) => l.to?.id === sel) ?? all[0], m = parts.find((x) => x.id === (hole && isTerm(hole) ? unterm(hole)[0] : '')), to = lead.to ?? m;
    return to ? { name: partName(to), pins, use: lead.to ? jobOf(lead.to, lead.leg) : 'out', pin: lead.name } : null;
  }, [parts, sel, hole]);
  const pins = useV2((s) => s.pins), kinds = useV2((s) => s.kinds);
  const led = useMemo(() => leads(parts, pins, kinds).map((l) => ({ pin: l.name, to: l.to ? partName(l.to) : null })), [parts, pins, kinds]);
  return <Bridge {...p} tapped={tapped} led={led} />;
}
