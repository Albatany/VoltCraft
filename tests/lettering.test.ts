import { describe, expect, test } from 'vitest';
import { LIMIT, valid } from '@/lib/sandbox/board';
import { sane } from '@/lib/sandbox/table';
import { Circuit } from '@/lib/sandbox/circuit';
import { banner, GLYPHS, legible, strokesOf } from '@/lib/sandbox/lettering';

const WORDS = ['HAPPY BIRTHDAY', 'SELAMAT ULANG TAHUN', 'UKM ROBOTIKA', 'I LOVE UNJA 2026', 'HI'];

describe('letters made of resistors', () => {
  test('every stroke reaches from a plus column to a minus column within four rows', () => {
    for (const c of GLYPHS) for (const [r1, c1, r2, c2] of strokesOf(c)) {
      expect(Math.abs(c1 - c2) % 2, c).toBe(1);
      expect(Math.max(r1, r2), c).toBeLessThanOrEqual(3);
    }
    expect(GLYPHS).toHaveLength(36);
  });
  test('no two legs share a hole and every hole exists', () => {
    for (const text of [...WORDS, ...GLYPHS.join('').match(/.{18}/g)!.map((s) => s.match(/.{6}/g)!.join(' '))]) {
      const b = banner(text)!;
      const holes = b.parts.flatMap((p) => p.at);
      expect(new Set(holes).size, text).toBe(holes.length);
      expect(holes.every((h) => valid(h, b.boards)), text).toBe(true);
      expect(b.parts.length).toBeLessThanOrEqual(LIMIT.parts);
      expect(b.size.cols).toBeLessThanOrEqual(LIMIT.maxCols);
      expect(sane({ parts: b.parts, boards: b.boards, soldered: false }).parts, text).toHaveLength(b.parts.length);
    }
  });
  test('keeps what it can write and says no to the rest', () => {
    expect(legible('  Selamat, Ulang  Tahun! ')).toBe('SELAMAT ULANG TAHUN');
    expect(banner('')).toBeNull();
    expect(banner('!!!')).toBeNull();
    expect(banner('A'.repeat(200))).toBeNull();
    expect(banner('KATA '.repeat(60))).toBeNull();
  });
  test('the letters burn from first to last while the supply ramps up', () => {
    const b = banner('HAPPY BIRTHDAY')!;
    const c = new Circuit();
    c.parts = b.parts; c.usb = true;
    const when = new Map<string, number>();
    for (let i = 0; i < 900 && when.size < b.resistors; i++) { c.step(33); for (const e of c.events.splice(0)) when.set(e.part, i * 0.033); }
    const res = b.parts.filter((p) => p.kind === 'res').map((p) => when.get(p.id) ?? NaN);
    expect([...when.keys()].every((id) => id.startsWith('res'))).toBe(true);
    // Parts are listed in reading order. Strokes of one letter may go within half a second of each other.
    let last = 0;
    for (const t of res) { expect(t).toBeGreaterThan(last - 0.5); last = Math.max(last, t); }
    expect(last).toBeLessThan(20);
  });
});
