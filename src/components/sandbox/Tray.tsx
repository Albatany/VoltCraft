'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { si } from '@/lib/format';
import { BOX } from '@/lib/i18n/box';
import { fill } from '@/lib/i18n/types';
import { spoken, type Hole } from '@/lib/sandbox/board';
import { placeName } from './Board';
import { sampleAt, type MeterMode } from '@/lib/sandbox/circuit';
import { box, meterText, probing, rig, useBox } from '@/lib/sandbox/session';
import { play } from '@/lib/audio/engine';
import { calm } from '@/lib/workbench/bench';
import { useText } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { ticks, useCanvas } from '../ui/useCanvas';

/** An instrument that opens below the fold brings itself into view. */
function useShown() {
  const ref = useRef<HTMLElement>(null);
  // Braces matter: newer browsers return a promise from scrolling, which React would take for a clean-up.
  useEffect(() => { void ref.current!.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); }, []);
  return ref;
}
const MODES: readonly MeterMode[] = ['V', 'A', 'R', 'beep'];
function Lead({ c, h, id }: { c: 'red' | 'black'; h: Hole | null; id: 'red' | 'black' }) {
  const text = useText();
  const on = useBox((b) => b.tool?.id === id);
  return <button type="button" className="lead" data-c={c} aria-pressed={on} aria-label={`${text(BOX[c])}: ${text(h ? placeName(h) : BOX.pick)}`} onClick={() => box.set({ tool: on ? null : { id } })}><i aria-hidden="true" /><span>{h ? spoken(h) : <T t={BOX.pick} />}</span></button>;
}
export function Meter() {
  const text = useText();
  const mode = useBox((b) => b.meter)!;
  const red = useBox((b) => b.red);
  const black = useBox((b) => b.black);
  // Two tab-separated fields keep the selector a plain string.
  const [value, id, en] = useBox((b) => { const m = meterText(rig.measure(mode, b.red, b.black), mode); return `${m.text}\t${m.note?.id ?? ''}\t${m.note?.en ?? ''}`; }).split('\t');
  const blown = useBox(() => rig.measure(mode, red, black).state === 'fuse');
  const shown = useShown();
  return (
    <section ref={shown} className="meter" aria-label={text(BOX.meter)}>
      <header><h3><T t={BOX.meter} /></h3><button type="button" className="btn quiet square" aria-label={text(BOX.closeMeter)} title={text(BOX.closeMeter)} onClick={() => box.set((b) => ({ meter: null, tool: probing(b.tool) ? null : b.tool }))}><Icon n="close" size={18} /></button></header>
      <div className="seg" role="group" aria-label={text(BOX.meter)}>{MODES.map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => { box.set({ meter: m }); play('tick'); }}><T t={BOX.modes[m]} /></button>)}</div>
      <p className="lcd"><output>{value}</output><small>{id ? <T t={{ id, en }} /> : <T t={BOX.modes[mode]} />}</small></p>
      <div className="row"><Lead c="red" id="red" h={red} /><Lead c="black" id="black" h={black} />{blown && <button type="button" className="btn" onClick={() => { rig.fuse = true; }}><T t={BOX.newFuse} /></button>}</div>
      <p className="quiet"><T t={BOX.tips[mode]} /></p>
    </section>
  );
}

const SPANS = [0.005, 0.02, 0.2, 2] as const;
const span = (s: number) => (s < 1 ? `${s * 1000} ms` : `${s} s`);
export function Scope() {
  const text = useText();
  const probes = useBox((b) => b.probes);
  const tool = useBox((b) => b.tool);
  const [wide, setWide] = useState<number>(0.02);
  const [logic, setLogic] = useState(false);
  const [held, setHeld] = useState<number | null>(null);
  const on = probes.some(Boolean);
  const mem = useRef({ lo: 0, hi: 5 });
  const ref = useCanvas((g, w, h, ink) => {
    const tr = rig.trace;
    const end = held ?? rig.t;
    const last = tr[tr.length - 1];
    // Slices of a PWM period line up from frame to frame when the window ends on a whole period.
    const to = last?.hz && wide < 0.1 ? Math.floor(end * last.hz) / last.hz : end;
    const from = to - wide;
    const L = 44, B = 20, W = w - L - 8, H = h - B - 8;
    g.font = `600 11.5px ${getComputedStyle(g.canvas).fontFamily}`;
    const live = probes.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
    const at = (i: number, px: number) => { let a = Infinity, b = -Infinity; for (let k = 0; k < 6; k++) { const v = sampleAt(tr, i, from + ((px + k / 6) / W) * wide); if (v !== null) { a = Math.min(a, v); b = Math.max(b, v); } } return [a, b] as const; };
    const bands = live.map((i) => Array.from({ length: Math.max(1, Math.floor(W / 1.5)) }, (_, n) => at(i, n * 1.5)));
    if (!logic) {
      let lo = 0, hi = 3.3;
      for (const b of bands) for (const [a, c] of b) if (a <= c) { lo = Math.min(lo, a); hi = Math.max(hi, c); }
      const m = mem.current;
      m.lo += (lo - m.lo) * 0.3; m.hi += (hi * 1.08 - m.hi) * 0.3;
    }
    const { lo, hi } = mem.current;
    const y = (v: number) => 8 + H - ((v - lo) / (hi - lo)) * H;
    g.lineWidth = 1; g.strokeStyle = ink('--rule'); g.fillStyle = ink('--ink-2'); g.textBaseline = 'middle'; g.textAlign = 'right';
    if (!logic) for (const v of ticks(lo, hi, 4)) { g.beginPath(); g.moveTo(L, y(v)); g.lineTo(L + W, y(v)); g.stroke(); g.fillText(si(v, 'V', 2), L - 6, y(v)); }
    g.textAlign = 'center';
    for (let k = 0; k <= 4; k++) { const x = L + (W * k) / 4; g.beginPath(); g.moveTo(x, 8); g.lineTo(x, 8 + H); g.stroke(); g.fillText(k === 4 ? '0' : `−${span((wide * (4 - k)) / 4)}`, Math.min(x, L + W - 12), h - 8); }
    live.forEach((i, n) => {
      const band = bands[n];
      const slot = H / live.length;
      const lift = (v: number) => (logic ? 8 + slot * (n + 1) - 6 - (v > 1.65 ? slot - 14 : 0) : y(v));
      g.strokeStyle = ink(`--p${i + 1}`); g.lineWidth = 2; g.beginPath();
      let pen = false;
      band.forEach(([a, b], k) => { if (a > b) { pen = false; return; } const x = L + k * 1.5; if (pen) g.lineTo(x, lift(a)); else g.moveTo(x, lift(a)); if (b - a > 1e-3) g.lineTo(x, lift(b)); pen = true; });
      g.stroke();
      if (logic) { g.fillStyle = ink(`--p${i + 1}`); g.textAlign = 'right'; g.fillText(String(i + 1), L - 8, 8 + slot * (n + 0.5)); }
    });
  }, [box.sub]);
  const say = useBox(() => (rig.usb ? probes.map((h, i) => (h ? `${i + 1}: ${si(rig.volts(h), 'V')}` : '')).filter(Boolean).join(', ') : ''));
  const spanId = useId();
  const shown = useShown();
  return (
    <section ref={shown} className="scope" aria-label={text(BOX.scope)}>
      <header><h3><T t={BOX.scope} /></h3><button type="button" className="btn quiet square" aria-label={text(BOX.closeScope)} title={text(BOX.closeScope)} onClick={() => box.set((b) => ({ scope: false, tool: probing(b.tool) ? null : b.tool }))}><Icon n="close" size={18} /></button></header>
      <div className="chart"><canvas ref={ref} role="img" aria-label={`${text(BOX.scopeView)}. ${say}`} />{!on && <p className="empty"><T t={BOX.scopeEmpty} /></p>}</div>
      <div className="row">
        {probes.map((h, i) => {
          const aim = tool?.id === 'ch' && tool.n === i;
          return (
            <span key={i} className="chan" style={{ '--c': `var(--p${i + 1})` } as React.CSSProperties}>
              <button type="button" aria-pressed={aim} aria-label={`${text(fill(BOX.ch, { n: i + 1 }))}: ${text(h ? placeName(h) : BOX.pick)}`} onClick={() => box.set({ tool: aim ? null : { id: 'ch', n: i } })}><b>{i + 1}</b> {h ? spoken(h) : <T t={BOX.pick} />}</button>
              {h && <button type="button" aria-label={text(fill(BOX.chOff, { n: i + 1 }))} onClick={() => box.set({ probes: probes.map((p, k) => (k === i ? null : p)) })}><Icon n="close" size={14} /></button>}
            </span>
          );
        })}
      </div>
      <div className="row">
        <div className="seg" role="group" aria-labelledby={spanId}><span id={spanId} className="vh"><T t={BOX.window} /></span>{SPANS.map((s) => <button key={s} type="button" aria-pressed={wide === s} onClick={() => setWide(s)}>{span(s)}</button>)}</div>
        <div className="seg" role="group" aria-label={text(BOX.view)}><button type="button" aria-pressed={!logic} onClick={() => setLogic(false)}><T t={BOX.analog} /></button><button type="button" aria-pressed={logic} onClick={() => setLogic(true)}><T t={BOX.digital} /></button></div>
        <button type="button" className="btn" aria-pressed={held !== null} onClick={() => setHeld(held === null ? rig.t : null)}><T t={BOX.hold} /></button>
      </div>
    </section>
  );
}
