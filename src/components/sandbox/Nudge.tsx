'use client';
import { BOX } from '@/lib/i18n/box';
import { nudge } from '@/lib/sandbox/session';
import { session, useText } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { table } from './scene';

const WAYS = [['left', -1, 0], ['up', 0, -1], ['down', 0, 1], ['right', 1, 0]] as const;
/** Moves what is selected one hole to the side, the way it looks from where the visitor stands. */
export function push(dx: -1 | 0 | 1, dy: -1 | 0 | 1) {
  const { scene } = table.get(), { sel } = session.get();
  if (scene) scene.nudge(dx, dy); else if (sel) nudge(sel, dx, dy);
}
/** Four arrows for a move that is too small to drag. */
export function Nudge() {
  const text = useText();
  return <div className="nudge" role="group" aria-label={text(BOX.nudge)}>{WAYS.map(([id, dx, dy]) => <button key={id} type="button" data-way={id} aria-label={text(BOX.nudges[id])} title={text(BOX.nudges[id])} onClick={() => push(dx, dy)}><Icon n={id} size={18} /></button>)}</div>;
}
