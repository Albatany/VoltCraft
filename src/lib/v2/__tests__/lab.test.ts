import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadFigure } from '@/lib/curriculum/figures';
import { FIGURE_IDS } from '@/lib/curriculum/ids';
import { metaOf } from '@/lib/curriculum/meta';
import { Circuit } from '@/lib/sandbox/circuit';
import { make } from '@/lib/sandbox/starters';
import { cleanBench, fresh, type Workspace } from '@/lib/storage/workspace';
import { ws } from '@/lib/workbench/state';
import { buzz, TAPS } from '../haptics';
import { DEEP, layersOf } from '../layers';
import { MARKS, markOf } from '../marks';
import { SEAL, SIZE, tidyName } from '../paper';
import { PUZZLES } from '../puzzles';
import { HOLD, nearestPad, REACH, type Pad } from '../solder';
import { layerAt, share, within } from '../spread';
import { passed, progress, PUZZLE_COUNT, TOPICS } from '../topics';

describe('the seven parts of the lab', () => {
  it('cover every device once', () => {
    const figs = TOPICS.flatMap((t) => t.figs);
    expect(TOPICS.length).toBe(7);
    expect([...figs].sort()).toEqual(FIGURE_IDS.filter((f) => f !== 'sandbox' && f !== 'arena').sort());
    for (const f of figs) expect(metaOf(f).id).toBe(f);
  });
  it('can each be finished, because every device has code to run', async () => {
    for (const f of TOPICS.flatMap((t) => t.figs)) expect((await loadFigure(f as Parameters<typeof loadFigure>[0])).sketches.length, f).toBeGreaterThan(0);
  });
  it('are done once the code of one device has run', () => {
    const w: Workspace = { ...fresh(0), benches: {} };
    expect(progress(w)).toBe(0);
    for (const [i, t] of TOPICS.entries()) { w.benches = { ...w.benches, [t.figs.at(-1)!]: cleanBench({ done: ['code'] }) }; expect(progress(w), t.id).toBe(i + 1); }
    expect(passed(w)).toEqual(Array(7).fill(true));
    expect(progress({ benches: { uno: cleanBench({ done: ['build', 'solder', 'power'] }) } })).toBe(0);
  });
  it('have ten badges, in the order of the puzzles', () => {
    expect(MARKS.map(([id]) => id)).toEqual(PUZZLES.map((p) => p.id));
    expect([PUZZLE_COUNT, new Set(MARKS.map(([, n]) => n)).size]).toEqual([10, 10]);
    expect([markOf('band'), markOf('nobody')]).toEqual(['list', 'check']);
  });
});

describe('the certificate', () => {
  it('has the two shapes and keeps the stamp on the paper', () => {
    for (const s of ['wide', 'tall'] as const) { const [w, h] = SIZE[s], { x, y, r } = SEAL[s]; expect(x - r).toBeGreaterThan(0); expect(x + r).toBeLessThan(1); expect(y * h - r * w).toBeGreaterThan(0); expect(y * h + r * w).toBeLessThan(h); }
  });
  it('takes any real name and nothing that would spill over', () => {
    // A space at the end stays while somebody is still typing, and the page trims it for the picture.
    expect(tidyName('Siti   Nurhaliza  ')).toBe('Siti Nurhaliza ');
    expect(tidyName("Dani O'Brien\u0000\n")).toBe("Dani O'Brien");
    expect(tidyName('x'.repeat(500)).length).toBe(40);
    expect(tidyName('   ').trim()).toBe('');
  });
});

describe('the slider of layers', () => {
  it('starts closed, ends open and never goes back', () => {
    for (const { id } of DEEP) {
      expect(share(id, 0), id).toBe(0);
      if (id !== 'core') expect(share(id, 1), id).toBe(1);
      for (let i = 1; i <= 50; i++) expect(share(id, i / 50), id).toBeGreaterThanOrEqual(share(id, (i - 1) / 50));
    }
  });
  it('lets the upper layers go first, so nothing passes through another', () => {
    for (let i = 0; i <= 50; i++) { const at = i / 50; for (const [a, b] of [['top', 'silk'], ['silk', 'mask'], ['mask', 'copper']] as const) expect(share(a, at)).toBeGreaterThanOrEqual(share(b, at)); }
  });
  it('lists the layers a board has, and every board has its core, copper and mask', async () => {
    for (const f of TOPICS.flatMap((t) => t.figs)) {
      const ids = layersOf((await loadFigure(f as Parameters<typeof loadFigure>[0])).board).map((l) => l.id);
      expect(ids.slice(-3), f).toEqual(['mask', 'copper', 'core']);
      expect(ids, f).toEqual(DEEP.map((l) => l.id).filter((i) => ids.includes(i)));
    }
  });
  it('finds the topmost layer under a finger', () => {
    const square = [[0, 0], [10, 0], [10, 10], [0, 10]] as const, inside = (x: number, y: number) => within(square, x, y), heights = [['core', 0], ['copper', 5], ['mask', 9]] as const;
    expect(layerAt({ from: [5, 5, 50], dir: [0, 0, -1] }, heights, inside)).toBe('mask');
    expect(layerAt({ from: [15, 5, 50], dir: [0, 0, -1] }, heights, inside)).toBeNull();
    // A slanted look can slip past the edge of the upper sheets and still meet a lower one.
    expect(layerAt({ from: [-6, 5, 12], dir: [1, 0, -1] }, heights, inside)).toBe('copper');
  });
});

describe('the soldering iron', () => {
  const pads: Pad[] = [{ part: 'r1', joint: 0, at: [0, 0, 0] }, { part: 'r1', joint: 1, at: [30, 0, 0] }], flat = (p: readonly number[]) => [p[0], p[1], 1] as const;
  it('needs the 0.4 seconds from the plan', () => expect(HOLD).toBe(400));
  it('takes the closest pad, and a finger reaches further than a mouse', () => {
    expect(nearestPad(pads, flat, 26, 2, REACH.mouse)).toBe(pads[1]);
    expect(nearestPad(pads, flat, 0, 28, REACH.mouse)).toBeNull();
    expect(nearestPad(pads, flat, 0, 28, REACH.finger)).toBe(pads[0]);
  });
});

describe('taps in the hand', () => {
  const vibrate = vi.fn((_: number[]) => true);
  beforeEach(() => { vibrate.mockClear(); ws.set({ effects: true }); });
  const on = (n: object) => vi.stubGlobal('navigator', n);
  it('are short, and quiet where nobody asked for them', () => {
    for (const t of Object.values(TAPS)) expect(t.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(220);
    on({ vibrate, userActivation: { hasBeenActive: true } });
    expect(buzz('solder')).toBe(true);
    expect(vibrate).toHaveBeenCalledWith([18]);
    ws.set({ effects: false });
    expect(buzz('solder')).toBe(false);
    ws.set({ effects: true });
    on({ vibrate, userActivation: { hasBeenActive: false } });
    expect(buzz('spark')).toBe(false);
    // An iPhone or a computer has no such motor.
    on({});
    expect(buzz('win')).toBe(false);
    expect(vibrate).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

describe('the bare DHT22', () => {
  const read = (ohms: number | null) => {
    const c = new Circuit();
    c.parts = make([['uno', '', {}, [0, 0, 0]], ['dht22', 'e5 e6 e7 e8'], ['wire', 'a5 uno1.5V', { color: 'red' }], ['wire', 'a6 uno1.D4', { color: 'yellow' }], ['wire', 'a8 uno1.GND', { color: 'black' }], ...(ohms === null ? [] : [['res', 'b5 b6', { ohms }] as never])]);
    c.usb = true;
    for (let i = 0; i < 8; i++) c.step(33);
    return c.signals().inputs.dk4;
  };
  it('only talks with a resistor that pulls its line up', () => {
    expect(read(null)).toBeUndefined();
    expect([read(4700), read(10_000)]).toEqual([22, 22]);
    expect([read(100), read(470_000)]).toEqual([undefined, undefined]);
  });
});
