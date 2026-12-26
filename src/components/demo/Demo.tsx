'use client';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentType, type CSSProperties, type LazyExoticComponent, type ReactNode } from 'react';
import { GUIDE } from '@/lib/i18n/guide';
import { type L10n } from '@/lib/i18n/types';
import { useText } from '@/lib/workbench/state';
import { Say } from '../pages/Say';
import { T } from '../ui/T';
import { Icon } from '../ui/Icon';
import { Hand } from './Hand';
import { lengthOf, nowAt, SCRIPTS, type DemoId, type Now, type Script } from './script';
import '@/app/demo.css';

export interface SceneProps { id: DemoId; now: Now; data?: unknown }
type Lazy = LazyExoticComponent<ComponentType<SceneProps>>;
const [Uno, Bench, Race]: Lazy[] = [lazy(() => import('./Uno')), lazy(() => import('./Bench')), lazy(() => import('./Race'))];
const SCENES: Partial<Record<DemoId, Lazy>> = { uno: Uno, first: Bench, turn: Bench, wire: Bench, burnt: Bench, easy: Bench, letters: Bench, arena: Race };

const CALM = '(prefers-reduced-motion: reduce)';
const calm = {
  sub: (f: () => void) => { const m = matchMedia(CALM); m.addEventListener('change', f); return () => m.removeEventListener('change', f); },
  now: () => matchMedia(CALM).matches,
};
export interface Step { name: L10n; text: L10n }

/**
 * One drawing that acts out the steps listed beside it. It plays while it is in view and stops on request.
 * People who asked for less motion get the finished picture of each step instead.
 */
export function Demo({ id, steps, label, data, wide, poster, children }: { id: DemoId; steps: readonly Step[]; label: L10n; data?: unknown; wide?: boolean; /** Shown when scripts are off. */ poster?: ReactNode; /** A drawing that needs no scene of its own. */ children?: ReactNode }) {
  const script: Script = SCRIPTS[id];
  const text = useText();
  const view = useRef<HTMLDivElement>(null);
  const less = useSyncExternalStore(calm.sub, calm.now, () => true);
  const [at, setAt] = useState({ step: 0, beat: 0 });
  const [wish, setWish] = useState<boolean | null>(null);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const wants = wish ?? !less;
  const playing = wants && seen && near;
  useEffect(() => {
    const e = view.current!;
    // The scene is only there while somebody is close, because a phone can draw just a few 3D stages at once.
    const a = new IntersectionObserver(([x]) => setNear(x.isIntersecting), { rootMargin: '600px 0px' });
    const b = new IntersectionObserver(([x]) => setSeen(x.isIntersecting), { threshold: 0.4 });
    a.observe(e);
    b.observe(e);
    return () => { a.disconnect(); b.disconnect(); };
  }, []);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setAt(({ step, beat }) => (beat + 1 < script[step].length ? { step, beat: beat + 1 } : { step: (step + 1) % script.length, beat: 0 })), script[at.step][at.beat].ms);
    return () => clearTimeout(t);
  }, [playing, at, script]);
  const still = less && wish === null;
  const beat = still ? script[at.step].length - 1 : at.beat;
  const now = useMemo(() => nowAt(script, at.step, beat, playing, still), [script, at.step, beat, playing, still]);
  const Scene = SCENES[id];
  return (
    <div className="demo" data-demo={id} data-step={at.step} data-wide={wide || undefined}>
      <div ref={view} className="demo-view">
        <div className="demo-stage" role="img" aria-label={text(label)} style={{ '--ms': `${now.ms}ms` } as CSSProperties}>
          <div className="demo-scene" aria-hidden="true">
            {children}
            {near && Scene && <Suspense fallback={null}><Scene id={id} now={now} data={data} /><Hand now={now} /></Suspense>}
            {poster && <noscript>{poster}</noscript>}
          </div>
        </div>
        <div className="demo-bar">
          <button type="button" className="btn quiet square" aria-label={text(wants ? GUIDE.demo.pause : GUIDE.demo.play)} title={text(wants ? GUIDE.demo.pause : GUIDE.demo.play)} onClick={() => setWish(!wants)}><Icon n={wants ? 'pause' : 'play'} /></button>
          <div className="demo-track" aria-hidden="true" data-run={playing || undefined}>
            {script.map((s, i) => <i key={i} data-s={i < at.step ? 'past' : i === at.step ? 'now' : undefined} style={{ '--long': `${lengthOf(s)}ms` } as CSSProperties}><b key={i === at.step ? `${at.step}${wants}` : 'x'} /></i>)}
          </div>
        </div>
      </div>
      <ol className="demo-steps">
        {steps.map((s, i) => (
          <li key={i} aria-current={i === at.step ? 'step' : undefined}>
            <h3><button type="button" onClick={() => { setAt({ step: i, beat: 0 }); if (!less) setWish(true); }}><b className="ball"><span className="vh"><T t={GUIDE.demo.step} /> </span>{i + 1}</b><span><Say t={s.name} /></span></button></h3>
            <p><Say t={s.text} /></p>
          </li>
        ))}
      </ol>
    </div>
  );
}
