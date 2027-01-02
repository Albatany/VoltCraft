'use client';
import { useEffect, useMemo } from 'react';
import type { Figure } from '@/lib/curriculum/types';
import { fill, type L10n } from '@/lib/i18n/types';
import { calm } from '@/lib/calm';
import { pinName } from '@/lib/chips';
import { insert, kindsOn, linesOf, pinsOn, snippet, type Use } from '@/lib/v2/pins';
import { PINMAP } from '@/lib/v2/pinmap';
import { useV2, v2 } from '@/lib/v2/store';
import { V2 } from '@/lib/v2/text';
import { edit } from '@/lib/workbench/bench';
import { speaksPython, toast, useSession } from '@/lib/workbench/state';
import { hideSheet } from '../shell/Sheet';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import '@/app/v2.css';

export interface LinkProps { fig: Figure; code: string; /** The code belongs to a fault and cannot be changed. */ locked: boolean; onLine: (line: number) => void }
/** What was tapped on the board, and the pins behind it. */
export interface Tapped { name: L10n; pins: readonly number[]; use: Use; /** Print of the first pin. */ pin: string }
/** Pins of the line under the caret, and what hangs on them. */
export interface Led { pin: string; to: L10n | null }
const list = (all: readonly L10n[]): L10n => { const one = all.filter((x, i) => all.findIndex((y) => y.en === x.en) === i); return { id: one.map((x) => x.id).join(', '), en: one.map((x) => x.en).join(', ') }; };
/** Long enough to put the phone's code panel away and look at the board. */
const STAY = 7000;

/** Follows the caret to the board, and a tap on the board to the code. */
export function Bridge({ fig, code, locked, onLine, tapped, led }: LinkProps & { tapped: Tapped | null; led: readonly Led[] }) {
  const words = PINMAP[fig.id]?.words;
  useEffect(() => {
    const deck = document.getElementById('deck-code');
    if (!deck) return;
    let gone: ReturnType<typeof setTimeout> | undefined;
    const aim = (pins: readonly number[], kinds: readonly string[] = []) => { const was = v2.get(); if (pins.join() !== was.pins.join() || kinds.join() !== was.kinds.join()) v2.set({ pins, kinds }); };
    const look = () => {
      const t = document.activeElement;
      if (!(t instanceof HTMLTextAreaElement) || !t.closest('#deck-code .editor')) return;
      clearTimeout(gone);
      const line = t.value.slice(0, t.selectionStart).split('\n').length - 1;
      aim(pinsOn(t.value, line, fig.mcu, words), kindsOn(t.value, line, fig.mcu));
    };
    const leave = () => { clearTimeout(gone); gone = setTimeout(() => aim([]), STAY); };
    const on = ['focusin', 'click', 'keyup', 'input'] as const;
    on.forEach((e) => deck.addEventListener(e, look));
    deck.addEventListener('focusout', leave);
    document.addEventListener('selectionchange', look);
    return () => { clearTimeout(gone); on.forEach((e) => deck.removeEventListener(e, look)); deck.removeEventListener('focusout', leave); document.removeEventListener('selectionchange', look); aim([]); };
  }, [fig, words]);

  const lines = useMemo(() => (tapped ? linesOf(code, tapped.pins, fig.mcu, words) : []), [code, tapped, fig, words]);
  useEffect(() => { v2.set({ lit: lines }); return () => v2.set({ lit: [] }); }, [lines]);
  const row = (say: L10n, button?: React.ReactNode) => <p className="v2-link" data-idle={button ? undefined : ''}><span><T t={say} /></span>{button}</p>;
  if (led.length) {
    const names = [...new Set(led.map((l) => l.pin))].join(', '), to = led.flatMap((l) => l.to ?? []);
    const look = () => { hideSheet('decks'); document.querySelector('.stage')?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); };
    return row(to.length ? fill(V2.pins.leads, { pin: names, part: list(to) }) : fill(V2.pins.open, { pin: names }), <button type="button" className="btn" onClick={look}><Icon n="search" size={18} /><T t={V2.pins.board} /></button>);
  }
  if (tapped?.pins.length) {
    const [g] = tapped.pins, { use, pin } = tapped, say = { part: tapped.name, pin };
    if (lines.length) return row(fill(V2.pins.used, { ...say, n: lines.slice(0, 5).map((l) => l + 1).join(', ') }), <button type="button" className="btn" onClick={() => onLine(lines[0] + 1)}><Icon n="code" size={18} /><T t={V2.pins.show} /></button>);
    const next = locked || speaksPython(fig) ? null : insert(code, fig.mcu, g, use);
    if (next) return row(fill(V2.pins.idle, say), <button type="button" className="btn" onClick={() => { edit(fig, next.code); toast(fill(V2.pins.added, say), { undo: () => edit(fig, code) }); onLine(next.line + 1); }}><Icon n="plus" size={18} /><span><T t={V2.pins.add} /> <code>{snippet(fig.mcu, g, use)}</code></span></button>);
  }
  return row(V2.pins.hint);
}
/** On a device the map of its pins knows which part hangs where. */
export default function FigureLink(p: LinkProps) {
  const { fig } = p, sel = useSession((s) => s.sel);
  const tapped = useMemo((): Tapped | null => {
    const hits = sel ? Object.entries(PINMAP[fig.id]?.pins ?? {}).filter(([, s]) => s.at[0] === sel || s.to.includes(sel)) : [];
    return hits.length && sel ? { name: fig.parts[sel].name, pins: hits.map(([g]) => Number(g)), use: hits[0][1].use, pin: pinName(fig.mcu === 'uno' ? 'uno' : 'esp32', Number(hits[0][0])) } : null;
  }, [fig, sel]);
  const pins = useV2((s) => s.pins), kinds = useV2((s) => s.kinds), map = PINMAP[fig.id]?.pins;
  const led = useMemo(() => pins.flatMap((g): Led[] => { const s = map?.[g]; if (!s) return []; const meant = s.to.filter((t) => kinds.includes(t)), to = meant.length ? meant : s.to; return to.length ? to.map((t) => ({ pin: s.name, to: fig.parts[t].name })) : [{ pin: s.name, to: null }]; }), [pins, kinds, map, fig]);
  return map ? <Bridge {...p} tapped={tapped} led={led} /> : null;
}
