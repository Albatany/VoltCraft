import { describe, expect, test } from 'vitest';
import { Gauge, TIERS } from '@/lib/solid/quality';

/** A device whose pictures take a while that depends on the drawing. */
const run = (ms: (level: number) => number, frames = 3000, start = TIERS.length - 1, top?: number) => { const g = new Gauge(start, top), seen = [g.level]; for (let i = 0; i < frames; i++) if (g.note(ms(g.level))) seen.push(g.level); return { level: g.level, seen }; };
describe('the drawing', () => {
  test('gets cheaper from top to bottom', () => { for (let i = 1; i < TIERS.length; i++) { expect(TIERS[i].move).toBeGreaterThanOrEqual(TIERS[i - 1].move); expect(TIERS[i].rest).toBeGreaterThanOrEqual(TIERS[i - 1].rest); expect(TIERS[i].plain).toBeLessThanOrEqual(TIERS[i - 1].plain); expect(TIERS[i].pace).toBeLessThanOrEqual(TIERS[i - 1].pace); } });
  test('stays complete on a fast device', () => { expect(run(() => 16.7).seen).toEqual([3]); expect(run(() => 8.3).seen).toEqual([3]); });
  test('steps down until a slow one keeps up, and stays there', () => {
    expect(run((l) => [18, 24, 36, 45][l])).toEqual({ level: 1, seen: [3, 2, 1] });
    expect(run((l) => [30, 48, 80, 140][l]).level).toBe(0);
    // Three pictures a second: nobody should have to wait for eighteen of them.
    expect(run((l) => [60, 120, 250, 333][l], 8)).toEqual({ level: 0, seen: [3, 0] });
  });
  test('ignores a hiccup among smooth pictures', () => {
    let i = 0;
    expect(run(() => (++i % 23 === 0 ? 750 : 16.7)).seen).toEqual([3]);
    expect(run(() => (++i % 4 === 0 ? 400 : 16.7), 400).seen).toEqual([3]);
  });
  test('comes back when the drawing was not the reason', () => {
    // A battery saver that allows 30 pictures a second, whatever is drawn.
    const { level, seen } = run(() => 33.3);
    expect(level).toBe(3); expect(seen).toEqual([3, 2, 1, 3]);
  });
  test('looks up once after a long smooth stretch, and never flutters', () => {
    let busy = true, n = 0;
    const g = new Gauge(3), seen: number[] = [];
    for (let i = 0; i < 6000; i++) { if (++n > 60) busy = false; if (g.note(busy ? [15, 22, 32, 60][g.level] : 9)) seen.push(g.level); }
    expect(g.level).toBeGreaterThanOrEqual(2); expect(seen.length).toBeLessThan(5);
    expect(run((l) => [8, 8, 8, 40][l], 20000).seen.length).toBeLessThan(6);
  });
  test('never rises above what somebody chose', () => { expect(run(() => 6, 5000, 1, 1).seen).toEqual([1]); });
});
