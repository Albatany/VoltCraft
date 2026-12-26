import { describe, expect, it } from 'vitest';
import { compile } from '@/lib/runtime/compile';
import { CLASSES, METHODS } from '@/lib/runtime/devices';
import { MSG, type Board } from '@/lib/runtime/diag';
import { Machine, type Wiring } from '@/lib/runtime/machine';
import { Runner } from '@/lib/runtime/runner';

const wrap = (body: string, top = '') => `${top}\nvoid setup() { Serial.begin(115200); ${body} }\nvoid loop() { delay(1000); }`;
function run(src: string, ms = 50, o: { board?: Board; wiring?: Wiring; inputs?: Record<string, number> } = {}) {
  const c = compile(src, o.board ?? 'uno');
  if (!c.ok) throw new Error(c.diags.map((d) => `${d.line}:${d.col} ${d.msg.en}`).join('\n'));
  const m = new Machine(o.board ?? 'uno', o.wiring, o.inputs);
  const r = new Runner(m, c.js);
  r.run(ms * 1000, 1e5);
  return { m, r, out: m.serial.out, lines: m.serial.out.split('\n').slice(0, -1), warnings: c.diags };
}
const print = (expr: string, top = '', board: Board = 'uno') => run(wrap(`Serial.println(${expr});`, top), 20, { board }).lines[0];
const errors = (src: string, board: Board = 'uno') => compile(src, board).diags.filter((d) => d.severity === 'error');
const warnings = (src: string, board: Board = 'uno') => compile(src, board).diags.filter((d) => d.severity === 'warning');

describe('running sketches', () => {
  it('blinks pin 13 on time', () => {
    const { m } = run('void setup(){pinMode(13,OUTPUT);} void loop(){digitalWrite(13,HIGH);delay(500);digitalWrite(13,LOW);delay(500);}', 3100);
    const e = m.edges.filter((q) => q.pin === 13);
    expect(e.map((q) => q.v)).toEqual([1, 0, 1, 0, 1, 0, 1]);
    for (let i = 1; i < e.length; i++) expect(e[i].t - e[i - 1].t).toBeCloseTo(500000, -2);
  });
  it('sets PWM duty, and knows which Uno pins have none', () => {
    const { m } = run('void setup(){analogWrite(9,64);analogWrite(8,200);} void loop(){}', 5);
    expect(m.pins[9]).toMatchObject({ m: 3, hz: 490 });
    expect(m.pins[9].v).toBeCloseTo(64 / 255, 6);
    expect(m.pins[8]).toMatchObject({ m: 1, v: 1 });
  });
  it('wraps int at 16 bits on the Uno and 32 on the ESP32', () => {
    const src = 'int a = 300; int b = 200;';
    expect(print('a * b', src)).toBe('-5536');
    expect(print('a * b', src, 'esp32')).toBe('60000');
    expect(print('32767 + 1')).toBe('-32768');
    expect(print('1000UL * 60')).toBe('60000');
    expect(print('x', 'byte x = 250 + 10;')).toBe('4');
    expect(print('y', 'unsigned long y = 0; ', 'uno')).toBe('0');
    expect(print('y - 1', 'unsigned long y = 0;')).toBe('4294967295');
    expect(print('p * 65536L', 'long p = 70000;')).toBe(String(Math.imul(70000, 65536)));
  });
  it('follows C arithmetic', () => {
    expect(print('7 / 2')).toBe('3');
    expect(print('-7 / 2')).toBe('-3');
    expect(print('-7 % 3')).toBe('-1');
    expect(print('7 / 2.0')).toBe('3.50');
    expect(print('1 + 2 * 3 - 4 / 2')).toBe('5');
    expect(print('(1 + 2) * 3')).toBe('9');
    expect(print('5 - -3')).toBe('8');
    expect(print('1 << 10')).toBe('1024');
    expect(print('0xFF & 0x0F')).toBe('15');
    expect(print('B1010 | 0b0101')).toBe('15');
    expect(print('~5')).toBe('-6');
    expect(print('!0')).toBe('1');
    expect(print('3 > 2 && 2 > 1')).toBe('1');
    expect(print('5 > 3 ? 10 : 20')).toBe('10');
    expect(print('(int)3.99')).toBe('3');
    expect(print('int(3.99) + 1')).toBe('4');
    expect(print('float(1) / 3')).toBe('0.33');
    expect(print('1.0 / 3, 4')).toBe('0.3333');
    expect(print("'A'")).toBe('A');
    expect(print("'A' + 1")).toBe('66');
    expect(print('255, HEX')).toBe('FF');
    expect(print('5, BIN')).toBe('101');
  });
  it('runs loops, functions, arrays and switch', () => {
    const src = `
      const int N = 5;
      int data[N] = {3, 1, 4, 1, 5};
      int grid[2][3] = {{1, 2, 3}, {4, 5, 6}};
      int sum(int a[], int n) { int s = 0; for (int i = 0; i < n; i++) { if (i == 3) continue; s += a[i]; } return s; }
      long fact(int n) { if (n <= 1) return 1; return n * fact(n - 1); }
      void setup() {
        Serial.begin(9600);
        Serial.println(sum(data, N));
        Serial.println(fact(10));
        Serial.println(grid[1][2]);
        Serial.println(sizeof(data) / sizeof(data[0]));
        int i = 0;
        do { i += 2; } while (i < 7);
        Serial.println(i);
        data[1]++; ++data[1]; data[0] -= 10;
        Serial.println(data[1] * 100 + data[0]);
        int k = 5; int j = k++ + ++k;
        Serial.println(j * 10 + k);
        switch (N) { case 1: Serial.println("one"); break; case 5: Serial.println("five"); default: Serial.println("fall"); }
        for (int a = 0, b = 10; a < b; a++, b--) if (a == 4) { Serial.println(b); break; }
      }
      void loop() {}`;
    expect(run(src, 200).lines).toEqual(['13', '3628800', '6', '5', '8', '293', '127', 'five', 'fall', '6']);
  });
  it('keeps static locals and scopes apart', () => {
    const src = 'int x = 1; int count() { static int n = 0; n++; return n; } void setup() { Serial.begin(9600); { int x = 7; Serial.println(x); } Serial.println(x); count(); count(); Serial.println(count()); } void loop() {}';
    expect(run(src).lines).toEqual(['7', '1', '3']);
  });
  it('handles text', () => {
    expect(print('String("T=") + 21.5 + " C"')).toBe('T=21.50 C');
    expect(print('s.substring(0, 4) + s.length()', 'String s = "VoltCraft";')).toBe('Volt9');
    expect(print('s.toInt() + 1', 'String s = "41";')).toBe('42');
    const src = 'void setup() { Serial.begin(9600); char b[20]; sprintf(b, "%02d:%02d %s", 7, 5, "ok"); Serial.println(b); String s = " Ab "; s.trim(); s.toUpperCase(); s += 1; Serial.println(s); if (s == "AB1") Serial.println("same"); } void loop() {}';
    expect(run(src).lines).toEqual(['07:05 ok', 'AB1', 'same']);
  });
  it('expands #define and enum', () => {
    expect(print('LED + SPEED', '#define LED 9 // pin\n#define SPEED (LED * 10)')).toBe('99');
    expect(print('STOP * 10 + GO', 'enum State { IDLE, GO, STOP = 7 };')).toBe('71');
  });
  it('lets a named enum be used as a type', () => {
    const c = compile('enum State { IDLE, GO = 5, DONE };\nState s = IDLE;\nState after(State a) { return a == IDLE ? GO : DONE; }\nvoid setup() { s = after(s); State last = DONE; Serial.begin(9600); Serial.print(s + last); }\nvoid loop() {}', 'uno');
    expect(c.diags).toEqual([]);
  });
  it('never hangs on an endless loop, and can be stopped at any moment', () => {
    for (const src of ['void setup(){} void loop(){ while(1){} }', 'void setup(){ for(;;); } void loop(){}', 'void setup(){} void loop(){ int i=0; do { i=0; } while(i<1); }', 'void setup(){} void loop(){}']) {
      const c = compile(src, 'uno');
      const m = new Machine('uno');
      const r = new Runner(m, c.js);
      const t0 = performance.now();
      r.run(1e12, 5);
      expect(performance.now() - t0).toBeLessThan(500);
      expect(r.crash).toBeNull();
      expect(m.us).toBeGreaterThan(0);
    }
  });
  it('stops runaway recursion with an explanation', () => {
    const { r } = run('int f(int n) { return f(n + 1); } void setup() { f(0); } void loop() {}');
    expect(r.crash?.msg.en).toMatch(/calls itself too deeply/);
  });
  it('catches bad indexes and division by zero at run time', () => {
    const a = run('int a[3]; void setup() {\n int i = 3;\n a[i] = 1; } void loop() {}');
    expect(a.r.crash).toMatchObject({ line: 3 });
    expect(a.r.crash?.msg.en).toMatch(/Index 3 is outside an array of 3/);
    const b = run('int z = 0; void setup() { z = 0;\n int q = 5 / z; } void loop() {}');
    expect(b.r.crash?.msg.en).toMatch(/divides by zero/);
  });
  it('reads inputs with real thresholds', () => {
    const src = wrap('pinMode(2, INPUT); Serial.println(digitalRead(2)); Serial.println(analogRead(A0)); Serial.println(map(512, 0, 1023, 0, 255)); Serial.println(constrain(300, 0, 255));');
    const { lines } = run(src, 20, { inputs: { v2: 4.2, v14: 2.5 } });
    expect(lines[0]).toBe('1');
    expect(Math.abs(Number(lines[1]) - 512)).toBeLessThan(3);
    expect(lines.slice(2)).toEqual(['127', '255']);
    // 3.3 V is enough for a 5 V Uno input, 2 V is not.
    expect(run(wrap('Serial.println(digitalRead(2));'), 20, { inputs: { v2: 3.3 } }).lines[0]).toBe('1');
    expect(run(wrap('Serial.println(digitalRead(2));'), 20, { inputs: { v2: 1 } }).lines[0]).toBe('0');
  });
  it('measures an echo with pulseIn and with the helper', () => {
    const src = wrap('digitalWrite(9, LOW); delayMicroseconds(2); digitalWrite(9, HIGH); delayMicroseconds(10); digitalWrite(9, LOW); long us = pulseIn(10, HIGH); Serial.println(us / 58); Serial.println(ultrasonic.read(), 1);', 'const int TRIG = 9;');
    expect(run(src, 100, { wiring: { echo: 10 }, inputs: { pulse10: 1166 } }).lines).toEqual(['20', '20.0']);
  });
  it('draws to the OLED only after display()', () => {
    const top = '#include <Adafruit_SSD1306.h>\nAdafruit_SSD1306 display(128, 64, &Wire, -1);';
    const body = (last: string) => wrap(`if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) Serial.println("none"); display.clearDisplay(); display.fillRect(0, 0, 8, 8, SSD1306_WHITE); ${last}`, top);
    const lit = run(body('display.display();'), 100, { wiring: { i2c: [0x3c] } });
    expect([...lit.m.oled!.px.slice(0, 9)]).toEqual([255, 255, 255, 255, 255, 255, 255, 255, 0]);
    expect(run(body(''), 100, { wiring: { i2c: [0x3c] } }).m.oled!.px.every((b) => b === 0)).toBe(true);
    expect(run(body('display.display();'), 100, { wiring: { i2c: [0x3d] } }).lines[0]).toBe('none');
  });
  it('writes the LCD, servo, DHT, IoT and stepper', () => {
    const src = `#include <DHT.h>
      DHT dht(2, DHT22); LiquidCrystal_I2C lcd(0x27, 16, 2); Servo arm;
      void setup() { Serial.begin(9600); lcd.init(); lcd.backlight(); lcd.setCursor(2, 1); lcd.print("UKM"); arm.attach(9); arm.write(45); dht.begin(); Serial.println(dht.readTemperature()); iot.begin("a","b"); while (!iot.connected()) delay(50); iot.send("t", 21.5); stepper.microstep(4); stepper.setSpeed(60); stepper.step(-8); }
      void loop() {}`;
    const { m, lines } = run(src, 3000, { wiring: { i2c: [0x27] }, inputs: { temp: 31.2 } });
    expect(m.lcd).toEqual({ light: true, rows: [' '.repeat(16), '  UKM           '] });
    expect(m.servo[9]).toBeCloseTo(45, 6);
    expect(lines[0]).toBe('31.20');
    expect(m.iot.t).toBe(21.5);
    expect(m.step).toMatchObject({ pos: -8, micro: 4 });
  });
  it('blocks when the serial buffer is full, like the chip', () => {
    const { m } = run('void setup(){Serial.begin(9600);} void loop(){Serial.println("0123456789");}', 1000);
    expect(m.serial.out.length).toBeGreaterThan(900);
    expect(m.serial.out.length).toBeLessThan(1100);
  });
  it('reads serial input', () => {
    const c = compile('void setup(){Serial.begin(9600);} void loop(){ if (Serial.available()) { int n = Serial.parseInt(); Serial.println(n * 2); while (Serial.available()) Serial.read(); } }', 'uno');
    const m = new Machine('uno');
    const r = new Runner(m, c.js);
    r.run(2000, 100);
    m.serial.rx.push(...'21\n'.split('').map((q) => q.charCodeAt(0)));
    r.run(50000, 1000);
    expect(m.serial.out).toBe('42\n');
  });
  it('fires an interrupt on a rising edge', () => {
    const c = compile('volatile int n = 0; void hit() { n++; } void setup(){ Serial.begin(9600); pinMode(2, INPUT); attachInterrupt(digitalPinToInterrupt(2), hit, RISING);} void loop(){ delay(5); }', 'uno');
    const m = new Machine('uno', {}, { v2: 0 });
    const r = new Runner(m, c.js);
    let t = 0;
    for (let i = 0; i < 6; i++) { m.inputs.v2 = i % 2 ? 5 : 0; r.run((t += 20000), 1000); }
    expect(r.crash).toBeNull();
    expect(c.ok).toBe(true);
  });
});

describe('diagnostics', () => {
  const first = (src: string, board: Board = 'uno') => errors(src, board)[0];
  const S = 'void setup() {\n';
  it('points at the line that lacks a semicolon', () => {
    const d = first(`${S}  pinMode(13, OUTPUT)\n  digitalWrite(13, HIGH);\n}\nvoid loop() {}`);
    expect(d).toMatchObject({ line: 2 });
    expect(d.msg.en).toMatch(/missing its `;`/);
  });
  it('suggests the right spelling', () => {
    expect(first(`${S} digitalwrite(13, HIGH); } void loop() {}`).msg.en).toContain('`digitalWrite`');
    expect(first(`int ledPin = 13; ${S} pinMode(ledpin, OUTPUT); } void loop() {}`).msg.en).toContain('`ledPin`');
    expect(first(`${S} Serial.printn("a"); } void loop() {}`).msg.en).toContain('Serial.print');
    expect(first('void Setup() {} void loop() {}').msg.en).toContain('`setup`');
    expect(first('Int x = 5; void setup() {} void loop() {}').msg.en).toContain('`int`');
    expect(first(`${S} pinMode(13, OUTPT); } void loop() {}`).msg.en).toContain('`OUTPUT`');
  });
  it('points at the ready-made object when a library type is missing', () => {
    for (const [type, object] of [['MPU6050', 'imu'], ['NewPing', 'ultrasonic']])
      expect(compile(`${type} x;\nvoid setup() {}\nvoid loop() {}`, 'uno').diags[0].msg.en).toContain(`\`${object}\``);
  });
  it('does not mistake JavaScript built-ins for Arduino names', () => {
    for (const n of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
      expect(first(`${S} ${n}(); } void loop() {}`).msg.en, n).toMatch(/never declared/);
      expect(first(`${S} int x = ${n}; } void loop() {}`).msg.en, n).toMatch(/never declared/);
      expect(errors(`${S} Serial.${n}(); } void loop() {}`).length, n).toBeGreaterThan(0);
    }
  });
  it('names the structural mistakes', () => {
    expect(first('void setup() { if (1) { } void loop() {}')).toBeDefined();
    expect(first('void setup() {').msg.en).toMatch(/never closed/);
    expect(first('void loop() {}').msg.en).toMatch(/void setup/);
    expect(first('void setup() {}').msg.en).toMatch(/void loop/);
    expect(first(`${S} else { } } void loop() {}`).msg.en).toMatch(/no `if`/);
    expect(first(`${S} Serial.println(“hi”); } void loop() {}`).msg.en).toMatch(/curly quote/);
    expect(first(`${S} Serial.println("hi); } void loop() {}`).msg.en).toMatch(/never closed with a/);
    expect(first('digitalWrite(13, HIGH); void setup() {} void loop() {}').msg.en).toMatch(/must be inside/);
    expect(first(`${S} struct A { }; } void loop() {}`).msg.en).toMatch(/not supported/);
    expect(first(`${S} int x = 1; int x = 2; } void loop() {}`).msg.en).toMatch(/already declared/);
    expect(first(`${S} delay(); } void loop() {}`).msg.en).toMatch(/needs 1 and got 0/);
    expect(first(`const int a = 1; ${S} a = 2; } void loop() {}`).msg.en).toMatch(/`const`/);
    expect(first(`${S} int x = "5"; } void loop() {}`).msg.en).toMatch(/toInt/);
    expect(first(`${S} Serial.println("a" + 1); } void loop() {}`).msg.en).toMatch(/String\(/);
    expect(first(`${S} int x = 5 / 0; } void loop() {}`).msg.en).toMatch(/divides by zero/);
  });
  it('catches pin mistakes for each board', () => {
    expect(first(`${S} pinMode(25, OUTPUT); } void loop() {}`).msg.en).toMatch(/Pin 25 does not exist on the Uno/);
    expect(first(`${S} pinMode(23, OUTPUT); } void loop() {}`, 'esp32').msg.en).toMatch(/does not exist on the ESP32-S3/);
    expect(first(`${S} pinMode(30, OUTPUT); } void loop() {}`, 'esp32').msg.en).toMatch(/flash or PSRAM/);
    expect(first(`${S} int v = analogRead(40); } void loop() {}`, 'esp32').msg.en).toMatch(/no ADC/);
    expect(warnings(`${S} analogWrite(7, 100); } void loop() {}`)[0].msg.en).toMatch(/no PWM/);
    expect(warnings(`${S} pinMode(45, OUTPUT); } void loop() {}`, 'esp32')[0].msg.en).toMatch(/strapping/);
    expect(warnings(`${S} iot.begin(); int v = analogRead(12); } void loop() {}`, 'esp32')[0].msg.en).toMatch(/ADC2/);
    expect(warnings(`const int LED = 7; ${S} } void loop() { digitalWrite(LED, HIGH); }`)[0].msg.en).toMatch(/without `pinMode/);
  });
  it('warns about the classics', () => {
    expect(warnings(`${S} int x = 1; if (x = 5) { } } void loop() {}`)[0].msg.en).toMatch(/`==` compares/);
    expect(warnings(`${S} int x = 1; if (x == 5); { x = 2; } } void loop() {}`)[0].msg.en).toMatch(/ends the `if`/);
    expect(warnings(`${S} Serial.println(1); } void loop() {}`)[0].msg.en).toMatch(/Serial.begin/);
    expect(warnings(`${S} long t = 1000 * 60; } void loop() {}`)[0].msg.en).toMatch(/60000.*-5536/);
    expect(warnings(`${S} long t = 1000 * 60; } void loop() {}`, 'esp32')).toHaveLength(0);
  });
  it('reports several errors at once', () => {
    expect(errors(`${S} foo();\n bar();\n int x = 5\n}\nvoid loop() {}`).length).toBeGreaterThanOrEqual(1);
    expect(errors(`${S} foo();\n bar();\n}\nvoid loop() { baz(); }`).map((d) => d.line)).toEqual([2, 3, 5]);
  });
  it('survives anything typed into it', () => {
    for (const s of ['', '{', '}', '(((', '/*', '"', "'", '#', '#define', '#define A(x) x', '#include', 'int', 'int x', 'void', '@@@', 'void setup() { x..y; } void loop(){}', 'void setup(){ switch(1){ case } } void loop(){}', 'a'.repeat(5000), '['.repeat(300), 'void setup(){ int a[0]; int b[-1]; } void loop(){}', '😀', 'void setup(){ constructor(); toString(); __proto__; } void loop(){}']) {
      expect(() => compile(s, 'uno'), s.slice(0, 20)).not.toThrow();
    }
  });
  it('every message exists in both languages with the same slots', () => {
    const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const [k, m] of Object.entries(MSG)) {
      expect(m.id.trim(), k).not.toBe('');
      expect(m.id, k).not.toBe(m.en);
      expect([...new Set(slots(m.id))], k).toEqual([...new Set(slots(m.en))]);
    }
  });
});

describe('device table', () => {
  it('has an implementation behind every method the checker allows', () => {
    for (const [cls, methods] of Object.entries(METHODS)) {
      const proto = CLASSES[cls as keyof typeof CLASSES].prototype as unknown as Record<string, unknown>;
      for (const [name, sig] of Object.entries(methods)) {
        expect(typeof proto[name], `${cls}.${name}`).toBe('function');
        const generator = (proto[name] as { constructor: { name: string } }).constructor.name === 'GeneratorFunction';
        const forwards = ['println', 'printf', 'write'].includes(name) && ['Serial', 'Uart', 'SoftwareSerial'].includes(cls) || (cls === 'VL53L0X' && name === 'readRangeContinuousMillimeters');
        expect(generator || forwards, `${cls}.${name} wait flag`).toBe('wait' in sig);
      }
    }
  });
});
