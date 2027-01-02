import { beforeEach, describe, expect, it } from 'vitest';
import { chipOf } from '@/lib/chips';
import type { Lang } from '@/lib/i18n/types';
import { compile } from '@/lib/runtime/compile';
import { Machine } from '@/lib/runtime/machine';
import { Runner } from '@/lib/runtime/runner';
import { Circuit } from '@/lib/sandbox/circuit';
import { bodyOf, sane, type Bench } from '@/lib/sandbox/table';
import type { LabValue, SandboxPart } from '@/lib/storage/workspace';
import { bootLoops, BOOTLOG } from '../bootloop';
import { PUZZLES, puzzleOf, type Puzzle, type Seen } from '../puzzles';

/** A puzzle on the bench, judged the way the page judges it: a look every frame, and it has to hold for a while. */
function attempt(z: Puzzle, b: Bench, code: string | undefined, seconds: number, hand?: (c: Circuit, t: number) => void) {
  const c = new Circuit();
  c.parts = b.parts; c.usb = true;
  for (let i = 0; i < 6; i++) c.step(33);
  let run: Runner | null = null;
  // A chip that cannot boot never gets to the sketch.
  if (code !== undefined && !bootLoops(b.parts)) {
    const k = compile(code, c.chip), sig = c.signals();
    expect(k.diags.filter((d) => d.severity === 'error'), z.id).toEqual([]);
    run = new Runner(new Machine(c.chip, sig.wiring, sig.inputs), k.js);
  }
  const memo = {}, seen: Seen[] = [], burnt: string[] = [];
  let good = 0, solved = false, alive = true;
  for (let i = 0; i < seconds / 0.033; i++) {
    hand?.(c, i * 0.033);
    if (run && alive) { const s = c.signals(); run.m.inputs = s.inputs; Object.assign(run.m.wiring, s.wiring); run.run((i + 1) * 33000, 1e5); c.hw = run.m.snapshot(); }
    c.step(33);
    burnt.push(...c.events.splice(0).map((e) => e.part));
    if (!c.awake) alive = false;
    const s = z.look({ c, running: run !== null && alive, dt: 0.033, m: memo });
    seen.push(s);
    good = s.ok ? good + 0.033 : 0;
    if (good >= z.hold) solved = true;
  }
  return { solved, seen, burnt, alive, out: run?.m.serial.out ?? '', crash: run?.crash ?? null, last: seen.at(-1)!.now.en };
}
const press = (c: Circuit, t: number) => { if (t > 1) for (const p of c.parts) if (p.kind === 'btn') c.pressed.add(p.id); };
const code = (z: Puzzle, l: Lang = 'en') => z.code?.(l), cured = (z: Puzzle) => { const s = z.code?.('en'); return s && (z.cure ? z.cure(s) : s); };
const tweak = (b: Bench, kind: string, v: Record<string, LabValue>): Bench => ({ ...b, parts: b.parts.map((p) => (p.kind === kind ? { ...p, v: { ...p.v, ...v } } : p)) });
const without = (b: Bench, f: (p: SandboxPart) => boolean): Bench => ({ ...b, parts: b.parts.filter((p) => !f(p)) });
const wire = (b: Bench, a: string, z: string): Bench => ({ ...b, parts: [...b.parts, { id: 'extra', kind: 'wire', at: [a, z], v: { color: 'red' } }] });
const get = (id: string) => puzzleOf(id)!;

describe('the ten broken circuits', () => {
  it('are ten, each with its own name, badge and lesson', () => {
    expect(PUZZLES.length).toBe(10);
    for (const pick of [(p: Puzzle) => p.id, (p: Puzzle) => p.name.id, (p: Puzzle) => p.name.en, (p: Puzzle) => p.badge.id, (p: Puzzle) => p.why.en]) expect(new Set(PUZZLES.map(pick)).size).toBe(10);
    expect(PUZZLES.map((p) => p.level)).toEqual([...PUZZLES.map((p) => p.level)].sort());
    for (const p of PUZZLES) { expect(p.id).toMatch(/^[a-z0-9]{1,16}$/); expect(p.aids.length, p.id).toBeGreaterThan(0); expect(puzzleOf(p.id)).toBe(p); }
    expect(puzzleOf('__proto__')).toBeNull();
  });
  it('stand on the table whole, broken as well as repaired, and survive being saved', () => {
    for (const z of PUZZLES) for (const b of [z.bench(), z.mend(z.bench())]) {
      expect(sane(b).parts, z.id).toEqual(b.parts);
      expect(new Set(b.parts.map((p) => p.id)).size, z.id).toBe(b.parts.length);
      const bodies = b.parts.flatMap((p) => { const r = ['res', 'wire', 'led', 'ecap', 'supply'].includes(p.kind) ? null : bodyOf(p, b.boards); return r ? [[p.id, r] as const] : []; });
      for (const [i, [a, r]] of bodies.entries()) for (const [n, q] of bodies.slice(i + 1)) expect(r.x0 < q.x1 - 2 && r.x1 > q.x0 + 2 && r.y0 < q.y1 - 2 && r.y1 > q.y0 + 2, `${z.id}: ${a} lies on ${n}`).toBe(false);
    }
  });
  it('have a fault: left alone, not one of them solves itself', () => {
    for (const z of PUZZLES) expect(attempt(z, z.bench(), code(z), 5, press).solved, z.id).toBe(false);
  });
  it('are solved by the answer they give, without burning anything', () => {
    for (const z of PUZZLES) {
      const r = attempt(z, z.mend(z.bench()), cured(z), z.hold + 4, press);
      expect([z.id, r.solved, r.burnt, r.crash]).toEqual([z.id, true, [], null]);
    }
  });
  it('run the same sketch in both languages', () => {
    for (const z of PUZZLES) if (z.code) { const [id, en] = [z.code('id'), z.code('en')]; expect(compile(id, chipOf(z.bench().parts[0].kind)).diags.filter((d) => d.severity === 'error'), z.id).toEqual([]); expect(id.split('\n').length, z.id).toBe(en.split('\n').length); }
  });
});

describe('each fault shows the way it does on a real bench', () => {
  let z: Puzzle;
  beforeEach(() => { z = PUZZLES[0]; });
  it('burns the LED behind 2.2 Ω', () => { const r = attempt(z, z.bench(), undefined, 2); expect(r.burnt).toEqual(['led6']); expect(r.last).toBe('the LED is burnt'); });
  it('leaves the wheels still without a shared GND, and a jumper does not hide that', () => {
    z = get('ground');
    expect(attempt(z, z.bench(), code(z), 2).last).toBe('0 / 0 rpm');
    expect(attempt(z, tweak(z.bench(), 'l298', { jump: true }), code(z), 3).solved).toBe(false);
  });
  it('keeps a TB6612 asleep, and a pin that goes HIGH wakes it as well as 5V does', () => {
    z = get('sleep');
    expect(attempt(z, z.bench(), code(z), 2).last).toBe('0 rpm');
    const own = code(z)!.replace('void setup() {', 'void setup() {\n  pinMode(8, OUTPUT);\n  digitalWrite(8, HIGH);');
    expect(attempt(z, wire(z.bench(), 'a4', 'uno1.D8'), own, 3).solved).toBe(true);
  });
  it('tells about the wrong address, and a screen moved to 0x3D works too', () => {
    z = get('address');
    expect(attempt(z, z.bench(), code(z), 1.5).out).toContain('The screen does not answer');
    expect(attempt(z, tweak(z.bench(), 'oled', { addr: 0x3d }), code(z), 3).solved).toBe(true);
  });
  it('bursts the capacitor, and taking it away is no answer', () => {
    z = get('vent');
    expect(attempt(z, z.bench(), undefined, 2).burnt).toEqual(['ecap5']);
    expect(attempt(z, without(z.bench(), (p) => p.id === 'ecap5'), undefined, 4).solved).toBe(false);
  });
  it('holds the light sensor above 900, and a resistor that is far too small does not help', () => {
    z = get('light');
    const r = attempt(z, z.bench(), code(z), 2), all = [...r.out.matchAll(/light:(\d+)/g)].map((m) => Number(m[1]));
    expect(all.length).toBeGreaterThan(5); expect(Math.min(...all)).toBeGreaterThan(900);
    const dark = attempt(z, tweak(z.bench(), 'ldr', { sky: 0 }), code(z), 2); expect(Math.min(...[...dark.out.matchAll(/light:(\d+)/g)].map((m) => Number(m[1])))).toBeGreaterThan(900);
    const other = (ohms: number) => ({ ...z.bench(), parts: z.bench().parts.map((p) => (p.kind === 'res' && Number(p.v.ohms) > 1000 ? { ...p, v: { ...p.v, ohms } } : p)) });
    expect(attempt(z, other(100), code(z), 3).solved).toBe(false); expect(attempt(z, other(4700), code(z), 3).solved).toBe(true);
  });
  it('starves the motor behind an L298N, a lighter load is no answer, and 9 V is one', () => {
    z = get('weak');
    const r = attempt(z, z.bench(), code(z), 3); expect(Number(r.last.split(' ')[0])).toBeLessThan(4);
    expect(attempt(z, tweak(z.bench(), 'motor', { load: 0 }), code(z), 3).solved).toBe(false);
    expect(attempt(z, tweak(z.bench(), 'batt', { type: '9v' }), code(z), 4).solved).toBe(true);
  });
  it('gets no answer from a bare DHT22 without a pull-up, and the library sketch says so', () => {
    z = get('pullup');
    const r = attempt(z, z.bench(), code(z), 3); expect(r.out).toContain('Could not read the sensor');
    expect(attempt(z, z.mend(z.bench()), code(z), 5).out).toMatch(/temperature:29/);
  });
  it('sends an ESP32 with IO12 high round and round, and both ways out work', () => {
    z = get('strap');
    expect(bootLoops(z.bench().parts)).toBe(true); expect(BOOTLOG).toContain('boot:0x33');
    expect(bootLoops(z.mend(z.bench()).parts)).toBe(false);
    // Without the resistor on the breadboard the pin is low while the chip wakes up, and the pull-up inside does the rest.
    const inside = without(z.bench(), (p) => p.kind === 'res' && Number(p.v.ohms) === 10000);
    expect(bootLoops(inside.parts)).toBe(false);
    expect(attempt(z, inside, code(z)!.replace('pinMode(BUTTON, INPUT);', 'pinMode(BUTTON, INPUT_PULLUP);'), 4, press).solved).toBe(true);
    // Nobody pressed the button, so nothing is proven yet.
    expect(attempt(z, z.mend(z.bench()), cured(z), 3).solved).toBe(false);
  });
  it('trips the USB fuse once eight servos move, and never with a supply of their own', () => {
    z = get('brownout');
    const r = attempt(z, z.bench(), code(z), 3); expect(r.alive).toBe(false); expect(r.seen.some((s) => s.now.en === 'the Uno is dead')).toBe(true);
    expect(attempt(z, z.mend(z.bench()), code(z), 4).alive).toBe(true);
  });
  it('leaves boards without that trap alone', () => { for (const id of ['band', 'address']) expect(bootLoops(get(id).bench().parts)).toBe(false); });
});
