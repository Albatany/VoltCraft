import { describe, expect, it } from 'vitest';
import { BOARDS, CHIP, chipOf, gpio, isMcu, pinCode, pinName, type ChipId } from '@/lib/chips';
import { compile } from '@/lib/runtime/compile';
import { compilePython } from '@/lib/runtime/python';
import { defaults, KIND, KINDS, legOfPin } from '@/lib/sandbox/catalog';
import { wireUp } from '@/lib/sandbox/hooks';
import { sketchFor } from '@/lib/sandbox/samples';
import { SKETCHES } from '@/lib/sandbox/starters';
import { settled, type Bench } from '@/lib/sandbox/table';
import type { LabValue } from '@/lib/storage/workspace';
import { play } from './play';

const boards = KINDS.filter((k) => isMcu(k.id)).map((k) => k.id), cpp = boards.filter((x) => CHIP[chipOf(x)].lang === 'cpp');
/** A bench with these parts on it, each wired by itself. */
function bench(...kinds: (string | [string, Record<string, LabValue>])[]): Bench {
  let b: Bench = { parts: [], boards: [], soldered: false };
  for (const k of kinds) {
    const [kind, v] = typeof k === 'string' ? [k, {}] : k, s = settled(kind, { ...defaults(KIND[kind]), ...v }, b)!;
    b = { ...b, parts: [...b.parts, s.part], boards: s.boards };
    if (isMcu(kind)) continue;
    const w = wireUp(s.part.id, b);
    if (typeof w === 'string') throw new Error(`${kinds}: ${w}`);
    b = { ...b, parts: w.parts, boards: w.boards };
  }
  return b;
}

describe('boards as data', () => {
  it('knows every pin it names', () => {
    for (const id of boards) {
      const c = CHIP[chipOf(id)], b = BOARDS[id], names = KIND[id].legs;
      for (const l of names) { const g = gpio(id, l); if (g !== null && !c.flash?.has(g)) expect(c.ok(g, true), `${id} ${l}`).toBe(true); }
      const pins = names.map((l) => gpio(id, l)).filter((g) => g !== null), twice = pins.filter((g, i) => pins.indexOf(g) !== i);
      expect(twice.length, `${id} ${twice}`).toBeLessThanOrEqual(2);
      for (const l of ['GND', '3V3', '5V', b.rail, ...(b.vin ? ['VIN', 'RESET'] : [])]) expect(names.some((x) => x.split('~')[0] === l), `${id} ${l}`).toBe(true);
      for (const want of ['D', 'P', 'S', 'T', 'SS', ...(c.adc.size ? ['A' as const] : [])] as const) expect(c.hand[want].filter((g) => legOfPin(id, g) >= 0).length, `${id} ${want}`).toBeGreaterThan(0);
      for (const g of [...c.i2c, ...c.spi.slice(0, 3)]) expect(legOfPin(id, g), `${id} bus ${g}`).toBeGreaterThanOrEqual(0);
      if (c.lang === 'cpp') for (const g of c.hand.D) expect(compile(`void setup(){pinMode(${pinCode(c.id, g)},OUTPUT);}void loop(){}`, c.id).ok, `${id} ${g}`).toBe(true);
    }
    expect(['nodemcu 5', 'bluepill 28', 'pico 15', 'mega 54', 'esp30 34', 'uno 9'].map((q) => { const [k, g] = q.split(' '); return pinName(k, Number(g)); })).toEqual(['D1', 'PB12', 'GP15', 'A0', 'D34', 'D9']);
  });

  it('runs its own sketches without a warning', () => {
    for (const c of Object.keys(CHIP) as ChipId[]) for (const s of SKETCHES[c]) for (const l of ['id', 'en'] as const) expect((CHIP[c].lang === 'py' ? compilePython(s.code[l]) : compile(s.code[l], c)).diags, `${c} ${s.id}`).toEqual([]);
  });

  it('lights an LED that wired itself, and reads a knob to the top of its scale', () => {
    for (const id of cpp) {
      const b = bench(id, 'led'), s = sketchFor(b.parts, 'en')!, r = play(b.parts, s.code);
      expect(r.diags, id).toEqual([]);
      let most = 0;
      r.go(2.5, (c) => { most = Math.max(most, c.sol.i.led1 ?? 0); });
      expect(most, `${id} LED`).toBeGreaterThan(0.003); expect(most, `${id} LED`).toBeLessThan(0.025);
      const k = bench(id, ['pot', { pos: 100 }]), t = play(k.parts, sketchFor(k.parts, 'en')!.code).go(0.6);
      expect(t.c.of(k.parts[0].id).burnt, id).toBeNull();
      expect(Number(/knob:(\d+)/.exec(t.run.m.serial.out)?.[1]), id).toBeGreaterThanOrEqual(98);
    }
  });

  it('talks to a screen over the bus of its own chip', () => {
    for (const id of cpp) { const b = bench(id, 'oled'), r = play(b.parts, sketchFor(b.parts, 'en')!.code).go(0.5); expect(r.run.m.oled?.px.some((v) => v > 0), id).toBe(true); }
  });

  it('names the board when a pin does not exist or cannot do it', () => {
    const say = (code: string, c: ChipId) => compile(`void setup(){${code}}void loop(){}`, c).diags.map((d) => d.msg.en).join();
    expect(say('pinMode(60,OUTPUT);', 'uno')).toMatch(/Uno/);
    expect(say('pinMode(60,OUTPUT);', 'mega')).toBe('');
    expect(say('pinMode(7,OUTPUT);', 'esp8266')).toMatch(/flash/i);
    expect(say('pinMode(34,OUTPUT);digitalWrite(34,HIGH);', 'esp32c')).toMatch(/34/);
    expect(say('analogRead(D1);', 'esp8266')).toMatch(/A0/);
    expect(2 ** CHIP.esp32c.bits - 1).toBe(4095); expect(2 ** CHIP.esp8266.bits - 1).toBe(1023); expect(2 ** CHIP.mega.bits - 1).toBe(1023);
  });

  it('loses a 3.3 V pin to 5 V, but not one that is made for it', () => {
    // One wire from the 5 V pin straight into an input, on two pins of the same board.
    const burn = (pin: string) => { const b = bench('bluepill'), m = b.parts[0], hole = (l: string) => { const h = m.at[KIND.bluepill.legs.findIndex((x) => x.endsWith(`~${l}`) || x === l)]; return h.replace(/^d/, 'b').replace(/^h/, 'i'); }; const r = play([...b.parts, { id: 'w', kind: 'wire', at: [hole('5V'), hole(pin)], v: { color: 'red' } }], 'void setup(){}void loop(){}').go(2); return r.c.dead.size; };
    expect(burn('PB12')).toBe(0); expect(burn('PA5')).toBe(1);
  });
});
