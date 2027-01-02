import { describe, expect, it } from 'vitest';
import { play } from '../../../../tests/play';
import { CHIP, chipOf } from '@/lib/chips';
import { loadFigure } from '@/lib/curriculum/figures';
import { FIGURE_IDS } from '@/lib/curriculum/ids';
import { compile } from '@/lib/runtime/compile';
import { Machine } from '@/lib/runtime/machine';
import { Runner } from '@/lib/runtime/runner';
import { defaults, KIND } from '@/lib/sandbox/catalog';
import { openLegs, wireUp } from '@/lib/sandbox/hooks';
import { sane, settled, type Bench } from '@/lib/sandbox/table';
import { add, block, copy, drop, find, firstPin, KINDS, MOST, move, pack, patch, plain, SENSES, settle, size, spotOf, startOf, step, taken, unpack, useful, walk, write, type Block, type Job, type Kind } from '../blocks';
import { figurePlace, gather, missing, tablePlace } from '../places';

const EMPTY: Bench = { parts: [], boards: [], soldered: false };
const on = (mcu: string, ...kinds: string[]): Bench => {
  let b = EMPTY;
  for (const kind of [mcu, ...kinds]) { const to = settled(kind, defaults(KIND[kind]), b)!; b = { ...b, boards: to.boards, parts: [...b.parts, to.part] }; if (kind !== mcu) { const w = wireUp(to.part.id, b); if (typeof w !== 'string') b = { ...b, parts: w.parts, boards: w.boards }; } }
  return b;
};
const errors = (code: string, chip: Parameters<typeof compile>[1]) => compile(code, chip).diags.filter((d) => d.severity === 'error').map((d) => `${d.line}: ${d.msg.en}`);
/** The example of the specification: something close opens the gate and lights the LED. */
const GATE: Block[] = [{ k: 'b1', t: 'when', sense: 'dist', how: 'under', at: 15, pin: 9, then: [{ k: 'b2', t: 'servo', angle: 90, pin: 6 }, { k: 'b3', t: 'put', on: true, pin: 13 }, { k: 'b4', t: 'wait', ms: 500 }], other: [{ k: 'b5', t: 'servo', angle: 0, pin: 6 }, { k: 'b6', t: 'put', on: false, pin: 13 }] }];
const keys = (s: readonly Block[]) => [...walk(s)].map((x) => x.b.k).sort();
/** The loop of a sketch, without what comes before it. */
const loop = (code: string) => code.slice(code.indexOf('void loop() {'));

describe('blocks become Arduino C++', () => {
  it('writes the sketch somebody would type', () => {
    const p = { ...tablePlace([]), spots: { ...tablePlace([]).spots, dist: [{ pin: 9, name: null, more: [10] }] } };
    const { code, lines } = write(GATE, p, 'en');
    expect(code).toBe(`// Written from blocks in Robotics: VoltCraft
#include <Servo.h>

const int TRIG = 9;
const int ECHO = 10;
const int LED = 13;

Servo myServo;

// Sends a ping and works out the distance from its echo
float readDistance() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  float cm = pulseIn(ECHO, HIGH, 25000) / 58.3;
  return cm > 0 ? cm : 400;   // no echo means far away
}

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  myServo.attach(6);
  pinMode(LED, OUTPUT);
}

void loop() {
  if (readDistance() < 15) {
    myServo.write(90);
    digitalWrite(LED, HIGH);
    delay(500);
  } else {
    myServo.write(0);
    digitalWrite(LED, LOW);
  }
}
`);
    const text = code.split('\n'), behind = (s: string) => lines.get(text.findIndex((l) => l.includes(s)) + 1);
    expect([behind('if (readDistance'), behind('write(90)'), behind('delay(500)'), behind('write(0)')]).toEqual(['b1', 'b2', 'b4', 'b5']);
    // The helper belongs to the block that needed it, and nobody owns the comment on top.
    expect(behind('pulseIn')).toBe('b1'); expect(lines.get(1)).toBeUndefined();
  });
  it('compiles every block on every board, in both languages', () => {
    for (const mcu of ['uno', 'nano', 'mega', 'esp32', 'esp30', 'nodemcu', 'd1mini', 'pico', 'bluepill']) {
      const p = tablePlace(on(mcu).parts), chip = chipOf(mcu);
      let all: Block[] = [];
      for (const t of KINDS) { expect(useful(t, p), `${mcu} ${t}`).toBe(true); const b = block(t, all, p, 'id'), solo = add([], b)!; for (const l of ['id', 'en'] as const) expect(errors(write(solo, p, l).code, chip), `${mcu} ${t}`).toEqual([]); all = add(all, b)!; }
      for (const s of SENSES) { const b = patch([block('when', [], p, 'en')], 'b1', { sense: s, how: startOf(s), pin: firstPin(p, s), at: 20 } as Partial<Block>); expect(errors(write(b, p, 'en').code, chip), `${mcu} ${s}`).toEqual([]); }
      expect(errors(write(all, p, 'en').code, chip), `${mcu} all`).toEqual([]);
    }
  });
  it('keeps quotes, slashes and odd letters inside their string', () => {
    for (const text of ['say "hi"', 'C:\\temp\\', '100% \\n', 'é Ω ° 😀', '*/ // #define', '']) {
      const p = tablePlace([]), s: Block[] = [{ k: 'b1', t: 'say', text }, { k: 'b2', t: 'show', text }], r = write(s, p, 'en');
      expect(errors(r.code, 'uno'), text).toEqual([]);
      const run = new Runner(new Machine('uno'), compile(write([s[0], { k: 'b3', t: 'wait', ms: 1000 }], p, 'en').code, 'uno').js); run.run(1e5, 1e5);
      expect(run.m.serial.out.split(/\r?\n/)[0], text).toBe(text);
    }
    expect(plain('a\nb\u0000c' + 'x'.repeat(99)).length).toBe(MOST.text);
  });
  it('counts loops inside loops with letters of their own', () => {
    const p = tablePlace([]), s: Block[] = [{ k: 'b1', t: 'times', n: 2, body: [{ k: 'b2', t: 'times', n: 3, body: [{ k: 'b3', t: 'say', text: 'x' }] }] }, { k: 'b4', t: 'wait', ms: 60000 }];
    const code = write(s, p, 'en').code; expect(code).toContain('for (int i = 0; i < 2; i++)'); expect(code).toContain('for (int j = 0; j < 3; j++)');
    const run = new Runner(new Machine('uno'), compile(code, 'uno').js); run.run(5e5, 1e5); expect(run.m.serial.out.match(/x/g)?.length).toBe(6);
  });
  it('turns low switching parts on with LOW', () => {
    const b = on('uno', 'relaymod'), p = tablePlace(b.parts), pin = firstPin(p, 'put');
    expect(spotOf(p, 'put', pin).low).toBe(true);
    expect(loop(write([{ k: 'b1', t: 'put', on: true, pin }], p, 'en').code)).toContain('digitalWrite(RELAY, LOW);');
    const r = play(b.parts, write([{ k: 'b1', t: 'put', on: true, pin }, { k: 'b2', t: 'wait', ms: 50 }], p, 'en').code).go(0.5); expect(r.c.of('relaymod1').on).toBe(true);
    const wemos = tablePlace(on('nodemcu').parts); expect(wemos.spots.put.find((s) => s.pin === 2)?.low).toBe(true);
    expect(write([{ k: 'b1', t: 'put', on: true, pin: 48 }], tablePlace(on('esp32').parts), 'en').code).toContain('rgbLedWrite(LED, 40, 40, 40);');
  });
  it('follows the board when it is swapped for another one', () => {
    const esp = tablePlace(on('esp30').parts), s = settle([{ k: 'b1', t: 'put', on: true, pin: 7 }, { k: 'b2', t: 'when', sense: 'light', how: 'under', at: 3, pin: 14, then: [{ k: 'b3', t: 'dim', level: 5, pin: 99 }], other: [] }], esp);
    for (const { b } of walk(s)) if ('pin' in b) expect(esp.spots[b.t === 'when' ? b.sense : b.t as Job].map((x) => x.pin)).toContain(b.pin);
    expect(errors(write(s, esp, 'en').code, 'esp32c')).toEqual([]);
  });
  it('has something to say even without a block', () => { const r = write([], tablePlace([]), 'id'); expect(errors(r.code, 'uno')).toEqual([]); expect(r.code).toContain('Belum ada blok'); expect(r.lines.size).toBe(0); });
});

describe('a stack that is taken apart and put together', () => {
  const stack: Block[] = [{ k: 'b1', t: 'wait', ms: 100 }, ...GATE.map((b) => ({ ...b, k: 'b9' })), { k: 'b7', t: 'times', n: 2, body: [{ k: 'b8', t: 'wait', ms: 5 }] }];
  it('moves a block without losing or doubling any', () => {
    const all = keys(stack);
    for (const k of all) for (const into of [null, ...all]) { const host = into === null ? null : find(stack, into)!.b, slots = host?.t === 'when' ? ['then', 'other'] as const : host?.t === 'times' ? ['body'] as const : into === null ? [null] : []; for (const slot of slots) for (const at of [0, 1, 2]) { const r = move(stack, k, { into, slot, at }); if (r) { expect(keys(r), `${k} into ${into}`).toEqual(all); expect(find(r, k)!.into).toBe(into); } } }
    expect(move(stack, 'b9', { into: 'b9', slot: 'then', at: 0 })).toBeNull();
  });
  it('lands right before the neighbour it was dropped at', () => {
    const flat: Block[] = ['b1', 'b2', 'b3', 'b4'].map((k) => ({ k, t: 'wait', ms: 1 })), order = (s: Block[] | null) => s!.map((b) => b.k).join(' ');
    expect(order(move(flat, 'b1', { into: null, slot: null, at: 3 }))).toBe('b2 b3 b1 b4');
    expect(order(move(flat, 'b4', { into: null, slot: null, at: 0 }))).toBe('b4 b1 b2 b3');
    expect(order(move(flat, 'b2', { into: null, slot: null, at: 2 }))).toBe('b1 b2 b3 b4');
  });
  it('walks through the whole stack with the arrow keys and back again', () => {
    let s: Block[] | null = stack, n = 0; const seen = [pack(stack)];
    for (let r = step(s, 'b1', 1); r; r = step(r, 'b1', 1)) { s = r; seen.push(pack(r)); expect(keys(r)).toEqual(keys(stack)); if (++n > 40) break; }
    expect(n).toBeGreaterThan(8); expect(n).toBeLessThan(40); expect(s.at(-1)!.k).toBe('b1');
    for (let i = seen.length - 2; i >= 0; i--) { s = step(s!, 'b1', -1); expect(pack(s!)).toBe(seen[i]); }
    expect(step(s!, 'b1', -1)).toBeNull();
  });
  it('copies with new names, drops with everything inside, and stops at the limits', () => {
    const c = copy(stack, 'b9')!; expect(size(c)).toBe(size(stack) + size([stack[1]])); expect(new Set(keys(c)).size).toBe(size(c));
    expect(keys(drop(stack, 'b9'))).toEqual(['b1', 'b7', 'b8']);
    let many: Block[] | null = []; while (many) { const next = add(many, { k: `b${size(many) + 1}`, t: 'wait', ms: 1 }); if (!next) break; many = next; } expect(size(many!)).toBe(MOST.blocks);
    let deep: Block = { k: 'b1', t: 'wait', ms: 1 }; for (let i = 2; i <= MOST.deep + 1; i++) deep = { k: `b${i}`, t: 'times', n: 1, body: [deep] }; expect(add([], deep)).toBeNull();
  });
  it('comes back from a save as it was, and survives nonsense', () => {
    expect(unpack(pack(stack))).toEqual(stack);
    expect(unpack(undefined)).toBeNull(); expect(unpack('{')).toBeNull(); expect(unpack('{"t":"wait"}')).toBeNull();
    const odd = unpack(JSON.stringify([null, 7, { t: 'boom' }, { t: 'wait', ms: 'x', k: '<b>' }, { t: 'servo', angle: 999, pin: -4, k: 'b1' }, { t: 'say', text: 5, k: 'b1' }, { t: 'when', sense: 'mind', how: 'under', then: 'no', k: '__proto__' }, { t: 'tone', hz: 1e9, ms: -5, pin: 1e9 }]))!;
    expect(odd.map((b) => b.t)).toEqual(['wait', 'servo', 'say', 'when', 'tone']); expect(new Set(odd.map((b) => b.k)).size).toBe(5);
    expect(odd[1]).toMatchObject({ angle: 180, pin: 0 }); expect(odd[3]).toMatchObject({ sense: 'btn', how: 'yes', then: [], other: [] }); expect(odd[4]).toMatchObject({ hz: 20000, ms: 1, pin: 99 });
    for (const l of ['id', 'en'] as const) expect(errors(write(settle(odd, tablePlace([])), tablePlace([]), l).code, 'uno')).toEqual([]);
    const nest = (n: number): unknown => (n ? [{ t: 'times', n: 2, body: nest(n - 1) }] : []); expect(size(unpack(JSON.stringify(nest(50)))!)).toBe(MOST.deep);
    expect(size(unpack(JSON.stringify(Array.from({ length: 999 }, () => ({ t: 'wait', ms: 1 }))))!)).toBe(MOST.blocks);
  });
});

describe('blocks and the circuit under them', () => {
  it('builds what the stack needs, and then it does what the blocks say', () => {
    const g = gather(GATE, EMPTY)!;
    expect(sane(g.bench).parts).toEqual(g.bench.parts); expect(g.bench.parts.map((p) => p.kind)).toEqual(expect.arrayContaining(['uno', 'sonar', 'servo']));
    const p = tablePlace(g.bench.parts); expect(missing(g.stack, p)).toEqual([]);
    for (const x of g.bench.parts) if (['sonar', 'servo'].includes(x.kind)) expect(openLegs(g.bench.parts, x), x.id).toEqual([]);
    // The LED on the board was there already, so it stays pin 13.
    expect(taken(g.stack, 'put')).toEqual([13]);
    const r = play(g.bench.parts, write(g.stack, p, 'id').code); expect(r.diags).toEqual([]);
    const arm = () => r.c.of('servo1').angle, led = () => r.run.m.snapshot().pins[13].v;
    r.set('sonar', { dist: 80 }); r.go(1.2); expect(arm()).toBeLessThan(5); expect(led()).toBe(0);
    r.set('sonar', { dist: 8 }); r.go(1.4); expect(arm()).toBeGreaterThan(85); expect(led()).toBe(1);
    expect([r.run.crash, r.c.events]).toEqual([null, []]);
  });
  it('finds a part for every job and wires it to the pin the block then uses', () => {
    const one: Record<Exclude<Job, 'put'>, (pin: number) => Block> = {
      dim: (pin) => ({ k: 'b1', t: 'dim', level: 40, pin }), servo: (pin) => ({ k: 'b1', t: 'servo', angle: 10, pin }), tone: (pin) => ({ k: 'b1', t: 'tone', hz: 440, ms: 100, pin }), motor: (pin) => ({ k: 'b1', t: 'motor', way: 'ahead', level: 90, pin }),
      ...Object.fromEntries(SENSES.map((s) => [s, (pin: number) => ({ k: 'b1', t: 'when', sense: s, how: startOf(s), at: 20, pin, then: [], other: [] }) as Block])) as Record<(typeof SENSES)[number], (pin: number) => Block>,
    };
    for (const [job, make] of Object.entries(one)) for (const mcu of ['uno', 'esp32']) {
      const bare = on(mcu), p = tablePlace(bare.parts), pin = p.spots[job as Job][0]?.pin ?? 4, stack = [make(pin)];
      if (job === 'dim' && !missing(stack, p).length) continue; // the LED on the board will do
      const g = gather(stack, bare); expect(g, `${job} on ${mcu}`).not.toBeNull();
      const now = tablePlace(g!.bench.parts); expect(missing(g!.stack, now), `${job} on ${mcu}`).toEqual([]); expect(errors(write(g!.stack, now, 'en').code, now.chip), job).toEqual([]);
      expect(sane(g!.bench).parts, `${job} on ${mcu}`).toEqual(g!.bench.parts);
    }
  });
  it('drives two wheels through an L298N both ways', () => {
    const [a, b] = [4, 7], s: Block[] = [{ k: 'b1', t: 'motor', way: 'ahead', level: 100, pin: a }, { k: 'b2', t: 'motor', way: 'back', level: 100, pin: b }, { k: 'b3', t: 'wait', ms: 100 }], g = gather([s[0]], EMPTY)!, p = tablePlace(g.bench.parts);
    expect(p.spots.motor.length).toBe(2);
    const two = s.map((x, i) => (i < 2 ? { ...x, pin: p.spots.motor[i].pin } as Block : x)), r = play(g.bench.parts, write(two, p, 'en').code).go(1.5), wheels = r.c.parts.filter((x) => x.kind === 'motor').map((x) => r.c.of(x.id).rpm);
    expect(r.diags).toEqual([]); expect(Math.abs(wheels[0])).toBeGreaterThan(40); expect(Math.sign(wheels[0])).toBe(-Math.sign(wheels[1]));
  });
  it('knows which pins of the table are free, and never offers one that is taken', () => {
    const b = on('uno', 'sonar', 'servo', 'led', 'oled'), p = tablePlace(b.parts), named = new Set(Object.values(p.spots).flatMap((l) => l.filter((s) => s.name).flatMap((s) => [s.pin, ...(s.more ?? []).filter((x): x is number => x !== null)])));
    for (const [job, l] of Object.entries(p.spots)) for (const s of l) if (!s.name) { expect(named.has(s.pin), `${job} ${s.pin}`).toBe(false); expect([18, 19], `${job} sits on the bus`).not.toContain(s.pin); expect(CHIP.uno.ok(s.pin, job === 'light' || job === 'knob'), `${job} ${s.pin}`).toBe(true); }
    expect(p.spots.dist[0].name).not.toBeNull(); expect(p.spots.put[0].name!.id).toBe('LED merah'); expect(p.spots.put[0].name!.en).toBe('red LED');
  });
  it('says so when the table is full', () => { const full: Bench = { ...on('uno'), parts: [...on('uno').parts, ...Array.from({ length: 300 }, (_, i) => ({ id: `w${i}`, kind: 'wire', at: [`a${(i % 30) + 1}`, `j${(i % 30) + 1}`], v: {} }))] }; expect(() => gather(GATE, full)).not.toThrow(); });
});

describe('blocks on the devices', () => {
  const offered = FIGURE_IDS.filter((id) => figurePlace(id));
  it('are there wherever plain pins do something', () => { expect(offered.sort()).toEqual(['active', 'display', 'esp32', 'l298n', 'led', 'node', 'sense', 'tb6612', 'uno']); });
  it('run on the device and move what they name', async () => {
    for (const id of offered) {
      const f = await loadFigure(id as Parameters<typeof loadFigure>[0]), p = figurePlace(id)!; expect(f.mcu, id).toBe(p.chip);
      for (const t of KINDS.filter((k) => useful(k, p)) as Kind[]) {
        const b = block(t, [], p, 'en'), s = t === 'when' ? patch([b], 'b1', { then: [{ k: 'b2', t: 'say', text: 'yes' }], other: [{ k: 'b3', t: 'say', text: 'no' }] } as Partial<Block>) : [b], r = write([...s, { k: 'b9', t: 'wait', ms: 20 }], p, 'en'), c = compile(r.code, f.mcu);
        expect(c.diags.filter((d) => d.severity === 'error'), `${id} ${t}`).toEqual([]);
        const run = new Runner(new Machine(f.mcu, f.wiring, { pulse8: 900, v1: 1, dht: 1, temp: 31, hum: 60 }), c.js); run.run(4e5, 1e5); expect(run.crash, `${id} ${t}`).toBeNull();
        const hw = run.m.snapshot(), pin = (b as { pin?: number }).pin ?? 0, rgb = spotOf(p, 'put', pin).rgb;
        if (t === 'put') expect(rgb ? hw.rgb[48]?.[0] : hw.pins[pin].v, id).toBeGreaterThan(0);
        if (t === 'dim') expect(rgb ? hw.rgb[48]?.[0] : hw.pins[pin].v, id).toBeGreaterThan(0);
        if (t === 'tone') expect(hw.pins[pin].m, id).toBeDefined();
        if (t === 'motor') expect(hw.pins[pin].v, id).toBe(1);
        if (t === 'show') expect(hw.oled?.px.some((x) => x > 0), id).toBe(true);
        if (t === 'when') expect(run.m.serial.out, `${id} ${(b as { sense: string }).sense}`).toMatch(/yes|no/);
      }
    }
  });
});
