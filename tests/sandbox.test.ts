import { compilePython } from '@/lib/runtime/python';
import { describe, expect, it } from 'vitest';
import { compile } from '@/lib/runtime/compile';
import { Machine } from '@/lib/runtime/machine';
import { IDLE, type Hw } from '@/lib/runtime/hw';
import { Runner } from '@/lib/runtime/runner';
import { GRID, holes, isTerm, LIMIT, mates, nearest, net, spot, stack, step, toGrid, valid, type Grid } from '@/lib/sandbox/board';
import { defaults, find, KIND, KINDS, seat, taken, turned } from '@/lib/sandbox/catalog';
import { sane, terms } from '@/lib/sandbox/table';
import { Circuit, sampleAt } from '@/lib/sandbox/circuit';
import { make, SKETCHES, STARTERS, WRECKS, NOTES } from '@/lib/sandbox/starters';
import { cleanSandbox } from '@/lib/storage/workspace';
import type { SandboxPart } from '@/lib/storage/workspace';
import { parity } from './parity';

const bench = (rows: Parameters<typeof make>[0], seconds = 0.5, tweak?: (c: Circuit) => void) => {
  const c = new Circuit();
  c.parts = make(rows); c.usb = true;
  tweak?.(c);
  for (let t = 0; t < seconds; t += 0.033) c.step(33);
  return c;
};
const starter = (id: string, seconds = 0.5, tweak?: (c: Circuit) => void) => {
  const c = new Circuit();
  c.parts = STARTERS.find((s) => s.id === id)!.parts; c.usb = true;
  tweak?.(c);
  for (let t = 0; t < seconds; t += 0.033) c.step(33);
  return c;
};
const pins = (p: Hw['pins']): Hw => ({ ...IDLE, pins: p });
const out = (v: number) => ({ m: 1 as const, v, hz: 0 });

const ONE = stack(GRID);
const HOLES = holes(ONE);
const SIZES: Grid[] = [{ cols: 10, boards: 1 }, GRID, { cols: 47, boards: 2 }, { cols: LIMIT.maxCols, boards: LIMIT.boards }];

describe('breadboard', () => {
  it('has 400 holes on 64 clips', () => {
    expect(HOLES).toHaveLength(400);
    expect(new Set(HOLES.map(net)).size).toBe(64);
    expect(new Set(HOLES.map((h) => spot(h, ONE)!.join())).size).toBe(400);
    expect(HOLES.every((h) => valid(h, ONE))).toBe(true);
    expect(mates('c7', ONE).sort()).toEqual(['a7', 'b7', 'c7', 'd7', 'e7']);
    expect(mates('L+3', ONE)).toHaveLength(25);
  });
  it.each(SIZES)('keeps every hole apart and findable on $cols columns and $boards boards', (g) => {
    for (const turn of [0, 1, 2, 3] as const) {
      const s = stack(g).map((b) => ({ ...b, turn, x: b.x + b.n * 200 })), all = holes(s);
      expect(new Set(all.map((x) => spot(x, s)!.join())).size).toBe(all.length);
      for (const at of all) {
        const [x, y] = spot(at, s)!;
        expect(valid(at, s), at).toBe(true);
        expect(nearest(x + 0.7, y - 0.6, s), at).toBe(at);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(valid(step(at, dx, dy, s), s), at).toBe(true);
      }
      // Four rails and two strips per column on every board, none of them shared.
      expect(new Set(all.map(net)).size).toBe(g.boards * (4 + 2 * g.cols));
    }
  });
  it('brings any typed size back to one that exists', () => {
    expect(toGrid(1000, 1000)).toEqual({ cols: 63, boards: 3 });
    expect(toGrid(-5, 0)).toEqual({ cols: 10, boards: 1 });
    expect(toGrid(NaN, NaN)).toEqual(GRID);
    expect(toGrid(Infinity, Infinity)).toEqual({ cols: 63, boards: 3 });
    expect(toGrid(24.4, 20)).toEqual({ cols: 24, boards: 2 });
  });
  it('walks from one board to the next', () => {
    const s = stack({ cols: 30, boards: 2 });
    expect(step('L-4', 0, 1, s)).toBe('2R+4');
    expect(step('2R+4', 0, -1, s)).toBe('L-4');
    expect(step('L-4', 0, 1, ONE)).toBe('L-4');
    expect(net('2c7')).toBe('2e7');
    expect(mates('2c7', s)).toHaveLength(5);
    expect(nearest(-200, 0, ONE)).toBeNull();
    expect(step('e5', 1, 0, ONE)).toBe('e6');
    expect(step('e5', 0, -1, ONE)).toBe('f5');
    expect(step('a30', 1, 0, ONE)).toBe('a30');
  });
  it('seats every part that has a place in a board, both ways round', () => {
    const wide = stack({ cols: 63, boards: 1 });
    for (const k of KINDS) {
      const s = find(k, [], wide);
      if (k.fit === 'table') { expect(s, k.id).toBeNull(); continue; }
      expect(s, k.id).not.toBeNull();
      expect(s).toHaveLength(k.legs.length);
      if (k.fit === 'dip' || k.fit === 'wide') expect(new Set(s!.map(net)).size, k.id).toBe(k.legs.length);
      const start = k.fit === 'dip' || k.fit === 'tact' ? 'e30' : 'h30';
      const back = seat(k, start, wide, undefined, true), front = seat(k, start, wide);
      expect(front, k.id).not.toBeNull(); expect(back, k.id).not.toBeNull();
      expect(turned(k, front!)).toBe(false);
      if (['row', 'dip', 'wide'].includes(k.fit)) expect(turned(k, back!), k.id).toBe(true);
    }
    expect(seat(KIND.and, 'e25', ONE)).toBeNull();
    const one = make([['res', 'h1 h5']]);
    expect(find(KIND.res, one, ONE)!.some((h) => taken(one).has(h))).toBe(false);
  });
});

describe('live circuit', () => {
  it('drives an LED at the current Ohm predicts', () => {
    const c = starter('led');
    expect(c.sol.i.led4).toBeGreaterThan(0.0125);
    expect(c.sol.i.led4).toBeLessThan(0.0145);
    expect(c.of('led4').burnt).toBeNull();
  });
  it('burns an LED without a resistor, and mends it', () => {
    const c = bench([['supply', 'L+1 L-1'], ['led', 'L+3 L-3']], 1);
    expect(c.of('led2').burnt).toBe('current');
    expect(c.events[0]).toMatchObject({ part: 'led2' });
    c.step(33);
    expect(c.sol.i.led2 ?? 0).toBe(0);
    c.mend();
    expect(c.of('led2').burnt).toBeNull();
  });
  it('divides voltage and reads it back through a potentiometer', () => {
    const c = bench([['supply', 'L+1 L-1', { volts: 9 }], ['pot', 'c5 c6 c7', { pos: 25, ohms: 10000 }], ['wire', 'L+5 a5'], ['wire', 'L-5 a7']]);
    expect(c.measure('V', 'a6', 'L-9').value).toBeCloseTo(9 * 0.25, 1);
  });
  it('measures current, and blows the fuse across the supply', () => {
    const c = bench([['supply', 'L+1 L-1'], ['res', 'L+3 a5', { ohms: 100 }]], 0.2, (q) => { q.ammeter = ['b5', 'L-9']; });
    expect(c.measure('A', 'b5', 'L-9').value).toBeCloseTo(0.05, 3);
    c.ammeter = ['L+9', 'L-9'];
    c.step(33);
    expect(c.measure('A', 'L+9', 'L-9').state).toBe('fuse');
    expect(c.fuse).toBe(false);
  });
  it('measures resistance only with the power off', () => {
    const c = bench([['res', 'c5 c9', { ohms: 4700 }], ['res', 'b5 b9', { ohms: 4700 }]]);
    expect(c.measure('R', 'a5', 'a9').state).toBe('live');
    c.usb = false;
    expect(c.measure('R', 'a5', 'a9').value).toBeCloseTo(2350, 0);
    expect(c.measure('R', 'a5', 'a20').state).toBe('open');
    expect(c.measure('beep', 'a5', 'd5').value).toBeLessThan(1);
  });
  it('holds a short at the current limit, and recovers', () => {
    const c = bench([['supply', 'L+1 L-1', { amps: 1.5 }], ['wire', 'L+5 L-5']], 0.2);
    expect(c.of('supply1').on).toBe(true);
    expect(c.sol.i.supply1).toBeCloseTo(1.5, 2);
    expect(c.measure('V', 'L+3', 'L-3').value).toBeLessThan(0.1);
    expect(c.of('wire2').burnt).toBeNull();
    c.parts = c.parts.slice(0, 1);
    for (let i = 0; i < 4; i++) c.step(33);
    expect(c.of('supply1').on).toBe(false);
    expect(c.measure('V', 'L+3', 'L-3').value).toBeCloseTo(5, 2);
  });
  it('gives the voltage asked for, at any setting', () => {
    for (const volts of [0, 0.5, 3.3, 12, 30]) for (const amps of [0.01, 2, 5]) {
      const c = bench([['supply', 'L+1 L-1', { volts, amps }], ['res', 'L+3 L-3', { ohms: 1e5 }]], 0.1);
      expect(c.measure('V', 'L+9', 'L-9').value, `${volts} V ${amps} A`).toBeCloseTo(volts, 2);
    }
  });
  it('protects a bare LED when the limit is set to 20 mA', () => {
    const c = bench([['supply', 'L+1 L-1', { amps: 0.02 }], ['led', 'L+3 L-3']], 3);
    expect(c.of('led2').burnt).toBeNull();
    expect(c.sol.i.led2).toBeCloseTo(0.02, 4);
  });
  it('climbs to its voltage when told to ramp', () => {
    const c = bench([['supply', 'L+1 L-1', { volts: 10, ramp: 5 }], ['res', 'L+3 L-3', { ohms: 1e4 }]], 1);
    expect(c.measure('V', 'L+9', 'L-9').value).toBeGreaterThan(4);
    expect(c.measure('V', 'L+9', 'L-9').value).toBeLessThan(6);
    for (let i = 0; i < 60; i++) c.step(33);
    expect(c.measure('V', 'L+9', 'L-9').value).toBeCloseTo(10, 1);
  });
  it('survives a branch that floats beside a working circuit', () => {
    const c = bench([['supply', 'L+1 L-1'], ['res', 'L+3 a5', { ohms: 1000 }], ['res', 'b5 L-5', { ohms: 1000 }], ['led', 'h20 h22'], ['res', 'g22 g26'], ['cap', 'i20 i26'], ['npn', 'b20 b21 b22']], 0.2);
    expect(c.sol.ok).toBe(true);
    expect(c.measure('V', 'c5', 'L-9').value).toBeCloseTo(2.5, 2);
    c.parts = make([['supply', 'L+1 L-1'], ['res', 'L+3 a5', { ohms: 1000 }], ['res', 'b5 L-5', { ohms: 3000 }], ['led', 'h20 h22'], ['res', 'g22 g26'], ['cap', 'i20 i26'], ['npn', 'b20 b21 b22']]);
    c.step(33);
    expect(c.measure('V', 'c5', 'L-9').value).toBeCloseTo(3.75, 2);
  });
  it('reads the new sensors as a sketch would', () => {
    const v = (kind: string, leg: string, set: Record<string, number | boolean>, seconds = 0.3) => {
      const at = seat(KIND[kind], 'b10', ONE)!;
      const legs = KIND[kind].legs;
      const c = bench([['supply', 'L+1 L-1'], [kind, at.join(' '), set], ['wire', `L+9 a${10 + legs.indexOf('VCC')}`], ['wire', `L-9 a${10 + legs.indexOf('GND')}`]], seconds);
      return c.measure('V', at[legs.indexOf(leg)], 'L-20').value;
    };
    expect(v('vib', 'DO', { shake: 80 })).toBeGreaterThan(4.5);
    expect(v('vib', 'DO', { shake: 20 })).toBeLessThan(0.2);
    expect(v('pir', 'OUT', { move: true })).toBeCloseTo(3.3, 1);
    expect(v('pir', 'OUT', { move: false })).toBeCloseTo(0, 1);
    expect(v('soil', 'AOUT', { wet: 0 })).toBeCloseTo(2.5, 1);
    expect(v('soil', 'AOUT', { wet: 100 })).toBeCloseTo(1, 1);
    expect(v('gas', 'AO', { ppm: 90 })).toBeGreaterThan(v('gas', 'AO', { ppm: 10 }));
    expect(v('gas', 'DO', { ppm: 90 })).toBeLessThan(0.3);
    expect(v('gas', 'DO', { ppm: 10 })).toBeGreaterThan(4.5);
    expect(v('mic', 'DO', { loud: 90 })).toBeGreaterThan(4.5);
  });
  it('keeps a motion sensor high for its hold time', () => {
    const c = bench([['supply', 'L+1 L-1'], ['pir', 'b10 b11 b12', { move: true, secs: 3 }], ['wire', 'L+9 a10'], ['wire', 'L-9 a12']], 0.3);
    c.parts = c.parts.map((p) => (p.kind === 'pir' ? { ...p, v: { ...p.v, move: false } } : p));
    for (let t = 0; t < 2; t += 0.033) c.step(33);
    expect(c.of('pir2').on).toBe(true);
    for (let t = 0; t < 1.5; t += 0.033) c.step(33);
    expect(c.of('pir2').on).toBe(false);
  });
  it('blows up a resistor, a capacitor past its rating and a module on 12 V', () => {
    const hot = (rows: Parameters<typeof make>[0]) => bench(rows, 6).events.map((e) => e.why);
    expect(hot([['supply', 'L+1 L-1', { volts: 24, amps: 5 }], ['res', 'L+3 L-3', { ohms: 220 }]])).toEqual(['heat']);
    expect(hot([['supply', 'L+1 L-1', { volts: 24, amps: 5 }], ['ecap', 'L+3 L-3', { rated: 10 }]])).toEqual(['volts']);
    expect(hot([['supply', 'L+1 L-1', { volts: 12 }], ['vib', 'b10 b11 b12'], ['wire', 'L+9 a10'], ['wire', 'L-9 a11']])).toEqual(['volts']);
  });
  it('charges a capacitor to 63 percent in one time constant', () => {
    const c = bench([['supply', 'L+1 L-1'], ['res', 'L+3 a5', { ohms: 10000 }], ['ecap', 'b5 L-5', { farads: 1e-4 }]], 0);
    for (let i = 0; i < 500; i++) c.step(2);
    expect(c.measure('V', 'a5', 'L-9').value).toBeCloseTo(5 * (1 - Math.exp(-1)), 1);
  });
  it('vents a reversed electrolytic', () => {
    const c = new Circuit();
    c.parts = WRECKS.find((w) => w.id === 'cap')!.parts; c.usb = true;
    for (let i = 0; i < 60; i++) c.step(33);
    expect(c.of('ecap3').burnt).toBe('reverse');
  });
  it('spins a motor only while the button feeds the transistor', () => {
    const c = starter('motor', 1);
    expect(c.of('motor8').rpm).toBeCloseTo(0, 0);
    c.pressed.add('btn3');
    for (let i = 0; i < 60; i++) c.step(33);
    expect(c.of('motor8').rpm).toBeGreaterThan(80);
    expect(c.of('npn6').burnt).toBeNull();
    c.pressed.clear();
    for (let i = 0; i < 90; i++) c.step(33);
    expect(c.of('motor8').rpm).toBeCloseTo(0, 0);
  });
  it('follows the truth table of every gate', () => {
    const table: Record<string, number[]> = { and: [0, 0, 0, 1], or: [0, 1, 1, 1], xor: [0, 1, 1, 0] };
    for (const [kind, want] of Object.entries(table)) for (let k = 0; k < 4; k++) {
      const c = bench([['supply', 'L+1 L-1'], [kind, seat(KIND[kind], 'e8', ONE)!.join(' ')], ['wire', 'L+7 f8'.replace('f8', 'j8')], ['wire', 'a14 L-12'], ['wire', `${k & 1 ? 'L+' : 'L-'}8 a8`], ['wire', `${k & 2 ? 'L+' : 'L-'}9 a9`]], 0.1);
      expect(c.measure('V', 'a10', 'L-20').value, `${kind} ${k}`).toBeCloseTo(want[k] * 5, 1);
    }
    for (const a of [0, 1]) {
      const c = bench([['supply', 'L+1 L-1'], ['not', seat(KIND.not, 'e8', ONE)!.join(' ')], ['wire', 'L+7 j8'], ['wire', 'a14 L-12'], ['wire', `${a ? 'L+' : 'L-'}8 a8`]], 0.1);
      expect(c.measure('V', 'a9', 'L-20').value).toBeCloseTo(a ? 0 : 5, 1);
    }
  });
  it('lights the AND starter only with both buttons down', () => {
    const c = starter('and', 0.2);
    const led = c.parts.find((p) => p.kind === 'led')!;
    const [a, b] = c.parts.filter((p) => p.kind === 'btn');
    const amps = (...on: string[]) => { c.pressed = new Set(on); for (let i = 0; i < 4; i++) c.step(33); return c.sol.i[led.id]; };
    expect(amps()).toBeLessThan(1e-4);
    expect(amps(a.id)).toBeLessThan(1e-4);
    expect(amps(b.id)).toBeLessThan(1e-4);
    expect(amps(a.id, b.id)).toBeGreaterThan(0.008);
  });
});

describe('controller on the breadboard', () => {
  it('averages PWM and shows its edges on the scope', () => {
    const c = starter('blink', 0.2, (q) => { q.hw = pins({ 9: { m: 3, v: 0.25, hz: 490 } }); q.probes = ['uno1.D9', 'e14']; });
    const full = starter('blink', 0.2, (q) => { q.hw = pins({ 9: out(1) }); });
    expect(c.sol.i.led4).toBeCloseTo(full.sol.i.led4 * 0.25, 4);
    const levels = new Set(Array.from({ length: 200 }, (_, i) => Math.round(sampleAt(c.trace, 0, c.t - 0.05 + i * 2e-5)!)));
    expect(levels.has(0)).toBe(true);
    expect(Math.max(...levels)).toBeGreaterThanOrEqual(4);
  });
  it('kills a pin that feeds a relay coil directly', () => {
    const c = bench([['uno', '', {}, [-90, 0, 1]], ['relay', 'h20 h21 h22 h23 h24'], ['wire', 'uno1.D9 j20'], ['wire', 'uno1.GND L-3'], ['wire', 'j21 L-17']], 2, (q) => { q.hw = pins({ 9: out(1) }); });
    expect(c.dead.has(9)).toBe(true);
    expect(c.events.map((e) => e.why)).toContain('pin');
  });
  it('tells a floating input from a driven one', () => {
    const c = bench([['uno', '', {}, [-90, 0, 1]], ['wire', 'uno1.A0 a20'], ['wire', 'uno1.GND uno1.A1']], 0.1);
    const { inputs } = c.signals();
    expect(inputs.v14).toBeUndefined();
    expect(inputs.v15).toBeCloseTo(0, 2);
  });
  it('damages an ESP32-S3 pin tied to 5 V', () => {
    const c = bench([['esp32', '', {}, [-90, 0, 1]], ['wire', 'esp321.5V esp321.IO4']], 1.5);
    expect(c.dead.has(4)).toBe(true);
    expect(c.events.map((e) => e.why)).toContain('volts');
  });
  for (const s of STARTERS) it(`runs the "${s.name.en}" starter without breaking anything`, () => {
    const c = starter(s.id, 0.3);
    const m = c.mcu;
    let run: Runner | null = null;
    if (m) {
      const src = SKETCHES[c.chip].find((x) => x.id === s.sketch)!.code.en;
      const k = c.chip === 'rpi' ? compilePython(src) : compile(src, c.chip);
      expect(k.diags).toEqual([]);
      const sig = c.signals();
      run = new Runner(new Machine(c.chip, sig.wiring, sig.inputs), k.js);
    }
    let light = 0;
    for (let i = 1; i <= 90; i++) {
      if (run) {
        const sig = c.signals();
        run.m.inputs = sig.inputs; Object.assign(run.m.wiring, sig.wiring);
        run.run(i * 33000, 1e5);
        c.hw = run.m.snapshot();
        for (const p of c.parts) if (p.kind === 'neo') light = Math.max(light, ...c.pixels(p).map((x) => Math.max(x >> 16, (x >> 8) & 255, x & 255)));
      }
      c.step(33);
    }
    expect(run?.crash ?? null).toBeNull();
    expect(c.sol.ok).toBe(true);
    expect(c.events).toEqual([]);
    if (s.id === 'pixel') { expect(light).toBeGreaterThan(100); expect(c.pixels(c.parts.filter((p) => p.kind === 'neo')[1])[0]).toBeGreaterThan(0); }
  });
  it('compiles every sandbox sketch in both languages', () => {
    for (const board of ['uno', 'esp32'] as const) for (const s of SKETCHES[board]) for (const l of ['id', 'en'] as const) expect(compile(s.code[l], board).diags, s.id).toEqual([]);
  });
});

it('keeps every starter through a save, and every text in two languages', () => {
  for (const s of [...STARTERS, ...WRECKS]) {
    const boards = 'boards' in s ? s.boards : ONE, pins = new Set(terms(s.parts));
    expect(sane(cleanSandbox({ parts: s.parts, soldered: false, boards })).parts, s.id).toEqual(s.parts);
    for (const p of s.parts) if (!p.on) { expect(p.at).toHaveLength(KIND[p.kind].legs.length); expect(p.at.every((h) => (isTerm(h) ? pins.has(h) : valid(h, boards)))).toBe(true); }
  }
  parity(KINDS, 'KINDS'); parity(STARTERS, 'STARTERS'); parity(NOTES, 'NOTES'); parity(SKETCHES, 'SKETCHES');
  for (const w of WRECKS) parity({ ...w, evidence: w.evidence({}) }, w.id);
});

describe('repaired wrecks', () => {
  it.each(WRECKS.map((w) => [w.id, w] as const))('%s runs for four seconds without damage', (_, w) => {
    const c = new Circuit();
    c.parts = w.good; c.usb = true;
    for (let t = 0; t < 4; t += 0.033) c.step(33);
    expect([...c.state.values()].some((s) => s.burnt)).toBe(false);
    expect(c.tripped).toBe(false);
  });
});

describe('what a stranger may put on the table', () => {
  const box = (parts: unknown[], boards: unknown = ONE) => sane(cleanSandbox({ parts, soldered: false, boards }));
  const led = { id: 'a', kind: 'led', at: ['c5', 'c6'], v: { color: 'red', mm: 5 } };
  const uno = { id: 'u', kind: 'uno', at: [], on: [-90, 0, 1], v: {} };
  it('drops parts that do not exist, do not fit or overlap', () => {
    expect(box([led]).parts).toHaveLength(1);
    expect(box([{ ...led, kind: 'nuke' }, { ...led, id: 'b', kind: 'constructor' }, { ...led, id: 'c', at: ['c5'] }, { ...led, id: 'd', at: ['c5', 'c64'] }, { ...led, id: 'e', at: ['c5', 'c5'] }, { ...led, id: 'f', at: ['2c5', '2c6'] }]).parts).toEqual([]);
    expect(box([led, { ...led, id: 'b' }]).parts).toHaveLength(1);
    expect(box([led, { ...led, at: ['a1', 'a2'] }]).parts).toHaveLength(1);
    expect(box([uno, { ...uno, id: 'w', on: [90, 0, 0] }]).parts).toHaveLength(1);
    expect(box([{ id: 'n', kind: 'npn', at: ['b1', 'b5', 'b9'], v: {} }]).parts).toEqual([]);
  });
  it('keeps wires only while both of their ends exist and are free', () => {
    const wire = (id: string, ...at: string[]) => ({ id, kind: 'wire', at, v: { color: 'red' } });
    const all = box([wire('w1', 'u.D9', 'a5'), wire('w2', 'u.D9', 'b5'), wire('w3', 'u.D99', 'c7'), wire('w4', 'x.D9', 'c8'), wire('w5', 'u.A4~SDA', 'c9'), uno]);
    expect(all.parts.map((p) => p.id)).toEqual(['w1', 'w5', 'u']);
    // Screws hold more than one wire.
    const batt = { id: 'b', kind: 'batt', at: [], on: [0, 60, 0], v: { type: '9v' } };
    expect(box([batt, ...[1, 2, 3, 4, 5].map((n) => wire(`w${n}`, 'b.+', `a${n}`))]).parts).toHaveLength(5);
  });
  it('pulls every value, size and place back inside its limits', () => {
    const p = box([{ id: 's', kind: 'supply', at: ['L+1', 'L-1'], v: { volts: 9e9, amps: -3, ramp: 'x', hack: 1 } }]).parts[0];
    expect(p.v).toEqual({ volts: 30, amps: 0.01, ramp: 0 });
    expect(box([{ ...led, v: { color: 'plaid', mm: 700 } }]).parts[0].v).toEqual(defaults(KIND.led));
    expect(box([{ ...uno, on: [9e9, -9e9, 7] }]).parts[0].on).toEqual([LIMIT.x, -LIMIT.y, 3]);
    expect(box([{ ...uno, on: [NaN, 0, 0] }]).parts).toEqual([]);
    const [a, ...rest] = box([], [{ n: 1, cols: 1000, x: 1e9, y: 0, turn: 9 }, { n: 1, cols: 30, x: 0, y: 0, turn: 0 }, { n: 7, cols: 30, x: 0, y: 0, turn: 0 }]).boards;
    expect(rest).toEqual([]); expect(a.cols).toBe(63); expect(a.x).toBeLessThan(LIMIT.x);
  });
  it('stops at the part limit', () => {
    const three = stack({ cols: 63, boards: 3 }), many = holes(three).filter((h) => /[abcde]\d/.test(h));
    const parts = Array.from({ length: 330 }, (_, i) => ({ id: `w${i}`, kind: 'wire', at: [many[i * 2], many[i * 2 + 1]], v: { color: 'red' } }));
    expect(box(parts, three).parts).toHaveLength(LIMIT.parts);
  });
});

describe('benches saved by the first version of the site', () => {
  const HEAD = 'e3 e4 e5 e6 e7 e8 e9 e10 e11 e12 f12 f11 f10 f9 f8 f7 f6 f5 f4 f3'.split(' ');
  const old = (parts: unknown[], size?: unknown) => sane(cleanSandbox({ parts, module: true, soldered: false, ...(size ? { size } : {}) }));
  const amps = (parts: SandboxPart[], hw: Hw) => { const c = new Circuit(); c.parts = parts; c.usb = true; c.hw = hw; for (let i = 0; i < 9; i++) c.step(33); return c; };
  it('open on one board, or on as many as they had', () => {
    expect(old([]).boards).toEqual([]);
    expect(old([{ id: 'r', kind: 'res', at: ['b5', 'b9'], v: {} }]).boards).toEqual(ONE);
    expect(old([], { cols: 47, boards: 2 }).boards.map((b) => [b.n, b.cols])).toEqual([[1, 47], [2, 47]]);
  });
  it('swap the header block for the real board, with the same current through the LED', () => {
    const parts = [
      { id: 'uno1', kind: 'uno', at: HEAD, v: {} }, { id: 'w1', kind: 'wire', at: ['a4', 'L-3'], v: { color: 'black' } }, { id: 'w2', kind: 'wire', at: ['L-25', 'R-25'], v: { color: 'black' } },
      { id: 'w3', kind: 'wire', at: ['h7', 'h16'], v: { color: 'yellow' } }, { id: 'r1', kind: 'res', at: ['g16', 'g20'], v: { ohms: 220, watts: 0.25 } }, { id: 'l1', kind: 'led', at: ['h20', 'h21'], v: { color: 'blue', mm: 5 } }, { id: 'w4', kind: 'wire', at: ['i21', 'R-17'], v: { color: 'black' } },
    ];
    const b = old(parts), c = amps(b.parts, pins({ 9: out(1) }));
    expect(b.parts.find((p) => p.kind === 'uno')?.on).toBeDefined();
    // Only the two pins that led somewhere got a wire.
    expect(b.parts.filter((p) => p.id.startsWith('uno1w')).map((p) => p.at)).toEqual([['uno1.GND', 'e4'], ['uno1.D9', 'f7']]);
    // What the first version of the solver gave for this very circuit.
    expect(c.sol.i.l1).toBeCloseTo(0.0084227, 5);
    expect(sane(cleanSandbox(b)).parts).toEqual(b.parts);
  });
  it('do the same for an ESP32-S3', () => {
    const b = old([{ id: 'esp321', kind: 'esp32', at: HEAD, v: {} }, { id: 'r1', kind: 'res', at: ['c5', 'c20'], v: { ohms: 1000, watts: 0.25 } }, { id: 'w', kind: 'wire', at: ['a20', 'a4'], v: { color: 'black' } }]);
    expect(b.parts.filter((p) => p.id.startsWith('esp321w')).map((p) => p.at)).toEqual([['esp321.GND', 'e4'], ['esp321.3V3', 'e5']]);
    expect(amps(b.parts, IDLE).sol.i.r1).toBeCloseTo(0.0033, 4);
  });
});
