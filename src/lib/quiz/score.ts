import { dayNo } from './dice';

/** Lives beside the workbench, not in it: a table is forgotten after 48 hours, a streak is not. */
export const QUIZ_KEY = 'voltcraft:quiz';
export const FULL = 10;
export interface Done { ok: boolean; points: number; hints: number }
export interface QuizSave {
  version: 1;
  day: string;
  done: Done[];
  /** Help asked for and checks that failed on the question being worked on. */
  hints: number;
  tries: number;
  /** Points of every day that was finished. */
  past: Record<string, number>;
}
/** A hint costs three points and a check that fails costs two, but whoever gets there in the end keeps something. */
export const worth = (hints: number, tries: number) => Math.max(2, FULL - 3 * hints - 2 * tries);
export const total = (done: readonly Done[]) => done.reduce((t, d) => t + d.points, 0);
export const begin = (day: string, past: QuizSave['past'] = {}): QuizSave => ({ version: 1, day, done: [], hints: 0, tries: 0, past });
/** Days in a row, up to today or up to yesterday when today is not finished yet. */
export function streak(past: QuizSave['past'], today: string): number {
  const days = new Set(Object.keys(past).map(dayNo)), now = dayNo(today);
  let at = days.has(now) ? now : now - 1, n = 0;
  while (days.has(at)) { n++; at--; }
  return n;
}
const whole = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isInteger(v) ? Math.max(lo, Math.min(hi, v)) : lo);
/** Whatever the browser kept, as something usable for today. */
export function readSave(raw: string | null, today: string): QuizSave {
  let q: Record<string, unknown> = {};
  try { const v: unknown = JSON.parse(raw ?? 'null'); if (v && typeof v === 'object') q = v as Record<string, unknown>; } catch { /* a broken save starts afresh */ }
  if (q.version !== 1) return begin(today);
  const past = Object.fromEntries(Object.entries((q.past ?? {}) as object).filter(([k, v]) => /^\d{4}-\d\d-\d\d$/.test(k) && !Number.isNaN(dayNo(k)) && typeof v === 'number' && Number.isFinite(v)).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 400).map(([k, v]) => [k, whole(Math.round(v as number), 0, 100)]));
  if (q.day !== today) return begin(today, past);
  const done = (Array.isArray(q.done) ? q.done : []).slice(0, 10).map((d: Partial<Done> | null): Done => ({ ok: d?.ok === true, points: whole(d?.points, 0, FULL), hints: whole(d?.hints, 0, 2) }));
  return { version: 1, day: today, done, hints: whole(q.hints, 0, 2), tries: whole(q.tries, 0, 99), past };
}
