import { describe, expect, test } from 'vitest';
import { CHIP, chipOf, gpio, isMcu } from '@/lib/chips';
import { ORDER, ROWS, written } from '@/lib/compare/rows';
import { SETS, SOURCES, SPEC } from '@/lib/compare/specs';
import { addressOf, chosen, rival, tableOf } from '@/lib/compare/table';
import { MCU } from '@/lib/physics/ratings';
import { KIND, KINDS } from '@/lib/sandbox/catalog';
import { maxVolts } from '@/lib/sandbox/circuit';
import { wishOf } from '@/lib/sandbox/hooks';

const boards = KINDS.filter((k) => isMcu(k.id));
describe('the facts parts are compared by', () => {
  test('cover every part of the shelf and nothing else', () => {
    expect(Object.keys(SPEC).sort()).toEqual(KINDS.map((k) => k.id).sort());
    for (const [id, s] of Object.entries(SPEC)) { for (const r of Object.keys(s.facts)) expect(ORDER, `${id}.${r}`).toContain(r); for (const f of s.from) expect(SOURCES[f][1], id).toMatch(/^https:\/\//); }
  });
  test('every number of a chip or module names where it was read', () => {
    // Loose ends such as a button have no datasheet of their own, and then they carry no figures beyond what everybody can count.
    const counted = new Set(['pins', 'ways', 'holds', 'volts', 'legs', 'amps', 'out']);
    for (const [id, s] of Object.entries(SPEC)) if (!s.from.length) for (const [r, f] of Object.entries(s.facts)) if (typeof f === 'number' || Array.isArray(f)) expect(counted, `${id}.${r} has no source`).toContain(r);
  });
  test('supply ranges stay below what the simulator burns a part at', () => {
    for (const [id, s] of Object.entries(SPEC)) { const v = s.facts.volts, most = maxVolts(id); if (v === undefined || most === undefined || (typeof v === 'object' && 'id' in v) || typeof v === 'string') continue; const top = typeof v === 'number' ? v : v[1]; expect(top, `${id} takes ${top} V but burns at ${most} V`).toBeLessThanOrEqual(most); }
  });
  test('boards say what the simulator runs them with', () => {
    for (const k of boards) {
      const f = SPEC[k.id].facts, m = MCU[chipOf(k.id)], chip = CHIP[chipOf(k.id)], pins = [...new Set(k.legs.flatMap((l) => { const g = gpio(k.id, l); return g === null ? [] : [g]; }))];
      expect(f.clock, k.id).toBe(m.clock); expect(f.pin, k.id).toBe(m.pinMax); expect(f.logic, k.id).toBe(m.vcc);
      if (m.adcBits) expect(f.bits, k.id).toBe(2 ** m.adcBits);
      const analog = pins.filter((g) => chip.adc.has(g)).length;
      expect(f.adc, `${k.id} analog`).toBe(analog);
      expect(f.legs ?? k.legs.length).toBe(k.legs.length);
    }
  });
  test('the pins a part takes are the pins it gets when it is wired up', () => {
    const off = KINDS.flatMap((k) => {
      const want = SPEC[k.id].facts.pins, got = k.legs.filter((_, i) => { const w = wishOf(k.id, i); return w !== null && gpio('uno', w) !== null; }).length;
      return typeof want === 'number' && got && want !== got ? [`${k.id}: says ${want}, gets ${got}`] : [];
    });
    expect(off).toEqual([]);
  });
});
describe('the comparison', () => {
  test('reads an address, drops nonsense and always shows two', () => {
    expect(chosen('')).toEqual(['uno', 'esp30']);
    expect(chosen('?a=sonar&b=tof&c=sharp')).toEqual(['sonar', 'tof', 'sharp']);
    expect(chosen('?a=sonar&b=sonar&c=nope')).toEqual(['sonar', rival('sonar')]);
    expect(chosen('?a=wire&b=__proto__&c=constructor')).toEqual(['uno', 'esp30']);
    expect(chosen(addressOf(['npn', 'relay']).split('/compare')[1])).toEqual(['npn', 'relay']);
    for (const k of KINDS) if (k.id !== 'wire') { const r = rival(k.id); expect(r, k.id).not.toBe(k.id); expect(KIND[r], k.id).toBeDefined(); }
  });
  test('merges what is the same and splits what differs', () => {
    const { lines, only } = tableOf(['uno', 'nano']), of = (id: string) => lines.find((l) => l.id === id)!;
    expect(of('chip').same).toBe(true); expect(of('adc').same).toBe(false); expect(of('adc').bars).toEqual([0.75, 1]); expect(only).toEqual([]);
    const odd = tableOf(['led', 'mega']);
    expect(odd.lines.some((l) => l.id === 'clock')).toBe(false); expect(odd.only.find((o) => o.id === 'mega')!.facts.some((f) => f.id === 'clock')).toBe(true);
    expect(tableOf(['uno', 'nano', 'sonar']).lines.find((l) => l.id === 'clock')!.cells[2]).toBeNull();
  });
  test('works for any two parts', () => {
    const ids = KINDS.map((k) => k.id).filter((x) => x !== 'wire');
    for (const a of ids) for (const b of ids) if (a < b) { const { lines } = tableOf([a, b]); for (const l of lines) { expect(l.cells.length).toBe(2); if (l.bars) for (const s of l.bars) expect(s >= 0 && s <= 1).toBe(true); } }
  });
  test('writes numbers the way each language does', () => {
    expect(written('ram', 2048).en.replace(/\u00a0/g, ' ')).toBe('2 KB');
    expect(written('ram', 270336).en.replace(/\u00a0/g, ' ')).toBe('264 KB');
    expect(written('volts', [3, 5.5]).id.replace(/\u00a0/g, ' ')).toBe('3 sampai 5,5 V');
    expect(written('bits', 65536)).toEqual({ id: '65.536', en: '65,536' });
    expect(written('size', [68.6, 53.4]).en.replace(/\u00a0/g, ' ')).toBe('68.6 × 53.4 mm');
    expect(ROWS.clock.unit).toBe('Hz');
  });
  test('answers questions with parts that exist', () => { for (const s of SETS) { expect(s.ids.length).toBeGreaterThan(1); for (const id of s.ids) expect(KIND[id], id).toBeDefined(); } });
});
