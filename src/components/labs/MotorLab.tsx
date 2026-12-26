'use client';
import { useEffect, useState } from 'react';
import { stepper } from '@/lib/curriculum/figures/a4988';
import { duel } from '@/lib/curriculum/figures/l298n';
import { channels, type Mode } from '@/lib/curriculum/figures/tb6612';
import type { Figure } from '@/lib/curriculum/types';
import { si } from '@/lib/format';
import { LAB } from '@/lib/i18n/labs';
import { fill } from '@/lib/i18n/types';
import { coils, motorDrive } from '@/lib/physics/models';
import { A4988 } from '@/lib/physics/ratings';
import type { P2 } from '@/lib/render/ink';
import { useLabs, useText } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { Axes, Data, Line, Poly, Round, Sheet, Turning, usePick, useWave, type Scale } from './kit';
import { useEnergyLabel } from './PowerLab';
import { Energy, Temps, type Row } from './symbols';

const PERIOD = 1000 / 490;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const Pulse = ({ s, duty, cls }: { s: Scale; duty: number; cls: string }) => <Data p={useWave(duty, 3, s, PERIOD, 1)} className={`data ${cls}`} />;

const SPOKES = [0, 1, 2, 3, 4].map((i) => (i * Math.PI * 2) / 5);
function Wheel({ x, y, rps, mode }: { x: number; y: number; rps: number; mode: Mode }) {
  return (
    <Turning x={x} y={y} rps={rps} tau={mode === 'coast' || mode === 'standby' ? 0.7 : mode === 'brake' ? 0.05 : 0.2}>
      <Round x={x} y={y} r={41} className="wire tyre" seed={2} />
      <Round x={x} y={y} r={31} className="wire" seed={3} fill="var(--sheet)" />
      {SPOKES.map((a, i) => <Line key={i} p={[[x + Math.cos(a) * 8, y + Math.sin(a) * 8], [x + Math.cos(a) * 30, y + Math.sin(a) * 30]]} className={i ? 'wire thick' : 'wire thick bad'} seed={i + 4} />)}
      <Round x={x} y={y} r={8} className="wire" seed={9} fill="var(--sheet)" />
    </Turning>
  );
}

const ROWS: readonly (readonly [string | null, string | null, string | null, 'H' | 'L', Mode])[] = [
  ['H', 'L', 'H', 'H', 'cw'], ['L', 'H', 'H', 'H', 'ccw'], ['H', 'H', null, 'H', 'brake'], ['H', 'L', 'L', 'H', 'brake'], ['L', 'H', 'L', 'H', 'brake'], ['L', 'L', null, 'H', 'coast'], [null, null, null, 'L', 'standby'],
];
export function Tb6612Lab({ fig }: { fig: Figure }) {
  const text = useText();
  const lab = useLabs(fig);
  const ch = usePick((l) => channels({ lab, hw: l.hw }));
  const vm = Number(lab.vm), load = Number(lab.load) / 100;
  const says = (c: { mode: Mode; duty: number }) => (c.duty ? `${text(LAB.modes[c.mode])} ${pct(c.duty)}` : text(LAB.modes[c.mode]));
  const half = (x: number, name: string, c: { mode: Mode; duty: number }, cls: string) => {
    const rpm = motorDrive('TB6612', vm, c.duty, load).rpm * (c.mode === 'ccw' ? -1 : c.mode === 'cw' ? 1 : 0);
    return (
      <g>
        <Wheel x={x + 44} y={50} rps={(rpm / 60) * 0.5} mode={c.mode} />
        <text className="tag" x={x + 100} y={36}>{name}</text>
        <text className={rpm ? 'tag' : 'tick'} x={x + 100} y={55}>{says(c)}</text>
        <text className="tick" x={x + 100} y={73}>{Math.round(Math.abs(rpm))} rpm</text>
        <Axes x={x + 6} y={112} w={164} h={44} xs={[0, 3 * PERIOD]} ys={[0, 1.15]} xt={[[0, '0'], [2, '2'], [4, '4'], [6, '6 ms']]}>
          {(s) => <Pulse s={s} duty={c.duty} cls={cls} />}
        </Axes>
        <text className="tick" x={x + 6} y={104}>{name === 'A' ? 'PWMA' : 'PWMB'}</text>
      </g>
    );
  };
  const hit = (c: { mode: Mode; duty: number }, m: Mode, i: number) => c.mode === m && (m !== 'brake' || i === 2);
  return (
    <>
      <Sheet h={178} label={text(fill(LAB.wheels, { a: says(ch.a), b: says(ch.b) }))}>{half(0, 'A', ch.a, 'p1')}{half(198, 'B', ch.b, 'p2')}</Sheet>
      <table className="truth">
        <caption className="vh"><T t={LAB.truth} /></caption>
        <thead><tr><th scope="col">IN1</th><th scope="col">IN2</th><th scope="col">PWM</th><th scope="col">STBY</th><th scope="col"><T t={LAB.result} /></th><th scope="col"><T t={LAB.now} /></th></tr></thead>
        <tbody>
          {ROWS.map(([a, b, p, s, m], i) => {
            const now = [hit(ch.a, m, i) && 'A', hit(ch.b, m, i) && 'B'].filter(Boolean).join(', ');
            return <tr key={i} data-on={now ? '' : undefined}>{[a, b, p, s].map((v, k) => <td key={k}>{v ?? <T t={LAB.anyLevel} />}</td>)}<td><T t={LAB.modes[m]} /></td><td>{now}</td></tr>;
          })}
        </tbody>
      </table>
    </>
  );
}

export function L298Lab({ fig }: { fig: Figure }) {
  const text = useText();
  const lab = useLabs(fig);
  const d = usePick((l) => { const x = duel({ lab, hw: l.hw }); return { duty: x.duty, old: x.old, mos: x.mos, tOld: x.tOld, tMos: x.tMos }; });
  const row = (name: string, m: typeof d.old, temp: number): Row => {
    const out = m.vMotor * m.amps * d.duty * 2, heat = m.heat * 2;
    return { name, out, heat, temp, outText: text(fill(LAB.toMotor, { w: si(out, 'W', 2) })), heatText: text(fill(LAB.heatOut, { w: si(heat, 'W', 2) })) };
  };
  const rows = [row('L298N', d.old, d.tOld), row('TB6612FNG', d.mos, d.tMos)];
  return (
    <Sheet h={214} label={useEnergyLabel(rows)}>
      <Energy rows={rows} />
      <Temps y={184} limit={150} list={[{ name: 'L298N', t: d.tOld }, { name: 'TB6612FNG', t: d.tMos }]} />
    </Sheet>
  );
}

function Pole({ x, y, r, v }: { x: number; y: number; r: number; v: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <Poly p={[[-15, -16], [15, -16], [15, 8], [20, 14], [-20, 14], [-15, 8]]} className="wire" seed={6} fill="var(--sheet)" />
      <Poly p={[[-15, -16], [15, -16], [15, 8], [20, 14], [-20, 14], [-15, 8]]} className="bar" seed={6} fill={v >= 0 ? 'var(--p5)' : 'var(--p1)'} fillOpacity={Math.abs(v) * 0.75} />
      {[-10, -4, 2].map((q) => <path key={q} className="wire" d={`M-17 ${q}H17`} />)}
    </g>
  );
}
export function StepperLab({ fig }: { fig: Figure }) {
  const text = useText();
  const lab = useLabs(fig);
  const s = usePick((l) => { const x = stepper({ lab, hw: l.hw }); return { micro: x.micro, peak: x.peak, pos: x.pos, busy: x.busy }; });
  const [mine, setMine] = useState(0);
  const [auto, setAuto] = useState(false);
  const { micro } = s;
  const go = auto && !s.busy;
  useEffect(() => {
    if (!go) return;
    const t = setInterval(() => setMine((n) => n + 1), 640 / micro);
    return () => clearInterval(t);
  }, [go, micro]);
  const pos = s.busy ? s.pos : mine;
  const cycle = 4 * micro;
  const at = ((pos % cycle) + cycle) % cycle;
  const [ia, ib] = coils(pos, micro);
  // Rotation keeps counting up so the needle never spins back at the end of a cycle.
  const turn = (pos / micro) * 90 + (micro === 1 ? 45 : 0);
  const stair = (k: 0 | 1, S: Scale): P2[] => Array.from({ length: cycle }, (_, n) => { const y = S.Y(coils(n, micro)[k]); return [[S.X(n / micro), y], [S.X((n + 1) / micro), y]] as P2[]; }).flat();
  const amps = s.peak;
  const over = amps > A4988.cooled;
  const plot = (y: number, k: 0 | 1, name: string, v: number) => (
    <Axes x={206} y={y} w={162} h={62} xs={[0, 4]} ys={[-1.25, 1.25]} yt={[[1, 'I'], [0, '0'], [-1, '−I']]} xt={k ? [[0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4']] : []}>
      {(S) => <><Data p={stair(k, S)} className={`data ${k ? 'p1' : 'p5'}`} /><circle className="now" cx={S.X((at + 0.5) / micro)} cy={S.Y(v)} r="5" /><text className="tick" x={208} y={y - 3}>{name} {si(v * amps, 'A', 2)}</text></>}
    </Axes>
  );
  return (
    <>
      <Sheet h={198} label={text(fill(LAB.stepperView, { n: at + 1, m: cycle }))}>
        <Round x={92} y={98} r={88} className="wire" seed={1} />
        <Pole x={92} y={32} r={0} v={ia} /><Pole x={92} y={164} r={180} v={-ia} /><Pole x={158} y={98} r={90} v={ib} /><Pole x={26} y={98} r={-90} v={-ib} />
        <g className="arm" style={{ transform: `rotate(${turn}deg)`, transformOrigin: '92px 98px' }}>
          <Poly p={[[92, 60], [104, 98], [80, 98]]} className="bar" fill="var(--p1)" seed={3} /><Poly p={[[80, 98], [104, 98], [92, 136]]} className="bar" fill="var(--p5)" seed={4} />
        </g>
        <Round x={92} y={98} r={5} className="wire" seed={5} fill="var(--sheet)" />
        <text className="tag" x={62} y={38} textAnchor="middle">A</text><text className="tag" x={157} y={136} textAnchor="middle">B</text>
        {plot(20, 0, text(LAB.coilA), ia)}{plot(108, 1, text(LAB.coilB), ib)}
        <text className={over ? 'tick bad' : 'tick'} x={368} y={94} textAnchor="end">I = {si(amps, 'A', 2)}</text>
      </Sheet>
      <div className="row">
        <button type="button" className="btn" disabled={s.busy} onClick={() => { setAuto(false); setMine((n) => n - 1); }}><T t={LAB.back} /></button>
        <button type="button" className="btn" disabled={s.busy} onClick={() => { setAuto(false); setMine((n) => n + 1); }}><T t={LAB.forth} /></button>
        <button type="button" className="btn" disabled={s.busy} aria-pressed={go} onClick={() => setAuto(!auto)}><Icon n={go ? 'stop' : 'play'} size={16} /><T t={LAB.slowRun} /></button>
      </div>
    </>
  );
}
