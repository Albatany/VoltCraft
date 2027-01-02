import type { CSSProperties } from 'react';
import { ring } from '@/lib/v2/ring';
import { markOf } from '@/lib/v2/marks';
import { Icon } from '../ui/Icon';

/** A badge in ink. `draw` lets the pen run over it once, and without `on` only its pencil outline is there. */
export function Emblem({ id, n, on, draw, size = 62 }: { id: string; n: number; on: boolean; draw?: boolean; size?: number }) {
  return (
    <svg className="v2-emblem" data-on={on || undefined} data-draw={draw || undefined} viewBox="-50 -50 100 100" width={size} height={size} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle className="v2-fill" r="45" />
      <path pathLength={1} d={ring(46, n + 3)} style={{ '--i': 0 } as CSSProperties} />
      <path pathLength={1} d={ring(39, n + 41, 0.014)} style={{ '--i': 1 } as CSSProperties} />
      {Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, [c, s] = [Math.cos(a), Math.sin(a)]; return <path key={i} className="v2-tick" d={`M${(c * 40.5).toFixed(1)} ${(s * 40.5).toFixed(1)}L${(c * 44.2).toFixed(1)} ${(s * 44.2).toFixed(1)}`} />; })}
      <g className="v2-mark" transform="translate(-21 -21)"><Icon n={markOf(id)} size={42} /></g>
    </svg>
  );
}
