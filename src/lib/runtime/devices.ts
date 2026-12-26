import { G_CLASSES, G_CTOR, G_FIELDS, G_METHODS, G_OBJECTS } from './gadgets';
import { Gfx } from './gfx';
import type { Machine } from './machine';
import { SerialPort } from './port';
import { clamp, f, w, type Sig, type Ty, type Wait } from './sig';

export type { Sig, Ty } from './sig';

export const METHODS = {
  Serial: {
    begin: f('n?n'), end: f(''), print: w('t'), println: w('?t'), printf: w('s*'), write: w('v'), available: f('', 'i16'), read: f('', 'i16'), peek: f('', 'i16'),
    readString: w('', 'str'), readStringUntil: w('n', 'str'), parseInt: w('', 'i32'), parseFloat: w('', 'f32'), flush: w(''), setTimeout: f('n'),
  },
  Servo: { attach: f('p?nn', 'u8'), write: f('n?n'), writeMicroseconds: f('n'), read: f('', 'i16'), attached: f('', 'bool'), detach: f('') },
  Adafruit_SSD1306: {
    begin: f('?nnnn', 'bool'), display: f(''), clearDisplay: f(''), setTextSize: f('n?n'), setTextColor: f('n?n'), setCursor: f('nn'), setTextWrap: f('n'),
    print: f('t'), println: f('?t'), printf: f('s*'), drawPixel: f('nnn'), drawLine: f('nnnnn'), drawFastHLine: f('nnnn'), drawFastVLine: f('nnnn'),
    drawRect: f('nnnnn'), fillRect: f('nnnnn'), drawCircle: f('nnnn'), fillCircle: f('nnnn'), drawRoundRect: f('nnnnnn'), fillRoundRect: f('nnnnnn'),
    drawTriangle: f('nnnnnnn'), fillTriangle: f('nnnnnnn'), fillScreen: f('n'), invertDisplay: f('n'), dim: f('n'), width: f('', 'i16'), height: f('', 'i16'),
  },
  LiquidCrystal_I2C: { init: f(''), begin: f('?nn'), clear: f(''), home: f(''), setCursor: f('nn'), print: f('t'), printf: f('s*'), write: f('v'), backlight: f(''), noBacklight: f('') },
  DHT: { begin: f(''), readTemperature: f('?n', 'f32'), readHumidity: f('', 'f32') },
  Sonar: { read: w('', 'f32'), ping: w('', 'u32') },
  Motor: { drive: f('nn'), left: f('n'), right: f('n'), stop: f(''), brake: f('') },
  Relay: { on: f(''), off: f(''), toggle: f(''), write: f('n'), state: f('', 'bool') },
  Iot: { begin: f('?ss'), connected: f('', 'bool'), send: f('sv'), read: f('s', 'f32') },
  OneWire: { reset: f('', 'u8') },
  DallasTemperature: {
    begin: f(''), requestTemperatures: w(''), getTempCByIndex: f('n', 'f32'), getTempFByIndex: f('n', 'f32'), getDeviceCount: f('', 'u8'), setResolution: f('n'), setWaitForConversion: f('n'),
  },
  Adafruit_BMP280: { begin: f('?nn', 'bool'), readTemperature: f('', 'f32'), readPressure: f('', 'f32'), readAltitude: f('?n', 'f32') },
  Keypad: { getKey: f('', 'i8'), waitForKey: w('', 'i8'), isPressed: f('n', 'bool'), setDebounceTime: f('n'), setHoldTime: f('n') },
  MFRC522: { PCD_Init: f(''), PICC_IsNewCardPresent: f('', 'bool'), PICC_ReadCardSerial: f('', 'bool'), PICC_HaltA: f(''), PCD_StopCrypto1: f(''), PCD_DumpVersionToSerial: f('') },
  Uid: {},
  IrReceiver: { begin: f('p?n'), decode: f('', 'bool'), resume: f(''), start: f(''), stop: f('') },
  IrData: {},
  Spi: { begin: f('?nnnn'), end: f('') },
  TM1637Display: { setBrightness: f('n?n'), clear: f(''), showNumberDec: f('n?nnn'), showNumberDecEx: f('nn?nnn'), setSegments: f('A?nn'), encodeDigit: f('n', 'u8') },
  LedControl: { shutdown: f('nn'), setIntensity: f('nn'), clearDisplay: f('n'), setLed: f('nnnn'), setRow: f('nnn'), setColumn: f('nnn'), setScanLimit: f('nn'), getDeviceCount: f('', 'u8') },
  Stepper: { microstep: f('n'), setSpeed: f('n'), step: w('n'), position: f('', 'i32'), enable: f('n') },
  Imu: {
    begin: f('', 'bool'), calibrate: w(''), accelX: f('', 'f32'), accelY: f('', 'f32'), accelZ: f('', 'f32'), gyroX: f('', 'f32'), gyroY: f('', 'f32'), gyroZ: f('', 'f32'),
    pitch: f('', 'f32'), roll: f('', 'f32'), temperature: f('', 'f32'),
  },
  Robot: { drive: f('nn'), stop: f(''), sensor: f('n', 'i16'), line: f('', 'f32'), onLine: f('', 'bool'), distance: f('?n', 'f32'), heading: f('', 'f32'), speed: f('', 'f32'), lap: f('', 'i16') },
  Adafruit_PWMServoDriver: { begin: f(''), setPWMFreq: f('n'), setOscillatorFrequency: f('n'), setPWM: f('nnn'), writeMicroseconds: f('nn') },
  Adafruit_NeoPixel: { begin: f(''), show: f(''), clear: f(''), setBrightness: f('n'), setPixelColor: f('nn?nn'), Color: f('nnn', 'u32'), fill: f('?nnn'), numPixels: f('', 'u16') },
  Wire: { begin: f('?nn'), setSDA: f('p'), setSCL: f('p'), setClock: f('n'), beginTransmission: f('n'), write: f('n', 'u8'), endTransmission: f('?n', 'u8'), requestFrom: f('nn?n', 'u8'), available: f('', 'i16'), read: f('', 'i16') },
  ...G_METHODS,
  WiFi: { begin: f('?ss'), mode: f('n'), status: f('', 'i16'), localIP: f('', 'str'), RSSI: f('', 'i16'), disconnect: f('') },
} as const satisfies Record<string, Record<string, Sig>>;
export type ClassName = keyof typeof METHODS;

/** Values a library keeps in the open, such as `rfid.uid.size`. */
export const FIELDS: Partial<Record<ClassName, Record<string, { ty?: Ty; dims?: number; obj?: ClassName }>>> = {
  MFRC522: { uid: { obj: 'Uid' } }, Uid: { size: { ty: 'u8' }, uidByte: { ty: 'u8', dims: 1 }, sak: { ty: 'u8' } },
  IrReceiver: { decodedIRData: { obj: 'IrData' } }, IrData: { command: { ty: 'u16' }, address: { ty: 'u16' }, decodedRawData: { ty: 'u32' }, flags: { ty: 'u8' }, protocol: { ty: 'u8' } },
  ...G_FIELDS,
};
/** Objects a sketch can use without declaring them. */
export const OBJECTS: Record<string, ClassName> = {
  Serial: 'Serial', servo: 'Servo', oled: 'Adafruit_SSD1306', display: 'Adafruit_SSD1306', lcd: 'LiquidCrystal_I2C', dht: 'DHT', ultrasonic: 'Sonar',
  motor: 'Motor', relay: 'Relay', iot: 'Iot', stepper: 'Stepper', imu: 'Imu', robot: 'Robot', pwm: 'Adafruit_PWMServoDriver', rgb: 'Adafruit_NeoPixel', Wire: 'Wire', WiFi: 'WiFi', SPI: 'Spi', IrReceiver: 'IrReceiver', ...G_OBJECTS,
};
/** Constructor arguments a declaration may take. */
export const CTOR: Partial<Record<ClassName, string>> = {
  Servo: '', DHT: 'pn', Adafruit_SSD1306: '?nnvn', LiquidCrystal_I2C: 'nnn', Adafruit_PWMServoDriver: '?n', Adafruit_NeoPixel: 'np?n',
  OneWire: 'p', DallasTemperature: 'o', Adafruit_BMP280: '?o', Keypad: 'AAAnn', MFRC522: 'pp', TM1637Display: 'pp?n', LedControl: 'ppp?n', Stepper: 'npp?pp', ...G_CTOR,
};


class Servo {
  private pin = -1;
  private us = 1500;
  private lo = 500;
  private hi = 2400;
  constructor(private m: Machine) {}
  attach(pin: number, lo = 500, hi = 2400) { this.pin = pin; this.lo = lo; this.hi = hi; this.m.mode(pin, 1); this.push(); return 1; }
  /** `write(angle)`, or `write(channel, angle)` on a PCA9685 board. */
  write(a: number, b?: number) {
    if (b !== undefined) { this.m.servo[a] = clamp(b, 0, 180); return; }
    this.us = this.lo + (clamp(a, 0, 180) / 180) * (this.hi - this.lo);
    if (this.pin < 0) this.pin = this.m.wiring.servo ?? 9;
    this.push();
  }
  writeMicroseconds(us: number) { this.us = clamp(us, 500, 2500); this.push(); }
  private push() { if (this.pin >= 0) { this.m.servo[this.pin] = this.angle(); this.m.wave(this.pin, this.us / 20000, 50); } }
  private angle() { return ((this.us - this.lo) / (this.hi - this.lo)) * 180; }
  read() { return Math.round(this.angle()); }
  attached() { return this.pin >= 0 ? 1 : 0; }
  detach() { if (this.pin >= 0) { this.m.wave(this.pin, 0, 0); delete this.m.servo[this.pin]; } this.pin = -1; }
}

class Oled extends Gfx {
  private buf = new Uint8Array(1024);
  private address = 0x3c;
  constructor(private m: Machine) { super(128, 64); }
  begin(_vcc = 2, address = 0x3c) {
    this.address = address;
    const ok = this.m.ack(address);
    if (ok) this.m.oled = { on: true, invert: false, px: new Uint8Array(1024) };
    return ok ? 1 : 0;
  }
  display() {
    this.m.us += 23000; // 1 KB over I2C at 400 kHz
    if (this.m.ack(this.address)) {
      this.m.oled ??= { on: false, invert: false, px: new Uint8Array(1024) };
      this.m.oled = { ...this.m.oled, px: this.buf.slice() };
    }
  }
  clearDisplay() { this.buf.fill(0); }
  fillScreen(c: number) { this.buf.fill(c ? 255 : 0); }
  invertDisplay(i: number) { if (this.m.oled) this.m.oled = { ...this.m.oled, invert: !!i }; }
  dim() {}
  drawPixel(x: number, y: number, c: number) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = x + (y >> 3) * this.w;
    const b = 1 << (y & 7);
    this.buf[i] = c === 2 ? this.buf[i] ^ b : c ? this.buf[i] | b : this.buf[i] & ~b;
  }
}

class Lcd {
  private x = 0;
  private y = 0;
  constructor(private m: Machine, private address = 0x27, private cols = 16, private rows = 2) {}
  init() {
    if (!this.m.ack(this.address)) return;
    this.m.lcd = { light: false, rows: Array.from({ length: this.rows }, () => ' '.repeat(this.cols)) };
    this.x = this.y = 0;
  }
  begin() { this.init(); }
  clear() { if (this.m.lcd) this.m.lcd.rows = this.m.lcd.rows.map(() => ' '.repeat(this.cols)); this.home(); this.m.us += 2000; }
  home() { this.x = this.y = 0; }
  setCursor(x: number, y: number) { this.x = x; this.y = clamp(y, 0, this.rows - 1); }
  print(s: string) {
    const l = this.m.lcd;
    if (!l) return;
    for (const ch of s) {
      const r = l.rows[this.y];
      if (this.x >= 0 && this.x < this.cols) l.rows[this.y] = r.slice(0, this.x) + ch + r.slice(this.x + 1);
      this.x++;
      this.m.us += 100;
    }
  }
  printf(s: string) { this.print(s); }
  write(v: number | string) { this.print(typeof v === 'number' ? String.fromCharCode(v & 255) : v); }
  backlight() { if (this.m.lcd) this.m.lcd.light = true; }
  noBacklight() { if (this.m.lcd) this.m.lcd.light = false; }
}

/** What a sketch makes of a DHT sensor when it asks for the wrong kind: the same bytes, read by the other rule. */
const mixUp = (v: number, sensor: number) => (sensor === 11 ? Math.trunc(v) * 25.6 : Math.trunc((v * 10) / 256));
class Dht {
  private last = -1e9;
  private t = NaN;
  private h = NaN;
  constructor(private m: Machine, private pin = -1, private kind = 22) {}
  begin() {}
  private sample() {
    // A DHT11 has a new number every second, a DHT22 every two.
    if (this.m.us - this.last < (this.kind === 11 ? 1e6 : 2e6)) return;
    this.last = this.m.us;
    this.m.us += 5000;
    const { inputs: q } = this.m, own = this.pin >= 0 && q.dhts === 1, dead = own ? q[`dk${this.pin}`] === undefined : q.dht === 0, sensor = (own ? q[`dk${this.pin}`] : 0) || this.kind;
    const read = (v: number) => { const seen = sensor === 11 ? Math.round(v) : Math.round(v * 10) / 10; return dead ? NaN : sensor === this.kind ? seen : mixUp(seen, sensor); };
    this.t = read((own ? q[`dt${this.pin}`] : q.temp) ?? 25);
    this.h = read((own ? q[`dh${this.pin}`] : q.hum) ?? 60);
  }
  readTemperature(fahrenheit = 0) { this.sample(); return fahrenheit ? this.t * 1.8 + 32 : this.t; }
  readHumidity() { this.sample(); return this.h; }
}

class Sonar {
  constructor(private m: Machine) {}
  *ping(): Wait<number> { return yield* this.m.pulse(this.m.wiring.echo ?? -1); }
  *read(): Wait<number> { return (yield* this.ping()) / 58.3; }
}

class Motor {
  constructor(private m: Machine) {}
  drive(l: number, r: number) { this.m.setMotor([clamp(l, -255, 255), clamp(r, -255, 255)], false); }
  left(v: number) { this.drive(v, this.m.motor?.[1] ?? 0); }
  right(v: number) { this.drive(this.m.motor?.[0] ?? 0, v); }
  stop() { this.m.setMotor([0, 0], false); }
  brake() { this.m.setMotor([0, 0], true); }
}
class Relay {
  constructor(private m: Machine) {}
  write(v: number) { this.m.relay = !!v; if (this.m.wiring.relay !== undefined) { this.m.mode(this.m.wiring.relay, 1); this.m.digitalWrite(this.m.wiring.relay, v ? 1 : 0); } }
  on() { this.write(1); }
  off() { this.write(0); }
  toggle() { this.write(this.m.relay ? 0 : 1); }
  state() { return this.m.relay ? 1 : 0; }
}
class Iot {
  constructor(private m: Machine) {}
  begin() { this.m.wifiAt = this.m.us + 1.2e6; }
  connected() { return this.m.online() ? 1 : 0; }
  send(key: string, v: number | string) { if (this.m.online()) { this.m.iot[key] = v; this.m.us += 2000; } }
  read(key: string) { return this.m.online() ? Number(this.m.inputs[`iot:${key}`] ?? 0) : 0; }
}
class Stepper {
  private rpm = 60;
  private phase = 0;
  private readonly coils: number[];
  /** Without pins it is the driver on the stepper figure. With four it runs the coils itself, like the Arduino library. */
  constructor(private m: Machine, private steps = 200, ...coils: number[]) { this.coils = coils.length === 4 ? coils : []; this.coils.forEach((p) => m.pinMode(p, 1)); }
  microstep(n: number) { this.m.step.micro = [1, 2, 4, 8, 16].includes(n) ? n : 1; }
  setSpeed(rpm: number) { this.rpm = clamp(Math.abs(rpm), 1, 600); }
  enable(on: number) { this.m.step.on = !!on; }
  position() { return this.m.step.pos; }
  *step(n: number): Wait {
    const each = 60e6 / (this.rpm * this.steps * this.m.step.micro);
    for (let i = 0; i < Math.abs(n); i++) {
      this.m.us += each;
      if (this.coils.length) { this.phase = (this.phase + Math.sign(n) + 4) % 4; COILS[this.phase].forEach((on, k) => this.m.digitalWrite(this.coils[k], on)); } else this.m.step.pos += Math.sign(n);
      yield;
    }
  }
}
/** Pairs of coils the Arduino library powers in turn. */
const COILS = [[1, 0, 1, 0], [0, 1, 1, 0], [0, 1, 0, 1], [1, 0, 0, 1]] as const;
class OneWire {
  constructor(private m: Machine, readonly pin: number) {}
  /** What hangs on the wire, or NaN when nothing answers. */
  get value() { return this.m.inputs[`ow${this.pin}`] ?? NaN; }
  reset() { this.m.us += 960; return Number.isNaN(this.value) ? 0 : 1; }
}
class Dallas {
  private seen = 85;
  private bits = 12;
  constructor(private m: Machine, private bus: OneWire) {}
  begin() {}
  setWaitForConversion() {}
  setResolution(bits: number) { this.bits = clamp(bits, 9, 12); }
  getDeviceCount() { return Number.isNaN(this.bus.value) ? 0 : 1; }
  /** Twelve bits take the sensor 750 ms. */
  *requestTemperatures(): Wait { this.m.us += 750e3 / 2 ** (12 - this.bits); yield; const q = 16 / 2 ** (12 - this.bits); this.seen = Math.round(this.bus.value * q) / q; }
  getTempCByIndex(i: number) { return i !== 0 || Number.isNaN(this.bus.value) || Number.isNaN(this.seen) ? -127 : this.seen; }
  getTempFByIndex(i: number) { return this.getTempCByIndex(i) * 1.8 + 32; }
}
class Bmp280 {
  private at = 0x77;
  constructor(private m: Machine) {}
  begin(address = 0x77) { this.at = address; return this.m.ack(address) ? 1 : 0; }
  private get ok() { this.m.us += 300; return this.m.ack(this.at); }
  readTemperature() { return this.ok ? (this.m.inputs.bt ?? 25) + this.m.noise() * 0.02 : NaN; }
  readPressure() { return this.ok ? (this.m.inputs.bp ?? 101325) + this.m.noise() * 3 : NaN; }
  readAltitude(sea = 1013.25) { return 44330 * (1 - (this.readPressure() / 100 / sea) ** 0.1903); }
}
class Keypad {
  private held = 0;
  constructor(private m: Machine, private keys: number[][], private rows: number[], private cols: number[]) {}
  private now(): number {
    const k = this.m.inputs.key ?? -1;
    this.m.us += 300;
    if (k < 0) return 0;
    const [r, c] = [this.rows.indexOf(this.m.inputs[`kR${(k >> 2) + 1}`]), this.cols.indexOf(this.m.inputs[`kC${(k & 3) + 1}`])];
    return r < 0 || c < 0 ? 0 : (this.keys[r]?.[c] ?? 0);
  }
  /** The key once, at the moment it goes down. */
  getKey() { const k = this.now(), first = k !== this.held; this.held = k; return first ? k : 0; }
  *waitForKey(): Wait<number> { for (;;) { const k = this.getKey(); if (k) return k; this.m.us += 10000; yield; } }
  isPressed(k: number) { return this.now() === k ? 1 : 0; }
  setDebounceTime() {}
  setHoldTime() {}
}
/** Numbers of the two cards that lie next to the reader. */
const CARDS = [[], [0x93, 0x5a, 0xc7, 0x1b], [0x2d, 0xe4, 0x81, 0x06]];
class Rfid {
  uid = { size: 0, uidByte: [0, 0, 0, 0], sak: 8 };
  private asleep = 0;
  constructor(private m: Machine, private ss: number) {}
  PCD_Init() { this.m.us += 50000; }
  PCD_StopCrypto1() {}
  PCD_DumpVersionToSerial() {}
  private get card() { const c = this.m.inputs.ss === this.ss ? (this.m.inputs.card ?? 0) : 0; if (c !== this.asleep) this.asleep = 0; return c; }
  PICC_IsNewCardPresent() { this.m.us += 4000; const c = this.card; return c && c !== this.asleep ? 1 : 0; }
  PICC_ReadCardSerial() { this.m.us += 4000; const c = this.card; if (!c) return 0; this.uid = { size: 4, uidByte: [...CARDS[c]], sak: 8 }; return 1; }
  /** The card stays quiet until it leaves the reader and comes back. */
  PICC_HaltA() { this.asleep = this.card; }
}
class Infrared {
  decodedIRData = { command: 0, address: 0, decodedRawData: 0, flags: 0, protocol: 8 };
  private pin = -1;
  private last = 0;
  private at = 0;
  constructor(private m: Machine) {}
  begin(pin: number) { this.pin = pin; }
  start() {} stop() {} resume() {}
  decode() {
    const v = this.m.inputs[`ir${this.pin}`] ?? 0, again = v === this.last;
    this.last = v;
    // A held button repeats itself every 110 ms.
    if (!v || (again && this.m.us - this.at < 110e3)) return 0;
    this.at = this.m.us;
    const c = v - 1;
    this.decodedIRData = { command: c, address: 0, decodedRawData: (((~c & 255) << 24) | (c << 16) | 0xff00) >>> 0, flags: again ? 1 : 0, protocol: 8 };
    return 1;
  }
}
class Spi { begin() {} end() {} }
/** Seven bars per digit, bit 0 on top, then clockwise, the middle one last. */
const BARS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f, 0x77, 0x7c, 0x39, 0x5e, 0x79, 0x71];
class Digits {
  private seg = [0, 0, 0, 0];
  private lit = false;
  constructor(private m: Machine, private clk: number, private dio: number) {}
  /** Like the real library, nothing shows until the brightness has been set. */
  setBrightness(_level: number, on = 1) { this.lit = !!on; this.push(); }
  clear() { this.seg = [0, 0, 0, 0]; this.push(); }
  encodeDigit(d: number) { return BARS[d & 15]; }
  setSegments(s: number[], n = 4, at = 0) { for (let i = 0; i < n; i++) if (at + i < 4) this.seg[at + i] = s[i] ?? 0; this.push(); }
  showNumberDec(v: number, zeros = 0, n = 4, at = 0) { this.showNumberDecEx(v, 0, zeros, n, at); }
  showNumberDecEx(v: number, dots = 0, zeros = 0, n = 4, at = 0) {
    const out = Array<number>(n).fill(0);
    let left = Math.abs(Math.trunc(v)), i = n - 1;
    do { out[i--] = BARS[left % 10]; left = Math.floor(left / 10); } while (left && i >= 0);
    if (v < 0 && i >= 0) out[i--] = 0x40;
    if (zeros) for (; i >= 0; i--) out[i] = BARS[0];
    out.forEach((_, k) => { if (dots & (0x80 >> k)) out[k] |= 0x80; });
    this.setSegments(out, n, at);
  }
  private push() { this.m.us += 1500; this.m.seg[`${this.clk}.${this.dio}`] = this.lit ? [...this.seg] : [0, 0, 0, 0]; }
}
class Matrix {
  private rows = Array<number>(8).fill(0);
  private asleep = true;
  constructor(private m: Machine, private din: number, private clk: number, private cs: number, private n = 1) {}
  private push(a: number) { this.m.us += 60; if (a === 0) this.m.dots[`${this.din}.${this.clk}.${this.cs}`] = this.asleep ? Array<number>(8).fill(0) : [...this.rows]; }
  getDeviceCount() { return this.n; }
  /** The chip starts asleep, as after power up. */
  shutdown(a: number, off: number) { this.asleep = !!off; this.push(a); }
  setIntensity() {}
  setScanLimit() {}
  clearDisplay(a: number) { this.rows.fill(0); this.push(a); }
  setLed(a: number, r: number, c: number, on: number) { if (r >= 0 && r < 8 && c >= 0 && c < 8) this.rows[r] = on ? this.rows[r] | (0x80 >> c) : this.rows[r] & ~(0x80 >> c); this.push(a); }
  setRow(a: number, r: number, v: number) { if (r >= 0 && r < 8) this.rows[r] = v & 255; this.push(a); }
  setColumn(a: number, c: number, v: number) { for (let r = 0; r < 8; r++) this.setLed(a, r, c, (v >> (7 - r)) & 1); }
}
class Imu {
  private bias = [0, 0, 0];
  constructor(private m: Machine) {}
  private v(k: string) { return this.m.inputs[k] ?? 0; }
  private n(s: number) { return this.m.noise() * s; }
  begin() { return this.m.ack(0x68) ? 1 : 0; }
  *calibrate(): Wait { this.m.us += 5e5; yield; this.bias = [this.v('gbx'), this.v('gby'), this.v('gbz')]; }
  private ok() { return this.m.ack(0x68); }
  accelX() { return this.ok() ? this.v('ax') + this.n(0.03) : 0; }
  accelY() { return this.ok() ? this.v('ay') + this.n(0.03) : 0; }
  accelZ() { return this.ok() ? (this.m.inputs.az ?? 1) + this.n(0.03) : 0; }
  gyroX() { return this.ok() ? this.v('gx') + this.v('gbx') - this.bias[0] + this.n(0.4) : 0; }
  gyroY() { return this.ok() ? this.v('gy') + this.v('gby') - this.bias[1] + this.n(0.4) : 0; }
  gyroZ() { return this.ok() ? this.v('gz') + this.v('gbz') - this.bias[2] + this.n(0.4) : 0; }
  pitch() { return (Math.atan2(-this.accelX(), Math.hypot(this.accelY(), this.accelZ())) * 180) / Math.PI; }
  roll() { return (Math.atan2(this.accelY(), this.accelZ()) * 180) / Math.PI; }
  temperature() { return this.m.inputs.temp ?? 27; }
}
class Robot {
  constructor(private m: Machine) {}
  private get w() { this.m.settleWorld(); return this.m.world; }
  drive(l: number, r: number) { this.m.setMotor([clamp(l, -255, 255), clamp(r, -255, 255)], false); }
  stop() { this.m.setMotor([0, 0], true); }
  sensor(i: number) { return Math.round((this.w?.sensors()[i] ?? 0) * (2 ** this.m.bits - 1)); }
  line() { return this.w?.line() ?? 0; }
  onLine() { return this.w && this.w.sensors().some((s) => s > 0.5) ? 1 : 0; }
  distance(side = 0) { return this.w?.distance(side) ?? 0; }
  heading() { return this.w?.heading() ?? 0; }
  speed() { return this.w?.speed() ?? 0; }
  lap() { return this.w?.lap() ?? 0; }
}
class Pca {
  private hz = 50;
  constructor(private m: Machine) {}
  begin() {}
  setOscillatorFrequency() {}
  setPWMFreq(hz: number) { this.hz = clamp(hz, 24, 1526); }
  setPWM(ch: number, on: number, off: number) {
    const us = (((off - on) & 4095) * 1e6) / (4096 * this.hz);
    this.writeMicroseconds(ch, us);
  }
  writeMicroseconds(ch: number, us: number) { if (this.m.ack(0x40) && ch >= 0 && ch < 16) { this.m.servo[ch] = clamp(((us - 500) / 1900) * 180, 0, 180); this.m.out[`pca${ch}`] = clamp((us * this.hz) / 1e6, 0, 1); } }
}
class NeoPixel {
  private px: number[];
  private level = 255;
  constructor(private m: Machine, n = 1, private pin = m.wiring.rgb ?? 48) { this.px = Array<number>(clamp(n, 1, 64)).fill(0); }
  begin() {}
  clear() { this.px.fill(0); }
  numPixels() { return this.px.length; }
  setBrightness(b: number) { this.level = clamp(b, 0, 255); }
  Color(r: number, g: number, b: number) { return (((r & 255) << 16) | ((g & 255) << 8) | (b & 255)) >>> 0; }
  setPixelColor(i: number, a: number, g?: number, b?: number) { if (i >= 0 && i < this.px.length) this.px[i] = g === undefined ? a : this.Color(a, g, b ?? 0); }
  fill(c = 0, first = 0, count = this.px.length) { for (let i = first; i < Math.min(this.px.length, first + count); i++) this.px[i] = c; }
  show() {
    const s = this.level / 255;
    this.m.rgb[this.pin] = this.px.map((c) => (Math.round(((c >> 16) & 255) * s) << 16) | (Math.round(((c >> 8) & 255) * s) << 8) | Math.round((c & 255) * s));
    this.m.us += 30 * this.px.length;
  }
}
class Wire {
  private to = 0;
  private reg = 0;
  private wrote = 0;
  private data: number[] = [];
  constructor(private m: Machine) {}
  /** An ESP takes the bus to any two pins, and the other boards ignore what stands between the brackets. */
  begin(sda?: number, scl?: number) { if (sda !== undefined && scl !== undefined && this.m.chip.id.startsWith('esp')) this.m.bus = [sda, scl]; }
  setSDA(p: number) { this.m.bus = [p, (this.m.bus ?? this.m.chip.i2c)[1]]; }
  setSCL(p: number) { this.m.bus = [(this.m.bus ?? this.m.chip.i2c)[0], p]; }
  setClock() {}
  beginTransmission(a: number) { this.to = a; this.wrote = 0; }
  write(v: number) { if (this.wrote++ === 0) this.reg = v; return 1; }
  /** 0 when the address answers, 2 when nothing does, as on the real library. */
  endTransmission() { this.m.us += 200; return this.m.ack(this.to) ? 0 : 2; }
  requestFrom(a: number, n: number) {
    this.data = this.m.ack(a) ? Array.from({ length: n }, (_, i) => this.m.register(a, this.reg + i)) : [];
    this.m.us += 90 * n;
    return this.data.length;
  }
  available() { return this.data.length; }
  read() { return this.data.shift() ?? -1; }
}
class WiFi {
  constructor(private m: Machine) {}
  mode() {}
  begin() { this.m.wifiAt = this.m.us + 1.2e6; return 0; }
  disconnect() { this.m.wifiAt = Infinity; }
  status() { return this.m.online() ? 3 : 6; }
  localIP() { return this.m.online() ? '192.168.4.27' : '0.0.0.0'; }
  RSSI() { return this.m.online() ? -52 : 0; }
}

export const CLASSES = {
  Serial: SerialPort, Servo, Adafruit_SSD1306: Oled, LiquidCrystal_I2C: Lcd, DHT: Dht, Sonar, Motor, Relay, Iot, Stepper, Imu, Robot,
  Adafruit_PWMServoDriver: Pca, Adafruit_NeoPixel: NeoPixel, Wire, WiFi,
  OneWire, DallasTemperature: Dallas, Adafruit_BMP280: Bmp280, Keypad, MFRC522: Rfid, Uid: Object, IrReceiver: Infrared, IrData: Object, Spi, TM1637Display: Digits, LedControl: Matrix, ...G_CLASSES,
} satisfies Record<ClassName, unknown>;
export type { SerialPort } from './port';
