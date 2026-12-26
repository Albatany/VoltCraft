'use client';
import { cell, shift, split, supply } from '@/lib/curriculum/figures/power';
import type { Figure, Lab } from '@/lib/curriculum/types';
import { fix, si } from '@/lib/format';
import { LAB } from '@/lib/i18n/labs';
import { fill } from '@/lib/i18n/types';
import { CELL, LINEAR, RELAY } from '@/lib/physics/ratings';
import type { P2 } from '@/lib/render/ink';
import { useLabs, useLive, useText } from '@/lib/workbench/state';
import { Axes, Data, Line, Rect, Sheet } from './kit';
import { Coil, Dot, Energy, Flow, Gnd, Led, Npn, Pad, Res, Temps, Wire, type Row } from './symbols';

const W = (v: number) => si(v, 'W', 2);
/** Spoken version of the energy bars. */
export function useEnergyLabel(rows: readonly Row[]) {
  const text = useText();
  return text(fill(LAB.energyView, { rows: rows.map((r) => text(fill(LAB.energyRow, { name: r.name, out: r.outText, heat: r.heatText, t: Math.round(r.temp) }))).join(' ') }));
}
function Regulators({ lab }: { lab: Lab }) {
  const text = useText();
  const { amps, lin, buck } = supply(lab);
  const rows: Row[] = [
    { name: `7805${lin.shutdown ? `, ${text(LAB.shutOff)}` : ''}`, out: lin.shutdown ? 0 : lin.vout * amps, heat: lin.heat, temp: Math.min(lin.temp, LINEAR[7805].shutdown), outText: text(fill(LAB.toLoad, { w: W(lin.shutdown ? 0 : lin.vout * amps) })), heatText: text(fill(LAB.heatOut, { w: W(lin.heat) })) },
    { name: 'LM2596', out: buck.vout * amps, heat: buck.heat, temp: buck.temp, outText: text(fill(LAB.toLoad, { w: W(buck.vout * amps) })), heatText: text(fill(LAB.heatOut, { w: W(buck.heat) })) },
  ];
  return (
    <Sheet h={214} label={useEnergyLabel(rows)}>
      <Energy rows={rows} />
      <Temps y={184} limit={LINEAR[7805].shutdown} list={[{ name: '7805', t: rows[0].temp }, { name: 'LM2596', t: buck.temp }]} />
    </Sheet>
  );
}

function Divider({ lab }: { lab: Lab }) {
  const text = useText();
  const d = split(lab);
  const vs = Number(lab.vs), rl = Number(lab.rl);
  const v = d.loaded;
  const draw = rl ? v / (rl * 1000) : 0;
  const Y = (x: number) => 176 - (Math.min(15, x) / 15) * 150;
  const bad = v > 3.6;
  return (
    <Sheet h={206} label={text(fill(LAB.dividerView, { v: `${fix(v, 2)} V` }))}>
      <Pad x={70} y={20} /><text className="tag" x={82} y={25}>{fix(vs)} V</text>
      <Wire p={[[70, 24], [70, 38]]} seed={1} /><Res x={70} y={60} r={90} /><Wire p={[[70, 82], [70, 122]]} seed={2} /><Res x={70} y={144} r={90} /><Wire p={[[70, 166], [70, 180]]} seed={3} /><Gnd x={70} y={180} />
      <Wire p={[[70, 102], [196, 102]]} seed={4} /><Dot x={70} y={102} /><Pad x={200} y={102} />
      <Flow p={[[70, 24], [70, 38]]} amps={d.amps} full={0.001} /><Flow p={[[70, 82], [70, 122]]} amps={d.amps} full={0.001} /><Flow p={[[70, 166], [70, 180]]} amps={d.amps} full={0.001} />
      <text className="tick" x={54} y={64} textAnchor="end">{String(lab.ra)} kΩ</text><text className="tick" x={54} y={148} textAnchor="end">{String(lab.rb)} kΩ</text>
      {rl > 0 && <><Dot x={136} y={102} /><Wire p={[[136, 102], [136, 122]]} seed={5} /><Res x={136} y={144} r={90} /><Wire p={[[136, 166], [136, 180]]} seed={6} /><Gnd x={136} y={180} /><Flow p={[[72, 102], [136, 102], [136, 122]]} amps={draw} full={0.001} /><text className="tick" x={152} y={148}>{rl} kΩ</text></>}
      <text className={bad ? 'tag bad' : 'tag'} x={200} y={90} textAnchor="middle">{fix(v, 2)} V</text>
      <g>
        <Rect x={272} y={26} w={34} h={150} seed={8} className="bar" fill="var(--sheet)" />
        <rect x={274} y={Y(v)} width={30} height={176 - Y(v) - 1} className={bad ? 'level bad' : 'level'} />
        <path className="rule" d={`M306 ${Y(5)}h8M306 ${Y(10)}h8M306 ${Y(15)}h8M306 ${Y(0)}h8`} />
        {[0, 5, 10, 15].map((n) => <text key={n} className="tick" x={318} y={Y(n) + (n === 5 ? 0 : 4)}>{n}{n === 15 ? ' V' : ''}</text>)}
        <path className="wire bad" d={`M264 ${Y(3.3)}h50`} /><text className="tick bad" x={318} y={Y(3.3) + 6}>3.3 V</text>
        <text className="tick" x={289} y={196} textAnchor="middle">{text(LAB.output)}</text><text className="tick bad" x={258} y={Y(3.3) + 4} textAnchor="end">{text(LAB.espLimit)}</text>
      </g>
    </Sheet>
  );
}

function Shifter({ lab }: { lab: Lab }) {
  const text = useText();
  const s = shift(lab);
  const T = 1e6 / s.hz;
  const tau = s.rise / 1.204;
  const slow = s.rise > s.limit;
  // One low, one high half period, twice. Edges down are fast, edges up follow the RC curve.
  const wave = (vcc: number): P2[] => {
    const p: P2[] = [];
    for (const start of [0, T]) {
      p.push([start, vcc * (start ? 1 - Math.exp(-(T / 2) / (tau * 1e6)) : 1)], [start, 0], [start + T / 2, 0]);
      for (let i = 1; i <= 24; i++) { const t = (i / 24) * (T / 2); p.push([start + T / 2 + t, vcc * (1 - Math.exp(-t / (tau * 1e6)))]); }
    }
    return p;
  };
  const row = (y: number, vcc: number, cls: string) => (
    <Axes key={vcc} x={48} y={y} w={306} h={62} xs={[0, 2 * T]} ys={[0, vcc * 1.12]} yt={[[0, '0'], [vcc, `${vcc} V`]]} xt={y > 60 ? [[0, '0'], [T, `${T} μs`], [2 * T, `${2 * T} μs`]] : []}>
      {(S) => (
        <>
          <path className="guide" d={`M${S.X(0)} ${S.Y(vcc * 0.7)}H${S.X(2 * T)}`} /><Data p={wave(vcc).map(([t, v]) => [S.X(t), S.Y(v)])} className={`data ${cls}`} />
          <text className="tick" x={S.X(2 * T)} y={S.Y(vcc * 0.7) + 14} textAnchor="end">70%</text>
        </>
      )}
    </Axes>
  );
  return (
    <Sheet h={186} label={text(fill(LAB.shiftView, { t: si(s.rise, 's'), m: si(s.limit, 's') }))}>
      {row(10, 3.3, slow ? 'p5' : 'p1')}{row(96, 5, slow ? 'p5' : 'p2')}
    </Sheet>
  );
}

function RelayView({ lab }: { lab: Lab }) {
  const text = useText();
  const hw = useLive((l) => l.hw.relay);
  const on = Boolean(lab.in) || hw;
  const jd = Boolean(lab.jd);
  const coil = on ? 5 / RELAY.coil : 0;
  return (
    <Sheet h={222} label={text(fill(LAB.relayView, { c: on ? 'NO' : 'NC' }))}>
      <path className="guide" d="M126 26V206" /><text className="tick" x={126} y={16} textAnchor="middle">{text(LAB.isolation)}</text>
      <Pad x={18} y={52} /><text className="tick" x={10} y={70}>VCC</text><Pad x={18} y={150} /><text className="tick" x={10} y={168}>IN</text><Pad x={18} y={192} /><text className="tick" x={10} y={210}>GND</text>
      <Wire p={[[22, 52], [82, 52], [82, 88]]} seed={2} /><Wire p={[[82, 116], [82, 150], [22, 150]]} seed={3} />
      <Flow p={[[22, 52], [82, 52], [82, 88]]} amps={on ? 0.002 : 0} full={0.004} /><Flow p={[[82, 116], [82, 150], [22, 150]]} amps={on ? 0.002 : 0} full={0.004} />
      <Led x={82} y={102} r={90} hex="#ff4a36" level={on ? 0.8 : 0} />
      <Rect x={58} y={76} w={140} h={54} seed={9} className="wire faint" /><text className="tick" x={198} y={70} textAnchor="end">PC817</text>
      <Pad x={150} y={40} /><text className="tick" x={156} y={32}>JD-VCC</text>
      <Wire p={[[154, 40], [236, 40], [236, 56]]} seed={4} /><Coil x={236} y={80} r={90} /><Wire p={[[236, 104], [236, 124]]} seed={5} /><Npn x={228} y={148} /><Wire p={[[236, 172], [236, 190]]} seed={6} /><Gnd x={236} y={190} />
      <Wire p={[[176, 118], [176, 148], [206, 148]]} seed={7} /><path className="wire" d="M164 96v22M164 101l12-9M164 113l12 9M176 92V84" /><path className="wire" d="M176 122V118" />
      <Flow p={[[154, 40], [236, 40], [236, 56]]} amps={coil} full={0.08} /><Flow p={[[236, 104], [236, 124]]} amps={coil} full={0.08} /><Flow p={[[236, 172], [236, 190]]} amps={coil} full={0.08} />
      {jd && <path className="wire warn" d="M18 48V28H150V36" />}
      <Pad x={310} y={170} /><text className="tag" x={310} y={190} textAnchor="middle">COM</text><Pad x={286} y={92} /><text className={on ? 'tick' : 'tag'} x={286} y={80} textAnchor="middle">NC</text><Pad x={344} y={92} /><text className={on ? 'tag' : 'tick'} x={344} y={80} textAnchor="middle">NO</text>
      <g className="arm" style={{ transform: `rotate(${on ? 24 : -17}deg)`, transformOrigin: '310px 166px' }}><path className="wire thick" d="M310 166V88" /></g>
      <path className="guide" d={`M250 104H${on ? 334 : 289}`} />
      <text className={jd ? 'tag warn' : 'tag good-text'} x={360} y={214} textAnchor="end">{`GND: ${text(jd ? LAB.joined : LAB.separate)}`}</text>
    </Sheet>
  );
}

const SOC = Array.from({ length: 41 }, (_, i) => i * 2.5);
function Battery({ lab }: { lab: Lab }) {
  const text = useText();
  const soc = Number(lab.soc), drain = Number(lab.drain);
  const c = cell(soc, drain);
  const low = c.volts < CELL.cutoff;
  return (
    <Sheet h={206} label={text(fill(LAB.batteryView, { s: soc, v: `${fix(c.volts, 2)} V` }))}>
      <Axes x={38} y={12} w={326} h={158} xs={[0, 100]} ys={[2.4, 4.3]} xt={[[0, '0%'], [25, '25'], [50, '50'], [75, '75'], [100, '100%']]} yt={[[2.5, '2.5'], [3, '3.0'], [3.7, '3.7'], [4.2, '4.2 V']]}>
        {(S) => (
          <>
            <rect className="danger" x={S.X(0)} y={S.Y(3)} width={S.X(100) - S.X(0)} height={S.Y(2.4) - S.Y(3)} />
            <text className="tick bad" x={S.X(99)} y={S.Y(2.62)} textAnchor="end">{text(LAB.stopHere)}</text>
            <Data p={SOC.map((x) => [S.X(x), S.Y(cell(x, 0).rest)])} className="data p1 dash" /><Data p={SOC.map((x) => [S.X(x), S.Y(cell(x, drain).volts)])} className={`data ${low ? 'p5' : 'p2'}`} />
            <text className="tick" x={S.X(2)} y={S.Y(4.12)}>{text(LAB.resting)}</text><Line p={[[S.X(28), S.Y(4.15)], [S.X(36), S.Y(4.15)]]} className="data p1 dash" />
            <text className="tick" x={S.X(2)} y={S.Y(3.96)}>{text(LAB.loaded)}</text><Line p={[[S.X(28), S.Y(3.99)], [S.X(36), S.Y(3.99)]]} className={`data ${low ? 'p5' : 'p2'}`} />
            <path className="guide" d={`M${S.X(soc)} ${S.Y(c.rest)}V${S.Y(c.volts)}`} /><circle className="now" cx={S.X(soc)} cy={S.Y(c.volts)} r="6" />
            <text className={low ? 'tag bad' : 'tag'} x={soc > 70 ? S.X(soc) - 10 : S.X(soc) + 10} y={S.Y(c.volts) + 22} textAnchor={soc > 70 ? 'end' : 'start'}>{fix(c.volts, 2)} V</text>
          </>
        )}
      </Axes>
    </Sheet>
  );
}

export function PowerLab({ fig }: { fig: Figure }) {
  const lab = useLabs(fig);
  if (lab.view === 'divider') return <Divider lab={lab} />;
  if (lab.view === 'shifter') return <Shifter lab={lab} />;
  if (lab.view === 'relay') return <RelayView lab={lab} />;
  if (lab.view === 'battery') return <Battery lab={lab} />;
  return <Regulators lab={lab} />;
}
