import { describe, expect, it } from 'vitest';
import { pack, unpack, type Snapshot } from '@/lib/storage/share';
import { choices, CHOICES, choose, clean, cleanSandbox, exportFile, fresh, importFile, KEY, load, save, TTL } from '@/lib/storage/workspace';
import { term } from '@/lib/sandbox/board';
import { KINDS } from '@/lib/sandbox/catalog';

const NOW = 1_800_000_000_000;
const H = 3_600_000;
function box(init?: string) {
  const m = new Map<string, string>(init === undefined ? [] : [[KEY, init]]);
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
const aged = (ms: number) => box(JSON.stringify({ ...fresh(NOW - ms), figure: 'l298n' }));

describe('48-hour workspace', () => {
  it('is exactly 172,800,000 ms', () => expect(TTL).toBe(48 * 60 * 60 * 1000));
  it('keeps a session last touched 47 h 59 min ago', () => {
    const s = aged(48 * H - 60_000);
    expect(load(s, NOW)).toMatchObject({ status: 'restored', workspace: { figure: 'l298n' } });
  });
  it('resets one last touched 48 h 01 min ago and purges the cache', () => {
    const s = aged(48 * H + 60_000);
    expect(load(s, NOW)).toMatchObject({ status: 'expired', workspace: { figure: 'sandbox', benches: {} } });
    expect(s.m.has(KEY)).toBe(false);
  });
  it('treats the boundary itself as still valid', () => {
    expect(load(aged(TTL), NOW).status).toBe('restored');
    expect(load(aged(TTL + 1), NOW).status).toBe('expired');
  });
  it('starts fresh when nothing is stored', () => expect(load(box(), NOW).status).toBe('new'));
  it('recovers from corrupt and outdated data', () => {
    for (const raw of ['', '{', 'null', '[]', '42', '{"version":0,"lastActiveAt":1}', '{"version":1}', '{"version":2,"lastActiveAt":1800000000000}', '{"version":1,"lastActiveAt":"now"}']) {
      const s = box(raw);
      expect(load(s, NOW), raw).toMatchObject({ status: 'corrupt', workspace: { figure: 'sandbox' } });
      expect(s.m.has(KEY)).toBe(false);
    }
  });
  it('repairs single bad fields and keeps the rest', () => {
    const w = clean({ ...fresh(NOW), figure: 'nope', wobble: 900, pcb: 'mint', theme: 'pink', benches: { led: { placed: ['r1', 5, 'r1'], usb: 'yes', lab: { ohms: 220, bad: {} }, done: ['build', 'fly'] }, hax: {} }, arena: { gains: { kp: 'x', kd: 9 } }, sandbox: { parts: [{ kind: 'led', at: ['e5', 'zz'] }, { kind: '<b>', at: ['e5'] }, 3] } }, NOW)!;
    expect(w).toMatchObject({ figure: 'sandbox', wobble: 100, pcb: 'mint', theme: null, arena: { gains: { kp: 60, kd: 9 } } });
    expect(w.benches.led).toEqual({ placed: ['r1'], soldered: [], usb: false, uploaded: false, lab: { ohms: 220 }, done: ['build'] });
    expect(Object.keys(w.benches)).toEqual(['led']);
    expect(w.sandbox.parts).toEqual([{ id: 'p0', kind: 'led', at: ['e5'], v: {} }]);
  });
  it('does not let a clock set in the future keep a session forever', () => {
    expect(clean({ ...fresh(NOW + 9e9) }, NOW)!.lastActiveAt).toBe(NOW);
  });
  it('survives a browser that blocks storage', () => {
    const blocked = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('full'); }, removeItem: () => { throw new Error('denied'); } };
    expect(load(blocked, NOW).status).toBe('new');
    expect(save(blocked, fresh(NOW))).toBe(false);
  });
  it('round trips through a file and refuses strangers', () => {
    const w = { ...fresh(NOW - 5 * H), figure: 'node' as const };
    expect(importFile(exportFile(w, NOW), NOW)).toEqual({ ...w, lastActiveAt: NOW });
    expect(importFile('{"app":"other"}', NOW)).toBeNull();
    expect(importFile('not json', NOW)).toBeNull();
  });
});

describe('choices about the device', () => {
  it('starts with sound effects on and the panel open', () => {
    expect(fresh(NOW)).toMatchObject({ effects: true, rail: true, lofi: false });
    expect(choices(box())).toEqual({});
  });
  it('remembers a choice for longer than the work, and one at a time', () => {
    const s = aged(48 * H + 60_000);
    choose(s, { effects: false });
    choose(s, { rail: false });
    expect(load(s, NOW).status).toBe('expired');
    expect(choices(s)).toEqual({ effects: false, rail: false });
    choose(s, { effects: true });
    expect(choices(s)).toEqual({ effects: true, rail: false });
  });
  it('does not take the silence of the old version, or of somebody else, for a choice', () => {
    const old = { ...fresh(NOW - H), effects: false, rail: false };
    expect(load(box(JSON.stringify(old)), NOW).workspace).toMatchObject({ effects: true, rail: true });
    expect(importFile(exportFile(old, NOW), NOW)).toMatchObject({ effects: true, rail: true });
  });
  it('shrugs at nonsense and at a browser that blocks storage', () => {
    for (const raw of ['', '{', 'null', '[]', '"off"', '{"effects":"no","rail":0}']) { const s = box(); s.m.set(CHOICES, raw); expect(choices(s), raw).toEqual({}); }
    const blocked = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('full'); }, removeItem: () => {} };
    expect(choices(blocked)).toEqual({});
    expect(() => choose(blocked, { effects: false })).not.toThrow();
  });
});

describe('what a table may hold', () => {
  it('keeps a wire on every terminal of every part, in the save and in a link', async () => {
    const lost: string[] = [];
    for (const k of KINDS) {
      const at = k.legs.map((l) => term(`${k.id}1`, l)), parts = at.map((h, i) => ({ id: `wire${i}`, kind: 'wire', at: [h, 'a1'], v: {} }));
      const back = cleanSandbox({ parts, boards: [], soldered: false }).parts;
      back.forEach((p, i) => { if (p.at[0] !== at[i]) lost.push(at[i]); });
    }
    expect(lost).toEqual([]);
    const s: Snapshot = { figure: 'sandbox', bench: { placed: [], soldered: [], usb: true, uploaded: false, code: 'void setup() {}', py: 'print("halo")', lab: { sketch: 'mine', pysketch: 'mine' }, done: [] }, sandbox: { parts: [{ id: 'wire1', kind: 'wire', at: ['volt251.X1~+', 'rpi41.IO17~GPIO17'], v: {} }], boards: [], soldered: false } };
    expect(await unpack(await pack(s))).toMatchObject({ bench: { code: 'void setup() {}', py: 'print("halo")', lab: { pysketch: 'mine' } }, sandbox: { parts: [{ at: ['volt251.X1~+', 'rpi41.IO17~GPIO17'] }] } });
  });
});
describe('share link', () => {
  const snap: Snapshot = { figure: 'sandbox', bench: { placed: ['a'], soldered: [], usb: true, uploaded: true, code: 'void setup() {}\n// halo ✓ Ω\nvoid loop() {}\n'.repeat(20), lab: { ohms: 220 }, done: ['build'] }, sandbox: { parts: [{ id: 'p1', kind: 'res', at: ['a5', 'a9'], v: { ohms: 330 } }], module: true, soldered: false } };
  it('round trips, compressed and URL safe', async () => {
    const code = await pack(snap);
    expect(code).toMatch(/^z[A-Za-z0-9_-]+$/);
    expect(code.length).toBeLessThan(JSON.stringify(snap).length / 2);
    expect(await unpack(code)).toEqual(snap);
  });
  it('returns null for damaged or hostile links', async () => {
    const code = await pack(snap);
    for (const c of ['', 'z', 'zAAAA', 'x123', code.slice(0, 40), `j${btoa('{"v":1,"f":"nope"}')}`, `j${btoa('{"v":9}')}`, 'z%%%']) expect(await unpack(c), c).toBeNull();
    const bomb = await new Response(new Blob([new Uint8Array(3e6)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
    expect(await unpack('z' + Buffer.from(bomb).toString('base64url'))).toBeNull();
  });
});
