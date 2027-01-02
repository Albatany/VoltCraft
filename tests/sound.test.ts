import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const on = new Map<string, Set<(e: unknown) => void>>();
let born = 0, struck = 0, used = false;
/** Whatever the engine asks of a sound node goes well. */
const node: unknown = new Proxy(() => node, {
  apply: () => node, set: () => true,
  get: (_, k) => (k === 'state' ? 'running' : k === 'currentTime' ? Date.now() / 1000 : k === 'sampleRate' ? 8 : k === 'getChannelData' ? () => [] : k === 'createBufferSource' ? () => { struck++; return node; } : node),
});
beforeEach(() => {
  vi.resetModules(); vi.useFakeTimers({ now: 1000 });
  on.clear(); born = struck = 0; used = false;
  vi.stubGlobal('AudioContext', class { constructor() { born++; return node as object; } });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('navigator', { userActivation: { get hasBeenActive() { return used; } } });
  vi.stubGlobal('addEventListener', (n: string, f: (e: unknown) => void) => void on.set(n, (on.get(n) ?? new Set()).add(f)));
  vi.stubGlobal('removeEventListener', (n: string, f: (e: unknown) => void) => void on.get(n)?.delete(f));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const engine = () => import('@/lib/audio/engine');
const send = (type: string, x = 0) => [...(on.get(type) ?? [])].forEach((f) => f({ type, pointerType: 'touch', clientX: x, clientY: 0 }));
/** A finger comes down and is lifted again, perhaps somewhere else. Lifting it is what a browser counts as a touch. */
const finger = (to: number, meanwhile = () => {}) => { send('pointerdown'); meanwhile(); used = true; send('pointerup', to); send('touchend'); if (to < 9) send('click'); };

test('a finger that only turns the table does not start the sound, and the next tap does', async () => {
  const { setEffects, play } = await engine();
  setEffects(true);
  play('plug');
  vi.advanceTimersByTime(3000);
  finger(200); vi.advanceTimersByTime(1000);
  expect(born).toBe(0);
  finger(0); expect(born).toBe(0);
  vi.advanceTimersByTime(100); expect(born).toBe(1);
  finger(0); vi.advanceTimersByTime(1000); expect(born).toBe(1);
});
test('the first part that is dropped somewhere is heard', async () => {
  const { setEffects, play } = await engine();
  setEffects(true);
  finger(200, () => vi.advanceTimersByTime(900)); play('snap');
  expect([born, struck]).toEqual([0, 0]);
  vi.advanceTimersByTime(200);
  expect([born, struck]).toEqual([1, 1]);
});
test('music that was left on starts with any touch, and at once when it is switched on', async () => {
  const { setLofi } = await engine();
  setLofi(true); finger(200); vi.advanceTimersByTime(100);
  expect(born).toBe(1);
  setLofi(false); setLofi(true);
  expect(born).toBe(1);
  vi.resetModules();
  (await engine()).setLofi(true);
  expect(born).toBe(2);
});
