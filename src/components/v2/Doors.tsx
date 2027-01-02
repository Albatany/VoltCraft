'use client';
import { fill } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { v2 } from '@/lib/v2/store';
import { progress, PUZZLE_COUNT, solvedCount, TOPICS } from '@/lib/v2/topics';
import { useWs } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import '@/app/doors.css';

/** The ways into the panels from the list beside the bench: search on top, the puzzles with the other modes, the certificate under the devices. */
export function FindDoor() {
  return <button type="button" className="v2-door" aria-keyshortcuts="Control+K" onClick={() => v2.set({ panel: 'find' })}><Icon n="search" size={17} /><span><T t={UI.findAny} /></span><kbd>Ctrl K</kbd></button>;
}
export function PuzzleDoor() {
  const n = useWs(solvedCount), on = useWs((w) => w.figure === 'sandbox' && w.aside !== undefined);
  return (
    <button type="button" className="v2-entry" aria-current={on ? 'true' : undefined} onClick={() => v2.set({ panel: 'puzzles' })}>
      <span className="no"><Icon n="puzzle" size={19} /></span><span className="name"><T t={UI.puzzles} /></span><span className="track"><T t={n ? fill(UI.puzzlesDone, { n, all: PUZZLE_COUNT }) : UI.puzzlesHint} /></span>
    </button>
  );
}
export function PaperDoor() {
  const n = useWs(progress);
  return (
    <button type="button" className="v2-pill" onClick={() => v2.set({ panel: 'paper' })}>
      <Icon n="award" size={22} /><span><b><T t={UI.paper} /></b><small><T t={fill(UI.paperDone, { n, all: TOPICS.length })} /></small></span>
      <i aria-hidden="true">{TOPICS.map((t, i) => <u key={t.id} data-on={i < n || undefined} />)}</i>
    </button>
  );
}
/** The same certificate, from a page that talks about the club. */
export const PaperButton = () => <button type="button" className="btn" onClick={() => v2.set({ panel: 'paper' })}><Icon n="award" /><T t={UI.paperSee} /></button>;
