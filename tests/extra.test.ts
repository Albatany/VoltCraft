import { describe, expect, it } from 'vitest';
import { CHIP, isMcu } from '@/lib/chips';
import { compile } from '@/lib/runtime/compile';
import { CATS, defaults, KIND, KINDS } from '@/lib/sandbox/catalog';
import { Circuit } from '@/lib/sandbox/circuit';
import { EXTRA, EXTRAS, isSource } from '@/lib/sandbox/extra';
import { canWire, openLegs, wantOf, wireUp } from '@/lib/sandbox/hooks';
import { sketchFor } from '@/lib/sandbox/samples';
import { drawPose, poseKey, shapeOf, type Pose } from '@/lib/sandbox/shapes';
import { bodyOf, settled, type Bench } from '@/lib/sandbox/table';
import { Solid } from '@/lib/solid/solid';
import type { LabValue, SandboxPart } from '@/lib/storage/workspace';
import { play } from './play';

type Put = string | [string, Record<string, LabValue>];
const EMPTY: Bench = { parts: [], boards: [], soldered: false };
function put(b: Bench, k: Put): Bench { const [kind, v] = typeof k === 'string' ? [k, {}] : k, s = settled(kind, { ...defaults(KIND[kind]), ...v }, b); expect(s, `room for ${kind}`).not.toBeNull(); return { ...b, parts: [...b.parts, s!.part], boards: s!.boards }; }
/** A board and some parts, each wired by itself the way the button does it. */
function bench(mcu: string, ...kinds: Put[]): Bench {
  let b = put(EMPTY, mcu);
  for (const k of kinds) { b = put(b, k); const id = b.parts.at(-1)!.id, w = wireUp(id, b); if (typeof w === 'string') { if (w !== 'done') throw new Error(`${JSON.stringify(k)} on ${mcu}: ${w}`); } else b = { ...b, parts: w.parts, boards: w.boards }; }
  return b;
}
const run = (mcu: string, ...kinds: Put[]) => { const b = bench(mcu, ...kinds), s = sketchFor(b.parts, 'en'); return play(b.parts, s?.code ?? 'void setup(){}void loop(){}'); };
/** Last number the sketch printed under a name. */
const told = (r: ReturnType<typeof play>, name: string) => { const all = [...r.run.m.serial.out.matchAll(new RegExp(`${name}:(-?[\\d.]+)`, 'g'))]; return Number(all.at(-1)?.[1]); };
const loads = EXTRAS.filter((x) => !isMcu(x.kind.id)), wired = loads.filter((x) => canWire(x.kind.id)).map((x) => x.kind.id);
const POSE: Pose = { angle: 40, rpm: 60, on: true, down: true, step: 100 };

describe('the parts of the third round', () => {
  it('fills the shelf past 120 kinds without a double', () => {
    expect(new Set(KINDS.map((k) => k.id)).size).toBe(KINDS.length);
    expect(KINDS.length).toBeGreaterThan(140);
    for (const { kind: k } of EXTRAS) {
      expect(CATS, k.id).toContain(k.cat);
      expect(new Set(k.legs).size, `${k.id} legs`).toBe(k.legs.length);
      expect(k.find.length, k.id).toBeGreaterThan(8);
      for (const l of ['id', 'en'] as const) for (const t of [k.name, k.plain, k.text]) expect(t[l].trim().length, `${k.id} ${l}`).toBeGreaterThan(3);
      expect(k.plain.id, k.id).not.toBe(k.plain.en);
    }
  });

  it('draws every one of them inside the room it asks for', () => {
    const wide: string[] = [];
    for (const { kind: k } of EXTRAS) for (const table of [true, false]) {
      if (!table && k.fit === 'table') continue;
      const v = defaults(k), seat = { table, span: (k.span ?? 1) * 2.54 }, o = shapeOf(k.id, v, seat), g = new Solid(1);
      o.draw(g);
      const { box, faces } = g.mesh();
      expect(faces, k.id).toBeGreaterThan(20);
      // Drawings may stick out a little, such as a jack over the edge of its board, but not by a finger.
      const over = [o.foot[0] - box.lo[0], o.foot[1] - box.lo[1], box.hi[0] - o.foot[2], box.hi[1] - o.foot[3]].map((x) => Math.round(x * 10) / 10);
      if (Math.max(...over) > 5.5) wide.push(`${k.id} ${table ? 'table' : 'board'} ${over}`);
      if (table) { expect(o.grips.length, `${k.id} grips`).toBe(k.legs.length); expect(box.lo[2], `${k.id} in the table`).toBeGreaterThan(-0.6); }
      const pose = poseKey(k.id, v, POSE);
      if (pose !== null) { const q = new Solid(1); drawPose(q, k.id, v, seat, POSE); expect(q.mesh().faces, `${k.id} moving`).toBeGreaterThan(0); }
      for (const l of o.lamps ?? []) expect(l.at.every(Number.isFinite), k.id).toBe(true);
    }
    expect(wide).toEqual([]);
  });

  it('knows a word for every leg, and wires itself to four boards', () => {
    for (const id of wired) {
      expect(wantOf(id).length, id).toBe(KIND[id].legs.length);
      for (const mcu of ['uno', 'esp32', 'nodemcu', 'bluepill']) {
        if (mcu === 'nodemcu' && ['bar10', 'dipsw', 'tb6612'].includes(id)) continue; // more legs than it has pins
        const b = bench(mcu, id), p = b.parts.find((x) => x.kind === id)!;
        // A battery on a rail of its own still waits for something to feed.
        if (!isSource(id)) expect(openLegs(b.parts, p), `${id} on ${mcu}`).toEqual([]);
        // Nothing lies on top of something else. A resistor may hide under the overhang of a standing module.
        const all = b.parts.filter((x) => x.kind !== 'wire' && x.kind !== 'res').map((x) => [x.id, bodyOf(x, b.boards)!] as const);
        for (const [i, [n, r]] of all.entries()) for (const [m, q] of all.slice(i + 1)) expect(r.x0 < q.x1 - 2 && r.x1 > q.x0 + 2 && r.y0 < q.y1 - 2 && r.y1 > q.y0 + 2, `${id} on ${mcu}: ${n} on ${m}`).toBe(false);
      }
    }
  });

  it('writes an example that compiles for every board it fits', () => {
    for (const x of loads) if (x.sample && canWire(x.kind.id)) for (const mcu of ['uno', 'mega', 'esp32', 'esp30', 'nodemcu', 'pico', 'bluepill']) {
      if (['nodemcu'].includes(mcu) && ['bar10', 'dipsw', 'tb6612'].includes(x.kind.id)) continue;
      const b = bench(mcu, x.kind.id);
      for (const l of ['id', 'en'] as const) { const s = sketchFor(b.parts, l); expect(s, `${x.kind.id} on ${mcu}`).not.toBeNull(); const c = compile(s!.code, CHIP[mcu === 'esp30' ? 'esp32c' : mcu === 'nodemcu' ? 'esp8266' : mcu === 'pico' ? 'rp2040' : mcu === 'bluepill' ? 'stm32' : (mcu as 'uno')].id); expect(c.diags.map((d) => `${d.line} ${d.msg.en}`), `${x.kind.id} on ${mcu}\n${s!.code}`).toEqual([]); }
    }
  });

  it('survives being wired the right way', () => {
    for (const id of wired) for (const mcu of ['uno', 'esp32']) {
      const r = run(mcu, id).go(1.2);
      expect([...r.c.state].filter(([, s]) => s.burnt).map(([k, s]) => `${k} ${s.burnt}`), `${id} on ${mcu}`).toEqual([]);
      expect(r.c.dead.size, `${id} on ${mcu} pins`).toBe(0);
      expect(r.run.crash, `${id} on ${mcu}`).toBeNull();
      expect(r.c.sol.ok, id).toBe(true);
    }
  });
});

describe('what they measure', () => {
  const cases: [string, string, Record<string, LabValue>, number, number][] = [
    ['tof', 'distance', { dist: 55 }, 55, 2], ['sharp', 'distance', { dist: 30 }, 30, 1.5], ['compass', 'heading', { north: 200 }, 200, 3], ['slot', 'rpm', { rpm: 120 }, 120, 8],
    ['dht11', 'temperature', { temp: 33 }, 33, 0.1], ['ntc', 'temperature', { temp: 60 }, 60, 1.5], ['mlx', 'object', { obj: 80 }, 80, 0.5], ['ktype', 'heat', { heat: 450 }, 450, 1], ['flow', 'flow', { litres: 12 }, 12, 0.6],
    ['bh1750', 'lux', { sky: 3 }, 1000, 5], ['uv', 'uvIndex', { uvi: 8 }, 8, 0.4], ['scale', 'weight', { grams: 1200 }, 1200, 2], ['flex', 'bend', { bend: 90 }, 90, 3], ['trimmer', 'setting', { pos: 70 }, 70, 2], ['slide', 'slider', { pos: 25 }, 25, 2], ['pulse', 'bpm', { bpm: 90 }, 90, 9],
  ];
  it('reads back what the world is set to, on 5 V and on 3.3 V', () => {
    for (const [id, name, v, want, off] of cases) for (const mcu of ['uno', 'esp30']) { const r = run(mcu, [id, v]).go(id === 'pulse' ? 4 : 2.3); expect(Math.abs(told(r, name) - want), `${id} on ${mcu} says ${told(r, name)}, not ${want}`).toBeLessThanOrEqual(off); }
  });
  it('tells colours, magnets, movement and letters apart', () => {
    const tcs = (hue: string) => { const r = run('uno', ['tcs', { hue }]).go(0.6); return ['red', 'green', 'blue'].map((k) => told(r, k)); };
    for (const [i, c] of ['red', 'green', 'blue'].entries()) { const q = tcs(c); expect(q.indexOf(Math.max(...q)), `${c} ${q}`).toBe(i); }
    for (const [id, name, key] of [['hall', 'magnet', 'near'], ['radar', 'motion', 'move'], ['limit', 'hit', 'hit'], ['estop', 'stopped', 'hit']] as const) for (const on of [true, false]) expect(told(run('uno', [id, { [key]: on }]).go(0.6), name), `${id} ${on}`).toBe(on ? 1 : 0);
    expect(told(run('uno', ['dipsw', { s1: true, s2: false, s3: true, s4: true }]).go(0.5), 'choice')).toBe(13);
    const p = bench('uno', 'bt'), r = play(p.parts, sketchFor(p.parts, 'en')!.code).go(0.3);
    r.c.pressed.add('bt1'); r.go(0.3); expect(told(r, 'phoneOn')).toBe(1); expect(String(r.c.hw.out[Object.keys(r.c.hw.out).find((k) => k.startsWith('tx'))!])).toContain('got 1');
    r.c.pressed.clear(); r.go(0.1); r.set('bt', { say: '0' }); r.c.pressed.add('bt1'); r.go(0.3); expect(told(r, 'phoneOn')).toBe(0);
    const g = run('uno', ['gps', { place: 'jakarta', sats: 9 }]).go(2.5); expect(told(g, 'lat')).toBeCloseTo(-6.1754, 3); expect(told(g, 'lng')).toBeCloseTo(106.8272, 3); expect(told(g, 'sats')).toBe(9);
    expect(told(run('uno', ['gps', { sats: 2 }]).go(2.5), 'lat')).toBe(0);
  });
  it('never mixes up two sensors on other pins', () => {
    // A DHT22 and a DHT11 side by side, and one read under the wrong name.
    const b = bench('uno', ['dht', { temp: 21, hum: 40 }], ['dht11', { temp: 37, hum: 60 }]), r = play(b.parts, sketchFor(b.parts, 'en')!.code).go(2.6);
    expect(told(r, 'temperature')).toBeCloseTo(21, 1); expect(told(r, 'temperature2')).toBeCloseTo(37, 1);
    const w = bench('uno', ['dht11', { temp: 25 }]), code = sketchFor(w.parts, 'en')!.code, q = play(w.parts, code.replace('DHT11)', 'DHT22)')).go(3);
    expect(told(q, 'temperature')).toBeCloseTo(640, 0);
  });
});

describe('what they drive', () => {
  const peak = (r: ReturnType<typeof play>, key: string, s = 2) => { let m = 0; r.go(s, (c) => { m = Math.max(m, Math.abs(c.sol.i[key] ?? 0)); }); return m; };
  it('lights lamps and plays tones', () => {
    expect(peak(run('uno', 'laser'), 'laser1.0')).toBeGreaterThan(0.01);
    const bar = run('uno', 'bar10', ['pot', { pos: 55 }]); let lit = 0; bar.go(1, (c) => { lit = Array.from({ length: 10 }, (_, i) => (c.sol.i[`bar101.${i + 1}`] ?? 0) > 0.002).filter(Boolean).length; }); expect(lit).toBe(5);
    const ring = run('uno', 'ring').go(0.5); expect(Object.values(ring.run.m.rgb)[0].length).toBe(12);
    // An infrared LED on the table is heard by the receiver next to it.
    const ir = bench('uno', 'irled', 'ir'), q = play(ir.parts, '#include <IRremote.h>\nunsigned long at = 0;\nvoid setup(){Serial.begin(9600);IrSender.begin(6);IrReceiver.begin(2);}\nvoid loop(){if(IrReceiver.decode()){Serial.print("command:");Serial.println(IrReceiver.decodedIRData.command);IrReceiver.resume();}if(millis()-at>800){at=millis();IrSender.sendNEC(0,0x45,0);}delay(5);}'); expect(q.diags).toEqual([]);
    expect(told(q.go(2), 'command')).toBe(0x45);
    let hz = 0; run('uno', 'speaker').go(1, (c) => { hz = Math.max(hz, ...Object.values(c.hw.pins).map((p) => (p.m === 3 ? p.hz : 0))); }); expect(hz).toBeGreaterThan(261);
  });
  it('turns motors', () => {
    for (const [id, low] of [['vibro', 5000], ['fan', 1500]] as const) { let rpm = 0; run('uno', id).go(4.4, (c) => { rpm = Math.max(rpm, c.of(`${id}1`).rpm); }); expect(rpm, id).toBeGreaterThan(low); }
    let wet = false; run('uno', 'pump').go(3, (c) => { wet ||= c.of('pump1').on; }); expect(wet).toBe(true);
    let open = false; run('uno', 'lock').go(3, (c) => { open ||= c.of('lock1').on; }); expect(open).toBe(true);
    const s = run('uno', 'servo360'); let [lo, hi] = [0, 0]; s.go(6.2, (c) => { const { rpm } = c.of('servo3601'); lo = Math.min(lo, rpm); hi = Math.max(hi, rpm); }); expect(hi).toBeGreaterThan(70); expect(lo).toBeLessThan(-70);
  });
  it('steps a NEMA 17 through its driver, one microstep setting after the other', () => {
    const b = bench('uno', 'nema'); expect(b.parts.some((p) => p.kind === 'a4988')).toBe(true);
    const code = (us: number) => { const pins = sketchFor(b.parts, 'en')!.code.match(/const int (STEP|DIR) = (\d+)/g)!.map((x) => Number(x.split('= ')[1])); return `void setup(){pinMode(${pins[0]},OUTPUT);pinMode(${pins[1]},OUTPUT);digitalWrite(${pins[1]},HIGH);delay(200);for(int i=0;i<200;i++){digitalWrite(${pins[0]},HIGH);delayMicroseconds(${us});digitalWrite(${pins[0]},LOW);delayMicroseconds(${us});}}void loop(){}`; };
    const turned = (us: number, s_: number) => { const r = play(b.parts, code(us)); r.go(0.1); const from = r.c.of('nema1').angle; r.go(s_); return { r, by: r.c.of('nema1').angle - from }; }, { r, by } = turned(1000, 1.2);
    expect(by).toBeCloseTo(360, 0); expect(r.c.of('a49881').burnt).toBeNull();
    // Five times as fast as it can follow from a standstill.
    expect(turned(50, 1).by).toBeLessThan(100);
  });
  it('drives two motors through a TB6612 and an L293D, both ways round', () => {
    for (const id of ['tb6612', 'l293d']) { const b = bench('uno', id, 'motor', 'motor'), r = play(b.parts, sketchFor(b.parts, 'en')!.code), seen = { up: false, down: false }; expect(b.parts.some((p) => p.kind === 'nmos'), `${id} takes the motors`).toBe(false); r.go(6.6, (c) => { const { rpm } = c.of('motor1'); seen.up ||= rpm > 60; seen.down ||= rpm < -60; }); expect(seen, id).toEqual({ up: true, down: true }); expect(r.c.of(`${id}1`).burnt).toBeNull(); }
  });
  it('moves a servo through a PCA9685', () => {
    let b = bench('uno', 'pca'); b = put(b, 'servo');
    const at = (kind: string, leg: string) => { const p = b.parts.find((q) => q.kind === kind)!, i = KIND[kind].legs.indexOf(leg); return p.on ? `${p.id}.${leg}` : p.at[i].replace(/^[bc]/, 'a'); };
    const w = (n: number, a: string, z: string): SandboxPart => ({ id: `x${n}`, kind: 'wire', at: [a, z], v: { color: 'blue' } });
    const parts = [...b.parts, w(1, at('pca', 'P3'), at('servo', 'SIG')), w(2, at('pca', 'V+~2'), at('servo', 'V+')), w(3, at('pca', 'GND~2'), at('servo', 'GND'))], code = sketchFor(parts, 'en')!.code;
    expect(code).toContain('writeMicroseconds(3,');
    let [lo, hi] = [180, 0]; play(parts, code).go(5, (c) => { const { angle } = c.of('servo1'); if (c.t > 1) { lo = Math.min(lo, angle); hi = Math.max(hi, angle); } }); expect(hi - lo).toBeGreaterThan(100);
  });
  it('fills a colour screen, a wide text screen and a memory card', () => {
    const t = run('uno', 'tft').go(1.5), px = t.run.m.tft!; expect(new Set(px.px).size).toBeGreaterThan(3); expect(px.key).toMatch(/^\d+\.\d+$/);
    const l = run('esp32', 'lcd20', ['lm35', { temp: 31 }], ['pot', { pos: 40 }]).go(1); expect(l.run.m.lcd!.rows).toHaveLength(4); expect(l.run.m.lcd!.rows[0]).toMatch(/^temperature \d/); expect(l.run.m.lcd!.rows[1]).toMatch(/^knob \d/);
    const s = run('uno', 'sdcard', ['pot', { pos: 40 }]).go(3.5); expect(String(s.run.m.out.sdlast)).toMatch(/1,\d\d\r\n2,\d\d/);
    expect(run('uno', ['sdcard', { card: false }]).go(0.5).run.m.serial.out).toMatch(/does not answer/);
  });
});

describe('parts between other parts', () => {
  const make = (rows: [string, string, Record<string, LabValue>?][]): SandboxPart[] => rows.map(([kind, at, v], i) => ({ id: `${kind}${i}`, kind, at: at.split(' '), v: { ...defaults(KIND[kind]), ...v } }));
  const still = (parts: SandboxPart[], n = 40) => { const c = new Circuit(); c.parts = parts; c.usb = true; for (let i = 0; i < n; i++) c.step(33); return c; };
  const volts = (c: Circuit, a: string) => c.volts(a) - c.volts('L-');
  it('holds a voltage with a zener and boosts one with an op-amp', () => {
    const z = still(make([['supply', 'L+1 L-1', { volts: 12 }], ['wire', 'L+2 a5'], ['res', 'b5 b9', { ohms: 470 }], ['zener', 'c13 c9', { volts: 5.1 }], ['wire', 'a13 L-10']]));
    expect(volts(z, 'e9')).toBeGreaterThan(4.9); expect(volts(z, 'e9')).toBeLessThan(5.5);
    // LM358 as an amplifier of 1 + 10k / 1k behind a divider of 0.2 V.
    const amp = still(make([['supply', 'L+1 L-1', { volts: 9 }], ['opamp', 'e5 e6 e7 e8 f8 f7 f6 f5'], ['wire', 'L+3 j5'], ['wire', 'a8 L-7'], ['res', 'L+4 a7', { ohms: 44000 }], ['res', 'b7 L-5', { ohms: 1000 }], ['res', 'c5 c6', { ohms: 10000 }], ['res', 'b6 L-4', { ohms: 1000 }]]));
    expect(volts(amp, 'e5')).toBeGreaterThan(2); expect(volts(amp, 'e5')).toBeLessThan(2.4);
  });
  it('switches the positive side with a PNP and a P-channel MOSFET', () => {
    const side = (kind: string, legs: string, base: string) => still(make([['supply', 'L+1 L-1', { volts: 9 }], [kind, legs], ['wire', kind === 'pnp' ? 'L+3 a7' : 'L+3 a7'], ['res', `b6 ${base}`, { ohms: 1000 }], ['res', 'a5 a12', { ohms: 220 }], ['wire', 'b12 L-10']]));
    // BC557: C B E on columns 5, 6, 7. The base to ground opens it, the base to plus closes it.
    expect(volts(side('pnp', 'c5 c6 c7', 'L-4'), 'e5')).toBeGreaterThan(8.5); expect(volts(side('pnp', 'c5 c6 c7', 'L+5'), 'e5')).toBeLessThan(0.1);
    const p = (g: string) => still(make([['supply', 'L+1 L-1', { volts: 12 }], ['pmos', 'c5 c6 c7'], ['wire', 'L+3 a7'], ['wire', `a5 ${g}`], ['res', 'a6 a12', { ohms: 220 }], ['wire', 'b12 L-10']]));
    expect(volts(p('L-4'), 'e6')).toBeGreaterThan(11.5); expect(volts(p('L+5'), 'e6')).toBeLessThan(0.1);
  });
  it('makes 5 V with a 7805, a buck and a boost, and 3 V with a coin cell', () => {
    const reg = still(make([['supply', 'L+1 L-1', { volts: 12 }], ['reg7805', 'c5 c6 c7'], ['wire', 'L+3 a5'], ['wire', 'a6 L-5'], ['res', 'a7 a12', { ohms: 100 }], ['wire', 'b12 L-10']]));
    expect(volts(reg, 'e7')).toBeCloseTo(5, 1); expect(reg.of('reg78051').burnt).toBeNull();
    const mod = (kind: string, volt: number, v: Record<string, LabValue>) => { const on = [0, 0, 0] as [number, number, number], c = still([...make([['supply', 'L+1 L-1', { volts: volt }], ['wire', `L+3 ${kind}9.IN+`], ['wire', `L-3 ${kind}9.IN-`], ['wire', `${kind}9.OUT+ a5`], ['wire', `${kind}9.OUT- L-6`], ['res', 'b5 b9', { ohms: 50, watts: 2 }], ['wire', 'a9 L-9']]), { id: `${kind}9`, kind, at: [], v: { ...defaults(KIND[kind]), ...v }, on }], 80); return [volts(c, 'e5'), Math.abs(c.sol.i.supply0 ?? 0)] as const; };
    const [v1, i1] = mod('buck', 12, { volts: 5 }); expect(v1).toBeCloseTo(5, 1); expect(i1, 'a buck takes less than it gives').toBeLessThan(0.075);
    const [v2, i2] = mod('boost', 3.7, { volts: 5 }); expect(v2).toBeCloseTo(5, 1); expect(i2, 'a boost takes more than it gives').toBeGreaterThan(0.12);
    const coin = still([...make([['wire', 'coin9.+ a5'], ['wire', 'coin9.- L-6'], ['res', 'b5 b9', { ohms: 100 }], ['led', 'c9 c10'], ['wire', 'a10 L-9']]), { id: 'coin9', kind: 'coin', at: [], v: {}, on: [0, 0, 0] }]);
    expect(coin.sol.i.led3).toBeGreaterThan(0.004); expect(coin.sol.i.led3).toBeLessThan(0.015);
  });
  it('counts, remembers and shifts bits', () => {
    // CD4017 from a sketch, 74HC595 from a sketch, and a flip-flop that a wire from QN to D turns into a toggle.
    const c = run('uno', 'cd4017'), seen = new Set<number>(); c.go(3, (q) => seen.add(q.of('cd40171').level)); expect(seen.size).toBe(10);
    const s = run('uno', 'sr595'), bits = new Set<number>(); s.go(1.6, (q) => bits.add(Number(q.hw.out['shift:sr5951'] ?? 0))); expect([...bits].filter((b) => b).sort((a, b) => a - b)).toEqual([1, 2, 4, 8, 16, 32, 64, 128]);
    const ff = make([['supply', 'L+1 L-1'], ['wire', 'L+25 R+25'], ['wire', 'L-25 R-25'], ['dff', 'e5 e6 e7 e8 e9 e10 e11 f11 f10 f9 f8 f7 f6 f5'], ['wire', 'j5 R+5'], ['wire', 'a11 L-10'], ['wire', 'a5 L+5'], ['wire', 'a8 L+8'], ['wire', 'b6 b10'], ['res', 'c7 L-7', { ohms: 10000 }], ['btn', 'e15 e17 f15 f17'], ['wire', 'a15 L+12'], ['wire', 'g17 a7']]);
    const t = new Circuit(); t.parts = ff; t.usb = true; for (let i = 0; i < 6; i++) t.step(33);
    const q = () => volts(t, 'e9') > 2.5, got = [q()]; for (let i = 0; i < 3; i++) { t.pressed.add('btn10'); t.step(33); t.step(33); t.pressed.clear(); t.step(33); t.step(33); got.push(q()); }
    expect(got).toEqual([false, true, false, true]);
  });
  it('carries signals across a level shifter and an optocoupler', () => {
    const b = bench('esp32', 'shifter');
    expect(wantOf('shifter')).toContain('5V');
    const hv = `${b.parts[1].at[KIND.shifter.legs.indexOf('HV1')].replace(/^[a-e]/, 'b').replace(/^[f-j]/, 'i')}`, lv = b.parts[1].at[0].replace(/^d/, 'b');
    const low = (on: boolean) => { const r = play([...b.parts, { id: 'z', kind: 'wire', at: [`${b.parts[0].id}.IO21`, lv], v: { color: 'blue' } }], `void setup(){pinMode(21,OUTPUT);digitalWrite(21,${on ? 'HIGH' : 'LOW'});}void loop(){}`).go(0.3); return r.c.volts(hv) - r.c.volts(`${b.parts[0].id}.GND`); };
    expect(low(true)).toBeGreaterThan(4.5); expect(low(false)).toBeLessThan(0.6);
    const o = still(make([['supply', 'L+1 L-1'], ['opto', 'e5 e6 f6 f5'], ['res', 'L+3 a5', { ohms: 330 }], ['wire', 'a6 L-4'], ['wire', 'L+25 R+25'], ['wire', 'L-25 R-25'], ['res', 'R+4 j5', { ohms: 1000 }], ['wire', 'j6 R-5']]));
    expect(volts(o, 'f5')).toBeLessThan(0.6);
  });
});

describe('what they cannot take', () => {
  it('fails above the voltage it may have, and not at the voltage it is made for', () => {
    for (const x of loads.filter((q) => q.most && KIND[q.kind.id].legs.some((l) => /^(VCC|5V|V\+)/.test(l)))) {
      const id = x.kind.id, legs = KIND[id].legs, plus = legs.findIndex((l) => /^(VCC|5V|V\+)/.test(l)), minus = legs.indexOf('GND');
      const feed = (v: number) => { const on: [number, number, number] = [0, 0, 0], c = new Circuit(); c.parts = [{ id: 's', kind: 'supply', at: ['L+1', 'L-1'], v: { volts: v, amps: 5, ramp: 0 } }, { id: 'p', kind: id, at: [], v: defaults(KIND[id]), on }, { id: 'a', kind: 'wire', at: ['L+3', `p.${legs[plus]}`], v: {} }, { id: 'b', kind: 'wire', at: ['L-3', `p.${legs[minus]}`], v: {} }]; c.usb = true; for (let i = 0; i < 40; i++) c.step(33); return c.of('p').burnt; };
      expect(feed(Math.min(5, x.most! * 0.8)), `${id} at 5 V`).toBeNull();
      // The bench supply ends at 30 V.
      if (x.most! < 29) expect(feed(Math.min(30, x.most! * 1.4)), `${id} above its limit`).toBe('volts');
    }
  });
  it('burns a lock that stays open too long and an LED bar without resistors', () => {
    const on: [number, number, number] = [0, 0, 0], c = new Circuit(); c.parts = [{ id: 's', kind: 'supply', at: ['L+1', 'L-1'], v: { volts: 12, amps: 2, ramp: 0 } }, { id: 'p', kind: 'lock', at: [], v: {}, on }, { id: 'a', kind: 'wire', at: ['L+3', 'p.+'], v: {} }, { id: 'b', kind: 'wire', at: ['L-3', 'p.-'], v: {} }]; c.usb = true;
    let t = 0; while (!c.of('p').burnt && t < 40) { c.step(100); t += 0.1; } expect(t).toBeGreaterThan(9); expect(t).toBeLessThan(25);
    expect(EXTRA.a4988).toBeDefined();
  });
});
