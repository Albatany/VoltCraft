import { describe, expect, it } from 'vitest';
import { esp32, hx } from '@/lib/curriculum/boards/esp32';
import { uno } from '@/lib/curriculum/boards/uno';
import { compile } from '@/lib/runtime/compile';
import { IDLE, type Hw } from '@/lib/runtime/hw';
import { BATT, BYJ, MCU } from '@/lib/physics/ratings';
import { KIND, KINDS, REMOTE } from '@/lib/sandbox/catalog';
import { Circuit } from '@/lib/sandbox/circuit';
import { shapeOf } from '@/lib/sandbox/shapes';
import { make } from '@/lib/sandbox/starters';
import { Solid } from '@/lib/solid/solid';
import { play } from './play';

type Rows = Parameters<typeof make>[0];
const at = (x: number): [number, number, number] => [x, 0, 0];
const run = (rows: Rows, seconds = 0.5, tweak?: (c: Circuit) => void) => { const c = new Circuit(); c.parts = make(rows); c.usb = true; tweak?.(c); for (let t = 0; t < seconds; t += 0.033) c.step(33); return c; };
const pins = (p: Record<number, number>): Hw => ({ ...IDLE, pins: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, { m: 1 as const, v, hz: 0 }])) });
/** One module on the table at 5 V from an Uno, read at one of its legs. */
const read = (kind: string, leg: string, v: Record<string, number | string | boolean>, volts = '5V', gnd = 'GND') =>
  run([['uno', '', {}, at(-90)], [kind, '', v, at(60)], ['wire', `uno1.5V ${kind}1.${volts}`], ['wire', `uno1.GND ${kind}1.${gnd}`], ['wire', `uno1.A0 ${kind}1.${leg}`]], 0.4).signals().inputs.v14;

describe('sensors on the table', () => {
  it('answer the way their text says', () => {
    expect(read('flame', 'AO', { fire: 90 }, 'VCC')).toBeLessThan(1); expect(read('flame', 'AO', { fire: 0 }, 'VCC')).toBeGreaterThan(4.5);
    expect(read('flame', 'DO', { fire: 90 }, 'VCC')).toBeLessThan(0.2); expect(read('flame', 'DO', { fire: 10 }, 'VCC')).toBeGreaterThan(4.5);
    expect(read('rain', 'DO', { wet: 90 }, 'VCC')).toBeLessThan(0.2); expect(read('rain', 'AO', { wet: 0 }, 'VCC')).toBeGreaterThan(4.5);
    expect(read('irob', 'OUT', { dist: 8 }, 'VCC')).toBeLessThan(0.2); expect(read('irob', 'OUT', { dist: 40 }, 'VCC')).toBeGreaterThan(4.5);
    expect(read('line', 'DO', { dark: 5 }, 'VCC')).toBeLessThan(0.2); expect(read('line', 'DO', { dark: 95 }, 'VCC')).toBeGreaterThan(4.5); expect(read('line', 'AO', { dark: 95 }, 'VCC')).toBeGreaterThan(4);
    expect(read('water', 'S', { level: 0 }, 'VCC')).toBeLessThan(0.2); expect(read('water', 'S', { level: 100 }, 'VCC')).toBeGreaterThan(1.8);
    expect(read('touch', 'SIG', { on: true }, 'VCC')).toBeGreaterThan(4); expect(read('touch', 'SIG', { on: false }, 'VCC')).toBeLessThan(0.2);
    expect(read('joy', 'VRX', { x: 0 })).toBeCloseTo(2.5, 1); expect(read('joy', 'VRX', { x: 100 })).toBeGreaterThan(4.8); expect(read('joy', 'VRY', { y: -100 })).toBeLessThan(0.1);
  });
  it('gives 10 mV per degree from an LM35', () => {
    for (const t of [2, 30, 100]) expect(read('lm35', 'OUT', { temp: t }, 'VCC')).toBeCloseTo(t / 100, 2);
  });
  it('burns an LM35 that is fitted backwards, and a BMP280 on 5 V', () => {
    expect(run([['uno', '', {}, at(-90)], ['lm35', '', {}, at(60)], ['wire', 'uno1.5V lm351.GND'], ['wire', 'uno1.GND lm351.VCC']], 1).events.map((e) => e.why)).toEqual(['reverse']);
    for (const [kind, vcc] of [['bmp', 'VCC'], ['rfid', '3V3']] as const) {
      expect(run([['uno', '', {}, at(-90)], [kind, '', {}, at(60)], ['wire', `uno1.5V ${kind}1.${vcc}`], ['wire', `uno1.GND ${kind}1.GND`]], 1).events.map((e) => e.why), kind).toEqual(['volts']);
      expect(run([['uno', '', {}, at(-90)], [kind, '', {}, at(60)], ['wire', `uno1.3V3 ${kind}1.${vcc}`], ['wire', `uno1.GND ${kind}1.GND`]], 1).events, kind).toEqual([]);
    }
  });
  it('opens and closes reed, tilt and encoder contacts', () => {
    const through = (kind: string, v: Record<string, boolean>) => run([['batt', '', { type: 'aa4' }, at(-90)], [kind, '', v, at(0)], ['res', '', { ohms: 1000 }, at(60)], ['wire', `batt1.+ ${kind}1.1`], ['wire', `${kind}1.2 res1.1`], ['wire', 'res1.2 batt1.-']]).sol.i.res1 ?? 0;
    expect(through('reed', { near: true })).toBeCloseTo(0.006, 3); expect(through('reed', { near: false })).toBeLessThan(1e-6);
    expect(through('tilt', { over: false })).toBeCloseTo(0.006, 3); expect(through('tilt', { over: true })).toBeLessThan(1e-6);
  });
});

describe('power', () => {
  it('sags under load the way the inner resistance says', () => {
    for (const [type, b] of Object.entries(BATT)) { const c = run([['batt', '', { type }, at(-50)], ['res', '', { ohms: 47, watts: 5 }, at(50)], ['wire', 'batt1.+ res1.1'], ['wire', 'batt1.- res1.2']]); expect(Math.abs(c.sol.i.res1), type).toBeCloseTo(b.volts / (47 + b.ohms + 0.08), 3); }
  });
  it('heats a shorted Li-ion cell until it goes, while a fuse saves it', () => {
    expect(run([['batt', '', { type: 'li1' }, at(-50)], ['wire', 'batt1.+ batt1.-']], 4).events[0]).toMatchObject({ part: 'batt1', why: 'heat' });
    const c = run([['batt', '', { type: 'li1' }, at(-50)], ['fuse', '', { amps: 1 }, at(50)], ['wire', 'batt1.+ fuse1.1'], ['wire', 'fuse1.2 batt1.-']], 4);
    expect(c.events.map((e) => e.part)).toEqual(['fuse1']);
  });
  it('lets a fuse carry its rating for as long as you like', () => {
    expect(run([['batt', '', { type: 'aa4' }, at(-50)], ['fuse', '', { amps: 0.25 }, at(0)], ['res', '', { ohms: 27, watts: 5 }, at(60)], ['wire', 'batt1.+ fuse1.1'], ['wire', 'fuse1.2 res1.1'], ['wire', 'res1.2 batt1.-']], 20).events).toEqual([]);
  });
  it('lights a bulb at its rating and burns it out far above', () => {
    const bulb = (type: string, volts: number, s = 2) => run([['supply', '', { volts }, at(-60)], ['lamp', '', { type }, at(60)], ['wire', 'supply1.+ lamp1.1'], ['wire', 'supply1.- lamp1.2']], s);
    const c = bulb('6', 6); expect(c.of('lamp1').level).toBeCloseTo(1, 1); expect(c.sol.i.lamp1).toBeCloseTo(0.3, 1); expect(c.events).toEqual([]);
    expect(bulb('6', 12).events.map((e) => e.why)).toEqual(['volts']);
  });
  it('runs an Uno from a 9 V battery on VIN, and gives 3.3 V', () => {
    const c = run([['uno', '', {}, at(-90)], ['batt', '', {}, at(60)], ['wire', 'batt1.+ uno1.VIN'], ['wire', 'batt1.- uno1.GND']]);
    expect(c.awake).toBe(true); expect(Math.abs(c.sol.i.batt1)).toBeGreaterThan(0.04);
    expect(c.volts('uno1.3V3') - c.volts('uno1.GND')).toBeCloseTo(3.3, 1);
    expect(run([['uno', '', {}, at(-90)], ['supply', '', { volts: 28 }, at(60)], ['wire', 'supply1.+ uno1.VIN'], ['wire', 'supply1.- uno1.GND']], 1).events.map((e) => e.why)).toEqual(['volts']);
  });
  it('draws both boards at the size of their official drawings', () => {
    expect([uno.L, uno.W]).toEqual([68.6, 53.4]); expect([esp32.L, esp32.W]).toEqual([62.74, 25.4]);
    // The last pin is 8 mm from the USB edge, and both rows are 1.27 mm from theirs.
    expect(hx(21)).toBe(8); const y = shapeOf('esp32', {}, { span: 0, table: true }).grips.map((g) => g.at[1]); expect(Math.max(...y) - Math.min(...y)).toBeCloseTo(22.86, 2);
  });
  it('keeps to the limits of both chips', () => {
    expect(MCU.uno).toMatchObject({ pinMax: 0.04, chipMax: 0.2, brownout: 2.7, vccMax: 6 });
    expect(MCU.esp32).toMatchObject({ pinMax: 0.04, pinSink: 0.028, chipMax: 1.5, pinAbsVolts: 3.6 });
    // A pin of the ESP32-S3 may give 34 mA, but not take it.
    const c = (ohms: number, up: boolean) => run([['esp32', '', {}, at(-90)], ['res', '', { ohms, watts: 5 }, at(60)], ['wire', 'esp321.IO5 res1.1'], ['wire', `esp321.${up ? 'GND' : '3V3'} res1.2`]], 3, (q) => { q.hw = pins({ 5: up ? 1 : 0 }); }).dead.has(5);
    expect(c(56, true)).toBe(false); expect(c(56, false)).toBe(true); expect(c(100, false)).toBe(false);
  });
});

describe('drivers and displays', () => {
  const motor = (hw: Record<number, number>, jump = true) => run([['uno', '', {}, at(-90)], ['l298', '', { jump }, at(0)], ['batt', '', { type: 'li2' }, at(80)], ['motor', '', {}, at(160)],
    ['wire', 'batt1.+ l2981.VIN'], ['wire', 'batt1.- l2981.GND'], ['wire', 'uno1.GND l2981.GND'], ['wire', 'uno1.D7 l2981.IN1'], ['wire', 'uno1.D8 l2981.IN2'], ['wire', 'uno1.D9 l2981.ENA'], ['wire', 'l2981.OUT1 motor1.1'], ['wire', 'l2981.OUT2 motor1.2']], 1.5, (c) => { c.hw = pins(hw); });
  it('turns a motor both ways through an L298N, and loses about 2 V', () => {
    const f = motor({ 7: 1, 8: 0 }), b = motor({ 7: 0, 8: 1 });
    expect(f.of('motor1').rpm).toBeGreaterThan(100); expect(b.of('motor1').rpm).toBeCloseTo(-f.of('motor1').rpm, -1);
    expect(Math.abs(f.between(f.parts.find((p) => p.kind === 'motor')!, 0, 1))).toBeGreaterThan(5); expect(Math.abs(f.between(f.parts.find((p) => p.kind === 'motor')!, 0, 1))).toBeLessThan(6.6);
    expect(Math.abs(motor({ 7: 1, 8: 1 }).of('motor1').rpm)).toBeLessThan(5);
    expect(Math.abs(motor({ 7: 1, 8: 0, 9: 0 }, false).of('motor1').rpm)).toBeLessThan(5);
    expect(f.events).toEqual([]);
  });
  it('switches a relay module on a LOW signal, or a HIGH one', () => {
    const lit = (level: string, v: number) => run([['uno', '', {}, at(-90)], ['relaymod', '', { level }, at(0)], ['batt', '', { type: 'aa4' }, at(80)], ['lamp', '', {}, at(150)], ['wire', 'uno1.5V relaymod1.VCC'], ['wire', 'uno1.GND relaymod1.GND'], ['wire', 'uno1.D7 relaymod1.IN'],
      ['wire', 'batt1.+ relaymod1.COM'], ['wire', 'relaymod1.NO lamp1.1'], ['wire', 'lamp1.2 batt1.-']], 0.8, (c) => { c.hw = pins({ 7: v }); }).of('lamp1').level > 0.5;
    expect([lit('low', 0), lit('low', 1), lit('high', 0), lit('high', 1)]).toEqual([true, false, false, true]);
  });
  it('blinks with an NE555 at the pace of its resistors and capacitor', () => {
    const c = run([['batt', '', { type: 'aa4' }, at(-90)], ['ic555', '', {}, at(0)], ['res', '', { ohms: 1e4 }, at(40)], ['res', 'b1 b5', { ohms: 47e3 }], ['ecap', 'c5 c8', { farads: 1e-5 }],
      ['wire', 'batt1.+ L+1'], ['wire', 'batt1.- L-1'], ['wire', 'L+2 ic5551.VCC'], ['wire', 'L+3 ic5551.RESET'], ['wire', 'L-2 ic5551.GND'], ['wire', 'L+4 res1.1'], ['wire', 'res1.2 a1'], ['wire', 'd1 ic5551.DIS'], ['wire', 'a5 ic5551.THR'], ['wire', 'd5 ic5551.TRIG'], ['wire', 'a8 L-8']], 0);
    let flips = 0, was = false;
    for (let t = 0; t < 10; t += 0.033) { c.step(33); const on = c.volts('ic5551.OUT') - c.volts('ic5551.GND') > 2; if (on !== was) flips++; was = on; }
    // 1.44 / ((R1 + 2 R2) C) is 1.38 Hz, two flips each.
    expect(flips / 2 / 10).toBeGreaterThan(1.2); expect(flips / 2 / 10).toBeLessThan(1.55);
  });
  it('shows only the powered bars of a seven-segment digit', () => {
    const c = run([['supply', 'L+1 L-1'], ['seg7', 'd3 d4 d5 d6 d7 h7 h6 h5 h4 h3', {}], ['res', 'L+8 i6', { ohms: 330 }], ['res', 'L+9 b6', { ohms: 330 }], ['wire', 'a5 L-9']]);
    expect(c.digits(c.parts.find((p) => p.kind === 'seg7')!)).toEqual([0b101]);
    expect(c.events).toEqual([]);
    expect(run([['supply', 'L+1 L-1'], ['seg7', 'd3 d4 d5 d6 d7 h7 h6 h5 h4 h3', {}], ['wire', 'L+8 i6'], ['wire', 'a5 L-9']], 2).events.map((e) => e.why)).toEqual(['current']);
  });
});

describe('libraries', () => {
  const uno: Rows = [['uno', '', {}, at(-90)]];
  const go = (rows: Rows, code: string, seconds = 1) => { const p = play(make([...uno, ...rows]), code); expect(p.diags).toEqual([]); p.go(seconds); expect(p.run.crash).toBeNull(); return p; };
  it('reads a DS18B20 and a BMP280', () => {
    const p = go([['ds18', '', { temp: 36.5 }, at(60)], ['wire', 'uno1.5V ds181.VCC'], ['wire', 'uno1.GND ds181.GND'], ['wire', 'uno1.D2 ds181.DATA']],
      '#include <OneWire.h>\n#include <DallasTemperature.h>\nOneWire bus(2);\nDallasTemperature sensors(&bus);\nvoid setup() { Serial.begin(9600); sensors.begin(); }\nvoid loop() { sensors.requestTemperatures(); Serial.println(sensors.getTempCByIndex(0)); }', 2);
    expect(p.run.m.serial.out).toMatch(/^36\.50/);
    const b = go([['bmp', '', { hpa: 950, temp: 21 }, at(60)], ['wire', 'uno1.3V3 bmp1.VCC'], ['wire', 'uno1.GND bmp1.GND'], ['wire', 'uno1.A5 bmp1.SCL'], ['wire', 'uno1.A4 bmp1.SDA']],
      '#include <Adafruit_BMP280.h>\nAdafruit_BMP280 bmp;\nvoid setup() { Serial.begin(9600); if (!bmp.begin(0x76)) Serial.println("none"); }\nvoid loop() { Serial.print(bmp.readPressure() / 100); Serial.print(" "); Serial.println(bmp.readAltitude()); delay(200); }');
    expect(b.run.m.serial.out).toMatch(/^(949\.9|950\.0)\d 54\d\.\d\d/);
  });
  it('scans a keypad only when all its wires are right', () => {
    const wires = (order: string) => order.split(' ').map((d, i): Rows[number] => ['wire', `uno1.${d} keypad1.${KIND.keypad.legs[i]}`]);
    const code = "#include <Keypad.h>\nconst byte ROWS = 4;\nconst byte COLS = 4;\nchar keys[ROWS][COLS] = {{'1','2','3','A'},{'4','5','6','B'},{'7','8','9','C'},{'*','0','#','D'}};\nbyte rowPins[ROWS] = {9, 8, 7, 6};\nbyte colPins[COLS] = {5, 4, 3, 2};\nKeypad pad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);\nvoid setup() { Serial.begin(9600); }\nvoid loop() { char k = pad.getKey(); if (k) Serial.print(k); }";
    const p = go([['keypad', '', {}, at(60)], ...wires('D9 D8 D7 D6 D5 D4 D3 D2')], code, 0.2);
    for (const key of ['5', '', '#', '', 'A']) { p.set('keypad', { key }); p.go(0.2); }
    expect(p.run.m.serial.out).toBe('5#A');
    const q = go([['keypad', '', { key: '5' }, at(60)], ...wires('D8 D9 D7 D6 D5 D4 D3 D2')], code, 0.3);
    expect(q.run.m.serial.out).toBe('2');
  });
  it('reads RFID cards and remote buttons', () => {
    const p = go([['rfid', '', {}, at(60)], ...(['3V3 3V3', 'GND GND', 'D9 RST', 'D10 SDA', 'D11 MOSI', 'D12 MISO', 'D13 SCK'].map((x): Rows[number] => ['wire', `uno1.${x.split(' ')[0]} rfid1.${x.split(' ')[1]}`]))],
      '#include <SPI.h>\n#include <MFRC522.h>\nMFRC522 rfid(10, 9);\nvoid setup() { Serial.begin(9600); SPI.begin(); rfid.PCD_Init(); }\nvoid loop() {\n  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;\n  for (byte i = 0; i < rfid.uid.size; i++) { Serial.print(rfid.uid.uidByte[i], HEX); }\n  Serial.println();\n  rfid.PICC_HaltA();\n}', 0.4);
    expect(p.run.m.serial.out).toBe('');
    p.set('rfid', { card: 'white' }); p.go(0.6); p.set('rfid', { card: '' }); p.go(0.3); p.set('rfid', { card: 'blue' }); p.go(0.6);
    expect(p.run.m.serial.out.trim().split(/\s+/)).toEqual(['935AC71B', '2DE4816']);
    const r = go([['ir', '', {}, at(60)], ['wire', 'uno1.5V ir1.VCC'], ['wire', 'uno1.GND ir1.GND'], ['wire', 'uno1.D11 ir1.OUT']],
      '#include <IRremote.h>\nvoid setup() { Serial.begin(9600); IrReceiver.begin(11, ENABLE_LED_FEEDBACK); }\nvoid loop() { if (IrReceiver.decode()) { Serial.println(IrReceiver.decodedIRData.command, HEX); IrReceiver.resume(); } }', 0.2);
    r.set('ir', { key: '5' }); r.go(0.08); r.set('ir', { key: '' }); r.go(0.2);
    expect(r.run.m.serial.out.trim()).toBe('1C');
    expect(new Set(REMOTE.map((k) => k[1])).size).toBe(21);
  });
  it('turns a stepper with the right pin order only', () => {
    const wires = [1, 2, 3, 4].map((n): Rows[number] => ['wire', `uno1.D${n + 7} stepper1.IN${n}`]);
    const turn = (order: string, rpm: number) => go([['stepper', '', {}, at(60)], ['wire', 'uno1.5V stepper1.VCC'], ['wire', 'uno1.GND stepper1.GND'], ...wires], `#include <Stepper.h>\nStepper motor(2048, ${order});\nvoid setup() { motor.setSpeed(${rpm}); motor.step(512); }\nvoid loop() {}`, 3).c.hw.step.pos;
    expect(Math.abs(turn('8, 10, 9, 11', 10))).toBeGreaterThan(BYJ.steps / 4 - 6);
    expect(Math.abs(turn('8, 9, 10, 11', 10))).toBeLessThan(20);
    expect(Math.abs(turn('8, 10, 9, 11', 40))).toBeLessThan(20);
  });
  it('writes numbers on a TM1637 and dots on a MAX7219', () => {
    const p = go([['tm1637', '', {}, at(60)], ['wire', 'uno1.5V tm16371.VCC'], ['wire', 'uno1.GND tm16371.GND'], ['wire', 'uno1.D3 tm16371.CLK'], ['wire', 'uno1.D2 tm16371.DIO']],
      '#include <TM1637Display.h>\nTM1637Display jam(3, 2);\nvoid setup() { jam.setBrightness(7); jam.showNumberDecEx(1259, 0x40, true); }\nvoid loop() {}');
    expect(p.c.digits(p.c.parts.find((q) => q.kind === 'tm1637')!)).toEqual([0x06, 0x5b | 0x80, 0x6d, 0x6f]);
    const m = go([['matrix', '', {}, at(60)], ['wire', 'uno1.5V matrix1.VCC'], ['wire', 'uno1.GND matrix1.GND'], ['wire', 'uno1.D12 matrix1.DIN'], ['wire', 'uno1.D11 matrix1.CLK'], ['wire', 'uno1.D10 matrix1.CS']],
      '#include <LedControl.h>\nLedControl lc = LedControl(12, 11, 10, 1);\nvoid setup() { lc.shutdown(0, false); lc.setRow(0, 2, B10000001); lc.setLed(0, 3, 1, true); }\nvoid loop() {}');
    expect(m.c.dots(m.c.parts.find((q) => q.kind === 'matrix')!)).toEqual([0, 0, 0x81, 0x40, 0, 0, 0, 0]);
  });
  it('counts encoder clicks from its two contacts', () => {
    const p = go([['enc', '', {}, at(60)], ['wire', 'uno1.5V enc1.VCC'], ['wire', 'uno1.GND enc1.GND'], ['wire', 'uno1.D2 enc1.CLK'], ['wire', 'uno1.D3 enc1.DT']],
      'int n = 0;\nint last = HIGH;\nvoid setup() { Serial.begin(9600); pinMode(2, INPUT_PULLUP); pinMode(3, INPUT_PULLUP); }\nvoid loop() { int now = digitalRead(2); if (now != last && now == LOW) { if (digitalRead(3) == HIGH) n++; else n--; Serial.println(n); } last = now; }', 0.3);
    p.set('enc', { pos: 3 }); p.go(1); p.set('enc', { pos: 1 }); p.go(1);
    expect(p.run.m.serial.out.trim().split(/\s+/)).toEqual(['1', '2', '3', '2', '1']);
  });
  it('says so when an object is used in the wrong way', () => {
    const first = (code: string) => compile(`${code}\nvoid setup() {}\nvoid loop() {}`, 'uno').diags[0]?.msg.en ?? '';
    expect(first('#include <DallasTemperature.h>\nDallasTemperature sensors(2);')).not.toBe('');
    expect(first('#include <Keypad.h>\nKeypad pad(1, 2, 3, 4, 4);')).not.toBe('');
    expect(compile('#include <MFRC522.h>\nMFRC522 r(10, 9);\nvoid setup() { int a = r.uid.sise; }\nvoid loop() {}', 'uno').diags[0].msg.en).toContain('size');
    expect(compile('int a = 1;\nvoid setup() { int b = &a; }\nvoid loop() {}', 'uno').diags).not.toEqual([]);
  });
});

describe('shapes', () => {
  it('gives every leg a grip on the table, inside or beside the part', () => {
    const bad: string[] = [];
    for (const k of KINDS) if (k.id !== 'wire') {
      const v = Object.fromEntries(k.set.map((c) => [c.id, c.init])), s = shapeOf(k.id, v, { table: true, span: (k.span ?? 1) * 2.54 }), [x0, y0, x1, y1] = s.foot;
      expect(s.grips, k.id).toHaveLength(k.legs.length);
      expect(new Set(s.grips.map((g) => g.at.map((n) => n.toFixed(1)).join())).size, k.id).toBe(k.legs.length);
      for (const g of s.grips) { expect(g.at[0] > x0 - 4 && g.at[0] < x1 + 4 && g.at[1] > y0 - 4 && g.at[1] < y1 + 4, `${k.id} ${g.at}`).toBe(true); expect(g.at[2]).toBeGreaterThan(0); expect(Math.hypot(...g.dir)).toBeCloseTo(1); }
      const g = new Solid(1); s.draw(g); const { box, faces } = g.mesh();
      expect(faces, k.id).toBeGreaterThan(50);
      if (!(box.lo[0] > x0 - 2.6 && box.hi[0] < x1 + 2.6 && box.lo[1] > y0 - 2.6 && box.hi[1] < y1 + 2.6)) bad.push(`${k.id} ${box.lo.map(Math.round)} ${box.hi.map(Math.round)} in ${s.foot.map(Math.round)}`);
      if (box.lo[2] < -0.1) bad.push(`${k.id} ${box.lo[2]}`);
    }
    // The footprint keeps other parts away, so it has to cover the drawing, and nothing may sink into the table.
    expect(bad).toEqual([]);
  });
});
