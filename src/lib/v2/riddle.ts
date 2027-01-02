import { play } from '../audio/engine';
import type { L10n } from '../i18n/types';
import { FIGURES, mcuOf, rig, saved } from '../sandbox/session';
import { store, useStore } from '../store';
import type { BenchSave } from '../storage/workspace';
import { stop } from '../workbench/bench';
import { langNow, live, MINE, replace, serial, session, withSketch, ws } from '../workbench/state';
import { comeBack } from './aside';
import { BOOTLOG, bootLoops } from './bootloop';
import { buzz } from './haptics';
import { puzzleOf, PUZZLES, type Puzzle } from './puzzles';
import { solvedOf } from './save';
import { v2 } from './store';

/** Hints read when the answer itself was asked for. */
export const ANSWER = 9;
export interface Riddle { /** Milliseconds on the clock. */ spent: number; /** What a meter would show. */ now: L10n; ok: boolean; /** How much of the time it has to work is over, from 0 to 1. */ share: number }
const QUIET: L10n = { id: '', en: '' };
export const riddle = store<Riddle>({ spent: 0, now: QUIET, ok: false, share: 0 });
export const useRiddle = <S,>(pick: (r: Riddle) => S) => useStore(riddle, pick);
export const puzzleNow = (): Puzzle | null => puzzleOf(ws.get().aside?.puzzle ?? '');

let memo: Record<string, number> = {}, good = 0, done = false, at = 0, kept = 0;
/** The sketch and the switches of a table with this puzzle on it. */
function benchFor(z: Puzzle, code: string | undefined): BenchSave {
  const old = ws.get().benches.sandbox, b: BenchSave = { placed: [], soldered: [], usb: false, uploaded: false, lab: {}, done: old?.done ?? [] };
  return code === undefined ? b : { ...b, ...withSketch(FIGURES[mcuOf(z.bench().parts)], b, MINE, code) };
}
/** Puts a puzzle on the table. Whatever was there waits beside it, also through a second puzzle. */
export function enter(id: string) {
  const z = puzzleOf(id), w = ws.get();
  if (!z) return;
  const own = w.aside ?? { sandbox: saved(), bench: w.benches.sandbox ?? null };
  forget();
  replace({ ...w, figure: 'sandbox', sandbox: z.bench(), benches: { ...w.benches, sandbox: benchFor(z, z.code?.(langNow())) }, aside: { puzzle: id, sandbox: own.sandbox, bench: own.bench, spent: 0, hints: 0 } });
  session.set({ deck: z.code ? 'code' : 'study' });
  v2.set({ won: null, panel: null });
  riddle.set({ spent: 0, now: QUIET, ok: false, share: 0 });
  play('snap');
}
function forget() { memo = {}; good = 0; done = false; at = performance.now(); kept = 0; }
/** Takes the puzzle away and brings the visitor's own build back. */
export function leave() {
  const w = ws.get(), own = comeBack(w);
  if (!own) return;
  forget();
  replace({ ...w, ...own });
  v2.set({ won: null, whisper: [] });
  play('lift');
}
export function hint() {
  const a = ws.get().aside;
  if (!a || a.hints >= 3) return;
  ws.set({ aside: { ...a, hints: a.hints + 1, spent: riddle.get().spent } });
  play('tick');
}
/** Puts the repaired circuit on the table. It counts as read, so there is no badge for it. */
export function reveal() {
  const z = puzzleNow(), w = ws.get(), a = w.aside;
  if (!z || !a) return;
  const was = z.bench(), code = z.code?.(langNow()), next = z.mend(was), old = new Map(was.parts.map((p) => [p.id, JSON.stringify(p)]));
  forget();
  replace({ ...w, sandbox: next, benches: { ...w.benches, sandbox: benchFor(z, code && (z.cure ? z.cure(code) : code)) }, aside: { ...a, hints: ANSWER, spent: riddle.get().spent } });
  // The bench opens again in a moment, and after that the changed parts come in with a small jump.
  setTimeout(() => session.set({ fresh: next.parts.filter((p) => old.get(p.id) !== JSON.stringify(p)).map((p) => p.id) }), 60);
  play('snap');
}
export const nextPuzzle = (id: string) => { const s = solvedOf(ws.get()), i = PUZZLES.findIndex((p) => p.id === id), rest = [...PUZZLES.slice(i + 1), ...PUZZLES.slice(0, i)]; return rest.find((p) => s[p.id] === undefined) ?? null; };

// The chip that cannot start --------------------------------------------------
let loops = 0, said = 0;
/** An ESP32 with IO12 held high takes the upload, and then never gets as far as the sketch. */
function watchBoot(now: number) {
  if (session.get().running && bootLoops(saved().parts)) { stop(); serial.set({ text: '' }); loops = 1; said = 0; play('error'); }
  if (!loops) return;
  if (!live.get().on || loops > 6 || !bootLoops(saved().parts)) { loops = 0; return; }
  if (now - said > 850) { said = now; loops++; serial.set((s) => ({ text: `${s.text}${s.text ? '\n' : ''}${BOOTLOG}` })); }
}

// Clock -----------------------------------------------------------------------
/** One look at the circuit, a few times a second. */
function beat() {
  const now = performance.now(), dt = Math.min(0.5, (now - at) / 1000), z = puzzleNow();
  at = now;
  if (!z || document.hidden) return;
  watchBoot(now);
  const running = session.get().running && rig.awake;
  if (!rig.usb || (z.code && !running && !rig.tripped)) memo = {};
  const s = z.look({ c: rig, running, dt, m: memo });
  good = s.ok ? good + dt : 0;
  const spent = riddle.get().spent + (done ? 0 : dt * 1000);
  riddle.set({ spent, now: s.now, ok: s.ok, share: done ? 1 : Math.min(1, good / z.hold) });
  // The clock is written down now and then, so a reload loses a few seconds at most.
  if (spent - kept > 5000) { kept = spent; keep(); }
  if (!done && good >= z.hold) win(z);
}
function keep() { const a = ws.get().aside; if (a) ws.set({ aside: { ...a, spent: Math.round(riddle.get().spent) } }); }
function win(z: Puzzle) {
  done = true;
  const w = ws.get(), ms = Math.round(riddle.get().spent), solved = solvedOf(w), best = solved[z.id], shown = (w.aside?.hints ?? 0) > 3, record = !shown && (best === undefined || ms < best);
  if (record) ws.set({ debugChallengesSolved: { ...solved, [z.id]: ms } });
  keep();
  play('done');
  buzz('win');
  setTimeout(() => { if (done) v2.set({ won: { id: z.id, ms, shown, record } }); }, 900);
}
/** Watches the puzzle for as long as its slip is on the page. */
export function attend() {
  const a = ws.get().aside;
  forget();
  kept = a?.spent ?? 0;
  riddle.set({ spent: kept, now: QUIET, ok: false, share: 0 });
  // The upload is over in an instant, so the chip has to fail right after it and not a beat later.
  const off = session.sub(() => { if (session.get().running) queueMicrotask(() => watchBoot(performance.now())); });
  const id = setInterval(beat, 180);
  addEventListener('pagehide', keep);
  return () => { off(); clearInterval(id); removeEventListener('pagehide', keep); keep(); loops = 0; };
}
export const clock = (ms: number) => { const s = Math.floor(ms / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60), two = (n: number) => String(n).padStart(2, '0'); return h ? `${h}:${two(m % 60)}:${two(s % 60)}` : `${two(m)}:${two(s % 60)}`; };
