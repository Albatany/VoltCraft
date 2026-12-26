import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MSG } from '@/lib/runtime/diag';
import { Machine, type Wiring } from '@/lib/runtime/machine';
import { compilePython } from '@/lib/runtime/python';
import { NAMES } from '@/lib/runtime/python/names';
import { Py } from '@/lib/runtime/python/lib';
import { Runner } from '@/lib/runtime/runner';
import { isMcu } from '@/lib/chips';
import { defaults, KIND, KINDS } from '@/lib/sandbox/catalog';
import { Circuit } from '@/lib/sandbox/circuit';
import { canWire, wireUp } from '@/lib/sandbox/hooks';
import { exampleFor } from '@/lib/sandbox/python';
import { SKETCHES } from '@/lib/sandbox/starters';
import { settled, type Bench } from '@/lib/sandbox/table';
import type { LabValue } from '@/lib/storage/workspace';

function start(src: string, o: { wiring?: Wiring; inputs?: Record<string, number> } = {}) {
  const c = compilePython(src);
  if (!c.ok) throw new Error(c.diags.map((d) => `${d.line}:${d.col} ${d.msg.en}`).join('\n'));
  const m = new Machine('rpi', o.wiring, o.inputs), r = new Runner(m, c.js);
  const go = (ms: number) => { r.run(ms * 1000, 1e6); if (r.crash) throw new Error(`${r.crash.line} ${r.crash.msg.en}`); return m; };
  return { m, r, go, said: () => m.serial.out.split('\n').slice(0, -1) };
}
const run = (src: string, ms = 50, o = {}) => { const s = start(src, o); s.go(ms); return s; };
const error = (src: string) => { const c = compilePython(src); if (!c.ok) return c.diags[0]; const m = new Machine('rpi'), r = new Runner(m, c.js); r.run(3e5, 1e5); return r.crash; };
const edges = (m: Machine, p: number) => m.edges.filter((e) => e.pin === p).map((e) => [Math.round(e.t / 1000), e.v]);

describe('the language', () => {
  // The expected text was printed by CPython 3.13 from the very same programs.
  const cases = JSON.parse(readFileSync('tests/python.json', 'utf8')) as { src: string; out: string }[];
  it.each(cases.map((c, i) => [i, c] as const))('says what the real Python says, program %i', (_, c) => { expect(run(c.src, 500).m.serial.out).toBe(c.out); });
  it('points at the line and explains itself in both languages', () => {
    for (const [src, line, id] of [
      ['x = 1\nwhile True\n    x += 1', 2, 'titik dua'], ['if True:\nprint(1)', 2, 'menjorok'], ['x = 1\nled = LED(17)', 2, 'from gpiozero import LED'], ['x = 1\n\nprint(y)', 3, '`y`'],
      ['a = 1\nb = 0\nprint(a / b)', 3, 'nol'], ['print("suhu " + 25)', 1, 'str(...)'], ['void setup() {\n}\nvoid loop() {\n}', 1, 'Arduino'], ['x = 3\nif x > 1 && x < 5:\n    print(x)', 2, '`and`'], ['x = 1\nx++', 2, 'x += 1'],
      ['n = 0\ndef naik():\n    n += 1\nnaik()', 3, 'global n'], ['from gpiozero import LED\nLED(40)', 2, 'GPIO 40'], ['def f():\n    f()\nf()', 2, 'terlalu dalam'],
    ] as const) { const e = error(src); expect(e?.line, src).toBe(line); expect(e?.msg.id, src).toContain(id); expect(e?.msg.en.length, src).toBeGreaterThan(10); expect(e?.msg.en, src).not.toBe(e?.msg.id); }
  });
  it('offers exactly the names the checker lets through', () => {
    const q = new Py(new Machine('rpi')).names();
    expect(q.built).toEqual(q.wanted);
    for (const [m, l] of Object.entries(NAMES)) expect(q.mods[m], m).toEqual([...l].sort());
  });
  it('gives the page back however long a loop runs', () => {
    const s = start('n = 0\nwhile True:\n    n += 1'), t = Date.now();
    s.r.run(1e9, 40);
    expect(s.r.crash).toBeNull();
    expect(s.m.us).toBeGreaterThan(1e4);
    expect(Date.now() - t).toBeLessThan(3000);
    expect(error('l = []\nwhile True:\n    l.append(1)')?.msg.id ?? '').toMatch(/terlalu panjang|^$/);
  });
  it('mentions no other board in its own messages', () => { for (const [k, v] of Object.entries(MSG)) if (k.startsWith('py') && k !== 'pySketch') expect(`${v.id} ${v.en}`, k).not.toMatch(/Arduino|C\+\+|Uno|ESP/); });
});

describe('gpiozero', () => {
  it('blinks on time, in the foreground and in the background', () => {
    const { m } = run('from gpiozero import LED\nfrom time import sleep\nled = LED(17)\nwhile True:\n    led.on()\n    sleep(0.5)\n    led.off()\n    sleep(0.5)', 2400);
    expect(edges(m, 17)).toEqual([[0, 1], [500, 0], [1000, 1], [1500, 0], [2000, 1]]);
    const b = run('from gpiozero import LED\nfrom signal import pause\na = LED(17)\nb = LED(27)\na.blink(0.2, 0.3)\nb.blink(on_time=0.1, off_time=0.1, n=2)\npause()', 1100).m;
    expect(edges(b, 17).map((e) => e[1])).toEqual([1, 0, 1, 0, 1]);
    edges(b, 17).forEach(([t], i) => expect(Math.abs(t - [0, 200, 500, 700, 1000][i])).toBeLessThanOrEqual(3));
    expect(edges(b, 27).map((e) => e[1])).toEqual([1, 0, 1, 0]);
  });
  it('runs a function when a button goes down and when it comes back', () => {
    const s = start('from gpiozero import Button, LED\nfrom signal import pause\nled = LED(17)\ntombol = Button(2)\ndef tekan():\n    print("tekan")\ntombol.when_pressed = tekan\ntombol.when_released = led.toggle\npause()', { inputs: { v2: 3.3 } });
    s.go(100); expect(s.said()).toEqual([]);
    s.m.inputs.v2 = 0; s.go(200); expect(s.said()).toEqual(['tekan']); expect(s.m.pins[17].v).toBe(0);
    s.m.inputs.v2 = 3.3; s.go(300); expect(s.said()).toEqual(['tekan']); expect(s.m.pins[17].v).toBe(1);
  });
  it('lets go of its pins when the program ends', () => {
    const { m } = run('from gpiozero import LED\nled = LED(17)\nled.on()', 300);
    expect(m.pins[17].m).toBe(0);
    expect(m.out.done).toBe(1);
  });
  it('measures metres, dims, turns servos and drives motors', () => {
    expect(run('from gpiozero import DistanceSensor\ns = DistanceSensor(echo=24, trigger=23, max_distance=2)\nprint(round(s.distance * 100))', 20, { inputs: { pulse24: 58.3 * 25 } }).said()).toEqual(['25']);
    const { m } = run('from gpiozero import PWMLED, Servo, AngularServo, Motor\na = PWMLED(18)\na.value = 0.25\ns = Servo(12)\ns.max()\nt = AngularServo(13, min_angle=0, max_angle=180, min_pulse_width=0.0005, max_pulse_width=0.0024)\nt.angle = 45\nk = Motor(forward=5, backward=6)\nk.forward(0.5)\nwhile True:\n    pass', 20);
    expect(m.pins[18]).toMatchObject({ m: 3, v: 0.25, hz: 100 });
    expect(m.pins[12].v).toBeCloseTo(0.1, 6);
    expect(m.servo[13]).toBeCloseTo(45, 6);
    expect([m.pins[5].v, m.pins[6].v]).toEqual([0.5, 0]);
  });
  it('reads an MCP3008, a DHT and a line sensor from the bench', () => {
    expect(run('from gpiozero import MCP3008\np = MCP3008(channel=1)\nprint(round(p.value, 1), abs(p.voltage - 1.65) < 0.02)', 20, { inputs: { 'mcp11.10.9.8.1': 0.5 } }).said()).toEqual(['0.5 True']);
    expect(run('import board\nimport adafruit_dht\nd = adafruit_dht.DHT22(board.D4)\nprint(d.temperature, d.humidity)', 20, { inputs: { dk4: 22, dt4: 27.34, dh4: 60 } }).said()).toEqual(['27.3 60.0']);
    expect(error('import board\nimport adafruit_dht\nd = adafruit_dht.DHT22(board.D4)\nprint(d.temperature)')?.msg.en).toContain('check wiring');
  });
});
describe('RPi.GPIO', () => {
  it('counts pins either way and refuses what the real one refuses', () => {
    const src = (mode: string, pin: number) => `import RPi.GPIO as GPIO\nGPIO.setmode(GPIO.${mode})\nGPIO.setup(${pin}, GPIO.OUT)\nGPIO.output(${pin}, GPIO.HIGH)\nwhile True:\n    pass`;
    expect(run(src('BCM', 17), 5).m.pins[17].v).toBe(1);
    expect(run(src('BOARD', 11), 5).m.pins[17].v).toBe(1);
    expect(error('import RPi.GPIO as GPIO\nGPIO.setup(17, GPIO.OUT)')?.msg.id).toContain('setmode');
    expect(error('import RPi.GPIO as GPIO\nGPIO.setmode(GPIO.BCM)\nGPIO.output(17, 1)')?.msg.id).toContain('GPIO.setup');
  });
  it('dims with PWM and hears an edge', () => {
    const s = start('import RPi.GPIO as GPIO\nimport time\nGPIO.setmode(GPIO.BCM)\nGPIO.setup(18, GPIO.OUT)\nGPIO.setup(4, GPIO.IN, pull_up_down=GPIO.PUD_UP)\np = GPIO.PWM(18, 1000)\np.start(25)\ndef kena(pin):\n    print("pin", pin)\nGPIO.add_event_detect(4, GPIO.FALLING, callback=kena)\nwhile True:\n    time.sleep(1)', { inputs: { v4: 3.3 } });
    s.go(50); expect(s.m.pins[18]).toMatchObject({ v: 0.25, hz: 1000 });
    s.m.inputs.v4 = 0; s.go(80); s.m.inputs.v4 = 3.3; s.go(120); expect(s.said()).toEqual(['pin 4']);
  });
});

type Put = string | [string, Record<string, LabValue>];
/** A Raspberry Pi and some parts, each wired the way the button does it. */
function table(...kinds: Put[]): Bench {
  let b: Bench = { parts: [], boards: [], soldered: false };
  for (const k of ['rpi4', ...kinds]) {
    const [kind, v] = typeof k === 'string' ? [k, {}] : k, s = settled(kind, { ...defaults(KIND[kind]), ...v }, b)!;
    b = { ...b, parts: [...b.parts, s.part], boards: s.boards ?? b.boards };
    const w = wireUp(s.part.id, b);
    if (typeof w !== 'string') b = { ...b, parts: w.parts, boards: w.boards };
  }
  return b;
}
/** The program and the circuit side by side, the way the page runs them. */
function live(b: Bench, code: string) {
  const c = new Circuit();
  Object.assign(c, { parts: b.parts, usb: true });
  for (let i = 0; i < 6; i++) c.step(33);
  const sig = c.signals(), k = compilePython(code), m = new Machine('rpi', sig.wiring, sig.inputs), r = new Runner(m, k.js);
  let t = 0;
  const go = (seconds: number) => { for (let i = 0; i < Math.round(seconds / 0.033); i++) { const s = c.signals(); m.inputs = s.inputs; Object.assign(m.wiring, s.wiring); r.run((t += 33000), 1e5); c.hw = m.snapshot(); c.step(33); } return c; };
  return { c, m, r, k, go, set: (kind: string, v: Record<string, LabValue>) => { c.parts = c.parts.map((p) => (p.kind === kind ? { ...p, v: { ...p.v, ...v } } : p)); }, last: () => m.serial.out.trim().split('\n').at(-1) ?? '' };
}
describe('a Raspberry Pi on the table', () => {
  it('writes a Python example that runs for most of the shelf, without burning anything', () => {
    const done: string[] = [];
    for (const { id } of KINDS) {
      if (isMcu(id) || !canWire(id)) continue;
      const b = table(id);
      for (const l of ['id', 'en'] as const) {
        const s = exampleFor(b.parts, l);
        if (!s) continue;
        const q = live(b, s.code);
        expect(q.k.diags, `${id}\n${s.code}`).toEqual([]);
        if (l === 'id') continue;
        const c = q.go(0.7);
        expect(q.r.crash, `${id} ${JSON.stringify(q.r.crash)}\n${s.code}`).toBeNull();
        expect(c.parts.filter((p) => c.state.get(p.id)?.burnt).map((p) => p.id), id).toEqual([]);
        expect(c.dead.size, id).toBe(0);
        done.push(id);
      }
    }
    expect(done.length).toBeGreaterThan(70);
    for (const id of ['led', 'btn', 'sonar', 'ldr', 'soil', 'gas', 'servo', 'motor', 'lcd', 'oled', 'neo', 'dht', 'ds18', 'rfid', 'imu', 'mlx']) expect(done, id).toContain(id);
  });
  it('reacts: a button lights an LED, a knob turns a servo, and something close rings the buzzer', () => {
    const a = table('btn', 'led'), q = live(a, exampleFor(a.parts, 'en')!.code), id = (k: string) => a.parts.find((p) => p.kind === k)!.id;
    expect(q.go(0.5).sol.i[id('led')] ?? 0).toBeLessThan(1e-4);
    q.c.pressed.add(id('btn'));
    expect(q.go(0.4).sol.i[id('led')]).toBeGreaterThan(0.004);
    const k = table(['pot', { pos: 75 }], 'servo'), s = live(k, exampleFor(k.parts, 'en')!.code);
    s.go(1);
    expect(Object.values(s.m.servo)[0]).toBeGreaterThan(130);
    expect(s.last()).toMatch(/^knob:7[456]$/);
    const d = table(['sonar', { dist: 60 }], 'buzzer'), z = live(d, exampleFor(d.parts, 'en')!.code), pin = () => Object.values(z.m.pins).filter((p) => p.m === 1).map((p) => p.v);
    z.go(0.5); expect(z.last()).toMatch(/^distance:(59|60)/); const quiet = pin();
    z.set('sonar', { dist: 8 }); z.go(0.5); expect(z.last()).toMatch(/^distance:[78]/); expect(pin()).not.toEqual(quiet);
  });
  it('offers starter programs that all run', () => {
    for (const s of SKETCHES.rpi) for (const l of ['id', 'en'] as const) { const c = compilePython(s.code[l]); expect(c.diags, `${s.id} ${l}`).toEqual([]); const r = new Runner(new Machine('rpi'), c.js); r.run(5e5, 1e5); expect(r.crash, s.id).toBeNull(); }
  });
});
