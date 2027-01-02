import type { BenchSave, SandboxSave, Workspace } from '../storage/workspace';
import { EVERYTHING, GENERATION } from './generation';

/** A build that waits beside the table while a puzzle stands on it. */
export interface Aside {
  puzzle: string;
  sandbox: SandboxSave;
  /** Code, power and choice of sketch of that build. */
  bench: BenchSave | null;
  /** Milliseconds spent on the puzzle so far. */
  spent: number;
  /** Hints read, from none to all of them. */
  hints: number;
}
/** What the second version adds to a save. Every field may be missing, so a save from before simply has none. */
export interface SaveV2 {
  /** Best time in milliseconds, by puzzle. */
  debugChallengesSolved?: Readonly<Record<string, number>>;
  codingMode?: 'code' | 'blocks';
  holdToSolderMode?: boolean;
  aside?: Aside;
  /** Which deploy wrote it, see `generation.ts`. */
  gen?: number;
}
/** What blocks add to the code of one bench: the stack itself, and the sketch written from it. */
export interface BlocksV2 { blocks?: string; made?: string }

type Bag = Record<string, unknown>;
const bag = (v: unknown): Bag => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Bag) : {});
const count = (v: unknown, most: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(most, Math.round(v))) : 0);
const NAME = /^[a-z0-9]{1,16}$/i;
/** No puzzle takes longer than the save it is kept in. */
const LONGEST = 172_800_000;

/** One empty answer for everybody, so a component that reads it sees no change where there is none. */
const NONE: Readonly<Record<string, number>> = {};
export const solvedOf = (w: Pick<Workspace, 'debugChallengesSolved'>) => w.debugChallengesSolved ?? NONE;

/** Keeps what it understands and leaves out the rest, so a strange save can never stop the page. */
export function tidyV2(v: unknown, clean: { bench: (v: unknown) => BenchSave; sandbox: (v: unknown) => SandboxSave }): SaveV2 {
  const w = bag(v), a = bag(w.aside);
  const solved = Object.entries(bag(w.debugChallengesSolved)).filter(([k, t]) => NAME.test(k) && typeof t === 'number' && Number.isFinite(t) && t >= 0).slice(0, 60).map(([k, t]) => [k, count(t, LONGEST)] as const);
  return {
    ...(solved.length ? { debugChallengesSolved: Object.fromEntries(solved) } : {}),
    ...(w.codingMode === 'blocks' ? { codingMode: 'blocks' as const } : {}),
    ...(w.holdToSolderMode === true ? { holdToSolderMode: true } : {}),
    ...(typeof a.puzzle === 'string' && NAME.test(a.puzzle) ? { aside: { puzzle: a.puzzle, sandbox: clean.sandbox(a.sandbox), bench: a.bench ? clean.bench(a.bench) : null, spent: count(a.spent, LONGEST), hints: count(a.hints, 9) } } : {}),
  };
}
export function tidyBlocks(v: unknown): BlocksV2 {
  const b = bag(v);
  return typeof b.blocks === 'string' && typeof b.made === 'string' ? { blocks: b.blocks.slice(0, 20_000), made: b.made.slice(0, 40_000) } : {};
}

// Generations ----------------------------------------------------------------
export const SEEN = 'voltcraft:gen';
/** Quiz scores and choices about the device. */
export const KEPT = ['voltcraft:quiz', 'voltcraft:choices'] as const;
/** True for a save from before the last deploy that asked every device to start over. */
export const outdated = (raw: unknown, now: number = GENERATION) => now > 0 && count(bag(raw).gen, 1e9) < now;
/** Puts away what normally outlives the 48 hours, once, when a deploy asked for that too. */
export function sweep(store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, keys: readonly string[], now: number = EVERYTHING): boolean {
  if (now <= 0) return false;
  try {
    if (Number(store.getItem(SEEN) ?? 0) >= now) return false;
    keys.forEach((k) => store.removeItem(k));
    store.setItem(SEEN, String(now));
    return true;
  } catch { return false; }
}
