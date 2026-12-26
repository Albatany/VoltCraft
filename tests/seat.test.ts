import { describe, expect, it } from 'vitest';
import { GRID, isTerm, net, onSlab, local, split, stack, valid, wide, DEEP, PITCH, type Hole, type Slab } from '@/lib/sandbox/board';
import { defaults, KIND, KINDS, seat, taken } from '@/lib/sandbox/catalog';
import { wireUp } from '@/lib/sandbox/hooks';
import { beside, moved, seatNear, ties } from '@/lib/sandbox/seat';
import type { SandboxPart } from '@/lib/storage/workspace';

const ONE = stack(GRID);
const part = (kind: string, at: Hole[], id = `${kind}1`): SandboxPart => ({ id, kind, v: defaults(KIND[kind]), at });
/** Middle of a part's legs on the table. */
const mid = (at: readonly Hole[], s: readonly Slab[] = ONE) => { const all = at.map((h) => onSlab(s[0], ...local(h))); return [0, 1].map((i) => all.reduce((t, p) => t + p[i], 0) / all.length) as [number, number]; };
const sonar = part('sonar', ['b10', 'b11', 'b12', 'b13']);
const uno: SandboxPart = { id: 'uno1', kind: 'uno', v: {}, at: [], on: [0, 90, 0] };
const wired = (): { parts: SandboxPart[]; boards: Slab[] } => { const w = wireUp('sonar1', { parts: [uno, sonar], boards: ONE, soldered: false }); if (typeof w === 'string') throw new Error(w); return w; };
/** What every leg of a part is joined to, by the name of the pin at the other end. */
const pinsOf = (parts: readonly SandboxPart[], id: string) => { const p = parts.find((x) => x.id === id)!; return p.at.map((h) => parts.filter((w) => w.kind === 'wire' && w.at.some((x) => net(x) === net(h))).map((w) => w.at.find((x) => net(x) !== net(h))!).sort().join()); };

describe('placing a part', () => {
  it('takes a sensor along the board hole by hole, without a dead spot at either end', () => {
    const y = mid(sonar.at)[1], [x0, x1] = [ONE[0].x, ONE[0].x + wide(GRID.cols)], seen: number[] = [];
    let keep: Hole[] | undefined;
    for (let x = x0 - 6; x <= x1 + 6; x += 0.75) {
      const to = seatNear('sonar', x, y, { parts: [], boards: ONE }, { keep });
      expect(to?.ok, `at ${x}`).toBe(true);
      keep = to!.at;
      const n = split(to!.at[0])[1];
      if (seen.at(-1) !== n) seen.push(n);
    }
    expect(seen).toEqual(Array.from({ length: 27 }, (_, i) => i + 1));
  });
  it('gives every part a seat wherever it is held over a board', () => {
    for (const k of KINDS) {
      if (k.fit === 'table' || k.id === 'wire') continue;
      const long = k.fit === 'row' ? k.legs.length : k.legs.length / 2;
      for (const [u, v] of [[0.02, 0.02], [0.5, 0.5], [0.98, 0.98], [0.02, 0.98], [0.98, 0.3]]) {
        const to = seatNear(k.id, ONE[0].x + wide(30) * u, ONE[0].y + DEEP * v, { parts: [], boards: ONE });
        if (long > 30) continue;
        expect(to?.ok, `${k.id} at ${u} ${v}`).toBe(true);
        expect(to!.at.every((h) => valid(h, ONE)), k.id).toBe(true);
      }
    }
  });
  it('lands within half a hole of where it is held', () => {
    for (let i = 0; i < 40; i++) {
      const x = ONE[0].x + 14 + i * 1.31, y = ONE[0].y + 15 + ((i * 7) % 20) * 0.31, to = seatNear('sonar', x, y, { parts: [], boards: ONE })!, m = mid(to.at);
      expect(Math.abs(m[0] - x)).toBeLessThanOrEqual(PITCH / 2 + 0.01);
    }
  });
  it('stays put while the hand trembles between two holes', () => {
    const [x, y] = mid(sonar.at), keep = sonar.at, half = x + PITCH / 2;
    for (const e of [-0.2, 0.2, -0.1, 0.15]) expect(seatNear('sonar', half + e, y, { parts: [], boards: ONE }, { keep })!.at).toEqual(keep);
    expect(seatNear('sonar', half + 0.5, y, { parts: [], boards: ONE }, { keep })!.at[0]).toBe('b11');
  });
  it('skips holes in use for the nearest free seat', () => {
    const led = part('led', ['b12', 'c12']), to = seatNear('sonar', ...mid(sonar.at), { parts: [led], boards: ONE })!;
    expect(to.ok).toBe(true);
    expect(to.at.some((h) => led.at.includes(h))).toBe(false);
    expect(Math.hypot(mid(to.at)[0] - mid(sonar.at)[0], mid(to.at)[1] - mid(sonar.at)[1])).toBeLessThan(PITCH * 1.5);
  });
  it('never joins both legs of a part by itself', () => {
    for (let y = ONE[0].y; y < ONE[0].y + DEEP; y += 1.5) { const at = seatNear('led', 0, y, { parts: [], boards: ONE })!.at; expect(net(at[0]), String(y)).not.toBe(net(at[1])); }
  });
  it('leaves the board only when it is held well away from it', () => {
    const edge = ONE[0].y + DEEP, x = 0, all = { parts: [], boards: ONE };
    expect(seatNear('sonar', x, edge + 5, all)).not.toBeNull();
    expect(seatNear('sonar', x, edge + 9, all)).toBeNull();
    expect(seatNear('sonar', x, edge + 9, all, { keep: sonar.at })).not.toBeNull();
    expect(seatNear('sonar', x, edge + 14, all, { keep: sonar.at })).toBeNull();
    expect(seatNear('uno', 0, 0, all)).toBeNull();
  });
  it('works the same on a board that has been turned', () => {
    for (const turn of [1, 2, 3] as const) { const s: Slab[] = [{ ...ONE[0], turn }]; expect(seatNear('sonar', ...mid(sonar.at, s), { parts: [], boards: s })!.at).toEqual(sonar.at); }
  });
});

describe('wires that come along', () => {
  const b = wired(), at = (p: Hole[]) => moved(b.parts.find((p) => p.id === 'sonar1')!, { at: p }, b);
  it('keep TRIG and ECHO on the same pins when the sensor moves', () => {
    const before = pinsOf(b.parts, 'sonar1');
    expect(before.every((x) => x !== '')).toBe(true);
    for (const n of [9, 11, 14, 20, 1, 27]) {
      const parts = at(['b', 'b', 'b', 'b'].map((r, i) => `${r}${n + i}`));
      expect(pinsOf(parts, 'sonar1'), `column ${n}`).toEqual(before);
      const all = parts.flatMap((p) => p.at.filter((h) => !isTerm(h)));
      expect(new Set(all).size, `column ${n}`).toBe(all.length);
    }
  });
  it('move with it from the board to the table and back', () => {
    const s = b.parts.find((p) => p.id === 'sonar1')!, off = moved(s, { at: [], on: [60, 60, 0] }, b), onTable = off.find((p) => p.id === 'sonar1')!;
    expect(ties(onTable, off)).toHaveLength(4);
    const back = moved(onTable, { at: ['c5', 'c6', 'c7', 'c8'] }, { parts: off, boards: b.boards });
    expect(pinsOf(back, 'sonar1')).toEqual(pinsOf(b.parts, 'sonar1'));
  });
  it('stay with another part that shares the strip', () => {
    const res = part('res', ['c20', 'c24']), led = part('led', ['a20', 'a21']), wire = part('wire', ['e20', 'L+5']), parts = [res, led, wire];
    expect(ties(led, parts)).toHaveLength(0);
    expect(moved(led, { at: ['a10', 'a11'] }, { parts, boards: ONE }).find((p) => p.kind === 'wire')!.at).toEqual(['e20', 'L+5']);
  });
  it('are left where they are when the new strip is full', () => {
    const fill = ['a', 'b', 'c', 'd'].map((r, i) => part('res', [`${r}15`, `${r}20`], `res${i}`)), led = part('led', ['c3', 'c4']), wire = part('wire', ['a3', 'L-1']), parts = [...fill, led, wire];
    const next = moved(led, { at: ['e15', 'e16'] }, { parts, boards: ONE });
    expect(next.find((p) => p.kind === 'wire')!.at).toEqual(['a3', 'L-1']);
  });
});

describe('one hole at a time', () => {
  const b = { parts: [sonar], boards: ONE };
  it('goes exactly one hole in each direction', () => {
    expect(beside(sonar, 1, 0, b)).toEqual(['b11', 'b12', 'b13', 'b14']);
    expect(beside(sonar, -1, 0, b)).toEqual(['b9', 'b10', 'b11', 'b12']);
    expect(beside(sonar, 0, 1, b)).toEqual(['a10', 'a11', 'a12', 'a13']);
    expect(beside(sonar, 0, -1, b)).toEqual(['c10', 'c11', 'c12', 'c13']);
  });
  it('stops at the edge', () => {
    const end = part('sonar', ['b27', 'b28', 'b29', 'b30']);
    expect(beside(end, 1, 0, { parts: [end], boards: ONE })).toBeNull();
    expect(beside(part('sonar', ['b1', 'b2', 'b3', 'b4']), -1, 0, b)).toBeNull();
  });
  it('steps over what is in the way', () => {
    const led = part('led', ['b14', 'c14']);
    expect(beside(sonar, 1, 0, { parts: [sonar, led], boards: ONE })).toEqual(['b15', 'b16', 'b17', 'b18']);
  });
  it('keeps a part that bridges the gap across it', () => {
    for (const id of ['btn', 'ic555', 'seg7', 'and']) {
      const p = part(id, seat(KIND[id], 'e4', ONE)!), one = beside(p, 1, 0, { parts: [p], boards: ONE })!;
      expect(one.map((h) => split(h)[1]), id).toEqual(p.at.map((h) => split(h)[1] + 1));
      expect(beside(p, 0, 1, { parts: [p], boards: ONE }), id).toBeNull();
    }
  });
  it('moves a part that stands across rows as one piece', () => {
    const r = part('res', ['h10', 'd10']), d = beside(r, 0, 1, { parts: [r], boards: ONE });
    expect(d).toEqual(['g10', 'c10']);
    expect(beside(part('res', ['L+3', 'a4']), 1, 0, { parts: [], boards: ONE })!.every((h) => valid(h, ONE))).toBe(true);
  });
  it('comes back to where it began', () => {
    for (const k of KINDS) {
      if (k.fit === 'table' || k.id === 'wire' || k.id === 'supply') continue;
      const q = seat(k, 'e6', ONE, undefined, false);
      if (!q) continue;
      const p = part(k.id, q), all = { parts: [p], boards: ONE }, one = beside(p, 1, 0, all);
      if (!one) continue;
      expect(beside({ ...p, at: one }, -1, 0, all), k.id).toEqual(p.at);
      expect(taken([{ ...p, at: one }]).size, k.id).toBe(p.at.length);
    }
  });
});
