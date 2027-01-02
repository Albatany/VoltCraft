import { describe, expect, it } from 'vitest';
import { loadFigure } from '@/lib/curriculum/figures';
import { FIGURE_IDS } from '@/lib/curriculum/ids';
import { compile } from '@/lib/runtime/compile';
import { KITS, kitBench } from '@/lib/sandbox/kits';
import { exampleFor } from '@/lib/sandbox/python';
import { assemble, TEMPLATES, write } from '@/lib/sandbox/recipes';
import { jobOf, leads, pinsOf } from '../leads';
import { insert, kindsOn, linesOf, pinsOn, snippet } from '../pins';
import { PINMAP } from '../pinmap';

const SKETCH = `#include <Servo.h>
#include <DHT.h>
const int LED = 9;   // 13 is the one on the board
const int LIMIT = 12;
#define BTN 2
const int IR[] = {A1, A2, A3};
Servo gate;
DHT dht(7, DHT22);

void setup() {
  pinMode(LED, OUTPUT);
  pinMode(BTN, INPUT_PULLUP);
  gate.attach(6);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(13, HIGH);
  int v = analogRead(A0);
  int w = analogRead(3);
  gate.write(90);
  float t = dht.readTemperature();
  if (v > LIMIT) digitalWrite(LED, LOW);
  Serial.println("digitalWrite(5, HIGH)");
  for (int i = 0; i < 3; i++) Serial.println(analogRead(IR[i]));
  delay(8);
}`;
const at = (text: string) => SKETCH.split('\n').findIndex((l) => l.includes(text));
const on = (text: string) => pinsOn(SKETCH, at(text), 'uno');

describe('pins in a line of code', () => {
  it('reads numbers, names of the board and names from the sketch', () => {
    expect(on('digitalWrite(13')).toEqual([13]);
    expect(on('analogRead(A0)')).toEqual([14]);
    // On an Uno the 3 in analogRead(3) is A3, and not pin 3.
    expect(on('analogRead(3)')).toEqual([17]);
    expect(on('pinMode(LED')).toEqual([9]);
    expect(on('pinMode(BTN')).toEqual([2]);
    expect(on('digitalWrite(LED, LOW)')).toEqual([9]);
    expect(on('analogRead(IR[i])')).toEqual([15, 16, 17]);
  });
  it('follows a library to the pin it sits on', () => {
    expect(on('gate.attach')).toEqual([6]);
    expect(on('gate.write')).toEqual([6]);
    expect(on('dht.readTemperature')).toEqual([7]);
  });
  it('points at the pin where its name is made, and at nothing else', () => {
    expect(on('const int LED')).toEqual([9]);
    expect(on('const int LIMIT')).toEqual([]);
    expect(on('delay(8)')).toEqual([]);
    expect(on('digitalWrite(5, HIGH)')).toEqual([]);
    expect(pinsOn(SKETCH, 999, 'uno')).toEqual([]);
  });
  it('knows the two wires of the I2C bus, on every chip', () => {
    const oled = 'Adafruit_SSD1306 oled(128, 64, &Wire, -1);\nvoid setup() { oled.begin(SSD1306_SWITCHCAPVCC, 0x3C); }\nvoid loop() { oled.display(); }';
    expect(pinsOn(oled, 2, 'uno')).toEqual([18, 19]);
    expect(pinsOn(oled, 2, 'esp32')).toEqual([8, 9]);
    expect(pinsOn('void setup() { Wire.begin(); }', 0, 'esp32c')).toEqual([21, 22]);
  });
  it('tells two parts on the same bus apart by the name in the line', () => {
    const two = '#include <Wire.h>\nAdafruit_SSD1306 screen(128, 64, &Wire, -1);\nLiquidCrystal_I2C text(0x27, 16, 2);\nvoid loop() {\n  screen.display();\n  text.print(1);\n  Wire.beginTransmission(8);\n  imu.begin();\n}';
    expect([4, 5, 6, 7].map((l) => kindsOn(two, l, 'uno'))).toEqual([['oled'], ['lcd', 'lcd20'], [], ['imu']]);
    expect([4, 5, 6, 7].map((l) => pinsOn(two, l, 'uno'))).toEqual(Array(4).fill([18, 19]));
  });
  it('reads Python for a Raspberry Pi', () => {
    const py = 'from gpiozero import LED, Button\nled = LED(17)   # 27 is the button\nbutton = Button(27)\nled.on()\nbutton.wait_for_press()';
    expect([1, 2, 3, 4].map((l) => pinsOn(py, l, 'rpi'))).toEqual([[17], [27], [17], [27]]);
  });
  it('finds its way back to the lines', () => {
    expect(linesOf(SKETCH, [9], 'uno')).toEqual([at('const int LED'), at('pinMode(LED'), at('digitalWrite(LED, LOW)')]);
    expect(linesOf(SKETCH, [], 'uno')).toEqual([]);
    expect(linesOf('motor.drive(1, 2);\nmotor.stop();', [5], 'uno', { motor: [3, 4, 5] })).toEqual([0, 1]);
  });
});
describe('a first line for a pin', () => {
  it('lands at the end of loop() and tells setup() about it', () => {
    const r = insert('void setup() {\n}\n\nvoid loop() {\n  delay(5);\n}\n', 'uno', 8, 'out')!;
    expect(r.code).toBe('void setup() {\n  pinMode(8, OUTPUT);\n}\n\nvoid loop() {\n  delay(5);\n  digitalWrite(8, HIGH);\n}\n');
    expect(r.code.split('\n')[r.line]).toContain(snippet('uno', 8, 'out'));
  });
  it('asks for the serial port only once, and never repeats a pinMode', () => {
    const r = insert(SKETCH, 'uno', 2, 'pull')!;
    expect(r.code.match(/Serial\.begin/g)).toHaveLength(1);
    expect(r.code.match(/pinMode\(/g)).toHaveLength(2);
    expect(r.code).toContain('Serial.println(digitalRead(2));');
  });
  it('compiles for every kind of use and every chip', () => {
    for (const [chip, pin, analog] of [['uno', 8, 14], ['esp32', 5, 1], ['esp32c', 16, 34], ['esp8266', 14, 17], ['rp2040', 15, 26], ['stm32', 8, 0]] as const) for (const use of ['out', 'dim', 'in', 'pull', 'read'] as const) {
      const r = insert('void setup() {}\nvoid loop() {}', chip, use === 'read' ? analog : chip === 'uno' && use === 'dim' ? 9 : pin, use)!;
      expect(compile(r.code, chip).diags.filter((d) => d.severity === 'error'), `${chip} ${use}\n${r.code}`).toEqual([]);
    }
  });
  it('says no when there is no loop() to put it in', () => expect(insert('int x;', 'uno', 8, 'out')).toBeNull());
});
describe('the map of a device', () => {
  it('has a place on the board for every pin its sketches use', async () => {
    for (const id of FIGURE_IDS) {
      const map = PINMAP[id];
      if (!map || id === 'sandbox') { expect(['sandbox', 'arena']).toContain(id); continue; }
      const f = await loadFigure(id);
      for (const [g, s] of Object.entries(map.pins)) {
        const part = f.board.parts[s.at[0]];
        expect(part, `${id} pin ${g}`).toBeDefined();
        if (s.at[1] !== undefined) expect(part.joints?.[s.at[1]], `${id} pin ${g}`).toBeDefined();
        for (const t of s.to) expect(f.parts[t], `${id} ${t}`).toBeDefined();
      }
      // At least one line of every sketch that talks to hardware leads somewhere.
      const hits = f.sketches.map((k) => k.code.en.split('\n').reduce((n, _, i) => n + pinsOn(k.code.en, i, f.mcu, map.words).filter((g) => map.pins[g]).length, 0));
      expect(Math.max(...hits), id).toBeGreaterThan(0);
    }
  });
});
describe('wires on the table', () => {
  it('lead from every pin of every finished project to the part it was wired for, and back', () => {
    for (const k of KITS) {
      const { parts } = kitBench(k), code = exampleFor(parts, 'en')!.code, seen = new Set<string>();
      for (let g = 0; g < 22; g++) for (const l of leads(parts, [g])) if (l.to) { seen.add(l.to.id); expect(pinsOf(parts, { part: l.to.id }), `${k.id} ${l.to.id}`).toContain(g); }
      for (const p of parts.filter((x) => !['wire', 'res', 'uno', 'supply', 'batt', 'motor', 'diode', 'nmos'].includes(x.kind))) { expect(seen.has(p.id), `${k.id} ${p.id}`).toBe(true); expect(linesOf(code, pinsOf(parts, { part: p.id }), 'uno').length, `${k.id} ${p.id}`).toBeGreaterThan(0); }
    }
  });
  it('agree with what easy mode wrote', () => {
    for (const t of TEMPLATES) { const b = assemble(t.rules)!, code = write(t.rules, 'id'); for (const p of b.parts.filter((x) => ['led', 'sonar', 'servo', 'buzzer', 'dht', 'oled', 'btn'].includes(x.kind))) { const pins = pinsOf(b.parts, { part: p.id }); expect(pins.length, `${t.id} ${p.id}`).toBeGreaterThan(0); expect(linesOf(code, pins, 'uno').length, `${t.id} ${p.id}`).toBeGreaterThan(0); expect(jobOf(p, '')).toBeDefined(); } }
  });
});
