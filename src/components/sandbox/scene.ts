'use client';
import { useEffect, useMemo, useRef } from 'react';
import { box, take, takeBoard } from '@/lib/sandbox/session';
import type { BenchScene } from '@/lib/solid/bench';
import { store } from '@/lib/store';
import { hideSheet } from '../shell/Sheet';

/** The table on screen, for the shelves and buttons around it. `flat` is set on devices without 3D. */
export const table = store<{ scene: BenchScene | null; flat: boolean }>({ scene: null, flat: false });
/** A part on its way from the shelf to the table. */
export const pull = store<{ at: { id: string; x: number; y: number; over: boolean } | null }>({ at: null });
/** Milliseconds a finger rests on a card before it picks the part up instead of scrolling. */
const HOLD = 240;

/** Lets a card be tapped, or pulled out of its shelf and dropped on the table. */
export function usePull(id: string, tap: () => void) {
  const skip = useRef(false), last = useRef(tap);
  useEffect(() => { last.current = tap; });
  return useMemo(() => ({
    onClick: () => { if (skip.current) { skip.current = false; return; } last.current(); },
    onContextMenu: (e: React.MouseEvent) => { if (pull.get().at || (e.nativeEvent as PointerEvent).pointerType === 'touch') e.preventDefault(); },
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      const el = e.currentTarget, mine = e.pointerId, finger = e.pointerType !== 'mouse', from = [e.clientX, e.clientY] as const;
      if (e.button || pull.get().at) return;
      skip.current = false;
      let on = false, timer: ReturnType<typeof setTimeout> | undefined;
      const go = (x: number, y: number) => {
        const { scene } = table.get(), r = scene?.el.getBoundingClientRect();
        const over = !!r && x > r.left && x < r.right && y > r.top && y < r.bottom;
        if (over) scene!.bring(x - r!.left, y - r!.top, finger); else scene?.away();
        pull.set({ at: { id, x, y, over } });
      };
      const start = (x: number, y: number) => {
        if (!table.get().scene) return;
        if (id === 'slab') takeBoard(30); else take(id);
        if (!box.get().tool) { off(); return; }
        on = skip.current = true;
        try { el.setPointerCapture(mine); } catch { /* the finger already left */ }
        document.documentElement.dataset.pull = '';
        navigator.vibrate?.(10);
        go(x, y);
      };
      const move = (q: PointerEvent) => {
        if (q.pointerId !== mine) return;
        const [dx, dy] = [q.clientX - from[0], q.clientY - from[1]];
        if (on) { go(q.clientX, q.clientY); return; }
        // A finger that slides sideways pulls the card out, one that slides up or down scrolls the shelf.
        if (finger ? Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.6 : Math.hypot(dx, dy) > 5) start(q.clientX, q.clientY); else if (finger && Math.hypot(dx, dy) > 9) off();
      };
      const up = (q: PointerEvent) => {
        if (q.pointerId !== mine) return;
        const { at } = pull.get();
        off();
        const landed = on && q.type === 'pointerup' && at?.over && table.get().scene?.letGo() === true;
        if (on && !landed && box.get().tool?.id !== 'wire') box.set({ tool: null });
        // Once it is on the table the shelf has done its job, as after a tap.
        if (landed) hideSheet('parts');
        // The click that follows a drag belongs to the drag.
        if (on) setTimeout(() => { skip.current = false; }, 80);
      };
      const hush = (q: TouchEvent) => { if (on) q.preventDefault(); };
      const off = () => {
        clearTimeout(timer);
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); el.removeEventListener('touchmove', hush);
        delete document.documentElement.dataset.pull;
        pull.set({ at: null });
      };
      if (finger) timer = setTimeout(() => start(from[0], from[1]), HOLD);
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); el.addEventListener('touchmove', hush, { passive: false });
    },
  }), [id]);
}
