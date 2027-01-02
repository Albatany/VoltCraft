import { describe, expect, it } from 'vitest';
import { FIGURE_IDS } from '@/lib/curriculum/ids';
import { KINDS } from '@/lib/sandbox/catalog';
import { NAV } from '@/lib/site';
import { entries, resistance, search } from '../find';
import { PUZZLES } from '../puzzles';

const ALL = entries(), first = (q: string, lang: 'id' | 'en' = 'id') => { const [e] = search(ALL, q, lang); return e ? `${e.group}:${e.id}` : null; };
const bands = (q: string) => { const v = resistance(q); return v && v.bands.join(' '); };

describe('looking up a resistor', () => {
  it('reads a value however somebody writes it', () => {
    const want: Record<string, number> = { '220 ohm': 220, '220': 220, '220r': 220, '220 Ω': 220, '4.7k': 4700, '4,7k': 4700, '4k7': 4700, '4.7 kohm': 4700, '10 kilo ohm': 10_000, '10kΩ': 10_000, '1M': 1e6, '1m': 1e6, '2M2': 2.2e6, '4r7': 4.7, '0.5 ohm': 0.5, '330OHMS': 330 };
    for (const [q, ohms] of Object.entries(want)) expect(resistance(q)?.asked, q).toBeCloseTo(ohms, 6);
  });
  it('answers with the coloured bands', () => {
    expect(bands('220 ohm')).toBe('red red brown gold');
    expect(bands('4.7k')).toBe('yellow violet red gold');
    expect(bands('10k')).toBe('brown black orange gold');
    expect(bands('1M')).toBe('brown black green gold');
  });
  it('says so when four bands can only come close', () => {
    const v = resistance('4.75k')!;
    expect([v.asked, v.ohms, v.exact]).toEqual([4750, 4800, false]);
  });
  it('leaves words and nonsense to the ordinary search', () => {
    for (const q of ['', 'ohm', 'esp32', '3 servo', 'l298n', '12 v', '-5', '0', '1e99', '99999999999', 'k', '2n2222', '100 uF']) expect(resistance(q), q).toBeNull();
  });
});

describe('looking for anything else', () => {
  it('lists every device, part, puzzle and page once', () => {
    const keys = ALL.map((e) => `${e.group}:${e.id}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const id of FIGURE_IDS) expect(keys).toContain(`device:${id}`);
    for (const k of KINDS) if (k.id !== 'wire') expect(keys).toContain(`part:${k.id}`);
    for (const p of PUZZLES) expect(keys).toContain(`puzzle:${p.id}`);
    for (const n of NAV) if (n.href !== '/') expect(keys).toContain(`page:${n.href}`);
  });
  it('goes straight to the device people mean, in either language', () => {
    const want: Record<string, string> = { esp32: 'esp32', 'ESP 32': 'esp32', l298n: 'l298n', 'L298 N': 'l298n', oled: 'display', breadboard: 'sandbox', arena: 'arena', uno: 'uno', tb6612: 'tb6612', a4988: 'a4988', pca9685: 'pca9685', 'mpu 6050': 'mpu6050' };
    for (const [q, id] of Object.entries(want)) for (const lang of ['id', 'en'] as const) expect(first(q, lang), `${q} ${lang}`).toBe(`device:${id}`);
  });
  it('knows the commands by both of their names', () => {
    const want: Record<string, string> = { thermal: 'thermal', termal: 'thermal', 'dark mode': 'dark', 'mode gelap': 'dark', 'light mode': 'light', 'mode terang': 'light', exploded: 'exploded', terurai: 'exploded', 'debug challenge': 'puzzles', 'teka teki': 'puzzles', sertifikat: 'paper', certificate: 'paper', english: 'english', multimeter: 'meter', unggah: 'run', upload: 'run' };
    for (const [q, id] of Object.entries(want)) expect(search(ALL, q, 'id').slice(0, 3).map((e) => `${e.group}:${e.id}`), q).toContain(`command:${id}`);
    for (const q of ['thermal', 'dark mode', 'mode gelap', 'debug challenge', 'sertifikat']) expect(first(q), q).toMatch(/^command:/);
  });
  it('forgives capitals, dashes and spaces, and needs every word to fit', () => {
    expect(search(ALL, 'hc sr04', 'id').map((e) => e.id)).toContain('sonar');
    expect(search(ALL, 'HCSR04', 'en').map((e) => e.id)).toContain('sonar');
    expect(search(ALL, 'servo sg90', 'id').length).toBeGreaterThan(0);
    expect(search(ALL, 'servo zzzz', 'id')).toEqual([]);
    for (const q of ['', '   ', '???', 'qwertyuiop']) expect(search(ALL, q, 'id'), q).toEqual([]);
  });
  it('never answers with more than fits, and is done long before the next letter', () => {
    expect(search(ALL, 'a', 'id').length).toBeLessThanOrEqual(24);
    const t = performance.now();
    for (let i = 0; i < 40; i++) search(ALL, ['sensor suhu', 'motor driver', 'e', 'lampu'][i % 4], 'id');
    expect((performance.now() - t) / 40).toBeLessThan(50);
  });
});
