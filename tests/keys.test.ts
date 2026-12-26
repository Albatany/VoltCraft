import { beforeEach, describe, expect, it } from 'vitest';
import { combo, hits, KEYS, typing } from '@/lib/keys';
import { autoBoard, autoPlace, box, copyPart, nudge, pastePart, redo, remove, saved, undo } from '@/lib/sandbox/session';
import { session, ws } from '@/lib/workbench/state';

const press = (key: string, o: Partial<Record<'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey', boolean>> = {}) => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...o });
const el = (tag: string, type = '') => ({ tagName: tag.toUpperCase(), type }) as unknown as Element;

describe('keys', () => {
  it('leave the browser its own', () => {
    const theirs = ['T', 'W', 'N', 'R', 'L', 'D', 'P', 'S', 'F', 'A', 'X', '+', '-', '0', 'Tab'].map((k) => `Ctrl+${k}`);
    for (const k of KEYS) for (const c of k.keys) { expect(theirs, `${k.id} ${c}`).not.toContain(c); expect(c, k.id).not.toMatch(/^(F\d+|Alt)/); }
  });
  it('are read the same on every keyboard', () => {
    expect(combo(press('z', { ctrlKey: true }))).toBe('Ctrl+Z');
    expect(combo(press('z', { metaKey: true }))).toBe('Ctrl+Z');
    expect(combo(press('Z', { ctrlKey: true, shiftKey: true }))).toBe('Ctrl+Shift+Z');
    expect(combo(press('R'))).toBe('R');
    expect(combo(press('+', { shiftKey: true }))).toBe('+');
    expect(combo(press('='))).toBe('+');
    expect(combo(press('=', { ctrlKey: true }))).toBe('Ctrl+=');
    expect(combo(press('z', { altKey: true, ctrlKey: true }))).toBeNull();
  });
  it('mean what people expect', () => {
    expect(hits(press('z', { ctrlKey: true }))).toEqual(['undo']);
    expect(hits(press('y', { ctrlKey: true }))).toEqual(['redo']);
    expect(hits(press('Z', { ctrlKey: true, shiftKey: true }))).toEqual(['redo']);
    expect(hits(press('Delete'))).toEqual(['remove']);
    expect(hits(press('ArrowLeft'))[0]).toBe('move');
    expect(hits(press('q'))).toEqual([]);
  });
  it('wait while somebody writes', () => {
    expect(typing(el('textarea'))).toBe(true);
    expect(typing(el('input', 'text'))).toBe(true);
    expect(typing(el('input', 'range'))).toBe(false);
    expect(typing(el('button'))).toBe(false);
    expect(typing(null)).toBe(false);
  });
});

describe('steps on the table', () => {
  const now = () => JSON.stringify(saved());
  beforeEach(() => { ws.set({ sandbox: { parts: [], boards: [], soldered: false } }); while (box.get().past) undo(); ws.set({ sandbox: { parts: [], boards: [], soldered: false } }); });
  it('go back and forward again', () => {
    const states = [now()];
    autoBoard(30); states.push(now());
    autoPlace('sonar'); states.push(now());
    remove('sonar1'); states.push(now());
    for (let i = 2; i >= 0; i--) { undo(); expect(now()).toBe(states[i]); }
    for (let i = 1; i <= 3; i++) { redo(); expect(now()).toBe(states[i]); }
    redo();
    expect(now()).toBe(states[3]);
  });
  it('forget what was undone once something new is built', () => {
    autoBoard(30); autoPlace('led'); undo();
    expect(box.get().future).toBe(1);
    autoPlace('res');
    expect(box.get().future).toBe(0);
    const s = now(); redo();
    expect(now()).toBe(s);
  });
  it('move a part by one hole, and a quick series is one step to undo', () => {
    autoBoard(30); autoPlace('sonar');
    const s = now(), at = () => saved().parts[0].at[0], first = at();
    expect(nudge('sonar1', 1, 0)).toBe(true); expect(nudge('sonar1', 1, 0)).toBe(true);
    expect(Number(at().slice(1))).toBe(Number(first.slice(1)) + 2);
    undo();
    expect(now()).toBe(s);
  });
  it('stay as they are at the edge', () => {
    autoBoard(10); autoPlace('sonar');
    while (nudge('sonar1', -1, 0));
    const s = now(), past = box.get().past;
    expect(nudge('sonar1', -1, 0)).toBe(false);
    expect([now(), box.get().past]).toEqual([s, past]);
  });
  it('copy a part with its settings', () => {
    autoBoard(30); const id = autoPlace('res', { ohms: 4700 })!;
    session.set({ sel: id });
    expect(copyPart()).toBe(true); expect(pastePart()).toBe(true);
    const all = saved().parts.filter((p) => p.kind === 'res');
    expect(all.map((p) => p.v.ohms)).toEqual([4700, 4700]);
    expect(new Set(all.flatMap((p) => p.at)).size).toBe(4);
  });
});
