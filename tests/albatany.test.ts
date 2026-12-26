import { describe, expect, it } from 'vitest';
import { hintsFor, thingOf, type Scene } from '@/lib/albatany/hints';
import { FACTS, THINGS, TRIES } from '@/lib/i18n/owl';
import { stack } from '@/lib/sandbox/board';
import { defaults, KIND, KINDS } from '@/lib/sandbox/catalog';
import { wireUp, type Wired } from '@/lib/sandbox/hooks';
import { assemble, TEMPLATES } from '@/lib/sandbox/recipes';
import { STARTERS } from '@/lib/sandbox/starters';
import type { SandboxPart } from '@/lib/storage/workspace';

const BOARDS = stack({ cols: 30, boards: 1 });
const part = (id: string, at: string, on?: [number, number, number], v: SandboxPart['v'] = {}, kind = id.replace(/\d+$/, '')): SandboxPart => ({ id, kind, at: at ? at.split(' ') : [], v: { ...defaults(KIND[kind]), ...v }, ...(on ? { on } : {}) });
const UNO = part('uno1', '', [0, 60, 0]);
const look = (parts: SandboxPart[], o: Partial<Scene> = {}) => hintsFor({ bench: { parts, boards: BOARDS }, usb: false, running: false, awake: true, tripped: false, burnt: [], error: null, used: [], ...o });
const ids = (parts: SandboxPart[], o?: Partial<Scene>) => look(parts, o).map((h) => h.id);
const wire = (n: number, a: string, b: string) => part(`wire${n}`, `${a} ${b}`);

describe('Albatany', () => {
  it('greets an empty table, and asks for a brain once there is a breadboard', () => {
    expect(hintsFor({ bench: { parts: [], boards: [] }, usb: false, running: false, awake: false, tripped: false, burnt: [], error: null, used: [] })[0].id).toBe('hello');
    expect(ids([])[0]).toBe('boards');
    expect(ids([UNO])[0]).toBe('alone');
  });
  it('warns about an LED without a resistor before anything else', () => {
    const bare = [UNO, part('led1', 'c5 c6'), wire(1, 'uno1.D6', 'a5'), wire(2, 'a6', 'uno1.GND')];
    expect(look(bare)[0]).toMatchObject({ id: 'res.led1', mood: 'bad' });
    const safe = [UNO, part('led1', 'c9 c10'), part('res1', 'b5 b9'), wire(1, 'uno1.D6', 'a5'), wire(2, 'a10', 'uno1.GND')];
    expect(ids(safe)).not.toContain('res.led1');
    expect(look(safe)[0]).toMatchObject({ id: 'power', act: 'power' });
  });
  it('notices a missing ground, a missing pin and a motor on a bare pin', () => {
    const half = [UNO, part('sonar1', 'b5 b6 b7 b8'), wire(1, 'uno1.5V', 'a5'), wire(2, 'uno1.D2', 'a6'), wire(3, 'uno1.D3', 'a7')];
    expect(look(half)[0]).toMatchObject({ id: 'leg.sonar1', act: 'wire', part: 'sonar1' });
    expect(look(half)[0].text.en).toMatch(/GND/);
    expect(look([UNO, part('sonar1', 'b5 b6 b7 b8')])[0]).toMatchObject({ id: 'new.sonar1', act: 'wire' });
    expect(ids([UNO, part('motor1', 'c5 c9'), wire(1, 'uno1.D5', 'a5'), wire(2, 'a9', 'uno1.GND')])).toContain('pin.motor1');
  });
  it('protects parts that only take 3.3 V', () => {
    const rfid = KIND.rfid.legs.findIndex((l) => l.includes('3')), cols = KIND.rfid.legs.map((_, i) => `b${i + 5}`);
    expect(ids([UNO, part('rfid1', cols.join(' ')), wire(1, 'uno1.5V', `a${rfid + 5}`)])).toContain('only3.rfid1');
  });
  it('puts trouble first: burnt parts, a short, a sleeping board, a wrong line', () => {
    const led = [UNO, part('led1', 'c9 c10'), part('res1', 'b5 b9'), wire(1, 'uno1.D6', 'a5'), wire(2, 'a10', 'uno1.GND')];
    expect(look(led, { usb: true, burnt: ['led1'] })[0]).toMatchObject({ mood: 'bad', act: 'replace', part: 'led1' });
    expect(ids(led, { usb: true, tripped: true })[0]).toBe('short');
    expect(ids(led, { usb: true, awake: false })[0]).toBe('asleep');
    expect(ids(led, { error: 7 })[0]).toBe('code.7');
    expect(look(led, { usb: true })[0]).toMatchObject({ act: 'upload' });
    expect(ids(led, { usb: true, running: true, used: ['D9'] })).toContain('lone.D9');
  });
  it('recognises every finished project', () => {
    const guess = (id: string) => { const b = assemble(TEMPLATES.find((t) => t.id === id)!.rules)!; return thingOf(new Set(b.parts.map((p) => p.kind)))?.id; };
    expect([guess('park'), guess('quake'), guess('night'), guess('weather')]).toEqual(['sensor parkir', 'alarm gempa mini', 'lampu yang menyala sendiri saat gelap', 'stasiun cuaca mini']);
    for (const t of TEMPLATES) { const b = assemble(t.rules)!, all = hintsFor({ bench: b, usb: false, running: false, awake: true, tripped: false, burnt: [], error: null, used: [] }); expect(all.filter((h) => h.mood === 'bad' || h.act === 'wire').map((h) => `${t.id} ${h.id}`)).toEqual([]); }
    for (const s of STARTERS) expect(hintsFor({ bench: s, usb: false, running: false, awake: true, tripped: false, burnt: [], error: null, used: [] }).filter((h) => h.mood === 'bad').map((h) => `${s.id} ${h.id}`)).toEqual([]);
  });
  it('has something true to say about every part, wired or not, and never a hole in the sentence', () => {
    for (const k of KINDS) if (k.id !== 'wire' && k.id !== 'uno' && k.id !== 'nano' && k.id !== 'esp32') {
      const at = k.fit === 'table' ? '' : { free: `c5 c${5 + (k.span ?? 1)}`, row: k.legs.map((_, i) => `b${i + 5}`).join(' '), dip: '', wide: '', tact: 'e5 e7 f5 f7' }[k.fit];
      if (!at && k.fit !== 'table') continue;
      const p = part(`${k.id}x`, at, k.fit === 'table' ? [120, 0, 0] : undefined, {}, k.id), bench = { parts: [UNO, p], boards: BOARDS, soldered: false };
      const w = wireUp(p.id, bench), after = typeof w === 'string' ? bench : { ...(w as Wired), soldered: false };
      for (const b of [bench, after]) for (const o of [{}, { usb: true }, { usb: true, running: true }]) {
        const all = hintsFor({ bench: b, usb: false, running: false, awake: true, tripped: false, burnt: [], error: null, used: [], ...o });
        expect(all.length, k.id).toBeGreaterThan(0);
        for (const h of all) expect(h.text.id + h.text.en, `${k.id} ${h.id}`).not.toMatch(/[{}]|undefined/);
        expect(new Set(all.map((h) => h.id)).size, k.id).toBe(all.length);
      }
      // What the button wires up, Albatany must not complain about.
      if (typeof w !== 'string') expect(hintsFor({ bench: after, usb: false, running: false, awake: true, tripped: false, burnt: [], error: null, used: [] }).filter((h) => h.mood === 'bad').map((h) => `${k.id} ${h.id}`)).toEqual([]);
    }
  });
  it('only talks about parts that exist', () => {
    for (const k of [...THINGS.flatMap((t) => [...t.need, ...(t.any ?? [])]), ...Object.keys(TRIES), ...Object.keys(FACTS)]) expect(KIND, k).toHaveProperty(k);
  });
});
