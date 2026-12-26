'use client';
import { useRef, type KeyboardEvent } from 'react';
import { UI } from '@/lib/i18n/ui';
import type { Space } from '@/lib/solid/space';
import { useText } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';

const Q = Math.PI / 2;
/** From above, from the front, from the right, then back to the corner everybody starts from. */
const SIDES = [{ yaw: 0, pitch: Q, name: UI.fromTop }, { yaw: 0, pitch: 0.16, name: UI.fromFront }, { yaw: Q, pitch: 0.16, name: UI.fromSide }] as const;

/** Buttons for a stage in 3D. Everything they do also works with two fingers. */
export function Views({ space, home }: { space: () => Space | null; home: () => void }) {
  const text = useText();
  const at = useRef(0);
  const next = () => {
    const s = space();
    if (!s) return;
    const side = SIDES[at.current];
    at.current = (at.current + 1) % (SIDES.length + 1);
    if (side) s.look(side.yaw, side.pitch); else { at.current = 0; home(); }
  };
  return (
    <div className="zoom">
      <button type="button" onClick={() => space()?.by(1 / 1.35)} aria-label={text(UI.zoomOut)} title={text(UI.zoomOut)}><Icon n="minus" /></button>
      <button type="button" onClick={() => { at.current = 0; home(); }} aria-label={text(UI.fitLong)} title={text(UI.fitLong)}><Icon n="fit" /><span><T t={UI.fit} /></span></button>
      <button type="button" onClick={() => space()?.by(1.35)} aria-label={text(UI.zoomIn)} title={text(UI.zoomIn)}><Icon n="plus" /></button>
      <button type="button" className="side" onClick={next} aria-label={`${text(UI.otherSide)}, ${text(UI.otherSideLong)}`} title={text(UI.otherSideLong)}><Icon n="cube" /><span><T t={UI.otherSide} /></span></button>
    </div>
  );
}
/** Arrow keys turn the scene, or slide it with Shift. Plus and minus zoom, zero shows all of it. */
export function turnKeys(e: KeyboardEvent, s: Space | null, home: () => void): boolean {
  if (!s || e.ctrlKey || e.metaKey || e.altKey) return false;
  const d = Math.PI / 12, step = 48, slide = e.shiftKey;
  const go: Record<string, () => void> = {
    ArrowLeft: () => (slide ? s.pan(step, 0) : s.turnBy(d)), ArrowRight: () => (slide ? s.pan(-step, 0) : s.turnBy(-d)), ArrowUp: () => (slide ? s.pan(0, step) : s.turnBy(0, d)), ArrowDown: () => (slide ? s.pan(0, -step) : s.turnBy(0, -d)),
    '+': () => s.by(1.25), '=': () => s.by(1.25), '-': () => s.by(0.8), 0: home,
  };
  const f = go[e.key];
  if (!f) return false;
  e.preventDefault();
  f();
  return true;
}
