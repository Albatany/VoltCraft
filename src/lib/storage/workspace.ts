import { PCB_COLORS, type PcbColor, type Theme } from '../render/palette';
import type { Lang } from '../i18n/types';
import { BODY, BUILD, GAINS, TUNE, type Body, type Gains, type TrackId } from '../physics/robot';
import { FIGURE_IDS, type FigureId } from '../curriculum/ids';
import { outdated, tidyBlocks, tidyV2, type BlocksV2, type SaveV2 } from '../v2/save';

export const KEY = 'voltcraft:v1';
/** 48 hours of inactivity. */
export const TTL = 172_800_000;

export type LabValue = number | string | boolean;
export const MISSIONS = ['build', 'solder', 'power', 'code', 'break'] as const;
export type Mission = (typeof MISSIONS)[number];

export interface BenchSave extends BlocksV2 {
  placed: string[];
  soldered: string[];
  usb: boolean;
  uploaded: boolean;
  /** Only stored once the visitor edits the sketch. */
  code?: string;
  /** The same for Python, which a Raspberry Pi speaks. */
  py?: string;
  lab: Record<string, LabValue>;
  done: Mission[];
}
export interface SandboxPart {
  id: string;
  /** Catalogue key. */
  kind: string;
  /** Hole each leg sits in, such as `e12` or `L+5`. A wire may also end on a terminal, such as `uno1.D13`. */
  at: string[];
  /** Middle of a part that lies on the table instead, and its quarter turns. */
  on?: [x: number, y: number, turn: number];
  v: Record<string, LabValue>;
}
export interface SandboxSave {
  parts: SandboxPart[];
  /** Moved from spring contacts to a solderable proto board. */
  soldered: boolean;
  /** Breadboards on the table: number, columns, back left corner before turning, and quarter turns. */
  boards?: { n: number; cols: number; x: number; y: number; turn: 0 | 1 | 2 | 3 }[];
  /** Only in saves from before the table: every circuit stood on one stack of boards this size. */
  module?: boolean;
  size?: { cols: number; boards: number };
}
export interface ArenaSave {
  track: TrackId;
  mode: 'pid' | 'code';
  gains: Gains;
  body: Body;
}
export type Look = 'ink' | 'real';
/** `auto` watches how fast the table is drawn, the other two decide it once and for all. */
export const QUALITIES = ['auto', 'high', 'light'] as const;
export type Quality = (typeof QUALITIES)[number];
export interface Workspace extends SaveV2 {
  version: 1;
  lastActiveAt: number;
  figure: FigureId;
  benches: Partial<Record<FigureId, BenchSave>>;
  sandbox: SandboxSave;
  arena: ArenaSave;
  /** Null until the visitor chooses, then it wins over the browser's preference. */
  theme: Theme | null;
  lang: Lang | null;
  /** Ink on paper, or lit materials. */
  look: Look;
  /** How much drawing the device is asked to do. */
  quality: Quality;
  /** 0 to 100. */
  wobble: number;
  pcb: PcbColor;
  labels: boolean;
  thermal: boolean;
  lofi: boolean;
  effects: boolean;
  coach: boolean;
  rail: boolean;
  /** Notes from the developer when something burns. */
  jokes: boolean;
  /** Parts burnt so far. */
  booms: number;
}

export const fresh = (now: number): Workspace => ({
  version: 1, lastActiveAt: now, figure: 'sandbox', benches: {}, sandbox: { parts: [], soldered: false, boards: [] },
  arena: { track: 'scurve', mode: 'pid', gains: GAINS, body: BODY }, theme: null, lang: null, look: 'ink', quality: 'auto', wobble: 55, pcb: 'blue',
  labels: true, thermal: false, lofi: false, effects: true, coach: true, rail: true, jokes: true, booms: 0,
});

export const expired = (w: { lastActiveAt: number }, now: number) => now - w.lastActiveAt > TTL;

type Bag = Record<string, unknown>;
const bag = (v: unknown): Bag => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Bag) : {});
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
/** Settings with a least and a most, each falling back to its own default. */
const within = <T extends object>(v: unknown, limit: Record<keyof T, readonly [number, number, number]>, d: T): T =>
  Object.fromEntries((Object.keys(limit) as (keyof T)[]).map((k) => [k, num(bag(v)[k as string], limit[k][0], limit[k][1], d[k] as number)])) as T;
const pick = <T extends string>(v: unknown, of: readonly T[], d: T): T => (of.includes(v as T) ? (v as T) : d);
const words = (v: unknown, max = 200) => (Array.isArray(v) ? [...new Set(v.filter((s): s is string => typeof s === 'string' && s.length < 40))].slice(0, max) : []);
const values = (v: unknown): Record<string, LabValue> =>
  Object.fromEntries(Object.entries(bag(v)).filter(([k, x]) => k.length < 24 && ((typeof x === 'number' && Number.isFinite(x)) || typeof x === 'boolean' || (typeof x === 'string' && x.length < 400))).slice(0, 60)) as Record<string, LabValue>;

export function cleanBench(v: unknown): BenchSave {
  const b = bag(v);
  return {
    placed: words(b.placed), soldered: words(b.soldered), usb: bool(b.usb, false), uploaded: bool(b.uploaded, false),
    ...(typeof b.code === 'string' ? { code: b.code.slice(0, 40_000) } : {}),
    ...(typeof b.py === 'string' ? { py: b.py.slice(0, 40_000) } : {}),
    lab: values(b.lab), done: MISSIONS.filter((m) => Array.isArray(b.done) && b.done.includes(m)),
    ...tidyBlocks(b),
  };
}
/** A hole such as `2e12`, or a terminal such as `uno1.D13`, `uno1.A4~SDA` or `volt251.X1~+`. */
const POINT = /^([2-9]?([a-j]|[LR][+-])\d{1,2}|\w{1,16}\.[\w+-]{1,8}(~[\w+-]{1,6})?)$/;
/** Checks the shape only. `sane` on the bench decides what may stand on the table. */
export function cleanSandbox(v: unknown): SandboxSave {
  const s = bag(v), z = bag(s.size);
  const parts = (Array.isArray(s.parts) ? s.parts : []).slice(0, 400).flatMap((p, i): SandboxPart[] => {
    const q = bag(p);
    const at = Array.isArray(q.at) ? q.at.filter((h): h is string => typeof h === 'string' && POINT.test(h)) : [];
    const on = Array.isArray(q.on) && q.on.length === 3 && q.on.every((n) => typeof n === 'number' && Number.isFinite(n)) ? (q.on as [number, number, number]) : null;
    return typeof q.kind === 'string' && /^\w{1,16}$/.test(q.kind) && (at.length || on) ? [{ id: typeof q.id === 'string' && /^\w{1,16}$/.test(q.id) ? q.id : `p${i}`, kind: q.kind, at, v: values(q.v), ...(on ? { on } : {}) }] : [];
  });
  const boards = Array.isArray(s.boards) ? s.boards.slice(0, 9).map((b) => { const q = bag(b); return { n: num(q.n, 1, 9, 1), cols: num(q.cols, 1, 99, 30), x: num(q.x, -999, 999, 0), y: num(q.y, -999, 999, 0), turn: num(q.turn, 0, 3, 0) as 0 }; }) : null;
  const soldered = bool(s.soldered, false);
  // Without boards it is a save from before the table, and keeps the marks of one.
  return boards ? { parts, soldered, boards } : { parts, soldered, module: true, ...(s.size ? { size: { cols: num(z.cols, 1, 99, 30), boards: num(z.boards, 1, 9, 1) } } : {}) };
}

/** Accepts anything and returns a usable workspace. Null when it is not a workspace at all. */
export function clean(v: unknown, now: number): Workspace | null {
  const w = bag(v);
  if (w.version !== 1 || typeof w.lastActiveAt !== 'number' || !Number.isFinite(w.lastActiveAt)) return null;
  const d = fresh(now);
  const a = bag(w.arena);
  return {
    version: 1,
    // A clock that was set back must not keep a session alive forever.
    lastActiveAt: Math.min(w.lastActiveAt, now),
    figure: pick(w.figure, FIGURE_IDS, d.figure),
    benches: Object.fromEntries(FIGURE_IDS.filter((id) => bag(w.benches)[id]).map((id) => [id, cleanBench(bag(w.benches)[id])])),
    sandbox: cleanSandbox(w.sandbox),
    arena: {
      track: pick(a.track, ['scurve', 'ukm', 'maze'] as const, 'scurve'), mode: pick(a.mode, ['pid', 'code'] as const, 'pid'),
      gains: within(a.gains, TUNE, GAINS), body: within(a.body, BUILD, BODY),
    },
    theme: w.theme === 'light' || w.theme === 'dark' ? w.theme : null,
    lang: w.lang === 'id' || w.lang === 'en' ? w.lang : null,
    look: w.look === 'real' ? 'real' : 'ink', quality: pick(w.quality, QUALITIES, 'auto'), wobble: num(w.wobble, 0, 100, d.wobble), pcb: pick(w.pcb, PCB_COLORS, d.pcb),
    labels: bool(w.labels, d.labels), thermal: bool(w.thermal, d.thermal), lofi: bool(w.lofi, false), coach: bool(w.coach, true), jokes: bool(w.jokes, true), booms: Math.floor(num(w.booms, 0, 1e6, 0)),
    // These two are choices, see below.
    effects: d.effects, rail: d.rail,
    ...tidyV2(w, { bench: cleanBench, sandbox: cleanSandbox }),
  };
}

export type LoadResult = { workspace: Workspace; status: 'new' | 'restored' | 'expired' | 'corrupt' | 'cleared' };
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Reads the cache, purging it when it is older than 48 hours or cannot be understood. `gen` also purges what an older deploy has written. */
export function load(store: Store, now: number, gen = 0): LoadResult {
  let raw: string | null = null;
  try { raw = store.getItem(KEY); } catch { return { workspace: fresh(now), status: 'new' }; }
  if (raw === null) return { workspace: fresh(now), status: 'new' };
  let w: Workspace | null = null, old = false;
  try { const v: unknown = JSON.parse(raw); w = clean(v, now); old = outdated(v, gen); } catch { w = null; }
  const late = w !== null && expired(w, now);
  if (w && !late && !old) return { workspace: w, status: 'restored' };
  try { store.removeItem(KEY); } catch { /* storage may be read-only in private mode */ }
  // Language and light or dark never broke anything, so they stay when a deploy asks for a clean table.
  if (w && !late) return { workspace: { ...fresh(now), theme: w.theme, lang: w.lang }, status: 'cleared' };
  return { workspace: fresh(now), status: w ? 'expired' : 'corrupt' };
}
/** False when the browser refuses, for example when storage is full or blocked. */
export function save(store: Store, w: Workspace): boolean {
  try { store.setItem(KEY, JSON.stringify(w)); return true; } catch { return false; }
}

// Choices ------------------------------------------------------------------
/** Sound effects and the side panel belong to the device instead of the work, so they outlive the 48 hours. Only what somebody chose is written down. */
export const CHOICES = 'voltcraft:choices';
export type Choices = Partial<Pick<Workspace, 'effects' | 'rail'>>;
export function choices(store: Store): Choices {
  let c: Bag = {};
  try { c = bag(JSON.parse(store.getItem(CHOICES) ?? '{}')); } catch { /* blocked or unreadable, so nothing was chosen */ }
  return { ...(typeof c.effects === 'boolean' ? { effects: c.effects } : {}), ...(typeof c.rail === 'boolean' ? { rail: c.rail } : {}) };
}
export function choose(store: Store, c: Choices) {
  try { store.setItem(CHOICES, JSON.stringify({ ...choices(store), ...c })); } catch { /* it still counts until the page closes */ }
}

// Files --------------------------------------------------------------------
export const exportFile = (w: Workspace, now: number) => JSON.stringify({ app: 'voltcraft', version: 1, exportedAt: new Date(now).toISOString(), workspace: w }, null, 2);
export function importFile(text: string, now: number): Workspace | null {
  try {
    const f = bag(JSON.parse(text));
    if (f.app !== 'voltcraft') return null;
    const w = clean(f.workspace, now);
    // A restored backup is active from the moment it is opened.
    return w && { ...w, lastActiveAt: now };
  } catch {
    return null;
  }
}
