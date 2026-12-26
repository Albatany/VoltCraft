import { describe, expect, it } from 'vitest';
import { hintsFor } from '@/lib/albatany/hints';
import { KEYS } from '@/lib/sandbox/catalog';
import type { Circuit } from '@/lib/sandbox/circuit';
import { openLegs } from '@/lib/sandbox/hooks';
import { KITS, kitBench } from '@/lib/sandbox/kits';
import { sketchFor } from '@/lib/sandbox/samples';
import { bodyOf, sane } from '@/lib/sandbox/table';
import { play } from './play';

const kit = (id: string) => KITS.find((k) => k.id === id)!;
/** Largest value something reaches over a while. */
const most = (p: ReturnType<typeof play>, seconds: number, f: (c: Circuit) => number) => { let top = -Infinity; p.go(seconds, (c) => { top = Math.max(top, f(c)); }); return top; };
const start = (id: string) => { const k = kit(id), p = play(kitBench(k).parts, sketchFor(kitBench(k).parts, 'en', k.unless)!.code); expect(p.diags, id).toEqual([]); p.go(0.6); return p; };
const lamp = (c: Circuit) => Math.abs(c.sol.i.led1 ?? 0), arm = (c: Circuit) => c.of('servo1').angle, beep = (c: Circuit) => Math.abs(c.sol.i.buzzer1 ?? 0);

describe('projects around the less common parts', () => {
  it('stand on the table complete, without one module inside another, and survive the door saved benches come through', () => {
    for (const k of KITS) {
      const b = kitBench(k);
      expect(sane(b).parts, k.id).toEqual(b.parts);
      for (const p of b.parts) if (!['uno', 'wire', 'res', 'motor', 'batt'].includes(p.kind)) expect(openLegs(b.parts, p), `${k.id} ${p.id}`).toEqual([]);
      const bodies = b.parts.flatMap((p) => { const r = p.kind === 'res' || p.kind === 'diode' ? null : bodyOf(p, b.boards); return r ? [[p.id, r] as const] : []; });
      for (const [i, [a, r]] of bodies.entries()) for (const [c, q] of bodies.slice(i + 1)) expect(r.x0 < q.x1 - 0.3 && r.x1 > q.x0 + 0.3 && r.y0 < q.y1 - 0.3 && r.y1 > q.y0 + 0.3, `${k.id}: ${a} and ${c}`).toBe(false);
      expect(hintsFor({ bench: b, usb: false, running: false, awake: true, tripped: false, burnt: [], error: null, used: [] }).filter((h) => h.mood === 'bad' || h.act === 'wire').map((h) => h.id), k.id).toEqual([]);
    }
  });
  it('run in both languages without burning anything', () => {
    for (const k of KITS) for (const lang of ['id', 'en'] as const) {
      const p = play(kitBench(k).parts, sketchFor(kitBench(k).parts, lang, k.unless)!.code);
      expect(p.diags, k.id).toEqual([]);
      p.go(0.8);
      expect([p.run.crash, p.c.events, p.c.tripped, p.c.awake], k.id).toEqual([null, [], false, true]);
    }
  });
  it('do what their text promises', () => {
    const lock = start('lock');
    expect(arm(lock.c)).toBeLessThan(5);
    for (const key of '1234') { lock.set('keypad', { key: KEYS[KEYS.indexOf(key)] }); lock.go(0.2); lock.set('keypad', { key: '' }); lock.go(0.2); }
    lock.go(1); expect(arm(lock.c)).toBeGreaterThan(85);
    const card = start('card'); expect(arm(card.c)).toBeLessThan(5); card.set('rfid', { card: 'white' }); card.go(1); expect(arm(card.c)).toBeGreaterThan(85);
    const bin = start('bin'); bin.set('sonar', { dist: 10 }); bin.go(1); expect(arm(bin.c)).toBeGreaterThan(85); bin.set('sonar', { dist: 80 }); bin.go(1); expect(arm(bin.c)).toBeLessThan(5);
    const dry = start('dry'); expect(most(dry, 0.5, beep)).toBeLessThan(1e-4); dry.set('rain', { wet: 80 }); expect(most(dry, 1, beep)).toBeGreaterThan(0.005); expect(arm(dry.c)).toBeGreaterThan(85);
    for (const [id, kind, calm, alarm] of [['tank', 'water', { level: 10 }, { level: 95 }], ['fire', 'flame', { fire: 0 }, { fire: 90 }], ['door', 'reed', { near: true }, { near: false }], ['level', 'imu', { pitch: 0 }, { pitch: 45 }]] as const) {
      const p = start(id);
      p.set(kind, calm); p.go(0.3); expect(most(p, 0.5, beep), `${id} calm`).toBeLessThan(1e-4); expect(most(p, 0.2, lamp), `${id} calm`).toBeLessThan(1e-4);
      p.set(kind, alarm); expect(most(p, 0.8, beep), `${id} alarm`).toBeGreaterThan(0.005); expect(most(p, 0.4, lamp), `${id} alarm`).toBeGreaterThan(0.005);
    }
    const thermo = start('thermo'), shown = () => thermo.c.digits(thermo.c.parts.find((p) => p.kind === 'tm1637')!).join();
    thermo.go(1.2); const cool = shown(); thermo.set('ds18', { temp: 61 }); thermo.go(1.5); expect(shown()).not.toBe(cool);
    const joy = start('arm'); joy.set('joy', { x: 100 }); joy.go(1); const right = arm(joy.c); joy.set('joy', { x: -100 }); joy.go(1.4); expect(Math.abs(right - arm(joy.c))).toBeGreaterThan(120);
    const remote = start('remote'), glow = () => Math.max(...remote.c.pixels(remote.c.parts.find((p) => p.kind === 'neo')!)); expect(glow()).toBe(0);
    remote.set('ir', { key: '1' }); remote.go(0.3); remote.set('ir', { key: '' }); remote.go(0.4); expect(glow()).toBeGreaterThan(0);
    const count = start('count'), digits = () => count.c.digits(count.c.parts.find((p) => p.kind === 'tm1637')!).join(), zero = digits();
    for (let i = 1; i <= 5; i++) { count.set('enc', { pos: i }); count.go(0.15); } expect(digits()).not.toBe(zero);
    const mood = start('mood'), face = () => mood.c.dots(mood.c.parts.find((p) => p.kind === 'matrix')!).join(), plain = face(); mood.set('touch', { on: true }); mood.go(0.5); expect(face()).not.toBe(plain);
    const turn = start('turn'); const at = turn.c.hw.step.pos; turn.set('btn', { hold: true }); turn.go(1); expect(Math.abs(turn.c.hw.step.pos - at)).toBeGreaterThan(20);
    const rover = start('rover'), rpm = () => rover.c.parts.filter((p) => p.kind === 'motor').map((p) => Math.abs(rover.c.of(p.id).rpm));
    rover.set('sonar', { dist: 120 }); rover.go(1.5); expect(Math.min(...rpm())).toBeGreaterThan(40); rover.set('sonar', { dist: 8 }); rover.go(2.5); expect(Math.max(...rpm())).toBeLessThan(5);
  });
});
