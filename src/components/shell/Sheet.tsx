'use client';
import { useRef, type PointerEvent, type ReactNode } from 'react';
import type { L10n } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { store, useStore } from '@/lib/store';
import { useText } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';

/** Which panel is up on a small screen. */
export const sheets = store<{ open: string | null }>({ open: null });
export const useSheet = (id: string) => useStore(sheets, (s) => s.open === id);
const el = (id: string) => document.getElementById(id);
/** True where panels slide up instead of standing in the page. */
const slides = (d: HTMLElement) => getComputedStyle(d).position === 'fixed';
/** Opens a panel. In the page it only comes into view. */
export function showSheet(id: string) {
  const d = el(id);
  if (!d) return;
  if (slides(d)) { if (!d.matches(':popover-open')) d.showPopover(); return; }
  const r = d.getBoundingClientRect();
  if (r.top > innerHeight * 0.72 || r.bottom < 60) d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}
export function hideSheet(id: string | null = sheets.get().open) { const d = id && el(id); if (d && d.matches(':popover-open')) d.hidePopover(); }
/** Puts the panel away first and does the rest once that is on screen, because on a slow phone both together feel like a tap that was missed. */
export function hideThen(id: string, f: () => void) { hideSheet(id); requestAnimationFrame(() => setTimeout(f)); }
export const flipSheet = (id: string) => { if (sheets.get().open === id) hideSheet(id); else showSheet(id); };

/** Handle and title of a panel. Pulling it down puts the panel away. */
export function SheetHead({ id, title }: { id: string; title: L10n }) {
  const text = useText();
  const from = useRef<number | null>(null);
  const move = (e: PointerEvent, end: boolean) => {
    const d = el(id);
    if (from.current === null || !d) return;
    const dy = Math.max(0, e.clientY - from.current);
    d.style.transition = end ? '' : 'none';
    d.style.translate = end ? '' : `0 ${dy}px`;
    if (end) { from.current = null; if (dy > 70) hideSheet(id); }
  };
  return (
    <header className="sheet-head" onPointerDown={(e) => { if ((e.target as Element).closest('button')) return; from.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => move(e, false)} onPointerUp={(e) => move(e, true)} onPointerCancel={(e) => move(e, true)}>
      <h2><T t={title} /></h2>
      <button type="button" className="btn quiet square" aria-label={text(UI.close)} onClick={() => hideSheet(id)}><Icon n="close" /></button>
    </header>
  );
}
/** A panel that stands in the page on a wide screen and slides up from the bottom on a small one. It stays the same element, so nothing typed into it gets lost. */
export function Sheet({ id, title, className = '', children }: { id: string; title: L10n; className?: string; children: ReactNode }) {
  const text = useText();
  return (
    <div id={id} className={`sheet ${className}`} popover="auto" role="region" aria-label={text(title)} onToggle={(e) => { if (e.target !== e.currentTarget) return; sheets.set((s) => ({ open: e.newState === 'open' ? id : s.open === id ? null : s.open })); }}>
      <SheetHead id={id} title={title} />
      {children}
    </div>
  );
}
