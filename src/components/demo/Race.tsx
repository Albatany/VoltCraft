'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { fix } from '@/lib/format';
import type { SHOW } from '@/lib/guide';
import { RACE } from '@/lib/i18n/box';
import { both, fill, type L10n } from '@/lib/i18n/types';
import { Arena, TRACKS } from '@/lib/physics/arena';
import { BODY, GAINS, TUNE, type Gains } from '@/lib/physics/robot';
import { BOT, botMarks, CM, FLOOR_VIEW, floorMarks } from '@/lib/render/arena';
import { InkG } from '../bench/Ink';
import { highlight } from '../code/highlight';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import type { SceneProps } from './Demo';
import type { Now } from './script';

const FLOOR = floorMarks('ukm');
const ROBOT = botMarks(BODY);
const NS = 'http://www.w3.org/2000/svg';
const FAST: Gains = { kp: 80, ki: 0, kd: 12, speed: 200 };
/** What the sliders say at this point. */
const gainsAt = ({ step, still, past }: Now): Gains => (still ? STILL[step][0] : { ki: 0, speed: past(2, 1) ? 200 : 120, kp: past(2, 6) ? 80 : 60, kd: past(2, 8) ? 12 : past(1, 1) && !past(1, 6) ? 0 : 5 });
/** For people who asked for less motion: the whole path at once, and how long it was driven. */
const STILL: readonly (readonly [Gains, number])[] = [[GAINS, 13400], [{ ...GAINS, kd: 0 }, 8400], [FAST, 9000], [FAST, 9000]];
const DIALS: readonly { k: 'speed' | 'kp' | 'kd'; name: L10n; stops: readonly number[] }[] = [{ k: 'speed', name: RACE.speed, stops: [120, 200] }, { k: 'kp', name: both('Kp'), stops: [60, 80] }, { k: 'kd', name: both('Kd'), stops: [0, 5, 12] }];
const share = (k: 'speed' | 'kp' | 'kd', v: number) => ((v - TUNE[k][0]) / (TUNE[k][1] - TUNE[k][0])) * 100;

/** The competition track with the real robot on it: same physics, same controller, same lap times as Fig 15. */
export default function Scene({ now, data }: SceneProps) {
  const { step, playing, still, past } = now;
  const way = useRef<SVGGElement>(null);
  const bot = useRef<SVGGElement>(null);
  const time = useRef<HTMLElement>(null);
  const run = useRef<{ leg: string; car: Arena; x: number; y: number; band: number; path: SVGPathElement | null }>(null);
  const gains = gainsAt(now);
  const knobs = useRef(gains);
  useEffect(() => { knobs.current = gains; });
  const [cry, setCry] = useState<'lost' | number | null>(null);
  // One drive lasts from one press of the start button to the next.
  const leg = past(2, 10) ? 'fast' : past(2, 3) ? 'rash' : past(1, 3) ? 'loose' : past(0, 2) ? 'plain' : 'wait';

  useEffect(() => {
    const draw = () => {
      const r = run.current!;
      const v = r.car.view();
      bot.current!.style.transform = `translate(${v.x * CM}px, ${v.y * CM}px) rotate(${v.a}rad)`;
      if (time.current) time.current.textContent = fix(v.time, 1);
      if (Math.hypot(v.x - r.x, v.y - r.y) < 0.6) return v;
      const e = Math.abs(v.error), band = e < 0.7 ? 0 : e < 1.5 ? 1 : 2;
      const to = `${(v.x * CM).toFixed(1)} ${(v.y * CM).toFixed(1)}`;
      if (r.path && r.band === band) r.path.setAttribute('d', `${r.path.getAttribute('d')}L${to}`);
      else { r.path = document.createElementNS(NS, 'path'); r.path.setAttribute('class', `b${band}`); r.path.setAttribute('d', `M${(r.x * CM).toFixed(1)} ${(r.y * CM).toFixed(1)}L${to}`); way.current!.append(r.path); }
      Object.assign(r, { band, x: v.x, y: v.y });
      return v;
    };
    const start = (name: string, g: Gains, ms = 0) => {
      if (run.current?.leg === name) return;
      const { x, y } = TRACKS.ukm.start;
      way.current!.replaceChildren();
      run.current = { leg: name, car: new Arena('ukm', g), x, y, band: 0, path: null };
      for (let t = 0; t < ms; t += 40) { run.current.car.advance(40); draw(); }
      draw();
      setCry(null);
    };
    if (still) { start(`still${step}`, ...STILL[step]); return; }
    start(leg, knobs.current);
    if (leg === 'wait' || !playing) return;
    let raf = 0, then = performance.now(), due = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const { car } = run.current!;
      car.tune(knobs.current);
      // Whole hundredths of a second, so uneven frames cannot change where it goes.
      due += Math.min(60, t - then);
      then = t;
      const ms = Math.floor(due / 10) * 10;
      due -= ms;
      car.advance(ms);
      const v = draw();
      setCry(v.lost ? 'lost' : leg === 'fast' && v.lap ? (v.laps.at(-1) ?? null) : null);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, still, leg, step]);

  const [vx, vy, vw, vh] = FLOOR_VIEW;
  return (
    <>
      <svg className="demo-draw" viewBox={`${vx} ${vy} ${vw} ${vh}`} fill="none" aria-hidden="true">
        <InkG marks={FLOOR} />
        <g ref={way} className="demo-way" />
        <g ref={bot} style={{ transform: `translate(${TRACKS.ukm.start.x * CM}px, ${TRACKS.ukm.start.y * CM}px)` }}><InkG marks={ROBOT} /><circle r={BOT / 9} fill="none" /></g>
      </svg>
      <p className="demo-tags"><span><b ref={time}>0.0</b> <T t={RACE.sec} /></span>{cry !== null && <span data-on="" data-bad={cry === 'lost' || undefined}><T t={cry === 'lost' ? RACE.off : fill(RACE.lapDone, { n: 1, t: fix(cry, 2) })} /></span>}</p>
      <div className="demo-dials">
        {step === 3
          ? <span className="btn primary" data-spot="sketch"><Icon n="chip" size={18} /><T t={RACE.toCode} /></span>
          : <span key="go" className={`btn${leg === 'wait' ? ' primary' : ''}`} data-spot="start"><Icon n={leg === 'wait' ? 'play' : 'reset'} size={18} /><T t={leg === 'wait' ? RACE.start : RACE.redo} /></span>}
        {DIALS.map(({ k, name, stops }) => (
          <div key={k} className="demo-dial"><span><T t={name} /> <output>{gains[k]}</output></span><i style={{ '--at': share(k, gains[k]) } as CSSProperties}><b />{stops.map((v) => <u key={v} data-spot={`${k}${v}`} style={{ left: `${share(k, v)}%` }} />)}</i></div>
        ))}
      </div>
      {past(3, 1) && <pre className="snippet demo-code">{highlight((data as (typeof SHOW)['arena']).code).map((b, i) => (b.k ? <b key={i} className={b.k}>{b.s}</b> : b.s))}</pre>}
    </>
  );
}
