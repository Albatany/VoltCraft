'use client';
import { useState } from 'react';
import { diodeTest, spike, switches, tau } from '@/lib/curriculum/figures/active';
import type { Figure } from '@/lib/curriculum/types';
import { fix, si } from '@/lib/format';
import { LAB } from '@/lib/i18n/labs';
import { fill } from '@/lib/i18n/types';
import { NMOS, RELAY } from '@/lib/physics/ratings';
import type { P2 } from '@/lib/render/ink';
import { useLabs, useText } from '@/lib/workbench/state';
import { Axes, Data, Sheet, slider, useDrag, type Scale } from './kit';
import { Cell, Diode, Flow, Gnd, Motor, Nmos, Npn, Res, Wire } from './symbols';

const mA = (v: number) => (Math.abs(v) < 1e-7 ? 0 : v * 1000);
/** Current through the diode and its 220 Ω resistor over the whole slider range. */
const SWEEP: P2[] = Array.from({ length: 81 }, (_, i) => { const v = -10 + i * 0.25; return [v, mA(diodeTest(v).amps)]; });

function DiodeView({ volts }: { volts: number }) {
  const text = useText();
  const { amps } = diodeTest(volts);
  const i = Math.abs(amps) < 1e-7 ? 0 : amps;
  return (
    <Sheet h={190} label={text(fill(LAB.diodeView, { v: fix(volts), i: si(i, 'A') }))}>
      <Wire p={[[24, 88], [24, 34], [62, 34]]} /><Wire p={[[92, 34], [142, 34], [142, 66]]} seed={4} /><Wire p={[[142, 110], [142, 152], [24, 152], [24, 102]]} seed={5} />
      <Flow p={[[24, 86], [24, 34], [62, 34]]} amps={i} /><Flow p={[[92, 34], [142, 34], [142, 66]]} amps={i} /><Flow p={[[142, 110], [142, 152], [24, 152], [24, 106]]} amps={i} />
      <Cell x={24} y={95} r={volts < 0 ? 180 : 0} /><Diode x={77} y={34} fill={i > 0 ? 'var(--live-tint)' : 'none'} /><Res x={142} y={88} r={90} />
      <text className="tag" x={42} y={100}>{fix(volts)} V</text><text className="tick" x={130} y={92} textAnchor="end">220 Ω</text><text className="tag" x={83} y={144} textAnchor="middle">{si(i, 'A')}</text>
      <text className="tick" x={77} y={14} textAnchor="middle">{text(volts > 0 ? LAB.forward : LAB.reverse)}</text>
      <Axes x={206} y={14} w={160} h={146} xs={[-10, 10]} ys={[-5, 46]} xt={[[-10, '−10'], [-5, '−5'], [0, '0 V'], [5, '5'], [10, '10']]} yt={[[0, '0'], [20, '20'], [40, '40']]} yl="mA">
        {(s) => <><Data p={SWEEP.map(([x, y]) => [s.X(x), s.Y(y)])} className="data p1" /><circle className="now" cx={s.X(volts)} cy={s.Y(mA(i))} r="5.5" /></>}
      </Axes>
    </Sheet>
  );
}

const CURVE = Array.from({ length: 51 }, (_, i) => i / 10);
function RcView({ t }: { t: number }) {
  const text = useText();
  const [at, setAt] = useState(1);
  const v = 5 * (1 - Math.exp(-at));
  const set = (x: number) => setAt(Math.max(0, Math.min(5, x)));
  const drag = useDrag((x) => set(((x - 34) / 330) * 5));
  return (
    <Sheet h={206} label={text(fill(LAB.rcView, { t: si(at * t, 's'), v: `${fix(v, 2)} V` }))}>
      <Axes x={34} y={12} w={330} h={156} xs={[0, 5]} ys={[0, 5.4]} xt={[0, 1, 2, 3, 4, 5].map((n) => [n, n ? si(n * t, 's') : '0'])} yt={[[0, '0'], [2.5, '2.5'], [5, '5 V']]}>
        {(s) => (
          <>
            <Data p={CURVE.map((x) => [s.X(x), s.Y(5 * Math.exp(-x))])} className="data p2 dash" />
            <Data p={CURVE.map((x) => [s.X(x), s.Y(5 * (1 - Math.exp(-x)))])} className="data p1" />
            <text className="tick" x={s.X(4.9)} y={s.Y(4.55)} textAnchor="end">{text(LAB.charge)}</text><text className="tick" x={s.X(4.9)} y={s.Y(0.42)} textAnchor="end">{text(LAB.discharge)}</text>
            <path className="guide" d={`M${s.X(at)} ${s.Y(0)}V${s.Y(v)}H${s.X(0)}`} />
            <circle className="now" cx={s.X(at)} cy={s.Y(v)} r="6" />
            <text className="tag" x={at > 3.4 ? s.X(at) - 12 : s.X(at) + 12} y={s.Y(v) + 20} textAnchor={at > 3.4 ? 'end' : 'start'}>{`${fix(v, 2)} V, ${Math.round((v / 5) * 100)}%`}</text>
          </>
        )}
      </Axes>
      <rect className="grab" x={24} y={8} width={350} height={166} {...drag} {...slider({ label: text(LAB.timeCursor), value: at, min: 0, max: 5, step: 0.1, text: si(at * t, 's'), set })} />
    </Sheet>
  );
}

function SwitchView({ amps, rb }: { amps: number; rb: number }) {
  const text = useText();
  const s = switches(amps, rb);
  const W = (x: number) => si(x, 'W', 2);
  const side = (x: number, name: string, r: { amps: number; volts: number; watts: number; temp: number }, mos: boolean) => (
    <g transform={`translate(${x} 0)`}>
      <text className="tag" x={80} y={14} textAnchor="middle">{name}</text>
      <Wire p={[[88, 28], [88, 40]]} seed={x + 1} /><Wire p={[[88, 72], [88, 92]]} seed={x + 2} /><Wire p={[[88, 140], [88, 156]]} seed={x + 3} /><Wire p={[[14, mos ? 124 : 116], [56, mos ? 124 : 116]]} seed={x + 4} />
      <Flow p={[[88, 28], [88, 40]]} amps={r.amps} full={0.5} /><Flow p={[[88, 72], [88, 156]]} amps={r.amps} full={0.5} />
      <Motor x={88} y={56} on={r.volts < 1} /><Gnd x={88} y={156} />
      {mos ? <Nmos x={80} y={116} /> : <Npn x={80} y={116} />}
      <text className="tick" x={96} y={33}>5 V</text><text className="tick" x={14} y={108}>D{mos ? 10 : 9}</text>
      {!mos && <text className="tick" x={14} y={133}>{si(s.ib, 'A')}</text>}
      <text className={r.volts > 1 ? 'tag bad' : 'tag'} x={108} y={112}>{si(r.volts, 'V', 2)}</text>
      <text className="tick" x={108} y={127}>{text(LAB.leftover)}</text>
      <text className={r.temp > 150 ? 'tag bad' : 'tag'} x={96} y={88}>{si(r.amps, 'A', 2)}</text>
      <text className={r.temp > 150 ? 'tag bad' : 'tick'} x={80} y={188} textAnchor="middle">{text(fill(LAB.asHeat, { w: W(r.watts) }))}</text>
    </g>
  );
  return <Sheet h={196} label={text(fill(LAB.switchView, { a: si(s.bjt.volts, 'V'), b: si(s.mos.volts, 'V') }))}>{side(0, '2N2222', s.bjt, false)}{side(196, 'IRLZ44N', s.mos, true)}</Sheet>;
}

/** The diode inside every MOSFET keeps its drain from swinging far below ground. */
const BODY_DIODE = -0.7;
/** Drain voltage from 0.5 ms before to 4 ms after switch-off. */
function decay(mH: number, fly: boolean): P2[] {
  const peak = fly ? 5.8 : NMOS.volts;
  // Milliseconds until the coil current has fallen to zero against the clamp voltage.
  const end = (mH / RELAY.coil) * Math.log(1 + 5 / (peak - 5));
  const ring = Array.from({ length: 40 }, (_, i): P2 => [end + (i + 1) * 0.03, Math.max(BODY_DIODE, 5 + (peak - 5) * Math.exp(-(i + 1) / 5) * Math.cos((i + 1) / 1.6))]);
  return [[-0.5, 0.02], [0, 0.02], [0, peak], [Math.min(4, end), peak], ...ring.filter(([t]) => t < 4), ...(end < 3 ? [[4, 5] as P2] : [])];
}
function FlybackView({ mH, fly }: { mH: number; fly: boolean }) {
  const text = useText();
  const s = spike(mH);
  const top = fly ? s.held : s.open;
  const plot = (S: Scale, on: boolean, className: string) => <Data p={decay(mH, on).map(([t, v]) => [S.X(t), S.Y(v)])} className={className} />;
  return (
    <Sheet h={206} label={text(fill(LAB.spikeView, { v: `${fix(top)} V` }))}>
      <Axes x={34} y={14} w={330} h={154} xs={[-0.5, 4]} ys={[-3, 62]} xt={[[0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4 ms']]} yt={[[0, '0'], [5, '5 V'], [20, '20'], [40, '40'], [55, '55']]}>
        {(S) => (
          <>
            {plot(S, !fly, 'data faint')}
            {plot(S, fly, `data ${fly ? 'p1' : 'p5'}`)}
            <path className="guide" d={`M${S.X(0)} ${S.Y(0)}V${S.Y(62)}`} />
            <text className="tick" x={S.X(0.62)} y={S.Y(27)}>{text(LAB.relayOff)}</text><path className="guide" d={`M${S.X(0.58)} ${S.Y(28.5)}L${S.X(0.05)} ${S.Y(28.5)}`} />
            <text className={fly ? 'tag' : 'tag bad'} x={S.X(4)} y={fly ? S.Y(11) : S.Y(56.5)} textAnchor="end">{text(fill(fly ? LAB.withDiode : LAB.noDiode, { v: `${fix(top)} V` }))}</text>
            <text className="tick" x={S.X(4)} y={fly ? S.Y(56.5) : S.Y(11)} textAnchor="end">{text(fill(fly ? LAB.noDiode : LAB.withDiode, { v: `${fix(fly ? s.open : s.held)} V` }))}</text>
          </>
        )}
      </Axes>
    </Sheet>
  );
}

export function ActiveLab({ fig }: { fig: Figure }) {
  const lab = useLabs(fig);
  if (lab.view === 'rc') return <RcView t={tau(lab)} />;
  if (lab.view === 'switch') return <SwitchView amps={Number(lab.amps)} rb={Number(lab.rb)} />;
  if (lab.view === 'flyback') return <FlybackView mH={Number(lab.mh)} fly={Boolean(lab.fly)} />;
  return <DiodeView volts={Number(lab.vd)} />;
}
