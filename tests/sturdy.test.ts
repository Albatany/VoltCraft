import { afterEach, describe, expect, it, vi } from 'vitest';

/** What the site does when something it counts on is missing. */
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

describe('a browser that blocks storage', () => {
  it('starts all the same, and says that nothing is kept', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('document', { documentElement: { dataset: { lang: 'id', theme: 'dark' }, lang: 'id' }, hidden: false, addEventListener() {} });
    vi.stubGlobal('addEventListener', () => {});
    vi.stubGlobal('localStorage', null);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new DOMException('no', 'SecurityError'); } });
    const { boot, note, prefer, reset, ws } = await import('@/lib/workbench/state');
    expect(boot).not.toThrow();
    expect(() => prefer({ effects: false })).not.toThrow();
    expect(ws.get().effects).toBe(false);
    vi.advanceTimersByTime(600);
    expect(note.get().saved).toBe('failed');
    expect(reset).not.toThrow();
    vi.useRealTimers();
  });
});

describe('a page that is older than the site', () => {
  /** Two files are missing at the same moment, as it happens with a part that has styles of its own. */
  const visit = async (answer: () => Promise<{ status: number }>, last = 0) => {
    const shelf = new Map(last ? [['voltcraft:renewed', String(last)]] : []), replace = vi.fn();
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => shelf.get(k) ?? null, setItem: (k: string, v: string) => void shelf.set(k, v) });
    const place = { href: 'https://site/?fig=l298n', replace };
    vi.stubGlobal('location', place);
    vi.stubGlobal('fetch', vi.fn(answer));
    const { renew } = await import('@/lib/renew');
    const both = Promise.all([renew('/_next/static/chunks/a.js'), renew('/_next/static/chunks/b.css')]);
    // The bench goes back to the empty table in the meantime.
    place.href = 'https://site/';
    await both;
    return replace.mock.calls.flat();
  };
  it('loads itself again once, at the address that was asked for', async () => { expect(await visit(async () => ({ status: 404 }))).toEqual(['https://site/?fig=l298n']); });
  it('does not go round in circles', async () => { expect(await visit(async () => ({ status: 404 }), Date.now() - 5000)).toEqual([]); });
  it('stays as it is without a connection, or when the file is there after all', async () => {
    expect(await visit(async () => { throw new TypeError('offline'); })).toEqual([]);
    expect(await visit(async () => ({ status: 200 }))).toEqual([]);
  });
});
