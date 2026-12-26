import { TRACKS, type ArenaView } from '@/lib/physics/arena';
import type { TrackId } from '@/lib/physics/robot';
import { CM } from '@/lib/render/arena';
import { store } from '@/lib/store';

export interface Shot extends ArenaView { ms: number }
/** One stroke of the path. The band says how far off the line the robot was: 0 on it, 1 drifting, 2 nearly gone. */
export interface Stroke { band: 0 | 1 | 2; lap: number; d: string; n: number }

/** What the floor remembers when the visitor looks away: where the robot stands and the way it came. */
export const run = { track: null as TrackId | null, shots: [] as Shot[], way: [] as Stroke[], clock: 0 };
export const score = store<{ lap: number; last: number; best: number; lost: boolean; goal: boolean; /** Not started yet. */ fresh: boolean }>({ lap: 0, last: 0, best: 0, lost: false, goal: false, fresh: true });

/** Path kept on screen, in strokes. Older ones make room. */
const KEEP = 420;
export function rewind(track: TrackId) {
  const { x, y, a } = TRACKS[track].start;
  Object.assign(run, { track, way: [], clock: 0, shots: [{ x, y, a, l: 0, r: 0, speed: 0, sensors: [0, 0, 0, 0, 0], dist: [0, 0, 0], time: 0, laps: [], lap: 0, best: null, error: 0, lost: false, goal: false, ms: 0 }] });
  score.set({ lap: 0, last: 0, best: 0, lost: false, goal: false, fresh: true });
}
const spot = (s: Pick<Shot, 'x' | 'y'>) => `${(s.x * CM).toFixed(1)} ${(s.y * CM).toFixed(1)}`;
/** Takes in one report from the robot. Returns what changed on the path. */
export function take(v: ArenaView, ms: number): 'same' | 'grown' | 'new' | 'cleared' {
  let last = run.shots[run.shots.length - 1];
  let out: ReturnType<typeof take> = 'same';
  // The robot's clock went back, so it was put on the start line again.
  if (ms < last.ms || score.get().fresh) { rewind(run.track!); last = run.shots[0]; out = 'cleared'; }
  const s: Shot = { ...v, ms };
  run.shots = [...run.shots.slice(-7), s];
  score.set({ lap: v.lap, last: v.laps[v.laps.length - 1] ?? 0, best: v.best ?? 0, lost: v.lost, goal: v.goal, fresh: false });
  if (Math.hypot(v.x - last.x, v.y - last.y) < 0.15) return out;
  const e = Math.abs(v.error);
  const band = e < 0.7 ? 0 : e < 1.5 ? 1 : 2;
  const end = run.way[run.way.length - 1];
  if (end && end.band === band && end.lap === v.lap && end.n < 70) { end.d += `L${spot(s)}`; end.n++; return out === 'cleared' ? out : 'grown'; }
  run.way.push({ band, lap: v.lap, n: 1, d: `M${spot(last)}L${spot(s)}` });
  if (run.way.length > KEEP) run.way.splice(0, run.way.length - KEEP);
  return out === 'cleared' ? out : 'new';
}
/** The robot's place at the playhead, between the two reports around it. */
export function pose(): Shot {
  const { shots, clock } = run;
  let i = shots.length - 1;
  while (i > 0 && shots[i - 1].ms > clock) i--;
  const b = shots[i], a = shots[Math.max(0, i - 1)];
  const k = b.ms > a.ms ? Math.max(0, Math.min(1, (clock - a.ms) / (b.ms - a.ms))) : 1;
  const mix = (p: number, q: number) => p + (q - p) * k;
  return { ...b, x: mix(a.x, b.x), y: mix(a.y, b.y), a: mix(a.a, b.a), time: b.time < a.time ? b.time : mix(a.time, b.time), dist: [mix(a.dist[0], b.dist[0]), mix(a.dist[1], b.dist[1]), mix(a.dist[2], b.dist[2])] };
}
