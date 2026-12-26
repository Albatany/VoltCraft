'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SHOTS } from '@/assets/guide';
import { uno } from '@/lib/curriculum/figures/uno';
import type { L10n } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { shapeBoard, type BoardShape } from '@/lib/solid/boards';
import { lookNow } from '@/lib/solid/look';
import { Model, type Shot } from '@/lib/solid/model';
import { Pic } from '../pages/Pic';
import { IronShape } from '../sandbox/pieces';
import { Icon, type IconName } from '../ui/Icon';
import { T } from '../ui/T';
import type { SceneProps } from './Demo';
import type { Now } from './script';

const BOARD = uno.board;
const SMD = Object.keys(BOARD.parts).filter((id) => BOARD.parts[id].lift === 'smd');
/** Placed by hand, in the order the bench hands them out. */
const HAND = Object.keys(BOARD.parts).filter((id) => BOARD.parts[id].lift !== 'smd');
const EMPTY: Shot = { placed: [], soldered: [], usb: false };
const GREEN = '#55e06a', AMBER = '#ffc22e';
/** Lights that come and go while a step plays. */
type Beat = 'none' | 'on' | 'flicker' | 'blink';

/** The Uno of the bench, being built by nobody. */
class Posed extends Model {
  private shot: Shot = EMPTY;
  private beat: Beat = 'none';
  private live = false;
  constructor(el: HTMLElement, canvas: HTMLCanvasElement, shape: BoardShape, font: string) {
    super(el, canvas, uno, shape, font, () => ({ l: 18, r: 18, t: 16, b: 58 }), lookNow, true);
    this.home(0);
  }
  protected read(): Shot {
    const { beat, live } = this, now = performance.now(), lit = beat !== 'none', odd = live && Math.floor(now / 90) % 3 === 0, high = !live || now % 1000 < 500;
    return { ...this.shot, glow: lit ? { ledOn: { hex: GREEN, level: 1 }, ...(beat === 'flicker' && odd ? { ledTx: { hex: AMBER, level: 1 } } : {}), ...(beat === 'blink' && high ? { ledL: { hex: AMBER, level: 1 } } : {}) } : undefined };
  }
  protected stir() { return this.live && (this.beat === 'flicker' || this.beat === 'blink'); }
  show(shot: Shot, beat: Beat, live: boolean, still: boolean) {
    const had = new Set(this.shot.placed);
    this.shot = { ...shot, fresh: still ? [] : shot.placed.filter((id) => !had.has(id)) };
    this.beat = beat;
    this.live = live;
    this.space.wake();
  }
}

const ACTS: readonly { id: string; icon: IconName; name: L10n }[] = [
  { id: 'smd', icon: 'smd', name: UI.mSmd }, { id: 'place', icon: 'place', name: UI.mPlace }, { id: 'solder', icon: 'solder', name: UI.mSolder }, { id: 'usb', icon: 'usb', name: UI.mUsb }, { id: 'upload', icon: 'upload', name: UI.mUpload }, { id: 'break', icon: 'break', name: UI.mBreak },
];
/** The action buttons, with the next step filled in as on the bench. */
function Acts({ now }: { now: Now }) {
  const row = useRef<HTMLDivElement>(null);
  const done = !('to' in now) && now.beat > 1;
  const next = Math.min(ACTS.length - 1, now.step + (done ? 1 : 0));
  useEffect(() => {
    const b = row.current!.children[next] as HTMLElement;
    row.current!.scrollTo({ left: b.offsetLeft - 60, behavior: 'smooth' });
  }, [next]);
  return <div ref={row} className="demo-acts">{ACTS.map((a, i) => <span key={a.id} className={`btn${i === next ? ' primary' : ''}`} data-spot={a.id}><Icon n={a.icon} size={18} /><T t={a.name} /></span>)}</div>;
}
export default function Scene({ now }: SceneProps) {
  const { step, beat, past, playing, still } = now;
  const el = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), tool = useRef<HTMLDivElement>(null);
  const [m, setM] = useState<Posed | null>(null);
  const [flat, setFlat] = useState(false);
  useEffect(() => {
    let mine: Posed | null = null, gone = false;
    const font = getComputedStyle(document.body).fontFamily;
    void Promise.all([shapeBoard(BOARD), document.fonts.ready]).then(([shape]) => { if (gone) return; try { mine = new Posed(el.current!, canvas.current!, shape, font); setM(mine); } catch { setFlat(true); } });
    return () => { gone = true; mine?.destroy(); };
  }, []);
  const placed = step > 1 ? HAND.length : step === 1 ? beat : 0, joined = step > 2 ? HAND.length : step === 2 ? Math.max(0, Math.min(HAND.length, beat - 1)) : 0;
  const smd = past(0, 2), usb = past(3, 1), burnt = past(5, 1);
  const shot = useMemo<Shot>(() => ({ placed: [...(smd ? SMD : []), ...HAND.slice(0, placed)], soldered: HAND.slice(0, joined), usb, alive: usb && !burnt, burnt: burnt ? 'mcu' : null }), [smd, placed, joined, usb, burnt]);
  const lamps: Beat = !usb || burnt ? 'none' : step === 4 && beat === 2 ? 'flicker' : past(4, 3) ? 'blink' : 'on';
  useEffect(() => m?.show(shot, lamps, playing, still), [m, shot, lamps, playing, still]);
  // The iron visits one joint of every part.
  const iron = step === 2 && beat >= 2 && beat < 2 + HAND.length - 1 ? HAND[beat - 2] : null;
  useEffect(() => {
    if (!m || !iron) return;
    const put = () => { const p = m.spot(iron, 0); if (!p || !tool.current) return; const [x, y] = m.space.screen(p); tool.current.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
    put();
    m.space.after.add(put);
    return () => void m.space.after.delete(put);
  }, [m, iron]);
  return (
    <>
      <div ref={el} className="demo-table">
        {flat ? <Pic {...SHOTS.uno} /> : <canvas ref={canvas} />}
        {iron && <div ref={tool} className="pinned-at"><svg className="iron" viewBox="-6 -96 110 104" width="110" height="104" aria-hidden="true"><IronShape /></svg></div>}
      </div>
      <Acts now={now} />
    </>
  );
}
