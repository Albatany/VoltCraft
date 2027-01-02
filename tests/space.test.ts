import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Frame } from '@/lib/solid/view';

/** What the graphics chip was asked to draw, without a graphics chip. */
const shown: Frame[] = [];
vi.mock('@/lib/solid/view', async (real) => ({ ...(await real<object>()), View: class { lost = false; ready = true; show(f: Frame) { shown.push(f); } cost() { return 12; } forget() {} has() { return true; } setFont() {} free() {} } }));

let queue: ((t: number) => void)[] = [], now = 0;
const on = new Map<string, (e: unknown) => void>();
/** Lets the screen show `n` pictures, and tells how many the table drew for each of them. */
const screen = (n: number, ms = 16) => Array.from({ length: n }, () => { now += ms; vi.setSystemTime(now); vi.advanceTimersByTime(ms); const todo = queue, had = shown.length; queue = []; todo.forEach((f) => f(now)); return shown.length - had; });
beforeEach(() => {
  shown.length = 0; queue = []; on.clear(); now = 1000;
  vi.useFakeTimers({ now, toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  const eye = class { constructor(private f: (l: unknown[]) => void) {} observe() { this.f([{ isIntersecting: true }]); } disconnect() {} };
  vi.stubGlobal('ResizeObserver', eye); vi.stubGlobal('IntersectionObserver', eye);
  vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => queue.push(f)); vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('performance', { now: () => now }); vi.stubGlobal('devicePixelRatio', 2); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('document', { hidden: false, documentElement: { dataset: { theme: 'light' } } }); vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '#123456' }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
async function table() {
  const { Space } = await import('@/lib/solid/space');
  const el = { clientWidth: 390, clientHeight: 600, clientLeft: 0, clientTop: 0, dataset: {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) }, canvas = { style: {}, addEventListener: (n: string, f: (e: unknown) => void) => on.set(n, f), removeEventListener() {}, setPointerCapture() {} };
  return new Space(el as unknown as HTMLElement, canvas as unknown as HTMLCanvasElement, { font: 'x', look: () => ({ theme: 'light', pcb: 'blue', k: 0.5, real: false }) });
}
const finger = (type: string, x: number) => on.get(type)!({ pointerId: 1, pointerType: 'touch', clientX: x, clientY: 300, button: 0, buttons: 1 });

test('a table that was flicked draws one picture at a time until it stands still', async () => {
  const sp = await table();
  screen(20);
  finger('pointerdown', 100);
  for (let x = 120; x <= 260; x += 20) { finger('pointermove', x); screen(1); }
  const from = sp.cam.yaw;
  finger('pointerup', 260);
  const after = screen(120);
  // It used to ask for two pictures with every picture, so the seventh came with forty others.
  expect(Math.max(...after)).toBe(1);
  expect(after.slice(0, 30)).toEqual(Array(30).fill(1));
  expect(after.slice(-40)).toEqual(Array(40).fill(0));
  expect(Math.abs(sp.cam.yaw - from)).toBeGreaterThan(0.3);
});
test('a turning table is drawn with fewer pixels on a weak chip, and completely once it rests', async () => {
  const { rate } = await import('@/lib/solid/quality'), sp = await table();
  rate(50);
  screen(20); shown.length = 0;
  finger('pointerdown', 100); finger('pointermove', 120); finger('pointermove', 140); screen(2);
  expect(shown.at(-1)).toMatchObject({ full: 2, dpr: 1, smooth: false, shadows: true, plain: 0 });
  await new Promise<void>((r) => { now += 200; r(); });
  finger('pointerup', 140); screen(40);
  expect(shown.at(-1)).toMatchObject({ full: 2, dpr: 2, smooth: true });
  // Somebody asks again and again, but nothing on the table has changed.
  const had = shown.length;
  for (let i = 0; i < 30; i++) { sp.wake(); screen(1); }
  expect(shown.length).toBe(had);
});
test('a turning table stays readable on a screen with one pixel per point', async () => {
  const { rate } = await import('@/lib/solid/quality');
  for (const [dense, soft] of [[1, 0.7], [0.5, 0.5]]) {
    vi.stubGlobal('devicePixelRatio', dense);
    const sp = await table();
    rate(50); screen(20);
    finger('pointerdown', 100); finger('pointermove', 120); finger('pointermove', 140); screen(2);
    expect(shown.at(-1)).toMatchObject({ full: dense, dpr: soft });
    finger('pointerup', 140); sp.destroy();
  }
});
test('a flicked table turns as far in the same time on a slow screen, and a weak chip does not hold it back', async () => {
  const { rate } = await import('@/lib/solid/quality');
  const flick = async (ms: number, chip: number) => {
    const sp = await table();
    rate(chip); screen(20);
    finger('pointerdown', 100);
    for (let x = 120; x <= 260; x += 20) { finger('pointermove', x); screen(1); }
    const from = sp.cam.yaw, t = now;
    let yaw = from, end = t, moves = 0;
    finger('pointerup', 260);
    while (now < t + 4000) { screen(1, ms); if (sp.cam.yaw !== yaw) { yaw = sp.cam.yaw; end = now; moves++; } }
    sp.destroy();
    return { turned: Math.abs(yaw - from), took: end - t, moves };
  };
  const fast = await flick(16, 12), slow = await flick(64, 12), weak = await flick(16, 50);
  expect(slow.turned / fast.turned).toBeCloseTo(1, 1);
  expect(slow.took).toBeLessThan(fast.took * 1.2);
  expect(weak).toEqual(fast);
});
test('a device that falls behind while a finger turns the table gets a lighter drawing', async () => {
  const { drawing, rate, tierNow, TIERS } = await import('@/lib/solid/quality'), sp = await table();
  rate(12); screen(20);
  const at = drawing.get().level;
  finger('pointerdown', 100); finger('pointermove', 120);
  // Browsers hand over where the finger is right before the picture, not when it moved.
  const turn = (n: number, ms: () => number) => { for (let i = 0; i < n; i++) { now += ms(); vi.setSystemTime(now); finger('pointermove', 120 + (i % 9) * 10); screen(1, 0); } };
  turn(60, () => 16); expect(drawing.get().level).toBe(at);
  turn(90, () => (tierNow() === TIERS[at] ? 40 : 17)); expect(drawing.get().level).toBe(at - 1);
  sp.destroy();
});
