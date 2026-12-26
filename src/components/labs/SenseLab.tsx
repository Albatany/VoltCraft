'use client';
import { array, PITCH, position } from '@/lib/curriculum/figures/sense';
import type { Figure } from '@/lib/curriculum/types';
import { fix } from '@/lib/format';
import { LAB } from '@/lib/i18n/labs';
import { fill } from '@/lib/i18n/types';
import { sonar } from '@/lib/physics/models';
import type { P2 } from '@/lib/render/ink';
import { setLab, useLabs, useText } from '@/lib/workbench/state';
import { Axes, Data, Poly, Rect, Sheet, slider, useDrag } from './kit';

const rad = Math.PI / 180;
/** Obstacle drawing: 200 cm across 288 units. */
const CM = 288 / 200;
function Sonar({ dist, tilt, set }: { dist: number; tilt: number; set: (cm: number) => void }) {
  const text = useText();
  const echo = sonar(dist, tilt);
  const X0 = 62, Y = 56, x = X0 + dist * CM;
  const drag = useDrag((px) => set(Math.round(Math.max(2, Math.min(200, (px - X0) / CM)))));
  const away: P2 = [x - Math.cos(2 * tilt * rad) * 90, Y - Math.sin(2 * tilt * rad) * 90];
  const heard = text(echo.heard ? fill(LAB.heard, { t: Math.round(echo.us) }) : LAB.lost);
  const T = 13;
  const end = echo.heard ? echo.us / 1000 : 38;
  return (
    <Sheet h={232} label={text(fill(LAB.sonarView, { d: dist, t: tilt, r: heard }))}>
      <path className="cone" d={`M${X0} ${Y}L${X0 + 290} ${Y - 76}A300 300 0 0 1 ${X0 + 290} ${Y + 76}Z`} />
      <Rect x={16} y={26} w={34} h={60} className="wire" fill="var(--sheet)" seed={2} />
      <Rect x={50} y={31} w={12} h={20} className="wire" fill="var(--well)" seed={3} /><Rect x={50} y={61} w={12} h={20} className="wire" fill="var(--well)" seed={4} />
      <text className="tick" x={33} y={46} textAnchor="middle">T</text><text className="tick" x={33} y={75} textAnchor="middle">R</text>
      <path className="data p1" d={`M${X0 + 2} 41L${x - 5} ${Y - 2}`} />
      <path className={echo.heard ? 'data p2' : 'data p5 dash'} d={echo.heard ? `M${x - 5} ${Y + 2}L${X0 + 4} 71` : `M${x - 5} ${Y}L${Math.max(4, away[0])} ${away[0] < 4 ? Y + ((away[1] - Y) * (x - 9)) / (x - away[0]) : away[1]}`} />
      <g className="slide" style={{ transform: `translate(${x}px, ${Y}px) rotate(${tilt}deg)` }}><Rect x={-4} y={-34} w={8} h={68} className="wire" fill="var(--p8)" seed={5} /></g>
      <text className="tag" x={Math.min(330, Math.max(88, x))} y={112} textAnchor="middle">{dist} cm</text>
      <rect className="grab" x={X0} y={0} width={318} height={118} {...drag} {...slider({ label: text(LAB.obstacle), value: dist, min: 2, max: 200, step: 1, text: `${dist} cm`, set: (v) => set(Math.round(v)) })} />
      <Axes x={40} y={128} w={332} h={80} xs={[0, T]} ys={[0, 2.7]} xt={[0, 2, 4, 6, 8, 10, 12].map((t) => [t, t === 12 ? '12 ms' : String(t)])}>
        {(s) => (
          <>
            <Data p={[[s.X(0), s.Y(1.5)], [s.X(0.05), s.Y(1.5)], [s.X(0.05), s.Y(2.5)], [s.X(0.13), s.Y(2.5)], [s.X(0.13), s.Y(1.5)], [s.X(T), s.Y(1.5)]]} className="data p1" />
            <Data p={[[s.X(0), s.Y(0.15)], [s.X(0.6), s.Y(0.15)], [s.X(0.6), s.Y(1.15)], ...(end < T - 0.6 ? [[s.X(0.6 + end), s.Y(1.15)], [s.X(0.6 + end), s.Y(0.15)], [s.X(T), s.Y(0.15)]] as P2[] : [[s.X(T), s.Y(1.15)]] as P2[])]} className={`data ${echo.heard ? 'p2' : 'p5'}`} />
            <text className="tick" x={34} y={s.Y(1.9)} textAnchor="end">TRIG</text><text className="tick" x={34} y={s.Y(0.55)} textAnchor="end">ECHO</text>
            <text className="tick" x={s.X(0.3)} y={s.Y(2.15)}>10 μs</text>
            <text className={echo.heard ? 'tag' : 'tag bad'} x={end < 6 ? s.X(0.9 + end) : s.X(0.9)} y={end < 6 ? s.Y(0.5) : s.Y(0.55)}>{echo.heard ? `${Math.round(echo.us)} μs` : '38 ms'}</text>
          </>
        )}
      </Axes>
    </Sheet>
  );
}

const MM = 3.7, MID = 190;
function Line5({ line, height, threshold, set }: { line: number; height: number; threshold: number; set: (mm: number) => void }) {
  const text = useText();
  const v = array(line, height);
  const pos = position(v);
  const drag = useDrag((px) => set(Math.round(Math.max(-40, Math.min(40, (px - MID) / MM)))));
  const x = MID + line * MM;
  const FLOOR = 178, gap = 6 + height * 1.6;
  return (
    <Sheet h={206} label={text(fill(LAB.irView, { n: line }))}>
      <Axes x={34} y={14} w={336} h={92} xs={[0, 1]} ys={[0, 1]} yt={[[0, '0%'], [0.5, '50'], [1, '100']]}>
        {(s) => (
          <>
            {v.map((r, i) => <Rect key={i} x={MID + (i - 2) * PITCH * MM - 14} y={s.Y(r)} w={28} h={Math.max(1, s.Y(0) - s.Y(r))} className="bar" fill={r > threshold ? 'var(--ink)' : 'var(--sheet)'} seed={i + 2} />)}
            <path className="wire bad dash" d={`M34 ${s.Y(threshold)}H370`} /><text className="tick bad" x={368} y={s.Y(threshold) - 5} textAnchor="end">{text(LAB.threshold)}</text>
            {v.map((r, i) => <text key={i} className="tick" x={MID + (i - 2) * PITCH * MM} y={s.Y(r) - 5} textAnchor="middle">{Math.round(r * 100)}</text>)}
          </>
        )}
      </Axes>
      <Rect x={12} y={FLOOR} w={356} h={16} className="wire" fill="var(--sheet)" seed={9} />
      {v.map((r, i) => {
        const sx = MID + (i - 2) * PITCH * MM, y = FLOOR - gap - 16;
        return (
          <g key={i}>
            <path className="data p5" style={{ opacity: 0.2 + 0.7 * (1 - r) }} d={`M${sx - 5} ${y + 16}L${sx} ${FLOOR}L${sx + 5} ${y + 16}`} />
            <Rect x={sx - 12} y={y} w={24} h={16} className="wire" fill="var(--well)" seed={i + 12} /><text className="tick" x={sx} y={y + 12} textAnchor="middle">{i + 1}</text>
          </g>
        );
      })}
      <g className="handle" {...drag} {...slider({ label: text(LAB.tape), value: line, min: -40, max: 40, step: 1, text: `${line} mm`, set: (n) => set(Math.round(n)) })}>
        <rect x={x - 46} y={FLOOR - 8} width={92} height={36} fill="transparent" />
        <Poly p={[[x - 33, FLOOR], [x + 33, FLOOR], [x + 33, FLOOR + 16], [x - 33, FLOOR + 16]]} className="solid" />
      </g>
      {pos !== null && <path className="solid act" d={`M${MID + pos * PITCH * MM} ${FLOOR - 2}l-6 -9h12Z`} />}
      <text className={pos === null ? 'tag bad' : 'tag'} x={368} y={128} textAnchor="end">{pos === null ? text(LAB.lineLost) : fix(pos, 2)}</text>
    </Sheet>
  );
}
export function SenseLab({ fig }: { fig: Figure }) {
  const lab = useLabs(fig);
  return (
    <>
      <Sonar dist={Number(lab.dist)} tilt={Number(lab.tilt)} set={(dist) => setLab(fig, { dist })} />
      <Line5 line={Number(lab.line)} height={Number(lab.height)} threshold={Number(lab.threshold) / 100} set={(line) => setLab(fig, { line })} />
    </>
  );
}
