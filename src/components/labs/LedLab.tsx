'use client';
import { useState, type CSSProperties } from 'react';
import type { Figure } from '@/lib/curriculum/types';
import { fix, si } from '@/lib/format';
import { LAB } from '@/lib/i18n/labs';
import { fill, type L10n } from '@/lib/i18n/types';
import { ledCircuit } from '@/lib/physics/models';
import { LED, LED_MAX, type LedColor } from '@/lib/physics/ratings';
import { BANDS, BAND_HEX, decode, encode, parseValue, times, TOLERANCE, type Band } from '@/lib/physics/resistor';
import type { P2 } from '@/lib/render/ink';
import { setLab, useLab, useText } from '@/lib/workbench/state';
import { T } from '../ui/T';
import { Curve, Rect, Sheet } from './kit';
import { Cell, Flow, Led, Wire } from './symbols';

const PLACE = { 4: [118, 150, 182, 243], 5: [118, 144, 170, 196, 243] } as const;
/** The bulging outline of an axial resistor. */
const BODY: P2[] = [[98, 52], [103, 33], [120, 30], [136, 37], [180, 38], [224, 37], [240, 30], [257, 33], [262, 52], [257, 71], [240, 74], [224, 67], [180, 66], [136, 67], [120, 74], [103, 71]];

type Role = 'digit' | 'mult' | 'tol';
const role = (i: number, n: number): Role => (i === n - 1 ? 'tol' : i === n - 2 ? 'mult' : 'digit');
const says = (b: Band, r: Role) => (r === 'tol' ? `±${TOLERANCE[b]}%` : r === 'mult' ? times(b) : String(BANDS.indexOf(b)));
const allowed = (r: Role) => BANDS.filter((b) => (r === 'tol' ? TOLERANCE[b] !== undefined : r === 'mult' || BANDS.indexOf(b) < 10));

export function LedLab({ fig }: { fig: Figure }) {
  const text = useText();
  const volts = Number(useLab(fig, 'volts')), ohms = Number(useLab(fig, 'ohms')), tol = Number(useLab(fig, 'tol'));
  const count = (Number(useLab(fig, 'count')) === 5 ? 5 : 4) as 4 | 5;
  const hue = String(useLab(fig, 'color')) as LedColor;
  const [sel, setSel] = useState(0);
  // Bands the visitor chose by hand, kept while they still spell the same value.
  const [hand, setHand] = useState<Band[]>([]);
  const [typed, setTyped] = useState<string | null>(null);
  const said = decode(hand);
  const code = encode(ohms, count, tol) ?? encode(220, count, count === 4 ? 5 : 1)!;
  const bands = said && hand.length === count && said.ohms === ohms && said.tolerance === tol ? hand : code.bands;
  const run = ledCircuit(volts, ohms, hue);
  const over = run.amps > LED_MAX;
  const at = Math.min(sel, count - 1);
  const names: L10n[] = bands.map((_, i) => { const r = role(i, count); return r === 'tol' ? LAB.tolerance : r === 'mult' ? LAB.multiplier : fill(LAB.digit, { n: i + 1 }); });
  const paint = (b: Band) => {
    const next = bands.map((x, i) => (i === at ? b : x));
    const v = decode(next)!;
    setHand(next); setTyped(null);
    setLab(fig, { ohms: v.ohms, tol: v.tolerance });
  };
  const write = (s: string) => {
    setTyped(s);
    const v = parseValue(s, 'Ω');
    const e = v === null ? null : encode(v, count, tol);
    if (v !== null && e) setLab(fig, { ohms: v });
  };
  const bad = typed !== null && (parseValue(typed, 'Ω') === null || !encode(parseValue(typed, 'Ω')!, count, tol));
  const spread = [ohms * (1 - tol / 100), ohms * (1 + tol / 100)];
  return (
    <>
      <Sheet h={196} label={text(fill(LAB.loop, { v: fix(volts), r: si(ohms, 'Ω'), i: si(run.amps, 'A') }))}>
        <Wire p={[[34, 103], [34, 52], [100, 52]]} seed={1} /><Wire p={[[260, 52], [342, 52], [342, 98]]} seed={2} /><Wire p={[[342, 130], [342, 176], [34, 176], [34, 113]]} seed={3} />
        <Flow p={[[34, 100], [34, 52], [98, 52]]} amps={run.amps} /><Flow p={[[262, 52], [342, 52], [342, 98]]} amps={run.amps} /><Flow p={[[342, 130], [342, 176], [34, 176], [34, 116]]} amps={run.amps} />
        <Cell x={34} y={108} />
        <text className="tag" x={54} y={113}>{fix(volts)} V</text>
        <Curve p={BODY} closed seed={40} className="body" />
        {bands.map((b, i) => {
          const x = PLACE[count][i];
          const end = i === 0 || i === count - 1;
          return (
            <g key={i} className="band" onClick={() => setSel(i)}>
              <rect x={x - 13} y={22} width={26} height={60} fill="transparent" />
              <Rect x={x - 5.5} y={end ? 31.5 : 38} w={11} h={end ? 41 : 28} seed={50 + i} fill={BAND_HEX[b]} className="stripe" />
              {i === at && <path className="solid act" d={`M${x} 82l-6 9h12Z`} />}
            </g>
          );
        })}
        <text className="tag" x={180} y={20} textAnchor="middle">{fix(run.vRes, 2)} V</text>
        <Led x={342} y={114} r={90} hex={LED[hue].hex} level={Math.min(1, run.amps / 0.02)} />
        <text className="tag" x={318} y={118} textAnchor="end">{fix(run.vLed, 2)} V</text>
        <text className={over ? 'tag bad' : 'tag'} x={188} y={167} textAnchor="middle">{si(run.amps, 'A')}</text>
      </Sheet>
      <div className="coder">
        <div className="field" role="group" aria-label={text(LAB.bandCount)}>
          <span><T t={LAB.bandCount} /></span>
          <div className="seg">{([4, 5] as const).map((n) => <button key={n} type="button" aria-pressed={n === count} onClick={() => { setHand([]); setLab(fig, { count: n, tol: n === 4 ? 5 : 1 }); }}><T t={n === 4 ? LAB.four : LAB.five} /></button>)}</div>
        </div>
        <label className="field"><span><T t={LAB.value} /><output>{si(ohms, 'Ω', 4)} ±{tol}%</output></span>
          <input className="input" inputMode="text" autoComplete="off" spellCheck={false} value={typed ?? si(ohms, '', 4).replace(' ', '')} aria-invalid={bad || undefined} aria-describedby="ohm-hint" onChange={(e) => write(e.target.value)} onBlur={() => setTyped(null)} />
          <small id="ohm-hint" className={bad ? 'bad' : 'quiet'}><T t={bad ? LAB.valueBad : code.exact || bands === hand ? LAB.valueHint : fill(LAB.rounded, { n: si(code.ohms, 'Ω') })} /></small>
        </label>
        <div className="chips" role="group" aria-label={text(LAB.value)}>
          {bands.map((b, i) => (
            <button key={i} type="button" aria-pressed={i === at} aria-label={`${text(names[i])}: ${text(LAB.hues[b])}, ${says(b, role(i, count))}`} onClick={() => setSel(i)}>
              <i style={{ '--c': BAND_HEX[b] } as CSSProperties} /><b>{says(b, role(i, count))}</b><small><T t={names[i]} /></small>
            </button>
          ))}
        </div>
        <div className="hues" role="group" aria-label={text(fill(LAB.pickColour, { band: names[at] }))}>
          {allowed(role(at, count)).map((b) => <button key={b} type="button" aria-pressed={bands[at] === b} aria-label={`${text(LAB.hues[b])}, ${says(b, role(at, count))}`} title={text(LAB.hues[b])} data-dark={['black', 'brown', 'red', 'green', 'blue', 'violet', 'grey'].includes(b) || undefined} style={{ '--c': BAND_HEX[b] } as CSSProperties} onClick={() => paint(b)}>{says(b, role(at, count))}</button>)}
        </div>
        <p className="quiet"><T t={fill(LAB.between, { a: si(spread[0], 'Ω', 4), b: si(spread[1], 'Ω', 4) })} /></p>
      </div>
    </>
  );
}
