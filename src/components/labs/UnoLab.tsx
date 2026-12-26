'use client';
import type { Figure } from '@/lib/curriculum/types';
import { fix } from '@/lib/format';
import { LAB } from '@/lib/i18n/labs';
import { fill } from '@/lib/i18n/types';
import { useLab, useLive, useText } from '@/lib/workbench/state';
import { Axes, Data, Line, Poly, Sheet, useWave, type Scale } from './kit';

const PERIOD = 1000 / 490;
function Wave({ s, duty }: { s: Scale; duty: number }) {
  return <Data p={useWave(duty, 4, s, PERIOD, 5)} className="data p1" />;
}
export function UnoLab({ fig }: { fig: Figure }) {
  const text = useText();
  const set = Number(useLab(fig, 'duty')) / 255;
  const a0 = Number(useLab(fig, 'a0'));
  const duty = useLive((l) => { const p = l.hw.pins[9]; return p && (p.m === 1 || p.m === 3) ? Math.round(p.v * 255) / 255 : set; });
  const raw = Math.round((a0 / 5) * 1023);
  const v = fix(duty * 5, 2);
  return (
    <Sheet h={206} label={`${text(fill(LAB.pwm, { d: Math.round(duty * 100), v }))} ${text(fill(LAB.adc, { n: raw }))}`}>
      <Axes x={34} y={12} w={336} h={92} xs={[0, 4 * PERIOD]} ys={[0, 5.7]} xt={[0, 2, 4, 6, 8].map((t) => [t, t === 8 ? '8 ms' : String(t)])} yt={[[0, '0'], [5, '5 V']]}>
        {(s) => (
          <>
            <Wave s={s} duty={duty} />
            <Data p={[[s.X(0), s.Y(duty * 5)], [s.X(4 * PERIOD), s.Y(duty * 5)]]} className="data live dash" />
            <text className="tag" x={s.X(4 * PERIOD)} y={duty > 0.82 ? s.Y(duty * 5) + 16 : s.Y(duty * 5) - 6} textAnchor="end">{text(fill(LAB.average, { v }))}</text>
          </>
        )}
      </Axes>
      <g transform="translate(34 172)">
        <Line p={[[0, 0], [336, 0]]} className="axis" over={0.6} />
        {[0, 256, 512, 768, 1023].map((n) => <g key={n}><path className="axis" d={`M${(n / 1023) * 336} -5v10`} /><text className="tick" x={(n / 1023) * 336} y={21} textAnchor="middle">{n}</text></g>)}
        <g style={{ transform: `translate(${(raw / 1023) * 336}px, 0px)` }}>
          <Poly p={[[0, -4], [-7, -17], [7, -17]]} className="solid" />
          <text className="tag" x={raw > 760 ? -12 : 12} y={-9} textAnchor={raw > 760 ? 'end' : 'start'}>{text(fill(LAB.adc, { n: raw }))}</text>
        </g>
      </g>
    </Sheet>
  );
}
