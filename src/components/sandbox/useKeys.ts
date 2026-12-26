'use client';
import { useEffect } from 'react';
import { hits, typing, type KeyId } from '@/lib/keys';
import { box, cancel, copyPart, pastePart, redo, remove, take, turnIt, undo } from '@/lib/sandbox/session';
import { session } from '@/lib/workbench/state';
import { showSheet } from '../shell/Sheet';
import { push } from './Nudge';
import { table } from './scene';

const WAY: Readonly<Record<string, readonly [-1 | 0 | 1, -1 | 0 | 1]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const search = () => {
  showSheet('parts');
  const el = document.querySelector<HTMLInputElement>('.find input');
  // The sheet of a phone needs a moment before it can take the focus.
  requestAnimationFrame(() => el?.focus());
  return el !== null;
};
/** What a key does on the table. False leaves it to the browser. `stage` is true while the table itself has the focus. */
const DO: Partial<Record<KeyId, (e: Pick<KeyboardEvent, 'key'>, stage: boolean) => boolean>> = {
  undo: () => { const ok = box.get().past > 0; undo(); return ok; },
  redo: () => { const ok = box.get().future > 0; redo(); return ok; },
  remove: () => { const { sel } = session.get(); if (sel) remove(sel); return sel !== null; },
  // Marked text on the page is what somebody wants to copy then.
  copy: () => !getSelection()?.toString() && copyPart(),
  paste: pastePart,
  turn: () => { const on = box.get().tool !== null || session.get().sel !== null; if (on) turnIt(); return on; },
  cancel: () => { const { tool, pin } = box.get(), on = tool !== null || pin !== null || session.get().sel !== null; cancel(); return on; },
  search,
  wire: () => { take('wire'); table.get().scene?.travel(0, 0); return true; },
  move: (e) => {
    const { scene } = table.get(), { sel } = session.get(), way = WAY[e.key];
    if (box.get().tool) { scene?.travel(way[0], way[1]); return scene !== null; }
    if (!sel || /^wire/.test(sel)) return false;
    push(way[0], way[1]);
    return true;
  },
  pick: (_, stage) => { if (!stage) return false; table.get().scene?.act(); return true; },
};
/** Buttons and sliders keep the keys they need for themselves. */
const own = (el: Element | null, id: KeyId) => (id === 'move' && !!el?.matches('input, [role="tab"], summary')) || (id === 'pick' && !!el?.matches('button, a, input, summary'));
/** Does what a key means on the table, and says whether it meant anything. */
export function press(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>, el: Element | null, stage = false): boolean {
  const id = hits(e).find((k) => DO[k]);
  if (!id || typing(el) || own(el, id)) return false;
  return DO[id]!(e, stage);
}
/** The keyboard works wherever the focus is, except in a text or in a dialog. */
export function useKeys() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => { if (!e.defaultPrevented && !e.isComposing && !document.querySelector('dialog[open], [popover]:popover-open') && press(e, e.target as Element)) e.preventDefault(); };
    addEventListener('keydown', down);
    return () => removeEventListener('keydown', down);
  }, []);
}
