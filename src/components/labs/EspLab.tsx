'use client';
import { useId, useState, type PointerEvent } from 'react';
import { adcOf, gpio, I2C, LEFT, PSRAM, RIGHT, SPI, STRAP, touchOf, UART, USB_PINS, usesOf, type Use } from '@/lib/curriculum/pins';
import type { Figure } from '@/lib/curriculum/types';
import { LAB } from '@/lib/i18n/labs';
import { fill, type L10n } from '@/lib/i18n/types';
import { setLab, useLab, useText } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { Range, Switch } from '../ui/Range';
import { T } from '../ui/T';
import { Rect, Sheet } from './kit';
import { Phone } from './Phone';

type Side = 'L' | 'R';
interface Pin { side: Side; i: number; label: string }
const PINS: readonly Pin[] = [...LEFT.map((label, i): Pin => ({ side: 'L', i, label })), ...RIGHT.map((label, i): Pin => ({ side: 'R', i, label }))];
const FILTERS: readonly (readonly [Use, L10n | string])[] = [['adc', 'ADC'], ['pwm', LAB.pwmFn], ['i2c', 'I2C'], ['spi', 'SPI'], ['touch', LAB.touchFn], ['strap', LAB.strapFn]];
const TOP = 46, STEP = 15.4;
const Y = (i: number) => TOP + i * STEP;
const title = (p: Pin) => (gpio(p.label) === null ? (p.label === 'G' ? 'GND' : p.label) : `GPIO${gpio(p.label)}`);

/** Everything worth knowing about one pin before wiring to it, warnings first. */
function facts(p: Pin): { t: L10n; warn?: boolean }[] {
  const n = gpio(p.label);
  if (n === null) return [{ t: p.label === 'RST' ? LAB.resetPin : LAB.supplyPin }];
  const out: { t: L10n; warn?: boolean }[] = [];
  if (STRAP.includes(n)) out.push({ t: LAB.strapPin, warn: true });
  if (PSRAM.includes(n)) out.push({ t: LAB.psramPin, warn: true });
  if (USB_PINS.includes(n)) out.push({ t: LAB.usbPin, warn: true });
  if (n === 48) out.push({ t: LAB.rgbPin, warn: true });
  const a = adcOf(n);
  if (a) out.push({ t: fill(a.startsWith('ADC1') ? LAB.adc1 : LAB.adc2, { ch: a }), warn: a.startsWith('ADC2') });
  const h = touchOf(n);
  if (h) out.push({ t: fill(LAB.touchPin, { n: h }) });
  if (I2C[n]) out.push({ t: fill(LAB.i2cPin, { n: I2C[n] }) });
  if (SPI[n]) out.push({ t: fill(LAB.spiPin, { n: SPI[n] }) });
  if (UART[n]) out.push({ t: fill(LAB.uartPin, { n: UART[n] }) });
  if (!PSRAM.includes(n)) out.push({ t: LAB.canPwm });
  return out;
}
function Pinout() {
  const text = useText();
  const id = useId();
  const [sel, setSel] = useState(3);
  const [use, setUse] = useState<Use | null>(null);
  const pin = PINS[sel];
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const m = e.currentTarget.getScreenCTM();
    if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const i = Math.round((p.y - TOP) / STEP);
    if (i >= 0 && i < 22) setSel(p.x < 150 ? i : 22 + i);
  };
  const extra = (n: number | null) => (n === null ? '' : use === 'adc' ? (adcOf(n) ?? '') : use === 'touch' ? (touchOf(n) ?? '') : use === 'i2c' ? (I2C[n] ?? '') : use === 'spi' ? (SPI[n] ?? '') : '');
  return (
    <>
      <div className="field" role="group" aria-label={text(LAB.show)}>
        <span><T t={LAB.show} /></span>
        <div className="seg"><button type="button" aria-pressed={!use} onClick={() => setUse(null)}><T t={LAB.all} /></button>{FILTERS.map(([u, n]) => <button key={u} type="button" aria-pressed={use === u} onClick={() => setUse(u)}>{typeof n === 'string' ? n : <T t={n} />}</button>)}</div>
      </div>
      <div className="pinmap">
        <Sheet h={396} w={300} onPointerDown={pick} style={{ cursor: 'pointer' }} label={text(fill(LAB.pinView, { p: title(pin) }))}>
          <Rect x={100} y={30} w={100} h={360} className="wire" fill="var(--sheet)" seed={2} />
          <Rect x={115} y={6} w={70} h={112} className="wire" fill="var(--well)" seed={3} /><path className="wire" d="M121 16h8v12h8v-12h8v12h8v-12h8v12h8v-12h9" />
          <text className="tick" x={150} y={58} textAnchor="middle">ESP32-S3</text><text className="tick" x={150} y={73} textAnchor="middle">WROOM-1</text>
          <Rect x={118} y={373} w={26} h={20} className="wire" fill="var(--well)" seed={4} /><Rect x={156} y={373} w={26} h={20} className="wire" fill="var(--well)" seed={5} />
          <text className="tick" x={131} y={367} textAnchor="middle">UART</text><text className="tick" x={169} y={367} textAnchor="middle">USB</text>
          {PINS.map((p, k) => {
            const left = p.side === 'L', y = Y(p.i), n = gpio(p.label);
            const hit = use ? usesOf(p.label).includes(use) : true;
            const s = extra(n);
            return (
              <g key={k} opacity={hit ? 1 : 0.32}>
                {k === sel && <rect x={left ? 1 : 193} y={y - 7.6} width={106} height={15.2} rx="3" className="picked" />}
                <circle cx={left ? 107 : 193} cy={y} r="4.4" className={`pinpad ${n === null ? (p.label === 'G' ? 'gnd' : 'pow') : use && hit ? 'hit' : ''}`} />
                <text className={k === sel ? 'tag' : 'tick strong'} x={left ? 95 : 205} y={y + 4} textAnchor={left ? 'end' : 'start'}>{title(p)}</text>
                {s && <text className="tick" x={left ? 4 : 296} y={y + 4} textAnchor={left ? 'start' : 'end'}>{s.replace(/^ADC(\d)_CH/, 'ADC$1.')}</text>}
                {!s && n !== null && STRAP.includes(n) && <path className="wire bad" transform={`translate(${left ? 32 : 268} ${y})`} d="M0-5 6 5H-6ZM0-1.6V1.4M0 3.2V3.3" />}
              </g>
            );
          })}
        </Sheet>
        <div className="pinfo">
          <label className="field" htmlFor={id}><span><T t={LAB.pinPick} /></span></label>
          <select id={id} className="input" value={sel} onChange={(e) => setSel(Number(e.target.value))}>{PINS.map((p, k) => <option key={k} value={k}>{title(p)}</option>)}</select>
          <ul aria-live="polite">{facts(pin).map((f) => <li key={f.t.en} data-warn={f.warn ? '' : undefined}>{f.warn && <Icon n="warn" size={16} />}<span><T t={f.t} /></span></li>)}</ul>
        </div>
      </div>
    </>
  );
}
export function EspLab({ fig }: { fig: Figure }) {
  const lamp = Boolean(useLab(fig, 'lamp')), level = Number(useLab(fig, 'level'));
  return (
    <>
      <Phone fig={fig}>
        <Switch on={lamp} set={(v) => setLab(fig, { lamp: v })}><T t={LAB.lamp} /></Switch>
        <label className="field"><span><T t={LAB.brightness} /><output>{level}%</output></span><Range min={0} max={100} step={1} value={level} onValue={(v) => setLab(fig, { level: v })} /></label>
      </Phone>
      <h4 className="sub"><T t={LAB.pinMap} /></h4>
      <Pinout />
    </>
  );
}
