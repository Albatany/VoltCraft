import { describe, expect, it } from 'vitest';
import { si } from '@/lib/format';
import { remember, solve, type Element, type Memory } from '@/lib/physics/mnaSolver';
import * as M from '@/lib/physics/models';
import * as R from '@/lib/physics/ratings';
import { decode, encode, nearestE24, type Band } from '@/lib/physics/resistor';

describe('resistor colour code', () => {
  it('reads brown green red gold as 1.5 kOhm 5 percent', () => {
    expect(decode(['brown', 'green', 'red', 'gold'])).toEqual({ ohms: 1500, tolerance: 5 });
  });
  it('reads gold and silver multipliers exactly', () => {
    expect(decode(['yellow', 'violet', 'gold', 'gold'])).toEqual({ ohms: 4.7, tolerance: 5 });
    expect(decode(['yellow', 'violet', 'silver', 'silver'])).toEqual({ ohms: 0.47, tolerance: 10 });
  });
  it('reads five bands', () => {
    expect(decode(['brown', 'green', 'black', 'brown', 'brown'])).toEqual({ ohms: 1500, tolerance: 1 });
    expect(decode(['red', 'red', 'black', 'black', 'red'])).toEqual({ ohms: 220, tolerance: 2 });
  });
  it('refuses bands that mean nothing in their place', () => {
    expect(decode(['gold', 'green', 'red', 'gold'])).toBeNull();
    expect(decode(['brown', 'green', 'red', 'black'])).toBeNull();
    expect(decode(['brown', 'green', 'red'])).toBeNull();
  });
  it('generates bands and round trips every E24 value from 1 ohm to 10 megohm', () => {
    expect(encode(1500, 4)!.bands).toEqual(['brown', 'green', 'red', 'gold']);
    expect(encode(1500, 5)!.bands).toEqual(['brown', 'green', 'black', 'brown', 'brown']);
    for (const m of [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91]) {
      for (let e = -1; e <= 5; e++) {
        const ohms = e < 0 ? m / 10 : m * 10 ** e;
        for (const n of [4, 5] as const) {
          const c = encode(ohms, n)!;
          expect(c.exact, `${ohms}`).toBe(true);
          expect(decode(c.bands as Band[])!.ohms).toBeCloseTo(ohms, 9);
        }
      }
    }
  });
  it('rounds what two digits cannot hold, and says so', () => {
    expect(encode(1234, 4)).toMatchObject({ ohms: 1200, exact: false });
    expect(encode(1234, 5)).toMatchObject({ ohms: 1230, exact: false });
    expect(encode(998, 4)).toMatchObject({ ohms: 1000, exact: false, bands: ['brown', 'black', 'red', 'gold'] });
    expect(encode(-1, 4)).toBeNull();
    expect(encode(1e13, 4)).toBeNull();
  });
  it('finds shop values', () => {
    expect(nearestE24(156)).toBe(160);
    expect(nearestE24(152, true)).toBe(160);
    expect(nearestE24(4.6)).toBe(4.7);
  });
});

const V = (volts: number, p = 'in', n = '0'): Element => ({ id: 'V', type: 'V', p, n, volts });
const r = (id: string, a: string, b: string, ohms: number): Element => ({ id, type: 'R', a, b, ohms });

describe('MNA solver', () => {
  it('series', () => {
    const s = solve([V(9), r('A', 'in', 'm', 1000), r('B', 'm', '0', 2000)]);
    expect(s.ok).toBe(true);
    expect(s.i.A).toBeCloseTo(0.003, 9);
    expect(s.v.m).toBeCloseTo(6, 6);
    expect(s.i.V).toBeCloseTo(0.003, 9);
  });
  it('parallel, and Kirchhoff current law at the node', () => {
    const s = solve([V(12), r('A', 'in', '0', 300), r('B', 'in', '0', 600)]);
    expect(s.i.A).toBeCloseTo(0.04, 9);
    expect(s.i.B).toBeCloseTo(0.02, 9);
    expect(s.i.V).toBeCloseTo(s.i.A + s.i.B, 9);
  });
  it('voltage divider for 5 V to 3.3 V logic', () => {
    expect(solve([V(5), r('A', 'in', 'm', 1000), r('B', 'm', '0', 2000)]).v.m).toBeCloseTo(3.3333, 3);
    expect(M.divider(5, 1000, 2000)).toBeCloseTo(3.3333, 3);
  });
  it('an unbalanced bridge matches the hand solution', () => {
    const s = solve([V(10), r('1', 'in', 'a', 100), r('2', 'in', 'b', 200), r('3', 'a', '0', 300), r('4', 'b', '0', 400), r('5', 'a', 'b', 50)]);
    // Two node equations solved by hand: (1/100+1/300+1/50)a - b/50 = 0.1 ; (1/200+1/400+1/50)b - a/50 = 0.05
    const [g1, g2, g5] = [1 / 100 + 1 / 300 + 1 / 50, 1 / 200 + 1 / 400 + 1 / 50, 1 / 50];
    const det = g1 * g2 - g5 * g5;
    expect(s.v.a).toBeCloseTo((0.1 * g2 + 0.05 * g5) / det, 6);
    expect(s.v.b).toBeCloseTo((0.05 * g1 + 0.1 * g5) / det, 6);
  });
  it('conserves energy', () => {
    const s = solve([V(12), r('A', 'in', 'm', 220), { id: 'D', type: 'D', a: 'm', k: '0', model: R.LED.red.model }]);
    expect(s.ok).toBe(true);
    expect(s.p.V + s.p.A + s.p.D).toBeCloseTo(0, 6);
  });
  it('limits LED current with a resistor', () => {
    const c = M.ledCircuit(5, 150, 'red');
    expect(c.amps).toBeGreaterThan(0.0195);
    expect(c.amps).toBeLessThan(0.0215);
    expect(c.vLed).toBeCloseTo(1.9, 1);
    expect(c.vRes + c.vLed).toBeCloseTo(5, 2);
  });
  it('every LED colour drops its datasheet voltage at 20 mA', () => {
    for (const k of Object.keys(R.LED) as R.LedColor[]) {
      const s = solve([{ id: 'I', type: 'I', from: '0', to: 'a', amps: 0.02 }, { id: 'D', type: 'D', a: 'a', k: '0', model: R.LED[k].model }]);
      expect(s.v.a, k).toBeCloseTo(R.LED[k].vf, 3);
    }
  });
  it('burns an LED with no resistor and blocks a reversed one', () => {
    const hot = M.ledCircuit(5, 0, 'red', { source: 0.25 });
    expect(hot.amps).toBeGreaterThan(R.LED_MAX * 5);
    expect(hot.tLed).toBeGreaterThan(200);
    expect(M.ledCircuit(5, 150, 'red', { reversed: true }).amps).toBeLessThan(1e-6);
  });
  it('overheats a quarter-watt resistor', () => {
    const c = M.ledCircuit(12, 47, 'red', { watts: 0.25 });
    expect(c.wRes).toBeGreaterThan(0.25 * 4);
    expect(c.tRes).toBeGreaterThan(R.RESISTOR_MAX_C);
  });
  it('saturates an NPN switch and starves a floating one', () => {
    const on = solve([V(5), r('L', 'in', 'c', 100), r('B', 'in', 'b', 1000), { id: 'Q', type: 'Q', c: 'c', b: 'b', e: '0', beta: R.BJT.beta }]);
    expect(on.ok).toBe(true);
    expect(on.v.c).toBeLessThan(0.3);
    expect(on.i.Q).toBeGreaterThan(0.045);
    const off = solve([V(5), r('L', 'in', 'c', 100), r('B', '0', 'b', 1000), { id: 'Q', type: 'Q', c: 'c', b: 'b', e: '0', beta: R.BJT.beta }]);
    expect(off.v.c).toBeCloseTo(5, 3);
  });
  it('keeps an NPN in the active region at beta', () => {
    const s = solve([V(12), r('L', 'in', 'c', 100), { id: 'I', type: 'I', from: '0', to: 'b', amps: 100e-6 }, { id: 'Q', type: 'Q', c: 'c', b: 'b', e: '0', beta: 160 }]);
    expect(s.i.Q / s.i['Q.b']).toBeCloseTo(160, 0);
  });
  it('settles an op-amp with feedback and lets it run into its rails', () => {
    const amp = (vin: number, more: Element[], minus: string) => solve([V(vin), r('S', 'in', 'p', 1000), { id: 'A', type: 'A', plus: 'p', minus, out: 'o', gnd: '0', lo: 0.02, hi: 3.5, ohms: 60 }, r('L', 'o', '0', 1e4), ...more]);
    // A follower repeats its input, and an amplifier of 1 + 10k / 1k gives eleven times as much.
    for (const v of [0.1, 1, 2.5, 3.2]) expect(amp(v, [], 'o').v.o).toBeCloseTo(v, 2);
    const eleven = (v: number) => amp(v, [r('F', 'o', 'm', 1e4), r('G', 'm', '0', 1000)], 'm').v.o;
    expect(eleven(0.2)).toBeCloseTo(2.2, 2);
    // Too much to ask: it stops at its rail, a little lower under load.
    expect(eleven(1)).toBeGreaterThan(3.4); expect(eleven(1)).toBeLessThan(3.5);
    expect(amp(0, [], 'in').ok).toBe(true);
    // Without feedback it compares.
    const cmp = (a: number, b: number) => solve([V(a), { id: 'W', type: 'V', p: 'b', n: '0', volts: b }, { id: 'A', type: 'A', plus: 'in', minus: 'b', out: 'o', gnd: '0', lo: 0.02, hi: 3.5, ohms: 60 }, r('L', 'o', '0', 1e4)]).v.o;
    expect(cmp(2, 1)).toBeGreaterThan(3.4); expect(cmp(1, 2)).toBeLessThan(0.05);
  });
  it('mirrors a PNP and a P channel MOSFET exactly', () => {
    // The same circuit upside down: the supply is negative, so every current must come out with the other sign.
    for (const base of [470, 4700, 1e6]) {
      const n = solve([V(5), r('L', 'in', 'c', 100), r('B', 'in', 'b', base), { id: 'Q', type: 'Q', c: 'c', b: 'b', e: '0', beta: 160 }]);
      const p = solve([V(-5), r('L', 'in', 'c', 100), r('B', 'in', 'b', base), { id: 'Q', type: 'Q', c: 'c', b: 'b', e: '0', beta: 160, pnp: true }]);
      expect(p.i.Q).toBeCloseTo(-n.i.Q, 9); expect(p.v.c).toBeCloseTo(-n.v.c, 9); expect(p.p.Q).toBeCloseTo(n.p.Q, 9);
    }
    // High side switches: on when the control pin is pulled down, off when it sits at the supply.
    const pnp = (gate: number) => solve([V(5), r('B', 'g', 'b', 1000), { id: 'G', type: 'V', p: 'g', n: '0', volts: gate }, { id: 'Q', type: 'Q', c: 'out', b: 'b', e: 'in', beta: 160, pnp: true }, r('L', 'out', '0', 100)]);
    expect(pnp(0).v.out).toBeGreaterThan(4.7); expect(pnp(5).v.out).toBeLessThan(0.01);
    const pmos = (gate: number) => solve([V(12), { id: 'G', type: 'V', p: 'g', n: '0', volts: gate }, { id: 'M', type: 'M', d: 'out', g: 'g', s: 'in', vth: 3, k: 0.7, p: true }, r('L', 'out', '0', 12)]);
    expect(pmos(0).v.out).toBeGreaterThan(9.5); expect(pmos(12).v.out).toBeLessThan(0.01);
  });
  it('gives the MOSFET its on resistance at a 5 V gate', () => {
    const s = solve([V(12), r('L', 'in', 'd', 12), { id: 'G', type: 'V', p: 'g', n: '0', volts: 5 }, { id: 'M', type: 'M', d: 'd', g: 'g', s: '0', vth: R.NMOS.vth, k: R.NMOS.k }]);
    expect(s.ok).toBe(true);
    expect(s.v.d / s.i.M).toBeCloseTo(0.025, 3);
    const off = solve([V(12), r('L', 'in', 'd', 12), { id: 'G', type: 'V', p: 'g', n: '0', volts: 0 }, { id: 'M', type: 'M', d: 'd', g: 'g', s: '0', vth: R.NMOS.vth, k: R.NMOS.k }]);
    expect(off.v.d).toBeCloseTo(12, 3);
  });
  it('charges an RC to 63 percent in one time constant', () => {
    const c: Element[] = [V(5), r('A', 'in', 'c', 1000), { id: 'C', type: 'C', a: 'c', b: '0', farads: 470e-6 }];
    let memory: Memory = { C: 0 };
    const n = 2000;
    for (let i = 0; i < n; i++) memory = remember(c, solve(c, '0', { dt: 0.47 / n, memory }));
    expect(memory.C / 5).toBeCloseTo(1 - Math.exp(-1), 3);
  });
  it('a floating node does not break the solution', () => {
    const s = solve([V(5), r('A', 'in', 'float', 1000)]);
    expect(s.ok).toBe(true);
    expect(s.v.float).toBeCloseTo(5, 3);
  });
  it('reports two ideal sources fighting instead of inventing a voltage', () => {
    expect(solve([V(5), { id: 'W', type: 'V', p: 'in', n: '0', volts: 9 }]).ok).toBe(false);
  });
});

describe('component models', () => {
  it('the L298 wastes what its datasheet says, the TB6612 does not', () => {
    const l = R.L298.v0 + R.L298.ohms * 1;
    expect(l).toBeCloseTo(2.55, 2);
    const a = M.motorDrive('L298', 7.4, 1, 0.3), b = M.motorDrive('TB6612', 7.4, 1, 0.3);
    expect(a.drop).toBeGreaterThan(1.8);
    expect(b.drop).toBeLessThan(0.4);
    expect(b.eff).toBeGreaterThan(a.eff + 0.15);
    expect(b.rpm).toBeGreaterThan(a.rpm);
  });
  it('a 7805 from 12 V at 1 A shuts down, a buck does not', () => {
    expect(M.linear(7805, 12, 1)).toMatchObject({ heat: 7, shutdown: true });
    expect(M.buck(12, 5, 1).heat).toBeCloseTo(1.25, 2);
    expect(M.linear(7805, 6, 0.1).regulated).toBe(false);
  });
  it('sets stepper current from the trimmer', () => {
    expect(M.a4988Amps(0.8)).toBeCloseTo(1, 6);
    for (let i = 0; i < 64; i++) {
      const [a, b] = M.coils(i, 16);
      expect(a * a + b * b).toBeCloseTo(1, 9);
    }
    expect(Math.abs(M.coils(0, 1)[0])).toBeCloseTo(R.A4988.fullStep, 4);
  });
  it('servo pulses land on the right PCA9685 counts', () => {
    expect(M.pcaCount(1500)).toBe(307);
    expect(M.servoUs(90)).toBe(1450);
  });
  it('times an echo and loses it on a steep face', () => {
    expect(M.sonar(10, 0).us).toBeCloseTo(583, 0);
    expect(M.sonar(10, 40).heard).toBe(false);
  });
  it('separates black from white only near the right height', () => {
    expect(M.irReading(1, 2.5) - M.irReading(0, 2.5)).toBeGreaterThan(0.8);
    expect(M.irReading(1, 20) - M.irReading(0, 20)).toBeLessThan(0.05);
  });
  it('dark raises an LDR, light lowers it', () => {
    expect(M.ldrOhms(10)).toBeCloseTo(14e3, 0);
    expect(M.ldrOhms(1000)).toBeLessThan(1000);
    expect(M.adc(2.5, 5, 10)).toBe(512);
  });
  it('formats engineering units', () => {
    expect(si(1500, 'Ω')).toBe('1.5 kΩ');
    expect(si(0.0204, 'A')).toBe('20.4 mA');
    expect(si(4.7, 'Ω')).toBe('4.7 Ω');
    expect(si(1000, 'Ω')).toBe('1 kΩ');
  });
});
