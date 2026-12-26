import { describe, expect, it } from 'vitest';
import { compile } from '@/lib/runtime/compile';
import { isTerm, stack, valid } from '@/lib/sandbox/board';
import { defaults, ends, find, isMcu, KIND, KINDS } from '@/lib/sandbox/catalog';
import { EXTRA } from '@/lib/sandbox/extra';
import { canWire, needsMcu, openLegs, wireUp, type Wired } from '@/lib/sandbox/hooks';
import { assemble, TEMPLATES } from '@/lib/sandbox/recipes';
import { sketchFor } from '@/lib/sandbox/samples';
import { extent, obstacles, roomFor, sane, sizeOn, type Bench } from '@/lib/sandbox/table';
import { Trace } from '@/lib/sandbox/trace';
import type { SandboxPart } from '@/lib/storage/workspace';
import { play } from './play';

/** Puts a part down the way one tap in the catalogue does. */
function put(b: Bench, kind: string, v: SandboxPart['v'] = {}): string {
  const k = KIND[kind], at = find(k, b.parts, b.boards), all = { ...defaults(k), ...v };
  let n = 1; while (b.parts.some((p) => p.id === `${kind}${n}`)) n++;
  const id = `${kind}${n}`;
  if (at) b.parts.push({ id, kind, at, v: all }); else { const [w, d] = sizeOn({ kind, v: all }, 0), { hi } = extent(b), on = roomFor(w, d, b.parts.length ? [0, hi[1]] : [0, 0], obstacles(b))!; b.parts.push({ id, kind, at: [], v: all, on: [...on, 0] }); }
  return id;
}
const bench = (mcu: string | null, boards = 1): Bench => { const b: Bench = { parts: [], boards: boards ? stack({ cols: 30, boards }) : [], soldered: false }; if (mcu) put(b, mcu); return b; };
function wired(b: Bench, id: string): Bench {
  const w = wireUp(id, b);
  expect(typeof w, `${id}: ${typeof w === 'string' ? w : ''}`).toBe('object');
  const { parts, boards } = w as Wired, next = { parts, boards, soldered: false };
  // Everything it adds must survive the door that saved benches come through.
  expect(sane(next).parts.map((p) => p.id), id).toEqual(parts.map((p) => p.id));
  return next;
}
const WIREABLE = KINDS.filter((k) => canWire(k.id));
/** Runs a bench and says what went wrong. */
function trial(b: Bench, seconds: number): string[] {
  const s = sketchFor(b.parts, 'en');
  if (!s) return ['no sketch'];
  const p = play(b.parts, s.code);
  if (p.diags.length) return [`${p.diags[0].line}: ${p.diags[0].msg.en}\n${s.code}`];
  p.go(seconds);
  return [...(p.run.crash ? [`crash ${p.run.crash.msg.en}`] : []), ...p.c.events.map((e) => `${e.part} ${e.why}`), ...(p.c.tripped ? ['tripped'] : []), ...(p.c.awake ? [] : ['asleep'])];
}

describe('wiring a part up', () => {
  for (const mcu of ['uno', 'nano', 'esp32']) it(`connects every kind to an ${mcu}`, () => {
    const bad: string[] = [];
    for (const k of WIREABLE) for (const boards of mcu === 'nano' ? [1] : [1, 0]) {
      const b = bench(mcu, boards), id = put(b, k.id), w = wireUp(id, b);
      // On a breadboard a supply already stands on the rails.
      if (w === 'done' && k.id === 'supply' && boards) continue;
      if (typeof w === 'string') { bad.push(`${k.id} (${boards}): ${w}`); continue; }
      const next = { parts: w.parts, boards: w.boards, soldered: false };
      if (sane(next).parts.length !== next.parts.length) bad.push(`${k.id} (${boards}): not sane`);
      if (!next.parts.every((p) => p.at.every((h) => isTerm(h) || valid(h, next.boards)))) bad.push(`${k.id}: hole`);
      if (wireUp(id, next) !== 'done') bad.push(`${k.id} (${boards}): not done after one go`);
      if (['and', 'or', 'xor', 'not', 'ic555', 'batt', 'supply', 'lamp'].includes(k.id) || (EXTRA[k.id] && !EXTRA[k.id].sample && !['motor', 'lock', 'nema'].includes(String(EXTRA[k.id].weave)))) continue;
      bad.push(...trial(next, 1.2).map((x) => `${k.id} (${boards}): ${x}`));
    }
    expect(bad).toEqual([]);
  });
  it('leaves a button alone when its other foot already carries the wire', () => {
    const bell = assemble(TEMPLATES.find((t) => t.id === 'bell')!.rules)!;
    expect(wireUp('btn1', { ...bell, soldered: false })).toBe('done');
    expect(openLegs(bell.parts, bell.parts.find((p) => p.id === 'btn1')!)).toEqual([]);
  });
  it('asks for a controller only where one is needed', () => {
    for (const k of WIREABLE) { const b = bench(null), id = put(b, k.id), w = wireUp(id, b); if (needsMcu(k.id)) expect(w, k.id).toBe('mcu'); else if (k.id !== 'supply') expect(typeof w, k.id).toBe('object'); }
  });
  it('fits three breadboards of modules without one shared pin', () => {
    for (const mcu of ['uno', 'esp32']) {
      let b = bench(mcu, 2);
      for (const k of ['sonar', 'dht', 'led', 'led', 'btn', 'pot', 'oled', 'bmp', 'buzzer', 'servo']) b = wired(b, put(b, k));
      const t = new Trace(b.parts), seen = new Map<string, string>();
      for (const p of b.parts) if (!isMcu(p.kind) && p.kind !== 'wire' && p.kind !== 'res') KIND[p.kind].legs.forEach((l) => { const g = /^(GND|VCC|5V|V\+)$/.test(l) ? null : t.pin(p, l, true); if (g && !/^(IO8|IO9|A4|A5)$/.test(g) && seen.get(g) !== p.id) { expect(seen.get(g), `${p.id} and ${seen.get(g)} on ${g}`).toBeUndefined(); seen.set(g, p.id); } });
      expect(trial(b, 1.5)).toEqual([]);
    }
  });
  it('uses the resistor somebody already put there', () => {
    const b = bench('uno');
    b.parts.push({ id: 'led1', kind: 'led', at: ['c10', 'c11'], v: defaults(KIND.led) }, { id: 'res1', kind: 'res', at: ['b10', 'b6'], v: defaults(KIND.res) });
    const w = wired(b, 'led1');
    expect(w.parts.filter((p) => p.kind === 'res')).toHaveLength(1);
    expect(new Trace(w.parts).pin(w.parts.find((p) => p.id === 'led1')!, 'A', true)).toBe('D6');
  });
  it('takes 5 V outputs down before they reach an ESP32-S3', () => {
    const b = bench('esp32'), w = wired(b, put(b, 'sonar')), s = w.parts.find((p) => p.kind === 'sonar')!, t = new Trace(w.parts), echo = ends(s)[2];
    expect(t.pin(s, 'ECHO')).toBeNull(); expect(t.pin(s, 'ECHO', true)).not.toBeNull();
    expect(w.parts.filter((p) => p.kind === 'res').map((p) => p.v.ohms)).toEqual([1000, 2000]);
    expect(t.on(echo).some((l) => l.p.kind === 'res')).toBe(true);
  });
});
describe('the sketch it writes', () => {
  const SENSE = KINDS.filter((k) => ['sense', 'climate', 'meter', 'input'].includes(k.cat)).map((k) => k.id), DO = ['led', 'rgb', 'neo', 'traffic', 'buzzer', 'servo', 'motor', 'relaymod', 'l298', 'stepper', 'oled', 'lcd', 'tm1637', 'matrix'];
  it('compiles for every sensor with every output', () => {
    const bad: string[] = [];
    for (const mcu of ['uno', 'esp32']) for (const s of SENSE) {
      const b0 = bench(mcu, 2), one = wired(b0, put(b0, s));
      for (const o of DO) { const b = { parts: [...one.parts], boards: one.boards, soldered: false }, id = put(b, o), w = wireUp(id, b); if (typeof w === 'string') { bad.push(`${mcu} ${s} ${o}: ${w}`); continue; } for (const l of ['id', 'en'] as const) { const q = sketchFor(w.parts, l), d = q ? compile(q.code, mcu as 'uno') : null; if (!d || d.diags.length) bad.push(`${mcu} ${s} ${o}: ${d?.diags[0].line} ${d?.diags[0].msg.en}`); } }
    }
    expect(bad).toEqual([]);
  });
});
