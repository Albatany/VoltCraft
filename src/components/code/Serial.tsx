'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { chipOf, pinName } from '@/lib/chips';
import type { Figure } from '@/lib/curriculum/types';
import { fill } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { useStore } from '@/lib/store';
import { clearSerial, monitor, type } from '@/lib/workbench/bench';
import { follows, PLOT_ROWS } from '@/lib/workbench/serial';
import { serial, speaksPython, useLive, useSession, useText } from '@/lib/workbench/state';
import { T, Ticks } from '../ui/T';
import { ticks, useCanvas } from '../ui/useCanvas';

const PENS = ['--p1', '--p2', '--p3', '--p4', '--p5', '--p6', '--p7', '--p8'];
/** Lines differ by dash as well as colour. */
const DASH: number[][] = [[], [7, 4], [2, 4], [10, 3, 2, 3], [], [7, 4], [2, 4], [10, 3, 2, 3]];
const RATES = [0, 9600, 19200, 57600, 115200] as const;

function Plotter() {
  const text = useText();
  const names = useStore(serial, (s) => s.plot.names);
  const last = useStore(serial, (s) => s.plot.rows[s.plot.rows.length - 1]);
  const ref = useCanvas((g, w, h, ink) => {
    const { rows } = serial.get().plot;
    const all = rows.flat().filter((v): v is number => v !== null);
    if (!all.length) return;
    let lo = Math.min(...all), hi = Math.max(...all);
    if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.08;
    lo -= pad; hi += pad;
    const [l, r, t, b] = [46, 8, 8, 12];
    const X = (i: number) => l + ((i + PLOT_ROWS - rows.length) / (PLOT_ROWS - 1)) * (w - l - r);
    const Y = (v: number) => t + ((hi - v) / (hi - lo)) * (h - t - b);
    g.font = `600 11.5px ${getComputedStyle(g.canvas).fontFamily}`;
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const v of ticks(lo, hi)) {
      g.strokeStyle = ink('--rule'); g.lineWidth = 1; g.beginPath(); g.moveTo(l, Y(v)); g.lineTo(w - r, Y(v)); g.stroke();
      g.fillStyle = ink('--ink-2'); g.fillText(String(v), l - 7, Y(v));
    }
    names.forEach((_, k) => {
      g.strokeStyle = ink(PENS[k]); g.lineWidth = 2; g.setLineDash(DASH[k]); g.beginPath();
      let pen = false;
      rows.forEach((row, i) => { const v = row[k]; if (v === null || v === undefined) return; if (pen) g.lineTo(X(i), Y(v)); else g.moveTo(X(i), Y(v)); pen = true; });
      g.stroke();
    });
    g.setLineDash([]);
  }, [serial.sub]);
  return (
    <section className="plotter">
      <h3><T t={UI.plotter} /></h3>
      <div className="chart">
        <canvas ref={ref} role="img" aria-label={`${text(UI.plotter)}: ${names.map((n, i) => `${n} ${last?.[i] ?? ''}`).join(', ')}`} />
        {!names.length && <p className="empty"><T t={UI.plotEmpty} /></p>}
      </div>
      {names.length > 0 && <ul className="legend">{names.map((n, i) => <li key={n}><svg width="22" height="8" aria-hidden="true"><path d="M1 4H21" stroke={`var(${PENS[i]})`} strokeWidth="2.5" strokeDasharray={DASH[i].join(' ') || undefined} /></svg>{n} <b>{last?.[i] ?? ''}</b></li>)}</ul>}
    </section>
  );
}
/** Logic view of every pin the sketch switched lately. */
function Signals({ board }: { board: string }) {
  const pins = useStore(serial, (s) => [...new Set(s.edges.map((e) => e.pin))].sort((a, b) => a - b).slice(0, 6).join());
  return pins ? <Traces board={board} list={pins.split(',').map(Number)} /> : null;
}
function Traces({ board, list }: { board: string; list: readonly number[] }) {
  const text = useText();
  const [span, setSpan] = useState(100);
  const ref = useCanvas((g, w, h, ink) => {
    const { edges, us } = serial.get();
    const from = us - span * 1000;
    const row = h / Math.max(1, list.length);
    g.font = `650 12px ${getComputedStyle(g.canvas).fontFamily}`; g.textBaseline = 'middle';
    list.forEach((pin, i) => {
      const [hi, lo] = [i * row + 7, (i + 1) * row - 7];
      const mine = edges.filter((e) => e.pin === pin);
      const X = (t: number) => 62 + ((t - from) / (span * 1000)) * (w - 68);
      let v = mine.filter((e) => e.t < from).pop()?.v ?? (mine[0] ? 1 - mine[0].v : 0);
      g.fillStyle = ink('--ink'); g.fillText(pinName(board, pin), 6, (hi + lo) / 2);
      g.strokeStyle = ink('--rule'); g.lineWidth = 1; g.beginPath(); g.moveTo(62, lo); g.lineTo(w - 6, lo); g.stroke();
      g.strokeStyle = ink(PENS[i]); g.lineWidth = 2; g.beginPath(); g.moveTo(62, v ? hi : lo);
      for (const e of mine) if (e.t >= from) { const x = X(e.t); g.lineTo(x, v ? hi : lo); v = e.v; g.lineTo(x, v ? hi : lo); }
      g.lineTo(w - 6, v ? hi : lo); g.stroke();
    });
  }, [serial.sub]);
  return (
    <section className="signals">
      <div className="bar"><h3><T t={UI.logic} /></h3><div className="seg" role="group" aria-label={text(UI.logic)}>{[10, 100, 1000, 4000].map((n) => <button key={n} type="button" aria-pressed={n === span} onClick={() => setSpan(n)}>{n < 1000 ? `${n} ms` : `${n / 1000} s`}</button>)}</div></div>
      <canvas ref={ref} style={{ height: list.length * 34 }} role="img" aria-label={text(fill(UI.logicHint, { n: span }))} />
    </section>
  );
}
export function SerialDeck({ fig, board = fig?.mcu ?? 'uno' }: { fig?: Figure; /** Which board gives the pins their names. */ board?: string }) {
  const text = useText();
  const log = useStore(serial, (s) => s.text);
  const running = useSession((s) => s.running);
  const real = useLive((l) => l.hw.baud);
  const over = useSession((s) => s.over);
  const py = speaksPython({ mcu: chipOf(board) }), name = py ? UI.terminal : UI.monitor;
  const [baud, setBaud] = useState(monitor.baud);
  const [say, setSay] = useState('');
  const box = useRef<HTMLPreElement>(null);
  const stick = useRef(true), top = useRef(0);
  // An empty monitor has nothing to follow, and measuring it would lay the whole page out again.
  useLayoutEffect(() => { const b = box.current; if (log && b && stick.current) b.scrollTop = b.scrollHeight; }, [log]);
  return (
    <>
      <section className="monitor">
        <div className="bar">
          <h3><T t={name} /></h3>
          {!py && <label className="baud"><span><T t={UI.baud} /></span>
            <select className="input" value={baud} onChange={(e) => { monitor.baud = Number(e.target.value); setBaud(monitor.baud); }}>
              {RATES.map((r) => <option key={r} value={r}>{r || text(UI.auto)}</option>)}
            </select>
          </label>}
          <button type="button" className="btn quiet" onClick={clearSerial}><T t={UI.clear} /></button>
        </div>
        <pre ref={box} tabIndex={0} aria-label={text(name)} onScroll={(e) => { const b = e.currentTarget; stick.current = follows(stick.current, top.current, b.scrollTop, b.scrollHeight - b.scrollTop - b.clientHeight); top.current = b.scrollTop; }}>{log || <span className="empty"><T t={py ? UI.terminalEmpty : UI.serialEmpty} /></span>}</pre>
        {py && over && <p className="quiet"><Ticks t={UI.over} /></p>}
        {!py && baud > 0 && real > 0 && baud !== real && <p className="quiet"><T t={fill(UI.baudWrong, { n: real })} /></p>}
        <form onSubmit={(e) => { e.preventDefault(); type(`${say}\n`); setSay(''); }}>
          <input className="input" value={say} disabled={!running} placeholder={text(py ? UI.answer : UI.message)} aria-label={text(py ? UI.answer : UI.message)} onChange={(e) => setSay(e.target.value)} />
          <button type="submit" className="btn" disabled={!running || !say}><T t={UI.send} /></button>
        </form>
      </section>
      <Plotter />
      <Signals board={board} />
    </>
  );
}
