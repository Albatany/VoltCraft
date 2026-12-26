'use client';
import type { Figure } from '@/lib/curriculum/types';
import { RACE } from '@/lib/i18n/box';
import { useStore } from '@/lib/store';
import { useSession, useWs } from '@/lib/workbench/state';
import { FigureActions } from '../bench/Actions';
import { Albatany } from '../albatany/Albatany';
import { FigureGuide } from '../bench/Coach';
import { Extras } from '../bench/Extras';
import { Sheet } from '../shell/Sheet';
import { UI } from '@/lib/i18n/ui';
import { Stage } from '../bench/Stage3';
import { Course, Dash, Panel } from './Race';
import { score } from './run';
import { Track } from './Track';
import '@/app/arena.css';

/** What to try next on the track. */
function RaceGuide() {
  const { track, mode } = useWs((w) => w.arena);
  const running = useSession((s) => s.running);
  const { goal, lost } = useStore(score, (s) => s);
  const [id, t] = goal ? ['goal', RACE.coach.goal] as const : lost ? ['lost', RACE.lost] as const : !running ? ['go', RACE.coach.go] as const : mode === 'code' ? ['code', RACE.coach.code] as const : track === 'maze' ? ['maze', RACE.coach.maze] as const : ['tune', RACE.coach.tune] as const;
  return <Albatany hints={[{ id: `race.${id}`, mood: goal ? 'good' : lost ? 'bad' : 'think', text: t }]} />;
}
/** A floor to race on, and the robot itself to take apart. */
export default function Arena({ fig }: { fig: Figure }) {
  const race = useSession((s) => s.arena === 'track');
  return (
    <>
      <div className="bench ring">
        <div className="mid"><Course fig={fig} />{race ? <><Track fig={fig}><RaceGuide /></Track><Dash /></> : <Stage fig={fig}><FigureGuide fig={fig} /></Stage>}</div>
        <Sheet id="tools" title={UI.dTools} className="gear">{race ? <Panel fig={fig} /> : <FigureActions fig={fig} />}<Extras /></Sheet>
      </div>
    </>
  );
}
