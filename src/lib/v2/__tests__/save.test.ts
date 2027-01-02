import { describe, expect, it } from 'vitest';
import { QUIZ_KEY } from '@/lib/quiz/score';
import { pack, unpack } from '@/lib/storage/share';
import { CHOICES, clean, cleanBench, exportFile, fresh, importFile, KEY, load, save, TTL, type Workspace } from '@/lib/storage/workspace';
import { comeBack } from '../aside';
import { EVERYTHING, GENERATION } from '../generation';
import { KEPT, outdated, SEEN, solvedOf, sweep } from '../save';
import { passed, progress, solvedCount, solvedRow } from '../topics';

const NOW = 1_800_000_000_000, H = 3_600_000;
function box(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
/** A save exactly as the first version wrote it, without a single field of the second. */
const V1 = {
  version: 1, lastActiveAt: NOW - 3 * H, figure: 'uno', wobble: 40, pcb: 'mint', theme: 'dark', lang: 'en',
  benches: { uno: { placed: ['r1'], soldered: ['r1'], usb: true, uploaded: true, code: 'void setup() {}\nvoid loop() {}', lab: { speed: 5, sketch: 'mine' }, done: ['build', 'solder', 'power', 'code'] } },
  sandbox: { parts: [{ id: 'p0', kind: 'led', at: ['e5'], v: {} }], boards: [] },
};
const old = (ms = 3 * H) => box({ [KEY]: JSON.stringify({ ...V1, lastActiveAt: NOW - ms }) });

describe('a save from the first version', () => {
  it('opens as it was, with safe defaults for everything new', () => {
    const { status, workspace: w } = load(old(), NOW);
    expect(status).toBe('restored');
    expect(w).toMatchObject({ figure: 'uno', wobble: 40, pcb: 'mint', theme: 'dark', lang: 'en', benches: { uno: { code: V1.benches.uno.code, done: ['build', 'solder', 'power', 'code'] } } });
    expect(w.sandbox.parts.map((p) => p.kind)).toEqual(['led']);
    expect([solvedOf(w), w.codingMode ?? 'code', w.holdToSolderMode ?? false, w.aside]).toEqual([{}, 'code', false, undefined]);
    expect(solvedRow(w)).toBe('0000000000');
    // Work done before counts for the certificate as well.
    expect([progress(w), passed(w)]).toEqual([1, [false, false, true, false, false, false, false]]);
  });
  it('still ends after 48 hours and not a minute earlier', () => {
    expect(TTL).toBe(48 * H);
    expect(load(old(48 * H - 60_000), NOW).status).toBe('restored');
    expect(load(old(48 * H + 60_000), NOW)).toMatchObject({ status: 'expired', workspace: { figure: 'sandbox' } });
  });
  it('survives the ordinary deploys', () => {
    expect([GENERATION, EVERYTHING].every((n) => Number.isInteger(n) && n >= 0)).toBe(true);
    expect(outdated(V1, 0)).toBe(false);
    expect(load(old(), NOW, 0).status).toBe('restored');
  });
});

describe('a save from the second version', () => {
  const aside = { puzzle: 'strap', sandbox: { parts: [{ id: 'p0', kind: 'led', at: ['e5'], v: {} }], boards: [] }, bench: cleanBench({ code: 'int a;', usb: true }), spent: 61_000, hints: 2 };
  const full = { ...fresh(NOW), debugChallengesSolved: { band: 41_200, strap: 90_000 }, codingMode: 'blocks', holdToSolderMode: true, aside, gen: 3, benches: { sandbox: { ...cleanBench({}), blocks: '[{"t":"wait"}]', made: 'void loop() {}' } } } as unknown as Workspace;
  it('comes back whole', () => {
    const b = box();
    expect(save(b, full)).toBe(true);
    const { status, workspace: w } = load(b, NOW + H, 3);
    expect(status).toBe('restored');
    expect(w).toMatchObject({ debugChallengesSolved: { band: 41_200, strap: 90_000 }, codingMode: 'blocks', holdToSolderMode: true, aside: { puzzle: 'strap', spent: 61_000, hints: 2, bench: { code: 'int a;', usb: true } }, benches: { sandbox: { blocks: '[{"t":"wait"}]', made: 'void loop() {}' } } });
    expect([solvedCount(w), solvedRow(w)]).toEqual([2, '1000000010']);
    expect(importFile(exportFile(w, NOW), NOW)).toEqual({ ...w, lastActiveAt: NOW });
  });
  it('drops what it cannot understand and keeps the rest', () => {
    const w = clean({ ...fresh(NOW), debugChallengesSolved: { band: 5, '<b>': 1, ground: 'soon', sleep: -4, address: Infinity }, codingMode: 'telepathy', holdToSolderMode: 'yes', aside: { puzzle: '../x' } }, NOW)!;
    expect([w.debugChallengesSolved, w.codingMode, w.holdToSolderMode, w.aside]).toEqual([{ band: 5 }, undefined, undefined, undefined]);
    for (const bad of [null, [], 'x', 7]) expect(clean({ ...fresh(NOW), debugChallengesSolved: bad, aside: bad }, NOW)).toMatchObject({ figure: 'sandbox' });
    expect(cleanBench({ blocks: 3, made: 'x' })).not.toHaveProperty('blocks');
    expect(cleanBench({ blocks: 'x'.repeat(1e6), made: 'y'.repeat(1e6) })).toMatchObject({ blocks: 'x'.repeat(20_000), made: 'y'.repeat(40_000) });
  });
  it('gives the same empty answer every time, so nothing is drawn twice', () => {
    expect(solvedOf({})).toBe(solvedOf({}));
  });
  it('puts the own build back when a puzzle leaves the table', () => {
    const w = clean(full, NOW)!, back = comeBack(w)!;
    expect(back.sandbox.parts.map((p) => p.kind)).toEqual(['led']);
    expect([back.benches.sandbox?.code, back.aside]).toEqual(['int a;', undefined]);
    expect(comeBack({ ...w, aside: { ...w.aside!, bench: null } })!.benches).not.toHaveProperty('sandbox');
    expect(comeBack({ ...w, aside: undefined })).toBeNull();
  });
  it('shares blocks in a link, and keeps badges and the waiting build private', async () => {
    const got = await unpack(await pack({ figure: 'sandbox', bench: full.benches.sandbox!, sandbox: full.sandbox }));
    expect(got!.bench).toMatchObject({ blocks: '[{"t":"wait"}]', made: 'void loop() {}' });
    expect(JSON.stringify(got)).not.toMatch(/debugChallengesSolved|aside|41200/);
  });
});

describe('a deploy that asks every device to start over', () => {
  it('clears an older save before its 48 hours are over, and leaves language and theme alone', () => {
    const b = old(), { status, workspace: w } = load(b, NOW, 7);
    expect(status).toBe('cleared');
    expect(w).toMatchObject({ figure: 'sandbox', benches: {}, theme: 'dark', lang: 'en' });
    expect(w.sandbox.parts).toEqual([]);
    expect(b.m.has(KEY)).toBe(false);
  });
  it('does so once: what is written afterwards stays', () => {
    const b = old();
    save(b, { ...load(b, NOW, 7).workspace, figure: 'led', gen: 7 });
    expect(load(b, NOW + H, 7)).toMatchObject({ status: 'restored', workspace: { figure: 'led' } });
    expect(load(b, NOW + H, 8).status).toBe('cleared');
  });
  it('calls a save that is both old and late simply late, and a broken one broken', () => {
    expect(load(old(49 * H), NOW, 7).status).toBe('expired');
    expect(load(box({ [KEY]: '{' }), NOW, 7).status).toBe('corrupt');
  });
  it('touches scores and choices only when that was asked for, and only once', () => {
    expect([...KEPT]).toEqual([QUIZ_KEY, CHOICES]);
    const b = box({ [QUIZ_KEY]: '{"a":1}', [CHOICES]: '{"effects":false}', other: 'x' });
    expect([sweep(b, KEPT, 0), b.m.size]).toEqual([false, 3]);
    expect(sweep(b, KEPT, 5)).toBe(true);
    expect([...b.m.entries()]).toEqual([['other', 'x'], [SEEN, '5']]);
    b.setItem(QUIZ_KEY, '{"b":2}');
    expect([sweep(b, KEPT, 5), b.m.get(QUIZ_KEY)]).toEqual([false, '{"b":2}']);
    const blocked = { getItem: () => { throw new Error('denied'); }, setItem: () => {}, removeItem: () => {} };
    expect(sweep(blocked, KEPT, 5)).toBe(false);
  });
});
