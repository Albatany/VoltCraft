'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

const MAX = 4;
interface View { x: number; y: number; z: number }

/**
 * Pan and zoom for a drawing. Works with a mouse, a pen, two fingers, ctrl + wheel and the keyboard.
 * One finger still scrolls the page until the drawing is zoomed in.
 */
export function useCamera(home: () => View, drawing = false) {
  const box = useRef<HTMLDivElement>(null);
  const cam = useRef<HTMLDivElement>(null);
  const v = useRef<View>({ x: 0, y: 0, z: 1 });
  const base = useRef(home);
  const held = useRef(drawing);
  const [zoom, setZoom] = useState(1);
  useEffect(() => { base.current = home; held.current = drawing; });

  const put = useCallback((x: number, y: number, z: number, glide = false) => {
    const b = box.current, c = cam.current;
    if (!b || !c) return;
    const h = base.current();
    const low = Math.min(1, h.z);
    const k = Math.max(low, Math.min(MAX, z));
    if (k <= low + 0.005) { x = h.x; y = h.y; } else {
      const [w, t] = [b.clientWidth, b.clientHeight];
      x = Math.max(w * 0.7 - w * k, Math.min(w * 0.3, x));
      y = Math.max(t * 0.7 - t * k, Math.min(t * 0.3, y));
    }
    v.current = { x, y, z: k };
    c.dataset.glide = String(glide);
    c.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${k.toFixed(4)})`;
    b.style.setProperty('--z', k.toFixed(4));
    b.dataset.zoomed = String(k > low + 0.02);
    setZoom(k);
  }, []);
  const fit = useCallback((glide = true) => { const h = base.current(); put(h.x, h.y, h.z, glide); }, [put]);
  const by = useCallback((f: number, cx?: number, cy?: number, glide = true) => {
    const b = box.current;
    if (!b) return;
    const { x, y, z } = v.current;
    const [px, py] = [cx ?? b.clientWidth / 2, cy ?? b.clientHeight / 2];
    const k = Math.max(Math.min(1, base.current().z), Math.min(MAX, z * f));
    put(px - ((px - x) * k) / z, py - ((py - y) * k) / z, k, glide);
  }, [put]);

  useEffect(() => {
    const b = box.current!;
    const at = (e: { clientX: number; clientY: number }) => { const r = b.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
    const busy = (on: boolean) => { b.dataset.moving = String(on); };
    let from: { x: number; y: number; vx: number; vy: number } | null = null;
    let slid = false;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      by(Math.exp(-e.deltaY * 0.008), ...at(e), false);
    };
    const down = (e: PointerEvent) => {
      slid = false;
      if (e.pointerType === 'touch' || e.button !== 0 || held.current || (e.target as Element).closest('button, input, a')) return;
      from = { x: e.clientX, y: e.clientY, vx: v.current.x, vy: v.current.y };
    };
    const move = (e: PointerEvent) => {
      if (!from) return;
      const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
      if (!slid && Math.hypot(dx, dy) < 5) return;
      slid = true; busy(true);
      put(from.vx + dx, from.vy + dy, v.current.z);
    };
    const up = () => { from = null; busy(false); };
    /** A drag that ends on a part is not a tap on it. */
    const click = (e: MouseEvent) => { if (slid) { e.stopPropagation(); e.preventDefault(); slid = false; } };

    let pinch: { d: number; cx: number; cy: number; s: View } | null = null;
    const two = (t: TouchList) => { const [a, c] = [at(t[0]), at(t[1])]; return { d: Math.hypot(a[0] - c[0], a[1] - c[1]) || 1, cx: (a[0] + c[0]) / 2, cy: (a[1] + c[1]) / 2 }; };
    const start = (e: TouchEvent) => {
      slid = false;
      if (e.touches.length === 2) { pinch = { ...two(e.touches), s: { ...v.current } }; from = null; busy(true); }
      else if (e.touches.length === 1 && b.dataset.zoomed === 'true' && !held.current) from = { x: e.touches[0].clientX, y: e.touches[0].clientY, vx: v.current.x, vy: v.current.y };
    };
    const drag = (e: TouchEvent) => {
      if (pinch && e.touches.length === 2) {
        e.preventDefault();
        slid = true;
        const n = two(e.touches);
        const k = Math.max(Math.min(1, base.current().z), Math.min(MAX, (pinch.s.z * n.d) / pinch.d));
        put(n.cx - ((pinch.cx - pinch.s.x) * k) / pinch.s.z, n.cy - ((pinch.cy - pinch.s.y) * k) / pinch.s.z, k);
      } else if (from && e.touches.length === 1) {
        const [dx, dy] = [e.touches[0].clientX - from.x, e.touches[0].clientY - from.y];
        if (!slid && Math.hypot(dx, dy) < 7) return;
        e.preventDefault();
        slid = true; busy(true);
        put(from.vx + dx, from.vy + dy, v.current.z);
      }
    };
    const end = (e: TouchEvent) => { if (e.touches.length < 2) pinch = null; if (!e.touches.length) { from = null; busy(false); } };
    const key = (e: KeyboardEvent) => {
      if (e.target !== b || e.ctrlKey || e.metaKey || e.altKey) return;
      const { x, y, z } = v.current;
      const pan = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
      if (pan && b.dataset.zoomed === 'true') put(x + pan[0], y + pan[1], z, true);
      else if (e.key === '+' || e.key === '=') by(1.3);
      else if (e.key === '-') by(1 / 1.3);
      else if (e.key === '0') fit();
      else return;
      e.preventDefault();
    };
    b.addEventListener('wheel', wheel, { passive: false });
    b.addEventListener('pointerdown', down);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    b.addEventListener('click', click, true);
    b.addEventListener('touchstart', start, { passive: true });
    b.addEventListener('touchmove', drag, { passive: false });
    b.addEventListener('touchend', end);
    b.addEventListener('touchcancel', end);
    b.addEventListener('keydown', key);
    const size = new ResizeObserver(() => { if (b.dataset.zoomed !== 'true') fit(false); });
    size.observe(b);
    return () => {
      size.disconnect();
      b.removeEventListener('wheel', wheel); b.removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      b.removeEventListener('click', click, true);
      b.removeEventListener('touchstart', start); b.removeEventListener('touchmove', drag); b.removeEventListener('touchend', end); b.removeEventListener('touchcancel', end);
      b.removeEventListener('keydown', key);
    };
  }, [by, fit, put]);
  return { box, cam, zoom, fit, by };
}
