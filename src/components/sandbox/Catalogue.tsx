'use client';
import { memo } from 'react';
import { BOX } from '@/lib/i18n/box';
import { autoBoard, autoPlace, take, useBox } from '@/lib/sandbox/session';
import { useStore } from '@/lib/store';
import { hideThen } from '../shell/Sheet';
import { T } from '../ui/T';
import { pull, usePull } from './scene';
import { nameOf, plainOf, Shelf } from './Shelf';
import { Thumb } from './Thumb';

/** One tap puts it on the table, pulling it out puts it where you like. */
export const Card = memo(function Card({ id, brief }: { id: string; brief?: boolean }) {
  const held = useBox((b) => (b.tool?.id === 'place' && !b.tool.part ? b.tool.kind : b.tool?.id === 'wire' ? 'wire' : b.tool?.id === 'board' && !b.tool.n ? 'slab' : '') === id);
  const hands = usePull(id, () => hideThen('parts', () => { if (id === 'slab') autoBoard(30); else if (id === 'wire') take('wire'); else autoPlace(id); }));
  return <button type="button" className="good" aria-pressed={held} {...hands}><Thumb id={id} /><b><T t={nameOf(id)} /></b>{!brief && <span><T t={plainOf(id)} /></span>}</button>;
});
/** The part under the finger until it reaches the table, where the real one takes over. */
export function Pulled() {
  const at = useStore(pull, (p) => p.at);
  if (!at || at.over) return null;
  return <div className="pulled" style={{ transform: `translate(${at.x}px, ${at.y}px)` }}><Thumb id={at.id} /><b><T t={BOX.dragging} /></b></div>;
}
const card = (id: string) => <Card id={id} />;
/** Everything there is to build with. */
export const Catalogue = () => <Shelf table card={card} />;
