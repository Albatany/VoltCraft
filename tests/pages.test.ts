import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, test, vi } from 'vitest';
import manifest from '@/app/manifest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { PROJECTS } from '@/assets/projects';
import { uno } from '@/lib/curriculum/boards/uno';
import { FIGURE_IDS } from '@/lib/curriculum/ids';
import { adcOf, gpio, LEFT, RIGHT, touchOf, usesOf } from '@/lib/curriculum/pins';
import { deg, fix, si } from '@/lib/format';
import { FAQ } from '@/lib/i18n/faq';
import { GUIDE } from '@/lib/i18n/guide';
import { FACTS, LABELS } from '@/lib/i18n/labels';
import { LEARN } from '@/lib/i18n/learn';
import { UKM } from '@/lib/i18n/ukm';
import { GAINS } from '@/lib/physics/robot';
import { divider } from '@/lib/physics/models';
import { MCU } from '@/lib/physics/ratings';
import { decode, forLed, parseValue } from '@/lib/physics/resistor';
import { PEN, poster } from '@/lib/render/poster';
import { buildScene, warmScene } from '@/lib/render/scene';
import { KINDS } from '@/lib/sandbox/catalog';
import { KITS } from '@/lib/sandbox/kits';
import { TEMPLATES } from '@/lib/sandbox/recipes';
import { STARTERS } from '@/lib/sandbox/starters';
import { DOCS, LINKS, NAV, SITE } from '@/lib/site';
import { append, follows, garble, plot, PLOT_ROWS, values, NO_PLOT } from '@/lib/workbench/serial';
import { leaves } from './parity';

const law = (id: string) => LEARN.laws.find((l) => l.id === id)!.proof.en.replace(/\u00a0/g, ' ');

describe('the worked examples on the reference page', () => {
  test('are recalculated here and still come out the same', () => {
    expect(law('ohm')).toContain(`= ${fix((5 / 220) * 1000)} mA`);
    expect(3 / 0.015).toBeCloseTo(200, 9); expect(law('ledr')).toContain('= 200 Ω');
    expect(forLed(5, 'red')).toBe(220); expect(law('ledr')).toContain(`${fix((3 / 220) * 1000)} mA`);
    expect(law('power')).toContain(`= ${5 ** 2 / 100} W`);
    expect(law('series')).toContain(`${10 + 10} kΩ in series and ${(10 * 10) / 20} kΩ`);
    expect(law('divider')).toContain(`${fix(divider(5, 1000, 2000), 2)} V`); expect(divider(5, 1000, 2000)).toBeLessThan(MCU.esp32.pinAbsVolts);
    expect(law('rc')).toContain(`takes ${10_000 * 100e-6} second`);
    expect(1 - Math.exp(-1)).toBeCloseTo(0.63, 2); expect(1 - Math.exp(-5)).toBeGreaterThan(0.99);
    expect(law('pwm')).toContain(`= ${fix((5 * 128) / 255, 2)} V`);
    expect(law('adc')).toContain(`reads ${Math.floor((2.5 / 5) * 1024)}`);
    expect(law('echo')).toContain(`${Math.round((1166 * 0.0343) / 2)} cm`);
    expect(law('steps')).toContain(`= ${200 * 16} pulses`);
    const brown = decode(['brown', 'green', 'red', 'gold'])!;
    expect([brown.ohms, brown.tolerance]).toEqual([1500, 5]); expect(LEARN.bands.proof.en).toContain('1.5\u00a0kΩ with 5%');
  });
  test('match the robot in the arena', () => {
    // One sensor off centre is an error of 1, and the correction goes on one wheel and off the other.
    expect([GAINS.speed + GAINS.kp, GAINS.speed - GAINS.kp]).toEqual([180, 60]);
    expect(law('pid')).toContain('into 180 on one wheel and 60 on the other');
  });
});

describe('the pages', () => {
  test('only point at things that exist', () => {
    const routes: string[] = NAV.map((n) => n.href);
    for (const href of routes) expect(existsSync(`src/app${href === '/' ? '' : href}/page.tsx`), href).toBe(true);
    for (const [at, t] of leaves({ FAQ, GUIDE, UKM, LEARN })) for (const s of [t.id, t.en]) {
      for (const [, to] of s.matchAll(/\]\(([^)]+)\)/g)) expect(to.startsWith('/') ? routes.includes(to) : ([...Object.values(LINKS), ...Object.values(DOCS)] as string[]).includes(to), `${at} ${to}`).toBe(true);
      for (const [, name] of s.matchAll(/\{(\w+)\}/g)) if (!['n', 'q', 'name', 'club', 'university'].includes(name)) expect(LABELS[name] ?? FACTS[name], `${at} {${name}}`).toBeDefined();
    }
    for (const row of [...LEARN.kinds.rows.passive, ...LEARN.kinds.rows.active]) { expect(FIGURE_IDS).toContain(row.fig); if ('part' in row && row.part) expect(KINDS.map((k) => k.id)).toContain(row.part); }
    for (const l of LEARN.laws) expect(FIGURE_IDS).toContain(l.fig);
  });
  test('have a picture for every ready-made circuit, once per theme', () => {
    const ids = [...TEMPLATES, ...KITS, ...STARTERS].map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(PROJECTS).sort()).toEqual([...ids].sort());
    for (const id of ids) for (const theme of ['light', 'dark']) expect(existsSync(`src/assets/projects/${id}-${theme}.webp`), `${id} ${theme}`).toBe(true);
  });
  test('are listed for search engines, with icons that exist', () => {
    expect(sitemap().map((s) => s.url)).toEqual([SITE, ...NAV.slice(1).map((n) => SITE + n.href)]);
    expect(robots().sitemap).toBe(`${SITE}/sitemap.xml`);
    for (const i of manifest().icons!) expect(existsSync(`public${i.src}`), i.src).toBe(true);
    expect(readFileSync('src/app/icon.svg', 'utf8')).toBe(readFileSync('public/assets/voltcraft-logo.svg', 'utf8'));
  });
  test('share a poster with every letter of the board drawn', () => {
    const s = poster();
    expect(s).not.toMatch(/NaN|undefined/);
    const scene = buildScene(uno);
    const text = [scene.mask, ...scene.parts.map((p) => p.marks)].flat().flatMap((m) => (m.g === 'text' ? [...m.s.toUpperCase()] : []));
    expect(text.length).toBeGreaterThan(100);
    expect([...new Set(text)].filter((c) => c !== ' ' && !PEN[c])).toEqual([]);
  });
});

describe('drawing a board ahead of time', () => {
  test('gives the same strokes in one go, in slices, and when cut short', async () => {
    const whole = JSON.stringify(buildScene({ ...uno }));
    const slow = { ...uno }, cut = { ...uno };
    // A clock that jumps ahead at every look ends each slice after one piece.
    let t = 0;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => (t += 10));
    const rest = warmScene(cut);
    expect(JSON.stringify(buildScene(cut))).toBe(whole);
    await Promise.all([rest, warmScene(slow)]);
    clock.mockRestore();
    expect(JSON.stringify(buildScene(slow))).toBe(whole);
  });
});
describe('small tools of the bench', () => {
  test('values are read the way people write them', () => {
    const cases: [string, string, number | null][] = [['220', 'Ω', 220], ['4k7', 'Ω', 4700], ['1.5k', 'Ω', 1500], ['1,5k', 'Ω', 1500], ['2R2', 'Ω', 2.2], ['1M', 'Ω', 1e6], ['1m', 'Ω', 1e6], ['100n', 'F', 1e-7], ['470 µF', 'F', 4.7e-4], ['12 V', 'V', 12], ['.5', 'A', 0.5], ['20m', 'A', 0.02], ['', 'Ω', null], ['abc', 'Ω', null], ['4k7k', 'Ω', null], ['1.5k2', 'Ω', null], ['-5', 'V', null]];
    for (const [s, unit, want] of cases) expect(parseValue(s, unit), s).toBe(want);
  });
  test('numbers are printed with a real minus and the right prefix', () => {
    expect([fix(-1.25, 1), fix(-0.04), fix(2), deg(-12.4), deg(-0.2)]).toEqual(['−1.3', '0.0', '2.0', '−12°', '0°']);
    expect([si(0.0227, 'A'), si(4700, 'Ω'), si(-0.5, 'V'), si(0, 'V'), si(Infinity, 'Ω')]).toEqual(['22.7 mA', '4.7 kΩ', '−500 mV', '0 V', '∞ Ω']);
  });
  test('printed lines become plotter curves', () => {
    expect(values('temp:27.5,hum:80')).toEqual([['temp', 27.5], ['hum', 80]]);
    expect(values('1 -2.5')).toEqual([['1', 1], ['2', -2.5]]);
    expect(values('siap')).toBeNull(); expect(values('')).toBeNull();
    let p = plot(NO_PLOT, ['a:1', 'halo', 'a:2,b:3']);
    expect(p).toEqual({ names: ['a', 'b'], rows: [[1], [2, 3]] });
    p = plot(p, Array.from({ length: 1000 }, (_, i) => `a:${i}`));
    expect(p.rows).toHaveLength(PLOT_ROWS); expect(p.rows.at(-1)).toEqual([999, null]);
  });
  test('a long log keeps its newest whole lines', () => {
    const s = append('x'.repeat(100) + '\n', 'baris\n'.repeat(5000));
    expect(s.length).toBeLessThanOrEqual(24_000); expect(s.startsWith('baris\n')).toBe(true); expect(s.endsWith('baris\n')).toBe(true);
    expect(garble('halo\ndunia').split('\n').map((l) => l.length)).toEqual([4, 5]);
  });
  test('a slow finger can leave the last line of a busy monitor, and gets it back at the end', () => {
    expect(follows(true, 1000, 994, 6)).toBe(false);
    expect(follows(false, 994, 994, 86)).toBe(false);
    expect(follows(false, 994, 1060, 20)).toBe(true);
    // Old text dropping off the top pulls the page up too, but it is still at its end.
    expect(follows(true, 1000, 980, 0)).toBe(true);
  });
  test('every pin of the ESP32-S3 board is described once', () => {
    const labels = [...LEFT, ...RIGHT];
    expect(labels).toHaveLength(44);
    const pins = labels.map(gpio).filter((n) => n !== null);
    expect(new Set(pins).size).toBe(pins.length); expect(pins).toHaveLength(36);
    expect([adcOf(1), adcOf(10), adcOf(11), adcOf(20), adcOf(21)]).toEqual(['ADC1_CH0', 'ADC1_CH9', 'ADC2_CH0', 'ADC2_CH9', null]);
    expect([touchOf(1), touchOf(14), touchOf(15)]).toEqual(['T1', 'T14', null]);
    expect(usesOf('3')).toContain('strap'); expect(usesOf('36')).not.toContain('pwm'); expect(usesOf('G')).toEqual([]);
  });
});
