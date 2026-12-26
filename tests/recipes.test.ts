import { describe, expect, it } from 'vitest';
import { isTerm, LIMIT, valid } from '@/lib/sandbox/board';
import { bodyOf, sane, terms } from '@/lib/sandbox/table';
import type { Circuit } from '@/lib/sandbox/circuit';
import { ACT, ACTS, assemble, COLORS, fits, pack, rule, say, SENSE, SENSES, TEMPLATES, unpack, write, type Rule } from '@/lib/sandbox/recipes';
import { cleanSandbox } from '@/lib/storage/workspace';
import { L } from '@/lib/i18n/types';
import { compile } from '@/lib/runtime/compile';
import { parity } from './parity';
import { play } from './play';

const start = (rules: readonly Rule[]) => {
  const b = assemble(rules)!;
  expect(b).not.toBeNull();
  const p = play(b.parts, write(rules, 'en', b));
  expect(p.diags, write(rules, 'en', b)).toEqual([]);
  return p;
};
const template = (id: string) => start(TEMPLATES.find((t) => t.id === id)!.rules);
const amps = (c: Circuit, kind: string, nth = 0) => c.sol.i[c.parts.filter((p) => p.kind === kind)[nth].id] ?? 0;
const pitch = (c: Circuit) => c.hw.pins[8]?.hz ?? 0;
const lit = (c: Circuit, nth = 0) => amps(c, 'led', nth) > 0.004;
const pixels = (c: Circuit) => c.pixels(c.parts.find((p) => p.kind === 'neo')!);
/** Values that make every sensor report something. */
const trigger = (p: ReturnType<typeof play>, on: boolean) => {
  p.set('sonar', { dist: on ? 8 : 300 }); p.set('ldr', { sky: on ? -1 : 5 }); p.set('dht', { temp: on ? 45 : 5, hum: on ? 95 : 20 });
  p.set('soil', { wet: on ? 5 : 95 }); p.set('gas', { ppm: on ? 90 : 0 }); p.set('pot', { pos: on ? 95 : 3 });
  p.set('vib', { shake: on ? 90 : 0 }); p.set('pir', { move: on }); p.set('mic', { loud: on ? 95 : 0 }); p.set('btn', { hold: on });
};

describe('templates', () => {
  it('sounds the alarm while the ground shakes, and stops after it', () => {
    const p = template('quake').go(1, (c) => { expect(pitch(c)).toBe(0); expect(lit(c)).toBe(false); });
    p.set('vib', { shake: 80 });
    const heard = new Set<number>(); let blinks = 0;
    p.go(1.5, (c) => { heard.add(pitch(c)); if (lit(c)) blinks++; });
    expect(heard).toContain(900); expect(heard).toContain(1500); expect(blinks).toBeGreaterThan(10);
    p.set('vib', { shake: 0 });
    p.go(1.8).go(0.5, (c) => { expect(pitch(c)).toBe(0); expect(lit(c)).toBe(false); });
  });
  it('beeps faster as something gets closer', () => {
    const p = template('park');
    const beeps = (cm: number) => { p.set('sonar', { dist: cm }); p.go(0.4); let n = 0, was = 0; p.go(3, (c) => { const now = pitch(c); if (now && !was) n++; was = now; }); return n; };
    expect(beeps(200)).toBe(0);
    const far = beeps(90), near = beeps(12);
    expect(far).toBeGreaterThan(2);
    expect(near).toBeGreaterThan(far * 2);
    expect(lit(p.c)).toBe(true);
  });
  it('lights up when it gets dark', () => {
    const p = template('night'); p.set('ldr', { sky: 4 }); p.go(0.5);
    expect(lit(p.c)).toBe(false);
    p.set('ldr', { sky: -0.5 }); p.go(0.5);
    expect(lit(p.c)).toBe(true);
  });
  it('writes the weather on the screen', () => {
    const p = template('weather'); p.set('dht', { temp: 31.5, hum: 64 }); p.go(3);
    const ink = p.c.hw.oled!.px.reduce((t, b) => t + b.toString(2).replaceAll('0', '').length, 0);
    expect(ink).toBeGreaterThan(300);
    expect(p.run.m.serial.out).toMatch(/temperature:31\.\d+,humidity:6\d/);
  });
  it('catches a burglar', () => {
    const p = template('guard').go(0.6); expect(pitch(p.c)).toBe(0);
    p.set('pir', { move: true }); p.go(0.6);
    expect(pitch(p.c)).toBeGreaterThan(500); expect(pixels(p.c)[0] >> 16).toBeGreaterThan(50); expect(pixels(p.c)[7] & 0xffff).toBe(0);
  });
  it.each([['plant', 'soil', { wet: 80 }, { wet: 10 }], ['gas', 'gas', { ppm: 3 }, { ppm: 80 }], ['fan', 'dht', { temp: 22 }, { temp: 38 }]] as const)('%s spins its motor only when it should', (id, kind, off, on) => {
    const p = template(id); p.set(kind, off); p.go(3);
    expect(Math.abs(amps(p.c, 'motor'))).toBeLessThan(1e-3);
    p.set(kind, on); p.go(3);
    const m = p.c.parts.find((q) => q.kind === 'motor')!;
    expect(Math.abs(p.c.of(m.id).rpm)).toBeGreaterThan(60);
    p.set(kind, off); p.go(3);
    expect(Math.abs(p.c.of(m.id).rpm)).toBeLessThan(20);
    expect(p.c.events).toEqual([]);
  });
  it('opens the gate and closes it again', () => {
    const p = template('gate'); const s = p.c.parts.find((q) => q.kind === 'servo')!;
    p.set('sonar', { dist: 120 }); p.go(1.5); expect(p.c.of(s.id).angle).toBeLessThan(3);
    p.set('sonar', { dist: 10 }); p.go(1.5); expect(p.c.of(s.id).angle).toBeCloseTo(90, -1); expect(lit(p.c)).toBe(true);
    p.set('sonar', { dist: 120 }); p.go(1.5); expect(p.c.of(s.id).angle).toBeLessThan(3);
  });
  it('shows exactly one traffic light at a time, all three in turn', () => {
    const seen = new Set<string>();
    template('traffic').go(0.2).go(9.5, (c) => { const on = [0, 1, 2].filter((i) => lit(c, i)).join(); expect(on.length).toBe(1); seen.add(on); });
    expect([...seen].sort()).toEqual(['0', '1', '2']);
  });
  it('plays the whole tune after one press', () => {
    const p = template('bell').go(0.5); expect(pitch(p.c)).toBe(0);
    p.set('btn', { hold: true }); p.go(0.1); p.set('btn', { hold: false });
    const notes: number[] = [];
    p.go(6.5, (c) => { const h = pitch(c); if (h && h !== notes.at(-1)) notes.push(h); });
    expect(notes).toEqual([262, 294, 262, 349, 330, 262, 294, 262, 392, 349]);
    expect(pitch(p.c)).toBe(0);
  });
  it('switches the lamp with each clap', () => {
    const p = template('clap').go(0.4);
    const clap = () => { p.set('mic', { loud: 90 }); p.go(0.15); p.set('mic', { loud: 5 }); p.go(0.5); return lit(p.c); };
    expect([lit(p.c), clap(), clap(), clap()]).toEqual([false, true, false, true]);
  });
  it('dims with the knob', () => {
    const p = template('dimmer');
    const at = (pos: number) => { p.set('pot', { pos }); p.go(0.4); return amps(p.c, 'led'); };
    const [lo, mid, hi] = [at(5), at(50), at(100)];
    expect(lo).toBeLessThan(mid); expect(mid).toBeLessThan(hi); expect(mid / hi).toBeCloseTo(0.5, 1);
  });
  it('follows the knob with the servo and moves the rainbow', () => {
    const p = template('aim'); const s = p.c.parts.find((q) => q.kind === 'servo')!;
    p.set('pot', { pos: 25 }); p.go(1.5); expect(p.c.of(s.id).angle).toBeCloseTo(45, -1);
    p.set('pot', { pos: 90 }); p.go(1.5); expect(p.c.of(s.id).angle).toBeCloseTo(162, -1);
    const r = template('rainbow').go(0.5); const a = pixels(r.c).join(); expect(new Set(pixels(r.c)).size).toBeGreaterThan(5);
    r.go(0.5); expect(pixels(r.c).join()).not.toBe(a);
  });
});

const pairs = TEMPLATES.flatMap((a, i) => TEMPLATES.slice(i + 1).map((b) => [a, b] as const));
describe('putting templates together', () => {
  it.each([0, 1, 2, 3, 4, 5, 6])('every pair builds, compiles and survives (part %i of 7)', (n) => {
    for (const [a, b] of pairs.filter((_, i) => i % 7 === n)) {
      const name = `${a.id} + ${b.id}`;
      const rules = [...a.rules, ...b.rules];
      const p = start(rules);
      expect(compile(write(rules, 'id'), 'uno').diags, name).toEqual([]);
      trigger(p, true); p.go(0.7); trigger(p, false); p.go(0.4);
      expect(p.c.events, name).toEqual([]);
      expect(p.c.tripped, name).toBe(false);
      expect(p.run.crash, name).toBeNull();
      expect(p.c.awake, name).toBe(true);
    }
  });
  it('never puts one module inside another', () => {
    const bad = new Set<string>();
    for (const a of TEMPLATES) for (const b of TEMPLATES) {
      const made = assemble([...a.rules, ...(a === b ? [] : b.rules)].slice(0, LIMIT.rules))!, r = made.parts.flatMap((p) => { const q = p.kind === 'wire' ? null : bodyOf(p, made.boards); return q ? [{ id: p.id, kind: p.kind, ...q }] : []; });
      r.forEach((p, i) => r.slice(i + 1).forEach((q) => { const w = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0), d = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0); if (w > 0.8 && d > 0.8) bad.add(`${p.kind} and ${q.kind} in ${a.id} with ${b.id}: ${w.toFixed(1)} x ${d.toFixed(1)}`); }));
    }
    expect([...bad].slice(0, 12)).toEqual([]);
  });
  it('builds and compiles every single sentence', () => {
    for (const when of SENSES) for (const act of ACTS) if (fits(when, act)) for (const how of SENSE[when].num ? ['under', 'over'] as const : ['yes', 'no', 'toggle'] as const) {
      const r = [rule(when, act, { how })];
      const b = assemble(r)!;
      expect(b, `${when} ${act}`).not.toBeNull();
      for (const l of ['id', 'en'] as const) expect(compile(write(r, l, b), 'uno').diags, write(r, l, b)).toEqual([]);
      expect(sane(cleanSandbox({ parts: b.parts, soldered: false, boards: b.boards })).parts, `${when} ${act}`).toEqual(b.parts);
      const pins = new Set(terms(b.parts));
      expect(b.parts.every((p) => p.at.every((h) => (isTerm(h) ? pins.has(h) : valid(h, b.boards))))).toBe(true);
    }
  });
  it('either builds a random list completely or says no', () => {
    let seed = 7; const pick = <T,>(a: readonly T[]) => a[(seed = (seed * 48271) % 2147483647) % a.length];
    let built = 0;
    for (let n = 0; n < 250; n++) {
      const rules = Array.from({ length: 2 + (n % (LIMIT.rules - 1)) }, () => { for (;;) { const [w, a] = [pick(SENSES), pick(ACTS)]; if (fits(w, a)) return rule(w, a, { hue: pick(COLORS), how: SENSE[w].num ? pick(['under', 'over'] as const) : pick(['yes', 'no', 'toggle'] as const) }); } });
      const b = assemble(rules);
      if (!b) continue;
      built++;
      expect(compile(write(rules, n % 2 ? 'id' : 'en', b), 'uno').diags, write(rules, 'en', b)).toEqual([]);
      expect(sane(cleanSandbox({ parts: b.parts, soldered: false, boards: b.boards })).parts).toHaveLength(b.parts.length);
      expect(new Set(Object.values(b.pins)).size).toBe(Object.values(b.pins).length);
    }
    expect(built).toBeGreaterThan(200);
  });
});
it('survives a trip through a share link, and shrugs off nonsense', () => {
  for (const t of TEMPLATES) expect(unpack(pack(t.rules))).toEqual(t.rules);
  expect(pack(Array.from({ length: LIMIT.rules }, () => rule('always', 'traffic'))).length).toBeLessThan(400);
  expect(unpack('')).toEqual([]); expect(unpack(undefined)).toEqual([]); expect(unpack(5)).toEqual([]);
  expect(unpack('nope,under,3,led,red;dist,sideways,NaN,led,pink;btn,yes,0,dim,red')).toEqual([rule('dist', 'led')]);
  expect(unpack('dist,over,99999,led,blue')[0].at).toBe(400);
});
it('says everything in two languages', () => {
  parity(TEMPLATES, 'TEMPLATES'); parity(SENSE, 'SENSE'); parity(ACT, 'ACT');
  expect(say(rule('dist', 'led'))).toEqual(L('Kalau jarak di bawah 30 cm, nyalakan LED merah', 'When distance is below 30 cm, light a red LED'));
  expect(say(rule('move', 'pixel', { hue: 'red' })).en).toBe('When someone moving is seen, light the NeoPixels red');
});
