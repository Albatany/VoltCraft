'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { play } from '@/lib/audio/engine';
import { fix } from '@/lib/format';
import type { Figure } from '@/lib/curriculum/types';
import { RACE } from '@/lib/i18n/box';
import { fill } from '@/lib/i18n/types';
import { TRACKS, type ArenaView } from '@/lib/physics/arena';
import { BOT, botMarks, CM, eyes, FLOOR_VIEW, floorMarks } from '@/lib/render/arena';
import { paintHex } from '@/lib/render/palette';
import { marksMarkup } from '@/lib/render/svg';
import { useStore } from '@/lib/store';
import { hwNow } from '@/lib/workbench/bench';
import { tease } from '@/lib/workbench/egg';
import { drawing } from '@/lib/workbench/drawing';
import { benchOf, live, useSession, useText, useWs, ws } from '@/lib/workbench/state';
import { Ink, InkG } from '../bench/Ink';
import { useCamera } from '../bench/useCamera';
import { Zoom } from '../bench/Zoom';
import { T } from '../ui/T';
import { pose, rewind, run, score, take, type Stroke } from './run';

const [, , VW, VH] = FLOOR_VIEW;
const NS = 'http://www.w3.org/2000/svg';
const HOME = () => ({ x: 0, y: 0, z: 1 });

/** The floor from above. The robot moves between reports from its own clock, so it glides at any refresh rate. */
export function Track({ fig, children }: { fig: Figure; children?: ReactNode }) {
  const text = useText();
  const { track, body } = useWs((w) => w.arena);
  const running = useSession((s) => s.running);
  const labels = useWs((w) => w.labels);
  const { lap, last, best, lost, goal } = useStore(score, (s) => s);
  const { box, cam, zoom, fit, by } = useCamera(HOME);
  const plate = useRef<HTMLDivElement>(null);
  const bot = useRef<SVGSVGElement>(null);
  const way = useRef<SVGGElement>(null);
  const time = useRef<HTMLElement>(null);
  const floor = useMemo(() => floorMarks(track), [track]);
  const robot = useMemo(() => botMarks(body), [body]);
  const t = TRACKS[track];

  /** Puts the robot, its beams and the clock where the playhead is. */
  const show = useCallback(() => {
    const b = bot.current, p = plate.current;
    if (!b || !p) return;
    const s = pose();
    const u = p.clientWidth / VW;
    b.style.transform = `translate(${((s.x * CM - FLOOR_VIEW[0] - BOT) * u).toFixed(2)}px, ${((s.y * CM - FLOOR_VIEW[1] - BOT) * u).toFixed(2)}px) rotate(${s.a.toFixed(4)}rad)`;
    b.querySelectorAll<SVGElement>('.beam').forEach((e, i) => { e.style.transform = `rotate(${[0, -90, 90][i]}deg) scaleX(${(s.dist[i] * CM).toFixed(1)})`; });
    b.querySelectorAll<SVGElement>('.eye').forEach((e, i) => { e.style.opacity = s.sensors[i].toFixed(2); });
    if (time.current) time.current.textContent = fix(s.time, 2);
  }, []);
  const ink = useCallback((s: Stroke) => { const e = document.createElementNS(NS, 'path'); e.setAttribute('class', `b${s.band}`); e.setAttribute('d', s.d); if (s.lap < score.get().lap && !score.get().goal) e.classList.add('old'); return e; }, []);

  useEffect(() => {
    if (run.track !== track) rewind(track);
    way.current!.replaceChildren(...run.way.map(ink));
    show();
  }, [track, ink, show]);
  useEffect(show, [show, body]);
  useEffect(() => { const o = new ResizeObserver(show); o.observe(plate.current!); return () => o.disconnect(); }, [show]);

  useEffect(() => {
    if (!running) return;
    let raf = 0, then = performance.now();
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const dt = Math.min(100, now - then);
      then = now;
      const hw = hwNow();
      const g = way.current!;
      if (hw.world && hw.ms !== run.shots[run.shots.length - 1].ms) {
        const what = take(hw.world as ArenaView, hw.ms);
        if (what === 'cleared') g.replaceChildren(...run.way.map(ink));
        else if (what === 'new') { g.append(ink(run.way[run.way.length - 1])); while (g.childElementCount > run.way.length) g.firstElementChild!.remove(); }
        else if (what === 'grown') g.lastElementChild?.setAttribute('d', run.way[run.way.length - 1].d);
      }
      // Play a little behind the newest report, easing out any drift between the two clocks.
      const aim = run.shots[run.shots.length - 1].ms - 45;
      run.clock = Math.abs(aim - run.clock) > 250 ? aim : run.clock + dt + (aim - run.clock) * 0.08;
      show();
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [running, show, ink]);

  // Laps, a goal and a lost line are worth a sound. A lost line also earns a remark.
  const [note, setNote] = useState<{ n: number; record: boolean } | null>(null);
  useEffect(() => {
    let old = score.get();
    return score.sub(() => {
      const s = score.get();
      if (s.lap > old.lap) {
        play('done');
        if (!s.goal) for (const e of way.current?.children ?? []) e.classList.add('old');
        setNote({ n: s.lap, record: s.lap > 1 && s.last < old.best });
      }
      if (s.fresh) setNote(null);
      if (s.lost && !old.lost) { play('error'); tease('lost', RACE.lost); }
      old = s;
    });
  }, []);
  useEffect(() => {
    drawing.current = () => {
      const w = ws.get();
      const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' as const : 'light' as const;
      const draw = (m: Parameters<typeof marksMarkup>[0]) => marksMarkup(m, theme, w.pcb, w.wobble / 100, 'sans-serif');
      const s = pose();
      const color = ['blue.l', 'orange.l', 'red.l'].map((c) => paintHex(c, theme, w.pcb));
      return {
        svg: `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${draw(floorMarks(w.arena.track))}<g stroke-width="3.4">${run.way.map((p) => `<path d="${p.d}" stroke="${color[p.band]}"${p.lap < score.get().lap && !score.get().goal ? ' opacity=".4"' : ''}/>`).join('')}</g><g transform="translate(${s.x * CM} ${s.y * CM}) rotate(${(s.a * 180) / Math.PI})">${draw(botMarks(w.arena.body))}</g></g>`,
        box: [...FLOOR_VIEW] as [number, number, number, number], reads: live.get().sim.read, count: `${benchOf(w, fig).placed.length}/${Object.keys(fig.board.parts).length}`,
      };
    };
    return () => { drawing.current = null; };
  }, [fig]);

  const state = goal ? fill(RACE.goal, { t: fix(last, 2) }) : lost ? RACE.off : running ? fill(RACE.running, { n: lap + 1 }) : RACE.waiting;
  return (
    <div ref={box} className="stage floor" role="group" tabIndex={0} aria-label={text(fill(RACE.picture, { name: RACE.tracks[track], state }))} data-labels={labels || undefined}>
      <div ref={cam} className="cam">
        <div ref={plate} className="plate" style={{ '--vw': VW, '--vh': VH } as CSSProperties}>
          <Ink marks={floor} view={FLOOR_VIEW} frame={FLOOR_VIEW} />
          <svg className="ink way" viewBox={FLOOR_VIEW.join(' ')} fill="none" aria-hidden="true"><g ref={way} /></svg>
          <svg ref={bot} className="bot" viewBox={`${-BOT} ${-BOT} ${BOT * 2} ${BOT * 2}`} style={{ width: `${((BOT * 2) / VW) * 100}%` }} fill="none" aria-hidden="true">
            {t.walls.length > 0 && running && [0, 1, 2].map((i) => <path key={i} className="beam" d="M0 0H1" />)}
            <InkG marks={robot} />
            {!t.walls.length && eyes(body).map(([x, y], i) => <circle key={i} className="eye" cx={x} cy={y} r="2.3" />)}
          </svg>
        </div>
      </div>
      <dl className="clock">
        <div><dt><T t={RACE.time} /></dt><dd><b ref={time as React.RefObject<HTMLElement>}>0.00</b> <T t={RACE.sec} /></dd></div>
        {lap > 0 && !goal && <div><dt><T t={RACE.last} /></dt><dd>{fix(last, 2)}</dd></div>}
        {lap > 1 && !goal && <div><dt><T t={RACE.best} /></dt><dd>{fix(best, 2)}</dd></div>}
      </dl>
      <p className="cry" role="status" data-s={lost ? 'bad' : undefined}>
        {goal ? <span><T t={state} /></span> : lost ? <span><T t={RACE.off} /></span> : note ? <span key={note.n}><T t={fill(note.record ? RACE.record : RACE.lapDone, { n: note.n, t: fix(last, 2) })} /></span> : null}
      </p>
      <Zoom zoom={zoom} fit={fit} by={by} />
      {children}
    </div>
  );
}
