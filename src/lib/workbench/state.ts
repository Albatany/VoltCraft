import { useMemo, useSyncExternalStore } from 'react';
import type { FigureId } from '../curriculum/ids';
import { initial, type Figure, type Sim } from '../curriculum/types';
import type { L10n, Lang } from '../i18n/types';
import type { Lift } from '../render/scene';
import type { Diag } from '../runtime/diag';
import type { Edge } from '../runtime/machine';
import { IDLE, type Hw } from '../runtime/hw';
import type { Crash } from '../runtime/runner';
import { store, useStore } from '../store';
import { choices, choose, expired, fresh, KEY, load, MISSIONS, save, type BenchSave, type Choices, type LabValue, type Mission, type Workspace } from '../storage/workspace';
import type { Theme } from '../render/palette';
import { UI } from '../i18n/ui';
import { GENERATION } from '../v2/generation';
import { KEPT, sweep } from '../v2/save';
import { NO_PLOT, type Plot } from './serial';

export type Deck = 'study' | 'code' | 'serial' | 'fault';
export type Layer = Lift | 'copper' | 'mask' | 'silk' | 'core';
export interface Session {
  /** Null while a figure loads, and for the breadboard. */
  figure: Figure | null;
  busy: null | 'smd' | 'solder' | 'compile' | 'upload';
  running: boolean;
  fault: string | null;
  sel: string | null;
  layer: Layer | null;
  exploded: boolean;
  deck: Deck;
  diags: Diag[];
  crash: Crash | null;
  /** Parts that arrived a moment ago and should drop in. */
  fresh: readonly string[];
  /** Joint the iron is touching. */
  iron: { part: string; joint: number } | null;
  index: boolean;
  arena: 'track' | 'robot';
  /** The program ran to its last line and stopped by itself, which only Python programs do. */
  over: boolean;
  /** The code panel shows rules instead of text. */
  easy: boolean;
  /** Asks the table to open the shelf of finished projects. */
  projects: boolean;
}
export interface Live {
  hw: Hw;
  sim: Sim;
  on: boolean;
  temps: Readonly<Record<string, number>>;
  turn: Readonly<Record<string, number>>;
}

export const ws = store<Workspace>(fresh(0));
export const session = store<Session>({
  figure: null, busy: null, running: false, fault: null, sel: null, layer: null, exploded: false, deck: 'study',
  diags: [], crash: null, over: false, fresh: [], iron: null, index: false, arena: 'track', easy: false, projects: false,
});
export const live = store<Live>({
  hw: IDLE, on: false, temps: {}, turn: {}, sim: { read: [] },
});
export const serial = store<{ text: string; plot: Plot; edges: Edge[]; us: number }>({ text: '', plot: NO_PLOT, edges: [], us: 0 });
export const useWs = <S,>(pick: (w: Workspace) => S) => useStore(ws, pick);
export const useSession = <S,>(pick: (s: Session) => S) => useStore(session, pick);
export const useLive = <S,>(pick: (l: Live) => S) => useStore(live, pick);

/** Ways into the bench for things that live outside it, such as the menu. Empty on pages without a bench. */
export const door: { open: ((id: FigureId, projects?: boolean) => void) | null; menu: (() => void) | null } = { open: null, menu: null };

// Benches -------------------------------------------------------------------
const firsts = new Map<FigureId, BenchSave>();
export const smd = (f: Figure) => Object.keys(f.board.parts).filter((id) => f.board.parts[id].lift === 'smd');
export const hand = (f: Figure) => Object.keys(f.board.parts).filter((id) => f.board.parts[id].lift !== 'smd');
/** A new bench arrives reflowed, with the hand soldering left to do. */
function first(f: Figure): BenchSave {
  let b = firsts.get(f.id);
  if (!b) {
    b = { placed: [...smd(f), ...(f.id === 'uno' ? ['usb', 'jack', 'socket'] : [])], soldered: [], usb: false, uploaded: false, lab: {}, done: [] };
    firsts.set(f.id, b);
  }
  return b;
}
export const benchOf = (w: Workspace, f: Figure): BenchSave => w.benches[f.id] ?? first(f);
export const useBench = <S,>(f: Figure, pick: (b: BenchSave) => S) => useStore(ws, (w) => pick(benchOf(w, f)));
export function patchBench(f: Figure, p: Partial<BenchSave>) {
  ws.set((w) => ({ benches: { ...w.benches, [f.id]: { ...benchOf(w, f), ...p } } }));
}
export function done(id: FigureId, m: Mission) {
  const w = ws.get();
  const f = session.get().figure;
  const b = w.benches[id] ?? (f?.id === id ? first(f) : { placed: [], soldered: [], usb: false, uploaded: false, lab: {}, done: [] });
  if (!b.done.includes(m)) ws.set({ benches: { ...w.benches, [id]: { ...b, done: MISSIONS.filter((x) => x === m || b.done.includes(x)) } } });
}

const inits = new Map<FigureId, Record<string, LabValue>>();
/** Every control's value: what the visitor set, or its default. */
export function labOf(f: Figure, b: Pick<BenchSave, 'lab'>): Record<string, LabValue> {
  let d = inits.get(f.id);
  if (!d) inits.set(f.id, (d = initial(f.controls)));
  return { ...d, ...b.lab };
}
export const useLab = (f: Figure, id: string): LabValue => {
  const d = f.controls.find((c) => c.id === id)?.init ?? '';
  return useBench(f, (b) => b.lab[id] ?? d);
};
/** Everything the lab drawing should show, including what an active fault forces. */
export function useLabs(f: Figure): Record<string, LabValue> {
  const lab = useBench(f, (b) => b.lab);
  const fault = useSession((s) => s.fault);
  return useMemo(() => ({ ...labOf(f, { lab }), ...f.faults.find((x) => x.id === fault)?.set }), [f, lab, fault]);
}
export const setLab = (f: Figure, patch: Record<string, LabValue>) => patchBench(f, { lab: { ...benchOf(ws.get(), f).lab, ...patch } });

// Sketch --------------------------------------------------------------------
export const MINE = 'mine';
/** Sketch written by easy mode. */
export const EASY_SKETCH = 'easy';
/** Sketch written from visual blocks. */
export const BLOCKS = 'blocks';
/** A Raspberry Pi speaks Python, so its code and the choice of an example are kept apart from the Arduino ones. */
export const speaksPython = (f: Pick<Figure, 'mcu'>) => f.mcu === 'rpi';
const pickKey = (f: Figure) => (speaksPython(f) ? 'pysketch' : 'sketch');
export const codeOf = (f: Figure, b: BenchSave) => (speaksPython(f) ? b.py : b.code);
/** What a bench has to remember to show another sketch, with new text for it when there is some. */
export const withSketch = (f: Figure, b: BenchSave, id: string, code?: string): Partial<BenchSave> => ({ ...(code === undefined ? {} : speaksPython(f) ? { py: code } : { code }), lab: { ...b.lab, [pickKey(f)]: id } });
export function sketchId(f: Figure, b: BenchSave): string {
  const s = String(b.lab[pickKey(f)] ?? '');
  if (s === MINE && codeOf(f, b) !== undefined) return MINE;
  if (s === EASY_SKETCH && f.recipe) return EASY_SKETCH;
  if (s === BLOCKS && b.made !== undefined) return BLOCKS;
  return f.sketches.some((x) => x.id === s) ? s : f.sketches[0].id;
}
export function source(f: Figure, b: BenchSave, lang: Lang, fault: string | null): string {
  const id = sketchId(f, b);
  const code = id === MINE ? codeOf(f, b)! : id === BLOCKS ? b.made! : id === EASY_SKETCH ? f.recipe!(b.lab, lang) : f.sketches.find((x) => x.id === id)!.code[lang];
  return f.faults.find((x) => x.id === fault)?.patch?.(code) ?? code;
}

// Status --------------------------------------------------------------------
export type Status = 'BARE PCB' | 'ASSEMBLING' | 'SOLDERING' | 'READY' | 'POWERED' | 'RUNNING' | 'FAULT!';
export type Step = 'smd' | 'place' | 'solder' | 'usb' | 'upload' | 'break' | 'repair';
export const unsoldered = (f: Figure, b: BenchSave) => b.placed.filter((id) => (f.board.parts[id]?.joints?.length ?? 0) > 0 && !b.soldered.includes(id));
export const complete = (f: Figure, b: BenchSave) => b.placed.length >= Object.keys(f.board.parts).length;
export function statusOf(f: Figure, b: BenchSave, s: Pick<Session, 'fault' | 'running'>): Status {
  if (s.fault) return 'FAULT!';
  if (s.running) return 'RUNNING';
  if (b.usb) return 'POWERED';
  if (!b.placed.length) return 'BARE PCB';
  if (!complete(f, b)) return 'ASSEMBLING';
  return unsoldered(f, b).length ? 'SOLDERING' : 'READY';
}
/** The one action worth highlighting. */
export function nextStep(f: Figure, b: BenchSave, s: Pick<Session, 'fault' | 'running'>): Step {
  if (s.fault) return 'repair';
  if (smd(f).some((id) => !b.placed.includes(id))) return 'smd';
  if (!complete(f, b)) return 'place';
  if (unsoldered(f, b).length) return 'solder';
  if (!b.usb) return 'usb';
  return s.running ? 'break' : 'upload';
}

// Language and theme --------------------------------------------------------
const root = () => document.documentElement;
const never = () => null;
const english = (): Lang => 'en';
export const langNow = (): Lang => (root().dataset.lang === 'id' ? 'id' : 'en');
/** Null on the server and while hydrating. */
export const useLang = (): Lang | null => useSyncExternalStore(ws.sub, langNow, never);
/** For what can hold only one language, such as attributes and code. English stands in while hydrating. */
export const useOneLang = (): Lang => useSyncExternalStore(ws.sub, langNow, english);
export const useText = () => { const l = useOneLang(); return (t: L10n) => t[l]; };
export const useTheme = (): Theme | null => useSyncExternalStore(ws.sub, () => root().dataset.theme as Theme, never);
export function setLang(lang: Lang) { root().dataset.lang = lang; root().lang = lang; ws.set({ lang }); }
export function setTheme(theme: Theme) { root().dataset.theme = theme; ws.set({ theme }); }

// Toast ---------------------------------------------------------------------
export interface Toast { text: L10n; undo?: () => void; bad?: boolean; n: number }
/** A note from the developer that peeks in when something goes wrong. */
export interface Egg { n: number; line: L10n; tip: L10n | null; /** Parts burnt so far. Zero hides the count. */ count: number; scorched: boolean }
export const note = store<{ toast: Toast | null; egg: Egg | null; saved: 'saved' | 'saving' | 'failed' }>({ toast: null, egg: null, saved: 'saved' });
let count = 0;
export const toast = (text: L10n, o: { undo?: () => void; bad?: boolean } = {}) => note.set({ toast: { text, ...o, n: ++count } });

// Persistence ---------------------------------------------------------------
/** A browser that blocks storage refuses even to hand it over. The site then works as usual and keeps nothing. */
export const shelf = (): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> => { try { return localStorage; } catch { return { getItem: () => null, setItem() { throw new Error('blocked'); }, removeItem() {} }; } };
/** What was chosen on this device goes over whatever is opened. */
const here = (w: Workspace): Workspace => ({ ...w, ...choices(shelf()) });
export function prefer(c: Choices) { choose(shelf(), c); ws.set(c); }
/** Runs before a workspace replaces the one on screen. */
const leaving = new Set<() => void>();
export const onReplace = (f: () => void) => { leaving.add(f); return () => void leaving.delete(f); };
export function replace(w: Workspace) {
  leaving.forEach((f) => f());
  const { theme, lang } = root().dataset;
  ws.set({ ...here(w), theme: w.theme ?? (theme as Theme), lang: w.lang ?? (lang as Lang) });
  if (w.theme) root().dataset.theme = w.theme;
  if (w.lang) { root().dataset.lang = w.lang; root().lang = w.lang; }
}
export function reset() {
  const old = ws.get();
  try { localStorage.removeItem(KEY); } catch { /* blocked storage has nothing to clear */ }
  replace({ ...fresh(Date.now()), theme: old.theme, lang: old.lang });
}

let started = false;
/** Reads the saved workspace, then keeps it saved and enforces the 48-hour rule. */
export function boot() {
  if (started) return;
  started = true;
  sweep(shelf(), KEPT);
  const { workspace, status } = load(shelf(), Date.now(), GENERATION);
  ws.set(here(workspace));
  if (status === 'expired') toast(UI.expired);
  else if (status === 'corrupt') toast(UI.corrupt);
  else if (status === 'cleared') toast(UI.cleared);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let dirty = false;
  const flush = () => {
    clearTimeout(timer);
    if (!dirty) return;
    dirty = false;
    note.set({ saved: save(shelf(), { ...ws.get(), lastActiveAt: Date.now(), gen: GENERATION }) ? 'saved' : 'failed' });
  };
  ws.sub(() => {
    dirty = true;
    note.set({ saved: 'saving' });
    clearTimeout(timer);
    timer = setTimeout(flush, 500);
  });
  // Language and theme survive a clean start, also for somebody who leaves again right away.
  if (status === 'cleared') { dirty = true; flush(); }
  let touched = Date.now();
  const check = () => {
    const now = Date.now();
    let stored = 0;
    // Another tab may have been active in the meantime.
    try { stored = Number((JSON.parse(localStorage.getItem(KEY) ?? '{}') as { lastActiveAt?: number }).lastActiveAt) || 0; } catch { /* unreadable counts as old */ }
    if (expired({ lastActiveAt: Math.max(touched, stored) }, now)) { reset(); toast(UI.expired); }
    touched = now;
  };
  const active = () => {
    const now = Date.now();
    if (now - touched < 60_000) return;
    check();
    dirty = true;
    flush();
  };
  addEventListener('focus', check);
  addEventListener('pointerdown', active);
  addEventListener('keydown', active);
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else check(); });
}
