'use client';
import { ldrVolts, lux } from '@/lib/curriculum/figures/node';
import type { Figure } from '@/lib/curriculum/types';
import { LAB } from '@/lib/i18n/labs';
import { fill } from '@/lib/i18n/types';
import { setLab, useLabs, useLive, useText } from '@/lib/workbench/state';
import { Switch } from '../ui/Range';
import { T } from '../ui/T';
import { Line, Poly, Rect, Round, Sheet, slider, useDrag } from './kit';
import { Phone } from './Phone';

const LO = -1, HI = 5;
const name = (x: number) => (x < 1 ? LAB.moonlight : x < 60 ? LAB.dusk : x < 900 ? LAB.room : x < 25000 ? LAB.cloudy : LAB.sunny);
export function NodeLab({ fig }: { fig: Figure }) {
  const text = useText();
  const lab = useLabs(fig);
  const lamp = useLive((l) => l.on && (l.hw.relay || Boolean(l.hw.pins[5]?.v)));
  const sky = Number(lab.sky), day = (sky - LO) / (HI - LO), x = lux(lab);
  const reads = Math.round((ldrVolts(x, Number(lab.fixed)) / 3.3) * 100), limit = Number(lab.threshold);
  const set = (v: number) => setLab(fig, { sky: Math.round(Math.max(LO, Math.min(HI, v)) * 20) / 20 });
  // The light travels a low arc: moon on the left, sun on the right.
  const a = Math.PI * (1 - day), cx = 124 - Math.cos(Math.PI - a) * -96, cy = 104 - Math.sin(a) * 74;
  const drag = useDrag((px) => set(LO + ((Math.acos(Math.max(-1, Math.min(1, (124 - px) / 96))) / Math.PI) * (HI - LO))));
  const lx = Math.round(x) >= 10 ? Math.round(x).toLocaleString('en') : x.toFixed(1);
  const auto = lab.auto !== false;
  return (
    <>
      <Sheet h={176} label={text(fill(LAB.skyView, { l: lx, p: reads, s: lamp ? LAB.lampOn : LAB.lampOff }))}>
        <rect x={2} y={4} width={244} height={134} rx="4" style={{ fill: `color-mix(in oklab, var(--sky-day) ${Math.round(day * 100)}%, var(--sky-night))` }} />
        <Rect x={2} y={4} w={244} h={134} className="wire" seed={2} />
        <path className="guide" d="M28 104A96 74 0 0 1 220 104" />
        <g style={{ transform: `translate(${cx}px, ${cy}px)` }}>
          {day > 0.45
            ? <><circle r="13" className="sun" />{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={i} className="sunray" d="M18 0H25" transform={`rotate(${i * 45})`} />)}</>
            : <path className="moon" d="M-4 -13A13 13 0 1 0 11 9A15 15 0 0 1 -4 -13Z" />}
        </g>
        <Poly p={[[2, 118], [70, 112], [150, 120], [246, 114], [246, 138], [2, 138]]} className="wire" fill="var(--ok-tint)" seed={3} />
        <rect className="grab" x={2} y={4} width={244} height={134} {...drag} {...slider({ label: text(LAB.skyHandle), value: sky, min: LO, max: HI, step: 0.1, text: `${lx} lux`, set })} />
        <text className="tag" x={4} y={158}>{lx} lux</text><text className="tick" x={246} y={158} textAnchor="end">{text(name(x))}</text>
        <g transform="translate(318 50)">
          {lamp && <><circle r="44" className="sun" opacity=".16" /><circle r="30" className="sun" opacity=".3" /></>}
          <Round x={0} y={0} r={19} className="wire" fill={lamp ? 'var(--amp)' : 'var(--sheet)'} seed={4} /><path className="wire" d="M-6 18V0M6 18V0M-6 0c0-6 4-6 4 0s4 6 4 0 4-6 4 0" />
          <Line p={[[-8, 19], [-7, 30], [7, 30], [8, 19]]} className="wire" seed={5} /><Line p={[[-6, 25], [6, 25]]} className="wire" seed={6} />
        </g>
        <text className="tag" x={318} y={104} textAnchor="middle">{text(lamp ? LAB.lampOn : LAB.lampOff)}</text>
        <Rect x={264} y={122} w={108} h={14} className="bar" fill="var(--sheet)" seed={7} />
        <rect x={265} y={123} width={(reads / 100) * 106} height={12} className="level" />
        <path className="wire bad" d={`M${264 + limit * 1.08} 116v26`} />
        <text className="tick" x={264} y={158}>{text(fill(LAB.ldrReads, { p: reads }))}</text>
      </Sheet>
      <Phone fig={fig}>
        <Switch on={auto} set={(v) => setLab(fig, { auto: v })}><T t={LAB.automatic} /></Switch>
        {!auto && <Switch on={Boolean(lab.lamp)} set={(v) => setLab(fig, { lamp: v })}><T t={LAB.lamp} /></Switch>}
      </Phone>
    </>
  );
}
