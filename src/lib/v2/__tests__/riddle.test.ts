import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Workspace } from '@/lib/storage/workspace';

// The stores write the theme and the language to the page, so there has to be something that looks like one.
vi.stubGlobal('document', { documentElement: { dataset: {}, lang: 'id' }, hidden: false, addEventListener: () => {}, removeEventListener: () => {}, querySelector: () => null });
const shelf = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => shelf.get(k) ?? null, setItem: (k: string, v: string) => void shelf.set(k, v), removeItem: (k: string) => void shelf.delete(k) });
const { cleanBench, fresh } = await import('@/lib/storage/workspace');
const { codeOf, sketchId, ws } = await import('@/lib/workbench/state');
const { FIGURES, openKit, openTemplate, build, saved, spell, undo } = await import('@/lib/sandbox/session');
const { KITS } = await import('@/lib/sandbox/kits');
const { assemble, pack, TEMPLATES } = await import('@/lib/sandbox/recipes');
const { STARTERS } = await import('@/lib/sandbox/starters');
const { ANSWER, clock, enter, hint, leave, nextPuzzle, puzzleNow, reveal } = await import('../riddle');
const { PUZZLES } = await import('../puzzles');

const OWN = STARTERS[0], HOME = OWN.parts.map((p) => p.kind).sort().join();
const CODE = 'void setup() {}\nvoid loop() { /* mine */ }', kinds = () => saved().parts.map((p) => p.kind).sort().join(), now = (): Workspace => ws.get();
const mine = () => codeOf(FIGURES.uno, now().benches.sandbox ?? cleanBench({}));
/** A visitor with a build and a sketch of their own. */
beforeEach(() => {
  ws.set({ ...fresh(Date.now()), effects: false, aside: undefined, debugChallengesSolved: undefined, sandbox: { parts: [...OWN.parts], boards: [...OWN.boards], soldered: false }, benches: { sandbox: cleanBench({ code: CODE, usb: true, lab: { sketch: 'mine' } }) } });
});

describe('a puzzle on the table', () => {
  it('keeps the own build aside and gives it back untouched', () => {
    enter('ground');
    expect([puzzleNow()?.id, kinds().includes('l298'), now().aside?.sandbox.parts.length]).toEqual(['ground', true, OWN.parts.length]);
    expect(mine()).not.toBe(CODE);
    // A second puzzle must not take the first one for the visitor's own work.
    enter('band');
    expect([puzzleNow()?.id, now().aside?.sandbox.parts.map((p) => p.kind).sort().join()]).toEqual(['band', HOME]);
    leave();
    expect([puzzleNow(), kinds(), mine(), now().benches.sandbox?.usb]).toEqual([null, HOME, CODE, true]);
  });
  it('gives three hints and then the answer, which earns no badge', () => {
    enter('band');
    for (let i = 1; i <= 5; i++) { hint(); expect(now().aside?.hints).toBe(Math.min(3, i)); }
    reveal();
    expect(now().aside?.hints).toBe(ANSWER);
    expect(saved().parts.find((p) => p.kind === 'res')?.v.ohms).toBe(220);
    expect(now().debugChallengesSolved).toBeUndefined();
  });
  it('makes way for a finished project, which brings its own rules, and undo leads home', () => {
    const t = TEMPLATES.find((x) => x.id === 'gate')!;
    enter('band');
    openTemplate(t);
    expect([now().aside, now().benches.sandbox?.lab.rules, sketchId(FIGURES.uno, now().benches.sandbox!)]).toEqual([undefined, pack(t.rules), 'easy']);
    expect(saved().parts.length).toBe(assemble(t.rules)!.parts.length);
    undo();
    expect([kinds(), now().aside]).toEqual([HOME, undefined]);
  });
  it('makes way for rules from easy mode, a kit and a message as well', () => {
    const rules = TEMPLATES.find((x) => x.id === 'bell')!.rules;
    enter('ground');
    expect(build(rules)).toBe(true);
    expect([now().aside, now().benches.sandbox?.lab.rules]).toEqual([undefined, pack(rules)]);
    for (const open of [() => openKit(KITS[0]), () => spell('HALO')]) { enter('sleep'); open(); expect(now().aside).toBeUndefined(); undo(); expect(now().aside).toBeUndefined(); }
  });
});

describe('the list of puzzles', () => {
  it('goes on with the next one that is not solved, and around the corner', () => {
    expect(nextPuzzle('band')?.id).toBe('ground');
    ws.set({ debugChallengesSolved: { ground: 1, brownout: 1 } });
    expect([nextPuzzle('band')?.id, nextPuzzle('strap')?.id]).toEqual(['sleep', 'band']);
    ws.set({ debugChallengesSolved: Object.fromEntries(PUZZLES.map((p) => [p.id, 1])) });
    expect(nextPuzzle('band')).toBeNull();
  });
  it('shows the time like a stopwatch', () => {
    expect([0, 999, 61_000, 3_600_000, 3_723_000].map(clock)).toEqual(['00:00', '00:00', '01:01', '1:00:00', '1:02:03']);
  });
});
