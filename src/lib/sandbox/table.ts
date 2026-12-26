import type { V3 } from '../solid/solid';
import type { SandboxPart, SandboxSave } from '../storage/workspace';
import { EXTRA } from './extra';
import { DEEP, GRID, HIGH, isTerm, join, LIMIT, net, onSlab, slabOf, spin, split, spot, stack, term, toCols, toGrid, toSlab, unterm, valid, wide, type Hole, type Slab, type Turn } from './board';
import { defaults, find, isMcu, KIND, seat, tame, turned } from './catalog';
import { shapeOf, type Grip, type Seat, type Shape } from './shapes';

/** The bench as the site uses it: boards and parts that exist, fit and do not share a hole. */
export interface Bench { parts: SandboxPart[]; boards: Slab[]; soldered: boolean }
export interface Rect { x0: number; y0: number; x1: number; y1: number }
/** Where a part's own frame sits on the table. `angle` is in radians, clockwise from above. */
export interface Place { x: number; y: number; z: number; angle: number; seat: Seat; shape: Shape }

const Q = Math.PI / 2;
const turnOf = (n: number): Turn => ((((Math.round(n) || 0) % 4) + 4) % 4) as Turn;
const kindOf = (p: Pick<SandboxPart, 'kind'>) => KIND[p.kind];
export const seatOf = (p: Pick<SandboxPart, 'kind'>, span?: number): Seat => ({ table: span === undefined, span: span ?? (kindOf(p).span ?? 1) * 2.54 });

/** Position of a part, or null while a board it needs is missing. Wires have none. */
export function placeOf(p: Pick<SandboxPart, 'kind' | 'at' | 'v' | 'on'>, slabs: readonly Slab[]): Place | null {
  const k = kindOf(p);
  if (p.kind === 'wire') return null;
  if (p.on) {
    const s = seatOf(p), shape = shapeOf(p.kind, p.v, s), [x0, y0, x1, y1] = shape.foot, t = turnOf(p.on[2]);
    const [cx, cy] = spin((x0 + x1) / 2, (y0 + y1) / 2, t);
    return { x: p.on[0] - cx, y: p.on[1] - cy, z: 0, angle: t * Q, seat: s, shape };
  }
  const a = spot(p.at[0], slabs), slab = slabOf(split(p.at[0])[2], slabs);
  if (!a || !slab) return null;
  if (k.fit === 'free') {
    const b = spot(p.at[1], slabs);
    if (!b) return null;
    const s = seatOf(p, Math.max(1.2, Math.hypot(b[0] - a[0], b[1] - a[1])));
    return { x: a[0], y: a[1], z: HIGH, angle: Math.atan2(b[1] - a[1], b[0] - a[0]), seat: s, shape: shapeOf(p.kind, p.v, s) };
  }
  const s = seatOf(p, (k.span ?? 1) * 2.54);
  return { x: a[0], y: a[1], z: HIGH, angle: slab.turn * Q + (turned(k, p.at) ? Math.PI : 0), seat: s, shape: shapeOf(p.kind, p.v, s) };
}
/** A point of a part's own frame, on the table. */
export function outward({ x, y, z, angle }: Pick<Place, 'x' | 'y' | 'z' | 'angle'>, p: V3): V3 { const [c, s] = [Math.cos(angle), Math.sin(angle)]; return [x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c, z + p[2]]; }
const swung = (angle: number, d: V3): V3 => { const [c, s] = [Math.cos(angle), Math.sin(angle)]; return [d[0] * c - d[1] * s, d[0] * s + d[1] * c, d[2]]; };
/** Where a wire takes hold of a hole or a terminal, and the way it leaves. */
export function gripOf(h: Hole, b: Pick<Bench, 'parts' | 'boards'>): Grip | null {
  if (!isTerm(h)) { const s = spot(h, b.boards); return s && { at: s, dir: [0, 0, 1] }; }
  const [id, leg] = unterm(h), p = b.parts.find((x) => x.id === id), at = p?.on && placeOf(p, b.boards), g = at && at.shape.grips[kindOf(p).legs.indexOf(leg)];
  return g ? { at: outward(at, g.at), dir: swung(at.angle, g.dir) } : null;
}
/** Every free or taken terminal of the parts on the table. */
export const terms = (parts: readonly SandboxPart[]): Hole[] => parts.flatMap((p) => (p.on ? kindOf(p).legs.map((l) => term(p.id, l)) : []));

// Room on the table ------------------------------------------------------------
export const boardRect = (s: Slab): Rect => { const [w, d] = s.turn % 2 ? [DEEP, wide(s.cols)] : [wide(s.cols), DEEP], cx = s.x + wide(s.cols) / 2, cy = s.y + DEEP / 2; return { x0: cx - w / 2, y0: cy - d / 2, x1: cx + w / 2, y1: cy + d / 2 }; };
/** Width and depth a part takes on the table when it is turned. */
export function sizeOn(p: Pick<SandboxPart, 'kind' | 'v'>, turn: number): [number, number] { const [x0, y0, x1, y1] = shapeOf(p.kind, p.v, seatOf(p)).foot; return turnOf(turn) % 2 ? [y1 - y0, x1 - x0] : [x1 - x0, y1 - y0]; }
export function partRect(p: Pick<SandboxPart, 'kind' | 'v' | 'on'>): Rect | null { if (!p.on) return null; const [w, d] = sizeOn(p, p.on[2]); return { x0: p.on[0] - w / 2, y0: p.on[1] - d / 2, x1: p.on[0] + w / 2, y1: p.on[1] + d / 2 }; }
export const clash = (a: Rect, b: Rect, gap: number) => a.x0 < b.x1 + gap && a.x1 > b.x0 - gap && a.y0 < b.y1 + gap && a.y1 > b.y0 - gap;
const inside = (r: Rect) => r.x0 >= -LIMIT.x && r.x1 <= LIMIT.x && r.y0 >= -LIMIT.y && r.y1 <= LIMIT.y;
const around = (x: number, y: number, w: number, d: number): Rect => ({ x0: x - w / 2, y0: y - d / 2, x1: x + w / 2, y1: y + d / 2 });
/** Everything that stands on the table, except what is being moved. Modules that hang over the edge of a breadboard count as well. */
export function obstacles(b: Pick<Bench, 'parts' | 'boards'>, but?: string): Rect[] {
  const slabs = b.boards.filter((s) => `bb${s.n}` !== but).map(boardRect), hidden = (r: Rect) => slabs.some((s) => r.x0 >= s.x0 && r.x1 <= s.x1 && r.y0 >= s.y0 && r.y1 <= s.y1);
  return [...slabs, ...b.parts.flatMap((p) => { if (p.id === but || p.kind === 'wire') return []; const r = p.on ? partRect(p) : bodyOf(p, b.boards.filter((s) => `bb${s.n}` !== but)); return r && (p.on || !hidden(r)) ? [r] : []; })];
}
/** The place closest to a wish where a rectangle fits. Null when the table is full. `deep` above 1 would rather go sideways than forward. */
export function roomFor(w: number, d: number, wish: readonly [number, number], taken: readonly Rect[], gap = 5, deep = 1): [number, number] | null {
  const fine = (x: number, y: number) => { const r = around(x, y, w, d); return inside(r) && !taken.some((o) => clash(r, o, gap)); };
  const hold = (v: number, half: number, most: number) => Math.max(-most + half, Math.min(most - half, v));
  const [x, y] = [hold(wish[0], w / 2, LIMIT.x), hold(wish[1], d / 2, LIMIT.y)];
  if (fine(x, y)) return [x, y];
  let best: [number, number] | null = null, far = Infinity;
  // The best place touches something, so only the edges of what is there have to be tried.
  const xs = [x, ...taken.flatMap((o) => [o.x0 - gap - w / 2 - 0.01, o.x1 + gap + w / 2 + 0.01])], ys = [y, ...taken.flatMap((o) => [o.y0 - gap - d / 2 - 0.01, o.y1 + gap + d / 2 + 0.01])];
  for (const a of xs) for (const c of ys) { const e = (a - x) ** 2 + ((c - y) * deep) ** 2; if (e < far && fine(a, c)) { far = e; best = [a, c]; } }
  return best;
}
/** What the camera should show: everything, or an empty stretch of table. */
export function extent(b: Pick<Bench, 'parts' | 'boards'>): { lo: V3; hi: V3 } {
  const all = obstacles(b);
  if (!all.length) return { lo: [-70, -45, 0], hi: [70, 45, 12] };
  let top = HIGH;
  for (const p of b.parts) { const at = placeOf(p, b.boards); if (at) top = Math.max(top, at.z + at.shape.tall); }
  return { lo: [Math.min(...all.map((r) => r.x0)) - 3, Math.min(...all.map((r) => r.y0)) - 3, 0], hi: [Math.max(...all.map((r) => r.x1)) + 3, Math.max(...all.map((r) => r.y1)) + 3, Math.min(60, top)] };
}

// Bodies ---------------------------------------------------------------------
/** The table a part covers, wherever it stands. Wires cover nothing. */
export function bodyOf(p: Pick<SandboxPart, 'kind' | 'at' | 'v' | 'on'>, slabs: readonly Slab[]): Rect | null {
  const a = placeOf(p, slabs);
  if (!a) return null;
  const [x0, y0, x1, y1] = a.shape.foot, all = ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const).map(([x, y]) => outward(a, [x, y, 0]));
  return { x0: Math.min(...all.map((q) => q[0])), y0: Math.min(...all.map((q) => q[1])), x1: Math.max(...all.map((q) => q[0])), y1: Math.max(...all.map((q) => q[1])) };
}
/** Whether a module hides this hole, so a wire there would have to go through it. */
export function covered(h: Hole, b: Pick<Bench, 'parts' | 'boards'>, but?: string): boolean {
  const s = isTerm(h) ? null : spot(h, b.boards);
  return s !== null && b.parts.some((p) => { if (p.on || p.kind === 'wire' || p.id === but) return false; const r = bodyOf(p, b.boards); return r !== null && s[0] > r.x0 + 0.4 && s[0] < r.x1 - 0.4 && s[1] > r.y0 + 0.4 && s[1] < r.y1 - 0.4; });
}
/** Rows to try, from the most comfortable one. Flat modules lie outward, so the strips behind them stay free. */
const ROWS = { free: ['h', 'c', 'i', 'b'], row: ['b', 'i', 'a', 'j', 'c', 'h'], dip: ['e'], wide: ['e'], tact: ['e'], table: [] } as const;
/** A free place in the breadboards where a part neither shares a strip nor bumps into its neighbours. */
export function clearSeat(kind: string, v: SandboxPart['v'], b: Pick<Bench, 'parts' | 'boards'>): Hole[] | null {
  const k = KIND[kind];
  if (k.fit === 'table' || !b.boards.length) return null;
  if (kind === 'supply') return find(k, b.parts, b.boards);
  const used = new Set(b.parts.flatMap((p) => p.at)), nets = new Set([...used].map(net)), bodies = b.parts.flatMap((p) => { const r = bodyOf(p, b.boards); return r ? [r] : []; });
  const spots = [...used].filter((h) => !isTerm(h)).map((h) => spot(h, b.boards)!);
  for (const s of b.boards) for (const r of ROWS[k.fit]) for (let n = 1; n <= s.cols; n++) {
    const back = k.fit === 'row' && r > 'e', at = seat(k, join(r, back ? n + k.legs.length - 1 : n, s.n), b.boards, undefined, back);
    if (!at || at.some((h) => used.has(h) || nets.has(net(h)))) continue;
    const mine = bodyOf({ kind, v, at }, b.boards)!;
    if (bodies.some((o) => clash(mine, o, -0.3)) || spots.some((q) => q[0] > mine.x0 && q[0] < mine.x1 && q[1] > mine.y0 && q[1] < mine.y1)) continue;
    return at;
  }
  return null;
}

/** The next free name for a part of this kind. */
export const nameFor = (kind: string, parts: readonly SandboxPart[]) => { let n = 1; while (parts.some((p) => p.id === `${kind}${n}`)) n++; return `${kind}${n}`; };
/** The middle of what is there, a touch to the front. The next thing goes as close to it as it can, so the bench stays one group and wires stay short. */
function middle(b: Pick<Bench, 'parts' | 'boards'>): [number, number] {
  const { lo, hi } = extent(b);
  return b.parts.length || b.boards.length ? [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2 + 4] : [0, 0];
}
/** Screens are wider than they are tall, so things rather stand side by side. */
const DEEPER = 1.25;
/** Room for one more breadboard. */
export function spare(b: Pick<Bench, 'parts' | 'boards'>, cols: number): Slab | null {
  const n = [1, 2, 3].find((i) => !b.boards.some((x) => x.n === i));
  const to = n && roomFor(wide(cols), DEEP, middle(b), obstacles(b), 8, DEEPER);
  return to ? { n: n!, cols, turn: 0, x: to[0] - wide(cols) / 2, y: to[1] - DEEP / 2 } : null;
}
/** A new part where there is room for it, and the breadboard it brings along when there was none. Null when the table is full. */
export function settled(kind: string, v: SandboxPart['v'], b: Pick<Bench, 'parts' | 'boards'>): { part: SandboxPart; boards: Slab[] } | null {
  // A motor has leads of its own, so it lies beside the breadboard where its wheel can turn.
  const aside = KIND[kind].fit === 'table' || kind === 'motor' || !!KIND[kind].aside;
  let { boards } = b, at = aside || !boards.length ? null : clearSeat(kind, v, b);
  // The first part brings a breadboard along, and so does the one that finds the old ones full.
  const add = aside || at ? null : spare(b, GRID.cols);
  if (add) { boards = [...boards, add]; at = clearSeat(kind, v, { parts: b.parts, boards }); if (!at) boards = b.boards; }
  const [w, d] = sizeOn({ kind, v }, 0), on = at ? null : roomFor(w, d, middle(b), obstacles({ parts: b.parts, boards }), 5, DEEPER);
  return at || on ? { part: { id: nameFor(kind, b.parts), kind, v, at: at ?? [], ...(on ? { on: [...on, 0] as [number, number, number] } : {}) }, boards } : null;
}

// Holes in use ----------------------------------------------------------------
/** Screws and clips hold several wires, a header pin or a hole takes one. */
const ROOMY = new Set(['l298', 'relaymod', 'batt', 'lamp', 'supply']);
export const holds = (h: Hole, parts: readonly SandboxPart[]) => { const k = isTerm(h) ? (parts.find((p) => p.id === unterm(h)[0])?.kind ?? '') : ''; return ROOMY.has(k) || EXTRA[k]?.roomy ? 4 : 1; };
export const uses = (h: Hole, parts: readonly SandboxPart[], but?: string) => parts.reduce((n, p) => n + (p.id === but ? 0 : p.at.filter((x) => x === h).length), 0);
export const isFull = (h: Hole, parts: readonly SandboxPart[], but?: string) => uses(h, parts, but) >= holds(h, parts);
/** The next way a part can lie around its first leg, for the turn button. Null when it only fits as it is. */
export function rotated(p: SandboxPart, b: Pick<Bench, 'parts' | 'boards'>): Pick<SandboxPart, 'at' | 'on'> | null {
  const k = kindOf(p);
  if (p.on) return { at: [], on: [p.on[0], p.on[1], turnOf(p.on[2] + 1)] };
  const free = (at: Hole[] | null): at is Hole[] => at !== null && !at.some((h) => isFull(h, b.parts, p.id));
  if (k.fit !== 'free') {
    if (k.fit === 'tact') return null;
    const last = k.fit === 'row' ? p.at[p.at.length - 1] : p.at[p.at.length / 2 - 1], r = split(p.at[0])[0], at = seat(k, k.fit === 'row' ? last : join(r, split(last)[1], split(last)[2]), b.boards, undefined, !turned(k, p.at));
    return free(at) ? { at } : null;
  }
  const [r, n, bn] = split(p.at[0]), [r2, n2] = split(p.at[1]), rows = 'abcdefghij', i = rows.indexOf(r), span = Math.max(1, Math.abs(n2 - n) || Math.abs(rows.indexOf(r2) - i)), rail = r.length === 2;
  const ways: Hole[] = rail ? [join(r, n + span, bn), join(r, n - span, bn)] : [join(r, n + span, bn), join(rows[i - Math.min(span, 4)] ?? '?', n, bn), join(r, n - span, bn), join(rows[i + Math.min(span, 4)] ?? '?', n, bn)];
  const now = ways.indexOf(p.at[1]);
  for (let s = 1; s <= ways.length; s++) { const at = [p.at[0], ways[(now + s + ways.length) % ways.length]]; if (at[1] !== p.at[1] && valid(at[1], b.boards) && free(at)) return { at }; }
  // Nowhere else to go around leg 1, so the legs swap places instead.
  return { at: [p.at[1], p.at[0]] };
}

// Saved benches ------------------------------------------------------------------
/** Header blocks of the first version of the bench, as they sat in the board. */
const HEADER: Record<string, readonly string[]> = {
  uno: '5V GND A0 A1 A2 A3 A4 A5 D2 D3 D4 D5 D6 D7 D8 D9 D10 D11 D12 D13'.split(' '),
  esp32: '5V GND 3V3 IO1 IO2 IO4 IO5 IO6 IO7 IO8 IO9 IO10 IO11 IO12 IO13 IO14 IO15 IO16 IO17 IO18'.split(' '),
};
/** Turns an old header block into the real board on the table, with a wire for every pin that was in use. */
function unplug(p: SandboxPart, parts: readonly SandboxPart[], boards: readonly Slab[]): SandboxPart[] {
  const busy = new Set(parts.flatMap((q) => (q.id === p.id ? [] : q.at.map(net))));
  const low = Math.max(...boards.map((s) => boardRect(s).y1)), [, d] = sizeOn({ kind: p.kind, v: {} }, 0);
  const tints = ['yellow', 'green', 'orange', 'blue', 'white'];
  let n = 0;
  const wires = HEADER[p.kind].flatMap((leg, i): SandboxPart[] => (busy.has(net(p.at[i])) ? [{ id: `${p.id}w${i}`, kind: 'wire', at: [term(p.id, leg), p.at[i]], v: { color: leg === 'GND' ? 'black' : /V/.test(leg) ? 'red' : tints[n++ % tints.length] } }] : []));
  return [{ id: p.id, kind: p.kind, at: [], v: {}, on: [0, low + 16 + d / 2, 0] }, ...wires];
}
const clean = new WeakMap<object, Bench>();
/**
 * The only door between saved data and the bench. Links and files come from
 * strangers, so parts that do not exist, do not fit, overlap or go past a limit stay outside.
 */
export function sane(s: SandboxSave | Bench): Bench {
  const known = clean.get(s);
  if (known) return known;
  const boards: Slab[] = [];
  const old = 'module' in s ? s : null;
  if (!s.boards) { if (old && (old.size || old.parts.length)) boards.push(...stack(toGrid(old.size?.cols ?? GRID.cols, (old.size?.boards ?? 1) * 10))); } else for (const b of s.boards) {
    if (boards.length >= LIMIT.boards || ![1, 2, 3].includes(b.n) || boards.some((x) => x.n === b.n)) continue;
    const cols = toCols(b.cols), far = (v: number, most: number) => (Number.isFinite(v) ? Math.max(-most, Math.min(most - 40, v)) : 0);
    boards.push({ n: b.n, cols, x: far(b.x, LIMIT.x), y: far(b.y, LIMIT.y), turn: turnOf(b.turn) });
  }
  const came = s.parts.flatMap((p) => (Object.hasOwn(HEADER, p.kind) && !p.on && p.at.length === HEADER[p.kind].length && boards.length ? unplug(p, s.parts, boards) : [p]));
  const parts: SandboxPart[] = [], ids = new Set<string>(), used = new Map<Hole, number>();
  let mcu = false;
  const take = (p: SandboxPart, wire: boolean) => {
    const k = Object.hasOwn(KIND, p.kind) ? KIND[p.kind] : null;
    if (!k || parts.length >= LIMIT.parts || ids.has(p.id) || (mcu && isMcu(p.kind))) return;
    const v = Object.fromEntries(k.set.map((c) => [c.id, tame(c, p.v[c.id])]));
    const same = k.set.every((c) => Object.is(p.v[c.id], v[c.id])) && Object.keys(p.v).length === k.set.length;
    let next: SandboxPart;
    if (!wire && p.on) {
      if (!p.on.every(Number.isFinite)) return;
      const on: [number, number, number] = [Math.max(-LIMIT.x, Math.min(LIMIT.x, p.on[0])), Math.max(-LIMIT.y, Math.min(LIMIT.y, p.on[1])), turnOf(p.on[2])];
      next = same && !p.at.length && on.every((x, i) => x === p.on![i]) ? p : { ...p, at: [], on, v };
    } else {
      if (p.at.length !== k.legs.length || new Set(p.at).size !== p.at.length || k.fit === 'table') return;
      const fine = (h: Hole) => (isTerm(h) ? wire && terminals.has(h) : valid(h, boards)) && (used.get(h) ?? 0) < holds(h, parts);
      if (!p.at.every(fine)) return;
      if (k.fit !== 'free' && ![false, true].some((back) => seat(k, p.at[0], boards, undefined, back)?.join() === p.at.join())) return;
      p.at.forEach((h) => used.set(h, (used.get(h) ?? 0) + 1));
      next = same && !p.on ? p : { id: p.id, kind: p.kind, at: p.at, v };
    }
    mcu ||= isMcu(p.kind);
    ids.add(p.id);
    parts.push(next);
  };
  const terminals = new Set<Hole>();
  came.forEach((p) => { if (p.kind !== 'wire') take(p, false); });
  terms(parts).forEach((h) => terminals.add(h));
  came.forEach((p) => { if (p.kind === 'wire') take(p, true); });
  // Wires go back between the parts they were saved with, so undo and share links keep one order.
  const order = new Map(came.map((p, i) => [p.id, i]));
  parts.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  const out: Bench = { parts, boards, soldered: s.soldered };
  clean.set(s, out);
  clean.set(out, out);
  return out;
}
/** A part as it comes out of its box. */
export const fresh = (kind: string, id: string, v: SandboxPart['v'] = {}): SandboxPart => ({ id, kind, at: [], v: { ...defaults(KIND[kind]), ...v } });
/** Point of the table on a board, or null beside all of them. */
export const over = (x: number, y: number, boards: readonly Slab[], edge = 0) => boards.find((s) => { const [a, b] = toSlab(s, x, y); return a >= -edge && b >= -edge && a <= wide(s.cols) + edge && b <= DEEP + edge; }) ?? null;
/** Middle of a board on the table. */
export const centre = (s: Slab): [number, number] => onSlab(s, wide(s.cols) / 2, DEEP / 2);
