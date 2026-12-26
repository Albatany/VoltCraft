import { describe, expect, test, vi } from 'vitest';
import { BURNS, SAYS, SCRIPTS } from '@/components/demo/script';
import { SHOW } from '@/lib/guide';
import { GUIDE } from '@/lib/i18n/guide';
import { FACTS, LABELS } from '@/lib/i18n/labels';
import { Arena } from '@/lib/physics/arena';
import { GAINS } from '@/lib/physics/robot';
import { LED_MAX } from '@/lib/physics/ratings';
import { decode } from '@/lib/physics/resistor';
import { GRID } from '@/lib/sandbox/board';
import { Circuit } from '@/lib/sandbox/circuit';
import { banner, strokesOf } from '@/lib/sandbox/lettering';
import { parity } from './parity';

const steps = { first: GUIDE.start.steps, turn: GUIDE.look.steps, map: GUIDE.map.items, wire: GUIDE.breadboard.steps, easy: GUIDE.projects.steps, letters: GUIDE.letters.steps, uno: GUIDE.devices.steps, arena: GUIDE.arena.steps, burnt: GUIDE.burnt.steps };
/** Seconds for one lap, or null when the robot loses the line first. */
function lap(kp: number, kd: number, speed: number): number | null {
  const a = new Arena('ukm', { kp, ki: 0, kd, speed });
  for (let t = 0; t < 30_000; t += 10) { a.advance(10); const v = a.view(); if (v.lost) return null; if (v.lap) return v.laps[0]; }
  return null;
}
describe('the guide shows what the bench does', () => {
  test('every demonstration has one act for every step in the text', () => {
    for (const [id, list] of Object.entries(steps)) expect(SCRIPTS[id as keyof typeof SCRIPTS], id).toHaveLength(list.length);
  });
  test('the first circuit is what the bench makes of the same taps', async () => {
    vi.stubGlobal('document', { documentElement: { dataset: {}, lang: 'id' } });
    const { autoBoard, autoPlace, autoWire, saved } = await import('@/lib/sandbox/session');
    autoBoard(GRID.cols); autoPlace('uno'); autoPlace('led'); autoWire('led1');
    expect(saved().boards).toEqual(SHOW.first.boards);
    expect(saved().parts).toEqual(SHOW.first.parts);
    expect(SHOW.first.code.id).toMatch(new RegExp(`^const int \\w+ = ${SHOW.first.pin};\ndigitalWrite\\(`));
    vi.unstubAllGlobals();
  });
  test('both languages say everything, and every {name} exists', () => {
    parity(GUIDE, 'GUIDE');
    for (const m of JSON.stringify(GUIDE).matchAll(/\{(\w+)\}/g)) if (m[1] !== 'n') expect(LABELS[m[1]] ?? FACTS[m[1]], m[0]).toBeDefined();
  });
  test('letters burn at the seconds the animation uses', () => {
    const b = banner(SAYS)!;
    const c = new Circuit();
    Object.assign(c, { parts: b.parts, usb: true });
    const when = new Map<string, number>();
    for (let i = 0; i < 900 && when.size < b.resistors; i++) { c.step(33); for (const e of c.events.splice(0)) when.set(e.part, i * 0.033); }
    const left = b.parts.filter((p) => p.kind === 'res').map((p) => when.get(p.id)!);
    [...SAYS.replace(/ /g, '')].forEach((ch, i) => { const t = Math.max(...left.splice(0, strokesOf(ch).length)); expect(Math.abs(t - BURNS[i]), `${ch} ${t}`).toBeLessThan(0.11); });
  });
  test('the burning LED and its repair carry the simulator’s own numbers', () => {
    expect(GUIDE.burnt.steps[0].text.en).toContain(SHOW.burnt.surge.replace(' ', '\u00a0'));
    expect(GUIDE.burnt.steps[0].text.en).toContain(`${LED_MAX * 1000}\u00a0mA`);
    expect(SHOW.burnt.cure.en).toContain('220\u00a0Ω');
    expect(SHOW.burnt.amps).toBeLessThan(0.02);
    expect(SHOW.wire.ohms).toEqual([220, 1000]);
    expect(parseFloat(SHOW.wire.volts)).toBeCloseTo(SHOW.wire.amps * 1000, 1);
    expect(decode(['brown', 'black', 'red', 'gold'])?.ohms).toBe(1000);
  });
  test('the arena text matches the physics', () => {
    expect(lap(GAINS.kp, GAINS.kd, GAINS.speed)).toBeCloseTo(13, 0);
    expect(lap(60, 5, 200)).toBeNull();
    expect(lap(80, 12, 200)).toBeCloseTo(9, 0);
  });
  test('each drive in the arena animation lasts long enough to show its point', () => {
    const watch = (step: number, beat: number) => SCRIPTS.arena[step][beat].ms;
    const drive = (kd: number, speed: number, ms: number) => { const a = new Arena('ukm', { ...GAINS, kd, speed }); let swing = 0; for (let t = 0; t < ms; t += 10) { a.advance(10); swing += Math.abs(a.view().error); } return { swing: (swing * 10) / ms, lost: a.view().lost, x: a.view().x }; };
    // Without Kd it wanders half as far again, and the drive ends before the gap in the tape.
    expect(drive(0, 120, watch(1, 4)).swing).toBeGreaterThan(1.5 * drive(5, 120, watch(1, 4)).swing);
    expect(drive(0, 120, watch(1, 4)).x).toBeGreaterThan(135);
    expect(drive(5, 200, watch(2, 4)).lost).toBe(true);
    expect(lap(80, 12, 200)! * 1000).toBeLessThan(watch(2, 11));
  });
  test('easy mode shows real sketch lines', () => {
    const [, , , both] = SHOW.easy.stages;
    expect(both.code.id).toMatch(/if \(distance < 30\)[\s\S]*if \(light < 40\)/);
    expect(SHOW.easy.build.parts.some((p) => p.kind === 'neo') && SHOW.easy.build.parts.some((p) => p.kind === 'led')).toBe(true);
    expect(SHOW.arena.code.split('\n')).toHaveLength(4);
  });
});
