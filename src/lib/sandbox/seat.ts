import type { SandboxPart } from '../storage/workspace';
import { colOf, DEEP, EDGE, isTerm, join, LETTERS, local, nearest, net, onSlab, PITCH, railHoles, RAILS, ROW, slabOf, split, step, term, toSlab, valid, wide, type Hole, type Slab } from './board';
import { KIND, seat, shorted, turned } from './catalog';
import { bodyOf, holds, type Bench } from './table';

type Table = Pick<Bench, 'parts' | 'boards'>;
/** A part in hand sticks to a board this close to its edge, and a little longer once it is on it. Millimetres. */
const NEAR = 7, HELD = 12;
/** A seat keeps its part until the next one is clearly closer, so a hand that trembles does not move it. */
const STICKY = 0.45;
/** Long enough for the longest part in both directions, to see how its legs lie. */
const SAMPLE: readonly Slab[] = [{ n: 1, cols: 63, x: 0, y: 0, turn: 0 }];
const mean = (at: readonly Hole[]): [number, number] => { const all = at.map(local); return [all.reduce((s, p) => s + p[0], 0) / all.length, all.reduce((s, p) => s + p[1], 0) / all.length]; };

// Wires that belong to a leg ------------------------------------------------------
interface Tie { wire: string; end: number; leg: number }
/** Wire ends that are only there for one leg: in its own terminal, or in a strip no other part uses. */
export function ties(p: SandboxPart, parts: readonly SandboxPart[]): Tie[] {
  const shared = new Set(parts.flatMap((q) => (q.id === p.id || q.kind === 'wire' ? [] : q.at.map(net))));
  const mine = p.on ? KIND[p.kind].legs.map((l) => term(p.id, l)) : p.at.map((h) => (split(h)[0].length === 1 && !shared.has(net(h)) ? net(h) : ''));
  return parts.flatMap((w) => (w.kind !== 'wire' ? [] : w.at.flatMap((h, end) => { const leg = mine.indexOf(isTerm(h) ? h : net(h)); return leg < 0 ? [] : [{ wire: w.id, end, leg }]; })));
}
/** Holes that something else is using. Wires that come along are not in the way. */
function busy(p: SandboxPart | undefined, parts: readonly SandboxPart[]): Set<Hole> {
  const along = new Set(p ? ties(p, parts).map((t) => `${t.wire}|${t.end}`) : []);
  return new Set(parts.flatMap((q) => (q.id === p?.id ? [] : q.at.filter((_, end) => !along.has(`${q.id}|${end}`)))));
}
/** All parts once `p` stands somewhere else, with the wires of its legs plugged in next to them again. */
export function moved(p: SandboxPart, to: Pick<SandboxPart, 'at' | 'on'>, b: Table): SandboxPart[] {
  const next: SandboxPart = { id: p.id, kind: p.kind, v: p.v, at: to.at, ...(to.on ? { on: to.on } : {}) }, legs = KIND[p.kind].legs;
  const mine = p.on && to.on ? [] : ties(p, b.parts), used = busy(p, b.parts), full = new Map<Hole, number>(), ends = new Map<string, Hole | null>();
  to.at.forEach((h) => used.add(h));
  const body = to.at.length && mine.length ? bodyOf(next, b.boards) : null;
  const under = (h: Hole) => { const s = body && slabOf(split(h)[2], b.boards); if (!s) return false; const [x, y] = onSlab(s, ...local(h)); return x > body!.x0 && x < body!.x1 && y > body!.y0 && y < body!.y1; };
  const parts = b.parts.map((q) => (q.id === p.id ? next : q));
  for (const { wire, end, leg } of mine) {
    const old = b.parts.find((q) => q.id === wire)!.at[end], key = `${wire}|${end}`;
    if (to.on) {
      const h = term(p.id, legs[leg]), n = full.get(h) ?? 0;
      if (n < holds(h, parts)) { full.set(h, n + 1); ends.set(key, h); }
      continue;
    }
    const [r, n, bn] = split(to.at[leg]);
    let tries: Hole[];
    if (r.length === 2) tries = Array.from({ length: 50 }, (_, i) => join(r, n + (i % 2 ? -1 : 1) * (1 + (i >> 1)), bn));
    else {
      // The same distance from the leg as before, then whatever is left of the strip, best where nothing stands on it.
      const i = isTerm(old) ? -1 : LETTERS.indexOf(split(old)[0] as 'a') - LETTERS.indexOf(split(p.at[leg])[0] as 'a') + LETTERS.indexOf(r as 'a');
      const rows = LETTERS.filter((x) => x <= 'e' === r <= 'e'), same = LETTERS[i], open = rows.filter((x) => !under(join(x, n, bn)));
      tries = [...(rows.includes(same) ? [same] : []), ...open, ...rows].map((x) => join(x, n, bn));
    }
    const free = tries.find((h) => valid(h, b.boards) && !used.has(h));
    if (free) { used.add(free); ends.set(key, free); } else if (isTerm(old)) ends.set(key, null);
    else used.add(old);
  }
  if (!ends.size) return parts;
  return parts.flatMap((w) => {
    if (w.kind !== 'wire' || !w.at.some((_, end) => ends.has(`${w.id}|${end}`))) return [w];
    const at = w.at.map((h, end) => { const q = ends.get(`${w.id}|${end}`); return q === undefined ? h : q; });
    // A strip without a free hole has no place for a wire that came from a terminal.
    return at.includes(null) || net(at[0]!) === net(at[1]!) ? (at.includes(null) ? [] : [w]) : [{ ...w, at: at as Hole[] }];
  });
}

// Seats --------------------------------------------------------------------------
/** A part on a board moved with leg 1 to another hole, keeping the way it lies. */
export function shifted(p: SandboxPart, to: Hole, slabs: readonly Slab[]): Hole[] | null {
  const k = KIND[p.kind];
  if (k.fit === 'table') return null;
  if (p.on || !p.at.length) return seat(k, to, slabs, undefined, k.fit === 'row' && split(to)[0].length === 1 && split(to)[0] > 'e');
  if (k.fit !== 'free') return seat(k, to, slabs, undefined, turned(k, p.at));
  const s = slabOf(split(to)[2], slabs);
  if (!s || !valid(to, slabs)) return null;
  const [a, c, t] = [local(p.at[0]), local(p.at[1]), local(to)], two = nearest(...onSlab(s, t[0] + c[0] - a[0], t[1] + c[1] - a[1]), [s], 1.35);
  return two && two !== to ? [to, two] : null;
}
/** The board a point belongs to, and how far outside of it the point is. */
function slabNear(x: number, y: number, slabs: readonly Slab[], reach: number): Slab | null {
  let best: Slab | null = null, d = reach;
  for (const s of slabs) { const [a, b] = toSlab(s, x, y), e = Math.hypot(Math.max(0, -a, a - wide(s.cols)), Math.max(0, -b, b - DEEP)); if (e < d) { d = e; best = s; } }
  return best;
}
/**
 * The seat closest to a point of the table: the middle of the legs goes as near to it as the board allows, so a part
 * that hangs over the edge slides back in, and holes in use are skipped. Null away from the boards, or when it is too long.
 */
export function seatNear(kind: string, x: number, y: number, b: Table, o: { /** The part being moved. */ part?: SandboxPart; /** Where it is right now. */ keep?: readonly Hole[] } = {}): { at: Hole[]; ok: boolean } | null {
  const k = KIND[kind], old = o.part && !o.part.on && o.part.at.length ? o.part : undefined;
  const s = k.fit === 'table' ? null : slabNear(x, y, b.boards, o.keep ? HELD : NEAR);
  if (!s) return null;
  const [px, py] = toSlab(s, x, y), rails = kind === 'supply' || !!old?.at.some((h) => split(h)[0].length === 2);
  const rows = k.fit === 'free' ? [...LETTERS, ...(rails ? RAILS : [])] : k.fit === 'row' ? LETTERS : ['e'];
  const all: { d: number; to: Hole; back: boolean }[] = [];
  for (const r of rows) {
    const back = !old && k.fit === 'row' && r > 'e', like = old ? old.at : seat(k, join(r, 30), SAMPLE, undefined, back);
    if (!like) continue;
    const [mx, my] = mean(like), [lx, ly] = local(like[0]), dy = (old && (k.fit === 'free' || k.fit === 'row') ? ROW[r] + my - ly : my) - py;
    for (let n = r.length === 2 ? railHoles(s.cols) : s.cols; n > 0; n--) {
      const to = join(r, n, s.n), dx = EDGE + (colOf(r, n) - 1) * PITCH + mx - lx - px, d = Math.hypot(dx, dy);
      all.push({ d: o.keep && split(to)[1] === split(o.keep[0])[1] && (k.fit === 'tact' || k.fit === 'dip' || k.fit === 'wide' || to === o.keep[0]) ? d - STICKY : d, to, back });
    }
  }
  all.sort((p, q) => p.d - q.d);
  const used = busy(o.part, b.parts);
  let first: Hole[] | null = null;
  for (const { d, to, back } of all) {
    // Far beyond the length of any part, so whatever is left would only surprise.
    if (first && d > all[0].d + 40) break;
    const at = old ? shifted(old, to, b.boards) : seat(k, to, b.boards, undefined, back);
    if (!at || (shorted(k, at) && !(old && shorted(k, old.at)))) continue;
    if (!at.some((h) => used.has(h))) return { at, ok: true };
    first ??= at;
  }
  return first && { at: first, ok: false };
}
/** The next seat to one side of a part, one hole further, or behind whatever is in the way. Null at the edge of the board. */
export function beside(p: SandboxPart, dx: -1 | 0 | 1, dy: -1 | 0 | 1, b: Table): Hole[] | null {
  const k = KIND[p.kind], [r, n, bn] = split(p.at[0]), used = busy(p, b.parts), was = shorted(k, p.at);
  if (dy && k.fit !== 'free' && k.fit !== 'row') return null;
  for (let i = 1; i < 64; i++) {
    const to = dx ? join(r, n + dx * i, bn) : i < 14 ? step(p.at[0], 0, dy * i, b.boards) : p.at[0];
    if (!valid(to, b.boards) || to === p.at[0] || split(to)[2] !== bn) return null;
    const at = shifted(p, to, b.boards);
    if (at && (was || !shorted(k, at)) && !at.some((h) => used.has(h))) return at;
  }
  return null;
}
