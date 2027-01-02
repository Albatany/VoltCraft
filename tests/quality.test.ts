import { describe, expect, test } from 'vitest';
import { drawing, Gauge, noteFrame, stage, suits, tierNow, TIERS } from '@/lib/solid/quality';
import { EDGE, FACE, Solid } from '@/lib/solid/solid';
import { alike, ISO } from '@/lib/solid/space';
import { longFirst, weld, type Body, type Dot, type Frame } from '@/lib/solid/view';

const TOP = TIERS.length - 1, START = TOP - 1;
/** A device whose pictures take a while that depends on the drawing. */
const run = (ms: (level: number) => number, frames = 3000, start = START, top?: number) => { const g = new Gauge(start, top), seen = [g.level]; for (let i = 0; i < frames; i++) if (g.note(ms(g.level))) seen.push(g.level); return { level: g.level, seen }; };
describe('the drawing', () => {
  test('gets cheaper from top to bottom', () => {
    for (let i = 1; i < TIERS.length; i++) {
      const [a, b] = [TIERS[i - 1], TIERS[i]];
      for (const pixels of [(t: typeof a) => t.rest, (t: typeof a) => t.rest * t.run, (t: typeof a) => t.rest * t.turn, (t: typeof a) => t.smooth, (t: typeof a) => -t.plain, (t: typeof a) => -t.pace]) expect(pixels(b)).toBeGreaterThanOrEqual(pixels(a));
      expect(b.fits).toBeLessThan(a.fits);
    }
  });
  test('goes by how long the graphics chip takes', () => {
    expect([3, 12, 25, 50, 100, 400].map(suits)).toEqual([5, 4, 3, 2, 1, 0]);
    const g = new Gauge(START);
    expect([g.rate(3), g.level]).toEqual([true, TOP]); expect([g.rate(90), g.level]).toEqual([true, 1]); expect(g.rate(91)).toBe(false);
    const light = new Gauge(1, 1); light.rate(1); expect(light.level).toBe(1);
  });
  test('stays complete on a fast device', () => { for (const ms of [16.7, 8.3]) for (const l of [START, TOP]) expect(run(() => ms, 3000, l).seen).toEqual([l]); });
  test('steps down until a slow one keeps up, and stays there', () => {
    expect(run((l) => [18, 20, 24, 36, 45, 60][l])).toEqual({ level: 2, seen: [4, 3, 2] });
    expect(run((l) => [30, 48, 80, 110, 140, 200][l]).level).toBe(0);
    // Three pictures a second: nobody should have to wait for two dozen of them.
    expect(run((l) => [60, 120, 200, 250, 333, 400][l], 8)).toEqual({ level: 1, seen: [4, 1] });
  });
  test('only makes the turning table softer while the chip is not hopeless', () => {
    // Without shadows and hatching it would keep up, but a table that loses them looks like another one.
    expect(run((l) => [10, 12, 30, 40, 50, 60][l])).toEqual({ level: 2, seen: [4, 3, 2] });
    expect(run((l) => [10, 12, 55, 62, 70, 80][l]).level).toBe(2);
    expect(run((l) => [10, 12, 40, 41, 42, 43][l])).toEqual({ level: 4, seen: [4, 3, 2, 4] });
  });
  test('notices when one picture in three comes late', () => {
    let i = 0;
    const g = new Gauge(TOP);
    for (; i < 600; i++) g.note(g.level > 3 && i % 3 === 0 ? 33.4 : 16.7);
    expect(g.level).toBe(3);
    // What a turn has shown counts for more than what the chip does at rest.
    g.rate(1); expect(g.level).toBe(3);
  });
  test('ignores a hiccup among smooth pictures', () => { let i = 0; expect(run(() => (++i % 23 === 0 ? 750 : 16.7)).seen).toEqual([START]); });
  test('comes back when the drawing was not the reason', () => {
    // A battery saver that allows 30 pictures a second, whatever is drawn.
    expect(run(() => 33.3)).toEqual({ level: 4, seen: [4, 3, 2, 4] });
    let i = 0;
    expect(run(() => (++i % 4 === 0 ? 400 : 16.7)).level).toBe(4);
  });
});

test('the page around the table only hears of a level that is there to stay', () => {
  const heard: number[] = [], off = drawing.sub(() => heard.push(drawing.get().level)), level = () => TIERS.indexOf(tierNow());
  stage();
  const tried = new Set(Array.from({ length: 200 }, () => { noteFrame(33.3); return level(); }));
  expect([[...tried], heard]).toEqual([[4, 3, 2], []]);
  stage();
  for (let i = 0; i < 200; i++) noteFrame(level() > 3 ? 33.3 : 16.7);
  expect([level(), heard]).toEqual([3, [3]]);
  off();
});

describe('a picture that is easier to draw', () => {
  const g = new Solid(1);
  g.box(0, 0, 0, 40, 20, 5, 'steel', {}); g.cyl(10, 10, 5, 4, 6, 'steel', {});
  const m = g.mesh();
  test('keeps every triangle while it stores each corner once', () => {
    const { corners, list } = weld(m.face), all = new Uint32Array(m.face);
    expect(list.length).toBe(m.faces); expect(corners.length / FACE).toBeLessThan(m.faces * 0.6);
    list.forEach((c, i) => expect(corners.subarray(c * FACE, (c + 1) * FACE)).toEqual(all.subarray(i * FACE, (i + 1) * FACE)));
  });
  test('keeps every edge, the long ones first and otherwise in order', () => {
    const { edges, long } = longFirst(m.edge), f = new Float32Array(edges.buffer), words = (u: Uint32Array) => Array.from({ length: u.length / EDGE }, (_, i) => u.subarray(i * EDGE, (i + 1) * EDGE).join());
    const size = (i: number) => Math.hypot(...[0, 1, 2].map((k) => f[i * EDGE + k] - f[i * EDGE + k + 3]));
    expect(long).toBeGreaterThan(0); expect(long).toBeLessThan(m.edges);
    for (let i = 0; i < m.edges; i++) expect(size(i) > 2.5).toBe(i < long);
    const was = words(new Uint32Array(m.edge)), now = words(edges);
    expect([...now].sort()).toEqual([...was].sort());
    for (const part of [now.slice(0, long), now.slice(long)]) { let at = -1; for (const e of part) { at = was.indexOf(e, at + 1); expect(at).toBeGreaterThanOrEqual(0); } }
  });
  test('is not drawn again until something on it changes', () => {
    const paper = { sheet: [1, 1, 1], thin: [0, 0, 0], bold: [0, 0, 0], mark: [0, 0, 1] } as const, pic = {} as HTMLCanvasElement;
    const body = (o: Partial<Body> = {}): Body => ({ mesh: m, x: 1, y: 2, z: 0, turn: 0, tint: [1, 0, 0, 0.5], screens: [{ id: 'a', at: [0, 0, 0], across: [1, 0, 0], down: [0, 1, 0], pic, rev: 1 }], ...o }), dot = (o: Partial<Dot> = {}): Dot => ({ x: 0, y: 0, z: 0, r: 1, rgb: [1, 0, 0], a: 0.5, kind: 'glow', ...o });
    const frame = (o: Partial<Frame> = {}): Frame => ({ cam: { ...ISO, zoom: 4, at: [0, 0, 0] }, look: { theme: 'light', pcb: 'blue', k: 0.5, real: false }, paper, bodies: [body()], dots: [dot()], floor: 0, w: 300, h: 200, full: 2, dpr: 2, smooth: true, shadows: true, plain: 0, ...o });
    expect(alike(frame(), frame())).toBe(true);
    const other: Partial<Frame>[] = [{ cam: { ...ISO, zoom: 4, at: [0, 1, 0] } }, { cam: { ...ISO, zoom: 5, at: [0, 0, 0] } }, { look: { theme: 'dark', pcb: 'blue', k: 0.5, real: false } }, { paper: { ...paper } }, { w: 301 }, { shadows: false }, { plain: 1 }, { bodies: [] }, { bodies: [body({ x: 2 })] }, { bodies: [body({ turn: 1 })] }, { bodies: [body({ tint: [1, 0, 0, 0.4] })] }, { bodies: [body({ tint: undefined })] }, { bodies: [body({ mark: 1 })] }, { bodies: [body({ mesh: { ...m } })] }, { bodies: [body({ screens: [{ id: 'a', at: [0, 0, 0], across: [1, 0, 0], down: [0, 1, 0], pic, rev: 2 }] })] }, { dots: [dot({ a: 0.6 })] }, { dots: [dot({ rgb: [1, 1, 0] })] }, { dots: [dot(), dot()] }];
    for (const o of other) expect([o, alike(frame(), frame(o))]).toEqual([o, false]);
    // The same thing in less detail is still the same thing.
    expect(alike(frame(), frame({ full: 3, dpr: 1, smooth: false }))).toBe(true);
  });
});
