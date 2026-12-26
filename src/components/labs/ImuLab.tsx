'use client';
import { useEffect, useRef } from 'react';
import { gravity } from '@/lib/curriculum/figures/mpu6050';
import type { Figure } from '@/lib/curriculum/types';
import { deg } from '@/lib/format';
import { LAB } from '@/lib/i18n/labs';
import { complementary } from '@/lib/physics/models';
import type { P2 } from '@/lib/render/ink';
import { store } from '@/lib/store';
import { calm } from '@/lib/workbench/bench';
import { setLab, useLabs, useText } from '@/lib/workbench/state';
import { useCanvas } from '../ui/useCanvas';
import { T } from '../ui/T';
import { Line, Sheet, useDrag, useK } from './kit';

const rad = Math.PI / 180;
const DT = 0.02, KEEP = 500;
interface Sample { real: number; accel: number; gyro: number; fused: number }
interface Setup { roll: number; pitch: number; alpha: number; bias: number; shake: number }
const history = store<{ rows: readonly Sample[]; n: number }>({ rows: [], n: 0 });
let seed = 7;
const noise = () => { seed = (Math.imul(seed, 48271) >>> 0) % 2147483647; return (seed / 2147483647) * 2 - 1; };

/** What the chip would report every 20 ms and what each method makes of it. */
function sample(last: Sample | undefined, s: Setup): Sample {
  const g = gravity(s.roll, s.pitch);
  const accel = Math.atan2(g.ay + noise() * s.shake, g.az + noise() * s.shake) / rad;
  if (!last) return { real: s.roll, accel, gyro: s.roll, fused: s.roll };
  const rate = (s.roll - last.real) / DT + s.bias;
  return { real: s.roll, accel, gyro: last.gyro + rate * DT, fused: complementary(last.fused, rate, accel, DT, s.alpha) };
}
function advance(steps: number, s: Setup) {
  const rows = [...history.get().rows];
  for (let i = 0; i < steps; i++) rows.push(sample(rows[rows.length - 1], s));
  history.set({ rows: rows.slice(-KEEP), n: history.get().n + steps });
}

const SIDES = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const;
function Cube({ roll, pitch, turn }: { roll: number; pitch: number; turn: (roll: number, pitch: number) => void }) {
  const text = useText();
  const from = useRef<{ x: number; y: number; roll: number; pitch: number } | null>(null);
  const k = useK();
  const at = (x: number, y: number, z: number): P2 => {
    const [cr, sr, cp, sp] = [Math.cos(roll * rad), Math.sin(roll * rad), Math.cos(-pitch * rad), Math.sin(-pitch * rad)];
    // Roll about the long axis, then pitch, then a fixed three-quarter view.
    const [y1, z1] = [y * cr - z * sr, y * sr + z * cr];
    const [x2, z2] = [x * cp + z1 * sp, -x * sp + z1 * cp];
    const [X, Y, Z] = [x2 * 0.84 - y1 * 0.54, x2 * 0.54 + y1 * 0.84, z2];
    const d = 1 + Y / 620;
    return [102 + (X * 62) / d, 98 - ((Z * 0.9 - Y * 0.38) * 62) / d];
  };
  const drag = useDrag((x, y) => {
    from.current ??= { x, y, roll, pitch };
    const f = from.current;
    turn(Math.round(Math.max(-90, Math.min(90, f.roll + (x - f.x) * 0.9))), Math.round(Math.max(-80, Math.min(80, f.pitch + (f.y - y) * 0.9))));
  });
  const end = { onPointerUp: () => { from.current = null; drag.onPointerUp(); }, onPointerCancel: () => { from.current = null; drag.onPointerCancel(); } };
  const box = (z: number) => SIDES.map(([a, b]) => at(a * 1.05, b * 0.72, z));
  const [lo, hi] = [box(-0.2), box(0.2)];
  const chip = SIDES.map(([a, b]) => at(a * 0.3, b * 0.3, 0.21));
  const O = at(0, 0, 0.2);
  const axis = (p: P2, name: string, cls: string) => {
    const d = Math.hypot(p[0] - O[0], p[1] - O[1]) || 1;
    return <g className={cls}><path className="data" d={`M${O[0]} ${O[1]}L${p[0]} ${p[1]}`} /><circle cx={p[0]} cy={p[1]} r="3.4" /><text x={p[0] + ((p[0] - O[0]) / d) * 12} y={p[1] + ((p[1] - O[1]) / d) * 12 + 4} textAnchor="middle">{name}</text></g>;
  };
  return (
    <g>
      <path d={`M${lo.map((p) => p.join(' ')).join('L')}Z`} className="wire" fill="var(--well)" />
      {SIDES.map((_, i) => <Line key={i} p={[lo[i], hi[i]]} className="wire" seed={i + 2} />)}
      <path d={`M${hi.map((p) => p.join(' ')).join('L')}Z`} className="wire" fill="var(--tint)" strokeWidth={1.8 + k} />
      <path d={`M${chip.map((p) => p.join(' ')).join('L')}Z`} className="solid" />
      {axis(at(1.5, 0, 0.2), 'X', 'ax p5')}{axis(at(0, -1.5, 0.2), '−Y', 'ax p3')}{axis(at(0, 0, 1.15), 'Z', 'ax p1')}
      <rect x={0} y={0} width={204} height={196} className="grab free" aria-hidden="true" {...drag} {...end}><title>{text(LAB.cube)}</title></rect>
    </g>
  );
}
/** Spirit level: how far gravity leans off the chip's own axes. */
function Level({ roll, pitch }: { roll: number; pitch: number }) {
  const g = gravity(roll, pitch);
  return (
    <g transform="translate(296 82)">
      <circle r="62" className="pad" /><circle r="31" className="guide" /><path className="rule" d="M-62 0H62M0-62V62" />
      <circle cx={-g.ay * 52} cy={g.ax * 52} r="10" className="now" />
      <text className="tag" y={88} textAnchor="middle">{`${deg(roll)}, ${deg(pitch)}`}</text>
    </g>
  );
}

export function ImuLab({ fig }: { fig: Figure }) {
  const text = useText();
  const lab = useLabs(fig);
  const setup: Setup = { roll: Number(lab.roll), pitch: Number(lab.pitch), alpha: Number(lab.alpha), bias: lab.cal ? 0 : Number(lab.bias), shake: Number(lab.shake) };
  const box = useRef<HTMLDivElement>(null);
  const now = useRef(setup);
  useEffect(() => { now.current = setup; });
  const { roll, pitch, alpha, bias, shake } = setup;
  useEffect(() => {
    // With reduced motion the plot shows ten finished seconds and only changes with the settings.
    if (calm()) advance(KEEP, { roll, pitch, alpha, bias, shake });
  }, [roll, pitch, alpha, bias, shake]);
  useEffect(() => {
    if (calm()) return;
    // Ten seconds of history, so the drift is visible from the first look.
    history.set({ rows: [], n: 0 });
    advance(KEEP, now.current);
    let raf = 0, at = 0, owed = 0;
    const step = (t: number) => {
      raf = requestAnimationFrame(step);
      if (t - at < 38) return;
      owed = Math.min(0.2, owed + (t - at) / 1000);
      at = t;
      const n = Math.floor(owed / DT);
      owed -= n * DT;
      if (n) advance(n, now.current);
    };
    const see = new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) { at = performance.now(); raf = requestAnimationFrame(step); } });
    see.observe(box.current!);
    return () => { see.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  const canvas = useCanvas((g, w, h, ink) => {
    const { rows } = history.get();
    const L = 36, R = w - 8, X = (i: number) => R - ((rows.length - 1 - i) / KEEP) * (R - L);
    const span = Math.max(60, ...rows.map((r) => Math.max(Math.abs(r.gyro), Math.abs(r.fused), Math.abs(r.real)) + 8));
    const top = Math.min(180, span), Y = (v: number) => h / 2 - (Math.max(-top, Math.min(top, v)) / top) * (h / 2 - 8);
    g.font = `550 12px ${ink('--font-sans')}`; g.textBaseline = 'middle'; g.textAlign = 'right';
    for (const v of [-1, -0.5, 0, 0.5, 1]) {
      const a = Math.round((v * top) / 1.15 / 10) * 10;
      g.strokeStyle = ink('--rule'); g.lineWidth = 1; g.beginPath(); g.moveTo(L, Y(a)); g.lineTo(R, Y(a)); g.stroke();
      g.fillStyle = ink('--ink-2'); g.fillText(deg(a), L - 6, Y(a));
    }
    const line = (k: keyof Sample, color: string, width: number, dash: number[] = []) => {
      g.strokeStyle = ink(color); g.lineWidth = width; g.setLineDash(dash); g.beginPath();
      rows.forEach((r, i) => (i ? g.lineTo(X(i), Y(r[k])) : g.moveTo(X(i), Y(r[k]))));
      g.stroke(); g.setLineDash([]);
    };
    line('accel', '--p2', 1); line('gyro', '--p4', 2.2); line('real', '--ink-2', 1.5, [3, 5]); line('fused', '--p1', 2.8);
  }, [history.sub]);
  return (
    <div className="imu" ref={box}>
      <Sheet h={196} label={text(LAB.cube)}>
        <Cube roll={roll} pitch={pitch} turn={(r, p) => setLab(fig, { roll: r, pitch: p })} />
        <Level roll={roll} pitch={pitch} />
      </Sheet>
      <canvas ref={canvas} className="plotcanvas" role="img" aria-label={text(LAB.imuPlot)} />
      <ul className="keys">
        <li className="k2"><T t={LAB.accel} /></li><li className="k4"><T t={LAB.gyro} /></li><li className="k1"><T t={LAB.fused} /></li><li className="k0"><T t={LAB.truthAngle} /></li>
      </ul>
      <button type="button" className="btn" onClick={() => { const r = history.get().rows; const last = r[r.length - 1]; if (last) history.set({ rows: [...r.slice(0, -1), { ...last, gyro: last.real, fused: last.real }] }); }}><T t={LAB.restart} /></button>
    </div>
  );
}
